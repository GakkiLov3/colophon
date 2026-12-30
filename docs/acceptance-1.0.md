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

- G1 已于 2026-12-29 通过；Chrome（Chromium）已验证，Edge 经用户确认不测（同 Chromium 内核），Firefox / Safari 未验证。
- 发布步骤：本验收文档随最终代码提交推送后，以该提交创建 `v1.0.0` annotated tag 与 GitHub Release（含中英文摘要、验收链接与已知边界），发布后用 `gh release view v1.0.0` 与 `git ls-remote --tags` 核对。
- 已记录边界：Cloudflare Pages Analytics beacon 仍在 DNT/GPC 下加载（0.8.2 披露）；D1 每日行 365 天懒清理；MCP 建站成功后仍上报匿名 `site_created`；`PLAN.md` 仅本地；历史验收文档不重写；主题剩余 moderate/low 为构建期传递依赖；manifest `lang` 保持默认主语言 `zh-CN`（description 中英双语）；主仓 `pnpm audit` 当前 0 个已知漏洞。
