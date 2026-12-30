import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { PublishEntry, PublishKind, RunInfo } from "@colophon/core";
import {
  activeThemeFailure,
  classifyRecoveryError,
  findPreviousUsableVersion,
  isFailedRun,
  isStaleRun,
  previousThemeForFailure,
  themeIdFromCommitMessage,
  recoveryErrorKey,
  successfulRunShas,
  unsuccessfulRunShas,
  type ThemeSwitchRecord,
} from "../src/lib/recovery.ts";

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), "utf8");

function entry(sha: string, kind: PublishKind = "publish"): PublishEntry {
  return {
    sha,
    short: sha.slice(0, 7),
    date: "2026-12-30T00:00:00Z",
    message: `colophon: ${kind}`,
    files: 1,
    kind,
    url: `https://github.com/student/site/commit/${sha}`,
  };
}

function run(id: number, overrides: Partial<RunInfo> = {}): RunInfo {
  return {
    id,
    status: "completed",
    conclusion: "failure",
    createdAt: "2026-12-30T00:00:00Z",
    updatedAt: "2026-12-30T00:00:00Z",
    url: `https://github.com/student/site/actions/runs/${id}`,
    branch: "main",
    ...overrides,
  };
}

function themeRecord(overrides: Partial<ThemeSwitchRecord> = {}): ThemeSwitchRecord {
  return {
    siteKey: "student/site",
    previousThemeId: "fuwari",
    previousThemeName: "Fuwari",
    themeId: "firefly",
    themeName: "Firefly",
    commitSha: "c3",
    run: null,
    ...overrides,
  };
}

test("previous usable version skips failed, non-successful, other and cross-theme entries", () => {
  const entries = [entry("c3"), entry("c2", "theme"), entry("c1"), entry("c0")];

  assert.equal(findPreviousUsableVersion(entries, "c3").entry?.sha, "c2");
  assert.equal(
    findPreviousUsableVersion(entries, "c3", { failedShas: ["c2"], successfulShas: ["c0"] }).entry?.sha,
    "c0",
  );
  assert.equal(
    findPreviousUsableVersion(entries, "c3", { successfulShas: ["c2"], failedShas: ["c1"] }).entry?.sha,
    "c2",
  );
  assert.equal(
    findPreviousUsableVersion(entries, "c3", { successfulShas: ["c0"] }).entry?.sha,
    "c0",
  );
});

test("previous usable version returns explicit unavailable reasons", () => {
  assert.deepEqual(findPreviousUsableVersion([], "c3"), { entry: null, reason: "no-history" });
  assert.deepEqual(findPreviousUsableVersion([entry("c2")], "c3"), { entry: null, reason: "no-history" });
  assert.deepEqual(findPreviousUsableVersion([entry("c2")], "c2"), { entry: null, reason: "no-previous" });
  assert.deepEqual(
    findPreviousUsableVersion([entry("c2"), entry("c1", "other")], "c2"),
    { entry: null, reason: "no-previous" },
  );
  assert.deepEqual(
    findPreviousUsableVersion([entry("c2"), entry("c1")], "c2", { successfulShas: [] }),
    { entry: null, reason: "no-previous" },
  );
  assert.deepEqual(
    findPreviousUsableVersion([entry("c2"), entry("c1")], "c2", {
      successfulShas: ["c1"],
      currentThemeId: "fuwari",
      themeIdOf: () => "firefly",
    }),
    { entry: null, reason: "cross-theme" },
  );
  // 跨主题条目会跳过；更早的同主题成功版本仍可作为回退目标。
  assert.equal(
    findPreviousUsableVersion([entry("c2"), entry("c1"), entry("c0")], "c2", {
      successfulShas: ["c1", "c0"],
      currentThemeId: "fuwari",
      themeIdOf: (item) => (item.sha === "c1" ? "firefly" : "fuwari"),
    }).entry?.sha,
    "c0",
  );
});

test("run aggregate helpers only treat successful builds as usable", () => {
  const runs = [
    run(1, { sha: "a", conclusion: "success" }),
    run(2, { sha: "b", conclusion: "failure" }),
    run(3, { sha: "c", conclusion: "cancelled" }),
    run(4, { sha: "d", status: "in_progress", conclusion: null }),
    run(5, { sha: "e", status: "completed", conclusion: "skipped" }),
    run(6, { sha: "a", conclusion: "success" }),
  ];
  assert.deepEqual([...successfulRunShas(runs)], ["a"]);
  assert.deepEqual([...unsuccessfulRunShas(runs)], ["b", "c", "e"]);
  assert.equal(isFailedRun(runs[1]), true);
  assert.equal(isFailedRun(runs[0]), false);
  assert.equal(isStaleRun(runs[1], "b"), false);
  assert.equal(isStaleRun(runs[1], "new"), true);
  assert.equal(isStaleRun(run(7, { sha: undefined }), "new"), false);
});

