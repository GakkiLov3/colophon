import { useState } from "react";
import { CONTENT_LANGUAGES, type ContentTranslation } from "@colophon/core";
import { getLocale, t } from "../lib/i18n";
import { PRIMARY_VIEW, languageLabel } from "../lib/content-localization";

interface Props {
  primaryLang: string;
  translations: Record<string, ContentTranslation>;
  active: string;
  supported: string[];
  onPrimaryChange: (lang: string) => void;
  onActiveChange: (lang: string) => void;
  onAdd: (lang: string) => void;
  onRemove: (lang: string) => void;
}

export function ContentLanguageBar({
  primaryLang,
  translations,
  active,
  supported,
  onPrimaryChange,
  onActiveChange,
  onAdd,
  onRemove,
}: Props) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const uiLocale = getLocale();
  const translationCodes = Object.keys(translations);
  const available = CONTENT_LANGUAGES.filter(
    (item) => item.code !== primaryLang && !translations[item.code],
  );
  const editingTranslation = active !== PRIMARY_VIEW && Boolean(translations[active]);

  return (
    <div className="lang-bar" data-content-language-bar>
      <div className="lang-bar-head">
        <div className="field lang-primary-field">
          <label htmlFor="primary-language">{t("editor.primaryLanguage")}</label>
          <select
            id="primary-language"
            className="input"
            value={primaryLang}
            onChange={(event) => onPrimaryChange(event.target.value)}
          >
            {CONTENT_LANGUAGES.filter(
              (item) => item.code === primaryLang || !translations[item.code],
            ).map((item) => (
              <option key={item.code} value={item.code}>
                {languageLabel(item.code, uiLocale)} ({item.code})
              </option>
            ))}
          </select>
        </div>
        <div className="field lang-add-field">
          <span className="label-like">{t("editor.translations")}</span>
          <button
            type="button"
            className="btn btn-sm"
            aria-expanded={pickerOpen}
            aria-controls="add-language-options"
            disabled={available.length === 0}
            onClick={() => setPickerOpen((open) => !open)}
          >
            + {t("editor.addLanguage")}
          </button>
        </div>
      </div>
      <span className="hint">{t("editor.primaryLanguageHint")}</span>
      <span className="hint">{t("editor.languagesSupportedHint").replace("{langs}", supported.length > 0 ? supported.map((code) => languageLabel(code, uiLocale)).join(" / ") : "—")}</span>

      {pickerOpen && available.length > 0 && (
        <div id="add-language-options" className="lang-picker" role="group" aria-label={t("editor.addLanguageAria")}>
          {available.map((item) => (
            <button
              key={item.code}
              type="button"
              className="btn btn-sm"
              onClick={() => {
                onAdd(item.code);
                setPickerOpen(false);
              }}
            >
              {languageLabel(item.code, uiLocale)} ({item.code})
              {supported.includes(item.code) ? " ✓" : ""}
            </button>
          ))}
        </div>
      )}

      <div className="lang-tabs" role="tablist" aria-label={t("editor.language")}>
        <button
          type="button"
          role="tab"
          aria-selected={!editingTranslation}
          className={`lang-tab${!editingTranslation ? " active" : ""}`}
          onClick={() => onActiveChange(PRIMARY_VIEW)}
        >
          {t("editor.primaryTab")} · {languageLabel(primaryLang, uiLocale)}
        </button>
        {translationCodes.map((code) => (
          <span key={code} className={`lang-tab-wrap${active === code ? " active" : ""}`}>
            <button
              type="button"
              role="tab"
              aria-selected={active === code}
              className={`lang-tab${active === code ? " active" : ""}`}
              onClick={() => onActiveChange(code)}
            >
              {languageLabel(code, uiLocale)}
              {supported.includes(code) ? "" : " *"}
            </button>
            <button
              type="button"
              className="lang-remove"
              aria-label={`${t("editor.removeLanguage")}: ${languageLabel(code, uiLocale)}`}
              title={t("editor.removeLanguage")}
              onClick={() => onRemove(code)}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      {editingTranslation && <span className="hint">{t("editor.translationEditing")}</span>}
    </div>
  );
}
