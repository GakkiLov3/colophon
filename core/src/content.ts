import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { CoreError } from "./errors";
import type { Change, ContentTranslation, Note, Post, Profile, Project, SiteManifest, SiteState } from "./types";

export interface RawDoc {
  data: Record<string, unknown>;
  body: string;
}

/** Colophon 单篇内容可用的语言代码目录（与站点语言 / 主题语言包代码一致） */
export interface ContentLanguageOption {
  code: string;
  label: string;
  labelEn: string;
}

export const CONTENT_LANGUAGES: readonly ContentLanguageOption[] = [
  { code: "zh_CN", label: "简体中文", labelEn: "Chinese (Simplified)" },
  { code: "zh_TW", label: "繁體中文", labelEn: "Chinese (Traditional)" },
  { code: "en", label: "English", labelEn: "English" },
  { code: "ko", label: "한국어", labelEn: "Korean" },
  { code: "ja", label: "日本語", labelEn: "Japanese" },
  { code: "es", label: "Español", labelEn: "Spanish" },
  { code: "id", label: "Bahasa Indonesia", labelEn: "Indonesian" },
  { code: "th", label: "ไทย", labelEn: "Thai" },
  { code: "tr", label: "Türkçe", labelEn: "Turkish" },
  { code: "vi", label: "Tiếng Việt", labelEn: "Vietnamese" },
];

const CONTENT_LANG_BY_LOWER = new Map(CONTENT_LANGUAGES.map((item) => [item.code.toLowerCase(), item.code]));

/** 把 zh-cn / ZH_cn / en 等写法规整成目录中的标准代码；不认识返回空串 */
export function normalizeContentLang(value: string): string {
  const key = String(value ?? "").trim().replace(/-/g, "_").toLowerCase();
  return CONTENT_LANG_BY_LOWER.get(key) ?? "";
}

export function isContentLangCode(value: string): boolean {
  const normalized = normalizeContentLang(value);
  return normalized !== "" && normalized === value;
}

const FRONTMATTER = /^\uFEFF?---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/;

export function splitFrontmatter(raw: string): RawDoc {
  const match = raw.match(FRONTMATTER);
  if (!match) return { data: {}, body: raw.trim() };
  let parsed: unknown;
  try {
    parsed = parseYaml(match[1] ?? "");
  } catch (error) {
    const reason = error instanceof Error ? error.message.split("\n")[0] : "YAML 解析失败";
    throw new CoreError("invalid_input", `frontmatter 不是合法的 YAML：${reason}`);
  }
  const data = parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
  if (parsed !== null && typeof parsed === "object") assertNoCycles(parsed);
  return { data, body: raw.slice(match[0].length).trim() };
}

/** YAML alias 可以造出循环引用；保留进 extra 会在序列化时死循环或丢数据。 */
function assertNoCycles(root: unknown): void {
  const path = new Set<object>();
  const walk = (value: unknown, depth: number): void => {
    if (!value || typeof value !== "object") return;
    if (depth > 40) throw new CoreError("invalid_input", "frontmatter 嵌套过深。");
    if (path.has(value)) throw new CoreError("invalid_input", "frontmatter 里含有循环引用，无法安全保存。");
    path.add(value);
    const children = Array.isArray(value)
      ? value
      : Object.getOwnPropertyDescriptors(value);
    if (Array.isArray(children)) {
      for (const item of children) walk(item, depth + 1);
    } else {
      for (const descriptor of Object.values(children)) {
        if ("value" in descriptor) walk(descriptor.value, depth + 1);
      }
    }
    path.delete(value);
  };
  walk(root, 0);
}

/** JSON 字符串就是合法的 YAML 双引号标量，省掉自己写转义 */
const scalar = (value: string): string => JSON.stringify(value);

const inlineList = (values: string[]): string => `[${values.map(scalar).join(", ")}]`;

const EXTRA_BLOCKED = new Set(["__proto__", "prototype", "constructor"]);

