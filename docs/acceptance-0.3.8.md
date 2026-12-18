# Colophon 0.3.8 验收记录

> 文档状态：历史记录（对应版本快照）；当前定位与有效规则以 [AGENTS.md](../AGENTS.md)、[PLAN.md](../PLAN.md) 为准，文档索引见 [docs/README.md](./README.md)。

> 这个文件保留 v0.3.8 **并发保护**（同浏览器多标签页协调 + 多设备乐观并发）的可复现证据：命令、测试数、代码提交、生产部署、真实浏览器交互记录与每个子阶段的对抗式验收结论。
> 计划与当前路线图见 [PLAN.md](../PLAN.md)，架构约束见 [AGENTS.md](../AGENTS.md)。

## 0. 交付物

| 项 | 地址 / 标识 |
|---|---|
| 应用 | <https://colophonapp.pages.dev/app/>（本次部署 <https://5266571d.colophonapp.pages.dev>） |
| 应用仓库 | <https://github.com/GakkiLov3/colophon> |
| 生产验收站 | <https://gakkilov3.github.io/colophon-036-test/>（真实 GitHub Pages 仓库，使用真实 GitHub API 提交模拟第二台设备） |
| 代码提交 | `5016ad2dc4e296321befd5809c8bc310f4525bc8`（`feat: protect concurrent edits across tabs and devices`，已推送 `origin main`） |
| 部署产物 | JS `assets/app-DlIrcgDd.js`、CSS `assets/app-ChCDtNBe.css`；线上含 `colophon.lease.v1.` / `colophon.pendingBase.v1.` / `此网站正在另一个标签页编辑` / `.lock-screen` / `.conflict-modal` / `.remote-update` |
| 验收文档提交 | 本文件（随后提交） |

架构边界保持不变：**没有**服务端锁、数据库、会话、实时协同、行级 diff 合并；GitHub 仓库仍是唯一事实来源。

---

## 1. 实现摘要

### 1.1 Core 提交层并发保护

- 新增 `core/src/concurrency.ts`：
  - `getBranchHead` 读取分支当前 HEAD。
  - `CommitConflictInfo` 描述 `expectedParentSha`、`currentParentSha`、`localPaths`、`remotePaths`、`conflictingPaths`、`nonConflictingPaths`、`remoteOnlyPaths`；目录树被截断或读取失败时 `conservative: true`，所有本地路径保守按冲突处理。
  - `inspectCommitConflict` 比较预期 HEAD 与当前 HEAD 的 Git tree 变更路径；HEAD 未变返回 `null`。
  - `isCommitConflict` 识别 `commit_conflict` 错误。
- `publish`、`updateOptions`、`applyTheme` 接受 `CommitOptions`（`expectedParentSha` / `conflictMessage`）。传入 `expectedParentSha` 时**不静默重试**；HEAD 不匹配或 PATCH 遇到非快进都抛 `commit_conflict`，`details.localPaths` 给出本地改动路径，供 Web 精确分析冲突。
- 不传 `expectedParentSha` 的旧调用保持原有两次尝试与旧文案；回退 `rollbackTo` 继续用 `plan.baseSha` 作 `expectedParentSha`，并给出明确过期提示。
- `SiteState.headSha` 记录读取时的分支 HEAD：
  - GraphQL 使用 `ref(qualifiedName: refs/heads/<site.branch>)` 而不是 `defaultBranchRef`，避免分支不一致。
  - REST fallback 先固定 `headSha`，之后所有文件都用 `?ref=<headSha>` 读取，保证 `headSha` 与内容来自同一个不可变快照。

### 1.2 Web 同浏览器多标签页协调

- 新增 `web/src/lib/tabSync.ts`：
  - 按站点（owner/repo 忽略大小写）的租约 `colophon.lease.v1.<owner>/<repo>`，记录 `{ tabId, expiresAt, epoch }`；TTL 6 秒，心跳 2 秒。
  - `claimLease` 写入后短暂 settle 再回读校验；强制接管递增 `epoch`，旧持有者无法续约或释放新租约。
  - `BroadcastChannel`（`colophon.studio.v1`）与 `storage` 事件双通道；消息类型覆盖 site / pending / publish / lease / remote。
