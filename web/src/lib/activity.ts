import type { ActivityCommit, SiteActivity } from "@colophon/core";

/**
 * 工作台每日活动：把站点仓库 owner 的提交按浏览器本地时区归日，
 * 排成 GitHub 风格过去一年的 53 周热力图。
 * 这里只做纯计算与本地缓存；GitHub 读取在 core 的 getSiteActivity。
 */
export type ActivityLocale = "zh" | "en";
export type ActivityLevel = 0 | 1 | 2 | 3 | 4;

export interface ActivityDay {
  /** 本地日期 YYYY-MM-DD */
  date: string;
  count: number;
  level: ActivityLevel;
}

export interface ActivityMonthLabel {
  /** 列索引（0–52） */
  week: number;
  label: string;
  /** 右侧月份（如 1 日位于最后一周）右对齐，避免标签溢出热力图 */
  align?: "end";
}

export interface ActivityCalendar {
  /** 53 列（周）× 7 行（周日到周六）；窗口外的格子为 null */
  weeks: (ActivityDay | null)[][];
  months: ActivityMonthLabel[];
  /** 周日到周六的缩写；UI 只显示周一 / 周三 / 周五 */
  weekdays: string[];
  total: number;
  /** 窗口第一天（含）与最后一天（含），均为本地 YYYY-MM-DD */
  startDate: string;
  endDate: string;
  today: string;
}

export const ACTIVITY_CALENDAR_WEEKS = 53;
export const ACTIVITY_CACHE_VERSION = 1;
export const ACTIVITY_CACHE_TTL_MS = 30 * 60 * 1000;
export const ACTIVITY_CACHE_PREFIX = "colophon.activity.v1.";

const DAY_MS = 24 * 60 * 60 * 1000;

/** 用本地年月日拼日期键，避免 toISOString 被 UTC 偏移到前一天 / 后一天 */
export function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

/** 用 UTC 日历日序号算相差天数，规避夏令时 23 / 25 小时日 */
function dayNumber(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

export function activityLevel(count: number): ActivityLevel {
  if (!Number.isFinite(count) || count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count <= 4) return 3;
  return 4;
}

export function shiftActivityDate(dateKey: string, days: number): string {
  return localDateKey(addDays(parseDateKey(dateKey), days));
}

export function activityWeekdayLabels(locale: ActivityLocale): string[] {
  if (locale === "zh") return ["日", "一", "二", "三", "四", "五", "六"];
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
}

function formatMonthLabel(year: number, month: number, locale: ActivityLocale): string {
  if (locale === "zh") return `${month}月`;
  const label = new Date(year, month - 1, 1).toLocaleDateString("en-US", { month: "short" });
  return label;
}

export function formatActivityDayLabel(dateKey: string, locale: ActivityLocale): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  return date.toLocaleDateString(locale === "zh" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: locale === "zh" ? "long" : "short",
    day: "numeric",
    weekday: "short",
  });
}

export function activityCountText(count: number, locale: ActivityLocale): string {
  if (locale === "zh") return `${count} 次提交`;
  return `${count} ${count === 1 ? "commit" : "commits"}`;
}

export function formatActivityTooltip(
  day: Pick<ActivityDay, "date" | "count">,
  locale: ActivityLocale,
): string {
  return `${formatActivityDayLabel(day.date, locale)} · ${activityCountText(day.count, locale)}`;
}

/**
 * 生成最近 365 个本地日历日（含今天）的 53 周日历：
 * - 每列从周日到周六；窗口从 364 天前开始，周一前 / 今天后为 null；
 * - 无论今天是星期几都恰好 53 列；
 * - 按 authoredAt 的浏览器本地日期分桶，窗口外 / 非法时间忽略。
 */
