export type Mode = "light" | "dark" | "system";

const KEY = "colophon.mode";
const query = () => window.matchMedia("(prefers-color-scheme: dark)");

export function getMode(): Mode {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(KEY);
  } catch {
    stored = null;
  }
  return stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
}

export function resolve(mode: Mode): "light" | "dark" {
  return mode === "dark" || (mode === "system" && query().matches) ? "dark" : "light";
}

export function applyMode(mode: Mode = getMode()): void {
  if (typeof document === "undefined") return;
  const resolved = resolve(mode);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", resolved === "dark" ? "#151a17" : "#f3efe6");
}

export function setMode(mode: Mode): void {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // 存储不可用时仍然切换当前页面的明暗
  }
  applyMode(mode);
}

/** 跟随系统时，系统切换要实时生效 */
export function watchSystem(onChange: () => void): () => void {
  const mql = query();
  const handler = () => {
    if (getMode() === "system") {
      applyMode("system");
      onChange();
    }
  };
  if (typeof mql.addEventListener === "function") {
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }
  // Safari < 14 只实现了旧的 MediaQueryList.addListener
  mql.addListener(handler);
  return () => mql.removeListener(handler);
}

export const NEXT_MODE: Record<Mode, Mode> = { light: "dark", dark: "system", system: "light" };
