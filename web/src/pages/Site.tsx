import { useEffect, useMemo, useRef, useState } from "react";
import type { SiteMenuLink } from "@colophon/core";
import { UploadButton } from "../components/UploadButton";
import { dashboardUrl, getAnalyticsKey, setAnalyticsKey } from "../lib/analytics";
import { useFocusField } from "../lib/focus-field";
import { buildGuideUrl } from "../lib/guides";
import { getLocale, t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { useUnsavedGuard } from "../lib/useUnsavedGuard";
import { buildSiteOptionsPayload } from "../lib/site-payload";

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

interface Identity {
  logo: string;
  favicon: string;
  footer: string;
}

/** 站点级设置：身份、菜单、语言、搜索引擎、访问统计。和主题无关，换主题也要留着。 */
export function Site({ app }: { app: AppApi }) {
  const manifest = app.site?.manifest;
  const saved = app.state?.options ?? {};
  const locale = getLocale();
  const zh = locale === "zh";

  const languages = useMemo(() => manifest?.languages ?? [], [manifest]);
  const routes = useMemo(() => manifest?.routes ?? [], [manifest]);
  const savedKey = useMemo(() => JSON.stringify(saved), [saved]);

  const [identity, setIdentity] = useState<Identity>({ logo: "", favicon: "", footer: "" });
  const [menu, setMenu] = useState<SiteMenuLink[]>([]);
  const [lang, setLang] = useState<string>("zh_CN");
  const [site, setSite] = useState({
    google: "",
    bing: "",
    robots: true,
    analyticsId: "",
    showOnSite: false,
    shareImage: "",
  });
  const [keyDraft, setKeyDraft] = useState("");
  const [keySaved, setKeySaved] = useState(false);
  const [savedAt, setSavedAt] = useState(false);
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  const siteKeyRef = useRef("");
  dirtyRef.current = dirty;
  const siteKey = app.site ? `${app.site.owner}/${app.site.repo}` : "";

  useUnsavedGuard(dirty, persist);
  useFocusField();

  const markDirty = () => {
    setSavedAt(false);
    setDirty(true);
  };

  useEffect(() => {
    setKeyDraft(getAnalyticsKey());
  }, []);

  useEffect(() => {
    const siteChanged = siteKeyRef.current !== siteKey;
    siteKeyRef.current = siteKey;
    if (!siteChanged && dirtyRef.current) return;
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
      shareImage: typeof saved.shareImage === "string" ? saved.shareImage : "",
    });

    setLang(typeof saved.lang === "string" && languages.includes(saved.lang) ? saved.lang : languages[0] ?? "zh_CN");
    setSavedAt(false);
    dirtyRef.current = false;
    setDirty(false);
  }, [savedKey, languages, siteKey]);

  const inFlightSave = useRef<Promise<boolean> | null>(null);

  function persist(): Promise<boolean> {
    if (inFlightSave.current) return inFlightSave.current;
    const payload = buildSiteOptionsPayload({
      identity,
      menu,
      lang,
      languages,
      google: site.google,
      bing: site.bing,
      robots: site.robots,
      analyticsId: site.analyticsId,
      showOnSite: site.showOnSite,
      shareImage: site.shareImage,
    });
    const run = (async () => {
      const outcome = await app.updateOptions(payload as Record<string, string | number | boolean>);
      setSavedAt(outcome === "saved");
      if (outcome === "saved" || outcome === "remote") setDirty(false);
      // 接受远端版本并没有保存本地表单；守卫询问时留在页面，让用户看到已载入远端内容。
      return outcome === "saved";
    })();
    inFlightSave.current = run;
    void run.then(
      () => { if (inFlightSave.current === run) inFlightSave.current = null; },
      () => { if (inFlightSave.current === run) inFlightSave.current = null; },
    );
    return run;
  }

  const save = async () => {
    await persist();
  };

  const profile = app.state?.profile;
  const shareImageValue = site.shareImage.trim();
  const siteUrl = app.site?.url ?? "";
  const previewDomain = siteUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const previewHost = (() => {
    if (!siteUrl) return "";
    try {
      return new URL(siteUrl).host;
    } catch {
      return previewDomain.split("/")[0] ?? "";
    }
  })();
  const previewTitle = profile?.name?.trim() || previewHost || t("site.shareSiteTitle");
  const previewDesc = profile?.tagline?.trim() || profile?.bio?.trim() || "";
  const previewImage = (() => {
    if (!shareImageValue) return "";
    if (/^https?:\/\//i.test(shareImageValue)) return shareImageValue;
    if (!shareImageValue.startsWith("/") || shareImageValue.startsWith("//") || !app.site) return "";
    // 上传后文件已 commit 进仓库，但 Pages 还在构建；预览直接读仓库里的 public 文件
    const rel = shareImageValue.replace(/^\/+/, "").replace(/^public\//, "");
    const encoded = rel.split("/").map(encodeURIComponent).join("/");
    return `https://raw.githubusercontent.com/${app.site.owner}/${app.site.repo}/${app.site.branch}/public/${encoded}`;
  })();

  return (
    <>
      <h1>{t("site.title")}</h1>
      <p className="lede">{t("site.lede")}</p>

      <fieldset className="plain-fieldset" disabled={app.busy === "options"}>
      <section className="card stack" data-tour="site-identity">
        <h2 style={{ margin: 0 }}>{t("theme.identity")}</h2>
        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="field grow">
            <label htmlFor="site-logo">{t("theme.logo")}</label>
            <div className="row">
              <input autoComplete="off" name="site-logo"
                id="site-logo"
                className="input grow mono"
                value={identity.logo}
                placeholder="/uploads/logo.png"
                onChange={(event) => {
                  setIdentity({ ...identity, logo: event.target.value });
                  markDirty();
                }}
              />
              <UploadButton
                unavailableReason={app.remoteBlockedReason}
                context={{ title: t("theme.logo") }}
                onUpload={app.uploadImage}
                onDone={(path) => {
                  setIdentity((prev) => ({ ...prev, logo: path }));
                  markDirty();
                }}
              />
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setIdentity((prev) => ({ ...prev, logo: "" }));
                  markDirty();
                }}
              >
                {t("theme.clearImage")}
              </button>
            </div>
          </div>
          <div className="field grow">
            <label htmlFor="site-favicon">{t("theme.favicon")}</label>
            <div className="row">
              <input autoComplete="off" name="site-favicon"
                id="site-favicon"
                className="input grow mono"
                value={identity.favicon}
                placeholder="/uploads/favicon.png"
                onChange={(event) => {
                  setIdentity({ ...identity, favicon: event.target.value });
                  markDirty();
                }}
              />
              <UploadButton
                unavailableReason={app.remoteBlockedReason}
                context={{ title: t("theme.favicon") }}
                onUpload={app.uploadImage}
                onDone={(path) => {
                  setIdentity((prev) => ({ ...prev, favicon: path }));
                  markDirty();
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
            placeholder={zh ? "© 2026 你的名字" : "© 2026 Your Name"}
            name="footer"
            autoComplete="off"
            onChange={(event) => {
              setIdentity({ ...identity, footer: event.target.value });
              markDirty();
            }}
          />
        </div>
      </section>

      <section className="card stack" style={{ marginTop: 20 }}>
        <div>
          <h2 style={{ margin: 0 }}>{t("site.shareTitle")}</h2>
          <span className="hint">{t("site.shareLede")}</span>
        </div>

        <div className="share-grid">
          <div className="field">
            <label htmlFor="site-share-image">{t("site.shareImage")}</label>
            <div className="row">
              <input autoComplete="off" name="site-share-image"
                id="site-share-image"
                className="input grow mono"
                value={site.shareImage}
                placeholder="/uploads/share.png"
                onChange={(event) => {
                  setSite((prev) => ({ ...prev, shareImage: event.target.value }));
                  markDirty();
                }}
              />
              <UploadButton
                unavailableReason={app.remoteBlockedReason}
                context={{ title: t("site.shareImage") }}
                onUpload={app.uploadImage}
                onDone={(path) => {
                  setSite((prev) => ({ ...prev, shareImage: path }));
                  markDirty();
                }}
              />
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setSite((prev) => ({ ...prev, shareImage: "" }));
                  markDirty();
                }}
              >
                {t("theme.clearImage")}
              </button>
            </div>
            <span className="hint">{t("site.shareImageHint")}</span>
          </div>

          <div className="share-preview">
            <span className="hint" id="share-preview-label">
              {t("site.sharePreview")}
            </span>
            <div className="share-card" role="group" aria-labelledby="share-preview-label">
              {previewImage ? (
                <img className="share-card__image" src={previewImage} alt={t("site.shareImage")} width={1200} height={630} loading="lazy" decoding="async" />
              ) : (
                <div className="share-card__placeholder" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    width="26"
                    height="26"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="4" width="18" height="16" rx="2" />
                    <circle cx="8.5" cy="9.5" r="1.5" />
                    <path d="m21 16-5-5-8 8" />
                  </svg>
                  <span>{t("site.shareNoImage")}</span>
                </div>
              )}
              <div className="share-card__body">
                <span className="share-card__domain">{previewDomain}</span>
                <strong className="share-card__title">{previewTitle}</strong>
                <span className="share-card__desc">
                  {previewDesc || <span className="share-card__muted">{t("site.shareDescEmpty")}</span>}
                </span>
              </div>
            </div>
          </div>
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
              <input autoComplete="off" name="site-field-3"
                id={`menu-label-${index}`}
                className="input"
                value={item.label}
                onChange={(event) => {
                  const next = [...menu];
                  next[index] = { ...item, label: event.target.value };
                  setMenu(next);
                  markDirty();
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
                  markDirty();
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
                markDirty();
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
              markDirty();
            }}
          >
            {t("theme.menuAdd")}
          </button>
        </div>
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2>{t("theme.language")}</h2>
        <div className="field">
          <div className="row-between">
            <span className="hint grow" id="site-lang-hint">{t("theme.languageHint")}</span>
            <select
              id="site-lang"
              className="select"
              style={{ width: 180 }}
              value={lang}
              disabled={languages.length <= 1}
              aria-label={t("theme.language")}
              aria-describedby="site-lang-hint"
              onChange={(event) => {
                setLang(event.target.value);
                markDirty();
              }}
            >
              {(languages.length > 1 ? languages : [languages[0] ?? "zh_CN"]).map((code) => (
                <option key={code} value={code}>
                  {LANG_LABEL[code] ?? code}
                </option>
              ))}
            </select>
          </div>
          {languages.length <= 1 && (
            <span className="hint">
              {t("theme.languageOnlyOne", {
                lang: LANG_LABEL[languages[0] ?? "zh_CN"] ?? (languages[0] ?? "zh_CN"),
              })}
            </span>
          )}
        </div>
      </section>

      <section className="card stack" style={{ marginTop: 20 }}>
        <div className="section-head">
          <div className="section-head__copy">
            <h2 style={{ margin: 0 }}>{t("seo.title")}</h2>
            <span className="hint">{t("seo.lede")}</span>
          </div>
          <a
            className="guide-link"
            href={buildGuideUrl("seo", locale)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("site.seoGuideAria")}
          >
            {t("site.guideLink")} <span aria-hidden="true">↗</span>
          </a>
        </div>

        <div className="field">
          <label htmlFor="seo-google">{t("seo.google")}</label>
          <input
            id="seo-google"
            className="input mono"
            value={site.google}
            placeholder={t("seo.verificationPlaceholder")}
            onChange={(event) => {
              setSite({ ...site, google: event.target.value.trim() });
              markDirty();
            }}
          />
          <span className="hint">{t("seo.googleHint")}</span>
        </div>

        <div className="field">
          <label htmlFor="seo-bing">{t("seo.bing")}</label>
          <input
            id="seo-bing"
            className="input mono"
            value={site.bing}
            placeholder={t("seo.verificationPlaceholder")}
            onChange={(event) => {
              setSite({ ...site, bing: event.target.value.trim() });
              markDirty();
            }}
          />
          <span className="hint">{t("seo.bingHint")}</span>
        </div>

        <FieldRow label={t("seo.robots")} hint={t("seo.robotsHint")}>
          <Switch
            id="seo-robots"
            label={t("seo.robots")}
            checked={site.robots}
            onChange={(next) => {
              setSite({ ...site, robots: next });
              markDirty();
            }}
          />
        </FieldRow>

        <div className="seo-guide" data-search-console-guide>
          <div className="seo-guide__head">
            <strong>{t("seo.guideTitle")}</strong>
            <a
              className="seo-guide__link"
              href="https://search.google.com/search-console/welcome"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("seo.guideLink")}
            </a>
          </div>
          <ol className="seo-guide__steps">
            <li>{t("seo.guideStep1")}</li>
            <li>{t("seo.guideStep2")}</li>
            <li>{t("seo.guideStep3")}</li>
          </ol>
        </div>
      </section>

      <section className="card stack" style={{ marginTop: 20 }} id="site-visits">
        <div className="section-head">
          <div className="section-head__copy">
            <h2 style={{ margin: 0 }}>{t("analytics.title")}</h2>
            <span className="hint">{t("analytics.siteHint")}</span>
          </div>
          <a
            className="guide-link"
            href={buildGuideUrl("analytics", locale)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("site.analyticsGuideAria")}
          >
            {t("site.guideLink")} <span aria-hidden="true">↗</span>
          </a>
        </div>

        <div className="field">
          <label htmlFor="gc-id">{t("analytics.code")}</label>
          <input autoComplete="off" name="gc-id"
            id="gc-id"
            className="input mono"
            value={site.analyticsId}
            placeholder="your-site"
            onChange={(event) => {
              setSite({ ...site, analyticsId: event.target.value.trim() });
              markDirty();
            }}
          />
          <span className="hint">{t("analytics.codeHint")}</span>
        </div>

        <FieldRow label={t("analytics.showOnSite")} hint={t("analytics.showOnSiteHint")}>
          <Switch
            id="gc-show"
            label={t("analytics.showOnSite")}
            checked={site.showOnSite}
            onChange={(next) => {
              setSite({ ...site, showOnSite: next });
              markDirty();
            }}
          />
        </FieldRow>

        <div className="field">
          <label htmlFor="gc-key">{t("analytics.key")}</label>
          <div className="row">
            <input
              id="gc-key"
              name="goatcounter-key"
              className="input grow mono"
              type="password"
              autoComplete="off"
              spellCheck={false}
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
                setKeySaved(false);
              }}
            >
              {t("analytics.keyClear")}
            </button>
          </div>
          <span className="hint">{t("analytics.keyHint")}</span>
          <span role="status" aria-live="polite">{keySaved && <span className="badge ok">{t("analytics.keySaved")}</span>}</span>
        </div>

        {dashboardUrl(site.analyticsId) && (
          <p className="small muted" style={{ margin: 0 }}>
            <a href={dashboardUrl(site.analyticsId)} target="_blank" rel="noopener noreferrer">
              {t("analytics.open")} ↗
            </a>
          </p>
        )}
      </section>

      <div className="row" style={{ marginTop: 20 }}>
        <button className="btn btn-primary" disabled={app.busy !== "" || !app.remoteReady} title={app.remoteBlockedReason ?? undefined} onClick={save}>
          {app.busy === "options" ? t("theme.applying") : t("theme.saveAll")}
        </button>
        <span role="status" aria-live="polite">{savedAt && <span className="badge ok">{t("theme.savedAll")}</span>}</span>
      </div>
      </fieldset>
    </>
  );
}

export function Switch({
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

/** 左标签 + 说明，右控件：所有开关和数值都用这一行 */
export function FieldRow({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <div className="row-between">
        <div className="field-copy">
          {htmlFor ? <label className="field-label" htmlFor={htmlFor}>{label}</label> : <span className="field-label">{label}</span>}
          {hint && <span className="hint">{hint}</span>}
        </div>
        {children}
      </div>
    </div>
  );
}
