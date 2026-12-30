import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { t, type Locale } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { AppearanceControl } from "./AppearanceControl";
import { UpdatesButton } from "./UpdatesButton";
import { FeedbackButton } from "./FeedbackButton";

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), [tabindex]:not([tabindex="-1"])';

/** 顶栏账号菜单：用户名、外观、语言、更新日志、反馈与退出收在一处，帮助按钮单独常驻。 */
export function AccountMenu({
  app,
  locale,
  onLocale,
  online,
  onLogin,
  onLogout,
}: {
  app: AppApi;
  locale: Locale;
  onLocale: (next: Locale) => void;
  online: boolean;
  onLogin: () => void;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const switchLabel = locale === "zh" ? "Switch to English" : "切换到中文";

  const close = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      panelRef.current?.focus();
    });
    const onPointerDown = (event: PointerEvent) => {
      // 反馈 / 更新日志弹窗渲染在菜单外：操作弹窗不应关掉菜单，否则关闭弹窗时焦点无处可还。
      if (document.querySelector(".modal-backdrop")) return;
      if (!rootRef.current?.contains(event.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key !== "Tab") return;
    const panel = panelRef.current;
    if (!panel) return;
    const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.hasAttribute("hidden"));
    if (items.length === 0) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="account-menu" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="icon-btn account-menu__trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={app.needsLogin ? t("account.menu") : `${t("account.menu")} · ${app.user?.login ?? ""}`}
        title={t("account.menu")}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="8.5" r="3.6" />
          <path d="M4.8 20a7.2 7.2 0 0 1 14.4 0" />
        </svg>
        <span className="account-menu__name">{app.needsLogin ? t("account.menu") : (app.user?.login ?? t("account.menu"))}</span>
        <svg className="account-menu__chevron" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div
        id={panelId}
        ref={panelRef}
        className="account-menu__panel"
        role="dialog"
        aria-label={t("account.menu")}
        tabIndex={-1}
        hidden={!open}
        onKeyDown={onKeyDown}
      >
        <div className="account-menu__who">
          <span className="account-menu__label">{t("account.profile")}</span>
          <strong>{app.needsLogin ? t("account.signedOut") : (app.user?.login ?? "")}</strong>
        </div>
        <div className="account-menu__section">
          <span className="account-menu__label">{t("mode.label")}</span>
          <AppearanceControl />
        </div>
        <div className="account-menu__row">
          <span className="account-menu__label">{t("account.language")}</span>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            aria-label={switchLabel}
            title={switchLabel}
            onClick={() => {
              const next: Locale = locale === "zh" ? "en" : "zh";
              onLocale(next);
            }}
          >
            {locale === "zh" ? "English" : "中文"}
          </button>
        </div>
        <div className="account-menu__links">
          <UpdatesButton className="icon-btn account-menu__item" />
          {!app.needsLogin && <FeedbackButton app={app} />}
        </div>
        <div className="account-menu__links account-menu__legal">
          <a className="account-menu__link" href="/privacy/" target="_blank" rel="noopener noreferrer">
            {t("legal.privacy")}
          </a>
          <a className="account-menu__link" href="/terms/" target="_blank" rel="noopener noreferrer">
            {t("legal.terms")}
          </a>
          <a className="account-menu__link" href="/terms/#leaving" target="_blank" rel="noopener noreferrer">
            {t("legal.leaving")}
          </a>
        </div>
        <div className="account-menu__foot">
          {app.needsLogin ? (
            <button
              type="button"
              className="btn btn--primary btn--sm account-menu__action"
              disabled={!online}
              title={online ? undefined : t("offline.blocked")}
              onClick={() => {
                close(false);
                onLogin();
              }}
            >
              {t("login.button")}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--secondary btn--sm account-menu__action"
              onClick={() => {
                close(false);
                onLogout();
              }}
            >
              {t("nav.logout")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
