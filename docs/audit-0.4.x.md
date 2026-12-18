# Colophon 0.4.x 对抗式审计与版本修补记录

> 文档状态：历史记录（对应版本快照）；当前定位与有效规则以 [AGENTS.md](../AGENTS.md)、[PLAN.md](../PLAN.md) 为准，文档索引见 [docs/README.md](./README.md)。

> 审计日期：2026-12-17。六个并行只读审计覆盖 Core/安全并发、Web 工作台与落地页、主题共享 kit/四主题/checker、全部产出站与演示站、红队复现、文件精简与文档仓库卫生。审计期间未修改运行中的仓库；所有复现探针都在 `/tmp` 副本执行。

## 1. 审计来源

| 报告 | 范围 | 结论摘要 |
|---|---|---|
| `01-core-security.md` | Core、数据与安全、并发、上游契约 | FAIL：High 3 / Medium 8 / Low 5 |
| `02-web-ui.md` | Web 工作台、落地页、Web Interface Guidelines | FAIL：High 1 / Medium 10 / Low 9 |
| `03-themes.md` | `_shared`、四主题、checker、主题契约、WIG | FAIL：High 2 / Medium 10 / Low 7 |
| `04-generated-blogs.md` | 真实产出站、演示站、全站 SEO/可访问性/性能 | FAIL：High 4 / Medium 8 / Low 6 |
| `05-redteam.md` | 只读红队复现、边界与测试盲区 | FAIL：Medium 3 / Low 4（含测试盲区） |
| `06-streamline-docs.md` | 文件精简、文档/仓库卫生、依赖/构建产物 | 量化盘点与清理候选 |

审计报告原文保留在 `/tmp/colophon-audit/`（临时复现产物不计入仓库）。本文件合并去重后的实施顺序按“安全与数据完整性 → 主题可用性与契约 → 工作台可访问性/本地化 → 精简与文档卫生”。

## 2. 版本编排与提交

### 0.4.1 — 安全、数据完整性与发布可靠性
- App commit：`58a4b81`（叠加 `e6bf41c` 基线），主题仓 commit：`822f372`；独立初审 FAIL 7 项，修复后独立复审 **PASS**（`/tmp/colophon-audit/audit-041-review.md`）。
- Core：统一 URL 白名单（资源/http(s)/导航+mailto/拒绝反斜杠与协议相对）、严格日历日期、manifest 解析与字段类型校验、选项 min/max/step、identity/menu 清空校验、语言归一化（applyTheme/updateOptions/rollback）、上传拒绝 SVG + MIME/魔数/5MB + 并发安全重试、`createSite` 预检在 `/generate` 前、GitHub 客户端禁止向第三方 origin 发 token、活动分页 exact-500 探测、回退跨主题 id 拒绝与删除全部小笺输入确认词。
- Web：未保存路由守卫（前进/后退/侧栏/程序导航/浏览器取消恢复）、可测发布轮询 helper（超时/连续失败/取消，不再把已提交误报失败）、Site payload 显式发送 identity/menu、boot 仅在永久错误忘记站点/仅 401/403 清 token、退出登录清活动缓存、History 日期 locale 与小笺删除警告。
- 主题/checker：共享 URL/base 幂等/sitemap root/404 仅匹配 shell 根、四主题 schema 过滤不安全 cover/link/ogImage、checker 临时副本+锁与 fixture 冲突保护+目标存在性断言+恶意 URL 回归 fixture。
- 自动验证：Core `typecheck` + **16 files / 221 tests**；Web `typecheck` + **48 tests** + `vite build`；`pnpm sync:kit:check` 4 主题 × 16 文件；`node scripts/check-theme.mjs all` 四主题 PASS。

