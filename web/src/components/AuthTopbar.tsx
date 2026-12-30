import type { ReactNode } from "react";
import { t, type Locale } from "../lib/i18n";
import { AppearanceControl } from "./AppearanceControl";
import { BrowserSupportNotice } from "./BrowserSupportNotice";
import { UpdatesButton } from "./UpdatesButton";

/** 登录 / 建站首屏的轻量顶栏：品牌、更新日志、三态外观与语言；主内容位于 main#main-content。 */
export function AuthTopbar({
  locale,
  onLocale,
  children,
}: {
  locale: Locale;
  onLocale: (next: Locale) => void;
  children: ReactNode;
}) {
  const switchLabel = locale === "zh" ? "Switch to English" : "切换到中文";
  return (
    <div className="auth-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        {t("nav.skip")}
      </a>
      <header className="topbar auth-topbar">
        <a className="brand" href="/">
          <svg className="mark" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2.5 21.5V12a9.5 9.5 0 0 1 19 0v9.5h-6V12a3.5 3.5 0 0 0-7 0v9.5z" />
          </svg>
          Colophon
        </a>
        <span className="spacer" />
        <UpdatesButton className="icon-btn" />
        <AppearanceControl />
        <button
          type="button"
          className="icon-btn auth-lang"
          aria-label={switchLabel}
          title={switchLabel}
          onClick={() => {
            const next: Locale = locale === "zh" ? "en" : "zh";
            onLocale(next);
          }}
        >
          {locale === "zh" ? "EN" : "中文"}
        </button>
      </header>
      <main id="main-content" tabIndex={-1} className="auth-main">
        <BrowserSupportNotice />
        {children}
      </main>
      <footer className="auth-legal">
        <a href="/privacy/" target="_blank" rel="noopener noreferrer">
          {locale === "zh" ? "隐私政策" : "Privacy"}
        </a>
        <a href="/terms/" target="_blank" rel="noopener noreferrer">
          {locale === "zh" ? "使用条款" : "Terms"}
        </a>
      </footer>
    </div>
  );
}
