import assert from "node:assert/strict";
import test from "node:test";
import {
  STAR_API_PATH,
  fetchStarred,
  putStar,
  readStarDone,
  starStorageKey,
  writeStarDone,
} from "../src/lib/star.ts";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

test("star storage is per GitHub login and tolerates storage failures", () => {
  const store = memoryStorage();
  assert.equal(starStorageKey("alice"), "colophon.star.done.alice");
  assert.equal(readStarDone("alice", store), false);
  writeStarDone("alice", store);
  assert.equal(readStarDone("alice", store), true);
  assert.equal(readStarDone("bob", store), false);

  const broken = {
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
  };
  assert.equal(readStarDone("alice", broken), false);
  writeStarDone("alice", broken);
  assert.equal(readStarDone("", store), false);
});

test("fetchStarred GETs user star status and maps 204 vs 404 vs errors", async () => {
  const calls: string[] = [];
  const ok = await fetchStarred(async <T,>(method: string, path: string): Promise<T> => {
    calls.push(`${method} ${path}`);
    return undefined as T;
  });
  assert.equal(ok, true);
  assert.deepEqual(calls, [`GET ${STAR_API_PATH}`]);

  const notStarred = await fetchStarred(async () => {
    throw Object.assign(new Error("Not Found"), { status: 404, code: "not_found" });
  });
  assert.equal(notStarred, false);

  const denied = await fetchStarred(async () => {
    throw Object.assign(new Error("Forbidden"), { status: 403 });
  });
  assert.equal(denied, null);
});

test("putStar only issues one PUT and never DELETEs or retries", async () => {
  const calls: string[] = [];
  const ok = await putStar(async <T,>(method: string, path: string): Promise<T> => {
    calls.push(`${method} ${path}`);
    return undefined as T;
  });
  assert.equal(ok.ok, true);
  assert.deepEqual(calls, [`PUT ${STAR_API_PATH}`]);

  let attempts = 0;
  const failed = await putStar(async () => {
    attempts += 1;
    throw new Error("network down");
  });
  assert.deepEqual(failed, { ok: false });
  assert.equal(attempts, 1);
});
