import type { MessageKey } from "./i18n";

/** 全流程只看不写导览的纯逻辑：章节 / 步骤定义、状态机、启动门禁、存储与定位计算；不读取 DOM。 */

export type TourChapterId = "overview" | "content" | "site" | "publish";
export type TourStepId =
  | "welcome"
  | "overview-preview"
  | "nav-map"
  | "overview-status"
  | "posts"
  | "post-editor"
  | "post-save"
  | "notes"
  | "projects"
  | "profile"
  | "site"
  | "theme"
  | "history"
  | "publish-flow"
  | "open-site"
  | "install-pwa"
  | "finish";
export type TourOutcome = "completed" | "skipped";
export type TourStatus = "idle" | "active" | "completed" | "skipped";

export interface TourChapter {
  id: TourChapterId;
  number: number;
  titleKey: MessageKey;
}

export const TOUR_CHAPTERS: readonly TourChapter[] = [
  { id: "overview", number: 1, titleKey: "tour.chapter.overview" },
  { id: "content", number: 2, titleKey: "tour.chapter.content" },
  { id: "site", number: 3, titleKey: "tour.chapter.site" },
  { id: "publish", number: 4, titleKey: "tour.chapter.publish" },
];

export interface TourStep {
  id: TourStepId;
  chapter: TourChapterId;
  /** 该步骤所在路由（空串为概览）；`下一步` / 跳章会自动导航到这里。 */
  route: string;
  /** 稳定锚点；欢迎与收尾的居中卡片为 null。 */
  target: string | null;
  titleKey: MessageKey;
  bodyKey: MessageKey;
  /** 可选步骤（例如 PWA 安装）：目标不存在时自动跳过。 */
  optional?: boolean;
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: "welcome",
    chapter: "overview",
    route: "",
    target: null,
    titleKey: "tour.welcome.title",
    bodyKey: "tour.welcome.body",
  },
  {
    id: "overview-preview",
    chapter: "overview",
    route: "",
    target: '[data-tour="overview-preview"]',
    titleKey: "tour.overviewPreview.title",
    bodyKey: "tour.overviewPreview.body",
  },
  {
    id: "nav-map",
    chapter: "overview",
    route: "",
    target: '[data-tour="nav-map"]',
    titleKey: "tour.navMap.title",
    bodyKey: "tour.navMap.body",
  },
  {
    id: "overview-status",
    chapter: "overview",
    route: "",
    target: '[data-tour="overview-inspect"]',
    titleKey: "tour.overviewStatus.title",
    bodyKey: "tour.overviewStatus.body",
  },
  {
    id: "posts",
    chapter: "content",
    route: "posts",
    target: '[data-tour="new-post"]',
    titleKey: "tour.posts.title",
    bodyKey: "tour.posts.body",
  },
  {
    id: "post-editor",
    chapter: "content",
    route: "posts/new",
    target: '[data-tour="editor-form"]',
    titleKey: "tour.postEditor.title",
    bodyKey: "tour.postEditor.body",
  },
  {
    id: "post-save",
    chapter: "content",
    route: "posts/new",
    target: '[data-tour="post-save"]',
    titleKey: "tour.postSave.title",
    bodyKey: "tour.postSave.body",
  },
  {
    id: "notes",
    chapter: "content",
    route: "notes",
    target: '[data-tour="notes-composer"]',
    titleKey: "tour.notes.title",
    bodyKey: "tour.notes.body",
  },
  {
    id: "projects",
    chapter: "content",
    route: "projects",
    target: '[data-tour="new-project"]',
    titleKey: "tour.projects.title",
    bodyKey: "tour.projects.body",
  },
  {
    id: "profile",
    chapter: "content",
    route: "profile",
    target: '[data-tour="profile-form"]',
    titleKey: "tour.profile.title",
    bodyKey: "tour.profile.body",
  },
  {
    id: "site",
    chapter: "site",
    route: "site",
    target: '[data-tour="site-identity"]',
    titleKey: "tour.site.title",
    bodyKey: "tour.site.body",
  },
  {
    id: "theme",
    chapter: "site",
    route: "theme",
    target: '[data-tour="theme-current"]',
    titleKey: "tour.theme.title",
    bodyKey: "tour.theme.body",
  },
  {
    id: "history",
    chapter: "site",
    route: "history",
    target: '[data-tour="history-list"]',
    titleKey: "tour.history.title",
    bodyKey: "tour.history.body",
  },
  {
    id: "publish-flow",
    chapter: "publish",
    route: "",
    target: '[data-tour="publish-status"]',
    titleKey: "tour.publishFlow.title",
    bodyKey: "tour.publishFlow.body",
  },
  {
    id: "open-site",
    chapter: "publish",
    route: "",
    target: '[data-tour="open-site"]',
    titleKey: "tour.openSite.title",
    bodyKey: "tour.openSite.body",
  },
  {
    id: "install-pwa",
    chapter: "publish",
    route: "",
    target: '[data-tour="install-pwa"]',
    titleKey: "tour.installPwa.title",
    bodyKey: "tour.installPwa.body",
    optional: true,
  },
  {
    id: "finish",
    chapter: "publish",
    route: "",
    target: null,
    titleKey: "tour.finish.title",
    bodyKey: "tour.finish.body",
  },
];

