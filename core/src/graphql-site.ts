import { encodeRefPath, GitHub, repoApiPath } from "./github";
import { CoreError } from "./errors";
import { groupPostEntries, groupProjectEntries, jsonObjectProblem, notesEnabled, parseNote, parsePostFile, parseProfile, parseProjectFile, sortNotes } from "./content";
import { getLatestRunForHead } from "./runs";
import { parseManifestText } from "./validate";
import type { Site, SiteState } from "./types";

interface Blob {
  oid?: string;
  text?: string;
  isBinary?: boolean;
}

interface TreeEntry {
  name: string;
  object: Blob | null;
}

function trimSlash(path: string): string {
  return path.replace(/^\/+|\/+$/g, "");
}

function parseOptionsObject(raw: string | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function shouldFallbackFromGraphQL(error: unknown): boolean {
  return !(
    error instanceof CoreError &&
    (error.code === "unauthorized" || error.code === "rate_limited" || error.code === "network")
  );
}

async function fetchHeadSha(gh: GitHub, site: Site): Promise<string> {
  const ref = await gh.request<{ object?: { sha?: string } } | null>(
    "GET",
    `${repoApiPath(site.owner, site.repo)}/git/ref/heads/${encodeRefPath(site.branch || "main")}`,
  );
  const sha = ref?.object?.sha;
  if (!sha) throw new CoreError("unknown", "读不到仓库当前版本，已停止操作以免覆盖原内容。");
  return sha;
}

interface TreeEntryWithSha {
  path?: string;
  type?: string;
  sha?: string;
}

async function readTreeMap(
  gh: GitHub,
  site: Site,
  commitSha: string,
): Promise<Map<string, string> | null> {
  let tree: { tree?: TreeEntryWithSha[]; truncated?: boolean };
  try {
    tree = await gh.request<{ tree?: TreeEntryWithSha[]; truncated?: boolean }>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/git/trees/${encodeRefPath(commitSha)}?recursive=1`,
    );
  } catch (error) {
    if (error instanceof CoreError && error.code === "not_found") return null;
    if (shouldFallbackFromGraphQL(error)) return null;
    throw error;
  }
  if (tree.truncated) {
    throw new CoreError("unknown", "仓库太大，GitHub 返回了截断的目录树，暂时没法安全读取内容。");
  }
  const map = new Map<string, string>();
  for (const entry of tree.tree ?? []) {
    if (entry.type === "blob" && typeof entry.path === "string" && typeof entry.sha === "string") {
      map.set(entry.path, entry.sha);
    }
  }
  return map;
}

function markdownEntries(tree: Map<string, string>, dir: string): { name: string; path: string; sha: string }[] {
  const prefix = `${trimSlash(dir)}/`;
  const entries: { name: string; path: string; sha: string }[] = [];
  for (const [path, sha] of tree) {
    if (!path.startsWith(prefix)) continue;
    const rest = path.slice(prefix.length);
    if (!rest || rest.includes("/") || !rest.endsWith(".md")) continue;
    entries.push({ name: rest, path, sha });
  }
  return entries.sort((a, b) => a.name.localeCompare(b.name));
}

function decodeUtf8Blob(base64: string): string | null {
  try {
    const clean = base64.replace(/\s+/g, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

async function readRestBlob(gh: GitHub, site: Site, sha: string): Promise<string | null> {
  try {
    const blob = await gh.request<{ content?: string; encoding?: string }>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/git/blobs/${encodeURIComponent(sha)}`,
    );
    if (!blob || typeof blob.content !== "string" || blob.encoding !== "base64") return null;
    return decodeUtf8Blob(blob.content);
  } catch (error) {
    if (error instanceof CoreError && (error.code === "not_found" || error.code === "forbidden" || error.code === "unknown")) {
      return null;
    }
    throw error;
  }
}

/**
 * 按 commit 固定的 blob sha 批量读文本；GraphQL 仅做批读优化，不可用时退回 REST Blob。
 * 任何读取不到/二进制/非 UTF-8 的文件记录为 null，由调用方标 broken，绝不当作空文件。
 */
