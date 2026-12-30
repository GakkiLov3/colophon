# 主题能力总表 — 地板能力与额外能力

- 更新：2026-12-19（Colophon 0.6.10：Landing 主题功能对比移入独立浮窗表，只列额外能力；Starfolio 上游视觉对齐；Constructa 开屏动画恢复；跨主题视觉与响应式修订）
- 单一来源：`colophon-themes/capabilities.json`（能力 key、双语名称、说明、`tier: floor | extra`）；`colophon-themes/themes.json` 登记每套主题的定位标签（`role` / `roleEn`）与 `capabilities`；主题 `.site.json#capabilities.provides` 只能引用已登记 key，checker 校验且强制全部地板能力齐全。
- 已排除、不进入能力目录也不在界面展示：评论、留言板、友链、动态 / 说说、独立相册页、赞助 / 打赏、番剧 / 游戏 / 书单 / 影视追踪。

## 地板能力（所有 11 套主题与模板都必须提供）

| key | 名称 | 说明 | English |
|---|---|---|---|
| `archive` | 双时间线归档 | 文章与作品各一条时间线，纯归档、不提供筛选器。 | Dual-timeline archive — Separate post and project timelines in a pure archive with no filters. |
| `tags` | 文章标签 | 文章标签索引与单个标签聚合页。 | Post tags — Tag index and per-tag post listing pages. |
| `search` | 站内搜索 | 共享搜索框与 /search/ 页面，只索引文章与作品，按语言取译文，排除小笺与草稿。 | Site search — Shared search box and /search/ page indexing posts and projects only, localized, excluding notes and drafts. |
| `share` | 分享与二维码 | 文章与作品详情可复制当前语言 canonical 链接、本地生成 SVG 二维码与可选系统分享；小笺不提供。 | Share & QR — Copy canonical link, locally generated SVG QR and optional native share on post and project details; not on notes. |
| `github.cards` | GitHub 卡片增强 | 构建期 best-effort 获取仓库描述 / 语言 / 星星数（有并发与总时限），失败或超时自动降级浏览器获取，不阻断构建。 | GitHub card enrichment — Best-effort build-time repository metadata with bounded concurrency and total timeout; failures degrade to browser fetching without blocking builds. |
| `notes` | 小笺热力图 | 小笺 /notes/ 按日期倒序，365 天热力图与月→日时间线；不进归档、标签、RSS 与搜索。 | Notes heatmap — Notes /notes/ with a 365-day heatmap and month-to-day timeline; excluded from archive, tags, RSS and search. |
| `projects.detail` | 作品详情 | 作品是完整 Markdown 文章：列表、详情页、本地化起止时段与安全外链。 | Project details — Projects are full Markdown pages with listing, detail page, localized start/end periods and safe links. |
| `katex` | KaTeX 公式 | 数学公式排版；受 features.katex 开关控制。 | KaTeX math — Math typesetting controlled by features.katex. |
| `pagination` | 分页导航 | 文章列表分页及 rel=prev/next 链接。 | Pagination — Paginated post listings with rel=prev/next links. |
| `jsonld` | 结构化数据 | 每页单条 JSON-LD（文章 BlogPosting，其余 WebSite）。 | Structured data — One JSON-LD block per page (BlogPosting for posts, WebSite otherwise). |
| `shareImage` | 社交分享图 | 文章封面 → 站点 shareImage → 默认分享图，输出 OG / Twitter 卡片。 | Social share image — Article cover, then site shareImage, then default image for OG and Twitter cards. |

## 额外能力（主题按定位按需提供，不强制、不按数量排序）

| key | 名称 | 说明 | English |
|---|---|---|---|
| `themeColor` | 主题色相 | 可调 themeColorHue 驱动主色；黑白极简主题可不提供。 | Accent hue — Adjustable themeColorHue drives the accent; monochrome minimal themes may omit it. |
| `toc` | 文章目录 | 文章页目录导航。 | Table of contents — Table of contents on post pages. |
| `readingTime` | 阅读时间 | 构建期估算阅读时间并在卡片或详情显示。 | Reading time — Build-time reading-time estimate shown on cards or details. |
| `readingMode` | 沉浸阅读 | 文章详情可隐藏侧栏等干扰，专注正文阅读。 | Immersive reading — A focused reading mode that hides sidebars and distractions. |
| `wordCount` | 字数统计 | 文章详情显示字数。 | Word count — Word count on post details. |
| `banner` | 首页横幅 | 首页横幅 / 壁纸及顶部对齐位置设置。 | Home banner — Home banner or wallpaper with top-position option. |

## 主题定位与能力矩阵

