import { encodeRefPath, fromBase64, GitHub, repoApiPath, toBase64 } from "./github";
import { CoreError } from "./errors";
import { commitChangesDetailed, type CommitResult } from "./publish";
import type { Site, SiteManifest } from "./types";
import { normalizeLangOption } from "./options";
import { parseManifestText } from "./validate";

export type PublishKind = "publish" | "theme" | "rollback" | "settings" | "other";

export interface PublishEntry {
  sha: string;
  short: string;
  /** ISO 时间（提交作者时间） */
  date: string;
  message: string;
  /** 改了几个文件；从提交信息里读，读不到就是 0 */
  files: number;
  kind: PublishKind;
  url: string;
}

interface RawCommit {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: { date: string } | null;
    committer: { date: string } | null;
  };
}

const KIND_PREFIX = "colophon:";

/** 把提交信息翻译成"这是哪一种发布"，以及改了几个文件 */
export function describeCommit(message: string): { kind: PublishKind; files: number } {
  const line = message.split("\n")[0]?.trim() ?? "";
  if (!line.startsWith(KIND_PREFIX)) return { kind: "other", files: 0 };
  const rest = line.slice(KIND_PREFIX.length).trim();

  if (rest.startsWith("switch theme")) return { kind: "theme", files: 0 };
  if (rest.startsWith("apply theme")) return { kind: "theme", files: 0 };
  if (rest.startsWith("update theme")) return { kind: "theme", files: 0 };
  if (rest.startsWith("roll back to")) return { kind: "rollback", files: 0 };
  if (rest.startsWith("upload ")) return { kind: "publish", files: 1 };
  if (rest.startsWith("update site options")) return { kind: "settings", files: 1 };
  if (rest.startsWith("agent update")) {
    const match = rest.match(/^agent update\b.*\((\d+)\s+files?/);
    return { kind: "publish", files: match ? Number(match[1]) : 0 };
  }

  // 真实消息可能是 "update 3 (2 files, delete 1)" —— 不能要求右括号紧跟 files
  const match = rest.match(/^update\s+\d+\s+\((\d+)\s+files?/);
  if (match) return { kind: "publish", files: Number(match[1]) };
  return { kind: "publish", files: 0 };
}

/** 最近的提交历史（包含用户自己或 agent 直接提交的，标成 kind: other） */
export async function listPublishes(gh: GitHub, site: Site, limit = 20): Promise<PublishEntry[]> {
  const cappedLimit = Math.max(1, Math.floor(limit));
  const maxPages = Math.min(10, Math.ceil(cappedLimit / 100));
  const entries: PublishEntry[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const pageQuery = page === 1 ? "" : `&page=${page}`;
    const data = await gh.request<RawCommit[] | null>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/commits?per_page=100&sha=${encodeURIComponent(site.branch)}${pageQuery}`,
    );
    if (!Array.isArray(data) || data.length === 0) break;
    for (const commit of data) {
      if (!commit || typeof commit.sha !== "string") continue;
      const message = commit.commit?.message ?? "";
      const { kind, files } = describeCommit(message);
      entries.push({
        sha: commit.sha,
        short: commit.sha.slice(0, 7),
        date: commit.commit?.author?.date ?? commit.commit?.committer?.date ?? "",
        message: message.split("\n")[0] ?? "",
        files,
        kind,
        url: commit.html_url ?? "",
      });
      if (entries.length >= cappedLimit) return entries;
    }
    if (data.length < 100) break;
  }
  return entries;
}

/** 回退只碰内容区；整站回退（含主题代码）不做，避免把可执行位等东西一并改掉 */

export interface RollbackFile {
  path: string;
  sha: string;
}

export interface TreeDiff {
  /** 需要写入的文件（restore + overwrite 的合集，兼容旧调用方） */
  write: RollbackFile[];
  /** 目标版本有、当前没有 → 会恢复 */
  restore: RollbackFile[];
  /** 两边都有但内容不同 → 会覆盖 */
  overwrite: RollbackFile[];
  /** 目标版本里没有、需要删掉的文件 */
  remove: string[];
  /** 当前内容区文件总数（用来判断删除是否超过一半） */
  currentCount: number;
}

export interface RollbackPlan extends TreeDiff {
  /** 比对时分支 HEAD 的不可变提交 sha（执行回退时校验未漂移，防止未确认删除） */
  baseSha: string;
  /** 本次回退会不会删掉当前已发布的小笺（需要确认） */
  removesNotes: boolean;
}

export interface RollbackOptions {
  /** 来自确认弹窗的 baseSha；若执行前仓库已前进，则拒绝执行 */
  expectedBaseSha?: string;
}

export type RollbackResult = CommitResult;

/** 删除 ≥3 个文件，或删除数量超过当前内容总数一半时，需要输入确认词才能执行 */
export function requiresTypedRollbackConfirm(
  plan: Pick<RollbackPlan, "remove" | "currentCount"> & { removesNotes?: boolean },
): boolean {
  const removed = plan.remove.length;
  if (removed === 0) return false;
  if (plan.removesNotes) return true;
  if (removed >= 3) return true;
  return plan.currentCount > 0 && removed * 2 > plan.currentCount;
}

interface TreeEntry {
  path: string;
  type: "blob" | "tree" | "commit";
  sha: string;
}

/**
 * 内容区包含哪些路径。回退默认只碰这些，避免把后来的主题升级一起退掉。
 */
export function contentRoots(site: Site): string[] {
  const trim = (value: string) => value.replace(/^\/+|\/+$/g, "");
  const notesRoot = typeof site.manifest.content.notes === "string" ? trim(site.manifest.content.notes) : "";
  return [
    trim(site.manifest.content.posts),
    trim(site.manifest.content.projects),
    ...(notesRoot ? [notesRoot] : []),
    trim(site.manifest.content.profile),
    "src/data/site.json",
  ];
}

/** 纯函数：比对两棵树的 sha，算出要恢复、覆盖、删掉什么 */
export function diffTrees(
  current: Map<string, string>,
  target: Map<string, string>,
): TreeDiff {
  const restore: RollbackFile[] = [];
  const overwrite: RollbackFile[] = [];
  const remove: string[] = [];
  for (const [path, sha] of target) {
    const existing = current.get(path);
    if (existing === undefined) restore.push({ path, sha });
    else if (existing !== sha) overwrite.push({ path, sha });
  }
  for (const path of current.keys()) {
    if (!target.has(path)) remove.push(path);
  }
  restore.sort((a, b) => a.path.localeCompare(b.path));
  overwrite.sort((a, b) => a.path.localeCompare(b.path));
  remove.sort((a, b) => a.localeCompare(b));
  const write = [...overwrite, ...restore].sort((a, b) => a.path.localeCompare(b.path));
  return { write, restore, overwrite, remove, currentCount: current.size };
}

async function readTree(gh: GitHub, site: Site, ref: string): Promise<Map<string, string>> {
  const tree = await gh.request<{ tree: TreeEntry[]; truncated?: boolean }>(
    "GET",
    `${repoApiPath(site.owner, site.repo)}/git/trees/${encodeRefPath(ref)}?recursive=1`,
  );
  if (tree.truncated) throw new CoreError("unknown", "仓库太大，GitHub 返回了截断的目录树，暂时没法回退。");
  const map = new Map<string, string>();
  for (const entry of tree.tree) {
    if (entry.type === "blob") map.set(entry.path, entry.sha);
  }
  return map;
}

function isContentPath(path: string, roots: string[]): boolean {
  return roots.some((root) => path === root || path.startsWith(`${root}/`));
}

interface ManifestRootsAt {
  id: string;
  name: string;
  posts: string;
  projects: string;
  profile: string;
  notes: string;
  roots: string[];
  manifest: SiteManifest;
}

/** 读某个提交里的 .site.json，用来判断那一版的内容目录和主题身份 */
async function manifestRootsAt(gh: GitHub, site: Site, sha: string): Promise<ManifestRootsAt | null> {
  try {
    const entry = await gh.request<{ content?: string; encoding?: string } | null>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/contents/.site.json?ref=${encodeURIComponent(sha)}`,
    );
    if (!entry?.content) return null;
    const manifest = parseManifestText(fromBase64(entry.content));
    const trim = (value: string | undefined) => (typeof value === "string" ? value.replace(/^\/+|\/+$/g, "") : "");
    const posts = trim(manifest.content?.posts);
    const projects = trim(manifest.content?.projects);
    const profile = trim(manifest.content?.profile);
    const notes = trim(manifest.content?.notes);
    const roots = [posts, projects, profile, notes, "src/data/site.json"].filter((item) => item.length > 0);
    return {
      id: typeof manifest.id === "string" ? manifest.id : "",
      name: typeof manifest.name === "string" ? manifest.name : "",
      posts,
      projects,
      profile,
      notes,
      roots,
      manifest,
    };
  } catch (error) {
    if (
      error instanceof CoreError &&
      (error.code === "invalid_manifest" ||
        error.code === "unauthorized" ||
        error.code === "forbidden" ||
        error.code === "rate_limited" ||
        error.code === "network")
    ) {
      throw error;
    }
    return null;
  }
}

/** 算一次回退会改动什么，给确认框用（不写任何东西） */
export async function planRollback(gh: GitHub, site: Site, targetSha: string): Promise<RollbackPlan> {
  const detailed = await planRollbackWithManifest(gh, site, targetSha);
  return detailed.plan;
}

async function planRollbackWithManifest(
  gh: GitHub,
  site: Site,
  targetSha: string,
): Promise<{ plan: RollbackPlan; currentManifest: SiteManifest }> {
  // 先锁定分支当前 HEAD 的不可变提交 sha，再按这个提交解析“当前”清单；
  // 不信任调用方传入的 site.manifest（会话中可能已过期，会绕过跨主题保护）。
  const ref = await gh.request<{ object?: { sha?: string } } | null>(
    "GET",
    `${repoApiPath(site.owner, site.repo)}/git/ref/heads/${encodeRefPath(site.branch)}`,
  );
  const baseSha = ref?.object?.sha;
  if (!baseSha) throw new CoreError("unknown", "读不到仓库当前版本，暂时没法回退。");

  const currentManifest = await manifestRootsAt(gh, site, baseSha);
  if (!currentManifest) {
    throw new CoreError("unknown", "读不出当前版本的内容目录，为了不误删文章，先不回退。", {
      details: { baseSha },
    });
  }
  const currentRoots = currentManifest.roots;
  const currentDirs = {
    posts: currentManifest.posts,
    projects: currentManifest.projects,
    profile: currentManifest.profile,
    notes: currentManifest.notes,
  };

  // 跨主题回退：内容目录或主题身份不同，直接回退会把当前内容/主题设置弄乱，所以拒绝并说清楚。
  // notes 是 0.4 后加入的可选目录：仅当两边都声明且不同才算跨主题；一边没有 notes 时允许回退（该版本本来就没有小笺）。
  let targetRoots: ManifestRootsAt;
  {
    const found = await manifestRootsAt(gh, site, targetSha);
    if (!found) {
      // 读不到那一版的清单就不能冒险：宁可拒绝，也不能把现有内容删光
      throw new CoreError(
        "unknown",
        "读不出这一版的内容目录（那一版可能还没有 .site.json），为了不误删文章，先不回退。",
        { details: { targetSha } },
      );
    }
    targetRoots = found;
    const notesDiffer = currentDirs.notes !== "" && targetRoots.notes !== "" && currentDirs.notes !== targetRoots.notes;
    const currentId = currentManifest.id;
    const themeDiffers = currentId !== "" && targetRoots.id !== "" && currentId !== targetRoots.id;
    const differs =
      themeDiffers ||
      targetRoots.posts !== currentDirs.posts ||
      targetRoots.projects !== currentDirs.projects ||
      targetRoots.profile !== currentDirs.profile ||
      notesDiffer;
    if (differs) {
      throw new CoreError(
        "unknown",
        "这一版是用另一套主题发布的，直接回退会删掉或弄乱现有内容。请先切回那套主题再回退。",
        { details: { targetRoots: targetRoots.roots, roots: currentRoots } },
      );
    }
  }

  const roots = [...new Set([...currentRoots, ...targetRoots.roots])];
  const keep = (path: string) => isContentPath(path, roots);

  const targetMap = await Promise.all([
    readTree(gh, site, baseSha),
    readTree(gh, site, targetSha),
  ]);

  const currentFiles = new Map([...targetMap[0]].filter(([path]) => keep(path)));
  const targetFiles = new Map([...targetMap[1]].filter(([path]) => keep(path)));
  const diff = diffTrees(currentFiles, targetFiles);
  const removesNotes =
    currentDirs.notes !== "" &&
    diff.remove.some((path) => path === currentDirs.notes || path.startsWith(`${currentDirs.notes}/`));
  return { plan: { ...diff, baseSha, removesNotes }, currentManifest: currentManifest.manifest };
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

/**
 * 回退 = 用目标版本的内容新建一次提交。
 * 不 reset、不 force push：历史留得住，被删掉的内容也能再退回来。
 */
export async function rollbackTo(
  gh: GitHub,
  site: Site,
  targetSha: string,
  options?: RollbackOptions,
): Promise<RollbackResult> {
  const { plan, currentManifest } = await planRollbackWithManifest(gh, site, targetSha);
  if (options?.expectedBaseSha && plan.baseSha !== options.expectedBaseSha) {
    throw new CoreError("commit_conflict", "仓库刚才有新提交，回退清单已过期，请关闭后重新比对。", {
      details: { expectedBaseSha: options.expectedBaseSha, baseSha: plan.baseSha },
    });
  }
  if (plan.write.length === 0 && plan.remove.length === 0) {
    throw new CoreError("unknown", "这个版本和当前内容一样，不需要回退。");
  }

  const blobs = await mapLimit(plan.write, 6, async (item) => {
    const blob = await gh.request<{ content?: string; encoding?: string } | null>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/git/blobs/${encodeURIComponent(item.sha)}`,
    );
    if (!blob || typeof blob.content !== "string") {
      throw new CoreError("unknown", "读不到目标版本的文件内容，请稍后重试。");
    }
    if (item.path === "src/data/site.json") {
      // 回退恢复的站点选项可能来自旧版本：按当前 HEAD 真实 manifest 丢掉不支持的语言。
      try {
        const parsed = JSON.parse(fromBase64(blob.content)) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const normalized = normalizeLangOption(parsed as Record<string, unknown>, currentManifest);
          return {
            path: item.path,
            content: { base64: toBase64(`${JSON.stringify(normalized, null, 2)}\n`) },
          };
        }
      } catch {
        // 旧文件损坏时保持原字节，由用户处理
      }
    }
    return { path: item.path, content: { base64: blob.content.replace(/\s+/g, "") } };
  });

  return commitChangesDetailed(
    gh,
    { owner: site.owner, repo: site.repo, branch: site.branch },
    [
      ...blobs,
      ...plan.remove.map((path) => ({ path, content: null })),
    ],
    `colophon: roll back to ${targetSha.slice(0, 7)}`,
    {
      expectedParentSha: plan.baseSha,
      conflictMessage: "仓库刚才有新提交，回退清单已过期，请关闭后重新比对。",
    },
  );
}
