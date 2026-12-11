import { GitHub, toBase64 } from "./github";
import { CoreError } from "./errors";
import type { Change, Site } from "./types";

export interface PublishResult {
  commitSha: string;
  files: number;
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

  const message = buildMessage(effective);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await commitOnce(gh, site, effective, message);
    } catch (error) {
      const retryable = error instanceof CoreError && (error.status === 409 || error.status === 422);
      if (!retryable) throw error;
      if (attempt === 1) {
        throw new CoreError("commit_conflict", "仓库刚被改动过，再点一次发布就好。", { details: error.details });
      }
    }
  }
  return null;
}

async function commitOnce(
  gh: GitHub,
  site: Site,
  changes: Change[],
  message: string,
): Promise<PublishResult> {
  const base = `/repos/${site.owner}/${site.repo}`;

  const ref = await gh.request<RefResponse>("GET", `${base}/git/ref/heads/${site.branch}`);
  const parentSha = ref.object.sha;
  const parent = await gh.request<CommitResponse>("GET", `${base}/git/commits/${parentSha}`);

  const entries = await Promise.all(
    changes.map(async (change) => {
      if (change.content === null) {
        return { path: change.path, mode: "100644" as const, type: "blob" as const, sha: null };
      }
      const blob = await gh.request<{ sha: string }>("POST", `${base}/git/blobs`, {
        content: toBase64(change.content),
        encoding: "base64",
      });
      return { path: change.path, mode: "100644" as const, type: "blob" as const, sha: blob.sha };
    }),
  );

  const tree = await gh.request<TreeResponse>("POST", `${base}/git/trees`, {
    base_tree: parent.tree.sha,
    tree: entries,
  });

  const commit = await gh.request<CommitResponse>("POST", `${base}/git/commits`, {
    message,
    tree: tree.sha,
    parents: [parentSha],
  });

  await gh.request("PATCH", `${base}/git/refs/heads/${site.branch}`, {
    sha: commit.sha,
    force: false,
  });

  return { commitSha: commit.sha, files: changes.length };
}

function buildMessage(changes: Change[]): string {
  const created = changes.filter((change) => change.content !== null).length;
  const deleted = changes.length - created;
  const parts = [`${created} ${created === 1 ? "file" : "files"}`];
  if (deleted > 0) parts.push(`delete ${deleted}`);
  return `colophon: update ${changes.length} (${parts.join(", ")})`;
}

function dedupe(changes: Change[]): Change[] {
  const map = new Map<string, Change>();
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
