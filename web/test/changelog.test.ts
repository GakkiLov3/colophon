import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { APP_VERSION } from "../src/lib/feedback.ts";
import {
  formatUpdateDate,
  loadChangelog,
  parseChangelog,
  readLastLogin,
  updatesForLogin,
  writeLastLogin,
  type ChangelogEntry,
} from "../src/lib/changelog.ts";

const raw = JSON.parse(readFileSync(new URL("../public/changelog.json", import.meta.url), "utf8"));

test("bundled changelog.json is valid, bilingual and newest first", () => {
  const entries = parseChangelog(raw);
  assert.ok(entries.length >= 8);
  assert.equal(entries[0]?.id, APP_VERSION);
  assert.equal(entries[0]?.version, APP_VERSION);
  assert.equal(new Set(entries.map((entry) => entry.id)).size, entries.length);
  for (const entry of entries) {
    assert.ok(entry.title.zh && entry.title.en);
    assert.ok(entry.highlights.zh.length > 0 && entry.highlights.en.length > 0);
    assert.ok(Number.isFinite(Date.parse(entry.publishedAt)));
  }
  for (let i = 1; i < entries.length; i += 1) {
    assert.ok(Date.parse(entries[i - 1]!.publishedAt) >= Date.parse(entries[i]!.publishedAt));
  }
});

test("parseChangelog drops malformed and duplicate entries and sorts by publish time", () => {
  const entries = parseChangelog([
    { id: "old", version: "0.1", publishedAt: "2026-01-01T00:00:00Z", title: { zh: "旧", en: "Old" }, highlights: { zh: ["a"], en: ["b"] } },
    { id: "new", version: "0.2", publishedAt: "2026-02-01T00:00:00Z", title: { zh: "新", en: "New" }, highlights: { zh: ["a"], en: ["b"] } },
    { id: "new", version: "0.2", publishedAt: "2026-03-01T00:00:00Z", title: { zh: "重", en: "Dup" }, highlights: { zh: ["a"], en: ["b"] } },
    { id: "bad-date", version: "0.3", publishedAt: "not-a-date", title: { zh: "坏", en: "Bad" }, highlights: { zh: ["a"], en: ["b"] } },
    { id: "missing-en", version: "0.4", publishedAt: "2026-04-01T00:00:00Z", title: { zh: "缺" }, highlights: { zh: ["a"], en: ["b"] } },
    { id: "empty-list", version: "0.5", publishedAt: "2026-04-01T00:00:00Z", title: { zh: "空", en: "Empty" }, highlights: { zh: [], en: ["b"] } },
  ]);
  assert.deepEqual(entries.map((entry) => entry.id), ["new", "old"]);
  assert.deepEqual(parseChangelog({}), []);
});

const entry = (id: string, publishedAt: string): ChangelogEntry => ({
  id,
  version: id,
  publishedAt,
  title: { zh: id, en: id },
  highlights: { zh: ["x"], en: ["x"] },
});

const entries = [
  entry("0.3", "2026-03-03T00:00:00Z"),
  entry("0.1", "2026-01-01T00:00:00Z"),
  entry("0.2", "2026-02-02T00:00:00Z"),
];

test("first or invalid last login shows only the latest entry", () => {
  assert.deepEqual(updatesForLogin(entries, null), { entries: [entries[0]], hasNew: true });
  assert.deepEqual(updatesForLogin(entries, "garbage"), { entries: [entries[0]], hasNew: true });
  assert.deepEqual(updatesForLogin([], null), { entries: [], hasNew: false });
});

test("login updates include entries published after the previous login, fallback to latest", () => {
  const recent = updatesForLogin(entries, "2026-02-10T00:00:00Z");
  assert.deepEqual(recent.entries.map((item) => item.id), ["0.3"]);
  assert.equal(recent.hasNew, true);

  const many = updatesForLogin(entries, "2026-01-15T00:00:00Z");
  assert.deepEqual(many.entries.map((item) => item.id), ["0.3", "0.2"]);
  assert.equal(many.hasNew, true);

  const none = updatesForLogin(entries, "2026-04-01T00:00:00Z");
  assert.deepEqual(none.entries.map((item) => item.id), ["0.3"]);
  assert.equal(none.hasNew, false);
});

test("last login is stored per GitHub login with tolerant storage", () => {
  const memory = new Map<string, string>();
  const storage = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value);
    },
  };
  const stamp = "2026-12-17T01:30:00Z";
  assert.equal(writeLastLogin("Alice", stamp, storage), true);
  assert.equal(readLastLogin("alice", storage), stamp);
  assert.equal(readLastLogin("bob", storage), null);
  assert.equal(writeLastLogin("alice", "bad", storage), false);
  assert.equal(readLastLogin("alice", {
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
  }), null);
});

test("loadChangelog validates and retries after a failed request", async () => {
  let calls = 0;
  const fake = (async () => {
    calls += 1;
    if (calls === 1) return { ok: false, status: 503, json: async () => [] } as Response;
    return { ok: true, status: 200, json: async () => raw } as Response;
  }) as typeof fetch;
  await assert.rejects(() => loadChangelog(fake));
  const loaded = await loadChangelog(fake);
  assert.equal(loaded[0]?.id, APP_VERSION);
  assert.equal(calls, 2);
  const again = await loadChangelog(fake);
  assert.equal(again.length, loaded.length);
  assert.equal(calls, 2);
});

test("formatUpdateDate uses locale and UTC date", () => {
  assert.ok(formatUpdateDate("2026-12-17T01:30:00Z", "zh").includes("2026"));
  assert.ok(formatUpdateDate("2026-12-17T01:30:00Z", "en").includes("2026"));
  assert.equal(formatUpdateDate("not-a-date", "en"), "not-a-date");
});
