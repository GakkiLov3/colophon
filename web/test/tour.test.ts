import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { t } from "../src/lib/i18n.ts";
import {
  INITIAL_TOUR_STATE,
  TOUR_CHAPTERS,
  TOUR_CHAPTER_IDS,
  TOUR_STEPS,
  TOUR_TOTAL,
  ZERO_TOUR_RADII,
  chapterById,
  chapterProgress,
  clampTourRadii,
  currentTourStep,
  firstStepIndexForChapter,
  isExpectedTourRoute,
  lastStepIndexForChapter,
  navigateTargetForRoute,
  placeTourCard,
  previousTourStep,
  progressFromState,
  readTourProgress,
  resumeIndexFromProgress,
  roundedRectPath,
  routeForStep,
  routeMatchesRoute,
  shouldPersistTourProgress,
  stepIndexById,
  stepProgress,
  stepsForChapter,
  tourBlockedMessageKey,
  tourReducer,
  tourStartGate,
  tourStorageKey,
  writeTourProgress,
  type TourProgressInput,
  type TourStorageLike,
} from "../src/lib/tour.ts";

const sourceRoot = fileURLToPath(new URL("../src/", import.meta.url));

function collectSources(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) files.push(...collectSources(full));
    else if (/\.(ts|tsx)$/.test(entry)) files.push(full);
  }
  return files;
}

const allSourceFiles = collectSources(sourceRoot);
const allSourceText = allSourceFiles.map((file) => readFileSync(file, "utf8")).join("\n");

test("tour defines 4 chapters and 17 look-only steps with stable anchors and copy", () => {
  assert.equal(TOUR_TOTAL, 17);
  assert.deepEqual(TOUR_CHAPTER_IDS, ["overview", "content", "site", "publish"]);
  assert.deepEqual(TOUR_STEPS.map((step) => step.id), [
    "welcome",
    "overview-preview",
    "nav-map",
    "overview-status",
    "posts",
    "post-editor",
    "post-save",
    "notes",
    "projects",
    "profile",
    "site",
    "theme",
    "history",
    "publish-flow",
    "open-site",
    "install-pwa",
    "finish",
  ]);
  assert.deepEqual(
    TOUR_CHAPTERS.map((chapter) => stepsForChapter(chapter.id).length),
    [4, 6, 3, 4],
  );
  for (const step of TOUR_STEPS) {
    assert.ok(TOUR_CHAPTER_IDS.includes(step.chapter));
    assert.notEqual(t(step.titleKey), step.titleKey);
    assert.notEqual(t(step.bodyKey), step.bodyKey);
    if (step.id === "welcome" || step.id === "finish") {
      assert.equal(step.target, null);
    } else {
      assert.match(step.target ?? "", /^\[data-tour="[a-z-]+"\]$/);
    }
    assert.equal(Boolean(step.optional), step.id === "install-pwa");
  }
  assert.equal(firstStepIndexForChapter("content"), 4);
  assert.equal(lastStepIndexForChapter("content"), 9);
  assert.equal(stepIndexById("publish-flow"), 13);
  assert.equal(chapterById("publish").number, 4);
});

test("every tour target anchor exists in the app source", () => {
  for (const step of TOUR_STEPS) {
    if (!step.target) continue;
    const anchor = step.target.match(/data-tour="([^"]+)"/)?.[1];
    assert.ok(anchor, `missing anchor for ${step.id}`);
    assert.ok(
      allSourceText.includes(`data-tour="${anchor}"`),
      `no DOM element carries data-tour="${anchor}" for ${step.id}`,
    );
  }
});

test("tour is strictly read-only and has no legacy action / publish coupling", () => {
  const overlay = readFileSync(join(sourceRoot, "components/TourOverlay.tsx"), "utf8");
  const app = readFileSync(join(sourceRoot, "App.tsx"), "utf8");
  const lib = readFileSync(join(sourceRoot, "lib/tour.ts"), "utf8");
  for (const forbidden of ["savePost", "publishNow", "setTheme", "POST_SAVED_EVENT", "advanceOn", "terminal", "savedTransitionSlug"]) {
    assert.ok(!overlay.includes(forbidden), `TourOverlay must not reference ${forbidden}`);
    assert.ok(!lib.includes(forbidden), `tour.ts must not reference ${forbidden}`);
  }
  assert.ok(!app.includes("writeTourOutcome"));
  assert.ok(!app.includes("POST_SAVED_EVENT"));
  assert.ok(!allSourceText.includes("colophon:post-saved"));
});

