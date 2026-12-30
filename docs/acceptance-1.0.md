# Colophon 1.0.0 验收记录

日期：2026-12-28（2026-12-29 完成 G1 生产全链路验收）  
状态：**验收完成，待发布**。1.0 阻塞清单 U–G 全部完成；G1 专用账号生产全链路于 2026-12-29 通过。本验收文档随最终 docs 提交推送后，以该提交创建 `v1.0.0` annotated tag 与 GitHub Release。

## 1. 范围与结果

按本地 `PLAN.md §3.1` 的 2026-12-28 阻塞清单执行，全部 U/P2、S/Low、G/P2 均为阻塞项。

| 组 | 结果 |
|---|---|
| U1–U22 体验 / 文案 / 无障碍 | 已修复并补测试；关键项经真实生产浏览器验证 |
| S1 主题供应链 | 11 套主题 + 1 个模板（`themes/template`）升级 Astro 7 + pnpm-workspace overrides；`check:theme all` 12/12 通过；各目录 `pnpm audit --prod` 全部 0 critical / 0 high；GitHub Dependabot 从 1,568 alerts 降至 97（0 critical / 0 high，剩余为构建期传递依赖 moderate / low） |
| S2–S7 安全 | 已修复并补测试；主仓 Dependabot 仅余 katex 重复告警，已合并为 0.19.1 |
| G2–G18 公开材料 / MCP M1+M2 / 发布元数据 | 已实现；G16 Projects 已关闭、PR #7 已关闭 |
| G1 专用账号全链路 | **2026-12-29 通过**：用户提供的全新测试账号 `Neal1882` 在真实生产 Chrome（Ego Browser）完成登录 → 建站 → 写内容 → 发布 → 更新 → 回退 → 二次建站；过程中发现并修复 4 个生产问题（见 §4.1）。Edge 经用户确认不测（同 Chromium 内核） |
| RC-01–RC-10 发布标准（1.0 RC） | **2026-12-30 生产验收通过**：失败自救、退出与隐私边界、知情同意、私密反馈边界、浏览器提示、发布一致性、旧站升级、Pages 回滚演练、外部巡检与告警、共享限流全部在真实生产环境验证；过程中发现并修复健康检查即时恢复漏关与恢复弹窗生命周期问题（见 §4.3） |

## 2. 主要改动

- 工作台 UX：`web/src/components/ReportIssue.tsx`、`TourOverlay.tsx`、`AuthTopbar.tsx`、`Layout.tsx`、`FeedbackDialog.tsx`、`AgentConnectSection.tsx`、`BootSkeleton.tsx`；`web/src/pages/Setup.tsx`、`History.tsx`、`Theme.tsx`、`Site.tsx`、`Overview.tsx`；`web/src/editor/WysiwygEditor.tsx`、`web/src/components/MarkdownEditor.tsx`、`web/src/lib/useApp.ts`、`i18n.ts`、`App.tsx`、`web/src/lib/pwa-policy.ts`、`web/admin/stats/index.html`、`web/public/privacy/index.html`、`web/public/manifest.webmanifest`。
- 安全：`core/src/validate.ts`、`core/src/publish.ts` 限制 `.site.json#content.profile` 到 `src/data/` 并拒绝 `site.json`；`web/functions/api/token.ts` 流式 16KB 上限；`mcp` zod 4、Vitest 4；根 `pnpm-workspace.yaml` 固定 wrangler 4.176.0 并合并 katex 0.19.1；`.github/workflows/ci.yml` 关闭 checkout 凭据持久化。
- MCP M1/M2：`mcp/src/session.ts` / `server.ts` / `mcp/README.md`；`get_site.query` 只读全文搜索；`rename_tag` / `delete_tag` 只暂存管理文章标签，按 trim 后精确匹配（schema 也先 trim 再限 1–30），合并已有 pending 且先用临时 map 构建全部文件变更后一次写入；`mcp/prompts/` 5 个静态提示词；本机无 Claude Code / Codex / Cursor，按计划降级为静态文档 + 通用 MCP 协议测试，工具数 16 → 18。
- 主题（`colophon-themes`）：`d6853c0`、`1b047c3`、`4f5bf52`。11 套主题及模板升级 Astro 7.4.13（Cactus 7.3.2），Fuwari 迁移到 Content Layer（`src/content.config.ts`、移除旧 config、`.id` 路由）并 `astro check` 0 errors；`pnpm-workspace.yaml` overrides 固定 high/critical 传递依赖；Cactus 用共享 `robotsResponse` 端点替代 `astro-robots-txt`。
- 公开材料：`CONTRIBUTING.md`、`docs/FAQ.md`、`CODE_OF_CONDUCT.md`、`.github/ISSUE_TEMPLATE/`、`.github/pull_request_template.md`；README / Landing 浏览器支持边界（Chrome + Edge，Firefox/Safari 未验证）；版本/changelog/SECURITY 同步 1.0.0；`docs/README.md` 索引补齐。
- 品牌图标：按 `ip-as-logo-skill`（App Icon 风格）产出深绿底黑墨池羽毛笔图标；favicon / PWA / og / 登录页与 OpenCode 项目图标统一为 macOS 连续圆角 squircle（`apple-touch-icon.png` 与 `icon-maskable-512.png` 按平台要求在圆角外保留满版底图）。
- 工作台预览刷新：Overview 预览栏与“网站已上线”操作区新增“刷新”按钮（重新加载预览、绕过缓存并刷新最新发布状态），发布从进行中变为成功时自动刷新预览一次；新增 `web/src/lib/preview-refresh.ts` 与 `web/test/preview-refresh.test.ts`（2 项）。

