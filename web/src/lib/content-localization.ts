import {
  CONTENT_LANGUAGES,
  normalizeContentLang,
  type ContentTranslation,
} from "@colophon/core";

export const PRIMARY_VIEW = "__primary__";

export function languageLabel(code: string, uiLocale: "zh" | "en"): string {
  const item = CONTENT_LANGUAGES.find((entry) => entry.code === code);
  if (!item) return code;
  return uiLocale === "en" ? item.labelEn : item.label;
}

/** 主语言默认站点语言；旧内容没有 lang 或写入了非法值时回退到站点默认语言。 */
export function resolvePrimaryLanguage(
  existing: string | undefined,
  siteDefault: string | undefined,
  siteLanguages: string[] = [],
): string {
  const normalizedExisting = existing ? normalizeContentLang(existing) : "";
  if (normalizedExisting) return normalizedExisting;
  const normalizedDefault = siteDefault ? normalizeContentLang(siteDefault) : "";
  if (normalizedDefault) return normalizedDefault;
  const first = siteLanguages.map((code) => normalizeContentLang(code)).find(Boolean);
  return first || "zh_CN";
}

/** 新译文从主语言复制标题、摘要与完整 Markdown 正文（含图片 / 视频 / 公式）；已存在或非法语言返回 null。 */
export function addTranslationCopy(
  primary: Pick<ContentTranslation, "title" | "description" | "body">,
  translations: Record<string, ContentTranslation> | undefined,
  locale: string,
): Record<string, ContentTranslation> | null {
  const canonical = normalizeContentLang(locale);
  if (!canonical) return null;
  const current = translations ?? {};
  if (current[canonical]) return null;
  return {
    ...current,
    [canonical]: {
      title: primary.title,
      description: primary.description,
      body: primary.body,
    },
  };
}

export function removeTranslation(
  translations: Record<string, ContentTranslation> | undefined,
  locale: string,
): Record<string, ContentTranslation> | undefined {
  if (!translations || !translations[locale]) return translations;
  const next = { ...translations };
  delete next[locale];
  return Object.keys(next).length > 0 ? next : undefined;
}

export function updateTranslation(
  translations: Record<string, ContentTranslation> | undefined,
  locale: string,
  patch: Partial<ContentTranslation>,
): Record<string, ContentTranslation> | undefined {
  const current = translations?.[locale];
  if (!current) return translations;
  return {
    ...(translations ?? {}),
    [locale]: { ...current, ...patch },
  };
}
