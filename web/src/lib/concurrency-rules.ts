import type { Change } from "@colophon/core";

/**
 * 0.3.8 并发保护的纯规则：把草稿基准、自身提交推进与发布后草稿保留逻辑从 hook 中抽出来，
 * 供 useApp 使用并由 web 单测直接覆盖。
 */

/** 新草稿的基准 HEAD：已有草稿基准优先，其次打开表单时的基准，最后才是当前状态 HEAD */
export function choosePendingBase(
  existingBase: string | null,
  formBase: string | null | undefined,
  stateHead: string | null | undefined,
): string | null {
  return existingBase ?? formBase ?? stateHead ?? null;
}

/** 只有自身新提交的父提交正是当前基准时，才能把基准推进到新提交，避免掩盖期间的远端改动 */
export function adoptBaseAfterOwnCommit(
  baseSha: string | null | undefined,
  previousSha: string,
  commitSha: string,
): string | null {
  if (!baseSha) return null;
  return baseSha === previousSha ? commitSha : baseSha;
}

/** 发布成功时保留构建期间新产生或已更新的草稿；只移除这次真正提交的旧内容 */
export function remainingPendingAfterPublish(pending: Change[], submitted: Change[]): Change[] {
  const submittedMap = new Map(submitted.map((item) => [item.path, item.content]));
  return pending.filter((item) => !submittedMap.has(item.path) || submittedMap.get(item.path) !== item.content);
}

/** 发布成功后剩余草稿的基准：这次提交直接基于原草稿基准时推进到新提交，否则保留原基准继续接受冲突检查 */
export function nextPendingBaseAfterPublish(
  remainingCount: number,
  previousBase: string | null | undefined,
  expectedUsed: string | null | undefined,
  commitSha: string,
): string | null {
  if (remainingCount === 0) return null;
  if (previousBase && expectedUsed && expectedUsed === previousBase) return commitSha;
  return previousBase ?? commitSha;
}

/** 采用远端版本时只丢弃真正冲突的路径，其余草稿继续保留 */
export function remainingPendingAfterRemote(pending: Change[], conflictingPaths: string[]): Change[] {
  const discarded = new Set(conflictingPaths);
  return pending.filter((item) => !discarded.has(item.path));
}