- `web/src/lib/pending.ts` 新增草稿基准 HEAD（`colophon.pendingBase.v1.<owner>/<repo>`）：首次暂存草稿时记录，刷新远端状态不会改掉基准；清空草稿同时清 base，避免基于旧 HEAD 的草稿在刷新后被误当成最新草稿。
- `useApp`：
  - 同一站点同一时刻仅一个标签页持有编辑租约；其他标签页显示全屏阻断层「此网站正在另一个标签页编辑」、另一个标签页的草稿数与发布进度，可点「在此处继续」强制接管，旧页立即进入阻断态并保留已挂载表单。
  - 所有写操作（暂存、发布、设置保存、主题切换、图片上传、回退）在申请租约前/后检查 `ownsActiveLease`，非持有者被拒绝。
  - 暂存草稿时重新读取 `localStorage` 最新草稿并按 path 合并，广播同步；阻断页接管后从 storage 恢复最新草稿，不会用旧内存覆盖。
  - 站点切换广播：活动页切站后阻断页跟随但延迟约 700ms 让发起者先拿租约；活动页收到其他标签页切站只显示通知，不自动切换覆盖正在编辑的表单。
  - 发布进度通过消息广播；阻断页遮罩显示「另一个标签页正在发布（阶段）…」。
  - 2 秒心跳续约；页面隐藏/失焦后失联的租约过期可被其他页自动接管；`pagehide` 只释放自己的租约（校验 `tabId + epoch`）。

### 1.3 Web 多设备乐观并发、冲突与远端提示

- 待发布草稿保留其基准 HEAD（`pendingBase`），刷新远端后发布仍以草稿创建时的 HEAD 为预期，避免漏检同文件冲突。
- 发布 / 保存站点设置 / 换主题统一带 `expectedParentSha`。`commit_conflict` 后调用 `inspectCommitConflict` 分析路径：
  - 远端仅修改其他文件 → 弹窗说明无重叠，按钮「稍后处理 / 合并并发布」；确认后基于最新 HEAD 合并提交。
  - 同一文件两边都改 → 弹窗列出冲突路径，按钮「使用远端版本 / 稍后处理 / 保留我的版本」；不做行级自动合并，稍后处理保留草稿/表单。
  - 保留我的版本：以最新 HEAD 重试；设置保存由 core 重新读取最新 `site.json` 后合并该次修改的 key，不丢远端其他 key。
  - 使用远端版本：发布丢弃冲突路径对应草稿、保留互不冲突的草稿并刷新远端内容；设置/主题放弃本地冲突修改并重新加载。
- `updateOptions` 返回 `UpdateOutcome`（`saved | remote | later | failed`），站点设置页与主题页只在 `saved` 显示已保存，`saved | remote` 清除 dirty。
- 远端更新提示：窗口 `focus` / `visibilitychange` 可见时（活动租约、非忙碌、节流）调用 `getBranchHead`；HEAD 前进只显示 `.remote-update` 提示横幅「仓库有新提交，可能来自另一台设备或 GitHub。刷新网站可获取最新内容；正在编辑的表单不会被自动覆盖。」，不自动 `loadState` / 不覆盖表单；点击「刷新网站」才主动刷新并保留草稿。
- **打开中的表单基准（0.3.8 复审后加固）**：`PostEditor` / `ProjectEditor` / `ProfileEditor` 挂载时通过 `beginFormSession()` 记录打开时的 HEAD（`formBaseRef`），不随手动刷新或远端加载前进；新草稿基准按 `existingBase → formBase → state.headSha` 选择（`web/src/lib/concurrency-rules.ts`）。因此「打开编辑页 C0 → 远端提交 C1 改同一文件 → 点刷新网站 → 保存草稿 → 发布」仍以 C0 为 `expectedParentSha`，触发同文件冲突而不是用 C1 直接覆盖。
- **自身提交推进基准（0.3.8 复审后加固）**：core `updateOptions` 返回 `{ previousSha, commitSha, files }`，`uploadImage` 的 `UploadImageOptions.onCommitted` 回调返回同一信息。只有自身新提交的父提交正是当前草稿/表单基准时才推进基准（避免单标签页保存设置/上传图片后的假冲突）；若自身提交已基于更新的远端提交，则保留旧基准继续做冲突检查。发布成功后剩余草稿仅在本次 `expectedParentSha` 等于原基准时推进，否则保留原基准。
- **异步租约保护（0.3.8 复审后加固）**：发布、设置保存、换主题、回退、上传、冲突重试在每次 await 与提交前重新检查租约是否仍归自己；丢失租约的旧标签页不再写共享 pending / base、不广播发布进度、不 `loadState` 覆盖接管页，并在构建轮询中及时退出。`loadState` 丢弃过期站点响应，`restorePending` 只读取目标站点 storage，不再从旧内存回填草稿（修复切站草稿泄漏）。
- **阻断层与表单**：全屏锁定时给应用其余子树设置 `inert`、把焦点移到锁屏卡片/「在此处继续」并实现 Tab 陷阱；锁屏卡片内同时显示同步通知、pending 数量与另一个标签页的发布进度。编辑器保存/删除返回布尔值，租约失效时不丢表单、不清 dirty、不跳转；跟随切站时把 blocked 标签页路由重置到 `#/` 并按站点重挂载页面，避免旧站点表单被保存进新站点。`pageshow`（bfcache）重新申领租约，强制接管对旧心跳回写做最多 3 次 settle 重写。
- 回退继续用 `plan.files.baseSha` 作为 `expectedBaseSha`；HEAD 前进时被 core 拒绝，History 模态保留并显示「仓库刚才有新提交，回退清单已过期，请关闭后重新比对。」。
- 阻断遮罩、远端横幅、普通 notice、冲突弹窗均接入 `Layout.tsx`；中英文双语 key 完整；冲突弹窗和锁屏均做焦点陷阱；缓存版本升到 2 避免旧缓存缺少 `headSha`；窄屏样式可用。