async function readBlobs(
  gh: GitHub,
  site: Site,
  shas: string[],
): Promise<Map<string, string | null>> {
  const unique = [...new Set(shas)];
  const result = new Map<string, string | null>();
  const batchSize = 50;
  let graphqlAvailable = true;
  for (let offset = 0; offset < unique.length; offset += batchSize) {
    const chunk = unique.slice(offset, offset + batchSize);
    if (graphqlAvailable) {
      const variableDefs = ["$owner: String!", "$repo: String!", ...chunk.map((_, index) => `$s${index}: GitObjectID!`)].join(", ");
      const fields = chunk
        .map((_, index) => `b${index}: object(oid: $s${index}) { ... on Blob { text isBinary } }`)
        .join(" ");
      const query = `query(${variableDefs}) { repository(owner: $owner, name: $repo) { ${fields} } }`;
      const variables: Record<string, unknown> = {
        owner: site.owner,
        repo: site.repo,
        ...Object.fromEntries(chunk.map((sha, index) => [`s${index}`, sha])),
      };
      try {
        const response = await gh.graphql<{
          repository?: Record<string, { text?: unknown; isBinary?: unknown } | null> | null;
        }>(query, variables);
        const repository = response.repository;
        if (!repository) throw new CoreError("unknown", "GraphQL 没有返回仓库数据");
        const missing: string[] = [];
        chunk.forEach((sha, index) => {
          const blob = repository[`b${index}`];
          if (blob && blob.isBinary !== true && typeof blob.text === "string") {
            result.set(sha, blob.text);
          } else {
            // object 缺失、text 为空或二进制：回退 Git Blob API 尝试按 UTF-8 解码；
            // 仍然解不出来时由调用方标 broken，绝不当作空文件。
            missing.push(sha);
          }
        });
        for (const sha of missing) {
          result.set(sha, await readRestBlob(gh, site, sha));
        }
        continue;
      } catch (error) {
        if (!shouldFallbackFromGraphQL(error)) throw error;
        graphqlAvailable = false;
      }
    }
    for (const sha of chunk) {
      result.set(sha, await readRestBlob(gh, site, sha));
    }
  }
  return result;
}

/**
 * 用固定 commit 的目录树 + Blob 读取全部内容。
 * headSha 与内容 OID 来自同一个 commit；ref 读不到时 fail-closed，不返回可写但缺 headSha 的状态。
 */
export async function getSiteStateGraphQL(
  gh: GitHub,
  site: Site,
  lastRun: SiteState["lastRun"],
  fixedHeadSha?: string,
): Promise<SiteState | null> {
  const headSha = fixedHeadSha ?? (await fetchHeadSha(gh, site));
  const tree = await readTreeMap(gh, site, headSha);
  if (!tree) return null;

  const postsDir = trimSlash(site.manifest.content.posts);
  const projectsDir = trimSlash(site.manifest.content.projects);
  const notesDir = trimSlash(site.manifest.content.notes ?? "src/content/notes");
  const profileFile = trimSlash(site.manifest.content.profile);
  const optionsFile = "src/data/site.json";
  const withNotes = notesEnabled(site.manifest);

  const postFiles = markdownEntries(tree, postsDir);
  const projectFiles = markdownEntries(tree, projectsDir);
  const noteFiles = withNotes ? markdownEntries(tree, notesDir) : [];
  const profileSha = tree.get(profileFile);
  const optionsSha = tree.get(optionsFile);
  const shas = [
    ...postFiles.map((item) => item.sha),
    ...projectFiles.map((item) => item.sha),
    ...noteFiles.map((item) => item.sha),
    ...(profileSha ? [profileSha] : []),
    ...(optionsSha ? [optionsSha] : []),
  ];
  const texts = shas.length > 0 ? await readBlobs(gh, site, shas) : new Map<string, string | null>();

  const broken: { path: string; reason: string }[] = [];

  const unreadableReason = "文件暂时读不到或不是 UTF-8 文本，已停止保存以免覆盖原内容。";

  const postEntries = postFiles
    .map((entry) => {
      const raw = texts.get(entry.sha);
      if (raw === null || raw === undefined) {
        broken.push({ path: entry.path, reason: unreadableReason });
        return null;
      }
      try {
        return parsePostFile(entry.name, raw);
      } catch (e) {
        broken.push({ path: entry.path, reason: e instanceof Error ? e.message : String(e) });
        return null;
      }
    })
    .filter((post): post is NonNullable<typeof post> => post !== null);
  const groupedPosts = groupPostEntries(postEntries);
  for (const item of groupedPosts.broken) {
    broken.push({ path: `${postsDir}/${item.fileName}`, reason: item.reason });
  }
  const posts = groupedPosts.posts;

  const projectEntries = projectFiles
    .map((entry) => {
      const raw = texts.get(entry.sha);
      if (raw === null || raw === undefined) {
        broken.push({ path: entry.path, reason: unreadableReason });
        return null;
      }
      try {
        return parseProjectFile(entry.name, raw);
      } catch (e) {
        broken.push({ path: entry.path, reason: e instanceof Error ? e.message : String(e) });
        return null;
      }
    })
    .filter((project): project is NonNullable<typeof project> => project !== null);
  const groupedProjects = groupProjectEntries(projectEntries);
  for (const item of groupedProjects.broken) {
    broken.push({ path: `${projectsDir}/${item.fileName}`, reason: item.reason });
  }
  const projects = groupedProjects.projects;

  const notes = noteFiles
    .map((entry) => {
      const raw = texts.get(entry.sha);
      if (raw === null || raw === undefined) {
        broken.push({ path: entry.path, reason: unreadableReason });
        return null;
      }
      try {
        return parseNote(entry.name.replace(/\.md$/, ""), raw);
      } catch (e) {
        broken.push({ path: entry.path, reason: e instanceof Error ? e.message : String(e) });
        return null;
      }
    })
    .filter((note): note is NonNullable<typeof note> => note !== null);

  let optionsRaw: string | undefined;
  if (optionsSha) {
    const value = texts.get(optionsSha);
    if (value === null || value === undefined) {
      broken.push({ path: optionsFile, reason: unreadableReason });
    } else {
      optionsRaw = value;
    }
  }
  const options = parseOptionsObject(optionsRaw);
  const optionsProblem = jsonObjectProblem(optionsRaw);
  if (optionsProblem) broken.push({ path: optionsFile, reason: optionsProblem });

  let profileRaw: string | undefined;
  if (profileSha) {
    const value = texts.get(profileSha);
    if (value === null || value === undefined) {
      broken.push({ path: profileFile, reason: unreadableReason });
    } else {
      profileRaw = value;
    }
  }
  const profileProblem = jsonObjectProblem(profileRaw);
  if (profileProblem) broken.push({ path: profileFile, reason: profileProblem });

  return {
    site,
    profile: parseProfile(profileRaw ?? "{}"),
    posts: posts.sort((a, b) => b.published.localeCompare(a.published)),
    projects: projects.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
    notes: sortNotes(notes),
    options,
    lastRun,
    broken,
    headSha,
  };
}

