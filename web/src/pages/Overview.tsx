import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { dashboardUrl, fetchStats, getAnalyticsKey, type SiteStats } from "../lib/analytics";
import { getLocale, t } from "../lib/i18n";
import { ReportIssue } from "../components/ReportIssue";
import { AgentConnectSection } from "../components/AgentConnectSection";
import { RunSteps } from "../components/RunSteps";
import { PublishRecovery } from "../components/PublishRecovery";
import { InstallAppButton } from "../components/InstallAppButton";
import type { RunJob } from "@colophon/core";
import type { AppApi } from "../lib/useApp";
import type { TourProgress, TourStartChoice } from "../lib/tour";
import { previewRunKey, previewSrc, shouldRefreshPreview } from "../lib/preview-refresh";

const ActivityHeatmap = lazy(() =>
  import("../components/ActivityHeatmap").then((module) => ({ default: module.ActivityHeatmap })),
);

function ActivitySkeleton() {
  return (
    <section className="activity-panel" aria-busy="true">
      <div className="activity-panel__head">
        <h2 className="activity-title">{t("activity.title")}</h2>
      </div>
      <div className="activity-loading">
        <div className="activity-skeleton" aria-hidden="true">
          <span className="activity-skeleton__months" />
          <span className="activity-skeleton__days" />
          <span className="activity-skeleton__cells" />
        </div>
        <span className="sr-only">{t("activity.loading")}</span>
      </div>
    </section>
  );
}

