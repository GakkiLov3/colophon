# Colophon 0.6.1 验收记录 — Firefly 旗舰主题与共享搜索 / 分享 / GitHub 卡片地板

日期：2026-12-19

## 1. 交付摘要

0.6.1 新增功能旗舰主题 **Firefly**（id `firefly`），保留 Fuwari 作为轻量经典款并行可选；同时把 **站内搜索**、**分享 / 复制链接 / 本地二维码**、**GitHub 卡片构建期 best-effort 增强** 落成所有主题与模板共享的地板能力。五套示例站改为同一人物（林小满 / 半满）的同一份内容，仅主题不同：

| 示例站 | 主题 | 说明 |
|---|---|---|
| <https://gakkilov3.github.io/colophon-firefly/> | Firefly | 新增主题示例站 |
| <https://gakkilov3.github.io/colophon-fuwari/> | Fuwari | 主题固定示例站 |
| <https://gakkilov3.github.io/colophon-demo/> | Fuwari | 真实发布验收站，内容与其余四站一致 |
| <https://gakkilov3.github.io/colophon-cactus/> | Astro Cactus | 回归共享地板 |
| <https://gakkilov3.github.io/colophon-sphere/> | Astro Sphere | 回归共享地板 |

主应用落地页更新为四套完整主题（Fuwari、Firefly、Astro Sphere、Astro Cactus），增加 Firefly 主题卡与明暗静态截图；工作台 / MCP 版本与更新日志同步为 `0.6.1`。

## 2. 关键实现与约定

- 搜索：`_shared/search.ts`、`search-client.ts`、`Search.astro`。统一嵌入式索引，只索引文章 + 作品，按当前语言取译文并回退主语言，不含小笺 / 草稿 / 重复译文；结果带 base 与语言前缀；键盘 / 清空 / Escape / 外部点击 / 无结果与 ARIA 本地化。
- 分享：`_shared/share.ts`、`share-client.ts`、`Share.astro`，内置 MIT `qrcode.js`（本地生成 SVG，无第三方二维码请求）；文章与作品详情复制当前语言绝对 canonical URL、支持 `navigator.share`（可用时），小笺不提供分享按钮。
- GitHub 卡片：`_shared/github-cards.mjs` 在 `_shared/build-multilingual.mjs` 构建前扫描内容中的 `::github{repo=...}`，最多 50 个、4 并发；单次超时默认 2000ms（`COLOPHON_GITHUB_CARDS_TIMEOUT_MS` 可调），整体等待预算默认 4000ms（`COLOPHON_GITHUB_CARDS_TOTAL_TIMEOUT_MS` 可调），失败 / 超时 / 限流保留旧缓存或运行时降级，等待有上限且不阻断构建；命中时静态渲染 `data-github-source="build"`，否则保留 `data-github-source="runtime"` 降级卡片。checker 注入确定性 fixture 验证静态状态、运行时降级与 zh_CN / en（以及声明时的 ko）本地化加载文案。
- 四套旧主题与模板的 `.site.json#capabilities.provides` 均声明 `search`、`share`、`github.cards`；共享文件由 `scripts/sync-kit.mjs` 同步，`pnpm sync:kit:check` 逐字节检查通过（5 个主题 / 模板各 29 个共享文件）。Fuwari / Cactus / Template 在 `/notes/` 路由不再输出 `SearchBox` 索引或主搜索结果，Firefly 顶栏仅链接到 `/search/`；五站小笺页面均无搜索索引与分享根。
- Firefly 适配要点：`.site.json` 声明 `themeColorHue`、`postsPerPage`、`features.rss`、`features.katex` 与 `banner.src` / `banner.position`（`requires: banner`，`capabilities.provides` 含 `banner`）；checker 的 Banner fixture 同时接受 Fuwari 的 `#banner-wrapper` / `#banner` 与 Firefly 的 `#wallpaper-wrapper` / `#banner-images-container`。保留上游 Banner、Profile / 统计 / 日历 / 标签 / 目录、字数统计 / 阅读时间、项目列表搜索筛选、明暗与阅读设置；替换为 Colophon 固定内容目录、作品 Markdown 详情、`/projects/` 列表按升序 `order` 并输出本地化 `start/end` 时段（`data-project-period`，无 `start` 不显示日期，不再保留无数据来源的状态按钮）、纯归档、小笺 365 天热力图与时间线、逐条译文与 About 译文、双语外壳、共享 Markdown / 搜索 / 分享 / GitHub 卡片、内容卡片与页脚 `Powered by Colophon`。日历组件由构建期内置静态端点 `/api/allPostMeta.json`（按语言选择译文、排除草稿、本地生成，无第三方请求）供数。删除上游评论、留言板、友链、动态、独立相册、赞助、番剧 / 游戏 / 书单 / 影视追踪、Live2D / Spine、分类 / 系列、加密文章、音乐播放器及其配置 / 类型 / 组件（含 `BackToComment`、`commentConfig`、Meting URL、上游追踪配置与 `dist-test/` 构建目录），仅输入输出与适配所需依赖；移除上游在线构建脚本（Pagefind / LQIP / GitHub / VNDB / 字体子集），仅走共享多语言构建与 GitHub 卡片 best-effort；Banner 标题 / 副标题 / 社交按钮由 `profile.json` 驱动；所有界面 ARIA / 图片替代文本 / 导航菜单标签按 zh_CN / en 本地化，所有外链 `target="_blank"` 均带 `rel="noopener noreferrer"` 并由 checker 全站扫描。

