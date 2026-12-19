import { notesEnabled, prePublishWarnings, type PrePublishWarning, type SiteState } from "@colophon/core";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { goToField } from "../lib/focus-field";
import { SiteSwitcher } from "./SiteSwitcher";
import { UpdatesButton } from "./UpdatesButton";
import { FeedbackButton } from "./FeedbackButton";
import { HelpButton } from "./HelpButton";
import { t, type Locale } from "../lib/i18n";
import { applyMode, getMode, NEXT_MODE, setMode, watchSystem, type Mode } from "../lib/theme";
import type { AppApi } from "../lib/useApp";
import { runGuardedAction } from "../lib/unsaved-guard";
import { InstallAppButton } from "./InstallAppButton";
import { OfflineBanner } from "./OfflineBanner";
import { lockModalBackground } from "../lib/useModalFocus";

interface Props {
  app: AppApi;
  route: string;
  locale: Locale;
  onLocale: (next: Locale) => void;
  onStartTour: (trigger: HTMLElement | null) => void;
  tourBlockedReason: string | null;
  children: ReactNode;
}

const STAGE_LABEL = {
  queued: "stage.queued",
  building: "stage.building",
  deploying: "stage.deploying",
  done: "stage.done",
  failed: "stage.failed",
  cancelled: "stage.cancelled",
} as const;

const STAGE_WIDTH = { queued: 12, building: 50, deploying: 82, done: 100, failed: 100, cancelled: 100 };

