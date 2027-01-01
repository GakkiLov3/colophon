import { encodeRefPath, GitHub, repoApiPath, toBase64 } from "./github";
import { CoreError } from "./errors";
import type { Change, Site } from "./types";
import { normalizeDate, notesEnabled } from "./content";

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
export async function publish(
  gh: GitHub,
  site: Site,
  changes: Change[],
  options?: CommitOptions,
): Promise<PublishResult | null> {
  const effective = dedupe(changes);
  if (effective.length === 0) return null;
  for (const change of effective) {
    assertSafeRepoPath(change.path);
    assertAllowedPath(site, change.path);
  }

  const opts = options
    ? {
        ...options,
        ...(options.expectedParentSha && !options.conflictMessage
          ? { conflictMessage: "仓库刚才有新提交，发布没有覆盖它。请先处理冲突。" }
          : {}),
      }
    : undefined;
  return commitChanges(gh, site, effective, buildMessage(effective), opts);
}

export interface CommitOptions {
  /** 指定期望的父提交 sha；若分支已前进则拒绝提交且不重试（防止基于过期 diff 误删） */
  expectedParentSha?: string;
  /** 提交冲突时的提示文案；不同操作可以给出更具体的说明 */
  conflictMessage?: string;
}

/** 底层：把任意文件集合写成一个 commit（建站时复制主题也走这里） */
export async function commitChanges(
  gh: GitHub,
  target: RepoTarget,
  changes: FileChange[],
  message: string,
  options?: CommitOptions,
): Promise<PublishResult> {
  const { commitSha, files } = await commitChangesDetailed(gh, target, changes, message, options);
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
  for (const change of effective) assertSafeRepoPath(change.path);
  // 写入前重新确认仓库未归档：会话中可能持有旧 site 对象，归档后不能先发 blob/tree 再被 403 拒绝。
  let archived = false;
  try {
    const repoInfo = await gh.request<{ archived?: boolean }>("GET", repoApiPath(target.owner, target.repo));
    archived = Boolean(repoInfo?.archived);
  } catch (error) {
    // 测试桩或仅有写权限的委托令牌可能不暴露仓库元数据端点；此时继续原有流程。
    if (!(error instanceof CoreError && (error.code === "not_found" || error.code === "forbidden"))) throw error;
  }
  if (archived) {
    throw new CoreError("repo_archived", `${target.owner}/${target.repo} 已经归档，请先在 GitHub 取消归档。`, {
      details: { owner: target.owner, repo: target.repo },
    });
  }

  // 不做无父校验的盲目重投：冲突时调用方必须重新读取远端状态并重算 diff，
  // 绝不能把基于旧 HEAD 的删除/修改重放到新 HEAD 上。
  try {
    return await commitOnce(gh, target, effective, message, options?.expectedParentSha, options?.conflictMessage);
  } catch (error) {
    if (error instanceof CoreError && error.code === "commit_conflict") {
      const localPaths = [...new Set(effective.map((change) => change.path))].sort();
      const baseDetails = error.details && typeof error.details === "object" ? { ...error.details } : {};
      const details = {
        ...(options?.expectedParentSha ? { expectedParentSha: options.expectedParentSha } : {}),
        ...baseDetails,
        localPaths,
      };
      const msg =
        options?.conflictMessage ??
        (options?.expectedParentSha
          ? "仓库刚才有新提交，请刷新后重试。"
          : "仓库刚被改动过，请刷新后重试。");
      throw new CoreError("commit_conflict", msg, { details });
    }
    throw error;
  }
}

