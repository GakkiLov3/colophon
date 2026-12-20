/** 站点设置教程外链的单一来源：内容在 colophon-demo（林小满示例站），App 只拼接静态地址、不请求内容。 */

export type GuideTopic = "seo" | "analytics";

export const GUIDE_BASE_URL = "https://gakkilov3.github.io/colophon-demo";

const GUIDE_PATHS: Record<GuideTopic, { zh: string; en: string }> = {
  seo: {
    zh: "/posts/colophon-search-console-guide/",
    en: "/en/posts/colophon-search-console-guide/",
  },
  analytics: {
    zh: "/posts/colophon-goatcounter-guide/",
    en: "/en/posts/colophon-goatcounter-guide/",
  },
};

export function buildGuideUrl(topic: GuideTopic, locale: string): string {
  const language = locale.toLowerCase().startsWith("zh") ? "zh" : "en";
  return `${GUIDE_BASE_URL}${GUIDE_PATHS[topic][language]}`;
}
