/**
 * URL whitelists for the WYSIWYG editor (mirror of the theme contract in AGENTS.md §8.4).
 * - resources / images: site-relative `/...` or http(s) only
 * - navigation links: site-relative `/...`, http(s) or mailto
 * Reject protocol-relative `//`, `javascript:`, `data:` and other schemes.
 */

function encodeUrlSpaces(value: string): string {
  return value.replace(/\s/g, (char) => encodeURIComponent(char));
}

function hasUnsafeChars(value: string): boolean {
  // Backslashes are normalized to slashes by WHATWG URL for special schemes and
  // could turn `/\evil.example` into a protocol-relative external URL.
  return /[\\\u0000-\u001f\u007f]/.test(value);
}

export function safeImageSrc(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw || hasUnsafeChars(raw)) return "";
  if (raw.startsWith("//")) return "";
  if (/^https?:\/\//i.test(raw)) return encodeUrlSpaces(raw);
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return "";
  return raw.startsWith("/") ? encodeUrlSpaces(raw) : "";
}

export function safeLinkHref(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw || hasUnsafeChars(raw)) return "";
  if (raw.startsWith("//")) return "";
  if (raw.startsWith("/")) return encodeUrlSpaces(raw);
  if (/^https?:\/\//i.test(raw)) return encodeUrlSpaces(raw);
  if (/^mailto:/i.test(raw) && raw.length > "mailto:".length && raw.includes("@")) return encodeUrlSpaces(raw);
  return "";
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}
