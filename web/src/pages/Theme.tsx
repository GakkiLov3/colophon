import { useEffect, useState } from "react";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";

export function Theme({ app }: { app: AppApi }) {
  const [done, setDone] = useState(false);
  const [applied, setApplied] = useState(false);
  const currentId = app.site?.manifest.id ?? "";
  const hueOption = app.site?.manifest.options?.find((option) => option.key === "themeColorHue");
  const [hue, setHue] = useState<number>(() => {
    const stored = app.state?.options?.themeColorHue;
    return typeof stored === "number" ? stored : Number(hueOption?.default ?? 250);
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
                  <span className="badge ok">{t("theme.current")}</span>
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
          {t("theme.done")}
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
    </>
  );
}