export function buildActivityCalendar(
  commits: ActivityCommit[],
  now: Date = new Date(),
  locale: ActivityLocale = "zh",
): ActivityCalendar {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = addDays(today, -364);
  const endKey = localDateKey(today);
  const startKey = localDateKey(start);
  const firstWeekStart = addDays(start, -start.getDay());

  const counts = new Map<string, number>();
  for (const commit of commits) {
    if (!commit || typeof commit.sha !== "string" || typeof commit.authoredAt !== "string") continue;
    const instant = new Date(commit.authoredAt);
    if (Number.isNaN(instant.getTime())) continue;
    const key = localDateKey(instant);
    if (key < startKey || key > endKey) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const weeks: (ActivityDay | null)[][] = [];
  let total = 0;
  for (let week = 0; week < ACTIVITY_CALENDAR_WEEKS; week += 1) {
    const column: (ActivityDay | null)[] = [];
    for (let weekday = 0; weekday < 7; weekday += 1) {
      const date = addDays(firstWeekStart, week * 7 + weekday);
      const key = localDateKey(date);
      if (key < startKey || key > endKey) {
        column.push(null);
        continue;
      }
      const count = counts.get(key) ?? 0;
      total += count;
      column.push({ date: key, count, level: activityLevel(count) });
    }
    weeks.push(column);
  }

  const months: ActivityMonthLabel[] = [];
  const pushMonth = (week: number, monthKey: string) => {
    const [year, month] = monthKey.split("-").map(Number);
    const label = formatMonthLabel(year ?? 1970, month ?? 1, locale);
    months.push(
      week >= ACTIVITY_CALENDAR_WEEKS - 2
        ? { week, label, align: "end" }
        : { week, label },
    );
  };
  let lastMonth = "";
  for (let week = 0; week < weeks.length; week += 1) {
    const firstDay = weeks[week]?.find((day): day is ActivityDay => day !== null);
    if (!firstDay) continue;
    const monthKey = firstDay.date.slice(0, 7);
    if (monthKey === lastMonth) continue;
    lastMonth = monthKey;
    pushMonth(week, monthKey);
  }
  // 当前月若从周日/周中开始，所在周的第一个有效日期可能仍是上月；
  // 最后一周之后没有下一周可补标签，因此显式补上当前不满的月份。
  const endMonth = endKey.slice(0, 7);
  if (lastMonth !== endMonth) {
    let endWeek = ACTIVITY_CALENDAR_WEEKS - 1;
    for (let week = weeks.length - 1; week >= 0; week -= 1) {
      const day = weeks[week]?.find((item): item is ActivityDay => item !== null);
      if (day) {
        endWeek = week;
        break;
      }
    }
    pushMonth(endWeek, endMonth);
  }

  return {
    weeks,
    months,
    weekdays: activityWeekdayLabels(locale),
    total,
    startDate: startKey,
    endDate: endKey,
    today: endKey,
  };
}

export interface ActivityCacheRecord {
  version: typeof ACTIVITY_CACHE_VERSION;
  headSha: string;
  savedAt: number;
  data: SiteActivity;
}

export function activityCacheKey(owner: string, repo: string): string {
  return `${ACTIVITY_CACHE_PREFIX}${owner}/${repo}`;
}

/**
 * 缓存只在自己的 headSha 与 TTL 内有效：
 * 发布 / 设置 / 换主题 / 回退会产生新 commit，headSha 一变就失效重取。
 */
export function readActivityCache(
  owner: string,
  repo: string,
  headSha: string | undefined,
  now: number = Date.now(),
): SiteActivity | null {
  try {
    const raw = localStorage.getItem(activityCacheKey(owner, repo));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActivityCacheRecord>;
    if (!parsed || parsed.version !== ACTIVITY_CACHE_VERSION) return null;
    if (typeof parsed.headSha !== "string" || parsed.headSha !== (headSha ?? "")) return null;
    if (typeof parsed.savedAt !== "number" || !Number.isFinite(parsed.savedAt)) return null;
    const age = now - parsed.savedAt;
    if (age < 0 || age >= ACTIVITY_CACHE_TTL_MS) return null;
    const payload = parsed.data;
    if (!payload || !Array.isArray(payload.commits) || typeof payload.truncated !== "boolean") {
      return null;
    }
    const commits: ActivityCommit[] = [];
    for (const item of payload.commits) {
      if (
        !item ||
        typeof item.sha !== "string" ||
        item.sha.length === 0 ||
        typeof item.authoredAt !== "string" ||
        Number.isNaN(Date.parse(item.authoredAt))
      ) {
        // 结构损坏的缓存整体作废，不能用残缺数据冒充完整年度活动
        return null;
      }
      commits.push({ sha: item.sha, authoredAt: item.authoredAt });
    }
    return { commits, truncated: payload.truncated };
  } catch {
    return null;
  }
}

export function writeActivityCache(
  owner: string,
  repo: string,
  headSha: string | undefined,
  data: SiteActivity,
  now: number = Date.now(),
): void {
  try {
    const record: ActivityCacheRecord = {
      version: ACTIVITY_CACHE_VERSION,
      headSha: headSha ?? "",
      savedAt: now,
      data: {
        commits: data.commits.map((item) => ({ sha: item.sha, authoredAt: item.authoredAt })),
        truncated: data.truncated === true,
      },
    };
    localStorage.setItem(activityCacheKey(owner, repo), JSON.stringify(record));
  } catch {
    // localStorage 不可用或配额满：忽略缓存失败，不影响热力图
  }
}

export function clearActivityCache(owner: string, repo: string): void {
  try {
    localStorage.removeItem(activityCacheKey(owner, repo));
  } catch {
    // ignore
  }
}

export function clearAllActivityCaches(): void {
  try {
    const prefix = ACTIVITY_CACHE_PREFIX;
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) keys.push(key);
    }
    for (const key of keys) localStorage.removeItem(key);
  } catch {
    // localStorage 不可用：无需清理
  }
}
