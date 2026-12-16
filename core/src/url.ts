/**
 * URL 白名单：core 校验与主题共享实现遵循同一组规则。
 * - 资源（封面、头像、logo、favicon、分享图、banner）：根相对路径 `/...`（但不能是 `//` 或 `/\`）或 http(s) URL
 * - 导航/联系链接：资源规则，或合法 `mailto:` 邮箱地址
 * 任何反斜杠、控制字符、空白、协议相对地址和畸形 scheme 都拒绝。
 */
const CONTROL_OR_BACKSLASH = /[\u0000-\u001f\u007f\\]/;

function cleanUrlInput(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  if (CONTROL_OR_BACKSLASH.test(text) || /\s/.test(text)) return null;
  return text;
}

function isRootRelative(text: string): boolean {
  return text.startsWith("/") && !text.startsWith("//");
}

export function isSafeHttpUrl(value: string): boolean {
  const text = cleanUrlInput(value);
  if (!text || !/^https?:\/\/[^/\s]/i.test(text)) return false;
  try {
    const url = new URL(text);
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname.length > 0;
  } catch {
    return false;
  }
}

export function isSafeAssetUrl(value: string): boolean {
  const text = cleanUrlInput(value);
  if (!text) return false;
  if (isRootRelative(text)) return true;
  return isSafeHttpUrl(text);
}

export function isSafeMailtoUrl(value: string): boolean {
  const text = cleanUrlInput(value);
  if (!text) return false;
  return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+(?:\?[^\s]*)?$/i.test(text);
}

export function isSafeLinkUrl(value: string): boolean {
  const text = cleanUrlInput(value);
  if (!text) return false;
  return isRootRelative(text) || isSafeHttpUrl(text) || isSafeMailtoUrl(text);
}
