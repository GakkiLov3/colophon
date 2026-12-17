import assert from "node:assert/strict";
import test from "node:test";
import { decideFocusRestore, selectSavingLockTargets } from "../src/lib/saving-lock.ts";

const node = (className: string[]) => ({ classList: { contains: (token: string) => className.includes(token) } });

test("saving lock excludes the conflict backdrop but locks every other app child", () => {
  const skip = node(["skip-link"]);
  const topbar = node(["topbar"]);
  const body = node(["body"]);
  const conflict = node(["modal-backdrop", "conflict-backdrop"]);
  assert.deepEqual(selectSavingLockTargets([skip, topbar, conflict, body]), [skip, topbar, body]);
  assert.deepEqual(selectSavingLockTargets([]), []);
});

test("focus restore waits for an open conflict dialog and never steals live focus", () => {
  assert.equal(decideFocusRestore(true, true), "wait");
  assert.equal(decideFocusRestore(true, false), "wait");
  assert.equal(decideFocusRestore(false, true), "restore");
  assert.equal(decideFocusRestore(false, false), "skip");
});
