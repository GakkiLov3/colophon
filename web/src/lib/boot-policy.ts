/** 启动/定位站点时对错误的纯分类，便于无 DOM 单测。 */
export function errorCode(error: unknown): string {
  if (typeof error !== "object" || error === null || !("code" in error)) return "";
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : "";
}

/** 这些错误表示记住的站点确实不在了/不是可编辑的 Colophon 站点，才能删除 SITE_KEY。 */
export function isPermanentSiteError(error: unknown): boolean {
  const code = errorCode(error);
  return (
    code === "not_found" ||
    code === "repo_archived" ||
    code === "not_colophon_site" ||
    code === "invalid_manifest"
  );
}

/** 只有认证/权限错误才清 token 并回到登录页。 */
export function isUnauthorizedError(error: unknown): boolean {
  const code = errorCode(error);
  return code === "unauthorized" || code === "forbidden";
}
