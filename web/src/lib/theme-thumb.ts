export const THEME_THUMB_WIDTH = 1440;
export const THEME_THUMB_HEIGHT = 900;

const LOCAL_THUMBS: Record<string, string> = {
  fuwari: "/landing/theme-fuwari-light.png",
  firefly: "/landing/theme-firefly-light.png",
  gyoza: "/landing/theme-gyoza-light.png",
  whono: "/landing/theme-whono-light.png",
  constructa: "/landing/theme-constructa-light.png",
  starfolio: "/landing/theme-starfolio-light.png",
  misthaven: "/landing/theme-misthaven-light.png",
  zaggonaut: "/landing/theme-zaggonaut-light.png",
  multiterm: "/landing/theme-multiterm-light.png",
  sphere: "/landing/theme-sphere-light.png",
  cactus: "/landing/theme-cactus-light.png",
};

export function themePreviewSrc(theme: { id: string; thumb?: string }): string {
  return LOCAL_THUMBS[theme.id] ?? theme.thumb ?? "";
}