function extraFields(data: Record<string, unknown>, known: Set<string>): Record<string, unknown> | undefined {
  const extra: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (known.has(key) || EXTRA_BLOCKED.has(key) || value === undefined) continue;
    extra[key] = value;
  }
  return Object.keys(extra).length > 0 ? extra : undefined;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const safeYamlDate = (value: string): string => (ISO_DATE.test(value) ? value : scalar(value));

function extraYamlLines(extra: Record<string, unknown> | undefined, known?: Set<string>): string[] {
  if (!extra) return [];
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(extra)) {
    if (EXTRA_BLOCKED.has(key) || known?.has(key) || value === undefined) continue;
    clean[key] = value;
  }
  if (Object.keys(clean).length === 0) return [];
  const yaml = stringifyYaml(clean, { lineWidth: 0 }).trimEnd();
  return yaml ? yaml.split(/\r?\n/) : [];
}

const POST_KNOWN = new Set(["title", "published", "description", "tags", "cover", "lang", "translationOf"]);
const PROJECT_KNOWN = new Set(["title", "cover", "link", "description", "order", "start", "end", "lang", "translationOf"]);
const PROFILE_KNOWN = new Set(["name", "tagline", "avatar", "bio", "email", "social"]);

export function serializePost(post: Post): string {
  const lines = [
    "---",
    `title: ${scalar(post.title)}`,
    `published: ${safeYamlDate(post.published)}`,
    `description: ${scalar(post.description)}`,
    `tags: ${inlineList(post.tags)}`,
    `cover: ${scalar(post.cover)}`,
    ...(post.lang ? [`lang: ${scalar(post.lang)}`] : []),
    ...extraYamlLines(post.extra, POST_KNOWN),
    "---",
    "",
    post.body.trim(),
    "",
  ];
  return lines.join("\n");
}

export function serializeProject(project: Project): string {
  const lines = [
    "---",
    `title: ${scalar(project.title)}`,
    `cover: ${scalar(project.cover)}`,
    `link: ${scalar(project.link)}`,
    `description: ${scalar(project.description)}`,
    `order: ${project.order}`,
  ];
  const start = project.start?.trim() ?? "";
  const end = project.end?.trim() ?? "";
  if (start) lines.push(`start: ${scalar(start)}`);
  if (end) lines.push(end === "present" ? "end: present" : `end: ${scalar(end)}`);
  if (project.lang) lines.push(`lang: ${scalar(project.lang)}`);
  lines.push(...extraYamlLines(project.extra, PROJECT_KNOWN));
  lines.push("---", "", project.body.trim(), "");
  return lines.join("\n");
}

/** 把单个译文写成同级 <slug>.<locale>.md；共享元数据从主条目复制以满足主题 schema，读取时仍以主条目为准 */
export function serializePostTranslation(post: Post, locale: string, translation: ContentTranslation): string {
  const lines = [
    "---",
    `title: ${scalar(translation.title)}`,
    `published: ${safeYamlDate(post.published)}`,
    `description: ${scalar(translation.description)}`,
    `tags: ${inlineList(post.tags)}`,
    `cover: ${scalar(post.cover)}`,
    `lang: ${scalar(locale)}`,
    `translationOf: ${scalar(post.slug)}`,
    ...extraYamlLines(translation.extra, POST_KNOWN),
    "---",
    "",
    translation.body.trim(),
    "",
  ];
  return lines.join("\n");
}

export function serializeProjectTranslation(project: Project, locale: string, translation: ContentTranslation): string {
  const lines = [
    "---",
    `title: ${scalar(translation.title)}`,
    `cover: ${scalar(project.cover)}`,
    `link: ${scalar(project.link)}`,
    `description: ${scalar(translation.description)}`,
    `order: ${project.order}`,
  ];
  const start = project.start?.trim() ?? "";
  const end = project.end?.trim() ?? "";
  if (start) lines.push(`start: ${scalar(start)}`);
  if (end) lines.push(end === "present" ? "end: present" : `end: ${scalar(end)}`);
  lines.push(`lang: ${scalar(locale)}`, `translationOf: ${scalar(project.slug)}`);
  lines.push(...extraYamlLines(translation.extra, PROJECT_KNOWN));
  lines.push("---", "", translation.body.trim(), "");
  return lines.join("\n");
}

