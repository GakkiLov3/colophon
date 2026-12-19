/** Service Worker 与应用壳构建的纯策略函数：可在 Node 测试中直接验证。 */

export const SHELL_CACHE_PREFIX = "colophon-shell-";

export function cacheNameFor(buildHash) {
  const hash = String(buildHash || "").trim();
  if (!/^[a-z0-9-]{4,64}$/i.test(hash)) throw new Error("invalid build hash");
  return `${SHELL_CACHE_PREFIX}${hash}`;
}

/** 返回 true 表示 Service Worker 必须直接放行，不接管也不缓存。 */
export function shouldBypassRequest({
  url,
  method = "GET",
  hasAuthorization = false,
  origin = "",
} = {}) {
  if (String(method).toUpperCase() !== "GET") return true;
  if (hasAuthorization) return true;
  let parsed;
  try {
    parsed = new URL(String(url), origin || "https://colophon.invalid");
  } catch {
    return true;
  }
  if (origin && parsed.origin !== origin) return true;
  if (parsed.pathname === "/api" || parsed.pathname.startsWith("/api/")) return true;
  if (parsed.searchParams.has("code") || parsed.searchParams.has("error")) return true;
  return false;
}

export function isAppNavigation(pathname) {
  return pathname === "/app" || pathname === "/app/" || pathname === "/app/index.html";
}

export const PRECACHE_FORBIDDEN_PATHS = [
  /^\/api(?:\/|$)/,
  /^\/mcp(?:\/|$)/,
  /^\/landing(?:\/|$)/,
  /^\/og\.png$/,
  /^\/changelog\.json$/,
];

/** 预缓存白名单条目必须是本站根路径文件、无查询串、非敏感路径。 */
export function isAllowedPrecacheEntry(entry) {
  if (typeof entry !== "string" || !entry.startsWith("/") || entry.startsWith("//")) return false;
  if (entry.includes("?") || entry.includes("#") || entry.includes("\\")) return false;
  if (entry.split("/").some((part) => part === "." || part === "..")) return false;
  try {
    if (decodeURIComponent(entry) !== entry) return false;
  } catch {
    return false;
  }
  return !PRECACHE_FORBIDDEN_PATHS.some((pattern) => pattern.test(entry));
}

/** 从 Vite manifest 的 app 入口递归收集 JS/CSS 与动态 chunk 的 dist 相对路径。 */
export function collectAppEntryAssets(manifest, entryKey = "app/index.html") {
  if (!manifest || typeof manifest !== "object") throw new Error("manifest missing");
  const entry = manifest[entryKey];
  if (!entry || typeof entry !== "object") throw new Error(`manifest entry missing: ${entryKey}`);
  const files = new Set();
  const visited = new Set();
  const visit = (key) => {
    if (visited.has(key)) return;
    visited.add(key);
    const item = manifest[key];
    if (!item || typeof item !== "object") return;
    if (typeof item.file === "string" && item.file) files.add(item.file);
    if (Array.isArray(item.css)) {
      for (const css of item.css) if (typeof css === "string" && css) files.add(css);
    }
    if (Array.isArray(item.imports)) for (const ref of item.imports) visit(ref);
    if (Array.isArray(item.dynamicImports)) for (const ref of item.dynamicImports) visit(ref);
  };
  visit(entryKey);
  return [...files].sort();
}