## 3. 主题与仓库产物

| 仓库 | 提交 / 动作 | 证据 |
|---|---|---|
| `GakkiLov3/colophon-themes` | `97be3df`（共享地板 + Firefly 首次接入）、`a525819`、`400f4b8`、`c00acaa`、`cb6f267`（Banner 选项与 checker 支持）、**`7a9cf69`（关闭首两轮复审 High / Medium / Low）→ `211cc94`（闭环最终复核四项：checker 日历端点断言实际生效、PostMeta 分类 ARIA 本地化、清除剩余 music / Spine / Pagefind 全局声明与 analytics 配置及死 Navbar 处理器、文档同步）** | `pnpm sync:kit:check`、`pnpm check:theme all` 5 主题 / 模板全部 PASS；Firefly `pnpm check` 0 errors / 0 warnings / 43 hints |
| `GakkiLov3/colophon-theme-template` | `2c76d6e` → **`7a9ee91`**（同步 notes 搜索隔离、GitHub 卡片总时限与共享层） | 与 `colophon-themes/themes/template` 全目录 diff 为空 |
| `GakkiLov3/colophon-firefly` | `575581b` → `c809d30` → `b8b5600` → `9416cbb` → `26012e1` → `48c81a7` → `c61b589` → **`bb57d21`（最终清理与分类 ARIA 修复）** | 最新 Actions run `50447196999` success；Pages <https://gakkilov3.github.io/colophon-firefly/> HTTP 200 |
| 其他四套示例站 | 共享地板同步与复审修复：`colophon-demo@bfed13a`、`colophon-fuwari@7af8dbb`、`colophon-cactus@0d22e1e`、`colophon-sphere@7a2417f` | Actions run `50446057962` / `50446062980` / `50446067432` / `50446071905` 全部 success |

主题注册 `themes.json` 现包含 `fuwari`、`sphere`、`cactus`、`firefly`（4 个用户可选主题；`template` 不在列表内）。`previews/firefly.png` 与落地页 `theme-firefly-{light,dark}.png` 已生成并被引用。主仓上线预览 `https://c3f15d2e.colophonapp.pages.dev` → 生产 <https://colophonapp.pages.dev>（落地页文案已改为四套完整主题）；Service Worker 构建缓存 `colophon-shell-f240104577a0`，入口 `assets/app-LrihOGJf.js`。
## 4. 本地自动化门禁

