# Colophon 0.7.0 验收记录（全局新手教程）

日期：2026-12-20
基线：`v0.6.13`（tag / Release 同步保留）；本版只做工作台平台级新手教程，不改 `core/` / MCP 业务逻辑 / 主题 / `.site.json` / 服务端，不加数据库或 GitHub 写入口。

## 1. 本地实现与门禁

- **入口**：`web/src/components/HelpButton.tsx` 挂在 `Layout.tsx` 顶栏「更新日志 → 反馈 → 帮助」；`Overview.tsx` 的引导卡新增「开始新手教程 / 重新观看新手教程」按钮，文案由每站 `localStorage` 进度决定。不在登录 / 首次进入自动弹全屏。
- **步骤与状态机**：`web/src/lib/tour.ts` 定义 6 步（`welcome` → `nav-posts` → `new-post` → `editor` → `save-draft` → `publish`）、reducer、路由匹配、`tourStartGate`、每站进度读写、卡片定位与 blocker 几何、`savedTransitionSlug` / `resolveTourTab`。稳定锚点 `data-tour` 分别落在概览标题、侧栏文章入口、「写新文章」链接、`PostEditor` 表单与保存按钮、`Layout` 发布按钮。
- **真实保存信号**：`useApp.savePost` 在 `stageMany` 成功写入待发布区后派发 `POST_SAVED_EVENT`（`web/src/lib/app-events.ts`，detail 带真实 slug）；保存步骤只有在同时收到该事件且观察到编辑器 → 文章列表路由迁移（`savedTransitionSlug`）时才前进，单纯浏览器后退 / 已有待发布草稿 / 校验失败不会推进；重复保存已有文章会以事件里的新 slug 覆盖旧 `savedSlug`。
- **覆盖层与安全**：`web/src/components/TourOverlay.tsx` 挂在 `App.tsx` 根部跨路由保持；半透明灰遮罩 + 四块 blocker 挖空目标，2px 强调色描边 + 光晕、指针与点击涟漪；卡片自动上下左右避让并夹在视口内，大目标停靠右下角不遮标题；目标缺失约 1.8s 后展示重试 / 跳过（发布步骤可回到保存步骤）。`z-index: 45` 低于系统弹窗（`.modal-backdrop` 50 / 冲突 70 / 锁屏 80）；`MutationObserver` + 未保存守卫快照检测任意系统弹窗，弹窗打开时遮罩 `visibility: hidden` 且键盘 / 点击处理暂停，关闭后恢复原步骤；`Esc` 带 IME 组合保护，焦点归还触发元素；`resolveTourTab` 只接管目标首尾与卡片首尾的 Tab，目标内中间项保留原生行为，绝不落到被遮罩挡住的后台控件；编辑步骤「去填写」直达 `#title`。
- **推进语义**：仅手动 / 点击目标 / 真实保存成功 / 到达目标路由推进；`terminal` 发布目标在捕获阶段先结束教程、不阻止真实点击；发布按钮前无自检弹窗且用户明确点击时由原有真实发布流程处理，教程自身不发起发布或内容读写请求；「完成教程」只关闭引导，不清理待发布草稿。启动 / 跨路由走现有 `runGuardedAction` 与 `unsavedGuard`；空白、未保存、离线、锁屏、冲突 / 远端更新（`paused` 卸载遮罩）、刷新与意外路由均安全暂停或退出；刷新不续播。
- **持久化**：`localStorage["colophon.tour.v1.<owner>/<repo>"]` 只记录 `{ outcome: completed | skipped, updatedAt }`；读写异常全部吞掉。
- **测试**：`web/test/tour.test.ts` 新增 15 项纯逻辑 / 几何 / 路由 / 门禁 / 持久化 / 焦点圈闭 / 真实保存信号测试；Web 测试 111 → **126 pass / 0 fail**。
- **文档与版本**：`APP_VERSION` / `mcp/package.json` / `SERVER_VERSION` / MCP server test → `0.7.0`；`web/public/changelog.json` 新增 0.7.0 双语条目；README / README.zh / PLAN / docs README / `web/AGENTS.md` 同步。
- **本地门禁**：`pnpm verify` 通过（arch OK：22 core files；Core 25 文件 / 310 tests；MCP 5 文件 / 82 tests；Web 126 tests；三包 typecheck 与 strict unused；MCP build 与 Web build + SW `colophon-shell-697be28d5394`）。Landing `copy-lint` 0 FAIL / 0 WARN；`layout/check.mjs --sizes 1440x900` exit 0 / no findings。
- **MCP 只读回归**：`pnpm mcp:sync-local` 安装 `~/.config/colophon-mcp/server.mjs`（678584 bytes，SHA-256 `d6db2840f3c67bb3…`，`version: 0.7.0`，`tools: 16`）；`tools/list` 16 个工具名与既有契约一致；`get_site colophon-demo`（`include_content:false, limit:100`）返回 `林小满` / Fuwari / **17 posts / 5 projects / 35 notes** / `lastRun completed success 8d92f94`，无 `post-20261220*` 测试文章；`validate colophon-demo` 为 `ok:true, errors:0, warnings:0, issues:0`。

