import { useEffect, useMemo, useRef, useState } from "react";
import { effectiveOptions, optionSupported, type SiteManifest, type SiteOption } from "@colophon/core";
import { ThemeComparisonDialog } from "../components/ThemeComparisonDialog";
import { ThemePickerDialog } from "../components/ThemePickerDialog";
import { UploadButton } from "../components/UploadButton";
import { PublishRecovery } from "../components/PublishRecovery";
import { activeThemeFailure } from "../lib/recovery";
import { getLocale, t } from "../lib/i18n";
import {
  canStartThemeSwitch,
  createThemeActionGate,
  effectivePendingThemeId,
  nextPendingThemeId,
  pendingAfterSwitchOutcome,
  themeDescription,
  themeRole,
} from "../lib/theme-picker";
import { THEME_THUMB_HEIGHT, THEME_THUMB_WIDTH, themePreviewSrc } from "../lib/theme-thumb";
import type { AppApi } from "../lib/useApp";
import { useUnsavedGuard } from "../lib/useUnsavedGuard";
import { FieldRow, Switch } from "./Site";

const GROUP_LABEL: Record<string, string> = {
  look: "theme.groupLook",
  content: "theme.groupContent",
  features: "theme.groupFeatures",
};

const GROUP_ORDER = ["look", "content", "features"] as const;

type Value = string | number | boolean;