test("tour reducer starts, advances across chapters, backs, jumps, skips chapters, completes and resets", () => {
  assert.equal(tourReducer(INITIAL_TOUR_STATE, { type: "advance" }).status, "idle");
  let state = tourReducer(INITIAL_TOUR_STATE, { type: "start" });
  assert.deepEqual(state, { status: "active", index: 0, completedChapters: [], runId: 1 });
  assert.equal(currentTourStep(state)?.id, "welcome");
  assert.equal(previousTourStep(state), null);
  state = tourReducer(state, { type: "advance" });
  assert.equal(state.index, 1);
  assert.equal(currentTourStep(state)?.id, "overview-preview");
  assert.equal(previousTourStep(state)?.id, "welcome");

  // 走到第 1 章最后一步，再前进进入第 2 章：第 1 章标记完成。
  for (let i = 0; i < 2; i += 1) state = tourReducer(state, { type: "advance" });
  assert.equal(currentTourStep(state)?.id, "overview-status");
  state = tourReducer(state, { type: "advance" });
  assert.equal(currentTourStep(state)?.id, "posts");
  assert.deepEqual(state.completedChapters, ["overview"]);

  // 返回上一章会重新打开该章，不保留“已完成”。
  state = tourReducer(state, { type: "back" });
  assert.equal(currentTourStep(state)?.id, "overview-status");
  assert.deepEqual(state.completedChapters, []);
  state = tourReducer(state, { type: "advance" });

  // 跳章保留已完成章节；跳过本章进入下一章。
  state = tourReducer(state, { type: "jump", index: firstStepIndexForChapter("site") });
  assert.equal(currentTourStep(state)?.id, "site");
  assert.deepEqual(state.completedChapters, ["overview"]);
  state = tourReducer(state, { type: "skipChapter" });
  assert.equal(currentTourStep(state)?.id, "publish-flow");
  assert.deepEqual(state.completedChapters, ["overview", "site"]);

  // 跳到最后一章并完成。
  state = tourReducer(state, { type: "jump", index: 16 });
  assert.equal(currentTourStep(state)?.id, "finish");
  state = tourReducer(state, { type: "advance" });
  assert.equal(state.status, "completed");
  assert.equal(state.index, 16);
  assert.deepEqual(state.completedChapters, [...TOUR_CHAPTER_IDS]);
  assert.equal(currentTourStep(state), null);

  // 最后一章跳过本章只剩收尾卡，由用户点“完成导览”，不替用户记录完成。
  let lastChapter = tourReducer(tourReducer(INITIAL_TOUR_STATE, { type: "start" }), {
    type: "jump",
    index: firstStepIndexForChapter("publish"),
  });
  lastChapter = tourReducer(lastChapter, { type: "skipChapter" });
  assert.equal(lastChapter.status, "active");
  assert.equal(currentTourStep(lastChapter)?.id, "finish");
  assert.deepEqual(lastChapter.completedChapters, []);
  assert.equal(tourReducer(lastChapter, { type: "complete" }).status, "completed");

  // 每次 startAt（继续 / 从头 / 跳章）换运行标识，同一步重开也能重置局部接管状态。
  const sameStep = tourReducer(state, { type: "startAt", index: state.index, completedChapters: state.completedChapters });
  assert.equal(sameStep.index, state.index);
  assert.equal(sameStep.runId, state.runId + 1);

  // 进度只写回启动它的站点。
  assert.equal(shouldPersistTourProgress("active", "a/b", "a/b"), true);
  assert.equal(shouldPersistTourProgress("active", "a/b", "c/d"), false);
  assert.equal(shouldPersistTourProgress("idle", "a/b", "a/b"), false);
  assert.equal(shouldPersistTourProgress("active", "", "a/b"), false);

  // startAt 支持继续 / 跳章，越界索引被夹紧。
  const started = tourReducer(INITIAL_TOUR_STATE, { type: "startAt", index: 999, completedChapters: ["overview", "bogus" as never] });
  assert.equal(started.status, "active");
  assert.equal(started.index, TOUR_TOTAL - 1);
  assert.deepEqual(started.completedChapters, ["overview"]);
  assert.deepEqual(tourReducer(INITIAL_TOUR_STATE, { type: "reset" }), INITIAL_TOUR_STATE);
});

