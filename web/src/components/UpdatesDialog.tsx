import { useEffect, useRef } from "react";
import { formatUpdateDate, type ChangelogEntry } from "../lib/changelog";
import { getLocale, t } from "../lib/i18n";
import { Modal } from "./Modal";

interface Props {
  open: boolean;
  mode: "recent" | "log";
  entries: ChangelogEntry[];
  hasNew?: boolean;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  onClose: () => void;
}

export function UpdatesDialog({ open, mode, entries, hasNew = true, loading = false, error = false, onRetry, onClose }: Props) {
  const locale = getLocale();
  const recent = mode === "recent";
  const footRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || !loading) return;
    const frame = window.requestAnimationFrame(() => {
      // Retry 按钮随 loading 卸载后焦点落到 body：在加载态先接住焦点。
      if (document.activeElement === document.body) footRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, loading]);
  const title = recent ? t("updates.recentTitle") : t("updates.logTitle");
  const desc = recent
    ? (hasNew ? t("updates.recentDesc") : t("updates.recentNone"))
    : t("updates.logDesc");

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="updates-dialog-title"
      describedBy="updates-dialog-desc"
      className="modal--updates"
    >
      <div className="modal-head updates-head">
        <div>
          <p className="eyebrow updates-eyebrow">{t("updates.eyebrow")}</p>
          <h2 id="updates-dialog-title">{title}</h2>
        </div>
        <button type="button" className="icon-btn modal-close" aria-label={t("common.close")} title={t("common.close")} onClick={onClose}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <p id="updates-dialog-desc" className="hint updates-desc">{desc}</p>

      {loading && entries.length === 0 && (
        <div className="updates-empty" role="status">{t("common.loading")}</div>
      )}
      {error && entries.length === 0 && (
        <div className="updates-empty" role="alert">
          <p>{t("updates.loadFailed")}</p>
          {onRetry && (
            <button type="button" className="btn btn-sm btn--secondary" onClick={onRetry}>
              {t("common.retry")}
            </button>
          )}
        </div>
      )}
      {!loading && !error && entries.length === 0 && (
        <div className="updates-empty">{t("updates.empty")}</div>
      )}

      {entries.length > 0 && (
        <div className="updates-list">
          {entries.map((entry) => (
            <article className="update-entry" key={entry.id}>
              <div className="update-meta">
                <span className="badge update-version">v{entry.version}</span>
                <time dateTime={entry.publishedAt}>{formatUpdateDate(entry.publishedAt, locale)}</time>
              </div>
              <h3>{entry.title[locale]}</h3>
              <ul>
                {entry.highlights[locale].map((highlight, index) => (
                  <li key={index}>{highlight}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}

      <div className="modal-foot modal-foot--updates">
        <button ref={footRef} type="button" className="btn btn-primary btn-sm" data-autofocus onClick={onClose}>
          {recent ? t("updates.gotIt") : t("common.close")}
        </button>
      </div>
    </Modal>
  );
}
