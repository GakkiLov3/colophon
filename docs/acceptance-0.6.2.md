# Colophon 0.6.2 验收记录 —— Gyoza 主题

- 日期：2026-12-19
- 版本：`0.6.2`（Agent 契约 16 个 MCP 工具不变）
- 主题：新增 `gyoza`（Gyoza，轻盈可爱手作风）；现有 Fuwari、Sphere、Cactus、Firefly 保留
- 交付范围：Gyoza 主题适配 + 完整主题地板；六套示例站同步；落地页主题墙 5 套主题（3+2 居中）；主仓 / MCP / 文档版本与 Release；不改平台内容模型与 MCP 工具面

## 1. 范围与设计决定

- **上游与基线**：基于 [lxchapu/astro-gyoza](https://github.com/lxchapu/astro-gyoza)（MIT，上游为 Astro 4.6 + React 18 + Framer Motion + Swup + Pagefind）；Colophon 适配版升级到 Astro 5.13 + Tailwind 3.4 + `@astrojs/tailwind` 6（pnpm / Node 22 / `packageManager` 固定），保持 Gyoza 的视觉气质与零多余运行时依赖。
- **保留的 Gyoza 视觉与交互**：圆形头像首屏、渐变高亮名字、社交圆钮与下滚箭头、悬浮胶囊导航 + 当前页图标、圆角搜索入口、文章卡片悬浮高亮与“继续阅读”箭线、描边大年份归档、Gyoza `iconfont` / `markdown.css` 排版资产、三态外观切换（浅色 / 跟随系统 / 深色，`localStorage["gyoza.theme"]`，原生脚本 + CSS 动效并支持 `prefers-reduced-motion`）、移动端左滑抽屉导航（Escape 关闭并归还焦点）。
- **保留的额外能力**：`readingTime`（构建期按正文估算字数 / 阅读分钟，显示在卡片与文章详情）；`themeColorHue`（默认 350，starter 与示例站一致；按构建语言生成可见主色与 tinted 背景，不再随机取色）；`postsPerPage`、`features.rss`、`features.katex`。不声明字数 / 站点统计地板。
- **完整 0.6.1+ 主题地板**：固定 Colophon 内容目录与 JSON 数据（不使用上游 `src/config.json`）；`/notes/` 365 天热力图 + 月→日时间线 + 无搜索 / 分享；`/archive/` 纯文章 + 作品双时间线（`#posts` / `#projects`、`data-project-period` 本地化时段、无筛选）；`/projects/` 列表 + `/projects/<slug>/` Markdown 详情、封面、外链安全与升序 `order`；`/search/` 共享搜索页与 `/en/search/`（22 条记录 = 17 文章 + 5 作品，排除小笺 / 草稿 / 译文重复，本地化标签与语言 URL）；文章 / 作品详情共享分享（canonical URL、复制链接、本地 SVG 二维码、Escape 关闭与焦点返回）；GitHub 卡片 best-effort 构建增强继承自共享层；逐条文章 / 作品译文、`about.en.md`、双语外壳与 `hreflang`、内容卡片 SSR 计数、`Powered by Colophon`、每页唯一 `<h1>`、canonical、JSON-LD、OG / Twitter、RSS / robots / sitemap；小笺与归档不输出搜索索引 / 分享根。
- **删除的上游模块与依赖**：Waline 评论、友链页面与 `friends` 集合、分类路由 / 分类内容字段、赞助配置、随机壁纸 / 樱花装饰、旧 `config.json`、YAML 项目数据源；React / React DOM / Framer Motion / Jotai / Swup / Pagefind / Radix Dialog / Waline client / react-toastify / qrcode.react 等运行时依赖与旧构建脚本移除；只打包 woff2 字体（移除 Atkinson woff 回退与 iconfont woff / ttf）；不发起任何构建期在线请求（GitHub 卡片走共享 best-effort 总时限）。
- **文档与主题注册**：`colophon-themes/themes.json` 新增 `gyoza`（demo 指向 `colophon-gyoza`，缩略图 `previews/gyoza.png`）；`.site.json#demo` 同步；`themes/gyoza/README.md`、`colophon-themes/README*.md`、主仓 `AGENTS.md` / `PLAN.md` / `README*.md` / `docs/README.md` 更新到 0.6.2。

## 2. 仓库、提交与部署

| 仓库 / 产物 | 提交 / 动作 | 证据 |
|---|---|---|
| `GakkiLov3/colophon-themes` | `92abf0e feat: add Gyoza theme for Colophon 0.6.2` → `d194bfd chore: refresh Gyoza preview from production theme` → `b024bf7 fix: address 0.6.2 review findings for Gyoza` | 主题 CI 矩阵补齐 `firefly` 与 `gyoza`（run `50450836047` success，6 个矩阵任务全过）；`pnpm sync:kit:check` 六目录各 29 文件一致；`pnpm check:theme all` 六主题 / 模板全部 PASS；`themes.json` 5 个可选主题 |
| `GakkiLov3/colophon-gyoza` | `37f919f feat: initialize 林小满 Gyoza demo site with shared content` → `0de5a51 fix: sync Gyoza accessibility and image dimension updates`；Pages 由 `gh api -X POST repos/GakkiLov3/colophon-gyoza/pages -f build_type=workflow` 启用 | Actions run `50448611776` / `50450838903` success；<https://gakkilov3.github.io/colophon-gyoza/> HTTP 200；生产 `/fonts/iconfont.woff2`、`/favicon.svg` 已为 404 |
| 其他五套示例站 | 保持既有内容与主题；共享地板不变，无站点改动 | `colophon-demo`、`colophon-fuwari`、`colophon-firefly`、`colophon-cactus`、`colophon-sphere` Actions 均持续 success；六站同一人物「林小满 / 半满」17 文章 + 5 作品 + 35 小笺 |
| 主仓 `GakkiLov3/colophon` | 版本 / changelog / README / AGENTS / PLAN / 落地页 / 验收文档 / MCP standalone / tag `v0.6.2` + GitHub Release | 见文末发布记录 |
| 生产 Web | `wrangler pages deploy dist --project-name colophonapp` → 预览 `https://1cc9bd07.colophonapp.pages.dev`，别名 <https://colophonapp.pages.dev> | Service Worker 缓存 `colophon-shell-138a952fbed0`，入口 `assets/app-D8EFzKMs.js`；生产 changelog 首条 `0.6.2 Gyoza 加入：轻盈可爱的手作风主题`；落地页 `/landing/theme-gyoza-{light,dark}.png` 1440×900 |
| MCP standalone | SHA-256 `fbe76bbcd015039d56ca14c5e7e7b9aee22eb642f663bf24ad34b7a8d73c023a` | `mcp/dist/colophon-mcp.mjs` = `web/public/mcp/colophon-mcp.mjs` = `web/dist/mcp/colophon-mcp.mjs` = `~/.config/colophon-mcp/server.mjs` = 生产 `/mcp/colophon-mcp.mjs`；`--version` 输出 `0.6.2`；已 `magpie library sync` |

## 3. 自动化门禁（本地）

| 门禁 | 命令 | 结果 |
|---|---|---|
| Core typecheck / tests | `pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test` | 24 files / 288 tests passed |
| MCP typecheck / tests / build | `pnpm --filter @colophon/mcp typecheck && test && build` | 4 files / 70 tests passed；standalone 构建成功 |
| Web typecheck / tests / build | `pnpm --filter @colophon/web typecheck && test && build` | 100 tests passed / 0 failed；build 成功；`node --check web/dist/app/sw.js` 通过 |
| 严格未使用变量检查 | 三包 `tsc --noEmit --noUnusedLocals --noUnusedParameters` | 全部 exit 0 |
| 主题共享层 | `cd colophon-themes && pnpm sync:kit:check` | 五主题 + template 各 29 文件逐字节一致 |
| 主题契约全量 | `pnpm check:theme all` | `cactus` / `firefly` / `fuwari` / `gyoza` / `sphere` / `template` 各自 root、`/demo/`、KaTeX-disabled、empty-state 全部 PASS |
| 主题仓 CI | GitHub Actions `Theme Contract CI` run `50450836047` | 6 个矩阵任务（`fuwari` / `cactus` / `sphere` / `firefly` / `gyoza` / `template`）全部 success，Gyoza 与 Firefly 纳入真实 CI 契约检查 |
| Gyoza 静态检查 | `cd themes/gyoza && pnpm check` | `Result (54 files): 0 errors, 0 warnings, 17 hints`（exit 0） |
| 落地页构建与文案检查 | `pnpm --filter @colophon/web build`、`copy-lint dist/index.html --kind software` | build 通过；copy-lint `0 FAIL, 9 WARN`；layout raw check 仍为既有 Atelier 基线（无新增豁免） |
| 主题预览 | `previews/gyoza.png` | 生产首页 1440×900 明暗截图落盘；`themes.json` 引用 raw GitHub 地址 |

## 4. 真实生产浏览器验收（渠道一：ego-browser）

使用本机 `ego-browser`（真实 Chromium，CDP 1440×900 / 移动 390×844，禁用缓存，生产地址）验证 `colophon-gyoza` 与落地页：

- **首页（zh_CN）**：标题「林小满」，`<html lang="zh-CN">`，`h1` 为「你好，我是 林小满 👋 / 半满 · 设计、代码，和一些没想好的事。」；头像圆图加载，破图 0，无横向溢出（`scrollWidth = clientWidth = 1440`）；悬浮导航 7 项（首页 / 文章 / 作品 / 小笺 / 归档 / 标签 / 关于）链接均带 `/colophon-gyoza/` base 且当前首页高亮；右上搜索入口指向 `/colophon-gyoza/search/`；页脚内容卡片链接与计数 `文章 17 / 作品 5 / 小笺 35`；`[data-colophon-credit]` 存在。
- **外观三态**：点击页脚深色按钮后 `data-theme="dark"`、`data-theme-mode="dark"`，可见背景 `rgb(29, 21, 31)`，`aria-pressed="true"`；浅色恢复后 `data-theme="light"`；三按钮（浅色 / 跟随系统 / 深色）均具备本地化 `aria-label` / `title`。`[data-theme="dark"]` 截图存入验收目录。
- **移动端 390×844**：`scrollWidth = clientWidth = 390`；顶部显示汉堡菜单按钮；点击打开左侧抽屉（`hidden` 移除、`aria-expanded="true"`、9 个链接含搜索）；打开后焦点落在可见关闭按钮 `#gy-menu-close`（遮罩链接 `tabindex="-1"`），`body > header / main / footer` 均设 `inert`，连续 11 次 Tab 与 Shift+Tab 焦点始终留在抽屉内并循环（关闭按钮 ↔ 9 个链接），Escape 后抽屉隐藏、`aria-expanded="false"`、背景 `inert` 解除、焦点返回菜单按钮。截图 `gyoza-mobile-drawer.png` 为修复后重新抓取。
- **站内搜索**：中文 `/search/` 输入「台灯」显示「5 条结果」，首条 `/colophon-gyoza/posts/graduation-project-fourth-version/`，索引 22 条且不含 `/notes/`；英文 `/en/search/` 输入 `lamp` 显示 `8 results`，首条 `/colophon-gyoza/en/posts/a-few-notes-on-making-do/`，placeholder 为 `Search posts and projects…`，索引 22 条、结果链接带 `/en/`。
- **分享与二维码**：文章详情点击分享后 `aria-expanded="true"`、面板展开、`data-share-url` 与 canonical 均为 `https://gakkilov3.github.io/colophon-gyoza/posts/graduation-project-fourth-version/`、生成 1 个 SVG 二维码（2 个 path/rect 标记）、焦点进入面板；点击复制显示「已复制链接」；Escape 后 `aria-expanded="false"` 且焦点回到触发按钮。作品详情分享根同样存在并由 HTTP 脚本核验。
- **封面尺寸**：首页文章卡片 4 张本地封面均输出真实 `width="1536" height="1024"`；文章详情 `/posts/pour-over-coffee-at-home/` 题图同样输出 `1536 × 1024`（`naturalWidth=1536`），与共享 `readImageSize` 读取的本地 public 图片尺寸一致。
- **小笺页**：`data-notes-heatmap-cell` 365 个、`[data-notes-heatmap]` 热力图、月→日时间线正常；`data-colophon-search-index` = 0、`data-colophon-search-results` = 0、`data-colophon-share` = 0；导航「小笺」高亮。
- **英文外壳 `/en/`**：`lang="en"`，导航为 `Home / Posts / Projects / Notes / Archive / Tags / About`，页脚内容卡片为 `Content Posts 17 Projects 5 Notes 35`，语言切换器只列出可用的「中文」目标；正文条目按译文显示，缺失译文回退主语言（符合逐条多语言契约）。
- **落地页（生产 `colophonapp.pages.dev`）**：主题墙 5 张卡（Fuwari / Firefly / Gyoza / Astro Sphere / Astro Cactus），Gyoza 卡链接 `https://gakkilov3.github.io/colophon-gyoza/`；1440×900 下三列布局 3 + 2 居中（卡片宽 388px，x 120 / 526 / 932 与 323 / 729），全部 10 张明暗缩略图 `naturalWidth=1440` 加载完成；无横向溢出（`scrollWidth = clientWidth = 1440`），390 移动端 `scrollWidth = clientWidth = 390`、卡片宽 342；文案含「五套完整的站点主题 / 5 complete site themes」「5 套主题 / 5 themes」。
- 截图证据：`gyoza-home-light.png`、`gyoza-home-dark.png`、`gyoza-post.png`、`gyoza-projects.png`、`gyoza-notes.png`、`gyoza-search.png`、`gyoza-share.png`、`gyoza-mobile-drawer.png`、`landing-themes.png`（均在本目录）。

## 5. 生产 HTTP 全量检查

对六个示例站运行只读脚本 `docs/acceptance-0.6.2/verify-live.mjs`（`NODE_USE_ENV_PROXY=1 /Users/gyk/.local/bin/with-proxy node docs/acceptance-0.6.2/verify-live.mjs`）：**602 passed / 0 failed**。

- 每站 16 条路由（`/`、中英文文章详情、中英文作品详情、`projects/`、`en/projects/`、`notes/`、`en/notes/`、`archive/`、`tags/`、`about/`、`en/`、`rss.xml`、`robots.txt`、`sitemap-index.xml`）HTTP 200；所有文本页面含 `data-colophon-credit` 且 `<h1>` 唯一；随机缺失路径返回 404，Firefly / Gyoza 自定义 404 的标题、`<h1>` 与署名核验通过。
- 中 / 英文文章与作品详情页各 1 个分享根，`data-share-url`、分享配置 URL 等于当前语言绝对 canonical，分享 / 复制文案逐语言精确匹配（zh「分享 / 复制链接」、en「Share / Copy link」）；首页、列表、归档、标签、关于与小笺页无分享根。
- 六站中 / 英文小笺页均有 ≥365 个热力图格、无搜索索引 / 结果、无分享根。
- 六站中 / 英文搜索索引均 22 条 = 17 文章 + 5 作品，无小笺、无草稿、无重复；zh URL 带 `/<repo>/` base 且不含 `/en/`，en URL 带 `/<repo>/en/`；标签精确本地化。
- Gyoza 额外断言：`/projects/` 与 `/en/projects/` 各 5 个 `data-project-period`，zh 含「至今」、en 含 `Present` 且不是裸日期，链接到详情页；`/search/` 与 `/en/search/` 200 且含共享搜索标记；首页包含三态主题按钮 `data-gy-theme=light|system|dark` 与移动抽屉标记 `gy-menu-toggle` / `gy-mobile-drawer`；首页无 `lxchapu` / `astro-gyoza` / `Powered by Astro` 等上游默认文案。
- Firefly 专项（日历静态端点 `/api/allPostMeta.json` + `/en/api/allPostMeta.json` 200 / 17 条、作品时段无死筛选、壁纸模式）继续通过。

## 6. 生产 MCP 只读回归（渠道二）

从生产地址下载 `/mcp/colophon-mcp.mjs`（SHA-256 与本地一致），使用标准 MCP stdio 客户端以设备登录 token（不打印）做只读调用：

- `serverVersion = 0.6.2`、工具数 16（工具名与调用契约未变）；英文 instructions 为 `Current version: 0.6.2 Agent contract (MCP).`。
- `list_templates` 返回 5 个主题：`fuwari / sphere / cactus / firefly / gyoza`；Gyoza 能力声明含 `archive / tags / pagination / jsonld / shareImage / themeColor / katex / notes / projects.detail / search / share / github.cards / readingTime`，选项为 `themeColorHue / postsPerPage / features.rss / features.katex`，`languages: ["zh_CN","en"]`。
- `validate GakkiLov3/colophon-gyoza` → `isError=false, ok=true, issues=0`。
- `get_site` 六套示例站全部成功（`include_content: false`）：主题分别 `gyoza / firefly / fuwari / fuwari / cactus / sphere`，`profile.name = 林小满`，计数均为 `17 posts / 5 projects / 35 notes`。
- MCP 写路径未用于线上示例站；`publish(confirm=true)` 等写门禁由现有 70 个 MCP 单测与 0.6.1 验收覆盖（本版不改工具面）。

## 7. 边界与后续

- 本版只新增 Gyoza 主题；Whono、Constructa、Starfolio、Misthaven、Zaggonaut、Multiterm 与 0.6.9 主题能力目录 / Landing-App 功能列表按 `PLAN.md §3.2` 继续。
- Gyoza 的 `readingTime` / 字数为构建期估算（CJK 字符按字、拉丁词按词，约 300 字 / 分钟），不是精确阅读统计；未声明字数 / 站点统计能力。
- 上游 Gyoza 的 React / Framer Motion / Swup / Pagefind 页面转场与搜索弹窗未保留：搜索使用共享 `/search/` 页与共享组件（符合 0.6.1 地板），导航抽屉、主题切换与卡片 hover 改由原生脚本 / CSS 实现；保留 `prefers-reduced-motion` 降级。
- 浏览器矩阵沿用 0.6.0 如实边界：本机 macOS Chromium（ego-browser）实测桌面 + 390 移动视口；未新增 Windows / Edge / Safari / Firefox 实机验证。
- GitHub Pages CDN 对 HTML / JS 有约 10 分钟缓存；本轮验收用无缓存参数 / 重新部署后生产地址核验。
- 构建期 GitHub 卡片真实联网不强制断言（共享 best-effort），由 checker 注入数据验证静态 / 降级与本地化，并有总等待预算；与 0.6.1 一致。

## 8. 对抗式独立复审

首轮独立对抗式复审（只读，审查主题仓库、示例站、主仓工作区与生产站点）：**FAIL —— 0 High / 1 Medium / 5 Low**。所有问题均已在提交 `b024bf7` / `0de5a51` 与主仓文档中修复并验证：

| 级别 | 发现 | 修复与验证 |
|---|---|---|
| Medium | 主题仓 CI 矩阵与安装分支只有 fuwari / cactus / sphere / template，未验证 Gyoza（Firefly 也漏） | `.github/workflows/ci.yml` 矩阵新增 `firefly`、`gyoza`（Node 22），安装分支并入 `fuwari\|cactus\|firefly\|gyoza`；两主题 `pnpm install --frozen-lockfile` 通过；推送后 `Theme Contract CI` run `50450836047` 六个矩阵任务全部 success |
| Low | Gyoza starter `src/data/site.json#themeColorHue = 160` 与 manifest 默认 350 / 文档矛盾 | starter 改为 `350`，与 `.site.json` 默认值、README 与示例站一致；`pnpm check:theme gyoza` 全部 PASS |
| Low | 死资源 / 残留引用：`public/fonts/iconfont.woff2` 重复、`public/favicon.svg` 未用、`shiki.css` 不再生效、归档年份仍写 `Atkinson` 字体 | 删除 `public/fonts/`、`public/favicon.svg`、`src/styles/shiki.css` 及其 import，清除 Base 未用 searchRecords，归档年份改 `font-family: inherit`；同步示例站 `0de5a51`，生产两死路径 404；README / 验收文档删除 shiki 与手绘签名描述 |
| Low | 文章卡片与文章详情本地封面缺少真实 `width` / `height` | `PostCard.astro` 与 `posts/[...slug].astro` 使用共享 `readImageSize` 输出本地封面真实尺寸；生产验证卡片与详情均为 `1536 × 1024`，`naturalWidth=1536` |
| Low | 移动抽屉打开聚焦到不可见遮罩链接；`role="dialog"` 无焦点陷阱 / 背景 inert | 遮罩加 `tabindex="-1"`；打开时聚焦 `#gy-menu-close`；`body > header / main / footer / .skip-link` 设 `inert`；Tab / Shift+Tab 在抽屉内循环，关闭恢复焦点并解除 inert；生产浏览器验证通过 |
| Low | 文档不准确：主题墙写成 2+3、PLAN 称 readingTime 仅登记、AGENTS 搜索列表漏 Gyoza、docs/README 0.6.2 顺序在 0.6.1 前、shiki 残留 | 全部修正：3+2 居中、`readingTime` 显示在卡片与详情并作为额外能力、AGENTS 搜索条目补 Gyoza `/search/` 入口、docs/README 按 0.6.1 → 0.6.2 排序、验收文档同步 shiki 删除与实际 17 hints |

复审确认通过项（首轮）：主题契约核心与共享地板真实生效（`themeColor` 可见主色 / `readingTime` 真实显示 / 小笺 365 热力图 / 纯归档 / 项目本地化时段 / 22 条搜索记录且排除小笺 / 分享 canonical 与语言标签）；无上游评论 / 排他模块或远程请求依赖；`target=_blank` 均有安全 `rel`；生产 144 个内部 `href/src` 全 200；六套示例内容树一致；主仓 MCP 哈希 / 版本 / SW / changelog / landing 五卡布局与文案正确。

**闭环复核（独立只读 subagent）：PASS。** 逐项核对 CI 矩阵与 run `50450836047`、starter 350、死资源删除与生产 404、文章卡片 / 详情真实封面尺寸、生产移动抽屉焦点陷阱与 `inert`、文档同步；确认 1 Medium + 5 Low 全部关闭，无剩余 High / Medium / Low 阻塞项。复审记录保留：首轮 FAIL → 修复并推送 → 闭环 PASS。

## 9. 结论

**0.6.2 已交付。** Gyoza 主题按 Colophon 0.6.2 契约落地并通过独立复审；六套示例站（新增 `colophon-gyoza`）同内容可访问；落地页主题墙、文档、版本、changelog 与 MCP standalone（SHA-256 `fbe76bbcd015039d56ca14c5e7e7b9aee22eb642f663bf24ad34b7a8d73c023a`）已同步；生产浏览器 + MCP 双渠道验收与生产 HTTP 602/0 通过；主仓推送并创建 `v0.6.2` tag 与 GitHub Release。下一版：0.6.3 Whono。
