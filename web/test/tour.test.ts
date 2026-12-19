import test from "node:test";
import assert from "node:assert/strict";
import { t } from "../src/lib/i18n.ts";
import {
  INITIAL_TOUR_STATE,
  TOUR_STEPS,
  TOUR_TOTAL,
  backRouteForCurrentStep,
  computeTourBlockers,
  currentTourStep,
  isExpectedTourRoute,
  navigateTargetForRoute,
  placeTourCard,
  pointerPoint,
  previousTourStep,
  readTourOutcome,
  resolveTourTab,
  routeForStep,
  routeMatchesRoute,
  savedTransitionSlug,
  stepProgress,
  tourBlockedMessageKey,
  tourReducer,
  tourStartGate,
  tourStorageKey,
  writeTourOutcome,
  type TourStorageLike,
} from "../src/lib/tour.ts";

test("tour has six ordered steps with stable anchors and copy keys", () => {
  assert.equal(TOUR_TOTAL, 6);
  assert.deepEqual(TOUR_STEPS.map((step) => step.id), ["welcome", "nav-posts", "new-post", "editor", "save-draft", "publish"]);
  assert.deepEqual(TOUR_STEPS.map((step) => step.advanceOn), ["manual", "navigate", "navigate", "manual", "action", "terminal"]);
  for (const step of TOUR_STEPS) {
    assert.match(step.target, /^\[data-tour="[a-z-]+"\]$/);
    assert.notEqual(t(step.titleKey), step.titleKey);
    assert.notEqual(t(step.bodyKey), step.bodyKey);
  }
});

test("tour reducer starts, advances, backs, records saved slug, finishes and resets", () => {
  let state = tourReducer(INITIAL_TOUR_STATE, { type: "advance" });
  assert.equal(state.status, "idle");
  state = tourReducer(INITIAL_TOUR_STATE, { type: "start" });
  assert.deepEqual(state, { status: "active", index: 0, savedSlug: null });
  assert.equal(currentTourStep(state)?.id, "welcome");
  assert.equal(previousTourStep(state), null);
  state = tourReducer(state, { type: "back" });
  assert.equal(state.index, 0);
  state = tourReducer(state, { type: "advance" });
  assert.equal(state.index, 1);
  assert.equal(currentTourStep(state)?.id, "nav-posts");
  assert.equal(previousTourStep(state)?.id, "welcome");
  state = tourReducer(state, { type: "saved", slug: "hello-world" });
  assert.equal(state.savedSlug, "hello-world");
  for (let i = 1; i < TOUR_TOTAL - 1; i += 1) state = tourReducer(state, { type: "advance" });
  assert.equal(state.index, TOUR_TOTAL - 1);
  assert.equal(currentTourStep(state)?.id, "publish");
  state = tourReducer(state, { type: "advance" });
  assert.equal(state.status, "completed");
  assert.equal(currentTourStep(state), null);
  state = tourReducer(state, { type: "start" });
  assert.deepEqual(state, { status: "active", index: 0, savedSlug: null });
});

test("skip and complete only apply while active; reset clears state", () => {
  const active = tourReducer(tourReducer(INITIAL_TOUR_STATE, { type: "start" }), { type: "advance" });
  assert.equal(tourReducer(active, { type: "skip" }).status, "skipped");
  assert.equal(tourReducer(active, { type: "complete" }).status, "completed");
  assert.equal(tourReducer(INITIAL_TOUR_STATE, { type: "skip" }).status, "idle");
  assert.equal(tourReducer(INITIAL_TOUR_STATE, { type: "complete" }).status, "idle");
  assert.deepEqual(tourReducer(active, { type: "reset" }), INITIAL_TOUR_STATE);
  assert.deepEqual(tourReducer(INITIAL_TOUR_STATE, { type: "saved", slug: "x" }), INITIAL_TOUR_STATE);
  const refreshed = tourReducer(tourReducer(active, { type: "saved", slug: "first-post" }), { type: "saved", slug: "second-post" });
  assert.equal(refreshed.savedSlug, "second-post");
});