## 3. 本地门禁

- `pnpm verify`（最终本地运行，2026-12-28 16:24 UTC 左右）：exit 0；Core 314 tests（26 files）、MCP **91** tests、Web **184** tests；typecheck / strict unused / build / SW `colophon-shell-308f56b48822` / `check-arch` / `plan-local` / Landing 1440×900 与 390×844 PASS。
- `pnpm verify`（2026-12-29 G1 修复后）：exit 0；Core **316** tests（26 files）、MCP **91** tests、Web **186** tests（新增模态背景 inert 回归、等待提交 run / HEAD run 选择、SW 拒收 HTML 回退预缓存与坏缓存自愈）；typecheck / strict unused / build / SW `colophon-shell-447e4a655017` / `check-arch` / `plan-local` / Landing PASS。
- `pnpm verify`（2026-12-30 预览刷新功能后）：exit 0；Core **316** tests（26 files）、MCP **91** tests、Web **188** tests（+2 预览刷新）；typecheck / strict unused / build / SW `colophon-shell-1d62042566c8` / `check-arch` / `plan-local` / Landing PASS。
- 本地 `colophon`: HEAD `a8ee21f`（包含 `2e67e7d`、`84afe96`、`6f34140`）；`colophon-themes`: HEAD `196fdda`（含 `d6853c0`、`1b047c3`、`4f5bf52`）。App CI：`2e67e7d` run `52253833752`、`84afe96` run `52255965814`、`6f34140` run `52256182945`、`f0e1fbe` run `52256780147` 均 success（`a8ee21f` 的 run `52256654771` 为 failure：第 12 步 `verify:landing` 报 `Chrome did not expose DevToolsActivePort`，属 CI 环境偶发，前 11 步 core/web typecheck+test+build 全绿；同一份代码在 `f0e1fbe` / `fe03b5a` / `226c7d3` 重跑 `verify:landing` 三次均通过，run `52256780147` / `52257045431` / `52257510954`，非代码回归）；Themes CI：`4f5bf52` run `52255894148`、`196fdda` run `52256553863` 均 success。
- Landing 手工门禁：`copy-lint dist/index.html --kind software` 0 FAIL / 0 WARN（仅 INFO）；layout 1440×900 `no findings`；390×844 仅已登记的 `hero-fold` waiver。
- `colophon-themes`：`pnpm sync:kit:check` 通过；`pnpm check:theme all` 12/12 PASS；Fuwari `astro check` 0 errors / 0 warnings；各主题 `pnpm audit --prod` 0 critical、0 high。
- MCP 本地同步：`pnpm mcp:sync-local` → `~/.config/colophon-mcp/server.mjs`，version 1.0.0，18 tools。真实 stdio 只读检查：`get_site` `GakkiLov3/colophon-demo` / Fuwari；`validate` `ok:true, errors:0, warnings:0, issues:[], pending:[]`。

- `pnpm verify`（2026-12-30 RC 最终本地门禁，healthcheck 修复 + 本验收文档）：exit 0；Core **320** tests（26 files）、MCP **91** tests、Web **234** tests；typecheck / strict unused / build / SW `colophon-shell-b90b0b120a0a` / `check-arch` / `plan-local` / Landing 1440×900 与 390×844 PASS。

