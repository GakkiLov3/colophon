import assert from "node:assert/strict";
import test from "node:test";
import { UnsavedGuardStore } from "../src/lib/unsaved-guard.ts";

const owner = Symbol("form");

function dirtyStore(save: () => boolean | Promise<boolean>) {
  const store = new UnsavedGuardStore();
  store.setActive(owner, true, "unsaved", save);
  return store;
}

test("clean guard allows navigation; dirty guard asks once", () => {
  const store = new UnsavedGuardStore();
  assert.equal(store.requestLeave("#/posts", "#/notes"), "allow");

  store.setActive(owner, true, "unsaved", () => true);
  assert.equal(store.requestLeave("#/posts", "#/notes"), "ask");
  assert.deepEqual(store.getSnapshot().pending && {
    from: store.getSnapshot().pending!.from,
    to: store.getSnapshot().pending!.to,
  }, { from: "#/posts", to: "#/notes" });
  assert.equal(store.requestLeave("#/posts", "#/projects"), "ignore");
});

test("cancel keeps the form dirty and allows asking again", () => {
  const store = dirtyStore(() => true);
  store.requestLeave("#/posts", "#/notes");
  assert.equal(store.cancel(), true);
  assert.equal(store.getSnapshot().pending, null);
  assert.equal(store.isDirty, true);
  assert.equal(store.requestLeave("#/posts", "#/notes"), "ask");
});

test("discard clears the guard and returns the target route", () => {
  const store = dirtyStore(() => true);
  store.requestLeave("#/posts", "#/profile");
  assert.deepEqual(store.discardAndLeave(), { outcome: "navigate", to: "#/profile" });
  assert.equal(store.isDirty, false);
  assert.equal(store.getSnapshot().pending, null);
  assert.equal(store.requestLeave("#/posts", "#/notes"), "allow");
});

test("save and leave navigates only after save succeeds", async () => {
  let calls = 0;
  const store = dirtyStore(() => {
    calls += 1;
    return true;
  });
  store.requestLeave("#/posts", "#/notes");
  assert.deepEqual(await store.saveAndLeave(), { outcome: "navigate", to: "#/notes" });
  assert.equal(calls, 1);
  assert.equal(store.isDirty, false);
  assert.equal(store.getSnapshot().pending, null);
});

test("save failure or exception stays and closes the dialog without clearing dirty", async () => {
  const store = dirtyStore(() => false);
  store.requestLeave("#/posts", "#/notes");
  assert.deepEqual(await store.saveAndLeave(), { outcome: "stay" });
  assert.equal(store.isDirty, true);
  assert.equal(store.getSnapshot().pending, null);
  assert.equal(store.getSnapshot().saving, false);
  assert.equal(store.requestLeave("#/posts", "#/notes"), "ask");

  const throwing = dirtyStore(() => {
    throw new Error("boom");
  });
  throwing.requestLeave("#/posts", "#/notes");
  assert.deepEqual(await throwing.saveAndLeave(), { outcome: "stay" });
  assert.equal(throwing.isDirty, true);
  assert.equal(throwing.getSnapshot().pending, null);
});

test("async save exposes busy state, ignores cancel, and completes navigation", async () => {
  let resolve!: (value: boolean) => void;
  const store = dirtyStore(() => new Promise<boolean>((done) => {
    resolve = done;
  }));
  store.requestLeave("#/site", "#/theme");
  const first = store.saveAndLeave();
  assert.equal(store.getSnapshot().saving, true);
  assert.equal(store.cancel(), false);
  assert.deepEqual(await store.saveAndLeave(), { outcome: "busy" });
  resolve(true);
  assert.deepEqual(await first, { outcome: "navigate", to: "#/theme" });
  assert.equal(store.getSnapshot().saving, false);
  assert.equal(store.isDirty, false);
});

test("dismiss during save does not drop the pending navigation", async () => {
  let resolve!: (value: boolean) => void;
  const store = dirtyStore(() => new Promise<boolean>((done) => {
    resolve = done;
  }));
  store.requestLeave("#/profile", "#/notes");
  const pending = store.saveAndLeave();
  store.dismiss();
  assert.equal(store.isDirty, false);
  assert.equal(store.getSnapshot().saving, true);
  assert.equal(store.getSnapshot().pending?.to, "#/notes");
  resolve(true);
  assert.deepEqual(await pending, { outcome: "navigate", to: "#/notes" });
});

test("owner cleanup clears an open request from an unmounted form", () => {
  const store = dirtyStore(() => true);
  store.requestLeave("#/posts", "#/notes");
  store.clearOwner(Symbol("other"));
  assert.ok(store.getSnapshot().pending);
  store.clearOwner(owner);
  assert.equal(store.getSnapshot().pending, null);
  assert.equal(store.isDirty, false);
});

test("a clean transition while confirmation is open (but not saving) closes the dialog", () => {
  const store = dirtyStore(() => true);
  let notifications = 0;
  store.subscribe(() => { notifications += 1; });
  store.requestLeave("#/posts", "#/notes");
  assert.ok(store.getSnapshot().pending);
  store.setActive(owner, false, "unsaved", null);
  assert.equal(store.getSnapshot().pending, null);
  assert.equal(store.isDirty, false);
  assert.equal(store.isBlocking, false);
  assert.ok(notifications >= 1);
  assert.equal(store.requestLeave("#/posts", "#/notes"), "allow");
});