### 0.4.2 — 主题可用性、可访问性与本地化
- 主题仓 commit：`f004a30`；独立对抗式审计首轮 **FAIL**：唯一阻断项为 Fuwari 移动端主题切换因面板 `hidden lg:block` 失效（`LightDarkSwitch.svelte`）；另有 Sphere 空 about 回退、Fuwari color-scheme/地标 `rel`/ko aria 等低风险项。修复与 0.4.4 清理合并于主题仓 `dec1f2f`，独立复审 **PASS**（`audit-042-review.md` 已更新）；仅剩 README 相对路径/BASE_PATH 两处文档小问题，已在 `af956c2` 修正。重新通过 checker all、astro check（Fuwari 0 errors）。
- 共享：跳过链接样式、标题 scroll-margin、表格横向滚动、reduced-motion/touch、任务列表复选框 SSR aria-label、单段 `:::note` fallback 保留行内 Markdown、GitHub 卡片检查 `response.ok`、小笺热力图单元格尺寸/焦点/对比。
- Fuwari：暗色内容卡与页脚文字、重复 Footer/ID、可访问搜索与菜单、BackToTop/ButtonLink/分页/相邻文章死链、空头像占位、日期与 aria/alt/复制按钮本地化、系统主题/存储异常保护、`color-scheme`、字体与构建配置类型检查。
- Cactus：页脚内容卡与导航换行、Analytics views、ThemeProvider 系统/手动偏好、空 about 回退、Biome 排除同步 kit 并清零错误。
- Sphere：移除首屏 `.animate opacity:0` 与渲染阻塞脚本、粒子/星星遵循 reduced-motion/隐藏页暂停、主题 localStorage 仅手动切换写、搜索输入标签/焦点/无结果、筛选排序 URL 同步与 aria-pressed、Drawer inert/Escape、标签 slug 小写/非法字符归并。
- Template：暗色模式可达与切换、skip link/main、`color-scheme`、条件加载 KaTeX CSS、PNG 默认 OG、日期本地化与总计数量、空 about 回退、sitemap 根 base。
- 验证：四主题 `astro check` 0 errors（各 1 个共享 `execCommand` hint）；Cactus `biome check` 0 errors/6 warnings；`sync:kit:check` + `check-theme all` 四主题 PASS。

### 0.4.3 — 工作台与落地页 WIG/可访问性
- App commit：`56fa01f`；独立对抗式审计首轮 **FAIL**（6 Medium）：仅 color/font 内联面板接 dialog/Escape/Tab/外点关闭、`aria-pressed` 未读 ProseMirror stored marks、Source→WYSIWYG 后内容区 aria 名称丢失、英文主题描述未消费 `descriptionEn`、AuthTools 语言按钮 aria-label 误用“主题”、ReportIssue 焦点可逃逸到 body。前 5 项修复于 `2f1175d`；ReportIssue 的 modal 根 tabIndex 仍命中 mousedown 排除条件，最终修复于 `2c7358a`（根焦点重定向、root/outside-aware Tab 回绕、mousedown 选择器不再匹配 `.modal[tabindex=-1]`），独立复审 **PASS**（`audit-043-review.md` 已更新，CDP 焦点探针通过）。
- 路由级未保存守卫接入所有表单；缺失文章/作品 slug 呈现本地化 not-found 并禁止回退保存；浅色 token 对比度、按钮/上传按钮统一样式、编辑区/TagInput 可见焦点与 AX 名称；WYSIWYG 内联面板 dialog/焦点/Escape/外点关闭与格式按钮 `aria-pressed`；主题/站点/Setup 表单 label 关联和本地化；登录/Setup 语言与明暗控制；浏览器语言回退与 t() 占位符安全；落地页按钮不换行、初始不写 localStorage、OG/aria 本地化；主题缩略图本地资源 + 失败占位；History 日期 locale、ReportIssue 焦点圈闭、TableEditor 遮罩不丢编辑；列表编辑改为链接、删除加条目 aria-label；新建文章默认本地日期；清理未使用符号。
- 验证：Core typecheck + 221 tests；Web typecheck + 48 tests + build；`tsc --noUnusedLocals --noUnusedParameters` 无输出。