interface LoadResult {
  viewer: { login: string; name: string | null; avatarUrl: string };
  repository: {
    isArchived?: boolean;
    defaultBranchRef: { name: string; target?: { oid?: string } | null } | null;
    manifest: Blob | null;
    profile: Blob | null;
    options: Blob | null;
    postsCanonical: { entries: TreeEntry[] } | null;
    postsBlog: { entries: TreeEntry[] } | null;
    projects: { entries: TreeEntry[] } | null;
    notes: { entries: TreeEntry[] } | null;
  } | null;
}

const LOAD_QUERY = `
query Load($owner: String!, $repo: String!) {
  viewer { login name avatarUrl }
  repository(owner: $owner, name: $repo) {
    isArchived
    defaultBranchRef { name target { ... on Commit { oid } } }
    manifest: object(expression: "HEAD:.site.json") { ... on Blob { text } }
    profile: object(expression: "HEAD:src/data/profile.json") { ... on Blob { oid text isBinary } }
    options: object(expression: "HEAD:src/data/site.json") { ... on Blob { oid text isBinary } }
    postsCanonical: object(expression: "HEAD:src/content/posts") { ... on Tree { entries { name object { ... on Blob { oid text isBinary } } } } }
    postsBlog: object(expression: "HEAD:src/content/blog") { ... on Tree { entries { name object { ... on Blob { oid text isBinary } } } } }
    projects: object(expression: "HEAD:src/content/projects") { ... on Tree { entries { name object { ... on Blob { oid text isBinary } } } } }
    notes: object(expression: "HEAD:src/content/notes") { ... on Tree { entries { name object { ... on Blob { oid text isBinary } } } } }
  }
}`;

export interface LoadedSite {
  user: { login: string; name: string | null; avatar_url: string };
  site: Site;
  state: SiteState;
}

/**
 * 一次 GraphQL 拿：登录用户、仓库默认分支、.site.json、个人资料、选项、全部文章和作品。
 * 加上一次 Actions 查询，冷启动从 9 次请求降到 2 次。
 */
