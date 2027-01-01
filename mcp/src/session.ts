import { createHash, randomBytes } from "node:crypto";
import {
  AGENTS_GUIDE_PATH,
  agentsGuideChange,
  applyThemeWithResult,
  commitAgentChanges,
  connectSite,
  CoreError,
  createSite,
  deleteAgentChanges,
  deleteAgentTranslationChanges,
  getBranchHead,
  getLatestRun,
  getRunForCommit,
  getRunJobs,
  getSite,
  getThemeManifest,
  getThemeRegistry,
  getThemeCapabilityCatalog,
  isContentLangCode,
  isValidSlug,
  listSites,
  listUploadNames,
  makeNoteSlug,
  normalizeContentLang,
  normalizeDate,
  noteChange,
  notesEnabled,
  parseContentFilename,
  parseNote,
  parsePostFile,
  parseProjectFile,
  postChanges,
  postTranslationPath,
  prepareImageUpload,
  prepareOptionsUpdate,
  getRepo,
  profileChange,
  profilePath,
  projectChanges,
  projectTranslationPath,
  readFile,
  readManifest,
  runStage,
  sortNotes,
  summarizeRunStages,
  validateImagePayload,
  validateNote,
  validatePost,
  validateProfile,
  validateProject,
  validateSiteState,
  type Change,
  type ContentTranslation,
  type GitHub,
  type Issue,
  type Note,
  type Post,
  type Profile,
  type Project,
  type Site,
  type SiteState,
} from "@colophon/core";
import { AGENT_OPTIONS_PATH } from "@colophon/core";
import { shouldReportSiteCreated } from "./auth";
import type { McpConfig as LocalMcpConfig } from "./config";

const bi = (zh: string, en: string): string => `${zh}\n${en}`;

function siteId(site: Pick<Site, "owner" | "repo">): string {
  return `${site.owner}/${site.repo}`;
}

function siteKey(site: Pick<Site, "owner" | "repo">): string {
  return `${site.owner}/${site.repo}`.toLowerCase();
}

function sha256Base64(base64: string): string {
  return createHash("sha256").update(Buffer.from(base64, "base64")).digest("hex");
}

function localDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const value = raw.trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
  }
  return result;
}

function mergeTranslationPatch(
  base: { title: string; description: string; body: string; translations?: Record<string, ContentTranslation> },
  input: Record<string, TranslationPatch | null> | undefined,
): { translations?: Record<string, ContentTranslation>; removed: string[] } {
  const translations: Record<string, ContentTranslation> = { ...(base.translations ?? {}) };
  const removed: string[] = [];
  if (input !== undefined) {
    for (const [rawLocale, patch] of Object.entries(input)) {
      const locale = normalizeContentLang(rawLocale);
      if (!isContentLangCode(locale)) {
        throw new CoreError("invalid_input", `不支持的译文语言：${rawLocale}。`, { details: { locale: rawLocale } });
      }
      if (patch === null) {
        if (translations[locale]) {
          delete translations[locale];
          removed.push(locale);
        }
        continue;
      }
      const previous = translations[locale];
      translations[locale] = {
        title: patch.title !== undefined ? patch.title : previous?.title ?? base.title,
        description: patch.description !== undefined ? patch.description : previous?.description ?? base.description,
        body: patch.body !== undefined ? patch.body : previous?.body ?? base.body,
        ...(previous?.extra ? { extra: { ...previous.extra } } : {}),
      };
    }
  }
  return {
    ...(Object.keys(translations).length > 0 ? { translations } : {}),
    removed,
  };
}

function normalizePrimaryLang(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return normalizeContentLang(trimmed) || trimmed;
}

function newSlug(date: string, existing: Iterable<string>): string {
  const used = new Set(existing);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const suffix = randomBytes(2).toString("hex").slice(0, 4);
    const slug = `post-${date.replace(/-/g, "")}-${suffix}`;
    if (!used.has(slug)) return slug;
  }
  return `post-${date.replace(/-/g, "")}-${randomBytes(4).toString("hex")}`;
}

function newProjectSlug(now: Date, existing: Iterable<string>): string {
  const used = new Set(existing);
  const date = localDate(now).replace(/-/g, "");
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const suffix = randomBytes(2).toString("hex").slice(0, 4);
    const slug = `project-${date}-${suffix}`;
    if (!used.has(slug)) return slug;
  }
  return `project-${date}-${randomBytes(4).toString("hex")}`;
}

const FORBIDDEN_NOTE_FIELDS = ["tags", "title", "summary", "description", "cover"] as const;
const MAX_STAGED_IMAGES = 20;
const MAX_STAGED_IMAGE_BYTES = 25 * 1024 * 1024;

function assertAllowedKeys(input: unknown, allowed: readonly string[], label: string): void {
  if (!input || typeof input !== "object" || Array.isArray(input)) return;
  const unknown = Object.keys(input as Record<string, unknown>).filter(
    (key) => !allowed.includes(key) && (input as Record<string, unknown>)[key] !== undefined,
  );
  if (unknown.length > 0) {
    throw new CoreError("invalid_input", `${label}包含不支持的字段：${unknown.join("、")}。`);
  }
}

function rejectForbiddenNoteFields(input: unknown, fallbackSlug?: string): void {
  if (!input || typeof input !== "object" || Array.isArray(input)) return;
  const record = input as Record<string, unknown>;
  const present = FORBIDDEN_NOTE_FIELDS.filter((field) => Object.prototype.hasOwnProperty.call(record, field) && record[field] !== undefined);
  if (present.length === 0) return;
  const slug = fallbackSlug && fallbackSlug.trim() ? fallbackSlug.trim() : "(未命名)";
  const issues: Issue[] = present.map((field) => ({
    level: "error",
    path: `notes/${slug}.md#${field}`,
    code: "field_unsupported",
    message: `小笺不支持 ${field} 字段；只保留 date 与 Markdown 正文，没有标签、标题、摘要、描述或封面。`,
  }));
  throw errorForIssues(issues);
}

interface NormalizedGetSiteFilters {
  kinds: Set<ContentKind>;
  slug?: string;
  query?: string;
  limit: number;
  offset: number;
}

const MAX_QUERY_LENGTH = 200;
const MAX_TAG_LENGTH = 30;

function matchText(values: Array<string | undefined>, needle: string): boolean {
  return values.some((value) => typeof value === "string" && value.toLowerCase().includes(needle));
}

function postMatchesQuery(post: Post, needle: string): boolean {
  const values = [post.title, post.slug, post.description, post.tags.join(" "), post.body, post.lang];
  for (const translation of Object.values(post.translations ?? {})) {
    values.push(translation.title, translation.description, translation.body);
  }
  return matchText(values, needle);
}

function projectMatchesQuery(project: Project, needle: string): boolean {
  const values = [project.title, project.slug, project.description, project.link, project.body, project.lang, project.start, project.end];
  for (const translation of Object.values(project.translations ?? {})) {
    values.push(translation.title, translation.description, translation.body);
  }
  return matchText(values, needle);
}

function noteMatchesQuery(note: Note, needle: string): boolean {
  return matchText([note.slug, note.date, note.body], needle);
}

function cleanTagInput(value: string, field: string): string {
  if (typeof value !== "string") throw new CoreError("invalid_input", `${field} 必须是字符串。`);
  const tag = value.trim();
  if (!tag) throw new CoreError("invalid_input", `${field} 不能为空。`);
  if (tag.length > MAX_TAG_LENGTH) {
    throw new CoreError("invalid_input", `${field} 最长 ${MAX_TAG_LENGTH} 个字符。`);
  }
  if (/[\u0000-\u001f\u007f]/.test(tag)) {
    throw new CoreError("invalid_input", `${field} 不能包含控制字符。`);
  }
  return tag;
}

