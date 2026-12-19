export interface RepoRef {
  owner: string;
  repo: string;
}

export interface McpConfig {
  skeleton: RepoRef;
  themes: RepoRef;
}

export const SERVER_NAME = "colophon-mcp";
export const SERVER_VERSION = "0.6.12";

function repoRef(raw: string | undefined, fallback: RepoRef): RepoRef {
  if (!raw || !raw.trim()) return fallback;
  const [owner, repo, extra] = raw.trim().split("/");
  if (!owner || !repo || extra !== undefined) return fallback;
  return { owner, repo };
}

/** 默认指向官方骨架仓与主题仓；测试 / 自托管可用环境变量覆盖。 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): McpConfig {
  return {
    skeleton: repoRef(env.COLOPHON_SKELETON_REPO, { owner: "GakkiLov3", repo: "colophon-template" }),
    themes: repoRef(env.COLOPHON_THEMES_REPO, { owner: "GakkiLov3", repo: "colophon-themes" }),
  };
}
