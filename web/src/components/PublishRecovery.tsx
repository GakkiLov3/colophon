import { useEffect, useRef, useState } from "react";
import type { RunInfo, RunJob } from "@colophon/core";
import { t } from "../lib/i18n";
import {
  RECOVERY_UNAVAILABLE_KEYS,
  isStaleRun,
  previousThemeForFailure,
  recoveryErrorKey,
  type RecoveryCandidateState,
} from "../lib/recovery";
import type { AppApi } from "../lib/useApp";
import { failureReasonText } from "./RunSteps";

interface Props {
  app: AppApi;
  run: RunInfo;
  /** 已由父组件取到的 jobs；不传则组件自己拉取（底部发布栏） */
  jobs?: RunJob[];
  compact?: boolean;
  /** Theme 页需要把切回主题纳入自身的切换锁与离开守卫 */
  onSwitchTheme?: (themeId: string) => Promise<boolean | void>;
  themeBusy?: boolean;
  /** Theme 页本地的未保存选项 / 待保存主题选择等守卫原因 */
  themeBackBlocked?: string | null;
}

function anchorOf(run: RunInfo, app: AppApi): string | null {
  return run.sha ?? app.state?.headSha ?? null;
}

/**
 * 失败的发布 / 换主题自救入口：一句人话原因 + 重试构建 + 恢复上一可用版本（或回到上一主题）。
 * 这里只展示按钮，不自动重试、不自动回退；回退仍走带覆盖确认的弹窗。
 */
