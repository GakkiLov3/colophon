import assert from "node:assert/strict";
import test from "node:test";
import {
  ACTIVITY_CACHE_TTL_MS,
  activityCacheKey,
  activityCountText,
  activityLevel,
  buildActivityCalendar,
  clearActivityCache,
  formatActivityTooltip,
  localDateKey,
  readActivityCache,
  shiftActivityDate,
  writeActivityCache,
  type ActivityDay,
} from "../src/lib/activity.ts";

class MemoryStorage {
  private data = new Map<string, string>();
  get length(): number {
    return this.data.size;
  }
  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null;
  }
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  clear(): void {
    this.data.clear();
  }
}

(globalThis as unknown as { localStorage: MemoryStorage }).localStorage = new MemoryStorage();

function findDay(
  calendar: ReturnType<typeof buildActivityCalendar>,
  date: string,
): ActivityDay | null {
  for (const week of calendar.weeks) {
    for (const day of week) {
      if (day?.date === date) return day;
    }
  }
  return null;
}

test("activity levels use 0 / 1 / 2 / 3–4 / ≥5 thresholds", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 12].map(activityLevel), [0, 1, 2, 3, 3, 4, 4]);
});

test("calendar always has 53 weeks × 7 days and covers 365 local dates", () => {
  for (let offset = 0; offset < 7; offset += 1) {
    const now = new Date(2026, 11, 13 + offset, 12, 0, 0); // 2026-12-13（周日）起一整周
    const calendar = buildActivityCalendar([], now, "zh");
    assert.equal(calendar.weeks.length, 53);
    assert.equal(calendar.weeks.every((week) => week.length === 7), true);
    const days = calendar.weeks.flat().filter((day): day is ActivityDay => day !== null);
    assert.equal(days.length, 365);
    assert.equal(calendar.startDate, localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 364)));
    assert.equal(calendar.endDate, localDateKey(now));
    assert.equal(calendar.total, 0);
  }

  const anchor = buildActivityCalendar([], new Date(2026, 11, 16, 12, 0, 0), "zh");
  assert.equal(anchor.startDate, "2025-12-17");
  assert.equal(anchor.endDate, "2026-12-16");
  assert.equal(anchor.weeks[0]?.[0], null);
  assert.equal(anchor.weeks[0]?.[3]?.date, "2025-12-17");
  assert.equal(anchor.weeks[52]?.[3]?.date, "2026-12-16");
  assert.equal(anchor.weeks[52]?.[4], null);
  assert.equal(anchor.months[0]?.label, "12月");
  assert.equal(anchor.months[anchor.months.length - 1]?.label, "12月");
  assert.equal(
    anchor.months.every((month, index) => index === 0 || month.week > (anchor.months[index - 1]?.week ?? -1)),
    true,
  );
});

test("calendar month labels include the current partial month when it starts mid-week", () => {
  const dec1 = buildActivityCalendar([], new Date(2026, 11, 1, 12, 0, 0), "en");
  assert.equal(dec1.months[dec1.months.length - 1]?.label, "Dec");
  assert.equal(dec1.months[dec1.months.length - 1]?.week, 52);
  assert.equal(dec1.months[dec1.months.length - 1]?.align, "end");
  assert.equal(dec1.months[dec1.months.length - 2]?.label, "Nov");

  const jan1 = buildActivityCalendar([], new Date(2026, 0, 1, 12, 0, 0), "zh");
  assert.equal(jan1.months[jan1.months.length - 1]?.label, "1月");
  assert.equal(jan1.months[jan1.months.length - 1]?.week, 52);
});

test("commits bucket by browser-local day, count duplicates, and ignore invalid/out-of-window dates", () => {
  const now = new Date(2026, 11, 16, 12, 0, 0);
  const early = new Date(2026, 11, 16, 0, 15, 0);
  const late = new Date(2026, 11, 16, 23, 45, 0);
  const previous = new Date(2026, 11, 15, 23, 50, 0);
  const commits = [
    { sha: "a", authoredAt: early.toISOString() },
    { sha: "b", authoredAt: late.toISOString() },
    { sha: "c", authoredAt: previous.toISOString() },
    { sha: "bad", authoredAt: "not-a-date" },
    { sha: "too-old", authoredAt: new Date(2025, 11, 16, 23, 0, 0).toISOString() },
    { sha: "too-new", authoredAt: new Date(2026, 11, 17, 0, 1, 0).toISOString() },
  ];
  const calendar = buildActivityCalendar(commits, now, "zh");
  assert.equal(calendar.total, 3);
  assert.deepEqual(findDay(calendar, "2026-12-16"), {
    date: "2026-12-16",
    count: 2,
    level: 2,
  });
  assert.equal(findDay(calendar, "2026-12-15")?.count, 1);
  assert.equal(findDay(calendar, "2025-12-16"), null);
  assert.equal(findDay(calendar, "2026-12-17"), null);
  assert.equal(formatActivityTooltip(findDay(calendar, "2026-12-16")!, "zh").includes("2 次提交"), true);
  assert.equal(formatActivityTooltip(findDay(calendar, "2026-12-16")!, "en").includes("2 commits"), true);
});

