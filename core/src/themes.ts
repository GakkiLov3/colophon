import { fromBase64, GitHub } from "./github";
import { CoreError } from "./errors";
import type { SiteManifest } from "./types";
import { parseManifestText } from "./validate";

export interface ThemeInfo {
  id: string;
  name: string;
  description?: string;
  descriptionEn?: string;
  demo?: string;
  /** 主题缩略图的公开地址 */
  thumb?: string;
  /** 主题目录，例如 themes/fuwari */
  dir: string;
}

interface TreeEntry {
  path: string;
  type: "blob" | "tree" | "commit";
  sha: string;
}

const SKIP = [/^\.github\//, /^node_modules\//, /^dist\//, /^dist-test\//, /^\.build\//, /^\.astro\//, /^\.git\//];

/** 读主题集合仓根目录的 themes.json */
export async function getThemeRegistry(
  gh: GitHub,
  owner: string,
  repo: string,
  branch = "main",
): Promise<ThemeInfo[]> {
  const entry = await gh.request<{ content?: string; type?: string }>(
    "GET",
    `/repos/${owner}/${repo}/contents/themes.json?ref=${encodeURIComponent(branch)}`,
  );
  if (!entry?.content) throw new CoreError("template_unavailable", "主题清单 themes.json 读不到。");
  try {
    const parsed = JSON.parse(fromBase64(entry.content)) as { themes?: ThemeInfo[] };
    return (parsed.themes ?? []).filter((theme) => theme.id && theme.dir);
  } catch {
    throw new CoreError("invalid_manifest", "themes.json 不是合法的 JSON。");
  }
}

/** 读取一套主题的清单（.site.json），只取 manifest，不暴露主题目录给 MCP 输出 */
export async function getThemeManifest(
  gh: GitHub,
  owner: string,
  repo: string,
  dir: string,
  branch = "main",
): Promise<SiteManifest> {
  if (typeof dir !== "string") {
    throw new CoreError("template_unavailable", "主题目录不合法。");
  }
  const cleanDir = dir.replace(/^\/+|\/+$/g, "");
  if (!cleanDir || cleanDir.split("/").some((part) => !part || part === "." || part === ".." || part.includes("\\"))) {
    throw new CoreError("template_unavailable", "主题目录不合法。");
  }
  const encodedDir = cleanDir.split("/").map(encodeURIComponent).join("/");
  let entry: { content?: string };
  try {
    entry = await gh.request<{ content?: string }>(
      "GET",
      `/repos/${owner}/${repo}/contents/${encodedDir}/.site.json?ref=${encodeURIComponent(branch)}`,
    );
  } catch (error) {
    if (error instanceof CoreError && error.code === "not_found") {
      throw new CoreError("invalid_manifest", "目标主题缺少 .site.json。");
    }
    throw error;
  }
  if (!entry?.content) throw new CoreError("invalid_manifest", "目标主题缺少 .site.json。");
  let raw: string;
  try {
    raw = fromBase64(entry.content);
  } catch {
    throw new CoreError("invalid_manifest", "目标主题的 .site.json 编码不合法。");
  }
  return parseManifestText(raw);
}

/** 读取一套主题的全部文件（路径已去掉主题目录前缀） */
export async function getThemeFiles(
  gh: GitHub,
  owner: string,
  repo: string,
  dir: string,
  branch = "main",
): Promise<{ path: string; content: { base64: string } }[]> {
  const prefix = dir.replace(/\/+$/, "") + "/";
  const tree = await gh.request<{ tree: TreeEntry[]; truncated?: boolean }>(
    "GET",
    `/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
  );
  if (tree.truncated) throw new CoreError("unknown", "主题仓库太大，GitHub 返回了截断的目录树。");

  const blobs = tree.tree.filter(
    (entry) =>
      entry.type === "blob" &&
      entry.path.startsWith(prefix) &&
      !SKIP.some((pattern) => pattern.test(entry.path.slice(prefix.length))),
  );

  const files = await mapLimit(blobs, 6, async (entry) => {
    const blob = await gh.request<{ content: string }>(
      "GET",
      `/repos/${owner}/${repo}/git/blobs/${entry.sha}`,
    );
    // 保留 base64 原样，图片/字体不会被 UTF-8 解码破坏
    return { path: entry.path.slice(prefix.length), content: { base64: blob.content.replace(/\s+/g, "") } };
  });

  return files;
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

/** 只列路径，不读内容——用来清理旧主题留下的文件 */
export async function getThemePaths(
  gh: GitHub,
  owner: string,
  repo: string,
  dir: string,
  branch = "main",
): Promise<string[]> {
  const prefix = dir.replace(/\/+$/, "") + "/";
  const tree = await gh.request<{ tree: TreeEntry[] }>(
    "GET",
    `/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
  );
  return tree.tree
    .filter((entry) => entry.type === "blob" && entry.path.startsWith(prefix))
    .map((entry) => entry.path.slice(prefix.length))
    .filter((path) => !SKIP.some((pattern) => pattern.test(path)));
}
