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

export function readCache(owner: string, repo: string): CachedSite | null {
  try {
    const raw = localStorage.getItem(key(owner, repo));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedSite;
    if (parsed.version !== VERSION || !parsed.site || !parsed.state) return null;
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
