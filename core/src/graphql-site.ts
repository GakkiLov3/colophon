import type { GitHub } from "./github";
import { groupPostEntries, groupProjectEntries, jsonObjectProblem, notesEnabled, parseNote, parsePostFile, parseProfile, parseProjectFile, sortNotes } from "./content";
import { getLatestRun } from "./runs";
import { parseManifestText } from "./validate";
import type { Site, SiteState } from "./types";

interface Blob {
  text?: string;
}

interface TreeEntry {
  name: string;
  object: Blob | null;
}

interface QueryResult {
  repository: {
    ref?: { target?: { oid?: string } | null } | null;
    profile: Blob | null;
    options: Blob | null;
    posts: { entries: TreeEntry[] } | null;
    projects: { entries: TreeEntry[] } | null;
    notes: { entries: TreeEntry[] } | null;
  } | null;
}

const QUERY = `
query SiteState($owner: String!, $repo: String!, $ref: String!, $profile: String!, $options: String!, $posts: String!, $projects: String!, $notes: String!) {
  repository(owner: $owner, name: $repo) {
    ref(qualifiedName: $ref) { target { ... on Commit { oid } } }
    profile: object(expression: $profile) { ... on Blob { text } }
    options: object(expression: $options) { ... on Blob { text } }
    posts: object(expression: $posts) { ... on Tree { entries { name object { ... on Blob { text } } } } }
    projects: object(expression: $projects) { ... on Tree { entries { name object { ... on Blob { text } } } } }
    notes: object(expression: $notes) { ... on Tree { entries { name object { ... on Blob { text } } } } }
  }
}`;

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

/**
 * 用一次 GraphQL 查询拿 profile / options / 全部文章 / 全部作品。
 * 失败（比如作用域不够）时返回 null，调用方退回 REST 逐文件读。
 */
