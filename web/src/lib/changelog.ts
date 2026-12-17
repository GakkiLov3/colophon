export interface ChangelogEntry {
  id: string;
  version: string;
  publishedAt: string;
  title: { zh: string; en: string };
  highlights: { zh: string[]; en: string[] };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const STORAGE_PREFIX = "colophon.changelog.v1.";

function storageOrNull(): StorageLike | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

function storageKey(login: string): string {
  return `${STORAGE_PREFIX}${login.toLowerCase()}`;
}

function isLocalizedStrings(value: unknown): value is { zh: string; en: string } {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.zh === "string" && record.zh.trim().length > 0
    && typeof record.en === "string" && record.en.trim().length > 0;
}

function isLocalizedList(value: unknown): value is { zh: string[]; en: string[] } {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  const valid = (list: unknown): list is string[] =>
    Array.isArray(list) && list.length > 0 && list.every((item) => typeof item === "string" && item.trim().length > 0);
  return valid(record.zh) && valid(record.en);
}

/** 解析并校验 changelog.json；坏条目丢弃，重复 id 只保留第一条，按发布时间倒序。 */
export function parseChangelog(raw: unknown): ChangelogEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const entries: ChangelogEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (typeof record.id !== "string" || !record.id.trim() || seen.has(record.id)) continue;
    if (typeof record.version !== "string" || !record.version.trim()) continue;
    if (typeof record.publishedAt !== "string" || !Number.isFinite(Date.parse(record.publishedAt))) continue;
    if (!isLocalizedStrings(record.title) || !isLocalizedList(record.highlights)) continue;
    seen.add(record.id);
    entries.push({
      id: record.id,
      version: record.version,
      publishedAt: record.publishedAt,
      title: { zh: record.title.zh, en: record.title.en },
      highlights: { zh: [...record.highlights.zh], en: [...record.highlights.en] },
    });
  }
  return entries.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

/**
 * 某次登录后的“最近更新”：
 * - 首次登录（无上次登录记录）或记录无效：只有最新一条
 * - 有记录：所有发布时间晚于上次登录的条目；没有新条目时仍给最新一条
 */
export function updatesForLogin(entries: ChangelogEntry[], lastLoginAt: string | null | undefined): {
  entries: ChangelogEntry[];
  hasNew: boolean;
} {
  if (entries.length === 0) return { entries: [], hasNew: false };
  const sorted = [...entries].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const last = typeof lastLoginAt === "string" ? Date.parse(lastLoginAt) : Number.NaN;
  if (!Number.isFinite(last)) return { entries: [sorted[0]!], hasNew: true };
  const newer = sorted.filter((entry) => Date.parse(entry.publishedAt) > last);
  if (newer.length > 0) return { entries: newer, hasNew: true };
  return { entries: [sorted[0]!], hasNew: false };
}

export function formatUpdateDate(iso: string, locale: "zh" | "en"): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  try {
    return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en", {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }).format(new Date(ms));
  } catch {
    return iso.slice(0, 10);
  }
}

export function readLastLogin(login: string, storage: StorageLike | null = storageOrNull()): string | null {
  if (!storage || !login.trim()) return null;
  try {
    const value = storage.getItem(storageKey(login));
    return value && Number.isFinite(Date.parse(value)) ? value : null;
  } catch {
    return null;
  }
}

export function writeLastLogin(login: string, iso: string, storage: StorageLike | null = storageOrNull()): boolean {
  if (!storage || !login.trim() || !Number.isFinite(Date.parse(iso))) return false;
  try {
    storage.setItem(storageKey(login), iso);
    return true;
  } catch {
    return false;
  }
}

let cached: Promise<ChangelogEntry[]> | null = null;

/** 读取同源静态 changelog.json；失败不缓存，下一次可重试。 */
export function loadChangelog(fetcher: typeof fetch = fetch): Promise<ChangelogEntry[]> {
  if (cached) return cached;
  const request = fetcher("/changelog.json", { cache: "no-cache" })
    .then((res) => {
      if (!res.ok) throw new Error(`changelog ${res.status}`);
      return res.json();
    })
    .then((raw) => parseChangelog(raw))
    .catch((error) => {
      cached = null;
      throw error;
    });
  cached = request;
  return request;
}
