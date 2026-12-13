import { useEffect, useRef, useState } from "react";
import type { PublishEntry, RollbackPlan } from "@colophon/core";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";

const KIND_LABEL: Record<PublishEntry["kind"], string> = {
  publish: "history.kindPublish",
  theme: "history.kindTheme",
  rollback: "history.kindRollback",
  settings: "history.kindSettings",
  other: "history.kindOther",
};

export function History({ app }: { app: AppApi }) {
  const [plan, setPlan] = useState<{ entry: PublishEntry; files: RollbackPlan } | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [working, setWorking] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    void app.loadHistory();
  }, [app.loadHistory]);

  const openPlan = async (entry: PublishEntry) => {
    const outcome = await app.rollbackPlan(entry.sha);
    if (!outcome.plan) {
      setPlanError(outcome.error ?? t("history.planFailed"));
      return;
    }
    setChecked(false);
    setPlan({ entry, files: outcome.plan });
  };

  // 弹窗打开时把焦点放进去，Esc 关闭
  useEffect(() => {
    if (!plan) return;
    dialog.current?.querySelector<HTMLElement>("button, input")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPlan(null);
        requestAnimationFrame(() => trigger.current?.focus());
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [plan]);

  const closePlan = () => {
    setPlan(null);
    setRunError(null);
    requestAnimationFrame(() => trigger.current?.focus());
  };

  const run = async () => {
    if (!plan) return;
    setWorking(true);
    setRunError(null);
    const outcome = await app.rollback(plan.entry.sha);
    setWorking(false);
    if (outcome.ok) {
      setPlan(null);
    } else {
      setRunError(outcome.error ?? t("history.planFailed"));
    }
  };

  return (
    <>
      <h1>{t("history.title")}</h1>
      <p className="lede">{t("history.lede")}</p>

      {app.history.length === 0 ? (
        <p className="hint">{t("history.empty")}</p>
      ) : (
        <ul className="history">
          {app.history.map((entry) => (
            <li key={entry.sha} className="history-item">
              <div className="history-main">
                <div className="row" style={{ gap: 8 }}>
                  <span className="badge">{t(KIND_LABEL[entry.kind] as never)}</span>
                  <span className="mono small">{entry.short}</span>
                  <span className="small muted">
                    {entry.date ? new Date(entry.date).toLocaleString() : ""}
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
                <button type="button" className="btn btn-sm" onClick={(event) => { trigger.current = event.currentTarget; void openPlan(entry); }}>
                  {t("history.rollback")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {planError && (
        <div className="banner bad" role="alert" style={{ marginTop: 16 }}>
          {planError}
          <button type="button" className="btn btn-sm" style={{ marginLeft: 10 }} onClick={() => setPlanError(null)}>
            {t("common.close")}
          </button>
        </div>
      )}

      {plan && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={t("history.confirmTitle")}>
          <div className="modal" style={{ maxWidth: 620 }} ref={dialog}>
            <h2 style={{ marginTop: 0 }}>{t("history.confirmTitle")}</h2>
            <p className="hint">
              {plan.entry.short} · {plan.entry.date ? new Date(plan.entry.date).toLocaleString() : ""}
            </p>

            {plan.files.write.length > 0 && (
              <div className="field">
                <div className="field-label">{t("history.willRestore", { n: plan.files.write.length })}</div>
                <ul className="file-list">
                  {plan.files.write.map((item) => (
                    <li key={item.path} className="mono small">{item.path}</li>
                  ))}
                </ul>
              </div>
            )}

            {plan.files.remove.length > 0 && (
              <div className="field">
                <div className="field-label danger">{t("history.willDelete", { n: plan.files.remove.length })}</div>
                <ul className="file-list">
                  {plan.files.remove.map((path) => (
                    <li key={path} className="mono small">{path}</li>
                  ))}
                </ul>
              </div>
            )}

            <p className="hint">{t("history.confirmNote")}</p>

            {runError && (
              <div className="banner bad" role="alert" style={{ marginTop: 8 }}>
                {runError}
              </div>
            )}

            <label className="row" style={{ gap: 8, alignItems: "flex-start", marginTop: 8 }}>
              <input
                type="checkbox"
                checked={checked}
                onChange={(event) => setChecked(event.target.checked)}
              />
              <span className="small">{t("history.confirmCheck")}</span>
            </label>

            <div className="row row--between" style={{ marginTop: 16 }}>
              <button type="button" className="btn btn-sm" onClick={closePlan} disabled={working}>
                {t("common.cancel")}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!checked || working || app.busy !== ""}
                onClick={run}
              >
                {working ? t("history.rollingBack") : t("history.confirmGo")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
