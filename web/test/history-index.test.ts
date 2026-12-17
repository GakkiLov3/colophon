import assert from "node:assert/strict";
import test from "node:test";
import {
  NAV_INDEX_KEY,
  readGuardIndex,
  readNavigationApiIndex,
  resolveIncomingIndex,
  withGuardIndex,
} from "../src/lib/history-index.ts";

test("readGuardIndex only accepts non-negative integer indexes", () => {
  assert.equal(readGuardIndex({ [NAV_INDEX_KEY]: 3 }), 3);
  assert.equal(readGuardIndex({ [NAV_INDEX_KEY]: 0 }), 0);
  for (const state of [
    null,
    undefined,
    "#/site",
    [],
    { [NAV_INDEX_KEY]: -1 },
    { [NAV_INDEX_KEY]: 1.5 },
    { [NAV_INDEX_KEY]: "2" },
    { [NAV_INDEX_KEY]: Number.NaN },
    { [NAV_INDEX_KEY]: Number.POSITIVE_INFINITY },
  ]) {
    assert.equal(readGuardIndex(state), null);
  }
  const hostile = Object.defineProperty({}, NAV_INDEX_KEY, {
    get() {
      throw new Error("blocked");
    },
  });
  assert.equal(readGuardIndex(hostile), null);
});

test("withGuardIndex preserves existing state keys and ignores malformed state containers", () => {
  const merged = withGuardIndex({ scroll: 120, nested: { a: 1 }, [NAV_INDEX_KEY]: 1 }, 4);
  assert.deepEqual(merged, { scroll: 120, nested: { a: 1 }, [NAV_INDEX_KEY]: 4 });
  assert.deepEqual(withGuardIndex(null, 2), { [NAV_INDEX_KEY]: 2 });
  assert.deepEqual(withGuardIndex(["x"], 5), { [NAV_INDEX_KEY]: 5 });
  assert.deepEqual(withGuardIndex("legacy", 0), { [NAV_INDEX_KEY]: 0 });
});

test("Navigation API index resolves legacy entries that lost history.state", () => {
  assert.equal(readNavigationApiIndex({ currentEntry: { index: 2 } }), 2);
  assert.equal(readNavigationApiIndex({ currentEntry: { index: 0 } }), 0);
  assert.equal(readNavigationApiIndex(null), null);
  assert.equal(readNavigationApiIndex({}), null);
  assert.equal(readNavigationApiIndex({ currentEntry: { index: -1 } }), null);
  assert.equal(readNavigationApiIndex({ currentEntry: { index: 2.5 } }), null);
  assert.equal(readNavigationApiIndex({ currentEntry: { index: "2" } }), null);
  const hostile = {
    get currentEntry(): { index?: unknown } {
      throw new Error("blocked");
    },
  };
  assert.equal(readNavigationApiIndex(hostile), null);
  assert.equal(resolveIncomingIndex(null, 2), 2);
  assert.equal(resolveIncomingIndex({ [NAV_INDEX_KEY]: 1 }, 2), 2);
  assert.equal(resolveIncomingIndex({ [NAV_INDEX_KEY]: 4 }, null), 4);
  assert.equal(resolveIncomingIndex(null, null), null);
});