async function commitOnce(
  gh: GitHub,
  target: RepoTarget,
  changes: FileChange[],
  message: string,
  expectedParentSha?: string,
  conflictMessage?: string,
): Promise<CommitResult> {
  const base = repoApiPath(target.owner, target.repo);
  const refPath = encodeRefPath(target.branch);

  const ref = await gh.request<RefResponse | null>("GET", `${base}/git/ref/heads/${refPath}`);
  const parentSha = ref?.object?.sha;
  if (!parentSha) throw new CoreError("unknown", "读不到仓库当前版本，请稍后重试。");
  if (expectedParentSha && parentSha !== expectedParentSha) {
    const localPaths = [...new Set(changes.map((change) => change.path))].sort();
    throw new CoreError(
      "commit_conflict",
      conflictMessage ?? "仓库刚才有新提交，请刷新后重试。",
      { details: { expectedParentSha, parentSha, localPaths } },
    );
  }
  const parent = await gh.request<CommitResponse | null>("GET", `${base}/git/commits/${parentSha}`);
  const baseTreeSha = parent?.tree?.sha;
  if (!baseTreeSha) throw new CoreError("unknown", "读不到父提交目录树，请稍后重试。");

  interface TreeEntry {
    path: string;
    mode: "100644";
    type: "blob";
    sha?: string | null;
    content?: string;
  }
  // 文本文件直接内联进 create tree 的 content 字段，避免一次换主题 / 建站时
  // 连续 POST 200+ 次 /git/blobs 触发 GitHub secondary rate limit；只有图片、字体等
  // 无法无损按 UTF-8 解码的二进制文件才串行调用 blob API。
  const entries: TreeEntry[] = [];
  const binaryBlobs: { index: number; path: string; base64: string }[] = [];
  for (const change of changes) {
    if (change.content === null) {
      entries.push({ path: change.path, mode: "100644", type: "blob", sha: null });
      continue;
    }
    if (typeof change.content === "string") {
      entries.push({ path: change.path, mode: "100644", type: "blob", content: change.content });
      continue;
    }
    const inline = decodeUtf8Base64(change.content.base64);
    if (inline !== null) {
      entries.push({ path: change.path, mode: "100644", type: "blob", content: inline });
    } else {
      binaryBlobs.push({ index: entries.length, path: change.path, base64: change.content.base64 });
      entries.push({ path: change.path, mode: "100644", type: "blob" });
    }
  }
  for (const binary of binaryBlobs) {
    const blob = await gh.request<{ sha?: string } | null>("POST", `${base}/git/blobs`, {
      content: binary.base64.replace(/\s+/g, ""),
      encoding: "base64",
    });
    if (!blob?.sha) throw new CoreError("unknown", "创建二进制文件对象失败，请稍后重试。");
    entries[binary.index] = { path: binary.path, mode: "100644", type: "blob", sha: blob.sha };
  }

  const tree = await gh.request<TreeResponse | null>("POST", `${base}/git/trees`, {
    base_tree: baseTreeSha,
    tree: entries,
  });
  if (!tree?.sha) throw new CoreError("unknown", "创建目录树失败，请稍后重试。");

  const commit = await gh.request<CommitResponse | null>("POST", `${base}/git/commits`, {
    message,
    tree: tree.sha,
    parents: [parentSha],
  });
  if (!commit?.sha) throw new CoreError("unknown", "创建提交失败，请稍后重试。");

  try {
    await gh.request("PATCH", `${base}/git/refs/heads/${refPath}`, {
      sha: commit.sha,
      force: false,
    });
  } catch (error) {
    if (error instanceof CoreError && (error.status === 409 || error.status === 422)) {
      throw new CoreError("commit_conflict", conflictMessage ?? "仓库刚被改动过，请刷新后重试。", {
        status: error.status,
        details: error.details,
      });
    }
    // PATCH 响应在网络超时/5xx 时可能已经落地：对账 ref 后再决定成功、冲突还是失败。
    const ambiguous =
      error instanceof CoreError &&
      (error.code === "network" || (error.status !== undefined && error.status >= 500));
    if (ambiguous) {
      try {
        const current = await gh.request<RefResponse>("GET", `${base}/git/ref/heads/${refPath}`);
        if (current?.object?.sha === commit.sha) {
          return { commitSha: commit.sha, previousSha: parentSha, files: changes.length };
        }
        if (current?.object?.sha && current.object.sha !== parentSha) {
          throw new CoreError("commit_conflict", conflictMessage ?? "仓库刚被改动过，请刷新后重试。", {
            details: { expectedParentSha: parentSha, parentSha: current.object.sha, commitSha: commit.sha },
          });
        }
      } catch (reconcileError) {
        if (reconcileError instanceof CoreError && reconcileError.code === "commit_conflict") throw reconcileError;
        // 对账失败时保留原始错误，但注明状态未知，调用方应刷新确认。
        throw new CoreError(
          "network",
          "提交请求的状态还不确定，请刷新确认仓库是否已经更新，不要直接重复提交。",
          { details: { commitSha: commit.sha, cause: error } },
        );
      }
    }
    throw error;
  }

  return { commitSha: commit.sha, previousSha: parentSha, files: changes.length };
}

