# Colophon 0.6.8 验收记录 — Multiterm 终端等宽风格个人站主题

- 日期：2026-12-19
- 范围：新增第十一套可选主题 `multiterm`（终端等宽风格个人站），新增 `colophon-multiterm` 示例站；十二套示例站继续使用同一人物「林小满 / 半满」的完全一致内容（17 posts / 5 projects / 35 notes）；主仓版本 / changelog / Landing / README / AGENTS / PLAN / docs / MCP standalone / 发布。
- 依据：`PLAN.md §3.2`（0.6.8 Multiterm）、`AGENTS.md §5.1 / §8`；搜索 / 分享与本地二维码 / GitHub 卡片 best-effort 为地板；评论、留言板、友链、动态、独立相册页、赞助、番剧影视追踪排除；字数统计 / 站点统计仅为可选额外能力。

## 1. 主题改造范围

- 上游：Multiterm（MIT）；以 `themes/template` 共享层 + Astro 5 + 原生 CSS 重建为**干净的单主题样式表**（无 Constructa 旧层，无损坏注释）。
- 保留的视觉与能力：
  - 终端等宽风格：等宽终端字体栈（`JetBrains Mono` / 系统等宽回退，不打包主题字体）、柔雾浅色纸面 + 深色荧光绿终端双主题（`localStorage["colophon.theme"]` + 跟随系统）、窗口标题栏式 hero（`● ● ●` 窗口点）、提示符品牌 `~/` 导航、`$ ` kicker、`_` 闪烁光标、`[01]` 区块编号与 `##` 标题前缀、`drwxr-xr-x` 作品索引、`❯` journal 前缀、`-` 虚线分隔、圆角 6/8px 卡片；`prefers-reduced-motion` 下停用光标闪烁。
  - `themeColorHue` 默认 142（终端绿）；`--mt-accent: hsl(var(--theme-hue, 142) 62% 30%)`（浅色）/ `hsl(var(--theme-hue, 142) 70% 55%)`（深色）；surface / accent-soft / 链接 / 区块编号 / hover 由色相驱动并保持对比度。
  - 选项：`themeColorHue`（0–360，默认 142）、`postsPerPage`、`features.rss`、`features.katex`；不声明额外阅读 / 统计能力。
- 固定 Colophon 模型与地板：上游 frontmatter / 配置映射到 Colophon `src/data/site.json` / `profile.json`、`cover/link/start/end/order` 升序；归档纯双时间线；补 `/search/` 共享搜索 + 顶栏 SearchBox + ⌘/Ctrl+K、文章 / 作品分享 + 本地 SVG 二维码（1px 淡线 + 6/8px 圆角终端皮肤）、GitHub 卡片 best-effort、`/notes/` 365 天热力图（`--notes-*` 映射 `--mt-*`、`--notes-radius: 8px`）、逐条译文 + `about.en.md` + 双语壳、内容卡片、`Powered by Colophon`、唯一 `<h1>`、canonical、JSON-LD、OG / Twitter、RSS / robots / sitemap-index、404、KaTeX。
- 系统字体栈（不打包主题字体；KaTeX 公式字体按共享地板打包 woff2）。

## 2. 仓库、提交与部署