| 门禁 | 命令 | 结果 |
|---|---|---|
| Core typecheck / test / strict unused | `pnpm --filter @colophon/core typecheck`、`test`、`tsc --noEmit --noUnusedLocals --noUnusedParameters` | 24 files / 288 tests passed；strict 通过 |
| MCP typecheck / test / strict unused / build | `pnpm --filter @colophon/mcp typecheck`、`test`、strict、`build` | 4 files / 70 tests passed；strict 与 build 通过；版本 `0.6.1`，16 tools |
| Web typecheck / test / strict unused / build | `pnpm --filter @colophon/web typecheck`、`test`、strict、`build` | 100 tests passed；strict 通过；build 通过；`node --check web/dist/app/sw.js` 通过 |
| 主题契约全量 | `cd colophon-themes && pnpm sync:kit:check && pnpm check:theme all` | 5 个主题 / 模板各 29 个共享文件一致；`cactus`、`firefly`、`fuwari`、`sphere`、`template` 各自 root、`/demo/`、KaTeX-disabled、empty-state 全部 PASS；checker 已覆盖精确语言标签、草稿排除、非默认语言 GitHub 降级文案、`/projects/` 本地化时段、小笺页无搜索索引 / 分享根、全站 `_blank` rel 审计、本地日历端点与 ARIA 泄漏扫描 |
| Firefly 静态类型检查 | `cd themes/firefly && pnpm check` | `Result (166 files): 0 errors, 0 warnings, 43 hints`（exit 0） |
| 独立模板同步 | `diff -rq`（排除 .git/.github/node_modules/dist/.astro/.build） | 与 `themes/template` 无差异 |
| 落地页 | `cd web && pnpm build`；`copy-lint dist/index.html --kind software` | build 通过；copy-lint `0 FAIL`（9 WARN）；layout raw check 仍为既有 Atelier 基线（既有 waivers，不新增豁免） |
| MCP standalone 哈希 | `shasum -a 256` | `mcp/dist/colophon-mcp.mjs` = `web/public/mcp/colophon-mcp.mjs` = `web/dist/mcp/colophon-mcp.mjs` = `~/.config/colophon-mcp/server.mjs` = 生产 `/mcp/colophon-mcp.mjs` = `e4408fc0d653569acd24aaa0245fc39c37e9b48ab380379115ed7b02a5f1207d`；`--version` 输出 `0.6.1`；`mcp/src/server.ts` 英文 instructions 与 `set_theme` 示例已同步 0.6.1 / firefly；已 `magpie library sync` |

## 5. 真实生产浏览器验收（渠道一：ego-browser，生产站点）

### 5.1 Firefly 生产站

环境：ego-browser 真实 Chromium 页面，CDP `Network.setCacheDisabled`，1440×900；`localStorage["colophon-lang"]="zh_CN"` 固定中文壳；另测英文壳。