export function serializeNote(note: Note): string {
  const lines = ["---", `date: ${safeYamlDate(note.date)}`, "---", "", note.body.trim(), ""];
  return lines.join("\n");
}

export function serializeProfile(profile: Profile): string {
  const extra: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(profile.extra ?? {})) {
    if (PROFILE_KNOWN.has(key) || EXTRA_BLOCKED.has(key) || value === undefined) continue;
    extra[key] = value;
  }
  const output = {
    name: profile.name,
    tagline: profile.tagline,
    avatar: profile.avatar,
    bio: profile.bio,
    email: profile.email,
    social: profile.social,
    ...extra,
  };
  return `${JSON.stringify(output, null, 2)}\n`;
}

function parseLangFields(data: Record<string, unknown>): { lang?: string; translationOf?: string } {
  const rawLang = str(data.lang).trim();
  const lang = rawLang ? normalizeContentLang(rawLang) || rawLang : "";
  const translationOf = str(data.translationOf).trim();
  return {
    ...(lang ? { lang } : {}),
    ...(translationOf ? { translationOf } : {}),
  };
}

export function parsePost(slug: string, raw: string): Post {
  const { data, body } = splitFrontmatter(raw);
  if (data.tags !== undefined && data.tags !== null && !Array.isArray(data.tags)) {
    throw new CoreError("invalid_input", "frontmatter 的 tags 必须是数组。");
  }
  const extra = extraFields(data, POST_KNOWN);
  return {
    slug,
    title: str(data.title),
    published: normalizeDate(data.published),
    description: str(data.description),
    tags: strArray(data.tags),
    cover: str(data.cover),
    body,
    ...parseLangFields(data),
    ...(extra ? { extra } : {}),
  };
}

export function parseProject(slug: string, raw: string): Project {
  const { data, body } = splitFrontmatter(raw);
  const start = str(data.start).trim();
  const end = str(data.end).trim();
  const extra = extraFields(data, PROJECT_KNOWN);
  return {
    slug,
    title: str(data.title),
    cover: str(data.cover),
    link: str(data.link),
    description: str(data.description),
    order: num(data.order, 0),
    ...(start ? { start } : {}),
    ...(end ? { end } : {}),
    body,
    ...parseLangFields(data),
    ...(extra ? { extra } : {}),
  };
}

export function parseNote(slug: string, raw: string): Note {
  const { data, body } = splitFrontmatter(raw);
  return {
    slug,
    date: normalizeDate(data.date),
    body,
  };
}

/** 按日期倒序；同一天按 slug 倒序（创建时间新的在前） */
export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug));
}

/** 小笺目录声明（不判断能力）；没有声明返回 null */
export function manifestNotesDir(manifest: Pick<SiteManifest, "content">): string | null {
  const dir =
    typeof manifest.content?.notes === "string"
      ? trimSlash(manifest.content.notes.trim())
      : "";
  return dir || null;
}

/** 当前主题是否启用小笺：能力声明含 notes 且 content.notes 非空 */
export function notesEnabled(manifest: Pick<SiteManifest, "content" | "capabilities">): boolean {
  const provides = Array.isArray(manifest.capabilities?.provides) ? manifest.capabilities.provides : [];
  return !!manifestNotesDir(manifest) && provides.includes("notes");
}

/**
 * 创建小笺时的文件名（不含 .md）：UTC 的 YYYYMMDD-HHmm，同分钟冲突追加 -2 / -3。
 * 生成后编辑日期不重命名，保持草稿基准与历史路径稳定。
 */
export function makeNoteSlug(now: Date = new Date(), existing: Iterable<string> = []): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const base = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}`;
  const taken = new Set(existing);
  if (!taken.has(base)) return base;
  for (let suffix = 2; ; suffix += 1) {
    const candidate = `${base}-${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
}