地板能力（全部 ✅，不重复列）：`archive`、`tags`、`search`、`share`、`github.cards`、`notes`、`projects.detail`、`katex`、`pagination`、`jsonld`、`shareImage`。

| 主题 | 定位 | 额外能力 | 选它的理由 |
|---|---|---|---|
| **Fuwari** | 轻量经典 / Lightweight classic | 主题色相 (`themeColor`)、文章目录 (`toc`)、阅读时间 (`readingTime`)、首页横幅 (`banner`) | 轻量经典款；Fuwari 永不退役，适合喜欢克制侧栏卡片的人。 |
| **Firefly** | 功能旗舰 / Feature flagship | 主题色相 (`themeColor`)、文章目录 (`toc`)、阅读时间 (`readingTime`)、字数统计 (`wordCount`)、首页横幅 (`banner`) | 功能旗舰 / Pro Max；侧栏卡片、统计、日历、字数与更丰富阅读设置，功能与设置更多。 |
| **Gyoza** | 轻盈手作风 / Light hand-crafted | 主题色相 (`themeColor`)、阅读时间 (`readingTime`) | 轻盈可爱手作风；圆头像首屏、渐变高亮、胶囊悬浮导航与年份描边归档。 |
| **Whono** | 中文极简双栏写作 / Minimal Chinese writing | 主题色相 (`themeColor`)、阅读时间 (`readingTime`)、沉浸阅读 (`readingMode`) | 中文极简双栏写作；衬线排印、侧栏手记、沉浸阅读模式与手写感 info 注释。 |
| **Constructa** | 构成主义作品集 / Constructivist portfolio | 主题色相 (`themeColor`) | 构成主义作品集；海报式排版、六色板开屏动画、项目 case file、粗边硬阴影与可打印样式。 |
| **Starfolio** | 现代开发者作品集 / Developer portfolio | 主题色相 (`themeColor`) | 极简开发者作品集；居中单栏、点阵首屏、Outfit + Geist Mono、双列项目卡片、联系卡片与悬浮 Dock。 |
| **Misthaven** | 安静极简博客 / Quiet minimal blog | 主题色相 (`themeColor`) | 安静极简博客；雾面留白、窄栏居中、衬线与斜体 tagline。 |
| **Zaggonaut** | 复古高对比个人站 / Retro high-contrast personal | 主题色相 (`themeColor`) | 复古高对比个人站；粗描边、硬阴影、像素感等宽标题与反色 marquee。 |
| **Multiterm** | 终端等宽风格 / Terminal monospace | 主题色相 (`themeColor`) | 终端等宽风格；窗口标题栏 hero、提示符导航、浅色纸面与深色荧光终端双主题。 |
| **Astro Cactus** | 极简博客 / Minimal blog | 主题色相 (`themeColor`)、文章目录 (`toc`)、阅读时间 (`readingTime`) | 极简博客；原生 Astro Cactus 风格，适合纯写作。 |
| **Astro Sphere** | 极简黑白 / Minimal monochrome | 阅读时间 (`readingTime`) | 极简黑白；黑白排版，不提供 themeColor 主题色选项。 |

## 地板 vs 额外怎么选

- **地板能力**是每套主题都必须提供的站点骨架与共享体验：搜索、分享与本地二维码、GitHub 卡片构建期增强、小笺热力图、作品 Markdown 详情、KaTeX、归档、标签、分页、JSON-LD、分享图。0.6.1 起由 `_shared` 共享层实现，主题只决定入口位置与皮肤。
- **额外能力**只影响外观与阅读附加功能（主题色相、文章目录、阅读时间 / 字数、沉浸阅读、首页横幅）；不会影响内容、链接或发布流程。
- **换主题不丢内容**：站点设置、资料、文章、作品、小笺、about、上传图片和已保存链接都会保留；「主题决定外观与附加功能，内容与链接换主题不丢」。选主题时先看定位与作品 / 写作方式，再看额外能力，不按功能数量排序。

## 公开前使用说明（新手引导与升级路径）

