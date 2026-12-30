import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type Dispatch,
} from "react";
import { createPortal } from "react-dom";
import type { AppApi } from "../lib/useApp";
import { t } from "../lib/i18n";
import { unsavedGuard } from "../lib/unsaved-guard";
import { hasSuccessfulSiteBuild } from "../lib/first-site-tour";
import {
  TOUR_CHAPTERS,
  TOUR_STEPS,
  TOUR_TOTAL,
  ZERO_TOUR_RADII,
  chapterProgress,
  clampTourRadii,
  currentTourStep,
  firstStepIndexForChapter,
  isExpectedTourRoute,
  lastStepIndexForChapter,
  navigateTargetForRoute,
  placeTourCard,
  roundedRectPath,
  routeForStep,
  stepsForChapter,
  type TourAction,
  type TourOutcome,
  type TourRadii,
  type TourRect,
  type TourState,
  type TourStep,
  type TourStepId,
} from "../lib/tour";

interface Props {
  app: AppApi;
  route: string;
  state: TourState;
  paused: boolean;
  dispatch: Dispatch<TourAction>;
  onNavigate: (hash: string) => boolean;
  onFinish: (outcome: TourOutcome, options?: { restoreFocus?: boolean }) => void;
}

const MISSING_DELAY_MS = 1800;

/** 同步检查 DOM 中是否已有系统弹窗；用于补齐 MutationObserver 回调前的一帧竞态。 */
function systemModalPresent(): boolean {
  return typeof document !== "undefined"
    && Boolean(document.querySelector(".modal-backdrop, .lock-screen, .conflict-backdrop"));
}

function sameRect(a: TourRect, b: TourRect): boolean {
  return Math.abs(a.x - b.x) < 0.5
    && Math.abs(a.y - b.y) < 0.5
    && Math.abs(a.width - b.width) < 0.5
    && Math.abs(a.height - b.height) < 0.5;
}

function sameRadii(a: TourRadii, b: TourRadii): boolean {
  return Math.abs(a.topLeft - b.topLeft) < 0.1
    && Math.abs(a.topRight - b.topRight) < 0.1
    && Math.abs(a.bottomRight - b.bottomRight) < 0.1
    && Math.abs(a.bottomLeft - b.bottomLeft) < 0.1;
}

/** 读取目标实际的四角圆角，让高亮描边与遮罩挖空跟随胶囊按钮 / 卡片 / 侧栏链接 / 无圆角标题。 */
function readRadii(element: HTMLElement): TourRadii {
  const style = getComputedStyle(element);
  const box = element.getBoundingClientRect();
  const percentBase = Math.max(0, Math.min(box.width, box.height));
  const parse = (value: string | undefined): number => {
    if (!value) return 0;
    const first = value.trim().split(/\s+/)[0] ?? "0";
    const number = parseFloat(first);
    if (!Number.isFinite(number)) return 0;
    return first.endsWith("%") ? (number / 100) * percentBase : number;
  };
  return {
    topLeft: parse(style.borderTopLeftRadius),
    topRight: parse(style.borderTopRightRadius),
    bottomRight: parse(style.borderBottomRightRadius),
    bottomLeft: parse(style.borderBottomLeftRadius),
  };
}

/** 全流程只看不写导览覆盖层：挂在 App 根部，跨路由保持；暂停 / 退出时不残留遮罩。 */
export function TourOverlay(props: Props) {
  if (props.state.status !== "active" || props.paused) return null;
  return <TourLayer key={props.state.runId} {...props} />;
}

