/** 编辑器纯函数：不依赖 DOM / React，方便直接用 node --test 覆盖。 */

export interface IssueLike {
  level: string;
  path: string;
}

/** 默认 slug 已被占用时追加 -2 / -3…，避免新建内容覆盖已有文章。 */
export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

/** 从 `posts/slug.en.md#title` 这样的错误路径里取出译文语言；主条目返回 null。 */
export function translationLocaleFromPath(path: string): string | null {
  const match = /\.([a-zA-Z]{2}(?:_[A-Z]{2})?)\.md#/.exec(path);
  return match ? match[1]! : null;
}

/** 主语言与各译文字段共用同一个 id（title / desc / body），按当前视图过滤错误，避免主标题被译文错误误标红。 */
export function issueTargetsField(issues: IssueLike[], field: string, locale: string): boolean {
  return issues.some((issue) => {
    if (!issue.path.endsWith(`#${field}`)) return false;
    const issueLocale = translationLocaleFromPath(issue.path);
    return locale ? issueLocale === locale : issueLocale === null;
  });
}

/** 作品新建时的默认链接名：按标题生成稳定的短后缀，避免每次保存都换一个随机 slug。 */
export function projectSlugFromTitle(title: string): string {
  const normalized = title.trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `project-${(hash >>> 0).toString(36).slice(0, 4)}`;
}

const FIELD_IDS: Record<string, string> = {
  title: "title",
  slug: "slug",
  published: "date",
  date: "date",
  description: "desc",
  desc: "desc",
  cover: "cover",
  body: "body",
  link: "link",
  order: "order",
  start: "start-month",
  end: "end-month",
  name: "name",
  tagline: "tagline",
  avatar: "avatar",
  bio: "bio",
  email: "email",
};

/** 把校验错误路径映射到实际输入框 id（含社交链接的按行 id）。 */
export function fieldIdForIssuePath(path: string): string | null {
  const social = /(?:^|\.)social\[(\d+)\]\.(name|url)(?:$|#)/.exec(path);
  if (social) return `social-${social[2]}-${social[1]}`;
  const key = path.includes("#") ? path.split("#").pop()! : path.split(".").pop()!;
  return FIELD_IDS[key] ?? key ?? null;
}