/** base64 字节若能无损按 UTF-8 解码且不含 NUL，就作为 text 内联进 tree；否则按二进制走 blob API。 */
function decodeUtf8Base64(base64: string): string | null {
  const clean = base64.replace(/\s+/g, "");
  try {
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    if (bytes.includes(0)) return null;
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return toBase64(text) === clean ? text : null;
  } catch {
    return null;
  }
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

/** 仓库相对路径的安全底线：拒绝绝对路径、反斜杠、控制字符与空/点段。 */
export function assertSafeRepoPath(path: string): void {
  if (
    typeof path !== "string" ||
    path === "" ||
    path.startsWith("/") ||
    path.endsWith("/") ||
    path.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(path) ||
    path.split("/").some((segment) => segment === "" || segment === "." || segment === ".." || segment === ".git")
  ) {
    throw new CoreError("invalid_input", `不安全的路径：${String(path)}`);
  }
}

/** 只允许改内容区，防止 agent 或 UI 误伤主题代码 */
function assertAllowedPath(site: Site, path: string): void {
  const trim = (root: string) => root.replace(/^\/+|\/+$/g, "");
  const dirRoots = [
    site.manifest.content.posts,
    site.manifest.content.projects,
    ...(notesEnabled(site.manifest) && site.manifest.content.notes ? [site.manifest.content.notes] : []),
  ].map(trim);
  const profileRoot = trim(site.manifest.content.profile);
  const safeProfileRoot = profileRoot.startsWith("src/data/")
    && profileRoot !== "src/data/site.json"
    && !profileRoot.startsWith("src/data/site.json/");

  const inDir = dirRoots.some((root) => root !== "" && path.startsWith(`${root}/`));
  const isProfile = safeProfileRoot && path === profileRoot;
  if (!inDir && !isProfile) {
    throw new CoreError("invalid_input", `Colophon 只改内容文件，不碰 ${path}。`);
  }
}

const IMAGE_EXT = /^(png|jpe?g|gif|webp|avif)$/i;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface UploadImageOptions {
  /** 原始文件名：用它取扩展名，也是没有标题时的名字来源 */
  name: string;
  base64: string;
  /** 可读文件名的前缀（通常是文章 / 作品标题或站点区块名） */
  title?: string;
  /** 日期 YYYY-MM-DD；不传用今天 */
  date?: string;
  /** 提交成功后的回调，供工作台把本次自身提交与草稿基准对齐 */
  onCommitted?: (info: { commitSha: string; previousSha: string }) => void;
}

/** 工作台上传图片时可带的上下文：生成「标题-日期」可读文件名 */
export interface UploadContext {
  title?: string;
  date?: string;
}

function localDateStamp(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function resolveUploadDate(value: string | undefined): string {
  if (value === undefined) return localDateStamp();
  if (
    typeof value !== "string" ||
    !value ||
    value !== value.trim() ||
    normalizeDate(value) !== value
  ) {
    throw new CoreError("invalid_input", "图片日期必须是真实存在的 YYYY-MM-DD。");
  }
  return value;
}

/** 把标题清理成可读、可做文件名 / URL 的片段；保留中文、字母、数字与安全的 . _ -，其余改成连字符 */
export function uploadTitleSlug(value: string): string {
  const cleaned = String(value || "")
    .normalize("NFC")
    .trim()
    .replace(/[^\p{L}\p{M}\p{N}._-]+/gu, "-")
    .replace(/\.{2,}/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-._]+|[-._]+$/g, "");
  const limited = Array.from(cleaned).slice(0, 40).join("").replace(/[-._]+$/g, "");
  return limited || "image";
}

/** 生成可读的图片文件名：「标题-日期.ext」，重名时追加 -2、-3… */
export function uploadFileName(input: {
  title?: string | undefined;
  name?: string | undefined;
  date?: string | undefined;
  existing?: Iterable<string> | undefined;
}): string {
  const original = String(input.name || "").trim();
  const parts = original.split(".");
  const rawExt = parts.length > 1 ? parts.pop()! : "png";
  const ext = rawExt.toLowerCase();
  const baseNoExt = parts.join(".");
  const title = (input.title ?? "").trim() || baseNoExt || "image";
  const base = uploadTitleSlug(title);
  const date = resolveUploadDate(input.date);
  const taken = new Set<string>();
  for (const name of input.existing ?? []) taken.add(String(name));
  let candidate = `${base}-${date}.${ext}`;
  let suffix = 2;
  while (taken.has(candidate)) {
    candidate = `${base}-${date}-${suffix}.${ext}`;
    suffix += 1;
  }
  return candidate;
}

function decodeBase64Bytes(base64: string): string {
  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    throw new CoreError("invalid_input", "图片数据不是合法的 base64。");
  }
  return binary;
}

