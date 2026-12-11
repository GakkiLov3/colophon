import { useEffect, useState } from "react";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";

export function Theme({ app }: { app: AppApi }) {
  const [done, setDone] = useState(false);
  const [applied, setApplied] = useState(false);
  const currentId = app.site?.manifest.id ?? "";

  useEffect(() => {
    void app.ensureThemes();
  }, [app]);
  const hueOption = app.site?.manifest.options?.find((option) => option.key === "themeColorHue");
  const [hue, setHue] = useState<number>(() => {
    const stored = app.state?.options?.themeColorHue;
    return typeof stored === "number" ? stored : Number(hueOption?.default ?? 250);
  });

  return (
    <>
      <h1>{t("theme.title")}</h1>
      <p className="lede">{t("theme.lede")}</p>

      <div className="list">
        {app.themes.map((theme) => {
          const current = theme.id === currentId;
          return (
            <div className="item" key={theme.id}>
              <div className="grow">
                <div className="title">{theme.name}</div>
                {theme.description && <div className="meta">{theme.description}</div>}
              </div>
              {theme.demo && (
                <a className="small muted" href={theme.demo} target="_blank" rel="noreferrer">
                  {t("theme.demo")} ↗
                </a>
              )}
              {current ? (
                <span className="badge ok">{t("theme.current")}</span>
              ) : (
                <button
                  className="btn btn-sm"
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
          );
        })}
      </div>

      {done && (
        <div className="banner" style={{ marginTop: 14 }}>
          {t("theme.done")}
        </div>
      )}

      {hueOption && (
        <section className="card" style={{ marginTop: 16 }}>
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
                  width: 28,
                  height: 28,
                  borderRadius: 8,
                  background: `oklch(0.6 0.12 ${hue})`,
                  border: "1px solid var(--line)",
                }}
              />
              <span className="grow" />
              <button
                className="btn btn-sm"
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
