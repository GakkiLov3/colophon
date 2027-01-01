import { encodeRefPath, encodeRepoPath as encodePath, fromBase64, GitHub, repoApiPath } from "./github";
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
import { getLatestRunForHead, waitForCommitRunAppear } from "./runs";
import { commitChanges, commitChangesDetailed, type CommitOptions, type CommitResult, type FileChange } from "./publish";
import { getBranchHead } from "./concurrency";
import { getThemeFiles, getThemePaths, getThemeRegistry, type ThemeInfo } from "./themes";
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
  sha?: string;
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
    return await gh.request<RepoInfo>("GET", repoApiPath(owner, repo));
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

export const THEME_SNAPSHOT_PATH = ".colophon/theme-files.json";
export const THIRD_PARTY_NOTICES_PATH = "THIRD_PARTY_NOTICES.md";

function isThemeNoticesPath(path: string): boolean {
  return !path.includes("/") && /^third[-_ ]party[-_ ]notices\.md$/i.test(path);
}

/** 主题目录里的根 README/LICENSE 属于主题源码说明，不能覆盖用户站点的根文档。 */
function isThemeRootDoc(path: string): boolean {
  return (
    !path.includes("/") &&
    (/^readme(?:\.[^/]*)?\.md$/i.test(path) ||
      /^(?:license|copying)(?:\.[^/]*)?$/i.test(path) ||
      isThemeNoticesPath(path))
  );
}

interface ThemeFile {
  path: string;
  content: { base64: string };
}

function themeRootFile(files: ThemeFile[], path: string): string | null {
  const target = path.toLowerCase();
  const file = files.find((item) => !item.path.includes("/") && item.path.toLowerCase() === target);
  if (!file) return null;
  const text = fromBase64(file.content.base64).trim();
  return text ? `${text}\n` : null;
}

/**
 * 生成用户站点随仓库保留的主题许可与上游声明。
 * 主题代码会从 colophon-themes 复制进每个用户站点仓库，因此不能只把上游 LICENSE
 * 留在主题源仓库的根目录里被 root-doc 过滤掉；这里把当前主题及其上游声明写成
 * 仓库根目录的独立文件，切换 / 更新主题时由 applyTheme 一并替换。
 */
export function renderThemeNotices(theme: Pick<ThemeInfo, "id" | "name">, files: ThemeFile[]): string | null {
  const upstreamLicense = themeRootFile(files, "LICENSE.upstream");
  if (!upstreamLicense) return null;
  const themeLicense = themeRootFile(files, "LICENSE");
  if (!themeLicense) {
    throw new CoreError("template_unavailable", `主题 ${theme.id} 缺少 LICENSE，无法生成上游许可声明。`);
  }
  const lines = [
    "# 主题许可与第三方声明 / Theme License & Third-Party Notices",
    "",
    `本仓库包含基于上游开源项目改造的 Colophon 主题 **${theme.name}**（\`${theme.id}\`）代码，按 MIT 许可分发。以下保留 Colophon 适配主题的许可，以及上游项目的版权声明与完整 MIT 许可全文；本仓库自身的许可同时见根目录 \`LICENSE\`。`,
    "",
    `This repository contains code for the Colophon theme **${theme.name}** (\`${theme.id}\`), adapted from an upstream open-source project under the MIT License. The Colophon adaptation license and the upstream copyright notice with the full MIT license text are reproduced below. The repository's own license is also in the root \`LICENSE\`.`,
    "",
  ];
  lines.push("## Colophon 适配主题许可 / Colophon theme license", "", themeLicense.trim(), "");
  lines.push("## 上游项目许可 / Upstream license", "", upstreamLicense.trim(), "");
  return `${lines.join("\n")}\n`;
}

export function themeNoticesChange(theme: Pick<ThemeInfo, "id" | "name">, files: ThemeFile[]): FileChange | null {
  const content = renderThemeNotices(theme, files);
  return content === null ? null : { path: THIRD_PARTY_NOTICES_PATH, content };
}

function themeSnapshotContent(themeId: string, files: string[]): string {
  return `${JSON.stringify({ version: 1, themeId, files: [...new Set(files)].sort() }, null, 2)}\n`;
}