- 首页：标题 / h1 `林小满`；Banner 高度 585px；头像可见；破图 0；横向溢出 0；`Powered by Colophon` 存在；Banner 标题 / 副标题 / 联系按钮为 `林小满`、`半满 · 设计、代码，和一些没想好的事。`、Email（来自 `profile.json`），无 CuteLeaf / `Lovely firefly` 等上游默认文案。
- 语言：默认访问 `/` 在 `navigator.languages=en` 环境按契约重定向到 `/en/`（`<html lang="en">`，第一篇文章标题为英文译文）；显式 `colophon-lang=zh_CN` 停留中文首页；英文导航全部带 `/colophon-firefly/en/` 前缀；文章详情语言切换只改前缀；`canonical` 正确。
- 搜索：中文 `/search/` 输入 `台灯` → 5 条结果、状态「5 条结果」、首条 `/colophon-firefly/posts/graduation-project-fourth-version/`；无匹配查询 → 「没有找到匹配的内容。」/ 0 条；英文 `/en/search/` 搜索 `lamp` → 8 条结果、状态 `8 results`、结果链接带 `/en/` 前缀。嵌入式索引 22 条（17 posts + 5 projects），`hasNotes=false`，全部 URL 带 `/colophon-firefly/`。
- 分享：中文文章详情 `/posts/graduation-project-fourth-version/` 有 1 个共享分享根；`data-share-url` 与 canonical 均为 `https://gakkilov3.github.io/colophon-firefly/posts/graduation-project-fourth-version/`；点击分享后弹层可见、未隐藏，本地生成 SVG 二维码（`viewBox="0 0 166 166"`、含 `<rect>` 与 `<path>`），链接输入框为当前 URL，按钮「复制链接 / 系统分享」本地化；弹层打开时焦点进入面板、`aria-expanded="true"`，按 Escape 后关闭、`aria-expanded="false"` 且焦点返回触发按钮；英文壳点击复制后状态显示 `Link copied`，英文壳文章 / 作品详情 URL 都带 `/en/`。
- 作品详情 `/projects/repairable-everyday-objects/`：h1 唯一、正文渲染、分享 URL 为 `.../projects/repairable-everyday-objects/`，页脚署名存在。
- 小笺 `/notes/`（中 / 英壳）：365 个 `data-notes-heatmap-cell`，热力图存在，h1 唯一，页脚署名存在，破图 0。
- 导航 / 布局：英文导航 `Home / Posts / Projects / Notes / Archive / About` 均指向 `/colophon-firefly/en/...`；搜索图标指向 `/colophon-firefly/en/search/`；内容卡片 `Posts 17 / Projects 5 / Notes 35`；页面无横向溢出；`imgsBroken=0`。
- 生产站深色模式（`localStorage.theme=dark`，中文壳）：`<html class="dark" data-theme="dark" lang="zh-CN">`，卡片背景 `oklch(0.23 0.015 0)`，Banner 585px，破图 0，无横向溢出，页脚署名存在。生产站 390×844 移动视口：`scrollWidth=clientWidth=390`，移动导航按钮可见，h1 为 `林小满`，语言 `zh-CN`（截图见下）。

### 5.2 四套已有示例站生产回归

用同一 ego-browser 会话访问四个生产站（中文 shell）：

| 站点 | 搜索（`台灯`） | 首页 / 文章 / 作品 / 小笺 | 分享弹层 |
|---|---|---|---|
| `colophon-demo` | 5 条结果；索引 22 条，无小笺；首条 `/colophon-demo/posts/...` | h1 唯一、credit、破图 0、无横向溢出；小笺 365 格 | 文章 / 作品分享 URL 正确；弹层可见，二维码 SVG 1 个，链接为当前 canonical |
| `colophon-fuwari` | 同上（`/colophon-fuwari/` 前缀） | 同上 | 同上 |
| `colophon-cactus` | 同上（`/colophon-cactus/` 前缀） | 同上 | 同上 |
| `colophon-sphere` | 进入 `/search/` 输入，5 条结果；索引 22 条无小笺 | 同上（首页无顶栏搜索入口，保留 `/search/` 页面入口） | 同上（`/colophon-sphere/` 前缀） |

### 5.3 主应用与落地页生产验证

- <https://colophonapp.pages.dev/?v=061#themes>：4 张主题卡为 Fuwari、Firefly、Astro Sphere、Astro Cactus；Firefly 卡片链接 `https://gakkilov3.github.io/colophon-firefly/`，明 / 暗两张 `theme-firefly-{light,dark}.png` 均 `naturalWidth=1440` 加载成功；页面包含「四套完整主题」文案，无横向溢出。
- 生产 `/changelog.json` 首条 `{id:"0.6.1", publishedAt:"2026-12-19T04:20:00Z"}`，中文标题「Firefly 加入：功能旗舰主题与共享搜索 / 分享地板」。
- 生产 `/mcp/colophon-mcp.mjs` HTTP 200、645,975 bytes、SHA-256 与本地 / 发布构建一致、`--version` 输出 `0.6.1`。

### 5.4 复审修复后的真实生产回归

2026-12-19 重新部署后，用 ego-browser 在 1440×900、禁用缓存的真实 Chromium 页面复核（并重新运行生产 HTTP 脚本）：

