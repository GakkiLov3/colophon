import { useEffect, useMemo, useRef, useState } from "react";
import { getLocale, t } from "../lib/i18n";
import { THEME_THUMB_HEIGHT, THEME_THUMB_WIDTH, themePreviewSrc } from "../lib/theme-thumb";
import { DEFAULT_THEME, SUGGESTED_REPO, userSiteRepo } from "../lib/config";
import { SETUP_CONSENT_KEYS, allSetupConsentsGiven, initialSetupConsents, missingSetupConsents, withSetupConsent, type SetupConsentState } from "../lib/setup-consent";
import { isValidRepoName, normalizeRepoInput, setupRootNoticeKind } from "../lib/setup-form";
import { themeDescription, themeRole } from "../lib/theme-picker";
import type { AppApi } from "../lib/useApp";
import { OfflineBanner } from "../components/OfflineBanner";
import { ThemePickerDialog } from "../components/ThemePickerDialog";
import { ThemeComparisonDialog } from "../components/ThemeComparisonDialog";

export function Setup({ app, onCreated }: {
  app: AppApi;
  onCreated?: (info: { owner: string; repo: string; hadSite: boolean }) => void;
}) {
  const locale = getLocale();
  const login = app.setup?.login ?? app.user?.login ?? "";
  const rootRepo = userSiteRepo(login);

  const rootAvailable = !app.setup?.userSiteExists;
  const [view, setView] = useState<"create" | "connect">("create");
  const [mode, setMode] = useState<"root" | "sub">(rootAvailable ? "root" : "sub");
  const [name, setName] = useState(SUGGESTED_REPO);
  const [themeId, setThemeId] = useState(DEFAULT_THEME);
  const [existing, setExisting] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [consents, setConsents] = useState<SetupConsentState>(() => initialSetupConsents());
  const [taken, setTaken] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const h1Ref = useRef<HTMLHeadingElement | null>(null);
  const prevViewRef = useRef(view);
  const userPickedThemeRef = useRef(false);
  const remoteReady = app.remoteReady;
  const remoteBlockedReason = app.remoteBlockedReason ?? undefined;

  useEffect(() => {
    void app.ensureThemes();
  }, [app.ensureThemes]);

  useEffect(() => {
    if (!rootAvailable && mode === "root") setMode("sub");
  }, [rootAvailable, mode]);

  useEffect(() => {
    if (app.themes.length === 0 || userPickedThemeRef.current) return;
    if (app.themes.some((theme) => theme.id === themeId)) return;
    if (app.themes.some((theme) => theme.id === DEFAULT_THEME)) setThemeId(DEFAULT_THEME);
  }, [app.themes, themeId]);

  useEffect(() => {
    if (prevViewRef.current === view) return;
    prevViewRef.current = view;
    h1Ref.current?.focus({ preventScroll: true });
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    cardRef.current?.scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" });
  }, [view]);

  const selectedTheme = app.themes.find((theme) => theme.id === themeId);
  const selectedRole = selectedTheme ? themeRole(selectedTheme, locale) : "";
  const selectedDesc = selectedTheme ? themeDescription(selectedTheme, locale) : "";

  const cleanName = name;
  const validName = isValidRepoName(name);

  useEffect(() => {
    if (mode !== "sub" || !validName || !remoteReady) {
      setTaken(null);
      setChecking(false);
      setCheckError(false);
      return;
    }
    let alive = true;
    setTaken(null);
    setChecking(true);
    setCheckError(false);
    const timer = setTimeout(async () => {
      try {
        const exists = await app.checkRepo(cleanName);
        if (alive) setTaken(exists);
      } catch {
        if (alive) {
          setTaken(null);
          setCheckError(true);
        }
      } finally {
        if (alive) setChecking(false);
      }
    }, 450);
    return () => {
      alive = false;
      clearTimeout(timer);
      setChecking(false);
    };
  }, [app.checkRepo, cleanName, mode, validName, remoteReady, retryNonce]);

  const previewUrl = useMemo(() => {
    if (mode === "root") return `https://${rootRepo.toLowerCase()}/`;
    return `https://${login.toLowerCase()}.github.io/${cleanName || "…"}/`;
  }, [mode, rootRepo, login, cleanName]);

  const consentsReady = allSetupConsentsGiven(consents);
  const missingConsents = missingSetupConsents(consents);
  const themeReady = Boolean(selectedTheme) || app.themes.length === 0;
  const canCreate =
    app.busy === "" &&
    remoteReady &&
    consentsReady &&
    themeReady &&
    (mode === "root" ? rootAvailable : validName && !checking && taken === false && !checkError);

  const handleCreate = async () => {
    const hadSite = Boolean(app.site);
    const owner = login;
    const targetRepo = mode === "root" ? rootRepo : cleanName;
    const ok = await app.create(targetRepo, themeId);
    if (ok) onCreated?.({ owner, repo: targetRepo, hadSite });
  };

  return (
    <div className="center">
      <div ref={cardRef} className="card auth-card setup-card">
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

        <div key={view} className={view === "create" ? "setup-face setup-face--forward" : "setup-face setup-face--back"}>
          {view === "create" ? (
            <>
              <h1 tabIndex={-1} ref={h1Ref}>{app.site ? t("setup.newTitle") : t("setup.newTitlePlain")}</h1>
              <p>{app.site ? t("setup.newLede") : t("setup.lede")}</p>

              <div className="stack">
                <div className="field" role="radiogroup" aria-labelledby="setup-address-label">
                  <span id="setup-address-label" className="field-label">{t("setup.addressTypeLabel")}</span>
                  <div className="setup-address-options">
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
                        ) : checkError ? (
                          <span className="badge bad">{t("setup.checkFailed")}</span>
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
                      maxLength={39}
                      onChange={(e) => setName(normalizeRepoInput(e.target.value))}
                      placeholder={SUGGESTED_REPO}
                      autoComplete="off"
                      spellCheck={false}
                      autoCapitalize="off"
                      inputMode="url"
                      aria-invalid={(name !== "" && (!validName || taken === true)) || undefined}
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
                      ) : checkError ? (
                        <span className="setup-inline-status">
                          <span className="badge bad">{t("setup.checkFailed")}</span>
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            onClick={() => setRetryNonce((n) => n + 1)}
                          >
                            {t("common.retry")}
                          </button>
                        </span>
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
                    {setupRootNoticeKind(app.setup?.userSiteIsColophon) === "colophon-site" ? (
                      <div>{t("setup.rootInUseBySite")}</div>
                    ) : (
                      <>
                        <div>{t("setup.renameHint")}</div>
                        <a
                          className="small"
                          href={`https://github.com/${login}/${rootRepo}/settings`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t("setup.openSettings")} ↗
                        </a>
                      </>
                    )}
                  </div>
                )}

                {app.themesError && (
                  <div className="banner bad setup-theme-error" role="alert">
                    <span>{t("theme.loadingThemes")}</span>
                    <button type="button" className="btn btn--sm btn--ghost" onClick={() => void app.ensureThemes()}>
                      {t("common.retry")}
                    </button>
                  </div>
                )}

                <section className="theme-current-card setup-theme-card" aria-labelledby="setup-selected-theme-title">
                  <div className="theme-current-shot">
                    {selectedTheme && themePreviewSrc(selectedTheme) ? (
                      <img
                        src={themePreviewSrc(selectedTheme)}
                        alt={`${selectedTheme.name} ${t("theme.preview")}`}
                        width={THEME_THUMB_WIDTH}
                        height={THEME_THUMB_HEIGHT}
                        loading="lazy"
                        decoding="async"
                        onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
                      />
                    ) : (
                      <div className="theme-picker-thumb--empty" aria-hidden="true" />
                    )}
                  </div>
                  <div className="theme-current-body">
                    <p className="eyebrow">{t("setup.selectedTheme")}</p>
                    <h2 id="setup-selected-theme-title">{selectedTheme?.name ?? (app.themesError ? t("theme.loadingThemes") : t("theme.loadingThemesShort"))}</h2>
                    {selectedRole && <div className="theme-role">{selectedRole}</div>}
                    {selectedTheme && <p className="theme-current-desc">{selectedDesc}</p>}
                    <div className="theme-current-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        aria-haspopup="dialog"
                        disabled={app.busy !== "" || !selectedTheme}
                        onClick={() => {
                          setCompareOpen(false);
                          setPickerOpen(true);
                        }}
                      >
                        {t("setup.changeTheme")}
                      </button>
                      {app.themeCapabilities.length > 0 && app.themes.length > 0 && (
                        <button
                          type="button"
                          className="btn btn--secondary"
                          aria-haspopup="dialog"
                          onClick={() => {
                            setPickerOpen(false);
                            setCompareOpen(true);
                          }}
                        >
                          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                            <path d="M4 6h16M4 12h16M4 18h16M9 4v16" />
                          </svg>
                          {t("theme.compareOpen")}
                        </button>
                      )}
                      {selectedTheme?.demo && (
                        <a className="btn btn--secondary" href={selectedTheme.demo} target="_blank" rel="noopener noreferrer">
                          {t("theme.demo")} ↗
                        </a>
                      )}
                    </div>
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
                  onClick={() => void handleCreate()}
                >
                  {app.busy === "create" ? t("setup.creating") : t("setup.create")}
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 tabIndex={-1} ref={h1Ref}>{t("setup.connectTitle")}</h1>
              <p>{t("setup.connectLede")}</p>

              <div className="stack">
                <div className="field">
                  <label htmlFor="setup-connect">{t("setup.repoName")}</label>
                  <input
                    id="setup-connect"
                    name="existing-site"
                    className="input"
                    placeholder="my-site"
                    value={existing}
                    onChange={(event) => setExisting(event.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ""))}
                    autoComplete="off"
                    spellCheck={false}
                    autoCapitalize="off"
                    inputMode="url"
                    aria-describedby={!remoteReady && remoteBlockedReason ? "setup-connect-blocked" : undefined}
                  />
                </div>

                {!remoteReady && remoteBlockedReason && (
                  <p className="hint" id="setup-connect-blocked" role="status">
                    {remoteBlockedReason}
                  </p>
                )}

                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  disabled={!existing.trim() || app.busy !== "" || !remoteReady}
                  title={remoteBlockedReason}
                  onClick={() => void app.connect(existing.trim())}
                >
                  {app.busy === "connect" ? t("setup.connecting") : t("setup.connectAction")}
                </button>
              </div>
            </>
          )}
        </div>

        {app.error && (
          <div id="setup-error" className="banner bad" role="alert">
            {app.error}
          </div>
        )}

        <button
          type="button"
          className="btn btn--ghost setup-view-switch"
          disabled={app.busy !== ""}
          onClick={() => setView(view === "create" ? "connect" : "create")}
        >
          {view === "create" ? (
            <>
              {t("setup.switchToConnect")}<span aria-hidden="true"> →</span>
            </>
          ) : (
            <>
              <span aria-hidden="true">← </span>{t("setup.switchToCreate")}
            </>
          )}
        </button>

        <ThemePickerDialog
          mode="select"
          open={pickerOpen}
          themes={app.themes}
          capabilities={app.themeCapabilities}
          activeThemeId={themeId}
          pendingThemeId={null}
          onSelect={(id) => {
            userPickedThemeRef.current = true;
            setThemeId(id);
          }}
          onClose={() => setPickerOpen(false)}
        />
        <ThemeComparisonDialog
          open={compareOpen}
          themes={app.themes}
          capabilities={app.themeCapabilities}
          activeThemeId={themeId}
          activeBadgeLabel={t("theme.pickerSelectBadge")}
          onClose={() => setCompareOpen(false)}
        />
      </div>
    </div>
  );
}
