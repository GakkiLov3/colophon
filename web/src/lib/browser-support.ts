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
  if ((Number(maxTouchPoints) || 0) > 0) return false;
  if (/Firefox\/|FxiOS\//i.test(ua)) return false;
  // 桌面 Chrome / Chromium / Edge（含 Linux 桌面 Chrome）；Safari 没有 Chromium 引擎标记。
  return CHROMIUM_UA.test(ua) || EDGE_UA.test(ua);
}
