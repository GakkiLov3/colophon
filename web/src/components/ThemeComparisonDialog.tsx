import type { ThemeCapabilityInfo, ThemeInfo } from "@colophon/core";
import { getLocale, t } from "../lib/i18n";
import { themeFloorSupport, themeRole } from "../lib/theme-picker";
import { THEME_THUMB_HEIGHT, THEME_THUMB_WIDTH, themePreviewSrc } from "../lib/theme-thumb";
import { Modal } from "./Modal";

interface Props {
  open: boolean;
  themes: ThemeInfo[];
  capabilities: ThemeCapabilityInfo[];
  activeThemeId?: string;
  pendingThemeId?: string | null;
  /** 当前选中列的徽标文案；不传时默认“当前”，建站预选场景可传“已选择”。 */
  activeBadgeLabel?: string;
  onClose: () => void;
}

function YesNo({ supported }: { supported: boolean }) {
  return (
    <>
      <span aria-hidden="true">{supported ? "✓" : "—"}</span>
      <span className="sr-only">{supported ? t("theme.compareSupported") : t("theme.compareNotSupported")}</span>
    </>
  );
}

/** 主题功能对比浮窗：动态主题列 + 全部额外能力行 + 固定在末行的 Colophon 基础能力。 */
export function ThemeComparisonDialog({ open, themes, capabilities, activeThemeId, pendingThemeId, activeBadgeLabel, onClose }: Props) {
  const locale = getLocale();
  const activeLabel = activeBadgeLabel ?? t("theme.current");
  const extras = capabilities.filter((item) => item.tier === "extra");
  const roleOf = (theme: ThemeInfo) => themeRole(theme, locale);
  const localized = (item: ThemeCapabilityInfo) => ({
    label: locale === "en" ? item.labelEn : item.label,
    description: locale === "en" ? item.descriptionEn : item.description,
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="theme-compare-title"
      describedBy="theme-compare-desc"
      className="theme-compare-modal"
    >
      <div className="theme-compare-head">
        <div>
          <p className="theme-compare-eyebrow">{t("theme.compareEyebrow")}</p>
          <h2 id="theme-compare-title">{t("theme.compareTitle")}</h2>
        </div>
        <button
          type="button"
          className="icon-btn theme-compare-close"
          aria-label={t("common.close")}
          title={t("common.close")}
          data-autofocus
          onClick={onClose}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <p className="theme-compare-desc" id="theme-compare-desc">
        {t("theme.compareDesc", { extras: extras.length })}
      </p>
      <div className="theme-compare-table-wrap" tabIndex={0} role="region" aria-label={t("theme.compareTableLabel")}>
        <table className="theme-compare-table">
          <caption className="sr-only">{t("theme.compareCaption", { themes: themes.length })}</caption>
          <thead>
            <tr>
              <th className="theme-compare-corner" scope="col">
                <span className="theme-compare-count">{t("theme.compareCount", { themes: themes.length, extras: extras.length })}</span>
                <span>{t("theme.compareExtraCol")}</span>
              </th>
              {themes.map((theme) => {
                const role = roleOf(theme);
                const preview = themePreviewSrc(theme);
                const content = (
                  <>
                    {preview ? (
                      <span className="theme-compare-shot">
                        <img
                          src={preview}
                          alt=""
                          aria-hidden="true"
                          width={THEME_THUMB_WIDTH}
                          height={THEME_THUMB_HEIGHT}
                          loading="lazy"
                          decoding="async"
                          onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
                        />
                      </span>
                    ) : (
                      <span className="theme-compare-shot theme-compare-shot--empty" aria-hidden="true" />
                    )}
                    <span className="theme-compare-theme-name">{theme.name}</span>
                    {role && <span className="theme-compare-theme-role">{role}</span>}
                    <span className="theme-compare-theme-badges">
                      {theme.id === activeThemeId && <span className="badge ok">{activeLabel}</span>}
                      {theme.id === pendingThemeId && theme.id !== activeThemeId && (
                        <span className="badge theme-picker-badge">{t("theme.pickerSelected")}</span>
                      )}
                    </span>
                  </>
                );
                return (
                  <th className="theme-compare-theme-col" scope="col" key={theme.id}>
                    {theme.demo ? (
                      <a className="theme-compare-theme-head" href={theme.demo} target="_blank" rel="noopener noreferrer">
                        {content}
                      </a>
                    ) : (
                      <div className="theme-compare-theme-head">{content}</div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {extras.map((item) => {
              const text = localized(item);
              return (
                <tr key={item.key}>
                  <th className="theme-compare-feature" scope="row">
                    <strong>{text.label}</strong>
                    <span className="theme-compare-feature-desc">{text.description}</span>
                  </th>
                  {themes.map((theme) => {
                    const supported = (theme.capabilities ?? []).includes(item.key);
                    return (
                      <td key={theme.id} className={`theme-compare-cell ${supported ? "is-yes" : "is-no"}`}>
                        <YesNo supported={supported} />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            <tr className="theme-compare-base-row">
              <th className="theme-compare-feature" scope="row">
                <strong>{t("theme.compareBaseTitle")}</strong>
                <span className="theme-compare-feature-desc">{t("theme.compareBaseDesc")}</span>
              </th>
              {themes.map((theme) => {
                const support = themeFloorSupport(theme, capabilities);
                const supported = support.total > 0 && support.supported === support.total;
                return (
                  <td key={theme.id} className={`theme-compare-cell ${supported ? "is-yes" : "is-no"}`}>
                    <YesNo supported={supported} />
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="theme-compare-foot">
        <span>{t("theme.compareFoot")}</span>
        <button className="btn btn-primary btn-sm" type="button" onClick={onClose}>
          {t("common.close")}
        </button>
      </div>
    </Modal>
  );
}