- Firefly 首页（中文壳）：Banner `data-wallpaper-mode="banner"`，页脚 `data-colophon-credit` 存在，破图 0，无横向溢出；侧栏日历自动请求 `https://gakkilov3.github.io/colophon-firefly/api/allPostMeta.json` 返回 **200**，`#current-month-display` 显示 `2026年12月`，月历热力图 48 格正常渲染，无失败请求；中文页面 `aria-label` / `title` / `alt` 不再命中硬编码英文 UI 泄漏列表。
- Firefly 英文壳 `/en/`：`<html lang="en">`，移动导航抽屉 `aria-label="Navigation menu"`、关闭按钮 `aria-label="Close menu"`，所有 `aria-label` 无纯中文 UI 残留；日历数据请求同样 200。
- Firefly `/projects/`：5 张卡片输出本地化 `data-project-period`（如 `2026.09 — 至今`、`2026.07 — 2026.07`、`2026.10 — 至今`），无 `20xx-xx-01` 原始日期，无 `button[data-status]` 死筛选；保留的搜索筛选输入无匹配词时 5 → 0 张、空态出现，清空后 5 张恢复。`/en/projects/` 输出 `Sep 2026 — Present` 等英文时段且无状态按钮。
- Firefly 文章详情分享：点击分享后 `aria-expanded="true"`、面板显示、本地 SVG 二维码生成、焦点进入面板；真实键盘 Escape 后 `aria-expanded="false"`、面板隐藏且焦点回到触发按钮；中文按钮为「分享 / 复制链接」。
- 五站小笺页面（Firefly 与四套旧主题，中 / 英壳）：`data-notes-heatmap-cell` ≥ 365，`data-colophon-search-index` = 0、`data-colophon-search-results` = 0、`data-colophon-share` = 0。
- 旧四站 Notes 页面同样不再输出搜索索引；Firefly 自定义 404 页与其余页面均保留页脚署名与唯一 h1。

### 5.5 截图证据

- [Firefly 中文首页](./acceptance-0.6.1/firefly-home.png)
- [Firefly 文章分享弹层（含本地二维码）](./acceptance-0.6.1/firefly-share.png)
- [Firefly 小笺热力图（英文壳）](./acceptance-0.6.1/firefly-notes.png)
- [Firefly 深色首页](./acceptance-0.6.1/firefly-home-dark.png)
- [Firefly 移动视口 390px](./acceptance-0.6.1/firefly-mobile.png)
- [Firefly 作品列表（本地化时段，无死状态筛选）](./acceptance-0.6.1/firefly-projects.png)
- [落地页四套主题卡](./acceptance-0.6.1/landing-themes.png)

## 6. 真实生产 MCP 验收（渠道二：Colophon MCP 生产单文件）

通过 `@modelcontextprotocol/sdk` stdio 客户端连接从生产下载的 `/mcp/colophon-mcp.mjs`（`GITHUB_TOKEN` 来自本机 `gh auth token`，未打印 / 未写入文件）：

- `initialize`：`serverVersion=0.6.1`。
- `tools/list`：16 个工具，名称与 0.6.0 完全一致：`list_templates`、`create_site`、`get_site`、`preview_changes`、`upsert_project`、`upsert_note`、`upload_image`、`delete_content`、`upsert_post`、`update_profile`、`update_options`、`set_theme`、`validate`、`publish`、`get_status`、`discard_changes`。
- `list_templates`：4 个可选项 `fuwari / sphere / cactus / firefly`；Firefly `demo=https://gakkilov3.github.io/colophon-firefly/`、`languages=["zh_CN","en"]`、`capabilities.provides` 含 `search`、`share`、`github.cards`、`notes`、`projects.detail`、`katex`、`wordCount`、`readingTime`、`toc`、`themeColor`、`banner` 等；`options` 含 `banner.src`、`banner.position` 等 6 项。
- `validate`（`site: GakkiLov3/colophon-firefly`）：`isError=false`、`ok=true`、`issues=0`（Banner 等站点设置通过白名单校验）。
- `get_site`（`include_content:false`）：
  - `GakkiLov3/colophon-firefly`：`isError=false`，主题 `firefly`，`profile.name=林小满`，`posts=17 / projects=5 / notes=35`，`error=null`。
  - 五套示例站逐一读取均成功且计数完全一致：`colophon-firefly`（firefly）、`colophon-demo`（fuwari）、`colophon-fuwari`（fuwari）、`colophon-cactus`（cactus）、`colophon-sphere`（sphere），全部 `17 / 5 / 35`，无错误。