/** 站点语言对应的作品时间段文案（中文 2024.09 — 至今；英文 Sep 2024 — Present） */
export function formatProjectPeriod(start: string | undefined, end: string | undefined, lang: string): string {
  if (!start && !end) return "";
  const chinese = lang.toLowerCase().startsWith("zh");
  const format = (value: string, fallback: string): string => {
    if (value === "present") return chinese ? "至今" : "Present";
    const match = value.match(/^(\d{4})-(\d{2})$/);
    if (!match) return value || fallback;
    const year = match[1]!;
    const month = Number(match[2]);
    if (chinese) return `${year}.${String(month).padStart(2, "0")}`;
    const label = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(
      new Date(Date.UTC(Number(year), month - 1, 1)),
    );
    return label;
  };
  const left = format(start ?? "", "");
  const right = end ? format(end, "") : "";
  if (!left) return right;
  if (!right) return left;
  return `${left} — ${right}`;
}

/** 校验 JSON 对象文本：空 / 缺失返回 null，否则返回中文错误说明（E-01：损坏的 site.json / profile.json 不再静默回退 {}）。 */
export function jsonObjectProblem(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined || raw.trim() === "") return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return null;
    return "必须是 JSON 对象。";
  } catch {
    return "不是合法 JSON。";
  }
}

export function parseProfile(raw: string): Profile {
  let data: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) data = parsed as Record<string, unknown>;
  } catch {
    data = {};
  }
  const social = Array.isArray(data.social) ? data.social : [];
  const extra = extraFields(data, PROFILE_KNOWN);
  return {
    name: str(data.name),
    tagline: str(data.tagline),
    avatar: str(data.avatar),
    bio: str(data.bio),
    email: str(data.email),
    social: social
      .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === "object")
      .map((entry) => ({ name: str(entry.name), url: str(entry.url) }))
      .filter((link) => link.name !== "" || link.url !== ""),
    ...(extra ? { extra } : {}),
  };
}

export function postPath(manifest: SiteManifest, slug: string): string {
  return `${trimSlash(manifest.content.posts)}/${slug}.md`;
}

export function notePath(manifest: SiteManifest, slug: string): string {
  if (!notesEnabled(manifest)) {
    throw new CoreError("unsupported_capability", "notes are not enabled: manifest.content.notes and capabilities.provides notes are required");
  }
  const dir = manifestNotesDir(manifest);
  if (!dir) throw new CoreError("invalid_manifest", "主题没有配置小笺目录。");
  return `${dir}/${slug}.md`;
}

export function projectPath(manifest: SiteManifest, slug: string): string {
  return `${trimSlash(manifest.content.projects)}/${slug}.md`;
}

export function postTranslationPath(manifest: SiteManifest, slug: string, locale: string): string {
  return `${trimSlash(manifest.content.posts)}/${slug}.${locale}.md`;
}

export function projectTranslationPath(manifest: SiteManifest, slug: string, locale: string): string {
  return `${trimSlash(manifest.content.projects)}/${slug}.${locale}.md`;
}

/** 解析内容文件名（可带 .md）：hello-world.md 或 hello-world.en.md / hello-world.zh_CN.md */
export function parseContentFilename(fileName: string): { slug: string; locale?: string } | null {
  const name = fileName.endsWith(".md") ? fileName.slice(0, -3) : fileName;
  if (!name || name.includes("/") || name.includes("\\")) return null;
  const dot = name.indexOf(".");
  if (dot < 0) return isValidSlug(name) ? { slug: name } : null;
  const slug = name.slice(0, dot);
  const rawLocale = name.slice(dot + 1);
  if (!isValidSlug(slug) || !rawLocale) return null;
  const locale = normalizeContentLang(rawLocale);
  if (!locale || locale !== rawLocale) return null;
  return { slug, locale };
}