function formatRunTime(iso: string): { short: string; full: string } {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return { short: "", full: "" };
  const lang = getLocale() === "zh" ? "zh-CN" : "en-GB";
  return {
    short: date.toLocaleString(lang, {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
    full: date.toLocaleString(lang),
  };
}

export function Overview({
  app,
  onStartTour,
  tourBlockedReason = null,
  tourProgress = null,
  recentFirstSiteKey = null,
}: {
  app: AppApi;
  go?: (path: string) => void;
  onStartTour?: (trigger: HTMLElement | null, choice?: TourStartChoice) => void;
  tourBlockedReason?: string | null;
  tourProgress?: TourProgress | null;
  recentFirstSiteKey?: string | null;
}) {
  const { site, state } = app;
  const tourButtonLabel = tourProgress && !tourProgress.completed
    ? t("tour.continue")
    : tourProgress?.completed
      ? t("tour.restart")
      : t("tour.start");
  const [stats, setStats] = useState<SiteStats | null>(null);
  const [statsState, setStatsState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [jobsState, setJobsState] = useState<{ runId: number; jobs: RunJob[] | null } | null>(null);
  const [previewNonce, setPreviewNonce] = useState(0);
  const previewRunKeyRef = useRef<string | null | undefined>(undefined);

  const analyticsCode =
    typeof state?.options?.analytics === "object" && state?.options?.analytics !== null
      ? String((state.options.analytics as Record<string, unknown>).id ?? "")
      : "";
  const analyticsKey = getAnalyticsKey();

  useEffect(() => {
    if (!analyticsCode || !analyticsKey) {
      setStats(null);
      setStatsState("idle");
      return;
    }
    let alive = true;
    setStatsState("loading");
    void fetchStats(analyticsCode, analyticsKey).then((value) => {
      if (!alive) return;
      setStats(value);
      setStatsState(value ? "ready" : "error");
    });
    return () => {
      alive = false;
    };
  }, [analyticsCode, analyticsKey]);

  const lastRunStatus = app.progress?.run ?? state?.lastRun ?? null;
  const lastRunId = lastRunStatus?.id ?? null;
  // 主题骨架自带示例文章/作品/小笺，行动卡只在本次首建或已开始但未完成导览时出现，且可手动关闭；不打扰从未跑过导览的老站。
  const siteScope = site ? `${site.owner}/${site.repo}`.toLowerCase() : "";
  const dismissKey = siteScope ? `colophon.guideDismissed.v1.${siteScope}` : "";
  const [guideDismissed, setGuideDismissed] = useState(false);
  useEffect(() => {
    try {
      setGuideDismissed(dismissKey !== "" && localStorage.getItem(dismissKey) === "1");
    } catch {
      setGuideDismissed(false);
    }
  }, [dismissKey]);
  const showOnboarding = Boolean(state) && Boolean(site) && !guideDismissed
    && (
      (tourProgress !== null && !tourProgress.completed)
      || (recentFirstSiteKey !== null && recentFirstSiteKey === siteScope)
    );
  const dismissGuide = () => {
    try {
      if (dismissKey) localStorage.setItem(dismissKey, "1");
    } catch {
      // 存储不可用时仍关闭本次显示。
    }
    setGuideDismissed(true);
  };

  useEffect(() => {
    const nextKey = previewRunKey(lastRunStatus);
    const previousKey = previewRunKeyRef.current;
    previewRunKeyRef.current = nextKey;
    if (shouldRefreshPreview(previousKey, nextKey, lastRunStatus)) {
      setPreviewNonce((nonce) => nonce + 1);
    }
  }, [lastRunStatus?.id, lastRunStatus?.status, lastRunStatus?.conclusion]);

  useEffect(() => {
    if (!lastRunId) {
      setJobsState(null);
      return;
    }
    if (!app.online) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let tries = 0;

    const load = async () => {
      const needRunCheck = lastRunStatus?.status !== "completed";
      const [next, latestRun] = await Promise.all([
        app.runJobs(lastRunId),
        needRunCheck ? app.refreshRun(lastRunId) : Promise.resolve(lastRunStatus),
      ]);
      if (!alive) return;
      tries += 1;
      setJobsState({ runId: lastRunId, jobs: next });

      const effectiveRun = latestRun ?? lastRunStatus;
      const runCompleted = effectiveRun?.status === "completed";
      const allJobsDone = !!next && next.length > 0 && next.every((job) => job.status === "completed");

      if (runCompleted && (allJobsDone || tries >= 3)) return;
      if (tries < 60) timer = setTimeout(load, 3000);
    };

    void load();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [lastRunId, lastRunStatus?.status, app.online, app.runJobs, app.refreshRun]);

  if (!site) return null;

  const last = lastRunStatus;
  const jobsLoaded = lastRunId !== null && jobsState?.runId === lastRunId;
  const jobs = jobsLoaded ? (jobsState?.jobs ?? []) : [];

  const isFailed = last?.status === "completed" && last.conclusion === "failure";
  const isSuccess = last?.status === "completed" && last.conclusion === "success";
  const isCancelled = last?.status === "completed" && last.conclusion === "cancelled";
  const isSkipped = last?.status === "completed" && last.conclusion === "skipped";
  const isRunning = !!last && last.status !== "completed";

  const badgeClass = isFailed ? "bad" : isSuccess ? "ok" : isRunning ? "pending" : "";
  const runLabel = !last
    ? t("overview.never")
    : isSuccess
      ? t("run.success")
      : isFailed
        ? t("run.failure")
        : isCancelled
          ? t("run.cancelled")
          : isSkipped
            ? t("run.skipped")
            : isRunning
              ? t("run.running")
              : t("run.failure");

  const time = last ? formatRunTime(last.updatedAt) : { short: "", full: "" };
  const profile = state?.profile;
  const refreshingSite = app.busy === "refresh";
  const refreshSiteView = () => {
    setPreviewNonce((nonce) => nonce + 1);
    if (app.remoteReady && !refreshingSite) void app.refresh();
  };

  return (
    <div className="studio">
      <div>
        <p className="eyebrow">{t("overview.eyebrow")}</p>
        <h1 data-tour="overview-heading">{profile?.name || site.url.replace("https://", "")}</h1>
        <p className="lede">{profile?.tagline || t("overview.tip")}</p>
        {showOnboarding && (
          <section className="onboarding-card" aria-labelledby="onboarding-title">
            <h2 id="onboarding-title">{t("tour.nextCardTitle")}</h2>
            <p className="hint">{t("tour.nextCardNote")}</p>
            <div className="onboarding-actions">
              <a className="btn btn-primary btn-sm" href="#/posts/new">{t("tour.nextCardWrite")}</a>
              {onStartTour && (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  disabled={tourBlockedReason !== null}
                  title={tourBlockedReason ?? t("tour.helpTitle")}
                  aria-label={tourBlockedReason ? `${tourButtonLabel} · ${tourBlockedReason}` : undefined}
                  onClick={(event) => onStartTour(event.currentTarget, {
                    kind: tourProgress && !tourProgress.completed ? "resume" : "fresh",
                  })}
                >
                  {tourButtonLabel}
                </button>
              )}
              <button type="button" className="btn btn--ghost btn--sm" onClick={dismissGuide}>
                {t("tour.dismissCard")}
              </button>
            </div>
            {onStartTour && tourBlockedReason && (
              <p className="hint" role="status">{tourBlockedReason}</p>
            )}
          </section>
        )}

        <figure className="browser" data-tour="overview-preview">
          <div className="browser__bar">
            <span className="dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="mono muted">{site.url.replace("https://", "")}</span>
            <span className="grow" />
            <button
              type="button"
              className="browser__refresh small muted"
              onClick={refreshSiteView}
              disabled={refreshingSite}
              title={t("overview.refreshHint")}
            >
              {refreshingSite ? t("overview.refreshing") : t("overview.refresh")}
            </button>
            <a className="small muted" href={site.url} target="_blank" rel="noreferrer" data-tour="open-site">
              {t("overview.openSite")} ↗
            </a>
          </div>
          <PreviewFrame url={previewSrc(site.url, previewNonce)} title={t("overview.preview")} />
        </figure>

        <Suspense fallback={<ActivitySkeleton />}>
          <ActivityHeatmap app={app} />
        </Suspense>
      </div>

      <aside className="inspect" aria-label={t("overview.inspect")} data-tour="overview-inspect">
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

        <section className="publish-section" data-section="publish" data-tour="publish-status">
          <p className="label">{t("overview.last")}</p>
          <div className="publish-head">
            <span className={`badge ${badgeClass}`.trim()}>
              <span className="dot" aria-hidden="true" />
              {runLabel}
            </span>
            {time.short && (
              <span className="publish-time small muted" title={time.full}>
                {time.short}
              </span>
            )}
          </div>
          {last && (
            <RunSteps
              key={last.id}
              run={last}
              jobs={jobs}
              jobsLoaded={jobsLoaded}
              postCount={state?.posts.length ?? 0}
              report={isFailed && site ? <ReportIssue app={app} site={site} run={last} jobs={jobs} compact /> : null}
            />
          )}
          {isFailed && last && <PublishRecovery app={app} run={last} jobs={jobs} />}
          {isSuccess && last && (
            <div className="publish-done" data-published-summary>
              <p className="publish-done__title">{t("overview.published")}</p>
              <p className="publish-done__time small muted">{t("overview.publishedAt", { time: time.full || time.short })}</p>
              <p className="hint publish-done__hint">{t("overview.doneHint")}</p>
              <div className="publish-done__actions">
                <a className="btn btn--primary btn--sm" href={site.url} target="_blank" rel="noreferrer">
                  {t("overview.openSite")} ↗
                </a>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={refreshSiteView}
                  disabled={refreshingSite}
                  title={t("overview.refreshHint")}
                >
                  {refreshingSite ? t("overview.refreshing") : t("overview.refresh")}
                </button>
                <InstallAppButton compact />
              </div>
            </div>
          )}
        </section>

        <AgentConnectSection site={site} />

        <section data-section="visits">
          <p className="label">{t("analytics.title")}</p>
          {statsState === "loading" ? (
            <p className="small muted" role="status" style={{ margin: 0 }}>{t("common.loading")}</p>
          ) : statsState === "error" ? (
            <p className="small error-text" role="alert" style={{ margin: 0 }}>
              {t("analytics.loadFailed")}{" "}
              <a href="#/site">{t("analytics.configure")}</a>
            </p>
          ) : stats && stats.total > 0 ? (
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
              {dashboardUrl(analyticsCode) && (
                <p className="small muted" style={{ margin: 0 }}>
                  <a href={dashboardUrl(analyticsCode)} target="_blank" rel="noopener noreferrer">
                    {t("analytics.open")} ↗
                  </a>
                </p>
              )}
            </>
          ) : (
            <p className="small muted" style={{ margin: 0 }}>
              {stats ? t("analytics.noVisits") : t("analytics.empty")}{" "}
              <a href="#/site">{t("analytics.configure")}</a>
            </p>
          )}
        </section>

        <section data-section="posts">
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
          <a className="btn btn--primary" style={{ width: "100%" }} href="#/posts/new">
            {t("posts.new")}
          </a>
        </section>
      </aside>
    </div>
  );
}

/**
 * 用 1280px 的 iframe 渲染桌面版，再按容器宽度等比缩放，避免预览被挤成手机版。
 * 容器高度由 CSS aspect-ratio 固定为 1280:760，不随窗口高度裁剪底部内容。
 */
function PreviewFrame({ url, title }: { url: string; title: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.66);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / 1280);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="browser__view" ref={ref}>
      <iframe
        src={url}
        title={title}
        loading="lazy"
        referrerPolicy="no-referrer"
        style={{ width: 1280, height: 760, transform: `scale(${scale})` }}
      />
    </div>
  );
}
