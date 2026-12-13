import { GitHub, toBase64 } from "./github";
import { CoreError } from "./errors";
import type { Change, Site } from "./types";

export interface PublishResult {
  commitSha: string;
  files: number;
}

export interface CommitResult extends PublishResult {
  /** 本次提交的父提交 sha（也就是提交之前分支的 HEAD） */
  previousSha: string;
}

export interface RepoTarget {
  owner: string;
  repo: string;
  branch: string;
}

/** 文本按 UTF-8 编码；二进制（图片、字体）直接给 base64，避免被当文本解码 */
export type FileContent = string | { base64: string };

export interface FileChange {
  path: string;
  /** null 表示删除 */
  content: FileContent | null;
}

interface RefResponse {
  object: { sha: string };
}

interface CommitResponse {
  sha: string;
  tree: { sha: string };
}

interface TreeResponse {
  sha: string;
}

/**
 * 一次发布 = 一次 commit。
 * 逐文件调 Contents API 会产生 N 个 commit、触发 N 次构建，这是 0.1 最容易踩的坑。
 */
export async function publish(gh: GitHub, site: Site, changes: Change[]): Promise<PublishResult | null> {
  const effective = dedupe(changes);
  if (effective.length === 0) return null;

  for (const change of effective) assertAllowedPath(site, change.path);

  return commitChanges(gh, site, effective, buildMessage(effective));
}

export interface CommitOptions {
  /** 指定期望的父提交 sha；若分支已前进则拒绝提交且不重试（防止基于过期 diff 误删） */
  expectedParentSha?: string;
}

/** 底层：把任意文件集合写成一个 commit（建站时复制主题也走这里） */
export async function commitChanges(
  gh: GitHub,
  target: RepoTarget,
  changes: FileChange[],
  message: string,
): Promise<PublishResult> {
  const { commitSha, files } = await commitChangesDetailed(gh, target, changes, message);
  return { commitSha, files };
}

/** 底层：同 commitChanges，同时返回提交前的 HEAD sha（给回退后的撤销提示用） */
export async function commitChangesDetailed(
  gh: GitHub,
  target: RepoTarget,
  changes: FileChange[],
  message: string,
  options?: CommitOptions,
): Promise<CommitResult> {
  const effective = dedupe(changes);
  const maxAttempts = options?.expectedParentSha ? 1 : 2;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await commitOnce(gh, target, effective, message, options?.expectedParentSha);
    } catch (error) {
      const retryable = error instanceof CoreError && (error.status === 409 || error.status === 422);
      if (!retryable) throw error;
      if (attempt === maxAttempts - 1) {
        const msg = options?.expectedParentSha
          ? "仓库刚才有新提交，回退清单已过期，请关闭后重新比对。"
          : "仓库刚被改动过，再试一次就好。";
        throw new CoreError("commit_conflict", msg, { details: error.details });
      }
    }
  }
  throw new CoreError("commit_conflict");
}

async function commitOnce(
  gh: GitHub,
  target: RepoTarget,
  changes: FileChange[],
  message: string,
  expectedParentSha?: string,
): Promise<CommitResult> {
  const base = `/repos/${target.owner}/${target.repo}`;

  const ref = await gh.request<RefResponse>("GET", `${base}/git/ref/heads/${target.branch}`);
  const parentSha = ref.object.sha;
  if (expectedParentSha && parentSha !== expectedParentSha) {
    throw new CoreError("commit_conflict", "仓库刚才有新提交，回退清单已过期，请关闭后重新比对。", {
      details: { expectedParentSha, parentSha },
    });
  }
  const parent = await gh.request<CommitResponse>("GET", `${base}/git/commits/${parentSha}`);

  const entries = await mapLimit(changes, 6, async (change) => {
    if (change.content === null) {
      return { path: change.path, mode: "100644" as const, type: "blob" as const, sha: null };
    }
    const blob = await gh.request<{ sha: string }>("POST", `${base}/git/blobs`, {
      content: typeof change.content === "string" ? toBase64(change.content) : change.content.base64,
      encoding: "base64",
    });
    return { path: change.path, mode: "100644" as const, type: "blob" as const, sha: blob.sha };
  });

  const tree = await gh.request<TreeResponse>("POST", `${base}/git/trees`, {
    base_tree: parent.tree.sha,
    tree: entries,
  });

  const commit = await gh.request<CommitResponse>("POST", `${base}/git/commits`, {
    message,
    tree: tree.sha,
    parents: [parentSha],
  });

  await gh.request("PATCH", `${base}/git/refs/heads/${target.branch}`, {
    sha: commit.sha,
    force: false,
  });

  return { commitSha: commit.sha, previousSha: parentSha, files: changes.length };
}

function buildMessage(changes: Change[]): string {
  const created = changes.filter((change) => change.content !== null).length;
  const deleted = changes.length - created;
  const parts = [`${created} ${created === 1 ? "file" : "files"}`];
  if (deleted > 0) parts.push(`delete ${deleted}`);
  return `colophon: update ${changes.length} (${parts.join(", ")})`;
}

function dedupe<T extends { path: string }>(changes: T[]): T[] {
  const map = new Map<string, T>();
  for (const change of changes) map.set(change.path, change);
  return [...map.values()];
}

/** 只允许改内容区，防止 agent 或 UI 误伤主题代码 */
function assertAllowedPath(site: Site, path: string): void {
  if (path.startsWith("/") || path.includes("..") || path.includes("\\")) {
    throw new CoreError("invalid_input", `不安全的路径：${path}`);
  }
  const roots = [
    site.manifest.content.posts,
    site.manifest.content.projects,
    site.manifest.content.profile,
  ].map((root) => root.replace(/^\/+|\/+$/g, ""));

  const allowed = roots.some((root) => path === root || path.startsWith(`${root}/`));
  if (!allowed) {
    throw new CoreError("invalid_input", `Colophon 只改内容文件，不碰 ${path}。`);
  }
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  async function worker(): Promise<void> {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      const item = items[index];
      if (item === undefined) continue;
      results[index] = await fn(item);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

const IMAGE_EXT = /^(png|jpe?g|gif|webp|svg|avif)$/i;

export interface UploadImageOptions {
  /** 原始文件名，只用它的扩展名 */
  name: string;
  base64: string;
}

/** 把图片提交到 public/uploads/，返回站内路径（以 / 开头） */
export async function uploadImage(gh: GitHub, site: Site, options: UploadImageOptions): Promise<string> {
  const ext = options.name.split(".").pop() ?? "";
  if (!IMAGE_EXT.test(ext)) throw new CoreError("invalid_input", "只支持 png / jpg / gif / webp / svg / avif。");

  const bytes = options.base64.replace(/\s+/g, "");
  if (bytes.length > 7_000_000) throw new CoreError("invalid_input", "图片太大了，控制在 5MB 以内。");

  const file = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.${ext.toLowerCase()}`;
  const path = `public/uploads/${file}`;

  await commitChanges(
    gh,
    { owner: site.owner, repo: site.repo, branch: site.branch },
    [{ path, content: { base64: bytes } }],
    `colophon: upload ${file}`,
  );

  return `/uploads/${file}`;
}