test("theme failure helpers track the current failed switch and previous theme", () => {
  const record = themeRecord({ run: run(10, { sha: "c3" }) });
  assert.equal(activeThemeFailure(record, null, "c3")?.run.id, 10);
  assert.equal(activeThemeFailure(record, null, "c4"), null);
  assert.equal(activeThemeFailure(record, run(11, { sha: "c3", conclusion: "success", updatedAt: "2026-12-30T01:00:00Z" }), "c3"), null);
  assert.equal(
    activeThemeFailure(themeRecord(), run(12, { sha: "c3", updatedAt: "2026-12-30T01:00:00Z" }), "c3")?.run.id,
    12,
  );
  assert.deepEqual(previousThemeForFailure(record, run(10, { sha: "c3" }), "firefly"), {
    themeId: "fuwari",
    name: "Fuwari",
  });
  assert.equal(previousThemeForFailure(record, run(10, { sha: "c3" }), "fuwari"), null);
  assert.equal(previousThemeForFailure(record, run(99, { sha: "other" }), "firefly"), null);
  assert.equal(previousThemeForFailure(themeRecord({ previousThemeId: null }), run(10, { sha: "c3" }), "firefly"), null);
  // Updating the current theme reuses the same theme id; there is no different theme to go back to.
  assert.equal(previousThemeForFailure(themeRecord({ previousThemeId: "fuwari", themeId: "fuwari" }), run(10, { sha: "c3" }), "firefly"), null);
});

test("theme ids are read from Colophon theme commit messages for cross-theme filtering", () => {
  assert.equal(themeIdFromCommitMessage("colophon: apply theme fuwari"), "fuwari");
  assert.equal(themeIdFromCommitMessage("colophon: update theme firefly"), "firefly");
  assert.equal(themeIdFromCommitMessage("colophon: switch theme to fi-re-fly_2"), "fi-re-fly_2");
  assert.equal(themeIdFromCommitMessage("colophon: roll back to abc1234"), null);
  assert.equal(themeIdFromCommitMessage("colophon: update 1 (1 file)"), null);
  assert.equal(themeIdFromCommitMessage("manual theme change"), null);
  assert.equal(themeIdFromCommitMessage(null), null);

  const entries = [
    { ...entry("c3"), message: "colophon: publish failed" },
    { ...entry("c2"), message: "colophon: switch theme to firefly" },
    { ...entry("c1"), message: "colophon: apply theme fuwari" },
  ];
  const selection = findPreviousUsableVersion(entries, "c3", {
    successfulShas: ["c2", "c1"],
    currentThemeId: "fuwari",
    themeIdOf: (item) => themeIdFromCommitMessage(item.message),
  });
  assert.equal(selection.entry?.sha, "c1");
  const onlyCross = findPreviousUsableVersion([entries[0], entries[1]], "c3", {
    successfulShas: ["c2"],
    currentThemeId: "fuwari",
    themeIdOf: (item) => themeIdFromCommitMessage(item.message),
  });
  assert.deepEqual(onlyCross, { entry: null, reason: "cross-theme" });
});

test("recovery errors classify permission, API and network failures", () => {
  assert.equal(classifyRecoveryError({ code: "unauthorized" }), "unauthorized");
  assert.equal(classifyRecoveryError({ status: 401 }), "unauthorized");
  assert.equal(classifyRecoveryError({ code: "forbidden" }), "forbidden");
  assert.equal(classifyRecoveryError({ status: 403 }), "forbidden");
  assert.equal(classifyRecoveryError({ status: 422 }), "unprocessable");
  assert.equal(classifyRecoveryError({ code: "rate_limited" }), "rate_limited");
  assert.equal(classifyRecoveryError({ code: "not_found" }), "not_found");
  assert.equal(classifyRecoveryError({ code: "network" }), "network");
  assert.equal(classifyRecoveryError(new Error("boom")), "unknown");
  assert.equal(recoveryErrorKey("forbidden"), "recovery.retryError.forbidden");
  assert.equal(recoveryErrorKey("unprocessable"), "recovery.retryError.unprocessable");
});