/** 从文件名 + 原文解析文章（主条目或译文）；文件名与 frontmatter 的译文声明必须一致 */
export function parsePostFile(fileName: string, raw: string): Post {
  const name = parseContentFilename(fileName);
  if (!name) throw new CoreError("invalid_input", "文件名必须是不含目录的合法 slug，或 <slug>.<locale>.md 译文文件。");
  const post = parsePost(name.slug, raw);
  if (name.locale) {
    if (post.translationOf !== name.slug) throw new CoreError("invalid_input", `译文 frontmatter translationOf 必须是 ${name.slug}。`);
    if (post.lang !== name.locale) throw new CoreError("invalid_input", `译文 frontmatter lang 必须是 ${name.locale}。`);
  } else if (post.translationOf) {
    throw new CoreError("invalid_input", "译文文件必须命名为 <slug>.<locale>.md。");
  }
  return post;
}

export function parseProjectFile(fileName: string, raw: string): Project {
  const name = parseContentFilename(fileName);
  if (!name) throw new CoreError("invalid_input", "文件名必须是不含目录的合法 slug，或 <slug>.<locale>.md 译文文件。");
  const project = parseProject(name.slug, raw);
  if (name.locale) {
    if (project.translationOf !== name.slug) throw new CoreError("invalid_input", `译文 frontmatter translationOf 必须是 ${name.slug}。`);
    if (project.lang !== name.locale) throw new CoreError("invalid_input", `译文 frontmatter lang 必须是 ${name.locale}。`);
  } else if (project.translationOf) {
    throw new CoreError("invalid_input", "译文文件必须命名为 <slug>.<locale>.md。");
  }
  return project;
}

export function profilePath(manifest: SiteManifest): string {
  return trimSlash(manifest.content.profile);
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80;
}

/** 接受 Date / 字符串，统一成 YYYY-MM-DD；解析不了返回空串 */
export function normalizeDate(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return isoDateUTC(value);
  if (typeof value === "string") {
    const text = value.trim();
    if (text === "") return "";
    // 已经是契约格式：按日历校验并在 UTC 往返，拒绝 2026-02-30 这类会被 Date 进位的日期
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      const [year, month, day] = text.split("-").map(Number);
      if (!year || !month || !day) return "";
      const check = new Date(Date.UTC(year, month - 1, day));
      if (
        check.getUTCFullYear() !== year ||
        check.getUTCMonth() !== month - 1 ||
        check.getUTCDate() !== day
      ) {
        return "";
      }
      return text;
    }
    // 无时区的 YYYY-MM-DDTHH:mm 是用户写的字面本地时间：直接取日期部分，
    // 不按运行环境时区转 UTC（否则东八区凌晨会退到前一天）。
    const naive = text.match(/^(\d{4}-\d{2}-\d{2})[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/);
    if (naive?.[1]) return normalizeDate(naive[1]);
    const parsed = new Date(text);
    if (Number.isNaN(parsed.getTime())) return "";
    // 带时区的按 UTC；纯日期（如 "Mar 18 2024"）按本地日期，避免被时区推到前一天
    return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text) ? isoDateUTC(parsed) : isoDateLocal(parsed);
  }
  return "";
}