## 2. 真实生产验收（ego-browser）

- **部署**：开发与验收期间多次上传 Cloudflare Pages 生产项目（`24bab3da`、`8b152ea0`、`c2958bd3`、`382a9e09`），最终生产部署见 §5。验收使用已登录真实账号 `GakkiLov3` / `colophon-demo`，真实生产站 `https://colophonapp.pages.dev/app/`。
- **完整主流程（真实生产浏览器）**：顶栏帮助（从文章页启动会自动先回概览）→ Overview 第 1 步 → 文章 → 写新文章 → 编辑区「去填写」输入标题与正文 → 下一步 → 保存到待发布（鼠标点击高亮目标与「下一步」两条路径均验证）→ 自动回到 `#/posts` 并高亮底部「发布」→ 点「完成教程」只关闭引导，待发布草稿仍在、未发布。另验证从帮助在非概览路由启动会导航回 `#/` 并停在 6 步流程内；完成后 Overview 按钮变为「重新观看新手教程」。
- **目标点击穿透**：在遮罩挖空区内用真实鼠标坐标点击高亮「文章」「写新文章」「保存到待发布」均命中真实控件并推进；点高亮「发布」时教程先退出再把点击交给真实发布流程（见 §3 清理记录）；「完成教程」不触发真实发布。
- **后退 / 保存 / slug**：保存步骤空表单点「下一步」记录失败，700ms 后显示错误与「返回编辑」，不产生 pending；成功后从发布步骤「上一步」回到刚保存文章的 `#/posts/<slug>` 与第 5 步；再次保存可回发布步骤；重走流程保存 A 后回退新建并保存 B，再从发布步骤后退会打开 B 而非旧 A（`POST_SAVED_EVENT` 携带真实 slug 每次都刷新 `savedSlug`）。**反向验证**：先正常保存一篇已有 pending 草稿，再启动教程走到第 5 步清空表单按浏览器后退到 `#/posts`，等待 2.5 秒后仍停在「第 5 / 6 步」并进入目标缺失兜底，绝不跳到第 6 步「准备好了就发布」，原 pending 保持；清理后回到 17 篇干净状态。
- **未保存守卫**：编辑区输入后点「上一步」弹出应用内确认框，教程在弹窗下隐藏且不拦截弹窗按钮；「取消」留在第 4 步并保留输入；「放弃并离开」导航回文章页并回到第 3 步。在未保存文章页点顶栏「帮助」走同一守卫：取消不启动教程且保留输入；放弃并离开后回概览并启动第 1 步。在保存步骤（第 5 步）输入标题与正文后按浏览器后退，弹窗选「保存并离开」：真实保存 pending、回文章页并自动前进到第 6 步；再从发布步骤「上一步」会打开刚保存的 `#/posts/post-20261220-u0fl` 与原文——保存信号不会因弹窗打开被丢弃。
- **系统弹窗**：教程活跃时打开真实「更新日志」弹窗，`.tour-root` 立即 `visibility: hidden`（z-index 45 vs 弹窗 50，`#root` 为 inert），真实鼠标点击弹窗关闭按钮命中弹窗而非 blocker；再次打开后按 Esc 由弹窗处理，关闭后教程恢复原步骤；弹窗关闭不会把焦点从触发元素抢回卡片。
- **焦点 / 键盘 / IME**：卡片 `role="dialog"` `aria-modal="true"`，标题 / 描述 / `aria-live` 内容随步骤更新；Esc 退出并把焦点还给仍存在的帮助按钮（触发元素已卸载时回 `#main-content`）；在编辑步骤「去填写」聚焦 `#title`，Tab 原生从标题移到 slug；目标首项 Shift+Tab 绕回卡片末项「下一步」，目标末项 Tab 绕回卡片首项「关闭教程」，不会落到后台取消 / 保存按钮；合成 `isComposing:true` 的 Esc 不关闭教程，真实 Esc 正常退出。
- **目标缺失兜底**：移除概览标题锚点约 1.8s 后展示「找不到这个位置」/ 全屏 blocker / 重试 / 跳过，恢复锚点后自动恢复高亮；发布步骤移除发布按钮锚点约 1.8s 后展示「还没有待发布草稿…」/ 重试 / 跳过 /「回到保存步骤」，点击可回到已保存文章的第 5 步。
- **离线**：模拟断网后帮助仍可打开，6 步流程可走到保存到待发布（本地 pending 成功）；发布步骤显示离线原因、发布按钮 disabled、无自动发布；点「完成教程」关闭且保留本地草稿；恢复网络、清理本地 pending 并硬刷新后回到 17 篇的干净状态。
- **锁屏暂停恢复**：通过改写本地 `colophon.lease.v1.*` 租约模拟另一标签页接管，`lock-screen` 出现时教程遮罩卸载、帮助按钮禁用；点击「在此处继续」拿回编辑权后教程重新出现并停在原第 1 步。
- **语言 / 明暗 / 动效**：中英文教程文案实时切换（步骤标签、标题、正文、按钮同步）；浅色卡片 `rgb(251,248,241)` / 深色 `rgb(30,38,33)`，均保持可读、无横向溢出；`prefers-reduced-motion: reduce` 下指针动画 `none`、涟漪 `display:none`、卡片过渡 `0s`。
- **响应式（1440×900 / 1024×768 / 768×900 / 390×844）**：四个尺寸第 1 步与第 4 步均 `overflowX = 0`、顶栏无横向溢出、卡片完整位于视口内；编辑步骤卡片不与 `#title` 输入框重叠；768 与 390 截图留档（`tour-768-step4.png`、`tour-390-step4.png` 等本地证据）。
- **刷新 / 路由 / 切站边界**：活跃教程刷新后不自动续播、无残留遮罩、进度不被改写；Step 1 活跃时直接改 hash 到 `#/site`，500ms 后安全退出并记录 skipped；切站 / 退出登录 / 离开工作台通过 `tourScope` / `phase` 变化 `reset` 教程（代码路径 + 单测，未在活跃教程中真实登出，因为顶栏外点击本就被遮罩拦截）。
- **演示站清理**：所有浏览器测试只产生本地 pending 草稿，测试后已清理 `localStorage` 中 `colophon.pending*` 并硬刷新确认 `pubbar=null`、文章计数回到 17；未修改任何主题或站点设置。

