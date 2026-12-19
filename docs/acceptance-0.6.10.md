# Colophon 0.6.10 验收记录 — 人工审核主题修订、Starfolio 上游对齐与 Landing 主题能力对比表

- 日期：2026-12-19
- 范围：不新增主题、不改 Core 内容模型与 MCP 16 工具；按用户逐主题人工审核反馈修复，并主动横向审计 11 套主题的同类问题。
- 关联：主题仓提交 `a164075` + `8cd1a65`；示例站同步提交见 §2；主干版本 `0.6.10`。

## 1. 用户审核反馈与修复

| 编号 | 反馈 | 修复与证据 |
|---|---|---|
| 1A / 1B | Landing 主题卡功能清单冗余，地板能力无需列出，应改为独立按钮打开浮窗表格；展开单行清单出现超长空白 | `web/index.html` 移除 11 张主题卡的 `<details class="theme-features">` 与全部 `.lf-*` 样式；新增「对比全部主题功能 / Compare all theme features」按钮与浮窗对比表，**只对比 6 项额外能力**（`themeColor`、`toc`、`readingTime`、`readingMode`、`wordCount`、`banner`），横向 11 套主题列（固定表头：截图 + 名称 + 定位），首列固定；支持横纵滚动、Escape / 遮罩 / 关闭按钮、焦点陷阱与归还、打开时滚动归零、中英切换、明暗缩略图切换与 390px 移动端；表格补充 `<caption class="sr-only">` 与隐藏的支持状态文本（补齐 `.sr-only` 工具类），视觉只显示 ✓ / —；最终提示文案「同一套基础能力，一表看清 11 套主题的额外功能。」。截图：`landing-theme-comparison.png`、`landing-themes-clean.png`。 |
| 2A | Firefly 底部数量提示无空格 | `themes/firefly/src/styles/main.css` 为 `.colophon-content-card` 增加 `display:flex; flex-wrap:wrap; align-items:center; gap` 与链接分隔点；生产验证 `display:flex, gap: 5.6px 13.6px`，`内容 文章 17 作品 5 小笺 35` 清晰分隔。 |
| 2B / 2C | Firefly 关于页、作品详情正文文字颜色异常 | `main.css` 显式映射 light / dark `--tw-prose-*` token（body / headings / links / bold / code / quotes / borders 等）并覆盖 `.prose` 颜色；生产 About 与作品详情正文暗色 `oklch(0.86 0.015 158)`，本地亮色 `oklch(0.34 0.02 158)`，背景可读。 |
| 3A / 3B | Whono 底部与关于页邮件图标有多余方框 | `themes/whono/src/styles/whono-extra.css` 移除 `.whono-footer-row` 与 `.whono-about-social` 社交链接的边框 / 背景盒，改为 34 / 38px 圆形透明 hover；生产计算样式 `border: 0px`、`background: transparent`。 |
| 4A | Constructa 缺少上游开屏动画 | `themes/constructa/src/layouts/Base.astro` + `constructa.css` 用原生 CSS + WAAPI + 内联 JS 复刻六色板 `SiteLoader`（masthead / 6 色板编号 / wordmark / 状态 / 色卡标记 / `进入网站` 跳过）；支持 `prefers-reduced-motion` 直接进入、5s 字体兜底、7s fail-open、`beforeprint` / `pageshow` 释放、inert 背景；`<main id="main" tabindex="-1">` 配合在隐藏 loader 之前捕获焦点，正常完成 / 跳过 / fail-open 均把焦点交还主内容；`loader-active` 仅在 JS 首屏脚本中附加，无 JS 时直接展示正文；README 揭示方向更正为「由左向右」。截图：`constructa-loader.png`、`constructa-home.png`。 |
| 4B / 7 | Constructa 页脚意义不明的「构成」；Zaggonaut 页脚「ZAG 2026」 | 移除 Constructa、Starfolio、Misthaven、Zaggonaut、Multiterm 五套主题 Base 中的 `*-footer-poster` / `*-footer-year` DOM 与 CSS，Constructa 同步去掉页脚双线；生产 `zaggonaut` poster=0、无 `ZAG 2026`，Constructa footerPoster=0。 |
| 5 | Starfolio 与原站完全不像 | 按 `webrating/starfolio`（<https://astro-portfolio-template.stackrater.io/>）重新对齐：居中单栏、Outfit + Geist Mono 可变 woff2（本地打包，中文回退）、shadcn 风格 oklch 单色明暗、点阵呼吸首屏、`你好，我是…` + 圆头像、About、贯穿线居中的 `精选作品` 标题、双列项目卡片（16:10 封面 / 胶囊按钮 / 时段 / 简介 / chips）、Latest writing、Topics、点阵联系卡片、页脚与悬浮 Dock（页面 + 搜索 + 社交 + 主题切换 + tooltip，移动端隐藏次要入口且可横向滚动）。不再保留 Constructa 脚手架样式或页脚巨型字。复审后修复：桌面端 Dock `overflow: visible` 让 tooltip 真正可见（移动端隐藏 tooltip 并保持横向滚动）、底部 padding 提升到 `6.5rem` 防止固定 Dock 遮挡版权行、文章封面读取真实宽高（如 1536×1024）、`/projects/` 卡片标题由 h3 改为 h2 消除 h1→h3 跳级、首页 About 正文补充 `lang`。截图：`starfolio-home-light.png`、`starfolio-home-dark.png`；Landing 缩略图已从生产重新捕获。 |
| 6 | Misthaven 按钮与分割线留白问题 | `themes/misthaven/src/styles/misthaven.css` 将 `.mh-main > .mh-hero` 底部 padding 从 `0` 改为 `clamp(1.8rem, 4vw, 2.75rem)`；生产计算底部留白 46px（按钮底到 2px 分割线），并修复 CSS 顶部注释缺失导致构建 `Unexpected "/"` 告警。 |
| 8 | Multiterm 顶部框排版错乱 | 根因是 `themes/multiterm/src/styles/multiterm.css` 在 `@media (max-width: 1000px)` 处缺少闭合 `}`，使全局共享搜索 CSS 被包进外层媒体查询，1024 / 768px 出现巨大放大镜与透明的搜索文案；补齐后花括号 209 / 209 平衡，生产 1024 / 768 图标 16×16、无横向溢出。截图：`multiterm-1024.png`。 |