- 复审修复后重新下载生产 `/mcp/colophon-mcp.mjs` 校验：SHA-256 `e4408fc0d653569acd24aaa0245fc39c37e9b48ab380379115ed7b02a5f1207d`（与本地构建一致），`serverVersion=0.6.1`，16 个工具；英文 instructions 已为 `Current version: 0.6.1 Agent contract (MCP).`，`set_theme` 输入描述含 `fuwari、firefly、cactus、sphere`；`list_templates` 返回 `fuwari / sphere / cactus / firefly`，Firefly 能力含 `search / share / github.cards / notes / projects.detail / wordCount`；`validate colophon-firefly` ok=true / issues=0；五套示例站 `get_site` 均成功（17 / 5 / 35）。
- 本版不改 MCP 工具面 / 暂存与确认协议；已有 70 个 MCP 单测（含 `confirm: true` 正负向、冲突保留、拒绝越权写入等）全部通过。生产侧按 AGENTS §5.1 做只读回归，写路径不用于生产演示站。
- 双渠道说明：搜索 / 分享 / 二维码 / 主题视觉属于浏览器呈现，在真实生产浏览器完整验证；MCP 侧验证主题发现、能力声明与站点数据读取，契约数据（`search/share/github.cards` 能力与主题路由 / 语言）一致。

## 7. 生产 HTTP 全量检查

对五个示例站运行只读 Node 脚本 `docs/acceptance-0.6.1/verify-live.mjs`（`NODE_USE_ENV_PROXY=1 with-proxy node docs/acceptance-0.6.1/verify-live.mjs`，共 490 项断言，**490 passed / 0 failed**）：

- 每站 16 条必检路由（`/`、中英文文章详情、中英文作品详情、`projects/` 与 `en/projects/`、`notes/`、`en/notes/`、`archive/`、`tags/`、`about/`、`en/`、`rss.xml`、`robots.txt`、`sitemap-index.xml`）均为 HTTP 200；所有文本页面含 `data-colophon-credit` 且 `h1` 唯一；不存在的路径返回 HTTP 404；Firefly 自定义 404 页面标题 `404 | 林小满`、`h1` 唯一且页脚署名存在。
- 中 / 英文文章与作品详情页各恰好 1 个分享根，`data-share-url`、分享输入框与 `data-share-config.url` 等于该路由当前语言绝对 canonical URL；分享配置含当前语言的 `share` / `copyLink` 精确本地化文案（zh「分享 / 复制链接」、en「Share / Copy link」）；首页、列表、归档、标签、关于与小笺页不输出分享根。
- 小笺页（zh + en）均含 ≥365 个热力图格，不含 `data-colophon-search-index`、`data-colophon-search-results` 与分享根。
- 站内搜索（zh + en）：索引 22 条（17 篇文章 + 5 个作品），仅 `post` / `project`，无小笺 URL；zh 记录 URL 带 `/<repo>/` base 且不带 `/en/`，en 记录全部带 `/<repo>/en/`；英文搜索入口来自 `/en/search/` 或英文页头共享索引，文案精确匹配英文标签；无小笺内容混入。
- Firefly `/projects/` 与 `/en/projects/`：5 张项目卡片输出 `data-project-period`，zh 含「至今」、en 含 `Present`，时段值不是裸日期，且无 `data-status` 死筛选按钮；`/api/allPostMeta.json` 与 `/en/api/allPostMeta.json` 均 200、合法 JSON、17 篇文章元数据且日期可解析；首页输出壁纸模式且无上游默认文案 / 旧署名。
- 五站首页均包含人物 `林小满`；Firefly 404 与首页 footer credit 存在。
## 8. 对抗式独立复审