### 0.4.4 — 精简、文档与仓库卫生
- 已落地（主题仓 `dec1f2f`、`af956c2`、`4c08e4f` 与 App 本次提交）：清理主题死资源（Fuwari 未引用 demo banner/avatar、死脚本与两个死组件、Cactus `.github` 6 文件/测试标签/未用字体、Sphere 重复锁文件与未引用预览资源、`previews/template.png`）及 App 落地页 4 张未引用图片，共删除约 **2.14 MB** 源文件；更新 Cactus/Sphere README、主题路由数 11、core/README 模块与测试说明、PLAN/README/AGENTS；Web deploy 使用 `npx wrangler`；清理 `AUTH_STRINGS`、重复 skip-link CSS、未使用 `theme.switchFailed` 等本次引入冗余。**Fuwari `packageManager` 曾尝试统一为 `pnpm@11.28.5`，但生产旧站刷新主题后 Actions 在 pnpm 11 因旧 lockfile 的 `ERR_PNPM_IGNORED_BUILDS` 失败，已回退 `4c08e4f` 保留 `pnpm@9.14.4` 以兼容旧站，并重新更新 demo 站构建成功。**
- 最终自动验证：Core typecheck + 221/221 tests；Web typecheck + 48/48 tests + `tsc --noUnusedLocals --noUnusedParameters` 干净 + Vite build；`pnpm sync:kit:check` 4×16；`node scripts/check-theme.mjs all` 四主题 PASS；Fuwari/Sphere astro check 0 errors（共享 CodeCopy execCommand 1 hint）。
- 保留：历史验收文本、真实截图证据、共享 `_colophon` 副本（契约要求）、有效示例与测试 fixture。

## 3. 已知残余 / 需要运维决策
- 官方演示映射已在 0.4.5 收口：`themes.json` 指向已刷新并验证的 `colophon-demo`（Fuwari）、`colophon-cactus`、`colophon-sphere`；`colophon-theme-template` 同步验证；`colophon-fuwari` 仅保留为未链接的历史 upstream fork，未归档 GitHub 仓库本身（归档/停 Pages 需 owner 明确确认）。
- 明确保留的非阻断 Low 残余（0.4.5 当时状态；除需 owner 决策项外均已在 0.4.7 收口，见 §6）：Cactus Webmentions/Pagefind 模态少量英文文案、Sphere 日期工具仅 zh/en（按声明语言回退）、共享视频 iframe title 仍为通用英文、KaTeX 字体与多语言 `_astro` 产物重复、移动端热力图初始视口停在较早月份、Web 部分未用 i18n/CSS 小项与旧本地 worktree/未跟踪 `design/`、legacy 仓库未真正 Archive（需 owner 确认）。这些不影响 0.4.x 契约、构建、数据完整性或主要可访问性。
- 审计截图与历史记录保留在 `docs/acceptance-0.4/` 与 `/tmp/colophon-audit/`。

## 4. 0.4.x 生产部署与真站验证（2026-12-17）

- 推送：App `2c7358a`（0.4.1/0.4.3/0.4.4）、主题仓 `4c08e4f`（0.4.1/0.4.2/0.4.4）、独立模板仓 `a69bb2a`（模板同步 0.4.2），均推送到 `origin/main`。
- 部署：App 生产部署 `https://fa0bcb52.colophonapp.pages.dev`（别名 `https://colophonapp.pages.dev`）；真站直接用本机 `ego-browser` 验证。
- 落地页：首屏不写 localStorage（keys=[]），语言按钮无换行/裁切（约 37.7×44px → 48×44px，scroll/client 匹配）；点击后文案、`<title>`、OG title、`<html lang>`、localStorage 按 opt-in 写入；未见中文/英文空白。
- 登录/工作台：生产 Login/Setup 显示 `.auth-tools`，语言切换即时重渲染（中文 ↔ 英文），第一按钮 aria-label 为 localized Appearance，第二按钮为明确的 “Switch to English / 切换到中文”；生产 Theme 页英文下显示 English descriptions（`descriptionEn`）、本地 `/landing/theme-*.png` 缩略图与正确 label。
- `colophon-demo` 旧站真实更新：生产工作台点击 Fuwari “Update theme files”，提交 `05029af` 首次失败（包管理器不兼容，已回退主题仓）；主题仓修复后再次点击得到提交 `b4e9b3b`，Actions run `49889631455` **success**；`curl https://gakkilov3.github.io/colophon-demo/notes/?v=…` HTTP 200 / 75,729 B：365 个 `data-notes-heatmap-cell`、13 个月份标签、`href="#note-2026-12-16"` 与当天 `id` 存在、`h1=1`、`data-note-tag` 0、`/notes/tag/` 0、sitemap 中 `notes/tag/` 0、archive 无小笺正文。
- 独立模板仓：`a69bb2a` 部署 Actions `49887979961` **success**；`curl https://gakkilov3.github.io/colophon-theme-template/notes/` HTTP 200 / 47,638 B，含 `data-notes-heatmap`、365 日期格、无 `data-note-tag`/`/notes/tag/`。
- 清理：本机 ego-browser 多余 task spaces 已全部 `finish({keep:[]})`，仅剩用户空间；临时验证服务已停止。