test("dirty=false during an in-flight save keeps pending/owner and blocks navigation", async () => {
  let resolve!: (value: boolean) => void;
  let saveStarted = false;
  const store = dirtyStore(() => {
    saveStarted = true;
    return new Promise<boolean>((done) => { resolve = done; });
  });
  store.requestLeave("#/site", "#/notes");
  const pending = store.saveAndLeave();
  assert.equal(saveStarted, true);
  // React effect from updateOptions/loadState sets dirty=false mid-flight.
  store.setActive(owner, false, "unsaved", null);
  assert.equal(store.getSnapshot().pending?.to, "#/notes");
  assert.equal(store.getSnapshot().saving, true);
  assert.equal(store.isDirty, false);
  assert.equal(store.isBlocking, true);
  assert.equal(store.requestLeave("#/site", "#/posts"), "ignore");
  resolve(true);
  assert.deepEqual(await pending, { outcome: "navigate", to: "#/notes" });
  assert.equal(store.isBlocking, false);
});

test("accepting remote during save-and-leave closes guard and stays", async () => {
  const store = dirtyStore(async () => {
    // 接受远端版本：表单已载入远端（dirty=false），但本地修改没有保存，返回 false。
    store.setActive(owner, false, "unsaved", null);
    return false;
  });
  store.requestLeave("#/site", "#/notes");
  const pending = store.saveAndLeave();
  store.setActive(owner, false, "unsaved", null);
  assert.deepEqual(await pending, { outcome: "stay" });
  assert.equal(store.getSnapshot().pending, null);
  assert.equal(store.isBlocking, false);
  assert.equal(store.isDirty, false);
  assert.equal(store.requestLeave("#/site", "#/notes"), "allow");
});

test("context actions run only after discard or successful save in the guard dialog", async () => {
  const store = dirtyStore(() => true);
  let ran = 0;
  assert.equal(store.requestLeave("#/posts", "action:logout", () => { ran += 1; }), "ask");
  assert.equal(ran, 0);
  const discard = store.discardAndLeave();
  assert.equal(discard.outcome, "navigate");
  if (discard.outcome === "navigate") discard.run?.();
  assert.equal(ran, 1);

  store.setActive(owner, true, "unsaved", () => true);
  assert.equal(store.requestLeave("#/posts", "action:new-site", () => { ran += 1; }), "ask");
  const saved = await store.saveAndLeave();
  assert.equal(saved.outcome, "navigate");
  if (saved.outcome === "navigate") saved.run?.();
  assert.equal(ran, 2);

  store.setActive(owner, true, "unsaved", () => false);
  assert.equal(store.requestLeave("#/posts", "action:switch", () => { ran += 1; }), "ask");
  assert.deepEqual(await store.saveAndLeave(), { outcome: "stay" });
  assert.equal(ran, 2);
  assert.equal(store.isDirty, true);
});

test("guard without a save function reports canSave=false and never saves on leave", async () => {
  const store = new UnsavedGuardStore();
  store.setActive(owner, true, "pending theme", null);
  assert.equal(store.getSnapshot().canSave, false);
  assert.equal(store.getSnapshot().message, "pending theme");
  assert.equal(store.requestLeave("#/theme", "#/notes"), "ask");
  assert.equal(store.getSnapshot().canSave, false);
  assert.deepEqual(await store.saveAndLeave(), { outcome: "stay" });
  assert.equal(store.isDirty, true);
  assert.equal(store.getSnapshot().pending, null);
  assert.equal(store.requestLeave("#/theme", "#/notes"), "ask");
  assert.deepEqual(store.discardAndLeave(), { outcome: "navigate", to: "#/notes" });
  assert.equal(store.isDirty, false);
  assert.equal(store.getSnapshot().canSave, false);

  store.setActive(owner, true, "unsaved options", () => true);
  assert.equal(store.getSnapshot().canSave, true);
  store.requestLeave("#/theme", "#/site");
  assert.equal(store.getSnapshot().canSave, true);
});

test("locked guard (theme switching in flight) only allows staying and refuses discard or save", async () => {
  const store = new UnsavedGuardStore();
  store.setActive(owner, true, "switching", null, true);
  assert.equal(store.getSnapshot().locked, true);
  assert.equal(store.getSnapshot().canSave, false);
  assert.equal(store.requestLeave("#/theme", "#/notes"), "ask");
  assert.deepEqual(await store.saveAndLeave(), { outcome: "stay" });
  assert.deepEqual(store.discardAndLeave(), { outcome: "stay" });
  assert.equal(store.isDirty, true);
  assert.notEqual(store.getSnapshot().pending, null);
  assert.equal(store.getSnapshot().locked, true);

  store.setActive(owner, true, "switching failed", null, false);
  assert.equal(store.getSnapshot().locked, false);
  assert.deepEqual(store.discardAndLeave(), { outcome: "navigate", to: "#/notes" });
  assert.equal(store.isDirty, false);
});