test("save-draft advances only on a real post-saved signal plus an editor-to-posts transition", () => {
  // 新文章保存成功：事件给出真实 slug
  assert.equal(savedTransitionSlug("posts/new", "posts", "new-post"), "new-post");
  // 重新保存已有待发布文章：事件给出当前 slug
  assert.equal(savedTransitionSlug("posts/old-post", "posts", "old-post"), "old-post");
  // 仅有已有待发布草稿 + 浏览器后退到文章页：没有 savePost 成功事件，绝不推进
  assert.equal(savedTransitionSlug("posts/new", "posts", null), null);
  // 空 / 空白 slug 信号无效
  assert.equal(savedTransitionSlug("posts/new", "posts", "   "), null);
  // 还在编辑路由里、或并未真正离开编辑路由
  assert.equal(savedTransitionSlug("posts/new", "posts/new", "new-post"), null);
  assert.equal(savedTransitionSlug("posts/old-post", "posts/old-post", "old-post"), null);
  // 从发布步骤后退等场景：前一路由已是 posts，不能误判成保存
  assert.equal(savedTransitionSlug("posts", "posts", "new-post"), null);
  // 没有前一路由记录（刚挂载 / 暂停恢复）时保守不推进
  assert.equal(savedTransitionSlug(null, "posts", "new-post"), null);
  // 进入的不是文章列表（例如意外路由到设置）
  assert.equal(savedTransitionSlug("posts/new", "site", "new-post"), null);
});

test("focus trap keeps Tab inside the target and card, never blocked background controls", () => {
  // 目标内部中间项：交给浏览器原生 Tab（保留编辑器 / 输入法行为）
  assert.deepEqual(resolveTourTab({ activeZone: "target", activeIndex: 1, targetCount: 3, cardCount: 3, shiftKey: false }), { preventDefault: false, zone: null, index: -1 });
  assert.deepEqual(resolveTourTab({ activeZone: "target", activeIndex: 1, targetCount: 3, cardCount: 3, shiftKey: true }), { preventDefault: false, zone: null, index: -1 });
  // 目标首项 Shift+Tab、末项 Tab：绕回说明卡末项 / 首项，而不是后方的取消或保存按钮
  assert.deepEqual(resolveTourTab({ activeZone: "target", activeIndex: 0, targetCount: 3, cardCount: 4, shiftKey: true }), { preventDefault: true, zone: "card", index: 3 });
  assert.deepEqual(resolveTourTab({ activeZone: "target", activeIndex: 2, targetCount: 3, cardCount: 4, shiftKey: false }), { preventDefault: true, zone: "card", index: 0 });
  // 目标只有一项时两个方向都必须离开目标、进入卡片
  assert.deepEqual(resolveTourTab({ activeZone: "target", activeIndex: 0, targetCount: 1, cardCount: 2, shiftKey: false }), { preventDefault: true, zone: "card", index: 0 });
  assert.deepEqual(resolveTourTab({ activeZone: "target", activeIndex: 0, targetCount: 1, cardCount: 2, shiftKey: true }), { preventDefault: true, zone: "card", index: 1 });
  // 目标内焦点落在非焦点容器上时拉到目标首 / 末项
  assert.deepEqual(resolveTourTab({ activeZone: "target", activeIndex: -1, targetCount: 3, cardCount: 2, shiftKey: false }), { preventDefault: true, zone: "target", index: 0 });
  assert.deepEqual(resolveTourTab({ activeZone: "target", activeIndex: -1, targetCount: 3, cardCount: 2, shiftKey: true }), { preventDefault: true, zone: "target", index: 2 });
  // 卡片内部：中间项原生移动，首尾循环；卡片无按钮时阻止默认并保持焦点
  assert.deepEqual(resolveTourTab({ activeZone: "card", activeIndex: 1, targetCount: 2, cardCount: 3, shiftKey: false }), { preventDefault: false, zone: null, index: -1 });
  assert.deepEqual(resolveTourTab({ activeZone: "card", activeIndex: 0, targetCount: 2, cardCount: 3, shiftKey: true }), { preventDefault: true, zone: "card", index: 2 });
  assert.deepEqual(resolveTourTab({ activeZone: "card", activeIndex: 2, targetCount: 2, cardCount: 3, shiftKey: false }), { preventDefault: true, zone: "card", index: 0 });
  assert.deepEqual(resolveTourTab({ activeZone: "outside", activeIndex: -1, targetCount: 2, cardCount: 3, shiftKey: false }), { preventDefault: true, zone: "card", index: 0 });
  assert.deepEqual(resolveTourTab({ activeZone: "outside", activeIndex: -1, targetCount: 2, cardCount: 3, shiftKey: true }), { preventDefault: true, zone: "card", index: 2 });
  assert.deepEqual(resolveTourTab({ activeZone: "card", activeIndex: -1, targetCount: 2, cardCount: 0, shiftKey: false }), { preventDefault: true, zone: null, index: -1 });
  assert.deepEqual(resolveTourTab({ activeZone: "target", activeIndex: 0, targetCount: 2, cardCount: 0, shiftKey: false }), { preventDefault: false, zone: null, index: -1 });
  assert.deepEqual(resolveTourTab({ activeZone: "target", activeIndex: 1, targetCount: 2, cardCount: 0, shiftKey: false }), { preventDefault: true, zone: null, index: -1 });
});