## 5. 0.4.5 — 剩余审计项收口与 0.4.4 独立验收

- App `f3a325b`；主题仓 `79ea5ba`；独立模板仓 `dd346d7`；刷新演示仓 `colophon-cactus@ede68ed`、`colophon-sphere@2e29ab5`；`colophon-demo@6808cb8`、`colophon-04-test@3b8fcc1`（均含旧站清理后的最终状态）；骨架仓 `colophon-template@c07e120`。
- **演示站映射/内容收口（04 F-03/F-13/F-14）**：`themes.json` 与 `themes/*/.site.json`、README 两语统一：Fuwari → `colophon-demo`，Cactus → `colophon-cactus`，Sphere → `colophon-sphere`；`colophon-fuwari` 保留为历史 upstream fork，不再作为官方 demo 链接。`colophon-cactus`/`colophon-sphere` 用当前主题与 starter 内容刷新（保留/同步 universal workflow + `scripts/colophon-base.mjs`），推送后 Actions run `49891978682` / `49891978103` 均 **success**。
- **真站结果**：四套官方演示（`colophon-demo` / `colophon-cactus` / `colophon-sphere` / `colophon-theme-template`）与 `colophon-04-test` 的 `/notes/` 全为 HTTP 200，浏览器实测每个页面 `h1=1`、365 个日期格、1–2 个可点击活动日、0 个标签/`/notes/tag/`、无页面横向溢出；template 非默认语言 `<link rel=sitemap>` 指向根 `/sitemap-index.xml` 且 HTTP 200。`colophon-04-test` 刷新提交 `cef17bb`，Actions run `49892624969` **success**；暗色下内容卡/文章链接 computed color `rgba(255,255,255,0.9)`、`colorScheme=dark`。随后清掉旧站残留的已移除 Fuwari 文件并同步 manifest/README（`colophon-demo@6808cb8` run `49893792722` success；`colophon-04-test@3b8fcc1` run `49893806091` success），二站 `/notes/` 仍 200 / 365 格 / 无标签 / h1=1。
- **剩余精简/低风险项**：删除 `web` 未使用 `codemirror` 依赖与锁条目；删除 Core 8 个无引用导出；Fuwari README 补小笺/about/site/uploads，Cactus/Sphere README 修正 `BASE_PATH`/链接；主题仓与模板补 MIT `LICENSE`，骨架仓 `colophon-template@c07e120` 补 MIT `LICENSE`；删除 Sphere 无效 `eslint` script；App 新增 `.github/workflows/ci.yml`，主题 CI 按各主题 `.site.json#build.node` 设置 20/22/24 Node。AGENTS §9 截图规则、架构树、PLAN/README/AGENTS/core README 命令块、验收摘要数字已与实现对齐。
- 落地页门禁：`copy-lint` exit 0 / 0 FAIL；`layout/check.mjs --sizes 1440x900` 只打印既有 waivers 清单中的 `screen-short`/`screen-height`/`neighbour` 偏差（与修改前相同的 `.taste/chrome` 已知豁免，未新增布局问题）。
- **CI**：App CI `49891783511` **success**（pnpm 11.28.5 / Node 24：安装、Core/Web typecheck、221+48 tests、Web build）；Theme Contract CI `49891781485` **success**（四主题矩阵）；模板仓 `dd346d7` deployment success。
- **生产工作台真实浏览器验收（ego-browser，`https://colophonapp.pages.dev/app/`，最终部署 `https://17410c0d.colophonapp.pages.dev`）**：
  - 落地页：首次加载 `localStorage.keys=[]`；语言切换按钮 37.7×44 → 48×44，scroll/client 高度匹配；点击后中英 title/OG/html lang 同步，`themeLabel` 本地化。
  - 登录：AuthTools 按钮 `Appearance/外观`、语言按钮 `Switch to English/切换到中文`；切换后标题即时双语重渲染。
  - Theme（04-test）：三主题英文 `descriptionEn` 与本地 `/landing/theme-*.png` 缩略图可见；点击 `Update theme files` 等待 `Switching…` → `Update theme files`，提示 `Updated. Live in about a minute.`，生成 `cef17bb` 并构建成功。
  - 文章编辑：`.ProseMirror` 为 `role=textbox`、`aria-label=Body`、`aria-multiline=true`；六个 mark 按钮均有 `aria-pressed`；打开 `Text colour` 面板得到 `role=dialog`、`aria-label=Formatting toolbar`、焦点在面板内、`aria-expanded=true`；Escape 关闭后 `aria-expanded=false` 且焦点回到 `Text colour` 触发按钮。
  - 未保存守卫：在 `#/posts/hello-world` 修改标题为 `第一篇文章 (unsaved verify)` 后点击侧栏 `#/notes`，`window.confirm` 收到 “You have unsaved changes. Leave this page?”，取消后 hash 仍为 `#/posts/hello-world` 且输入保留；未写入仓库。
  - 缺失 slug：`#/posts/not-real-045` / `#/projects/not-real-045` 均显示 `Content not found`、无 `#title` 表单、提供返回列表入口。