function TourLayer({
  app,
  route,
  state,
  dispatch,
  onNavigate,
  onFinish,
}: Props) {
  const step: TourStep = currentTourStep(state) ?? TOUR_STEPS[0]!;
  const progress = chapterProgress(state.index);
  const isLast = state.index === TOUR_TOTAL - 1;
  const isCenter = step.target === null;
  const titleId = useId();
  const descId = useId();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const directoryRef = useRef<HTMLDivElement | null>(null);
  const skippedOptionalRef = useRef<TourStepId | null>(null);
  const pendingNavRef = useRef<{ index: number; action: TourAction } | null>(null);
  const pendingResumeRef = useRef(false);

  const [rect, setRect] = useState<TourRect | null>(null);
  const [radii, setRadii] = useState<TourRadii>(ZERO_TOUR_RADII);
  const [missing, setMissing] = useState(false);
  const [retry, setRetry] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  const [cardSize, setCardSize] = useState(() => ({
    width: Math.min(isCenter ? 520 : 360, Math.max(0, window.innerWidth - 32)),
    height: isCenter ? 360 : 220,
  }));
  const [domModalOpen, setDomModalOpen] = useState(false);

  const guardSnapshot = useSyncExternalStore(
    unsavedGuard.subscribe,
    unsavedGuard.getSnapshot,
    unsavedGuard.getSnapshot,
  );
  const modalOpen = Boolean(guardSnapshot.pending) || domModalOpen;
  const lastRun = app.progress?.run ?? app.state?.lastRun ?? null;
  const showPreviewBuildingNote = step.id === "overview-preview" && !hasSuccessfulSiteBuild(lastRun);

  const goToStep = useCallback((targetIndex: number, action: TourAction): boolean => {
    const target = TOUR_STEPS[targetIndex];
    if (target && !isExpectedTourRoute(target, route)) {
      if (!onNavigate(navigateTargetForRoute(routeForStep(target)))) {
        // 离开被未保存守卫拦下：等用户确认后再在目标路由到达时推进当前步骤；取消则丢弃意图。
        pendingNavRef.current = { index: targetIndex, action };
        return false;
      }
    }
    pendingNavRef.current = null;
    dispatch(action);
    return true;
  }, [route, onNavigate, dispatch]);

  useEffect(() => {
    const pending = pendingNavRef.current;
    if (!pending) return;
    const target = TOUR_STEPS[pending.index];
    if (target && isExpectedTourRoute(target, route)) {
      pendingNavRef.current = null;
      dispatch(pending.action);
      return;
    }
    if (modalOpen) return;
    const timer = window.setTimeout(() => {
      const still = pendingNavRef.current;
      if (still && !isExpectedTourRoute(TOUR_STEPS[still.index]!, route)) pendingNavRef.current = null;
    }, 350);
    return () => window.clearTimeout(timer);
  }, [route, modalOpen, dispatch]);

  // 任何系统弹窗（确认框 / 更新日志 / 语言删除 / 守卫等）打开时暂停并藏起导览，
  // 不让遮罩压住或拦截弹窗；弹窗关闭后恢复原步骤。
  useEffect(() => {
    const MODAL_SELECTOR = ".modal-backdrop, .lock-screen, .conflict-backdrop";
    const check = () => setDomModalOpen(systemModalPresent());
    const mutatesModal = (node: Node): boolean =>
      node instanceof Element
      && (node.matches(MODAL_SELECTOR) || Boolean(node.querySelector(MODAL_SELECTOR)));
    check();
    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver((mutations) => {
      // 编辑器输入等普通 DOM 变动不应触发全页查询；只有弹窗节点增删才重新计算暂停态。
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (mutatesModal(node)) {
            check();
            return;
          }
        }
        for (const node of mutation.removedNodes) {
          if (mutatesModal(node)) {
            check();
            return;
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  // 步骤切换时重置局部状态；可选步骤跳过标记按步骤清空。
  useEffect(() => {
    setMenuOpen(false);
    setMissing(false);
    setRetry(0);
    setUserPaused(false);
    setRect(null);
    setRadii(ZERO_TOUR_RADII);
    skippedOptionalRef.current = null;
    pendingResumeRef.current = false;
  }, [step.id]);

  // 用户从胶囊恢复时若被未保存守卫拦下，等目标路由真正到达再解除暂停，避免抢焦点或短暂错路由。
  useEffect(() => {
    if (!pendingResumeRef.current || userPaused === false) return;
    if (isExpectedTourRoute(step, route)) {
      if (modalOpen) return;
      pendingResumeRef.current = false;
      setUserPaused(false);
      return;
    }
    if (modalOpen) return;
    const timer = window.setTimeout(() => {
      pendingResumeRef.current = false;
    }, 350);
    return () => window.clearTimeout(timer);
  }, [route, modalOpen, step, userPaused]);

  // 可选步骤推进复用同一个 action，并用 ref 保证同一步只 dispatch 一次。
  const skipOptionalStep = useCallback(() => {
    if (skippedOptionalRef.current === step.id) return;
    skippedOptionalRef.current = step.id;
    if (state.index < TOUR_TOTAL - 1) {
      const started = goToStep(state.index + 1, { type: "advance" });
      if (!started) setUserPaused(true);
    }
  }, [step.id, state.index, goToStep]);

  // 事件驱动地测量目标位置与圆角（滚动 / 缩放 / 布局变化 / 延迟渲染），系统弹窗期间停止测量。
  useEffect(() => {
    if (userPaused || modalOpen || !isExpectedTourRoute(step, route)) return;
    if (!step.target) {
      setRect(null);
      setRadii(ZERO_TOUR_RADII);
      setMissing(false);
      return;
    }
    let disposed = false;
    let raf = 0;
    let missingTimer = 0;
    let missingSince: number | null = null;
    let scrolled = false;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    const measure = (): boolean => {
      if (disposed) return true;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport((prev) => (prev.width === vw && prev.height === vh ? prev : { width: vw, height: vh }));
      const element = document.querySelector<HTMLElement>(step.target as string);
      if (element) {
        const box = element.getBoundingClientRect();
        if (box.width > 0 && box.height > 0) {
          missingSince = null;
          setMissing(false);
          const next: TourRect = { x: box.x, y: box.y, width: box.width, height: box.height };
          setRect((prev) => (prev && sameRect(prev, next) ? prev : next));
          const nextRadii = readRadii(element);
          setRadii((prev) => (sameRadii(prev, nextRadii) ? prev : nextRadii));
          if (!scrolled) {
            scrolled = true;
            const fullyVisible = box.top >= 70 && box.bottom <= vh - 16 && box.left >= 12 && box.right <= vw - 12;
            if (!fullyVisible) {
              element.scrollIntoView({
                block: box.height > vh - 140 ? "start" : "center",
                inline: "nearest",
                behavior: reduce ? "auto" : "smooth",
              });
            }
          }
          return true;
        }
      }
      setRect(null);
      if (step.optional) {
        // 可选步骤（如未安装 PWA 时的空槽）不等 1.8s、不显示缺失提示，下一帧直接跳过。
        if (!raf) {
          raf = requestAnimationFrame(() => {
            raf = 0;
            if (!disposed) skipOptionalStep();
          });
        }
        return false;
      }
      if (missingSince === null) missingSince = performance.now();
      if (performance.now() - missingSince >= MISSING_DELAY_MS) setMissing(true);
      return false;
    };

    const schedule = () => {
      if (disposed || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (disposed) return;
        const found = measure();
        if (!found && missingSince !== null) {
          window.clearTimeout(missingTimer);
          missingTimer = window.setTimeout(schedule, 120);
        }
      });
    };

    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    observer?.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true, capture: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(missingTimer);
      observer?.disconnect();
      window.removeEventListener("scroll", schedule, { capture: true } as EventListenerOptions);
      window.removeEventListener("resize", schedule);
    };
  }, [step.id, step.target, step.optional, route, retry, userPaused, modalOpen, skipOptionalStep]);

  // 可选步骤（PWA 安装）目标不存在时自动跳过，不显示错误。
  useEffect(() => {
    if (!missing || !step.optional || userPaused || modalOpen) return;
    skipOptionalStep();
  }, [missing, step.optional, userPaused, modalOpen, skipOptionalStep]);

  // 页面发生意外路由变化（例如浏览器后退）就折叠成继续胶囊，不退出导览，也不留遮罩卡死。
  useEffect(() => {
    if (userPaused || modalOpen) return;
    if (isExpectedTourRoute(step, route)) return;
    const timer = window.setTimeout(() => setUserPaused(true), 500);
    return () => window.clearTimeout(timer);
  }, [userPaused, modalOpen, step, route]);

  // 卡片自身尺寸变化（语言切换、目录展开、窗口缩放）时重新定位。
  useLayoutEffect(() => {
    if (userPaused) return;
    const element = cardRef.current;
    if (!element) return;
    const measure = () => {
      const box = element.getBoundingClientRect();
      setCardSize((prev) =>
        Math.abs(prev.width - box.width) < 0.5 && Math.abs(prev.height - box.height) < 0.5
          ? prev
          : { width: box.width, height: box.height },
      );
    };
    measure();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [step.id, userPaused, missing, menuOpen, app.remoteReady, app.remoteBlockedReason]);

  // 步骤切换时把焦点放到说明卡；用户接管或系统弹窗期间不抢焦点。
  useEffect(() => {
    if (userPaused || systemModalPresent()) return;
    cardRef.current?.focus({ preventScroll: true });
  }, [step.id, userPaused]);

  useEffect(() => {
    if (!menuOpen) return;
    const first = directoryRef.current?.querySelector<HTMLElement>("button");
    first?.focus({ preventScroll: true });
  }, [menuOpen]);

  // 目标外页面可自由操作：一点击 / Tab 离开卡片就立即让出控制权，折叠为继续胶囊。
  useEffect(() => {
    const onPointerDown = (event: Event) => {
      if (modalOpen || systemModalPresent() || !(event.target instanceof Node)) return;
      const card = cardRef.current;
      if (card && card.contains(event.target)) return;
      setUserPaused(true);
    };
    const onFocusIn = (event: FocusEvent) => {
      if (modalOpen || systemModalPresent() || userPaused) return;
      if (!(event.target instanceof Node)) return;
      const card = cardRef.current;
      if (card && card.contains(event.target)) return;
      setUserPaused(true);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("focusin", onFocusIn, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("focusin", onFocusIn, true);
    };
  }, [modalOpen, userPaused]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (modalOpen || systemModalPresent() || userPaused) return;
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key !== "Escape") return;
      if (menuOpen) {
        event.preventDefault();
        event.stopPropagation();
        setMenuOpen(false);
        requestAnimationFrame(() => cardRef.current?.focus({ preventScroll: true }));
        return;
      }
      // 帮助菜单 / 账号菜单 / 站点菜单打开时，Escape 先关菜单，不把整段导览退掉。
      const active = document.activeElement;
      if (
        (active instanceof Element && active.closest(".help-menu, .account-menu__panel, .site-menu, .nav-mobile-panel"))
        || document.querySelector(".help-menu, .site-menu, .nav-mobile-panel, .account-menu__panel:not([hidden])")
      ) return;
      event.preventDefault();
      event.stopPropagation();
      onFinish("skipped", { restoreFocus: true });
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [modalOpen, menuOpen, onFinish, userPaused]);

  const handleNext = () => {
    if (state.index >= TOUR_TOTAL - 1) return;
    goToStep(state.index + 1, { type: "advance" });
  };

  const handlePrev = () => {
    if (state.index <= 0) return;
    goToStep(state.index - 1, { type: "back" });
  };

  const handleJump = (index: number) => {
    if (!goToStep(index, { type: "jump", index })) return;
    setMenuOpen(false);
    setUserPaused(false);
  };

  const handleSkipChapter = () => {
    const last = lastStepIndexForChapter(step.chapter);
    setMenuOpen(false);
    if (last >= TOUR_TOTAL - 1) {
      dispatch({ type: "skipChapter" });
      return;
    }
    goToStep(last + 1, { type: "skipChapter" });
  };

  const handleResume = () => {
    if (!isExpectedTourRoute(step, route)) {
      if (!onNavigate(navigateTargetForRoute(routeForStep(step)))) {
        // 守卫拦截时保持胶囊状态，等目标路由真正到达后再解除暂停。
        pendingResumeRef.current = true;
        return;
      }
    }
    pendingResumeRef.current = false;
    setUserPaused(false);
  };

  const finishAndGo = (hash: string) => {
    if (!onNavigate(hash)) return;
    onFinish("completed", { restoreFocus: false });
  };

  const retryTarget = () => {
    setMissing(false);
    setRetry((value) => value + 1);
  };

  const hole = useMemo(() => {
    if (!rect || missing || userPaused) return null;
    return { x: rect.x - 4, y: rect.y - 4, width: rect.width + 8, height: rect.height + 8 };
  }, [rect, missing, userPaused]);

  const holeRadii = useMemo(() => {
    if (!hole) return ZERO_TOUR_RADII;
    return clampTourRadii(
      {
        topLeft: radii.topLeft + 4,
        topRight: radii.topRight + 4,
        bottomRight: radii.bottomRight + 4,
        bottomLeft: radii.bottomLeft + 4,
      },
      hole.width,
      hole.height,
    );
  }, [hole, radii]);

  const highlightPath = useMemo(() => (hole ? roundedRectPath(hole, holeRadii) : null), [hole, holeRadii]);

  const shadePath = useMemo(() => {
    if (!highlightPath) return null;
    return `M 0 0 H ${viewport.width} V ${viewport.height} H 0 Z ${highlightPath}`;
  }, [highlightPath, viewport]);

  const placement = useMemo(
    () => placeTourCard({ anchor: rect, card: cardSize, viewport, gap: 22 }),
    [rect, cardSize, viewport],
  );

  const directory = (
    <div ref={directoryRef} className="tour-directory" role="group" aria-label={t("tour.directoryTitle")}>
      <div className="tour-directory__head">
        <strong>{t("tour.directoryTitle")}</strong>
        <button
          type="button"
          className="tour-close"
          aria-label={t("common.close")}
          title={t("common.close")}
          onClick={() => {
            setMenuOpen(false);
            requestAnimationFrame(() => cardRef.current?.focus({ preventScroll: true }));
          }}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <ul className="tour-directory__list">
        {TOUR_CHAPTERS.map((item) => {
          const steps = stepsForChapter(item.id);
          const first = firstStepIndexForChapter(item.id);
          const active = item.id === progress.chapter.id;
          const done = state.completedChapters.includes(item.id) || (isLast && !active);
          const doneCount = done ? steps.length : active ? Math.max(0, progress.currentInChapter - 1) : 0;
          return (
            <li key={item.id}>
              <button
                type="button"
                className={`tour-directory__item${active ? " is-current" : ""}`}
                aria-current={active ? "step" : undefined}
                onClick={() => handleJump(first)}
              >
                <span className="tour-directory__num" aria-hidden="true">{item.number}</span>
                <span className="tour-directory__title">{t(item.titleKey)}</span>
                <span className="tour-directory__meta">
                  {done && <span className="tour-directory__done">{t("tour.completed")} · </span>}
                  {t("tour.chapterProgress", { done: doneCount, total: steps.length })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {progress.currentInChapter < progress.totalInChapter && (
        <div className="tour-directory__foot">
          <button type="button" className="btn btn-sm" onClick={handleSkipChapter}>
            {t("tour.skipChapter")}
          </button>
        </div>
      )}
    </div>
  );

  if (userPaused) {
    return createPortal(
      <div
        className="tour-chip"
        data-tour-chip
        role="group"
        aria-label={t("tour.chipGroupLabel")}
        style={modalOpen ? { visibility: "hidden" } : undefined}
      >
        <button type="button" className="tour-chip-main" onClick={handleResume}>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M9.6 9.2a2.5 2.5 0 1 1 4.2 1.8c-.8.6-1.6 1.1-1.6 2.2" />
            <circle cx="12.1" cy="16.5" r=".8" fill="currentColor" stroke="none" />
          </svg>
          <span>{t("tour.chip", { chapter: progress.chapter.number, current: progress.currentInChapter, total: progress.totalInChapter })}</span>
        </button>
        <button
          type="button"
          className="tour-chip-close"
          aria-label={t("tour.exit")}
          title={t("tour.exit")}
          onClick={() => onFinish("skipped")}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>,
      document.body,
    );
  }

  const title = t(step.titleKey);
  const body = t(step.bodyKey);

  const overlay = (
    <div
      className="tour-root"
      data-tour-root
      style={modalOpen ? { visibility: "hidden" } : undefined}
    >
      <svg
        className="tour-shade-svg"
        width={viewport.width}
        height={viewport.height}
        viewBox={`0 0 ${viewport.width} ${viewport.height}`}
        aria-hidden="true"
      >
        {shadePath ? (
          <path d={shadePath} fillRule="evenodd" />
        ) : (
          <rect width={viewport.width} height={viewport.height} />
        )}
      </svg>
      {highlightPath && (
        <svg
          className="tour-highlight-svg"
          width={viewport.width}
          height={viewport.height}
          viewBox={`0 0 ${viewport.width} ${viewport.height}`}
          aria-hidden="true"
        >
          <path d={highlightPath} />
        </svg>
      )}
      <div
        ref={cardRef}
        className={`tour-card${isCenter ? " tour-card--center" : ""}`}
        style={{ left: 0, top: 0, transform: `translate3d(${placement.left}px, ${placement.top}px, 0)` }}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        data-tour-step={step.id}
      >
        {placement.side !== "center" && placement.arrowOffset !== null && (
          <span
            className={`tour-arrow tour-arrow--${placement.side}`}
            style={placement.side === "bottom" || placement.side === "top"
              ? { left: placement.arrowOffset - 6 }
              : { top: placement.arrowOffset - 6 }}
            aria-hidden="true"
          />
        )}
        <div className="tour-head">
          <span className="tour-chapter-label">
            {t("tour.chapterLabel", { chapter: progress.chapter.number, title: t(progress.chapter.titleKey) })}
          </span>
          <span className="tour-step-count">{`${progress.currentInChapter} / ${progress.totalInChapter}`}</span>
          <button
            type="button"
            className="tour-close"
            aria-label={t("tour.close")}
            title={t("tour.close")}
            onClick={() => onFinish("skipped", { restoreFocus: true })}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="tour-progress" aria-hidden="true">
          {TOUR_CHAPTERS.map((item, index) => {
            const done = state.completedChapters.includes(item.id) || index < progress.chapterIndex;
            return (
              <span
                key={item.id}
                className={`tour-progress__seg${index === progress.chapterIndex ? " is-current" : ""}${done ? " is-done" : ""}`}
              />
            );
          })}
        </div>
        <h2 id={titleId} className="tour-title">{title}</h2>
        <p id={descId} className="tour-body">{body}</p>
        {showPreviewBuildingNote && (
          <p className="tour-preview-note" role="note">{t("tour.overviewPreviewBuilding")}</p>
        )}
        {step.id === "publish-flow" && !app.remoteReady && app.remoteBlockedReason && (
          <p className="tour-note">{app.remoteBlockedReason}</p>
        )}
        {isCenter && (
          <>
            {step.id === "welcome" && (
              <>
                {app.site && (
                  <p className="tour-site">{t("tour.welcomeSite", { site: app.site.url.replace(/^https?:\/\//, "") })}</p>
                )}
                <p className="tour-promise">{t("tour.promise")}</p>
              </>
            )}
            <ol className="tour-map">
              {TOUR_CHAPTERS.map((item) => {
                const steps = stepsForChapter(item.id);
                const first = firstStepIndexForChapter(item.id);
                const active = item.id === progress.chapter.id;
                const done = state.completedChapters.includes(item.id) || (isLast && !active);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`tour-map__item${active ? " is-current" : ""}`}
                      aria-current={active ? "step" : undefined}
                      onClick={() => handleJump(first)}
                    >
                      <span className="tour-map__num" aria-hidden="true">{item.number}</span>
                      <span className="tour-map__body">
                        <span className="tour-map__title">{t(item.titleKey)}</span>
                        <span className="tour-map__meta">
                          {done ? t("tour.completed") : t("tour.chapterSteps", { n: steps.length })}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </>
        )}
        {missing && step.target && (
          <p className="tour-error" role="alert">
            {t("tour.missingTitle")} — {t("tour.missingBody")}
          </p>
        )}
        {menuOpen && directory}
        <div className="tour-actions">
          {!isLast && (
            <button
              type="button"
              className="btn btn-sm btn-ghost tour-exit"
              onClick={() => onFinish("skipped", { restoreFocus: true })}
            >
              {t("tour.exit")}
            </button>
          )}
          {!isCenter && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {t("tour.directory")}
            </button>
          )}
          <span className="grow" />
          {step.id === "welcome" ? (
            <button type="button" className="btn btn-sm btn-primary" onClick={handleNext}>
              {t("tour.startTour")}
            </button>
          ) : missing && step.target ? (
            <>
              {state.index > 0 && (
                <button type="button" className="btn btn-sm" onClick={handlePrev}>
                  {t("tour.prev")}
                </button>
              )}
              {!isLast && (
                <button type="button" className="btn btn-sm" onClick={handleNext}>
                  {t("tour.missingNext")}
                </button>
              )}
              <button type="button" className="btn btn-sm btn-primary" onClick={retryTarget}>
                {t("tour.retry")}
              </button>
            </>
          ) : step.id === "finish" ? (
            <>
              {state.index > 0 && (
                <button type="button" className="btn btn-sm" onClick={handlePrev}>
                  {t("tour.prev")}
                </button>
              )}
              <button type="button" className="btn btn-sm" onClick={() => finishAndGo("#/posts/new")}>
                {t("tour.finishWrite")}
              </button>
              <button type="button" className="btn btn-sm" onClick={() => finishAndGo("#/theme")}>
                {t("tour.finishTheme")}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onFinish("completed", { restoreFocus: true })}
              >
                {t("tour.finish")}
              </button>
            </>
          ) : (
            <>
              {state.index > 0 && (
                <button type="button" className="btn btn-sm" onClick={handlePrev}>
                  {t("tour.prev")}
                </button>
              )}
              <button type="button" className="btn btn-sm btn-primary" onClick={handleNext}>
                {t("tour.next")}
              </button>
            </>
          )}
        </div>
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {`${t("tour.chapterLabel", { chapter: progress.chapter.number, title: t(progress.chapter.titleKey) })} — ${title}`}
        </div>
      </div>
    </div>
  );

  return createPortal(overlay, document.body);
}