test("skip and complete only apply while active", () => {
  const active = tourReducer(tourReducer(INITIAL_TOUR_STATE, { type: "start" }), { type: "advance" });
  assert.equal(tourReducer(active, { type: "skip" }).status, "skipped");
  assert.equal(tourReducer(active, { type: "skip" }).completedChapters.length, 0);
  const completed = tourReducer(active, { type: "complete" });
  assert.equal(completed.status, "completed");
  assert.deepEqual(completed.completedChapters, [...TOUR_CHAPTER_IDS]);
  assert.equal(tourReducer(INITIAL_TOUR_STATE, { type: "skip" }).status, "idle");
  assert.equal(tourReducer(INITIAL_TOUR_STATE, { type: "complete" }).status, "idle");
  assert.equal(tourReducer(active, { type: "back" }).index, 0);
  assert.equal(tourReducer(tourReducer(INITIAL_TOUR_STATE, { type: "start" }), { type: "back" }).index, 0);
});

test("progress helpers describe chapters and global position", () => {
  const first = chapterProgress(0);
  assert.equal(first.chapter.id, "overview");
  assert.equal(first.currentInChapter, 1);
  assert.equal(first.totalInChapter, 4);
  assert.equal(first.globalCurrent, 1);
  assert.equal(first.globalTotal, 17);
  assert.equal(first.step.id, "welcome");

  const publish = chapterProgress(14);
  assert.equal(publish.chapter.id, "publish");
  assert.equal(publish.currentInChapter, 2);
  assert.equal(publish.totalInChapter, 4);
  assert.equal(publish.step.id, "open-site");
  assert.deepEqual(stepProgress(16), { current: 17, total: 17 });
  assert.deepEqual(stepProgress(-4), { current: 1, total: 17 });
  assert.deepEqual(stepProgress(99), { current: 17, total: 17 });
});

test("route helpers and navigation targets match explicit step routes", () => {
  assert.equal(routeMatchesRoute("", ""), true);
  assert.equal(routeMatchesRoute("posts", "posts"), true);
  assert.equal(routeMatchesRoute("posts/new", "posts/new"), true);
  assert.equal(routeMatchesRoute("posts/*", "posts/hello"), true);
  assert.equal(routeMatchesRoute("posts", "posts/new"), false);
  assert.equal(routeMatchesRoute("*", "anything/here"), true);
  assert.equal(navigateTargetForRoute(""), "#/");
  assert.equal(navigateTargetForRoute("posts/new"), "#/posts/new");
  assert.equal(isExpectedTourRoute(TOUR_STEPS[5]!, "posts/new"), true);
  assert.equal(isExpectedTourRoute(TOUR_STEPS[5]!, "posts"), false);
  assert.equal(routeForStep(TOUR_STEPS[12]!), "history");
  for (const step of TOUR_STEPS) {
    assert.equal(routeForStep(step), step.route);
  }
});

