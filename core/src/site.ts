import { fromBase64, GitHub } from "./github";
import { AGENTS_GUIDE_PATH, agentsGuideChange } from "./agents-guide";
import { normalizeLangOption, prepareOptionsUpdate, pruneMenu, pruneOptionsForManifest } from "./options";
import { CoreError } from "./errors";
import {
  groupPostEntries,
  groupProjectEntries,
  parseNote,
  parsePostFile,
  parseProfile,
  jsonObjectProblem,
  parseProjectFile,
  serializeNote,
  serializePost,
  serializeProfile,
  serializeProject,
  profilePath,
  manifestNotesDir,
  notesEnabled,
  sortNotes,
} from "./content";
import { getLatestRun } from "./runs";
import { commitChanges, commitChangesDetailed, type CommitOptions, type CommitResult, type FileChange } from "./publish";
import { getBranchHead } from "./concurrency";
import { getThemeFiles, getThemePaths, getThemeRegistry } from "./themes";
import { getSiteStateGraphQL } from "./graphql-site";
import { parseManifestText, parseManifestValue } from "./validate";
import type { Site, SiteManifest, SiteState } from "./types";

interface RepoInfo {
  name: string;
  default_branch: string;
  private: boolean;
  html_url: string;
  archived?: boolean;
  owner: { login: string };
}

interface ContentEntry {
  name: string;
  path: string;
  type: "file" | "dir" | "symlink" | "submodule";
  content?: string;
  encoding?: string;
}

export interface CreateSiteOptions {
  /** 骨架仓：只放通用 workflow 和脚本 */
  skeleton: { owner: string; repo: string };
  /** 主题集合仓：一套主题一个目录 */
  themes: { owner: string; repo: string };
  themeId: string;
  repoName: string;
  description?: string;
}

export async function getRepo(gh: GitHub, owner: string, repo: string): Promise<RepoInfo | null> {
  try {
    return await gh.request<RepoInfo>("GET", `/repos/${owner}/${repo}`);
  } catch (error) {
    if (error instanceof CoreError && error.code === "not_found") return null;
    throw error;
  }
}

export interface SiteSummary {
  owner: string;
  repo: string;
  url: string;
  description?: string;
  updatedAt?: string;
}

interface SiteListResult {
  viewer: {
    login: string;
    repositories: {
      nodes: ({
        name: string;
        description: string | null;
        updatedAt: string;
        isArchived?: boolean | null;
        manifest: { oid: string } | null;
      } | null)[];
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    };
  } | null;
}

const SITE_LIST_QUERY = `
query ColophonSites($cursor: String) {
  viewer {
    login
    repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: { field: UPDATED_AT, direction: DESC }) {
      nodes {
        name
        description
        updatedAt
        isArchived
        manifest: object(expression: "HEAD:.site.json") { ... on Blob { oid } }
      }
      pageInfo { hasNextPage endCursor }
    }
  }
}`;

/** 列出当前登录账号下带 .site.json 的未归档公开仓库，供工作台切换站点。 */
export async function listSites(gh: GitHub): Promise<SiteSummary[]> {
  const sites: SiteSummary[] = [];
  const seen = new Set<string>();
  let cursor: string | null = null;

  const MAX_PAGES = 1000;
  let page = 0;
  while (true) {
    if (page >= MAX_PAGES) {
      throw new CoreError("unknown", "仓库数量太多，一次列不完所有 Colophon 站点，请稍后重试。", {
        details: { listed: sites.length },
      });
    }
    page += 1;
    const data: SiteListResult = await gh.graphql<SiteListResult>(SITE_LIST_QUERY, { cursor });
    const viewer = data.viewer;
    if (!viewer) break;
    const repositories = viewer.repositories;

    for (const node of repositories.nodes) {
      // 已归档仓库不再接受写入，不能当作正常站点；跳过时也不占用 seen，避免分页脏数据挡住同页活跃项。
      if (node?.isArchived) continue;
      if (!node?.manifest?.oid || !node.name) continue;
      const key = node.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      sites.push({
        owner: viewer.login,
        repo: node.name,
        url: siteUrl(viewer.login, node.name),
        ...(node.description ? { description: node.description } : {}),
        updatedAt: node.updatedAt,
      });
    }

    if (!repositories.pageInfo.hasNextPage) break;
    const nextCursor = repositories.pageInfo.endCursor;
    if (!nextCursor || nextCursor === cursor) {
      throw new CoreError("unknown", "GitHub 返回的分页游标不完整，无法列全所有 Colophon 站点。", {
        details: { listed: sites.length },
      });
    }
    cursor = nextCursor;
  }

  return sites;
}

