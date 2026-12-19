import { useEffect, useMemo, useState } from "react";
import type { ThemeCapabilityInfo, ThemeInfo } from "@colophon/core";
import { getLocale, t } from "../lib/i18n";
import { THEME_THUMB_HEIGHT, THEME_THUMB_WIDTH, themePreviewSrc } from "../lib/theme-thumb";
import {
  capabilityLabel,
  effectivePendingThemeId,
  filterPickerThemes,
  themeDescription,
  themeExtraCapabilities,
  themeFloorSupport,
  themeRole,
} from "../lib/theme-picker";
import { Modal } from "./Modal";

interface Props {
  open: boolean;
  themes: ThemeInfo[];
  capabilities: ThemeCapabilityInfo[];
  activeThemeId: string;
  pendingThemeId: string | null;
  /** 只更新本地候选；不触发任何 GitHub 写入或部署 */
  onSelect: (themeId: string) => void;
  onClose: () => void;
}

/** 更换主题选择器：搜索、按额外能力筛选、查看详情；选择与关闭都不会部署。 */
export function ThemePickerDialog({
  open,
  themes,
  capabilities,
  activeThemeId,
  pendingThemeId,
  onSelect,
  onClose,
}: Props) {
  const locale = getLocale();
  const zh = locale === "zh";
  const [query, setQuery] = useState("");
  const [filterKey, setFilterKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setFilterKey(null);
  }, [open]);

  const extraFilters = useMemo(
    () => capabilities.filter((item) => item.tier === "extra"),
    [capabilities],
  );
  const filtered = useMemo(
    () => filterPickerThemes(themes, capabilities, { query, capabilityKey: filterKey }, locale),
    [themes, capabilities, query, filterKey, locale],
  );
  const effectivePending = effectivePendingThemeId(activeThemeId, pendingThemeId);
  const activeInList = themes.some((theme) => theme.id === activeThemeId);
  const detailId = effectivePending ?? (activeInList ? activeThemeId : themes[0]?.id ?? activeThemeId);
  const detailTheme = themes.find((theme) => theme.id === detailId) ?? null;
  const pendingTheme = effectivePending ? themes.find((theme) => theme.id === effectivePending) ?? null : null;
  const roleOf = (theme: ThemeInfo) => themeRole(theme, locale);
  const resetFilters = () => {
    setQuery("");
    setFilterKey(null);
  };
  const handleClose = () => {
    resetFilters();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      labelledBy="theme-picker-title"
      describedBy="theme-picker-desc"
      className="theme-picker-modal"
    >
      <div className="theme-picker-head">
        <div>
          <p className="theme-compare-eyebrow">{t("theme.pickerEyebrow")}</p>
          <h2 id="theme-picker-title">{t("theme.pickerTitle")}</h2>
          <p className="theme-picker-desc" id="theme-picker-desc">{t("theme.pickerDesc")}</p>
        </div>
        <button
          type="button"
          className="icon-btn theme-compare-close"
          aria-label={t("common.close")}
          title={t("common.close")}
          onClick={handleClose}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <div className="theme-picker-controls">
        <div className="theme-picker-search">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input autoComplete="off" name="themepickerdialog-field-0"
            type="search"
            value={query}
            data-autofocus
            aria-label={t("theme.pickerSearchLabel")}
            placeholder={t("theme.pickerSearch")}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button
              type="button"
              className="theme-picker-search-clear"
              aria-label={t("theme.pickerClearSearch")}
              title={t("theme.pickerClearSearch")}
              onClick={() => setQuery("")}
            >
              ×
            </button>
          )}
        </div>
        <div className="theme-picker-filters" role="group" aria-label={t("theme.pickerFilterLabel")}>
          <button
            type="button"
            className={`theme-filter-chip ${filterKey === null ? "is-active" : ""}`}
            aria-pressed={filterKey === null}
            onClick={() => setFilterKey(null)}
          >
            {t("theme.pickerAll")}
          </button>
          {extraFilters.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`theme-filter-chip ${filterKey === item.key ? "is-active" : ""}`}
              aria-pressed={filterKey === item.key}
              onClick={() => setFilterKey((current) => (current === item.key ? null : item.key))}
            >
              {capabilityLabel(item, locale)}
            </button>
          ))}
        </div>
      </div>

      <div className="theme-picker-body">
        <div className="theme-picker-list-wrap">
          <p className="theme-picker-results" role="status" aria-live="polite">
            {t("theme.pickerResults", { shown: filtered.length, total: themes.length })}
          </p>
          {themes.length === 0 ? (
            <p className="theme-picker-empty">{t("theme.loadingThemesShort")}</p>
          ) : filtered.length === 0 ? (
            <div className="theme-picker-empty">
              <strong>{t("theme.pickerEmptyTitle")}</strong>
              <span>{t("theme.pickerEmptyHint")}</span>
              <button type="button" className="btn btn--secondary btn--sm" onClick={resetFilters}>
                {t("theme.pickerClearFilters")}
              </button>
            </div>
          ) : (
            <div className="theme-picker-list">
              {filtered.map((theme) => {
                const current = theme.id === activeThemeId;
                const selected = theme.id === detailId;
                const preview = themePreviewSrc(theme);
                const role = roleOf(theme);
                return (
                  <button
                    key={theme.id}
                    type="button"
                    className={`theme-picker-item ${current ? "is-current" : ""} ${selected ? "is-selected" : ""}`}
                    aria-pressed={selected}
                    aria-label={`${theme.name}${role ? ` · ${role}` : ""}${current ? ` · ${t("theme.current")}` : ""}${selected && !current ? ` · ${t("theme.pickerSelected")}` : ""}`}
                    onClick={() => onSelect(theme.id)}
                  >
                    <span className="theme-picker-thumb">
                      {preview ? (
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
                      ) : (
                        <span className="theme-picker-thumb--empty" aria-hidden="true" />
                      )}
                    </span>
                    <span className="theme-picker-item-body">
                      <span className="theme-picker-item-name">{theme.name}</span>
                      {role && <span className="theme-picker-item-role">{role}</span>}
                      <span className="theme-picker-item-badges">
                        {current && <span className="badge ok">{t("theme.current")}</span>}
                        {selected && !current && <span className="badge theme-picker-badge">{t("theme.pickerSelected")}</span>}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <aside className="theme-picker-detail" aria-label={t("theme.pickerPreview")} aria-live="polite">
          {detailTheme ? (
            <>
              <div className="theme-picker-detail-shot">
                {themePreviewSrc(detailTheme) ? (
                  <img
                    src={themePreviewSrc(detailTheme)}
                    alt={`${detailTheme.name} ${t("theme.preview")}`}
                    width={THEME_THUMB_WIDTH}
                    height={THEME_THUMB_HEIGHT}
                    decoding="async"
                    onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
                  />
                ) : (
                  <div className="theme-picker-thumb--empty" aria-hidden="true" />
                )}
              </div>
              <div className="theme-picker-detail-head">
                <h3>{detailTheme.name}</h3>
                {roleOf(detailTheme) && <div className="theme-role">{roleOf(detailTheme)}</div>}
              </div>
              {themeDescription(detailTheme, locale) && (
                <p className="theme-picker-detail-desc">{themeDescription(detailTheme, locale)}</p>
              )}
              <div className="theme-picker-detail-actions">
                {detailTheme.id === activeThemeId ? (
                  <span className="badge ok">{t("theme.current")}</span>
                ) : effectivePending === detailTheme.id ? (
                  <span className="badge theme-picker-badge">{t("theme.pendingBadge")}</span>
                ) : null}
                {detailTheme.demo && (
                  <a className="btn btn--secondary btn--sm" href={detailTheme.demo} target="_blank" rel="noopener noreferrer">
                    {t("theme.demo")} ↗
                  </a>
                )}
              </div>
              {capabilities.length > 0 && (() => {
                const extras = themeExtraCapabilities(detailTheme, capabilities);
                const floors = themeFloorSupport(detailTheme, capabilities);
                const coreText = floors.total > 0 && floors.supported === floors.total
                  ? t("theme.pickerCore", { n: floors.total })
                  : t("theme.pickerCorePartial", { n: floors.supported, total: floors.total });
                return (
                  <div className="theme-picker-detail-caps">
                    <p className="hint theme-picker-core-line">{coreText}</p>
                    <h4>{t("theme.pickerExtras")}</h4>
                    {extras.length > 0 ? (
                      <ul className="theme-cap-list">
                        {extras.map((item) => (
                          <li key={item.key} className="theme-cap theme-cap--extra">
                            <span className="theme-cap-tier">{t("theme.extra")}</span>
                            <strong>{capabilityLabel(item, locale)}</strong>
                            <span className="theme-cap-desc">
                              {zh ? item.description : item.descriptionEn}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="hint">{t("theme.pickerNoExtras")}</p>
                    )}
                  </div>
                );
              })()}
            </>
          ) : (
            <p className="theme-picker-empty">{t("theme.loadingThemesShort")}</p>
          )}
        </aside>
      </div>

      <div className="theme-picker-foot">
        <span className="theme-picker-status" aria-live="polite">
          {pendingTheme
            ? t("theme.pickerPending", { name: pendingTheme.name })
            : t("theme.pickerHint")}
        </span>
        <button className="btn btn-primary btn-sm" type="button" onClick={handleClose}>
          {pendingTheme ? t("theme.pickerDone") : t("common.close")}
        </button>
      </div>
    </Modal>
  );
}