test("route patterns match exact routes, wildcards and clean leading hash slashes", () => {
  assert.equal(routeMatchesRoute("", ""), true);
  assert.equal(routeMatchesRoute("", "posts"), false);
  assert.equal(routeMatchesRoute("posts", "#/posts/"), true);
  assert.equal(routeMatchesRoute("posts/*", "posts/new"), true);
  assert.equal(routeMatchesRoute("posts/*", "posts/my-post"), true);
  assert.equal(routeMatchesRoute("posts/*", "posts"), false);
  assert.equal(routeMatchesRoute("posts/*", "posts/a/b"), false);
  assert.equal(routeMatchesRoute("*", "anything/here"), true);
  assert.equal(routeMatchesRoute("*", ""), true);
  assert.equal(navigateTargetForRoute(""), "#/");
  assert.equal(navigateTargetForRoute("posts/new"), "#/posts/new");
});

test("route helpers allow navigate/save destinations and prefer the saved post on back", () => {
  const step = (index: number) => TOUR_STEPS[index]!;
  assert.equal(isExpectedTourRoute(step(1), "posts"), true);
  assert.equal(isExpectedTourRoute(step(1), "site"), false);
  assert.equal(isExpectedTourRoute(step(4), "posts"), true);
  assert.equal(isExpectedTourRoute(step(5), "site"), true);
  assert.equal(routeForStep(step(3), null), "posts/new");
  assert.equal(routeForStep(step(3), "first-post"), "posts/first-post");
  assert.equal(routeForStep(step(4), "first-post"), "posts/first-post");
  assert.equal(routeForStep(step(2), "first-post"), "posts");
  assert.equal(routeForStep(step(1), "first-post"), "");
  let state = tourReducer(tourReducer(INITIAL_TOUR_STATE, { type: "start" }), { type: "saved", slug: "first-post" });
  for (let i = 0; i < 5; i += 1) state = tourReducer(state, { type: "advance" });
  assert.equal(currentTourStep(state)?.id, "publish");
  assert.equal(backRouteForCurrentStep(state), "posts/first-post");
  state = tourReducer(state, { type: "back" });
  assert.equal(currentTourStep(state)?.id, "save-draft");
  assert.equal(backRouteForCurrentStep(state), "posts/first-post");
  state = { ...state, savedSlug: null };
  assert.equal(backRouteForCurrentStep(state), "posts/new");
  state = tourReducer(state, { type: "back" });
  assert.equal(currentTourStep(state)?.id, "editor");
  assert.equal(backRouteForCurrentStep(state), "posts");
  state = tourReducer(state, { type: "back" });
  assert.equal(currentTourStep(state)?.id, "new-post");
  assert.equal(backRouteForCurrentStep(state), "");
  state = tourReducer(state, { type: "back" });
  assert.equal(currentTourStep(state)?.id, "nav-posts");
  assert.equal(backRouteForCurrentStep(state), "");
  state = tourReducer(state, { type: "back" });
  assert.equal(currentTourStep(state)?.id, "welcome");
  assert.equal(backRouteForCurrentStep(state), null);
  assert.equal(state.index, 0);
});

test("step progress clamps and counts from one", () => {
  assert.deepEqual(stepProgress(0), { current: 1, total: 6 });
  assert.deepEqual(stepProgress(5), { current: 6, total: 6 });
  assert.deepEqual(stepProgress(99), { current: 6, total: 6 });
  assert.deepEqual(stepProgress(-2), { current: 1, total: 6 });
});

