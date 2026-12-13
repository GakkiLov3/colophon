import { fromBase64, GitHub } from "./github";
import { CoreError } from "./errors";
import { commitChanges, type PublishResult } from "./publish";
import type { Site } from "./types";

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
  if (rest.startsWith("roll back to")) return { kind: "rollback", files: 0 };
  if (rest.startsWith("upload ")) return { kind: "publish", files: 1 };
  if (rest.startsWith("update site options")) return { kind: "settings", files: 1 };

  // 真实消息可能是 "update 3 (2 files, delete 1)" —— 不能要求右括号紧跟 files
  const match = rest.match(/^update\s+\d+\s+\((\d+)\s+files?/);
  if (match) return { kind: "publish", files: Number(match[1]) };
  return { kind: "publish", files: 0 };
}

/** 最近的发布历史（只列我们自己写的 commit，别把别人的提交混进来） */
export async function listPublishes(gh: GitHub, site: Site, limit = 20): Promise<PublishEntry[]> {
  const data = await gh.request<RawCommit[]>(
    "GET",
    `/repos/${site.owner}/${site.repo}/commits?per_page=100&sha=${encodeURIComponent(site.branch)}`,
  );
  const entries: PublishEntry[] = [];
  for (const commit of data) {
    const message = commit.commit.message ?? "";
    const { kind, files } = describeCommit(message);
    entries.push({
      sha: commit.sha,
      short: commit.sha.slice(0, 7),
      date: commit.commit.author?.date ?? commit.commit.committer?.date ?? "",
      message: message.split("\n")[0] ?? "",
      files,
      kind,
      url: commit.html_url,
    });
    if (entries.length >= limit) break;
  }
  return entries;
}

/**
 * "content" 是界面上唯一的用法：只回退内容区。
 * "all" 保留给以后，但要注意 publish.ts 会把文件模式统一写成 100644，可执行位会丢。
 */
export type RollbackMode = "content" | "all";

export interface RollbackPlan {
  /** 需要写入（或覆盖）的文件，按目标版本的 blob 内容 */
  write: { path: string; sha: string }[];
  /** 目标版本里没有、需要删掉的文件 */
  remove: string[];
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
  const trim = (value: string) => value.replace(/\/+$/, "");
  return [
    trim(site.manifest.content.posts),
    trim(site.manifest.content.projects),
    trim(site.manifest.content.profile),
    "src/data/site.json",
  ];
}

/** 纯函数：比对两棵树的 sha，算出要写什么、删什么 */
export function diffTrees(
  current: Map<string, string>,
  target: Map<string, string>,
): RollbackPlan {
  const write: { path: string; sha: string }[] = [];
  const remove: string[] = [];
  for (const [path, sha] of target) {
    if (current.get(path) !== sha) write.push({ path, sha });
  }
  for (const path of current.keys()) {
    if (!target.has(path)) remove.push(path);
  }
  return { write, remove };
}

async function readTree(gh: GitHub, site: Site, ref: string): Promise<Map<string, string>> {
  const tree = await gh.request<{ tree: TreeEntry[]; truncated?: boolean }>(
    "GET",
    `/repos/${site.owner}/${site.repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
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

/** 读某个提交里的 .site.json，用来判断那一版的内容目录 */
async function manifestRootsAt(gh: GitHub, site: Site, sha: string): Promise<string[] | null> {
  try {
    const entry = await gh.request<{ content?: string; encoding?: string }>(
      "GET",
      `/repos/${site.owner}/${site.repo}/contents/.site.json?ref=${encodeURIComponent(sha)}`,
    );
    if (!entry?.content) return null;
    const raw = fromBase64(entry.content);
    const manifest = JSON.parse(raw) as { content?: { posts?: string; projects?: string; profile?: string } };
    const trim = (value: string) => value.replace(/\/+$/, "");
    const roots = [
      manifest.content?.posts,
      manifest.content?.projects,
      manifest.content?.profile,
      "src/data/site.json",
    ].filter((item): item is string => typeof item === "string" && item.length > 0);
    return roots.map(trim);
  } catch {
    return null;
  }
}

/** 算一次回退会改动什么，给确认框用（不写任何东西） */
export async function planRollback(
  gh: GitHub,
  site: Site,
  targetSha: string,
  mode: RollbackMode = "content",
): Promise<RollbackPlan> {
  const roots = contentRoots(site);

  // 跨主题回退：内容目录不一样，直接回退会把当前内容全删掉，所以拒绝并说清楚
  if (mode === "content") {
    const targetRoots = await manifestRootsAt(gh, site, targetSha);
    if (targetRoots) {
      const differs =
        targetRoots.length !== roots.length || targetRoots.some((root, index) => root !== roots[index]);
      if (differs) {
        throw new CoreError(
          "unknown",
          "这一版是用另一套主题发布的，内容目录和现在不同（旧版可能把文章放在别处），直接回退会删掉现有文章。请先切回那套主题再回退。",
          { details: { targetRoots, roots } },
        );
      }
    }
  }

  const keep = (path: string) => (mode === "all" ? !path.startsWith(".github/") : isContentPath(path, roots));

  const [currentAll, targetAll] = await Promise.all([
    readTree(gh, site, site.branch),
    readTree(gh, site, targetSha),
  ]);

  const current = new Map([...currentAll].filter(([path]) => keep(path)));
  const target = new Map([...targetAll].filter(([path]) => keep(path)));
  return diffTrees(current, target);
}

/**
 * 回退 = 用目标版本的内容新建一次提交。
 * 不 reset、不 force push：历史留得住，被删掉的内容也能再退回来。
 */
export async function rollbackTo(
  gh: GitHub,
  site: Site,
  targetSha: string,
  mode: RollbackMode = "content",
): Promise<PublishResult> {
  const plan = await planRollback(gh, site, targetSha, mode);
  if (plan.write.length === 0 && plan.remove.length === 0) {
    throw new CoreError("unknown", "这个版本和当前内容一样，不需要回退。");
  }

  const blobs = await Promise.all(
    plan.write.map(async (item) => {
      const blob = await gh.request<{ content: string; encoding: string }>(
        "GET",
        `/repos/${site.owner}/${site.repo}/git/blobs/${item.sha}`,
      );
      return { path: item.path, content: { base64: blob.content.replace(/\s+/g, "") } };
    }),
  );

  return commitChanges(
    gh,
    { owner: site.owner, repo: site.repo, branch: site.branch },
    [
      ...blobs,
      ...plan.remove.map((path) => ({ path, content: null })),
    ],
    `colophon: roll back to ${targetSha.slice(0, 7)}`,
  );
}
