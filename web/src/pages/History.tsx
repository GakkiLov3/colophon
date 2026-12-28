import { useEffect, useId, useRef, useState } from "react";
import { requiresTypedRollbackConfirm, type PublishEntry, type RollbackPlan } from "@colophon/core";
import { getLocale, t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { lockModalBackground } from "../lib/useModalFocus";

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
  const [checked, setChecked] = useState(false);
  const [typed, setTyped] = useState("");
  const [working, setWorking] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [notice, setNotice] = useState<RollbackNotice | null>(null);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const planReqId = useRef(0);
  const workingRef = useRef(false);
  const composingRef = useRef(false);
  const titleId = useId();
  const confirmInputId = useId();

  workingRef.current = working;

  const deleteWord = t("history.deleteWord");

  // 切换界面语言时清空已输入的旧语言确认词
  useEffect(() => {
    setTyped("");
  }, [deleteWord]);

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
    setChecked(false);
    setTyped("");
    setRunError(null);
    composingRef.current = false;
    setPlan({ entry, files: outcome.plan });
  };

  // 仅在弹窗打开时做一次初始聚焦与键盘陷阱绑定
  useEffect(() => {
    if (!plan) return;
    const node = dialog.current;
    const unlockBackground = lockModalBackground(node);
    const focusables = () =>
      [
        ...(node?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
        ) ?? []),
      ];
    (focusables()[0] ?? node)?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // 中文输入法候选态或正在执行回退时，不关闭弹窗
        if (event.isComposing || event.keyCode === 229 || composingRef.current || workingRef.current) return;
        setPlan(null);
        setRunError(null);
        restoreFocus();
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
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocusIn);
      unlockBackground();
    };
  }, [plan]);

  // 进入执行态时把焦点留在弹窗容器上，避免按钮禁用后焦点掉回背景
  useEffect(() => {
    if (plan && working) dialog.current?.focus();
  }, [plan, working]);

  const closePlan = () => {
    if (workingRef.current) return;
    composingRef.current = false;
    setPlan(null);
    setRunError(null);
    restoreFocus();
  };

  const needsTyped = plan ? requiresTypedRollbackConfirm(plan.files) : false;
  const noChanges = plan
    ? plan.files.restore.length === 0 && plan.files.overwrite.length === 0 && plan.files.remove.length === 0
    : false;
  const canConfirm = !noChanges && (needsTyped ? typed.trim() === deleteWord : checked);

  const run = async () => {
    if (!plan || !canConfirm || workingRef.current) return;
    workingRef.current = true;
    setWorking(true);
    setRunError(null);
    const outcome = await app.rollback(plan.entry.sha, plan.files.baseSha);
    workingRef.current = false;
    setWorking(false);
    if (outcome.ok) {
      setPlan(null);
      const prevShort = outcome.previousSha?.slice(0, 7) ?? plan.files.baseSha.slice(0, 7);
      const kind: RollbackNotice["outcome"] =
        outcome.stage === "failed" || outcome.stage === "cancelled"
          ? "failed"
          : outcome.warning || outcome.stage !== "done"
            ? "warn"
            : "ok";
      setNotice({ sha: prevShort, outcome: kind });
      requestAnimationFrame(() => noticeRef.current?.focus());
    } else {
      setRunError(outcome.error ?? t("history.planFailed"));
    }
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
                    disabled={planning || working || app.busy !== "" || !app.remoteReady}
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
        <div className="modal-backdrop">
          <div
            className="modal"
            style={{ maxWidth: 620 }}
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
          >
            <h2 id={titleId} style={{ marginTop: 0 }}>{t("history.confirmTitle")}</h2>
            <p className="hint" style={{ margin: 0 }}>
              <span className="mono">{plan.entry.short}</span>
              {plan.entry.date ? ` · ${formatHistoryDate(plan.entry.date)}` : ""}
            </p>

            {noChanges ? (
              <p className="hint">{t("history.noChanges")}</p>
            ) : (
              <>
                {app.pending.length > 0 && (
                  <div className="banner warn" role="alert">
                    {t("history.pendingWarn", { n: app.pending.length })}
                  </div>
                )}

                {plan.files.removesNotes && (
                  <div className="banner warn" role="alert">
                    {t("history.removesNotesWarn")}
                  </div>
                )}

                {plan.files.restore.length > 0 && (
                  <div className="rollback-group" data-group="restore">
                    <div className="field-label">
                      {plan.files.restore.length === 1
                        ? t("history.willRestoreOnlyOne")
                        : t("history.willRestoreOnly", { n: plan.files.restore.length })}
                    </div>
                    <ul className="file-list" tabIndex={0} aria-label={t("history.fileList")}>
                      {plan.files.restore.map((item) => (
                        <li key={item.path} className="mono small">{item.path}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {plan.files.overwrite.length > 0 && (
                  <div className="rollback-group" data-group="overwrite">
                    <div className="field-label">
                      {plan.files.overwrite.length === 1
                        ? t("history.willOverwriteOne")
                        : t("history.willOverwrite", { n: plan.files.overwrite.length })}
                    </div>
                    <ul className="file-list" tabIndex={0} aria-label={t("history.fileList")}>
                      {plan.files.overwrite.map((item) => (
                        <li key={item.path} className="mono small">{item.path}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {plan.files.remove.length > 0 && (
                  <div className="rollback-group is-danger" data-group="remove">
                    <div className="field-label danger">
                      {plan.files.remove.length === 1
                        ? t("history.willDeleteOne")
                        : t("history.willDelete", { n: plan.files.remove.length })}
                    </div>
                    <ul className="file-list" tabIndex={0} aria-label={t("history.fileList")}>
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
                    <label htmlFor={confirmInputId} className="danger">
                      {plan.files.remove.length === 1
                        ? t("history.typeConfirmLabelOne", { word: deleteWord })
                        : t("history.typeConfirmLabel", { n: plan.files.remove.length, word: deleteWord })}
                    </label>
                    <input name="history-field-0"
                      id={confirmInputId}
                      type="text"
                      className="input"
                      value={typed}
                      disabled={working}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={t("history.typeConfirmPlaceholder", { word: deleteWord })}
                      onCompositionStart={() => {
                        composingRef.current = true;
                      }}
                      onCompositionEnd={() => {
                        composingRef.current = false;
                      }}
                      onChange={(event) => setTyped(event.target.value)}
                    />
                  </div>
                ) : (
                  <label className="row" style={{ gap: 8, alignItems: "flex-start" }}>
                    <input autoComplete="off" name="history-field-1"
                      type="checkbox"
                      checked={checked}
                      disabled={working}
                      onChange={(event) => setChecked(event.target.checked)}
                    />
                    <span className="small">
                      {plan.files.remove.length > 0
                        ? plan.files.remove.length === 1
                          ? t("history.confirmCheckDeleteOne")
                          : t("history.confirmCheckDelete", { n: plan.files.remove.length })
                        : plan.files.overwrite.length > 0
                          ? t("history.confirmCheckOverwrite")
                          : t("history.confirmCheckRestore")}
                    </span>
                  </label>
                )}
              </>
            )}

            <div className="row row--between" style={{ marginTop: 6 }}>
              <button type="button" className="btn btn--secondary btn--sm" onClick={closePlan} disabled={working}>
                {noChanges ? t("common.close") : t("common.cancel")}
              </button>
              {!noChanges && (
                <button
                  type="button"
                  className={`btn btn--sm ${needsTyped ? "btn-danger-solid" : "btn--primary"}`}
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