## 4. 生产候选与真实浏览器验收

生产候选部署：`73d42469` → Overview 宽度修复 `1e753488` → `1025c0bf` → 1.0 候选 `987296fe`（`https://987296fe.colophonapp.pages.dev`；`/` `/app/` `/privacy/` `/terms/` `/changelog.json` `/mcp/colophon-mcp.mjs` `/manifest.webmanifest` 均 200；changelog 首条 `1.0.0`；当时候选 `/app/` 资产 `assets/app-MRejbO1z.js` / `assets/app-Cn7-_LQ8.css`，SW `colophon-shell-5a6a2accfaea`；Ego Browser 验证 `app-MRejbO1z.js`：`main main--wide`，`.inspect` 右缘 1868 / 窗口宽 1908，无横向溢出）→ G1 修复迭代 `5f078aed` / `e50eee49` / `ff5136db` / `5dd5af47` / `fa90aac7` / `2be52037` → 预览刷新功能 **`7c0a1d63`**（`https://7c0a1d63.colophonapp.pages.dev`，`https://colophonapp.pages.dev` 已指向）。最终生产：上述 7 个路径均 200；`/app/` 资产 `assets/app-DY6mCVsB.js` / `assets/app-tLMdbHBT.css`，Service Worker `colophon-shell-1d62042566c8`；MCP 单文件 1.0.0、18 tools。任务空间 `colophon-10-acceptance` 已 `finish({keep:[]})`。

真实 Ego Browser 任务 `colophon-10-acceptance`（Chrome）：
- Landing：标题/中文 lang 正常；无横向溢出；Privacy / Terms 链接与 favicon.ico 存在；页面含 18 tools；加载 1.0.0 更新日志。
- 未登录 App：标题由原先误显示“概览 · Colophon”变为“登录 · Colophon”；存在 `a.skip-link[href="#main-content"]`；主按钮/隐私条款入口正常；无横向溢出。
- 登录后工作台（现有 `GakkiLov3/colophon-demo`，Fuwari，19 posts / 5 projects / 35 notes）：Updates 弹窗显示 1.0.0 高亮；关闭后进入各路由。
- History：路由切换瞬间显示“加载中…”，没有闪现“还没有发布过”；随后显示真实发布 `0eddc03` 与记录。
- Site：SEO 输入框 placeholder 为“只粘贴 content 的值”；存在 `#site-visits` 与两个教程外链；无横向溢出。
- Overview：已有站点不再显示新手引导卡；无横向溢出。
- **用户反馈修复（19:14 生产验证）**：`#/overview` 原先因 `Layout` 只对空 route 加 `main--wide`，在 1908px 窗口下 `.main` 被限制 1080px，右侧发布卡离视口右缘 644px。修复为按 `tab === "overview"` 加 `main--wide`，部署 `1e753488` 后绕过旧 Service Worker 缓存重载验证：`mainClass: "main main--wide"`，main 宽度 1684（右缘 1908），`.studio` 右缘 1868，`.inspect` 右缘 1868，右缘留白 40px（即 main 右侧 padding），无横向溢出。

### 4.1 G1 专用账号生产全链路验收（2026-12-29，Chrome / Ego Browser）

- 环境：用户提供全新专用 GitHub 测试账号 `Neal1882`，Chrome（Ego Browser，profile `Profile 2` / 测试），任务空间 `colophon-10-g1-acceptance`，生产地址 `https://colophonapp.pages.dev/`。Edge 经用户确认不测（Chromium 内核相同）。
- 登录与首次建站：`/app/?signin=1` → GitHub OAuth 授权（`public_repo`）→ 返回工作台；创建根地址站点 `Neal1882/Neal1882.github.io`（Fuwari），`https://neal1882.github.io/` 返回 200。
- 文章发布 / 更新 / 历史回退（站点 `Neal1882/Neal1882.github.io`，文章 `g1-acceptance-post`）：
  - V1 发布：commit `b285250`，run `52479520718` success（约 84–92 秒，进度 排队中 → 构建中 → 部署中 → 完成），线上 `/posts/g1-acceptance-post/` 200 且正文为 V1。
  - 更新 V2（“版本 V2（已更新）”）：commit `0debf1f`，run `52480047205` success，线上为 V2。
  - 历史回退到 `b285250`：plan 勾选覆盖确认后生成 commit `8b38a8c` `colophon: roll back to b285250`，run `52480518395` success，线上回到 V1。
  - 模态修复后真实指针复测：编辑为 V3（“版本 V3（修复后再次更新）”）→ commit `8940429`，run `52481197183` success，线上为 V3；在 History 真实指针勾选确认并点击“回退并发布”回到 `8b38a8c` → commit `ad1cbbb`，run `52481491520` success，线上回到 V1。
