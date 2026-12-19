import { useEffect, useMemo, useRef, useState } from "react";
import { effectiveOptions, optionSupported, type SiteManifest, type SiteOption } from "@colophon/core";
import { UploadButton } from "../components/UploadButton";
import { getLocale, t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { useUnsavedGuard } from "../lib/useUnsavedGuard";
import { FieldRow, Switch } from "./Site";
import { THEME_THUMB_HEIGHT, THEME_THUMB_WIDTH, themePreviewSrc } from "../lib/theme-thumb";

const GROUP_LABEL: Record<string, string> = {
  look: "theme.groupLook",
  content: "theme.groupContent",
  features: "theme.groupFeatures",
};

const GROUP_ORDER = ["look", "content", "features"] as const;

type Value = string | number | boolean;

/** 主题页：换主题 + 这套主题自己的外观/功能项。站点身份、菜单、SEO、统计在「站点」页。 */
export function Theme({ app }: { app: AppApi }) {
  const manifest = app.site?.manifest;
  const saved = app.state?.options ?? {};
  const savedKey = useMemo(() => JSON.stringify(saved), [saved]);
  const locale = getLocale();
  const zh = locale === "zh";

  const options = useMemo(
    () => (manifest?.options ?? []).filter((option) => (manifest ? optionSupported(manifest, option) : true)),
    [manifest],
  );

  const [values, setValues] = useState<Record<string, Value>>({});
  const [savedAt, setSavedAt] = useState(false);
  const [switched, setSwitched] = useState(false);
  const [dirty, setDirty] = useState(false);

  useUnsavedGuard(dirty, persist);

  useEffect(() => {
    void app.ensureThemes();
  }, [app.ensureThemes]);

  useEffect(() => {
    if (!manifest) return;
    setValues(effectiveOptions(manifest, saved) as Record<string, Value>);
    setSavedAt(false);
    setDirty(false);
    // 上传图片后会 reload 站点状态；存储值没变时不要冲掉刚填进表单的本地改动
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manifest, savedKey]);

  const set = (key: string, value: Value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setSavedAt(false);
    setDirty(true);
  };

  const inFlightSave = useRef<Promise<boolean> | null>(null);

  function persist(): Promise<boolean> {
    if (inFlightSave.current) return inFlightSave.current;
    const run = (async () => {
      const outcome = await app.updateOptions(values as Record<string, string | number | boolean>);
      setSavedAt(outcome === "saved");
      if (outcome === "saved" || outcome === "remote") setDirty(false);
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

  const catalog = app.themeCapabilities;
  const roleOf = (theme: (typeof app.themes)[number]) => (locale === "en" && theme.roleEn ? theme.roleEn : theme.role) || "";
  const capsFor = (theme: (typeof app.themes)[number]) => {
    const keys = theme.capabilities ?? [];
    const ordered = [...catalog].sort((a, b) => (a.tier === b.tier ? 0 : a.tier === "floor" ? -1 : 1));
    return ordered.filter((item) => keys.includes(item.key));
  };

  const grouped = GROUP_ORDER.map((group) => ({
    group,
    items: options.filter((option) => (option.group ?? "look") === group),
  })).filter((entry) => entry.items.length > 0);

  return (
    <>
      <h1>{t("theme.title")}</h1>
      <p className="lede">{t("theme.lede")}</p>

      <p className="theme-preserve-notice" role="note">{t("theme.preserveNotice")}</p>
      <fieldset className="plain-fieldset" disabled={app.busy === "options"}>
      <div className="theme-grid">
        {app.themes.map((theme) => {
          const current = theme.id === (manifest?.id ?? "");
          const role = roleOf(theme);
          const caps = capsFor(theme);
          return (
            <article className={`theme-card ${current ? "is-current" : ""}`} key={theme.id}>
              {themePreviewSrc(theme) ? (
                <img
                  src={themePreviewSrc(theme)}
                  alt={`${theme.name} ${t("theme.preview")}`}
                  width={THEME_THUMB_WIDTH}
                  height={THEME_THUMB_HEIGHT}
                  loading="lazy"
                  decoding="async"
                  onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
                />
              ) : (
                <div style={{ aspectRatio: "16/10", background: "var(--surface)" }} />
              )}
              <div className="body">
                <h2 className="name" style={{ margin: 0 }}>{theme.name}</h2>
                {/* descriptions fallback to the default when no translated value exists */}
                {(theme.descriptionEn && locale === "en" ? theme.descriptionEn : theme.description) && <div className="desc">{theme.descriptionEn && locale === "en" ? theme.descriptionEn : theme.description}</div>}
                {role && <div className="theme-role">{role}</div>}
              </div>
              {caps.length > 0 && (
                <details className="theme-features">
                  <summary>{t("theme.features")} <span className="muted small">({caps.length})</span></summary>
                  <p className="theme-features-hint">{t("theme.featuresHint")}</p>
                  <ul className="theme-cap-list">
                    {caps.map((item) => (
                      <li key={item.key} className={`theme-cap theme-cap--${item.tier}`}>
                        <span className={`theme-cap-tier`}>{item.tier === "floor" ? t("theme.floor") : t("theme.extra")}</span>
                        <strong>{locale === "en" ? item.labelEn : item.label}</strong>
                        <span className="theme-cap-desc">{locale === "en" ? item.descriptionEn : item.description}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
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
                      aria-label={`${t("theme.update")}: ${theme.name}`}
                      disabled={app.busy !== "" || !app.remoteReady}
                      title={app.remoteBlockedReason ?? undefined}
                      onClick={async () => setSwitched(await app.switchTheme(theme.id))}
                    >
                      {app.busy === "theme" ? t("theme.switching") : t("theme.update")}
                    </button>
                  </>
                ) : (
                  <button
                    className="btn btn--secondary btn--sm"
                    aria-label={`${t("theme.use")}: ${theme.name}`}
                    disabled={app.busy !== "" || !app.remoteReady}
                    title={app.remoteBlockedReason ?? undefined}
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
        <div className="banner" role="status" aria-live="polite" style={{ marginTop: 16 }}>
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
                  onUpload={app.uploadImage}
                  uploadDisabledReason={app.remoteBlockedReason}
                  onChange={(value) => set(option.key, value)}
                />
              ))}
            </div>
          ))}

          <div className="row">
            <button className="btn btn-primary" disabled={app.busy !== "" || !app.remoteReady} title={app.remoteBlockedReason ?? undefined} onClick={save}>
              {app.busy === "options" ? t("theme.applying") : t("theme.saveAll")}
            </button>
            <span role="status" aria-live="polite">{savedAt && <span className="badge ok">{t("theme.savedAll")}</span>}</span>
          </div>
        </section>
      )}
      </fieldset>
    </>
  );
}

function optionValueOf(option: SiteOption, manifest: SiteManifest | undefined, saved: Record<string, unknown>): Value {
  if (!manifest) return option.default;
  return (effectiveOptions(manifest, saved)[option.key] as Value) ?? option.default;
}

function OptionControl({
  option,
  value,
  zh,
  onUpload,
  uploadDisabledReason,
  onChange,
}: {
  option: SiteOption;
  value: Value;
  zh: boolean;
  onUpload: AppApi["uploadImage"];
  uploadDisabledReason: string | null;
  onChange: (value: Value) => void;
}) {
  const label = zh ? option.label : option.labelEn ?? option.label;
  const hint = zh ? option.hint : option.hintEn ?? option.hint;
  const id = `opt-${option.key}`;

  if (option.key === "themeColorHue") {
    const hue = Number(value);
    const defaultHue = Number(option.default);
    return (
      <div className="hue-card">
        <div className="hue-card__head">
          <div className="hue-card__title">
            <span
              className="hue-card__bar"
              style={{ background: `oklch(0.62 0.14 ${Number.isFinite(hue) ? hue : 0})` }}
              aria-hidden="true"
            />
            <span>{label}</span>
          </div>
          <span className="hue-card__value" aria-hidden="true">
            {Number.isFinite(hue) ? hue : 0}
          </span>
        </div>
        <div className="hue-card__track">
          <input
            id={id}
            className="hue-card__range"
            type="range"
            min={option.min ?? 0}
            max={option.max ?? 360}
            step={option.step ?? 1}
            value={Number.isFinite(hue) ? hue : 0}
            aria-label={label}
            aria-valuetext={String(Number.isFinite(hue) ? hue : 0)}
            onChange={(event) => onChange(Number(event.target.value))}
          />
        </div>
        <div className="hue-card__foot">
          {hint ? <span className="hint">{hint}</span> : <span />}
          <button
            type="button"
            className="btn btn--secondary btn--sm hue-card__reset"
            onClick={() => onChange(Number.isFinite(defaultHue) ? defaultHue : 0)}
          >
            {t("theme.hueReset")}
          </button>
        </div>
      </div>
    );
  }

  if (option.type === "image") {
    return (
      <FieldRow label={label} hint={hint} htmlFor={id}>
        <div className="image-option-control">
          <input
            id={id}
            className="input mono"
            value={String(value)}
            placeholder="/uploads/banner.png"
            onChange={(event) => onChange(event.target.value)}
          />
          <UploadButton context={{ title: label }} onUpload={onUpload} unavailableReason={uploadDisabledReason} onDone={(path) => onChange(path)} />
          <button type="button" className="btn btn-sm" onClick={() => onChange("")}>
            {t("theme.clearImage")}
          </button>
        </div>
      </FieldRow>
    );
  }

  if (option.type === "boolean") {
    return (
      <FieldRow label={label} hint={hint} htmlFor={id}>
        <Switch id={id} label={label} checked={Boolean(value)} onChange={onChange} />
      </FieldRow>
    );
  }

  if (option.type === "number") {
    return (
      <FieldRow label={label} hint={hint} htmlFor={id}>
        <input
          id={id}
          className="input"
          style={{ width: 120 }}
          type="number"
          min={option.min}
          max={option.max}
          step={option.step ?? 1}
          value={Number(value)}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </FieldRow>
    );
  }

  if (option.type === "select") {
    return (
      <FieldRow label={label} hint={hint} htmlFor={id}>
        <select
          id={id}
          className="select"
          style={{ width: 180 }}
          value={String(value)}
          onChange={(event) => onChange(event.target.value)}
        >
          {(option.choices ?? []).map((choice) => (
            <option key={choice.value} value={choice.value}>
              {zh ? choice.label : choice.labelEn ?? choice.label}
            </option>
          ))}
        </select>
      </FieldRow>
    );
  }

  return (
    <FieldRow label={label} hint={hint} htmlFor={id}>
      <input
        id={id}
        className="input"
        style={{ width: 280 }}
        value={String(value)}
        onChange={(event) => onChange(event.target.value)}
      />
    </FieldRow>
  );
}