---

## 2. 本地可复现检查

```bash
cd /Users/gyk/GitHubProjects/Colophon
pnpm --filter @colophon/core typecheck
pnpm --filter @colophon/core test
pnpm --filter @colophon/web typecheck
pnpm --filter @colophon/web test
pnpm --filter @colophon/web build
```

| 命令 | 结果 |
|---|---|
| `core: typecheck` | 通过 |
| `core: test` | 12 个测试文件、**167 项测试全部通过**（新增 `concurrency.test.ts` 10 项；graphql 6、site 16、publish 6 等包含 headSha / stale HEAD / localPaths 覆盖；`updateOptions` 返回值与 `uploadImage` 的 `onCommitted` 回调也有断言） |
| `web: typecheck` | 通过 |
| `web: test` | `node --test test/*.test.ts`：**26 项测试全部通过**（`tab-sync.test.ts` 7 项：pending+base 清理、租约阻塞/过期、强制接管与 epoch、续约、并发 claim、强 takeover 对旧心跳回写重写、siteKey 解析；新增 `concurrency-rules.test.ts` 5 项：草稿基准选择、自身提交父 SHA 推进门控、发布保留构建期间新草稿、剩余草稿基准、采用远端只丢冲突路径） |
| `web: build` | 通过（仅既有 >500 kB chunk 提示） |

---

## 3. 对抗式验收（每个子阶段独立 subagent）

