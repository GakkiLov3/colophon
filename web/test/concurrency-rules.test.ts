import assert from "node:assert/strict";
import test from "node:test";
import {
  adoptBaseAfterOwnCommit,
  choosePendingBase,
  nextPendingBaseAfterPublish,
  remainingPendingAfterPublish,
  remainingPendingAfterRemote,
} from "../src/lib/concurrency-rules.ts";

const file = (path: string, content: string) => ({ path, content });

test("new pending draft uses existing base, then the open form base, then current state head", () => {
  assert.equal(choosePendingBase("base-existing", "form-base", "state-head"), "base-existing");
  // 远端刷新后 stateHead 已前进，但打开中的表单仍来自 formBase：必须记录 formBase，才能检出同文件冲突
  assert.equal(choosePendingBase(null, "form-base", "state-head"), "form-base");
  assert.equal(choosePendingBase(null, null, "state-head"), "state-head");
  assert.equal(choosePendingBase(null, undefined, undefined), null);
});

test("own commit only advances a base that was its direct parent", () => {
  assert.equal(adoptBaseAfterOwnCommit("base-1", "base-1", "commit-2"), "commit-2");
  // 自身提交基于更新的远端 HEAD（parent 已前进）时，保留旧基准，后续发布仍会经过冲突分析
  assert.equal(adoptBaseAfterOwnCommit("base-1", "remote-2", "commit-3"), "base-1");
  assert.equal(adoptBaseAfterOwnCommit(null, "base-1", "commit-2"), null);
});

test("publish keeps drafts created or modified during the build and only removes submitted snapshots", () => {
  const pending = [
    file("src/content/posts/a.md", "a-new"),
    file("src/content/posts/b.md", "b-new"),
    file("src/content/posts/c.md", "c-new"),
  ];
  const submitted = [
    file("src/content/posts/a.md", "a-old"),
    file("src/content/posts/b.md", "b-new"),
  ];
  assert.deepEqual(remainingPendingAfterPublish(pending, submitted), [
    file("src/content/posts/a.md", "a-new"),
    file("src/content/posts/c.md", "c-new"),
  ]);
});

test("remaining pending base advances only when publish used the exact previous draft base", () => {
  assert.equal(nextPendingBaseAfterPublish(0, "base-1", "base-1", "commit-2"), null);
  assert.equal(nextPendingBaseAfterPublish(1, "base-1", "base-1", "commit-2"), "commit-2");
  // 合并确认以更新的远端 HEAD 为 expected 提交，期间新草稿仍以旧基准做冲突检查
  assert.equal(nextPendingBaseAfterPublish(1, "base-1", "remote-2", "commit-3"), "base-1");
  assert.equal(nextPendingBaseAfterPublish(1, null, undefined, "commit-2"), "commit-2");
});

test("using remote discards only conflicting paths and preserves unrelated drafts", () => {
  const pending = [
    file("src/content/posts/a.md", "local-a"),
    file("src/content/posts/b.md", "local-b"),
    file("src/data/profile.json", "{}"),
  ];
  assert.deepEqual(remainingPendingAfterRemote(pending, ["src/content/posts/a.md"]), [
    file("src/content/posts/b.md", "local-b"),
    file("src/data/profile.json", "{}"),
  ]);
});
