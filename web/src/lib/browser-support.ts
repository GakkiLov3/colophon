/** 1.0 只验证桌面 Chrome / Chromium / Edge；其它浏览器给出非阻塞提示。纯逻辑，便于 node --test 覆盖。 */

const MOBILE_OR_TABLET_UA = /Android|iPhone|iPad|iPod|Mobile|Tablet|IEMobile|Opera Mini/i;
const MOBILE_OR_TABLET_PLATFORM = /Android|iPhone|iPad|iPod|Mobile/i;
const CHROMIUM_UA = /\b(?:Chrome|Chromium|HeadlessChrome)\/\d+/i;
const EDGE_UA = /\bEdg(?:A)?\/\d+/i;

export function isVerifiedBrowser(userAgent: string, platform = "", maxTouchPoints = 0): boolean {
  const ua = String(userAgent || "");
  if (!ua.trim()) return false;
  if (MOBILE_OR_TABLET_UA.test(ua)) return false;
  if (MOBILE_OR_TABLET_PLATFORM.test(String(platform || ""))) return false;
  // iPadOS 的“桌面模式”UA 伪装成 Macintosh，只能靠触控点识别；Windows 触屏笔记本仍是桌面 Chrome。
  if ((Number(maxTouchPoints) || 0) > 1 && (/MacIntel/i.test(String(platform || "")) || /Macintosh/i.test(ua))) return false;
  if (/Firefox\/|FxiOS\//i.test(ua)) return false;
  // Opera（OPR/）和旧版 EdgeHTML（Edge/）也带 Chrome/ 兼容标记，但不是已验证的 Chromium 桌面浏览器。
  if (/\b(?:OPR|Edge)\/\d+/i.test(ua)) return false;
  // 桌面 Chrome / Chromium / Edge（含 Linux 桌面 Chrome）；Safari 没有 Chromium 引擎标记。
  return CHROMIUM_UA.test(ua) || EDGE_UA.test(ua);
}
