import { CoreError } from "./errors";
import type { GitHub } from "./github";
import type { RepoTarget } from "./publish";

/**
 * 多设备并发保护的基础原语。
 * GitHub 仓库是唯一事实来源：每次写之前先记住当时的 HEAD，
 * 提交时带上 expectedParentSha；HEAD 前进后由调用方重新比对变更路径。
 */

export interface CommitConflictInfo {
  /** 本地修改基于的 HEAD（提交时携带的 expectedParentSha） */
  expectedParentSha: string;
  /** 远端当前 HEAD */
  currentParentSha: string;
  /** 本地这次要改的文件路径 */
  localPaths: string[];
  /** 远端从 expected 到当前改动过的路径 */
  remotePaths: string[];
  /** 两边都改了的路径（没有行级合并，整文件算冲突） */
  conflictingPaths: string[];
  /** 只有本地改、远端没碰的路径 */
  nonConflictingPaths: string[];
  /** 远端改了、本地没碰的路径 */
  remoteOnlyPaths: string[];
  /** 目录树读不到或被截断时保守处理：所有本地路径都按冲突处理 */
  conservative?: boolean;
}

interface TreeEntry {
  path?: string;
  type?: string;
  sha?: string;
}

interface TreeResponse {
  tree?: TreeEntry[];
  truncated?: boolean;
}

export interface CommitConflictDetails {
  expectedParentSha?: string;
  parentSha?: string;
  [key: string]: unknown;
}

/** 读取分支当前 HEAD sha */
export async function getBranchHead(gh: GitHub, target: RepoTarget): Promise<string> {
  const ref = await gh.request<{ object?: { sha?: string } } | null>(
    "GET",
    `/repos/${target.owner}/${target.repo}/git/ref/heads/${target.branch}`,
  );
  const sha = ref?.object?.sha;
  if (!sha) throw new CoreError("unknown", "读不到仓库当前版本。");
  return sha;
}

async function readBlobMap(
  gh: GitHub,
  target: RepoTarget,
  sha: string,
): Promise<{ map: Map<string, string>; truncated: boolean }> {
  const tree = await gh.request<TreeResponse>(
    "GET",
    `/repos/${target.owner}/${target.repo}/git/trees/${encodeURIComponent(sha)}?recursive=1`,
  );
  const map = new Map<string, string>();
  for (const entry of tree.tree ?? []) {
    if (entry.type === "blob" && typeof entry.path === "string") {
      map.set(entry.path, typeof entry.sha === "string" ? entry.sha : "");
    }
  }
  return { map, truncated: tree.truncated === true };
}

function diffBlobMaps(before: Map<string, string>, after: Map<string, string>): string[] {
  const changed: string[] = [];
  for (const [path, sha] of before) {
    if (after.get(path) !== sha) changed.push(path);
  }
  for (const path of after.keys()) {
    if (!before.has(path)) changed.push(path);
  }
  return changed.sort();
}

/**
 * 比较 expectedParentSha 与当前 HEAD。
 * 若 HEAD 没动返回 null；否则返回远端变更路径与本地路径的冲突划分。
 * 目录树太大或读取失败时保守地把所有本地路径视为冲突，绝不静默覆盖。
 */
export async function inspectCommitConflict(
  gh: GitHub,
  target: RepoTarget,
  expectedParentSha: string,
  localPaths: string[],
): Promise<CommitConflictInfo | null> {
  const currentParentSha = await getBranchHead(gh, target);
  const local = [...new Set(localPaths)].sort();
  if (currentParentSha === expectedParentSha) return null;

  let remotePaths: string[] = [];
  let conservative = false;
  try {
    const [before, after] = await Promise.all([
      readBlobMap(gh, target, expectedParentSha),
      readBlobMap(gh, target, currentParentSha),
    ]);
    if (before.truncated || after.truncated) {
      conservative = true;
    } else {
      remotePaths = diffBlobMaps(before.map, after.map);
    }
  } catch {
    conservative = true;
  }

  const remoteSet = new Set(remotePaths);
  const localSet = new Set(local);
  const conflictingPaths = conservative ? local : local.filter((path) => remoteSet.has(path));
  const nonConflictingPaths = conservative ? [] : local.filter((path) => !remoteSet.has(path));
  const remoteOnlyPaths = conservative ? [] : remotePaths.filter((path) => !localSet.has(path));

  return {
    expectedParentSha,
    currentParentSha,
    localPaths: local,
    remotePaths: conservative ? [] : [...remotePaths].sort(),
    conflictingPaths,
    nonConflictingPaths,
    remoteOnlyPaths,
    ...(conservative ? { conservative: true } : {}),
  };
}

/** 判断错误是不是可恢复的并发冲突（HEAD 已前进 / 提交被拒绝） */
export function isCommitConflict(error: unknown): boolean {
  return error instanceof CoreError && error.code === "commit_conflict";
}
