import { CoreError } from "./errors";
import { repoApiPath, type GitHub } from "./github";
import type { Site } from "./types";

export interface ActivityCommit {
  sha: string;
  /** ISO 时间戳（commit author date，缺失时退回 committer date） */
  authoredAt: string;
}

export interface SiteActivity {
  commits: ActivityCommit[];
  /** 达到分页上限仍有更多提交时为 true */
  truncated: boolean;
}

export interface ActivityOptions {
  /** 用于测试 / 固定窗口；默认当前时间 */
  now?: Date;
  /** 统计窗口，默认 365 天 */
  days?: number;
  /** 最多翻页数（每页 100 条），默认 5 */
  maxPages?: number;
}

interface CommitItem {
  sha?: string;
  commit?: {
    author?: { date?: string } | null;
    committer?: { date?: string } | null;
  };
  author?: { login?: string } | null;
}

/**
 * 读取站点仓库默认分支上由仓库 owner 提交、最近 12 个月内的提交。
 * 只读公开仓库元数据（public_repo 足够），不引入任何服务端存储。
 * 作者按 API 返回的 author.login 过滤（GitHub 会把通过 OAuth App 创建的提交关联到对应用户）。
 */
export async function getSiteActivity(
  gh: GitHub,
  site: Site,
  options: ActivityOptions = {},
): Promise<SiteActivity> {
  const now = options.now ?? new Date();
  const days = options.days ?? 365;
  const maxPages = Math.max(1, Math.floor(options.maxPages ?? 5));
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs) || !Number.isFinite(days) || days < 0) {
    throw new CoreError("invalid_input", "活跃度统计窗口参数不合法。");
  }
  const sinceMs = nowMs - days * 24 * 60 * 60 * 1000;
  const sinceDate = new Date(sinceMs);
  if (!Number.isFinite(sinceDate.getTime())) {
    throw new CoreError("invalid_input", "活跃度统计窗口参数不合法。");
  }
  const sinceIso = sinceDate.toISOString();
  const untilIso = now.toISOString();
  const owner = site.owner.toLowerCase();
  const bySha = new Map<string, ActivityCommit>();
  let truncated = false;
  let lastPageFull = false;

  const pageQuery = (page: number) =>
    `sha=${encodeURIComponent(site.branch)}` +
    `&since=${encodeURIComponent(sinceIso)}` +
    `&until=${encodeURIComponent(untilIso)}` +
    `&per_page=100&page=${page}`;

  for (let page = 1; page <= maxPages; page += 1) {
    const items = await gh.request<CommitItem[]>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/commits?${pageQuery(page)}`,
    );
    if (!Array.isArray(items) || items.length === 0) {
      lastPageFull = false;
      break;
    }

    for (const item of items) {
      if (!item?.sha) continue;
      const login = item.author?.login?.toLowerCase();
      if (login !== owner) continue;
      const authorRaw = item.commit?.author?.date;
      let authoredAt = typeof authorRaw === "string" ? authorRaw : "";
      let stamp = authoredAt ? new Date(authoredAt).getTime() : Number.NaN;
      if (Number.isNaN(stamp)) {
        // author.date 缺失或不是合法时间时再退回 committer.date；空串不能挡住合法回退
        const committerRaw = item.commit?.committer?.date;
        authoredAt = typeof committerRaw === "string" ? committerRaw : "";
        stamp = authoredAt ? new Date(authoredAt).getTime() : Number.NaN;
      }
      if (!authoredAt || Number.isNaN(stamp)) continue;
      if (stamp < sinceMs || stamp > nowMs) continue;
      bySha.set(item.sha, { sha: item.sha, authoredAt });
    }

    lastPageFull = items.length === 100;
    if (!lastPageFull) break;
  }

  if (lastPageFull) {
    // 多探一页，避免恰好 maxPages × 100 条时误报“只显示最近 N 条”。
    const probe = await gh.request<CommitItem[]>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/commits?${pageQuery(maxPages + 1)}`,
    );
    truncated = Array.isArray(probe) && probe.length > 0;
  }

  const commits = [...bySha.values()].sort(
    (a, b) => new Date(b.authoredAt).getTime() - new Date(a.authoredAt).getTime(),
  );
  return { commits, truncated };
}
