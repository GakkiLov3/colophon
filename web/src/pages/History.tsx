import { useEffect, useId, useRef, useState } from "react";
import { requiresTypedRollbackConfirm, type PublishEntry, type RollbackPlan } from "@colophon/core";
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
  const [planningSha, setPlanningSha] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [typed, setTyped] = useState("");
  const [working, setWorking] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [rolledBackFrom, setRolledBackFrom] = useState<string | null>(null);

  const dialog = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const planReqId = useRef(0);
  const titleId = useId();
  const confirmInputId = useId();

  useEffect(() => {
    void app.loadHistory();
  }, [app.loadHistory]);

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
    setChecked(false);
    setTyped("");
    setRunError(null);
    setPlan({ entry, files: outcome.plan });
  };

  // 弹窗打开时聚焦、捕获 Tab 焦点陷阱、Esc 关闭（执行中禁止关闭）
  useEffect(() => {
    if (!plan) return;
    const node = dialog.current;
    const focusables = () =>
      [...(node?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])') ?? [])];
    focusables()[0]?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !working) {
        setPlan(null);
        setRunError(null);
        requestAnimationFrame(() => trigger.current?.focus());
        return;
      }
      if (event.key === "Tab") {
        const list = focusables();
        if (list.length === 0) return;
        const first = list[0]!;
        const last = list[list.length - 1]!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [plan, working]);

  const closePlan = () => {
    if (working) return;
    setPlan(null);
    setRunError(null);
    requestAnimationFrame(() => trigger.current?.focus());
  };

  const deleteWord = t("history.deleteWord");
  const needsTyped = plan ? requiresTypedRollbackConfirm(plan.files) : false;
  const noChanges = plan
    ? plan.files.restore.length === 0 && plan.files.overwrite.length === 0 && plan.files.remove.length === 0
    : false;
  const canConfirm = !noChanges && (needsTyped ? typed.trim() === deleteWord : checked);

  const run = async () => {
    if (!plan || !canConfirm) return;
    setWorking(true);
    setRunError(null);
    const outcome = await app.rollback(plan.entry.sha);
    setWorking(false);
    if (outcome.ok) {
      setPlan(null);
      if (outcome.previousSha) setRolledBackFrom(outcome.previousSha.slice(0, 7));
      requestAnimationFrame(() => trigger.current?.focus());
    } else {
      setRunError(outcome.error ?? t("history.planFailed"));
    }
  };

  return (
    <>
      <h1>{t("history.title")}</h1>
      <p className="lede">{t("history.lede")}</p>

      {rolledBackFrom && (
        <div className="banner rollback-success" role="status" style={{ marginBottom: 16 }}>
          <div className="row row--between">
            <span>{t("history.rolledBack", { sha: rolledBackFrom })}</span>
            <button
              type="button"
              className="btn btn--sm btn--ghost"
              onClick={() => setRolledBackFrom(null)}
            >
              {t("common.close")}
            </button>
          </div>
        </div>
      )}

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

      {app.history.length === 0 ? (
        <p className="hint">{t("history.empty")}</p>
      ) : (
        <ul className="history">
          {app.history.map((entry) => {
            const planning = planningSha === entry.sha;
            return (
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
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={planning || working || app.busy !== ""}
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
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby={titleId}>
          <div className="modal" style={{ maxWidth: 620 }} ref={dialog}>
            <h2 id={titleId} style={{ marginTop: 0 }}>{t("history.confirmTitle")}</h2>
            <p className="hint" style={{ margin: 0 }}>
              <span className="mono">{plan.entry.short}</span>
              {plan.entry.date ? ` · ${new Date(plan.entry.date).toLocaleString()}` : ""}
            </p>

            {noChanges ? (
              <p className="hint">{t("history.noChanges")}</p>
            ) : (
              <>
                {plan.files.restore.length > 0 && (
                  <div className="rollback-group" data-group="restore">
                    <div className="field-label">{t("history.willRestoreOnly", { n: plan.files.restore.length })}</div>
                    <ul className="file-list">
                      {plan.files.restore.map((item) => (
                        <li key={item.path} className="mono small">{item.path}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {plan.files.overwrite.length > 0 && (
                  <div className="rollback-group" data-group="overwrite">
                    <div className="field-label">{t("history.willOverwrite", { n: plan.files.overwrite.length })}</div>
                    <ul className="file-list">
                      {plan.files.overwrite.map((item) => (
                        <li key={item.path} className="mono small">{item.path}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {plan.files.remove.length > 0 && (
                  <div className="rollback-group is-danger" data-group="remove">
                    <div className="field-label danger">{t("history.willDelete", { n: plan.files.remove.length })}</div>
                    <ul className="file-list">
                      {plan.files.remove.map((path) => (
                        <li key={path} className="mono small">{path}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {plan.files.remove.length > 0 && (
                  <p className="hint" style={{ margin: 0 }}>{t("history.confirmNote")}</p>
                )}

                {runError && (
                  <div className="banner bad" role="alert">
                    {runError}
                  </div>
                )}

                {needsTyped ? (
                  <div className="field rollback-type-confirm">
                    <label htmlFor={confirmInputId} className="danger" style={{ fontSize: 13, fontWeight: 500 }}>
                      {t("history.typeConfirmLabel", { n: plan.files.remove.length, word: deleteWord })}
                    </label>
                    <input
                      id={confirmInputId}
                      type="text"
                      className="input"
                      value={typed}
                      disabled={working}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={t("history.typeConfirmPlaceholder", { word: deleteWord })}
                      onChange={(event) => setTyped(event.target.value)}
                    />
                  </div>
                ) : (
                  <label className="row" style={{ gap: 8, alignItems: "flex-start" }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={working}
                      onChange={(event) => setChecked(event.target.checked)}
                    />
                    <span className="small">
                      {plan.files.remove.length > 0
                        ? t("history.confirmCheckDelete", { n: plan.files.remove.length })
                        : t("history.confirmCheckOverwrite")}
                    </span>
                  </label>
                )}
              </>
            )}

            <div className="row row--between" style={{ marginTop: 6 }}>
              <button type="button" className="btn btn-sm" onClick={closePlan} disabled={working}>
                {t("common.cancel")}
              </button>
              {!noChanges && (
                <button
                  type="button"
                  className={`btn btn-sm ${needsTyped ? "btn-danger-solid" : "btn-primary"}`}
                  disabled={!canConfirm || working || app.busy !== ""}
                  onClick={run}
                >
                  {working ? t("history.rollingBack") : t("history.confirmGo")}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
