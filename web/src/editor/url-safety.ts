/**
 * URL whitelists for the WYSIWYG editor (mirror of the theme contract in AGENTS.md §8.4).
 * - resources / images: site-relative `/...` or http(s) only
 * - navigation links: site-relative `/...`, http(s) or mailto
 * Reject protocol-relative `//`, `javascript:`, `data:` and other schemes.
 */

function encodeUrlSpaces(value: string): string {
  return value.replace(/\s/g, (char) => encodeURIComponent(char));
}

export function safeImageSrc(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (raw.startsWith("//")) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^(https?:)\/\//i.test(raw)) return "";
  if (/^(https?:)\/\//i.test(raw) || raw.startsWith("/")) return encodeUrlSpaces(raw);
  return "";
}

export function safeLinkHref(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (raw.startsWith("//")) return "";
  if (raw.startsWith("/")) return encodeUrlSpaces(raw);
  if (/^(https?:|mailto:)/i.test(raw)) return encodeUrlSpaces(raw);
  return "";
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}
