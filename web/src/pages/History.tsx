import { useEffect, useRef, useState } from "react";
import type { PublishEntry, RollbackPlan } from "@colophon/core";
import { getLocale, t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { RollbackConfirmDialog, type RollbackSuccess } from "../components/RollbackConfirmDialog";

function formatHistoryDate(value: string): string {
  const locale = getLocale() === "zh" ? "zh-CN" : "en-US";
  return new Date(value).toLocaleString(locale);
}

const KIND_LABEL: Record<PublishEntry["kind"], string> = {
  publish: "history.kindPublish",
  theme: "history.kindTheme",
  rollback: "history.kindRollback",
  settings: "history.kindSettings",
  other: "history.kindOther",
};

interface RollbackNotice {
  sha: string;
  outcome: "ok" | "failed" | "warn";
}

export function History({ app }: { app: AppApi }) {
  const [plan, setPlan] = useState<{ entry: PublishEntry; files: RollbackPlan } | null>(null);
  const [planningSha, setPlanningSha] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [notice, setNotice] = useState<RollbackNotice | null>(null);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const planReqId = useRef(0);

  useEffect(() => {
    if (app.remoteReady) void app.loadHistory();
  }, [app.loadHistory, app.remoteReady]);

  const restoreFocus = () => {
    requestAnimationFrame(() => {
      if (trigger.current?.isConnected) {
        trigger.current.focus();
      } else {
        headingRef.current?.focus();
      }
    });
  };

  const openPlan = async (entry: PublishEntry) => {
    const reqId = ++planReqId.current;
    setPlanningSha(entry.sha);
    setPlanError(null);
    const outcome = await app.rollbackPlan(entry.sha);
    if (reqId !== planReqId.current) return;
    setPlanningSha(null);
    if (!outcome.plan) {
      setPlanError(outcome.error ?? t("history.planFailed"));
      return;
    }
    setPlan({ entry, files: outcome.plan });
  };

  const closePlan = () => {
    setPlan(null);
    restoreFocus();
  };

  const finishPlan = (baseSha: string, outcome: RollbackSuccess) => {
    const prevShort = outcome.previousSha?.slice(0, 7) ?? baseSha.slice(0, 7);
    const kind: RollbackNotice["outcome"] =
      outcome.stage === "failed" || outcome.stage === "cancelled"
        ? "failed"
        : outcome.warning || outcome.stage !== "done"
          ? "warn"
          : "ok";
    setPlan(null);
    setNotice({ sha: prevShort, outcome: kind });
    requestAnimationFrame(() => noticeRef.current?.focus());
  };

  return (
    <>
      <h1 ref={headingRef} tabIndex={-1}>{t("history.title")}</h1>
      <p className="lede">{t("history.lede")}</p>

      <div role="status" aria-live="polite">
        {notice && (
          <div
            ref={noticeRef}
            tabIndex={-1}
            className={`banner ${notice.outcome === "ok" ? "rollback-success" : "rollback-warn"}`}
            style={{ marginBottom: 16 }}
          >
            <div className="row row--between">
              <span>
                {notice.outcome === "failed"
                  ? t("history.rolledBackBuildFailed", { sha: notice.sha })
                  : notice.outcome === "warn"
                    ? t("history.rolledBackPendingCheck", { sha: notice.sha })
                    : t("history.rolledBack", { sha: notice.sha })}
              </span>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                onClick={() => setNotice(null)}
              >
                {t("common.close")}
              </button>
            </div>
          </div>
        )}
      </div>

      {planError && (
        <div className="banner bad" role="alert" style={{ marginBottom: 16 }}>
          <div className="row row--between">
            <span>{planError}</span>
            <button
              type="button"
              className="btn btn--sm btn--ghost"
              onClick={() => setPlanError(null)}
            >
              {t("common.close")}
            </button>
          </div>
        </div>
      )}

      {app.historyLoading ? (
        <p className="hint" role="status" data-tour="history-list">{t("common.loading")}</p>
      ) : app.historyError && app.remoteReady ? (
        <div className="banner bad" role="alert" data-tour="history-list">
          <div className="row row--between">
            <span className="grow">{t("history.loadFailed")}</span>
            <button type="button" className="btn btn-sm" onClick={() => void app.loadHistory()}>
              {t("common.retry")}
            </button>
          </div>
        </div>
      ) : app.history.length === 0 ? (
        <p className="hint" role={!app.remoteReady ? "status" : undefined} data-tour="history-list">
          {!app.remoteReady
            ? app.online
              ? t("history.loginRequired")
              : t("history.offline")
            : t("history.empty")}
        </p>
      ) : (
        <ul className="history" data-tour="history-list">
          {app.history.map((entry) => {
            const planning = planningSha === entry.sha;
            return (
              <li key={entry.sha} className="history-item">
                <div className="history-main">
                  <div className="row" style={{ gap: 8 }}>
                    <span className="badge">{t(KIND_LABEL[entry.kind] as never)}</span>
                    <span className="mono small">{entry.short}</span>
                    <span className="small muted">
                      {entry.date ? formatHistoryDate(entry.date) : ""}
                    </span>
                  </div>
                  <div className="small" style={{ marginTop: 4 }}>
                    {entry.message.replace(/^colophon:\s*/, "")}
                    {entry.files > 0 && <span className="muted"> · {t("history.files", { n: entry.files })}</span>}
                  </div>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <a className="small muted" href={entry.url} target="_blank" rel="noreferrer">
                    {t("history.diff")} ↗
                  </a>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    aria-label={`${t("history.rollback")} ${entry.short}`}
                    disabled={planning || app.busy !== "" || !app.remoteReady}
                    title={app.remoteBlockedReason ?? undefined}
                    onClick={(event) => {
                      trigger.current = event.currentTarget;
                      void openPlan(entry);
                    }}
                  >
                    {planning ? t("history.planning") : t("history.rollback")}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {plan && (
        <RollbackConfirmDialog
          app={app}
          entry={plan.entry}
          plan={plan.files}
          onClose={closePlan}
          onDone={(outcome) => finishPlan(plan.files.baseSha, outcome)}
        />
      )}
    </>
  );
}
