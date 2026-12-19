import type { MessageKey } from "./i18n";

/** 新手教程的纯逻辑：步骤定义、状态机、启动门禁、存储与定位计算；不读取 DOM。 */

export type TourStepId = "welcome" | "nav-posts" | "new-post" | "editor" | "save-draft" | "publish";
export type TourAdvance = "manual" | "navigate" | "action" | "terminal";
export type TourOutcome = "completed" | "skipped";
export type TourStatus = "idle" | "active" | "completed" | "skipped";

export interface TourStep {
  id: TourStepId;
  /** 当前步骤允许的路由模式：`*` 任意，`posts/*` 匹配 posts 下一段，空串匹配概览。 */
  route: string;
  target: string;
  titleKey: MessageKey;
  bodyKey: MessageKey;
  advanceOn: TourAdvance;
  toRoute?: string;
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: "welcome",
    route: "",
    target: '[data-tour="overview-heading"]',
    titleKey: "tour.welcome.title",
    bodyKey: "tour.welcome.body",
    advanceOn: "manual",
  },
  {
    id: "nav-posts",
    route: "",
    target: '[data-tour="nav-posts"]',
    titleKey: "tour.navPosts.title",
    bodyKey: "tour.navPosts.body",
    advanceOn: "navigate",
    toRoute: "posts",
  },
  {
    id: "new-post",
    route: "posts",
    target: '[data-tour="new-post"]',
    titleKey: "tour.newPost.title",
    bodyKey: "tour.newPost.body",
    advanceOn: "navigate",
    toRoute: "posts/new",
  },
  {
    id: "editor",
    route: "posts/*",
    target: '[data-tour="editor-form"]',
    titleKey: "tour.editor.title",
    bodyKey: "tour.editor.body",
    advanceOn: "manual",
  },
  {
    id: "save-draft",
    route: "posts/*",
    target: '[data-tour="post-save"]',
    titleKey: "tour.saveDraft.title",
    bodyKey: "tour.saveDraft.body",
    advanceOn: "action",
  },
  {
    id: "publish",
    route: "*",
    target: '[data-tour="publish-button"]',
    titleKey: "tour.publish.title",
    bodyKey: "tour.publish.body",
    advanceOn: "terminal",
  },
];

export const TOUR_TOTAL = TOUR_STEPS.length;
const LAST_STEP_INDEX = TOUR_TOTAL - 1;

export interface TourState {
  status: TourStatus;
  index: number;
  savedSlug: string | null;
}

export const INITIAL_TOUR_STATE: TourState = { status: "idle", index: 0, savedSlug: null };

export type TourAction =
  | { type: "start" }
  | { type: "advance" }
  | { type: "back" }
  | { type: "saved"; slug: string }
  | { type: "skip" }
  | { type: "complete" }
  | { type: "reset" };

export function tourReducer(state: TourState, action: TourAction): TourState {
  switch (action.type) {
    case "start":
      return { status: "active", index: 0, savedSlug: null };
    case "advance":
      if (state.status !== "active") return state;
      if (state.index >= LAST_STEP_INDEX) {
        return { ...state, status: "completed", index: LAST_STEP_INDEX };
      }
      return { ...state, index: state.index + 1 };
    case "back":
      if (state.status !== "active" || state.index <= 0) return state;
      return { ...state, index: state.index - 1 };
    case "saved":
      if (state.status !== "active") return state;
      return { ...state, savedSlug: action.slug };
    case "skip":
      if (state.status !== "active") return state;
      return { ...state, status: "skipped" };
    case "complete":
      if (state.status !== "active") return state;
      return { ...state, status: "completed" };
    case "reset":
      return INITIAL_TOUR_STATE;
  }
}

export function currentTourStep(state: TourState): TourStep | null {
  if (state.status !== "active") return null;
  return TOUR_STEPS[state.index] ?? null;
}

export function previousTourStep(state: TourState): TourStep | null {
  if (state.status !== "active" || state.index <= 0) return null;
  return TOUR_STEPS[state.index - 1] ?? null;
}

export function stepProgress(index: number): { current: number; total: number } {
  const total = TOUR_TOTAL;
  const current = Math.min(total, Math.max(1, index + 1));
  return { current, total };
}

