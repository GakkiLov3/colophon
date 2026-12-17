import { useEffect, useState } from "react";
import { setLocale, t, type Locale } from "../lib/i18n";
import { UpdatesButton } from "./UpdatesButton";

export function AuthTools({ locale, onLocale }: { locale: Locale; onLocale: (next: Locale) => void }) {
  const [mode, setMode] = useState<"light" | "dark">(() => {
    const stored = (() => { try { return localStorage.getItem("colophon.mode"); } catch { return null; } })();
    if (stored === "light" || stored === "dark") return stored;
    if (typeof document !== "undefined" && document.documentElement.dataset.theme === "dark") return "dark";
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
    return "light";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = mode;
    document.documentElement.style.colorScheme = mode;
  }, [mode]);

  const cycle = () => {
    const next = mode === "dark" ? "light" : "dark";
    setMode(next);
    try { localStorage.setItem("colophon.mode", next); } catch { /* ignore */ }
  };

  return (
    <div className="auth-tools">
      <UpdatesButton />
      <button type="button" className="icon-btn" onClick={cycle} aria-label={t("mode.label")} title={t("mode.label")}>
        {mode === "dark" ? "☀" : "☾"}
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
