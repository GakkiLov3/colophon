import assert from "node:assert/strict";
import test from "node:test";
import { readCache } from "../src/lib/cache.ts";
import { writePending } from "../src/lib/pending.ts";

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
