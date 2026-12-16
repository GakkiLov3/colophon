import type { Change, Note } from "@colophon/core";

export interface NoteDayGroup {
  date: string;
  notes: Note[];
}

export interface NoteMonthGroup {
  month: string;
  days: NoteDayGroup[];
}

/**
 * 小笺记录本：按「月 → 日」聚合，日期倒序、同日 slug 倒序。
 * 只做展示分组，不修改内容；提交与文件名规则在 core。
 */
export function groupNotesByMonth(notes: Note[]): NoteMonthGroup[] {
  const sorted = [...notes].sort(
    (a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug),
  );
  const months: NoteMonthGroup[] = [];
  for (const note of sorted) {
    const month = note.date.slice(0, 7);
    let monthGroup = months[months.length - 1];
    if (!monthGroup || monthGroup.month !== month) {
      monthGroup = { month, days: [] };
      months.push(monthGroup);
    }
    let dayGroup = monthGroup.days[monthGroup.days.length - 1];
    if (!dayGroup || dayGroup.date !== note.date) {
      dayGroup = { date: note.date, notes: [] };
      monthGroup.days.push(dayGroup);
    }
    dayGroup.notes.push(note);
  }
  return months;
}

export function noteTagCounts(notes: Note[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const note of notes) {
    for (const tag of note.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function filterNotesByTag(notes: Note[], tag: string | null): Note[] {
  if (!tag) return notes;
  return notes.filter((note) => note.tags.includes(tag));
}

/** 待发布草稿涉及的便笺 slug（基于现有 pending 路径，不读 storage） */
export function pendingNoteSlugs(pending: Change[], notesDir: string | null | undefined): Set<string> {
  const slugs = new Set<string>();
  if (!notesDir) return slugs;
  const root = `${notesDir.replace(/^\/+|\/+$/g, "")}/`;
  for (const change of pending) {
    if (!change.path.startsWith(root) || !change.path.endsWith(".md")) continue;
    const rest = change.path.slice(root.length, -3);
    if (rest && !rest.includes("/")) slugs.add(rest);
  }
  return slugs;
}

/** 切换主题前：草稿里是否有小笺改动 */
export function hasPendingNoteChanges(pending: Change[], notesDir: string | null | undefined): boolean {
  return pendingNoteSlugs(pending, notesDir).size > 0;
}

export function localDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return date;
  const next = new Date(y, m - 1, d + days);
  return localDateString(next);
}
