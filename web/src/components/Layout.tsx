import type { ReactNode } from "react";
import { getLocale, setLocale, t, type Locale } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";

interface Props {
  app: AppApi;
  route: string;
  go: (path: string) => void;
  locale: Locale;
  onLocale: (next: Locale) => void;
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

export function Layout({ app, route, go, locale, onLocale, children }: Props) {
  const root = route.split("/")[0] ?? "";
  const tab =
    root === "" ? "overview" : root === "profile" ? "profile" : root === "posts" ? "posts" : root === "theme" ? "theme" : "projects";
  const { state, pending, progress, busy, error, clearError, site } = app;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="dot" />
          Colophon
        </div>
        <div className="spacer" />
        {site && (
          <a className="small muted" href={site.url} target="_blank" rel="noreferrer">
            {site.url.replace("https://", "")}
          </a>
        )}
        <button className="btn btn-sm btn-ghost" onClick={() => onLocale(locale === "zh" ? "en" : "zh")}>
          {locale === "zh" ? "EN" : "中文"}
        </button>
        <span className="who">{app.user?.login}</span>
        <button className="btn btn-sm btn-ghost" onClick={app.logout}>
          {t("nav.logout")}
        </button>
      </header>

      <div className="body">
        <nav className="side">
          <button aria-current={tab === "overview" ? "page" : undefined} onClick={() => go("")}>
            {t("nav.overview")}
          </button>
          <button aria-current={tab === "profile" ? "page" : undefined} onClick={() => go("profile")}>
            {t("nav.profile")}
          </button>
          <button aria-current={tab === "posts" ? "page" : undefined} onClick={() => go("posts")}>
            {t("nav.posts")}
            <span className="count">{state?.posts.length ?? 0}</span>
          </button>
          <button aria-current={tab === "projects" ? "page" : undefined} onClick={() => go("projects")}>
            {t("nav.projects")}
            <span className="count">{state?.projects.length ?? 0}</span>
          </button>
          <button aria-current={tab === "theme" ? "page" : undefined} onClick={() => go("theme")}>
            {t("nav.theme")}
          </button>
        </nav>

        <main className="main">
          {error && (
            <div className="banner bad" role="alert" style={{ marginBottom: 16 }}>
              <div className="row">
                <span className="grow">{error}</span>
                <button className="btn btn-sm btn-ghost" onClick={clearError}>
                  ×
                </button>
              </div>
            </div>
          )}
          {children}

          {(pending.length > 0 || (progress && progress.stage !== "done")) && (
            <div className="publishbar">
              {progress ? (
                <>
                  <span className="badge pending">{t(STAGE_LABEL[progress.stage])}</span>
                  <div className="progress grow">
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
                  <button className="btn btn-primary" onClick={app.publishNow} disabled={busy !== ""}>
                    {busy === "publish" ? t("overview.publishing") : t("overview.publish")}
                  </button>
                </>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export function useLocaleLabel(locale: Locale): string {
  return locale === "zh" ? "EN" : "中文";
}

export { getLocale, setLocale };