- 建站竞态修复复测（子路径站点 `Neal1882/g1-retest-2`）：点击创建后 44 秒进入概览，链接为 apply-theme run `52483573802`（HEAD `b7f11f0`），界面显示“最近一次发布 / 进行中 / 准备：正在准备构建环境”，未再误报“已发布”；随后 渲染 → 上线 → 已发布（最近上线 2026/12/29 16:41:10），`https://neal1882.github.io/g1-retest-2/` 200；独立的 Initial commit run `52483536072` 未再被当成发布。
- G1 中发现并修复的生产问题：
  1. **模态 child 被自己设 inert**：`useModalFocus.ts` 的 `lockModalBackground` 把 `node` 自身放进祖先链并遍历，导致发布前检查 / 回退弹窗内所有控件不可点击（真实指针报 dialog intercepts pointer events）。修复为仅对对话框外部祖先加 `inert`，新增 `web/test/modal-background.test.ts`；生产用真实指针完成 V3 发布与回退复测。
  2. **首次建站提前显示成功**：建站后概览立即把骨架仓 Initial commit run（跳过 deploy、页面 404）显示成“已发布 / 网站已上线”。`core/src/runs.ts` 新增 `waitForCommitRunAppear`，`core/src/site.ts` `createSite` 在返回前等待 apply-theme commit 的 run 出现；`core/test/runs.test.ts` 覆盖。
  3. **Actions 列表顺序竞态仍可能取到旧 run**：首个修复版在 `g1-retest-site` 上仍缓存了 Initial commit run `52481921446`（旧 run 状态 in_progress），即使 apply-theme run `52481954851` 已创建。`core/src/runs.ts` 新增 `getLatestRunForHead`（优先匹配当前 HEAD 的 run，再回退 `getLatestRun`），`core/src/site.ts` 与 `core/src/graphql-site.ts` 接入并补测试；重载后同一站点概览显示 `52481954851` 与正确上线时间；`g1-retest-2` 二次建站全流程验证通过。
  4. **PWA 预缓存污染导致渲染崩溃**：部署传播窗口内，新 SW `cache.addAll` 把 SPA HTML 回退（200 `text/html`）缓存成 `/assets/ActivityHeatmap-*.js`，动态 import 拿 HTML 触发 ErrorBoundary“工作台渲染失败”。修复：`web/scripts/sw-source.mjs` install 逐项校验 Content-Type（非 HTML 路径拒收 `text/html`）、校验失败清理并让安装失败；`cacheFirst` 校验并丢弃坏缓存后重新拉取；`SERVICE_WORKER_VERSION` 参与 `cacheName` 哈希（坏缓存随版本切换清理）；`ErrorBoundary` 的“重新加载”改走 `reloadAfterRenderFailure()`（有 waiting SW 先 `SKIP_WAITING` 再刷新）。`web/test/pwa.test.ts` 增加拒收 HTML 回退与坏缓存自愈测试；生产恢复并验证新 SW `colophon-shell-447e4a655017` 生效、缓存只剩干净壳。
- 其他本地门禁修复：`web/test/stats.test.ts` 的事件排序断言原先依赖随机 visitor，按 `views` 排序消除偶发失败。

### 4.2 工作台预览刷新验收（2026-12-30，生产 Chrome）

- 背景：用户反馈工作台只有“打开网站”，部署中预览 404 或部署完成后内容未更新时只能等或整页刷新。
- 实现：Overview 预览栏与“网站已上线”操作区各增加“刷新”按钮；点击后给 iframe 预览加 `colophon_preview=<nonce>` 绕过缓存重载，同时调用 `app.refresh()` 检查最新发布状态（按钮显示“刷新中…”并禁用）；发布 run 从进行中变为成功时自动刷新预览一次（首次加载不重复加载）。
- 生产验证（Ego Browser，账号 `Neal1882`，站点 `Neal1882/g1-retest-2`）：两处刷新按钮均用真实指针点击，预览 iframe `src` 依次变为 `?colophon_preview=1` / `?colophon_preview=2`，按钮显示“刷新中…”后恢复“刷新”，无报错；编辑 `hello-world` 并用真实指针发布（commit `dd95ecf`，run `52661094339` success，96 秒），预览 src 在发布完成后自动从 `https://neal1882.github.io/g1-retest-2/` 变为 `?colophon_preview=1`，线上页面确认包含新正文“用于验证发布完成后预览会自动刷新”。