function parseThemeSnapshot(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as { files?: unknown };
    return Array.isArray(parsed.files) ? parsed.files.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

async function isFreshSkeletonRepo(
  gh: GitHub,
  owner: string,
  repo: string,
  branch: string,
  skeleton: CreateSiteOptions["skeleton"],
): Promise<boolean> {
  try {
    const skeletonRepo = await getRepo(gh, skeleton.owner, skeleton.repo);
    if (!skeletonRepo) return false;
    const readTree = async (o: string, r: string, ref: string): Promise<Map<string, string> | null> => {
      const tree = await gh.request<{ tree?: { path?: string; type?: string; sha?: string }[]; truncated?: boolean }>(
        "GET",
        `${repoApiPath(o, r)}/git/trees/${encodeRefPath(ref)}?recursive=1`,
      );
      if (tree.truncated) return null;
      const map = new Map<string, string>();
      for (const entry of tree.tree ?? []) {
        if (entry.type === "blob" && typeof entry.path === "string" && typeof entry.sha === "string") {
          map.set(entry.path, entry.sha);
        }
      }
      return map;
    };
    const [source, current] = await Promise.all([
      readTree(skeleton.owner, skeleton.repo, skeletonRepo.default_branch),
      readTree(owner, repo, branch),
    ]);
    if (!source || !current || source.size !== current.size) return false;
    for (const [path, sha] of source) {
      if (current.get(path) !== sha) return false;
    }
    return true;
  } catch (error) {
    if (
      error instanceof CoreError &&
      (error.code === "unauthorized" || error.code === "rate_limited" || error.code === "network")
    ) {
      throw error;
    }
    return false;
  }
}

function classifyGenerateError(error: CoreError): CoreError {
  if (error.status === 404 || error.code === "not_found") {
    return new CoreError("template_unavailable", undefined, { details: error.details });
  }
  if (error.code !== "unknown" && error.status !== 422) return error;
  const raw = `${error.message} ${JSON.stringify(error.details ?? "")}`.toLowerCase();
  if (/already exists|name.*(?:taken|unavailable|not available)|repository creation failed/.test(raw)) {
    return new CoreError("repo_exists", undefined, { details: error.details });
  }
  if (/template|not found|repository .* not found/.test(raw)) {
    return new CoreError("template_unavailable", undefined, { details: error.details });
  }
  return new CoreError("invalid_input", "创建仓库的请求没有被 GitHub 接受，请检查仓库名后重试。", {
    details: error.details,
  });
}

export async function createSite(gh: GitHub, options: CreateSiteOptions): Promise<Site> {
  const user = await gh.user();
  const existing = await getRepo(gh, user.login, options.repoName);
  let reuseExisting = false;
  if (existing) {
    if (await hasManifest(gh, user.login, options.repoName)) {
      throw new CoreError("repo_exists", `${options.repoName} 已经存在。`, {
        details: { repo: options.repoName, isColophon: true },
      });
    }
    // 上次创建在“骨架已生成、主题尚未写入”时中断：只有目录树与骨架仓完全一致才允许续建，
    // 避免偷偷覆盖用户同名仓库。
    reuseExisting = await isFreshSkeletonRepo(
      gh,
      user.login,
      options.repoName,
      existing.default_branch,
      options.skeleton,
    );
    if (!reuseExisting) {
      throw new CoreError("repo_exists", `${options.repoName} 已经存在。`, {
        details: { repo: options.repoName, isColophon: false },
      });
    }
  }

  // 先确认主题可读、主题文件可用，再创建仓库：避免主题仓故障时留下一个半成品仓库。
  const themes = await getThemeRegistry(gh, options.themes.owner, options.themes.repo);
  const theme = themes.find((item) => item.id === options.themeId);
  if (!theme) throw new CoreError("template_unavailable", `没有找到主题 ${options.themeId}。`);

  const allFiles = await getThemeFiles(gh, options.themes.owner, options.themes.repo, theme.dir);
  const files = allFiles.filter((file) => !isThemeRootDoc(file.path));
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

  if (!reuseExisting) {
    try {
      await gh.request("POST", `${repoApiPath(options.skeleton.owner, options.skeleton.repo)}/generate`, {
        owner: user.login,
        name: options.repoName,
        description: options.description ?? "用 Colophon 发布的个人网站",
        private: false,
        include_all_branches: false,
      });
    } catch (error) {
      if (error instanceof CoreError) throw classifyGenerateError(error);
      throw error;
    }
  }

  const repo = reuseExisting && existing ? existing : await waitForRepo(gh, user.login, options.repoName);
  try {
    const target = toSite(user.login, options.repoName, repo.default_branch, themeManifest);
    const existingGuide = await readFile(gh, target, AGENTS_GUIDE_PATH, repo.default_branch);
    const guide = agentsGuideChange(target, existingGuide);
    const changes: FileChange[] = files
      .filter((file) => file.path !== AGENTS_GUIDE_PATH)
      .map((file) => ({ path: file.path, content: file.content }));
    if (guide) changes.push(guide);
    const notices = themeNoticesChange(theme, allFiles);
    if (notices) changes.push(notices);
    changes.push({
      path: THEME_SNAPSHOT_PATH,
      content: themeSnapshotContent(theme.id, files.map((file) => file.path)),
    });

    await enablePages(gh, user.login, options.repoName);

    const committed = await commitChanges(
      gh,
      { owner: user.login, repo: options.repoName, branch: repo.default_branch },
      changes,
      `colophon: apply theme ${theme.id}`,
    );
    // 模板生成的 Initial commit 也会触发一次空的部署 workflow（deploy 跳过）；等主题提交自己的 run
    // 出现在列表里再返回，避免建站后的首次读取把旧 run 当成新站已发布。
    await waitForCommitRunAppear(gh, {
      owner: user.login,
      repo: options.repoName,
      commitSha: committed.commitSha,
    });
  } catch (error) {
    // 本次调用新建的公开仓库尚未写入主题就失败：尽力回滚，避免留下同名半成品阻断重试。
    if (!reuseExisting) {
      try {
        await gh.request("DELETE", repoApiPath(user.login, options.repoName));
      } catch {
        // 清理失败不覆盖原始错误；用户仍可在 GitHub 手动删除空仓库。
      }
    }
    throw error;
  }

  try {
    await gh.request("PATCH", repoApiPath(user.login, options.repoName), { homepage: siteUrl(user.login, options.repoName) });
  } catch {
    // 仓库主页链接是锦上添花，失败不阻断建站；用户仍可在 GitHub 仓库设置里补。
  }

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
      `${repoApiPath(site.owner, site.repo)}/git/blobs/${encodeURIComponent(sha)}`,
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

/** 深合并普通对象：保留用户已有值（含 false/0/""/数组），只用新主题默认值补齐缺省键 */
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
    throw new CoreError("invalid_input", "站点设置当前不是合法 JSON 对象，请先修复后再换主题或更新主题文件。");
  }
  const allFiles = await getThemeFiles(gh, options.themes.owner, options.themes.repo, theme.dir);
  const files = allFiles.filter((file) => !isThemeRootDoc(file.path));
  const notices = themeNoticesChange(theme, allFiles);

  const manifestFile = files.find((file) => file.path === ".site.json");
  if (!manifestFile) throw new CoreError("invalid_manifest", "目标主题缺少 .site.json。");

  let target: SiteManifest;
  try {
    target = parseManifestValue(JSON.parse(fromBase64(manifestFile.content.base64)) as unknown);
  } catch (error) {
    if (error instanceof CoreError && error.code === "invalid_manifest") throw error;
    throw new CoreError("invalid_manifest", "目标主题的 .site.json 不是合法 JSON。");
  }

  const snapshotSha = commitOptions?.expectedParentSha ?? state.headSha ?? site.branch;
  // 先读当前仓库的目录树：既用于保护用户已有的 src/content/spec/*，也用于清理旧主题文件与搬家
  const tree = await readRepoTreeWithFallback(gh, site, snapshotSha, site.branch);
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
  // src/content/notes 即使清单未声明也保护：绝不让主题切换 / 更新删掉用户的小笺
  const isProtectedNotes = (path: string) => path === "src/content/notes" || path.startsWith("src/content/notes/");
  // src/content/spec/about.md 是用户的「关于」内容：仓库里已有则绝不覆盖，缺失时才补主题样板
  const isExistingSpec = (path: string) => path.startsWith("src/content/spec/") && existing.has(path);

  const changes: FileChange[] = files
    .filter(
      (file) =>
        file.path !== AGENTS_GUIDE_PATH &&
        !isContent(file.path) &&
        !isProtectedNotes(file.path) &&
        !isExistingSpec(file.path) &&
        !isThemeRootDoc(file.path),
    )
    .map((file) => ({ path: file.path, content: file.content }));

  // 主题自带的 src/data/site.json 是"新主题的默认值"；用户已经设置过的值必须留下，
  // 否则换主题（或重新应用主题文件）会把主题色、站点语言清空。
  const optionsSource = files.find((file) => file.path === "src/data/site.json");
  const optionsIndex = changes.findIndex((change) => change.path === "src/data/site.json");
  if (optionsSource && optionsIndex >= 0) {
    let defaults: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(fromBase64(optionsSource.content.base64)) as unknown;
      defaults = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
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

  // 当前主题随仓库携带的上游许可声明：有则更新，目标主题没有时删除旧声明（不覆盖用户根文档）。
  // 用现有 blob 列表做大小写不敏感匹配，历史仓库里不同大小写 / 分隔符的根通知文件也要替换或清理。
  const existingNoticePaths = existingBlobs.filter((entry) => isThemeNoticesPath(entry.path)).map((entry) => entry.path);
  if (notices) {
    changes.push(notices);
    for (const path of existingNoticePaths) {
      if (path !== THIRD_PARTY_NOTICES_PATH) changes.push({ path, content: null });
    }
  } else {
    for (const path of existingNoticePaths) {
      changes.push({ path, content: null });
    }
  }

  // 删掉旧主题留下、新主题没有的文件（否则两个主题的页面会同时存在）。
  // 骨架脚本/工作流与用户根文档永远保护；只删除“上一版受管主题文件”快照里的路径，
  // 老站点没有快照时退回到按旧主题当前目录清单清理，不再遍历其余 11 套主题。
  const targetPaths = new Set(files.map((file) => file.path));
  const keepPath = (path: string) =>
    targetPaths.has(path) ||
    isContent(path) ||
    isProtectedNotes(path) ||
    path.startsWith("src/content/spec/") ||
    path === "src/data/site.json" ||
    path === AGENTS_GUIDE_PATH ||
    path === ".site.json" ||
    path === THEME_SNAPSHOT_PATH ||
    isThemeRootDoc(path) ||
    path.startsWith(".github/") ||
    path.startsWith("scripts/") ||
    path.startsWith("public/uploads/");

  const staleDeletes = new Set<string>();
  const queueStaleDelete = (path: string) => {
    if (staleDeletes.has(path) || keepPath(path) || !existing.has(path)) return;
    staleDeletes.add(path);
    changes.push({ path, content: null });
  };

  let previousSnapshot: string[] = [];
  try {
    const snapshotRaw = await readFile(gh, site, THEME_SNAPSHOT_PATH, snapshotSha);
    previousSnapshot = parseThemeSnapshot(snapshotRaw);
  } catch (error) {
    if (
      error instanceof CoreError &&
      (error.code === "unauthorized" || error.code === "forbidden" || error.code === "rate_limited" || error.code === "network")
    ) {
      throw error;
    }
    previousSnapshot = [];
  }
  let stalePaths = previousSnapshot;
  if (stalePaths.length === 0) {
    const oldTheme =
      registry.find((item) => typeof site.manifest.id === "string" && site.manifest.id !== "" && item.id === site.manifest.id) ??
      registry.find((item) => item.name === site.manifest.name);
    if (oldTheme) {
      try {
        stalePaths = await getThemePaths(gh, options.themes.owner, options.themes.repo, oldTheme.dir);
      } catch (error) {
        if (error instanceof CoreError && error.code === "not_found") {
          stalePaths = [];
        } else {
          throw error;
        }
      }
    }
  }
  for (const path of stalePaths) {
    queueStaleDelete(path);
  }

  // 已从主题仓移除的历史遗留文件（例如旧版 Sphere 的静态 robots.txt 与样板页），更新主题时一并清理
  for (const path of DEPRECATED_THEME_FILES) {
    queueStaleDelete(path);
  }

  changes.push({
    path: THEME_SNAPSHOT_PATH,
    content: themeSnapshotContent(theme.id, [...targetPaths]),
  });

  const migrated = await migrateContentChanges(gh, site, state, target.content, existingBlobs);
  changes.push(...migrated);

  const existingGuide = await readFile(gh, site, AGENTS_GUIDE_PATH, snapshotSha);
  const guide = agentsGuideChange({ ...site, manifest: target }, existingGuide);
  if (guide) changes.push(guide);

  const effectiveExpectedParentSha = commitOptions?.expectedParentSha ?? state.headSha;
  const sameTheme = site.manifest.id !== undefined && site.manifest.id === theme.id;
  const commit = await commitChangesDetailed(
    gh,
    { owner: site.owner, repo: site.repo, branch: site.branch },
    changes,
    sameTheme ? `colophon: update theme ${theme.id}` : `colophon: switch theme to ${theme.id}`,
    {
      ...commitOptions,
      ...(effectiveExpectedParentSha ? { expectedParentSha: effectiveExpectedParentSha } : {}),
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

async function readRepoTreeWithFallback(
  gh: GitHub,
  site: Site,
  ref: string,
  fallbackRef: string,
): Promise<{ tree: { path: string; type: string; sha?: string }[]; truncated?: boolean }> {
  const load = (target: string) =>
    gh.request<{ tree: { path: string; type: string; sha?: string }[]; truncated?: boolean }>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/git/trees/${encodeRefPath(target)}?recursive=1`,
    );
  let tree: { tree: { path: string; type: string; sha?: string }[]; truncated?: boolean };
  try {
    tree = await load(ref);
  } catch (error) {
    if (!(error instanceof CoreError && error.code === "not_found") || ref === fallbackRef) throw error;
    tree = await load(fallbackRef);
  }
  if (tree.truncated) {
    throw new CoreError("unknown", "仓库太大，GitHub 返回了截断的目录树，暂时没法更新主题。");
  }
  return tree;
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
  const current = await readFile(gh, site, OPTIONS_PATH, commitOptions?.expectedParentSha);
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
  // 必须固定 HEAD：拿不到当前提交就 fail-closed，不能产出没有 headSha 的可写状态。
  const headSha = await getBranchHead(gh, site);
  const lastRun = await getLatestRunForHead(gh, site.owner, site.repo, site.branch, headSha);

  // 一次 GraphQL 拿全部内容；失败再退回 REST
  const fast = await getSiteStateGraphQL(gh, site, lastRun, headSha);
  if (fast) return fast;

  // REST 兜底固定同一个 commit，再按这个 commit 读全部内容；
  // 否则读取期间远端前进会把新 HEAD 和旧内容拼在一起，后续并发校验会误放行。
  const ref = headSha;
  const tree = await tryReadTreeMap(gh, site, headSha);

  const notesDir = notesEnabled(site.manifest) ? manifestNotesDir(site.manifest) : null;
  const [profileResult, optionsResult, postFiles, projectFiles, notesFiles] = await Promise.all([
    readFileDetailed(gh, site, profilePath(site.manifest), ref),
    readFileDetailed(gh, site, OPTIONS_PATH, ref),
    tree
      ? Promise.resolve(filterTreeMarkdown(tree, site.manifest.content.posts))
      : listMarkdown(gh, site, site.manifest.content.posts, ref),
    tree
      ? Promise.resolve(filterTreeMarkdown(tree, site.manifest.content.projects))
      : listMarkdown(gh, site, site.manifest.content.projects, ref),
    notesDir
      ? tree
        ? Promise.resolve(filterTreeMarkdown(tree, notesDir))
        : listMarkdown(gh, site, notesDir, ref)
      : Promise.resolve([]),
  ]);

  const broken: { path: string; reason: string }[] = [];
  const profileRaw = profileResult.status === "ok" ? profileResult.text : null;
  const optionsRaw = optionsResult.status === "ok" ? optionsResult.text : null;
  if (profileResult.status === "unreadable") {
    broken.push({ path: trimSlash(site.manifest.content.profile), reason: `这个文件暂时读不到（${profileResult.reason}），已停止保存以免覆盖原内容。` });
  }
  if (optionsResult.status === "unreadable") {
    broken.push({ path: OPTIONS_PATH, reason: `${OPTIONS_PATH} 暂时读不到（${optionsResult.reason}），已停止保存以免覆盖原内容。` });
  }
  const optionsProblem = jsonObjectProblem(optionsRaw);
  if (optionsProblem) {
    broken.push({ path: OPTIONS_PATH, reason: `src/data/site.json ${optionsProblem} 请先修复，否则无法安全保存站点设置。` });
  }
  const profileProblem = jsonObjectProblem(profileRaw);
  if (profileProblem) {
    const path = trimSlash(site.manifest.content.profile);
    broken.push({ path, reason: `${path} ${profileProblem} 请先修复，否则无法安全保存个人资料。` });
  }

  const readMarkdown = async (entry: { path: string; name: string }) => {
    const result = await readFileDetailed(gh, site, entry.path, ref);
    if (result.status === "unreadable") {
      broken.push({ path: entry.path, reason: `这个文件暂时读不到（${result.reason}），已停止保存以免覆盖原内容。` });
      return null;
    }
    if (result.status === "missing") {
      broken.push({ path: entry.path, reason: "文件在读取时已不存在，请刷新后重试。" });
      return null;
    }
    return result.text;
  };

  const postEntries = (
    await mapLimit(postFiles, 6, async (entry) => {
      const raw = await readMarkdown(entry);
      if (raw === null) return null;
      try {
        return parsePostFile(entry.name, raw);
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
      const raw = await readMarkdown(entry);
      if (raw === null) return null;
      try {
        return parseProjectFile(entry.name, raw);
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
      const raw = await readMarkdown(entry);
      if (raw === null) return null;
      try {
        return parseNote(slugOf(entry.name), raw);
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
    headSha,
  };
}

async function readFileDetailed(
  gh: GitHub,
  site: Site,
  path: string,
  ref?: string,
): Promise<
  | { status: "ok"; text: string }
  | { status: "missing" }
  | { status: "unreadable"; reason: string }
> {
  const targetRef = ref ?? site.branch;
  try {
    const entry = await gh.request<ContentEntry>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/contents/${encodePath(path)}?ref=${encodeURIComponent(targetRef)}`,
    );
    if (Array.isArray(entry) || entry.type !== "file") return { status: "missing" };
    if (typeof entry.content === "string" && (entry.encoding === "base64" || entry.encoding === undefined)) {
      const decoded = decodeBlobText(entry.content);
      return decoded === null
        ? { status: "unreadable", reason: "文件不是 UTF-8 文本" }
        : { status: "ok", text: decoded };
    }
    if (typeof entry.sha === "string" && entry.sha) {
      return await readBlobBySha(gh, site, entry.sha);
    }
    return { status: "unreadable", reason: "GitHub 没有返回文件内容" };
  } catch (error) {
    if (error instanceof CoreError && error.code === "not_found") return { status: "missing" };
    if (error instanceof CoreError && error.code === "forbidden") {
      // >1MB 文件的 Contents API 可能返回 403 too_large：按同一 ref 的目录树找到 blob sha 再读 Blob API。
      try {
        const tree = await tryReadTreeMap(gh, site, targetRef);
        const sha = tree?.get(path);
        if (sha) return await readBlobBySha(gh, site, sha);
      } catch {
        // fall through to unreadable
      }
      return { status: "unreadable", reason: "没有权限读取这个文件" };
    }
    throw error;
  }
}

function decodeBlobText(base64: string): string | null {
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

async function readBlobBySha(
  gh: GitHub,
  site: Site,
  sha: string,
): Promise<{ status: "ok"; text: string } | { status: "missing" } | { status: "unreadable"; reason: string }> {
  try {
    const blob = await gh.request<{ content?: string; encoding?: string }>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/git/blobs/${encodeURIComponent(sha)}`,
    );
    if (!blob || typeof blob.content !== "string" || blob.encoding !== "base64") {
      return { status: "unreadable", reason: "GitHub Blob 响应缺少 base64 内容" };
    }
    const decoded = decodeBlobText(blob.content);
    return decoded === null
      ? { status: "unreadable", reason: "文件不是 UTF-8 文本" }
      : { status: "ok", text: decoded };
  } catch (error) {
    if (error instanceof CoreError && error.code === "not_found") return { status: "missing" };
    if (error instanceof CoreError && (error.code === "forbidden" || error.code === "unknown")) {
      return { status: "unreadable", reason: "GitHub 读取文件失败" };
    }
    throw error;
  }
}

export async function readFile(gh: GitHub, site: Site, path: string, ref?: string): Promise<string | null> {
  const result = await readFileDetailed(gh, site, path, ref);
  if (result.status === "missing") return null;
  if (result.status === "unreadable") {
    throw new CoreError("unknown", "读取站点文件失败，已停止保存以免覆盖原内容。", {
      details: { path, reason: result.reason },
    });
  }
  return result.text;
}

export async function readManifest(gh: GitHub, owner: string, repo: string, ref?: string): Promise<SiteManifest> {
  let raw: string | null = null;
  const query = ref ? `?ref=${encodeURIComponent(ref)}` : "";
  try {
    const entry = await gh.request<ContentEntry>("GET", `${repoApiPath(owner, repo)}/contents/.site.json${query}`);
    if (entry && !Array.isArray(entry) && entry.type === "file" && typeof entry.content === "string") {
      raw = fromBase64(entry.content);
    }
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
    await gh.request("POST", `${repoApiPath(owner, repo)}/pages`, { build_type: "workflow" });
  } catch (error) {
    if (error instanceof CoreError) {
      if (error.status === 409) return; // 已经开过
      if (error.code === "unauthorized" || error.code === "rate_limited" || error.code === "network") throw error;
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
  } catch (error) {
    if (
      error instanceof CoreError &&
      (error.code === "unauthorized" || error.code === "rate_limited" || error.code === "network")
    ) {
      throw error;
    }
    return false;
  }
}

async function tryReadTreeMap(gh: GitHub, site: Site, ref: string): Promise<Map<string, string> | null> {
  let response: { tree?: { path?: string; type?: string; sha?: string }[]; truncated?: boolean };
  try {
    response = await gh.request<{ tree?: { path?: string; type?: string; sha?: string }[]; truncated?: boolean }>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/git/trees/${encodeRefPath(ref)}?recursive=1`,
    );
  } catch (error) {
    if (error instanceof CoreError && error.code === "not_found") return null;
    throw error;
  }
  if (response.truncated) {
    throw new CoreError("unknown", "仓库太大，GitHub 返回了截断的目录树，暂时没法安全读取内容。");
  }
  const map = new Map<string, string>();
  for (const entry of response.tree ?? []) {
    if (entry.type === "blob" && typeof entry.path === "string" && typeof entry.sha === "string") {
      map.set(entry.path, entry.sha);
    }
  }
  return map;
}

function filterTreeMarkdown(tree: Map<string, string>, dir: string): { path: string; name: string }[] {
  const prefix = `${trimSlash(dir)}/`;
  const entries: { path: string; name: string }[] = [];
  for (const path of tree.keys()) {
    if (!path.startsWith(prefix)) continue;
    const rest = path.slice(prefix.length);
    if (!rest || rest.includes("/") || !rest.endsWith(".md")) continue;
    entries.push({ path, name: rest });
  }
  return entries.sort((a, b) => a.name.localeCompare(b.name));
}

async function listMarkdown(gh: GitHub, site: Site, dir: string, ref?: string): Promise<ContentEntry[]> {
  try {
    const entries = await gh.request<ContentEntry[]>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/contents/${encodePath(dir)}?ref=${encodeURIComponent(ref ?? site.branch)}`,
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
