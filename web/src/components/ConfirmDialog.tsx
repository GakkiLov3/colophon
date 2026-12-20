import { useId } from "react";
import { t } from "../lib/i18n";
import { Modal } from "./Modal";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** 共享应用内确认框，取代浏览器原生 confirm()（可键盘操作、可被读屏识别）。 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const messageId = useId();
  return (
    <Modal
      open={open}
      onClose={onCancel}
      labelledBy={titleId}
      describedBy={messageId}
      className="confirm-modal"
    >
      <h2 id={titleId} style={{ marginTop: 0 }}>{title}</h2>
      <p id={messageId} className="hint" style={{ marginTop: 0 }}>{message}</p>
      <div className="modal-foot">
        <button type="button" className="btn btn--secondary" data-autofocus={danger ? true : undefined} onClick={onCancel}>
          {cancelLabel ?? t("common.cancel")}
        </button>
        <button
          type="button"
          className={`btn ${danger ? "btn-danger-solid" : "btn--primary"}`}
          data-autofocus={danger ? undefined : true}
          onClick={onConfirm}
        >
          {confirmLabel ?? t("common.delete")}
        </button>
      </div>
    </Modal>
  );
}
