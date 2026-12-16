import { useEffect, useRef } from "react";
import { t } from "./i18n";

/**
 * 页面存在未保存表单或未发布草稿时，关标签/刷新前给浏览器原生确认提醒（B39）。
 */
export function useBeforeUnload(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [active]);
}

interface ActiveGuard {
  owner: symbol | null;
  dirty: boolean;
  message: string;
}

interface AllowedHash {
  from: string;
  to: string;
}

const DEFAULT_MESSAGE = "有未保存的修改，确定离开当前页面吗？";

let activeGuard: ActiveGuard = { owner: null, dirty: false, message: "" };
let lastHash = typeof location !== "undefined" ? normalizeHash(location.hash) : "#/";
let allowedHash: AllowedHash | null = null;
let installed = false;

function normalizeHash(hash: string): string {
  if (!hash || hash === "#") return "#/";
  return hash.startsWith("#") ? hash : `#${hash}`;
}

function currentHash(): string {
  return normalizeHash(typeof location === "undefined" ? "" : location.hash);
}

function confirmLeave(): boolean {
  if (!activeGuard.dirty) return true;
  const message = activeGuard.message || DEFAULT_MESSAGE;
  return window.confirm(message);
}

/** 保存成功后同步解除守卫，避免紧接着的 go() 被自己的未保存提示拦截。 */
export function dismissUnsavedGuard(): void {
  activeGuard = { ...activeGuard, dirty: false };
}

/** 通过代码切换站内 hash 路由；有未保存修改时先确认。 */
export function navigateHash(hash: string): boolean {
  if (typeof location === "undefined") return false;
  installGlobalGuard();
  const target = normalizeHash(hash);
  const from = currentHash();
  if (target === from) return true;
  if (!confirmLeave()) return false;
  allowedHash = { from, to: target };
  location.hash = target;
  return true;
}

function installGlobalGuard(): void {
  if (installed || typeof window === "undefined" || typeof document === "undefined") return;
  installed = true;
  lastHash = currentHash();

  document.addEventListener(
    "click",
    (event) => {
      if (!activeGuard.dirty || event.defaultPrevented) return;
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!target) return;
      if (target.target && target.target !== "_self") return;
      if (target.hasAttribute("download")) return;
      const href = target.getAttribute("href") ?? "";
      // 只拦截站内 hash 路由（#/...），页内锚点（#note-…、#main）不拦。
      if (href !== "#" && !href.startsWith("#/")) return;
      const from = currentHash();
      const nextHash = normalizeHash(href);
      if (nextHash === from) return;
      event.preventDefault();
      event.stopPropagation();
      if (!confirmLeave()) return;
      allowedHash = { from, to: nextHash };
      location.hash = nextHash;
    },
    true,
  );

  window.addEventListener(
    "hashchange",
    (event) => {
      const next = currentHash();
      const allowed = allowedHash;
      allowedHash = null;
      if (allowed && allowed.to === next && allowed.from === lastHash) {
        lastHash = next;
        return;
      }
      if (!activeGuard.dirty) {
        lastHash = next;
        return;
      }
      const previous = lastHash;
      if (!confirmLeave()) {
        // 浏览器前进/后退或其他代码直接改 hash：恢复原 URL，并且不让路由状态更新。
        event.stopImmediatePropagation();
        event.preventDefault();
        history.replaceState(null, "", `${location.pathname}${location.search}${previous}`);
        return;
      }
      lastHash = next;
    },
    true,
  );
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  installGlobalGuard();
}

/**
 * 未保存修改守卫：
 * - 关闭/刷新标签页走原生 beforeunload
 * - 点击站内 `#/...` 链接、调用 navigateHash()、浏览器前进/后退都会先确认
 */
export function useUnsavedGuard(dirty: boolean): void {
  installGlobalGuard();
  const ownerRef = useRef<symbol | null>(null);
  if (ownerRef.current === null) ownerRef.current = Symbol("unsaved-guard");
  const owner = ownerRef.current;
  const message = t("guard.unsaved");

  useBeforeUnload(dirty);

  useEffect(() => {
    if (dirty) {
      activeGuard = { owner, dirty: true, message };
    } else if (activeGuard.owner === owner) {
      activeGuard = { owner: null, dirty: false, message: "" };
    }
    return () => {
      if (activeGuard.owner === owner) {
        activeGuard = { owner: null, dirty: false, message: "" };
      }
    };
  }, [dirty, message, owner]);
}