export const TOUR_TOTAL = TOUR_STEPS.length;
export const TOUR_STEP_IDS: readonly TourStepId[] = TOUR_STEPS.map((step) => step.id);
export const TOUR_CHAPTER_IDS: readonly TourChapterId[] = TOUR_CHAPTERS.map((chapter) => chapter.id);
const LAST_STEP_INDEX = TOUR_TOTAL - 1;

function clampIndex(index: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.min(LAST_STEP_INDEX, Math.max(0, Math.trunc(index)));
}

function normalizeChapters(chapters: readonly TourChapterId[] | undefined): TourChapterId[] {
  if (!chapters) return [];
  const unique: TourChapterId[] = [];
  for (const chapter of chapters) {
    if (TOUR_CHAPTER_IDS.includes(chapter) && !unique.includes(chapter)) unique.push(chapter);
  }
  return unique;
}

function addChapter(chapters: readonly TourChapterId[], chapter: TourChapterId): TourChapterId[] {
  return chapters.includes(chapter) ? [...chapters] : normalizeChapters([...chapters, chapter]);
}

export function chapterById(id: TourChapterId): TourChapter {
  return TOUR_CHAPTERS.find((chapter) => chapter.id === id) ?? TOUR_CHAPTERS[0]!;
}

export function stepsForChapter(id: TourChapterId): TourStep[] {
  return TOUR_STEPS.filter((step) => step.chapter === id);
}

export function firstStepIndexForChapter(id: TourChapterId): number {
  const index = TOUR_STEPS.findIndex((step) => step.chapter === id);
  return index < 0 ? 0 : index;
}

export function stepIndexById(id: TourStepId): number {
  const index = TOUR_STEPS.findIndex((step) => step.id === id);
  return index < 0 ? 0 : index;
}

export function lastStepIndexForChapter(id: TourChapterId): number {
  let last = firstStepIndexForChapter(id);
  TOUR_STEPS.forEach((step, index) => {
    if (step.chapter === id) last = index;
  });
  return last;
}

export interface TourState {
  status: TourStatus;
  index: number;
  completedChapters: TourChapterId[];
  /** 每次开始 / 继续 / 跳章都换一次运行标识，让覆盖层重置本地接管与焦点状态。 */
  runId: number;
}

export const INITIAL_TOUR_STATE: TourState = { status: "idle", index: 0, completedChapters: [], runId: 0 };

