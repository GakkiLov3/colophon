import assert from "node:assert/strict";
import test from "node:test";
import {
  LEASE_TTL_MS,
  activeLease,
  claimLease,
  leaseKey,
  parseSiteKey,
  readLease,
  releaseLease,
  renewLease,
  sameSite,
  siteKey,
} from "../src/lib/tabSync.ts";
import {
  clearAllPending,
  clearPending,
  pendingBaseKey,
  pendingKey,
  readPending,
  readPendingBase,
  writePending,
  writePendingBase,
} from "../src/lib/pending.ts";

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

test("site key helpers are case-insensitive and parse owner/repo", () => {
  assert.equal(siteKey("GakkiLov3", "My-Site"), "gakkilov3/my-site");
  assert.equal(sameSite({ owner: "A", repo: "B" }, { owner: "a", repo: "b" }), true);
  assert.equal(sameSite({ owner: "A", repo: "B" }, { owner: "a", repo: "c" }), false);
  assert.deepEqual(parseSiteKey("alice/notes"), { owner: "alice", repo: "notes" });
  assert.equal(parseSiteKey("bad"), null);
  assert.equal(parseSiteKey(null), null);
});

test("pending drafts keep a base HEAD and clearing removes both", () => {
  const owner = "alice";
  const repo = "notes";
  writePending(owner, repo, [{ path: "src/content/posts/a.md", content: "local" }]);
  writePendingBase(owner, repo, "abc1234");
  assert.deepEqual(readPending(owner, repo), [{ path: "src/content/posts/a.md", content: "local" }]);
  assert.equal(readPendingBase(owner, repo), "abc1234");
  writePending(owner, repo, []);
  assert.equal(localStorage.getItem(pendingKey(owner, repo)), null);
  assert.equal(localStorage.getItem(pendingBaseKey(owner, repo)), null);
  assert.equal(readPendingBase(owner, repo), null);

  writePending(owner, repo, [{ path: "src/content/posts/a.md", content: "local" }]);
  writePendingBase(owner, repo, "abc1234");
  clearPending(owner, repo);
  assert.deepEqual(readPending(owner, repo), []);
  assert.equal(readPendingBase(owner, repo), null);

  writePending("bob", "site", [{ path: "src/data/profile.json", content: "{}" }]);
  writePendingBase("bob", "site", "def5678");
  clearAllPending();
  assert.deepEqual(readPending("alice", "notes"), []);
  assert.equal(readPendingBase("bob", "site"), null);
});

test("a valid lease blocks another tab and expires for takeover", async () => {
  localStorage.clear();
  let now = 1_000;
  const clock = () => now;
  const first = await claimLease("alice", "notes", "tab-a", { now: clock, settleMs: 0 });
  assert.equal(first?.epoch, 1);
  assert.equal(activeLease("alice", "notes", now)?.tabId, "tab-a");

  const blocked = await claimLease("alice", "notes", "tab-b", { now: clock, settleMs: 0 });
  assert.equal(blocked, null);
  assert.equal(readLease("alice", "notes")?.tabId, "tab-a");

  now += LEASE_TTL_MS + 1;
  assert.equal(activeLease("alice", "notes", now), null);
  const second = await claimLease("alice", "notes", "tab-b", { now: clock, settleMs: 0 });
  assert.equal(second?.tabId, "tab-b");
  assert.equal(second?.epoch, 2);
});

test("force takeover bumps epoch and stale owner cannot renew or release the new lease", async () => {
  localStorage.clear();
  let now = 2_000;
  const clock = () => now;
  const first = await claimLease("alice", "notes", "tab-a", { now: clock, settleMs: 0 });
  assert.ok(first);
  const second = await claimLease("alice", "notes", "tab-b", { force: true, now: clock, settleMs: 0 });
  assert.ok(second);
  assert.equal(second.tabId, "tab-b");
  assert.equal(second.epoch, first.epoch + 1);
  assert.equal(renewLease("alice", "notes", "tab-a", first.epoch, now), null);
  releaseLease("alice", "notes", "tab-a", first.epoch);
  assert.equal(activeLease("alice", "notes", now)?.tabId, "tab-b");
  releaseLease("alice", "notes", "tab-b", second.epoch);
  assert.equal(readLease("alice", "notes"), null);
});

test("renewal extends expiry only for the owner's current epoch", async () => {
  localStorage.clear();
  let now = 3_000;
  const clock = () => now;
  const lease = await claimLease("alice", "notes", "tab-a", { now: clock, settleMs: 0 });
  assert.ok(lease);
  now += 2_000;
  const renewed = renewLease("alice", "notes", "tab-a", lease.epoch, now);
  assert.equal(renewed?.expiresAt, now + LEASE_TTL_MS);
  assert.equal(activeLease("alice", "notes", now + LEASE_TTL_MS - 1)?.tabId, "tab-a");
  assert.equal(renewLease("alice", "notes", "tab-a", lease.epoch + 1, now), null);
});

test("force takeover rewrites over a stale in-flight heartbeat renewal", async () => {
  localStorage.clear();
  let now = 4_000;
  const clock = () => now;
  const first = await claimLease("alice", "notes", "tab-a", { now: clock, settleMs: 0 });
  assert.ok(first);
  const stale: ReturnType<typeof readLease> = { tabId: "tab-a", epoch: first.epoch, expiresAt: now + LEASE_TTL_MS };
  const holder = localStorage as unknown as {
    setItem: (key: string, value: string) => void;
  };
  const originalSetItem = holder.setItem.bind(holder);
  let sabotaged = false;
  holder.setItem = (key: string, value: string) => {
    originalSetItem(key, value);
    if (!sabotaged && key === leaseKey("alice", "notes") && value.includes('"tab-b"')) {
      sabotaged = true;
      // 模拟旧标签页在新租约写入后瞬间完成一次旧 epoch 的续约回写
      originalSetItem(key, JSON.stringify(stale));
    }
  };
  try {
    const next = await claimLease("alice", "notes", "tab-b", { force: true, now: clock, settleMs: 0 });
    assert.ok(next);
    assert.equal(next.tabId, "tab-b");
    assert.equal(next.epoch, first.epoch + 1);
    assert.equal(readLease("alice", "notes")?.tabId, "tab-b");
    assert.equal(sabotaged, true);
  } finally {
    holder.setItem = originalSetItem;
  }
});

test("concurrent claim attempts leave at most one owner", async () => {
  localStorage.clear();
  const now = () => 5_000;
  const [a, b] = await Promise.all([
    claimLease("alice", "notes", "tab-a", { now, settleMs: 15 }),
    claimLease("alice", "notes", "tab-b", { now, settleMs: 15 }),
  ]);
  assert.equal([a, b].filter(Boolean).length <= 1, true);
  if (a) assert.equal(readLease("alice", "notes")?.tabId, "tab-a");
  else if (b) assert.equal(readLease("alice", "notes")?.tabId, "tab-b");
  assert.equal(localStorage.getItem(leaseKey("alice", "notes")) !== null, a !== null || b !== null);
});
