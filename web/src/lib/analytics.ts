/**
 * 访问统计走用户自己的 GoatCounter：我们只存只读 key 到 sessionStorage，
 * 请求从浏览器直连，服务端不接触、不落库。
 */
export interface SiteStats {
  today: number;
  week: number;
  total: number;
}

const KEY = "colophon.goatkey";
const VALID_CODE = /^[a-z0-9-]+$/i;

function normalizeCode(code: string): string {
  const trimmed = code.trim();
  return VALID_CODE.test(trimmed) ? trimmed : "";
}

export function getAnalyticsKey(): string {
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function setAnalyticsKey(value: string): void {
  try {
    if (value.trim() === "") sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, value.trim());
  } catch {
    // 隐私模式或存储被禁用：统计 key 只影响当前页面的 GoatCounter 读取，不阻断保存设置
  }
}

export function hasAnalyticsKey(): boolean {
  return getAnalyticsKey() !== "";
}

export function dashboardUrl(code: string): string {
  const clean = normalizeCode(code);
  return clean ? `https://${clean}.goatcounter.com` : "";
}

function day(offset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const dayOfMonth = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${dayOfMonth}`;
}

function totalOf(payload: unknown): number | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  const total = record.total;
  if (typeof total === "number") return total;
  if (Array.isArray(total) && total.length > 0) {
    const first = total[0] as Record<string, unknown>;
    if (typeof first.count === "number") return first.count;
  }
  if (typeof record.count === "number") return record.count;
  return null;
}

async function get(code: string, key: string, start?: string): Promise<number | null> {
  const url = new URL(`https://${code}.goatcounter.com/api/v0/stats/total`);
  if (start) url.searchParams.set("start", start);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) return null;
  return totalOf(await response.json());
}

export async function fetchStats(code: string, key: string): Promise<SiteStats | null> {
  const clean = normalizeCode(code);
  if (!clean || !key) return null;
  try {
    const [today, week, total] = await Promise.all([get(clean, key, day(0)), get(clean, key, day(-6)), get(clean, key)]);
    if (today === null && week === null && total === null) return null;
    return { today: today ?? 0, week: week ?? 0, total: total ?? 0 };
  } catch {
    return null;
  }
}
