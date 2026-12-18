/**
 * core 的错误只有一种：能被人读懂、能被人修的错误。
 * UI 和 MCP 都按 code 做本地化，message 只是兜底文案。
 */

export type CoreErrorCode =
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "rate_limited"
  | "network"
  | "repo_exists"
  | "repo_archived"
  | "not_colophon_site"
  | "invalid_manifest"
  | "invalid_input"
  | "commit_conflict"
  | "pages_unavailable"
  | "template_unavailable"
  | "unsupported_capability"
  | "unknown";

const HINTS: Partial<Record<CoreErrorCode, string>> = {
  unauthorized: "登录已失效，请重新用 GitHub 登录。",
  forbidden: "这个操作需要的权限没有被授权，请重新授权。",
  not_found: "目标不存在，可能已被改名或删除。",
  rate_limited: "GitHub 限流了，等一分钟再试。",
  network: "连不上 GitHub，检查网络后重试。",
  repo_exists: "这个仓库名已经被占用了，换一个名字，或者先处理旧仓库。",
  repo_archived: "这个站点仓库已经归档，请先在 GitHub 取消归档，再回到 Colophon 编辑。",
  not_colophon_site: "这个仓库不是 Colophon 站点（缺少 .site.json）。",
  invalid_manifest: ".site.json 格式不对，缺少必要字段。",
  invalid_input: "有字段没填对，看下面的提示改一下。",
  commit_conflict: "仓库刚被别处改过，重试一次就好。",
  pages_unavailable: "没能开启 GitHub Pages，稍后重试或到仓库设置里手动开启。",
  template_unavailable: "模板暂时不可用，稍后再试。",
  unsupported_capability: "当前主题不支持这个能力，先在浏览器工作台换到支持它的主题。",
};

export class CoreError extends Error {
  readonly code: CoreErrorCode;
  readonly status?: number;
  readonly details?: unknown;

  constructor(code: CoreErrorCode, message?: string, options?: { status?: number; details?: unknown }) {
    super(message ?? HINTS[code] ?? "出了点问题。");
    this.name = "CoreError";
    this.code = code;
    if (options?.status !== undefined) this.status = options.status;
    if (options?.details !== undefined) this.details = options.details;
  }
}
