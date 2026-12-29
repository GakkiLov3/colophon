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
const modalStack: symbol[] = [];

function isTopModal(id: symbol): boolean {
  return modalStack[modalStack.length - 1] === id;
}

function syncBackgroundInert(): void {
  if (typeof document === "undefined") return;
  const root = document.getElementById("root");
  if (!root) return;
  if (modalStack.length > 0) (root as HTMLElement & { inert?: boolean }).inert = true;
  else (root as HTMLElement & { inert?: boolean }).inert = false;
}


/** 给内联（非 portal）弹窗加背景 inert：只让弹窗所在祖先链之外的兄弟节点不可交互。 */
export function lockModalBackground(node: HTMLElement | null): () => void {
  if (typeof document === "undefined" || !node) return () => {};
  const chain = new Set<HTMLElement>();
  chain.add(node);
  const ancestors: HTMLElement[] = [];
  for (let current = node.parentElement; current; current = current.parentElement) {
    chain.add(current);
    ancestors.push(current);
    if (current === document.body) break;
  }
  const changes: { el: HTMLElement; inert: boolean }[] = [];
  for (const ancestor of ancestors) {
    for (const child of Array.from(ancestor.children)) {
      if (!(child instanceof HTMLElement) || chain.has(child)) continue;
      const el = child as HTMLElement & { inert?: boolean };
      const previous = el.inert ?? false;
      el.inert = true;
      changes.push({ el: child, inert: previous });
    }
  }
  return () => {
    for (const change of changes) {
      (change.el as HTMLElement & { inert?: boolean }).inert = change.inert;
    }
  };
}

export function useModalFocus(open: boolean, onClose: () => void): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const node = ref.current;
    if (!node) return;
    const stackId = Symbol("modal");
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalStack.push(stackId);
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
      if (!node || !isTopModal(stackId)) return;
      const target = event.target;
      if (target instanceof Node && target !== node && node.contains(target)) return;
      (focusables()[0] ?? node).focus();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (!node || !isTopModal(stackId)) return;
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
      const wasTop = isTopModal(stackId);
      const index = modalStack.indexOf(stackId);
      if (index !== -1) modalStack.splice(index, 1);
      syncBackgroundInert();
      if (!wasTop || !previous || !previous.isConnected) return;
      if (modalStack.length === 0) {
        previous.focus();
      } else if (!previous.closest("[inert]")) {
        // 只关闭上层弹窗（如待保存守卫）时，焦点交还给下层弹窗中的触发元素。
        previous.focus();
      }
    };
  }, [open]);

  return ref;
}