export async function createSite(gh: GitHub, options: CreateSiteOptions): Promise<Site> {
  const user = await gh.user();
  const existing = await getRepo(gh, user.login, options.repoName);
  if (existing) {
    throw new CoreError("repo_exists", `${options.repoName} 已经存在。`, {
      details: { repo: options.repoName, isColophon: await hasManifest(gh, user.login, options.repoName) },
    });
  }

  // 先确认主题可读、主题文件可用，再创建仓库：避免主题仓故障时留下一个半成品仓库。
  const themes = await getThemeRegistry(gh, options.themes.owner, options.themes.repo);
  const theme = themes.find((item) => item.id === options.themeId);
  if (!theme) throw new CoreError("template_unavailable", `没有找到主题 ${options.themeId}。`);

  const files = await getThemeFiles(gh, options.themes.owner, options.themes.repo, theme.dir);
  if (files.length === 0) throw new CoreError("template_unavailable", `主题 ${theme.id} 是空的。`);
  const manifestFile = files.find((file) => file.path === ".site.json");
  if (!manifestFile) throw new CoreError("template_unavailable", `主题 ${theme.id} 缺少 .site.json。`);
  let themeManifest: SiteManifest;
  try {
    themeManifest = parseManifestValue(JSON.parse(fromBase64(manifestFile.content.base64)) as unknown);
  } catch (error) {
    if (error instanceof CoreError && error.code === "invalid_manifest") throw error;
    throw new CoreError("invalid_manifest", "主题的 .site.json 不是合法 JSON。");
  }

  try {
    await gh.request("POST", `/repos/${options.skeleton.owner}/${options.skeleton.repo}/generate`, {
      owner: user.login,
      name: options.repoName,
      description: options.description ?? "用 Colophon 发布的个人网站",
      private: false,
      include_all_branches: false,
    });
  } catch (error) {
    if (error instanceof CoreError) {
      if (error.code === "not_found") throw new CoreError("template_unavailable", undefined, { details: error.details });
      if (error.status === 422) throw new CoreError("repo_exists", undefined, { details: error.details });
    }
    throw error;
  }

  const repo = await waitForRepo(gh, user.login, options.repoName);
  const target = toSite(user.login, options.repoName, repo.default_branch, themeManifest);
  const existingGuide = await readFile(gh, target, AGENTS_GUIDE_PATH, repo.default_branch);
  const guide = agentsGuideChange(target, existingGuide);
  const changes: FileChange[] = files
    .filter((file) => file.path !== AGENTS_GUIDE_PATH)
    .map((file) => ({ path: file.path, content: file.content }));
  if (guide) changes.push(guide);

  await commitChanges(
    gh,
    { owner: user.login, repo: options.repoName, branch: repo.default_branch },
    changes,
    `colophon: apply theme ${theme.id}`,
  );

  await enablePages(gh, user.login, options.repoName);

  const manifest = await readManifest(gh, user.login, options.repoName);
  return toSite(user.login, options.repoName, repo.default_branch, manifest);
}

export interface ApplyThemeOptions {
  themes: { owner: string; repo: string };
  themeId: string;
}

export interface ExistingBlob {
  path: string;
  sha?: string | undefined;
}