function matchesImageMagic(ext: string, binary: string): boolean {
  const byte = (index: number) => binary.charCodeAt(index);
  const ascii = (start: number, length: number) => binary.slice(start, start + length);
  const lower = ext.toLowerCase();
  if (lower === "png") {
    return [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => byte(index) === value);
  }
  if (lower === "jpg" || lower === "jpeg") {
    return byte(0) === 0xff && byte(1) === 0xd8 && byte(2) === 0xff;
  }
  if (lower === "gif") {
    const header = ascii(0, 6);
    return header === "GIF87a" || header === "GIF89a";
  }
  if (lower === "webp") {
    return ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP";
  }
  if (lower === "avif") {
    if (binary.length < 16 || ascii(4, 4) !== "ftyp") return false;
    const boxSize = ((byte(0) << 24) | (byte(1) << 16) | (byte(2) << 8) | byte(3)) >>> 0;
    if (boxSize < 16 || boxSize > Math.min(binary.length, 4096) || (boxSize - 16) % 4 !== 0) {
      return false;
    }
    const major = ascii(8, 4);
    if (major === "avif" || major === "avis") return true;
    for (let offset = 16; offset + 4 <= boxSize; offset += 4) {
      const brand = ascii(offset, 4);
      if (brand === "avif" || brand === "avis") return true;
    }
    return false;
  }
  return false;
}

export interface ValidatedImagePayload {
  ext: string;
  base64: string;
  size: number;
}

/** 校验 base64 图片负载（扩展名、大小、魔数）；不写 GitHub，不生成文件名 */
export function validateImagePayload(name: string, base64: string): ValidatedImagePayload {
  if (typeof name !== "string" || typeof base64 !== "string") {
    throw new CoreError("invalid_input", "图片文件名和 base64 数据必须是字符串。");
  }
  if (base64.length > 7_200_000) {
    throw new CoreError("invalid_input", "图片太大了，控制在 5MB 以内。");
  }
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 && dot < name.length - 1 ? name.slice(dot + 1).toLowerCase() : "";
  if (!ext || !IMAGE_EXT.test(ext)) {
    throw new CoreError("invalid_input", "只支持 png / jpg / gif / webp / avif，不支持 SVG。");
  }
  const bytes = base64.replace(/\s+/g, "");
  if (!bytes) throw new CoreError("invalid_input", "图片文件是空的。");
  const decodedLength = Math.floor((bytes.length * 3) / 4) - (bytes.endsWith("==") ? 2 : bytes.endsWith("=") ? 1 : 0);
  if (decodedLength > MAX_UPLOAD_BYTES) throw new CoreError("invalid_input", "图片太大了，控制在 5MB 以内。");
  const binary = decodeBase64Bytes(bytes);
  if (binary.length > MAX_UPLOAD_BYTES) throw new CoreError("invalid_input", "图片太大了，控制在 5MB 以内。");
  if (!matchesImageMagic(ext, binary)) {
    throw new CoreError("invalid_input", "文件内容与图片扩展名不一致。");
  }
  return { ext, base64: bytes, size: binary.length };
}

export interface PreparedImageUpload {
  path: string;
  sitePath: string;
  fileName: string;
  base64: string;
  size: number;
}

