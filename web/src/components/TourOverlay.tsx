import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type Dispatch,
} from "react";
import { createPortal } from "react-dom";
import type { AppApi } from "../lib/useApp";
import { t } from "../lib/i18n";
import { POST_SAVED_EVENT, type PostSavedDetail } from "../lib/app-events";
import { unsavedGuard } from "../lib/unsaved-guard";
import {
  TOUR_STEPS,
  TOUR_TOTAL,
  computeTourBlockers,
  currentTourStep,
  isExpectedTourRoute,
  navigateTargetForRoute,
  placeTourCard,
  pointerPoint,
  previousTourStep,
  resolveTourTab,
  routeForStep,
  routeMatchesRoute,
  savedTransitionSlug,
  stepProgress,
  type TourAction,
  type TourOutcome,
  type TourRect,
  type TourState,
  type TourStep,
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
const TOUR_FOCUSABLE =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

function visibleFocusables(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return [...root.querySelectorAll<HTMLElement>(TOUR_FOCUSABLE)].filter(
    (element) => element.getClientRects().length > 0
      && getComputedStyle(element).visibility !== "hidden"
      && !element.closest("[inert]"),
  );
}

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

function rectStyle(rect: TourRect): CSSProperties {
  return {
    left: rect.x,
    top: rect.y,
    width: Math.max(0, rect.width),
    height: Math.max(0, rect.height),
  };
}

/** 全局新手教程覆盖层：挂在 App 根部，跨路由保持；暂停 / 退出时不残留遮罩。 */
export function TourOverlay(props: Props) {
  if (props.state.status !== "active" || props.paused) return null;
  return <TourLayer {...props} />;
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
  const titleId = useId();
  const descId = useId();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const savedSignalRef = useRef<string | null>(null);
  const pendingBackRef = useRef<{ targetRoute: string } | null>(null);
  const pendingBackModalRef = useRef(false);
  const lastRouteRef = useRef<string | null>(null);

  const [rect, setRect] = useState<TourRect | null>(null);
  const [missing, setMissing] = useState(false);
  const [retry, setRetry] = useState(0);
  const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  const [cardSize, setCardSize] = useState(() => ({
    width: Math.min(360, Math.max(0, window.innerWidth - 32)),
    height: 220,
  }));
  const [actionTry, setActionTry] = useState(0);
  const [actionError, setActionError] = useState(false);
  const [domModalOpen, setDomModalOpen] = useState(false);

  const guardSnapshot = useSyncExternalStore(
    unsavedGuard.subscribe,
    unsavedGuard.getSnapshot,
    unsavedGuard.getSnapshot,
  );
  const modalOpen = Boolean(guardSnapshot.pending) || domModalOpen;

  // 任何系统弹窗（确认框 / 更新日志 / 语言删除 / 表格编辑 / 守卫等）打开时暂停并藏起教程，
  // 不让遮罩压住或拦截弹窗；弹窗关闭后恢复原步骤。
  useEffect(() => {
    const check = () => {
      setDomModalOpen(systemModalPresent());
    };
    check();
    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  // 步骤切换时重置动作错误与保存信号；保存信号只认可真实成功的 savePost 事件
  useEffect(() => {
    setActionError(false);
    setActionTry(0);
    savedSignalRef.current = null;
    return () => {
      savedSignalRef.current = null;
    };
  }, [step.id]);

  useEffect(() => {
    const onPostSaved = (event: Event) => {
      // 只在本步骤收集真实保存信号；即使信号来自未保存守卫的「保存并离开」也要保留，
      // 前进仍由路由迁移 + 弹窗关闭后的保存效果决定。
      if (step.id !== "save-draft") return;
      const detail = (event as CustomEvent<Partial<PostSavedDetail>>).detail;
      if (detail && typeof detail.slug === "string" && detail.slug.trim()) {
        savedSignalRef.current = detail.slug;
      }
    };
    window.addEventListener(POST_SAVED_EVENT, onPostSaved);
    return () => window.removeEventListener(POST_SAVED_EVENT, onPostSaved);
  }, [step.id]);

  // 持续测量目标位置（同时覆盖滚动 / 缩放 / 布局变化 / 延迟渲染）；找不到目标 1.8s 后给 fallback
  useEffect(() => {
    let raf = 0;
    let missingSince: number | null = null;
    let scrolled = false;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    setMissing(false);
    setRect(null);

    const tick = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport((prev) => (prev.width === vw && prev.height === vh ? prev : { width: vw, height: vh }));
      const element = document.querySelector<HTMLElement>(step.target);
      if (element) {
        const box = element.getBoundingClientRect();
        if (box.width > 0 && box.height > 0) {
          missingSince = null;
          setMissing(false);
          const next: TourRect = { x: box.x, y: box.y, width: box.width, height: box.height };
          setRect((prev) => (prev && sameRect(prev, next) ? prev : next));
          if (!scrolled) {
            scrolled = true;
            const fullyVisible = box.top >= 70 && box.bottom <= vh - 16 && box.left >= 12 && box.right <= vw - 12;
            if (!fullyVisible) {
              element.scrollIntoView({
                block: box.height > vh - 120 ? "start" : "center",
                inline: "nearest",
                behavior: reduce ? "auto" : "smooth",
              });
            }
          }
          raf = requestAnimationFrame(tick);
          return;
        }
      }
      setRect(null);
      if (missingSince === null) missingSince = performance.now();
      if (performance.now() - missingSince >= MISSING_DELAY_MS) setMissing(true);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step.id, step.target, route, retry]);

  // 卡片自身尺寸变化（语言切换、错误提示、窗口缩放）时重新定位
  useLayoutEffect(() => {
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
  }, [step.id, missing, actionError, modalOpen, app.remoteReady, app.remoteBlockedReason]);

  // 步骤切换时把焦点放到说明卡；编辑时用户可主动进入目标输入区。
  // 不依赖 modalOpen：系统弹窗关闭后把焦点交还它自己的触发元素，不抢回卡片。
  useEffect(() => {
    if (systemModalPresent()) return;
    cardRef.current?.focus({ preventScroll: true });
  }, [step.id]);

  // 路由型步骤：到达目标路由后自动前进一步
  useEffect(() => {
    if (modalOpen) return;
    if (step.advanceOn === "navigate" && step.toRoute && routeMatchesRoute(step.toRoute, route)) {
      dispatch({ type: "advance" });
    }
  }, [modalOpen, step.advanceOn, step.toRoute, route, dispatch]);

  // 保存成功（从编辑路由进入文章列表）后：记住刚保存文章的 slug 并前进到发布步骤。
  // 必须同时观察到真实 savePost 成功信号与路由迁移；单纯浏览器后退 / 已有待发布草稿不推进。
  useEffect(() => {
    const previousRoute = lastRouteRef.current;
    lastRouteRef.current = route;
    if (step.id !== "save-draft" || modalOpen || systemModalPresent()) return;
    const slug = savedTransitionSlug(previousRoute, route, savedSignalRef.current);
    if (!slug) return;
    savedSignalRef.current = null;
    if (slug !== state.savedSlug) dispatch({ type: "saved", slug });
    dispatch({ type: "advance" });
  }, [step.id, modalOpen, route, state.savedSlug, dispatch]);

  // 后退遇到未保存守卫：确认放弃并离开后，路由到达再真正回退步骤；
  // 若弹窗关闭后一小段时间内没有到达目标路由（取消 / 保存失败），清掉待回退意图。
  useEffect(() => {
    if (modalOpen) {
      pendingBackModalRef.current = true;
      return;
    }
    const pending = pendingBackRef.current;
    if (!pending) {
      pendingBackModalRef.current = false;
      return;
    }
    const prev = previousTourStep(state);
    if (!prev) {
      pendingBackRef.current = null;
      pendingBackModalRef.current = false;
      return;
    }
    if (routeMatchesRoute(prev.route, route) && routeMatchesRoute(pending.targetRoute, route)) {
      pendingBackRef.current = null;
      pendingBackModalRef.current = false;
      dispatch({ type: "back" });
      return;
    }
    if (pendingBackModalRef.current) {
      pendingBackModalRef.current = false;
      const timer = window.setTimeout(() => {
        pendingBackRef.current = null;
      }, 500);
      return () => window.clearTimeout(timer);
    }
  }, [route, state, modalOpen, dispatch]);

  // 意外路由变化安全退出（给正常路由更新留 500ms 缓冲）
  useEffect(() => {
    if (modalOpen || isExpectedTourRoute(step, route)) return;
    const timer = window.setTimeout(() => {
      onFinish("skipped", { restoreFocus: true });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [modalOpen, step, route, onFinish]);

  // 保存动作的失败提示：点击后仍停留原步骤则显示错误
  useEffect(() => {
    if (actionTry === 0 || step.id !== "save-draft" || routeMatchesRoute("posts", route)) return;
    const timer = window.setTimeout(() => setActionError(true), 700);
    return () => window.clearTimeout(timer);
  }, [actionTry, step.id, route]);

  const markActionAttempt = useCallback(() => {
    setActionError(false);
    setActionTry((value) => value + 1);
  }, []);

  // 用户直接点击高亮目标：保存动作记录尝试；发布目标先结束教程再放行真实发布
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (modalOpen || systemModalPresent() || !(event.target instanceof Element)) return;
      if (!event.target.closest(step.target)) return;
      if (step.id === "save-draft") markActionAttempt();
      else if (step.advanceOn === "terminal") onFinish("completed", { restoreFocus: false });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [modalOpen, step, markActionAttempt, onFinish]);

  // Esc 退出 + 焦点圈闭；编辑步骤允许焦点进入目标表单，但 Tab 不越出「目标 + 卡片」
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (modalOpen || systemModalPresent()) return;
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onFinish("skipped", { restoreFocus: true });
        return;
      }
      if (event.key !== "Tab") return;
      const card = cardRef.current;
      if (!card) return;
      const target = document.querySelector<HTMLElement>(step.target);
      const cardFocusables = visibleFocusables(card);
      const targetFocusables = visibleFocusables(target);
      const active = document.activeElement;
      let activeZone: "card" | "target" | "outside" = "outside";
      let activeIndex = -1;
      if (target && active instanceof HTMLElement && target.contains(active)) {
        activeZone = "target";
        activeIndex = targetFocusables.findIndex((element) => element === active || element.contains(active));
      } else if (active instanceof HTMLElement && card.contains(active)) {
        activeZone = "card";
        activeIndex = cardFocusables.indexOf(active);
      }
      const move = resolveTourTab({
        activeZone,
        activeIndex,
        targetCount: targetFocusables.length,
        cardCount: cardFocusables.length,
        shiftKey: event.shiftKey,
      });
      if (!move.preventDefault) return;
      event.preventDefault();
      if (move.zone === "target" && move.index >= 0) {
        targetFocusables[move.index]?.focus();
      } else if (move.zone === "card" && move.index >= 0) {
        (cardFocusables[move.index] ?? card).focus();
      } else {
        card.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [modalOpen, step.target, onFinish]);

  const progress = stepProgress(state.index);
  const isLast = state.index === TOUR_TOTAL - 1;
  const placement = useMemo(
    () => placeTourCard({ anchor: rect, card: cardSize, viewport }),
    [rect, cardSize, viewport],
  );
  const blockers = useMemo(() => computeTourBlockers(rect, viewport, 4), [rect, viewport]);
  const pointer = useMemo(() => (rect ? pointerPoint(rect, viewport) : null), [rect, viewport]);

  const handleNext = () => {
    if (missing) return;
    if (step.advanceOn === "manual") {
      dispatch({ type: "advance" });
      return;
    }
    if (step.advanceOn === "navigate" && step.toRoute) {
      onNavigate(navigateTargetForRoute(step.toRoute));
      return;
    }
    if (step.advanceOn === "action") {
      markActionAttempt();
      document.querySelector<HTMLElement>(step.target)?.click();
    }
  };

  const handlePrev = () => {
    if (state.index <= 0) return;
    const prev = previousTourStep(state);
    if (!prev) return;
    const targetRoute = routeForStep(prev, state.savedSlug);
    if (!routeMatchesRoute(prev.route, route)) {
      pendingBackRef.current = { targetRoute };
      const started = onNavigate(navigateTargetForRoute(targetRoute));
      if (!started) return;
      pendingBackRef.current = null;
    }
    dispatch({ type: "back" });
  };

  const focusTargetInput = () => {
    const input = document.querySelector<HTMLElement>("#title");
    if (input) {
      input.scrollIntoView({ block: "center", inline: "nearest" });
      input.focus();
    } else {
      document.querySelector<HTMLElement>(step.target)?.focus();
    }
  };

  const retryTarget = () => {
    setMissing(false);
    setRetry((value) => value + 1);
  };

  const title = missing && step.id !== "publish" ? t("tour.missingTitle") : t(step.titleKey);
  const body = missing
    ? step.id === "publish" ? t("tour.missingSave") : t("tour.missingBody")
    : t(step.bodyKey);

  const overlay = (
    <div
      className="tour-root"
      data-tour-root
      style={modalOpen ? { visibility: "hidden" } : undefined}
    >
      {blockers ? (
        <>
          <div className="tour-blocker" style={rectStyle(blockers.top)} />
          <div className="tour-blocker" style={rectStyle(blockers.bottom)} />
          <div className="tour-blocker" style={rectStyle(blockers.left)} />
          <div className="tour-blocker" style={rectStyle(blockers.right)} />
        </>
      ) : (
        <div className="tour-blocker tour-blocker--full" />
      )}
      {rect && blockers && !missing && (
        <div
          className="tour-highlight"
          style={{
            left: rect.x - 4,
            top: rect.y - 4,
            width: rect.width + 8,
            height: rect.height + 8,
          }}
          aria-hidden="true"
        />
      )}
      {rect && blockers && !missing && pointer && (
        <div className="tour-pointer" style={{ left: pointer.x, top: pointer.y }} aria-hidden="true">
          <span className="tour-pointer__ripple" />
          <svg viewBox="0 0 28 28" width="28" height="28">
            <path
              d="M6 3.5l14.2 8.8-6.1 1.5 2.6 6.6-2.5 1-2.7-6.7-4.8 4.1L6 3.5Z"
              fill="var(--accent)"
              stroke="var(--ink)"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}
      <div
        ref={cardRef}
        className={`tour-card${placement.side === "center" ? " tour-card--center" : ""}`}
        style={{ left: placement.left, top: placement.top }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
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
          <span className="tour-step-label">{t("tour.step", { current: progress.current, total: progress.total })}</span>
          <span className="tour-dots" aria-hidden="true">
            {TOUR_STEPS.map((item, index) => (
              <span key={item.id} className={`tour-dot${index === state.index ? " is-current" : ""}${index < state.index ? " is-done" : ""}`} />
            ))}
          </span>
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
        <h2 id={titleId} className="tour-title">{title}</h2>
        <p id={descId} className="tour-body">{body}</p>
        {!missing && step.id === "publish" && !app.remoteReady && app.remoteBlockedReason && (
          <p className="tour-note">{app.remoteBlockedReason}</p>
        )}
        {!missing && actionError && (
          <p className="tour-error" role="alert">{t("tour.saveNeedsInput")}</p>
        )}
        <div className="tour-actions">
          <button
            type="button"
            className="btn btn-sm btn-ghost tour-skip"
            onClick={() => onFinish("skipped", { restoreFocus: true })}
          >
            {t("tour.skip")}
          </button>
          <span className="grow" />
          {missing ? (
            <>
              {state.index > 0 && (
                <button type="button" className="btn btn-sm" onClick={handlePrev}>
                  {step.id === "publish" ? t("tour.goSave") : t("tour.prev")}
                </button>
              )}
              <button type="button" className="btn btn-sm btn-primary" onClick={retryTarget}>
                {t("tour.retry")}
              </button>
            </>
          ) : (
            <>
              {state.index > 0 && (
                <button type="button" className="btn btn-sm" onClick={handlePrev}>
                  {t("tour.prev")}
                </button>
              )}
              {step.id === "editor" && (
                <button type="button" className="btn btn-sm btn--secondary" onClick={focusTargetInput}>
                  {t("tour.editAction")}
                </button>
              )}
              {step.id === "save-draft" && actionError && (
                <button type="button" className="btn btn-sm btn--secondary" onClick={handlePrev}>
                  {t("tour.backToEdit")}
                </button>
              )}
              {isLast ? (
                <button type="button" className="btn btn-sm btn-primary" onClick={() => onFinish("completed", { restoreFocus: true })}>
                  {t("tour.finish")}
                </button>
              ) : (
                <button type="button" className="btn btn-sm btn-primary" onClick={handleNext}>
                  {t("tour.next")}
                </button>
              )}
            </>
          )}
        </div>
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {`${t("tour.step", { current: progress.current, total: progress.total })} — ${title}`}
        </div>
      </div>
    </div>
  );

  return createPortal(overlay, document.body);
}
