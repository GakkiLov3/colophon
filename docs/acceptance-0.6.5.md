# Colophon 0.6.5 验收记录 — Starfolio 现代开发者作品集主题

- 日期：2026-12-19
- 范围：新增第八套可选主题 `starfolio`（现代开发者作品集 / 简历型），新增 `colophon-starfolio` 示例站；九套示例站继续使用同一人物「林小满 / 半满」的完全一致内容（17 posts / 5 projects / 35 notes）；主仓版本 / changelog / Landing / README / AGENTS / PLAN / docs / MCP standalone / 发布。
- 依据：`PLAN.md §3.2`（0.6.5 Starfolio）、`AGENTS.md §5.1 / §8`；搜索 / 分享与本地二维码 / GitHub 卡片 best-effort 为地板；评论、留言板、友链、动态、独立相册页、赞助、番剧影视追踪排除；字数统计 / 站点统计仅为可选额外能力。

## 1. 主题改造范围

- 上游：[webrating/starfolio](https://github.com/webrating/starfolio)（MIT，Astro 6 + React + Tailwind 4 + shadcn/ui）；以 `themes/template` 共享层 + Astro 5 + 原生 CSS 重建（不引入 React 岛、Tailwind、shadcn 运行时依赖），保持轻量与钱包级构建体积。
- 保留的视觉与能力：
  - 清爽的浅色 / 深色双主题（`localStorage["colophon.theme"]` + 跟随系统，右上 ◐ 按钮），胶囊圆角导航栏、圆角品牌标、半透明毛玻璃顶栏。
  - 柔和光晕 hero 卡片：浅色渐变背景 + 紫罗兰 / 天蓝柔光、渐变姓名大字、胶囊 kicker、圆角按钮、`DESIGN × CODE × TEACHING` 细滚动条；无构成主义几何形状残留。
  - `themeColorHue` 默认 262（紫罗兰），驱动 `--sf-accent: hsl(var(--theme-hue, 262) 82% 56%)`（暗色 `86% 68%`）、渐变姓名、链接、圆点、hover 与变更区块编号；承载小号文字的主色表面（`.sf-section-num`、`.sf-btn--solid`、`.sf-mark`）使用亮色 `color-mix(in srgb, var(--sf-accent) 42%, #000)` + 白墨 / 暗色亮色相 + 深墨，保证 WCAG 对比度。
  - 圆角项目卡片（16:10 封面、真实宽高，无封面显示编号占位）、journal 列表、纯双时间线归档、标签、页头海报字、卡片式 footer、浅遮罩海报 footer 字（`STARFOLIO` / `星轨`）。
  - 选项：`themeColorHue`（默认 262）、`postsPerPage`、`features.rss`、`features.katex`；不声明阅读时间 / 字数统计 / 站点统计。
- 完整 Colophon 地板：顶栏 SearchBox + `/search/` 共享搜索页 + ⌘/Ctrl+K 聚焦（只索引 posts + projects，排除 notes / draft / 重复译文）、文章 / 作品分享（canonical URL、复制、本地 SVG 二维码、Escape 焦点归还）、GitHub 卡片 best-effort、`/notes/` 365 天热力图 + 无搜索 / 分享、纯 `/archive/`、逐条译文 + `about.en.md` + 双语壳、内容卡片 SSR 计数、`Powered by Colophon`、唯一 `<h1>`、canonical、JSON-LD、OG / Twitter、RSS / robots / sitemap-index、404、KaTeX（共享层按需打包 woff2 公式字体；展示 / 正文字体为系统字体栈）。
- 上游 `resume.tsx` 的个人资料 / 项目 / 社交数据映射到 Colophon `profile.json` / `projects/*.md` / `site.json` / 主题选项；不保留独立简历弹窗与 shadcn 表单交互岛。

## 2. 仓库、提交与部署

| 仓库 / 产物 | 提交 / 动作 | 证据 |
|---|---|---|
| `GakkiLov3/colophon-themes` | `f64c67d feat: add Starfolio theme for Colophon 0.6.5` → `c8e50ae fix: address Starfolio review findings, fix Constructa notes colors and extend theme CI`（另修 Constructa 小笺热力图变量与 CI matrix） | 最终 Theme Contract CI run `50459568813` **9/9 jobs success**（含 `starfolio (22)` 与补上的 `constructa (22)`；初始 run `50458753645` 仅 7 jobs 未被采信为 Starfolio 覆盖证据）；`pnpm sync:kit:check` 全部一致；`check:theme starfolio` PASS；`themes/starfolio pnpm check` 0 errors / 0 warnings |
| `GakkiLov3/colophon-starfolio` | `2df4291 feat: initialize 林小满 Starfolio demo site with shared content` → `af12bd6 fix: remove residual hero shape decoration for clean Starfolio home` → `3101f0f fix: sync Starfolio review fixes (notes colors, round titles, share radius, accessible accents)` | 最终 Actions run `50459572097` success（初始 `50458548900` success）；<https://gakkilov3.github.io/colophon-starfolio/> HTTP 200 |
| 其他八套示例站 | 内容与主题不变 | 生产只读校验九站全部通过 |
| 主仓 `GakkiLov3/colophon` | 版本 `0.6.5` / changelog / README / AGENTS / PLAN / Landing / 验收文档 / MCP standalone / tag `v0.6.5` + GitHub Release | 见 §7 |
| 生产 Web | `wrangler pages deploy web/dist --project-name colophonapp` → 最终预览 `https://41ef6138.colophonapp.pages.dev`（初始 `88e028b1`），别名 <https://colophonapp.pages.dev> | 落地页 `/changelog.json` 首条 0.6.5；落地页 8 张主题卡、16 张明暗截图 `naturalWidth=1440`、missing=0；文案「八套完整的站点主题 / 8 complete site themes」「8 套主题 / 8 themes」；截图 `landing-themes.png` |

## 3. 自动门禁与主题检查

| 检查 | 结果 |
|---|---|
| `themes/starfolio pnpm check` | 48 files: 0 errors, 0 warnings（astro check） |
| `pnpm check:theme starfolio` | root / `/demo/` / katex-disabled / empty-state 全 PASS |
| `pnpm sync:kit:check` | 所有主题 + 模板同步一致（checker 内校验） |
| MCP | 4 files / **70 tests passed**；build 通过；standalone `--version` 输出 `0.6.5`，16 工具不变；SHA-256 `7675826d2d35ec441c504a7c41e7a842ee8392b0fab23ba7e30aa796db61201b`；`mcp/dist`、`web/public/mcp`、`web/dist/mcp`、`~/.config/colophon-mcp/server.mjs` 一致；已 `magpie library sync` |
| Web / Core | Web build 通过；Core 288 / Web 100 测试沿用未改核心代码（发布前最终复核） |

## 4. 真实生产验收

### 4.1 生产浏览器（ego-browser，1440×900 / 390×844，禁用缓存）

- 首页 light：唯一 `<h1>林小满</h1>`、`scrollWidth=clientWidth=1440`、破图 0、credit 存在、`.sf-work` 3 张精选作品、`.sf-journal-item` 4 条最新文章、`.sf-nav a` 7 项、顶栏 `[data-colophon-search-input]` 1 个、`--theme-hue: 262`、`--sf-accent: hsl(262 82% 56%)`、`theme-color=#fbfbfd`；截图 `starfolio-home-light.png`（已人工查看，布局正常）。
- 首页 dark：`data-theme="dark"`、body 背景 `rgb(11, 13, 18)`；截图 `starfolio-home-dark.png`。
- `/projects/`：5 张卡片，`[data-project-period]` 为本地化时段（`2026.09 — 至今` 等 5 条），均链接详情。
- `/search/`：唯一共享搜索输入；`/posts/graduation-project-fourth-version/` 文章详情 1 个分享根，`data-share-url=https://gakkilov3.github.io/colophon-starfolio/posts/graduation-project-fourth-version/`，`.prose` max-width 768px；截图 `starfolio-post.png`。
- `/notes/`：365 个热力图格、无搜索索引、无分享。
- 移动 390×844：`scrollWidth=clientWidth=390`、破图 0、`.sf-search-link` 可见（移动顶栏搜索入口）；截图 `starfolio-mobile.png`。
- 落地页：8 张主题卡（Fuwari / Firefly / Gyoza / Whono / Constructa / Starfolio / Astro Sphere / Astro Cactus），Starfolio 卡指向 `https://gakkilov3.github.io/colophon-starfolio/`；滚动后 16 张明暗截图全部 `naturalWidth=1440`、missing=0；无横向溢出。

### 4.2 生产 HTTP 只读校验

命令：`NODE_USE_ENV_PROXY=1 /Users/gyk/.local/bin/with-proxy node docs/acceptance-0.6.5/verify-live.mjs`

最终结果：**RESULT passed=951 failed=0**（rc=0，新增小笺热力图变量映射与无未定义变量断言；复审前为 949/0）。在 0.6.4 的 831 项断言基础上加入 Starfolio 专项：404 状态 / h1 / credit、中英文作品列表 5 个本地化时段 + 详情链接、中英文 `/search/` 共享搜索组件、首页 `--theme-hue: 262`、`sf-hero` / `sf-works-grid` / `sf-journal-list`、3 精选作品 + 4 文章、7 编号导航、主题切换按钮 + 顶栏搜索、无上游默认文案（`webrating / astro-portfolio-template / shadcn / Powered by Astro`）、生产 CSS 的 `hsl(var(--theme-hue` 与 `--sf-accent`、纯双时间线归档；同时回归全部九套示例站。

### 4.3 生产 MCP 只读回归

- 生产 `/mcp/colophon-mcp.mjs` SHA-256 与本地一致，`serverVersion=0.6.5`，16 工具，英文 instructions `Current version: 0.6.5 Agent contract`（发布后最终确认）。
- `list_templates` 8 个主题含 `starfolio`；`validate colophon-starfolio` ok；九套示例站 `get_site` 均林小满 17 posts / 5 projects / 35 notes（发布前最终复核）。

- 复审修复生产复核（3101f0f / 41ef6138 部署）：Starfolio `/notes/` 上 `.colophon-notes` computed `--notes-accent: color-mix(in srgb, hsl(262 82% 56%) 42%, #111827)`、`--notes-muted: #5b6472`、`--notes-border: rgba(17, 24, 39, .12)`；有内容的小笺日期格 `background: oklab(0.343 0.048 -0.129 / 0.22)`（非透明）、`.notes-heatmap-card` 边框 `rgba(17, 24, 39, 0.12)`、卡片背景正常；页面 CSS 中无未定义的 `--accent` / `--muted` / `--fg` / `--bg` 小笺映射。
- 色相 / 对比度抽查（浏览器内）`--theme-hue` 262 / 220 / 65 时：实心按钮亮色背景分别为 `color(srgb .195 .084 .387)` / `color(srgb .084 .185 .387)` / `color(srgb .361 .387 .084)` + 白墨，小号强调文字 `--sf-accent-text` 分别呈深紫 / 深蓝 / 深橄榄色；去除 `.sf-nav-num` 透明衰减后可见文字对比度满足 AA。
- 落地页生产文案：`/` HTML 含 `八套完整的站点主题` / `八套完整主题` 与 `8 complete site themes` / `are eight complete themes`，无旧 `seven complete themes` / `七套完整主题`；8 张主题卡 / 16 张 1440×900 明暗截图。

## 5. 边界与如实记录

- 不引入 React 岛 / Tailwind / shadcn 运行时依赖；上游 `resume.tsx` 的个人资料与项目映射到固定 Colophon 内容模型，不保留表单提交服务与独立简历弹窗。
- 展示 / 正文字体为系统字体栈，不打包主题字体；KaTeX 公式字体按共享地板按需打包 woff2 子集。
- 真实生产浏览器范围为 macOS Chromium（ego-browser）；Edge / Firefox / Windows 无实机未测。
- 既有 `copy-lint` 9 WARN 与 layout raw exit 1 为记录在案基线，无新增豁免。

## 6. 对抗式独立复审

- 独立只读对抗式复审（Starfolio 主题 `f64c67d`、示例站 `af12bd6`、主仓 0.6.5 未提交工作树与生产）：**FAIL**（0 High / 2 Medium / 3 Low），无阻塞性架构问题；全部修复并复验：
  1. **[Medium] 小笺热力图配色失效**：`notes/index.astro` 将 `--notes-accent/--notes-muted/--notes-border/--notes-surface` 映射到不存在的通用 `--accent/--muted/--line/--fg/--bg`，Starfolio 只有 `--sf-*` 变量，导致等级色格与卡片边框透明失效。已在 `c8e50ae` 改为映射 `--sf-accent-text / --sf-muted / --sf-line / var(--sf-ink) 2%, var(--sf-paper)`；同时发现 Constructa 也有同一变量映射缺陷（0.6.4 遗留），在 `c8e50ae` 一并改为 `--con-*` 并复验。生产浏览器已确认热力图格背景非透明、卡片边框 / 背景与 `--notes-*` 变量有效；验收脚本新增 CSS 变量映射断言，最终 951/0。
  2. **[Medium] Theme Contract CI 未覆盖 Starfolio / Constructa**：`.github/workflows/ci.yml` 旧 matrix 只有 7 个主题且无 `starfolio`、`constructa`，初轮 run `50458753645` 不能作为 Starfolio 覆盖证据。已在 `c8e50ae` 将两者（Node 22）加入 matrix 与 frozen-lockfile install case；最终 run `50459568813` **9/9 jobs success**（`fuwari / cactus / sphere / firefly / gyoza / whono / constructa / starfolio / template`）。验收文档已更正证据；对已发布的 0.6.4 文档追加勘误（见该文档末）。
  3. **[Low] `themeColorHue` 文案 / 回退值 / 非默认色相文字对比度**：`.site.json` 选项文案改为“主题色相（0–360，默认 262 紫罗兰）”；`src/site.ts` 与 CSS 回退 10 改为 262；新增 `--sf-accent-text`（亮色 `color-mix(accent 42%, ink)` / 暗色 55%）用于 `.sf-text-link / kicker / nav-num / journal hover / arrow / footer-year`，移除 `.sf-nav-num` 的 opacity 衰减。生产抽查 262/220/65 色相均通过。
  4. **[Low] 落地页旧文案**：`web/index.html` 残留 `7 complete site themes`、`七套完整主题`、`seven complete themes`；已改为 8 套并重新构建部署（`41ef6138`），生产 HTML 复核无旧文案。
  5. **[Low] Starfolio 叠加旧 Constructa 样式层泄漏**：已删除 `.sf-shape` DOM 与死选择器，补全 `/projects/` 卡片 `h2` 与首页 `h3` 一致的圆体无大写标题、journal `h2/h3`、archive/card/prose/notes 标题取消大写、case h1 与 `.notes` 标题重置；`.colophon-share-toggle` 恢复胶囊圆角、`.colophon-share-panel` 恢复 16px 圆角。保留的共享结构规则（顶栏 / footer / notes / pagination 基础）由 Starfolio 最终层统一覆盖，视觉检查无海报式残留。
  - 非阻塞备注已处理：`verify-live.mjs` 头注释 / 文档路径更新为 0.6.5；`docs/acceptance-0.6.5.md` 无占位符。
- 复审确认通过的关键事实：demo Actions / 主题 CI 最终成功；生产 MCP SHA 与本地一致、`--version 0.6.5`；落地页 8 卡 / 16 张 1200×900 截图路径正确；版本号在 README / AGENTS / PLAN / changelog / MCP / feedback 一致；中英文路由、canonical、hreflang、JSON-LD、404、项目时段、内容卡片与 `Powered by Colophon` 正常。

## 7. 结论

**0.6.5 已交付。** Starfolio 作为第八套可选主题加入（共 8 套主题 + 模板、9 套同人物同内容示例站），Fuwari 轻量经典与 Firefly 功能旗舰继续并行；共享搜索 / 分享与本地二维码 / GitHub 卡片 best-effort / 小笺热力图 / 双语 / 内容卡片 / `Powered by Colophon` 地板完整，评论 / 留言 / 友链 / 动态 / 独立相册 / 赞助 / 追踪等排除模块未引入。自动化门禁、主题 CI 9/9、真实生产浏览器（ego-browser）、生产 HTTP 只读校验 951 项、生产 MCP 只读回归、落地页 8 主题墙验证与独立对抗式复审全部通过；复审 2 Medium + 3 Low 已关闭并复验（含 Constructa 小笺变量回归与 CI 缺口修复）。主仓版本 `0.6.5`、changelog、文档、MCP standalone、生产 Web 已同步，发布记录见 annotated tag `v0.6.5` 与 GitHub Release。下一版按 `PLAN.md §3.2` 进入 **0.6.6 Misthaven**。