## 3. 意外真实发布与清理记录（透明记录）

- 在早期构建 `c2958bd3` 上验证「发布」高亮目标的点击穿透时，真实站 `colophon-demo` 当时无发布前自检警告，点击命中原生「发布」按钮后按真实应用行为直接发布了当时 3 篇临时测试草稿（commit `f1fa3d6c406d6628105d8fa73003574ce1084ceb`，`colophon: update 3 (3 files)`，Actions run `50522657834` success）。
- 发现后立即通过 GitHub Git Data API 在 `main` 上追加**回退提交** `8d92f9402c414302f5f02d437e7a864c5836ecab`（`revert: remove tutorial acceptance test drafts`，tree 恢复为发布前父提交 `7b7415d` 的 tree），未 force push、未改写历史；Actions run `50522725519` success（2026-12-20 18:21:53 UTC 完成）。
- 验证：revert 后 `get_site colophon-demo` 返回 17 posts / 5 projects / 35 notes、无 `post-20261220*` 测试文章、`lastRun completed success 8d92f94`；公开 `https://gakkilov3.github.io/colophon-demo/` 不再出现测试标题；本地 pending 已清空。
- 结论：这次操作是用户/测试明确点击真实发布按钮触发的真实流程，不是教程自动发布；此后验收只在「高亮发布按钮」停止或点「完成教程」，不再真实点发布。

## 4. 独立对抗式复审

