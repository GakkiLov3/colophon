import { useEffect } from "react";
import { navigateHash } from "./useUnsavedGuard";

const STORAGE_KEY = "colophon.pendingFocus";
const EVENT_NAME = "colophon:focus-field";
const MAX_AGE_MS = 8000;

interface PendingFocus {
  target: string;
  field: string;
  at: number;
}

export interface FocusFieldDetail {
  target: string;
  field: string;
}

function currentRoute(): string {
  return location.hash.replace(/^#\/?/, "").replace(/\/+$/, "");
}

function normalizeTarget(target: string): string {
  return target.replace(/^#\/?/, "").replace(/\/+$/, "");
}

function readPending(): PendingFocus | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingFocus>;
    if (typeof parsed.target !== "string" || typeof parsed.field !== "string") return null;
    const at = typeof parsed.at === "number" ? parsed.at : Date.now();
    if (Date.now() - at > MAX_AGE_MS) return null;
    return { target: normalizeTarget(parsed.target), field: parsed.field, at };
  } catch {
    return null;
  }
}

function clearPending(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // 隐私模式下存不了也不影响跳转
  }
}

function focusElement(el: HTMLElement): void {
  clearPending();
  el.scrollIntoView({ block: "center", behavior: "auto" });
  el.focus({ preventScroll: true });
}

/** 从发布前自检跳去对应页面的字段：先记住目标，再切路由并广播，让已挂载的目标页也能立即聚焦 */
export function goToField(target: string, field: string): void {
  const normalized = normalizeTarget(target);
  const pending: PendingFocus = { target: normalized, field, at: Date.now() };
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
  } catch {
    // 存不了时至少同页跳转还能靠事件工作
  }
  window.dispatchEvent(
    new CustomEvent<FocusFieldDetail>(EVENT_NAME, { detail: { target: normalized, field } }),
  );
  // 自检跳转同样经过未保存守卫，避免有草稿时绕过应用内确认。
  navigateHash(`#/${normalized}`);
}

/** 在页面组件里调用：路由到位并完成渲染后，把焦点放到警告指向的字段 */
export function useFocusField(): void {
  useEffect(() => {
    const pageRoute = currentRoute();
    let timer: number | null = null;
    let attempts = 0;

    const tryFocus = (target: string, field: string, retries: number) => {
      if (target !== currentRoute()) return;
      const el = document.getElementById(field);
      if (el) {
        focusElement(el);
        return;
      }
      if (attempts >= retries) {
        clearPending();
        return;
      }
      attempts += 1;
      timer = window.setTimeout(() => tryFocus(target, field, retries), 50);
    };

    const pending = readPending();
    if (pending && pending.target === pageRoute) {
      timer = window.setTimeout(() => tryFocus(pending.target, pending.field, 20), 0);
    }

    const onFocusEvent = (event: Event) => {
      const detail = (event as CustomEvent<FocusFieldDetail>).detail;
      if (!detail || typeof detail.field !== "string" || typeof detail.target !== "string") return;
      const target = normalizeTarget(detail.target);
      if (target !== currentRoute()) return;
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
      attempts = 0;
      tryFocus(target, detail.field, 10);
    };

    window.addEventListener(EVENT_NAME, onFocusEvent);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener(EVENT_NAME, onFocusEvent);
    };
  }, []);
}


/** 表单保存失败时把焦点和视口移到第一个错误字段，避免只显示底部 banner。 */
export function focusFirstIssue(issues: { level: string; path: string }[]): void {
  const first = issues.find((issue) => issue.level === "error");
  if (!first || typeof document === "undefined") return;
  const key = first.path.includes("#") ? first.path.split("#").pop()! : first.path.split(".").pop()!;
  const ids: Record<string, string> = {
    title: "title",
    slug: "slug",
    published: "date",
    date: "date",
    description: "desc",
    desc: "desc",
    cover: "cover",
    body: "body",
    link: "link",
    order: "order",
    start: "start-month",
    end: "end-month",
    name: "name",
    tagline: "tagline",
    avatar: "avatar",
    bio: "bio",
    email: "email",
  };
  const target = document.getElementById(ids[key] ?? key);
  if (!target) return;
  target.scrollIntoView({ block: "center", behavior: "auto" });
  target.focus({ preventScroll: true });
}