test("recovery copy is bilingual and explains rerun/rollback permissions", async () => {
  const { setLocale, t } = await import("../src/lib/i18n.ts");
  setLocale("en");
  assert.equal(t("recovery.retry"), "Retry build");
  assert.equal(t("recovery.restore"), "Restore last working version");
  assert.equal(t("recovery.backTheme"), "Back to previous theme");
  assert.match(t("recovery.retryError.forbidden"), /public_repo|permission/i);
  assert.match(t("recovery.retryError.unprocessable"), /re-run|rerun/i);
  setLocale("zh");
  assert.equal(t("recovery.retry"), "重试构建");
  assert.equal(t("recovery.restore"), "恢复上一可用版本");
  assert.equal(t("recovery.backTheme"), "回到上一主题");
  assert.match(t("recovery.retryError.forbidden"), /public_repo/);
  assert.match(t("recovery.retryError.unprocessable"), /不能重试/);
});

test("failed state surfaces retry and restore without automatic recovery", () => {
  const overview = read("../src/pages/Overview.tsx");
  assert.ok(overview.includes("<PublishRecovery app={app} run={last} jobs={jobs} />"));

  const layout = read("../src/components/Layout.tsx");
  assert.ok(layout.includes('<PublishRecovery app={app} run={progress.run} compact />'));
  assert.ok(layout.includes("app.dismissProgress"));

  const theme = read("../src/pages/Theme.tsx");
  assert.ok(theme.includes("activeThemeFailure("));
  assert.ok(theme.includes("<PublishRecovery"));
  // Back-to-previous-theme must go through the dirty/pending guard, not raw performThemeAction.
  assert.ok(theme.includes("onSwitchTheme={performThemeBackAction}"));
  assert.ok(theme.includes("themeBackBlocked={themeBackBlockedReason}"));
  assert.ok(theme.includes("if (dirty || pendingId || themeSwitching || app.busy !== \"\" || app.pending.length > 0) return false;"));
  assert.ok(!theme.includes("onSwitchTheme={performThemeAction}"));

  const recovery = read("../src/components/PublishRecovery.tsx");
  assert.equal((recovery.match(/app\.retryBuild\(/g) ?? []).length, 1);
  assert.equal((recovery.match(/app\.rollbackPlan\(/g) ?? []).length, 1);
  assert.equal((recovery.match(/app\.switchTheme\(/g) ?? []).length, 1);
  assert.ok(!recovery.includes("app.rollback("));
  // The confirmation dialog is owned by Layout so it survives the failed panel unmounting.
  assert.ok(recovery.includes("app.openRollbackPrompt("));
  assert.ok(!recovery.includes("<RollbackConfirmDialog"));
  assert.ok(recovery.includes("previousThemeForFailure"));
  assert.ok(recovery.includes("isStaleRun"));

  const layoutWithDialog = read("../src/components/Layout.tsx");
  assert.ok(layoutWithDialog.includes("app.rollbackPrompt"));
  assert.ok(layoutWithDialog.includes("<RollbackConfirmDialog"));
  assert.ok(layoutWithDialog.includes("onDone={app.closeRollbackPrompt}"));

  const dialog = read("../src/components/RollbackConfirmDialog.tsx");
  assert.ok(dialog.includes("app.rollback(entry.sha, plan.baseSha)"));
  assert.ok(dialog.includes("requiresTypedRollbackConfirm"));
  assert.ok(dialog.includes("cancelRef.current ?? node"));
  assert.ok(dialog.includes("className=\"btn btn--sm btn-danger-solid\""));
  assert.ok(dialog.includes("} finally {"));

  const app = read("../src/lib/useApp.ts");
  assert.ok(app.includes("rerunFailedJobs(gh(), target.owner, target.repo, runId)"));
  assert.ok(app.includes("applyThemeWithResult("));
  assert.ok(app.includes("listRuns(gh, target.owner, target.repo"));
  assert.ok(app.includes("successfulRunShas(runs)"));
  assert.ok(app.includes("retryBuild,"));
  // Theme filtering + persisted theme switch + errors written to the global banner on rollback failure.
  assert.ok(app.includes("themeIdOf: (entry) => themeIdFromCommitMessage(entry.message)"));
  assert.ok(app.includes("currentThemeId: target.manifest.id ?? null"));
  assert.ok(app.includes("const backTheme = previousThemeForFailure(tracked, failedDisplayedRun, target.manifest.id ?? null)"));
  assert.ok(app.includes("saveThemeSwitchRecord(record)"));
  assert.ok(app.includes("readThemeSwitchRecord("));
  assert.ok(app.includes("const message = e instanceof Error ? e.message : String(e);"));
  assert.ok(app.includes("// 失败确认弹窗可能因进度切换而关闭，错误必须同时进入全局横幅，不能随组件卸载丢失。"));
  assert.ok(app.includes("setError(message);"));
  // 失败恢复只读取候选并等待点击，不在后台自动回退。
  assert.ok(!/setRecovery\([^)]*\);\s*[^}]*app\.rollback/.test(app));
  assert.ok(app.includes('if (progressRef.current?.stage === "failed") announceProgress(null, target)'));
});