- **独立对抗式验收（0.4.4 + 0.4.5）：PASS**（报告 `/tmp/colophon-audit/audit-044-045-review.md`，无阻断/Medium 发现）。独立复核通过：Core typecheck + 221/221 tests；Web typecheck + 48/48 tests + strict `tsc --noUnusedLocals --noUnusedParameters` 干净 + Vite build；`sync:kit:check` 4×16；`check-theme.mjs all` 四主题 PASS；四主题 `astro check` 0 errors / 0 warnings（共享 kit 1 hint）；五站 `/notes/` 200 / 365 cells / h1=1 / 13 个月份标签 / 0 标签产物，`/notes/tag/test/` 404 且 sitemap 无 `notes/tag/`；template `/en/` sitemap 根链接 200；demo 子页/RSS/sitemap 与 15 个本地资产全 200，无 deleted-asset 依赖；`codemirror`/死导出/CI/文档/LICENSE/README/脚本检查全部通过。仅保留下列已记录的 Low 残余，验收方确认可接受。

## 6. 0.4.7 — 非阻断残余总收口

> 用户要求把 0.4.5/0.4.6 交付后列出的剩余非阻断问题打包进一个小版本全部修复；仍要求独立 subagent 对抗式验收与真实生产环境验证。完整验收证据见 [docs/acceptance-0.4.7.md](./acceptance-0.4.7.md)。

