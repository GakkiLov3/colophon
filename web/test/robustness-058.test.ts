import assert from "node:assert/strict";
import test from "node:test";
import { readCache } from "../src/lib/cache.ts";
import { choosePendingSnapshot, pendingSourceFollowsMemory, selectPendingBaseForDraft, writePending } from "../src/lib/pending.ts";

function installStorage(options: { throwOnSet?: boolean; data?: Map<string, string> } = {}) {
  const data = options.data ?? new Map<string, string>();
  const storage = {
    get length() {
      return data.size;
    },
    key(index: number) {
      return [...data.keys()][index] ?? null;
    },
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (options.throwOnSet) throw new DOMException("quota", "QuotaExceededError");
      data.set(key, value);
    },
    removeItem(key: string) {
      data.delete(key);
    },
  };
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
  return data;
}

test("cache rejects malformed snapshots instead of wedging boot", () => {
  const data = new Map<string, string>();
  data.set("colophon.state.v3.alice/site", JSON.stringify({ version: 3, site: { owner: "alice", repo: "site", manifest: {} }, state: {} }));
  installStorage({ data });
  assert.equal(readCache("alice", "site"), null);
});

test("writePending reports quota failure so callers keep in-memory edits", () => {
  installStorage({ throwOnSet: true });
  assert.equal(writePending("alice", "site", [{ path: "src/content/posts/a.md", content: "hi" }]), false);
});

function validSnapshot() {
  const manifest = { content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" } };
  const site = { owner: "alice", repo: "site", manifest };
  return {
    version: 3,
    savedAt: 1,
    site,
    state: {
      site,
      profile: { name: "林小满", tagline: "", avatar: "", bio: "", email: "", social: [] },
      options: {},
      lastRun: null,
      posts: [{ slug: "a", title: "A", published: "2026-01-01", description: "", tags: [], cover: "", body: "" }],
      projects: [{ slug: "p", title: "P", cover: "", link: "", description: "", order: 1, body: "" }],
      notes: [{ slug: "n", date: "2026-01-01", body: "" }],
    },
  };
}

test("cache accepts a valid snapshot and rejects malformed nested state fields", () => {
  const valid = validSnapshot();
  const validData = new Map([["colophon.state.v3.alice/site", JSON.stringify(valid)]]);
  installStorage({ data: validData });
  assert.ok(readCache("alice", "site"));

  for (const mutate of [
    (snapshot: ReturnType<typeof validSnapshot>) => { (snapshot.state as Record<string, unknown>).broken = "oops"; },
    (snapshot: ReturnType<typeof validSnapshot>) => { (snapshot.state as { posts: unknown[] }).posts = [null]; },
    (snapshot: ReturnType<typeof validSnapshot>) => { (snapshot.state as { projects: unknown[] }).projects = [{ slug: "p" }]; },
    (snapshot: ReturnType<typeof validSnapshot>) => { (snapshot.state as { notes: unknown[] }).notes = [{ slug: "n" }]; },
    (snapshot: ReturnType<typeof validSnapshot>) => { (snapshot.state.profile.social as unknown[]).push("bad"); },
  ]) {
    const snapshot = validSnapshot();
    mutate(snapshot);
    installStorage({ data: new Map([["colophon.state.v3.alice/site", JSON.stringify(snapshot)]]) });
    assert.equal(readCache("alice", "site"), null);
  }
});

test("memory draft stays authoritative after a quota failure while storage still holds an older snapshot", () => {
  const stale = [{ path: "src/content/notes/old.md", content: "old" }];
  const memory = [{ path: "src/content/notes/new.md", content: "new" }];
  const fromMemory = pendingSourceFollowsMemory(true, true, false);
  assert.equal(fromMemory, true);
  const chosen = choosePendingSnapshot({
    fromMemory,
    memory: { changes: memory, baseSha: "head-new" },
    storage: { changes: stale, baseSha: "head-old" },
  });
  assert.deepEqual(chosen, { changes: memory, baseSha: "head-new" });

  // A takeover explicitly re-reads shared storage rather than another tab's stale memory.
  const takeover = pendingSourceFollowsMemory(true, true, true);
  assert.equal(takeover, false);
  const afterTakeover = choosePendingSnapshot({
    fromMemory: takeover,
    memory: { changes: memory, baseSha: "head-new" },
    storage: { changes: stale, baseSha: "head-old" },
  });
  assert.deepEqual(afterTakeover, { changes: stale, baseSha: "head-old" });
});

test("publishing uses an in-memory base advanced after quota failure instead of stale stored base", () => {
  // storage is stuck at A; adoptOwnCommit / applyPublishRemote advanced only pendingBaseRef to B.
  assert.equal(selectPendingBaseForDraft("B", "A", true), "B");
  // after losing the lease, shared storage is the only source of truth.
  assert.equal(selectPendingBaseForDraft("B", "A", false), "A");
  assert.equal(selectPendingBaseForDraft(null, "A", true), "A");
  assert.equal(selectPendingBaseForDraft(null, null, true), null);
});
