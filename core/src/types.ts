/** 内容契约。字段名不可改——所有主题都按这套读写。 */

export interface Post {
  slug: string;
  title: string;
  /** YYYY-MM-DD */
  published: string;
  description: string;
  tags: string[];
  /** http(s) URL 或以 / 开头的 public 路径，可为空 */
  cover: string;
  /** 不含 frontmatter 的 Markdown */
  body: string;
}

export interface Project {
  slug: string;
  title: string;
  cover: string;
  link: string;
  description: string;
  order: number;
  body: string;
}

export interface SocialLink {
  name: string;
  url: string;
}

export interface Profile {
  name: string;
  tagline: string;
  avatar: string;
  bio: string;
  email: string;
  social: SocialLink[];
}

/** 主题仓里的 .site.json */
export interface SiteManifest {
  /** 主题 id，与 colophon-themes/themes.json 对应；老站点可能没有 */
  id?: string;
  name: string;
  demo?: string;
  build: {
    packageManager: "npm" | "pnpm" | "bun";
    node: string;
    command: string;
    output: string;
    /** 主题假定站点在域名根路径时为 true，构建后需要补 base */
    rewriteBase?: boolean;
  };
  content: {
    posts: string;
    projects: string;
    profile: string;
  };
  postFields: string[];
  projectFields?: string[];
  /** 站点外壳能切换到的语言（如 "zh_CN"）；省略表示只有中文 */
  languages?: string[];
  options?: SiteOption[];
}

export interface SiteOption {
  key: string;
  label: string;
  type: "number" | "string" | "boolean";
  default: string | number | boolean;
}

export interface Site {
  owner: string;
  repo: string;
  manifest: SiteManifest;
  /** 仓库默认分支，通常是 main */
  branch: string;
  /** https://<owner>.github.io/ 或 https://<owner>.github.io/<repo>/ */
  url: string;
  isUserSite: boolean;
}

export interface RunInfo {
  id: number;
  status: "queued" | "in_progress" | "completed" | "unknown";
  conclusion: "success" | "failure" | "cancelled" | "skipped" | null;
  createdAt: string;
  updatedAt: string;
  url: string;
  branch: string;
}

export interface SiteState {
  site: Site;
  profile: Profile;
  posts: Post[];
  projects: Project[];
  /** src/data/site.json 里的主题选项 */
  options: Record<string, unknown>;
  lastRun: RunInfo | null;
}

/** 一次发布里的一项改动；content 为 null 表示删除 */
export interface Change {
  path: string;
  content: string | null;
}

export type IssueLevel = "error" | "warning";

export interface Issue {
  level: IssueLevel;
  /** 出问题的位置，例如 `posts/hello-world.md` 或 `profile.name` */
  path: string;
  code: string;
  message: string;
  /** 怎么改 */
  hint?: string;
}
