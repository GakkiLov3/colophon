import { useEffect, useState } from "react";
import { setLocale, t, type Locale } from "../lib/i18n";
import { applyMode, getMode, resolve, setMode as persistMode, type Mode } from "../lib/theme";
import { UpdatesButton } from "./UpdatesButton";

export function AuthTools({ locale, onLocale }: { locale: Locale; onLocale: (next: Locale) => void }) {
  const [mode, setModeState] = useState<Mode>(() => getMode());
  const resolved = resolve(mode);

  useEffect(() => {
    applyMode(mode);
    // 系统明暗变化时，登录页也跟随刷新
    const mql = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mql) return;
    const onChange = () => {
      if (getMode() === "system") applyMode("system");
    };
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [mode]);

  const cycle = () => {
    const next: Mode = resolved === "dark" ? "light" : "dark";
    persistMode(next);
    setModeState(next);
  };

  const toggleLabel = resolved === "dark" ? t("mode.toLight") : t("mode.toDark");
  return (
    <div className="auth-tools">
      <UpdatesButton />
      <button type="button" className="icon-btn" onClick={cycle} aria-label={toggleLabel} title={toggleLabel}>
        {resolved === "dark" ? "☀" : "☾"}
      </button>
      <button
        type="button"
        className="icon-btn"
        style={{ width: "auto", padding: "0 10px", fontSize: 13, fontWeight: 600 }}
        aria-label={locale === "zh" ? "Switch to English" : "切换到中文"}
        title={locale === "zh" ? "Switch to English" : "切换到中文"}
        onClick={() => {
          const next: Locale = locale === "zh" ? "en" : "zh";
          setLocale(next);
          onLocale(next);
        }}
      >
        {locale === "zh" ? "EN" : "中文"}
      </button>
    </div>
  );
}
