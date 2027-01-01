import { useState } from "react";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { OfflineBanner } from "../components/OfflineBanner";

export function Login({ app }: { app: AppApi }) {
  const [copied, setCopied] = useState(false);

  const copyCode = async () => {
    if (!app.desktopAuth?.userCode) return;
    try {
      await navigator.clipboard.writeText(app.desktopAuth.userCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // 剪贴板不可用时用户仍可直接选中验证码复制。
    }
  };

  return (
    <div className="center">
      <div className="card auth-card auth-card--split">
        <img className="auth-art" src="/login.svg" alt="" width="420" height="320" />
        <h1>{t("login.title")}</h1>
        <p>{t("login.lede")}</p>
        <OfflineBanner online={app.online} />
        {app.desktopAuth ? (
          <div className="desktop-auth" role="status" aria-live="polite">
            <p className="desktop-auth__lead">{t("login.devicePrompt")}</p>
            <div className="desktop-auth__code-row">
              <code className="desktop-auth__code">{app.desktopAuth.userCode}</code>
              <button type="button" className="btn btn--secondary btn--sm" onClick={() => void copyCode()}>
                {copied ? t("login.deviceCopied") : t("login.deviceCopy")}
              </button>
            </div>
            <div className="desktop-auth__actions">
              <button type="button" className="btn btn-primary btn--sm" onClick={app.openDesktopAuthPage}>
                {t("login.deviceOpenBrowser")}
              </button>
              <button type="button" className="btn btn--secondary btn--sm" onClick={app.cancelDesktopLogin}>
                {t("common.cancel")}
              </button>
            </div>
            <p className="hint desktop-auth__wait">{t("login.deviceWaiting")}</p>
          </div>
        ) : (
          <button
            className="btn btn-primary btn-lg"
            style={{ width: "100%" }}
            onClick={app.login}
            disabled={app.busy !== "" || !app.online}
            title={app.online ? undefined : t("offline.blocked")}
          >
            {app.busy === "boot" || app.busy === "login" ? t("login.exchanging") : t("login.button")}
          </button>
        )}
        <p className="hint" style={{ marginTop: 14 }}>
          {t("login.note")}
        </p>
        {app.error && (
          <div className="banner bad" role="alert" style={{ marginTop: 14 }}>
            {app.error}
          </div>
        )}
      </div>
    </div>
  );
}
