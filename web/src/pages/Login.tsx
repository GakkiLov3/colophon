import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { OfflineBanner } from "../components/OfflineBanner";

export function Login({ app }: { app: AppApi }) {
  return (
    <div className="center">
      <div className="card auth-card auth-card--split">
        <img className="auth-art" src="/login.svg" alt="" width="420" height="320" />
        <h1>{t("login.title")}</h1>
        <p>{t("login.lede")}</p>
        <OfflineBanner online={app.online} />
        <button className="btn btn-primary btn-lg" style={{ width: "100%" }} onClick={app.login} disabled={app.busy !== "" || !app.online} title={app.online ? undefined : t("offline.blocked")}>
          {app.busy === "boot" ? t("login.exchanging") : t("login.button")}
        </button>
        <p className="hint" style={{ marginTop: 14 }}>
          {t("login.note")}
        </p>
        {app.error && (
          <div className="banner bad" role="alert" style={{ marginTop: 14 }}>
            {app.error}
          </div>
        )}
        <details className="auth-tour-hint">
          <summary>{t("tour.authHintTitle")}</summary>
          <p className="hint">{t("tour.authHintBody")}</p>
        </details>
      </div>
    </div>
  );
}