test("tour start gate blocks when not ready, locked, busy, conflicting or remote-updated", () => {
  const ready = {
    phase: "ready",
    hasSite: true,
    tabLockStatus: "active",
    busy: "",
    hasConflict: false,
    hasRemoteUpdate: false,
  };
  assert.deepEqual(tourStartGate(ready), { ok: true });
  assert.deepEqual(tourStartGate({ ...ready, phase: "boot" }), { ok: false, reason: "notReady" });
  assert.deepEqual(tourStartGate({ ...ready, hasSite: false }), { ok: false, reason: "noSite" });
  assert.deepEqual(tourStartGate({ ...ready, tabLockStatus: "blocked" }), { ok: false, reason: "lock" });
  assert.deepEqual(tourStartGate({ ...ready, busy: "publish" }), { ok: false, reason: "busy" });
  assert.deepEqual(tourStartGate({ ...ready, hasConflict: true }), { ok: false, reason: "conflict" });
  assert.deepEqual(tourStartGate({ ...ready, hasRemoteUpdate: true }), { ok: false, reason: "remoteUpdate" });
  for (const reason of ["notReady", "noSite", "lock", "busy", "conflict", "remoteUpdate"] as const) {
    assert.notEqual(t(tourBlockedMessageKey(reason)), tourBlockedMessageKey(reason));
  }
});

function memoryStorage(initial: Record<string, string> = {}, throwOnWrite = false): TourStorageLike {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key, value) {
      if (throwOnWrite) throw new Error("quota");
      data.set(key, value);
    },
  };
}

test("tour outcome persists per site with completed/skipped and tolerates broken storage", () => {
  assert.equal(tourStorageKey("GakkiLov3", "colophon-demo"), "colophon.tour.v1.GakkiLov3/colophon-demo");
  const storage = memoryStorage();
  assert.equal(readTourOutcome("GakkiLov3", "colophon-demo", storage), null);
  const now = new Date("2026-12-20T02:00:00.000Z");
  assert.equal(writeTourOutcome("GakkiLov3", "colophon-demo", "completed", storage, now), true);
  assert.equal(readTourOutcome("GakkiLov3", "colophon-demo", storage), "completed");
  assert.equal(JSON.parse(storage.getItem(tourStorageKey("GakkiLov3", "colophon-demo")) ?? "{}").updatedAt, now.toISOString());
  assert.equal(writeTourOutcome("GakkiLov3", "other-site", "skipped", storage, now), true);
  assert.equal(readTourOutcome("GakkiLov3", "other-site", storage), "skipped");
  assert.equal(readTourOutcome("GakkiLov3", "colophon-demo", memoryStorage({ "colophon.tour.v1.GakkiLov3/colophon-demo": "not-json" })), null);
  assert.equal(readTourOutcome("GakkiLov3", "colophon-demo", memoryStorage({ "colophon.tour.v1.GakkiLov3/colophon-demo": JSON.stringify({ outcome: "weird" }) })), null);
  assert.equal(writeTourOutcome("GakkiLov3", "colophon-demo", "skipped", memoryStorage({}, true), now), false);
  assert.equal(readTourOutcome("GakkiLov3", "colophon-demo", null), null);
  assert.equal(writeTourOutcome("GakkiLov3", "colophon-demo", "skipped", null, now), false);
});

const viewport = { width: 1440, height: 900 };

test("card placement chooses a side that fits and stays inside the viewport", () => {
  const below = placeTourCard({
    anchor: { x: 600, y: 200, width: 160, height: 30 },
    card: { width: 360, height: 220 },
    viewport,
  });
  assert.equal(below.side, "bottom");
  assert.equal(below.top, 244);
  assert.ok(below.left >= 16 && below.left + 360 <= 1424);
  assert.ok(below.arrowOffset !== null && below.arrowOffset >= 24 && below.arrowOffset <= 336);
  assert.ok(below.card.x === below.left && below.card.y === below.top);

  const above = placeTourCard({
    anchor: { x: 600, y: 700, width: 160, height: 30 },
    card: { width: 360, height: 220 },
    viewport,
  });
  assert.equal(above.side, "top");
  assert.equal(above.top, 466);

  const right = placeTourCard({
    anchor: { x: 100, y: 400, width: 120, height: 30 },
    card: { width: 360, height: 500 },
    viewport,
  });
  assert.equal(right.side, "right");
  assert.equal(right.left, 234);
  assert.ok(right.arrowOffset !== null);

  const left = placeTourCard({
    anchor: { x: 1100, y: 400, width: 120, height: 30 },
    card: { width: 360, height: 500 },
    viewport,
  });
  assert.equal(left.side, "left");
  assert.equal(left.left, 726);
});

