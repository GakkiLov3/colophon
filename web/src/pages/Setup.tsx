import { useEffect, useMemo, useState } from "react";
import { getLocale, t } from "../lib/i18n";
import { THEME_THUMB_HEIGHT, THEME_THUMB_WIDTH, themePreviewSrc } from "../lib/theme-thumb";
import { DEFAULT_THEME, SUGGESTED_REPO, userSiteRepo } from "../lib/config";
import { SETUP_CONSENT_KEYS, allSetupConsentsGiven, initialSetupConsents, missingSetupConsents, withSetupConsent, type SetupConsentState } from "../lib/setup-consent";
import type { AppApi } from "../lib/useApp";
import { OfflineBanner } from "../components/OfflineBanner";

export function Setup({ app }: { app: AppApi }) {
  const locale = getLocale();
  const login = app.setup?.login ?? app.user?.login ?? "";
  const rootRepo = userSiteRepo(login);

  const rootAvailable = !app.setup?.userSiteExists;
  const [mode, setMode] = useState<"root" | "sub">(rootAvailable ? "root" : "sub");
  const [name, setName] = useState(SUGGESTED_REPO);
  const [themeId, setThemeId] = useState(app.themes[0]?.id ?? DEFAULT_THEME);
  const [existing, setExisting] = useState("");
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [consents, setConsents] = useState<SetupConsentState>(() => initialSetupConsents());

  useEffect(() => {
    void app.ensureThemes();
  }, [app.ensureThemes]);
  const catalog = app.themeCapabilities;
  const roleOf = (theme: (typeof app.themes)[number]) => (locale === "en" && theme.roleEn ? theme.roleEn : theme.role) || "";
  const selectedTheme = app.themes.find((theme) => theme.id === themeId);
  const selectedCaps = catalog
    .filter((item) => (selectedTheme?.capabilities ?? []).includes(item.key))
    .sort((a, b) => (a.tier === b.tier ? 0 : a.tier === "floor" ? -1 : 1));
  const [taken, setTaken] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);
  const remoteReady = app.remoteReady;
  const remoteBlockedReason = app.remoteBlockedReason ?? undefined;

  const cleanName = name.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  const validName = /^[a-z0-9][a-z0-9-]*$/.test(cleanName) && cleanName.length >= 2;

  useEffect(() => {
    if (mode !== "sub" || !validName || !remoteReady) {
      setTaken(null);
      setChecking(false);
      return;
    }
    let alive = true;
    setTaken(null);
    setChecking(true);
    const timer = setTimeout(async () => {
      try {
        const exists = await app.checkRepo(cleanName);
        if (alive) setTaken(exists);
      } catch {
        if (alive) setTaken(null);
      } finally {
        if (alive) setChecking(false);
      }
    }, 450);
    return () => {
      alive = false;
      clearTimeout(timer);
      setChecking(false);
    };
  }, [app.checkRepo, cleanName, mode, validName, remoteReady]);

  const previewUrl = useMemo(() => {
    if (mode === "root") return `https://${rootRepo.toLowerCase()}/`;
    return `https://${login.toLowerCase()}.github.io/${cleanName || "…"}/`;
  }, [mode, rootRepo, login, cleanName]);

  const consentsReady = allSetupConsentsGiven(consents);
  const missingConsents = missingSetupConsents(consents);
  const canCreate =
    app.busy === "" &&
    remoteReady &&
    consentsReady &&
    (mode === "root" ? rootAvailable : validName && !checking && taken === false);

  const selectedCapSummary = selectedCaps.slice(0, 3).map((item) => (locale === "en" ? item.labelEn : item.label));

  return (
    <div className="center">
      <div className="card auth-card setup-card">
        {app.site && (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            style={{ marginBottom: 8, paddingLeft: 0 }}
            onClick={app.cancelSetup}
          >
            ← {t("setup.back")}
          </button>
        )}
        <OfflineBanner online={app.online} />
        <h1>{app.site ? t("setup.newTitle") : t("setup.title")}</h1>
        <p>{app.site ? t("setup.newLede") : t("setup.lede")}</p>

        <div className="stack">
          <div className="field" role="radiogroup" aria-labelledby="setup-address-label">
            <span id="setup-address-label" className="field-label">{t("setup.rootLabel")} / {t("setup.subLabel")}</span>
            <div className="stack stack--tight">
              <label className="item" style={{ cursor: rootAvailable ? "pointer" : "not-allowed" }}>
                <input
                  type="radio"
                  name="mode"
                  checked={mode === "root"}
                  disabled={!rootAvailable}
                  onChange={() => setMode("root")}
                />
                <div className="grow">
                  <div className="title">{t("setup.rootLabel")}</div>
                  <div className="meta mono">https://{rootRepo.toLowerCase()}/</div>
                  <div className="meta">{t("setup.rootNote")}</div>
                </div>
                <span className={`badge ${rootAvailable ? "ok" : "bad"}`}>
                  {rootAvailable ? t("setup.free") : t("setup.taken")}
                </span>
              </label>

              <label className="item" style={{ cursor: "pointer" }}>
                <input type="radio" name="mode" checked={mode === "sub"} onChange={() => setMode("sub")} />
                <div className="grow">
                  <div className="title">{t("setup.subLabel")}</div>
                  <div className="meta mono">https://{login.toLowerCase()}.github.io/…/</div>
                  <div className="meta">{t("setup.subNote")}</div>
                </div>
                {mode === "sub" && remoteReady && validName && (
                  checking ? (
                    <span className="badge">{t("setup.checking")}</span>
                  ) : taken === true ? (
                    <span className="badge bad">{t("setup.taken")}</span>
                  ) : taken === false ? (
                    <span className="badge ok">{t("setup.free")}</span>
                  ) : null
                )}
              </label>
            </div>
          </div>

          {mode === "sub" && (
            <div className="field">
              <label htmlFor="repo-name">{t("setup.repoName")}</label>
              <input
                id="repo-name"
                name="repo-name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={SUGGESTED_REPO}
                autoComplete="off"
                spellCheck={false}
                autoCapitalize="off"
                inputMode="url"
                aria-invalid={(name.trim() !== "" && (!validName || taken === true)) || undefined}
                aria-describedby={app.error ? "repo-name-status setup-error" : "repo-name-status"}
              />
              <div className="row" id="repo-name-status" aria-live="polite">
                <span className="hint grow mono">{previewUrl}</span>
                {!remoteReady ? (
                  <span className="badge">{remoteBlockedReason}</span>
                ) : !validName ? (
                  <span className="badge">{t("setup.invalidName")}</span>
                ) : checking ? (
                  <span className="badge">{t("setup.checking")}</span>
                ) : taken === true ? (
                  <span className="badge bad">{t("setup.taken")}</span>
                ) : taken === false ? (
                  <span className="badge ok">{t("setup.free")}</span>
                ) : null}
              </div>
            </div>
          )}

          {!rootAvailable && (
            <div className="banner warn">
              <div>{t("setup.renameHint")}</div>
              <a
                className="small"
                href={`https://github.com/${login}/${rootRepo}/settings`}
                target="_blank"
                rel="noreferrer"
              >
                {t("setup.openSettings")} ↗
              </a>
            </div>
          )}

          <section className="setup-theme-summary" aria-labelledby="setup-theme-summary-title">
            {selectedTheme && themePreviewSrc(selectedTheme) ? (
              <img
                className="setup-theme-summary__thumb"
                src={themePreviewSrc(selectedTheme)}
                alt={`${selectedTheme.name} ${t("theme.preview")}`}
                width={THEME_THUMB_WIDTH}
                height={THEME_THUMB_HEIGHT}
                loading="lazy"
                decoding="async"
                onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
              />
            ) : (
              <div className="setup-theme-summary__thumb setup-theme-summary__thumb--empty" aria-hidden="true" />
            )}
            <div className="setup-theme-summary__body">
              <p className="label" id="setup-theme-summary-title">{t("nav.theme")}</p>
              <div className="title">{selectedTheme?.name ?? t("theme.loadingThemes")}</div>
              {selectedTheme && roleOf(selectedTheme) && <p className="meta">{roleOf(selectedTheme)}</p>}
              {selectedCapSummary.length > 0 && (
                <p className="meta">
                  {selectedCapSummary.join(" · ")}
                  {selectedCaps.length > selectedCapSummary.length ? ` · +${selectedCaps.length - selectedCapSummary.length}` : ""}
                </p>
              )}
              <button
                type="button"
                className="btn btn--secondary btn--sm setup-theme-summary__toggle"
                aria-expanded={themePickerOpen}
                aria-controls={themePickerOpen ? "setup-theme-picker" : undefined}
                onClick={() => setThemePickerOpen((open) => !open)}
              >
                {themePickerOpen ? t("setup.hideTheme") : t("setup.changeTheme")}
              </button>
            </div>
          </section>

          <p className="hint" id="setup-public-note">{t("setup.publicRepoNote")}</p>

          <fieldset className="setup-consent">
            <legend>{t("setup.consentLegend")}</legend>
            <p className="hint setup-consent__intro">{t("setup.consentIntro")}</p>
            <div className="setup-consent__list">
              {SETUP_CONSENT_KEYS.map((key) => (
                <label className="setup-consent__item" key={key} htmlFor={`setup-consent-${key}`}>
                  <input
                    id={`setup-consent-${key}`}
                    name={`setup-consent-${key}`}
                    type="checkbox"
                    checked={consents[key]}
                    onChange={(event) => setConsents((prev) => withSetupConsent(prev, key, event.target.checked))}
                  />
                  <span className="setup-consent__text">{t(`setup.consent.${key}`)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {!consentsReady && (
            <p className="hint setup-consent__hint" id="setup-consent-hint" role="status" aria-live="polite">
              {t("setup.consentMissing", { n: missingConsents.length })}
            </p>
          )}

          <button
            type="button"
            className="btn btn-primary btn-lg setup-create"
            disabled={!canCreate}
            title={remoteBlockedReason}
            aria-describedby={consentsReady ? "setup-public-note" : "setup-public-note setup-consent-hint"}
            onClick={() => void app.create(mode === "root" ? rootRepo : cleanName, themeId)}
          >
            {app.busy === "create" ? t("setup.creating") : t("setup.create")}
          </button>

          {app.error && (
            <div id="setup-error" className="banner bad" role="alert">
              {app.error}
            </div>
          )}

          {themePickerOpen && (
            <div id="setup-theme-picker" className="setup-theme-picker">
              <div className="field" role="group" aria-labelledby="setup-theme-label">
                <div className="row row--between">
                  <label id="setup-theme-label" className="field-label">{t("setup.chooseTheme")}</label>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => setThemeId(DEFAULT_THEME)}
                  >
                    {t("theme.default")}
                  </button>
                </div>
                <div className="theme-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
                  {app.themes.map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      className={`theme-card ${themeId === theme.id ? "is-current" : ""}`}
                      aria-pressed={themeId === theme.id}
                      onClick={() => setThemeId(theme.id)}
                    >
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
                        <div className="name">{theme.name}</div>
                        {roleOf(theme) && <div className="theme-role">{roleOf(theme)}</div>}
                        {(theme.descriptionEn && locale === "en" ? theme.descriptionEn : theme.description) && <div className="desc">{theme.descriptionEn && locale === "en" ? theme.descriptionEn : theme.description}</div>}
                      </div>
                    </button>
                  ))}
                </div>
                {app.themes.length === 0 && (
                  <span className="hint" role={app.themesError ? "alert" : "status"}>
                    {app.themesError ? t("theme.loadingThemes") : t("theme.loadingThemesShort")}
                    {app.themesError && (
                      <button type="button" className="btn btn--sm btn--ghost" onClick={() => void app.ensureThemes()}>
                        {t("common.retry")}
                      </button>
                    )}
                  </span>
                )}
                {selectedTheme && selectedCaps.length > 0 && (
                  <div className="theme-selected-caps">
                    <p className="small"><strong>{t("theme.selectedCapabilities")}</strong> · {selectedTheme.name}</p>
                    <ul className="theme-cap-list">
                      {selectedCaps.map((item) => (
                        <li key={item.key} className={`theme-cap theme-cap--${item.tier}`}>
                          <span className="theme-cap-tier">{item.tier === "floor" ? t("theme.floor") : t("theme.extra")}</span>
                          <strong>{locale === "en" ? item.labelEn : item.label}</strong>
                          <span className="theme-cap-desc">{locale === "en" ? item.descriptionEn : item.description}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="theme-preserve-notice small" role="note">{t("theme.preserveNotice")}</p>
              </div>
            </div>
          )}

          <div className="field">
            <label htmlFor="setup-connect">{t("setup.connect")}</label>
            <div className="row">
              <input
                id="setup-connect"
                name="existing-site"
                className="input grow"
                placeholder="my-site"
                value={existing}
                onChange={(event) => setExisting(event.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ""))}
                autoComplete="off"
                spellCheck={false}
                autoCapitalize="off"
                inputMode="url"
              />
              <button
                type="button"
                className="btn"
                disabled={!existing.trim() || app.busy !== "" || !remoteReady}
                title={remoteBlockedReason}
                onClick={() => app.connect(existing.trim())}
              >
                {t("setup.connect")}
              </button>
            </div>
          </div>

          <p className="hint">
            {t("setup.url")}: <span className="mono">{previewUrl}</span>
          </p>

          <details className="auth-tour-hint">
            <summary>{t("tour.authHintTitle")}</summary>
            <p className="hint">{t("tour.authHintBody")}</p>
          </details>
        </div>
      </div>
    </div>
  );
}