### 4.3 1.0 RC 发布标准生产验收（2026-12-30，生产 `9bae17d0` / `cc425bf`）

- 生产基线：干净构建部署 `9bae17d0-bfcd-4eab-a6e4-d31a929b802d`（commit `cc425bfcda91814b7380d3f1c3cf3091c62c9a2d`，`commit_dirty: false`），`https://colophonapp.pages.dev`；`node scripts/verify-release.mjs` 通过 20 项（8 路径、同 SHA 静态资产 `assets/app-DesZZAM-.js` / `assets/app-DkrDUyTY.css`、SW `colophon-shell-b90b0b120a0a`、MCP 内容、changelog 1.0.0）。生产测试使用真实账号 `GakkiLov3`（Profile 1）与 `Neal1882`（Profile 2）、Chrome / Ego Browser；Edge 不测（用户确认同 Chromium 内核）。
- **RC-03 建站前知情同意（Setup）**：真实生产 Setup 页出现 4 个复选框 `setup-consent-publicRepo` / `setup-consent-freeQuota` / `setup-consent-noSla` / `setup-consent-gitHistory`；只勾选 3 项时创建按钮禁用并提示“还需勾选并确认 1 项后才能创建网站。”，勾选第 4 项后按钮启用。以 `GakkiLov3/colophon-rc-lab`（Fuwari，子路径）完成建站：创建请求返回概览时初始 run `52676638280` 仍在进行，界面显示进行中而非提前成功；随后 run 成功，`https://gakkilov3.github.io/colophon-rc-lab/` 200。
- **RC-01 失败自救（发布 / 主题失败，生产真实点击）**：
  - 发布工作流瞬时失败：实验室仓 `GakkiLov3/colophon-rc-lab` 临时提交 `5b49f97`（`RC-01 transient failure drill`，仅 `run_attempt == 1` 失败），run `52676822074` 第 1 次尝试失败；Overview 显示可读原因“仓库或工作流配置有误，构建未能开始。”和启用的“重试构建 / 恢复上一可用版本”。真实指针点击“重试构建”后同一 run 第 2 次尝试成功（85 秒，排队 → 构建 → 部署 → 成功），确认不自动重试、由用户触发。
  - 内容损坏回退：提交 `38aacc0` 加入带坏 frontmatter 的 `rc01-broken.md`，run `52677359805` 失败；界面提示存在读不出的文件并显示渲染阶段失败原因。真实指针点击“恢复上一可用版本”：弹窗目标为 `090cb16`、列出删除 `src/content/posts/rc01-broken.md`，未勾选确认框前确认按钮禁用且初始焦点在“取消”；勾选并确认后，弹窗在排队/构建/部署约 90 秒期间保持挂载并显示“正在回退…”，随后关闭；生成 rollback commit `9d103dd`（`colophon: roll back to 090cb16`），run 成功，线上 200 且坏文件消失。
  - 主题失败恢复：提交 `04d3bc6` 坏文件触发失败 run `52678606049` 后，用真实 UI 从 Fuwari 切换到 Gyoza（commit `6fdc9f0`，run `52678899437` 失败）；Theme 页显示“换主题后的构建失败 / 网站仍显示上一版；可以重试构建，或回到上一主题。”及“重试构建 / 回到上一主题 / 恢复上一可用版本”，按钮标题提示“会切回「Fuwari」并重新发布一次，不会自动执行。”。修改未保存的 RSS 开关后“回到上一主题”禁用并提示“先保存当前主题设置，再更换主题。”；刷新页面后失败面板与“回到上一主题”从 `localStorage` 的最近一次换主题记录恢复且重新可用，验证刷新不丢上一主题。真实指针点击“回到上一主题”生成 commit `5dfafa0`（`colophon: switch theme to fuwari`，run `52679119963` 因坏内容仍失败），当前主题回到 Fuwari；删除坏文件提交 `e3fe9b1` 后 run `52679232932` 成功，`https://gakkilov3.github.io/colophon-rc-lab/` 200。全程未自动执行回退。
