import { useEffect, useMemo, useState } from "react";
import {
  effectiveOptions,
  type SiteManifest,
  type SiteMenuLink,
  type SiteOption,
} from "@colophon/core";
import { UploadButton } from "../components/UploadButton";
import { dashboardUrl, getAnalyticsKey, setAnalyticsKey } from "../lib/analytics";
import { getLocale, t } from "../lib/i18n";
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

const GROUP_LABEL: Record<string, string> = {
  look: "theme.groupLook",
  content: "theme.groupContent",
  features: "theme.groupFeatures",
};

const GROUP_ORDER = ["look", "content", "features"] as const;

type Value = string | number | boolean;

/** iOS 那种开关：一条轨道加一个滑钮，点击整行都能切 */
function Switch({
  id,
  checked,
  label,
  onChange,
  disabled,
}: {
  id: string;
  checked: boolean;
  label: string;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`switch ${checked ? "is-on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-knob" />
    </button>
  );
}

const HUES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

/** 主题色用色阶，而不是让人去猜一个 0–360 的数字 */
function HueSwatches({ value, onChange }: { value: number; onChange: (next: number) => void }) {
  // 老站点的色相可能不在 30 度的格子上（比如 250），把它单独显示出来，别让选择变成"没有选中"
  const swatches = HUES.includes(value) ? HUES : [value, ...HUES];
  return (
    <div className="hue-row" role="radiogroup" aria-label="主题色">
      {swatches.map((hue) => (
        <button
          key={hue}
          type="button"
          role="radio"
          aria-checked={value === hue}
          aria-label={`色相 ${hue}`}
          title={`${hue}`}
          className={`hue-dot ${value === hue ? "is-on" : ""}`}
          style={{ background: `oklch(0.62 0.13 ${hue})` }}
          onClick={() => onChange(hue)}
        />
      ))}
    </div>
  );
}

interface Identity {
  logo: string;
  favicon: string;
  footer: string;
}

export function Theme({ app }: { app: AppApi }) {
  const manifest = app.site?.manifest;
  const saved = app.state?.options ?? {};
  const zh = getLocale() === "zh";

  const languages = manifest?.languages ?? [];
  const options = useMemo(() => manifest?.options ?? [], [manifest]);
  const routes = useMemo(() => manifest?.routes ?? [], [manifest]);

  const [values, setValues] = useState<Record<string, Value>>({});
  // 站点级设置：不属于某套主题的 options，所有主题共用同一份 site.json
  const [site, setSite] = useState({
    google: "",
    bing: "",
    robots: true,
    analyticsId: "",
    showOnSite: false,
  });
  const [identity, setIdentity] = useState<Identity>({ logo: "", favicon: "", footer: "" });
  const [menu, setMenu] = useState<SiteMenuLink[]>([]);
  const [lang, setLang] = useState<string>("zh_CN");
  const [savedAt, setSavedAt] = useState(false);
  const [switched, setSwitched] = useState(false);
  const [keyDraft, setKeyDraft] = useState("");
  const [keySaved, setKeySaved] = useState(false);

  useEffect(() => {
    void app.ensureThemes();
  }, [app.ensureThemes]);

  useEffect(() => {
    setKeyDraft(getAnalyticsKey());
  }, []);

  // 换主题、重新加载后把已存的值填回表单
  useEffect(() => {
    if (!manifest) return;
    setValues(effectiveOptions(manifest, saved) as Record<string, Value>);
    const identityRaw = (saved.identity ?? {}) as Record<string, unknown>;
    setIdentity({
      logo: typeof identityRaw.logo === "string" ? identityRaw.logo : "",
      favicon: typeof identityRaw.favicon === "string" ? identityRaw.favicon : "",
      footer: typeof identityRaw.footer === "string" ? identityRaw.footer : "",
    });
    const menuRaw = saved.menu;
    setMenu(
      Array.isArray(menuRaw)
        ? menuRaw
            .map((item) => item as Record<string, unknown>)
            .filter((item) => typeof item.label === "string")
            .map((item) => ({ label: String(item.label), href: String(item.href ?? "") }))
        : [],
    );
    const verification = (saved.verification ?? {}) as Record<string, unknown>;
    const features = (saved.features ?? {}) as Record<string, unknown>;
    const analytics = (saved.analytics ?? {}) as Record<string, unknown>;
    setSite({
      google: typeof verification.google === "string" ? verification.google : "",
      bing: typeof verification.bing === "string" ? verification.bing : "",
      robots: features.robots !== false,
      analyticsId: typeof analytics.id === "string" ? analytics.id : "",
      showOnSite: analytics.showOnSite === true,
    });
    const storedLang = saved.lang;
    setLang(typeof storedLang === "string" ? storedLang : languages[0] ?? "zh_CN");
    setSavedAt(false);
  }, [manifest, saved, languages]);

  const set = (key: string, value: Value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setSavedAt(false);
  };

  const saveAll = async () => {
    const payload: Record<string, unknown> = { ...values };
    payload["verification.google"] = site.google;
    payload["verification.bing"] = site.bing;
    payload["features.robots"] = site.robots;
    payload["analytics.id"] = site.analyticsId;
    payload["analytics.showOnSite"] = site.showOnSite;
    if (languages.length > 0) payload.lang = lang;
    if (identity.logo || identity.favicon || identity.footer) {
      payload.identity = {
        ...(identity.logo ? { logo: identity.logo } : {}),
        ...(identity.favicon ? { favicon: identity.favicon } : {}),
        ...(identity.footer ? { footer: identity.footer } : {}),
      };
    }
    if (menu.length > 0) payload.menu = menu;
    const ok = await app.updateOptions(payload);
    setSavedAt(ok);
  };

  const grouped = GROUP_ORDER.map((group) => ({
    group,
    items: options.filter((option) => (option.group ?? "look") === group),
  })).filter((entry) => entry.items.length > 0);

  return (
    <>
      <h1>{t("theme.title")}</h1>
      <p className="lede">{t("theme.lede")}</p>

      <div className="theme-grid">
        {app.themes.map((theme) => {
          const current = theme.id === (manifest?.id ?? "");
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
                      onClick={async () => setSwitched(await app.switchTheme(theme.id))}
                    >
                      {app.busy === "theme" ? t("theme.switching") : t("theme.update")}
                    </button>
                  </>
                ) : (
                  <button
                    className="btn btn--secondary btn--sm"
                    disabled={app.busy !== ""}
                    onClick={async () => setSwitched(await app.switchTheme(theme.id))}
                  >
                    {app.busy === "theme" ? t("theme.switching") : t("theme.use")}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {switched && (
        <div className="banner" style={{ marginTop: 16 }}>
          {t("theme.updated")}
        </div>
      )}

      {options.length > 0 && (
        <section className="card stack" style={{ marginTop: 20 }}>
          <div>
            <h2 style={{ margin: 0 }}>{t("theme.settings")}</h2>
            <span className="hint">{t("theme.settingsLede")}</span>
          </div>

          {grouped.map(({ group, items }) => (
            <div key={group} className="field">
              <h3 style={{ margin: "4px 0 2px", fontSize: 15 }}>{t(GROUP_LABEL[group] as never)}</h3>
              {items.map((option) => (
                <OptionControl
                  key={option.key}
                  option={option}
                  value={values[option.key] ?? optionValueOf(option, manifest, saved)}
                  zh={zh}
                  onChange={(value) => set(option.key, value)}
                />
              ))}
            </div>
          ))}
        </section>
      )}

      <section className="card stack" style={{ marginTop: 20 }}>
        <h2 style={{ margin: 0 }}>{t("theme.identity")}</h2>
        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="field grow">
            <label>{t("theme.logo")}</label>
            <div className="row">
              <input
                className="input grow mono"
                value={identity.logo}
                placeholder="/uploads/logo.png"
                onChange={(event) => {
                  setIdentity({ ...identity, logo: event.target.value });
                  setSavedAt(false);
                }}
              />
              <UploadButton
                onUpload={app.uploadImage}
                onDone={(path) => {
                  setIdentity((prev) => ({ ...prev, logo: path }));
                  setSavedAt(false);
                }}
              />
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setIdentity((prev) => ({ ...prev, logo: "" }));
                  setSavedAt(false);
                }}
              >
                {t("theme.clearImage")}
              </button>
            </div>
          </div>
          <div className="field grow">
            <label>{t("theme.favicon")}</label>
            <div className="row">
              <input
                className="input grow mono"
                value={identity.favicon}
                placeholder="/uploads/favicon.png"
                onChange={(event) => {
                  setIdentity({ ...identity, favicon: event.target.value });
                  setSavedAt(false);
                }}
              />
              <UploadButton
                onUpload={app.uploadImage}
                onDone={(path) => {
                  setIdentity((prev) => ({ ...prev, favicon: path }));
                  setSavedAt(false);
                }}
              />
            </div>
          </div>
        </div>
        <div className="field">
          <label htmlFor="footer">{t("theme.footer")}</label>
          <input
            id="footer"
            className="input"
            value={identity.footer}
            placeholder="© 2026 你的名字"
            onChange={(event) => {
              setIdentity({ ...identity, footer: event.target.value });
              setSavedAt(false);
            }}
          />
        </div>
      </section>

      <section className="card stack" style={{ marginTop: 20 }}>
        <div>
          <h2 style={{ margin: 0 }}>{t("theme.menu")}</h2>
          <span className="hint">{t("theme.menuHint")}</span>
        </div>

        {menu.map((item, index) => (
          <div className="row" key={`menu-${index}`} style={{ alignItems: "flex-end" }}>
            <div className="field grow">
              <label htmlFor={`menu-label-${index}`}>{t("theme.menuItem")}</label>
              <input
                id={`menu-label-${index}`}
                className="input"
                value={item.label}
                onChange={(event) => {
                  const next = [...menu];
                  next[index] = { ...item, label: event.target.value };
                  setMenu(next);
                  setSavedAt(false);
                }}
              />
            </div>
            <div className="field grow">
              <label htmlFor={`menu-href-${index}`}>{t("theme.menuTarget")}</label>
              <select
                id={`menu-href-${index}`}
                className="select"
                value={item.href}
                onChange={(event) => {
                  const next = [...menu];
                  next[index] = { ...item, href: event.target.value };
                  setMenu(next);
                  setSavedAt(false);
                }}
              >
                <option value="">—</option>
                {routes.map((route) => (
                  <option key={route.path} value={route.path}>
                    {(zh ? route.label : route.labelEn ?? route.label) + `  ${route.path}`}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setMenu(menu.filter((_, i) => i !== index));
                setSavedAt(false);
              }}
            >
              {t("theme.menuRemove")}
            </button>
          </div>
        ))}

        <div className="row">
          <button
            type="button"
            className="btn btn-sm"
            disabled={routes.length === 0}
            onClick={() => {
              setMenu([...menu, { label: "", href: routes[0]?.path ?? "" }]);
              setSavedAt(false);
            }}
          >
            {t("theme.menuAdd")}
          </button>
        </div>
      </section>

      {languages.length > 1 && (
        <section className="card" style={{ marginTop: 20 }}>
          <h2>{t("theme.language")}</h2>
          <div className="field">
            <select
              id="site-lang"
              className="select"
              value={lang}
              onChange={(event) => {
                setLang(event.target.value);
                setSavedAt(false);
              }}
            >
              {languages.map((code) => (
                <option key={code} value={code}>
                  {LANG_LABEL[code] ?? code}
                </option>
              ))}
            </select>
            <span className="hint">{t("theme.languageHint")}</span>
          </div>
        </section>
      )}

      <section className="card stack" style={{ marginTop: 20 }}>
        <div>
          <h2 style={{ margin: 0 }}>{t("seo.title")}</h2>
          <span className="hint">{t("seo.lede")}</span>
        </div>

        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="field grow">
            <label htmlFor="seo-google">{t("seo.google")}</label>
            <input
              id="seo-google"
              className="input mono"
              value={site.google}
              placeholder={'<meta name="google-site-verification" content="…">'}
              onChange={(event) => {
                setSite({ ...site, google: event.target.value.trim() });
                setSavedAt(false);
              }}
            />
            <span className="hint">{t("seo.googleHint")}</span>
          </div>
          <div className="field grow">
            <label htmlFor="seo-bing">{t("seo.bing")}</label>
            <input
              id="seo-bing"
              className="input mono"
              value={site.bing}
              placeholder={'<meta name="msvalidate.01" content="…">'}
              onChange={(event) => {
                setSite({ ...site, bing: event.target.value.trim() });
                setSavedAt(false);
              }}
            />
            <span className="hint">{t("seo.bingHint")}</span>
          </div>
        </div>

        <div className="field">
          <div className="row-between">
            <div>
              <div className="field-label">{t("seo.robots")}</div>
              <span className="hint">{t("seo.robotsHint")}</span>
            </div>
            <Switch
              id="seo-robots"
              label={t("seo.robots")}
              checked={site.robots}
              onChange={(next) => {
                setSite({ ...site, robots: next });
                setSavedAt(false);
              }}
            />
          </div>
        </div>
      </section>

      <section className="card stack" style={{ marginTop: 20 }}>
        <div>
          <h2 style={{ margin: 0 }}>{t("analytics.title")}</h2>
          <span className="hint">{t("analytics.siteHint")}</span>
        </div>

        <div className="field">
          <label htmlFor="gc-id">{t("analytics.code")}</label>
          <input
            id="gc-id"
            className="input mono"
            value={site.analyticsId}
            placeholder="your-site"
            onChange={(event) => {
              setSite({ ...site, analyticsId: event.target.value.trim() });
              setSavedAt(false);
            }}
          />
          <span className="hint">{t("analytics.codeHint")}</span>
        </div>

        <div className="field">
          <div className="row-between">
            <div>
              <div className="field-label">{t("analytics.showOnSite")}</div>
              <span className="hint">{t("analytics.showOnSiteHint")}</span>
            </div>
            <Switch
              id="gc-show"
              label={t("analytics.showOnSite")}
              checked={site.showOnSite}
              onChange={(next) => {
                setSite({ ...site, showOnSite: next });
                setSavedAt(false);
              }}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="gc-key">{t("analytics.key")}</label>
          <div className="row">
            <input
              id="gc-key"
              className="input grow mono"
              type="password"
              value={keyDraft}
              placeholder="read-only key"
              onChange={(event) => {
                setKeyDraft(event.target.value);
                setKeySaved(false);
              }}
            />
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setAnalyticsKey(keyDraft);
                setKeySaved(true);
              }}
            >
              {t("analytics.keySave")}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setAnalyticsKey("");
                setKeyDraft("");
                setKeySaved(true);
              }}
            >
              {t("analytics.keyClear")}
            </button>
          </div>
          <span className="hint">{t("analytics.keyHint")}</span>
          {keySaved && <span className="badge ok">{t("analytics.keySaved")}</span>}
        </div>

        {site.analyticsId && (
          <p className="small muted" style={{ margin: 0 }}>
            <a href={dashboardUrl(site.analyticsId)} target="_blank" rel="noreferrer">
              {t("analytics.open")} ↗
            </a>
          </p>
        )}
      </section>

      <div className="row" style={{ marginTop: 20 }}>
        <button className="btn btn-primary" disabled={app.busy !== ""} onClick={saveAll}>
          {app.busy === "options" ? t("theme.applying") : t("theme.saveAll")}
        </button>
        {savedAt && <span className="badge ok">{t("theme.savedAll")}</span>}
      </div>
    </>
  );
}

function optionValueOf(option: SiteOption, manifest: SiteManifest | undefined, saved: Record<string, unknown>): Value {
  if (!manifest) return option.default;
  return effectiveOptions(manifest, saved)[option.key] as Value ?? option.default;
}

function OptionControl({
  option,
  value,
  zh,
  onChange,
}: {
  option: SiteOption;
  value: Value;
  zh: boolean;
  onChange: (value: Value) => void;
}) {
  const label = zh ? option.label : option.labelEn ?? option.label;
  const hint = zh ? option.hint : option.hintEn ?? option.hint;
  const id = `opt-${option.key}`;

  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {option.type === "number" && option.key !== "themeColorHue" && (
          <span className="mono muted"> {String(value)}</span>
        )}
      </label>

      {option.type === "number" && option.key === "themeColorHue" ? (
        <HueSwatches value={Number(value)} onChange={onChange} />
      ) : option.type === "number" ? (
        <input
          id={id}
          className="input"
          type="number"
          min={option.min}
          max={option.max}
          step={option.step ?? 1}
          value={Number(value)}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      ) : null}

      {option.type === "boolean" && (
        <Switch id={id} label={label} checked={Boolean(value)} onChange={onChange} />
      )}

      {option.type === "string" && (
        <input id={id} className="input" value={String(value)} onChange={(event) => onChange(event.target.value)} />
      )}

      {option.type === "select" && (
        <select id={id} className="select" value={String(value)} onChange={(event) => onChange(event.target.value)}>
          {(option.choices ?? []).map((choice) => (
            <option key={choice.value} value={choice.value}>
              {zh ? choice.label : choice.labelEn ?? choice.label}
            </option>
          ))}
        </select>
      )}

      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}
