/**
 * URL whitelists for the WYSIWYG editor.
 *
 * Two concerns are kept separate:
 * - DOM rendering / user-entered links: strict whitelist, reject dangerous schemes,
 *   protocol-relative URLs and backslash tricks; relative paths and #fragments are fine.
 * - Markdown round-trip: preserve existing relative/fragment URLs verbatim so opening
 *   and saving an article never destroys `#section`, `./file.pdf` or `./diagram.png`.
 */

function encodeUrlSpaces(value: string): string {
  return value.replace(/\s/g, (char) => encodeURIComponent(char));
}

function hasUnsafeChars(value: string): boolean {
  // Backslashes are normalized to slashes by WHATWG URL for special schemes and
  // could turn `/\evil.example` into a protocol-relative external URL.
  return /[\\\u0000-\u001f\u007f]/.test(value);
}

function hasScheme(value: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(value);
}

function isSafeHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

/** Render-time resource whitelist: http(s), site-relative `/...`, or relative paths. */
export function safeImageSrc(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw || hasUnsafeChars(raw) || raw.startsWith("//")) return "";
  if (hasScheme(raw)) return isSafeHttpUrl(raw) ? encodeUrlSpaces(raw) : "";
  return encodeUrlSpaces(raw);
}

/** Render-time navigation whitelist for links and the link panel. */
export function safeLinkHref(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw || hasUnsafeChars(raw) || raw.startsWith("//")) return "";
  if (hasScheme(raw)) {
    if (isSafeHttpUrl(raw)) return encodeUrlSpaces(raw);
    if (/^mailto:/i.test(raw) && raw.length > "mailto:".length && raw.includes("@")) return encodeUrlSpaces(raw);
    return "";
  }
  return encodeUrlSpaces(raw);
}

/**
 * Preserve a Markdown URL for serialization. Dangerous schemes / backslashes are
 * neutralized; relative paths, fragments and mailto/http(s) survive unchanged.
 */
export function serializeLinkMarkdownUrl(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw || hasUnsafeChars(raw) || raw.startsWith("//")) return "";
  if (hasScheme(raw)) {
    if (isSafeHttpUrl(raw)) return encodeUrlSpaces(raw);
    if (/^mailto:/i.test(raw)) return encodeUrlSpaces(raw);
    return "";
  }
  return encodeUrlSpaces(raw);
}

export function serializeImageMarkdownUrl(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw || hasUnsafeChars(raw) || raw.startsWith("//")) return "";
  if (hasScheme(raw)) return isSafeHttpUrl(raw) ? encodeUrlSpaces(raw) : "";
  return encodeUrlSpaces(raw);
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

export interface EditorImageContext {
  /** Published site URL including trailing slash (e.g. https://user.github.io/repo/). */
  siteUrl?: string | undefined;
  /** Repo raw base URL including trailing slash (e.g. https://raw.githubusercontent.com/o/r/main/). */
  rawRepoBase?: string | undefined;
}

/**
 * Resolve a Markdown image path for display inside the Studio (which lives on a
 * different origin than the student's published site). The stored Markdown path
 * stays untouched.
 */
export function resolveEditorImageSrc(src: string, context: EditorImageContext | null | undefined): string {
  if (!context || !src) return src;
  if (isSafeHttpUrl(src) || src.startsWith("//") || hasScheme(src)) return src;
  const siteUrl = context.siteUrl ? (context.siteUrl.endsWith("/") ? context.siteUrl : `${context.siteUrl}/`) : "";
  if (src.startsWith("/uploads/") && context.rawRepoBase) {
    const rawBase = context.rawRepoBase.endsWith("/") ? context.rawRepoBase : `${context.rawRepoBase}/`;
    return new URL(`public/${src.replace(/^\/+/, "")}`, rawBase).href;
  }
  if (!siteUrl) return src;
  if (src.startsWith("/")) return new URL(src.replace(/^\/+/, ""), siteUrl).href;
  return new URL(src, siteUrl).href;
}