- **RC-05 浏览器支持提示（生产 /app/ 登录页 UA 覆盖）**：Chrome UA 不显示提示；Safari、Firefox、Android Chrome 移动 UA 均显示“目前仅桌面版 Chrome / Chromium / Edge 已验证。你仍可继续查看和登录，但建站与发布在当前浏览器未验证，可能异常。”，同时“用 GitHub 登录”按钮保持可用；恢复 Chrome UA 后提示消失。Setup 共用 `AuthTopbar` / `BrowserSupportNotice` 组件，策略（Chrome/Chromium/Edge 已验收，Opera / 旧 Edge / iPad 触控模式拒绝）由 `web/test/browser-policy.test.ts` 覆盖。
- **RC-02 / RC-04 退出与隐私边界**：生产 `/terms/` `#leaving` 为 6 步有序清单（下载/克隆、停用 GitHub Pages、清理浏览器本地数据、撤销 GitHub OAuth、删除仓库、清理 MCP 凭据），含默认 `~/.config/colophon-mcp/auth.json`、`XDG_CONFIG_HOME` 与 `COLOPHON_MCP_AUTH_FILE`；`/privacy/` 披露 D1 共享限流桶（`rate_limit_buckets`、HMAC、无原始 IP）、更新日期 `2026-12-30`、最近一次换主题的本地存储记录与退出清单入口。生产反馈弹窗明确“公开提交到 GitHub，公开可见，并包含你的 GitHub 用户名（@登录名）和站点地址（如已选择站点）”，提醒勿填密码/邮箱/密钥/敏感信息，并提供 `GitHub Security Advisories 私密报告 ↗`（`target="_blank" rel="noopener noreferrer"`）；`ReportIssue` 同一边界由测试覆盖。
- **RC-07 0.x 旧站升级（真实旧站 `GakkiLov3/colophon-demo`）**：升级前最后提交 `0eddc03`（2026-12-20），19 篇文章 / 35 小笺 / 5 作品，`deploy.yml` 为旧版（sha256 `25838f2c…`，模板当前 `f4bacd5e…`）。在 Theme 页真实点击“更新主题文件”，生成 `5b45bd1`（`colophon: update theme fuwari`），run `52677990668` 成功；线上 `https://gakkilov3.github.io/colophon-demo/` 200 且含“林小满 / 半满”，文章数仍 19。按 FAQ 的旧站升级步骤在本地浅克隆复制模板 `deploy.yml` 并推送提交 `fd83cf3`（`chore: sync 1.0 deploy workflow`），run `52678382922` 成功；线上 200、内容保持。`docs/FAQ.md#upgrading` 已记录主题文件更新、workflow 手动同步与 D1 增量迁移（`0002` / `0003` 向后兼容）。
- **RC-06 发布一致性门禁**：`scripts/verify-release.mjs` / `verify-release-lib.mjs` 强制来源上下文 `git-head`、`git-sha`（显式 `--sha` 必须等于 HEAD）、`git-clean`，并校验 8 个路径（新增 `/mcp/colophon-mcp.mjs` 且要求包含 `get_site`、`rename_tag`）与 3 处构建一致性（app JS/CSS、SW cache）；`web/test/release-verify.test.ts` 9 项通过。已推送 `main` 提交 `13c4b412d78ec5197bf50c7b1b4f5580d4520f84`：App CI run `52687507017` success；干净 Cloudflare 生产部署 `ee795e3c-2e9a-44f1-86a2-530c4512188a` 的 `commit_hash` 等于该 SHA 且 `commit_dirty: false`；`node scripts/verify-release.mjs --sha 13c4b412…` 20 项全 PASS（8 路径、资产 `assets/app-DesZZAM-.js` / `assets/app-DkrDUyTY.css`、SW `colophon-shell-b90b0b120a0a`、MCP 内容）。本验收记录回记后的最终文档提交按同一流程再次推送、CI、同 SHA 部署与 verify-release，并以最终提交创建 `v1.0.0` tag 与 Release；最终部署 ID / tag 核对结果记入 GitHub Release 与本地 `PLAN.md`。
- **RC-08 Cloudflare Pages 回滚演练**：通过 Pages API 将生产回滚到旧生产部署 `7c0a1d63-7513-4029-b9a8-49ea00aa23cf`（commit `80a1ac5`）后，`https://colophonapp.pages.dev/app/` 即时使用旧资产 `assets/app-DY6mCVsB.js`；`/`、`/app/`、`/changelog.json` 均 200，`https://gakkilov3.github.io/colophon-demo/` 200（用户站点不受影响）。再回滚/前滚到 `9bae17d0-bfcd-4eab-a6e4-d31a929b802d`（commit `cc425bf`）后 canonical 恢复，`/app/` 即时恢复 `assets/app-DesZZAM-.js`，三路径 200，用户站 200；`verify-release` 20 项 PASS，确认回滚与恢复均可操作且不丢用户站点。
- **RC-09 监控 / 告警 / 事故通报**：运行 `.github/workflows/healthcheck.yml` 所用脚本真实演练：`GITHUB_TOKEN=… GITHUB_REPOSITORY=GakkiLov3/colophon node scripts/healthcheck.mjs --simulate-failure` 探测 3 路径（landing / app / changelog）后自动创建 `incident` label 与 Issue #8 `[Incident] Production health check failing`（https://github.com/GakkiLov3/colophon/issues/8 ，正文标记 `Drill:`）；立即执行恢复 run 时发现 GitHub 按 label 过滤列表存在搜索索引延迟，首次恢复未发现新 Issue，遂将 `findOpenIncidents` 改为列出 open issues 后本地按 label + `[Incident]` 前缀过滤（`web/test/healthcheck.test.ts` 8 项通过）；再次执行恢复 run 自动在 #8 评论恢复信息并在 `2026-12-30T04:35:18Z` 关闭，`gh issue view 8` 确认 CLOSED。Cloudflare 通知策略已创建并启用：`Colophon 1.0 billing budget alert`（`billing_budget_alert`，阈值 1 美元，ID `33935b58f4da4f69875127af1a737552`）与 `Colophon Pages production deployment failure alerts`（Pages 项目 `colophonapp`、生产环境、`EVENT_DEPLOYMENT_FAILED`，ID `4755645d2a214f0da19b83bdecd87ca2`）；收件人 `gakkilov3@gmail.com` 状态 eligible/ready。推送 `13c4b412…` 后通过 GitHub Actions 远程演练：`gh workflow run healthcheck.yml -f simulate_failure=true` 的 run `52687852852`（head `13c4b412…`，conclusion failure 符合演练预期）自动创建 incident Issue #9（https://github.com/GakkiLov3/colophon/issues/9 ，05:35:26Z）；随后正常恢复 run `52687937777` success，自动在 #9 评论恢复并关闭（closedAt `2026-12-30T05:35:58Z`）。该工作流只探测 `/`、`/app/`、`/changelog.json` 三个公开静态路径，不调用 `/api/stats` 或 D1，D1 配额与 API 健康依赖首周每日人工巡检。
- **RC-10 API 限流 / 配额 / 密钥**：先对生产远端应用 `0003_rate_limits.sql`（`wrangler d1 migrations apply colophon-stats --remote`，只执行 0003），回读 `rate_limit_buckets` 存在。生产四端点真实触发 429：`/api/site-created` 第 31 次起 429；`/api/token` 第 21 次起 429；`/api/events` Node 连续 130 次为 120×400 + 10×429，首个 429（第 121 次）带 `Retry-After: 11`、`Cache-Control: no-store`、body `{"error":"rate_limited"}`；`/api/stats` 并发 140 次为 35×401 + 105×429，样例 `Retry-After: 36`、`no-store`、同 body。D1 回读 `rate_limit_buckets` 5 行，bucket 全部为 64 位十六进制（SHA-256），用本地开发回退密钥对四个端点与当前出口 IP 计算 HMAC 均不匹配 → 生产使用独立 `STATS_HASH_SECRET`（未打印密钥）。Cloudflare 账户无自定义 zone，`pages.dev` 不能挂 WAF 限流规则，故以应用层 + D1 共享限流为准并写入 `docs/rate-limiting.md`、`docs/operations-runbook.md`；D1 免费额度写入风险与 OAuth/密钥轮换步骤已记录，未轮换生产密钥。