function isoDateUTC(date: Date): string {
  return join(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

function isoDateLocal(date: Date): string {
  return join(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function join(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function trimSlash(path: string): string {
  return path.replace(/^\/+|\/+$/g, "");
}

function str(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function num(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function strArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(str).filter((item) => item !== "");
}

/** 把领域对象变成一次发布里的改动；delete 用 null 表示 */
export function postChange(manifest: SiteManifest, post: Post): Change {
  return { path: postPath(manifest, post.slug), content: serializePost(post) };
}

export function removePostChange(manifest: SiteManifest, slug: string): Change {
  return { path: postPath(manifest, slug), content: null };
}

export function noteChange(manifest: SiteManifest, note: Note): Change {
  return { path: notePath(manifest, note.slug), content: serializeNote(note) };
}

export function removeNoteChange(manifest: SiteManifest, slug: string): Change {
  return { path: notePath(manifest, slug), content: null };
}

export function projectChange(manifest: SiteManifest, project: Project): Change {
  return { path: projectPath(manifest, project.slug), content: serializeProject(project) };
}

export function removeProjectChange(manifest: SiteManifest, slug: string): Change {
  return { path: projectPath(manifest, slug), content: null };
}

/** 主条目 + 全部译文文件；保存一次时一起写入 */
export function postChanges(manifest: SiteManifest, post: Post): Change[] {
  return [
    postChange(manifest, post),
    ...Object.entries(post.translations ?? {}).map(([locale, translation]) => ({
      path: postTranslationPath(manifest, post.slug, locale),
      content: serializePostTranslation(post, locale, translation),
    })),
  ];
}

export function projectChanges(manifest: SiteManifest, project: Project): Change[] {
  return [
    projectChange(manifest, project),
    ...Object.entries(project.translations ?? {}).map(([locale, translation]) => ({
      path: projectTranslationPath(manifest, project.slug, locale),
      content: serializeProjectTranslation(project, locale, translation),
    })),
  ];
}

/** 删除主条目时连译文一起删除 */
export function removePostChanges(manifest: SiteManifest, post: Pick<Post, "slug" | "translations">): Change[] {
  return [
    removePostChange(manifest, post.slug),
    ...Object.keys(post.translations ?? {}).map((locale) => ({
      path: postTranslationPath(manifest, post.slug, locale),
      content: null,
    })),
  ];
}

export function removeProjectChanges(manifest: SiteManifest, project: Pick<Project, "slug" | "translations">): Change[] {
  return [
    removeProjectChange(manifest, project.slug),
    ...Object.keys(project.translations ?? {}).map((locale) => ({
      path: projectTranslationPath(manifest, project.slug, locale),
      content: null,
    })),
  ];
}

/**
 * 把加载到的文章 / 作品条目（含译文文件解析结果）合并成主条目列表，
 * 译文挂到主条目的 translations；孤立 / 重复 / 非法译文进入 broken。
 */
export function groupPostEntries(entries: Post[]): {
  posts: Post[];
  broken: { fileName: string; reason: string }[];
} {
  const grouped = groupLocalizedEntries(entries);
  return { posts: grouped.items, broken: grouped.broken };
}

export function groupProjectEntries(entries: Project[]): {
  projects: Project[];
  broken: { fileName: string; reason: string }[];
} {
  const grouped = groupLocalizedEntries(entries);
  return { projects: grouped.items, broken: grouped.broken };
}

function groupLocalizedEntries<T extends {
  slug: string;
  title: string;
  description: string;
  body: string;
  lang?: string;
  translationOf?: string;
  translations?: Record<string, ContentTranslation>;
  extra?: Record<string, unknown>;
}>(entries: T[]): { items: T[]; broken: { fileName: string; reason: string }[] } {
  const broken: { fileName: string; reason: string }[] = [];
  const primaries = new Map<string, T>();
  for (const entry of entries) {
    if (entry.translationOf) continue;
    primaries.set(entry.slug, { ...entry, ...(entry.translations ? { translations: { ...entry.translations } } : {}) } as T);
  }
  for (const entry of entries) {
    if (!entry.translationOf) continue;
    const primary = primaries.get(entry.translationOf);
    const locale = normalizeContentLang(entry.lang ?? "");
    const fileName = `${entry.translationOf}.${entry.lang || "unknown"}.md`;
    if (!primary) {
      broken.push({ fileName, reason: `译文缺少主条目 ${entry.translationOf}。` });
      continue;
    }
    if (!locale || entry.lang !== locale) {
      broken.push({ fileName, reason: "译文的 lang 不是支持的语言代码。" });
      continue;
    }
    const existing = primary.translations?.[locale];
    if (existing) {
      broken.push({ fileName, reason: `主条目已经有 ${locale} 译文。` });
      continue;
    }
    primaries.set(entry.translationOf, {
      ...primary,
      translations: {
        ...(primary.translations ?? {}),
        [locale]: {
          title: entry.title,
          description: entry.description,
          body: entry.body,
          ...(entry.extra ? { extra: { ...entry.extra } } : {}),
        },
      },
    });
  }
  return { items: [...primaries.values()], broken };
}

export function profileChange(manifest: SiteManifest, profile: Profile): Change {
  return { path: profilePath(manifest), content: serializeProfile(profile) };
}

/**
 * 过滤并去重本地待发布改动：只保留符合当前主题内容目录、合法 slug 且可安全解析的改动，
 * 避免跨主题迁移残留、路径越界或损坏草稿永久卡死发布或静默清空 profile。
 */
export function sanitizePendingChanges(manifest: SiteManifest, changes: Change[]): Change[] {
  if (changes.length === 0) return [];

  const postsPrefix = `${trimSlash(manifest.content.posts)}/`;
  const projectsPrefix = `${trimSlash(manifest.content.projects)}/`;
  const notesDir = notesEnabled(manifest) ? manifestNotesDir(manifest) : null;
  const notesPrefix = notesDir ? `${notesDir}/` : null;
  const profPath = trimSlash(manifest.content.profile);

  // 同路径保留最后一条
  const latestByPath = new Map<string, Change>();
  for (const change of changes) {
    if (!change || typeof change.path !== "string") continue;
    if (change.content !== null && typeof change.content !== "string") continue;
    const cleanPath = trimSlash(change.path);
    if (!cleanPath || cleanPath.split("/").some((seg) => seg === "." || seg === "..")) continue;
    latestByPath.set(cleanPath, { path: cleanPath, content: change.content });
  }

  const valid: Change[] = [];
  for (const change of latestByPath.values()) {
    if (change.path === profPath) {
      if (change.content === null) continue;
      try {
        const parsed = JSON.parse(change.content) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          valid.push(change);
        }
      } catch {
        // 丢弃损坏的 JSON，避免 parseProfile 返回全空资料覆盖真实数据
      }
      continue;
    }

    if (change.path.startsWith(postsPrefix) && change.path.endsWith(".md")) {
      const fileName = change.path.slice(postsPrefix.length);
      if (!parseContentFilename(fileName)) continue;
      if (change.content === null) {
        valid.push(change);
      } else {
        try {
          parsePostFile(fileName, change.content);
          valid.push(change);
        } catch {
          // 丢弃损坏的 YAML frontmatter 或文件名不合法
        }
      }
      continue;
    }

    if (change.path.startsWith(projectsPrefix) && change.path.endsWith(".md")) {
      const fileName = change.path.slice(projectsPrefix.length);
      if (!parseContentFilename(fileName)) continue;
      if (change.content === null) {
        valid.push(change);
      } else {
        try {
          parseProjectFile(fileName, change.content);
          valid.push(change);
        } catch {
          // 丢弃损坏的 YAML frontmatter 或文件名不合法
        }
      }
      continue;
    }

    if (notesPrefix && change.path.startsWith(notesPrefix) && change.path.endsWith(".md")) {
      const slug = change.path.slice(notesPrefix.length, -3);
      if (!isValidSlug(slug)) continue;
      if (change.content === null) {
        valid.push(change);
      } else {
        try {
          parseNote(slug, change.content);
          valid.push(change);
        } catch {
          // 丢弃损坏的 YAML frontmatter
        }
      }
    }
  }

  return valid;
}

/**
 * 把本地尚未发布的 pending 改动叠回从仓库读到的 SiteState，
 * 避免刷新页面、上传图片或更新站点设置后丢掉「待发布」里的编辑。
 */
export function applyPendingChanges(state: SiteState, changes: Change[]): SiteState {
  const valid = sanitizePendingChanges(state.site.manifest, changes);
  if (valid.length === 0) return state;

  const { manifest } = state.site;
  const postsPrefix = `${trimSlash(manifest.content.posts)}/`;
  const projectsPrefix = `${trimSlash(manifest.content.projects)}/`;
  const notesDir = notesEnabled(manifest) ? manifestNotesDir(manifest) : null;
  const notesPrefix = notesDir ? `${notesDir}/` : null;
  const profPath = trimSlash(manifest.content.profile);

  let profile = state.profile;
  const postsBySlug = new Map(state.posts.map((post) => [
    post.slug,
    { ...post, ...(post.translations ? { translations: { ...post.translations } } : {}) },
  ]));
  const projectsBySlug = new Map(state.projects.map((project) => [
    project.slug,
    { ...project, ...(project.translations ? { translations: { ...project.translations } } : {}) },
  ]));
  const notesBySlug = new Map((state.notes ?? []).map((note) => [note.slug, note]));

  for (const change of valid) {
    if (change.path === profPath && change.content !== null) {
      profile = parseProfile(change.content);
      continue;
    }

    if (change.path.startsWith(postsPrefix) && change.path.endsWith(".md")) {
      const fileName = change.path.slice(postsPrefix.length);
      const name = parseContentFilename(fileName);
      if (!name) continue;
      if (change.content === null) {
        if (!name.locale) {
          postsBySlug.delete(name.slug);
        } else {
          const prev = postsBySlug.get(name.slug);
          if (prev?.translations) {
            const translations = { ...prev.translations };
            delete translations[name.locale];
            if (Object.keys(translations).length === 0) delete prev.translations;
            else prev.translations = translations;
          }
        }
      } else if (!name.locale) {
        const parsed = parsePostFile(fileName, change.content);
        const prev = postsBySlug.get(name.slug);
        postsBySlug.set(name.slug, {
          ...parsed,
          ...(prev?.translations ? { translations: { ...prev.translations } } : {}),
        });
      } else {
        const parsed = parsePostFile(fileName, change.content);
        const prev = postsBySlug.get(name.slug);
        if (prev) {
          postsBySlug.set(name.slug, {
            ...prev,
            translations: {
              ...(prev.translations ?? {}),
              [name.locale]: {
                title: parsed.title,
                description: parsed.description,
                body: parsed.body,
                ...(parsed.extra ? { extra: { ...parsed.extra } } : {}),
              },
            },
          });
        }
      }
      continue;
    }

    if (change.path.startsWith(projectsPrefix) && change.path.endsWith(".md")) {
      const fileName = change.path.slice(projectsPrefix.length);
      const name = parseContentFilename(fileName);
      if (!name) continue;
      if (change.content === null) {
        if (!name.locale) {
          projectsBySlug.delete(name.slug);
        } else {
          const prev = projectsBySlug.get(name.slug);
          if (prev?.translations) {
            const translations = { ...prev.translations };
            delete translations[name.locale];
            if (Object.keys(translations).length === 0) delete prev.translations;
            else prev.translations = translations;
          }
        }
      } else if (!name.locale) {
        const parsed = parseProjectFile(fileName, change.content);
        const prev = projectsBySlug.get(name.slug);
        projectsBySlug.set(name.slug, {
          ...parsed,
          ...(prev?.translations ? { translations: { ...prev.translations } } : {}),
        });
      } else {
        const parsed = parseProjectFile(fileName, change.content);
        const prev = projectsBySlug.get(name.slug);
        if (prev) {
          projectsBySlug.set(name.slug, {
            ...prev,
            translations: {
              ...(prev.translations ?? {}),
              [name.locale]: {
                title: parsed.title,
                description: parsed.description,
                body: parsed.body,
                ...(parsed.extra ? { extra: { ...parsed.extra } } : {}),
              },
            },
          });
        }
      }
      continue;
    }

    if (notesPrefix && change.path.startsWith(notesPrefix) && change.path.endsWith(".md")) {
      const slug = change.path.slice(notesPrefix.length, -3);
      if (change.content === null) notesBySlug.delete(slug);
      else notesBySlug.set(slug, parseNote(slug, change.content));
    }
  }

  const posts = [...postsBySlug.values()].sort((a, b) => b.published.localeCompare(a.published));
  const projects = [...projectsBySlug.values()].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  const notes = sortNotes([...notesBySlug.values()]);
  const touched = new Set(valid.map((change) => change.path));
  const broken = (state.broken ?? []).filter((item) => !touched.has(item.path));

  return { ...state, profile, posts, projects, notes, broken };
}
