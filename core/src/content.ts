import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import type { Change, Note, Post, Profile, Project, SiteManifest, SiteState } from "./types";

export interface RawDoc {
  data: Record<string, unknown>;
  body: string;
}

const FRONTMATTER = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export function splitFrontmatter(raw: string): RawDoc {
  const match = raw.match(FRONTMATTER);
  if (!match) return { data: {}, body: raw.trim() };
  const data = (parseYaml(match[1] ?? "") ?? {}) as Record<string, unknown>;
  return { data: data && typeof data === "object" ? data : {}, body: raw.slice(match[0].length).trim() };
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

function extraYamlLines(extra: Record<string, unknown> | undefined): string[] {
  if (!extra) return [];
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(extra)) {
    if (EXTRA_BLOCKED.has(key) || value === undefined) continue;
    clean[key] = value;
  }
  if (Object.keys(clean).length === 0) return [];
  const yaml = stringifyYaml(clean, { lineWidth: 0 }).trimEnd();
  return yaml ? yaml.split(/\r?\n/) : [];
}

const POST_KNOWN = new Set(["title", "published", "description", "tags", "cover"]);
const PROJECT_KNOWN = new Set(["title", "cover", "link", "description", "order", "start", "end"]);
const PROFILE_KNOWN = new Set(["name", "tagline", "avatar", "bio", "email", "social"]);

export function serializePost(post: Post): string {
  const lines = [
    "---",
    `title: ${scalar(post.title)}`,
    `published: ${post.published}`,
    `description: ${scalar(post.description)}`,
    `tags: ${inlineList(post.tags)}`,
    `cover: ${scalar(post.cover)}`,
    ...extraYamlLines(post.extra),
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
  lines.push(...extraYamlLines(project.extra));
  lines.push("---", "", project.body.trim(), "");
  return lines.join("\n");
}

export function serializeNote(note: Note): string {
  const lines = ["---", `date: ${note.date}`, "---", "", note.body.trim(), ""];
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

export function parsePost(slug: string, raw: string): Post {
  const { data, body } = splitFrontmatter(raw);
  const extra = extraFields(data, POST_KNOWN);
  return {
    slug,
    title: str(data.title),
    published: normalizeDate(data.published),
    description: str(data.description),
    tags: strArray(data.tags),
    cover: str(data.cover),
    body,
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

export function parseProfile(raw: string): Profile {
  let data: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object") data = parsed as Record<string, unknown>;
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
    throw new Error("notes are not enabled: manifest.content.notes and capabilities.provides notes are required");
  }
  const dir = manifestNotesDir(manifest);
  if (!dir) throw new Error("manifest.content.notes is not set");
  return `${dir}/${slug}.md`;
}

export function projectPath(manifest: SiteManifest, slug: string): string {
  return `${trimSlash(manifest.content.projects)}/${slug}.md`;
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
    const parsed = new Date(text);
    if (Number.isNaN(parsed.getTime())) return "";
    // 带时间的按 UTC；纯日期（如 "Mar 18 2024"）按本地日期，避免被时区推到前一天
    return /[T:]/.test(text) ? isoDateUTC(parsed) : isoDateLocal(parsed);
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
      const slug = change.path.slice(postsPrefix.length, -3);
      if (!isValidSlug(slug)) continue;
      if (change.content === null) {
        valid.push(change);
      } else {
        try {
          parsePost(slug, change.content);
          valid.push(change);
        } catch {
          // 丢弃损坏的 YAML frontmatter
        }
      }
      continue;
    }

    if (change.path.startsWith(projectsPrefix) && change.path.endsWith(".md")) {
      const slug = change.path.slice(projectsPrefix.length, -3);
      if (!isValidSlug(slug)) continue;
      if (change.content === null) {
        valid.push(change);
      } else {
        try {
          parseProject(slug, change.content);
          valid.push(change);
        } catch {
          // 丢弃损坏的 YAML frontmatter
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
  const postsBySlug = new Map(state.posts.map((post) => [post.slug, post]));
  const projectsBySlug = new Map(state.projects.map((project) => [project.slug, project]));
  const notesBySlug = new Map((state.notes ?? []).map((note) => [note.slug, note]));

  for (const change of valid) {
    if (change.path === profPath && change.content !== null) {
      profile = parseProfile(change.content);
      continue;
    }

    if (change.path.startsWith(postsPrefix) && change.path.endsWith(".md")) {
      const slug = change.path.slice(postsPrefix.length, -3);
      if (change.content === null) postsBySlug.delete(slug);
      else postsBySlug.set(slug, parsePost(slug, change.content));
      continue;
    }

    if (change.path.startsWith(projectsPrefix) && change.path.endsWith(".md")) {
      const slug = change.path.slice(projectsPrefix.length, -3);
      if (change.content === null) projectsBySlug.delete(slug);
      else projectsBySlug.set(slug, parseProject(slug, change.content));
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

  return { ...state, profile, posts, projects, notes };
}
