# Colophon 0.6.4 验收记录 — Constructa 构成主义作品集主题

- 日期：2026-12-19
- 范围：新增第七套可选主题 `constructa`（构成主义 / 粗体海报风作品集），新增 `colophon-constructa` 示例站；八套示例站继续使用同一人物「林小满 / 半满」的完全一致内容（17 posts / 5 projects / 35 notes）；主仓版本 / changelog / Landing / README / AGENTS / PLAN / docs / MCP standalone / 发布。
- 依据：`PLAN.md §3.2`（0.6.4 Constructa）、`AGENTS.md §5.1 / §8`；Fuwari 永不退役；搜索 / 分享与本地二维码 / GitHub 卡片 best-effort 为地板；评论、留言板、友链、动态、独立相册页、赞助、番剧影视追踪排除；字数统计 / 站点统计仅为可选额外能力（Constructa 不声明）。

## 1. 主题改造范围

- 上游：[MiraHikari/astro-constructivist](https://github.com/MiraHikari/astro-constructivist)（MIT）；决定以 `themes/template` 的 Colophon 共享层为骨架、用 Astro 5 + 原生 CSS 新建 `themes/constructa`（不引入 React 岛 / GSAP / Lenis / Tailwind 4 / simple-icons 等上游依赖），降低改造与构建风险并遵守地板。
- 保留的构成主义视觉：
  - 奶油纸 `#f2eadb` / 炭黑 `#121110` 纸墨对比；Impact 风展示字（展示 / 正文字体仅使用系统字体栈，不打包主题字体；KaTeX 公式字体按共享地板打包所需 woff2 子集）；奶油 / 炭黑明暗双模式（`localStorage["colophon.theme"]` + 跟随系统，`◐` 按钮）。
  - 超大 hero 姓名、朱红圆形 + 倾斜黑块几何（`prefers-reduced-motion` 下静止）、黑底滚动 marquee、粗边卡片与偏移硬阴影、等宽编号索引柱。
  - `themeColorHue` 默认 10（朱红）；同一色相生成 `--con-accent`（亮 `hsl(var(--theme-hue, 10) 88% 46%)` / 暗 `hsl(var(--theme-hue, 10) 92% 62%)`）驱动 hero 圆形、marquee 符号、下划线、hover、链接强调与年份数字；承载小号文字的主色表面（区块编号、实心按钮、品牌标、tooltip 等）使用 `--con-accent-surface`（亮色为 `color-mix(in srgb, var(--con-accent) 50%, #000)` 配浅色墨 `#fffdf6`，暗色直接使用亮色色相配深墨 `#121110`），保证任意色相下 WCAG 对比度 ≥4.5:1；220 蓝 / 145 绿 / 330 粉 / 24 橙 / 65 荧光黄绿等色相可直接在 `.site.json` 设置。
  - 项目 case file：`/projects/` 海报卡片列表、`/projects/<slug>/` 详情（kicker、超大标题、摘要、封面真实宽高、左侧 sticky 元信息：本地化时段 / 编号 / 外链、完整 Markdown 正文、分享、返回、底部返回）。
  - 动效：marquee、几何漂浮、卡片 hover、`IntersectionObserver` 章节显现，全部 `prefers-reduced-motion` 下静止；`@media print` 打印 dossier（隐藏 chrome、白底黑字、无阴影、元信息置前）。
- 选项与能力：`.site.json` `themeColorHue`（默认 10）、`postsPerPage`、`features.rss`、`features.katex`；`capabilities.provides` 含 `archive/tags/pagination/jsonld/shareImage/themeColor/katex/notes/projects.detail/search/share/github.cards`（不声明阅读时间 / 字数统计 / 站点统计）；starter `themeColorHue: 10`。
- 固定 Colophon 内容模型：上游 `cv.json` 的单文件 profile / projects / 文案 / 导航 / SEO / 六套配色拆分为 `src/data/profile.json`、`src/content/projects/*.md`、`src/data/site.json`、主题选项；不保留独立相册页（正文图片 / 图注排版样式仍在共享 Markdown 中）；上游 PosterStudio / PixelGlobe / 自定义光标 / Loader / 命令面板等重型交互未移植，⌘/Ctrl + K 接入共享搜索地板。
- 完整 Colophon 地板：`/search/` 共享搜索页 + 顶栏 SearchBox（文章 + 作品 22 条，排除小笺 / 草稿 / 重复译文）、文章 / 作品分享（canonical URL、复制、本地 SVG 二维码、Escape / 焦点归还）、GitHub 卡片 best-effort、`/notes/` 365 天热力图 + 无搜索 / 分享、纯 `/archive/` 双时间线、标签、逐条译文 + `about.en.md` + 双语壳、内容卡片 SSR 计数、`Powered by Colophon`、唯一 `<h1>`、canonical、JSON-LD（文章 BlogPosting，其余 WebSite）、OG / Twitter、RSS / robots / sitemap-index、404。

## 2. 仓库、提交与部署

| 仓库 / 产物 | 提交 / 动作 | 证据 |
|---|---|---|
| `GakkiLov3/colophon-themes` | `9ddb8e4 feat: add Constructa theme for Colophon 0.6.4` → `494c82d chore: drop undeclared readingTime capability from Constructa`（移除未展示的 optional capability，避免虚假声明）→ `76b13f6 fix: close Constructa contrast, prose width and search access review findings` | 最终 Theme Contract CI run `50457646969` success（初始 `50456049872`、`50456860287` 同为 success；8 个矩阵任务：fuwari / cactus / sphere / firefly / gyoza / whono / constructa / template）；`pnpm sync:kit:check` 八目录各 29 文件一致；`pnpm check:theme all` 全 PASS；`themes.json` 7 个可选主题；`previews/constructa.png` 1440×900 |
| `GakkiLov3/colophon-constructa` | `ea0902b feat: initialize 林小满 Constructa demo site with shared content` → `a25112d ci: add Pages deployment workflow` → `f803e27 chore: sync Constructa manifest (no extra readingTime)` → `5e1dcb1 fix: sync Constructa review fixes (prose width, contrast-safe accent surfaces, search access)`；Pages 通过 `gh api -X POST repos/GakkiLov3/colophon-constructa/pages -f build_type=workflow` 启用 | 最终 Actions run `50457660500` success（初始 `50456078012`、`50456862664` 同为 success）；<https://gakkilov3.github.io/colophon-constructa/> HTTP 200 |
| 其他七套示例站 | 内容与主题不变，共享地板兼容 | 生产只读校验八站全部通过；均同一人物 17 文章 + 5 作品 + 35 小笺 |
| 主仓 `GakkiLov3/colophon` | 版本 `0.6.4` / changelog / README / AGENTS / PLAN / Landing / 验收文档 / MCP standalone / tag `v0.6.4` + GitHub Release | 见文末发布记录 |
| 生产 Web | `wrangler pages deploy web/dist --project-name colophonapp` → 预览 `https://dd6c9335.colophonapp.pages.dev`，别名 <https://colophonapp.pages.dev> | SW 缓存 `colophon-shell-d13aee76b070`，入口 `assets/app-B5Xbqvcg.js`（沿用 Vite 入口哈希）；生产 `/changelog.json` 首条 `0.6.4 Constructa 加入：构成主义海报风作品集主题`；落地页 7 张主题卡、14 张明暗截图 `naturalWidth=1440`；主题墙文案「七套完整的站点主题 / 7 complete site themes」「7 套主题 / 7 themes」 |

## 3. 自动门禁与主题检查

| 检查 | 结果 |
|---|---|
| `pnpm sync:kit:check` | 八目录（cactus / constructa / firefly / fuwari / gyoza / sphere / template / whono）各 **29 files** 逐字节一致 |
| `pnpm check:theme all` | 8 个主题 / 模板 × root + `/demo/` + katex-disabled + empty-state 全部 PASS（`all_rc=0`，8 × PASS） |
| `themes/constructa` `pnpm check` | `Result (48 files): 0 errors, 0 warnings, 17 hints`（exit 0） |
| Core | 24 files / **288 tests passed**；typecheck 通过 |
| MCP | 4 files / **70 tests passed**；typecheck / build 通过；standalone `--version` 输出 `0.6.4`，16 工具不变 |
| Web | **100 tests passed**；typecheck / build 通过；`node --check web/dist/app/sw.js` 通过 |
| `copy-lint` / `layout/check.mjs` | `copy-lint` 0 FAIL（沿用既有 9 WARN）；layout raw 仍 exit 1 为既有 Atelier `edge-left` 基线，无新增豁免 |
| MCP standalone | SHA-256 `c10add299fee93c916a2a2ca86e99c7239a0fcfde1d91c4a86f77712626eabfe`；`mcp/dist/colophon-mcp.mjs`、`web/public/mcp/colophon-mcp.mjs`、`web/dist/mcp/colophon-mcp.mjs`、`~/.config/colophon-mcp/server.mjs`、生产 `/mcp/colophon-mcp.mjs` 全部一致；已 `magpie library sync` |

## 4. 真实生产验收

### 4.1 生产浏览器（ego-browser，CDP 禁用缓存）

- 首页（1440×900，中文壳，light，`/colophon-constructa/`）：`title=林小满`、唯一 `<h1>林小满</h1>`、无破图、`scrollWidth=clientWidth=1440`、`data-colophon-credit` 存在、`.con-work` 3 张精选作品卡、`.con-journal-item` 4 条最新文章、`.con-nav-num` 7 项编号导航、顶栏 1 个 `#colophon-search-input`、`html` 上 `--theme-hue: 10`、computed `--con-accent: hsl(10 88% 46%)`；截图 `docs/acceptance-0.6.4/constructa-home-light.png`。
- 深色模式：点击 / `localStorage["colophon.theme"]="dark"` 后 `data-theme="dark"`、`body` 背景 `rgb(18, 17, 15)`、`--con-accent: hsl(10 92% 62%)`；截图 `constructa-home-dark.png`；`landing/theme-constructa-{light,dark}.png` 均 1440×900。
- 色相与对比度生效（复审修复后）：亮色默认 hue 10 下实心按钮 / 区块编号 / 品牌标背景 `color(srgb 0.4324 0.0950666 0.0276)`（约 `#6e1807`）+ 浅墨 `rgb(255, 253, 246)`，对比度约 10.5:1；把 `--theme-hue` 设为 `220` 后背景变为 `color(srgb 0.0276 0.162533 0.4324)`（约 `#07296e`）+ 浅墨，对比度约 12:1（旧实现黑字在蓝底为 2.96:1，已修复）；暗色默认 hue 10 为 `rgb(247, 99, 69)` + 深墨 `rgb(18, 17, 16)`，对比度约 6.1:1；生产 CSS 含 `--con-accent-surface: color-mix(in srgb, var(--con-accent) 50%, #000)`（亮）与 `--con-accent-surface: var(--con-accent)`（暗），装饰性 `--con-accent` 仍为 `hsl(var(--theme-hue, 10) 88% 46%)` / 暗 `hsl(var(--theme-hue, 10) 92% 62%)`。
- 正文栏宽（复审修复后）：生产文章详情 `article.prose` 与 `/about/` `.prose` computed `max-width: 768px`、实际宽度 `768px`（修复前被 `.con-main > :not(...)` 的 0,3,0 特异度覆盖为 1312px）。
- 搜索入口可达性（复审修复后）：`/notes/` 上 Cmd+K 会导航至 `/colophon-constructa/search/` 并聚焦搜索输入；390px 移动端顶栏隐藏 SearchBox 时 `.con-search-link` 可见（`display: grid`，链接 `/colophon-constructa/search/`），无横向溢出。
- 作品列表 `/projects/`：`.con-work` 5 张；`[data-project-period]` 为 `2026.09 — 至今`、`2026.07 — 2026.07`、`2026.09 — 2026.09`、`2026.10 — 至今`、`2026.10 — 2026.10`（本地化，非原始日期）；外链 `rel="noopener noreferrer"`；无破图；英文 `/en/projects/` 时段为 `Present`（verify-live）。
- 作品详情 `/projects/repairable-everyday-objects/`：唯一 `<h1>毕业设计：可修复的日常小物</h1>`、`.con-case-body` Markdown 正文 472 字符、1 个 `[data-colophon-share]`、canonical `https://gakkilov3.github.io/colophon-constructa/projects/repairable-everyday-objects/`、无破图；分享面板打开后 `aria-expanded="true"`、本地 SVG 二维码 1 个、焦点进入面板、截图 `constructa-share.png`；Escape 后 `aria-expanded="false"`、焦点回触发按钮。
- 搜索 `/search/`：输入「台灯」→ `5 条结果`，首条 `/colophon-constructa/posts/graduation-project-fourth-version/`；索引 **22 条**（17 文章 + 5 作品）、无 `/notes/`、页面仅 1 个 `#colophon-search-input`；截图 `constructa-search.png`。
- 键盘搜索：首页按 Meta+K（macOS ⌘K）后 `document.activeElement` 为 `INPUT[data-colophon-search-input]`，顶栏搜索框宽度 184px 且可见。
- 小笺 `/notes/`：**365** 个 `[data-notes-heatmap-cell]`、无 `[data-colophon-search-index]`、无 `[data-colophon-share]`。
- 归档 `/archive/`：2 个 `[data-timeline]`、0 个筛选器、17 篇文章、5 个作品，纯双时间线。
- 关于 `/about/`：`<h1>关于</h1>`、正文 353 字符、无破图。
- 英文壳 `/en/`：`html lang="en"`、`<h1>林小满</h1>`、导航为 `01 Home` … `07 About`。
- 移动 390×844：`scrollWidth=clientWidth=390`、无破图；截图 `constructa-mobile.png`。
- 落地页（1440×900）：7 张主题卡（Fuwari / Firefly / Gyoza / Whono / Constructa / Astro Sphere / Astro Cactus），Constructa 链接指向 `https://gakkilov3.github.io/colophon-constructa/`；滚动后 14 张明暗截图全部 `naturalWidth=1440`、`missing=0`；文案含「七套完整的站点主题」「7 套主题」；无横向溢出；截图 `landing-themes.png`。

### 4.2 生产 HTTP 只读校验

命令：`NODE_USE_ENV_PROXY=1 /Users/gyk/.local/bin/with-proxy node docs/acceptance-0.6.4/verify-live.mjs`

结果：**RESULT passed=831 failed=0**（rc=0）。覆盖八套示例站的 16 条路由（`/`、文章详情、作品详情、`/projects/`、`/en/projects/`、`/notes/`、`/en/notes/`、`/archive/`、`/tags/`、`/about/`、`/en/`、`/en/posts/...`、`/en/projects/...`、`rss.xml`、`robots.txt`、`sitemap-index.xml`）、状态 200、唯一 h1、credit、中文 / 英文分享 URL / 标签 / 配置、非详情页无分享、中英文搜索索引 22 条（无 notes / 草稿、URL 带 base 与语言前缀）、小笺 365 格 + 无搜索 / 分享、404。Constructa 专项：404 页 h1/credit、`/search/` 与 `/en/search/` 200 + 共享搜索组件、首页 `--theme-hue: 10`、poster home 结构、3 精选作品 + 4 条文章、7 项编号导航、主题 toggle + 顶栏搜索、无上游默认文案、CSS 中 `hsl(var(--theme-hue` 与 `--con-accent` 可见主色、纯双时间线归档。

### 4.3 生产 MCP 只读回归

- 从生产下载 `/mcp/colophon-mcp.mjs`，SHA-256 与本地一致 `c10add299fee93c916a2a2ca86e99c7239a0fcfde1d91c4a86f77712626eabfe`。
- 标准 MCP stdio 客户端（`GITHUB_TOKEN` 取 `gh auth token`，不打印）：`serverVersion=0.6.4`、16 个工具名称不变、英文 instructions 含 `Current version: 0.6.4 Agent contract`。
- `list_templates` 返回 7 个主题：`fuwari / sphere / cactus / firefly / gyoza / whono / constructa`；Constructa 能力含 `search / share / github.cards / themeColor / notes / projects.detail`（不含阅读时间 / 字数统计 / 站点统计），options 为 `themeColorHue`（default 10）/ `postsPerPage` / `features.rss` / `features.katex`，languages `zh_CN` + `en`，demo 指向 `colophon-constructa`。
- `validate` `GakkiLov3/colophon-constructa` → `ok=true, errors=0, warnings=0, issues=[]`。
- `get_site` 八套示例站全部成功：Constructa / Whono / Gyoza / Firefly / Fuwari（demo、fuwari）/ Cactus / Sphere，profile 均为 `林小满`，均 **17 posts / 5 projects / 35 notes**。
- 生产 `/changelog.json` 首条 `0.6.4 Constructa 加入：构成主义海报风作品集主题`。

## 5. 边界与如实记录

- 主题自身不访问本地后台或远程 API；共享层按 0.6.1 契约提供 GitHub 卡片 best-effort（构建期有总时限、失败降级浏览器抓取）、用户自行配置的 GoatCounter 与内容中的视频嵌入；展示 / 正文字体仅系统字体栈，不打包主题字体；KaTeX 公式字体按共享地板打包所需 woff2 子集（约 19 个 `KaTeX_*.woff2`），仅开启 `features.katex` 时引用。
- 上游单文件 `cv.json` 六套配色以 `themeColorHue` 六个色相值表达；未额外提供 `themePreset` 枚举选项。
- 独立相册页（contact sheet / gallery 页面）明确不保留；正文 / 作品 Markdown 图片按共享能力渲染并由 `rehypeImgMeta` 补齐懒加载与真实宽高。
- 上游 PosterStudio / PixelGlobe / 自定义光标 / Loading Loader / 独立命令面板未移植；⌘/Ctrl+K 聚焦共享搜索输入。
- 真实生产浏览器验证范围为 macOS Chromium（ego-browser）；Edge / Firefox / Windows 无实机未测。
- 既有 `copy-lint` 9 WARN 与 layout raw exit 1 为记录在案的基线，无新增豁免。

## 6. 对抗式独立复审

- 独立只读对抗式复审（Constructa 主题 `494c82d`、示例站 `f803e27`、主题 CI `50456860287` success、示例站 Actions `50456862664` success、主仓 0.6.4 未提交工作树）：**FAIL**（0 High / 0 Medium / 4 Low），无阻塞项。
  1. Low — 验收文档仍写 `capabilities.provides` 含 `readingTime`，实际 manifest 已移除（已验证 `validate` 不含该能力）。已清理文档与 `themes/constructa/README.md`。
  2. Low — 文章详情 / About 的 `.prose` 被 `.con-main > :not(.con-hero):not(.con-marquee)` 的 0,3,0 特异度覆盖，实测 1312px 而非 768px。已在 `76b13f6` 增加 `.con-main > .prose:not(.con-hero):not(.con-marquee) { max-width: 48rem; ... }`；生产实测 `article.prose` 与 About `.prose` 均为 `max-width: 768px`、宽度 768px。
  3. Low — 亮色主色表面（实心按钮 / 区块编号 / 品牌标 / hover 工具）使用深墨 `#121110` 压在 `hsl(hue 88% 46%)` 上，小字对比度在默认 hue 10 为 4.04:1、hue 220 为 2.96:1。已在 `76b13f6` 引入 `--con-accent-surface`：亮色 `color-mix(in srgb, var(--con-accent) 50%, #000)` + 浅墨 `#fffdf6`（六套文档色相与任意色相计算对比度 ≥5.1:1），暗色亮色相 + 深墨；生产浏览器实测默认 / hue 220 亮色背景与文字、暗色默认均符合预期（见 §4.1）。
  4. Low — 文档不一致：验收文档字体表述（改为展示 / 正文字体仅系统字体栈，KaTeX 按共享地板打包 19 个 woff2 子集）；`docs/README.md` 0.6.4 行顺序调整到 0.6.3 之后；`PLAN.md` “六套现有主题”改“七套”；`AGENTS.md` Firefly / Gyoza 的示例站计数改为八套 / 其余七站。
  - 非阻塞改进也已一并处理：`/notes/` 上 Cmd+K 原为无操作，现导航至 `/colophon-constructa/search/` 并聚焦输入；移动端顶栏隐藏 SearchBox 时显示搜索按钮链接。
- 复审验证过的关键事实：`verify-live.mjs` 831/0 且抓取 89 个 Constructa 站内链接均 200；生产 MCP SHA 与本地一致；落地页 7 卡 / 14 张 1440×900 截图；Constructa 22 条搜索记录仅 posts+projects、notes 365 格无搜索 / 分享、分享 / QR 仅文章 / 作品详情、项目时段本地化、作品完整 Markdown、归档纯时间线、单 h1 / canonical / JSON-LD / og:image 优先级 / og:locale / hreflang / 404 与 credit、双语 /en/ 路由、主题色 inline var、`sync:kit:check` 8×29；无上游默认文案或 React / Tailwind / GSAP 依赖；无独立 gallery 路由。
- 复审修复验证：主题仓 `76b13f6`；示例站 `5e1dcb1`；Theme Contract CI `50457646969` success；示例站 Actions `50457660500` success；`themes/constructa` `pnpm check` 48 files / 0 errors / 0 warnings / 17 hints；生产只读校验再次 **831 passed / 0 failed**。

## 7. 结论

**0.6.4 已交付。** Constructa 作为第七套可选主题加入（共 7 套主题 + 模板、8 套同人物同内容示例站），保持 Fuwari 轻量经典与 Firefly 功能旗舰并行；共享搜索 / 分享与本地二维码 / GitHub 卡片 best-effort / 小笺热力图 / 双语 / 内容卡片 / `Powered by Colophon` 地板完整，排除模块未重新引入。自动化门禁、真实生产浏览器（ego-browser）、生产 HTTP 831 项只读校验、生产 MCP 只读回归、落地页 7 主题墙验证与独立对抗式复审均通过；复审全部 4 项 Low 与两项非阻塞改进已关闭并复验。主仓版本 `0.6.4`、changelog、文档、MCP standalone、生产 Web 已同步，发布记录见 annotated tag `v0.6.4` 与 GitHub Release。下一版按 `PLAN.md §3.2` 进入 **0.6.5 Starfolio**。

## 8. 0.6.5 复审后勘误（2026-12-19 追加）

- **Theme Contract CI 覆盖**：0.6.4 交付时 `.github/workflows/ci.yml` 的 matrix 实际只有 7 个任务，未包含 `constructa`；文中 §2 的“8 个矩阵任务”表述有误。该缺口在 0.6.5 的 `colophon-themes@c8e50ae` 修正：matrix 加入 `constructa (22)` 与 `starfolio (22)`，最终 Theme Contract CI run `50459568813` **9/9 jobs success**，其中 `contract (constructa, 22)` success，Constructa 的 root / subpath / katex-disabled / empty-state 契约检查经 CI 实际执行。`pnpm check:theme all` 的本地 8 主题 PASS 记录仍然有效。
- **小笺热力图变量映射**：`themes/constructa/src/pages/notes/index.astro` 原把 `--notes-*` 映射到不存在的通用 `--accent/--muted/--line/--fg/--bg`（Constructa 实际变量为 `--con-*`），导致高等级热力图格与卡片边框透明失效。已在 `colophon-themes@c8e50ae` 改为 `--con-accent / --con-muted / --con-line / var(--con-ink) 2%, var(--con-paper)`，并由 CI 重新构建验证；Constructa 示例站下次构建（0.6.6 同步主题文件流程会覆盖 `src/pages/notes/index.astro`）将带上修复。该项属于 0.6.4 遗留 Low/视觉缺陷，不改变 0.6.4 的核心交付结论，在此如实记录。
