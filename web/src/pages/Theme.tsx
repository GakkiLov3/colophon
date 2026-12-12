import { useEffect, useState } from "react";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";

const LANG_LABEL: Record<string, string> = {
  zh_CN: "中文",
  zh_TW: "繁體中文",
  en: "English",
  ja: "日本語",
  ko: "한국어",
  es: "Español",
  id: "Bahasa Indonesia",
  th: "ไทย",
  tr: "Türkçe",
  vi: "Tiếng Việt",
};

export function Theme({ app }: { app: AppApi }) {
  const [done, setDone] = useState(false);
  const [applied, setApplied] = useState(false);
  const [langApplied, setLangApplied] = useState(false);
  const [updated, setUpdated] = useState(false);
  const currentId = app.site?.manifest.id ?? "";
  const hueOption = app.site?.manifest.options?.find((option) => option.key === "themeColorHue");
  const languages = app.site?.manifest.languages ?? [];
  const [hue, setHue] = useState<number>(() => {
    const stored = app.state?.options?.themeColorHue;
    return typeof stored === "number" ? stored : Number(hueOption?.default ?? 250);
  });
  const [lang, setLang] = useState<string>(() => {
    const stored = app.state?.options?.lang;
    return typeof stored === "string" ? stored : languages[0] ?? "zh_CN";
  });

  useEffect(() => {
    void app.ensureThemes();
  }, [app.ensureThemes]);

  return (
    <>
      <h1>{t("theme.title")}</h1>
      <p className="lede">{t("theme.lede")}</p>

      <div className="theme-grid">
        {app.themes.map((theme) => {
          const current = theme.id === currentId;
          return (
            <article className={`theme-card ${current ? "is-current" : ""}`} key={theme.id}>
              {theme.thumb ? (
                <img src={theme.thumb} alt={`${theme.name} ${t("theme.preview")}`} />
              ) : (
                <div style={{ aspectRatio: "4/3", background: "var(--surface)" }} />
              )}
              <div className="body">
                <div className="name">{theme.name}</div>
                {theme.description && <div className="desc">{theme.description}</div>}
              </div>
              <div className="foot">
                {theme.demo && (
                  <a className="small muted" href={theme.demo} target="_blank" rel="noreferrer">
                    {t("theme.demo")} ↗
                  </a>
                )}
                <span className="grow" />
                {current ? (
                  <>
                    <span className="badge ok">{t("theme.current")}</span>
                    <button
                      className="btn btn--secondary btn--sm"
                      disabled={app.busy !== ""}
                      onClick={async () => {
                        const ok = await app.switchTheme(theme.id);
                        setDone(ok);
                        setUpdated(ok);
                      }}
                    >
                      {app.busy === "theme" ? t("theme.switching") : t("theme.update")}
                    </button>
                  </>
                ) : (
                  <button
                    className="btn btn--secondary btn--sm"
                    disabled={app.busy !== ""}
                    onClick={async () => {
                      const ok = await app.switchTheme(theme.id);
                      setDone(ok);
                    }}
                  >
                    {app.busy === "theme" ? t("theme.switching") : t("theme.use")}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {done && (
        <div className="banner" style={{ marginTop: 16 }}>
          {t(updated ? "theme.updated" : "theme.done")}
        </div>
      )}

      {hueOption && (
        <section className="card" style={{ marginTop: 20 }}>
          <h2>{t("theme.options")}</h2>
          <div className="field">
            <label htmlFor="hue">
              {t("theme.hue")} <span className="mono muted">{hue}</span>
            </label>
            <input
              id="hue"
              type="range"
              min={0}
              max={360}
              value={hue}
              onChange={(event) => {
                setHue(Number(event.target.value));
                setApplied(false);
              }}
            />
            <div className="row">
              <span
                aria-hidden
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 8,
                  background: `oklch(0.65 0.12 ${hue})`,
                  border: "1px solid var(--line)",
                }}
              />
              <span className="grow" />
              <button
                className="btn btn--secondary btn--sm"
                disabled={app.busy !== ""}
                onClick={async () => {
                  const ok = await app.updateOptions({ themeColorHue: hue });
                  setApplied(ok);
                }}
              >
                {app.busy === "options" ? t("theme.applying") : t("theme.apply")}
              </button>
            </div>
            {applied && <span className="badge ok">{t("theme.applied")}</span>}
          </div>
        </section>
      )}

      <section className="card" style={{ marginTop: 20 }}>
        <h2>{t("theme.language")}</h2>
        {languages.length > 1 ? (
          <div className="field">
            <label htmlFor="site-lang">{t("theme.language")}</label>
            <div className="row">
              <select
                id="site-lang"
                className="select grow"
                value={lang}
                disabled={app.busy !== ""}
                onChange={(event) => {
                  setLang(event.target.value);
                  setLangApplied(false);
                }}
              >
                {languages.map((code) => (
                  <option key={code} value={code}>
                    {LANG_LABEL[code] ?? code}
                  </option>
                ))}
              </select>
              <button
                className="btn btn--secondary btn--sm"
                disabled={app.busy !== ""}
                onClick={async () => {
                  setLangApplied(await app.updateOptions({ lang }));
                }}
              >
                {app.busy === "options" ? t("theme.applying") : t("theme.apply")}
              </button>
            </div>
            <span className="hint">{t("theme.languageHint")}</span>
            {langApplied && <span className="badge ok">{t("theme.applied")}</span>}
          </div>
        ) : (
          <p className="hint">{t("theme.languageOnlyZh")}</p>
        )}
      </section>
    </>
  );
}