## 2. 主动横向审计（举一反三）

- **CSS 结构**：全部主题 `src/styles/*.css` 花括号 / 注释平衡检查；修复 Multiterm 缺 `}` 与 Misthaven 头部注释多一个 `*/`；其余 CSS minify 无语法告警。
- **11 套主题 × 4 宽度**（1440 / 1024 / 768 / 390）：全部无横向溢出；共享搜索图标均 16×16，屏幕阅读器标签隐藏正常；Constructa 开屏动画在 1440 / 390 均不引起溢出。
- **页脚**：全部主题不再含 giant footer poster / 巨型装饰字；Firefly / Whono / Gyoza / Constructa / Starfolio / Misthaven / Zaggonaut / Multiterm / Cactus 的内容计数均以 flex + gap 分隔；Fuwari 保持其原生侧栏竖排卡片；Zaggonaut / Multiterm 保持终端的竖排内容卡设计（非缺陷）。
- **社交图标**：Whono 两处方框移除；Firefly 18px 透明无边框；Constructa / Misthaven / Zaggonaut / Multiterm 保持下划线文字链接；Starfolio 使用 Pill 联系按钮；Fuwari / Sphere / Cactus / Gyoza 无多余方框。
- **正文颜色**：11 套主题 About 与作品详情暗色模式正文均为高对比浅色文字（Firefly 修复后 `oklch(0.86 0.015 158)` on `oklch(0.23 0.015 158)`）；Firefly 亮色已浏览器验证。
- **文档与命名**：Starfolio 与 Constructa README、`themes.json`、`.site.json`、`docs/theme-capabilities.md` 描述更新；消除「渐变姓名 / 柔和光晕 hero / Loader 未移植」等过时表述。

## 3. 仓库、部署与版本

### 主题仓 `GakkiLov3/colophon-themes`

- 提交 `a164075`：`fix: align Starfolio with upstream, restore Constructa loader, and polish theme details`（29 files，+1274 / −809）；Theme Contract CI `50478870141` success（12 / 12 jobs）。
- 复审修复提交 `8cd1a65`：`fix: close Starfolio review findings and Constructa focus handoff`（7 files，+30 / −19）：Starfolio Dock tooltip / 页脚留白 / 文章封面真实宽高 / 列表标题层级 / About lang，Constructa 焦点移交与 README 方向；Theme Contract CI `50480752274` completed success（12 / 12 jobs）。
- 新增 Starfolio `src/assets/fonts/outfit-latin-wght-normal.woff2`（31.5 KB）与 `geist-mono-latin-wght-normal.woff2`（29.2 KB），均为 woff2 可变字体；新增 `src/components/ProjectCard.astro`。

