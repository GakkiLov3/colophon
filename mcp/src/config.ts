export interface RepoRef {
  owner: string;
  repo: string;
}

export interface McpConfig {
  skeleton: RepoRef;
  themes: RepoRef;
}

export const SERVER_NAME = "colophon-mcp";
export const SERVER_VERSION = "1.0.2";

const REPO_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

function isSafeRepoSegment(value: string): boolean {
  return REPO_SEGMENT.test(value) && value !== "." && value !== ".." && !value.endsWith(".git");
}

function repoRef(raw: string | undefined, fallback: RepoRef): RepoRef {
  if (!raw || !raw.trim()) return fallback;
  const trimmed = raw.trim();
  const [owner, repo, extra] = trimmed.split("/");
  if (!owner || !repo || extra !== undefined) return fallback;
  if (!isSafeRepoSegment(owner) || !isSafeRepoSegment(repo)) return fallback;
  return { owner, repo };
}

/** 默认指向官方骨架仓与主题仓；测试 / 自托管可用环境变量覆盖。 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): McpConfig {
  return {
    skeleton: repoRef(env.COLOPHON_SKELETON_REPO, { owner: "GakkiLov3", repo: "colophon-template" }),
    themes: repoRef(env.COLOPHON_THEMES_REPO, { owner: "GakkiLov3", repo: "colophon-themes" }),
  };
}
