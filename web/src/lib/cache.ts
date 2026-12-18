import type { Site, SiteState } from "@colophon/core";

/**
 * 上一次的整站快照。打开应用时先用它渲染，再在后台刷新——
 * 不这样做的话，每次进站都要等 9 个 GitHub 请求串完（国内 10 秒上下）。
 */

const VERSION = 3;

export interface CachedSite {
  version: number;
  site: Site;
  state: SiteState;
  savedAt: number;
}

function key(owner: string, repo: string): string {
  return `colophon.state.v${VERSION}.${owner}/${repo}`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isPostLike(value: unknown): boolean {
  return (
    isObject(value) &&
    isString(value.slug) &&
    isString(value.title) &&
    isString(value.published) &&
    isString(value.description) &&
    Array.isArray(value.tags) &&
    value.tags.every(isString) &&
    isString(value.cover) &&
    isString(value.body)
  );
}

function isProjectLike(value: unknown): boolean {
  return (
    isObject(value) &&
    isString(value.slug) &&
    isString(value.title) &&
    isString(value.cover) &&
    isString(value.link) &&
    isString(value.description) &&
    typeof value.order === "number" &&
    Number.isFinite(value.order) &&
    isString(value.body)
  );
}

function isNoteLike(value: unknown): boolean {
  return isObject(value) && isString(value.slug) && isString(value.date) && isString(value.body);
}

function isProfileLike(value: unknown): boolean {
  if (!isObject(value)) return false;
  if (!isString(value.name) || !isString(value.tagline) || !isString(value.avatar) || !isString(value.bio) || !isString(value.email)) {
    return false;
  }
  return (
    Array.isArray(value.social) &&
    value.social.every((item) => isObject(item) && isString(item.name) && isString(item.url))
  );
}

function isBrokenList(value: unknown): boolean {
  if (value === undefined) return true;
  return (
    Array.isArray(value) &&
    value.every((item) => isObject(item) && isString(item.path) && isString(item.reason))
  );
}

function isValidCachedSite(value: unknown): value is CachedSite {
  if (!isObject(value) || value.version !== VERSION) return false;
  const site = value.site;
  const state = value.state;
  if (!isObject(site) || !isObject(state)) return false;
  if (!isString(site.owner) || !isString(site.repo)) return false;
  if (!isObject(site.manifest) || !isObject(site.manifest.content)) return false;
  const content = site.manifest.content;
  if (!isString(content.posts) || !isString(content.projects) || !isString(content.profile)) return false;
  if (!isObject(state.site) || !isObject(state.site.manifest) || !isObject(state.site.manifest.content)) return false;
  if (state.site.owner !== site.owner || state.site.repo !== site.repo) return false;
  if (!isProfileLike(state.profile) || !isObject(state.options)) return false;
  if (!Array.isArray(state.posts) || !state.posts.every(isPostLike)) return false;
  if (!Array.isArray(state.projects) || !state.projects.every(isProjectLike)) return false;
  if (!Array.isArray(state.notes) || !state.notes.every(isNoteLike)) return false;
  if (!isBrokenList(state.broken)) return false;
  return true;
}

export function readCache(owner: string, repo: string): CachedSite | null {
  try {
    const raw = localStorage.getItem(key(owner, repo));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidCachedSite(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCache(site: Site, state: SiteState): void {
  try {
    const payload: CachedSite = { version: VERSION, site, state, savedAt: Date.now() };
    localStorage.setItem(key(site.owner, site.repo), JSON.stringify(payload));
  } catch {
    // localStorage 满了或不可用，缓存失败不影响使用
  }
}

export function clearCache(owner: string, repo: string): void {
  try {
    localStorage.removeItem(key(owner, repo));
  } catch {
    // ignore
  }
}

export function clearAllCache(): void {
  try {
    const prefix = `colophon.state.v${VERSION}.`;
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) keys.push(k);
    }
    for (const k of keys) localStorage.removeItem(k);
  } catch {
    // ignore
  }
}