| 仓库 / 产物 | 提交 / 动作 | 证据 |
|---|---|---|
| `GakkiLov3/colophon-themes` | `0ea939d feat: add Multiterm theme for Colophon 0.6.8` → `0466ada` 预览 → `8ee6a15 fix: strip legacy Multiterm CSS, fix accent link specificity and upstream URL` → `63065b1 fix: make Multiterm anchor reset zero-specificity` → `4fa2795` 预览 | `pnpm check:theme multiterm` root / `/demo/` / katex-disabled / empty-state 全 PASS；`themes/multiterm astro check` 0 errors / 0 warnings / 17 hints；Theme Contract CI（含 `contract (multiterm, 22)`）全部成功 |
| `GakkiLov3/colophon-multiterm` | `c25de92` 初始 → `d01615e` 预加固 → `83d1300` 初次同步 → `ee540c0` 去重单层样式表 → `47b7d50 fix: zero-specificity anchor reset in Multiterm` | 最终 Actions run `50466390167` success（初始 `50459195314`、前次 `50464881233` success）；<https://gakkilov3.github.io/colophon-multiterm/> HTTP 200 |
| 其他示例站 | 内容不变 | 生产只读校验十二站全部通过 |
| 主仓 | 版本 `0.6.8` / changelog / README / AGENTS / PLAN / Landing / 验收文档 / MCP standalone / tag `v0.6.8` + GitHub Release | 见 §7 |
| 生产 Web | `wrangler pages deploy web/dist --project-name colophonapp` → 最终预览 `https://f2d09cf0.colophonapp.pages.dev`（复审修复后重部署；此前 `01e2c185`），别名 <https://colophonapp.pages.dev> | 落地页 11 张主题卡、22 张明暗截图 `naturalWidth=1440`、missing=0；文案「十一套完整的站点主题」「十一套完整主题」「11 套主题」「11 complete site themes」「are eleven complete themes」；截图 `landing-themes.png` |

## 3. 自动门禁

| 检查 | 结果 |
|---|---|
| `themes/multiterm pnpm check` | 0 errors / 0 warnings / 17 hints |
| `pnpm check:theme multiterm` | root / `/demo/` / katex-disabled / empty-state 全 PASS |
| Theme Contract CI | matrix 含 `multiterm`；首版 run `50464869674` 12/12 success，最终修复 run `50466386079` 12/12 success（预览提交同源） |
| MCP | 70 tests passed；build 通过；standalone `--version 0.6.8`、16 工具不变；SHA-256 `ae7110078d68873446e320a52cf08ac277b3723849091005c47279e8f029b5b5`；本地 `mcp/dist`、`web/public/mcp`、`~/.config/colophon-mcp/server.mjs` 与生产一致；已 `magpie library sync` |
| Core / Web | Web build 通过；`node --check web/dist/app/sw.js` 通过；Core 未改核心逻辑，沿用 288 tests |

## 4. 真实生产验收

### 4.1 生产浏览器（ego-browser，1440×900 / 768×900 / 390×844，禁用缓存）

- 首页 light：`<h1>林小满</h1>`、credit、破图 0、`sw=cw=1440`、`.mt-work` 3 张精选作品、`.mt-journal-item` 4 条文章、`.mt-mark` 38.4×38.4px、`.mt-shape` / `.mt-marquee` 0 个、`--theme-hue: 142`、`--mt-accent: hsl(142 62% 30%)`、`--mt-gutter: clamp(1rem, 4vw, 3.5rem)`、`.mt-top` / `.mt-main` padding-left 56px、品牌 x=144；截图 `multiterm-home-light.png`。
- 首页 dark：`rgb(8, 16, 11)` 背景；截图 `multiterm-home-dark.png`。
- 文章详情：h1 `毕业设计第四版：让它能被修`、`.prose` 宽 768 / x=336、`.article-share` 与 `.mt-post-foot` x=336 与正文列对齐、分享按钮 `1px solid rgba(20, 33, 22, 0.2)` / 圆角 6px、面板 1px / 圆角 8px、本地 SVG 二维码生成、Escape 关闭并归还焦点；截图 `multiterm-share.png`。
- `/projects/`：页头文案「目录清单：记录过程、取舍与最终呈现。」、5 张卡片、本地化时段（`2026.09 — 至今`、`2026.07 — 2026.07`）；截图 `multiterm-projects.png`。
- `/notes/`：365 个 `[data-notes-heatmap-cell]`、无搜索索引 / 分享、热力图卡片 / 条目圆角 8px、标题 x=336；截图 `multiterm-notes.png`。
- 768 宽：`sw=cw=768`、项目页头 / 卡片 x=30.72，无横向溢出。
- 390 宽：`sw=cw=390`、品牌 / hero x=16、破图 0；notes 标题 x=16；截图 `multiterm-mobile.png`、`multiterm-notes-mobile.png`。
- 落地页：11 张主题卡（新增 Multiterm 指向 `https://gakkilov3.github.io/colophon-multiterm/`）；22 张明暗截图全部 `naturalWidth=1440`、missing=0、无横向溢出；截图 `landing-themes.png`。

