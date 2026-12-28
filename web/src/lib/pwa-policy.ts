/** PWA 安装、离线能力的纯逻辑：不读取 DOM，便于 node --test 直接覆盖。 */

export type DesktopBrowser = "chromium" | "safari" | "firefox" | "other";
export type InstallMode = "prompt" | "guide" | "installed" | "hidden";

export type OfflineAction =
  | "publish"
  | "mergePublish"
  | "switchTheme"
  | "delete"
  | "upload"
  | "refresh"
  | "switchSite"
  | "createSite"
  | "rollback"
  | "saveOptions"
  | "editDraft"
  | "discardDraft";

export const OFFLINE_BLOCKED_ACTIONS: ReadonlySet<OfflineAction> = new Set<OfflineAction>([
  "publish",
  "mergePublish",
  "switchTheme",
  "delete",
  "upload",
  "refresh",
  "switchSite",
  "createSite",
  "rollback",
  "saveOptions",
]);

/** 离线时只允许本地暂存与编辑，所有真实 GitHub 读写必须拦截。 */
export function canRunOffline(action: OfflineAction): boolean {
  return !OFFLINE_BLOCKED_ACTIONS.has(action);
}

export function isBrowserOnline(onlineValue: boolean | undefined): boolean {
  return onlineValue !== false;
}

export function detectDesktopBrowser(userAgent: string, platform = "", maxTouchPoints = 0): DesktopBrowser {
  const ua = String(userAgent || "");
  // 只面向 macOS / Windows 桌面；Android、iPhone/iPad 与 iPadOS 桌面模式一律不显示安装入口。
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return "other";
  const mac = /Mac/i.test(platform || "") || /Macintosh/i.test(ua);
  const win = /Win/i.test(platform || "") || /Windows NT/i.test(ua);
  if (!mac && !win) return "other";
  if (mac && maxTouchPoints > 1) return "other";
  if (/Firefox\//i.test(ua)) return "firefox";
  if (/\bEdg\//i.test(ua) || /\bOPR\//i.test(ua) || /\bChrome\//i.test(ua) || /\bChromium\//i.test(ua)) return "chromium";
  if (/Safari\//i.test(ua) && mac) return "safari";
  return "other";
}

export function isStandaloneDisplay(displayModeStandalone: boolean, navigatorStandalone: unknown): boolean {
  return displayModeStandalone === true || navigatorStandalone === true;
}

export function detectInstallMode(input: {
  browser: DesktopBrowser;
  standalone: boolean;
  hasPrompt: boolean;
}): InstallMode {
  if (input.standalone) return "installed";
  if (input.browser === "chromium" && input.hasPrompt) return "prompt";
  // 1.0 仅验证桌面 Chrome / Edge；Safari 未验证，不展示安装引导，避免把未验证路径当支持。
  return "hidden";
}
