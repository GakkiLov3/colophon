import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { BootSkeleton } from "./components/BootSkeleton";
import { Layout } from "./components/Layout";
import { getLocale, setLocale, t, type Locale } from "./lib/i18n";
import { AuthTools } from "./components/AuthTools";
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
  INITIAL_TOUR_STATE,
  readTourOutcome,
  tourBlockedMessageKey,
  tourReducer,
  tourStartGate,
  writeTourOutcome,
  type TourOutcome,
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
  const tourTriggerRef = useRef<HTMLElement | null>(null);
  const tourScope = app.site ? `${app.site.owner}/${app.site.repo}` : "";
  const tourScopeRef = useRef(tourScope);
  const [autoAttempt, setAutoAttempt] = useState(0);
  const autoContextRef = useRef<{ login: string; previous: string | null } | null>(null);
  const updatesChecked = useRef(false);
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

  // 切站 / 退出登录 / 离开工作台时安全收起教程，不把半途状态写给新站点
  useEffect(() => {
    if (tourScopeRef.current === tourScope) return;
    tourScopeRef.current = tourScope;
    if (tour.status === "active") dispatchTour({ type: "reset" });
  }, [tourScope, tour.status]);
  useEffect(() => {
    if (app.phase !== "ready" && tour.status === "active") dispatchTour({ type: "reset" });
  }, [app.phase, tour.status]);

  useEffect(() => {
    const first = route.split("/")[0];
    const label =
      first === "" ? t("nav.overview") :
      first === "profile" ? t("nav.profile") :
      first === "posts" ? t("nav.posts") :
      first === "notes" ? t("nav.notes") :
      first === "projects" ? t("nav.projects") :
      first === "site" ? t("nav.site") :
      first === "history" ? t("nav.history") :
      first === "theme" ? t("nav.theme") : t("nav.overview");
    document.title = `${label} · Colophon`;
  }, [route, locale]);

  // 刚完成一次 GitHub 登录：等站点加载和租约/冲突/远端更新处理后，弹一次“最近更新”。
  useEffect(() => {
    if (!autoUpdatesEligible(app) || updatesChecked.current) return;
    const login = app.user?.login;
    if (!login) return;
    if (!consumeLoginUpdatesMarker()) return;
    updatesChecked.current = true;
    autoContextRef.current = { login, previous: readLastLogin(login) };
    setRecentUpdates({ entries: [], hasNew: true, loading: true });
    setAutoAttempt((n) => n + 1);
  }, [app.phase, app.user?.login, app.tabLock.status, app.conflict, app.remoteUpdate]);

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

  // 落地页的按钮带 ?signin=1 过来：不用再点一次，直接去 GitHub
  const signinStarted = useRef(false);
  useEffect(() => {
    if (app.phase !== "login" || signinStarted.current) return;
    const wants = new URLSearchParams(location.search).get("signin") === "1";
    if (!wants) return;
    signinStarted.current = true;
    history.replaceState(history.state, "", location.pathname + location.hash);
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
  const tourSeen = app.site ? readTourOutcome(app.site.owner, app.site.repo) !== null : false;
  const tourPaused = Boolean(app.conflict) || app.tabLock.status !== "active" || Boolean(app.remoteUpdate);

  const startTour = useCallback((trigger: HTMLElement | null) => {
    const gate = tourStartGate({
      phase: app.phase,
      hasSite: Boolean(app.site),
      tabLockStatus: app.tabLock.status,
      busy: app.busy,
      hasConflict: Boolean(app.conflict),
      hasRemoteUpdate: Boolean(app.remoteUpdate),
    });
    if (!gate.ok) return;
    const origin = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    // 有未保存表单时走现有确认框；确认放弃 / 保存并离开后再启动教程。
    runGuardedAction("tour", () => {
      tourTriggerRef.current = origin;
      if (!/^#\/?$/.test(window.location.hash)) navigateHash("#/");
      dispatchTour({ type: "start" });
    });
  }, [app.phase, app.site, app.tabLock.status, app.busy, app.conflict, app.remoteUpdate]);

  const finishTour = useCallback((outcome: TourOutcome, options?: { restoreFocus?: boolean }) => {
    const site = app.site;
    if (site) writeTourOutcome(site.owner, site.repo, outcome);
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
  }, [app.site]);

  const handleTourNavigate = useCallback((hash: string) => navigateHash(hash), []);

  if (app.phase === "boot") {
    return <BootSkeleton />;
  }

  if (app.phase === "login") {
    return (
      <>
        <AuthTools locale={locale} onLocale={changeLocale} />
        <Login app={app} />
      </>
    );
  }

  if (app.phase === "setup") {
    return (
      <>
        <AuthTools locale={locale} onLocale={changeLocale} />
        <Setup app={app} />
      </>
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
      >
        <Router
          app={app}
          route={route}
          onStartTour={startTour}
          tourBlockedReason={tourBlockedReason}
          tourSeen={tourSeen}
        />
      </Layout>
      <UnsavedChangesDialog />
      <UpdatesDialog
        open={recentUpdates !== null && autoDialogAllowed}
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
  onStartTour: (trigger: HTMLElement | null) => void;
  tourBlockedReason: string | null;
  tourSeen: boolean;
}

function Router({ app, route, onStartTour, tourBlockedReason, tourSeen }: RouterProps) {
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

  return <Overview app={app} go={go} onStartTour={onStartTour} tourBlockedReason={tourBlockedReason} tourSeen={tourSeen} />;
}