/** 生成可读且不冲突的站内图片路径；供工作台立即提交与 MCP 暂存共用 */
export function prepareImageUpload(input: {
  name: string;
  base64: string;
  title?: string | undefined;
  date?: string | undefined;
  existing?: Iterable<string> | undefined;
}): PreparedImageUpload {
  const validated = validateImagePayload(input.name, input.base64);
  const fileName = uploadFileName({
    title: input.title,
    name: input.name,
    date: input.date,
    existing: input.existing,
  });
  return {
    path: `public/uploads/${fileName}`,
    sitePath: `/uploads/${fileName}`,
    fileName,
    base64: validated.base64,
    size: validated.size,
  };
}

/** 读取 uploads 目录现有文件名；用 Git Tree 避免 Contents API 的 1000 项目录上限。 */
export async function listUploadNames(gh: GitHub, site: Site, ref: string): Promise<string[]> {
  let tree: { tree?: { path?: string; type?: string }[]; truncated?: boolean };
  try {
    tree = await gh.request<{ tree?: { path?: string; type?: string }[]; truncated?: boolean }>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/git/trees/${encodeRefPath(ref)}?recursive=1`,
    );
  } catch (error) {
    if (error instanceof CoreError && error.code === "not_found") {
      // 空目录 / 老仓库没有 uploads 目录时 Git Tree 查询可能 404；退回 Contents 列表（若有）。
      try {
        const listing = await gh.request<{ name?: string }[]>(
          "GET",
          `${repoApiPath(site.owner, site.repo)}/contents/public/uploads?ref=${encodeURIComponent(ref)}`,
        );
        if (!Array.isArray(listing)) return [];
        return listing
          .map((entry) => (entry && typeof entry.name === "string" ? entry.name : null))
          .filter((name): name is string => typeof name === "string" && name !== "");
      } catch (inner) {
        if (inner instanceof CoreError && inner.code === "not_found") return [];
        throw inner;
      }
    }
    throw error;
  }
  if (tree.truncated) {
    throw new CoreError("unknown", "仓库太大，GitHub 返回了截断的目录树，暂时没法安全上传图片。");
  }
  const prefix = "public/uploads/";
  const names: string[] = [];
  for (const entry of tree.tree ?? []) {
    if (entry.type !== "blob" || typeof entry.path !== "string" || !entry.path.startsWith(prefix)) continue;
    const rest = entry.path.slice(prefix.length);
    if (rest && !rest.includes("/")) names.push(rest);
  }
  return names;
}

/** 把图片提交到 public/uploads/，返回站内路径（以 / 开头） */
export async function uploadImage(gh: GitHub, site: Site, options: UploadImageOptions): Promise<string> {
  const validated = validateImagePayload(options.name, options.base64);
  resolveUploadDate(options.date);

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const ref = await gh.request<{ object: { sha: string } }>(
      "GET",
      `${repoApiPath(site.owner, site.repo)}/git/ref/heads/${encodeRefPath(site.branch)}`,
    );
    const parentSha = ref.object.sha;
    const existing = await listUploadNames(gh, site, parentSha);
    const prepared = prepareImageUpload({
      title: options.title,
      name: options.name,
      base64: validated.base64,
      date: options.date,
      existing,
    });

    try {
      const committed = await commitChangesDetailed(
        gh,
        { owner: site.owner, repo: site.repo, branch: site.branch },
        [{ path: prepared.path, content: { base64: prepared.base64 } }],
        `colophon: upload ${prepared.fileName}`,
        { expectedParentSha: parentSha, conflictMessage: "上传时仓库刚有新提交，请重试。" },
      );
      // 提交已经成功落地；回调失败只影响调用方的本地状态对齐，不能误导用户再次上传。
      try {
        options.onCommitted?.({ commitSha: committed.commitSha, previousSha: committed.previousSha });
      } catch {
        // ignore callback failure after successful commit
      }
      return prepared.sitePath;
    } catch (error) {
      lastError = error;
      if (!(error instanceof CoreError) || error.code !== "commit_conflict" || attempt === 2) throw error;
    }
  }
  throw lastError instanceof Error ? lastError : new CoreError("commit_conflict", "上传失败，请重试。");
}
