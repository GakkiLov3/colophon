import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";

export function Overview({ app, go }: { app: AppApi; go: (path: string) => void }) {
  const { site, state, pending, progress } = app;
  if (!site) return null;

  const last = progress?.run ?? state?.lastRun ?? null;
  const lastFailed = last?.conclusion === "failure";

  return (
    <>
      <h1>{t("overview.title")}</h1>
      <p className="lede">{t("overview.tip")}</p>

      <section className="card">
        <h2>{t("overview.site")}</h2>
        <div className="row">
          <span className="mono grow" style={{ fontSize: 15 }}>
            {site.url}
          </span>
          <a className="btn btn-accent btn-sm" href={site.url} target="_blank" rel="noreferrer">
            {t("overview.openSite")} ↗
          </a>
        </div>
        <hr />
        <div className="row small muted">
          <span>
            {t("overview.theme")}: <b style={{ color: "var(--ink)" }}>{site.manifest.name}</b>
          </span>
          <span className="grow" />
          <a
            className="small"
            href={`https://github.com/${site.owner}/${site.repo}`}
            target="_blank"
            rel="noreferrer"
          >
            {t("overview.repo")} ↗
          </a>
          <a
            className="small"
            href={`https://github.com/${site.owner}/${site.repo}/actions`}
            target="_blank"
            rel="noreferrer"
          >
            {t("overview.actions")} ↗
          </a>
        </div>
      </section>

      <section className="card">
        <h2>{t("overview.last")}</h2>
        {last ? (
          <div className="row">
            <span className={`badge ${lastFailed ? "bad" : last.conclusion === "success" ? "ok" : ""}`}>
              {last.conclusion ?? last.status}
            </span>
            <span className="muted small">{new Date(last.updatedAt).toLocaleString()}</span>
            <span className="grow" />
            <a className="small" href={last.url} target="_blank" rel="noreferrer">
              {t("overview.actions")} ↗
            </a>
          </div>
        ) : (
          <p className="muted">{t("overview.never")}</p>
        )}
      </section>

      <section className="card">
        <h2>{t("nav.posts")}</h2>
        <div className="row">
          <span className="muted grow">
            {state?.posts.length ?? 0} · {state?.projects.length ?? 0}
          </span>
          <button className="btn btn-sm" onClick={() => go("posts/new")}>
            {t("posts.new")}
          </button>
        </div>
      </section>

      {pending.length > 0 && (
        <p className="hint" style={{ marginTop: 14 }}>
          {t("overview.pending", { n: pending.length })}
        </p>
      )}
    </>
  );
}