export type TourAction =
  | { type: "start" }
  | { type: "startAt"; index: number; completedChapters?: readonly TourChapterId[] }
  | { type: "advance" }
  | { type: "back" }
  | { type: "jump"; index: number }
  | { type: "skipChapter" }
  | { type: "skip" }
  | { type: "complete" }
  | { type: "reset" };

export function tourReducer(state: TourState, action: TourAction): TourState {
  switch (action.type) {
    case "start":
      return { status: "active", index: 0, completedChapters: [], runId: state.runId + 1 };
    case "startAt":
      return {
        status: "active",
        index: clampIndex(action.index),
        completedChapters: normalizeChapters(action.completedChapters),
        runId: state.runId + 1,
      };
    case "advance": {
      if (state.status !== "active") return state;
      if (state.index >= LAST_STEP_INDEX) {
        return { ...state, status: "completed", completedChapters: [...TOUR_CHAPTER_IDS] };
      }
      const current = TOUR_STEPS[state.index];
      const nextIndex = state.index + 1;
      const next = TOUR_STEPS[nextIndex];
      const completedChapters =
        current && next && current.chapter !== next.chapter
          ? addChapter(state.completedChapters, current.chapter)
          : state.completedChapters;
      return { ...state, index: nextIndex, completedChapters };
    }
    case "back": {
      if (state.status !== "active" || state.index <= 0) return state;
      const current = TOUR_STEPS[state.index];
      const previousIndex = state.index - 1;
      const previous = TOUR_STEPS[previousIndex];
      const completedChapters =
        current && previous && current.chapter !== previous.chapter
          ? normalizeChapters(state.completedChapters.filter((chapter) => chapter !== previous.chapter))
          : state.completedChapters;
      return { ...state, index: previousIndex, completedChapters };
    }
    case "jump":
      if (state.status !== "active") return state;
      return { ...state, index: clampIndex(action.index) };
    case "skipChapter": {
      if (state.status !== "active") return state;
      const current = TOUR_STEPS[state.index];
      if (!current) return state;
      const last = lastStepIndexForChapter(current.chapter);
      if (last >= LAST_STEP_INDEX) {
        // 发布章跳过剩余步骤落在收尾卡，由用户自己完成导览，不替用户记录完成。
        return { ...state, index: LAST_STEP_INDEX };
      }
      return {
        ...state,
        index: last + 1,
        completedChapters: addChapter(state.completedChapters, current.chapter),
      };
    }
    case "skip":
      if (state.status !== "active") return state;
      return { ...state, status: "skipped" };
    case "complete":
      if (state.status !== "active") return state;
      return { ...state, status: "completed", completedChapters: [...TOUR_CHAPTER_IDS] };
    case "reset":
      return INITIAL_TOUR_STATE;
  }
}

/** 导览进度只能写回启动它的站点；切站那一帧里的旧状态不得落到新站点键上。 */
export function shouldPersistTourProgress(status: TourStatus, stateScope: string, currentScope: string): boolean {
  return status !== "idle" && stateScope !== "" && stateScope === currentScope;
}

export function currentTourStep(state: TourState): TourStep | null {
  if (state.status !== "active") return null;
  return TOUR_STEPS[clampIndex(state.index)] ?? null;
}

export function previousTourStep(state: TourState): TourStep | null {
  if (state.status !== "active" || state.index <= 0) return null;
  return TOUR_STEPS[clampIndex(state.index - 1)] ?? null;
}

export function stepProgress(index: number): { current: number; total: number } {
  const total = TOUR_TOTAL;
  const current = clampIndex(index) + 1;
  return { current, total };
}

export interface TourChapterProgress {
  chapter: TourChapter;
  chapterIndex: number;
  currentInChapter: number;
  totalInChapter: number;
  globalCurrent: number;
  globalTotal: number;
  step: TourStep;
}