test("level 4 is reached at 5 commits and tooltip/count labels are localized", () => {
  const now = new Date(2026, 5, 10, 12, 0, 0);
  const commits = Array.from({ length: 5 }, (_, index) => ({
    sha: `s${index}`,
    authoredAt: new Date(2026, 5, 10, 9, index).toISOString(),
  }));
  const calendar = buildActivityCalendar(commits, now, "en");
  assert.equal(findDay(calendar, "2026-06-10")?.level, 4);
  assert.equal(calendar.total, 5);
  assert.equal(activityCountText(1, "en"), "1 commit");
  assert.equal(activityCountText(5, "zh"), "5 次提交");
  assert.equal(formatActivityTooltip(findDay(calendar, "2026-06-10")!, "en").includes("Wed"), true);
  assert.equal(calendar.months[calendar.months.length - 1]?.label, "Jun");
});

test("shiftActivityDate crosses month, year, and leap boundaries in local dates", () => {
  assert.equal(shiftActivityDate("2026-03-01", -1), "2026-02-28");
  assert.equal(shiftActivityDate("2024-03-01", -1), "2024-02-29");
  assert.equal(shiftActivityDate("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftActivityDate("2026-01-01", -7), "2025-12-25");
});

test("English activity total uses singular for one commit", async () => {
  (globalThis as unknown as { document: unknown }).document = {
    documentElement: { lang: "" },
  };
  const { setLocale, t } = await import("../src/lib/i18n.ts");
  setLocale("en");
  assert.equal(t("activity.totalOne", { n: 1 }), "1 commit in the past year");
  assert.equal(t("activity.total", { n: 2 }), "2 commits in the past year");
  setLocale("zh");
  assert.equal(t("activity.totalOne", { n: 1 }), "过去一年共 1 次提交");
  assert.equal(t("activity.total", { n: 5 }), "过去一年共 5 次提交");
});

test("activity cache is reused only for the same headSha and within TTL", () => {
  localStorage.clear();
  const now = 1_000_000;
  const data = {
    commits: [{ sha: "a", authoredAt: "2026-12-16T00:00:00Z" }],
    truncated: false,
  };
  writeActivityCache("Alice", "site", "head-1", data, now);
  assert.deepEqual(readActivityCache("Alice", "site", "head-1", now + 1), data);
  assert.equal(readActivityCache("Alice", "site", "head-2", now + 1), null);
  assert.equal(readActivityCache("Alice", "site", "head-1", now + ACTIVITY_CACHE_TTL_MS), null);
  assert.equal(readActivityCache("Alice", "other", "head-1", now + 1), null);

  // 发布 / 上传 / 设置提交推进 headSha 后，缓存必须失效
  writeActivityCache("Alice", "site", "head-2", { commits: [], truncated: false }, now + 200);
  assert.equal(readActivityCache("Alice", "site", "head-1", now + 300), null);
  assert.deepEqual(readActivityCache("Alice", "site", "head-2", now + 300), {
    commits: [],
    truncated: false,
  });

  localStorage.setItem(activityCacheKey("Alice", "site"), "{bad json");
  assert.equal(readActivityCache("Alice", "site", "head-2", now + 300), null);

  writeActivityCache("Alice", "site", "head-2", data, now + 400);
  const key = activityCacheKey("Alice", "site");
  const valid = JSON.parse(localStorage.getItem(key)!) as {
    data: { commits: unknown[]; truncated: boolean };
  };
  valid.data.commits.push({ sha: "broken", authoredAt: "not-a-date" });
  localStorage.setItem(key, JSON.stringify(valid));
  assert.equal(readActivityCache("Alice", "site", "head-2", now + 500), null);

  valid.data.commits.splice(1, 1, { sha: "", authoredAt: "2026-12-16T00:00:00Z" });
  localStorage.setItem(key, JSON.stringify(valid));
  assert.equal(readActivityCache("Alice", "site", "head-2", now + 500), null);

  clearActivityCache("Alice", "site");
  assert.equal(localStorage.getItem(key), null);
});
