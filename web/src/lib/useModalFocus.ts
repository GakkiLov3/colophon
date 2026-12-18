import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

/**
 * 共享对话框焦点管理：
 * - 打开时记住触发元素并把焦点移入（优先 [data-autofocus]，否则第一个可交互控件）
 * - Tab / Shift+Tab 始终圈闭在对话框内
 * - 背景获得焦点时拉回，Escape 调 onClose
 * - 关闭时把焦点还给触发元素
 */
let openModalCount = 0;

function syncBackgroundInert(): void {
  if (typeof document === "undefined") return;
  const root = document.getElementById("root");
  if (!root) return;
  if (openModalCount > 0) (root as HTMLElement & { inert?: boolean }).inert = true;
  else (root as HTMLElement & { inert?: boolean }).inert = false;
}

export function useModalFocus(open: boolean, onClose: () => void): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const node = ref.current;
    if (!node) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    openModalCount += 1;
    syncBackgroundInert();

    const focusables = (): HTMLElement[] => {
      if (!node) return [];
      const all = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)];
      return all.filter((el) => !el.hasAttribute("disabled") && el.getAttribute("aria-hidden") !== "true");
    };

    const initial =
      node.querySelector<HTMLElement>("[data-autofocus]") ?? focusables()[0] ?? node;
    initial.focus();

    const redirectFocus = (event: FocusEvent) => {
      if (!node) return;
      const target = event.target;
      if (target instanceof Node && target !== node && node.contains(target)) return;
      (focusables()[0] ?? node).focus();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (!node) return;
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) {
        event.preventDefault();
        node.focus();
        return;
      }
      const active = document.activeElement;
      const outside = active === node || !(active instanceof Node) || !node.contains(active);
      if (event.shiftKey && (active === list[0] || outside)) {
        event.preventDefault();
        list[list.length - 1]!.focus();
      } else if (!event.shiftKey && (active === list[list.length - 1] || outside)) {
        event.preventDefault();
        list[0]!.focus();
      }
    };

    document.addEventListener("focusin", redirectFocus);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("focusin", redirectFocus);
      document.removeEventListener("keydown", onKeyDown, true);
      openModalCount = Math.max(0, openModalCount - 1);
      syncBackgroundInert();
      if (previous && previous.isConnected && openModalCount === 0) previous.focus();
    };
  }, [open]);

  return ref;
}