- 复审修复后生产复核（主题 `63065b1` / 示例站 `47b7d50` / Web 最终 `f2d09cf0`）：生产 CSS 文件 `index.CR3ynizj.css` 仅 30,706 字节、`mt-shape` 0 处、`mt-marquee` 0 处、`Constructa` 0 处；源码顶层 144 条规则无重复选择器（约 206 个规则块，CSS 213 行）；首页 `.mt-text-link` computed 颜色为 `rgb(29, 124, 64)`（accent，不再被 ink 覆盖）、虚线底边同色，非当前 `.mt-nav a` 为 `rgb(83, 100, 81)`（`--mt-muted`）；暗色下 `.mt-text-link` 按 accent 规则计算为 `rgb(60, 221, 119)`（dark accent）、导航为 `rgb(138, 169, 138)`；首页 `.mt-work` 单列行式卡片宽 1152、封面宽 322（28%）、`sw=cw=1440`，390 宽品牌 / 作品卡片 x=16、`sw=cw=390`；首页明暗截图已更新为最终版并重新部署落地页（11 卡 / 22 张 1440×900 截图）。
### 4.2 生产 HTTP 只读校验

命令：`NODE_USE_ENV_PROXY=1 /Users/gyk/.local/bin/with-proxy node docs/acceptance-0.6.8/verify-live.mjs`

结果：**RESULT passed=1306 failed=0**（rc=0）。在 0.6.7 的 1188 项上加入 Multiterm 专项：404 h1/credit、中英文作品列表 5 个本地化时段 + 详情链接、中英文 `/search/` 共享搜索、首页 `--theme-hue: 142`、`mt-hero / mt-work / mt-journal-item / mt-mark`、3 作品 + 4 journal、主题切换 + 共享搜索、无隐藏 shapes / marquee、无上游默认文案、生产 CSS 的 `hsl(var(--theme-hue` 与 `--mt-accent`、小笺 365 格 + `--notes-*→--mt-*` 变量映射 + 无搜索 / 分享、纯双时间线归档；同时回归其余十一站。

### 4.3 生产 MCP 只读回归

- 生产 `/mcp/colophon-mcp.mjs` 与本地 standalone SHA-256 一致 `ae7110078d68873446e320a52cf08ac277b3723849091005c47279e8f029b5b5`；`serverVersion=0.6.8`、16 工具、英文 instructions `Current version: 0.6.8 Agent contract`。
- `list_templates` 返回 11 个主题（顺序 `fuwari / sphere / cactus / firefly / gyoza / whono / constructa / starfolio / misthaven / zaggonaut / multiterm`）；Multiterm options `themeColorHue=142 / postsPerPage=8 / features.rss=true / features.katex=true`。
- `validate GakkiLov3/colophon-multiterm`：`ok=true, issues=0`。
- 十二套示例站 `get_site` 全部成功：`林小满`，`17 posts / 5 projects / 35 notes`。

## 5. 边界与如实记录

- 上游 frontmatter / 配置映射为 Colophon 站点数据；不含评论 / 友链 / 独立相册等排除模块；光标闪烁在 `prefers-reduced-motion` 下停用。
- 系统字体栈（不打包主题字体）；KaTeX 公式字体按共享地板打包 woff2；真实生产浏览器仅 macOS Chromium，Edge / Firefox / Windows 无实机未测。
- 既有 `copy-lint` 9 WARN 与 layout raw exit 1 为记录在案基线，无新增豁免。

## 6. 对抗式独立复审

