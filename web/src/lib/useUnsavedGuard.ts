import { useEffect, useRef } from "react";
import { unsavedGuard, type SaveResult } from "./unsaved-guard";
import { readGuardIndex, readNavigationApiIndex, withGuardIndex } from "./history-index";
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
    return readGuardIndex(typeof history === "undefined" ? null : history.state);
  } catch {
    return null;
  }
}

/** Navigation API 可用时给出当前文档条目的真实绝对序号（不受历史 state 缺失/清空影响）。 */
function navigationIndex(): number | null {
  if (typeof window === "undefined") return null;
  try {
    return readNavigationApiIndex((window as Window & { navigation?: unknown }).navigation);
  } catch {
    return null;
  }
}

function stampNavIndex(index: number): void {
  if (typeof history === "undefined") return;
  try {
    history.replaceState(withGuardIndex(history.state, index), "");
  } catch {
    // 浏览器禁用 history 时退回普通 hash 导航。
  }
}

/** 在当前条目上写索引，并同步内存序号。 */
function syncIndex(index: number): void {
  trackedIndex = index;
  if (readNavIndex() !== index) stampNavIndex(index);
}

/** 无方向信息的降级恢复：保持当前条目，把 URL/索引写回原路由，避免连续 history.back 离开应用。 */
function restoreHashInPlace(previous: string): void {
  if (typeof history === "undefined" || typeof location === "undefined") return;
  try {
    history.replaceState(
      withGuardIndex(history.state, trackedIndex),
      "",
      `${location.pathname}${location.search}${previous}`,
    );
  } catch {
    // 不能写 state 时至少保持 lastHash，不再触发额外遍历。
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
  const actualIndex = navigationIndex();
  const existingIndex = readNavIndex();
  if (actualIndex !== null) {
    // Navigation API 的条目序号覆盖旧版/被清空 state 的条目缺失索引。
    syncIndex(actualIndex);
  } else if (existingIndex === null) {
    syncIndex(0);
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
      const liveNavIndex = navigationIndex();
      const incomingIndex = liveNavIndex ?? readNavIndex();

      if (allowedTraversal) {
        const traversal = allowedTraversal;
        allowedTraversal = null;
        if (traversal.to === next) {
          const nextIndex = liveNavIndex ?? incomingIndex ?? trackedIndex + traversal.delta;
          syncIndex(nextIndex);
          lastHash = next;
          // 放行给路由监听器，真正切换到目标页面。
          return;
        }
      }
      if (restoringHash !== null) {
        const restoreTarget = restoringHash;
        restoringHash = null;
        if (restoreTarget === next) {
          const restoredIndex = liveNavIndex ?? incomingIndex ?? trackedIndex;
          syncIndex(restoredIndex);
          lastHash = next;
          return;
        }
      }
      const allowed = allowedHash;
      allowedHash = null;
      if (allowed && allowed.to === next && allowed.from === lastHash) {
        syncIndex(liveNavIndex ?? trackedIndex + 1);
        lastHash = next;
        return;
      }
      if (!unsavedGuard.isBlocking) {
        if (incomingIndex !== null) {
          // 同条目 replaceState 后的合成 hashchange（如 resetHashRoute）索引不变；
          // 真实遍历/新 push 则采用浏览器给出的条目序号。
          syncIndex(incomingIndex);
        } else {
          // 无 Navigation API 且条目没有 state：只能按新 push 递增并补齐索引。
          syncIndex(trackedIndex + 1);
        }
        lastHash = next;
        return;
      }

      // 浏览器前进/后退或其他代码改 hash：立即恢复到原历史条目并弹应用内确认框。
      // 使用浏览器条目序号计算 delta，确认后沿原条目 history.go(delta)，取消/确认均不重压历史。
      const previous = lastHash;
      event.stopImmediatePropagation();
      event.preventDefault();
      let delta: number | null = null;
      if (incomingIndex !== null && incomingIndex !== trackedIndex) {
        delta = incomingIndex - trackedIndex;
        restoringHash = previous;
        window.history.go(-delta);
      } else if (incomingIndex !== null) {
        // 同条目被 replaceState 改 URL（而非遍历）：查不到方向 delta，原地恢复原路由。
        restoreHashInPlace(previous);
      } else {
        // 无 Navigation API 且条目缺 state（旧条目或外部 push）：无法知道方向/delta。
        // 原地恢复原 URL/索引，绝不连续 history.back 把用户带离应用；这是旧浏览器降级边界。
        restoreHashInPlace(previous);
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
  locked = false,
): void {
  installGlobalGuard();
  const ownerRef = useRef<symbol | null>(null);
  if (ownerRef.current === null) ownerRef.current = Symbol("unsaved-guard");
  const owner = ownerRef.current;
  const saveRef = useRef(save);
  saveRef.current = save;
  const hasSave = typeof save === "function";
  const text = message ?? t("guard.unsaved");

  useBeforeUnload(dirty);

  useEffect(() => {
    const runner = hasSave ? () => (saveRef.current ? saveRef.current() : false) : null;
    unsavedGuard.setActive(owner, dirty, text, runner, locked);
  }, [dirty, text, owner, hasSave, locked]);

  useEffect(() => {
    return () => unsavedGuard.clearOwner(owner);
  }, [owner]);
}