### 示例站（仅主题文件，内容 / 资料 / uploads 保持不变；七站 Actions 均成功）

| 示例站 | 提交 | Actions run |
|---|---|---|
| `colophon-firefly` | `2060b7b` | `50478887558` success |
| `colophon-whono` | `3186818` | `50478892393` success |
| `colophon-constructa` | `d6ac6b6`（前序 `251d104`） | `50480768868` success（前序 `50478896788` success） |
| `colophon-starfolio` | `4859d52`（前序 `cc19e45`） | `50480773369` success（前序 `50478901477` success） |
| `colophon-misthaven` | `ff916e4` | `50478905926` success |
| `colophon-zaggonaut` | `bafedb5` | `50478910498` success |
| `colophon-multiterm` | `9864c73` | `50478914911` success |

其余五站（`colophon-demo`、`colophon-fuwari`、`colophon-gyoza`、`colophon-sphere`、`colophon-cactus`）主题源未改动，内容保持同一人物十三套示例站一致；全部 7 个受影响站点生产页面已确认新构建（Starfolio `sf-dock`、Constructa `site-loader` 等）。

### 主仓 `GakkiLov3/colophon`

- 版本 `0.6.10`：`web/src/lib/feedback.ts`、`mcp/package.json`、`mcp/src/config.ts`、`mcp/src/server.ts`、`mcp/test/server.test.ts`、`web/public/changelog.json`、README / README.zh、PLAN、AGENTS、`docs/theme-capabilities.md`、`docs/README.md`。
- Web 部署：最终 `wrangler pages deploy dist --project-name colophonapp` → 预览 `https://929a6bbd.colophonapp.pages.dev`，生产 `https://colophonapp.pages.dev`（前一轮 `4a1f706f` 已被覆盖）；SW 缓存 `colophon-shell-f895970ba6d8`；生产 `/changelog.json` 首条 `0.6.10`；最终 HTML 含 `.sr-only`、`<caption class="sr-only">` 与新提示文案「一表看清 11 套主题的额外功能」。
- MCP standalone：`mcp/dist/colophon-mcp.mjs`、`web/public/mcp/colophon-mcp.mjs`、`web/dist/mcp/colophon-mcp.mjs`、`~/.config/colophon-mcp/server.mjs` 与生产 `/mcp/colophon-mcp.mjs` SHA-256 一致：`73dd51bf15e27b8cec521575003e51bb88ae6d18cc05f4d6ddd0047f00608b8e`；`--version` = `0.6.10`，16 tools；`magpie library sync` 成功。

## 4. 自动化门禁

- `pnpm sync:kit:check`：复审修复前后各运行一次，11 套主题 + template 各 29 文件一致（exit 0）。
- `pnpm check:theme all`：12 PASS（11 套主题 + template；root、`/demo/`、katex-disabled、empty-state 全部通过）；复审修复后再次运行 `pnpm check:theme starfolio` 与 `pnpm check:theme constructa` 均 PASS（其他主题未再变更）。
- Starfolio / Constructa `pnpm check`（astro check）：0 errors / 0 warnings / 17 hints。
- Core：290 tests 通过；typecheck 与 strict unused 通过。
- MCP：70 tests 通过（版本期望 0.6.10）；typecheck、strict unused、build 通过。
- Web：100 tests 通过；typecheck、strict unused、build 通过；`node --check web/dist/app/sw.js` 通过；`magpie library sync` 通过。
- Landing：`copy-lint` 0 FAIL / 9 WARN（既有文案 WARN，无新增 FAIL）；`layout/check.mjs` raw exit 1 为既有 Atelier 基线（非豁免运行，无新增 modal 相关失败）。
- **后续残留清理（v0.6.10 发布后）**：上述 `copy-lint` 9 WARN 与 `layout/check.mjs` raw exit 1 已在后续维护提交中消除（copy-lint 0 FAIL / 0 WARN；layout check exit 0 / no findings；工作台 reduced-motion 补齐伪元素覆盖；`waivers.json` 清空为 `[]`），证据见 [acceptance-0.6.10-residuals.md](./acceptance-0.6.10-residuals.md)。
- **对比表基础能力行（2026-12-19 后续修订）**：按用户要求在对比表最末固定新增「Colophon 基础能力 / Colophon core capabilities」行（11 套主题全部 ✓，小字卖点“文章、作品、小笺、搜索、分享、归档、多语言、RSS…”）：将额外能力 6 行与基础能力清晰分隔（2px 墨色顶边 + 淡色底纹，首列 sticky 保持底色），`copy-lint` 仍 0 FAIL / 0 WARN、layout check 仍 exit 0 / no findings；本地 1440 与 390 实测 7 行、末行 11/11 ✓、横向滚动时首列 sticky 与分割线完整、重开滚动归零；生产部署 `https://8ea43c84.colophonapp.pages.dev`，生产 HTML 与截图 `acceptance-0.6.10-residuals/caps-base-row.png` 已验证。

