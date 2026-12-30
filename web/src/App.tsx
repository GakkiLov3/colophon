import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { BootSkeleton } from "./components/BootSkeleton";
import { Layout } from "./components/Layout";
import { getLocale, setLocale, t, type Locale } from "./lib/i18n";
import { AuthTopbar } from "./components/AuthTopbar";
import { AppApi, useApp } from "./lib/useApp";
import { navigateHash } from "./lib/useUnsavedGuard";
import { runGuardedAction } from "./lib/unsaved-guard";
import { Login } from "./pages/Login";
import { Overview } from "./pages/Overview";
import { PostEditor } from "./pages/PostEditor";
import { Posts } from "./pages/Posts";
import { Notes } from "./pages/Notes";
import { ProfileEditor } from "./pages/ProfileEditor";
import { ProjectEditor } from "./pages/ProjectEditor";
import { Projects } from "./pages/Projects";
import { Setup } from "./pages/Setup";
import { Site } from "./pages/Site";
import { History } from "./pages/History";
import { Theme } from "./pages/Theme";
import { UnsavedChangesDialog } from "./components/UnsavedChangesDialog";
import { UpdatesDialog } from "./components/UpdatesDialog";
import { TourOverlay } from "./components/TourOverlay";
import { loadChangelog, readLastLogin, updatesForLogin, writeLastLogin, type ChangelogEntry } from "./lib/changelog";
import { consumeLoginUpdatesMarker } from "./lib/session";
import {
  firstTourSiteKey,
  shouldAutoStartFirstTour,
  stripSigninFromUrl,
  type FirstTourIntent,
} from "./lib/first-site-tour";
import {
  normalizeAppRoute,
  trackAppOpen,
  trackAppRoute,
  trackGoatCounterAppOpen,
  trackGoatCounterRoute,
  type AppRouteCategory,
} from "./lib/visits";
import {
  INITIAL_TOUR_STATE,
  TOUR_STEPS,
  firstStepIndexForChapter,
  navigateTargetForRoute,
  progressFromState,
  readTourProgress,
  resumeIndexFromProgress,
  routeForStep,
  routeMatchesRoute,
  shouldPersistTourProgress,
  tourBlockedMessageKey,
  tourReducer,
  tourStartGate,
  writeTourProgress,
  type TourOutcome,
  type TourStartChoice,
} from "./lib/tour";

