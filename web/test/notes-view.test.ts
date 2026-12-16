import assert from "node:assert/strict";
import test from "node:test";
import {
  filterNotesByTag,
  groupNotesByMonth,
  hasPendingNoteChanges,
  noteTagCounts,
  pendingNoteSlugs,
  shiftDate,
} from "../src/lib/notes-view.ts";

const note = (slug: string, date: string, tags: string[] = []) => ({
  slug,
  date,
  tags,
  body: slug,
});

test("groups notes by month then day, newest first, same-day slug desc", () => {
  const groups = groupNotesByMonth([
    note("20261130-0900", "2026-11-30"),
    note("20261216-0800", "2026-12-16"),
    note("20261216-1730", "2026-12-16"),
    note("20261201-1000", "2026-12-01"),
  ]);
  assert.deepEqual(
    groups.map((month) => ({
      month: month.month,
      days: month.days.map((day) => [day.date, day.notes.map((item) => item.slug)]),
    })),
    [
      {
        month: "2026-12",
        days: [
          ["2026-12-16", ["20261216-1730", "20261216-0800"]],
          ["2026-12-01", ["20261201-1000"]],
        ],
      },
      { month: "2026-11", days: [["2026-11-30", ["20261130-0900"]]] },
    ],
  );
});

test("tag counts and filtering", () => {
  const notes = [
    note("a", "2026-12-16", ["课堂", "灵感"]),
    note("b", "2026-12-15", ["课堂"]),
    note("c", "2026-12-14", []),
  ];
  assert.deepEqual(noteTagCounts(notes), [
    { tag: "课堂", count: 2 },
    { tag: "灵感", count: 1 },
  ]);
  assert.equal(filterNotesByTag(notes, "课堂").length, 2);
  assert.equal(filterNotesByTag(notes, null).length, 3);
  assert.equal(filterNotesByTag(notes, "不存在").length, 0);
});

test("pending path detection only counts note files under the notes root", () => {
  const pending = [
    { path: "src/content/notes/20261216-1730.md", content: "x" },
    { path: "src/content/posts/a.md", content: "y" },
    { path: "src/content/notes/nested/bad.md", content: "z" },
    { path: "src/content/notes/20261215-0800.md", content: null },
  ];
  assert.deepEqual([...pendingNoteSlugs(pending, "src/content/notes")], [
    "20261216-1730",
    "20261215-0800",
  ]);
  assert.equal(hasPendingNoteChanges(pending, "src/content/notes"), true);
  assert.equal(hasPendingNoteChanges(pending, null), false);
  assert.equal(hasPendingNoteChanges([pending[1]!], "src/content/notes"), false);
});

test("shiftDate handles today/yesterday shortcuts across month/year boundaries", () => {
  assert.equal(shiftDate("2026-03-01", -1), "2026-02-28");
  assert.equal(shiftDate("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftDate("2026-12-16", 0), "2026-12-16");
});