/**
 * 换主题或「更新主题文件」时迁移内容：
 * - 目标目录与当前目录相同时，不重写已有文件（保留 draft、自定义 frontmatter、额外字段与原始字节）
 * - 目标目录与当前目录不同时，把旧目录下的全部文件按原始 blob 逐字节搬到目标目录并清理旧路径
 * - 目标路径已存在不同内容时绝不静默覆盖或删除，防止数据丢失
 * 所有改动返回同一个 FileChange[]，由调用方在单次 commit 中提交。
 */
export async function migrateContentChanges(
  gh: GitHub,
  site: Site,
  state: Pick<SiteState, "posts" | "projects" | "profile"> & { notes?: SiteState["notes"] },
  targetContent: SiteManifest["content"],
  existingBlobs: ExistingBlob[],
): Promise<FileChange[]> {
  const changes: FileChange[] = [];
  const deleted = new Set<string>();

  const oldPosts = trimSlash(site.manifest.content.posts);
  const newPosts = trimSlash(targetContent.posts);
  const oldProjects = trimSlash(site.manifest.content.projects);
  const newProjects = trimSlash(targetContent.projects);
  const oldNotes = typeof site.manifest.content.notes === "string" ? trimSlash(site.manifest.content.notes) : "";
  const newNotes = typeof targetContent.notes === "string" ? trimSlash(targetContent.notes) : "";
  const oldProfile = trimSlash(site.manifest.content.profile);
  const newProfile = trimSlash(targetContent.profile);

  const existingByPath = new Map<string, string | undefined>(
    existingBlobs.map((blob) => [blob.path, blob.sha]),
  );

  const pushDelete = (path: string) => {
    if (deleted.has(path) || !existingByPath.has(path)) return;
    deleted.add(path);
    changes.push({ path, content: null });
  };

  const readBlobBase64 = async (sha: string) => {
    const raw = await gh.request<{ content: string }>(
      "GET",
      `/repos/${site.owner}/${site.repo}/git/blobs/${sha}`,
    );
    return { base64: raw.content.replace(/\s+/g, "") };
  };

  const moveDir = async (
    oldDir: string,
    newDir: string,
    fallback: Map<string, string>,
  ) => {
    if (oldDir === newDir) return;

    const prefix = `${oldDir}/`;
    const sources = existingBlobs.filter((blob) => blob.path.startsWith(prefix));
    await mapLimit(sources, 6, async (blob) => {
      const rel = blob.path.slice(prefix.length);
      const dest = `${newDir}/${rel}`;
      if (existingByPath.has(dest)) {
        // 目标已有同名文件：仅当内容完全一致时才清理旧副本，绝不静默覆盖或丢数据
        if (blob.sha && existingByPath.get(dest) === blob.sha) pushDelete(blob.path);
        return;
      }
      if (blob.sha) {
        changes.push({ path: dest, content: await readBlobBase64(blob.sha) });
        pushDelete(blob.path);
        return;
      }
      const serialized = fallback.get(rel);
      if (serialized !== undefined) {
        changes.push({ path: dest, content: serialized });
        pushDelete(blob.path);
      }
    });
  };

  await moveDir(
    oldPosts,
    newPosts,
    new Map(state.posts.map((post) => [`${post.slug}.md`, serializePost(post)])),
  );
  await moveDir(
    oldProjects,
    newProjects,
    new Map(state.projects.map((project) => [`${project.slug}.md`, serializeProject(project)])),
  );
  // 小笺：仅当两边都声明了 notes 目录且不同时搬迁；目标主题没有 notes 时保留旧目录不删
  if (oldNotes && newNotes) {
    await moveDir(
      oldNotes,
      newNotes,
      new Map((state.notes ?? []).map((note) => [`${note.slug}.md`, serializeNote(note)])),
    );
  }

  if (oldProfile !== newProfile) {
    if (existingByPath.has(oldProfile)) {
      const oldSha = existingByPath.get(oldProfile);
      if (existingByPath.has(newProfile)) {
        if (oldSha && existingByPath.get(newProfile) === oldSha) pushDelete(oldProfile);
      } else if (oldSha) {
        changes.push({ path: newProfile, content: await readBlobBase64(oldSha) });
        pushDelete(oldProfile);
      } else {
        changes.push({ path: newProfile, content: serializeProfile(state.profile) });
        pushDelete(oldProfile);
      }
    } else if (!existingByPath.has(newProfile)) {
      changes.push({ path: newProfile, content: serializeProfile(state.profile) });
    }
  } else if (!existingByPath.has(newProfile)) {
    changes.push({ path: newProfile, content: serializeProfile(state.profile) });
  }

  return changes;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 深合并普通对象：保留学生已有值（含 false/0/""/数组），只用新主题默认值补齐缺省键 */
function mergeOptionDefaults(
  defaults: Record<string, unknown>,
  current: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...defaults };
  for (const [key, value] of Object.entries(current)) {
    const base = result[key];
    result[key] = isPlainObject(base) && isPlainObject(value) ? mergeOptionDefaults(base, value) : value;
  }
  return result;
}