test("card placement centers without anchor and docks bottom-right when a large target leaves no room", () => {
  const centered = placeTourCard({ anchor: null, card: { width: 360, height: 220 }, viewport });
  assert.equal(centered.side, "center");
  assert.equal(centered.left, 540);
  assert.equal(centered.top, 340);
  assert.equal(centered.arrowOffset, null);

  // 目标几乎占满视口：四周放不下，不能把卡片盖在目标的中间
  const huge = placeTourCard({
    anchor: { x: 100, y: 80, width: 1240, height: 760 },
    card: { width: 360, height: 220 },
    viewport,
  });
  assert.equal(huge.side, "center");
  assert.equal(huge.arrowOffset, null);
  assert.equal(huge.left, 1440 - 360 - 16);
  assert.equal(huge.top, 900 - 220 - 16);
});

test("card placement clamps near edges and handles small viewports", () => {
  const edge = placeTourCard({
    anchor: { x: 8, y: 8, width: 80, height: 30 },
    card: { width: 360, height: 200 },
    viewport,
  });
  assert.equal(edge.side, "bottom");
  assert.equal(edge.left, 16);
  assert.ok(edge.arrowOffset !== null && edge.arrowOffset >= 24);

  const small = placeTourCard({
    anchor: null,
    card: { width: 360, height: 260 },
    viewport: { width: 390, height: 844 },
  });
  assert.equal(small.card.width, 358);
  assert.ok(small.left >= 16 && small.left + small.card.width <= 374);
  assert.ok(small.top >= 16 && small.top + small.card.height <= 828);
});

test("blockers cover everything outside an expanded hole and handle offscreen targets", () => {
  const anchor = { x: 200, y: 150, width: 120, height: 40 };
  const blockers = computeTourBlockers(anchor, viewport, 4)!;
  assert.ok(blockers);
  assert.deepEqual(blockers.top, { x: 0, y: 0, width: 1440, height: 146 });
  assert.deepEqual(blockers.bottom, { x: 0, y: 194, width: 1440, height: 706 });
  assert.deepEqual(blockers.left, { x: 0, y: 146, width: 196, height: 48 });
  assert.deepEqual(blockers.right, { x: 324, y: 146, width: 1116, height: 48 });
  // 四块面板不覆盖挖空区
  for (const rect of Object.values(blockers)) {
    const overlaps = rect.x < 324 && rect.x + rect.width > 196 && rect.y < 194 && rect.y + rect.height > 146;
    assert.equal(overlaps, false);
  }

  assert.equal(computeTourBlockers(null, viewport), null);
  assert.equal(computeTourBlockers({ x: 200, y: 100, width: 0, height: 40 }, viewport), null);
  assert.equal(computeTourBlockers({ x: -300, y: 100, width: 120, height: 40 }, viewport), null);
  const full = computeTourBlockers({ x: -10, y: -10, width: 1600, height: 1000 }, viewport, 4)!;
  assert.equal(full.top.height, 0);
  assert.equal(full.bottom.height, 0);
  assert.equal(full.left.width, 0);
  assert.equal(full.right.width, 0);
  const partial = computeTourBlockers({ x: -20, y: 200, width: 60, height: 40 }, viewport, 4)!;
  assert.equal(partial.left.width, 0);
  assert.equal(partial.right.x, 44);
});

test("pointer point stays inside the viewport", () => {
  const point = pointerPoint({ x: 1300, y: 820, width: 120, height: 60 }, viewport);
  assert.ok(point.x >= 8 && point.x <= 1396);
  assert.ok(point.y >= 8 && point.y <= 856);
  const regular = pointerPoint({ x: 300, y: 300, width: 160, height: 40 }, viewport);
  assert.ok(regular.x > 300 && regular.x < 460);
  assert.ok(regular.y > 300 && regular.y < 340);
});
