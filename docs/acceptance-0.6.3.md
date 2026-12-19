# Colophon 0.6.3 验收记录 —— Whono 主题

- 日期：2026-12-19
- 版本：`0.6.3`（Agent 契约 16 个 MCP 工具不变）
- 主题：新增 `whono`（Whono，中文极简双栏写作）；现有 Fuwari、Firefly、Gyoza、Cactus、Sphere 保留
- 交付范围：Whono 主题适配 + 完整主题地板；七套示例站同步；落地页主题墙 6 套（3 + 3 居中）；主仓 / MCP / 文档版本与 Release；不改平台内容模型与 MCP 工具面

## 1. 范围与设计决定

- **上游与基线**：基于 [cxro/astro-whono](https://github.com/cxro/astro-whono)（MIT，Astro 7 + Svelte 本地 Admin Console）。Colophon 适配版以 Astro 5 + 原生 CSS + pnpm / Node 22 承载 Whono 视觉资产与样式，不引入上游后台运行时。
- **保留的 Whono 视觉与交互**：左侧固定侧栏（站点名 / 斜体手记 / 圆点导航 / 搜索 / 书架 · RSS · 外观按钮）+ 右侧单列内容，窄屏折叠为顶部横向导航；原生本地字体子集（LXGW WenKai Lite、Noto Serif SC，全部 woff2）；奶油白 `#fffefc` / 炭黑 `#1a1a1a` 配色；斜体手记与衬线标题；三态外观（浅色 / 跟随系统 / 深色，`localStorage["whono.theme-mode"]`）；文章与作品详情页沉浸阅读模式（隐藏侧栏 / 分隔线 / 页脚，正文加大加宽；正文右下角浮动退出按钮 + Escape 退出，焦点归还）；`prefers-reduced-motion` 降级。
- **保留的写作能力**：KaTeX 公式；`:::note` / `:::tip` / `:::warning` 走共享 Admonitions；Whono 额外保留 `:::info` 手写感注释（上游 remark-callout 适配为仅处理 info）、`:::details` / `:::spoiler`、`==高亮==`（remark-mark）与图注 / 正文图库样式（`figure` / `ul.gallery`，原始 HTML 经 rehype-raw + 共享 rehypeImgMeta 补齐 `loading`/`decoding`/真实宽高）；共享 GitHub 卡片 / `::video` / Admonitions / Spoiler / 代码复制按钮。
- **完整 0.6.1+ 主题地板**：固定 Colophon 内容目录与数据；`/notes/` 365 天热力图 + 月→日时间线 + 无搜索 / 分享；`/archive/` 纯文章 + 作品双时间线（`#posts` / `#projects`、`data-project-period` 本地化时段、无筛选）；`/projects/` 列表 + `/projects/<slug>/` Markdown 详情、封面真实尺寸、安全外链与升序 `order`；侧栏共享搜索框 + `/search/` 页（中英 22 条 = 17 文章 + 5 作品，排除小笺 / 草稿 / 重复译文）；文章 / 作品详情共享分享（canonical URL、复制链接、本地 SVG 二维码、Escape 与焦点返回）；逐条译文与 `about.en.md`、双语外壳、内容卡片 SSR 计数、`Powered by Colophon`、唯一 `<h1>`、canonical、JSON-LD、OG / Twitter、RSS / robots / sitemap。
- **主题选项与额外能力**：`themeColorHue`（默认 0，生成可见朱红 `hsl(0 74% 42%)` 与暗色珊瑚主色）、`postsPerPage`、`features.rss`、`features.katex`；额外能力 `readingTime`（构建期估算字数 / 分钟，显示在文章详情）与 `readingMode`；不声明字数统计 / 站点统计等地板。
- **删除的上游模块与依赖**：本地 Admin Console（`/admin`、`/api/admin`、Svelte / CodeMirror / AWS S3 上传 / sharp 图片处理）、上游开发脚本、bits 草稿生成器、`/checks` 路由、分类 / 标签筛选页、旧 `essay / bits / memo / archive` 集合映射；主题自身不访问本地后台或远程 API；共享层按 0.6.1 契约提供 GitHub 卡片 best-effort（构建期有总时限，失败降级浏览器抓取）、用户自行配置的 GoatCounter 与视频嵌入；构建仅走 `src/_colophon/build-multilingual.mjs` 与共享 GitHub 卡片 best-effort；不打包 woff / ttf 字体。
- **文档与主题注册**：`themes.json` 新增 `whono`（demo 指向 `colophon-whono`，缩略图 `previews/whono.png`）；`.site.json#demo` 同步；`themes/whono/README.md`、`colophon-themes/README*.md`、主仓 `AGENTS.md` / `PLAN.md` / `README*.md` / `docs/README.md` 更新到 0.6.3。

## 2. 仓库、提交与部署

| 仓库 / 产物 | 提交 / 动作 | 证据 |
|---|---|---|
| `GakkiLov3/colophon-themes` | `509bb6d feat: add Whono theme for Colophon 0.6.3` → `ccfcea5 fix: address 0.6.3 review findings for Whono` → `e766734 fix: anchor Whono reader exit button to bottom-right` → `757fd62 fix: remove remaining Whono dashboard CSS and finish docs` | 最终主题 CI run `50454836122` success（7 个矩阵任务：fuwari / cactus / sphere / firefly / gyoza / whono / template；初始 `50451825068` 为首版）；`pnpm sync:kit:check` 七目录各 29 文件一致；`pnpm check:theme all` 全部 PASS；`themes.json` 6 个可选主题 |
| `GakkiLov3/colophon-whono` | `c6b2686 feat: initialize 林小满 Whono demo site with shared content` → `b579453 fix: sync Whono reading mode, callouts and metadata fixes` → `bf74991 fix: anchor Whono reader exit button to bottom-right` → `52fe658 fix: sync final Whono CSS cleanup`；Pages 通过 `gh api -X POST repos/GakkiLov3/colophon-whono/pages -f build_type=workflow` 启用 | 最终 Actions run `50454849558` success（初始 `50451874771`）；<https://gakkilov3.github.io/colophon-whono/> HTTP 200 |
| 其他六套示例站 | 既有内容与主题不变，共享地板兼容 | 生产检查七站全部通过；均为同一人物「林小满 / 半满」17 文章 + 5 作品 + 35 小笺 |
| 主仓 `GakkiLov3/colophon` | 版本 / changelog / README / AGENTS / PLAN / 落地页 / 验收文档 / MCP standalone / tag `v0.6.3` + GitHub Release | 见文末发布记录 |
| 生产 Web | `wrangler pages deploy dist --project-name colophonapp` → 预览 `https://e367b7fa.colophonapp.pages.dev`（补齐 roots），别名 <https://colophonapp.pages.dev> | Service Worker 缓存 `colophon-shell-073a534e3b73`，入口 `assets/app-B5Xbqvcg.js`；生产 `/changelog.json` 首条 `0.6.3` 已含修订后的 Admonitions / 退出按钮表述（MCP SHA `ae0dbf4d...` 不变）；落地页 `/landing/theme-whono-{light,dark}.png` 均 1440×900 |
| MCP standalone | SHA-256 `ae0dbf4d7f633f2a7eeb0893bc309e01aef1ca08871b8903bf54075e92cea69a` | `mcp/dist/colophon-mcp.mjs` = `web/public/mcp/colophon-mcp.mjs` = `web/dist/mcp/colophon-mcp.mjs` = `~/.config/colophon-mcp/server.mjs` = 生产 `/mcp/colophon-mcp.mjs`；`--version` 输出 `0.6.3`；已 `magpie library sync` |

## 3. 自动化门禁（本地）

| 门禁 | 命令 | 结果 |
|---|---|---|
| Core / MCP / Web | `pnpm --filter ... typecheck && test && build` | Core 24 files / 288 tests；MCP 4 files / 70 tests；Web 100 tests / 0 failed；全部通过 |
| 严格未使用变量检查 | 三包 `tsc --noEmit --noUnusedLocals --noUnusedParameters` | 全部 exit 0 |
| 主题共享层 | `cd colophon-themes && pnpm sync:kit:check` | 七目录 + template 各 29 文件逐字节一致 |
| 主题契约全量 | `pnpm check:theme all` | `cactus` / `firefly` / `fuwari` / `gyoza` / `whono` / `sphere` / `template` 各自 root、`/demo/`、KaTeX-disabled、empty-state 全部 PASS |
| 共享 kit 变更 | `pnpm sync:kit:check` | 保留预转换 containerDirective 的共享 `markdown.ts` 变更已同步到七主题与模板；独立模板仓 `fb7e1e6` 同步 |
| Whono 静态检查 | `cd themes/whono && pnpm check` | `Result (51 files): 0 errors, 0 warnings, 16 hints`（exit 0） |
| 落地页构建与文案检查 | `pnpm --filter @colophon/web build`、`copy-lint` | build 通过；copy-lint `0 FAIL, 9 WARN`；layout raw check 为既有 Atelier 基线，无新增豁免 |
| Whono 依赖锁文件 | `pnpm install --frozen-lockfile --offline` | exit 0；CI 矩阵已包含 whono |

## 4. 真实生产浏览器验收（渠道一：ego-browser）

生产地址 `https://gakkilov3.github.io/colophon-whono/`，真实 Chromium，1440×900 / 移动 390×844：

- **首页（zh_CN）**：`title=林小满`、唯一 `h1=林小满`、`lang=zh-CN`；双栏 `.shell` + `#site-sidebar`；侧栏标题「林小满」、斜体手记、圆点导航 7 项（首页 / 文章 / 作品 / 小笺 / 归档 / 标签 / 关于）链接均带 `/colophon-whono/` 且首页 `aria-current=page`；首页最新 5 篇文章；页脚内容卡片计数 `文章 17 / 作品 5 / 小笺 35`；Credits 存在；破图 0；无横向溢出（`scrollWidth = clientWidth = 1440`）；首屏头图 `/uploads/banman-banner-2026-06-08.jpg` `naturalWidth=1536`；正文 computed 字体 `"Noto Serif SC", ui-serif, Georgia, ...`；主题变量 `--accent: hsl(0 74% 42%)`。
- **侧栏搜索**：内嵌索引 22 条，无 `/notes/`；输入「台灯」显示「5 条结果」，首条 `/colophon-whono/posts/graduation-project-fourth-version/`；英文壳 `/en/` 搜索框 placeholder `Search posts and projects…`，`/en/search/` 搜索 `lamp` 显示 `8 results`，首条 `/colophon-whono/en/posts/a-few-notes-on-making-do/`，索引 22 条。
- **文章详情**：`h1=毕业设计第四版：让它能被修`；`[data-colophon-share]` 存在；打开分享后 `data-share-url` 为 `https://gakkilov3.github.io/colophon-whono/posts/graduation-project-fourth-version/`、本地 SVG 二维码生成、`aria-expanded=true`、焦点进入面板；Escape 后面板关闭、`aria-expanded=false`、焦点归还触发按钮；阅读模式按钮初始 `aria-disabled=false`，点击后 `body[data-reading="immersive"]`、侧栏 `display:none`、正文宽度 860px、`aria-pressed=true`，正文右下角出现 `#reader-exit` 浮动退出按钮且焦点移到该按钮；点击退出或按 Escape 后侧栏恢复、焦点回到 `#reader-toggle`。封面文章 `/posts/pour-over-coffee-at-home/` 题图 `width=1536 height=1024` 且 `naturalWidth=1536`。
- **作品**：`/projects/` 5 张卡片、5 个本地化时段（`2026.09 — 至今` 等）；详情 `/projects/repairable-everyday-objects/` 标题「毕业设计：可修复的日常小物」、时段与描述、完整 Markdown 正文（`h2=从哪一步开始`）、分享根存在。
- **小笺**：365 个 `[data-notes-heatmap-cell]`、标题 `小笺 / 35 条小笺`；搜索索引 0、分享根 0；无横向溢出。
- **归档**：静默纯双时间线，`[data-timeline=posts]` 17 条、`[data-timeline=projects]` 5 条；无筛选 UI（`data-archive-filter` / `.archive-filter` = 0）。
- **英文外壳 `/en/`**：`lang=en`；导航 `Home / Posts / Projects / Notes / Archive / Tags / About`；页脚 `Content Posts 17 Projects 5 Notes 35`。
- **主题色**：`themeColorHue` 在桌面与移动端、浅色与深色下均由 `hsl(var(--theme-hue) ...)` 驱动（移动端深色规则不被上游 `body` 变量覆盖）；`identity.logo` 渲染于侧栏标题旁（28×28 安全图片）；首页头图读取本地 public 真实宽高（`1536×864`）。
- **外观**：三态按钮在浅色 / 跟随系统 / 深色间循环并持久化 `whono.theme-mode`；深色 `data-theme=dark`、`body` 背景 `rgb(26, 26, 26)`，验收截图保存。
- **详情搜索页**：`/search/` 仅保留页面内 1 个 `SearchBox`（`hideSidebarSearch`），不再与侧栏搜索框重复 ID / landmark。
- **移动 390×844**：`scrollWidth=clientWidth=390`；侧栏折叠为顶部单行导航（`navRows=44`），搜索框可见，破图 0；截图 `whono-home-mobile.png`。
- **落地页（生产 `colophonapp.pages.dev`）**：主题墙 6 张卡（Fuwari / Firefly / Gyoza 第一行，Whono / Astro Sphere / Astro Cactus 第二行，x=120 / 526 / 932，卡片宽 388，y=315 / 629），全部 12 张明暗缩略图 `naturalWidth=1440`；`6 套主题 / 6 themes`、`六套完整的站点主题 / 6 complete site themes`；1440 无横向溢出，390 移动 `sw=cw=390`、卡片宽 342。
- 截图证据：`whono-home-light.png`、`whono-home-dark.png`、`whono-post.png`、`whono-projects.png`、`whono-notes.png`、`whono-en.png`、`whono-home-mobile.png`、`landing-themes.png`（本目录）。

## 5. 生产 HTTP 全量检查

只读脚本 `docs/acceptance-0.6.3/verify-live.mjs`（`NODE_USE_ENV_PROXY=1 /Users/gyk/.local/bin/with-proxy node docs/acceptance-0.6.3/verify-live.mjs`）：**715 passed / 0 failed**。

- 七套示例站各 16 条路由 HTTP 200（含中英文首页 / 文章 / 作品 / 列表 / 小笺 / 归档 / 标签 / 关于 / RSS / robots / sitemap）；所有文本页单 `h1` 与 `data-colophon-credit`；缺失路径 404；Whono / Firefly / Gyoza 自定义 404 标题与署名核验。
- 七站中英文文章与作品详情各 1 个分享根、canonical URL 与逐语言标签精确匹配；列表 / 归档 / 标签 / 关于 / 小笺无分享根；小笺页 365 热力图格、无搜索索引 / 结果 / 分享；搜索索引 22 条 = 17 文章 + 5 作品，无小笺 / 草稿 / 重复，zh / en URL 与 base 正确。
- Whono 额外断言：`/projects/` 与 `/en/projects/` 各 5 个 `data-project-period`（zh「至今」、en `Present`）并链接详情；`/search/` 与 `/en/search/` 200 且含共享搜索标记；首页双栏壳、侧栏、三态主题按钮图标与阅读模式按钮；无上游默认文案；封面文章详情输出 `1536×1024`；归档恰好两条时间线且无筛选；自定义 404。

## 6. 生产 MCP 只读回归（渠道二）

从生产地址下载 `/mcp/colophon-mcp.mjs`（SHA-256 与本地一致），使用标准 MCP stdio 客户端以设备登录 token（不打印）做只读调用：

- `serverVersion = 0.6.3`、工具数 16（工具名与调用契约未变）；英文 instructions 为 `Current version: 0.6.3 Agent contract (MCP).`。
- `list_templates` 返回 6 个主题：`fuwari / sphere / cactus / firefly / gyoza / whono`；Whono 能力声明含 `archive / tags / pagination / jsonld / shareImage / themeColor / katex / notes / projects.detail / search / share / github.cards / readingTime / readingMode`；选项为 `themeColorHue / postsPerPage / features.rss / features.katex`。
- `validate GakkiLov3/colophon-whono` → `isError=false, ok=true, issues=0`。
- `get_site` 七套示例站全部成功（`include_content: false`）：主题分别 `whono / gyoza / firefly / fuwari / fuwari / cactus / sphere`，`profile.name = 林小满`，计数均为 `17 posts / 5 projects / 35 notes`。
- MCP 写路径未用于线上示例站；`publish(confirm=true)` 等写门禁由现有 70 个 MCP 单测与 0.6.1 验收覆盖（本版不改工具面）。

## 7. 边界与后续

- 本版只新增 Whono 主题；Constructa、Starfolio、Misthaven、Zaggonaut、Multiterm 与 0.6.9 主题能力目录 / Landing-App 功能列表按 `PLAN.md §3.2` 继续。
- Whono 的 `readingTime` / 字数为构建期估算（CJK 字符按字、拉丁词按词，约 300 字 / 分钟），不是精确阅读统计；不声明字数 / 站点统计地板。
- 上游 Whono 的本地 Admin Console、bits 草稿生成器、后台 Svelte / CodeMirror / S3 上传与 `/checks` 路由不包含在本主题中（平台写作与发布由 Colophon 工作台 + MCP 提供）；上游 `bits / memo` 内容类型并入 `/notes/`。
- 浏览器矩阵沿用 0.6.0 如实边界：本机 macOS Chromium（ego-browser）实测桌面 + 390 移动视口；未新增 Windows / Edge / Safari / Firefox 实机验证。
- GitHub Pages CDN 对 HTML / JS 有约 10 分钟缓存；本轮验收用无缓存参数 / 重新部署后生产地址核验。
- 构建期 GitHub 卡片真实联网不强制断言（共享 best-effort），由 checker 注入数据验证静态 / 降级与本地化，并有总等待预算；与 0.6.1 / 0.6.2 一致。

## 8. 对抗式独立复审

首轮独立对抗式复审：**FAIL —— 1 High / 3 Medium / 6 Low**。全部问题均已在主题提交 `ccfcea5`、示例站提交 `b579453`、模板 `fb7e1e6` 与主仓文档中修复并验证：

| 级别 | 发现 | 修复与验证 |
|---|---|---|
| High | 阅读模式隐藏侧栏后没有退出按钮，进入后只能刷新 / 导航离开 | 详情页渲染正文右下角固定 `#reader-exit` 浮动按钮（`position: fixed`，44×44，生产 rect x=1372 y=832），进入时显示并接管焦点；点击或 Escape 退出并归还焦点到 `#reader-toggle`；生产验证通过 |
| Medium | 上游 `remarkCallout` 在共享插件之后运行，所有 `containerDirective` 已被消费，`:::info` 变裸 div，`.callout` 样式从不生效 | 将 `remarkDirective`、Whono `remarkCallout`（仅处理 `:::info`）、`remarkContentDirectives`（`:::details` / `:::spoiler`）前置于共享插件；共享 `markdown.ts` 跳过已有 `data.hName` / `hProperties` 的预转换容器并同步全部主题；`:::note` / `tip` / `warning` 保持共享 `colophon-admonition` 地板，`:::info` 输出 `div.callout.info`；临时 fixture 构建验证 `div.callout.info`、`aside.colophon-admonition`、`<mark>` 与 `:::details` 均按预期输出，checker 全 PASS |
| Medium | `themeColorHue` 在 ≤900px 深色模式被上游 `body:not(.admin-page) { --accent: #f87171 }` 覆盖 | 在 `whono-extra.css` 以同优先级后置规则 + `body.whono-body` 覆盖移动端深色 `--accent` / `--accent-soft`；静态检查 CSS 输出与桌面 / 移动、明 / 暗一致跟随色相 |
| Medium | `identity.logo` 解析但未渲染 | 侧栏标题旁渲染安全 `logo`（28×28、圆角、`decoding=async`），示例站有 logo 时可见；无 logo 时回退文字 |
| Low | 首页头图硬编码 `1200×630`，与真实 1536×864 不符 | `index.astro` 用共享 `readImageSize` 读取本地 public 头图真实宽高；无本地尺寸时不伪造（省略属性） |
| Low | 原始 HTML 图注 / 图库图片绕过共享 `rehypeImgMeta`，缺懒加载 / 宽高 | 主题增加 `rehype-raw` 并在 `rehypeImgMeta` 前解析原始 HTML；fixture 验证 raw `<figure>` / `<ul class="gallery">` 内图片输出 `loading="lazy" decoding="async" width height`；依赖与 lock 同步示例站与 CI 矩阵 |
| Low | 分页与作品外链重复箭头（`← ← 上一页`、`下一页 → →`、`查看作品 ↗ ↗`） | 移除页面额外拼接箭头，直接使用共享 i18n 文案；生产 `/posts/2/` 文案为 `← 上一页 2 / 3 下一页 →`（单箭头）；示例站五个作品 `link` 均为空，不渲染作品外链按钮，外链箭头由 checker 注入的外链 fixture 验证 `查看作品 ↗` 单箭头（不冒充生产链接验证） |
| Low | `/search/` 同时渲染侧栏与页面搜索，重复 DOM ID / `role=search` | Base 增加 `hideSidebarSearch`，搜索页仅渲染页面内 SearchBox；构建产物 `/search/index.html` 中 `#colophon-search-input` 恰为 1 |
| Low | 文档不准确：`readingTime` 写成卡片与详情、PLAN 矩阵把阅读模式放进字数统计列、主题 README 否认共享层远程请求、README 把 note/tip/warning 写成 Whono 手写注释 | `AGENTS.md` / `PLAN.md` / 主题 `README.md`（`757fd62`）/ `changelog.json`（生产已同步）/ 本验收文档统一为「文章详情显示 readingTime」「PLAN 矩阵 Whono 行去除错列并加说明 footnote」「主题自身不发远程请求，共享层含 GitHub 卡片 best-effort、用户配置 GoatCounter 与视频嵌入」「`:::note`/`:::tip`/`:::warning` 走共享 Admonitions，仅 `:::info` 为 Whono 额外手写注释」 |
| Low | 残留上游 Dashboard CSS、未使用 CSS 文件、Astro favicon、归档作品标题跳级 | `757fd62` 用 CSS 解析器清除 layout.css 全部 dashboard / admin-rail 规则与 `:where(body:not(...))` 包装，global.css / whono-extra.css 统一为 `body.whono-body`（源码 `src/styles` 无 admin 选择器）；删除未使用 lightbox / article-toc / article-poster CSS 及 import；替换为自绘 Whono `favicon.svg`（无 Astro 标识）；归档项目标题由 `h4` 改 `h3`（生产 5 个 `h3` 位于 `h2` 下） |

首轮确认通过项：主题元数据与 starter 一致；共享 kit 29 文件同步；构建 / checker / 生产 715 断言通过；固定内容模型、排除草稿 / 小笺搜索、项目排序与时段、分享 / QR / Escape 焦点、GitHub 卡片、KaTeX、`==mark==`、字体仅 woff2、无上游后台 / Svelte / CodeMirror / S3 / checks 依赖等均正常。

**第一次闭环复核：FAIL（仅剩 3 项 Low，无 High / Medium）**：

1. 残留 dashboard CSS：layout.css 还有 `.sidebar__title--admin-rail`、`.admin-rail-routes`、`body.admin-page` 工具提示规则与约 40 个 `:where(body:not(.admin-page))` 包装，global.css 仍有 dashboard 变量块注释 / `body:not(.admin-page)` —— 已在 `757fd62` 用 CSS 解析器全部清除并把公开壳层选择器改为 `body` / `body.whono-body`；`grep -R admin src/styles` 仅剩「已移除」说明文字；`pnpm check` 仍 0 errors / 0 warnings / 16 hints；主题与示例站重新部署并通过 CI。
2. 文档残留：主题 README 第 10 行仍把 `:::note`/`:::tip`/`:::warning` 写成 Whono 手写注释；本验收文档 §1 仍写「主题运行时不访问本地后台或远程 API」—— 已分别改为「note/tip/warning 走共享 Admonitions，仅 `:::info` 为 Whono 额外手写注释」与「主题自身不发远程请求；共享层 GitHub 卡片 best-effort、用户配置 GoatCounter 与视频嵌入」。
3. 证据不符：§8 低项声称生产复核了项目外链箭头，但示例站五个项目 `link` 均为空；§2 仍引用初始 commit / Actions run；生产 `/changelog.json` 仍是修订前文案 —— 已改为「外链箭头由 checker 注入 fixture 验证、生产无外链按钮」；§2 改为最终提交 / run `50454836122`、`50454849558`；Web 重新部署 `e367b7fa` 后核对生产 changelog 已含新文案，生产 MCP SHA `ae0dbf4d...` 未变。

`e766734` 之后生产浏览器复核（1440×900）：`#reader-exit` `position: fixed`、44×44、rect `x=1372 y=832`、进入阅读模式后 `display:flex / opacity:1`、焦点在 `#reader-exit`、侧栏 `display:none`；点击退出后 `data-reading` 移除、`data-visible=false`、焦点回 `#reader-toggle`；Escape 退出同样恢复焦点。`757fd62` / `52fe658` 只清理 CSS 与文档措辞，不改变交互；最终生产动作由第二次闭环复核确认。

**最终闭环复核（独立只读 subagent）：PASS**。确认剩余 3 项 Low 全部关闭：`themes/whono/src/styles` 无任何 admin / dashboard 选择器（仅两处「已移除」注释），CSS 括号平衡，生产 Whono CSS 无 `admin-page` / `admin-rail` / `:where(body:not(...))` / `dashboard` 匹配，主题与示例站样式逐字节一致；主题 README、本验收文档 §1/§8、`AGENTS.md`、PLAN 矩阵与 changelog 对共享 Admonitions / Whono `:::info`、远程请求边界、`readingTime` 位置表述一致，生产 `/changelog.json` 与本地一致；§2 最终提交与 CI 运行记录相符：主题 CI `50454836122` 与示例站 Actions `50454849558` 均 `success`（`757fd62` / `52fe658`），生产再次运行 `verify-live.mjs` 为 **715 passed / 0 failed**，生产 app 入口、SW 缓存名与 MCP SHA-256（`ae0dbf4d...`）一致；§8 不再声称生产验证了项目外链按钮（生产作品无外链，箭头由 checker fixture 覆盖）。

## 9. 结论

**验收结论：PASS（v0.6.3 可发布）**。

- Whono 主题通过全部自动门禁与独立对抗式复审（首轮 1 High / 3 Medium / 6 Low → 修复 → 第一次闭环剩余 3 Low → 修复 → 最终闭环 PASS），无阻塞项与 Low 残余。
- 七套同内容示例站（`colophon-demo`、`colophon-fuwari`、`colophon-firefly`、`colophon-gyoza`、`colophon-whono`、`colophon-cactus`、`colophon-sphere`）生产 HTTP 只读校验 **715 passed / 0 failed**；生产 MCP `0.6.3` 16 工具、`list_templates` 6 主题、`validate colophon-whono` ok、七站 `get_site` 全部 17 posts / 5 projects / 35 notes；真实生产浏览器完成首页 / 搜索 / 分享 / 二维码 / 沉浸阅读退出 / 项目时段 / 小笺 / 三态外观 / 390 移动端 / 落地页 6 卡验证。
- 已同步的交付物：主仓版本 / changelog / README / AGENTS / PLAN / 验收文档 / 落地页与 Whono 明暗截图；主题仓 `757fd62`；示例站 `52fe658`；独立模板仓 `fb7e1e6`；生产 Web `https://e367b7fa.colophonapp.pages.dev` → `https://colophonapp.pages.dev`；MCP standalone SHA-256 `ae0dbf4d7f633f2a7eeb0893bc309e01aef1ca08871b8903bf54075e92cea69a` 已同步本机 `~/.config/colophon-mcp/server.mjs` 并 `magpie library sync`。
- 发布：annotated tag `v0.6.3` 与 GitHub Release <https://github.com/GakkiLov3/colophon/releases/tag/v0.6.3>（见主仓发布记录）。
- 边界（如实）：Firefox 安装入口未在真机复测；Edge / Windows 无实机；Theme Contract CI 的 matrix 其余任务与本地 checker 全量 PASS；生产人工验证范围见 §4。