/**
 * 换主题 / 更新主题文件 = 把目标主题的文件写进仓库，同时把内容搬到目标主题声明的目录。
 * 老站点（例如旧 Sphere 的 src/content/blog）在「更新主题文件」时会自动搬到 src/content/posts。
 */
export interface ApplyThemeResult {
  site: Site;
  commit: CommitResult;
}

/**
 * 换主题或更新主题文件，同时返回本次 commit 详情（MCP set_theme 用来报告提交 SHA 与构建）。
 * 保留既有 applyTheme 调用方的简单 Site 返回。
 */
export async function applyThemeWithResult(
  gh: GitHub,
  site: Site,
  options: ApplyThemeOptions,
  commitOptions?: CommitOptions,
): Promise<ApplyThemeResult> {
  const registry = await getThemeRegistry(gh, options.themes.owner, options.themes.repo);
  const theme = registry.find((item) => item.id === options.themeId);
  if (!theme) throw new CoreError("template_unavailable", `没有找到主题 ${options.themeId}。`);

  const state = await getSite(gh, site);
  if (state.broken?.some((item) => item.path === OPTIONS_PATH)) {
    throw new CoreError("invalid_input", "src/data/site.json 当前不是合法 JSON 对象，请先修复后再换主题或更新主题文件。");
  }
  const files = await getThemeFiles(gh, options.themes.owner, options.themes.repo, theme.dir);

  const manifestFile = files.find((file) => file.path === ".site.json");
  if (!manifestFile) throw new CoreError("invalid_manifest", "目标主题缺少 .site.json。");

  let target: SiteManifest;
  try {
    target = parseManifestValue(JSON.parse(fromBase64(manifestFile.content.base64)) as unknown);
  } catch (error) {
    if (error instanceof CoreError && error.code === "invalid_manifest") throw error;
    throw new CoreError("invalid_manifest", "目标主题的 .site.json 不是合法 JSON。");
  }

  // 先读当前仓库的目录树：既用于保护学生已有的 src/content/spec/*，也用于清理旧主题文件与搬家
  const tree = await gh.request<{ tree: { path: string; type: string; sha?: string }[]; truncated?: boolean }>(
    "GET",
    `/repos/${site.owner}/${site.repo}/git/trees/${encodeURIComponent(site.branch)}?recursive=1`,
  );
  if (tree.truncated) {
    throw new CoreError("unknown", "仓库太大，GitHub 返回了截断的目录树，暂时没法更新主题。");
  }
  const existingBlobs: ExistingBlob[] = tree.tree
    .filter((entry) => entry.type === "blob")
    .map((entry) => ({ path: entry.path, sha: entry.sha }));
  const existing = new Set(existingBlobs.map((entry) => entry.path));

  const contentRoots = [
    target.content.posts,
    target.content.projects,
    target.content.notes ?? "",
    site.manifest.content.posts,
    site.manifest.content.projects,
    site.manifest.content.notes ?? "",
  ].map(trimSlash).filter(Boolean);
  const isContent = (path: string) =>
    path === trimSlash(target.content.profile) ||
    path === trimSlash(site.manifest.content.profile) ||
    contentRoots.some((root) => path === root || path.startsWith(`${root}/`));
  // src/content/notes 即使清单未声明也保护：绝不让主题切换 / 更新删掉学生的小笺
  const isProtectedNotes = (path: string) => path === "src/content/notes" || path.startsWith("src/content/notes/");
  // src/content/spec/about.md 是学生的「关于」内容：仓库里已有则绝不覆盖，缺失时才补主题样板
  const isExistingSpec = (path: string) => path.startsWith("src/content/spec/") && existing.has(path);

  const changes: FileChange[] = files
    .filter(
      (file) =>
        file.path !== AGENTS_GUIDE_PATH &&
        !isContent(file.path) &&
        !isProtectedNotes(file.path) &&
        !isExistingSpec(file.path),
    )
    .map((file) => ({ path: file.path, content: file.content }));

  // 主题自带的 src/data/site.json 是"新主题的默认值"；学生已经设置过的值必须留下，
  // 否则换主题（或重新应用主题文件）会把主题色、站点语言清空。
  const optionsSource = files.find((file) => file.path === "src/data/site.json");
  const optionsIndex = changes.findIndex((change) => change.path === "src/data/site.json");
  if (optionsSource && optionsIndex >= 0) {
    let defaults: Record<string, unknown> = {};
    try {
      defaults = JSON.parse(fromBase64(optionsSource.content.base64)) as Record<string, unknown>;
    } catch {
      defaults = {};
    }
    const merged = normalizeLangOption(mergeOptionDefaults(defaults, pruneOptionsForManifest(state.options ?? {}, target)), target);

    // 换主题后，旧菜单里指向新主题没有的页面会被剪掉，避免死链接
    if (merged.menu !== undefined) {
      const kept = pruneMenu(merged.menu, target.routes);
      if (kept.length === 0) delete merged.menu;
      else merged.menu = kept;
    }

    changes[optionsIndex] = { path: "src/data/site.json", content: `${JSON.stringify(merged, null, 2)}\n` };
  } else if (existing.has("src/data/site.json") && state.options?.menu !== undefined) {
    const merged: Record<string, unknown> = normalizeLangOption(pruneOptionsForManifest(state.options, target), target);
    const kept = pruneMenu(merged.menu, target.routes);
    if (kept.length === 0) delete merged.menu;
    else merged.menu = kept;
    changes.push({ path: "src/data/site.json", content: `${JSON.stringify(merged, null, 2)}\n` });
  } else if (existing.has("src/data/site.json")) {
    const merged = normalizeLangOption(pruneOptionsForManifest(state.options ?? {}, target), target);
    if (JSON.stringify(merged) !== JSON.stringify(state.options ?? {})) {
      changes.push({ path: "src/data/site.json", content: `${JSON.stringify(merged, null, 2)}\n` });
    }
  }

  // 删掉旧主题留下、新主题没有的文件（否则两个主题的页面会同时存在）
  const targetPaths = new Set(files.map((file) => file.path));
  const keepPath = (path: string) =>
    targetPaths.has(path) ||
    isContent(path) ||
    isProtectedNotes(path) ||
    path.startsWith("src/content/spec/") ||
    path === "src/data/site.json" ||
    path === AGENTS_GUIDE_PATH ||
    path === ".site.json";

  const staleDeletes = new Set<string>();
  const queueStaleDelete = (path: string) => {
    if (staleDeletes.has(path) || keepPath(path) || !existing.has(path)) return;
    staleDeletes.add(path);
    changes.push({ path, content: null });
  };

  for (const item of registry) {
    if (item.id === theme.id) continue;
    const stale = await getThemePaths(gh, options.themes.owner, options.themes.repo, item.dir);
    for (const path of stale) {
      queueStaleDelete(path);
    }
  }

  // 已从主题仓移除的历史遗留文件（例如旧版 Sphere 的静态 robots.txt 与样板页），更新主题时一并清理
  for (const path of DEPRECATED_THEME_FILES) {
    queueStaleDelete(path);
  }

  const migrated = await migrateContentChanges(gh, site, state, target.content, existingBlobs);
  changes.push(...migrated);

  const existingGuide = await readFile(gh, site, AGENTS_GUIDE_PATH, site.branch);
  const guide = agentsGuideChange({ ...site, manifest: target }, existingGuide);
  if (guide) changes.push(guide);

  const sameTheme = site.manifest.id !== undefined && site.manifest.id === theme.id;
  const commit = await commitChangesDetailed(
    gh,
    { owner: site.owner, repo: site.repo, branch: site.branch },
    changes,
    sameTheme ? `colophon: update theme ${theme.id}` : `colophon: switch theme to ${theme.id}`,
    {
      ...commitOptions,
      conflictMessage: commitOptions?.conflictMessage ?? "仓库刚才有新提交，主题还没有切换。请刷新后重试。",
    },
  );

  const manifest = await readManifest(gh, site.owner, site.repo, commit.commitSha);
  return { site: toSite(site.owner, site.repo, site.branch, manifest), commit };
}