function normalizeGetSiteFilters(input: GetSiteFilters): NormalizedGetSiteFilters {
  const kind = input.kind;
  const kindsInput = input.kinds;
  if (kind !== undefined && kindsInput !== undefined) {
    throw new CoreError("invalid_input", "kind 与 kinds 只能传一个。");
  }
  if (kind !== undefined && !CONTENT_KINDS.includes(kind)) {
    throw new CoreError("invalid_input", "kind 只能是 post、project 或 note。");
  }
  let kinds = new Set<ContentKind>(CONTENT_KINDS);
  if (kindsInput !== undefined) {
    if (!Array.isArray(kindsInput) || kindsInput.length === 0) {
      throw new CoreError("invalid_input", "kinds 必须是非空数组，只能包含 post、project 或 note。");
    }
    for (const item of kindsInput) {
      if (!CONTENT_KINDS.includes(item)) {
        throw new CoreError("invalid_input", "kinds 只能包含 post、project 或 note。");
      }
    }
    kinds = new Set(kindsInput);
  } else if (kind !== undefined) {
    kinds = new Set<ContentKind>([kind]);
  }
  let slug: string | undefined;
  if (input.slug !== undefined) {
    if (kind === undefined) {
      throw new CoreError("invalid_input", "按 slug 读取单条内容时必须同时指定 kind（post / project / note）。");
    }
    const clean = input.slug.trim();
    if (!clean) throw new CoreError("invalid_input", "slug 不能为空。");
    slug = clean;
  }
  let query: string | undefined;
  if (input.query !== undefined) {
    if (typeof input.query !== "string") throw new CoreError("invalid_input", "query 必须是字符串。");
    const clean = input.query.trim();
    if (!clean) throw new CoreError("invalid_input", "query 不能为空。");
    if (clean.length > MAX_QUERY_LENGTH) {
      throw new CoreError("invalid_input", `query 最长 ${MAX_QUERY_LENGTH} 个字符。`);
    }
    query = clean;
  }
  const rawLimit = input.limit === undefined ? 50 : Number(input.limit);
  const rawOffset = input.offset === undefined ? 0 : Number(input.offset);
  if (!Number.isFinite(rawLimit) || rawLimit < 1 || rawLimit > 100) {
    throw new CoreError("invalid_input", "limit 必须是 1 到 100 之间的整数。");
  }
  if (!Number.isFinite(rawOffset) || rawOffset < 0) {
    throw new CoreError("invalid_input", "offset 必须是非负整数。");
  }
  return {
    kinds,
    ...(slug !== undefined ? { slug } : {}),
    ...(query !== undefined ? { query } : {}),
    limit: Math.floor(rawLimit),
    offset: Math.floor(rawOffset),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function previewFields(before: unknown, after: unknown, keys: string[], deleted = false): PreviewField[] {
  const beforeRecord = isRecord(before) ? before : null;
  const afterRecord = isRecord(after) ? after : null;
  if (!afterRecord) {
    if (!deleted || !beforeRecord) return [];
    return keys.map((key) => ({
      field: key,
      before: beforeRecord[key] !== undefined ? beforeRecord[key] : null,
      after: null,
    }));
  }
  const fields: PreviewField[] = [];
  for (const key of keys) {
    const beforeValue = beforeRecord && beforeRecord[key] !== undefined ? beforeRecord[key] : null;
    const afterValue = afterRecord[key] !== undefined ? afterRecord[key] : null;
    if (!beforeRecord || JSON.stringify(beforeValue) !== JSON.stringify(afterValue)) {
      fields.push({ field: key, before: beforeValue, after: afterValue });
    }
  }
  return fields;
}

function buildPreviewEntries(
  pending: PendingSession,
  existingGuide: string | null,
  guide: Change | null,
): PreviewEntry[] {
  const { manifest } = pending.site;
  const prefixOf = (dir: string | undefined): string =>
    typeof dir === "string" && dir.trim() ? `${dir.replace(/^\/+|\/+$/g, "")}/` : "";
  const postsPrefix = prefixOf(manifest.content.posts);
  const projectsPrefix = prefixOf(manifest.content.projects);
  const notesDir = notesEnabled(manifest) ? manifest.content.notes : undefined;
  const notesPrefix = prefixOf(notesDir);
  const profileFilePath = profilePath(manifest);
  const basePosts = new Map(pending.baseline.posts.map((post) => [post.slug, post]));
  const baseProjects = new Map(pending.baseline.projects.map((project) => [project.slug, project]));
  const baseNotes = new Map(pending.baseline.notes.map((note) => [note.slug, note]));
  const entries: PreviewEntry[] = [];

  for (const [path, change] of pending.changes) {
    if (path.startsWith("public/uploads/") && change.encoding === "base64" && typeof change.content === "string") {
      const fileName = path.slice("public/uploads/".length);
      const sitePath = `/uploads/${fileName}`;
      const bytes = Buffer.from(change.content, "base64").length;
      const sha256 = sha256Base64(change.content);
      entries.push({
        kind: "image",
        action: "create",
        name: fileName,
        sitePath,
        bytes,
        sha256,
        fields: [{ field: "file", before: null, after: { name: fileName, sitePath, bytes, sha256 } }],
      });
      continue;
    }
    if (path === AGENT_OPTIONS_PATH) {
      const keys = changedTopLevelKeys(pending.baseline.options, pending.options);
      entries.push({
        kind: "site",
        action: "update",
        fields: keys.map((key) => ({
          field: key,
          before: pending.baseline.options[key] ?? null,
          after: pending.options[key] ?? null,
        })),
        content: change.content,
      });
      continue;
    }
    if (path === profileFilePath) {
      entries.push({
        kind: "profile",
        action: "update",
        fields: previewFields(pending.baseline.profile, pending.effective.profile, [
          "name",
          "tagline",
          "avatar",
          "bio",
          "email",
          "social",
          "extra",
        ]),
        content: change.content,
      });
      continue;
    }
    if (postsPrefix && path.startsWith(postsPrefix) && path.endsWith(".md")) {
      const fileName = path.slice(postsPrefix.length);
      const name = parseContentFilename(fileName);
      if (!name) continue;
      const { slug, locale } = name;
      if (locale) {
        const basePost = basePosts.get(slug) ?? null;
        const before = basePost?.translations?.[locale] ?? null;
        if (change.content === null) {
          entries.push({
            kind: "post",
            action: "delete",
            slug,
            locale,
            title: before?.title ?? "",
            fields: before
              ? previewFields(before, null, ["title", "description", "body"], true)
              : [{ field: "file", before: "(无法解析的译文文件)", after: null }],
            content: null,
          });
        } else {
          const after = parsePostFile(fileName, change.content);
          entries.push({
            kind: "post",
            action: before ? "update" : "create",
            slug,
            locale,
            title: after.title,
            fields: previewFields(before, after, ["title", "description", "body"]),
            content: change.content,
          });
        }
        continue;
      }
      const before = basePosts.get(slug) ?? null;
      if (change.content === null) {
        if (before) {
          entries.push({
            kind: "post",
            action: "delete",
            slug,
            title: before.title,
            fields: previewFields(before, null, ["title", "published", "description", "tags", "cover", "body", "lang", "extra"], true),
            content: null,
          });
        }
      } else {
        const after = parsePostFile(fileName, change.content);
        entries.push({
          kind: "post",
          action: before ? "update" : "create",
          slug,
          title: after.title,
          fields: previewFields(before, after, ["title", "published", "description", "tags", "cover", "body", "lang", "extra"]),
          content: change.content,
        });
      }
      continue;
    }
    if (projectsPrefix && path.startsWith(projectsPrefix) && path.endsWith(".md")) {
      const fileName = path.slice(projectsPrefix.length);
      const name = parseContentFilename(fileName);
      if (!name) continue;
      const { slug, locale } = name;
      if (locale) {
        const baseProject = baseProjects.get(slug) ?? null;
        const before = baseProject?.translations?.[locale] ?? null;
        if (change.content === null) {
          entries.push({
            kind: "project",
            action: "delete",
            slug,
            locale,
            title: before?.title ?? "",
            fields: before
              ? previewFields(before, null, ["title", "description", "body"], true)
              : [{ field: "file", before: "(无法解析的译文文件)", after: null }],
            content: null,
          });
        } else {
          const after = parseProjectFile(fileName, change.content);
          entries.push({
            kind: "project",
            action: before ? "update" : "create",
            slug,
            locale,
            title: after.title,
            fields: previewFields(before, after, ["title", "description", "body"]),
            content: change.content,
          });
        }
        continue;
      }
      const before = baseProjects.get(slug) ?? null;
      if (change.content === null) {
        if (before) {
          entries.push({
            kind: "project",
            action: "delete",
            slug,
            title: before.title,
            fields: previewFields(
              before,
              null,
              ["title", "cover", "link", "description", "order", "start", "end", "body", "lang", "extra"],
              true,
            ),
            content: null,
          });
        }
      } else {
        const after = parseProjectFile(fileName, change.content);
        entries.push({
          kind: "project",
          action: before ? "update" : "create",
          slug,
          title: after.title,
          fields: previewFields(before, after, [
            "title",
            "cover",
            "link",
            "description",
            "order",
            "start",
            "end",
            "body",
            "lang",
            "extra",
          ]),
          content: change.content,
        });
      }
      continue;
    }
    if (notesPrefix && path.startsWith(notesPrefix) && path.endsWith(".md")) {
      const slug = path.slice(notesPrefix.length, -3);
      const before = baseNotes.get(slug) ?? null;
      if (change.content === null) {
        if (before) {
          entries.push({
            kind: "note",
            action: "delete",
            slug,
            date: before.date,
            fields: previewFields(before, null, ["date", "body"], true),
            content: null,
          });
        }
      } else {
        const after = parseNote(slug, change.content);
        entries.push({
          kind: "note",
          action: before ? "update" : "create",
          slug,
          date: after.date,
          fields: previewFields(before, after, ["date", "body"]),
          content: change.content,
        });
      }
    }
  }

  if (guide) {
    entries.push({
      kind: "agentGuide",
      action: existingGuide === null ? "create" : "update",
      fields: [{ field: "AGENTS.md", before: existingGuide, after: guide.content }],
      content: guide.content,
    });
  }

  const rank: Record<PreviewEntry["kind"], number> = {
    post: 0,
    project: 1,
    note: 2,
    profile: 3,
    site: 4,
    image: 5,
    agentGuide: 6,
  };
  const sortKey = (entry: PreviewEntry): string =>
    `${rank[entry.kind]}:${entry.kind}:${entry.slug ?? entry.name ?? ""}:${entry.locale ?? ""}:${entry.action}`;
  entries.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  return entries;
}

export interface PublicIssue {
  level: "error" | "warning";
  scope: "post" | "project" | "note" | "profile" | "site" | "content";
  slug?: string;
  locale?: string;
  field?: string;
  code: string;
  message: string;
  hint?: string;
}

function sanitizeRepoPathText(text: string): string {
  return text
    .replace(/(?:^|[\s「（(])(?:src\/content\/(?:posts|projects|notes|blog)\/[^\s，。；：）」)]+|src\/data\/(?:site|profile)\.json|\.colophon\/[^\s，。；：）」)]+|public\/uploads\/[^\s，。；：）」)]+)/g, (match) => {
      const lead = /^[\s「（(]/.test(match) ? match[0]! : "";
      if (match.includes("site.json")) return `${lead}站点设置`;
      if (match.includes("profile.json")) return `${lead}个人资料`;
      return `${lead}目标文件`;
    })
    .trim();
}

/** 把 core 校验结果转换成面向 Agent 的结构化错误，不暴露仓库原始文件路径。 */
export function publicIssue(issue: Issue): PublicIssue {
  const base = {
    level: issue.level,
    code: issue.code,
    message: sanitizeRepoPathText(issue.message),
    ...(issue.hint ? { hint: sanitizeRepoPathText(issue.hint) } : {}),
  };
  const md = issue.path.match(/^(posts|projects|notes)\/(.+?)\.md(?:#(.*))?$/);
  if (md) {
    const scope = md[1] === "posts" ? "post" : md[1] === "projects" ? "project" : "note";
    let slug = md[2] ?? "";
    let locale: string | undefined;
    const localized = slug.match(/^(.*)\.([a-z]{2,3}(?:_[A-Z]{2})?)$/);
    if (localized) {
      slug = localized[1] ?? slug;
      locale = localized[2];
    }
    return {
      ...base,
      scope,
      slug,
      ...(locale ? { locale } : {}),
      ...(md[3] ? { field: md[3] } : {}),
    };
  }
  const profile = issue.path.match(/^profile(?:\.(.*)|\[(.*)\])?$/);
  if (profile) {
    return { ...base, scope: "profile", ...(profile[1] || profile[2] ? { field: profile[1] ?? `[${profile[2]}]` } : {}) };
  }
  const sitePath = issue.path.match(/^site\.json#(.*)$/);
  if (sitePath) return { ...base, scope: "site", field: sitePath[1] };
  return { ...base, scope: "content" };
}

export type ContentKind = "post" | "project" | "note";
export const CONTENT_KINDS: readonly ContentKind[] = ["post", "project", "note"];

export type PendingSummary =
  | { kind: "post"; action: "create" | "update" | "delete"; slug: string; title: string; locale?: string }
  | { kind: "project"; action: "create" | "update" | "delete"; slug: string; title: string; locale?: string }
  | { kind: "note"; action: "create" | "update" | "delete"; slug: string; date: string }
  | { kind: "image"; action: "create"; name: string; path: string }
  | { kind: "profile"; action: "update" }
  | { kind: "site"; action: "update"; keys: string[] }
  | { kind: "agentGuide"; action: "create" | "update" };

export interface PreviewField {
  field: string;
  before: unknown;
  after: unknown;
}

export interface PreviewEntry {
  kind: "post" | "project" | "note" | "profile" | "site" | "image" | "agentGuide";
  action: "create" | "update" | "delete";
  slug?: string;
  /** 单篇译文对应的语言代码；主条目预览不带此字段 */
  locale?: string;
  title?: string;
  date?: string;
  name?: string;
  /** 图片发布后的公开站内路径，如 /uploads/...；不含仓库原始路径 */
  sitePath?: string;
  /** 图片字节数与 SHA-256（预览不返回 base64 原文） */
  bytes?: number;
  sha256?: string;
  fields?: PreviewField[];
  /** 将写入的完整文本内容（Markdown / JSON / AGENTS.md）；删除为 null；图片不返回 base64 */
  content?: string | null;
}

export interface PendingSession {
  key: string;
  site: Site;
  baseSha: string;
  baseline: SiteState;
  effective: SiteState;
  options: Record<string, unknown>;
  changes: Map<string, Change>;
}

export interface TranslationPatch {
  title?: string;
  description?: string;
  body?: string;
}

export interface UpsertPostInput {
  site?: string;
  slug?: string;
  title?: string;
  published?: string;
  description?: string;
  tags?: string[];
  cover?: string;
  body?: string;
  lang?: string;
  /** locale -> 译文补丁；null 表示删除已有译文 */
  translations?: Record<string, TranslationPatch | null>;
}

export interface UpsertProjectInput {
  site?: string;
  slug?: string;
  title?: string;
  description?: string;
  cover?: string;
  link?: string;
  order?: number;
  start?: string;
  end?: string;
  body?: string;
  lang?: string;
  translations?: Record<string, TranslationPatch | null>;
}

export interface UpsertNoteInput {
  site?: string;
  slug?: string;
  date?: string;
  body?: string;
}

export interface UploadImageInput {
  site?: string;
  name: string;
  base64: string;
  title?: string;
  date?: string;
}

export interface DeleteContentInput {
  site?: string;
  kind: ContentKind;
  slug: string;
}

export interface SetThemeInput {
  site?: string;
  theme: string;
}

export interface GetSiteFilters {
  kind?: ContentKind;
  slug?: string;
  kinds?: ContentKind[];
  query?: string;
  limit?: number;
  offset?: number;
}

export interface RenameTagInput {
  site?: string;
  from: string;
  to: string;
}

export interface DeleteTagInput {
  site?: string;
  tag: string;
}

export interface UpdateProfileInput {
  site?: string;
  name?: string;
  tagline?: string;
  avatar?: string;
  bio?: string;
  email?: string;
  social?: { name: string; url: string }[];
}

export interface UpdateOptionsInput {
  site?: string;
  patch: Record<string, unknown>;
}

export interface CreateSiteInput {
  theme: string;
  repo: string;
  description?: string;
}

function changedTopLevelKeys(base: Record<string, unknown>, next: Record<string, unknown>): string[] {
  const keys = new Set([...Object.keys(base), ...Object.keys(next)]);
  const changed: string[] = [];
  for (const key of keys) {
    if (JSON.stringify(base[key]) !== JSON.stringify(next[key])) changed.push(key);
  }
  return changed.sort();
}

function pendingSummary(pending: PendingSession): PendingSummary[] {
  const result: PendingSummary[] = [];
  const { manifest } = pending.site;
  const prefixOf = (dir: string | undefined): string =>
    typeof dir === "string" && dir.trim() ? `${dir.replace(/^\/+|\/+$/g, "")}/` : "";
  const postsPrefix = prefixOf(manifest.content.posts);
  const projectsPrefix = prefixOf(manifest.content.projects);
  const notesPrefix = notesEnabled(manifest) ? prefixOf(manifest.content.notes) : "";
  const basePosts = new Map(pending.baseline.posts.map((post) => [post.slug, post]));
  const baseProjects = new Map(pending.baseline.projects.map((project) => [project.slug, project]));
  const baseNotes = new Map(pending.baseline.notes.map((note) => [note.slug, note]));
  for (const [path, change] of pending.changes) {
    if (path.startsWith("public/uploads/") && change.encoding === "base64") {
      const name = path.slice("public/uploads/".length);
      result.push({ kind: "image", action: "create", name, path: `/uploads/${name}` });
    } else if (path === AGENT_OPTIONS_PATH) {
      result.push({
        kind: "site",
        action: "update",
        keys: changedTopLevelKeys(pending.baseline.options, pending.options),
      });
    } else if (path === profilePath(manifest)) {
      result.push({ kind: "profile", action: "update" });
    } else if (postsPrefix && path.startsWith(postsPrefix) && path.endsWith(".md")) {
      const fileName = path.slice(postsPrefix.length);
      const name = parseContentFilename(fileName);
      if (!name) continue;
      const slug = name.slug;
      const before = basePosts.get(slug);
      if (name.locale) {
        const existing = before?.translations?.[name.locale];
        if (change.content === null) {
          if (existing) result.push({ kind: "post", action: "delete", slug, locale: name.locale, title: existing.title });
          else result.push({ kind: "post", action: "delete", slug, locale: name.locale, title: "" });
        } else {
          try {
            const post = parsePostFile(fileName, change.content);
            result.push({
              kind: "post",
              action: existing ? "update" : "create",
              slug,
              locale: name.locale,
              title: post.title,
            });
          } catch {
            result.push({
              kind: "post",
              action: existing ? "update" : "create",
              slug,
              locale: name.locale,
              title: "",
            });
          }
        }
        continue;
      }
      if (change.content === null) {
        if (before) result.push({ kind: "post", action: "delete", slug, title: before.title });
      } else {
        try {
          const post = parsePostFile(fileName, change.content);
          result.push({ kind: "post", action: before ? "update" : "create", slug, title: post.title });
        } catch {
          result.push({ kind: "post", action: before ? "update" : "create", slug, title: "" });
        }
      }
    } else if (projectsPrefix && path.startsWith(projectsPrefix) && path.endsWith(".md")) {
      const fileName = path.slice(projectsPrefix.length);
      const name = parseContentFilename(fileName);
      if (!name) continue;
      const slug = name.slug;
      const before = baseProjects.get(slug);
      if (name.locale) {
        const existing = before?.translations?.[name.locale];
        if (change.content === null) {
          if (existing) result.push({ kind: "project", action: "delete", slug, locale: name.locale, title: existing.title });
          else result.push({ kind: "project", action: "delete", slug, locale: name.locale, title: "" });
        } else {
          try {
            const project = parseProjectFile(fileName, change.content);
            result.push({
              kind: "project",
              action: existing ? "update" : "create",
              slug,
              locale: name.locale,
              title: project.title,
            });
          } catch {
            result.push({
              kind: "project",
              action: existing ? "update" : "create",
              slug,
              locale: name.locale,
              title: "",
            });
          }
        }
        continue;
      }
      if (change.content === null) {
        if (before) result.push({ kind: "project", action: "delete", slug, title: before.title });
      } else {
        try {
          const project = parseProjectFile(fileName, change.content);
          result.push({ kind: "project", action: before ? "update" : "create", slug, title: project.title });
        } catch {
          result.push({ kind: "project", action: before ? "update" : "create", slug, title: "" });
        }
      }
    } else if (notesPrefix && path.startsWith(notesPrefix) && path.endsWith(".md")) {
      const slug = path.slice(notesPrefix.length, -3);
      const before = baseNotes.get(slug);
      if (change.content === null) {
        if (before) result.push({ kind: "note", action: "delete", slug, date: before.date });
      } else {
        try {
          const note = parseNote(slug, change.content);
          result.push({ kind: "note", action: before ? "update" : "create", slug, date: note.date });
        } catch {
          result.push({ kind: "note", action: before ? "update" : "create", slug, date: "" });
        }
      }
    }
  }
  return result;
}

function errorForIssues(issues: Issue[]): CoreError {
  const first = issues.find((issue) => issue.level === "error");
  return new CoreError("invalid_input", first?.message ?? "内容校验没有通过。", { details: { issues } });
}

function parseSiteTargetRepo(target: string): { owner?: string; repo: string } | null {
  const raw = target.trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) {
    try {
      const url = new URL(raw);
      const host = url.hostname.toLowerCase();
      const segments = url.pathname.split("/").filter(Boolean);
      if (host !== "github.com" && host !== "www.github.com" && !/^[a-z0-9-]+\.github\.io$/.test(host)) {
        return null;
      }
      if (host === "github.com" || host === "www.github.com") {
        if (segments.length >= 2) return { owner: segments[0], repo: segments[1]! };
        return null;
      }
      const ghMatch = /^([a-z0-9-]+)\.github\.io$/i.exec(host);
      if (ghMatch) {
        const owner = ghMatch[1]!;
        if (segments.length >= 1) return { owner, repo: segments[0]! };
        return { owner, repo: `${owner}.github.io` };
      }
      return null;
    } catch {
      return null;
    }
  }
  const cleaned = raw.replace(/\/+$/, "");
  if (!cleaned || cleaned.includes("\u0000") || cleaned.includes("\\")) return null;
  const parts = cleaned.split("/");
  if (parts.length > 2) return null;
  const [maybeOwner, maybeRepo] = parts.length === 2 ? parts : [undefined, parts[0]];
  if (
    !maybeRepo ||
    maybeRepo === "." ||
    maybeRepo === ".." ||
    (maybeOwner !== undefined && (maybeOwner === "." || maybeOwner === "..")) ||
    !/^[A-Za-z0-9_.-]+$/.test(maybeRepo) ||
    (maybeOwner && !/^[A-Za-z0-9_.-]+$/.test(maybeOwner))
  ) {
    return null;
  }
  return { ...(maybeOwner ? { owner: maybeOwner } : {}), repo: maybeRepo };
}

function effectiveIssues(pending: PendingSession): Issue[] {
  return validateSiteState({ ...pending.effective, options: pending.options });
}

export interface AgentSessionOptions {
  /** 建站成功后上报平台统计；测试注入 mock，不允许影响 create_site 的返回值或错误。 */
  reportSiteCreated?: (token: string) => void;
  /** 测试可注入的建站实现；生产默认使用 core 的 createSite。 */
  createSiteImpl?: typeof createSite;
}

export class AgentSession {
  private readonly reportSiteCreated?: (token: string) => void;
  private readonly createSiteImpl: typeof createSite;

  constructor(options: AgentSessionOptions = {}) {
    this.reportSiteCreated = options.reportSiteCreated;
    this.createSiteImpl = options.createSiteImpl ?? createSite;
  }

  private pending: PendingSession | null = null;
  private operationTail: Promise<void> = Promise.resolve();

  /** 同一会话的读写/暂存/发布串行执行，避免并发工具调用在 await 之间互相覆盖 pending。 */
  private exclusive<T>(task: () => Promise<T>): Promise<T> {
    const result = this.operationTail.then(task, task);
    this.operationTail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  get hasPending(): boolean {
    return this.pending !== null;
  }

  pendingView(): PendingSummary[] {
    return this.pending ? pendingSummary(this.pending) : [];
  }

  pendingSite(): string | null {
    return this.pending ? siteId(this.pending.site) : null;
  }

  /** 列出当前登录账号下的 Colophon 站点（不带仓库文件路径）。 */
  async listSites(gh: GitHub) {
    const sites = await listSites(gh);
    return sites.map((site) => ({
      repo: site.repo,
      url: site.url,
      ...(site.description ? { description: site.description } : {}),
      ...(site.updatedAt ? { updatedAt: site.updatedAt } : {}),
    }));
  }

  /** 解析 site 参数；唯一站点可省略，多个站点时必须指定。 */
  async resolveSite(gh: GitHub, target?: string): Promise<Site> {
    const sites = await listSites(gh);
    const needle = target?.trim() ?? "";
    if (!needle) {
      if (sites.length === 0) {
        throw new CoreError("not_found", "你还没有 Colophon 站点，请先用 create_site 创建一个。");
      }
      if (sites.length === 1) return connectSite(gh, sites[0]!.owner, sites[0]!.repo);
      throw new CoreError(
        "invalid_input",
        `你有多个站点，请用 site 指定一个：${sites.map((site) => site.repo).join("、")}。`,
      );
    }

    let urlNeedle: string | null = null;
    if (/^https?:\/\//i.test(needle)) {
      try {
        const parsed = new URL(needle);
        urlNeedle = `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "").toLowerCase();
      } catch {
        urlNeedle = null;
      }
    }
    const found = sites.find((site) => {
      const lowerRepo = site.repo.toLowerCase();
      const full = `${site.owner}/${site.repo}`.toLowerCase();
      const siteUrl = site.url.replace(/\/+$/, "").toLowerCase();
      return (
        lowerRepo === needle.toLowerCase() ||
        full === needle.toLowerCase() ||
        (urlNeedle !== null && siteUrl === urlNeedle)
      );
    });
    if (found) return connectSite(gh, found.owner, found.repo);

    // 已归档仓库被 sites 列表排除；显式传入仓库名 / URL 时，即使账号当前没有活跃站点，也要给出准确的 repo_archived。
    const parsedTarget = parseSiteTargetRepo(needle);
    if (parsedTarget) {
      let owner = parsedTarget.owner ?? sites[0]?.owner;
      if (!owner) {
        try {
          owner = (await gh.user()).login;
        } catch {
          owner = undefined;
        }
      }
      if (owner) {
        try {
          const info = await getRepo(gh, owner, parsedTarget.repo);
          if (info?.archived) {
            throw new CoreError(
              "repo_archived",
              `${owner}/${parsedTarget.repo} 已经归档，请先在 GitHub 取消归档。`,
              { details: { owner, repo: parsedTarget.repo } },
            );
          }
        } catch (error) {
          if (error instanceof CoreError && error.code === "repo_archived") throw error;
          // 网络 / 限流 / 鉴权问题必须暴露，不能伪装成“站点不存在”；仅 404（getRepo 已返回 null）忽略。
          if (
            error instanceof CoreError &&
            (error.code === "unauthorized" || error.code === "rate_limited" || error.code === "network" || error.code === "forbidden")
          ) {
            throw error;
          }
        }
      }
    }
    throw new CoreError(
      "not_found",
      sites.length === 0
        ? `找不到站点「${needle}」。`
        : `找不到站点「${needle}」。可用站点：${sites.map((site) => site.repo).join("、")}。`,
    );
  }

  private async freshState(gh: GitHub, site: Site): Promise<{ state: SiteState; headSha: string }> {
    const state = await getSite(gh, site);
    const headSha = state.headSha ?? (await getBranchHead(gh, site));
    return { state, headSha };
  }

  private async freshSiteAtHead(gh: GitHub, site: Site, headSha: string): Promise<Site> {
    // resolveSite 读到的 manifest 可能落后于随后取得的 HEAD；写入口固定按同一 headSha 重读。
    const manifest = await readManifest(gh, site.owner, site.repo, headSha);
    return { ...site, manifest };
  }

  private throwIfAborted(signal?: AbortSignal): void {
    if (signal?.aborted) {
      throw new CoreError("invalid_input", "操作已取消，没有继续执行或写入 GitHub。");
    }
  }

  /**
   * 取当前站点内容；如果同一站点有未过期的暂存改动，返回暂存后的视图。
   * baseSha 变化时返回仓库最新内容，并标记 pendingStale。
   */
  async getSite(gh: GitHub, target?: string, includeContent = true, filters: GetSiteFilters = {}, signal?: AbortSignal) {
    return this.exclusive(() => this.getSiteNow(gh, target, includeContent, filters, signal));
  }

  private async getSiteNow(
    gh: GitHub,
    target?: string,
    includeContent = true,
    filters: GetSiteFilters = {},
    signal?: AbortSignal,
  ) {
    this.throwIfAborted(signal);
    const normalizedFilters = normalizeGetSiteFilters(filters);
    if (!target || !target.trim()) {
      const sites = await this.listSites(gh);
      return { sites, pending: this.pendingView(), ...(this.pendingSite() ? { pendingSite: this.pendingSite() } : {}) };
    }
    const site = await this.resolveSite(gh, target);
    const { state, headSha } = await this.freshState(gh, site);
    const samePending = Boolean(this.pending && this.pending.key === siteKey(site));
    const usePending = Boolean(samePending && this.pending!.baseSha === headSha);
    const effective = usePending ? { ...this.pending!.effective, options: this.pending!.options } : state;
    const options = usePending ? this.pending!.options : state.options;
    const translationSummary = (translations: Record<string, ContentTranslation> | undefined) =>
      translations && Object.keys(translations).length > 0
        ? Object.fromEntries(
            Object.entries(translations).map(([locale, item]) => [
              locale,
              { title: item.title, description: item.description },
            ]),
          )
        : undefined;
    const needle = normalizedFilters.query?.toLowerCase();
    const matchingPosts = needle === undefined
      ? effective.posts
      : effective.posts.filter((post) => postMatchesQuery(post, needle));
    const matchingProjects = needle === undefined
      ? effective.projects
      : effective.projects.filter((project) => projectMatchesQuery(project, needle));
    const matchingNotes = needle === undefined
      ? effective.notes
      : effective.notes.filter((note) => noteMatchesQuery(note, needle));
    const allPosts = includeContent
      ? matchingPosts
      : matchingPosts.map((post) => ({
          slug: post.slug,
          title: post.title,
          published: post.published,
          description: post.description,
          tags: post.tags,
          cover: post.cover,
          ...(post.lang ? { lang: post.lang } : {}),
          ...(translationSummary(post.translations) ? { translations: translationSummary(post.translations) } : {}),
        }));
    const allProjects = includeContent
      ? matchingProjects
      : matchingProjects.map((project) => ({
          slug: project.slug,
          title: project.title,
          cover: project.cover,
          link: project.link,
          description: project.description,
          order: project.order,
          ...(project.start ? { start: project.start } : {}),
          ...(project.end ? { end: project.end } : {}),
          ...(project.lang ? { lang: project.lang } : {}),
          ...(translationSummary(project.translations) ? { translations: translationSummary(project.translations) } : {}),
        }));
    const allNotes = includeContent
      ? matchingNotes
      : matchingNotes.map((note) => ({ slug: note.slug, date: note.date }));

    let posts: unknown[] = allPosts;
    let projects: unknown[] = allProjects;
    let notes: unknown[] = allNotes;
    let total = 0;
    if (normalizedFilters.slug !== undefined) {
      const slug = normalizedFilters.slug;
      const kind = [...normalizedFilters.kinds][0]!;
      if (kind === "post") {
        const found = allPosts.find((post) => post.slug === slug);
        if (!found) throw new CoreError("not_found", `没有找到文章「${slug}」。`);
        posts = [found];
        projects = [];
        notes = [];
      } else if (kind === "project") {
        const found = allProjects.find((project) => project.slug === slug);
        if (!found) throw new CoreError("not_found", `没有找到作品「${slug}」。`);
        posts = [];
        projects = [found];
        notes = [];
      } else {
        const found = allNotes.find((note) => note.slug === slug);
        if (!found) throw new CoreError("not_found", `没有找到小笺「${slug}」。`);
        posts = [];
        projects = [];
        notes = [found];
      }
      total = 1;
    } else {
      posts = normalizedFilters.kinds.has("post") ? allPosts : [];
      projects = normalizedFilters.kinds.has("project") ? allProjects : [];
      notes = normalizedFilters.kinds.has("note") ? allNotes : [];
      total = posts.length + projects.length + notes.length;
      const fullPosts = posts;
      const fullProjects = projects;
      const fullNotes = notes;
      let remainingOffset = normalizedFilters.offset;
      let budget = normalizedFilters.limit;
      const take = (items: unknown[]): unknown[] => {
        const start = Math.min(remainingOffset, items.length);
        remainingOffset -= start;
        if (budget <= 0) return [];
        const out = items.slice(start, start + budget);
        budget -= out.length;
        return out;
      };
      posts = take(fullPosts);
      projects = take(fullProjects);
      notes = take(fullNotes);
    }
    const returned = posts.length + projects.length + notes.length;

    return {
      site: {
        id: siteId(site),
        repo: site.repo,
        owner: site.owner,
        url: site.url,
        branch: site.branch,
        theme: {
          id: site.manifest.id ?? null,
          name: site.manifest.name,
          routes: site.manifest.routes ?? [],
          languages: site.manifest.languages ?? [],
          options: site.manifest.options ?? [],
        },
        ...(notesEnabled(site.manifest) ? { supportsNotes: true } : { supportsNotes: false }),
      },
      profile: effective.profile,
      posts,
      projects,
      notes,
      total,
      returned,
      limit: normalizedFilters.limit,
      offset: normalizedFilters.offset,
      ...(normalizedFilters.query !== undefined ? { query: normalizedFilters.query } : {}),
      truncated: normalizedFilters.offset + returned < total,
      options,
      lastRun: state.lastRun ?? null,
      ...(includeContent ? {} : { contentOmitted: true }),
      pending: samePending ? this.pendingView() : [],
      ...(this.pending && !samePending ? { pendingSite: this.pendingSite() } : {}),
      ...(samePending && !usePending ? { pendingStale: true } : {}),
    };
  }

  private assertNoForeignPending(key: string): void {
    if (this.pending && this.pending.key !== key) {
      throw new CoreError(
        "invalid_input",
        `当前有 ${siteId(this.pending.site)} 的暂存改动，请先 publish 或 discard_changes，再操作其他站点。`,
      );
    }
  }

  private async ensurePendingForMutation(
    gh: GitHub,
    target: string | undefined,
  ): Promise<{ pending: PendingSession; state: SiteState; site: Site }> {
    const site = await this.resolveSite(gh, target);
    const key = siteKey(site);
    this.assertNoForeignPending(key);
    const { state, headSha } = await this.freshState(gh, site);
    const freshSite = await this.freshSiteAtHead(gh, site, headSha);
    if (this.pending) {
      if (this.pending.baseSha !== headSha) {
        throw new CoreError(
          "commit_conflict",
          "仓库在暂存之后有新提交，暂存改动已过期。请 discard_changes 后重新读取站点再改。",
        );
      }
      // 同一 HEAD 下保留暂存状态，只刷新最近一次构建信息
      this.pending.effective = { ...this.pending.effective, lastRun: state.lastRun };
      return { pending: this.pending, state: this.pending.effective, site: freshSite };
    }
    const pending: PendingSession = {
      key,
      site: freshSite,
      baseSha: headSha,
      baseline: state,
      effective: state,
      options: state.options,
      changes: new Map(),
    };
    this.pending = pending;
    return { pending, state, site: freshSite };
  }

  async createSite(gh: GitHub, config: LocalMcpConfig, input: CreateSiteInput, signal?: AbortSignal) {
    return this.exclusive(() => this.createSiteNow(gh, config, input, signal));
  }

  private async createSiteNow(gh: GitHub, config: LocalMcpConfig, input: CreateSiteInput, signal?: AbortSignal) {
    this.throwIfAborted(signal);
    if (this.pending) {
      throw new CoreError("invalid_input", "有暂存改动尚未发布，请先 publish 或 discard_changes。");
    }
    const repo = input.repo.trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(repo) || repo === "." || repo === ".." || repo.endsWith(".git")) {
      throw new CoreError("invalid_input", "仓库名只能包含字母、数字、点、下划线和连字符，并以字母或数字开头（最多 100 个字符）。");
    }
    const themeId = input.theme.trim();
    if (!themeId) throw new CoreError("invalid_input", "请选择一个主题 id。");
    this.throwIfAborted(signal);
    const site = await this.createSiteImpl(gh, {
      skeleton: config.skeleton,
      themes: config.themes,
      themeId,
      repoName: repo,
      ...(input.description?.trim() ? { description: input.description.trim() } : {}),
    });
    try {
      // 不把 GITHUB_TOKEN 环境变量里的潜在宽权限 PAT 发往统计端点。
      if (this.reportSiteCreated && shouldReportSiteCreated(gh)) this.reportSiteCreated(gh.token);
    } catch {
      // 统计上报是 fire-and-forget，绝不影响建站成功结果。
    }
    return {
      site: {
        id: siteId(site),
        repo: site.repo,
        owner: site.owner,
        url: site.url,
        branch: site.branch,
        theme: {
          id: site.manifest.id ?? null,
          name: site.manifest.name,
          routes: site.manifest.routes ?? [],
          languages: site.manifest.languages ?? [],
          options: site.manifest.options ?? [],
        },
      },
      agentGuide: bi("仓库根目录 AGENTS.md 已写入当前主题的内容契约。", "The repository-root AGENTS.md now contains the content contract for the current theme."),
      next: bi(`用 get_site({ "site": "${site.repo}" }) 查看初始内容；发布内容前先 upsert_post 并通过 publish。`, `Use get_site({ "site": "${site.repo}" }) to inspect the initial content; before publishing, stage with upsert_* and publish.`),
    };
  }

  async setTheme(gh: GitHub, config: LocalMcpConfig, input: SetThemeInput, signal?: AbortSignal) {
    return this.exclusive(() => this.setThemeNow(gh, config, input, signal));
  }

  private async setThemeNow(gh: GitHub, config: LocalMcpConfig, input: SetThemeInput, signal?: AbortSignal) {
    this.throwIfAborted(signal);
    if (this.pending) {
      throw new CoreError("invalid_input", "有暂存改动尚未发布，请先 publish 或 discard_changes，再换主题。");
    }
    const themeId = typeof input.theme === "string" ? input.theme.trim() : "";
    if (!themeId) throw new CoreError("invalid_input", "请选择要切换的主题 id（来自 list_templates）。");
    const site = await this.resolveSite(gh, input.site);
    const headSha = await getBranchHead(gh, site);
    // 读取与 headSha 同一提交的 manifest：避免 resolveSite 早先读到的主题
    // 与随后读取的 HEAD 竞态，导致 previousTheme 过期或误删新主题文件。
    const manifest = await readManifest(gh, site.owner, site.repo, headSha);
    const freshSite = { ...site, manifest };
    this.throwIfAborted(signal);
    const applied = await applyThemeWithResult(
      gh,
      freshSite,
      { themes: config.themes, themeId },
      {
        expectedParentSha: headSha,
        conflictMessage: "仓库刚才有新提交，主题还没有切换。请刷新后重试。",
      },
    );
    const nextSite = applied.site;
    return {
      status: "switched" as const,
      site: siteId(nextSite),
      url: nextSite.url,
      previousTheme: { id: freshSite.manifest.id ?? null, name: freshSite.manifest.name },
      theme: {
        id: nextSite.manifest.id ?? null,
        name: nextSite.manifest.name,
        languages: nextSite.manifest.languages ?? [],
        routes: nextSite.manifest.routes ?? [],
        supportsNotes: notesEnabled(nextSite.manifest),
      },
      commitSha: applied.commit.commitSha,
      previousSha: applied.commit.previousSha,
      files: applied.commit.files,
      pending: [] as PendingSummary[],
      next: bi(
        "主题切换已提交，GitHub Actions 构建通常需要 1–2 分钟。调用 get_status 查看进度，或在浏览器工作台 / 站点确认新外观与旧内容。",
        "The theme switch was committed. GitHub Actions usually takes 1–2 minutes; call get_status to follow the build or check the new look and existing content in the browser Studio / site.",
      ),
    };
  }

  async upsertPost(gh: GitHub, input: UpsertPostInput, now: Date = new Date(), signal?: AbortSignal) {
    return this.exclusive(() => this.upsertPostNow(gh, input, now, signal));
  }

  private async upsertPostNow(gh: GitHub, input: UpsertPostInput, now: Date = new Date(), signal?: AbortSignal) {
    this.throwIfAborted(signal);
    const { pending, state, site } = await this.ensurePendingForMutation(gh, input.site);
    if (signal?.aborted) {
      this.pending = pending.changes.size > 0 ? pending : null;
      this.throwIfAborted(signal);
    }
    const rawSlug = input.slug !== undefined ? input.slug.trim() : undefined;
    const existing = rawSlug !== undefined ? state.posts.find((post) => post.slug === rawSlug) : undefined;
    const slug =
      rawSlug !== undefined
        ? rawSlug
        : newSlug(input.published ?? localDate(now), state.posts.map((post) => post.slug));
    const base: Post =
      existing ??
      {
        slug,
        title: "",
        published: input.published ?? localDate(now),
        description: "",
        tags: [],
        cover: "",
        body: "",
      };
    const lang = input.lang === undefined ? base.lang : normalizePrimaryLang(input.lang);
    const primaryBase: Post = {
      ...base,
      title: input.title !== undefined ? input.title : base.title,
      published: input.published !== undefined ? input.published : base.published,
      description: input.description !== undefined ? input.description : base.description,
      tags: input.tags !== undefined ? normalizeTags(input.tags) : base.tags,
      cover: input.cover !== undefined ? input.cover : base.cover,
      body: input.body !== undefined ? input.body : base.body,
    };
    let mergedTranslations: ReturnType<typeof mergeTranslationPatch>;
    try {
      mergedTranslations = mergeTranslationPatch(primaryBase, input.translations);
    } catch (error) {
      this.pending = pending.changes.size > 0 ? pending : null;
      throw error;
    }
    const post: Post = {
      slug,
      title: primaryBase.title,
      published: primaryBase.published,
      description: primaryBase.description,
      tags: primaryBase.tags,
      cover: primaryBase.cover,
      body: primaryBase.body,
      ...(lang ? { lang } : {}),
      ...(mergedTranslations.translations ? { translations: mergedTranslations.translations } : {}),
      ...(base.extra ? { extra: { ...base.extra } } : {}),
    };
    const issues = validatePost(post);
    const errors = issues.filter((issue) => issue.level === "error");
    if (errors.length > 0) {
      this.pending = pending.changes.size > 0 ? pending : null;
      throw errorForIssues(issues);
    }
    const resolvedPaths = new Set<string>();
    for (const change of postChanges(site.manifest, post)) {
      pending.changes.set(change.path, change);
      resolvedPaths.add(change.path);
    }
    const baselinePost = pending.baseline.posts.find((item) => item.slug === slug);
    const baselineLocales = new Set(Object.keys(baselinePost?.translations ?? {}));
    for (const locale of mergedTranslations.removed) {
      const translationPath = postTranslationPath(site.manifest, slug, locale);
      resolvedPaths.add(translationPath);
      if (baselineLocales.has(locale)) {
        const del = deleteAgentTranslationChanges(site.manifest, "post", slug, [locale])[0]!;
        pending.changes.set(del.path, del);
      } else {
        pending.changes.delete(translationPath);
      }
    }
    const posts = [...state.posts.filter((item) => item.slug !== slug), post].sort((a, b) =>
      b.published.localeCompare(a.published) || b.slug.localeCompare(a.slug),
    );
    const broken = (state.broken ?? []).filter((item) => !resolvedPaths.has(item.path));
    pending.effective = { ...state, posts, broken };
    return {
      status: "staged" as const,
      post,
      issues: issues.map(publicIssue),
      pending: pendingSummary(pending),
      next: bi("改动只在当前 MCP 会话暂存，尚未写入 GitHub。核对预览并让用户明确确认后调用 publish。", "Changes are staged only in this MCP session and are not on GitHub yet. Review the preview and call publish only after explicit user confirmation."),
    };
  }

  async previewChanges(gh: GitHub | null | (() => Promise<GitHub>), target?: string, signal?: AbortSignal) {
    return this.exclusive(() => this.previewChangesNow(gh, target, signal));
  }

  private async previewChangesNow(
    gh: GitHub | null | (() => Promise<GitHub>),
    target?: string,
    signal?: AbortSignal,
  ) {
    this.throwIfAborted(signal);
    if (!this.pending) return { site: null, pending: [] as PendingSummary[], changes: [] as PreviewEntry[], total: 0 };
    const pending = this.pending;
    let client: GitHub | null = typeof gh === "function" ? null : gh;
    if (target && target.trim()) {
      if (!client && typeof gh === "function") client = await gh();
      if (!client) throw new CoreError("unauthorized");
      const resolved = await this.resolveSite(client, target);
      if (siteKey(resolved) !== pending.key) {
        throw new CoreError("invalid_input", `暂存的是 ${siteId(pending.site)}，不是 ${siteId(resolved)}。`);
      }
    }
    if (!client && typeof gh === "function") client = await gh();
    if (!client) throw new CoreError("unauthorized");
    const existingGuide = await readFile(client, pending.site, AGENTS_GUIDE_PATH, pending.baseSha);
    const guide = agentsGuideChange(pending.site, existingGuide);
    const changes = buildPreviewEntries(pending, existingGuide, guide);
    const summary = pendingSummary(pending);
    if (guide) summary.push({ kind: "agentGuide", action: existingGuide === null ? "create" : "update" });
    return {
      site: siteId(pending.site),
      url: pending.site.url,
      pending: summary,
      changes,
      total: changes.length,
    };
  }

  async upsertProject(gh: GitHub, input: UpsertProjectInput, now: Date = new Date(), signal?: AbortSignal) {
    return this.exclusive(() => this.upsertProjectNow(gh, input, now, signal));
  }

  private async upsertProjectNow(gh: GitHub, input: UpsertProjectInput, now: Date = new Date(), signal?: AbortSignal) {
    this.throwIfAborted(signal);
    const { pending, state, site } = await this.ensurePendingForMutation(gh, input.site);
    if (signal?.aborted) {
      this.pending = pending.changes.size > 0 ? pending : null;
      this.throwIfAborted(signal);
    }
    const rawSlug = input.slug !== undefined ? input.slug.trim() : undefined;
    const existing = rawSlug !== undefined ? state.projects.find((project) => project.slug === rawSlug) : undefined;
    const maxOrder = state.projects.reduce((max, project) => (Number.isFinite(project.order) ? Math.max(max, project.order) : max), 0);
    const slug = rawSlug !== undefined ? rawSlug : newProjectSlug(now, state.projects.map((project) => project.slug));
    const base: Project =
      existing ??
      {
        slug,
        title: "",
        cover: "",
        link: "",
        description: "",
        order: input.order !== undefined ? input.order : maxOrder + 1,
        body: "",
      };
    let start = base.start;
    if (input.start !== undefined) {
      const trimmed = input.start.trim();
      start = trimmed ? trimmed : undefined;
    }
    let end = base.end;
    if (input.end !== undefined) {
      const trimmed = input.end.trim();
      end = trimmed ? trimmed : undefined;
    }
    const lang = input.lang === undefined ? base.lang : normalizePrimaryLang(input.lang);
    const primaryBase: Project = {
      ...base,
      title: input.title !== undefined ? input.title : base.title,
      cover: input.cover !== undefined ? input.cover : base.cover,
      link: input.link !== undefined ? input.link : base.link,
      description: input.description !== undefined ? input.description : base.description,
      order: input.order !== undefined ? input.order : base.order,
      body: input.body !== undefined ? input.body : base.body,
    };
    let mergedTranslations: ReturnType<typeof mergeTranslationPatch>;
    try {
      mergedTranslations = mergeTranslationPatch(primaryBase, input.translations);
    } catch (error) {
      this.pending = pending.changes.size > 0 ? pending : null;
      throw error;
    }
    const project: Project = {
      slug,
      title: primaryBase.title,
      cover: primaryBase.cover,
      link: primaryBase.link,
      description: primaryBase.description,
      order: primaryBase.order,
      body: primaryBase.body,
      ...(start ? { start } : {}),
      ...(end ? { end } : {}),
      ...(lang ? { lang } : {}),
      ...(mergedTranslations.translations ? { translations: mergedTranslations.translations } : {}),
      ...(base.extra ? { extra: { ...base.extra } } : {}),
    };
    const issues = validateProject(project);
    if (issues.some((issue) => issue.level === "error")) {
      this.pending = pending.changes.size > 0 ? pending : null;
      throw errorForIssues(issues);
    }
    const resolvedPaths = new Set<string>();
    for (const change of projectChanges(site.manifest, project)) {
      pending.changes.set(change.path, change);
      resolvedPaths.add(change.path);
    }
    const baselineProject = pending.baseline.projects.find((item) => item.slug === slug);
    const baselineLocales = new Set(Object.keys(baselineProject?.translations ?? {}));
    for (const locale of mergedTranslations.removed) {
      const translationPath = projectTranslationPath(site.manifest, slug, locale);
      resolvedPaths.add(translationPath);
      if (baselineLocales.has(locale)) {
        const del = deleteAgentTranslationChanges(site.manifest, "project", slug, [locale])[0]!;
        pending.changes.set(del.path, del);
      } else {
        pending.changes.delete(translationPath);
      }
    }
    const projects = [...state.projects.filter((item) => item.slug !== slug), project].sort(
      (a, b) => a.order - b.order || a.slug.localeCompare(b.slug),
    );
    const broken = (state.broken ?? []).filter((item) => !resolvedPaths.has(item.path));
    pending.effective = { ...state, projects, broken };
    return {
      status: "staged" as const,
      project,
      issues: issues.map(publicIssue),
      pending: pendingSummary(pending),
      next: bi(
        "改动只在当前 MCP 会话暂存，尚未写入 GitHub。核对预览并让用户明确确认后调用 publish。",
        "Changes are staged only in this MCP session and are not on GitHub yet. Review the preview and call publish only after explicit user confirmation.",
      ),
    };
  }

  async upsertNote(gh: GitHub, input: UpsertNoteInput, now: Date = new Date(), signal?: AbortSignal) {
    return this.exclusive(() => this.upsertNoteNow(gh, input, now, signal));
  }

  private async upsertNoteNow(gh: GitHub, input: UpsertNoteInput, now: Date = new Date(), signal?: AbortSignal) {
    this.throwIfAborted(signal);
    rejectForbiddenNoteFields(input, typeof input.slug === "string" ? input.slug : undefined);
    this.throwIfAborted(signal);
    const { pending, state, site } = await this.ensurePendingForMutation(gh, input.site);
    if (signal?.aborted) {
      this.pending = pending.changes.size > 0 ? pending : null;
      this.throwIfAborted(signal);
    }
    if (!notesEnabled(site.manifest)) {
      this.pending = pending.changes.size > 0 ? pending : null;
      throw new CoreError("unsupported_capability", "当前主题不支持小笺（notes），请先在浏览器工作台换到支持小笺的主题。");
    }
    const rawSlug = input.slug !== undefined ? input.slug.trim() : undefined;
    const existing = rawSlug !== undefined ? state.notes.find((note) => note.slug === rawSlug) : undefined;
    const slug = rawSlug !== undefined ? rawSlug : makeNoteSlug(now, state.notes.map((note) => note.slug));
    const base: Note =
      existing ?? { slug, date: input.date !== undefined ? input.date : localDate(now), body: input.body ?? "" };
    const note: Note = {
      slug,
      date: input.date !== undefined ? input.date : base.date,
      body: input.body !== undefined ? input.body : base.body,
    };
    const issues = validateNote(note);
    if (issues.some((issue) => issue.level === "error")) {
      this.pending = pending.changes.size > 0 ? pending : null;
      throw errorForIssues(issues);
    }
    const change = noteChange(site.manifest, note);
    pending.changes.set(change.path, change);
    const notes = sortNotes([...state.notes.filter((item) => item.slug !== slug), note]);
    const broken = (state.broken ?? []).filter((item) => item.path !== change.path);
    pending.effective = { ...state, notes, broken };
    return {
      status: "staged" as const,
      note,
      issues: issues.map(publicIssue),
      pending: pendingSummary(pending),
      next: bi(
        "改动只在当前 MCP 会话暂存，尚未写入 GitHub。核对预览并让用户明确确认后调用 publish。",
        "Changes are staged only in this MCP session and are not on GitHub yet. Review the preview and call publish only after explicit user confirmation.",
      ),
    };
  }

  async uploadImage(gh: GitHub, input: UploadImageInput, signal?: AbortSignal) {
    return this.exclusive(() => this.uploadImageNow(gh, input, signal));
  }

  private async uploadImageNow(gh: GitHub, input: UploadImageInput, signal?: AbortSignal) {
    this.throwIfAborted(signal);
    if (input.title !== undefined && typeof input.title !== "string") {
      throw new CoreError("invalid_input", "图片标题必须是字符串。");
    }
    if (input.date !== undefined) {
      if (typeof input.date !== "string" || !input.date || input.date.trim() !== input.date || normalizeDate(input.date) !== input.date) {
        throw new CoreError("invalid_input", "图片日期必须是真实存在的 YYYY-MM-DD，不能省略成空字符串。");
      }
    }
    const validated = validateImagePayload(input.name, input.base64);
    this.throwIfAborted(signal);
    const { pending, site } = await this.ensurePendingForMutation(gh, input.site);
    try {
      const stagedUploads = [...pending.changes.entries()].filter(
        ([path, change]) => path.startsWith("public/uploads/") && change.encoding === "base64",
      );
      if (stagedUploads.length >= MAX_STAGED_IMAGES) {
        throw new CoreError("invalid_input", `单次发布最多暂存 ${MAX_STAGED_IMAGES} 张图片。`);
      }
      const stagedBytes = stagedUploads.reduce(
        (sum, [, change]) => sum + (typeof change.content === "string" ? Math.floor((change.content.length * 3) / 4) : 0),
        0,
      );
      if (stagedBytes + validated.size > MAX_STAGED_IMAGE_BYTES) {
        throw new CoreError("invalid_input", "暂存图片总大小超过 25MB，请分批发布。");
      }
      const remote = await listUploadNames(gh, site, pending.baseSha);
      const staged = stagedUploads.map(([path]) => path.slice("public/uploads/".length));
      const prepared = prepareImageUpload({
        name: input.name,
        base64: validated.base64,
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.date !== undefined ? { date: input.date } : {}),
        existing: [...remote, ...staged],
      });
      pending.changes.set(prepared.path, {
        path: prepared.path,
        content: prepared.base64,
        encoding: "base64",
      });
      return {
        status: "staged" as const,
        image: {
          name: prepared.fileName,
          path: prepared.sitePath,
          bytes: prepared.size,
          sha256: sha256Base64(prepared.base64),
        },
        pending: pendingSummary(pending),
        next: bi(
          "图片只在当前 MCP 会话暂存，尚未写入 GitHub。用 preview_changes 展示路径与字节信息；用户明确确认后调用 publish 与其它改动一起在同一次提交写入。",
          "The image is staged only in this MCP session and is not on GitHub yet. Show its planned path and byte info with preview_changes, then call publish after explicit confirmation to commit it with any other staged changes in one commit.",
        ),
      };
    } catch (error) {
      this.pending = pending.changes.size > 0 ? pending : null;
      throw error;
    }
  }

  async deleteContent(gh: GitHub, input: DeleteContentInput, signal?: AbortSignal) {
    return this.exclusive(() => this.deleteContentNow(gh, input, signal));
  }

  private async deleteContentNow(gh: GitHub, input: DeleteContentInput, signal?: AbortSignal) {
    this.throwIfAborted(signal);
    const kind = input.kind;
    if (kind !== "post" && kind !== "project" && kind !== "note") {
      throw new CoreError("invalid_input", "kind 只能是 post、project 或 note。");
    }
    const slug = typeof input.slug === "string" ? input.slug.trim() : "";
    if (!slug) throw new CoreError("invalid_input", "要删除内容的 slug 不能为空。");
    if (!isValidSlug(slug)) {
      throw new CoreError("invalid_input", "要删除内容的 slug 只能使用英文小写、数字和连字符。");
    }
    const labels: Record<ContentKind, string> = { post: "文章", project: "作品", note: "小笺" };
    this.throwIfAborted(signal);
    const { pending, state, site } = await this.ensurePendingForMutation(gh, input.site);
    try {
      if (kind === "note" && !notesEnabled(site.manifest)) {
        throw new CoreError("unsupported_capability", "当前主题不支持小笺（notes），不能删除小笺。");
      }
      const currentList: { slug: string }[] =
        kind === "post" ? state.posts : kind === "project" ? state.projects : state.notes;
      const target = currentList.find((item) => item.slug === slug) as
        | Post
        | Project
        | Note
        | undefined;
      if (!target) {
        throw new CoreError("not_found", `没有找到${labels[kind]}「${slug}」。`);
      }
      const baselineList: { slug: string }[] =
        kind === "post"
          ? pending.baseline.posts
          : kind === "project"
            ? pending.baseline.projects
            : pending.baseline.notes;
      const baselineEntry =
        kind === "note" ? undefined : (baselineList.find((item) => item.slug === slug) as Post | Project | undefined);
      const existedInBaseline = baselineList.some((item) => item.slug === slug);
      const targetLocales = kind === "note" ? [] : Object.keys((target as Post | Project).translations ?? {});
      const baselineLocales = kind === "note" ? [] : Object.keys(baselineEntry?.translations ?? {});
      const orphanLocales: string[] = [];
      if (kind !== "note") {
        const dir = String(
          kind === "post" ? site.manifest.content.posts : site.manifest.content.projects,
        ).replace(/^\/+|\/+$/g, "");
        for (const broken of pending.baseline.broken ?? []) {
          if (!broken.path.startsWith(`${dir}/`) || !broken.path.endsWith(".md")) continue;
          const parsedName = parseContentFilename(broken.path.slice(dir.length + 1));
          if (parsedName?.slug === slug && parsedName.locale) orphanLocales.push(parsedName.locale);
        }
      }
      const changes = deleteAgentChanges(site.manifest, kind, slug, baselineLocales);
      if (orphanLocales.length > 0) {
        const existingPaths = new Set(changes.map((change) => change.path));
        for (const orphan of deleteAgentChanges(site.manifest, kind, slug, orphanLocales)) {
          if (existingPaths.has(orphan.path)) continue;
          existingPaths.add(orphan.path);
          changes.push(orphan);
        }
      }
      const translationPathOf = (locale: string): string =>
        kind === "post"
          ? postTranslationPath(site.manifest, slug, locale)
          : projectTranslationPath(site.manifest, slug, locale);
      if (!existedInBaseline) {
        // 刚暂存、尚未发布的新内容：直接撤销草稿（含译文），不生成远端删除
        for (const change of changes) pending.changes.delete(change.path);
        if (kind !== "note") {
          for (const locale of targetLocales) pending.changes.delete(translationPathOf(locale));
        }
        pending.effective = {
          ...state,
          ...(kind === "post"
            ? { posts: state.posts.filter((item) => item.slug !== slug) }
            : kind === "project"
              ? { projects: state.projects.filter((item) => item.slug !== slug) }
              : { notes: state.notes.filter((item) => item.slug !== slug) }),
        };
        if (pending.changes.size === 0) this.pending = null;
        return {
          status: "unstaged" as const,
          kind,
          slug,
          pending: this.pending ? pendingSummary(this.pending) : [],
          next: bi(
            `已移除尚未发布的${labels[kind]}草稿，没有需要提交的删除。`,
            `Removed the unpublished ${kind} draft; no repository deletion is pending.`,
          ),
        };
      }
      if (kind !== "note") {
        // 仅当前会话新增的译文并未写入远端，直接丢弃其暂存文件，不生成远端删除
        for (const locale of targetLocales) {
          if (!baselineLocales.includes(locale)) pending.changes.delete(translationPathOf(locale));
        }
      }
      for (const change of changes) pending.changes.set(change.path, change);
      const deletedPaths = new Set(changes.map((change) => change.path));
      const broken = (state.broken ?? []).filter((item) => !deletedPaths.has(item.path));
      pending.effective = {
        ...state,
        broken,
        ...(kind === "post"
          ? { posts: state.posts.filter((item) => item.slug !== slug) }
          : kind === "project"
            ? { projects: state.projects.filter((item) => item.slug !== slug) }
            : { notes: state.notes.filter((item) => item.slug !== slug) }),
      };
      return {
        status: "staged" as const,
        kind,
        slug,
        action: "delete" as const,
        ...(kind === "note" ? { date: (target as Note).date } : { title: (target as Post | Project).title }),
        pending: pendingSummary(pending),
        next: bi(
          `删除${labels[kind]}的改动只在当前 MCP 会话暂存，尚未写入 GitHub。用 preview_changes 展示将删除的字段与内容，用户明确确认后调用 publish(confirm:true) 才会真正提交；Git 历史仍保留旧内容。`,
          `The ${kind} deletion is staged only in this MCP session and is not on GitHub yet. Show the fields/content in preview_changes, then call publish(confirm=true) only after explicit confirmation; Git history still keeps the old content.`,
        ),
      };
    } catch (error) {
      this.pending = pending.changes.size > 0 ? pending : null;
      throw error;
    }
  }

  async renameTag(gh: GitHub, input: RenameTagInput, signal?: AbortSignal) {
    return this.exclusive(() => this.renameTagNow(gh, input, signal));
  }

  private async renameTagNow(gh: GitHub, input: RenameTagInput, signal?: AbortSignal) {
    this.throwIfAborted(signal);
    const from = cleanTagInput(input.from, "from");
    const to = cleanTagInput(input.to, "to");
    if (from === to) throw new CoreError("invalid_input", "from 与 to 不能相同。");
    return this.mutatePostTags(gh, input.site, signal, "rename", (tags) => (
      tags.includes(from) ? normalizeTags(tags.map((tag) => (tag === from ? to : tag))) : null
    ));
  }

  async deleteTag(gh: GitHub, input: DeleteTagInput, signal?: AbortSignal) {
    return this.exclusive(() => this.deleteTagNow(gh, input, signal));
  }

  private async deleteTagNow(gh: GitHub, input: DeleteTagInput, signal?: AbortSignal) {
    this.throwIfAborted(signal);
    const tag = cleanTagInput(input.tag, "tag");
    return this.mutatePostTags(gh, input.site, signal, "delete", (tags) => (
      tags.includes(tag) ? tags.filter((item) => item !== tag) : null
    ));
  }

  private async mutatePostTags(
    gh: GitHub,
    target: string | undefined,
    signal: AbortSignal | undefined,
    action: "rename" | "delete",
    transform: (tags: string[]) => string[] | null,
  ) {
    this.throwIfAborted(signal);
    const hadPending = Boolean(this.pending);
    const { pending, state, site } = await this.ensurePendingForMutation(gh, target);
    try {
      this.throwIfAborted(signal);
      const updated: { slug: string; title: string; before: string[]; afterTags: string[]; post: Post }[] = [];
      const issues: Issue[] = [];
      for (const post of state.posts) {
        const before = normalizeTags(post.tags);
        const afterTags = transform(before);
        if (!afterTags) continue;
        if (JSON.stringify(afterTags) === JSON.stringify(before)) continue;
        const next: Post = { ...post, tags: afterTags };
        const postIssues = validatePost(next);
        if (postIssues.some((issue) => issue.level === "error")) {
          issues.push(...postIssues);
          continue;
        }
        issues.push(...postIssues);
        updated.push({ slug: post.slug, title: post.title, before, afterTags, post: next });
      }
      const errors = issues.filter((issue) => issue.level === "error");
      if (errors.length > 0) throw errorForIssues(errors);
      if (updated.length === 0) {
        if (!hadPending && pending.changes.size === 0) this.pending = null;
        return {
          status: "noop" as const,
          action,
          matched: 0,
          updated: [] as { slug: string; title: string; tags: string[] }[],
          issues: [] as ReturnType<typeof publicIssue>[],
          pending: this.pending ? pendingSummary(this.pending) : [],
          next: bi(
            "没有任何文章包含这个标签，暂存没有变化。",
            "No post contains that tag; nothing was staged.",
          ),
        };
      }
      const stagedChanges = new Map<string, Change>();
      for (const item of updated) {
        for (const change of postChanges(site.manifest, item.post)) stagedChanges.set(change.path, change);
      }
      for (const [path, change] of stagedChanges) pending.changes.set(path, change);
      const bySlug = new Map(updated.map((item) => [item.slug, item.post]));
      pending.effective = {
        ...state,
        posts: state.posts.map((post) => bySlug.get(post.slug) ?? post),
      };
      return {
        status: "staged" as const,
        action,
        matched: updated.length,
        updated: updated.map((item) => ({ slug: item.slug, title: item.title, tags: item.afterTags })),
        issues: issues.map(publicIssue),
        pending: pendingSummary(pending),
        next: bi(
          "标签改动只在当前 MCP 会话暂存，尚未写入 GitHub；译文文件里的共享标签也已同步。用 preview_changes 展示逐篇字段变化并运行 validate，取得用户明确确认后再调用 publish(confirm=true)。",
          "The tag change is staged only in this MCP session and is not on GitHub yet; shared tags in translation files were synchronized too. Show the per-post field diffs with preview_changes, run validate, and call publish(confirm=true) only after explicit user confirmation.",
        ),
      };
    } catch (error) {
      if (!hadPending && pending.changes.size === 0) this.pending = null;
      throw error;
    }
  }

  async updateProfile(gh: GitHub, input: UpdateProfileInput, signal?: AbortSignal) {
    return this.exclusive(() => this.updateProfileNow(gh, input, signal));
  }

  private async updateProfileNow(gh: GitHub, input: UpdateProfileInput, signal?: AbortSignal) {
    this.throwIfAborted(signal);
    assertAllowedKeys(input, ["site", "name", "tagline", "avatar", "bio", "email", "social"], "个人资料更新");
    for (const field of ["name", "tagline", "avatar", "bio", "email"] as const) {
      if (input[field] !== undefined && typeof input[field] !== "string") {
        throw new CoreError("invalid_input", `个人资料字段 ${field} 必须是字符串。`);
      }
    }
    if (input.social !== undefined) {
      if (
        !Array.isArray(input.social) ||
        input.social.some(
          (link) => !link || typeof link !== "object" || typeof link.name !== "string" || typeof link.url !== "string",
        )
      ) {
        throw new CoreError("invalid_input", "social 必须是 {name, url} 字符串对象数组。");
      }
    }
    this.throwIfAborted(signal);
    const { pending, state, site } = await this.ensurePendingForMutation(gh, input.site);
    if (signal?.aborted) {
      this.pending = pending.changes.size > 0 ? pending : null;
      this.throwIfAborted(signal);
    }
    const profileFile = String(site.manifest.content.profile ?? "src/data/profile.json").replace(/^\/+|\/+$/g, "");
    if (state.broken?.some((item) => item.path === profileFile)) {
      this.pending = pending.changes.size > 0 ? pending : null;
      throw new CoreError("invalid_input", "个人资料文件当前不是合法 JSON，请先修复后再更新，避免覆盖原有字段。");
    }
    const current = state.profile;
    const profile: Profile = {
      name: input.name !== undefined ? input.name : current.name,
      tagline: input.tagline !== undefined ? input.tagline : current.tagline,
      avatar: input.avatar !== undefined ? input.avatar : current.avatar,
      bio: input.bio !== undefined ? input.bio : current.bio,
      email: input.email !== undefined ? input.email : current.email,
      social:
        input.social !== undefined
          ? input.social.map((link) => ({ name: link.name, url: link.url }))
          : current.social,
      ...(current.extra ? { extra: { ...current.extra } } : {}),
    };
    const issues = validateProfile(profile);
    if (issues.some((issue) => issue.level === "error")) {
      this.pending = pending.changes.size > 0 ? pending : null;
      throw errorForIssues(issues);
    }
    const change = profileChange(site.manifest, profile);
    pending.changes.set(change.path, change);
    pending.effective = { ...state, profile };
    return {
      status: "staged" as const,
      profile,
      issues: issues.map(publicIssue),
      pending: pendingSummary(pending),
      next: bi("改动只在当前 MCP 会话暂存，尚未写入 GitHub。核对预览并让用户明确确认后调用 publish。", "Changes are staged only in this MCP session and are not on GitHub yet. Review the preview and call publish only after explicit user confirmation."),
    };
  }

  async updateOptions(gh: GitHub, input: UpdateOptionsInput, signal?: AbortSignal) {
    return this.exclusive(() => this.updateOptionsNow(gh, input, signal));
  }

  private async updateOptionsNow(gh: GitHub, input: UpdateOptionsInput, signal?: AbortSignal) {
    this.throwIfAborted(signal);
    if (!isRecord(input.patch)) throw new CoreError("invalid_input", "站点设置补丁必须是对象。");
    this.throwIfAborted(signal);
    const { pending, state, site } = await this.ensurePendingForMutation(gh, input.site);
    if (signal?.aborted) {
      this.pending = pending.changes.size > 0 ? pending : null;
      this.throwIfAborted(signal);
    }
    if (state.broken?.some((item) => item.path === "src/data/site.json")) {
      this.pending = pending.changes.size > 0 ? pending : null;
      throw new CoreError("invalid_input", "站点设置文件当前不是合法 JSON，请先修复后再更新，避免覆盖原有选项。");
    }
    let prepared: ReturnType<typeof prepareOptionsUpdate>;
    try {
      prepared = prepareOptionsUpdate(site.manifest, pending.options, input.patch);
    } catch (error) {
      this.pending = pending.changes.size > 0 ? pending : null;
      throw error;
    }
    const errors = prepared.issues.filter((issue) => issue.level === "error");
    if (errors.length > 0) {
      this.pending = pending.changes.size > 0 ? pending : null;
      throw errorForIssues(prepared.issues);
    }
    const content = `${JSON.stringify(prepared.options, null, 2)}\n`;
    pending.options = prepared.options;
    pending.effective = { ...pending.effective, options: prepared.options };
    pending.changes.set(AGENT_OPTIONS_PATH, { path: AGENT_OPTIONS_PATH, content });
    return {
      status: "staged" as const,
      options: prepared.options,
      issues: prepared.issues.map(publicIssue),
      pending: pendingSummary(pending),
      next: bi("改动只在当前 MCP 会话暂存，尚未写入 GitHub。核对预览并让用户明确确认后调用 publish。", "Changes are staged only in this MCP session and are not on GitHub yet. Review the preview and call publish only after explicit user confirmation."),
    };
  }

  async validate(gh: GitHub, target?: string, signal?: AbortSignal) {
    return this.exclusive(() => this.validateNow(gh, target, signal));
  }

  private async validateNow(gh: GitHub, target?: string, signal?: AbortSignal) {
    this.throwIfAborted(signal);
    const site = await this.resolveSite(gh, target);
    const key = siteKey(site);
    if (this.pending && this.pending.key !== key) {
      throw new CoreError("invalid_input", "当前有其他站点的暂存改动，请先 publish 或 discard_changes。");
    }
    let effective: SiteState;
    let pending: PendingSummary[] = [];
    if (this.pending) {
      const headSha = await getBranchHead(gh, site);
      if (this.pending.baseSha !== headSha) {
        throw new CoreError("commit_conflict", "仓库在暂存之后有新提交，请 discard_changes 后重新读取再改。");
      }
      effective = { ...this.pending.effective, options: this.pending.options };
      pending = pendingSummary(this.pending);
    } else {
      const fresh = await this.freshState(gh, site);
      effective = fresh.state;
    }
    const issues: Issue[] = validateSiteState(effective);
    return {
      site: siteId(site),
      ok: !issues.some((issue) => issue.level === "error"),
      errors: issues.filter((issue) => issue.level === "error").length,
      warnings: issues.filter((issue) => issue.level === "warning").length,
      issues: issues.map(publicIssue),
      pending,
    };
  }

  async publish(gh: GitHub, target?: string, signal?: AbortSignal) {
    return this.exclusive(() => this.publishNow(gh, target, signal));
  }

  private async publishNow(gh: GitHub, target?: string, signal?: AbortSignal) {
    this.throwIfAborted(signal);
    if (!this.pending) {
      throw new CoreError(
        "invalid_input",
        "没有待发布的改动。先用 upsert_post、upsert_project、upsert_note、upload_image 或 delete_content 暂存（资料/设置用 update_profile / update_options）。",
      );
    }
    const pending = this.pending;
    if (target && target.trim()) {
      const resolved = await this.resolveSite(gh, target);
      if (siteKey(resolved) !== pending.key) {
        throw new CoreError("invalid_input", `暂存的是 ${siteId(pending.site)}，不是 ${siteId(resolved)}。`);
      }
    }
    const issues = effectiveIssues(pending);
    if (issues.some((issue) => issue.level === "error")) {
      throw errorForIssues(issues);
    }
    const existingGuide = await readFile(gh, pending.site, AGENTS_GUIDE_PATH, pending.baseSha);
    const guide = agentsGuideChange(pending.site, existingGuide);
    const changes = [...pending.changes.values()];
    if (guide && !pending.changes.has(guide.path)) changes.push(guide);
    // 读 AGENTS 指南后、提交前再次检查取消信号，避免取消的调用继续写 GitHub。
    this.throwIfAborted(signal);
    const summary: PendingSummary[] = [
      ...pendingSummary(pending),
      ...(guide ? [{ kind: "agentGuide" as const, action: existingGuide === null ? ("create" as const) : ("update" as const) }] : []),
    ];
    const result = await commitAgentChanges(gh, pending.site, changes, {
      expectedParentSha: pending.baseSha,
    });
    this.pending = null;
    return {
      status: "committed" as const,
      site: siteId(pending.site),
      url: pending.site.url,
      commitSha: result.commitSha,
      previousSha: result.previousSha,
      files: result.files,
      summary,
      next: bi("改动已提交，GitHub Actions 构建通常需要 1–2 分钟。调用 get_status 查看进度，或稍后打开站点确认。", "Changes are committed. GitHub Actions usually takes 1–2 minutes; call get_status to follow progress or open the site shortly."),
    };
  }

  async discardChanges(
    _gh: GitHub | null | (() => Promise<GitHub>),
    target?: string,
    signal?: AbortSignal,
  ): Promise<{ discarded: boolean; files: number; summary: PendingSummary[] }> {
    return this.exclusive(async () => {
      this.throwIfAborted(signal);
      if (!this.pending) return { discarded: false, files: 0, summary: [] };
      if (target && target.trim()) {
        // 丢弃本地暂存不应依赖网络或有效 token；站点标识必须精确匹配，避免短名误删其他站点暂存。
        const normalize = (value: string) => value.trim().toLowerCase().replace(/\/+$/, "");
        const needle = normalize(target);
        const pending = this.pending.site;
        const candidates = [
          siteId(pending),
          pending.repo,
          `${pending.owner}/${pending.repo}`,
          pending.url ?? "",
        ]
          .map((value) => normalize(String(value)))
          .filter(Boolean);
        const matches = candidates.includes(needle);
        if (!matches) {
          throw new CoreError("invalid_input", `暂存的是 ${siteId(pending)}，不是「${target.trim()}」。`);
        }
      }
      const summary = pendingSummary(this.pending);
      const files = this.pending.changes.size;
      this.pending = null;
      return { discarded: true, files, summary };
    });
  }

  async getStatus(gh: GitHub, target?: string, commitSha?: string, signal?: AbortSignal) {
    return this.exclusive(() => this.getStatusNow(gh, target, commitSha, signal));
  }

  private async getStatusNow(gh: GitHub, target?: string, commitSha?: string, signal?: AbortSignal) {
    this.throwIfAborted(signal);
    const site = await this.resolveSite(gh, target);
    const pending = this.pending && this.pending.key === siteKey(site) ? pendingSummary(this.pending) : [];
    const run = commitSha
      ? await getRunForCommit(gh, site.owner, site.repo, commitSha)
      : await getLatestRun(gh, site.owner, site.repo, site.branch);
    if (!run) {
      return {
        site: siteId(site),
        url: site.url,
        ...(commitSha ? { commitSha, state: "queued" as const } : { state: "no_runs" as const }),
        pending,
        ...(this.pending && pending.length === 0 ? { pendingSite: this.pendingSite() } : {}),
        message: commitSha ? bi("还没有看到这个提交对应的 Actions run，稍后再查一次。", "No Actions run is visible for this commit yet; check again shortly.") : bi("这个站点还没有 Actions 构建记录。", "This site has no Actions build runs yet."),
      };
    }
    const jobs = await getRunJobs(gh, site.owner, site.repo, run.id);
    const state = runStage(run, jobs);
    const stages = summarizeRunStages(run, jobs);
    return {
      site: siteId(site),
      url: site.url,
      ...(commitSha ? { commitSha } : {}),
      state,
      run: {
        id: run.id,
        status: run.status,
        conclusion: run.conclusion,
        branch: run.branch,
        sha: run.sha ?? null,
        url: run.url,
        createdAt: run.createdAt,
        updatedAt: run.updatedAt,
      },
      stages: stages.stages,
      failedStage: stages.failedStage,
      failedStepKey: stages.failedStepKey,
      failureKind: stages.failureKind,
      pending,
      ...(this.pending && pending.length === 0 ? { pendingSite: this.pendingSite() } : {}),
      next:
        state === "done"
          ? bi("部署成功。打开站点确认效果。", "Deployment succeeded; open the site to confirm the result.")
          : state === "failed" || state === "cancelled"
            ? bi("构建没有成功；查看 run.url 的 Actions 日志排查。", "The build did not succeed; inspect the Actions log at run.url.")
            : bi("构建还在进行，稍后再调用 get_status。", "The build is still running; call get_status again shortly."),
    };
  }

  async listTemplates(gh: GitHub, config: LocalMcpConfig, signal?: AbortSignal) {
    this.throwIfAborted(signal);
    const registry = await getThemeRegistry(gh, config.themes.owner, config.themes.repo);
    const capabilityCatalog = await getThemeCapabilityCatalog(gh, config.themes.owner, config.themes.repo);
    const settled = await Promise.allSettled(
      registry.map(async (theme) => {
        const manifest = await getThemeManifest(gh, config.themes.owner, config.themes.repo, theme.dir);
        return {
          id: theme.id,
          name: theme.name,
          ...(theme.description ? { description: theme.description } : {}),
          ...(theme.descriptionEn ? { descriptionEn: theme.descriptionEn } : {}),
          ...(theme.demo ? { demo: theme.demo } : {}),
          ...(theme.thumb ? { thumb: theme.thumb } : {}),
          ...(theme.role ? { positioning: theme.role } : {}),
          ...(theme.roleEn ? { positioningEn: theme.roleEn } : {}),
          languages: manifest.languages ?? [],
          routes: manifest.routes ?? [],
          supportsNotes: notesEnabled(manifest),
          capabilities: {
            catalog: manifest.capabilities?.catalog ?? 1,
            provides: manifest.capabilities?.provides ?? [],
          },
          options: (manifest.options ?? []).map((option) => ({
            key: option.key,
            type: option.type,
            default: option.default,
            ...(option.requires ? { requires: option.requires } : {}),
          })),
        };
      }),
    );
    const themes = settled.map((result, index) => {
      if (result.status === "fulfilled") return result.value;
      const theme = registry[index]!;
      return {
        id: theme.id,
        name: theme.name,
        ...(theme.description ? { description: theme.description } : {}),
        ...(theme.descriptionEn ? { descriptionEn: theme.descriptionEn } : {}),
        ...(theme.demo ? { demo: theme.demo } : {}),
        ...(theme.thumb ? { thumb: theme.thumb } : {}),
        ...(theme.role ? { positioning: theme.role } : {}),
        ...(theme.roleEn ? { positioningEn: theme.roleEn } : {}),
        languages: [] as string[],
        routes: [] as { path: string; label: string }[],
        supportsNotes: false,
        capabilities: { catalog: 1, provides: [] as string[] },
        options: [] as { key: string; type: string; default: unknown }[],
        unavailable: true,
      };
    });
    return { themes, capabilityCatalog };
  }
}