| 子阶段 | 验收结论 | 发现 → 处理 → 复审 |
|---|---|---|
| Phase 1：core 并发原语与提交层 | **PASS**（复审通过） | 首轮 **BLOCKED** 1 项：REST fallback 先读内容后取 HEAD，读期间远端前进会拼出“新 HEAD + 旧内容”，导致 stale diff 被放行。修复：先 `getBranchHead` 固定 HEAD，再以 `?ref=<headSha>` 读取全部文件；同时修复 GraphQL 使用 `ref(qualifiedName)`、保留无 `expectedParentSha` 时旧重试与旧文案、补 `localPaths` details、补 REST/headSha/applyTheme stale 测试。复审 subagent `ses_d8340eb1dffebhIjagtFXZNtUA` 返回 **PASS**，无剩余阻断。 |
| Phase 2：同浏览器多标签页协调 | **PASS**（复审通过） | 首轮 **BLOCKED** 4 项：① 租约丢失后旧标签页的发布/设置/主题/回退/冲突重试仍可能写共享 pending 或提交；② 切站/跟随站点时 `restorePending` fallback 把旧站点草稿泄漏到新站点；③ blocked 标签页跟随切站后编辑器/资料页仍保留旧站点本地表单；④ 锁屏遮罩无焦点陷阱/背景 `inert`，且 blocked 提示与 pending 数被遮住、编辑器保存失败仍清 dirty/跳转。修复：所有异步写路径与轮询复查 `ownsActiveLease`，失租不写共享存储/不广播/不覆盖接管页；移除旧内存 pending 回填，只读目标站点 storage 且仅持租约时可写；`handlePeerSite` 清本页内存旧 pending + `resetHashRoute()`，Router 按站点重挂载页面；锁屏设置背景 `inert` + 焦点陷阱 + 卡内展示 notice/pending/peer 发布进度；保存/删除返回 boolean，编辑器失败保留表单；另补 `pageshow` bfcache 重新申领、强接管对旧心跳回写的 3 次重写与测试、owner 变化清 peerPublish。复审 subagent `ses_d832f8615ffesY9UQacFja52bH` 返回 **PASS**，web 26 测试与本地浏览器证据通过；残余非阻断：连续快速切站时 blocked 跟随可能只跟到前一站、`pendingKey` 大小写未统一、发布进度无 storage 兜底。 |
| Phase 3：多设备并发 / 冲突 / 远端提示 | **PASS**（复审通过） | 首轮 **BLOCKED** 3 项：① 刷新/上传图片推进 state HEAD 后打开中的编辑表单仍用旧内容，保存草稿会以新 HEAD 为基准静默覆盖远端同文件改动；② Web 测试只覆盖租约/pending 辅助函数，未覆盖 Phase 3 新规则；③ 单标签页保存设置/上传图片后旧 pending base 造成假冲突。修复：表单挂载记录 `formBaseRef`（`beginFormSession`）并让新草稿基准按 `existingBase → formBase → stateHead` 选择；core `updateOptions` 返回 `CommitResult`、`uploadImage` 增加 `onCommitted` 回调，`adoptOwnCommit` 仅在自身提交父 SHA 等于当前基准时推进；新增 `web/test/concurrency-rules.test.ts` 5 项与 core 返回值/回调断言；另修复发布后远端横幅未及时清除、采用远端刷新失败误报、旧缓存缺 headSha（cache v2）、冲突弹窗焦点陷阱。复审 subagent `ses_d832f8615ffdByBCqx2bOKQqEq` 返回 **PASS**，验证 core 167 / web 26 测试与浏览器证据；遗留非阻断：GraphQL 单查询 ref/内容快照理论竞态、缺 `headSha` 时退回旧重试语义、合并提交后旧基准可能多一次安全合并确认。 |
| Phase 4：生产部署与证据审阅 | **PASS**（独立 subagent 审阅通过） | subagent `ses_d8304d83fffeWpS1N7U7FOeGgm` 独立核验：`main` HEAD = `5016ad2` 且与 `origin/main`/GitHub 一致；工作树仅文档变更；线上 `app-DlIrcgDd.js` / `app-ChCDtNBe.css` 与本地 `web/dist/assets/` 逐字节一致；`GakkiLov3/colophon-036-test` 最终 HEAD `2a2a5be` 与测试前 `6a50570` 净 diff 为空（`files: []`），所有引用 commit SHA / Actions run `49712944851` success / 线上恢复后的路由 200 均已核对；复跑 core 167 / web 26 测试与两侧 typecheck 通过；确认无新增调试后门、无服务端锁/数据库/会话/行级合并等越界；无阻断证据缺口。仅记录非阻断文档措辞（回退报错引号标点、fixture 字段摘要），已在本文件修正；已知边界见 §6。 |

---

## 4. 本地真实浏览器验证（部署前）

工具：本机 `ego-browser`（真实 Chromium），驱动本地 Vite 开发服务器 `http://127.0.0.1:5173/app/`，登录真实 GitHub 账号（`/opt/homebrew/bin/gh auth token` 注入 `sessionStorage["colophon.token"]`），站点仓库 `GakkiLov3/colophon-036-test`；远端改动通过真实 GitHub Contents API 提交到同一仓库模拟另一台设备；每轮测试结束恢复 fixture 原始内容。

