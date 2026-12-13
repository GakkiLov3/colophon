import { useEffect, useRef, useState } from "react";
import { dashboardUrl, fetchStats, getAnalyticsKey, type SiteStats } from "../lib/analytics";
import { t } from "../lib/i18n";
import { ReportIssue } from "../components/ReportIssue";
import { RunSteps, failedStepName, failureHint } from "../components/RunSteps";
import type { RunJob } from "@colophon/core";
import type { AppApi } from "../lib/useApp";

export function Overview({ app, go }: { app: AppApi; go: (path: string) => void }) {
  const { site, state, pending } = app;
  const [stats, setStats] = useState<SiteStats | null>(null);
  const [jobs, setJobs] = useState<RunJob[]>([]);

  useEffect(() => {
    void app.ensureThemes();
  }, [app.ensureThemes]);

  const analyticsCode = typeof state?.options?.analytics === "object" && state?.options?.analytics !== null
    ? String((state.options.analytics as Record<string, unknown>).id ?? "")
    : "";

  useEffect(() => {
    if (!analyticsCode) {
      setStats(null);
      return;
    }
    let alive = true;
    void fetchStats(analyticsCode, getAnalyticsKey()).then((value) => {
      if (alive) setStats(value);
    });
    return () => {
      alive = false;
    };
  }, [analyticsCode]);

  const lastRunId = app.progress?.run?.id ?? state?.lastRun?.id ?? null;
  const lastRunStatus = app.progress?.run ?? state?.lastRun ?? null;

  useEffect(() => {
    if (!lastRunId) {
      setJobs([]);
      return;
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let tries = 0;

    const load = async () => {
      const next = await app.runJobs(lastRunId);
      if (!alive) return;
      tries += 1;
      if (next) setJobs(next);
      // 空数组 / 请求失败都还没到终点，继续等；最多等 3 分钟
      const finished = !!next && next.length > 0 && next.every((job) => job.status === "completed");
      if (finished && tries > 1) {
        // 步骤跑完了，让"最近一次发布"的徽章也跟着更新
        void app.refresh();
        return;
      }
      if (tries < 60) timer = setTimeout(load, 3000);
    };

    void load();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [lastRunId, lastRunStatus?.status, app.runJobs]);

  if (!site) return null;

  const last = app.progress?.run ?? state?.lastRun ?? null;
  const lastFailed = last?.conclusion === "failure";
  const runLabel = !last
    ? t("overview.never")
    : last.conclusion === "success"
      ? t("run.success")
      : last.conclusion === "failure"
        ? t("run.failure")
        : last.conclusion === "cancelled"
          ? t("run.cancelled")
          : t("run.running");
  const profile = state?.profile;
  const currentTheme = site.manifest.id ?? "";
  const themes = app.themes.length > 0 ? app.themes : [];

  return (
    <div className="studio">
      <div>
        <p className="eyebrow">{t("overview.eyebrow")}</p>
        <h1>{profile?.name || site.url.replace("https://", "")}</h1>
        <p className="lede">{profile?.tagline || t("overview.tip")}</p>

        <figure className="browser">
          <div className="browser__bar">
            <span className="dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="mono muted">{site.url.replace("https://", "")}</span>
            <span className="grow" />
            <a className="small muted" href={site.url} target="_blank" rel="noreferrer">
              {t("overview.openSite")} ↗
            </a>
          </div>
          <PreviewFrame url={site.url} title={t("overview.preview")} />
        </figure>
      </div>

      <aside className="inspect" aria-label={t("overview.inspect")}>
        {state?.broken && state.broken.length > 0 && (
          <section>
            <div className="banner warn" role="alert">
              <div>{t("overview.broken", { n: state.broken.length })}</div>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {state.broken.map((item) => (
                  <li key={item.path} className="mono small">
                    {item.path}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section>
          <p className="label">{t("overview.last")}</p>
          <div className="row">
            <span className={`badge ${lastFailed ? "bad" : "ok"}`}>
              <span className="dot" />
              {runLabel}
            </span>
            {last && <span className="small muted">{new Date(last.updatedAt).toLocaleString()}</span>}
          </div>
          {pending.length > 0 && (
            <div className="progress" style={{ margin: "12px 0 8px" }}>
              <span style={{ width: "30%" }} />
            </div>
          )}
          {jobs.length > 0 && <RunSteps jobs={jobs} />}

          {last && lastFailed && (
            <div className="banner bad" style={{ marginTop: 10 }}>
              <div>
                {t("run.failedAt")}: <b>{failedStepName(jobs) ?? "—"}</b>
              </div>
              <div className="hint" style={{ marginTop: 4 }}>{failureHint(jobs) ?? t("run.hintGeneric")}</div>
            </div>
          )}

          {last && (
            <div className="row row--between" style={{ marginTop: 10 }}>
              <span className="small muted">{t("overview.tip").split("；")[0]}</span>
              <span className="row" style={{ gap: 8 }}>
                {lastFailed && site && <ReportIssue app={app} site={site} run={last} jobs={jobs} />}
                <a className="small muted" href={last.url} target="_blank" rel="noreferrer">
                  {t("overview.actions")} ↗
                </a>
              </span>
            </div>
          )}
        </section>

        <section>
          <p className="label">{t("analytics.title")}</p>
          {stats && stats.total > 0 ? (
            <>
              <div className="row" style={{ gap: 18, margin: "0 0 12px" }}>
                <span>
                  <span className="stat">{stats.today}</span>{" "}
                  <span className="muted small">{t("analytics.today")}</span>
                </span>
                <span>
                  <span className="stat">{stats.week}</span>{" "}
                  <span className="muted small">{t("analytics.week")}</span>
                </span>
                <span>
                  <span className="stat">{stats.total}</span>{" "}
                  <span className="muted small">{t("analytics.total")}</span>
                </span>
              </div>
              <p className="small muted" style={{ margin: 0 }}>
                <a href={dashboardUrl(analyticsCode)} target="_blank" rel="noreferrer">
                  {t("analytics.open")} ↗
                </a>
              </p>
            </>
          ) : (
            <p className="small muted" style={{ margin: 0 }}>
              {t("analytics.empty")}
            </p>
          )}
        </section>

        <section>
          <p className="label">{t("nav.posts")}</p>
          <div className="row" style={{ margin: "0 0 12px", gap: 18 }}>
            <span>
              <span className="stat">{state?.posts.length ?? 0}</span>{" "}
              <span className="muted small">{t("nav.posts").toLowerCase()}</span>
            </span>
            <span>
              <span className="stat">{state?.projects.length ?? 0}</span>{" "}
              <span className="muted small">{t("nav.projects").toLowerCase()}</span>
            </span>
          </div>
          <button className="btn btn--secondary" style={{ width: "100%" }} onClick={() => go("posts/new")}>
            {t("posts.new")}
          </button>
        </section>
      </aside>
    </div>
  );
}


/** 用 1280px 的 iframe 渲染桌面版，再按容器宽度缩放，避免预览被挤成手机版。 */
function PreviewFrame({ url, title }: { url: string; title: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ scale: 0.66, height: 480 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      const scale = width / 1280;
      setBox({ scale, height: Math.min(760 * scale, window.innerHeight * 0.66) });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div className="browser__view" ref={ref} style={{ height: box.height }}>
      <iframe
        src={url}
        title={title}
        loading="lazy"
        style={{ width: 1280, height: 760, transform: `scale(${box.scale})` }}
      />
    </div>
  );
}
