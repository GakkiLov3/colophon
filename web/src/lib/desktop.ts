/**
 * 桌面预览版（Tauri v2）运行时桥接。
 *
 * 通过 Tauri v2 的 `withGlobalTauri` 注入全局 invoke，不给 `web/` 增加任何 npm 运行时依赖；
 * 普通浏览器与桌面 PWA 中本模块全部自动退化为无操作，不影响网页版构建与行为。
 */

export const CANONICAL_WEB_ORIGIN = "https://colophonapp.pages.dev";

export interface DesktopDeviceCode {
  userCode: string;
  verificationUri: string;
  expiresIn: number;
}

export interface DesktopPollResult {
  token: string;
  persisted: boolean;
}

export type DesktopAuthErrorKey =
  | "login.deviceError.timeout"
  | "login.deviceError.connect"
  | "login.deviceError.network"
  | "login.deviceError.pollNetwork"
  | "login.deviceError.invalidResponse"
  | "login.deviceError.expired"
  | "login.deviceError.denied"
  | "login.exchangeFailed";

/** 将 Rust 端返回的结构化错误码映射为前端 i18n 键；主动取消返回 null。 */
export function desktopAuthErrorKey(error: unknown): DesktopAuthErrorKey | null {
  const code = (error instanceof Error ? error.message : String(error ?? "")).trim();
  switch (code) {
    case "cancelled":
      return null;
    case "network_timeout":
      return "login.deviceError.timeout";
    case "network_connect":
      return "login.deviceError.connect";
    case "network_error":
      return "login.deviceError.network";
    case "poll_network":
      return "login.deviceError.pollNetwork";
    case "invalid_response":
      return "login.deviceError.invalidResponse";
    case "expired_token":
      return "login.deviceError.expired";
    case "access_denied":
      return "login.deviceError.denied";
    default:
      return "login.exchangeFailed";
  }
}

interface TauriCoreLike {
  invoke?: <T = unknown>(command: string, args?: Record<string, unknown>) => Promise<T>;
}

interface TauriGlobalLike {
  __TAURI__?: {
    core?: TauriCoreLike;
  };
}

function resolveInvoke(win?: TauriGlobalLike | null): TauriCoreLike["invoke"] | null {
  const target = win ?? (typeof window === "undefined" ? null : (window as unknown as TauriGlobalLike));
  const fn = target?.__TAURI__?.core?.invoke;
  return typeof fn === "function" ? fn : null;
}

/** 当前是否运行在 Colophon Tauri 桌面壳内。 */
export function isDesktopApp(win?: TauriGlobalLike | null): boolean {
  return resolveInvoke(win) !== null;
}

/**
 * 编辑租约申领策略：
 * - 浏览器 / PWA 存在多标签页，保持非强制申领以防并发覆盖；
 * - 桌面壳由 Rust 单实例插件保证仅有一个窗口，直接 0 延迟接管 Cmd+Q 退出后可能残留的旧进程租约。
 */
export function leaseClaimOptions(win?: TauriGlobalLike | null): { force: boolean; settleMs?: number } {
  return isDesktopApp(win) ? { force: true, settleMs: 0 } : { force: false };
}

async function invokeDesktop<T>(
  command: string,
  args?: Record<string, unknown>,
  win?: TauriGlobalLike | null,
): Promise<T> {
  const fn = resolveInvoke(win);
  if (!fn) throw new Error("desktop_unavailable");
  return fn<T>(command, args);
}

/**
 * 校验并归整桌面端需要交给系统浏览器打开的外链。
 * 只放行 https / http / mailto，以及站内法律页（/privacy*、/terms* → 生产站完整链接）；
 * 站内 hash 路由、javascript:、file:、data: 等一律返回 null。
 */
export function resolveDesktopExternalUrl(href: string, target?: string | null): string | null {
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;
  if (/^(?:\/privacy(?:\/|$|#|\?)|\/terms(?:\/|$|#|\?))/i.test(trimmed)) {
    return `${CANONICAL_WEB_ORIGIN}${trimmed}`;
  }
  if (/^(?:https?:|mailto:)/i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:") {
        return parsed.toString();
      }
    } catch {
      return null;
    }
  }
  if (target === "_blank") return null;
  return null;
}

export async function desktopOpenExternalUrl(url: string, win?: TauriGlobalLike | null): Promise<void> {
  const safe = resolveDesktopExternalUrl(url, "_blank");
  if (!safe) return;
  await invokeDesktop<void>("open_external_url", { url: safe }, win);
}

export async function desktopGetToken(win?: TauriGlobalLike | null): Promise<string | null> {
  if (!isDesktopApp(win)) return null;
  try {
    const token = await invokeDesktop<string | null>("auth_get_token", undefined, win);
    return typeof token === "string" && token.trim() !== "" ? token.trim() : null;
  } catch {
    return null;
  }
}

export async function desktopClearToken(win?: TauriGlobalLike | null): Promise<void> {
  if (!isDesktopApp(win)) return;
  try {
    await invokeDesktop<void>("auth_clear_token", undefined, win);
  } catch {
    // 忽略钥匙串清理失败，不阻塞本地退出登录。
  }
}

export async function desktopStartDeviceLogin(win?: TauriGlobalLike | null): Promise<DesktopDeviceCode> {
  return invokeDesktop<DesktopDeviceCode>("auth_start_device_flow", undefined, win);
}

export async function desktopPollDeviceLogin(win?: TauriGlobalLike | null): Promise<DesktopPollResult> {
  return invokeDesktop<DesktopPollResult>("auth_poll_device_flow", undefined, win);
}

export async function desktopCancelDeviceLogin(win?: TauriGlobalLike | null): Promise<void> {
  if (!isDesktopApp(win)) return;
  try {
    await invokeDesktop<void>("auth_cancel_device_flow", undefined, win);
  } catch {
    // 忽略取消时的清理错误。
  }
}

let desktopLinksInitialized = false;

/** 在桌面壳内拦截外链与 target="_blank"，统一交给系统默认浏览器打开。 */
export function initDesktopLinks(): void {
  if (desktopLinksInitialized || typeof document === "undefined" || !isDesktopApp()) return;
  desktopLinksInitialized = true;
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    const originNode = event.target as HTMLElement | null;
    const anchor = originNode?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!anchor) return;
    const rawHref = anchor.getAttribute("href") ?? "";
    const target = anchor.getAttribute("target");
    const shouldIntercept = target === "_blank" || /^(?:https?:|mailto:|\/privacy|\/terms)/i.test(rawHref.trim());
    if (!shouldIntercept) return;
    const resolved = resolveDesktopExternalUrl(rawHref, target);
    if (!resolved) return;
    event.preventDefault();
    void desktopOpenExternalUrl(resolved).catch(() => undefined);
  });
}
