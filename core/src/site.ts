import { fromBase64, GitHub } from "./github";
import { CoreError } from "./errors";
import { parsePost, parseProfile, parseProject, profilePath } from "./content";
import { getLatestRun } from "./runs";
import { commitChanges } from "./publish";
import { getThemeFiles, getThemeRegistry } from "./themes";
import type { Site, SiteManifest, SiteState } from "./types";

interface RepoInfo {
  name: string;
  default_branch: string;
  private: boolean;
  html_url: string;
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

export async function createSite(gh: GitHub, options: CreateSiteOptions): Promise<Site> {
  const user = await gh.user();
  const existing = await getRepo(gh, user.login, options.repoName);
  if (existing) {
    throw new CoreError("repo_exists", `${options.repoName} 已经存在。`, {
      details: { repo: options.repoName, isColophon: await hasManifest(gh, user.login, options.repoName) },
    });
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

  // 主题不在骨架仓里：从主题集合仓把选中的目录复制进新仓库，一个 commit 完成
  const themes = await getThemeRegistry(gh, options.themes.owner, options.themes.repo);
  const theme = themes.find((item) => item.id === options.themeId);
  if (!theme) throw new CoreError("template_unavailable", `没有找到主题 ${options.themeId}。`);

  const files = await getThemeFiles(gh, options.themes.owner, options.themes.repo, theme.dir);
  if (files.length === 0) throw new CoreError("template_unavailable", `主题 ${theme.id} 是空的。`);

  await commitChanges(
    gh,
    { owner: user.login, repo: options.repoName, branch: repo.default_branch },
    files,
    `colophon: apply theme ${theme.id}`,
  );

  await enablePages(gh, user.login, options.repoName);

  const manifest = await readManifest(gh, user.login, options.repoName);
  return toSite(user.login, options.repoName, repo.default_branch, manifest);
}

export async function connectSite(gh: GitHub, owner: string, repo: string): Promise<Site> {
  const info = await getRepo(gh, owner, repo);
  if (!info) throw new CoreError("not_found");
  const manifest = await readManifest(gh, owner, repo);
  return toSite(owner, repo, info.default_branch, manifest);
}

export async function getSite(gh: GitHub, site: Site): Promise<SiteState> {
  const [profileRaw, postFiles, projectFiles] = await Promise.all([
    readFile(gh, site, profilePath(site.manifest)),
    listMarkdown(gh, site, site.manifest.content.posts),
    listMarkdown(gh, site, site.manifest.content.projects),
  ]);

  const posts = await mapLimit(postFiles, 6, async (entry) => {
    const raw = await readFile(gh, site, entry.path);
    return parsePost(slugOf(entry.name), raw ?? "");
  });

  const projects = await mapLimit(projectFiles, 6, async (entry) => {
    const raw = await readFile(gh, site, entry.path);
    return parseProject(slugOf(entry.name), raw ?? "");
  });

  const lastRun = await getLatestRun(gh, site.owner, site.repo, site.branch).catch(() => null);

  return {
    site,
    profile: parseProfile(profileRaw ?? "{}"),
    posts: posts.sort((a, b) => b.published.localeCompare(a.published)),
    projects: projects.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
    lastRun,
  };
}

export async function readFile(gh: GitHub, site: Site, path: string): Promise<string | null> {
  try {
    const entry = await gh.request<ContentEntry>(
      "GET",
      `/repos/${site.owner}/${site.repo}/contents/${encodeURI(path)}?ref=${encodeURIComponent(site.branch)}`,
    );
    if (Array.isArray(entry) || entry.type !== "file" || !entry.content) return null;
    return fromBase64(entry.content);
  } catch (error) {
    if (error instanceof CoreError && error.code === "not_found") return null;
    throw error;
  }
}

export async function readManifest(gh: GitHub, owner: string, repo: string): Promise<SiteManifest> {
  let raw: string | null = null;
  try {
    const entry = await gh.request<ContentEntry>("GET", `/repos/${owner}/${repo}/contents/.site.json`);
    if (entry && !Array.isArray(entry) && entry.content) raw = fromBase64(entry.content);
  } catch (error) {
    if (!(error instanceof CoreError) || error.code !== "not_found") throw error;
  }
  if (!raw) {
    throw new CoreError("not_colophon_site", `${owner}/${repo} 不是 Colophon 站点。`, {
      details: { owner, repo },
    });
  }
  try {
    return JSON.parse(raw) as SiteManifest;
  } catch {
    throw new CoreError("invalid_manifest", `.site.json 不是合法的 JSON。`, { details: { owner, repo } });
  }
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

async function listMarkdown(gh: GitHub, site: Site, dir: string): Promise<ContentEntry[]> {
  try {
    const entries = await gh.request<ContentEntry[]>(
      "GET",
      `/repos/${site.owner}/${site.repo}/contents/${encodeURI(dir)}?ref=${encodeURIComponent(site.branch)}`,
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