test("start gate blocks until ready, active lock, idle busy, no conflict and no remote update", () => {
  const base = {
    phase: "ready",
    hasSite: true,
    tabLockStatus: "active",
    busy: "",
    hasConflict: false,
    hasRemoteUpdate: false,
  };
  assert.deepEqual(tourStartGate(base), { ok: true });
  assert.deepEqual(tourStartGate({ ...base, phase: "login" }), { ok: false, reason: "notReady" });
  assert.deepEqual(tourStartGate({ ...base, hasSite: false }), { ok: false, reason: "noSite" });
  assert.equal(tourBlockedMessageKey("notReady"), "tour.blockedNotReady");
  assert.equal(tourBlockedMessageKey("noSite"), "tour.blockedNotReady");
  assert.deepEqual(tourStartGate({ ...base, tabLockStatus: "blocked" }), { ok: false, reason: "lock" });
  assert.deepEqual(tourStartGate({ ...base, busy: "publish" }), { ok: false, reason: "busy" });
  assert.deepEqual(tourStartGate({ ...base, hasConflict: true }), { ok: false, reason: "conflict" });
  assert.deepEqual(tourStartGate({ ...base, hasRemoteUpdate: true }), { ok: false, reason: "remoteUpdate" });
  for (const reason of ["lock", "busy", "conflict", "remoteUpdate"] as const) {
    const key = tourBlockedMessageKey(reason);
    assert.notEqual(t(key), key);
  }
});

test("tour progress v2 persists per site, validates records and tolerates failing storage", () => {
  assert.equal(tourStorageKey("GakkiLov3", "colophon-demo"), "colophon.tour.v2.GakkiLov3/colophon-demo");
  const data = new Map<string, string>();
  const storage: TourStorageLike = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value); },
  };
  const now = new Date("2026-12-20T03:00:00.000Z");
  const progress: TourProgressInput = {
    lastChapterId: "site",
    lastStepId: "theme",
    completedChapters: ["overview", "content"],
    completed: false,
  };
  assert.equal(readTourProgress("student", "site", storage), null);
  assert.equal(writeTourProgress("student", "site", progress, storage, now), true);
  const record = readTourProgress("student", "site", storage);
  assert.deepEqual(record, {
    ...progress,
    updatedAt: "2026-12-20T03:00:00.000Z",
  });
  assert.equal(resumeIndexFromProgress(record), stepIndexById("theme"));
  assert.equal(resumeIndexFromProgress(null), 0);

  // 旧 v1 键不会迁移或影响 v2。
  data.set("colophon.tour.v1.student/site", JSON.stringify({ outcome: "completed", updatedAt: now.toISOString() }));
  assert.equal(readTourProgress("student", "site", storage)?.completed, false);

  // 未知步骤 / 损坏 JSON / 缺字段按未看过处理。
  data.set(tourStorageKey("bad", "json"), "{broken");
  assert.equal(readTourProgress("bad", "json", storage), null);
  data.set(tourStorageKey("bad", "step"), JSON.stringify({ lastStepId: "nope", completed: true }));
  assert.equal(readTourProgress("bad", "step", storage), null);

  // 未知完成章节被过滤；完成状态被保留。
  data.set(tourStorageKey("student", "done"), JSON.stringify({
    lastChapterId: "publish",
    lastStepId: "finish",
    completedChapters: ["overview", "nope", "overview", "publish"],
    completed: true,
    updatedAt: "x",
  }));
  assert.deepEqual(readTourProgress("student", "done", storage)?.completedChapters, ["overview", "publish"]);
  assert.equal(readTourProgress("student", "done", storage)?.completed, true);

  const throwing: TourStorageLike = {
    getItem: () => { throw new Error("denied"); },
    setItem: () => { throw new Error("denied"); },
  };
  assert.equal(readTourProgress("student", "site", throwing), null);
  assert.equal(writeTourProgress("student", "site", progress, throwing, now), false);
  assert.equal(readTourProgress("student", "site", null), null);
  assert.equal(writeTourProgress("student", "site", progress, null, now), false);
});

test("progressFromState maps active, skipped and completed states for resume", () => {
  assert.equal(progressFromState(INITIAL_TOUR_STATE), null);
  let state = tourReducer(INITIAL_TOUR_STATE, { type: "start" });
  state = tourReducer(state, { type: "jump", index: firstStepIndexForChapter("content") });
  assert.deepEqual(progressFromState(state), {
    lastChapterId: "content",
    lastStepId: "posts",
    completedChapters: [],
    completed: false,
  });
  assert.deepEqual(progressFromState(tourReducer(state, { type: "skip" })), {
    lastChapterId: "content",
    lastStepId: "posts",
    completedChapters: [],
    completed: false,
  });
  const done = progressFromState(tourReducer(state, { type: "complete" }));
  assert.equal(done?.completed, true);
  assert.deepEqual(done?.completedChapters, [...TOUR_CHAPTER_IDS]);
  assert.equal(resumeIndexFromProgress({ ...done!, updatedAt: "x" }), firstStepIndexForChapter("content"));
});