export function PublishRecovery({ app, run, jobs, compact = false, onSwitchTheme, themeBusy = false, themeBackBlocked = null }: Props) {
  const [fetchedJobs, setFetchedJobs] = useState<{ runId: number; jobs: RunJob[] | null } | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [retryNotice, setRetryNotice] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [themeBackWorking, setThemeBackWorking] = useState(false);
  const restoreTriggerRef = useRef<HTMLButtonElement | null>(null);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    setRetryError(null);
    setRetryNotice(false);
    setRestoreError(null);
  }, [run.id]);

  useEffect(() => {
    if (jobs !== undefined) return;
    if (!app.online || !app.remoteReady) return;
    let alive = true;
    const runId = run.id;
    void app
      .runJobs(runId)
      .then((next) => {
        if (!alive) return;
        setFetchedJobs({ runId, jobs: next });
      })
      .catch(() => {
        if (!alive) return;
        setFetchedJobs({ runId, jobs: null });
      });
    return () => {
      alive = false;
    };
  }, [jobs, app.online, app.remoteReady, app.runJobs, run.id]);

  const effectiveJobs = jobs ?? (fetchedJobs?.runId === run.id ? fetchedJobs.jobs ?? [] : []);
  const reason = failureReasonText(run, effectiveJobs);

  const anchorSha = anchorOf(run, app);
  const rawRecovery = app.recovery;
  const recovery: RecoveryCandidateState | null =
    rawRecovery && rawRecovery.sha === anchorSha ? rawRecovery : null;
  const previousEntry = recovery?.previous ?? null;
  const recoveryLoading = !recovery || recovery.loading;
  const unavailableReason =
    recovery && !recovery.loading && !previousEntry && recovery.unavailable
      ? t(RECOVERY_UNAVAILABLE_KEYS[recovery.unavailable])
      : null;

  const previousTheme = previousThemeForFailure(app.themeSwitch, run, app.site?.manifest.id);
  const stale = isStaleRun(run, app.state?.headSha);
  const retryActive = retrying || app.retryingRunId === run.id;
  const themeBackBusy = themeBackWorking || themeBusy || app.busy === "theme";
  const remoteBlocked = !app.remoteReady;

  const retryDisabled = retryActive || remoteBlocked || app.busy !== "" || stale;
  const retryTitle = remoteBlocked
    ? app.remoteBlockedReason ?? undefined
    : stale
      ? t("recovery.staleHint")
      : app.busy !== ""
        ? t("recovery.busy")
        : undefined;

  const restoreDisabled =
    planning || remoteBlocked || app.busy !== "" || retryActive || !previousEntry || stale;
  const restoreTitle = remoteBlocked
    ? app.remoteBlockedReason ?? undefined
    : stale
      ? t("recovery.staleHint")
      : app.busy !== "" || retryActive
        ? t("recovery.busy")
        : planning
          ? t("recovery.planning")
          : !previousEntry
            ? recoveryLoading
              ? t("recovery.finding")
              : unavailableReason ?? t("recovery.noCandidate")
            : undefined;

  const themeBackBlockedReason = remoteBlocked
    ? app.remoteBlockedReason
    : stale
      ? t("recovery.staleHint")
      : app.busy !== "" || themeBackBusy || retryActive
        ? t("recovery.busy")
        : themeBackBlocked
          ? themeBackBlocked
          : app.pending.length > 0
            ? t("recovery.backThemePending", { n: app.pending.length })
            : null;

  const retry = async () => {
    if (retryDisabled) return;
    setRetrying(true);
    setRetryError(null);
    setRetryNotice(false);
    try {
      const outcome = await app.retryBuild(run.id);
      if (!aliveRef.current) return;
      if (!outcome.ok) {
        setRetryError(outcome.error ?? t(recoveryErrorKey("unknown")));
        return;
      }
      if (!outcome.run) setRetryNotice(true);
    } catch (error) {
      if (!aliveRef.current) return;
      setRetryError(error instanceof Error ? error.message : t(recoveryErrorKey("unknown")));
    } finally {
      if (aliveRef.current) setRetrying(false);
    }
  };

  const openRestore = async () => {
    if (restoreDisabled || !previousEntry) return;
    setPlanning(true);
    setRestoreError(null);
    try {
      const outcome = await app.rollbackPlan(previousEntry.sha);
      if (!aliveRef.current) return;
      if (!outcome.plan) {
        setRestoreError(`${t("recovery.restoreFailed")}${outcome.error ?? t("history.planFailed")}`);
        return;
      }
      // 弹窗由 Layout 常驻挂载：回退开始后进度条出现、失败面板卸载时，确认框与错误提示都不会丢失。
      app.openRollbackPrompt(previousEntry, outcome.plan);
    } catch (error) {
      if (!aliveRef.current) return;
      setRestoreError(
        `${t("recovery.restoreFailed")}${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      if (aliveRef.current) setPlanning(false);
    }
  };

  const backToPreviousTheme = async () => {
    if (!previousTheme || themeBackBlockedReason !== null || themeBackBusy) return;
    setThemeBackWorking(true);
    try {
      if (onSwitchTheme) await onSwitchTheme(previousTheme.themeId);
      else await app.switchTheme(previousTheme.themeId);
    } catch {
      // switchTheme 自己会把错误放到全局 banner；这里不额外崩掉失败面板。
    } finally {
      if (aliveRef.current) setThemeBackWorking(false);
    }
  };

  const showPendingHint = Boolean(retryNotice);
  const showLoadingHint = !stale && !previousTheme && !remoteBlocked && recoveryLoading;
  const showUnavailableHint = !stale && !previousTheme && !remoteBlocked && !recoveryLoading && Boolean(unavailableReason);
  const showBackThemeHint = !stale && Boolean(previousTheme) && !themeBackBlockedReason;
  const showBackThemeBlocked = !stale && Boolean(previousTheme) && Boolean(themeBackBlockedReason);

  return (
    <>
      <div className={compact ? "recovery recovery--compact" : "recovery"} data-recovery>
        <p className="recovery-reason">{reason}</p>
        <div className="recovery-actions">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={retryDisabled}
            title={retryTitle}
            onClick={() => void retry()}
          >
            {retryActive ? t("recovery.retrying") : t("recovery.retry")}
          </button>
          {previousTheme && (
            <button
              type="button"
              className="btn btn--primary btn--sm"
              disabled={themeBackBlockedReason !== null || themeBackBusy}
              title={
                themeBackBlockedReason ??
                t("recovery.backThemeHint", { name: previousTheme.name ?? previousTheme.themeId })
              }
              onClick={() => void backToPreviousTheme()}
            >
              {themeBackWorking ? t("recovery.backThemeWorking") : t("recovery.backTheme")}
            </button>
          )}
          <button
            ref={restoreTriggerRef}
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={restoreDisabled}
            title={restoreTitle}
            onClick={() => void openRestore()}
          >
            {planning ? t("recovery.planning") : t("recovery.restore")}
          </button>
        </div>
        {stale && (
          <p className="hint recovery-hint" role="status">{t("recovery.staleHint")}</p>
        )}
        {showBackThemeHint && (
          <p className="hint recovery-hint">
            {t("recovery.backThemeHint", { name: previousTheme?.name ?? previousTheme?.themeId ?? "" })}
          </p>
        )}
        {showBackThemeBlocked && (
          <p className="hint recovery-hint" role="status">{themeBackBlockedReason}</p>
        )}
        {remoteBlocked && app.remoteBlockedReason && (
          <p className="hint recovery-hint" role="status">{app.remoteBlockedReason}</p>
        )}
        {showLoadingHint && (
          <p className="hint recovery-hint" role="status">{t("recovery.finding")}</p>
        )}
        {showUnavailableHint && (
          <p className="hint recovery-hint" role="status">{unavailableReason}</p>
        )}
        {showPendingHint && (
          <p className="hint recovery-hint" role="status">{t("recovery.retryAccepted")}</p>
        )}
        {retryError && (
          <div className="banner bad recovery-error" role="alert">{retryError}</div>
        )}
        {restoreError && (
          <div className="banner bad recovery-error" role="alert">{restoreError}</div>
        )}
      </div>
    </>
  );
}
