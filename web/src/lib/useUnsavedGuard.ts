import { useEffect, useRef } from "react";
import { unsavedGuard, type SaveResult } from "./unsaved-guard";
import { t } from "./i18n";

/**
 * 关标签/刷新前给浏览器原生确认提醒；浏览器不允许自定义这一时刻的 UI。
 * 站内路由导航由 UnsavedChangesDialog 接管。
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

interface AllowedHash {
  from: string;
  to: string;
}

interface AllowedTraversal {
  to: string;
  delta: number;
}

const NAV_INDEX_KEY = "__colophonGuardIndex";
let lastHash = typeof location !== "undefined" ? normalizeHash(location.hash) : "#/";
let allowedHash: AllowedHash | null = null;
let allowedTraversal: AllowedTraversal | null = null;
let restoringHash: string | null = null;
let pendingHistoryDelta: number | null = null;
let trackedIndex = 0;
let installed = false;

function normalizeHash(hash: string): string {
  if (!hash || hash === "#") return "#/";
  return hash.startsWith("#") ? hash : `#${hash}`;
}

function currentHash(): string {
  return normalizeHash(typeof location === "undefined" ? "" : location.hash);
}

function readNavIndex(): number | null {
  try {
    const state = typeof history === "undefined" ? null : history.state;
    if (!state || typeof state !== "object" || Array.isArray(state)) return null;
    const value = (state as Record<string, unknown>)[NAV_INDEX_KEY];
    return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
  } catch {
    return null;
  }
}

function stampNavIndex(index: number): void {
  if (typeof history === "undefined") return;
  try {
    const state = history.state;
    const base = state && typeof state === "object" && !Array.isArray(state)
      ? state as Record<string, unknown>
      : {};
    history.replaceState({ ...base, [NAV_INDEX_KEY]: index }, "");
  } catch {
    // 浏览器禁用 history 时退回普通 hash 导航。
  }
}

/** 保存成功后同步解除守卫，避免紧接着的 go() 被自己的未保存提示拦截。 */
export function dismissUnsavedGuard(): void {
  unsavedGuard.dismiss();
}

/**
 * 对话框确认后真正落 hash。调用前路由仍停在原地址；
 * 设置 allowedHash 让 hashchange 监听放行这一次。
 */
export function completeUnsavedNavigation(target: string): void {
  if (typeof location === "undefined") return;
  const from = currentHash();
  const to = normalizeHash(target);
  const historyDelta = pendingHistoryDelta;
  pendingHistoryDelta = null;
  installGlobalGuard();
  if (historyDelta !== null && historyDelta !== 0) {
    // 浏览器前进/后退触发的确认：确认后沿原历史条目走，不重新压栈。
    allowedTraversal = { to, delta: historyDelta };
    window.history.go(historyDelta);
    return;
  }
  if (to === from) return;
  allowedHash = { from, to };
  lastHash = from;
  location.hash = to;
}

/** 通过代码切换站内 hash 路由；有未保存修改时打开应用内确认框并返回 false。 */
export function navigateHash(hash: string): boolean {
  if (typeof location === "undefined") return false;
  installGlobalGuard();
  const target = normalizeHash(hash);
  const from = currentHash();
  if (target === from) return true;
  if (unsavedGuard.isBlocking) {
    const decision = unsavedGuard.requestLeave(from, target);
    if (decision === "ask") pendingHistoryDelta = null;
    return false;
  }
  allowedHash = { from, to: target };
  lastHash = from;
  location.hash = target;
  return true;
}

function installGlobalGuard(): void {
  if (installed || typeof window === "undefined" || typeof document === "undefined") return;
  installed = true;
  lastHash = currentHash();
  const existingIndex = readNavIndex();
  if (existingIndex === null) {
    trackedIndex = 0;
    stampNavIndex(trackedIndex);
  } else {
    trackedIndex = existingIndex;
  }

  document.addEventListener(
    "click",
    (event) => {
      if (!unsavedGuard.isBlocking || event.defaultPrevented) return;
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
      const decision = unsavedGuard.requestLeave(from, nextHash);
      if (decision === "ask") pendingHistoryDelta = null;
    },
    true,
  );

  window.addEventListener(
    "hashchange",
    (event) => {
      const next = currentHash();
      if (allowedTraversal) {
        const traversal = allowedTraversal;
        allowedTraversal = null;
        if (traversal.to === next) {
          const incoming = readNavIndex();
          trackedIndex = incoming ?? trackedIndex + traversal.delta;
          if (incoming === null) stampNavIndex(trackedIndex);
          lastHash = next;
          // 放行给路由监听器，真正切换到目标页面。
          return;
        }
      }
      if (restoringHash !== null) {
        const restoreTarget = restoringHash;
        restoringHash = null;
        if (restoreTarget === next) {
          lastHash = next;
          return;
        }
      }
      const allowed = allowedHash;
      allowedHash = null;
      if (allowed && allowed.to === next && allowed.from === lastHash) {
        trackedIndex += 1;
        stampNavIndex(trackedIndex);
        lastHash = next;
        return;
      }
      const incomingIndex = readNavIndex();
      if (!unsavedGuard.isBlocking) {
        if (incomingIndex !== null && incomingIndex !== trackedIndex) {
          trackedIndex = incomingIndex;
        } else {
          trackedIndex += 1;
          stampNavIndex(trackedIndex);
        }
        lastHash = next;
        return;
      }
      // 浏览器前进/后退或其他代码改 hash：立即恢复到原历史条目并弹应用内确认框。
      // 用 history.go/back 恢复而不是 replaceState 覆盖，取消/确认后历史栈保持干净。
      const previous = lastHash;
      event.stopImmediatePropagation();
      event.preventDefault();
      let delta: number | null = null;
      if (incomingIndex !== null && incomingIndex !== trackedIndex) {
        delta = incomingIndex - trackedIndex;
        restoringHash = previous;
        window.history.go(-delta);
      } else {
        restoringHash = previous;
        window.history.back();
      }
      const decision = unsavedGuard.requestLeave(previous, next);
      if (decision === "ask") pendingHistoryDelta = delta;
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
 * - 点击站内 `#/...` 链接、navigateHash()、浏览器前进/后退打开应用内对话框
 * - 保存并离开调用 save()；只有返回 true 才继续导航
 */
export function useUnsavedGuard(
  dirty: boolean,
  save?: () => SaveResult,
  message?: string,
): void {
  installGlobalGuard();
  const ownerRef = useRef<symbol | null>(null);
  if (ownerRef.current === null) ownerRef.current = Symbol("unsaved-guard");
  const owner = ownerRef.current;
  const saveRef = useRef(save);
  saveRef.current = save;
  const text = message ?? t("guard.unsaved");

  useBeforeUnload(dirty);

  useEffect(() => {
    unsavedGuard.setActive(owner, dirty, text, () => (saveRef.current ? saveRef.current() : false));
  }, [dirty, text, owner]);

  useEffect(() => {
    return () => unsavedGuard.clearOwner(owner);
  }, [owner]);
}