test("rounded highlight path follows measured radii and clamps like CSS", () => {
  const pill = clampTourRadii({ topLeft: 999, topRight: 999, bottomRight: 999, bottomLeft: 999 }, 160, 40);
  assert.deepEqual(pill, { topLeft: 20, topRight: 20, bottomRight: 20, bottomLeft: 20 });
  const pillPath = roundedRectPath({ x: 10, y: 20, width: 160, height: 40 }, { topLeft: 999, topRight: 999, bottomRight: 999, bottomLeft: 999 });
  assert.match(pillPath, /^M 30 20 /);
  assert.equal((pillPath.match(/A 20 20/g) ?? []).length, 4);
  assert.match(pillPath, /Z$/);

  const square = roundedRectPath({ x: 0, y: 0, width: 100, height: 60 }, ZERO_TOUR_RADII);
  assert.ok(!square.includes("A "));
  assert.equal(square, "M 0 0 H 100 L 100 0 V 60 L 100 60 H 0 L 0 60 V 0 L 0 0 Z");

  const card = roundedRectPath({ x: 5, y: 6, width: 200, height: 120 }, { topLeft: 16, topRight: 16, bottomRight: 16, bottomLeft: 16 });
  assert.equal((card.match(/A 16 16/g) ?? []).length, 4);

  // 相邻半径之和超过边长时按 CSS 规则等比例收缩。
  const shrunk = clampTourRadii({ topLeft: 80, topRight: 80, bottomRight: 0, bottomLeft: 0 }, 100, 200);
  assert.equal(shrunk.topLeft, 50);
  assert.equal(shrunk.topRight, 50);
});

test("card placement avoids the target, clamps to the viewport and docks on large targets", () => {
  const viewport = { width: 1440, height: 900 };
  const card = { width: 360, height: 220 };
  const bottom = placeTourCard({ anchor: { x: 400, y: 200, width: 200, height: 60 }, card, viewport });
  assert.equal(bottom.side, "bottom");
  assert.equal(bottom.top, 278);
  assert.equal(bottom.card.x >= 16 && bottom.card.x + bottom.card.width <= 1424, true);
  assert.notEqual(bottom.arrowOffset, null);

  const top = placeTourCard({ anchor: { x: 400, y: 700, width: 200, height: 60 }, card, viewport });
  assert.equal(top.side, "top");
  assert.equal(top.top, 462);

  const right = placeTourCard({ anchor: { x: 20, y: 250, width: 180, height: 430 }, card, viewport, gap: 20 });
  assert.equal(right.side, "right");
  assert.equal(right.left, 220);
  assert.equal(right.arrowOffset, 110);

  const left = placeTourCard({ anchor: { x: 1200, y: 250, width: 180, height: 430 }, card, viewport, gap: 20 });
  assert.equal(left.side, "left");
  assert.equal(left.left, 820);
  assert.equal(left.arrowOffset, 110);

  const centered = placeTourCard({ anchor: null, card, viewport });
  assert.equal(centered.side, "center");
  assert.equal(centered.arrowOffset, null);
  assert.equal(centered.left, 540);

  const tallTarget = { x: 70, y: 60, width: 1300, height: 780 };
  const docked = placeTourCard({ anchor: tallTarget, card, viewport });
  assert.equal(docked.side, "center");
  assert.equal(docked.arrowOffset, null);
  assert.equal(docked.left, 1064);
  assert.equal(docked.top, 664);

  const small = placeTourCard({ anchor: { x: 5, y: 5, width: 40, height: 20 }, card, viewport: { width: 320, height: 480 } });
  assert.equal(small.card.x >= 16, true);
  assert.equal(small.card.x + small.card.width <= 304, true);
});
