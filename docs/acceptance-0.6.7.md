# Colophon 0.6.7 验收记录 — Zaggonaut 复古高对比个人站主题

- 日期：2026-12-19
- 范围：新增第十套可选主题 `zaggonaut`（复古高对比个人站），新增 `colophon-zaggonaut` 示例站；十一套示例站继续使用同一人物「林小满 / 半满」的完全一致内容（17 posts / 5 projects / 35 notes）；主仓版本 / changelog / Landing / README / AGENTS / PLAN / docs / MCP standalone / 发布。
- 依据：`PLAN.md §3.2`（0.6.7 Zaggonaut）、`AGENTS.md §5.1 / §8`；搜索 / 分享与本地二维码 / GitHub 卡片 best-effort 为地板；评论、留言板、友链、动态、独立相册页、赞助、番剧影视追踪排除；字数统计 / 站点统计仅为可选额外能力。

## 1. 主题改造范围

- 上游：[RATIU5/zaggonaut](https://github.com/RATIU5/zaggonaut)（MIT）；以 `themes/template` 共享层 + Astro 5 + 原生 CSS 重建，不引入上游重型运行时依赖。
- 保留的视觉与能力：
  - 复古高对比双主题：细横纹纸面（`repeating-linear-gradient`）、2px 粗描边 + 偏移硬阴影卡片、像素感等宽/粗体展示字、切角绿色块 + 旋转描边几何、反色滚动 marquee、等宽粗体小标签与硬朗网格；明暗模式 `localStorage["colophon.theme"]` + 跟随系统。
  - `themeColorHue` 默认 152（祖母绿）；亮色主色表面 `color-mix` 深色化 + 浅墨、暗色亮色相 + 深墨，对比度可读；`--zg-accent: hsl(var(--theme-hue, 152) 68% 28%)`（暗色 `hsl(var(--theme-hue, 152) 72% 58%)`）。
  - 选项：`themeColorHue`（0–360，默认 152）、`postsPerPage`、`features.rss`、`features.katex`；不声明额外阅读 / 统计能力。
- 固定 Colophon 模型与地板：上游 `configuration.toml` 配置迁入 `src/data/site.json` / `.site.json`；作品 frontmatter 映射 `cover/link/start/end/order` 升序，归档纯双时间线；补 `/search/` 共享搜索 + 顶栏 SearchBox + ⌘/Ctrl+K、文章 / 作品分享 + 本地 SVG 二维码、GitHub 卡片 best-effort、`/notes/` 365 天热力图（`--notes-*` 映射 `--zg-*`）、逐条译文 + `about.en.md` + 双语壳、内容卡片、`Powered by Colophon`、唯一 `<h1>`、canonical、JSON-LD、OG / Twitter、RSS / robots / sitemap-index、404、KaTeX。
- 系统字体栈（`IBM Plex Mono` 等回退到系统等宽，不打包主题字体；KaTeX 公式字体按共享地板打包 woff2）。

## 2. 仓库、提交与部署

| 仓库 / 产物 | 提交 / 动作 | 证据 |
|---|---|---|
| `GakkiLov3/colophon-themes` | `925bc0a feat: add Zaggonaut theme for Colophon 0.6.7` → `93b05a7 fix: rebuild clean Zaggonaut stylesheet and close 0.6.7 review findings` → `76ff9b4 fix: constrain Zaggonaut topbar search width at tablet sizes` | 初版 CI run `50462006335` 11/11 success；最终修复 run `50463952966` 11/11 jobs success（含 `contract (zaggonaut, 22)`）；`pnpm check:theme zaggonaut` root / `/demo/` / katex-disabled / empty-state 全 PASS；`themes/zaggonaut astro check` 0 errors / 0 warnings / 17 hints |
| `GakkiLov3/colophon-zaggonaut` | `c25de92` 初始 → `c22c1f3` 小笺变量映射 → `bcaa8b6` 预加固同步 → `97b76a0 fix: sync clean Zaggonaut stylesheet and post footer alignment` → `bb947d7 fix: constrain Zaggonaut topbar search at tablet widths` | 最终 Actions run `50463956817` success（初始 `50459133195`、复审前 `50462015506` success）；<https://gakkilov3.github.io/colophon-zaggonaut/> HTTP 200 |
| 其他示例站 | 内容不变；Starfolio 项目文案清理进入主题仓同提交 | 生产只读校验十一站全部通过 |
| 主仓 | 版本 `0.6.7` / changelog / README / AGENTS / PLAN / Landing / 验收文档 / MCP standalone / tag `v0.6.7` + GitHub Release | 见 §7 |
| 生产 Web | `wrangler pages deploy web/dist --project-name colophonapp` → 最终预览 `https://cea9ef02.colophonapp.pages.dev`（复审修复后重部署；初版 `c6fc0774`），别名 <https://colophonapp.pages.dev> | 落地页 10 张主题卡、20 张明暗截图 `naturalWidth=1440`、missing=0；文案「十套完整的站点主题」「十套完整主题」「10 套主题」「10 complete site themes」「are ten complete themes」；截图 `landing-themes.png` |

## 3. 自动门禁

| 检查 | 结果 |
|---|---|
| `themes/zaggonaut pnpm check` | 0 errors / 0 warnings |
| `pnpm check:theme zaggonaut` | root / `/demo/` / katex-disabled / empty-state 全 PASS |
| Theme Contract CI | 初版 run `50462006335` 11/11 success；最终修复 run `50463952966` **11/11 jobs success**（含 `zaggonaut`） |
| MCP | 70 tests passed；build 通过；standalone `--version 0.6.7`、16 工具不变；SHA-256 `9785c4484b776631710dadd8d475fdd844fb512b60d64ab3b22f99f869c11367`；本地 `mcp/dist`、`web/public/mcp`、`~/.config/colophon-mcp/server.mjs` 与生产一致；已 `magpie library sync` |
| Core / Web | Web build 通过（Core 未改核心逻辑，沿用 288 tests）；`node --check web/dist/app/sw.js` 通过 |

## 4. 真实生产验收

### 4.1 生产浏览器（ego-browser，1440×900 / 390×844，禁用缓存）

- 复审修复后复核（`bb947d7` / 主题 `76ff9b4`）：`--zg-gutter` computed `clamp(1rem, 4vw, 3.5rem)` 生效；`.zg-top` / `.zg-main` padding-left 56px（1440）、30.72px（768）、16px（390），header 内容 x=144（1440），390 宽品牌 x=16、主题按钮距右 16、hero x=16；文章 `.prose` 宽 768 / x=336，`.article-share` 与返回链接 x=336 对齐正文列；分享按钮 `2px solid rgb(12,13,12)` + 硬阴影 `3px 3px 0`、面板 `2px` 边框 + `6px 6px 0` 硬阴影；小笺热力图卡片 / 条目圆角 0px、标题 x=16（移动）；项目详情 `/projects/repairable-everyday-objects/` h1 正确、`.zg-case-meta` computed `position: static`、正文 768 / x=336、返回链接 x=336；768 宽 `sw=cw=768`、搜索右边界 690.89 < 768 无横向溢出；首页明暗截图与落地页 Zaggonaut 截图已用最终版替换，落地页再次部署并验证 10 卡 / 20 张 1440×900 截图。
- 首页 light：`<h1>林小满</h1>`、`lang=zh-CN`、唯一 h1、credit、破图 0、`sw=cw=1440`、`.zg-work` 3 张精选作品、`.zg-journal-item` 4 条文章、共享搜索 1 个、`.zg-shape` 3 个 + `.zg-marquee` 1 个正常渲染、`--theme-hue: 152`、`--zg-accent: hsl(152 68% 28%)`（亮色小号文字对比度 ≥ 4.5）、`theme-color=#f5f5f2`；作品 h3 / journal h3 computed `text-transform: none`、等宽字体 17.92px；截图 `zaggonaut-home-light.png`。
- 首页 dark：`rgb(11, 13, 12)` 背景；截图 `zaggonaut-home-dark.png`。
- `/search/`：输入「台灯」→ `5 条结果`，首条 `/colophon-zaggonaut/posts/graduation-project-fourth-version/`；截图 `zaggonaut-search.png`。
- 文章详情：h1 `毕业设计第四版：让它能被修`、`.prose` max-width 768px、share URL 与 canonical 一致 `https://gakkilov3.github.io/colophon-zaggonaut/posts/graduation-project-fourth-version/`；分享面板打开 `aria-expanded=true`、`hidden=false`、本地生成 SVG 二维码（`viewBox 0 0 166 166`、2 个绘图元素）、Escape 后关闭且焦点回到触发按钮；方角分享按钮 0px 符合 Zaggonaut 硬朗风格；截图 `zaggonaut-share.png`。
- `/projects/`：页头文案「精选作品：记录过程、取舍与最终呈现。」、5 张卡片、本地化时段（`2026.09 — 至今` 等）、`h2 text-transform: none`、作品卡片链接到详情；截图 `zaggonaut-projects.png`。
- `/notes/`：365 个 `[data-notes-heatmap-cell]`、无搜索索引 / 分享、CSS 变量映射 `--notes-accent: var(--zg-accent)` / `--notes-muted: var(--zg-muted)` / `--notes-border: var(--zg-line)`；截图 `zaggonaut-notes.png`。
- 英文壳 `/en/`：`lang=en`、标题 `林小满`、h1 正确。
- 移动 390×844：`sw=cw=390`、破图 0；截图 `zaggonaut-mobile.png`。
- 落地页：10 张主题卡（新增 Zaggonaut 指向 `https://gakkilov3.github.io/colophon-zaggonaut/`）；20 张明暗截图全部 `naturalWidth=1440`、missing=0、无横向溢出；文案含十套；截图 `landing-themes.png`。

### 4.2 生产 HTTP 只读校验

命令：`NODE_USE_ENV_PROXY=1 /Users/gyk/.local/bin/with-proxy node docs/acceptance-0.6.7/verify-live.mjs`

结果：**RESULT passed=1188 failed=0**（rc=0）。在 0.6.6 的 1070 项上加入 Zaggonaut 专项：404 h1/credit、中英文作品列表 5 个本地化时段 + 详情链接、中英文 `/search/` 共享搜索、首页 `--theme-hue: 152`、`zg-hero / zg-work / zg-journal-item`、3 作品 + 4 journal、主题切换 + 共享搜索、marquee + 几何 shapes 正常渲染、无上游默认文案（`RATIU5 / configuration.toml / Powered by Astro / Enjoy the little things`）、生产 CSS 的 `hsl(var(--theme-hue` 与 `--zg-accent`、小笺 365 格 + 变量映射 + 无搜索 / 分享、纯双时间线归档；同时回归其余十站。

### 4.3 生产 MCP 只读回归

- 生产 `/mcp/colophon-mcp.mjs` 与本地 standalone SHA-256 一致 `9785c4484b776631710dadd8d475fdd844fb512b60d64ab3b22f99f869c11367`；`serverVersion=0.6.7`、16 工具、英文 instructions `Current version: 0.6.7 Agent contract`。
- `list_templates` 返回 10 个主题，顺序 `fuwari / sphere / cactus / firefly / gyoza / whono / constructa / starfolio / misthaven / zaggonaut`；Zaggonaut options `themeColorHue=152 / postsPerPage=8 / features.rss=true / features.katex=true`。
- `validate GakkiLov3/colophon-zaggonaut`：`ok=true, issues=0`。
- 十一套示例站 `get_site` 全部成功：`林小满`，`17 posts / 5 projects / 35 notes`。

## 5. 边界与如实记录

- `configuration.toml` 配置映射为 Colophon 站点设置；不含评论 / 友链 / 独立相册等排除模块；滚动 marquee CSS 动画在 `prefers-reduced-motion` 下停用。
- 系统字体栈（不打包主题字体）；KaTeX 公式字体按共享地板打包 woff2；真实生产浏览器仅 macOS Chromium，Edge / Firefox / Windows 无实机未测。
- 既有 `copy-lint` 9 WARN 与 layout raw exit 1 为记录在案基线，无新增豁免。

## 6. 对抗式独立复审

- 独立只读对抗式复审（初版 `925bc0a` / 示例站 `bcaa8b6` 与生产 `c6fc0774`）：**FAIL**（1 High / 2 Medium / 1 Low），全部已修复并复验：
  1. **[High] 样式表头部注释损坏导致 `--zg-gutter` 整块失效**：旧文件第 1 行注释提前闭合，`Paper / ink tokens … */` 成为非法选择器，浏览器丢弃首个 `:root`（含 `--zg-gutter`），全站无横向留白、390 移动端内容贴边。已在 `93b05a7` **重写为干净的单主题样式表**：合法 `:root` 定义 `--zg-gutter` / `--zg-max`，统一 header / main / footer 留白；生产 computed 与 390 / 768 / 1440 实测均通过（见 §4）。
  2. **[Medium] 仍残留 Constructa 旧层与分享 / 小笺样式泄漏**：`93b05a7` 完全删除 Constructa 声明（不再有 `.zg-case-meta` sticky、shapes mix-blend / drift、旧 dossier / print 规则）；文章页将分享与返回链接包入 `.zg-post-foot`，与 48rem 正文列左对齐（x=336）；分享按钮 / 面板使用 Zaggonaut 2px 墨线边框 + 硬阴影；小笺 `--notes-radius: 0`、热力图卡片 / 条目 0px 圆角；同时修复了 `.colophon-search` 固定宽度在 768 宽导致的 11px 横向溢出（`76ff9b4` / `bb947d7` 限定顶栏搜索容器宽度）。
  3. **[Medium] 亮色 accent 小号文字对比度不足**：`--zg-accent` 亮色由 `hsl(152 68% 34%)` 深化为 `hsl(152 68% 28%)`（paper #f5f5f2 上约 5.0:1，白底约 5.5:1）；暗色保持 `hsl(152 72% 58%)`；surface + 浅墨对比度仍 > 10:1。生产 computed `--zg-accent` 已确认 `hsl(152 68% 28%)`。
  4. **[Low] 文档与计数过期**：`colophon-themes/README.md` / `README.zh-CN.md` 更新为十一套示例站 / Colophon 0.6.7 并列出 Starfolio、Misthaven、Zaggonaut；主仓 `PLAN.md` 0.6.7 行改「十一套示例站内容一致」，修订头「下一版」更新；主仓 README / AGENTS 计数与主题文案同步。
  5. 修复后重新部署：主题仓最终 `76ff9b4`（CI `50463952966`）、示例站 `bb947d7`（Actions `50463956817` success）、Web 最终预览 `cea9ef02`；重跑 `verify-live.mjs` **1188 passed / 0 failed**，真实浏览器复核 gutter / 正文列 / 分享皮肤 / 小笺 / 768 宽无溢出 / 390 移动端；验收文档更新最终证据。
- 复审已验证 PASS 项：routes / 唯一 h1 / canonical / 单 JSON-LD / credit、项目本地化时段、纯归档、`/en/` base 前缀、notes 365 + 无搜索索引 / 分享 + `--notes-*→--zg-*` 映射、marquee / shapes 正常渲染且 reduced-motion 关闭动画、无上游默认文案、落地页 10 卡 / 20 张 1440×900 截图、changelog 0.6.7、MCP standalone SHA 与生产一致。

## 7. 结论

**0.6.7 已交付。** Zaggonaut 作为第十套可选主题加入（共 10 套主题 + 模板、11 套同人物同内容示例站），Fuwari 轻量经典与 Firefly 功能旗舰继续并行；搜索 / 分享与本地二维码 / GitHub 卡片 best-effort / 小笺 365 热力图（完整主题变量映射）/ 双语 / 内容卡片 / `Powered by Colophon` 地板完整，复古高对比纸面、粗描边硬阴影卡片、像素感等宽标题、切角几何与反色 marquee 保留，`configuration.toml` → Colophon 站点设置，纯归档，无评论 / 友链 / 独立相册等排除模块。自动化门禁、主题 CI 11/11、真实生产浏览器（ego-browser）、生产 HTTP 只读校验 1188 项、生产 MCP 只读回归、落地页 10 主题墙验证与独立对抗式复审全部通过；复审 1 High / 2 Medium / 1 Low 全部关闭并复验（含重写干净样式表、修复 `--zg-gutter` 与移动端留白、正文列分享对齐、小笺圆角、亮色对比度与文档计数）。主仓版本 `0.6.7`、changelog、文档、MCP standalone、生产 Web 已同步，发布记录见 annotated tag `v0.6.7` 与 GitHub Release。下一版按 `PLAN.md §3.2` 进入 **0.6.8 Multiterm**，最后 0.6.9 收口主题能力清单与公开前打磨。
