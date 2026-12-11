export type Mode = "light" | "dark" | "system";

const KEY = "colophon.mode";
const query = () => window.matchMedia("(prefers-color-scheme: dark)");

export function getMode(): Mode {
  const stored = localStorage.getItem(KEY);
  return stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
}

export function resolve(mode: Mode): "light" | "dark" {
  return mode === "dark" || (mode === "system" && query().matches) ? "dark" : "light";
}

export function applyMode(mode: Mode = getMode()): void {
  document.documentElement.dataset.theme = resolve(mode);
  const meta = document.querySelector('meta[name="theme-color"]');
  const color = resolve(mode) === "dark" ? "#171716" : "#ffffff";
  if (meta) meta.setAttribute("content", color);
}

export function setMode(mode: Mode): void {
  localStorage.setItem(KEY, mode);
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
  mql.addEventListener("change", handler);
  return () => mql.removeEventListener("change", handler);
}

export const NEXT_MODE: Record<Mode, Mode> = { light: "dark", dark: "system", system: "light" };