- App `e299a36`：保存中给 `.app` 背景子元素加 `inert`（排除冲突弹窗）、`.guard-saving` 聚焦；历史前进/后退按 `history.state.__colophonGuardIndex` 追踪、恢复与放行，`replaceState` 保留状态；抽出 `feedback-submit.ts` 单测（一次直接 POST、不去重/不重试）与 `APP_VERSION`/changelog 一致性测试；`.feedback-preview:focus-visible`；删除 37 个未用 i18n key 及 20 余条未用 CSS 规则；落地页旧 `colophon-fuwari` 链接改为 `colophon-demo`。
- 主题 `1cf56b2` + `dac3b06`：Cactus Webmentions/Pagefind lang、Sphere 日期与阅读时长、共享视频 iframe title 与任务标签本地化；窄屏小笺热力图初始对齐最近日期；KaTeX/Fontsource 只保留 woff2；多语言 `_astro` 归一化去重到站点根；checker 增加对应回归断言。独立模板仓 `a5bf3cc`、`colophon-demo@63f25fd`、`colophon-cactus@8353231`、`colophon-sphere@e0a5444` 同步并通过 Actions。
- 仓库卫生：旧本地分支（均已合并）删除，`design/` 备份到 `/tmp/colophon-047-cleanup/design-backup.tar.gz` 后移出仓库；`colophon-fuwari`、`colophon-demo-legacy`、`colophon-theme-fuwari-legacy` 归档且关闭 Pages（`has_pages=false`）。
- 0.4.7 独立对抗审计首轮 FAIL：App `9ad3799` 的 F1（旧条目缺 state 时链式 `history.back()` 跳过确认并离开应用，Medium）/F2（保存失败或冲突关闭后焦点落 body，Low）/F3（历史与 inert 测试缺口，Low）；主题 `dac3b06` 的 F1（Fuwari 非默认语言 Vite 运行时 preload helper 仍拼接语言 base，`_astro` 合并后固定 7 个 modulepreload 404，Medium）/F2（根 `_astro` 仍有同内容不同 hash CSS 重复 371KB/549KB/107KB，Medium）/F3（`colophon-sphere` 独立仓 `preview:network` 漂移，Low）/F4（checker ja、全部任务标签与运行时/重复内容覆盖缺口，Low）。
- 收口提交：App `e96c36f`（Navigation API `currentEntry.index` 优先 + `history.state` 索引、移除 popstate、缺 state 原地降级不连续后退、`focus-field` 走守卫、保存后等冲突关闭再恢复焦点到触发元素/`#main-content`、`history-index`/`saving-lock` 单测）；主题 `92ff9f6`（归一化内容 SHA-256 跨 hash 文件名去重、根 `_astro` 二轮内容合并、改写 Vite 运行时资源 helper base 到站点根而不碰页面链接 helper、相对引用/旧文件名重写、checker 新断言）；独立仓同步 `colophon-demo@fb72182`、`colophon-cactus@ec2f4ed`、`colophon-sphere@075ca6e`（含 `preview:network`）、`colophon-theme-template@4660afa`，Actions 与 Theme CI 全 success；测试站探针误写 footer 已由正常新提交 `429acd9` 恢复。
- 复审 **PASS**：App（`/tmp/colophon-audit/audit-047-app-review.md`）Core 221 / Web 78 tests、strict/build 通过，生产旧条目缺 state 连续 Back、无 Navigation API 降级、失败/冲突焦点、`focus-field` 均验证且写请求 0；主题（`/tmp/colophon-audit/audit-047-themes-review.md`）四主题 checker/astro check/biome 通过，强制五语言根与子路径 8/8 构建、Chrome 120 页 0 个 `>=400`/语言 `_astro` 请求/加载失败/JS 异常，生产四站资源全部无 `>=400`、CSS 重复组 0、站内链接全 200。非阻断残余（纯 helper 单测无自动 DOM 集成、旧浏览器原地恢复会截断前向条目的降级边界、取消后 pendingFocus 8 秒、checker 默认语言未实跑 ja / 任务标签断言宽松 / arrow helper 由构建脚本覆盖、Fuwari Swup footer 初始语言链接既有行为、Sphere 上游 woff 字体、Pagefind 既有观察）记录在验收文档 §3/§6。
- 完整验收与生产实测证据见 `docs/acceptance-0.4.7.md` §3–§6；审计报告在 `/tmp/colophon-audit/audit-047-*.md`。
