import type { GitHub } from "./github";
import { notesEnabled, parseNote, parsePost, parseProfile, parseProject, sortNotes } from "./content";
import { getLatestRun } from "./runs";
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

  const posts = (data.repository.posts?.entries ?? [])
    .filter((entry) => entry.name.endsWith(".md") && typeof entry.object?.text === "string")
    .map((entry) => {
      try {
        return parsePost(entry.name.replace(/\.md$/, ""), entry.object?.text ?? "");
      } catch (e) {
        broken.push({ path: `${postsDir}/${entry.name}`, reason: e instanceof Error ? e.message : String(e) });
        return null;
      }
    })
    .filter((post): post is NonNullable<typeof post> => post !== null);

  const projects = (data.repository.projects?.entries ?? [])
    .filter((entry) => entry.name.endsWith(".md") && typeof entry.object?.text === "string")
    .map((entry) => {
      try {
        return parseProject(entry.name.replace(/\.md$/, ""), entry.object?.text ?? "");
      } catch (e) {
        broken.push({ path: `${projectsDir}/${entry.name}`, reason: e instanceof Error ? e.message : String(e) });
        return null;
      }
    })
    .filter((project): project is NonNullable<typeof project> => project !== null);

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

  let options: Record<string, unknown> = {};
  if (data.repository.options?.text) {
    try {
      const parsed = JSON.parse(data.repository.options.text) as unknown;
      if (parsed && typeof parsed === "object") options = parsed as Record<string, unknown>;
    } catch {
      options = {};
    }
  }

  const headSha = data.repository.ref?.target?.oid;
  return {
    site,
    profile: parseProfile(data.repository.profile?.text ?? "{}"),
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
  // Actions 查询和内容查询互不依赖，并发跑
  const lastRunPromise = getLatestRun(gh, owner, repo).catch(() => null);

  let data: LoadResult;
  try {
    data = await gh.graphql<LoadResult>(LOAD_QUERY, { owner, repo });
  } catch {
    return null;
  }
  if (!data.repository?.manifest?.text) return null;

  let manifest: Site["manifest"];
  try {
    manifest = JSON.parse(data.repository.manifest.text) as Site["manifest"];
  } catch {
    return null;
  }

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

  const parseTree = <T>(entries: TreeEntry[] | undefined, parse: (slug: string, raw: string) => T, dir: string): T[] =>
    (entries ?? [])
      .filter((entry) => entry.name.endsWith(".md") && typeof entry.object?.text === "string")
      .map((entry) => {
        try {
          return parse(entry.name.replace(/\.md$/, ""), entry.object?.text ?? "");
        } catch (e) {
          broken.push({ path: `${trimSlash(dir)}/${entry.name}`, reason: e instanceof Error ? e.message : String(e) });
          return null;
        }
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

  let options: Record<string, unknown> = {};
  if (data.repository.options?.text) {
    try {
      const parsed = JSON.parse(data.repository.options.text) as unknown;
      if (parsed && typeof parsed === "object") options = parsed as Record<string, unknown>;
    } catch {
      options = {};
    }
  }

  const lastRun = await lastRunPromise;
  const headSha = data.repository.defaultBranchRef?.target?.oid;

  const state: SiteState = {
    site,
    profile: parseProfile(data.repository.profile?.text ?? "{}"),
    posts: parseTree(tree?.entries, parsePost, site.manifest.content.posts).sort((a, b) =>
      b.published.localeCompare(a.published),
    ),
    projects: parseTree(data.repository.projects?.entries, parseProject, site.manifest.content.projects).sort(
      (a, b) => a.order - b.order || a.title.localeCompare(b.title),
    ),
    notes: notesEnabled(manifest)
      ? sortNotes(parseTree(data.repository.notes?.entries, parseNote, manifest.content?.notes ?? "src/content/notes"))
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