| 场景 | 操作 | 结果（实测） |
|---|---|---|
| 双标签租约阻断 | p1 进入站点；同任务打开 p2 进入同一站点 | p1 活动；p2 显示全屏 `.lock-screen`「此网站正在另一个标签页编辑」与「在此处继续」 |
| 强制接管与旧页通知 | p2 点击「在此处继续」 | p2 变为活动；p1 变为阻断态（同一遮罩/文案） |
| 草稿跨标签同步 | p2 将 `hello-world.md` 标题改为 `Local conflict 038` 并「保存到待发布」；阻塞中的 p1 观察后接管并打开编辑页 | localStorage `pending` 与 `pendingBase`（`ee2a1d06…`）；p1 阻断徽标显示 `1 处改动待发布`；接管后编辑页显示同步标题 |
| 站点切换同步 | 活动 p2 通过顶栏 SiteSwitcher 切到 `colophon-035-test` | p1 自动跟随，顶栏 URL 更新为 `gakkilov3.github.io/colophon-035-test`，仍被 p2 租约阻断；`colophon.site` 同步更新 |
| 发布进度同步 | 活动 p1 暂存并发布 `hello-world.md` | 阻断页 p2 显示「另一个标签页正在发布（排队中）…」；真实 commit 落地，GitHub 上标题为 `Peer publish sync 038`（测试后恢复） |
| 远端更新提示不覆盖表单 | p1 打开 `hello-world.md`，标题输入框改为未保存的 `Unsaved form stays`；通过 GitHub API 修改同文件为 `Remote conflict 038`；触发窗口 `focus` | `.remote-update` 横幅出现：「仓库有新提交，可能来自另一台设备或 GitHub。刷新网站可获取最新内容；正在编辑的表单不会被自动覆盖。」；输入框值仍为 `Unsaved form stays` |
| 同文件冲突：保留我的版本 | 本地草稿标题 `Local conflict 038`；远端先提交 `Remote conflict 038`；点击发布；选择「保留我的版本」 | 弹窗「远端有新提交，发布前请确认」，列出 `src/content/posts/hello-world.md` 与三个按钮；重试提交成功，GitHub 文件标题变成 `Local conflict 038` |
| 同文件冲突：使用远端版本 | 本地草稿 `Local should be discarded 038`；远端提交 `Remote wins 038`；发布冲突选「使用远端版本」 | 弹窗关闭，pending 清空，未产生本地覆盖提交（main HEAD 仍等于远端提交 `38217a1`），文章列表刷新为 `Remote wins 038` |
| 同文件冲突：稍后处理 | 本地草稿 `Local later 038`；远端提交 `Remote later 038`；发布冲突选「稍后处理」 | 弹窗关闭，pending 仍为 1 条且 base 保留，显示 notice「已保留你的本地草稿。冲突还没有解决，再次发布时会重新提示。」，远端 HEAD 仍为远端提交 |
| 不同文件合并确认 | 本地草稿改 `wysiwyg-live.md` 标题 `Local different file 038`；远端改 `hello-world.md` 标题 `Remote different file 038`；发布 | 弹窗「远端只改了其他 1 个文件，和你的改动没有重叠。可以基于最新版本合并后继续。」按钮「稍后处理 / 合并并发布」；合并后两文件在 GitHub 上分别为各自标题，两边都保留 |
| 设置保存冲突 | 主题页把每页文章数改为 `3`；远端提交 `site.json` 增加 `lang: "en"`；点击「保存设置」；冲突选「保留我的版本」 | 弹窗「远端有新提交，设置还没有保存」，冲突文件 `src/data/site.json`，三按钮；合并后 `site.json` 同时保留 `postsPerPage: 3` 与 `lang: "en"` |
| 主题切换冲突 | 远端提交修改 `site.json`；点击「更新主题文件」；冲突选「使用远端版本」 | 弹窗「远端有新提交，主题还没有切换」，列出 `src/data/site.json`，三按钮；取消后 main HEAD 仍等于远端提交，无本地覆盖 |
| 回退 HEAD 拦截 | History 打开某历史版本的「回到这一版」确认框并勾选确认；远端先提交修改 `site.json`；点击「回退并发布」 | 模态内出现可操作错误「仓库刚才有新提交，回退清单已过期，请关闭后重新比对。」；main HEAD 仍等于远端提交，无覆盖 |
| 刷新后旧表单不静默覆盖（复审修复验证） | 打开 `hello-world.md` 编辑页（HEAD `0580153`）；远端提交改为 `Remote refresh 038`；触发 focus 显示提示并点「刷新网站」；表单输入仍为旧值 `第一篇文章`；改标题 `Local stale form 038` 保存草稿；回概览发布 | 刷新后横幅消失、标题输入仍是旧值；pending base 仍为刷新前 HEAD `0580153`（不是远端新 HEAD）；发布弹出同文件冲突弹窗「远端有新提交，发布前请确认」，列出 `src/content/posts/hello-world.md` |
| 自身设置保存不产生假冲突（复审修复验证） | 先保存 `hello-world.md` 草稿（base `head0`）；主题页把 `postsPerPage` 改为 `3` 保存；等 `site.json` 提交落地；回概览发布 | `postsPerPage: 3` 提交后 pending base 自动推进到新 main HEAD，草稿仍在；发布无冲突弹窗、无额外确认，pending 清空，远端标题为 `Pending before settings 038` |
| 自身上传图片不产生假冲突（复审修复验证） | 先保存 `hello-world.md` 草稿（base `head0`）；重新打开编辑页，通过封面「上传」上传 `/tmp/v038-tiny.png`（生成 `Pending-before-upload-038-*.png`）；等上传提交落地；回概览发布 | 上传提交后 pending base 推进到新 main HEAD；发布无冲突弹窗，pending 清空，远端标题为 `Pending before upload 038`（测试后已恢复文章并删除测试图片提交） |
| 发布在途被接管不覆盖新草稿（复审修复验证） | p1 点击发布前通过 CDP 注入脚本暂停其下一次 `fetch`；点击发布显示「排队中」后 p2 强制接管并保存 `wysiwyg-live.md` 草稿 `B draft survives 038`；释放 p1 请求 | 远端真实落地 p1 的提交 `In-flight publish 038`；p1 保持锁屏阻断；p2 的 `wysiwyg-live.md` 仍在 localStorage pending 中，没有被 p1 的 `finishPublish` 清空 |
| 冲突重试前失租不提交（复审修复验证） | p1 打开同文件冲突弹窗；p2 接管并保存 `wysiwyg-live.md` 草稿；对 p1 阻断层下隐藏的「保留我的版本」按钮执行程序化点击 | main HEAD 仍等于远端冲突提交，p1 仍被阻断，p2 新草稿仍在 pending 中（冲突重试循环的租约检查生效） |
| 跟随切站不泄漏草稿/旧表单、锁屏可访问（复审修复验证） | p1 在站点 X 保存 pending；blocked p2 停在 `#/posts/hello-world` 且本地输入改为 `Unsaved old X form`；p1 通过 SiteSwitcher 切到 Y（`colophon-035-test`）；等 p2 跟随完成；p2 再接管 | p2 锁屏卡片显示「已同步另一个标签页切换的网站：colophon-035-test」与旧站待发布数量在切站前；切站完成后 p2 URL 为 Y、hash 重置 `#/`、旧编辑输入消失、`pendingY=null`、`body.inert=true`、`topbar.inert=true`、焦点在「在此处继续」按钮；接管后 `h1=你的名字`、`body.inert=false`、pending 徽标为空 |