function useRoute(): string {
  const read = () => location.hash.replace(/^#\/?/, "").replace(/\/+$/, "");
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

const go = (path: string) => {
  navigateHash(path === "" ? "#/" : `#/${path}`);
};

interface RecentUpdatesState {
  entries: ChangelogEntry[];
  hasNew: boolean;
  loading?: boolean;
  error?: boolean;
}

function autoUpdatesEligible(app: AppApi): boolean {
  return app.phase === "ready"
    && app.tabLock.status === "active"
    && !app.conflict
    && !app.remoteUpdate
    && Boolean(app.user?.login);
}

export function App() {
  const app = useApp();
  const appRef = useRef(app);
  appRef.current = app;
  const route = useRoute();
  const [locale, setLocaleState] = useState<Locale>(getLocale());
  const [recentUpdates, setRecentUpdates] = useState<RecentUpdatesState | null>(null);
  const [tour, dispatchTour] = useReducer(tourReducer, INITIAL_TOUR_STATE);
  const tourActiveRef = useRef(tour.status === "active");
  tourActiveRef.current = tour.status === "active";
  const prevRouteRef = useRef(route);
  const titleBaseRef = useRef("Colophon");
  const tourTriggerRef = useRef<HTMLElement | null>(null);
  const tourScope = app.site ? `${app.site.owner}/${app.site.repo}` : "";
  const tourScopeRef = useRef(tourScope);
  const tourStateScopeRef = useRef("");
  const [autoAttempt, setAutoAttempt] = useState(0);
  const autoContextRef = useRef<{ login: string; previous: string | null } | null>(null);
  const updatesChecked = useRef(false);
  const pendingFirstTourRef = useRef<FirstTourIntent | null>(null);
  const autoFirstTourFiredRef = useRef<string | null>(null);
  const [firstTourIntentTick, setFirstTourIntentTick] = useState(0);
  const [systemOverlayPresent, setSystemOverlayPresent] = useState(false);
  const appOpenTracked = useRef(false);
  const lastTrackedRouteKey = useRef<string | null>(null);
  const autoDialogAllowed = app.phase === "ready"
    && app.tabLock.status === "active"
    && !app.conflict
    && !app.remoteUpdate;

  const changeLocale = (next: Locale) => {
    setLocale(next);
    setLocaleState(next);
  };

  useEffect(() => {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
  }, [locale]);

  // 匿名平台访问统计：只记录 App 打开与白名单页面类别，不阻塞界面、失败静默。
  useEffect(() => {
    if (appOpenTracked.current) return;
    appOpenTracked.current = true;
    void trackAppOpen();
    trackGoatCounterAppOpen();
  }, []);

  const trackedRouteKey =
    app.phase === "boot" ? null : app.phase === "ready" ? `ready:${route}` : app.phase;
  useEffect(() => {
    // 导览只读且自身不发网络请求：导览激活期间由导览驱动的路由变化不发送 app_route。
    if (!trackedRouteKey || tour.status === "active" || lastTrackedRouteKey.current === trackedRouteKey) return;
    lastTrackedRouteKey.current = trackedRouteKey;
    let category: AppRouteCategory;
    if (app.phase === "login") category = "login";
    else if (app.phase === "setup") category = "setup";
    else category = normalizeAppRoute(route);
    void trackAppRoute(category);
    trackGoatCounterRoute(category);
  }, [trackedRouteKey, app.phase, route, tour.status]);

  // 切站 / 退出登录 / 离开工作台时安全收起教程，不把半途状态写给新站点
  useEffect(() => {
    if (tourScopeRef.current === tourScope) return;
    tourScopeRef.current = tourScope;
    tourStateScopeRef.current = "";
    if (tour.status !== "idle") dispatchTour({ type: "reset" });
  }, [tourScope, tour.status]);
  useEffect(() => {
    if (app.phase === "ready") return;
    tourStateScopeRef.current = "";
    if (tour.status !== "idle") dispatchTour({ type: "reset" });
  }, [app.phase, tour.status]);

  // 导览只读进度按站点持久化：只写回启动它的站点，切站那一帧的旧状态不能落到新站点键上。
  useEffect(() => {
    if (!app.site) return;
    if (!shouldPersistTourProgress(tour.status, tourStateScopeRef.current, tourScope)) return;
    const progress = progressFromState(tour);
    if (progress) writeTourProgress(app.site.owner, app.site.repo, progress);
  }, [app.site, tour, tourScope]);

  useEffect(() => {
    const first = route.split("/")[0];
    const routeLabel =
      first === "" ? t("nav.overview") :
      first === "profile" ? t("nav.profile") :
      first === "posts" ? t("nav.posts") :
      first === "notes" ? t("nav.notes") :
      first === "projects" ? t("nav.projects") :
      first === "site" ? t("nav.site") :
      first === "history" ? t("nav.history") :
      first === "theme" ? t("nav.theme") : t("nav.overview");
    const label = app.phase === "login"
      ? t("nav.login")
      : app.phase === "setup"
        ? t("nav.setup")
        : routeLabel;
    titleBaseRef.current = `${label} · Colophon`;
    document.title = document.hidden && appRef.current.progress?.stage === "done"
      ? t("publish.tabDone")
      : titleBaseRef.current;
  }, [route, locale, app.phase]);

  // 发布完成时若标签页在后台，用标题标记结果；回到标签页恢复当前路由标题，不抢焦点、不出声。
  useEffect(() => {
    if (app.progress?.stage !== "done") return;
    const onVisibility = () => {
      document.title = document.hidden ? t("publish.tabDone") : titleBaseRef.current;
    };
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.title = document.hidden && appRef.current.progress?.stage === "done"
        ? t("publish.tabDone")
        : titleBaseRef.current;
    };
  }, [app.progress?.stage, locale]);

  // 非导览触发的路由切换把焦点移到主内容，读屏用户不用从顶栏重新 Tab 一遍。
  useEffect(() => {
    const previous = prevRouteRef.current;
    prevRouteRef.current = route;
    if (previous === route || tourActiveRef.current) return;
    if (app.phase !== "ready") return;
    if (document.querySelector(".modal-backdrop, .lock-screen, .conflict-backdrop")) return;
    requestAnimationFrame(() => {
      if (tourActiveRef.current) return;
      if (document.querySelector(".modal-backdrop, .lock-screen, .conflict-backdrop")) return;
      document.getElementById("main-content")?.focus({ preventScroll: true });
    });
  }, [route, app.phase]);

  // 刚完成一次 GitHub 登录：等站点加载和租约/冲突/远端更新处理后，弹一次“最近更新”。
  // 导览期间不弹自动更新弹窗，避免盖住导览卡片。
  useEffect(() => {
    if (!autoUpdatesEligible(app) || tour.status !== "idle" || updatesChecked.current) return;
    const login = app.user?.login;
    if (!login) return;
    if (!consumeLoginUpdatesMarker()) return;
    updatesChecked.current = true;
    autoContextRef.current = { login, previous: readLastLogin(login) };
    setRecentUpdates({ entries: [], hasNew: true, loading: true });
    setAutoAttempt((n) => n + 1);
  }, [app.phase, app.user?.login, app.tabLock.status, app.conflict, app.remoteUpdate, tour.status]);

  // 真正读取日志：结果返回后重新核对登录、租约与冲突状态；任何一步失效都不写 lastLoginAt。
  useEffect(() => {
    if (autoAttempt === 0) return;
    const context = autoContextRef.current;
    if (!context) return;
    let cancelled = false;
    loadChangelog()
      .then((entries) => {
        if (cancelled) return;
        const latest = appRef.current;
        if (!autoUpdatesEligible(latest) || latest.user?.login !== context.login) {
          setRecentUpdates(null);
          return;
        }
        const result = updatesForLogin(entries, context.previous);
        if (result.entries.length === 0) {
          setRecentUpdates(null);
          return;
        }
        // 时间戳在真正展示时采样：加载期间新发布的条目留给下一次登录。
        writeLastLogin(context.login, new Date().toISOString());
        setRecentUpdates(result);
      })
      .catch(() => {
        if (cancelled) return;
        const latest = appRef.current;
        if (!autoUpdatesEligible(latest) || latest.user?.login !== context.login) {
          setRecentUpdates(null);
          return;
        }
        setRecentUpdates({ entries: [], hasNew: true, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [autoAttempt]);

  const dismissRecentUpdates = () => {
    setRecentUpdates(null);
    setAutoAttempt(0);
  };

  const retryRecentUpdates = () => {
    if (!autoContextRef.current) return;
    setRecentUpdates({ entries: [], hasNew: true, loading: true });
    setAutoAttempt((n) => n + 1);
  };

  // 落地页的按钮带 ?signin=1 过来：首次 render 捕获登录意图，URL 参数随后立即抹掉，
  // 防止已登录用户残留 ?signin=1 后在 SPA 内退出登录时被立刻拉回 GitHub 登录。
  const signinStarted = useRef(false);
  const signinIntentRef = useRef(new URLSearchParams(location.search).get("signin") === "1");
  const signinCleanedRef = useRef(false);
  useEffect(() => {
    if (signinCleanedRef.current) return;
    signinCleanedRef.current = true;
    if (!new URLSearchParams(location.search).has("signin")) return;
    history.replaceState(history.state, "", stripSigninFromUrl(location.href));
  }, []);
  useEffect(() => {
    if (app.phase !== "login" || signinStarted.current || !signinIntentRef.current) return;
    signinStarted.current = true;
    signinIntentRef.current = false;
    app.login();
  }, [app.phase, app.login]);

  const tourGate = tourStartGate({
    phase: app.phase,
    hasSite: Boolean(app.site),
    tabLockStatus: app.tabLock.status,
    busy: app.busy,
    hasConflict: Boolean(app.conflict),
    hasRemoteUpdate: Boolean(app.remoteUpdate),
  });
  const tourBlockedReason = tourGate.ok ? null : t(tourBlockedMessageKey(tourGate.reason));
  const storedTourProgress = app.site ? readTourProgress(app.site.owner, app.site.repo) : null;
  const liveTourProgress = tour.status === "idle" || tourStateScopeRef.current !== tourScope
    ? null
    : progressFromState(tour);
  // 进度写入在 effect 中完成；当前会话优先用状态机结果，避免刚完成 / 跳过时帮助菜单仍显示旧的“继续导览”。
  const tourProgress = app.site
    ? liveTourProgress
      ? { ...liveTourProgress, updatedAt: storedTourProgress?.updatedAt ?? new Date().toISOString() }
      : storedTourProgress
    : null;
  const tourPaused = Boolean(app.conflict) || app.tabLock.status !== "active" || Boolean(app.remoteUpdate);

  const startTour = useCallback((trigger: HTMLElement | null, choice: TourStartChoice = { kind: "fresh" }) => {
    const gate = tourStartGate({
      phase: app.phase,
      hasSite: Boolean(app.site),
      tabLockStatus: app.tabLock.status,
      busy: app.busy,
      hasConflict: Boolean(app.conflict),
      hasRemoteUpdate: Boolean(app.remoteUpdate),
    });
    if (!gate.ok || !app.site) return;
    const activeElement = document.activeElement;
    const fallbackOrigin = activeElement instanceof HTMLElement
      && activeElement !== document.body
      && activeElement !== document.documentElement
      ? activeElement
      : null;
    const origin = trigger ?? fallbackOrigin;
    const stored = readTourProgress(app.site.owner, app.site.repo);
    let index = 0;
    // 重新开始或直接选章节都清空章节完成标记；只有“继续导览”沿用已保存的进度。
    let completedChapters = choice.kind === "resume" && stored ? stored.completedChapters : [];
    if (choice.kind === "resume" && stored) {
      index = resumeIndexFromProgress(stored);
    } else if (choice.kind === "chapter") {
      index = firstStepIndexForChapter(choice.chapter);
    }
    const firstStep = TOUR_STEPS[index] ?? TOUR_STEPS[0]!;
    // 有未保存表单时走现有确认框；确认放弃 / 保存并离开后再启动全流程导览。
    runGuardedAction("tour", () => {
      tourTriggerRef.current = origin;
      tourStateScopeRef.current = tourScope;
      if (!routeMatchesRoute(firstStep.route, route)) {
        navigateHash(navigateTargetForRoute(routeForStep(firstStep)));
      }
      dispatchTour({ type: "startAt", index, completedChapters });
    });
  }, [app.phase, app.site, app.tabLock.status, app.busy, app.conflict, app.remoteUpdate, route, tourScope]);

  const finishTour = useCallback((outcome: TourOutcome, options?: { restoreFocus?: boolean }) => {
    dispatchTour({ type: outcome === "completed" ? "complete" : "skip" });
    if (options?.restoreFocus !== false) {
      requestAnimationFrame(() => {
        const trigger = tourTriggerRef.current;
        if (trigger && trigger.isConnected) trigger.focus();
        else document.getElementById("main-content")?.focus();
        tourTriggerRef.current = null;
      });
    } else {
      tourTriggerRef.current = null;
    }
  }, []);

  // 首次建站成功：登记一次性的内存导览意图（不写任何 storage），并立即消费本次登录的更新弹窗。
  const [recentFirstSiteKey, setRecentFirstSiteKey] = useState<string | null>(null);
  const handleSetupCreated = useCallback((info: { owner: string; repo: string; hadSite: boolean }) => {
    const key = firstTourSiteKey(info);
    if (!key) return;
    consumeLoginUpdatesMarker();
    updatesChecked.current = true;
    autoContextRef.current = null;
    setRecentUpdates(null);
    setAutoAttempt(0);
    setRecentFirstSiteKey(key);
    pendingFirstTourRef.current = { key, since: Date.now() };
    setFirstTourIntentTick((n) => n + 1);
  }, []);

  // 仅在有首建导览意图待处理时观察系统弹窗（确认框 / 锁屏 / 冲突遮罩），避免弹窗盖住自动导览。
  useEffect(() => {
    const pending = pendingFirstTourRef.current;
    if (!pending) {
      setSystemOverlayPresent(Boolean(document.querySelector(".modal-backdrop, .lock-screen, .conflict-backdrop")));
      return;
    }
    let observer: MutationObserver | undefined;
    const update = () => {
      if (!pendingFirstTourRef.current) {
        observer?.disconnect();
        setSystemOverlayPresent(Boolean(document.querySelector(".modal-backdrop, .lock-screen, .conflict-backdrop")));
        return;
      }
      setSystemOverlayPresent(Boolean(document.querySelector(".modal-backdrop, .lock-screen, .conflict-backdrop")));
    };
    update();
    const timeout = window.setTimeout(() => {
      if (pendingFirstTourRef.current === pending) pendingFirstTourRef.current = null;
      observer?.disconnect();
      setFirstTourIntentTick((n) => n + 1);
    }, Math.max(0, 60_000 - (Date.now() - pending.since)));
    if (!pendingFirstTourRef.current || typeof MutationObserver === "undefined") {
      return () => window.clearTimeout(timeout);
    }
    observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.clearTimeout(timeout);
      observer?.disconnect();
    };
  }, [firstTourIntentTick]);

  // 首建导览意图满足门禁时启动一次；过期、锁被占用、切站或退出工作台则作废。
  useEffect(() => {
    const pending = pendingFirstTourRef.current;
    if (!pending) return;
    const currentSiteKey = app.site ? `${app.site.owner}/${app.site.repo}` : "";
    const siteMismatch = currentSiteKey !== "" && currentSiteKey.toLowerCase() !== pending.key;
    if (
      Date.now() - pending.since > 60_000
      || app.tabLock.status === "blocked"
      || siteMismatch
      || app.phase === "login"
      || app.phase === "setup"
      || autoFirstTourFiredRef.current === pending.key
    ) {
      pendingFirstTourRef.current = null;
      setFirstTourIntentTick((n) => n + 1);
      return;
    }
    if (shouldAutoStartFirstTour({
      intentKey: pending.key,
      currentSiteKey,
      phase: app.phase,
      tabLockStatus: app.tabLock.status,
      busy: app.busy,
      hasConflict: Boolean(app.conflict),
      hasRemoteUpdate: Boolean(app.remoteUpdate),
      tourStatus: tour.status,
      // 同步复查一次 DOM，避免系统弹窗刚插入而 observer state 尚未刷新时抢跑。
      systemOverlayPresent: systemOverlayPresent || Boolean(document.querySelector(".modal-backdrop, .lock-screen, .conflict-backdrop")),
    })) {
      pendingFirstTourRef.current = null;
      autoFirstTourFiredRef.current = pending.key;
      setFirstTourIntentTick((n) => n + 1);
      startTour(document.getElementById("main-content"), { kind: "fresh" });
    }
  }, [startTour, firstTourIntentTick, app.phase, app.site, app.tabLock.status, app.busy, app.conflict, app.remoteUpdate, route, tour.status, systemOverlayPresent]);

  const handleTourNavigate = useCallback((hash: string) => navigateHash(hash), []);

  if (app.phase === "boot") {
    return <BootSkeleton />;
  }

  if (app.phase === "login") {
    return (
      <AuthTopbar locale={locale} onLocale={changeLocale}>
        <Login app={app} />
      </AuthTopbar>
    );
  }

  if (app.phase === "setup") {
    return (
      <AuthTopbar locale={locale} onLocale={changeLocale}>
        <Setup app={app} onCreated={handleSetupCreated} />
      </AuthTopbar>
    );
  }

  return (
    <>
      <Layout
        app={app}
        route={route}
        locale={locale}
        onLocale={changeLocale}
        onStartTour={startTour}
        tourBlockedReason={tourBlockedReason}
        tourProgress={tourProgress}
      >
        <Router
          app={app}
          route={route}
          onStartTour={startTour}
          tourBlockedReason={tourBlockedReason}
          tourProgress={tourProgress}
          recentFirstSiteKey={recentFirstSiteKey}
        />
      </Layout>
      <UnsavedChangesDialog />
      <UpdatesDialog
        open={recentUpdates !== null && autoDialogAllowed && tour.status === "idle"}
        mode="recent"
        entries={recentUpdates?.entries ?? []}
        hasNew={recentUpdates?.hasNew ?? true}
        loading={recentUpdates?.loading ?? false}
        error={recentUpdates?.error ?? false}
        onRetry={retryRecentUpdates}
        onClose={dismissRecentUpdates}
      />
      <TourOverlay
        app={app}
        route={route}
        state={tour}
        paused={tourPaused}
        dispatch={dispatchTour}
        onNavigate={handleTourNavigate}
        onFinish={finishTour}
      />
    </>
  );
}

interface RouterProps {
  app: ReturnType<typeof useApp>;
  route: string;
  onStartTour: (trigger: HTMLElement | null, choice?: TourStartChoice) => void;
  tourBlockedReason: string | null;
  tourProgress: ReturnType<typeof readTourProgress>;
  recentFirstSiteKey: string | null;
}

function Router({ app, route, onStartTour, tourBlockedReason, tourProgress, recentFirstSiteKey }: RouterProps) {
  const [first, second] = route.split("/");
  const siteScope = app.site ? `${app.site.owner}/${app.site.repo}` : "";

  if (first === "profile") return <ProfileEditor app={app} key={`profile:${siteScope}`} />;

  if (first === "posts") {
    if (!second) return <Posts app={app} go={go} />;
    return (
      <PostEditor
        app={app}
        key={`${siteScope}:${second}`}
        slug={second === "new" ? null : second}
        go={go}
      />
    );
  }

  if (first === "notes") {
    return <Notes app={app} key={`${siteScope}:${second ?? ""}`} slug={second ?? null} go={go} />;
  }

  if (first === "theme") return <Theme app={app} key={`theme:${siteScope}`} />;

  if (first === "site") return <Site app={app} key={`site:${siteScope}`} />;

  if (first === "history") return <History app={app} key={`history:${siteScope}`} />;

  if (first === "projects") {
    if (!second) return <Projects app={app} go={go} />;
    return (
      <ProjectEditor
        app={app}
        key={`${siteScope}:${second}`}
        slug={second === "new" ? null : second}
        go={go}
      />
    );
  }

  return <Overview app={app} go={go} onStartTour={onStartTour} tourBlockedReason={tourBlockedReason} tourProgress={tourProgress} recentFirstSiteKey={recentFirstSiteKey} />;
}