export async function loadSiteState(
  gh: GitHub,
  owner: string,
  repo: string,
): Promise<LoadedSite | null> {
  let data: LoadResult;
  try {
    data = await gh.graphql<LoadResult>(LOAD_QUERY, { owner, repo });
  } catch (error) {
    if (!shouldFallbackFromGraphQL(error)) throw error;
    return null;
  }
  // 归档仓库不是正常可编辑站点：让快速启动回退到 REST connectSite，由其抛出 repo_archived。
  if (!data.viewer?.login) return null;
  if (data.repository?.isArchived) return null;
  if (!data.repository?.manifest?.text) return null;

  const manifest = parseManifestText(data.repository.manifest.text);

  const branch = data.repository.defaultBranchRef?.name ?? "main";
  const headSha = data.repository.defaultBranchRef?.target?.oid;
  if (!headSha) return null;
  const account = owner.toLowerCase();
  const site: Site = {
    owner,
    repo,
    manifest,
    branch,
    url:
      repo.toLowerCase() === `${account}.github.io`
        ? `https://${account}.github.io/`
        : `https://${account}.github.io/${repo}/`,
    isUserSite: repo.toLowerCase() === `${account}.github.io`,
  };

  const postsDir = trimSlash(manifest.content?.posts ?? "");
  const projectsDir = trimSlash(manifest.content?.projects ?? "");
  const profileDir = trimSlash(manifest.content?.profile ?? "");
  const notesDir = trimSlash(manifest.content?.notes ?? "");
  if (
    (postsDir !== "src/content/posts" && postsDir !== "src/content/blog") ||
    projectsDir !== "src/content/projects" ||
    profileDir !== "src/data/profile.json" ||
    (notesDir !== "" && notesDir !== "src/content/notes")
  ) {
    return null;
  }
  const tree = postsDir === "src/content/blog" ? data.repository.postsBlog : data.repository.postsCanonical;

  const broken: { path: string; reason: string }[] = [];
  const unreadable = "文件暂时读不到或不是 UTF-8 文本，已停止保存以免覆盖原内容。";

  const resolveBlobText = async (blob: Blob | null): Promise<string | null> => {
    if (!blob) return null;
    if (blob.isBinary !== true && typeof blob.text === "string") return blob.text;
    if (typeof blob.oid === "string" && blob.oid !== "") {
      return readRestBlob(gh, site, blob.oid);
    }
    return null;
  };

  const parseTree = async (entries: TreeEntry[] | undefined, dir: string, parser: (name: string, raw: string) => unknown) => {
    const result: unknown[] = [];
    for (const entry of entries ?? []) {
      if (!entry.name.endsWith(".md")) continue;
      const raw = await resolveBlobText(entry.object);
      if (raw === null) {
        broken.push({ path: `${dir}/${entry.name}`, reason: unreadable });
        continue;
      }
      try {
        result.push(parser(entry.name, raw));
      } catch (e) {
        broken.push({ path: `${dir}/${entry.name}`, reason: e instanceof Error ? e.message : String(e) });
      }
    }
    return result;
  };

  const noteDocs = notesEnabled(manifest)
    ? ((await parseTree(data.repository.notes?.entries, notesDir || "src/content/notes", (name, raw) =>
        parseNote(name.replace(/\.md$/, ""), raw),
      )) as ReturnType<typeof parseNote>[])
    : [];
  const postDocs = (await parseTree(tree?.entries, postsDir, (name, raw) => parsePostFile(name, raw))) as Parameters<typeof groupPostEntries>[0];
  const groupedPosts = groupPostEntries(postDocs);
  for (const item of groupedPosts.broken) broken.push({ path: `${postsDir}/${item.fileName}`, reason: item.reason });
  const projectDocs = (await parseTree(data.repository.projects?.entries, projectsDir, (name, raw) => parseProjectFile(name, raw))) as Parameters<typeof groupProjectEntries>[0];
  const groupedProjects = groupProjectEntries(projectDocs);
  for (const item of groupedProjects.broken) broken.push({ path: `${projectsDir}/${item.fileName}`, reason: item.reason });

  const readJsonBlob = async (blob: Blob | null, path: string): Promise<string | undefined> => {
    if (!blob) return undefined;
    const raw = await resolveBlobText(blob);
    if (raw === null) {
      broken.push({ path, reason: unreadable });
      return undefined;
    }
    return raw;
  };
  const optionsRaw = await readJsonBlob(data.repository.options, "src/data/site.json");
  const options = parseOptionsObject(optionsRaw);
  const optionsProblem = jsonObjectProblem(optionsRaw);
  if (optionsProblem) broken.push({ path: "src/data/site.json", reason: optionsProblem });
  const profileRaw = await readJsonBlob(data.repository.profile, profileDir);
  const profileProblem = jsonObjectProblem(profileRaw);
  if (profileProblem) broken.push({ path: profileDir, reason: profileProblem });

  const lastRun = await getLatestRunForHead(gh, owner, repo, branch, headSha);

  const state: SiteState = {
    site,
    profile: parseProfile(profileRaw ?? "{}"),
    posts: groupedPosts.posts.sort((a, b) => b.published.localeCompare(a.published)),
    projects: groupedProjects.projects.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
    notes: notesEnabled(manifest) ? sortNotes(noteDocs) : [],
    options,
    lastRun,
    broken,
    headSha,
  };

  return {
    user: { login: data.viewer.login, name: data.viewer.name, avatar_url: data.viewer.avatarUrl },
    site,
    state,
  };
}