---

## 5. 生产部署与真实浏览器验收

- 部署命令（`/Users/gyk/GitHubProjects/Colophon/web`，构建提交 `5016ad2`）：

```bash
pnpm build
npx wrangler pages deploy dist --project-name colophonapp --branch main
```

- Wrangler 输出：`✨ Deployment complete!` → <https://5266571d.colophonapp.pages.dev>；生产别名 <https://colophonapp.pages.dev/app/> 已验证加载上述 JS/CSS；落地页标题 `Colophon · 把你想说的，写成自己的网站`。
- 生产浏览器：本机 `ego-browser` 真实 Chromium，空间独立创建并在 `finally` 中 `task.finish({ keep: [] })` 关闭；登录真实 GitHub 账号（token 仅注入该页 `sessionStorage`），站点 `GakkiLov3/colophon-036-test`；通过 GitHub REST Contents API 推送真实远端提交模拟第二台设备，并在 `finally` 中恢复 fixture。

| 场景 | 生产操作 | 结果与证据 |
|---|---|---|
| 部署新资源 | `curl` 获取 `/app/` 与引用 JS/CSS | JS `app-DlIrcgDd.js` 含 `colophon.lease.v1.`、`colophon.pendingBase.v1.`、`此网站正在另一个标签页编辑`；CSS `app-ChCDtNBe.css` 含 `.lock-screen`、`.conflict-modal`、`.remote-update` |
| 双标签阻断与接管 | p1 进入站点；p2 同站点打开 | p1 active；p2 lock 标题「此网站正在另一个标签页编辑」，焦点在「在此处继续」按钮，`body.inert=true`、`topbar.inert=true`；p2 点击接管 → p2 active、p1 进入阻断态 |
| 草稿同步 | p2 接管后将 `wysiwyg-live.md` 标题改为 `Prod draft sync 038` 并保存草稿；p2 回概览；p1 观察后接管并打开该文章编辑页 | pending 记录 `src/content/posts/wysiwyg-live.md`；阻断中的 p1 锁屏卡片出现 `1 处改动待发布`；p1 接管后编辑页 `#title` 值为 `Prod draft sync 038` |
| 跨标签发布状态 + 单标签发布回归 | p1 在概览点击发布；观察 p2 锁屏卡片 | p2 显示「另一个标签页正在发布（排队中）…」；真实 commit `7387cb8` 落地，GitHub 文件标题变为 `Prod draft sync 038`；pending 清空；GitHub Actions run `49712944851` 为 **success**；之后恢复提交 `d8facb2` |
| 跟随切站、pending 隔离、旧表单重置、锁屏可访问 | p1 在站点 X（036）暂存 `hello-world.md` 草稿；blocked p2 路由到 `#/posts/hello-world` 并在本地输入 `Unsaved old X form prod`；p1 通过 SiteSwitcher 切到站点 Y（`colophon-035-test`） | p2 自动跟随：picker 为 `gakkilov3.github.io/colophon-035-test`、hash 重置 `#/`、旧编辑输入消失、`pendingY=null`、站点 X 的 pending 仍保留、锁屏卡片显示「已同步另一个标签页切换的网站：colophon-035-test」、`body.inert=true`、焦点在「在此处继续」；p2 接管后 `h1=你的名字`、`body.inert=false`、无旧 pending 徽标（测试后清理本地测试 storage，未改远端） |
| 远端更新提示不覆盖编辑中表单 + 刷新后旧表单基准 | p1 保存 `hello-world.md` 草稿 `Prod local conflict 038`（base `d8facb2`），重新打开编辑页输入未保存值 `Prod unsaved form 038`；远端提交 `d5a50e1` 改同文件为 `Prod remote conflict 038`；触发 `focus` | `.remote-update` 横幅出现「仓库有新提交，可能来自另一台设备或 GitHub。刷新网站可获取最新内容；正在编辑的表单不会被自动覆盖。」；刷新前后 `#title` 都是 `Prod unsaved form 038`；点「刷新网站」后再保存草稿，pending base 仍是 `d8facb2`（不是 `d5a50e1`） |
| 同文件冲突：稍后处理 | 上一步草稿在概览点击发布，弹窗点「稍后处理」 | 弹窗标题「远端有新提交，发布前请确认」，正文列出 `src/content/posts/hello-world.md` 与三按钮「使用远端版本 / 稍后处理 / 保留我的版本」；选择后 notice「已保留你的本地草稿。冲突还没有解决，再次发布时会重新提示。」；pending 仍含该文件、base 仍为 `d8facb2` |
| 同文件冲突：使用远端版本 | 再点发布 → 冲突弹窗选「使用远端版本」 | 弹窗关闭，pending 与 pendingBase 清空；main HEAD 仍为远端 `d5a50e1`，远端标题保持 `Prod remote conflict 038`，无本地覆盖；测试后恢复 `148e65c` |
| 同文件冲突：保留我的版本 | p1 保存本地草稿 `Prod keep mine 038`；远端提交 `a38276f` 改为 `Prod remote keep 038`；发布弹窗选「保留我的版本」 | 弹窗三按钮并要求同文件冲突；重试提交 `8b28234` 落地，远端标题变为 `Prod keep mine 038`，pending 清空；测试后恢复 `5046c19` |
| 不同文件合并确认 | 本地草稿改 `wysiwyg-live.md` 标题 `Prod different local 038`；远端提交 `ca560dc` 只改 `hello-world.md` 为 `Prod different remote 038`；发布 | 弹窗正文「远端只改了其他 1 个文件，和你的改动没有重叠。可以基于最新版本合并后继续。」按钮「稍后处理 / 合并并发布」；确认后 pending 清空，GitHub 上两文件分别为 `Prod different remote 038` 与 `Prod different local 038`，两边都保留；测试后恢复 `5046c19` / `275458b` |
| 设置保存冲突 | 主题页本地把 `postsPerPage` 改为 `2`；远端提交 `2efff62` 只把 `site.json` 的 `lang` 改为 `en`；点「保存设置」 | 弹窗「远端有新提交，设置还没有保存」，冲突文件 `src/data/site.json`；选「保留我的版本」后提交 `79fb60d` 落地，远端 `site.json` 同时保留 `postsPerPage: 2` 与 `lang: "en"`；测试后恢复 `ca936d4` |
| 主题切换冲突 | 点击「更新主题文件」开始上传；等待上传期间远端提交 `cf57226` 修改 `site.json` 的 `lang` | 上传完成后弹出「远端有新提交，主题还没有切换」，冲突文件 `src/data/site.json`；选「使用远端版本」后弹窗关闭，main HEAD 仍为 `cf57226`，远端 `lang` 保持 `en`，无本地覆盖提交；测试后恢复 `4d32c49` |
| 回退 HEAD 拦截 | History 打开第 2 条历史（`cf57226`，会覆盖 `src/data/site.json`）的「回到这一版？」确认框并勾选确认；远端提交 `62e7f78` 修改 `site.json`；点「回退并发布」 | 模态仍打开，显示可操作错误「仓库刚才有新提交，回退清单已过期，请关闭后重新比对。」；main HEAD 仍等于远端 `62e7f78`，无覆盖；测试后恢复 `2a2a5be` |