## 5. 独立对抗式复审

Reviewer 会话 `ses_d444c2ae8ffeADw7xtEfMomaXj`（只读）：
- 首轮（`2e67e7d`，部分范围）判 BLOCKED（仅因 G1 待账号），无 High；提出 1 Medium（MCP 标签工具缺翻译同步 / extra 字段 / pending 合并 / 出错不丢状态测试）与 2 Low（标签 schema 先验证原始长度再 trim、`mutatePostTags` 中途抛错可能留下部分暂存）。
- 已在 `84afe96` 修复：`TAG_ARG` 先 trim 再校验 1–30；`stagedChanges` 临时 Map 全部生成成功后才合并进 `pending.changes`；新增协议测试覆盖翻译文件 tags 同步、extra 保留、已有 pending upsert 合并、错误后保留已有暂存、trim 后长度边界。MCP tests 89→91。
- 全量范围复审（含 S1/S4–S7/公开材料/privacy/admin/manifest/Fuwari）：**完成**。复核确认前述 M/L 全关闭；S4–S7、Cactus robots 替换、Fuwari Content Layer、S1 主题本地 audit（12/12 主题 0 critical / 0 high）、app/admin 差异无缺陷。新增 1 Medium + 4 Low 已逐项处理：
  - Medium：`colophon-themes/README.zh-CN.md` 仍写 Astro 5 / 缺 Constructa / 仍需对齐版本 → 已在主题仓 `196fdda` 同步英文表（Astro 7、补 Constructa、Cactus Node 22、当前 Colophon 1.0.0）。
  - Low：manifest `lang` 仍为 `zh-CN` → **明确处理**：静态 manifest 只能声明一个主语言；保留默认界面主语言 `zh-CN`，description 已中英双语，运行期界面语言/标题由 `html lang` 与 App 切换；作为 U21 接受边界记录于此。
  - Low：验收记录中存在过期 TODO/约数 → 本次回写已刷新；主仓 `pnpm audit` 与 `pnpm audit --prod` 当前均无已知漏洞。
  - Low：Overview 宽屏测试仅源码正则 → 抽出 `web/src/lib/layout-route.ts`（`layoutTab` / `mainClassName`），`web/test/audit-10.test.ts` 直接断言 `""`、`"overview"`、`"posts"`、`"site"` 等路由映射与 `main--wide` 输出。
  - Low：部分公开文档仍教 `npx wrangler` → README / README.zh / `AGENTS.md` §7 / `docs/platform-stats.md` 已统一为 `pnpm exec wrangler`（固定版本 4.176.0）。
  最终结论：G1 已于 2026-12-29 通过；无未关闭的 High/Medium/Low。