function cleanRoute(route: string): string {
  return route.replace(/^#\/?/, "").replace(/\/+$/, "");
}

/** 路由模式匹配：`*` 匹配任意路由，`posts/*` 匹配 posts 下一段，空串匹配概览。 */
export function routeMatchesRoute(pattern: string, route: string): boolean {
  if (pattern === "*") return true;
  const cleaned = cleanRoute(route);
  const p = pattern.split("/").filter(Boolean);
  const r = cleaned.split("/").filter(Boolean);
  if (p.length !== r.length) return false;
  return p.every((segment, index) => segment === "*" || segment === r[index]);
}

export function navigateTargetForRoute(route: string): string {
  const cleaned = cleanRoute(route);
  return cleaned === "" ? "#/" : `#/${cleaned}`;
}

/** 回退或跨步骤时该步骤应停留的路由；保存过草稿后优先打开刚保存的文章。 */
export function routeForStep(step: TourStep, savedSlug: string | null): string {
  if (step.id === "editor" || step.id === "save-draft") {
    return savedSlug ? `posts/${savedSlug}` : "posts/new";
  }
  return step.route === "*" ? "" : step.route;
}

/** 当前步骤的合法路由：导航步骤允许目标路由，保存步骤允许保存成功后的文章列表路由。 */
export function isExpectedTourRoute(step: TourStep, route: string): boolean {
  if (routeMatchesRoute(step.route, route)) return true;
  if (step.advanceOn === "navigate" && step.toRoute && routeMatchesRoute(step.toRoute, route)) return true;
  if (step.id === "save-draft" && routeMatchesRoute("posts", route)) return true;
  return false;
}

export function backRouteForCurrentStep(state: TourState): string | null {
  const previous = previousTourStep(state);
  return previous ? routeForStep(previous, state.savedSlug) : null;
}

export type TourBlockReason = "notReady" | "noSite" | "lock" | "busy" | "conflict" | "remoteUpdate";

export interface TourGateInput {
  phase: string;
  hasSite: boolean;
  tabLockStatus: string;
  busy: string;
  hasConflict: boolean;
  hasRemoteUpdate: boolean;
}

export type TourGate = { ok: true } | { ok: false; reason: TourBlockReason };

export function tourStartGate(input: TourGateInput): TourGate {
  if (input.phase !== "ready" || !input.hasSite) return { ok: false, reason: input.phase !== "ready" ? "notReady" : "noSite" };
  if (input.tabLockStatus !== "active") return { ok: false, reason: "lock" };
  if (input.busy !== "") return { ok: false, reason: "busy" };
  if (input.hasConflict) return { ok: false, reason: "conflict" };
  if (input.hasRemoteUpdate) return { ok: false, reason: "remoteUpdate" };
  return { ok: true };
}

export function tourBlockedMessageKey(reason: TourBlockReason): MessageKey {
  switch (reason) {
    case "notReady":
    case "noSite":
      return "tour.blockedNotReady";
    case "lock":
      return "tour.blockedLock";
    case "busy":
      return "tour.blockedBusy";
    case "conflict":
      return "tour.blockedConflict";
    case "remoteUpdate":
      return "tour.blockedRemote";
  }
}

export interface TourStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface TourStorageRecord {
  outcome: TourOutcome;
  updatedAt: string;
}

export function tourStorageKey(owner: string, repo: string): string {
  return `colophon.tour.v1.${owner}/${repo}`;
}

function defaultTourStorage(): TourStorageLike | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function readTourOutcome(
  owner: string,
  repo: string,
  storage?: TourStorageLike | null,
): TourOutcome | null {
  const store = storage === undefined ? defaultTourStorage() : storage;
  if (!store) return null;
  try {
    const raw = store.getItem(tourStorageKey(owner, repo));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TourStorageRecord> | null;
    if (parsed && (parsed.outcome === "completed" || parsed.outcome === "skipped")) return parsed.outcome;
  } catch {
    // 存储禁用或内容损坏时按“未看过教程”处理
  }
  return null;
}

export function writeTourOutcome(
  owner: string,
  repo: string,
  outcome: TourOutcome,
  storage?: TourStorageLike | null,
  now: Date = new Date(),
): boolean {
  const store = storage === undefined ? defaultTourStorage() : storage;
  if (!store) return false;
  try {
    const record: TourStorageRecord = { outcome, updatedAt: now.toISOString() };
    store.setItem(tourStorageKey(owner, repo), JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export interface TourRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TourSize {
  width: number;
  height: number;
}

export type TourSide = "top" | "bottom" | "left" | "right" | "center";

export interface TourPlacement {
  left: number;
  top: number;
  side: TourSide;
  /** 箭头相对卡片左 / 上边缘的偏移；侧边居中或无箭头时为 null。 */
  arrowOffset: number | null;
  card: TourRect;
}

export interface TourViewport {
  width: number;
  height: number;
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}

function positionInViewport(
  preferredX: number,
  preferredY: number,
  size: TourSize,
  viewport: TourViewport,
  margin: number,
): { left: number; top: number } {
  const maxLeft = Math.max(margin, viewport.width - size.width - margin);
  const maxTop = Math.max(margin, viewport.height - size.height - margin);
  return {
    left: clamp(preferredX, margin, maxLeft),
    top: clamp(preferredY, margin, maxTop),
  };
}

function rectsOverlap(a: TourRect, b: TourRect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function placeTourCard({
  anchor,
  card,
  viewport,
  gap = 14,
  margin = 16,
}: {
  anchor: TourRect | null;
  card: TourSize;
  viewport: TourViewport;
  gap?: number;
  margin?: number;
}): TourPlacement {
  const width = Math.min(card.width, Math.max(0, viewport.width - margin * 2));
  const height = Math.min(card.height, Math.max(0, viewport.height - margin * 2));
  const size = { width, height };

  if (!anchor) {
    const centered = positionInViewport((viewport.width - width) / 2, (viewport.height - height) / 2, size, viewport, margin);
    return {
      ...centered,
      side: "center",
      arrowOffset: null,
      card: { x: centered.left, y: centered.top, width, height },
    };
  }

  const anchorCenterX = anchor.x + anchor.width / 2;
  const anchorCenterY = anchor.y + anchor.height / 2;
  const spaces = {
    bottom: viewport.height - (anchor.y + anchor.height),
    top: anchor.y,
    right: viewport.width - (anchor.x + anchor.width),
    left: anchor.x,
  };
  const fits = {
    bottom: spaces.bottom >= height + gap + margin,
    top: spaces.top >= height + gap + margin,
    right: spaces.right >= width + gap + margin,
    left: spaces.left >= width + gap + margin,
  };
  const order: Array<Exclude<TourSide, "center">> = ["bottom", "top", "right", "left"];
  const preferred = order.find((side) => fits[side]);

  if (preferred) {
    const horizontal = preferred === "bottom" || preferred === "top";
    let left: number;
    let top: number;
    if (preferred === "bottom") {
      left = anchorCenterX - width / 2;
      top = anchor.y + anchor.height + gap;
    } else if (preferred === "top") {
      left = anchorCenterX - width / 2;
      top = anchor.y - gap - height;
    } else if (preferred === "right") {
      left = anchor.x + anchor.width + gap;
      top = anchorCenterY - height / 2;
    } else {
      left = anchor.x - gap - width;
      top = anchorCenterY - height / 2;
    }
    const clamped = positionInViewport(left, top, size, viewport, margin);
    const arrowOffset = horizontal
      ? clamp(anchorCenterX - clamped.left, 24, Math.max(24, width - 24))
      : clamp(anchorCenterY - clamped.top, 24, Math.max(24, height - 24));
    return {
      left: clamped.left,
      top: clamped.top,
      side: preferred,
      arrowOffset,
      card: { x: clamped.left, y: clamped.top, width, height },
    };
  }

  // 四周都放不下（例如很高的编辑表单）：选择可用空间最大的一侧并夹在视口内；
  // 若仍与目标重叠明显，就退化为居中说明卡，避免箭头指向被遮住的元素。
  const largest = order.reduce((best, side) => (spaces[side] > spaces[best] ? side : best), "bottom" as Exclude<TourSide, "center">);
  let left = (viewport.width - width) / 2;
  let top = (viewport.height - height) / 2;
  if (largest === "bottom") top = anchor.y + anchor.height + gap;
  else if (largest === "top") top = anchor.y - gap - height;
  else if (largest === "right") left = anchor.x + anchor.width + gap;
  else left = anchor.x - gap - width;
  const clamped = positionInViewport(left, top, size, viewport, margin);
  const cardRect = { x: clamped.left, y: clamped.top, width, height };
  if (rectsOverlap(cardRect, anchor)) {
    // 大目标（例如很高的编辑表单）没有四周空位时停靠右下角，尽量让标题 / 正文等上半区可操作。
    const docked = positionInViewport(viewport.width - width - margin, viewport.height - height - margin, size, viewport, margin);
    return {
      ...docked,
      side: "center",
      arrowOffset: null,
      card: { x: docked.left, y: docked.top, width, height },
    };
  }
  const horizontal = largest === "bottom" || largest === "top";
  const arrowOffset = horizontal
    ? clamp(anchorCenterX - clamped.left, 24, Math.max(24, width - 24))
    : clamp(anchorCenterY - clamped.top, 24, Math.max(24, height - 24));
  return {
    left: clamped.left,
    top: clamped.top,
    side: largest,
    arrowOffset,
    card: cardRect,
  };
}

export interface TourBlockers {
  top: TourRect;
  bottom: TourRect;
  left: TourRect;
  right: TourRect;
}

/** 四块 blocker 围出目标挖空；目标不可见 / 完全离屏时返回 null（调用方用整屏遮罩）。 */
export function computeTourBlockers(
  anchor: TourRect | null,
  viewport: TourViewport,
  padding = 4,
): TourBlockers | null {
  if (!anchor || anchor.width <= 0 || anchor.height <= 0) return null;
  const x = clamp(anchor.x - padding, 0, viewport.width);
  const y = clamp(anchor.y - padding, 0, viewport.height);
  const right = clamp(anchor.x + anchor.width + padding, 0, viewport.width);
  const bottom = clamp(anchor.y + anchor.height + padding, 0, viewport.height);
  if (right <= x || bottom <= y) return null;
  return {
    top: { x: 0, y: 0, width: viewport.width, height: y },
    bottom: { x: 0, y: bottom, width: viewport.width, height: viewport.height - bottom },
    left: { x: 0, y, width: x, height: bottom - y },
    right: { x: right, y, width: viewport.width - right, height: bottom - y },
  };
}

export interface TourTabInput {
  activeZone: "card" | "target" | "outside";
  activeIndex: number;
  targetCount: number;
  cardCount: number;
  shiftKey: boolean;
}

export interface TourTabMove {
  preventDefault: boolean;
  zone: "card" | "target" | null;
  index: number;
}

/**
 * Tab 焦点圈闭：目标内允许原生 Tab 逐项移动（保留编辑器等自定义 Tab 行为），
 * 只在目标首尾边界或卡片按钮首尾循环时接管，绝不把焦点送到被遮罩挡住的后台控件。
 */
export function resolveTourTab({ activeZone, activeIndex, targetCount, cardCount, shiftKey }: TourTabInput): TourTabMove {
  if (activeZone === "target" && targetCount > 0) {
    if (activeIndex < 0) {
      return { preventDefault: true, zone: "target", index: shiftKey ? targetCount - 1 : 0 };
    }
    if (shiftKey && activeIndex === 0) {
      return cardCount > 0
        ? { preventDefault: true, zone: "card", index: cardCount - 1 }
        : { preventDefault: true, zone: null, index: -1 };
    }
    if (!shiftKey && activeIndex === targetCount - 1) {
      return cardCount > 0
        ? { preventDefault: true, zone: "card", index: 0 }
        : { preventDefault: true, zone: null, index: -1 };
    }
    return { preventDefault: false, zone: null, index: -1 };
  }
  if (cardCount === 0) return { preventDefault: true, zone: null, index: -1 };
  if (activeZone === "card" && activeIndex >= 0 && activeIndex < cardCount) {
    if (shiftKey && activeIndex === 0) return { preventDefault: true, zone: "card", index: cardCount - 1 };
    if (!shiftKey && activeIndex === cardCount - 1) return { preventDefault: true, zone: "card", index: 0 };
    return { preventDefault: false, zone: null, index: -1 };
  }
  return { preventDefault: true, zone: "card", index: shiftKey ? cardCount - 1 : 0 };
}

/**
 * 保存步骤只在「真实保存成功」后前进：需要同时满足
 * 1) 应用内刚收到一次成功的 post-saved 信号（不是单纯路由变化或已有待发布草稿），
 * 2) 本层确实观察到从编辑路由迁移到文章列表路由。
 * 返回刚保存的 slug；否则返回 null（路由回退 / 取消 / 保存失败都不推进）。
 */
export function savedTransitionSlug(
  previousRoute: string | null,
  route: string,
  savedSignal: string | null,
): string | null {
  if (!savedSignal || !savedSignal.trim()) return null;
  if (previousRoute === null || routeMatchesRoute("posts", previousRoute)) return null;
  if (!routeMatchesRoute("posts", route)) return null;
  return savedSignal;
}

export function pointerPoint(anchor: TourRect, viewport: TourViewport): { x: number; y: number } {
  const x = clamp(anchor.x + anchor.width * 0.62, 8, Math.max(8, viewport.width - 44));
  const y = clamp(anchor.y + anchor.height * 0.56, 8, Math.max(8, viewport.height - 44));
  return { x: Math.round(x), y: Math.round(y) };
}
