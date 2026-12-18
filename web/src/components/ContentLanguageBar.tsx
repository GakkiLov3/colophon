import { useEffect, useRef, useState } from "react";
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
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const addFieldRef = useRef<HTMLDivElement>(null);
  const uiLocale = getLocale();
  useEffect(() => {
    if (!pickerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setPickerOpen(false);
        addButtonRef.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!addFieldRef.current?.contains(event.target as Node)) setPickerOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [pickerOpen]);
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
        <div className="field lang-add-field" ref={addFieldRef}>
          <span className="label-like">{t("editor.translations")}</span>
          <button
            ref={addButtonRef}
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

      <div
        className="lang-tabs"
        role="tablist"
        aria-label={t("editor.language")}
        onKeyDown={(event) => {
          if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
          const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
          const index = tabs.indexOf(document.activeElement as HTMLButtonElement);
          if (index < 0 || tabs.length === 0) return;
          let next = index;
          if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
          else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
          else if (event.key === "Home") next = 0;
          else next = tabs.length - 1;
          event.preventDefault();
          tabs[next]?.focus();
          tabs[next]?.click();
        }}
      >
        <button
          type="button"
          role="tab"
          id="lang-tab-primary"
          aria-selected={!editingTranslation}
          tabIndex={!editingTranslation ? 0 : -1}
          aria-controls="language-fields"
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
              id={`lang-tab-${code}`}
              aria-selected={active === code}
              tabIndex={active === code ? 0 : -1}
              aria-controls="language-fields"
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