本轮做了两轮独立只读对抗式复审（Quick adversarial audit + full Adversarial review v0.6.1），两轮初审均为 **FAIL**，发现并全部关闭以下问题：

- **High**：Firefly 主题仓库误跟踪 22MB `dist-test/` 构建产物，会随主题复制进入用户仓；已从主题 git 删除并忽略，同时在 `core/src/themes.ts` 的复制排除清单加入 `dist-test/` 与 `.build/` 防御。
- **Medium / 功能正确性**：Firefly `/projects/` 原本输出 `1970-01-01` / 月初日期且缺少本地化 `start/end` 时段；已改为共享 `formatProjectPeriod()` + `data-project-period`，移除 Colophon schema 不支持的虚假状态筛选按钮，保留并实测项目搜索筛选。
- **Medium / 运行错误**：Firefly 侧栏日历请求不存在的 `/api/allPostMeta.json`（每页 404）；已新增构建期静态端点（按语言、排草稿、本地 JSON），生产请求 200 且日历正常渲染，checker 加入端点存在性与内容断言。
- **Medium / 可访问性与安全**：英文壳残留中文导航 ARIA、中文壳残留英文按钮 / 标签 / 背景图 / TOC ARIA；已本地化全部可达组件，checker 加入模板泄漏扫描；Firefly 上多个 `target="_blank"` 缺少 `rel="noopener noreferrer"`；已全部修复并在 checker 对全部生成 HTML 做全局审计。
- **Medium / 排除模块与配置卫生**：`BackToComment`、`commentConfig` / Twikoo / Waline 统计分支、上游评论 / 友链 / 相册 / 赞助 / 看板娘 / 动态 / 音乐播放器配置与类型、追踪 ID 与 `navBarSearchConfig` Pagefind 方法等残留已删除或清理，Firefly `AGENTS.md` / `src/config/README.md` / `src/components/README.md` 重写为适配后的真实工作流；构建后 `astro check` 0 errors / 0 warnings。
- **Medium / 构建时延**：GitHub 卡片抓取原为最多 50 个仓库串行 × 2000ms，最坏可拖慢构建约 100 秒；已改为 4 并发 + 默认 4000ms 总预算（环境变量可调、失败保留缓存 / 降级、绝不阻断构建），并更新 `THEMES.md` 与 `AGENTS.md §8` 的文档说明。
- **Medium–Low / checker 盲区**：补齐草稿 fixture 搜索排除、搜索 / 分享精确分语言标签、非默认语言 GitHub 卡片降级文案、项目列表本地化时段、非详情页无分享根、小笺页无搜索索引 / 结果、本地日历端点 JSON、全站 `_blank` rel 与 ARIA 泄漏扫描；并修正 Fuwari / Cactus / Template 在 `/notes/` 仍渲染 `SearchBox` 的问题（`sync:kit:check` + `check:theme all` 全部通过）。
- **最终闭环复核追加四项**：初版 `usesAllPostMeta` 标志漏置 true 导致日历端点 checker 断言成为死代码，已实际置位并在 Firefly 构建上验证；`PostMeta.astro` 分类链接的硬编码英文 `aria-label` 已改为 zh / en 本地化；`global.d.ts` 残留的 Spine / Pagefind / music 类型、`analyticsConfig.ts` 配置 / 类型及导出、Navbar 死 music 处理器已删除，`src/config/README.md` 与 `PLAN.md`「四套现有主题」措辞已修正；`pnpm check:theme firefly` 166 files 0 errors / 0 warnings、最终生产 `verify-live.mjs` 490 passed / 0 failed。
- **Low**：Firefly 首页分页 `rel=prev/next` 补齐；MCP 英文 instructions 中 0.6.0 与 `set_theme` 示例缺 firefly 同步到 0.6.1；落地页工作流文案「三套主题」改四套；验收文档与脚本已对齐（脚本覆盖 490 项真实断言，无占位）；Firefly 上游旧文档 / 配置残留清理。