- 生产测试结束状态：`GakkiLov3/colophon-036-test` main HEAD `2a2a5be`（fixture 恢复提交）；`hello-world.md` 标题 `第一篇文章`、`wysiwyg-live.md` 标题 `所见即所得实测`、`site.json` 的已测字段为 `{ lang: "zh_CN", postsPerPage: 1, themeColorHue: 200 }`（其余未改动字段保持原值，`6a50570..2a2a5be` 净 diff 为空）；`public/uploads/` 无测试新增文件；生产验收任务空间全部关闭，`listTaskSpaces()` 仅剩用户自有空间。
- 注：生产测试中冲突/恢复提交会因 GitHub Actions 同分支 concurrency 取消旧运行（如 `8b28234`、`79fb60d` 的部署运行被后续测试提交取消）；用于验证发布的 run `49712944851` 为 success。上述 commit SHA 均为真实远端提交记录。

---

## 6. 复现说明与边界

- 本地/生产浏览器验收使用真实 GitHub 仓库 `GakkiLov3/colophon-036-test`；测试的远端提交通过 GitHub REST Contents API 模拟“另一台设备”，每次测试在 `finally` 中恢复 `hello-world.md`、`wysiwyg-live.md`、`src/data/site.json` 原始内容并记录恢复提交 SHA。
- 严格跨设备锁仍不在本版范围；跨设备冲突依赖 GitHub 分支 HEAD 作为乐观并发版本号，不做行级自动合并。
- 主题更新 / 切换需要上传较多主题文件，受网络影响可能耗时 30–60 秒；冲突检测发生在最终提交前。
- `uploadImage` 保留原有的自动重试语义（`commitChanges` 无 `expectedParentSha`）；若上传提交的父 SHA 正是当前草稿/表单基准，基准会推进到该提交避免假冲突；若上传提交已基于更新的远端提交（父 SHA ≠ 基准），基准不推进，下次发布仍会经过冲突分析。
- 阻断标签页的发布进度主要依赖 `BroadcastChannel`；不支持 `BroadcastChannel` 的旧浏览器仍能通过 `storage` 事件同步草稿/租约/站点，但不会显示另一个标签页的实时发布阶段。当前目标桌面浏览器均支持 `BroadcastChannel`。