## 6. 边界与发布

- G1 已于 2026-12-29 通过；RC-01–RC-10 已于 2026-12-30 在真实生产验证（§4.3）。Chrome（Chromium）已验证，Edge 经用户确认不测（同 Chromium 内核），Firefox / Safari 未验证但显示浏览器支持提示。
- 发布步骤（用户已确认执行）：代码提交 `13c4b41` 已推送并完成同 SHA CI（run `52687507017` success）、干净 Cloudflare 生产部署 `ee795e3c`（`commit_dirty: false`）、`verify-release --sha` 20 项 PASS 与远程健康检查演练（run `52687852852` 创建 #9、run `52687937777` 恢复关闭）。本验收记录提交后的最终文档提交按同一流程再次 push、CI、干净同 SHA 部署与 `verify-release --sha`，随后以该提交创建 `v1.0.0` annotated tag 与 GitHub Release（含中英文摘要、验收链接与已知边界）；发布后用 `gh release view v1.0.0` 与 `git ls-remote --tags` 核对，最终部署 ID / CI / 演练结果记入 Release 与本地 `PLAN.md`。
- 已记录边界：Cloudflare Pages Analytics beacon 仍在 DNT/GPC 下加载（0.8.2 披露）；D1 每日行 365 天懒清理；MCP 建站成功后仍上报匿名 `site_created`；`PLAN.md` 仅本地；历史验收文档不重写；主题剩余 moderate/low 为构建期传递依赖；manifest `lang` 保持默认主语言 `zh-CN`（description 中英双语）；主仓 `pnpm audit` 当前 0 个已知漏洞；`STATS_HASH_SECRET` 已存在并用于生产限流桶，但本轮未执行生产密钥轮换（仅把轮换步骤写入 runbook）；`0003_rate_limits.sql` 已应用到远端 D1，`pages.dev` 无 zone 可挂 WAF 限流，接受应用层 + D1 共享限流；Cloudflare 无 D1 免费额度阈值告警，依赖首周每日人工巡检、D1 与 `/api/stats` 管理看板检查；30 分钟 healthcheck 只探测三个公开静态路径，不覆盖 D1/API 写路径。