export function chapterProgress(index: number): TourChapterProgress {
  const safeIndex = clampIndex(index);
  const step = TOUR_STEPS[safeIndex]!;
  const chapterSteps = stepsForChapter(step.chapter);
  const position = chapterSteps.findIndex((item) => item.id === step.id);
  const chapter = chapterById(step.chapter);
  return {
    chapter,
    chapterIndex: TOUR_CHAPTERS.findIndex((item) => item.id === step.chapter),
    currentInChapter: Math.max(1, position + 1),
    totalInChapter: chapterSteps.length,
    globalCurrent: safeIndex + 1,
    globalTotal: TOUR_TOTAL,
    step,
  };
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

export function routeForStep(step: TourStep): string {
  return step.route;
}

/** 当前步骤的合法路由：精确匹配步骤声明的路由。 */
export function isExpectedTourRoute(step: TourStep, route: string): boolean {
  return routeMatchesRoute(step.route, route);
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

export interface TourProgress {
  lastChapterId: TourChapterId;
  lastStepId: TourStepId;
  completedChapters: TourChapterId[];
  completed: boolean;
  updatedAt: string;
}

export type TourProgressInput = Omit<TourProgress, "updatedAt">;

export function tourStorageKey(owner: string, repo: string): string {
  return `colophon.tour.v2.${owner}/${repo}`;
}

function defaultTourStorage(): TourStorageLike | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function isChapterId(value: unknown): value is TourChapterId {
  return typeof value === "string" && (TOUR_CHAPTER_IDS as readonly string[]).includes(value);
}

function isStepId(value: unknown): value is TourStepId {
  return typeof value === "string" && (TOUR_STEP_IDS as readonly string[]).includes(value);
}

export function readTourProgress(
  owner: string,
  repo: string,
  storage?: TourStorageLike | null,
): TourProgress | null {
  const store = storage === undefined ? defaultTourStorage() : storage;
  if (!store) return null;
  try {
    const raw = store.getItem(tourStorageKey(owner, repo));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TourProgress> | null;
    if (!parsed || !isStepId(parsed.lastStepId)) return null;
    const step = TOUR_STEPS[stepIndexById(parsed.lastStepId)]!;
    const lastChapterId = isChapterId(parsed.lastChapterId) ? parsed.lastChapterId : step.chapter;
    return {
      lastChapterId,
      lastStepId: parsed.lastStepId,
      completedChapters: normalizeChapters(Array.isArray(parsed.completedChapters) ? parsed.completedChapters : []),
      completed: parsed.completed === true,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
    };
  } catch {
    // 存储禁用或内容损坏时按“未看过导览”处理
  }
  return null;
}

export function writeTourProgress(
  owner: string,
  repo: string,
  progress: TourProgressInput,
  storage?: TourStorageLike | null,
  now: Date = new Date(),
): boolean {
  const store = storage === undefined ? defaultTourStorage() : storage;
  if (!store) return false;
  try {
    const step = TOUR_STEPS[stepIndexById(progress.lastStepId)] ?? TOUR_STEPS[0]!;
    const record: TourProgress = {
      lastChapterId: isChapterId(progress.lastChapterId) ? progress.lastChapterId : step.chapter,
      lastStepId: progress.lastStepId,
      completedChapters: normalizeChapters(progress.completedChapters),
      completed: progress.completed === true,
      updatedAt: now.toISOString(),
    };
    store.setItem(tourStorageKey(owner, repo), JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function progressFromState(state: TourState, options?: { completed?: boolean }): TourProgressInput | null {
  if (state.status === "idle") return null;
  const step = TOUR_STEPS[clampIndex(state.index)] ?? TOUR_STEPS[0]!;
  const completed = options?.completed ?? state.status === "completed";
  return {
    lastChapterId: step.chapter,
    lastStepId: step.id,
    completedChapters: completed ? [...TOUR_CHAPTER_IDS] : normalizeChapters(state.completedChapters),
    completed,
  };
}

export function resumeIndexFromProgress(progress: TourProgress | null): number {
  if (!progress) return 0;
  const byStep = TOUR_STEPS.findIndex((step) => step.id === progress.lastStepId);
  if (byStep >= 0) return byStep;
  return firstStepIndexForChapter(progress.lastChapterId);
}

export type TourStartChoice =
  | { kind: "fresh" }
  | { kind: "resume" }
  | { kind: "chapter"; chapter: TourChapterId };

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

export interface TourRadii {
  topLeft: number;
  topRight: number;
  bottomRight: number;
  bottomLeft: number;
}

export const ZERO_TOUR_RADII: TourRadii = { topLeft: 0, topRight: 0, bottomRight: 0, bottomLeft: 0 };

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function clampTourRadii(radii: TourRadii, width: number, height: number): TourRadii {
  const max = Math.max(0, Math.min(width, height) / 2);
  const normalize = (value: number) => clamp(Number.isFinite(value) ? value : 0, 0, max);
  const next: TourRadii = {
    topLeft: normalize(radii.topLeft),
    topRight: normalize(radii.topRight),
    bottomRight: normalize(radii.bottomRight),
    bottomLeft: normalize(radii.bottomLeft),
  };
  // 与 CSS 相邻圆角半径求和限制一致，避免绘制出无法闭合的弧线。
  const scale = Math.min(
    1,
    next.topLeft + next.topRight > width && next.topLeft + next.topRight > 0 ? width / (next.topLeft + next.topRight) : 1,
    next.bottomLeft + next.bottomRight > width && next.bottomLeft + next.bottomRight > 0 ? width / (next.bottomLeft + next.bottomRight) : 1,
    next.topLeft + next.bottomLeft > height && next.topLeft + next.bottomLeft > 0 ? height / (next.topLeft + next.bottomLeft) : 1,
    next.topRight + next.bottomRight > height && next.topRight + next.bottomRight > 0 ? height / (next.topRight + next.bottomRight) : 1,
  );
  if (scale >= 1) return next;
  return {
    topLeft: round(next.topLeft * scale),
    topRight: round(next.topRight * scale),
    bottomRight: round(next.bottomRight * scale),
    bottomLeft: round(next.bottomLeft * scale),
  };
}

/** 生成单个（或带圆角洞的复合）SVG 路径，用来让高亮描边与遮罩挖空共享同一轮廓。 */
export function roundedRectPath(rect: TourRect, radii: TourRadii): string {
  const x = round(rect.x);
  const y = round(rect.y);
  const w = Math.max(0, round(rect.width));
  const h = Math.max(0, round(rect.height));
  const r = clampTourRadii(radii, w, h);
  const right = round(x + w);
  const bottom = round(y + h);
  return [
    `M ${round(x + r.topLeft)} ${y}`,
    `H ${round(x + w - r.topRight)}`,
    r.topRight > 0 ? `A ${round(r.topRight)} ${round(r.topRight)} 0 0 1 ${right} ${round(y + r.topRight)}` : `L ${right} ${y}`,
    `V ${round(y + h - r.bottomRight)}`,
    r.bottomRight > 0 ? `A ${round(r.bottomRight)} ${round(r.bottomRight)} 0 0 1 ${round(x + w - r.bottomRight)} ${bottom}` : `L ${right} ${bottom}`,
    `H ${round(x + r.bottomLeft)}`,
    r.bottomLeft > 0 ? `A ${round(r.bottomLeft)} ${round(r.bottomLeft)} 0 0 1 ${x} ${round(y + h - r.bottomLeft)}` : `L ${x} ${bottom}`,
    `V ${round(y + r.topLeft)}`,
    r.topLeft > 0 ? `A ${round(r.topLeft)} ${round(r.topLeft)} 0 0 1 ${round(x + r.topLeft)} ${y}` : `L ${x} ${y}`,
    "Z",
  ].join(" ");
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
  gap = 18,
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
    // 大目标（例如很高的编辑表单）没有四周空位时停靠右下角，保留页面主体可读、可交互。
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