export async function getSiteStateGraphQL(
  gh: GitHub,
  site: Site,
  lastRun: SiteState["lastRun"],
): Promise<SiteState | null> {
  const branch = site.branch || "main";
  const expr = (path: string) => `${branch}:${trimSlash(path)}`;

  let data: QueryResult;
  try {
    data = await gh.graphql<QueryResult>(QUERY, {
      owner: site.owner,
      repo: site.repo,
      ref: `refs/heads/${branch}`,
      profile: expr(site.manifest.content.profile),
      options: expr("src/data/site.json"),
      posts: expr(site.manifest.content.posts),
      projects: expr(site.manifest.content.projects),
      notes: expr(site.manifest.content.notes ?? "src/content/notes"),
    });
  } catch {
    return null;
  }

  if (!data.repository) return null;

  const broken: { path: string; reason: string }[] = [];

  const postsDir = trimSlash(site.manifest.content.posts);
  const projectsDir = trimSlash(site.manifest.content.projects);
  const notesDir = site.manifest.content.notes ? trimSlash(site.manifest.content.notes) : "src/content/notes";
  const withNotes = notesEnabled(site.manifest);

  const postEntries = (data.repository.posts?.entries ?? [])
    .filter((entry) => entry.name.endsWith(".md") && typeof entry.object?.text === "string")
    .map((entry) => {
      try {
        return parsePostFile(entry.name, entry.object?.text ?? "");
      } catch (e) {
        broken.push({ path: `${postsDir}/${entry.name}`, reason: e instanceof Error ? e.message : String(e) });
        return null;
      }
    })
    .filter((post): post is NonNullable<typeof post> => post !== null);
  const groupedPosts = groupPostEntries(postEntries);
  for (const item of groupedPosts.broken) {
    broken.push({ path: `${postsDir}/${item.fileName}`, reason: item.reason });
  }
  const posts = groupedPosts.posts;

  const projectEntries = (data.repository.projects?.entries ?? [])
    .filter((entry) => entry.name.endsWith(".md") && typeof entry.object?.text === "string")
    .map((entry) => {
      try {
        return parseProjectFile(entry.name, entry.object?.text ?? "");
      } catch (e) {
        broken.push({ path: `${projectsDir}/${entry.name}`, reason: e instanceof Error ? e.message : String(e) });
        return null;
      }
    })
    .filter((project): project is NonNullable<typeof project> => project !== null);
  const groupedProjects = groupProjectEntries(projectEntries);
  for (const item of groupedProjects.broken) {
    broken.push({ path: `${projectsDir}/${item.fileName}`, reason: item.reason });
  }
  const projects = groupedProjects.projects;

  const notes = withNotes
    ? (data.repository.notes?.entries ?? [])
        .filter((entry) => entry.name.endsWith(".md") && typeof entry.object?.text === "string")
        .map((entry) => {
          try {
            return parseNote(entry.name.replace(/\.md$/, ""), entry.object?.text ?? "");
          } catch (e) {
            broken.push({ path: `${notesDir}/${entry.name}`, reason: e instanceof Error ? e.message : String(e) });
            return null;
          }
        })
        .filter((note): note is NonNullable<typeof note> => note !== null)
    : [];

  const optionsRaw = data.repository.options?.text;
  const options = parseOptionsObject(optionsRaw);
  const optionsProblem = jsonObjectProblem(optionsRaw);
  if (optionsProblem) broken.push({ path: "src/data/site.json", reason: `src/data/site.json ${optionsProblem}` });
  const profileRaw = data.repository.profile?.text;
  const profileProblem = jsonObjectProblem(profileRaw);
  if (profileProblem) broken.push({ path: trimSlash(site.manifest.content.profile), reason: `${trimSlash(site.manifest.content.profile)} ${profileProblem}` });

  const headSha = data.repository.ref?.target?.oid;
  return {
    site,
    profile: parseProfile(profileRaw ?? "{}"),
    posts: posts.sort((a, b) => b.published.localeCompare(a.published)),
    projects: projects.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
    notes: sortNotes(notes),
    options,
    lastRun,
    broken,
    ...(headSha ? { headSha } : {}),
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
    profile: object(expression: "HEAD:src/data/profile.json") { ... on Blob { text } }
    options: object(expression: "HEAD:src/data/site.json") { ... on Blob { text } }
    postsCanonical: object(expression: "HEAD:src/content/posts") { ... on Tree { entries { name object { ... on Blob { text } } } } }
    postsBlog: object(expression: "HEAD:src/content/blog") { ... on Tree { entries { name object { ... on Blob { text } } } } }
    projects: object(expression: "HEAD:src/content/projects") { ... on Tree { entries { name object { ... on Blob { text } } } } }
    notes: object(expression: "HEAD:src/content/notes") { ... on Tree { entries { name object { ... on Blob { text } } } } }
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
  } catch {
    return null;
  }
  // 归档仓库不是正常可编辑站点：让快速启动回退到 REST connectSite，由其抛出 repo_archived。
  if (data.repository?.isArchived) return null;
  if (!data.repository?.manifest?.text) return null;

  const manifest = parseManifestText(data.repository.manifest.text);

  const branch = data.repository.defaultBranchRef?.name ?? "main";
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

  const parseNoteTree = (entries: TreeEntry[] | undefined, dir: string) =>
    (entries ?? [])
      .filter((entry) => entry.name.endsWith(".md") && typeof entry.object?.text === "string")
      .map((entry) => {
        try {
          return parseNote(entry.name.replace(/\.md$/, ""), entry.object?.text ?? "");
        } catch (e) {
          broken.push({ path: `${trimSlash(dir)}/${entry.name}`, reason: e instanceof Error ? e.message : String(e) });
          return null;
        }
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

  const postEntries = (tree?.entries ?? [])
    .filter((entry) => entry.name.endsWith(".md") && typeof entry.object?.text === "string")
    .map((entry) => {
      try {
        return parsePostFile(entry.name, entry.object?.text ?? "");
      } catch (e) {
        broken.push({ path: `${postsDir}/${entry.name}`, reason: e instanceof Error ? e.message : String(e) });
        return null;
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
  const groupedPosts = groupPostEntries(postEntries);
  for (const item of groupedPosts.broken) {
    broken.push({ path: `${postsDir}/${item.fileName}`, reason: item.reason });
  }
  const projectEntries = (data.repository.projects?.entries ?? [])
    .filter((entry) => entry.name.endsWith(".md") && typeof entry.object?.text === "string")
    .map((entry) => {
      try {
        return parseProjectFile(entry.name, entry.object?.text ?? "");
      } catch (e) {
        broken.push({ path: `${projectsDir}/${entry.name}`, reason: e instanceof Error ? e.message : String(e) });
        return null;
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
  const groupedProjects = groupProjectEntries(projectEntries);
  for (const item of groupedProjects.broken) {
    broken.push({ path: `${projectsDir}/${item.fileName}`, reason: item.reason });
  }

  const optionsRaw = data.repository.options?.text;
  const options = parseOptionsObject(optionsRaw);
  const optionsProblem = jsonObjectProblem(optionsRaw);
  if (optionsProblem) broken.push({ path: "src/data/site.json", reason: `src/data/site.json ${optionsProblem}` });
  const profileRaw = data.repository.profile?.text;
  const profileProblem = jsonObjectProblem(profileRaw);
  if (profileProblem) broken.push({ path: profileDir, reason: `${profileDir} ${profileProblem}` });

  const lastRun = await getLatestRun(gh, owner, repo, branch).catch(() => null);
  const headSha = data.repository.defaultBranchRef?.target?.oid;

  const state: SiteState = {
    site,
    profile: parseProfile(profileRaw ?? "{}"),
    posts: groupedPosts.posts.sort((a, b) => b.published.localeCompare(a.published)),
    projects: groupedProjects.projects.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
    notes: notesEnabled(manifest)
      ? sortNotes(parseNoteTree(data.repository.notes?.entries, manifest.content?.notes ?? "src/content/notes"))
      : [],
    options,
    lastRun,
    broken,
    ...(headSha ? { headSha } : {}),
  };

  return {
    user: { login: data.viewer.login, name: data.viewer.name, avatar_url: data.viewer.avatarUrl },
    site,
    state,
  };
}