/** 主题页：当前主题摘要 + 可搜索选择器 + 显式保存切换 + 当前主题自己的外观/功能项。 */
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
  const [switched, setSwitched] = useState<"switch" | "update" | "">("");
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  const loadedSiteRef = useRef("");
  dirtyRef.current = dirty;
  const [pendingThemeId, setPendingThemeId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [themeSwitching, setThemeSwitching] = useState(false);

  const activeThemeId = manifest?.id ?? "";
  const pendingId = effectivePendingThemeId(activeThemeId, pendingThemeId);
  const pendingTheme = pendingId ? app.themes.find((theme) => theme.id === pendingId) ?? null : null;
  const currentTheme = app.themes.find((theme) => theme.id === activeThemeId) ?? null;
  const siteKey = app.site ? `${app.site.owner}/${app.site.repo}` : "";
  const themeGateRef = useRef(createThemeActionGate());
  const changeBtnRef = useRef<HTMLButtonElement>(null);
  const currentTitleRef = useRef<HTMLHeadingElement>(null);
  const inFlightSave = useRef<Promise<boolean> | null>(null);

  useEffect(() => {
    void app.ensureThemes();
  }, [app.ensureThemes]);

  useEffect(() => {
    setPendingThemeId(null);
    setPickerOpen(false);
    setCompareOpen(false);
    setSwitched("");
  }, [siteKey]);

  useEffect(() => {
    if (!manifest) return;
    const siteChanged = loadedSiteRef.current !== siteKey;
    loadedSiteRef.current = siteKey;
    // 同一站点远端刷新时，不要用新状态覆盖尚未保存的本地表单；站点切换始终重新载入。
    if (!siteChanged && dirtyRef.current) return;
    setValues(effectiveOptions(manifest, saved) as Record<string, Value>);
    setSavedAt(false);
    dirtyRef.current = false;
    setDirty(false);
    // 上传图片后会 reload 站点状态；存储值没变时不要冲掉刚填进表单的本地改动
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manifest, savedKey, siteKey]);

  useEffect(() => {
    if (pendingThemeId && manifest?.id === pendingThemeId) setPendingThemeId(null);
  }, [manifest?.id, pendingThemeId]);

  useEffect(() => {
    if (pendingThemeId && app.themes.length > 0 && !app.themes.some((theme) => theme.id === pendingThemeId)) {
      setPendingThemeId(null);
    }
  }, [pendingThemeId, app.themes]);

  const set = (key: string, value: Value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setSavedAt(false);
    setDirty(true);
  };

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

  // 待保存的主题选择不能被“保存并离开”当作隐式部署；离开时只允许放弃选择或留下。
  // 主题切换 / 更新进行中时锁定离开（只允许留在本页），避免误以为“放弃”能取消已经开始的部署。
  const guardDirty = dirty || Boolean(pendingId) || themeSwitching;
  const guardMessage = themeSwitching
    ? t("theme.switchingLeaveMessage")
    : pendingId && !dirty
      ? t("theme.pendingLeaveMessage")
      : undefined;
  useUnsavedGuard(guardDirty, themeSwitching || pendingId ? undefined : persist, guardMessage, themeSwitching);

  async function performThemeAction(themeId: string): Promise<boolean> {
    if (!themeId) return false;
    const receipt = await themeGateRef.current.run(async () => {
      setThemeSwitching(true);
      try {
        return await app.switchTheme(themeId);
      } finally {
        setThemeSwitching(false);
      }
    });
    return receipt.executed ? Boolean(receipt.result) : false;
  }

  // 失败横幅里的“回到上一主题”必须和本页切换共用同一守卫：未保存的外观选项或待保存主题选择
  // 不能被静默丢弃，也不能绕过离开确认直接部署另一套主题。
  const themeBackBlockedReason = dirty
    ? t("theme.saveOptionsFirst")
    : pendingId
      ? t("theme.pendingLockShort")
      : null;
  async function performThemeBackAction(themeId: string): Promise<boolean> {
    if (dirty || pendingId || themeSwitching || app.busy !== "" || app.pending.length > 0) return false;
    const ok = await performThemeAction(themeId);
    if (ok) {
      dirtyRef.current = false;
      setDirty(false);
      setPendingThemeId(null);
      setSwitched("switch");
      focusChangeButton();
    }
    return ok;
  }

  const focusChangeButton = () => {
    if (typeof window === "undefined") return;
    window.requestAnimationFrame(() => {
      const button = changeBtnRef.current;
      if (button && !button.disabled) button.focus();
      else currentTitleRef.current?.focus();
    });
  };

  const pickTheme = (themeId: string) => {
    if (!manifest?.id) return;
    setSwitched("");
    setPendingThemeId(nextPendingThemeId(manifest.id, themeId));
  };

  const cancelPending = () => {
    if (app.busy !== "" || themeSwitching) return;
    setPendingThemeId(null);
    setSwitched("");
    focusChangeButton();
  };

  const saveThemeSwitch = async () => {
    if (!pendingTheme) return;
    if (!canStartThemeSwitch({
      activeThemeId,
      pendingThemeId: pendingTheme.id,
      busy: app.busy,
      remoteReady: app.remoteReady,
    })) return;
    setSwitched("");
    const ok = await performThemeAction(pendingTheme.id);
    setPendingThemeId((current) => pendingAfterSwitchOutcome(current, ok));
    if (ok) {
      setSwitched("switch");
      focusChangeButton();
    }
  };

  const updateCurrentTheme = async () => {
    if (!activeThemeId || pendingId || dirty || themeSwitching || app.busy !== "" || !app.remoteReady) return;
    setSwitched("");
    const ok = await performThemeAction(activeThemeId);
    if (ok) setSwitched("update");
  };

  const changeBlockedReason = app.remoteBlockedReason
    ?? (dirty ? t("theme.saveOptionsFirst") : null)
    ?? (app.themes.length === 0
      ? app.themesError
        ? t("theme.loadingThemes")
        : t("theme.loadingThemesShort")
      : null);
  const openPicker = () => {
    if (app.busy !== "" || changeBlockedReason) return;
    setSwitched("");
    setPickerOpen(true);
  };

  const updateBlockedReason = app.remoteBlockedReason
    ?? (pendingId ? t("theme.pendingLockShort") : null)
    ?? (dirty ? t("theme.saveOptionsFirst") : null);
  const updateDisabled = app.busy !== "" || themeSwitching || Boolean(updateBlockedReason);
  const canSavePending = pendingTheme ? canStartThemeSwitch({
    activeThemeId,
    pendingThemeId: pendingTheme.id,
    busy: app.busy,
    remoteReady: app.remoteReady,
  }) : false;

  const grouped = GROUP_ORDER.map((group) => ({
    group,
    items: options.filter((option) => (option.group ?? "look") === group),
  })).filter((entry) => entry.items.length > 0);

  const preview = currentTheme ? themePreviewSrc(currentTheme) : "";
  const currentName = currentTheme?.name
    ?? (app.themesError && app.themes.length === 0
      ? t("theme.loadingThemes")
      : activeThemeId || t("theme.loadingThemesShort"));
  const currentRole = currentTheme ? themeRole(currentTheme, locale) : "";
  const currentDesc = currentTheme ? themeDescription(currentTheme, locale) : "";
  const themeFailure = activeThemeFailure(
    app.themeSwitch,
    app.state?.lastRun ?? null,
    app.state?.headSha,
  );

  return (
    <>
      <h1>{t("theme.title")}</h1>
      <p className="lede">{t("theme.lede")}</p>
      <p className="theme-preserve-notice" role="note">{t("theme.preserveNotice")}</p>
      {app.themesError && (
        <div className="banner bad" role="alert" style={{ marginBottom: 16 }}>
          <div className="row row--between">
            <span className="grow">{t("theme.loadingThemes")}</span>
            <button type="button" className="btn btn-sm" onClick={() => void app.ensureThemes()}>
              {t("common.retry")}
            </button>
          </div>
        </div>
      )}

      <section className="theme-current-card" aria-labelledby="theme-current-title" data-tour="theme-current">
        <div className="theme-current-shot">
          {preview ? (
            <img
              src={preview}
              alt={`${currentName} ${t("theme.preview")}`}
              width={THEME_THUMB_WIDTH}
              height={THEME_THUMB_HEIGHT}
              decoding="async"
              onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
            />
          ) : (
            <div className="theme-picker-thumb--empty" aria-hidden="true" />
          )}
        </div>
        <div className="theme-current-body">
          <p className="eyebrow">{t("theme.currentLabel")}</p>
          <h2 id="theme-current-title" ref={currentTitleRef} tabIndex={-1}>{currentName}</h2>
          {currentRole && <div className="theme-role">{currentRole}</div>}
          {currentDesc && <p className="theme-current-desc">{currentDesc}</p>}
          <div className="theme-current-actions">
            <button
              ref={changeBtnRef}
              type="button"
              className="btn btn-primary"
              aria-haspopup="dialog"
              aria-describedby={changeBlockedReason ? "theme-change-reason" : undefined}
              disabled={app.busy !== "" || Boolean(changeBlockedReason)}
              title={changeBlockedReason ?? undefined}
              onClick={openPicker}
            >
              {t("theme.change")}
            </button>
            {app.themeCapabilities.length > 0 && app.themes.length > 0 && (
              <button
                type="button"
                className="btn btn--secondary"
                aria-haspopup="dialog"
                onClick={() => setCompareOpen(true)}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 6h16M4 12h16M4 18h16M9 4v16" />
                </svg>
                {t("theme.compareOpen")}
              </button>
            )}
            {currentTheme?.demo && (
              <a className="btn btn--secondary" href={currentTheme.demo} target="_blank" rel="noopener noreferrer">
                {t("theme.demo")} ↗
              </a>
            )}
            <button
              type="button"
              className="btn btn--secondary"
              disabled={updateDisabled}
              title={updateBlockedReason ?? undefined}
              onClick={() => void updateCurrentTheme()}
            >
              {t("theme.update")}
            </button>
          </div>
          {changeBlockedReason && (
            <p id="theme-change-reason" className="theme-current-hint" role="status">{changeBlockedReason}</p>
          )}
        </div>
      </section>

      {pendingTheme && (
        <section className="theme-pending-bar" aria-labelledby="theme-pending-title">
          <div className="theme-pending-main">
            <div className="theme-pending-copy">
              <h2 id="theme-pending-title">{t("theme.pendingTitle", { name: pendingTheme.name })}</h2>
              <p className="muted small">{t("theme.pendingSummary", { current: currentName })}</p>
            </div>
            <div className="theme-pending-actions">
              <button
                type="button"
                className="btn btn--secondary"
                disabled={app.busy !== "" || themeSwitching}
                title={app.busy !== "" || themeSwitching ? t("theme.switching") : undefined}
                onClick={cancelPending}
              >
                {t("theme.pendingCancel")}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!canSavePending}
                title={app.remoteBlockedReason ?? undefined}
                onClick={() => void saveThemeSwitch()}
              >
                {themeSwitching || app.busy === "theme" ? t("theme.switching") : t("theme.pendingSave")}
              </button>
            </div>
          </div>
          <p className="theme-pending-cost">{t("theme.pendingCost")}</p>
        </section>
      )}

      {switched && (
        <div className="banner" role="status" aria-live="polite" style={{ marginTop: 16 }}>
          {switched === "switch" ? t("theme.switchSaved") : t("theme.updated")}
        </div>
      )}

      {themeFailure && (
        <section className="banner bad theme-failure" role="alert" aria-labelledby="theme-failure-title" style={{ marginTop: 16 }}>
          <div>
            <strong id="theme-failure-title">{t("recovery.themeFailureTitle")}</strong>
            <p className="small" style={{ margin: "4px 0 0" }}>{t("recovery.themeFailureHint")}</p>
          </div>
          <PublishRecovery
            app={app}
            run={themeFailure.run}
            compact
            onSwitchTheme={performThemeBackAction}
            themeBusy={themeSwitching}
            themeBackBlocked={themeBackBlockedReason}
          />
        </section>
      )}

      {options.length > 0 && (
        <section className="card stack theme-settings-card" style={{ marginTop: 20 }}>
          <div>
            <h2 style={{ margin: 0 }}>{t("theme.settings")}</h2>
            <span className="hint">{t("theme.settingsLede")}</span>
          </div>
          {(pendingId || themeSwitching) && <p className="theme-settings-lock" role="note">{themeSwitching ? t("theme.switchingLock") : t("theme.pendingLock")}</p>}
          <fieldset className="plain-fieldset stack" disabled={app.busy === "options" || themeSwitching || Boolean(pendingId)}>
            {grouped.map(({ group, items }) => (
              <div key={group} className="field">
                <h3 style={{ margin: "4px 0 2px", fontSize: "0.9375rem" }}>{t(GROUP_LABEL[group] as never)}</h3>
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
              <button
                className="btn btn-primary"
                disabled={app.busy !== "" || !app.remoteReady || themeSwitching || Boolean(pendingId)}
                title={pendingId ? t("theme.pendingLockShort") : app.remoteBlockedReason ?? undefined}
                onClick={save}
              >
                {app.busy === "options" ? t("theme.applying") : t("theme.saveAll")}
              </button>
              <span role="status" aria-live="polite">{savedAt && <span className="badge ok">{t("theme.savedAll")}</span>}</span>
            </div>
          </fieldset>
        </section>
      )}

      <ThemeComparisonDialog
        open={compareOpen}
        themes={app.themes}
        capabilities={app.themeCapabilities}
        activeThemeId={activeThemeId}
        pendingThemeId={pendingId}
        onClose={() => setCompareOpen(false)}
      />
      <ThemePickerDialog
        open={pickerOpen}
        themes={app.themes}
        capabilities={app.themeCapabilities}
        activeThemeId={activeThemeId}
        pendingThemeId={pendingId}
        onSelect={pickTheme}
        onClose={() => setPickerOpen(false)}
      />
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
          <input autoComplete="off" name="theme-field-0"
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
          <input autoComplete="off" name="uploads-banner-png"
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
        <input autoComplete="off" name="theme-field-2"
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
      <input autoComplete="off" name="theme-field-3"
        id={id}
        className="input"
        style={{ width: 280 }}
        value={String(value)}
        onChange={(event) => onChange(event.target.value)}
      />
    </FieldRow>
  );
}
