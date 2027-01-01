import { t } from "../lib/i18n";
import { isVerifiedBrowser } from "../lib/browser-support";
import { isDesktopApp } from "../lib/desktop";

function currentBrowserVerified(): boolean {
  if (isDesktopApp()) return true;
  if (typeof navigator === "undefined") return true;
  return isVerifiedBrowser(navigator.userAgent ?? "", navigator.platform ?? "", navigator.maxTouchPoints ?? 0);
}

/** 登录 / 建站前的非阻塞兼容提示：仅桌面 Chrome / Edge 已验证，其它浏览器仍可继续。 */
export function BrowserSupportNotice() {
  if (currentBrowserVerified()) return null;
  return (
    <div className="browser-notice" role="note" aria-label={t("browser.noticeLabel")}>
      <span className="browser-notice__icon" aria-hidden="true">!</span>
      <p className="browser-notice__text">{t("browser.noticeBody")}</p>
    </div>
  );
}