- 独立只读对抗式复审（初版 `0ea939d` / 示例站 `83d1300` / 生产 `01e2c185`）：**FAIL**（2 Medium / 1 Low），全部已修复并复验：
  1. **[Medium] Multiterm 样式表仍叠旧基础层与重复规则**：初版虽然去掉了 Constructa 命名，但把 Zaggonaut 干净结构层 + 终端覆盖层拼接，仍有 84 个重复选择器、隐藏的 `.mt-shape` / `.mt-marquee` 规则与旧 share / notes 规则，CSS 约 40 KB。已在 `8ee6a15` 重建为**单层 213 行 / 约 25 KB** 的样式表：顶层 144 条规则零重复选择器、删除全部 `.mt-shape` / `.mt-marquee` 声明与残留 Constructa 命名，直接在原规则内整合终端皮肤；生产 CSS 30.7 KB、shape / marquee / Constructa 计数均 0；`pnpm check:theme multiterm` 与 `astro check` 通过。
  2. **[Medium] `body.mt-body a` 重置覆盖 accent 链接色**：原规则 specificity (0,1,2) 压过 `.mt-text-link`，使「查看作品」等链接 computed 为 ink 而非终端绿。`8ee6a15` 改为零特异性 `:where(body.mt-body a)`；生产 computed `.mt-text-link` 为 `rgb(29, 124, 64)`（accent），非当前导航为 muted，暗色对应亮色相 / muted；已记录于 §4。
  3. **[Low] 上游 URL 错误**：`colophon-themes/README.md` / `README.zh-CN.md` 的 Multiterm 上游链接由 `github.com/multiterm` 更正为 `https://github.com/stelcodes/multiterm-astro`（与 `THEMES.md` / 主题 README 一致）。
  4. 修复后重新部署：主题仓 `8ee6a15` → `63065b1`（预览 `4fa2795`）、示例站 `ee540c0` → `47b7d50`（Actions `50466390167` success）、Web 最终预览 `f2d09cf0`；重跑 `verify-live.mjs` **1306 passed / 0 failed**；真实浏览器复核单层 CSS、accent 链接色、导航 muted、黑白双主题、390 宽度；验收文档更新最终证据。
- 复审已验证 PASS 项：1440/768/390 多路由无横向溢出、`--mt-gutter` 生效、`.mt-mark` 38.4×38.4、无破图；文章 `.prose` 768 / x=336、share 与返回同列、share 面板 1px 淡线 + 6/8px 圆角、本地 QR 与 Escape 归还焦点；notes 365 格 + 无搜索 / 分享 + 变量映射 + 8px 圆角 + 移动热力图对齐最近；项目本地化时段、搜索排除 notes、404 / 唯一 h1 / 单 JSON-LD / canonical / credit；对比度 4.79:1；落地页 11 卡 / 22 张 1440×900 截图与源文件逐字节一致、无旧计数；MCP standalone SHA 与生产一致。

## 7. 结论

**0.6.8 已交付。** Multiterm 作为第十一套可选主题加入（共 11 套主题 + 模板、12 套同人物同内容示例站），Fuwari 轻量经典与 Firefly 功能旗舰继续并行；搜索 / 分享与本地二维码 / GitHub 卡片 best-effort / 小笺 365 热力图（`--notes-*→--mt-*`、8px 圆角）/ 双语 / 内容卡片 / `Powered by Colophon` 地板完整；终端等宽视觉（窗口标题栏 hero、`~/` 导航、`$` kicker、光标闪烁、`drwxr-xr-x` 索引、`❯` 前缀、浅色纸面 / 深色荧光终端双主题）保留，`themeColorHue` 默认 142、干净单层样式表 182 条规则无重复选择器，无评论 / 友链 / 独立相册等排除模块。自动化门禁、主题 CI 12/12、真实生产浏览器（ego-browser）、生产 HTTP 只读校验 1306 项、生产 MCP 只读回归、落地页 11 主题墙验证与独立对抗式复审全部通过；复审 2 Medium / 1 Low 全部关闭并复验（去重单层 CSS、修复 accent 链接 specificity、更正上游 URL、更新明暗截图与证据）。主仓版本 `0.6.8`、changelog、文档、MCP standalone、生产 Web 已同步，发布记录见 annotated tag `v0.6.8` 与 GitHub Release。至此 0.6.1–0.6.8 八个主题版本全部交付，下一版按 `PLAN.md §3.2` 进入 **0.6.9 主题能力目录、Landing / App 主题功能清单、用户文档与公开前打磨**。
