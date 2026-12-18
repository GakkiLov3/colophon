export const THEME_THUMB_WIDTH = 1440;
export const THEME_THUMB_HEIGHT = 900;

const LOCAL_THUMBS: Record<string, string> = {
  fuwari: "/landing/theme-fuwari-light.png",
  cactus: "/landing/theme-cactus-light.png",
  sphere: "/landing/theme-sphere-light.png",
};

export function themePreviewSrc(theme: { id: string; thumb?: string }): string {
  return LOCAL_THUMBS[theme.id] ?? theme.thumb ?? "";
}
