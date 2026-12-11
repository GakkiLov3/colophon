import { useEffect, useMemo, useState } from "react";
import { t } from "../lib/i18n";
import { DEFAULT_THEME, SUGGESTED_REPO, userSiteRepo } from "../lib/config";
import type { AppApi } from "../lib/useApp";

export function Setup({ app }: { app: AppApi }) {
  const login = app.setup?.login ?? app.user?.login ?? "";
  const rootRepo = userSiteRepo(login);

  const [rootBlocked, setRootBlocked] = useState(false);
  const rootAvailable = !app.setup?.userSiteExists && !rootBlocked;
  const [mode, setMode] = useState<"root" | "sub">(rootAvailable ? "root" : "sub");
  const [name, setName] = useState(SUGGESTED_REPO);
  const [themeId, setThemeId] = useState(app.themes[0]?.id ?? DEFAULT_THEME);
  const [existing, setExisting] = useState("");

  useEffect(() => {
    void app.ensureThemes();
  }, [app]);
  const [taken, setTaken] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);

  const cleanName = name.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  const validName = /^[a-z0-9][a-z0-9-]*$/.test(cleanName) && cleanName.length >= 2;

  useEffect(() => {
    if (mode !== "sub" || !validName) {
      setTaken(null);
      return;
    }
    let alive = true;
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
  }, [app, cleanName, mode, validName]);

  const previewUrl = useMemo(() => {
    if (mode === "root") return `https://${rootRepo.toLowerCase()}/`;
    return `https://${login.toLowerCase()}.github.io/${cleanName || "…"}/`;
  }, [mode, rootRepo, login, cleanName]);

  const canCreate =
    app.busy === "" &&
    (mode === "root" ? rootAvailable : validName && taken === false);

  return (
    <div className="center">
      <div className="card auth-card" style={{ maxWidth: 560 }}>
        <h1>{t("setup.title")}</h1>
        <p>{t("setup.lede")}</p>

        <div className="stack">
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
            <span className="badge ok">{t("setup.free")}</span>
          </label>

          {mode === "sub" && (
            <div className="field">
              <label htmlFor="repo-name">{t("setup.repoName")}</label>
              <input
                id="repo-name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={SUGGESTED_REPO}
                autoComplete="off"
              />
              <div className="row">
                <span className="hint grow mono">{previewUrl}</span>
                {checking ? (
                  <span className="badge">{t("setup.checking")}</span>
                ) : taken === true ? (
                  <span className="badge bad">{t("setup.taken")}</span>
                ) : taken === false ? (
                  <span className="badge ok">{t("setup.free")}</span>
                ) : null}
              </div>
            </div>
          )}

          {mode === "root" && !rootAvailable && (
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

          <div className="field">
            <label>主题</label>
            <div className="list">
              {app.themes.map((theme) => (
                <label
                  className="item"
                  key={theme.id}
                  style={{ cursor: "pointer", borderColor: themeId === theme.id ? "var(--accent)" : undefined }}
                >
                  <input
                    type="radio"
                    name="theme"
                    checked={themeId === theme.id}
                    onChange={() => setThemeId(theme.id)}
                  />
                  <div className="grow">
                    <div className="title">{theme.name}</div>
                    {theme.description && <div className="meta">{theme.description}</div>}
                  </div>
                  {theme.demo && (
                    <a
                      className="small"
                      href={theme.demo}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(event) => event.stopPropagation()}
                    >
                      演示 ↗
                    </a>
                  )}
                </label>
              ))}
            </div>
            {app.themes.length === 0 && <span className="hint">主题列表没加载出来，刷新一下。</span>}
          </div>

          <button
            className="btn btn-primary btn-lg"
            disabled={!canCreate}
            onClick={async () => {
              const ok = await app.create(mode === "root" ? rootRepo : cleanName, themeId);
              if (!ok && mode === "root") {
                setRootBlocked(true);
                setMode("sub");
              }
            }}
          >
            {app.busy === "create" ? t("setup.creating") : t("setup.create")}
          </button>

          <div className="field">
            <label>{t("setup.connect")}</label>
            <div className="row">
              <input
                className="input grow"
                placeholder="my-site"
                value={existing}
                onChange={(event) => setExisting(event.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ""))}
                autoComplete="off"
              />
              <button
                className="btn"
                disabled={!existing.trim() || app.busy !== ""}
                onClick={() => app.connect(existing.trim())}
              >
                {t("setup.connect")}
              </button>
            </div>
          </div>

          {app.error && (
            <div className="banner bad" role="alert">
              {app.error}
            </div>
          )}

          <p className="hint">
            {t("setup.url")}: <span className="mono">{previewUrl}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
