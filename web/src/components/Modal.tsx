import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { useModalFocus } from "../lib/useModalFocus";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  labelledBy?: string;
  describedBy?: string;
  ariaLabel?: string;
  className?: string;
  backdropClassName?: string;
  dismissable?: boolean;
  children: ReactNode;
}

/** 共享应用内浮动对话框：portal 到 body、统一遮罩与焦点圈闭。 */
export function Modal({
  open,
  onClose,
  labelledBy,
  describedBy,
  ariaLabel,
  className = "",
  backdropClassName = "",
  dismissable = true,
  children,
}: ModalProps) {
  const dialogRef = useModalFocus(open, () => {
    if (dismissable) onClose();
  });

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={`modal-backdrop ${backdropClassName}`.trim()}
      onMouseDown={(event) => {
        if (dismissable && event.target === event.currentTarget) {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className={`modal ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-label={labelledBy ? undefined : ariaLabel}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
