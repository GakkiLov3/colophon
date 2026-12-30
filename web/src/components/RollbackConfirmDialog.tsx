import { useEffect, useId, useRef, useState } from "react";
import { requiresTypedRollbackConfirm, type PublishEntry, type RollbackPlan, type RunStage } from "@colophon/core";
import { getLocale, t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { lockModalBackground } from "../lib/useModalFocus";

export interface RollbackSuccess {
  ok: true;
  previousSha?: string;
  commitSha?: string;
  stage?: RunStage;
  warning?: string;
}

interface Props {
  app: AppApi;
  entry: PublishEntry;
  plan: RollbackPlan;
  onClose: () => void;
  onDone: (outcome: RollbackSuccess) => void;
}

function formatDate(value: string): string {
  const locale = getLocale() === "zh" ? "zh-CN" : "en-US";
  return new Date(value).toLocaleString(locale);
}

/**
 * 回退确认弹窗（History 与失败自救共用）：
 * 展示会恢复 / 覆盖 / 删除哪些文件，要求勾选或输入确认词，执行中锁定关闭。
 */
export function RollbackConfirmDialog({ app, entry, plan, onClose, onDone }: Props) {
  const [checked, setChecked] = useState(false);
  const [typed, setTyped] = useState("");
  const [working, setWorking] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const workingRef = useRef(false);
  const composingRef = useRef(false);
  const titleId = useId();
  const confirmInputId = useId();

  workingRef.current = working;
  const deleteWord = t("history.deleteWord");

  useEffect(() => {
    setTyped("");
  }, [deleteWord]);

  useEffect(() => {
    const node = dialog.current;
    const unlockBackground = lockModalBackground(node);
    const focusables = () =>
      [
        ...(node?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
        ) ?? []),
      ];
    // 默认聚焦“取消”，避免回车误触回退；Tab 仍由焦点陷阱接管。
    (cancelRef.current ?? node)?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (event.isComposing || event.keyCode === 229 || composingRef.current || workingRef.current) return;
        onClose();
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
    // 弹窗只在打开期间挂载，关闭由父组件卸载
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (working) dialog.current?.focus();
  }, [working]);

  const needsTyped = requiresTypedRollbackConfirm(plan);
  const noChanges =
    plan.restore.length === 0 &&
    plan.overwrite.length === 0 &&
    plan.remove.length === 0;
  const canConfirm = !noChanges && (needsTyped ? typed.trim() === deleteWord : checked);

  const close = () => {
    if (workingRef.current) return;
    composingRef.current = false;
    onClose();
  };

  const run = async () => {
    if (!canConfirm || workingRef.current) return;
    workingRef.current = true;
    setWorking(true);
    setRunError(null);
    try {
      const outcome = await app.rollback(entry.sha, plan.baseSha);
      if (outcome.ok) {
        onDone({
          ok: true,
          ...(outcome.previousSha ? { previousSha: outcome.previousSha } : {}),
          ...(outcome.commitSha ? { commitSha: outcome.commitSha } : {}),
          ...(outcome.stage ? { stage: outcome.stage } : {}),
          ...(outcome.warning ? { warning: outcome.warning } : {}),
        });
      } else {
        setRunError(outcome.error ?? t("history.planFailed"));
      }
    } catch (error) {
      setRunError(error instanceof Error ? error.message : String(error));
    } finally {
      workingRef.current = false;
      setWorking(false);
    }
  };

  return (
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
          <span className="mono">{entry.short}</span>
          {entry.date ? ` · ${formatDate(entry.date)}` : ""}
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

            {plan.removesNotes && (
              <div className="banner warn" role="alert">
                {t("history.removesNotesWarn")}
              </div>
            )}

            {plan.restore.length > 0 && (
              <div className="rollback-group" data-group="restore">
                <div className="field-label">
                  {plan.restore.length === 1
                    ? t("history.willRestoreOnlyOne")
                    : t("history.willRestoreOnly", { n: plan.restore.length })}
                </div>
                <ul className="file-list" tabIndex={0} aria-label={t("history.fileList")}>
                  {plan.restore.map((item) => (
                    <li key={item.path} className="mono small">{item.path}</li>
                  ))}
                </ul>
              </div>
            )}

            {plan.overwrite.length > 0 && (
              <div className="rollback-group" data-group="overwrite">
                <div className="field-label">
                  {plan.overwrite.length === 1
                    ? t("history.willOverwriteOne")
                    : t("history.willOverwrite", { n: plan.overwrite.length })}
                </div>
                <ul className="file-list" tabIndex={0} aria-label={t("history.fileList")}>
                  {plan.overwrite.map((item) => (
                    <li key={item.path} className="mono small">{item.path}</li>
                  ))}
                </ul>
              </div>
            )}

            {plan.remove.length > 0 && (
              <div className="rollback-group is-danger" data-group="remove">
                <div className="field-label danger">
                  {plan.remove.length === 1
                    ? t("history.willDeleteOne")
                    : t("history.willDelete", { n: plan.remove.length })}
                </div>
                <ul className="file-list" tabIndex={0} aria-label={t("history.fileList")}>
                  {plan.remove.map((path) => (
                    <li key={path} className="mono small">{path}</li>
                  ))}
                </ul>
              </div>
            )}

            {plan.remove.length > 0 && (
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
                  {plan.remove.length === 1
                    ? t("history.typeConfirmLabelOne", { word: deleteWord })
                    : t("history.typeConfirmLabel", { n: plan.remove.length, word: deleteWord })}
                </label>
                <input
                  name="history-field-0"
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
                <input
                  autoComplete="off"
                  name="history-field-1"
                  type="checkbox"
                  checked={checked}
                  disabled={working}
                  onChange={(event) => setChecked(event.target.checked)}
                />
                <span className="small">
                  {plan.remove.length > 0
                    ? plan.remove.length === 1
                      ? t("history.confirmCheckDeleteOne")
                      : t("history.confirmCheckDelete", { n: plan.remove.length })
                    : plan.overwrite.length > 0
                      ? t("history.confirmCheckOverwrite")
                      : t("history.confirmCheckRestore")}
                </span>
              </label>
            )}
          </>
        )}

        <div className="row row--between" style={{ marginTop: 6 }}>
          <button ref={cancelRef} type="button" className="btn btn--secondary btn--sm" onClick={close} disabled={working}>
            {noChanges ? t("common.close") : t("common.cancel")}
          </button>
          {!noChanges && (
            <button
              type="button"
              className="btn btn--sm btn-danger-solid"
              disabled={!canConfirm || working || app.busy !== ""}
              onClick={run}
            >
              {working ? t("history.rollingBack") : t("history.confirmGo")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