- 首次独立只读 subagent 复审结论：**BLOCKED**，发现 High #1 系统弹窗被教程遮罩压住且无法点击、Medium #2 Tab 焦点可从目标逃逸到被遮挡后台控件、Medium #3 IME 组合中的 Esc 误退出教程、Low #4 重走后残留旧 `savedSlug`、Low #5 死代码与缺少纯逻辑测试。
- 首轮修复：`.tour-root` 降至 z-index 45 + DOM 弹窗检测（`MutationObserver`）与守卫快照合并隐藏 / 暂停；`resolveTourTab` 边界圈闭并保留目标内中间项原生 Tab；Esc / Tab 增加 `isComposing` 保护；删除不可能触发的 terminal 分支与未使用 `tour.progress`；新增 Tab 圈闭等单测；卡片聚焦不再在弹窗关闭时抢占焦点。
- 第二轮复审再次发现 Medium：保存步骤在已有待发布草稿时按浏览器后退会被路由变化误判为保存成功并跳到发布步骤；以及 Low：系统弹窗打开的一帧内 `modalOpen` 尚未更新可能被旧 listener 处理。修复：改用 `useApp.savePost` 成功后的真实 `POST_SAVED_EVENT` + 路由迁移双重条件（`savedTransitionSlug`，移除基线差集推断）；keydown / click / 保存效果与聚焦前增加同步 `systemModalPresent()` DOM 检查，消除一帧竞态。
- 第三轮复审确认无阻塞项（**PASS**），另指出一个 Low：保存步骤里通过未保存守卫「保存并离开」时，成功事件因 `modalOpen` 为 true 被 listener 丢弃，路由到达后会进入目标缺失兜底而不是直接前进。修复：保存事件监听只要求 `step.id === "save-draft"`，不再因弹窗打开丢弃成功信号；前进效果仍在弹窗关闭且观察到路由迁移后执行。生产复验：第 5 步填写完整标题与正文 → 浏览器后退 → 保存并离开 → 自动到第 6 步，后退打开刚保存文章；随后清理本地 pending 硬刷新回 17 篇。
- 修复后在生产浏览器复验：系统弹窗打开时教程隐藏 / 弹窗真实可点 / 关闭恢复、焦点边界圈闭、IME Esc 不退出、真实 Esc 退出、正常保存推进与后退打开刚保存文章、已有 pending + 浏览器后退不推进、A/B 重走打开 B、保存步骤「保存并离开」推进；本地 `pnpm verify`（126 Web tests）与 Landing 检查通过。最终复审结论：**PASS**（无剩余阻塞项；上述 Low 已在复审后修复并生产复验）。

## 5. 最终提交、部署与发布

- **代码提交**：`8b25913`（`feat(web): add guided new-user tour from studio to publish (0.7.0)`）推送 `origin/main`；App CI run `50525957008` **success**（test job completed / success）。
- **Cloudflare Pages 最终生产部署**：`npx wrangler pages deploy dist --project-name colophonapp`，Deployment `2aad4c25`（预览 `https://2aad4c25.colophonapp.pages.dev`，生产 `https://colophonapp.pages.dev`）；构建产物 `assets/app-DAvLRiX0.js` / `assets/app-BQT3vIbp.css`，SW 缓存 `colophon-shell-697be28d5394`。
- **生产发布物验证**：`https://colophonapp.pages.dev/changelog.json` 首条为 `0.7.0`；`/mcp/colophon-mcp.mjs` 含 `sn="0.7.0"`；`/app/` 引用上述最终产物；根落地页以 `</html>` 收尾。最终部署上复跑生产冒烟：帮助按钮可用、Overview 按钮显示「重新观看新手教程」、第 1 步四块 blocker + 高亮 + `overflowX=0`、下一步到第 2 步、跳过退出并写入 `skipped`、pending 数量保持 0。
- **0.6.13 收尾**：`v0.6.13` tag 指向 `42eea0d`（`git ls-remote --tags origin v0.6.13` 核对一致）并已创建 GitHub Release `https://github.com/GakkiLov3/colophon/releases/tag/v0.6.13`；历史 tag 不移动。
- **0.7.0 发布同步**：最终文档提交推送并 CI 成功后同步创建 `v0.7.0` tag 与 GitHub Release（中文 / 英文摘要、验收链接与已知边界），并用 `git ls-remote --tags origin v0.7.0` 与 `gh release view v0.7.0` 核对 tag 指向最终已验证提交与 Release 页面可访问。
- **独立复审**：最终只读 subagent 复审结论 **PASS**；复审中提出的最后一项 Low（保存步骤「保存并离开」丢弃保存信号）已在复审后修复并完成生产复验（见 §4）。

## 6. 仍保留的边界

- **纯浏览器呈现单渠道例外（AGENTS §5.1 第 1 类）**：本版是工作台浏览器呈现与交互能力，没有新增或修改 MCP 工具、协议或写入语义；浏览器侧完成真实生产验收，MCP 侧按计划做只读回归（版本 0.7.0 / 16 工具 / `get_site` / `validate`），并记录「无对应 MCP 协议变化」。
- **真实冲突 / 远端更新**：暂停逻辑与锁屏 / 系统弹窗共用 `paused` / `modalOpen` 卸载遮罩路径；本机未通过改写远端仓库制造真实 merge conflict，只验证了锁屏接管恢复、守卫弹窗与更新日志弹窗。
- **未做的范围**：不包含登录 / Setup 建站教程、发布完成后的继续引导（构建进度 / 打开站点 / PWA）、Theme / Site / MCP / History 分页面 mini-tour、首次访问轻提示；这些保留在 0.7.1+ 候选。
- **主题 / 仓库边界**：未修改 `colophon-themes` 与 11 套主题源码；`colophon-demo` 除上述已回退的 3 篇临时草稿外无内容变化；历史 tag 不移动。
