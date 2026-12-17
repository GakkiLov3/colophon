import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { t } from "../lib/i18n";
import { unsavedGuard } from "../lib/unsaved-guard";
import { completeUnsavedNavigation } from "../lib/useUnsavedGuard";
import { useModalFocus } from "../lib/useModalFocus";

/**
 * 站内导航时替代 window.confirm 的应用内确认框。
 * 保存/放弃成功后由守卫状态机返回目标路由，再真正改 hash。
 */
export function UnsavedChangesDialog() {
  const snapshot = useSyncExternalStore(
    unsavedGuard.subscribe,
    unsavedGuard.getSnapshot,
    unsavedGuard.getSnapshot,
  );
  const open = Boolean(snapshot.pending) && !snapshot.saving;
  const dialogRef = useModalFocus(open, () => {
    unsavedGuard.cancel();
  });
  const savingRef = useRef<HTMLDivElement>(null);

  // 保存并离开进行中：把工作台背景设为 inert（冲突弹窗保持可交互），
  // 指针与键盘都无法继续修改/操作背景表单；保存结果出来后恢复。
  useEffect(() => {
    if (!snapshot.saving) return;
    const appRoot = document.querySelector<HTMLElement>(".app");
    const locked = appRoot
      ? [...appRoot.children].filter((node): node is HTMLElement => node instanceof HTMLElement && !node.classList.contains("conflict-backdrop"))
      : [];
    const previous = locked.map((node) => node.hasAttribute("inert"));
    locked.forEach((node) => {
      if (node !== savingRef.current) node.setAttribute("inert", "");
    });
    const dialog = document.querySelector<HTMLElement>(".conflict-modal");
    if (!dialog) savingRef.current?.focus();
    return () => {
      locked.forEach((node, index) => {
        if (!previous[index]) node.removeAttribute("inert");
      });
    };
  }, [snapshot.saving]);

  if (!snapshot.pending) return null;

  const discard = () => {
    const result = unsavedGuard.discardAndLeave();
    if (result.outcome === "navigate") completeUnsavedNavigation(result.to);
  };

  const saveAndLeave = async () => {
    const result = await unsavedGuard.saveAndLeave();
    if (result.outcome === "navigate") completeUnsavedNavigation(result.to);
  };

  return (
    <>
      {open && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              event.preventDefault();
              unsavedGuard.cancel();
            }
          }}
        >
          <div
            ref={dialogRef}
            className="modal modal--confirm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="unsaved-dialog-title"
            aria-describedby="unsaved-dialog-desc"
            tabIndex={-1}
          >
            <div className="modal-symbol" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
                <path d="m13.5 6.5 4 4" />
              </svg>
            </div>
            <div className="modal-copy">
              <h2 id="unsaved-dialog-title">{t("guard.unsavedTitle")}</h2>
              <p id="unsaved-dialog-desc" className="hint">
                {t("guard.unsaved")}
              </p>
            </div>
            <div className="modal-foot modal-foot--confirm">
              <button
                type="button"
                className="btn btn-sm btn--ghost"
                data-autofocus
                onClick={() => unsavedGuard.cancel()}
              >
                {t("common.cancel")}
              </button>
              <button
                type="button"
                className="btn btn-sm btn--secondary"
                onClick={discard}
              >
                {t("guard.discardLeave")}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={saveAndLeave}
              >
                {t("guard.saveLeave")}
              </button>
            </div>
          </div>
        </div>
      )}
      {snapshot.saving && (
        <div className="guard-saving-backdrop">
          <div ref={savingRef} className="guard-saving" role="status" aria-live="polite" tabIndex={-1}>
            {t("guard.saving")}
          </div>
        </div>
      )}
    </>
  );
}
