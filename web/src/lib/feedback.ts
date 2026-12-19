export const APP_VERSION = "0.6.12";
export const FEEDBACK_MIN_CHARS = 4;
export const FEEDBACK_MAX_CHARS = 4000;
export const FEEDBACK_MARKER = "<!-- colophon-feedback v1 -->";

export type FeedbackTextError = "empty" | "tooShort" | "tooLong";

export interface FeedbackContext {
  appVersion: string;
  route: string;
  locale: "zh" | "en";
  theme: string | null;
  site: { owner: string; repo: string; url?: string } | null;
  login: string;
  userAgent: string;
  platform: string;
  viewport: { width: number; height: number };
  screen: { width: number; height: number };
  submittedAt: string;
}

/** 用户可见的字数：按 Unicode 码点计数，emoji 不被拆成两个 UTF-16 单元。 */
export function feedbackLength(text: string): number {
  return Array.from(text).length;
}

function oneLine(value: string, max = 300): string {
  const cleaned = value.replace(/\s+/g, " ").trim();
  const chars = Array.from(cleaned);
  return chars.length > max ? `${chars.slice(0, max).join("")}…` : cleaned;
}

export function validateFeedbackText(text: string): FeedbackTextError | null {
  const trimmed = text.trim();
  if (!trimmed) return "empty";
  if (feedbackLength(trimmed) < FEEDBACK_MIN_CHARS) return "tooShort";
  if (feedbackLength(text) > FEEDBACK_MAX_CHARS) return "tooLong";
  return null;
}

/** 从自然语言里的第一句生成 issue 标题；不需要用户单独填标题。 */
export function feedbackTitle(text: string, locale: "zh" | "en"): string {
  const firstLine = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean) ?? "";
  const cleaned = oneLine(
    firstLine
      .replace(/^[\s#>*\-+]+/, "")
      .replace(/^\d+[.)]\s+/, "")
      .replace(/^\d+、\s*/, ""),
    60,
  );
  const fallback = locale === "en" ? "General feedback" : "使用反馈";
  const prefix = locale === "en" ? "[Feedback] " : "[反馈] ";
  return `${prefix}${cleaned || fallback}`;
}

/**
 * 生成公开 issue 正文。这里只拼入用户输入的反馈和明确列出的公开上下文；
 * token、邮箱、本地草稿、localStorage 内容从不进入这个函数的输入。
 */
export function buildFeedbackBody(text: string, context: FeedbackContext): string {
  const normalized = text.trim();
  const login = `@${oneLine(context.login, 80)}`;
  const route = `\`${oneLine(context.route, 160) || "#/"}\``;
  const version = oneLine(context.appVersion, 40);
  const theme = oneLine(context.theme ?? (context.locale === "en" ? "Unknown" : "未知"), 80);
  const siteText = context.site
    ? `${oneLine(`${context.site.owner}/${context.site.repo}`, 140)}${context.site.url ? ` · ${oneLine(context.site.url, 200)}` : ""}`
    : (context.locale === "en" ? "No site selected" : "未选择站点");
  const userAgent = oneLine(context.userAgent, 360) || (context.locale === "en" ? "Unknown" : "未知");
  const platform = oneLine(context.platform, 120) || (context.locale === "en" ? "Unknown" : "未知");
  const submittedAt = oneLine(context.submittedAt, 60);
  if (context.locale === "en") {
    return [
      "## Feedback",
      "",
      normalized,
      "",
      "## Context",
      "",
      `- Submitted by: ${login}`,
      `- Page: ${route}`,
      `- App version: ${version}`,
      `- Interface language: ${context.locale}`,
      `- Current theme: ${theme}`,
      `- Current site: ${siteText}`,
      `- Browser: ${userAgent}`,
      `- Platform: ${platform}`,
      `- Viewport: ${context.viewport.width}×${context.viewport.height}; screen: ${context.screen.width}×${context.screen.height}`,
      `- Submitted at: ${submittedAt}`,
      "",
      FEEDBACK_MARKER,
    ].join("\n");
  }
  return [
    "## 用户反馈",
    "",
    normalized,
    "",
    "## 附带信息",
    "",
    `- 提交者：${login}`,
    `- 页面：${route}`,
    `- 应用版本：${version}`,
    `- 界面语言：${context.locale}`,
    `- 当前主题：${theme}`,
    `- 当前站点：${siteText}`,
    `- 浏览器：${userAgent}`,
    `- 平台：${platform}`,
    `- 视口：${context.viewport.width}×${context.viewport.height}；屏幕：${context.screen.width}×${context.screen.height}`,
    `- 提交时间：${submittedAt}`,
    "",
    FEEDBACK_MARKER,
  ].join("\n");
}

export function buildFeedbackIssue(text: string, context: FeedbackContext): { title: string; body: string } {
  return {
    title: feedbackTitle(text, context.locale),
    body: buildFeedbackBody(text, context),
  };
}
