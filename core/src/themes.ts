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
  /** 主题定位标签（中文），来自 themes.json，与 .site.json 一同校验 */
  role?: string;
  roleEn?: string;
  /** 主题声明的能力 key（与 .site.json#capabilities.provides 保持一致） */
  capabilities?: string[];
}

export interface ThemeCapabilityInfo {
  key: string;
  label: string;
  labelEn: string;
  description: string;
  descriptionEn: string;
  /** 地板能力（所有主题必须提供）或额外能力（主题按需登记） */
  tier: "floor" | "extra";
}

/** 读取主题能力目录（colophon-themes/capabilities.json，单一来源）。 */
export async function getThemeCapabilityCatalog(
  gh: GitHub,
  owner: string,
  repo: string,
  branch = "main",
): Promise<ThemeCapabilityInfo[]> {
  const entry = await gh.request<{ content?: string }>(
    "GET",
    `/repos/${owner}/${repo}/contents/capabilities.json?ref=${encodeURIComponent(branch)}`,
  );
  if (!entry?.content) throw new CoreError("template_unavailable", "主题能力目录 capabilities.json 读不到。");
  let parsed: { capabilities?: unknown };
  try {
    parsed = JSON.parse(fromBase64(entry.content)) as { capabilities?: unknown };
  } catch {
    throw new CoreError("invalid_manifest", "主题能力目录 capabilities.json 不是合法的 JSON。");
  }
  if (!parsed || Array.isArray(parsed) || typeof parsed !== "object" || !Array.isArray(parsed.capabilities) || parsed.capabilities.length === 0) {
    throw new CoreError("invalid_manifest", "主题能力目录 capabilities.json 缺少非空 capabilities 数组。");
  }
  const result: ThemeCapabilityInfo[] = [];
  const seen = new Set<string>();
  for (const item of parsed.capabilities) {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      throw new CoreError("invalid_manifest", "主题能力目录包含非对象条目。");
    }
    const raw = item as Record<string, unknown>;
    const nonEmpty = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
    if (!nonEmpty(raw.key)) throw new CoreError("invalid_manifest", "主题能力目录条目的 key 必须是非空字符串。");
    if (seen.has(raw.key)) throw new CoreError("invalid_manifest", `主题能力目录存在重复 key：${raw.key}`);
    if (!nonEmpty(raw.label) || !nonEmpty(raw.labelEn) || !nonEmpty(raw.description) || !nonEmpty(raw.descriptionEn)) {
      throw new CoreError("invalid_manifest", `主题能力目录条目 ${raw.key} 缺少双语 label / description。`);
    }
    if (raw.tier !== "floor" && raw.tier !== "extra") {
      throw new CoreError("invalid_manifest", `主题能力目录条目 ${raw.key} 的 tier 必须是 floor 或 extra。`);
    }
    seen.add(raw.key);
    result.push({
      key: raw.key,
      label: raw.label,
      labelEn: raw.labelEn,
      description: raw.description,
      descriptionEn: raw.descriptionEn,
      tier: raw.tier,
    });
  }
  if (!result.some((item) => item.tier === "floor")) {
    throw new CoreError("invalid_manifest", "主题能力目录至少需要一项 floor 能力。");
  }
  return result;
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
    return (parsed.themes ?? [])
      .filter((theme) => theme.id && theme.dir)
      .map((theme) => ({
        ...theme,
        ...(typeof theme.role === "string" && theme.role ? { role: theme.role } : {}),
        ...(typeof theme.roleEn === "string" && theme.roleEn ? { roleEn: theme.roleEn } : {}),
        ...(Array.isArray(theme.capabilities) ? { capabilities: theme.capabilities.filter((key) => typeof key === "string") } : {}),
      }));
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
