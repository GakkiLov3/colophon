import { parse as parseYaml } from "yaml";
import type { Change, Post, Profile, Project, SiteManifest, SiteState } from "./types";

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

export function serializePost(post: Post): string {
  const lines = [
    "---",
    `title: ${scalar(post.title)}`,
    `published: ${post.published}`,
    `description: ${scalar(post.description)}`,
    `tags: ${inlineList(post.tags)}`,
    `cover: ${scalar(post.cover)}`,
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
    "---",
    "",
    project.body.trim(),
    "",
  ];
  return lines.join("\n");
}

export function serializeProfile(profile: Profile): string {
  return `${JSON.stringify(profile, null, 2)}\n`;
}

export function parsePost(slug: string, raw: string): Post {
  const { data, body } = splitFrontmatter(raw);
  return {
    slug,
    title: str(data.title),
    published: normalizeDate(data.published),
    description: str(data.description),
    tags: strArray(data.tags),
    cover: str(data.cover),
    body,
  };
}

export function parseProject(slug: string, raw: string): Project {
  const { data, body } = splitFrontmatter(raw);
  return {
    slug,
    title: str(data.title),
    cover: str(data.cover),
    link: str(data.link),
    description: str(data.description),
    order: num(data.order, 0),
    body,
  };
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
  };
}

export function postPath(manifest: SiteManifest, slug: string): string {
  return `${trimSlash(manifest.content.posts)}/${slug}.md`;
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
    // 已经是契约格式，直接用，避免时区来回换算
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      const parsed = new Date(`${text}T00:00:00Z`);
      return Number.isNaN(parsed.getTime()) ? "" : text;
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
 * 把本地尚未发布的 pending 改动叠回从仓库读到的 SiteState，
 * 避免刷新页面、上传图片或更新站点设置后丢掉「待发布」里的编辑。
 */
export function applyPendingChanges(state: SiteState, changes: Change[]): SiteState {
  if (changes.length === 0) return state;

  const { manifest } = state.site;
  const postsPrefix = `${trimSlash(manifest.content.posts)}/`;
  const projectsPrefix = `${trimSlash(manifest.content.projects)}/`;
  const profPath = trimSlash(manifest.content.profile);

  let profile = state.profile;
  const postsBySlug = new Map(state.posts.map((post) => [post.slug, post]));
  const projectsBySlug = new Map(state.projects.map((project) => [project.slug, project]));

  for (const change of changes) {
    const cleanPath = trimSlash(change.path);
    if (cleanPath === profPath) {
      if (change.content !== null) {
        try {
          profile = parseProfile(change.content);
        } catch {
          // 忽略损坏的本地草稿，不让整站打不开
        }
      }
      continue;
    }

    if (cleanPath.startsWith(postsPrefix) && cleanPath.endsWith(".md")) {
      const slug = cleanPath.slice(postsPrefix.length, -3);
      if (!slug || slug.includes("/")) continue;
      if (change.content === null) {
        postsBySlug.delete(slug);
      } else {
        try {
          postsBySlug.set(slug, parsePost(slug, change.content));
        } catch {
          // ignore malformed draft
        }
      }
      continue;
    }

    if (cleanPath.startsWith(projectsPrefix) && cleanPath.endsWith(".md")) {
      const slug = cleanPath.slice(projectsPrefix.length, -3);
      if (!slug || slug.includes("/")) continue;
      if (change.content === null) {
        projectsBySlug.delete(slug);
      } else {
        try {
          projectsBySlug.set(slug, parseProject(slug, change.content));
        } catch {
          // ignore malformed draft
        }
      }
    }
  }

  const posts = [...postsBySlug.values()].sort((a, b) => b.published.localeCompare(a.published));
  const projects = [...projectsBySlug.values()].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

  return { ...state, profile, posts, projects };
}
