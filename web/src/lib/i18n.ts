export type Locale = "zh" | "en";

/** 每条：[中文, English] */
const dict = {
  "app.name": ["Colophon", "Colophon"],
  "nav.overview": ["概览", "Overview"],
  "nav.profile": ["资料", "Profile"],
  "nav.posts": ["文章", "Posts"],
  "nav.projects": ["作品", "Projects"],
  "nav.theme": ["主题", "Theme"],
  "nav.logout": ["退出", "Sign out"],
  "nav.openSite": ["打开网站", "Open site"],

  "login.title": ["你的网站，从这里开始", "Your site starts here"],
  "login.lede": [
    "用 GitHub 登录，写点东西，点发布。网站会出现在你自己的域名下。",
    "Sign in with GitHub, write something, hit publish. Your site goes live on your own address.",
  ],
  "login.button": ["使用 GitHub 登录", "Sign in with GitHub"],
  "login.note": [
    "只会读写你公开仓库里的内容文件，不碰代码。",
    "Only content files in your public repo are touched. Never your code.",
  ],
  "login.exchanging": ["正在登录…", "Signing in…"],
  "login.failed": ["登录失败", "Sign-in failed"],

  "setup.title": ["给你的网站取个地址", "Pick an address for your site"],
  "setup.lede": [
    "先检查名字，再创建仓库。创建过程约 10 秒。",
    "We check the name first, then create the repo. About 10 seconds.",
  ],
  "setup.rootLabel": ["根地址", "Root address"],
  "setup.rootNote": ["最好记，但每个账号只有一个。", "The nicest one, but each account has only one."],
  "setup.subLabel": ["子路径", "Sub-path"],
  "setup.subNote": ["永远可用，地址会多一段。", "Always available, with an extra path segment."],
  "setup.free": ["可以用", "Available"],
  "setup.taken": ["已被占用", "Taken"],
  "setup.checking": ["检查中…", "Checking…"],
  "setup.repoName": ["仓库名", "Repository name"],
  "setup.create": ["创建网站", "Create site"],
  "setup.creating": ["正在创建仓库、开启 Pages…", "Creating the repo and enabling Pages…"],
  "setup.renameHint": [
    "如果那是旧仓库，可以在 GitHub 里给它改名，旧站不会消失，只会移到 /旧名/。",
    "If that is an old repo, rename it on GitHub. The old site does not vanish, it moves to /old-name/.",
  ],
  "setup.openSettings": ["去 GitHub 改名", "Rename on GitHub"],
  "setup.connect": ["连接这个已有站点", "Connect this existing site"],
  "setup.url": ["网站地址", "Site address"],

  "overview.title": ["概览", "Overview"],
  "overview.site": ["你的网站", "Your site"],
  "overview.theme": ["主题", "Theme"],
  "overview.last": ["最近一次发布", "Last publish"],
  "overview.never": ["还没有发布过", "Not published yet"],
  "overview.pending": ["{n} 处改动待发布", "{n} changes waiting"],
  "overview.nothing": ["没有未发布的改动", "No unpublished changes"],
  "overview.publish": ["发布", "Publish"],
  "overview.publishing": ["发布中…", "Publishing…"],
  "overview.openSite": ["打开网站", "Open site"],
  "overview.repo": ["仓库", "Repository"],
  "overview.actions": ["构建记录", "Build history"],
  "overview.tip": [
    "发布后大约 1 分钟生效；GitHub 的 CDN 可能缓存 10 分钟。",
    "Live in about a minute; GitHub's CDN may cache for 10 minutes.",
  ],
  "stage.queued": ["排队中", "Queued"],
  "stage.building": ["构建中", "Building"],
  "stage.deploying": ["部署中", "Deploying"],
  "stage.done": ["完成", "Done"],
  "stage.failed": ["失败", "Failed"],
  "stage.cancelled": ["已取消", "Cancelled"],

  "profile.title": ["资料", "Profile"],
  "profile.name": ["名字", "Name"],
  "profile.tagline": ["一句话介绍", "One-line intro"],
  "profile.avatar": ["头像链接", "Avatar URL"],
  "profile.bio": ["自我介绍", "About you"],
  "profile.email": ["邮箱（可选）", "Email (optional)"],
  "profile.social": ["社交链接", "Social links"],
  "profile.addLink": ["添加链接", "Add link"],
  "profile.linkName": ["名称", "Name"],
  "profile.linkUrl": ["链接", "URL"],

  "posts.title": ["文章", "Posts"],
  "posts.new": ["写新文章", "New post"],
  "posts.empty": ["还没有文章。", "No posts yet."],
  "posts.untitled": ["未命名", "Untitled"],
  "posts.confirmDelete": ["删除《{title}》？发布后才会真正消失。", "Delete “{title}”? It disappears after you publish."],

  "editor.new": ["新文章", "New post"],
  "editor.edit": ["编辑文章", "Edit post"],
  "editor.slug": ["链接名", "Slug"],
  "editor.slugHint": ["英文小写、数字、连字符，会出现在网址里。", "Lowercase letters, numbers, hyphens. Appears in the URL."],
  "editor.title": ["标题", "Title"],
  "editor.date": ["日期", "Date"],
  "editor.desc": ["摘要", "Summary"],
  "editor.tags": ["标签", "Tags"],
  "editor.tagsHint": ["回车或逗号都能确认一个标签。", "Enter or a comma turns it into a tag."],
  "editor.cover": ["封面链接（可选）", "Cover URL (optional)"],
  "editor.bold": ["加粗", "Bold"],
  "editor.strike": ["删除线", "Strikethrough"],
  "editor.underline": ["下划线", "Underline"],
  "editor.highlight": ["荧光笔", "Highlight"],
  "editor.more": ["更多格式", "More formats"],
  "editor.h1": ["一级标题", "Heading 1"],
  "editor.h2": ["二级标题", "Heading 2"],
  "editor.h3": ["三级标题", "Heading 3"],
  "editor.task": ["任务列表", "Task list"],
  "editor.codeBlock": ["代码块", "Code block"],
  "editor.table": ["表格", "Table"],
  "editor.hr": ["分割线", "Divider"],
  "editor.math": ["行内公式", "Inline math"],
  "editor.mathBlock": ["块级公式", "Block math"],
  "editor.footnote": ["脚注", "Footnote"],
  "editor.color": ["文字颜色", "Text colour"],
  "editor.fontSize": ["字号", "Size"],
  "editor.emoji": ["表情", "Emoji"],
  "editor.richHint": [
    "颜色和字号会以一段 HTML 写进正文，换主题后仍然有效。",
    "Colour and size are written as a small piece of HTML in the post, so they survive a theme change.",
  ],
  "editor.italic": ["斜体", "Italic"],
  "editor.heading": ["小标题", "Heading"],
  "editor.list": ["无序列表", "Bullet list"],
  "editor.ordered": ["有序列表", "Numbered list"],
  "editor.quote": ["引用", "Quote"],
  "editor.code": ["行内代码", "Inline code"],
  "editor.link": ["链接", "Link"],
  "editor.preview": ["阅读预览", "Preview"],
  "editor.backToEdit": ["回到编辑", "Back to editing"],
  "editor.previewEmpty": ["还没有正文。", "Nothing to preview yet."],
  "editor.rendering": ["渲染中…", "Rendering…"],
  "editor.loadingEditor": ["正在打开编辑器…", "Opening the editor…"],
  "editor.tagPlaceholder": ["输入后按回车", "Type, then press Enter"],
  "editor.tagRemove": ["删除标签", "Remove tag"],
  "editor.tagTooLong": ["标签最多 30 个字。", "A tag can be at most 30 characters."],
  "editor.body": ["正文", "Body"],
  "editor.bodyPlaceholder": ["直接写。选中文字再按工具栏的按钮就能加粗、变标题。", "Just write. Select text and hit a toolbar button to bold it or make it a heading."],
  "editor.save": ["保存到待发布", "Save as draft change"],
  "editor.staged": ["已保存到待发布", "Saved as draft change"],
  "editor.upload": ["上传图片", "Upload image"],
  "editor.uploading": ["上传中…", "Uploading…"],
  "editor.cancel": ["取消", "Cancel"],

  "projects.title": ["作品", "Projects"],
  "projects.new": ["添加作品", "New project"],
  "projects.empty": ["还没有作品。", "No projects yet."],
  "projects.link": ["项目链接", "Project link"],
  "projects.order": ["排序（小的在前）", "Order (lower first)"],
  "projects.desc": ["一句话描述", "One-line description"],
  "projects.cover": ["封面链接（可选）", "Cover URL (optional)"],
  "projects.body": ["详情（Markdown，可选）", "Details (Markdown, optional)"],
  "projects.confirmDelete": ["删除《{title}》？发布后才会真正消失。", "Delete “{title}”? It disappears after you publish."],

  "theme.title": ["主题", "Theme"],
  "theme.lede": [
    "换主题会替换主题文件，你的文章和资料会原样保留。",
    "Switching replaces the theme files; your posts and profile stay as they are.",
  ],
  "theme.current": ["当前", "Current"],
  "theme.use": ["使用", "Use"],
  "theme.switching": ["正在换主题…", "Switching…"],
  "theme.demo": ["演示", "Demo"],
  "theme.preview": ["预览", "preview"],
  "theme.loadingThemes": ["主题列表没加载出来，刷新一下。", "Themes did not load. Refresh to try again."],
  "theme.done": ["已切换，约一分钟后生效。", "Switched. Live in about a minute."],
  "theme.options": ["外观", "Appearance"],
  "theme.hue": ["主题色", "Accent colour"],
  "theme.apply": ["应用", "Apply"],
  "theme.applying": ["应用中…", "Applying…"],
  "theme.applied": ["已应用，约一分钟后生效。", "Applied. Live in about a minute."],
  "theme.update": ["更新主题文件", "Update theme files"],
  "theme.updated": ["已更新，约一分钟后生效。", "Updated. Live in about a minute."],
  "theme.language": ["默认语言", "Default language"],
  "theme.languageHint": [
    "访客的浏览器语言匹配时自动切换；没匹配到就用这个。不会翻译你的文章。",
    "Visitors get the copy their browser asks for; this is the fallback. Your posts are never translated.",
  ],
  "theme.languageOnlyZh": ["这套主题只提供中文界面。", "This theme only ships a Chinese interface."],

  "mode.label": ["外观", "Appearance"],
  "mode.light": ["日间", "Light"],
  "mode.dark": ["夜间", "Dark"],
  "mode.system": ["跟随系统", "System"],
  "overview.eyebrow": ["你的网站", "Your site"],
  "overview.preview": ["实时预览", "Live preview"],
  "overview.noPreview": ["发布后这里会显示你的网站。", "Your site appears here after you publish."],
  "overview.inspect": ["发布与主题", "Publish and theme"],
  "run.success": ["成功", "Success"],
  "run.failure": ["失败", "Failed"],
  "run.cancelled": ["已取消", "Cancelled"],
  "run.running": ["进行中", "Running"],
  "analytics.title": ["访问", "Visits"],
  "analytics.today": ["今天", "Today"],
  "analytics.week": ["7 天", "7 days"],
  "analytics.total": ["总计", "Total"],
  "analytics.empty": ["还没有人访问，发出去就有了。", "No visits yet. Share your site."],
  "analytics.top": ["看得最多的页面", "Most visited"],

  "common.save": ["保存", "Save"],
  "common.cancel": ["取消", "Cancel"],
  "common.delete": ["删除", "Delete"],
  "common.loading": ["加载中…", "Loading…"],
  "common.retry": ["重试", "Retry"],
  "common.error": ["出错了", "Something went wrong"],
  "common.edit": ["编辑", "Edit"],
  "common.required": ["必填", "Required"],
} as const;

export type MessageKey = keyof typeof dict;

let locale: Locale = (localStorage.getItem("colophon.locale") as Locale) || "zh";

export function getLocale(): Locale {
  return locale;
}

export function setLocale(next: Locale): void {
  locale = next;
  localStorage.setItem("colophon.locale", next);
  document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
}

export function t(key: MessageKey, vars?: Record<string, string | number>): string {
  const entry = dict[key];
  let text: string = entry[locale === "zh" ? 0 : 1];
  if (vars) {
    for (const [name, value] of Object.entries(vars)) text = text.replace(`{${name}}`, String(value));
  }
  return text;
}
