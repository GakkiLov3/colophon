import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { t } from "../lib/i18n";
import { unsavedGuard } from "../lib/unsaved-guard";
import { completeUnsavedNavigation } from "../lib/useUnsavedGuard";
import { useModalFocus } from "../lib/useModalFocus";
import { decideFocusRestore, selectSavingLockTargets } from "../lib/saving-lock";

/**
 * 保存结束（成功 / 失败 / 冲突）后等界面稳定，把焦点从临时保存遮罩交还给
 * 原触发元素或主内容区；冲突弹窗开着时不抢焦点，关闭后再决定。
 */
function restoreFocusAfterSave(target: HTMLElement | null): void {
  let observer: MutationObserver | null = null;
  let timer: number | null = null;
  const stop = () => {
    observer?.disconnect();
    observer = null;
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
  };
  const attempt = (): boolean => {
    const decision = decideFocusRestore(
      Boolean(document.querySelector(".conflict-modal")),
      !document.activeElement || document.activeElement === document.body,
    );
    if (decision === "wait") return false;
    if (decision === "restore") {
      if (target?.isConnected && !target.closest("[inert]")) target.focus();
      if (!document.activeElement || document.activeElement === document.body) {
        document.querySelector<HTMLElement>("#main-content")?.focus();
      }
    }
    stop();
    return true;
  };
  if (attempt()) return;
  observer = new MutationObserver(() => {
    attempt();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  timer = window.setTimeout(stop, 300_000);
}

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
  const locked = snapshot.locked;
  const canSave = snapshot.canSave && !snapshot.locked;

  // 保存并离开进行中：把工作台背景设为 inert（冲突弹窗保持可交互），
  // 指针与键盘都无法继续修改/操作背景表单；保存结果出来后恢复。
  useEffect(() => {
    if (!snapshot.saving) return;
    const appRoot = document.querySelector<HTMLElement>(".app");
    const locked = appRoot
      ? selectSavingLockTargets(
          [...appRoot.children].filter((node): node is HTMLElement => node instanceof HTMLElement),
        )
      : [];
    const previous = locked.map((node) => node.hasAttribute("inert"));
    const active = document.activeElement;
    const restoreTarget = active instanceof HTMLElement && active !== document.body ? active : null;
    locked.forEach((node) => {
      if (node !== savingRef.current) node.setAttribute("inert", "");
    });
    const dialog = document.querySelector<HTMLElement>(".conflict-modal");
    if (!dialog) savingRef.current?.focus();
    return () => {
      locked.forEach((node, index) => {
        if (!previous[index]) node.removeAttribute("inert");
      });
      restoreFocusAfterSave(restoreTarget);
    };
  }, [snapshot.saving]);

  if (!snapshot.pending) return null;

  const finishLeave = (result: { outcome: string; to?: string; run?: () => void }) => {
    if (result.outcome !== "navigate") return;
    if (result.run) result.run();
    else if (result.to) completeUnsavedNavigation(result.to);
  };

  const discard = () => {
    finishLeave(unsavedGuard.discardAndLeave());
  };

  const saveAndLeave = async () => {
    finishLeave(await unsavedGuard.saveAndLeave());
  };

  if (typeof document === "undefined") return null;

  return (
    <>
      {open && createPortal(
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
              <h2 id="unsaved-dialog-title">{locked ? t("guard.lockedTitle") : t("guard.unsavedTitle")}</h2>
              <p id="unsaved-dialog-desc" className="hint">
                {snapshot.message || t("guard.unsaved")}
              </p>
            </div>
            <div className="modal-foot modal-foot--confirm">
              <button
                type="button"
                className="btn btn-sm btn--ghost"
                data-autofocus
                onClick={() => unsavedGuard.cancel()}
              >
                {locked ? t("guard.stayHere") : canSave ? t("common.cancel") : t("guard.keepChoosing")}
              </button>
              {!locked && (
                <button
                  type="button"
                  className="btn btn-sm btn--secondary"
                  onClick={discard}
                >
                  {canSave ? t("guard.discardLeave") : t("guard.discardThemeLeave")}
                </button>
              )}
              {canSave && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={saveAndLeave}
                >
                  {t("guard.saveLeave")}
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body,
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