function ModeIcon({ mode }: { mode: Mode }) {
  if (mode === "dark") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    );
  }
  if (mode === "light") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 4.5v13" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 21h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Layout({ app, route, locale, onLocale, onStartTour, tourBlockedReason, children }: Props) {
  const root = route.split("/")[0] ?? "";
  const tab =
    root === "" ? "overview"
    : root === "profile" ? "profile"
    : root === "posts" ? "posts"
    : root === "notes" ? "notes"
    : root === "site" ? "site"
    : root === "history" ? "history"
    : root === "theme" ? "theme"
    : root === "projects" ? "projects"
    : "overview";
  const {
    online,
    state,
    pending,
    progress,
    busy,
    error,
    notice,
    dismissNotice,
    clearError,
    site,
    tabLock,
    peerPublish,
    takeOverEditing,
    remoteUpdate,
    refreshFromRemote,
    conflict,
    resolveConflict,
  } = app;

  const [mode, setModeState] = useState<Mode>(getMode());
  useEffect(() => {
    applyMode();
    return watchSystem(() => setModeState(getMode()));
  }, []);

  const cycleMode = () => {
    const next = NEXT_MODE[mode];
    setMode(next);
    setModeState(next);
  };

  const [selfCheck, setSelfCheck] = useState<PrePublishWarning[] | null>(null);
  const selfCheckDialog = useRef<HTMLDivElement | null>(null);
  const publishTrigger = useRef<HTMLButtonElement | null>(null);
  const skipFocusRestore = useRef(false);
  const selfCheckTitleId = useId();
  const conflictDialog = useRef<HTMLDivElement | null>(null);
  const conflictTitleId = useId();
  const appRoot = useRef<HTMLDivElement | null>(null);
  const lockScreen = useRef<HTMLDivElement | null>(null);
  const lockDialog = useRef<HTMLDivElement | null>(null);
  const locked = !!site && tabLock.status !== "active";

  useEffect(() => {
    if (!locked) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = appRoot.current;
    const lockNode = lockScreen.current;
    const siblings = root
      ? [...root.children].filter(
          (el): el is HTMLElement => el instanceof HTMLElement && el !== lockNode,
        )
      : [];
    const inertState = siblings.map((el) => ({
      el,
      inert: (el as HTMLElement & { inert?: boolean }).inert ?? false,
    }));
    for (const { el } of inertState) {
      (el as HTMLElement & { inert?: boolean }).inert = true;
    }
    const dialog = lockDialog.current;
    const focusables = () => [
      ...(dialog?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
      ) ?? []),
    ];
    (focusables()[0] ?? dialog)?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) {
        event.preventDefault();
        dialog?.focus();
        return;
      }
      const first = list[0]!;
      const last = list[list.length - 1]!;
      if (!dialog?.contains(document.activeElement) || document.activeElement === dialog) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof Node && (target === dialog || dialog?.contains(target))) return;
      (focusables()[0] ?? dialog)?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
      for (const { el, inert } of inertState) {
        (el as HTMLElement & { inert?: boolean }).inert = inert;
      }
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [locked, tabLock.status]);

  useEffect(() => {
    if (!conflict) return;
    const node = conflictDialog.current;
    const unlockBackground = lockModalBackground(node);
    const focusables = () => [
      ...(node?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? []),
    ];
    (focusables()[0] ?? node)?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        resolveConflict("later");
        return;
      }
      if (event.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) {
        event.preventDefault();
        node?.focus();
        return;
      }
      const first = list[0]!;
      const last = list[list.length - 1]!;
      if (!node?.contains(document.activeElement) || document.activeElement === node) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof Node && (target === node || node?.contains(target))) return;
      (focusables()[0] ?? node)?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
      unlockBackground();
    };
  }, [conflict, resolveConflict]);

  const onPublishClick = () => {
    if (!state) {
      void app.publishNow();
      return;
    }
    const warnings = prePublishWarnings(state);
    if (warnings.length === 0) {
      void app.publishNow();
      return;
    }
    skipFocusRestore.current = false;
    setSelfCheck(warnings);
  };

  useEffect(() => {
    if (!selfCheck) return;
    const node = selfCheckDialog.current;
    const unlockBackground = lockModalBackground(node);
    const focusables = () =>
      [
        ...(node?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ) ?? []),
      ];
    (focusables()[0] ?? node)?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (event.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        setSelfCheck(null);
        return;
      }
      if (event.key === "Tab") {
        const list = focusables();
        if (list.length === 0) {
          event.preventDefault();
          node?.focus();
          return;
        }
        const first = list[0]!;
        const last = list[list.length - 1]!;
        if (!node?.contains(document.activeElement) || document.activeElement === node) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
          return;
        }
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof Node && (target === node || node?.contains(target))) return;
      (focusables()[0] ?? node)?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
      unlockBackground();
      if (!skipFocusRestore.current) {
        requestAnimationFrame(() => publishTrigger.current?.focus());
      }
      skipFocusRestore.current = false;
    };
  }, [selfCheck]);

  return (
    <div className="app" ref={appRoot}>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        {t("nav.skip")}
      </a>
      <header className="topbar">
        <a className="brand" href="#/">
          <svg className="mark" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2.5 21.5V12a9.5 9.5 0 0 1 19 0v9.5h-6V12a3.5 3.5 0 0 0-7 0v9.5z" />
          </svg>
          Colophon
        </a>
        {site && <SiteSwitcher app={app} site={site} />}
        <span className="spacer" />
        <UpdatesButton />
        {!app.needsLogin && <FeedbackButton app={app} />}
        <HelpButton onStart={onStartTour} blockedReason={tourBlockedReason} />
        <button
          className="icon-btn"
          onClick={cycleMode}
          aria-label={`${t("mode.label")}: ${t(`mode.${mode}`)}`}
          title={`${t("mode.label")}: ${t(`mode.${mode}`)}`}
        >
          <ModeIcon mode={mode} />
        </button>
        <button
          type="button"
          className="icon-btn"
          style={{ width: "auto", padding: "0 8px", fontSize: 13, fontWeight: 600 }}
          aria-label={locale === "zh" ? "Switch to English" : "切换到中文"}
          title={locale === "zh" ? "Switch to English" : "切换到中文"}
          onClick={() => onLocale(locale === "zh" ? "en" : "zh")}
        >
          {locale === "zh" ? "EN" : "中文"}
        </button>
        <span className="who">{app.user?.login}</span>
        {app.needsLogin ? (
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={!online}
            title={online ? undefined : t("offline.blocked")}
            onClick={() => runGuardedAction("login", app.login)}
          >
            {t("login.button")}
          </button>
        ) : (
          <button className="btn btn--secondary btn--sm" onClick={() => runGuardedAction("logout", app.logout)}>
            {t("nav.logout")}
          </button>
        )}
      </header>

      <div className="body">
        <nav className="side" aria-label={t("nav.main")}>
          <a href="#/" aria-current={tab === "overview" ? "page" : undefined}>
            {t("nav.overview")}
          </a>
          <a href="#/profile" aria-current={tab === "profile" ? "page" : undefined}>
            {t("nav.profile")}
          </a>
          <a href="#/posts" data-tour="nav-posts" aria-current={tab === "posts" ? "page" : undefined}>
            {t("nav.posts")}
            <span className="count">{state?.posts.length ?? 0}</span>
          </a>
          {site && notesEnabled(site.manifest) && (
            <a href="#/notes" aria-current={tab === "notes" ? "page" : undefined}>
              {t("nav.notes")}
              <span className="count">{state?.notes.length ?? 0}</span>
            </a>
          )}
          <a href="#/projects" aria-current={tab === "projects" ? "page" : undefined}>
            {t("nav.projects")}
            <span className="count">{state?.projects.length ?? 0}</span>
          </a>
          <a href="#/site" aria-current={tab === "site" ? "page" : undefined}>
            {t("nav.site")}
          </a>
          <a href="#/history" aria-current={tab === "history" ? "page" : undefined}>
            {t("nav.history")}
          </a>
          <a href="#/theme" aria-current={tab === "theme" ? "page" : undefined}>
            {t("nav.theme")}
          </a>
          <InstallAppButton />
        </nav>

        <main id="main-content" tabIndex={-1} className={route === "" ? "main main--wide" : "main"}>
          <OfflineBanner online={online} />
          {app.needsLogin && online && (
            <div className="banner warn login-reopen-banner" role="status" style={{ marginBottom: 16 }}>
              <span className="grow">{t("login.reopen")}</span>
              <button
                type="button"
                className="btn btn--sm btn--secondary"
                onClick={() => runGuardedAction("login", app.login)}
              >
                {t("login.button")}
              </button>
            </div>
          )}
          {remoteUpdate && (
            <div className="banner warn remote-update" role="status" style={{ marginBottom: 16 }}>
              <div className="row row--between">
                <span className="grow">{t("remoteUpdate.text")}</span>
                <button
                  type="button"
                  className="btn btn--sm btn--secondary"
                  onClick={() => void refreshFromRemote()}
                  disabled={busy !== "" || !app.remoteReady}
                  title={app.remoteBlockedReason ?? undefined}
                >
                  {busy === "refresh" ? t("common.loading") : t("remoteUpdate.refresh")}
                </button>
              </div>
            </div>
          )}
          {notice && (
            <div className="banner info" role="status" style={{ marginBottom: 16 }}>
              <div className="row row--between">
                <span className="grow">{notice}</span>
                <button className="btn btn--sm btn--ghost" onClick={dismissNotice} aria-label={t("common.close")}>
                  ×
                </button>
              </div>
            </div>
          )}
          {error && (
            <div className="banner bad" role="alert" style={{ marginBottom: 16 }}>
              <div className="row row--between">
                <span className="grow">{error}</span>
                <button type="button" className="btn btn--sm btn--ghost" aria-label={t("common.close")} onClick={clearError}>
                  ×
                </button>
              </div>
            </div>
          )}
          {children}

          <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {progress ? t(STAGE_LABEL[progress.stage]) : ""}
          </span>
          {(pending.length > 0 || (progress && progress.stage !== "done")) && (
            <div className="publishbar">
              {progress ? (
                <>
                  <span className="badge pending">
                    {t(STAGE_LABEL[progress.stage])}
                  </span>
                  <div
                    className="progress grow"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={STAGE_WIDTH[progress.stage]}
                    aria-label={t(STAGE_LABEL[progress.stage])}
                  >
                    <span style={{ width: `${STAGE_WIDTH[progress.stage]}%` }} />
                  </div>
                  {progress.stage === "failed" && progress.run && (
                    <a className="small error-text" href={progress.run.url} target="_blank" rel="noreferrer">
                      {t("overview.actions")} ↗
                    </a>
                  )}
                </>
              ) : (
                <>
                  <span className="badge pending">{t("overview.pending", { n: pending.length })}</span>
                  <span className="grow" />
                  <button
                    ref={publishTrigger}
                    className="btn btn--primary"
                    data-tour="publish-button"
                    onClick={onPublishClick}
                    disabled={busy !== "" || !app.remoteReady}
                    title={app.remoteBlockedReason ?? undefined}
                  >
                    {busy === "publish" ? t("overview.publishing") : t("overview.publish")}
                  </button>
                </>
              )}
            </div>
          )}
        </main>
      </div>

      {site && tabLock.status !== "active" && (
        <div className="lock-screen" ref={lockScreen}>
          <div
            className="lock-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tab-lock-title"
            aria-describedby="tab-lock-desc"
            tabIndex={-1}
            ref={lockDialog}
          >
            <span className="eyebrow">Colophon</span>
            {tabLock.status === "claiming" ? (
              <>
                <h2 id="tab-lock-title">{t("lock.claimingTitle")}</h2>
                <p id="tab-lock-desc">{t("lock.claimingBody")}</p>
              </>
            ) : (
              <>
                <h2 id="tab-lock-title">{t("lock.blockedTitle")}</h2>
                <p id="tab-lock-desc">{t("lock.blockedBody")}</p>
                {notice && (
                  <p className="hint lock-sync-note" role="status">
                    {notice}
                  </p>
                )}
                {pending.length > 0 && (
                  <p className="hint lock-sync-note">{t("overview.pending", { n: pending.length })}</p>
                )}
                {peerPublish?.active && (
                  <div className="lock-progress" role="status">
                    <span className="badge pending">
                      {t("lock.peerPublishing", {
                        stage: t(STAGE_LABEL[peerPublish.stage ?? "queued"]),
                      })}
                    </span>
                    <div className="progress" aria-hidden="true">
                      <span style={{ width: `${STAGE_WIDTH[peerPublish.stage ?? "queued"]}%` }} />
                    </div>
                  </div>
                )}
                <div className="lock-actions">
                  <button type="button" className="btn btn--primary" disabled={Boolean(peerPublish?.active)} onClick={() => void takeOverEditing()}>
                    {t("lock.takeOver")}
                  </button>
                </div>
                <p className="hint">{t("lock.takeOverHint")}</p>
              </>
            )}
          </div>
        </div>
      )}

      {conflict && (
        <div className="modal-backdrop conflict-backdrop">
          <div
            className="modal conflict-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={conflictTitleId}
            aria-describedby={`${conflictTitleId}-desc`}
            tabIndex={-1}
            ref={conflictDialog}
          >
            <div>
              <h2 id={conflictTitleId} style={{ marginTop: 0, marginBottom: 4 }}>
                {t(
                  conflict.operation === "publish"
                    ? "conflict.publish.title"
                    : conflict.operation === "options"
                      ? "conflict.options.title"
                      : "conflict.theme.title",
                )}
              </h2>
              <p id={`${conflictTitleId}-desc`} className="hint" style={{ margin: 0 }}>
                {t("conflict.summary", { sha: conflict.info.currentParentSha.slice(0, 7) })}
              </p>
            </div>
            <div className="conflict-body">
              <p style={{ margin: 0 }}>
                {conflict.info.conflictingPaths.length > 0
                  ? t("conflict.sameFile")
                  : t("conflict.differentFiles", { n: conflict.info.remotePaths.length })}
              </p>
              {conflict.info.conflictingPaths.length > 0 && (
                <div>
                  <div className="label" style={{ marginBottom: 6 }}>
                    {t("conflict.conflictingFiles")}
                  </div>
                  <ul className="conflict-files">
                    {conflict.info.conflictingPaths.map((path) => (
                      <li key={path} className="mono">{path}</li>
                    ))}
                  </ul>
                </div>
              )}
              {conflict.info.conservative && <p className="hint" style={{ margin: 0 }}>{t("conflict.conservative")}</p>}
            </div>
            <div className="modal-foot conflict-actions">
              {conflict.info.conflictingPaths.length > 0 ? (
                <>
                  <button type="button" className="btn btn--secondary" onClick={() => resolveConflict("remote")}>
                    {t("conflict.useRemote")}
                  </button>
                  <button type="button" className="btn btn--secondary" onClick={() => resolveConflict("later")}>
                    {t("conflict.later")}
                  </button>
                  <button type="button" className="btn btn--primary" onClick={() => resolveConflict("mine")}>
                    {t("conflict.keepMine")}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="btn btn--secondary" onClick={() => resolveConflict("later")}>
                    {t("conflict.later")}
                  </button>
                  <button type="button" className="btn btn--primary" onClick={() => resolveConflict("mine")}>
                    {t(
                      conflict.operation === "publish"
                        ? "conflict.mergePublish"
                        : conflict.operation === "options"
                          ? "conflict.mergeOptions"
                          : "conflict.mergeTheme",
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {selfCheck && (
        <div className="modal-backdrop">
          <div
            className="modal selfcheck-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={selfCheckTitleId}
            aria-describedby={`${selfCheckTitleId}-subtitle`}
            tabIndex={-1}
            ref={selfCheckDialog}
          >
            <div>
              <h2 id={selfCheckTitleId} style={{ marginTop: 0, marginBottom: 4 }}>
                {t("selfcheck.heading")}
              </h2>
              <p id={`${selfCheckTitleId}-subtitle`} className="hint" style={{ margin: 0 }}>
                {t("selfcheck.subtitle")}
              </p>
            </div>
            <ul className="selfcheck-list">
              {selfCheck.map((warning, index) => (
                <li
                  key={`${warning.code}-${warning.target}-${warning.field}-${index}`}
                  className="selfcheck-item"
                >
                  <span className="selfcheck-item__message">{describeWarning(warning, state)}</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      skipFocusRestore.current = true;
                      setSelfCheck(null);
                      goToField(warning.target, warning.field);
                    }}
                  >
                    {t("selfcheck.edit")}
                  </button>
                </li>
              ))}
            </ul>
            <div className="modal-foot selfcheck-foot">
              <button type="button" className="btn btn-sm" onClick={() => setSelfCheck(null)}>
                {t("selfcheck.cancel")}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => {
                  skipFocusRestore.current = true;
                  setSelfCheck(null);
                  void app.publishNow();
                  requestAnimationFrame(() => document.getElementById("main-content")?.focus());
                }}
              >
                {t("selfcheck.publishAnyway")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function warningName(warning: PrePublishWarning, state: SiteState | null): string {
  if (warning.target === "site") return t("selfcheck.siteName");
  if (warning.target.startsWith("projects/")) {
    const slug = warning.target.slice("projects/".length);
    const project = state?.projects.find((item) => item.slug === slug);
    const title = project?.title.trim();
    if (title) return title;
    return slug && slug !== "new" ? slug : t("selfcheck.untitled");
  }
  const slug = warning.target.replace(/^posts\//, "");
  const post = state?.posts.find((item) => item.slug === slug);
  const title = post?.title.trim();
  if (title) return title;
  return slug && slug !== "new" ? slug : t("selfcheck.untitled");
}

function describeWarning(warning: PrePublishWarning, state: SiteState | null): string {
  const name = warningName(warning, state);
  switch (warning.code) {
    case "title":
      return t("selfcheck.title", { name });
    case "description":
      return t("selfcheck.description", { name, n: warning.detail ?? "" });
    case "image_alt":
      return t("selfcheck.image_alt", {
        name,
        count: warning.count ?? 1,
        detail: warning.detail ?? "",
      });
    case "share_image":
      return t("selfcheck.share_image", { name });
  }
}