## 5. 真实生产浏览器验收（ego-browser）

- **Landing**（`https://colophonapp.pages.dev/`）：`theme-features` 0 个、主题卡 11 张、「对比全部主题功能」按钮存在；打开浮窗后 12 列表头（首列 + 11 主题）× 6 行额外能力；滚动容器 `scrollWidth 2006 > clientWidth 1108`、`scrollHeight 636 > clientHeight 613`，滚动后 `thead` 与首列相对容器偏移 1px（边框），确认固定；Escape 关闭并归还焦点到触发按钮；中英切换更新标题与关闭按钮 aria-label；390×844 无横向溢出、弹窗 370×793、横纵滚动可用；移动端重新打开滚动归零；新 Starfolio 缩略图 1440 naturalWidth 加载正常。
- **Starfolio**（`http://127.0.0.1:8812/colophon-starfolio/` 本地新构建 + 生产 `https://gakkilov3.github.io/colophon-starfolio/`）：1440 首页 h1 `你好，我是林小满`、Dock 10 项、4 张项目卡、无溢出；暗色 / 亮色截图正常，字体为 Outfit；390 移动端 `sw=cw=390`、Dock 宽 328px。
- **Constructa**：生产导航 `domcontentloaded` 250ms 时 `loader-active=true`、6 色板、跳过按钮存在、loader 未隐藏；等待 2.6s 后 `result=complete`、loader hidden、inert 残留 0、footerPoster 0；本地额外验证跳过（`skipped`）、reduced-motion 直接 `bypassed` 且 `display:none`、背景 inert 解除、焦点可进入主内容。
- **Firefly**：生产 About 与 `/projects/repairable-everyday-objects/` 的 `.prose p` 均为 `oklch(0.86 0.015 158)`（暗色页面）；首页页脚内容卡 `display:flex, gap:5.6px 13.6px`，渲染「内容 文章 17 作品 5 小笺 35」；本地亮色正文 `oklch(0.34 0.02 158)`。
- **Whono**：生产 footer / about 社交链接 `border: 0px`、`background: transparent`；视觉截图为干净邮件图标。
- **Misthaven**：生产 hero 按钮与底部分割线间距 46px（padding-bottom 44px）；无 CSS 构建告警。
- **Zaggonaut**：生产页脚无 `zg-footer-poster` / `zg-footer-year`、页面无 `ZAG 2026`；页脚内容计数与导航正常。
- **Multiterm**：生产 1024 / 768 搜索图标均 16×16、无横向溢出；本地 1440 同样正常（3 宽度截图之一 `multiterm-1024.png`）。
- **复审修复后生产复验**：Starfolio 桌面 `.sf-dock` computed `overflow: visible`、tooltip `::after` opacity 1（截图 `starfolio-tooltip.png` 可见）、无页面横向溢出；滚到底桌面版权行与 Dock 间距 40px（390px 移动端 46px，且移动端 `overflow-x: auto` 隐藏 tooltip）；文章 `a-cardboard-box-for-ba-liang` 封面 HTML `width=1536 height=1024` 与 naturalWidth×naturalHeight 比例一致；`/projects/` 卡片 h2=5 / h3=0；Constructa 生产 `#main tabindex=-1`，跳过按钮与正常完成后 activeElement 均为 `MAIN#main`、inert 残留 0。截图：`starfolio-tooltip.png`、`starfolio-footer.png`。
- **生产 MCP 只读回归**：使用生产 `/mcp/colophon-mcp.mjs`（`0.6.10`，16 tools）经 stdio `get_site GakkiLov3/colophon-starfolio` 返回 `林小满 / 17 posts / 5 projects / 35 notes / lastRun completed`。

## 6. 独立对抗式复审与结论