export async function applyTheme(
  gh: GitHub,
  site: Site,
  options: ApplyThemeOptions,
  commitOptions?: CommitOptions,
): Promise<Site> {
  const applied = await applyThemeWithResult(gh, site, options, commitOptions);
  return applied.site;
}

export async function connectSite(gh: GitHub, owner: string, repo: string): Promise<Site> {
  const info = await getRepo(gh, owner, repo);
  if (!info) throw new CoreError("not_found");
  if (info.archived) {
    throw new CoreError("repo_archived", `${owner}/${repo} 已经归档，请先在 GitHub 取消归档。`, {
      details: { owner, repo },
    });
  }
  const manifest = await readManifest(gh, owner, repo);
  return toSite(owner, repo, info.default_branch, manifest);
}

const OPTIONS_PATH = "src/data/site.json";

const DEPRECATED_THEME_FILES = [
  "public/robots.txt",
  "src/pages/notes/tag/[tag].astro",
  "src/pages/legal/[...slug].astro",
  "src/content/legal/privacy.md",
  "src/content/legal/terms.md",
  "src/content/work/apple.md",
  "src/content/work/facebook.md",
  "src/content/work/google.md",
  "src/content/work/mcdonalds.md",
];

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function parseOptions(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return isPlainObject(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/** 站点选项（主题色等）写进主题约定的 src/data/site.json */
export async function updateOptions(
  gh: GitHub,
  site: Site,
  options: Record<string, unknown>,
  commitOptions?: CommitOptions,
): Promise<CommitResult> {
  if (!isPlainObject(options)) {
    throw new CoreError("invalid_input", "站点设置格式不对。");
  }
  const current = await readFile(gh, site, OPTIONS_PATH);
  const optionsProblem = jsonObjectProblem(current);
  if (optionsProblem) {
    throw new CoreError("invalid_input", `src/data/site.json ${optionsProblem} 已停止保存，避免覆盖原有站点设置；请先在仓库里修复该文件。`);
  }
  const data = parseOptions(current);

  // 用同一套校验器检查传入的设置：包括主题选项范围/步长、语言和站点身份/菜单。
  const prepared = prepareOptionsUpdate(site.manifest, data, options);
  const firstError = prepared.issues.find((issue) => issue.level === "error");
  if (firstError) {
    throw new CoreError("invalid_input", firstError.message, { details: { issues: prepared.issues } });
  }

  const merged = prepared.options;
  return commitChangesDetailed(
    gh,
    { owner: site.owner, repo: site.repo, branch: site.branch },
    [{ path: OPTIONS_PATH, content: `${JSON.stringify(merged, null, 2)}\n` }],
    "colophon: update site options",
    {
      ...commitOptions,
      conflictMessage: commitOptions?.conflictMessage ?? "仓库刚才有新提交，设置还没有保存。请刷新后重试。",
    },
  );
}

export async function getSite(gh: GitHub, site: Site): Promise<SiteState> {
  const lastRun = await getLatestRun(gh, site.owner, site.repo, site.branch).catch(() => null);

  // 一次 GraphQL 拿全部内容；失败再退回逐文件 REST
  const fast = await getSiteStateGraphQL(gh, site, lastRun);
  if (fast) return fast;

  // REST 兜底必须先固定 HEAD，再按这个 commit 读全部内容；
  // 否则读取期间远端前进会把新 HEAD 和旧内容拼在一起，后续并发校验会误放行。
  let headSha: string | undefined;
  try {
    headSha = await getBranchHead(gh, site);
  } catch {
    headSha = undefined;
  }
  const ref = headSha ?? site.branch;

  const notesDir = notesEnabled(site.manifest) ? manifestNotesDir(site.manifest) : null;
  const [profileRaw, optionsRaw, postFiles, projectFiles, notesFiles] = await Promise.all([
    readFile(gh, site, profilePath(site.manifest), ref),
    readFile(gh, site, OPTIONS_PATH, ref),
    listMarkdown(gh, site, site.manifest.content.posts, ref),
    listMarkdown(gh, site, site.manifest.content.projects, ref),
    notesDir ? listMarkdown(gh, site, notesDir, ref) : Promise.resolve([]),
  ]);

  const broken: { path: string; reason: string }[] = [];
  const optionsProblem = jsonObjectProblem(optionsRaw);
  if (optionsProblem) {
    broken.push({ path: OPTIONS_PATH, reason: `src/data/site.json ${optionsProblem} 请先修复，否则无法安全保存站点设置。` });
  }
  const profileProblem = jsonObjectProblem(profileRaw);
  if (profileProblem) {
    const path = trimSlash(site.manifest.content.profile);
    broken.push({ path, reason: `${path} ${profileProblem} 请先修复，否则无法安全保存个人资料。` });
  }

  const postEntries = (
    await mapLimit(postFiles, 6, async (entry) => {
      const raw = await readFile(gh, site, entry.path, ref);
      try {
        return parsePostFile(entry.name, raw ?? "");
      } catch (e) {
        broken.push({ path: entry.path, reason: reasonOf(e) });
        return null;
      }
    })
  ).filter((post): post is NonNullable<typeof post> => post !== null);
  const groupedPosts = groupPostEntries(postEntries);
  for (const item of groupedPosts.broken) {
    broken.push({ path: `${trimSlash(site.manifest.content.posts)}/${item.fileName}`, reason: item.reason });
  }
  const posts = groupedPosts.posts;

  const projectEntries = (
    await mapLimit(projectFiles, 6, async (entry) => {
      const raw = await readFile(gh, site, entry.path, ref);
      try {
        return parseProjectFile(entry.name, raw ?? "");
      } catch (e) {
        broken.push({ path: entry.path, reason: reasonOf(e) });
        return null;
      }
    })
  ).filter((project): project is NonNullable<typeof project> => project !== null);
  const groupedProjects = groupProjectEntries(projectEntries);
  for (const item of groupedProjects.broken) {
    broken.push({ path: `${trimSlash(site.manifest.content.projects)}/${item.fileName}`, reason: item.reason });
  }
  const projects = groupedProjects.projects;

  const notes = (
    await mapLimit(notesFiles, 6, async (entry) => {
      const raw = await readFile(gh, site, entry.path, ref);
      try {
        return parseNote(slugOf(entry.name), raw ?? "");
      } catch (e) {
        broken.push({ path: entry.path, reason: reasonOf(e) });
        return null;
      }
    })
  ).filter((note): note is NonNullable<typeof note> => note !== null);

  return {
    site,
    profile: parseProfile(profileRaw ?? "{}"),
    posts: posts.sort((a, b) => b.published.localeCompare(a.published)),
    projects: projects.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
    notes: sortNotes(notes),
    options: parseOptions(optionsRaw),
    lastRun,
    broken,
    ...(headSha ? { headSha } : {}),
  };
}

function encodeRepoPath(path: string): string {
  return path.split("/").map((segment) => encodeURIComponent(segment)).join("/");
}

export async function readFile(gh: GitHub, site: Site, path: string, ref?: string): Promise<string | null> {
  try {
    const entry = await gh.request<ContentEntry>(
      "GET",
      `/repos/${site.owner}/${site.repo}/contents/${encodeRepoPath(path)}?ref=${encodeURIComponent(ref ?? site.branch)}`,
    );
    if (Array.isArray(entry) || entry.type !== "file" || !entry.content) return null;
    return fromBase64(entry.content);
  } catch (error) {
    if (error instanceof CoreError && error.code === "not_found") return null;
    throw error;
  }
}

export async function readManifest(gh: GitHub, owner: string, repo: string, ref?: string): Promise<SiteManifest> {
  let raw: string | null = null;
  const query = ref ? `?ref=${encodeURIComponent(ref)}` : "";
  try {
    const entry = await gh.request<ContentEntry>("GET", `/repos/${owner}/${repo}/contents/.site.json${query}`);
    if (entry && !Array.isArray(entry) && entry.content) raw = fromBase64(entry.content);
  } catch (error) {
    if (!(error instanceof CoreError) || error.code !== "not_found") throw error;
  }
  if (!raw) {
    throw new CoreError("not_colophon_site", `${owner}/${repo} 不是 Colophon 站点。`, {
      details: { owner, repo },
    });
  }
  const manifest = parseManifestText(raw);
  return manifest;
}

export async function enablePages(gh: GitHub, owner: string, repo: string): Promise<void> {
  try {
    await gh.request("POST", `/repos/${owner}/${repo}/pages`, { build_type: "workflow" });
  } catch (error) {
    if (error instanceof CoreError) {
      if (error.status === 409) return; // 已经开过
      throw new CoreError("pages_unavailable", undefined, { details: error.details });
    }
    throw error;
  }
}

export function siteUrl(owner: string, repo: string): string {
  const account = owner.toLowerCase();
  return repo.toLowerCase() === `${account}.github.io`
    ? `https://${account}.github.io/`
    : `https://${account}.github.io/${repo}/`;
}

function toSite(owner: string, repo: string, branch: string, manifest: SiteManifest): Site {
  return {
    owner,
    repo,
    manifest,
    branch,
    url: siteUrl(owner, repo),
    isUserSite: repo.toLowerCase() === `${owner.toLowerCase()}.github.io`,
  };
}

async function hasManifest(gh: GitHub, owner: string, repo: string): Promise<boolean> {
  try {
    await readManifest(gh, owner, repo);
    return true;
  } catch {
    return false;
  }
}

async function listMarkdown(gh: GitHub, site: Site, dir: string, ref?: string): Promise<ContentEntry[]> {
  try {
    const entries = await gh.request<ContentEntry[]>(
      "GET",
      `/repos/${site.owner}/${site.repo}/contents/${encodeRepoPath(dir)}?ref=${encodeURIComponent(ref ?? site.branch)}`,
    );
    if (!Array.isArray(entries)) return [];
    return entries.filter((entry) => entry.type === "file" && entry.name.endsWith(".md"));
  } catch (error) {
    if (error instanceof CoreError && error.code === "not_found") return [];
    throw error;
  }
}

async function waitForRepo(gh: GitHub, owner: string, repo: string): Promise<RepoInfo> {
  const deadline = Date.now() + 30_000;
  let last: unknown;

  while (Date.now() < deadline) {
    const info = await getRepo(gh, owner, repo);
    if (info) return info;
    last = info;
    await sleep(1000);
  }
  throw new CoreError("unknown", "仓库建好了但一直没就绪，刷新页面重试。", { details: last });
}

function trimSlash(path: string): string {
  return path.replace(/^\/+|\/+$/g, "");
}

function slugOf(fileName: string): string {
  return fileName.replace(/\.md$/, "");
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      const item = items[index];
      if (item === undefined) continue;
      results[index] = await fn(item);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
