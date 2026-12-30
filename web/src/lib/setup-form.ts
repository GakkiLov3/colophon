/** 仓库名输入即时清洗：小写、去空白与非法字符，并限制在 GitHub 的 39 位上限内。 */
export function normalizeRepoInput(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9-]/g, "").replace(/^-+/, "").slice(0, 39);
}

/** 合法仓库名：2–39 位小写字母、数字或连字符，首尾必须是字母或数字。 */
export function isValidRepoName(name: string): boolean {
  return /^[a-z0-9][a-z0-9-]{0,37}[a-z0-9]$/.test(name);
}

/** 根地址不可选时的横幅类型：现有 Colophon 主站只提示子路径；其它占用才建议去 GitHub 改名。 */
export function setupRootNoticeKind(userSiteIsColophon: boolean | undefined): "colophon-site" | "rename" {
  return userSiteIsColophon ? "colophon-site" : "rename";
}