复审后修复提交与验证：主题 `7a9cf69` → `211cc94`、模板 `7a9ee91`、五套示例站最新提交（Firefly `bb57d21`）均已推送并通过 Actions（Firefly 最新 run `50447196999` success）；主仓重新构建 / 部署；`pnpm sync:kit:check && pnpm check:theme all` 全部 PASS、Firefly `pnpm check` 0 errors/0 warnings、Core 288 / MCP 70 / Web 100 tests 通过、生产 `verify-live.mjs` 490 passed / 0 failed、真实 ego-browser 复核关键交互、生产 MCP 哈希与只读回归一致。

### 复审结论：PASS

最终只读闭环复核（subagent 独立审查，针对主题仓 `211cc94`、示例站 `bb57d21` 及主仓工作区）确认此前四项残余全部关闭并返回 **PASS**：`usesAllPostMeta` 标志实际置位、日历端点存在性 / JSON / 已发布 fixture 纳入与草稿排除断言生效；`PostMeta.astro` 分类链接 `aria-label` 按 zh_CN / en 本地化；`global.d.ts` 的 Spine / Pagefind / music 类型、`analyticsConfig` 配置 / 类型及导出、Navbar 死 music 处理器已删除且配置 README 仅将 `musicConfig` 列为已删除；`PLAN.md:420` 已为「四套现有主题」，验收文档与当前状态一致。复审后的最终门禁：`pnpm sync:kit:check` 五包各 29 文件一致，`pnpm check:theme all` 五主题 / 模板全部 PASS（`firefly` 含 root、`/demo/`、KaTeX-disabled、empty-state），Firefly `pnpm check` `Result (166 files): 0 errors, 0 warnings, 43 hints`，`verify-live.mjs` **490 passed / 0 failed**（Firefly 站点部署 `bb57d21` / Actions run `50447196999` success 后重跑）。

## 9. 已知边界

- 本版实现范围是 0.6.1 的 Firefly 与共享地板；Gyoza / Whono / Constructa / Starfolio / Misthaven / Zaggonaut / Multiterm 以及主题能力清单仍按 PLAN §3.2 在 0.6.2–0.6.9 逐个推进。
- GitHub 卡片的构建期真实联网获取未在生产示例站强制断言（best-effort，依赖 GitHub API 可达性、限流与总等待预算）；已通过 checker 注入确定性数据验证静态渲染、失败回落与本地化，并额外用 50 个假仓库验证默认总预算界定时延；构建流程在无数据 / 请求失败时不阻断。
- 浏览器矩阵沿用 0.6.0 的如实边界：本机 macOS Chromium（ego-browser）实测；Windows / Edge / Safari 本体与 Firefox 未在本轮新增实机验证。
- GitHub Pages 对 HTML / JS 有约 10 分钟 CDN 缓存；部署后用无缓存 / 缓存破坏参数核验，截图与断言均来自已部署生产地址。

## 10. 结论

**0.6.1 已交付并通过验收。** 本版新增 Firefly 功能旗舰主题（Fuwari 保留并行），将站内搜索、文章 / 作品分享（复制链接 + 本地 SVG 二维码）与 GitHub 卡片构建期 best-effort 增强落为共享主题地板，五套示例站（`colophon-demo`、`colophon-fuwari`、`colophon-firefly`、`colophon-cactus`、`colophon-sphere`）与独立模板仓同步；共享 29 个文件逐字节一致，所有主题 checker、主仓 Core / MCP / Web 门禁、生产 Web / MCP 双渠道与五站 HTTP 490 项断言通过，两轮对抗式复审及最终闭环只读复核的全部 High / Medium / Low 发现均已关闭并留下提交证据（主题 `7a9cf69` → `211cc94`、模板 `7a9ee91`、Firefly 示例站 `bb57d21`、主仓随本验收文档提交并打 `v0.6.1` tag）。后续 0.6.2 Gyoza 至 0.6.9 主题能力目录 / Landing-App 功能页按 `PLAN.md §3.2` 继续。
