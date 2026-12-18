import assert from "node:assert/strict";
import test from "node:test";
import { claimLease, readLease, releaseLease } from "../src/lib/tabSync.ts";

test("lease acquisition falls back to in-memory state when localStorage throws", async () => {
  const original = (globalThis as { localStorage?: Storage }).localStorage;
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem() { throw new Error("storage blocked"); },
    setItem() { throw new Error("storage blocked"); },
    removeItem() { throw new Error("storage blocked"); },
  };
  try {
    const lease = await claimLease("blocked", "site", "tab-memory", { settleMs: 1 });
    assert.equal(lease?.tabId, "tab-memory");
    assert.equal(readLease("blocked", "site")?.tabId, "tab-memory");
    releaseLease("blocked", "site", "tab-memory", lease!.epoch);
    assert.equal(readLease("blocked", "site"), null);
  } finally {
    (globalThis as { localStorage?: unknown }).localStorage = original;
  }
});