- **第一次建站（1.0.1 起）**：Setup 页用正反面分开「新建网站」与「连接已有站点」（底部一键互切）；主题摘要卡与工作台当前主题卡同结构（完整描述 + 更换主题 / 对比全部主题功能 / 演示 ↗），「更换主题」打开 `ThemePickerDialog` 预选模式（点选先看详情，确认「使用这套主题」才回填），「对比全部主题功能」打开与主题页一致的对比浮窗；地板能力合并汇总、不逐条平铺。首次建站成功后自动打开一次只看不写、可立即跳过的新手导览（老用户新建第二站、连接已有站、普通登录和刷新不自动弹）；概览页在导览未完成时提供「写第一篇文章 / 开始或继续导览」非模态行动卡。建站后在 Theme 页点击「更换主题」选择只更新待保存候选，回到主题页点「保存并切换主题」才触发部署。
- **写作与草稿**：文章 / 作品 / 小笺 / 资料编辑优先写入本机 pending 草稿，刷新或断网不会先丢到远端；离线允许查看与编辑并可保存本地草稿，所有真实 GitHub 动作（发布、换主题、上传、回退、刷新等）由 UI 与 `requireOnline` 双重拒绝；恢复联网不会自动发布或合并，仍需冲突检查与确认。
- **发布**：点「发布」生成一次 commit，GitHub Actions 安装依赖、构建并部署 Pages；可看到准备 / 渲染 / 上线三段进度；若远端有新提交会提示冲突而不是覆盖。
- **安装 PWA**：仅桌面 Chrome / Edge 提供地址栏安装或工作台左侧栏「安装到桌面」入口；1.0 仅验证桌面 Chrome / Edge，Firefox / Safari 未验证且不显示安装引导。
- **旧站升级 / 更新主题文件**：Theme 页点击「更新主题文件」把当前主题文件与共享 base 脚本同步到站点仓库并保留文章、作品、小笺、资料、设置、about 与图片；若存在未发布小笺草稿 / 未保存表单需先处理；远端 HEAD 变化或冲突会保留本地并提示，不会覆盖远端。**它不会同步 `.github/workflows/deploy.yml`**：Colophon 的 OAuth token 只有 `public_repo`，没有 `workflow` 权限，无法写 `.github/workflows/*`。当站点构建因旧 workflow 失败或需要 1.0 workflow 修复时，请按 [FAQ 的 “Upgrading a 0.x site to 1.0”](./FAQ.md#upgrading-a-0x-site-to-10) 从 [`GakkiLov3/colophon-template`](https://github.com/GakkiLov3/colophon-template/blob/main/.github/workflows/deploy.yml) 手动同步（GitHub 网页编辑或本地 clone 后 copy + commit + push）。升级前建议备份仓库 / 记下当前可用提交与主题；更新后到 GitHub Actions 查看构建日志并确认站点 URL 返回 200；失败时可查看日志后在站点重新「发布」或再次更新主题文件，Actions 历史保留每次构建供恢复，也可用新提交回退到上一提交或切回旧主题后再更新主题文件。
- **文档与中文化 / 无障碍巡检（0.6.9）**：核对 CLI / 站点 / 工作台错误文案中文主语言与英文提示；主题能力清单使用可滚动浮窗对比表与可访问控件（焦点陷阱 / Escape / 关闭按钮 / 键盘可达），落地页与工作台 ARIA / 键盘 / 明暗 / 双语文案一致；`docs/acceptance-0.6.9.md` 记录真实生产浏览器与 MCP 回归证据。
- **落地页主题功能对比表（0.6.10，后续补充基础能力行）**：主题卡仅保留缩略图、名称与定位，不再展开地板能力；点击「对比全部主题功能」打开浮窗表格，横向为 11 套主题（表头固定展示截图 / 名称 / 定位），纵向前 6 行对比额外能力（`themeColor`、`toc`、`readingTime`、`readingMode`、`wordCount`、`banner`，首列固定），**最后一行固定为「Colophon 基础能力 / Colophon core capabilities」**：11 套主题全部 ✓，小字列出核心卖点（文章、作品、小笺、搜索、分享、归档、多语言、RSS…），与额外能力之间用 2px 墨色分割线和淡色底纹分隔；支持横纵滑动、Escape / 遮罩 / 关闭按钮、焦点陷阱与归还、中英切换、明暗与 390px 移动端；App Theme 页移除原来的长主题网格与每张卡片内的下拉功能清单：当前主题摘要卡提供「更换主题 / 对比全部主题功能 / 演示 / 更新主题文件」；「更换主题」打开可搜索、按额外能力筛选的选择器（列表 + 详情预览），选择只记为待保存候选，点击「保存并切换主题」才真正部署；主题设置固定紧跟在当前主题摘要之后，待保存选择期间锁定设置；「对比全部主题功能」打开与 Landing 一致的浮窗表（动态主题列 + 6 项额外能力 + 固定末行 Colophon 基础能力）；1.0.1 起 Setup 页改为共享选择器与对比浮窗（与 Theme 页同一能力口径），不再内联展开主题网格或逐条列地板能力。历史证据：[acceptance-0.6.10.md](./acceptance-0.6.10.md) 与 [acceptance-0.6.10-residuals.md](./acceptance-0.6.10-residuals.md)；现行 Setup 验收见 [acceptance-1.0.1.md](./acceptance-1.0.1.md)。
