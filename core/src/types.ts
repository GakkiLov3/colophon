/** 内容契约。字段名不可改——所有主题都按这套读写。 */

/** 单篇文章 / 作品的单语言译文内容；共享元数据（封面、标签、日期、链接等）始终来自主条目 */
export interface ContentTranslation {
  title: string;
  description: string;
  body: string;
  /** 译文文件自己的未声明 frontmatter 扩展字段；不与主条目共享 */
  extra?: Record<string, unknown>;
}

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
  /** 主语言声明（如 zh_CN / en）；缺省视为站点主语言 */
  lang?: string;
  /** 译文映射（locale -> title / description / body）；写入时拆成同级 <slug>.<locale>.md 文件 */
  translations?: Record<string, ContentTranslation>;
  /** 内部解析：译文文件指向的主条目 slug；普通主条目不应带此字段 */
  translationOf?: string;
  /** 未声明的 frontmatter 扩展字段（如 draft、pinned、repoUrl）；编辑时按原值保留 */
  extra?: Record<string, unknown>;
}

export interface Project {
  slug: string;
  title: string;
  cover: string;
  link: string;
  description: string;
  order: number;
  /** 开始月份 YYYY-MM（可选，老作品没有） */
  start?: string;
  /** 结束月份 YYYY-MM 或 "present"（可选，老作品没有） */
  end?: string;
  body: string;
  /** 主语言声明（如 zh_CN / en）；缺省视为站点主语言 */
  lang?: string;
  /** 译文映射（locale -> title / description / body） */
  translations?: Record<string, ContentTranslation>;
  /** 内部解析：译文文件指向的主条目 slug */
  translationOf?: string;
  /** 未声明的 frontmatter 扩展字段；编辑时按原值保留 */
  extra?: Record<string, unknown>;
}

/** 小笺：短内容，按 date 归入最近一年的活动热力图；无标题 / 摘要 / 描述 / 封面 / 标签 */
export interface Note {
  slug: string;
  /** YYYY-MM-DD，热力图与时间线归属唯一依据 */
  date: string;
  /** 不含 frontmatter 的 Markdown */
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
  /** 未声明的 profile.json 扩展字段；编辑时按原值保留 */
  extra?: Record<string, unknown>;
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
    /** 小笺目录；0.4 起内置主题与模板必填，旧站点可缺省 */
    notes?: string;
  };
  postFields: string[];
  projectFields?: string[];
  /** 站点外壳能切换到的语言（如 "zh_CN"）；省略表示只有中文 */
  languages?: string[];
  /** 这套主题已有的页面，供「自定义菜单」挑选（只允许指到这些路径） */
  routes?: SiteRoute[];
  options?: SiteOption[];
  /** 主题能力声明：catalog 版本 + 平台允许但非必需的能力 id */
  capabilities?: SiteCapabilities;
}

export interface SiteCapabilities {
  catalog?: number;
  provides?: string[];
}

export interface SiteRoute {
  path: string;
  label: string;
  labelEn?: string;
}

export interface SiteOptionChoice {
  value: string;
  label: string;
  labelEn?: string;
}

export interface SiteOption {
  /** 支持点号路径，如 "features.rss"，写进 src/data/site.json 的嵌套位置 */
  key: string;
  label: string;
  labelEn?: string;
  type: "number" | "string" | "boolean" | "select" | "image";
  default: string | number | boolean;
  choices?: SiteOptionChoice[];
  min?: number;
  max?: number;
  step?: number;
  /** 界面上分组，缺省是 "look" */
  group?: SiteOptionGroup;
  hint?: string;
  hintEn?: string;
  /** 这个选项依赖的主题能力 id；主题未声明提供时应用不显示该选项 */
  requires?: string;
}

export type SiteOptionGroup = "look" | "content" | "features" | "identity" | "menu";

/** 写进 src/data/site.json 的自定义菜单项 */
export interface SiteMenuLink {
  label: string;
  href: string;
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
  /** 触发这次运行的 commit（失败报告要用它去重） */
  sha?: string;
}

export interface SiteState {
  site: Site;
  profile: Profile;
  posts: Post[];
  projects: Project[];
  /** 小笺；主题不支持或目录缺失时为空数组 */
  notes: Note[];
  /** src/data/site.json 里的主题选项 */
  options: Record<string, unknown>;
  lastRun: RunInfo | null;
  /** 加载这份状态时仓库分支的 HEAD；用于写入前的并发校验 */
  headSha?: string;
  /** 解析失败的文件：坏掉的 frontmatter 不应让整个站点连不上 */
  broken?: { path: string; reason: string }[];
}

/** 一次发布里的一项改动；content 为 null 表示删除 */
export interface Change {
  path: string;
  content: string | null;
  /** 仅受控删除流程设置的标记；commitAgentChanges 拒绝未标记的 content: null */
  delete?: true;
  /** content 为 base64 图片数据时使用；只允许 public/uploads 下的图片文件 */
  encoding?: "base64";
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