**首轮独立只读复审：FAIL（0 High / 3 Medium / 5 Low）**，已全部关闭：

| 编号 | 级别 | 发现 | 关闭证据 |
|---|---|---|---|
| M1 | Medium | Starfolio Dock `overflow-x: auto` 裁切 tooltip，桌面横向滚动溢出 | `.sf-dock` 桌面改 `overflow: visible`，仅 `≤720px` 隐藏 tooltip 时启用 `overflow-x:auto`；生产 hover tooltip opacity=1、可见，文档无溢出。 |
| M2 | Medium | 固定 Dock 遮住页脚版权行 | `.sf-shell` 底部 padding 提升至 `6.5rem + safe-area`；生产桌面余量 40px、移动端 46px。 |
| M3 | Medium | Starfolio 文章详情封面缺少真实宽高 | `posts/[...slug].astro` 引入 `readImageSize`，本地 `/` 封面写入真实 width/height；生产 1536×1024 比例一致。 |
| L1 | Low | Constructa 焦点移交在隐藏 loader 后判断而失效，`#main` 无 `tabindex` | `<main tabindex="-1">`，隐藏前捕获焦点并覆盖正常完成 / 跳过 / head fail-open；生产 skip/complete activeElement 均为 `MAIN#main`。 |
| L2 | Low | `docs/theme-capabilities.md` 仍有 Starfolio 旧描述 | 已更新 Constructa / Starfolio 两行，消除渐变 hero 等旧表述。 |
| L3 | Low | `web/index.html` 晚于构建部署 | 重建、复核 copy-lint、重新部署 `929a6bbd`；生产验证新文案 / `.sr-only` / `<caption>` / 截图。 |
| L4 | Low | Starfolio `/projects/` 标题从 h1 跳到 h3 | `ProjectCard` 增加 `headingLevel`，列表页使用 h2（生产 5 个 h2、0 个 h3），首页仍为 h3。 |
| L5 | Low | Constructa README 揭示方向写反；Starfolio 首页 About 缺 `lang` | README 改为「由左向右」；首页 About prose 补 `contentLangAttr(aboutEntry.data.lang, …)`。 |

首轮复审同时确认通过：Landing 数据逐项一致（12 列表头 × 6 行额外能力，23 ✓ / 43 —，无地板行）、焦点陷阱 / Escape / 归零 / 双语 / 明暗 / 移动端；Starfolio 视觉、字体子路径、262 hue、地板、无残留；Constructa 无 JS / reduced-motion / skip / fail-open 机制；CSS 平衡与生产版本 / MCP 哈希一致。

**闭环复审（独立只读）：PASS —— 3 项 Medium 与 5 项 Low 全部关闭，无剩余 High / Medium / 缺陷性 Low。** 复审逐项核对：M1 桌面 Dock `overflowX/Y: visible`、hover tooltip opacity 1 完整可见、390 下 `overflow-x: auto` 且隐藏 tooltip、页面无横向溢出；M2 滚到底桌面版权行余量 40px / 移动端 46px；M3 文章封面 `width=1536 height=1024` 与 natural 一致、远程封面不伪造；L1 生产跳过与正常完成后 activeElement 均为 `MAIN#main`、inert 0；L2 `docs/theme-capabilities.md` 消除旧 Starfolio 描述并补 Constructa 开屏动画；L3 生产已更新新文案 / `.sr-only` / `<caption>`，copy-lint 0 FAIL / 9 WARN；L4 `/projects/` h1=1、卡片 h2=5 / h3=0，首页卡片 h3=4；L5 README 方向一致且生产 Starfolio 首页 `#about .sf-prose` 带 `lang="zh-CN"`。Theme CI `50480752274` 12/12 success；示例站 `colophon-starfolio@4859d52`（run `50480773369`）与 `colophon-constructa@d6ac6b6`（run `50480768868`）success。

**0.6.10 已交付。** 用户逐主题人工审核指出的 Landing 功能清单冗余 / 空白、Firefly 文字颜色与页脚计数、Whono 邮件图标、Constructa 开屏动画与页脚巨型字、Starfolio 上游对齐、Misthaven 首屏留白、Zaggonaut 页脚巨型字、Multiterm 头部错位均已完成生产验收；11 套主题横向主动审计无回归；独立对抗式复审两轮闭环（首轮 FAIL → 全部修复 → 闭环 PASS）；tag `v0.6.10` 与 GitHub Release 按 AGENTS §5 同步。下一阶段回到 1.0 公开准备。
