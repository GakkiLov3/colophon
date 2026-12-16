export interface SiteIdentityPayload {
  logo: string;
  favicon: string;
  footer: string;
}

export interface SiteMenuPayload {
  label: string;
  href: string;
}

export interface SiteOptionsPayloadInput {
  identity: SiteIdentityPayload;
  menu: SiteMenuPayload[];
  lang: string;
  languages: string[];
  google: string;
  bing: string;
  robots: boolean;
  analyticsId: string;
  showOnSite: boolean;
  shareImage: string;
}

/**
 * 站点页保存 payload：identity / menu 始终发送，空值由 core 归一为删除键并恢复主题默认。
 */
export function buildSiteOptionsPayload(input: SiteOptionsPayloadInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    "verification.google": input.google,
    "verification.bing": input.bing,
    "features.robots": input.robots,
    "analytics.id": input.analyticsId,
    "analytics.showOnSite": input.showOnSite,
    shareImage: input.shareImage.trim(),
    identity: {
      logo: input.identity.logo.trim(),
      favicon: input.identity.favicon.trim(),
      footer: input.identity.footer.trim(),
    },
    menu: input.menu.map((item) => ({ label: item.label.trim(), href: item.href.trim() })),
  };
  if (input.languages.length > 0 && input.languages.includes(input.lang)) payload.lang = input.lang;
  return payload;
}
