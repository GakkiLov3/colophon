const LOCAL_THUMBS: Record<string, string> = {
  fuwari: "/landing/theme-fuwari.png",
  cactus: "/landing/theme-cactus.png",
  sphere: "/landing/theme-sphere.png",
};

export function themePreviewSrc(theme: { id: string; thumb?: string }): string {
  return LOCAL_THUMBS[theme.id] ?? theme.thumb ?? "";
}
