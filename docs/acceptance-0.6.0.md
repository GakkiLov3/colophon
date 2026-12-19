# 0.6.0 桌面 PWA 验收记录

> 日期：2026-12-19。发布记录：[GitHub Release v0.6.0](https://github.com/GakkiLov3/colophon/releases/tag/v0.6.0)（tag 指向包含本验收记录的最终提交）。范围：桌面 PWA（macOS / Windows，§3.1）——可安装的 `/app/` 独立窗口、只预缓存应用壳的 Service Worker、离线提示与离线能力守卫、用户确认的更新流程，以及版本 / 文档 / MCP 只读回归与独立对抗式复审。不改 Core 内容模型、主题契约、MCP 工具面（仍 16 个）、OAuth 交换与 GitHub 唯一事实来源架构。

## 1. 交付内容

- **可安装壳**：`web/public/manifest.webmanifest` 增加 `id: "/app/"`、明确 `start_url` / `scope` / `display: "standalone"` / `lang` / `dir` / 颜色；新增专用 `icon-maskable-512.png`（512×512、安全区留白，不再用 512 图标兼作 maskable）；`web/public/_headers` 为 `/app/sw.js` 设置 `no-cache, no-store, must-revalidate`，为 `/app/` 与 `/app/index.html` 设置 `no-cache`。
- **Service Worker 构建**：`web/vite.config.ts` 开启 `build.manifest`；`web/scripts/build-sw.mjs` 串联在 `pnpm --filter @colophon/web build` 末尾，读取 Vite manifest 的 `/app/` 入口递归收集入口 / 动态导入 JS、CSS、实际引用字体（含 KaTeX woff2）、manifest 与图标，生成带内容哈希缓存名的 `dist/app/sw.js`。策略单一来源为 `web/scripts/sw-policy.mjs` 与 `web/scripts/sw-source.mjs`，生成后正则拒绝 `importScripts` / `eval` / `new Function`。
- **缓存与更新语义**：预缓存 40 个文件（最终构建 `colophon-shell-a54b78ce87c2`，约 2.55 MiB），排除 `/mcp/`、`/landing/`、`/og.png`、`/changelog.json`、`/api/` 与用户图片；`install` 全部预缓存成功才完成且不自动 `skipWaiting()`；`SKIP_WAITING` 仅在用户确认后发送；`activate` 删除其他 `colophon-shell-*` 缓存并 `clients.claim()`；壳导航网络优先（4s 超时回退当前版本缓存 `/app/index.html`），**不会把新部署 HTML 写入旧版本缓存**；仅接管同源 GET，放行非 GET、带 `Authorization`、`/api/`、带 `code`/`error` 的 OAuth 回调、跨源与未列入预缓存的路径。
- **运行与界面**：`web/src/lib/pwa.ts`（生产环境注册 `/app/sw.js`、捕获 `beforeinstallprompt`、更新检查节流与失败重试、等待态与跨标签页 `controllerchange` 处理）、`pwa-policy.ts`（仅 macOS / Windows 桌面浏览器识别、安装模式、离线动作矩阵）、`useOnlineStatus.ts`、`InstallAppButton.tsx`（含 Safari「文件 → 添加到程序坞」引导弹层与键盘 / 焦点 / i18n）、`OfflineBanner.tsx`（离线提示与非阻塞更新提示，离线时不显示误导性的刷新更新按钮）、`web/src/main.tsx` 最早捕获安装事件。
- **离线与登录边界**：token 仍只存 `sessionStorage`，不写 localStorage / IndexedDB / Cache Storage；关闭独立窗口后没有 token 时，断网重开可凭已缓存站点 + 本地草稿进入**只读身份的工作台**查看并继续编辑本地草稿，界面显示需重新登录 GitHub 的提示；所有真实 GitHub 动作在 `useApp.ts` 统一经 `requireOnline` 同时校验在线与 token / GitHub 客户端，离线或未登录均受控拒绝，恢复在线不会自动发布、合并、重放上传或删除。
- **版本与契约**：`APP_VERSION`、MCP `SERVER_VERSION` / package / instructions / tests、`changelog.json`、README / README.zh 更新为 0.6.0；AGENTS §11 增补桌面 PWA 约定；`web/.taste-skill/copy.md` 补齐 0.5.7 落地页改版的文案笔记（Fact sheet / Voice card / Story / Draft）。

## 2. 自动化门禁与本地验证

最终执行时间：2026-12-19（本地工作树，含全部复审修复）。

| 门禁 | 结果 |
|---|---|
| `pnpm --filter @colophon/core typecheck && test && strict unused` | PASS：24 files / **288 tests**；`tsc --noEmit --noUnusedLocals --noUnusedParameters` 通过 |
| `pnpm --filter @colophon/mcp typecheck && test && build && strict unused` | PASS：4 files / **70 tests**；strict unused 通过；standalone 构建成功 |
| `pnpm --filter @colophon/web typecheck && test && build && strict unused` | PASS：**100 tests**（含 `pwa.test.ts` 生成的 Service Worker VM 运行测试）；strict unused 通过；Vite 构建成功；`[build-sw] 40 files, 2551.7 KiB, cache colophon-shell-a54b78ce87c2` |
| `node --check web/dist/app/sw.js` | PASS |
| `copy-lint web/dist/index.html --kind software` | **0 FAIL / 9 WARN**（exit 0）。WARN 为既有文案风格：6 条箭头、17 个步骤编号、2 条标题上方标签、1 条连接词、4 条标题词数。0.6.0 期间移除了落地页 7 个 section eyebrow 标签以消除新的 `copy-eyebrows` FAIL，并补齐 `.taste-skill/copy.md`、`Asks` 与 Story 记录。 |
| `layout/check.mjs --url dist/index.html --profile .taste/chrome --sizes 1440x900` | exit 1：**29 条既有 `edge-left` + 3 条 WARN**（`one-family` / `own-count` / `split-run`），与首轮复审指出的 Atelier 定制落地页基线完全一致，0.6.0 未新增版式或 hero 偏差；`web/.taste-skill/waivers.json` 保持 5 条已记录的 Atelier 设计取舍（见 `docs/design-atelier.md`），原始 layout 脚本不读取 waivers，按 0.5.8 结论作为已记录基线残留。 |
| MCP standalone 一致性 | `mcp/dist/colophon-mcp.mjs`、`web/public/mcp/colophon-mcp.mjs`、`web/dist/mcp/colophon-mcp.mjs`、`~/.config/colophon-mcp/server.mjs` SHA-256 均为 `27463630e470d69dcf4f92f6eb89071b0e03c949fadecdcfe67934bce59f3733`；`--version` 输出 `0.6.0`；已执行 `magpie library sync` |
| 生产 MCP 单文件 | `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs` SHA-256 与上述一致 |
| 生产最终构建 | 生产 `/app/sw.js` 返回 `cache-control: no-cache, no-store, must-revalidate`，缓存名 `colophon-shell-a54b78ce87c2`；生产 `/app/` 入口 `assets/app-5B4K88Yl.js` 与本地 SHA-256 均为 `31928d5c196b861663245601679094369b9e9c7047f083f6b67d5744c9726a38` |

## 3. 真实生产浏览器验收（ego-browser / CUA Driver）

生产环境：`https://colophonapp.pages.dev/`（最终部署预览 `https://7c9da008.colophonapp.pages.dev`）。

### 3.1 安装与独立窗口

- **Chrome（macOS，真实默认 profile，CUA Driver）**：用 `open -na "Google Chrome" "https://colophonapp.pages.dev/app/"` 打开后，Chrome 地址栏显示 `安装“Colophon”`；通过 CUA 点击安装图标 → 原生对话框 `下一步` → `安装` → 出现 `已成功安装` → 点击 `在应用中打开标签页`。独立应用窗口出现：pid 55738 / window 9196，标题 `Colophon`，内容 `概览 · Colophon`，启动页为登录页，无地址栏；CDP `Page.getAppId` 返回 `https://colophonapp.pages.dev/app/`，`Page.getInstallabilityErrors` 为空。
- **认证工作台内入口**：在 ego-browser 已有 GitHub 登录态的 Chrome profile 中，工作台左侧栏底部真实出现「安装到桌面」按钮（证明 `beforeinstallprompt` 已触发并保存）；按钮在 2044×1145 视口下可见（`x:12,y:1085,w:199`），修复 L-04 后样式最小高度为 44px。
- **Safari（macOS）**：真实启动 `Safari浏览器` 打开生产 `/app/`，AppleScript 核实当前「文件」菜单包含「添加到程序坞…」，与引导弹层文案 `选择「文件 → 添加到程序坞」` 一致；未执行实际「添加到程序坞」（Safari profile 未登录工作台）。
- **未测 / 环境边界（如实记录）**：macOS 上未安装 Microsoft Edge、Firefox；无 Windows 实机。Chrome 地址栏安装流程已真实完成，但“认证工作台内点击按钮触发原生安装对话框”未在可见窗口完成（ego-browser 窗口隐藏时原生对话框不可见）；Safari 的认证态引导弹层与实际添加到程序坞未实测；Edge / Firefox / Windows 未测，不以模拟结果冒充真机通过。

### 3.2 离线流程与 H-02 / M-02 修复验证

- **同一会话断网重载**（生产 45e5… / 后续 eb10… 构建）：在线打开工作台 → CDP `Network.emulateNetworkConditions offline` → 刷新页面 → 应用壳从 Service Worker 缓存加载，`online:false`，离线提示 `当前离线，正在使用本地缓存和草稿，联网后才能发布`，站点 `gakkilov3.github.io/colophon-demo` 与 `林小满` 数据可见，`error:null`，`controller:true`；联网后提示自动消失。修复离线启动后的虚假网络错误（缓存恢复后不再触发快速 boot 的 `fail(e)`）。
- **关闭窗口后断网重开（无 token、H-02）**：在线工作台保存本地草稿「离线重开草稿」（pending 1 处）→ 新开无 token 标签页 → 先离线再打开 `/app/` → 真实结果：`hasToken:false`、`online:false`、`hasApp:true`、`hasLogin:false`、顶栏 `GakkiLov3`、站点与缓存内容可见、离线提示可见、pending badge `1 处改动待发布`、文章列表含草稿标题、发布按钮 disabled 且 title `当前离线，联网后才能继续这项操作。`、`error:null`。没有恢复或暴露 token，仅进入缓存工作台的本地只读身份。
- **恢复联网但没有 token**：离线提示消失，显示 `login-reopen-banner` 文案 `已从离线缓存打开工作台；重新登录 GitHub 后可继续发布。` 与「使用 GitHub 登录」按钮；发布按钮禁用并提示 `请重新登录 GitHub 后再继续这项操作。`；动作层受控拒绝并保留 pending 1 处，未产生任何提交。
- **离线动作守卫**：离线时发布 / 删除 / 换主题 / 上传 / 刷新 / 切换站点 / 建站等入口禁用或有原因提示；`useApp` 动作层 `requireOnline` 二次校验；Overview 轮询与 `runJobs` 在离线 / 未登录时停止；恢复联网不自动发布或重放。编辑器本地保存本地草稿不受离线影响；验收后清理了本地 pending 键，未产生额外 commit。

### 3.3 更新流程、缓存一致性与多标签页

- **相邻版本更新（无未保存改动）**：生产依次部署 `colophon-shell-b5ad5048a63a` → `cfb9abd7e649` → `45e58dd2423a` → `eb10178faae6` → `2d29a09b015a` → `6f4bc87806b3` → `a54b78ce87c2`。旧窗口收到非阻塞提示 `新版本已就绪 / 刷新更新`（等待中的新 SW 未自动接管）；点击「刷新更新」后页面刷新，`caches` 只剩新版本缓存（如 `['colophon-shell-eb10178faae6']`），`updateBanner:null`，`controller:true`，`waiting:false`。
- **dirty 未保存守卫**：在 0.6.0 更新测试中，编辑器标题为 `更新验收未保存草稿` 时点击「刷新更新」不刷新，弹出既有离开确认 `还有未保存的修改 / 取消 / 放弃并离开 / 保存并离开`；点击「保存并离开」后刷新到新版本，旧缓存仅剩新版本，draft 保留在 `colophon.pending.v1.GakkiLov3/colophon-demo`。
- **多标签页（M-01）**：标签页 p2 与 p4 同时在线打开生产工作台，均显示更新提示且 `waiting:true`；p2 确认更新并 activate 新 SW 后，p4 的旧缓存被清理、`controller` 变为新 SW、`waiting:false`，但 p4 仍保留 `新版本已就绪 / 刷新更新` 提示（`controllerStale`）；在 p4 点击提示按钮后页面刷新进入新版本，`caches` 仅 `['colophon-shell-eb10178faae6']`（后续部署 `2d29a09b015a`、`6f4bc87806b3` 与最终部署 `a54b78ce87c2` 时 p2 均再次完成提示 → 确认 → 仅保留新缓存），提示消失。最终生产验证：`caches:['colophon-shell-a54b78ce87c2']`、`updateBanner:null`、`hasApp:true`。修复了此前其他窗口停留在旧资源且更新按钮失效的问题。
- **H-01 旧 SW 缓存污染回归**：生成型 SW 测试与实际逻辑确认壳导航网络响应不再执行 `cache.put`；网络失败或超时回退当前版本缓存中的 `/app/index.html`；新版本 HTML 只在对应新 SW 的 `install` 预缓存阶段与同版本资源一起写入。测试在 Node VM 中直接执行生成后的 SW 源码，覆盖安装不自动 `skipWaiting`、`SKIP_WAITING`、activate 清理旧缓存、请求放行矩阵、cache-first、离线回退、未知路径不接管与 H-01 回归。
- **M-03 更新检查节流**：`registration.update()` 成功后才记录 30 分钟节流时间，失败不占窗口；`online` 强制检查，并发 `inFlight` 去重，恢复网络后可重新检查更新。

### 3.4 OAuth、Service Worker 与缓存安全

- 缓存清单（40 项）仅包含 `/app/index.html`、应用 / 动态 JS、CSS、`/assets/` 下 KaTeX woff2、`/fonts/*.woff2`、图标与 `/manifest.webmanifest`；不含 `/api/`、`/mcp/`、`/landing/`、`/og.png`、`/changelog.json`、用户图片、token、草稿或 GitHub API 响应。
- 落地页 `/`：`navigator.serviceWorker.controller=false`，SW 作用域保持 `/app/`，不影响落地页、主题站与 MCP 下载。
- 生产 OAuth 回调探针：新页访问 `/app/?code=invalid_oauth_test_code` 后回到 `/app/`，Cache Storage 仍只有当前 `colophon-shell-*` 缓存，没有 `/api/` 或 `code=` 条目；页面显示既有 `state mismatch` 受控错误。
- `/app/sw.js` 生产响应头为 `cache-control: no-cache, no-store, must-revalidate`；`/app/` 与 `/app/index.html` 为 `no-cache`。
- 生成 SW 只接管同源 GET，放行非 GET、带 `Authorization`、跨源、`/api/` 与带 `code`/`error` 的 OAuth 回调；不包含 `eval` / `new Function` / `importScripts`。

## 4. 双渠道验收与示例站回归

- **单渠道语义例外（AGENTS §5.1）**：安装入口 / 独立窗口 / Safari 引导 / 离线壳 / 更新提示属于**纯浏览器呈现**，MCP 无对应协议变化；已在上文用真实生产浏览器（ego-browser / CUA Driver / Google Chrome）完成验证。
- **生产 MCP 在线只读回归**：真实运行 `~/.config/colophon-mcp/server.mjs`（0.6.0）：`initialize` 返回 `serverInfo {name:"colophon-mcp", version:"0.6.0"}`；工具列表仍为 **16** 个；`get_site {}` 仅列 5 个未归档公开站（`colophon-fuwari`、`colophon-sphere`、`colophon-cactus`、`colophon-demo`、`colophon-theme-template`），显式请求归档仓库返回 `repo_archived`；`get_site {site:"colophon-demo"}` 返回 `lastRun.status="completed"` / `conclusion="success"`；`validate {site:"colophon-demo"}` 返回 `ok:true`、`errors:0`、`warnings:0`。
- **浏览器在线发布 → MCP 可见 → MCP 删除清理**：通过真实生产工作台发布临时文章 `post-20261219-10ur`（`PWA 验收临时文章`，commit `1758f88`，Actions run `50429989130` success）；MCP `get_site` 读到 18 篇文章并包含该 slug，证明浏览器在线发布后 MCP 可见最新内容与状态。验收后用生产 MCP `delete_content(confirm:true)` 暂存删除，`preview_changes` 返回 `total:1`，`publish(confirm:true)` 提交 `38fa7dc`（1 file），Actions run `50430943984` success。删除后四站内容树（`posts` / `projects` / `notes` / `spec` / `profile.json`）逐文件 blob SHA 完全一致（汇总 SHA-256 前缀 `f099881e04cc91d9`，82 个内容文件），临时文章不在任何站点；四个示例站内容未因 PWA 改动而分叉。

## 5. 首轮独立对抗式复审与修复

首轮只读 subagent 复审结论：**FAIL**（2 High、6 Medium、5 Low）。所有项处理如下：

| ID | 发现 | 处理与验证 |
|---|---|---|
| H-01 | 旧 SW 把新部署 HTML 写入旧缓存，拒绝更新后离线引用缺失新哈希资源 | 已修：`sw-source.mjs` 网络壳响应不再 `cache.put`；仅当前版本 `install` 写入同版本壳；生成 SW VM 测试覆盖回归。 |
| H-02 | 关闭独立窗口后无 token 且离线无法进入缓存工作台，与成功标准冲突 | 已修：无 token + 离线 + 有缓存站点时进入缓存工作台本地只读身份，可看 / 改本地草稿；token 仍仅 `sessionStorage`；恢复联网后需重新登录 GitHub，远端动作受控拒绝；已在生产真实新标签页验证。PLAN §3.1.1 / §3.1.7 同步明确该边界。 |
| M-01 | 多标签页其他窗口忽略 `controllerchange`，更新按钮失效 | 已修：记录 `controllerStale`；另一窗口激活新 SW 后提示仍保留，点击刷新进入新版本；生产两标签页验证。 |
| M-02 | 离线缓存启动不恢复 `user`，恢复在线后新建 / 连接站点失效 | 已修：缓存恢复填充最小 `user`（站点 owner）；离线重开顶栏显示 `GakkiLov3`；`requireOnline` 统一校验 token / 客户端，未登录时 Setup / 连接 / 发布等受控拒绝。 |
| M-03 | 更新检查失败仍占用 30 分钟节流窗口 | 已修：成功后才更新时间戳；`online` 强制重试、并发去重。 |
| M-04 | 测试验证的是生成 SW 未使用的重复策略 | 已修：SW 生成源集中在 `sw-source.mjs`；测试用 `node:vm` 直接执行生成 SW，覆盖过滤、缓存、更新与清理。 |
| M-05 | 缺 `acceptance-0.6.0.md`，PLAN 状态仍旧 | 已修：本文件 + PLAN 顶部 / 现状 / 成功判据 / 验收链接更新；README / AGENTS / changelog 已同步 0.6.0。 |
| M-06 | copy-lint 9 FAIL、layout check exit 1 | 已处理：移除 7 个 section eyebrow 并补齐 `.taste-skill/copy.md` → **copy-lint 0 FAIL / 9 WARN**；layout 为既有 29 `edge-left` + 3 WARN 基线（5 条既有 waivers），0.6.0 未新增偏差，详见 §2。 |
| L-01 | 取消安装后按钮消失与 PLAN 文案不符 | 已修 PLAN：取消后隐藏入口、等待浏览器下一次 `beforeinstallprompt`，不保留死按钮。 |
| L-02 | Setup 离线无横幅，`checkRepo=false` 被当可用 | 已修：Setup 挂离线横幅、非在线 / 未登录时禁用创建 / 连接与站点名检查，不再把失败当可用。 |
| L-03 | 离线时 Overview 仍轮询 `runJobs` | 已修：`runJobs` / `refreshRun` 在线守卫；Overview 离线暂停轮询，恢复后继续。 |
| L-04 | 安装按钮高度不足 44px | 已修：`.side-install` 最小高度 44px。 |
| L-05 | 桌面浏览器判定未限制 macOS / Windows | 已修：`detectDesktopBrowser` 排除 Android / iPhone / iPad / iPod / Mobile / Linux，要求 macOS 或 Windows，并排除 macOS 风格触屏（iPadOS），补测试。 |

## 5.1 第二轮独立对抗式复审与补充修复

第二轮只读 adversarial review 结论：**FAIL** —— H-01/H-02 核心问题与首轮其余项已确认关闭，未发现新的 High；仍存在 1 个 Medium 功能缺口、文档一致性问题与 3 项 Low：

| 项 | 发现 | 处理与验证 |
|---|---|---|
| B-01（Medium） | 离线重开后在联网但未登录（`needsLogin:true`）身份下，Theme 更新 / 使用 / 保存、Site 保存、History 回退、Posts / Projects / Notes 删除、UploadButton 未同步禁用；rollback / issue / feedback 错误文案硬编码 `offline.blocked` | 已修：`AppApi` 新增 `remoteReady` 与 `remoteBlockedReason`（统一 `online && !needsLogin` 与 `offline.blocked` / `login.required`）；Layout 发布 / 刷新、SiteSwitcher、Setup、Theme、Site、History、Posts、Projects、Notes、所有 UploadButton 统一使用；`requireOnline` 由 `remoteReason()` 区分离线 / 未登录，rollback / issue / feedback 按原因返回文案；生产 `2d29a09b015a` 实测：离线新标签页无 token 进入缓存工作台 → 恢复在线后 `reopenBanner` 出现、反馈按钮隐藏、Posts 删除 / Theme 保存与上传 / Site 保存与三处上传 / 编辑器封面上传均 `disabled=true`，title 均为 `请重新登录 GitHub 后再继续这项操作。`，无全局错误横幅。 |
| B-02（文档一致性） | `PLAN.md` 请求策略仍写 Shell 网络响应「更新壳缓存」，与 H-01 修复矛盾；PLAN 提前宣称两轮复审通过 | 已修：`PLAN.md` 请求策略改为在线返回新 HTML 但不写入当前版本壳缓存，回退当前版本缓存；复审表述改为以验收文档最终复审结论为准，最终复审通过后再更新交付表述。 |
| Low 1 | 离线 / 未登录时后台 `loadActivity` / `loadHistory` 触发全局错误横幅 | 已修：`loadActivity` 抛受控错误由热力图自行显示，不调用 `setError`；`loadHistory` 在离线 / 未登录时静默返回；生产离线重开与 History 页面均无 `.banner.bad`。 |
| Low 2 | 无 token 缓存只读身份仍显示反馈入口 | 已修：Layout 在 `needsLogin` 时隐藏 `FeedbackButton`；生产离线重开 / 联网未登录验证 `feedback:false`。 |
| Low 3 | Safari 引导第 3 步文案与 PLAN 不一致 | 已修：i18n 改为「若菜单里没有该选项，请在 Safari 中打开本站并通过分享或文件菜单添加」/ 对应英文，PLAN 与实现一致。 |

## 6. 独立复审记录

- **第一轮**：FAIL —— 2 High、6 Medium、5 Low；全部在 §5 关闭。
- **第二轮**：FAIL —— H-01/H-02 及其余首轮项确认关闭；新增 B-01 Medium、B-02 文档一致性、Low 1–3；已在 §5.1 修复并完成生产复验（最终缓存 `colophon-shell-2d29a09b015a`）。
- **第三轮**（m05276）：**PASS** —— 未发现新的 High / Medium 阻塞项；B-01、B-02 与 Low 1–3 全部关闭；确认生产 `/app/sw.js` 与本地一致、缓存名 `2d29a09b015a`、预缓存 40 files / 2550.9 KiB、入口 bundle SHA 一致、copy-lint 0 FAIL / 9 WARN、layout 基线 29 edge-left + 3 WARN、web 100 tests / strict unused 通过（对应提交 `45eec93`）。
- **第三轮后 Low-1 收尾**：进一步将正文编辑器工具栏图片按钮、粘贴 / 拖拽与源码上传在 `remoteReady=false` 时禁用（PostEditor / ProjectEditor / Notes 在不可用时不再向 `MarkdownField` 传 `onUpload`），并让 `ReportIssue` 在 `remoteReady=false` 时隐藏入口；最终生产部署 `a54b78ce87c2` 实测 needsLogin 在线状态下新建文章：`imageTool.disabled=true`（插入图片）、封面 `UploadButton` 与文件输入均禁用且 title 为 `请重新登录 GitHub 后再继续这项操作。`，无全局错误横幅；web 100 tests / typecheck / strict unused / build 全部通过。
- **第三轮后 Low-2 收尾**：`ActivityHeatmap.tsx` 与 `History.tsx` 在 `!app.remoteReady` 时显示专属文案（不显示无效的重试按钮、不写全局错误横幅）：离线热力图 `当前离线，无法读取最新活动；联网后可重试。`，未登录在线热力图 `请重新登录 GitHub 后读取最新活动。`，未登录在线 History `请重新登录 GitHub 后查看发布历史。`；History 仅在 `remoteReady` 时调用 `loadHistory`，恢复在线且登录后自动加载。生产 `a54b78ce87c2` 实测：离线新标签页无 token 进入缓存工作台，清除活动缓存后热力图显示离线文案且 `activityRetry:false`、`globalError:null`；恢复在线 needsLogin 后 History 显示 `请重新登录 GitHub 后查看发布历史。`、无全局错误；热力图切换为 `请重新登录 GitHub 后读取最新活动。`、`retry:false`、`globalError:null`。
- **第四轮**（m05408，最终确认）：**PASS** —— 复核最终提交 `9bc85ae`（含 `45eec93` 的 Low-1 与 Low-2 收尾）：Low-1 已关闭（编辑器工具栏插入图片禁用于 `remoteReady=false`、粘贴/拖拽与源码上传在无 `onUpload` 时禁用、ReportIssue 在不可用时隐藏、动作层兜底仍在）；Low-2 已关闭（ActivityHeatmap 与 History 离线/未登录文案与重试按钮逻辑正确、i18n 中英文齐全、无全局错误横幅、History 仅在 remoteReady 时加载并在恢复在线登录后自动重载）；确认生产 `/app/sw.js` 与本地一致（缓存 `colophon-shell-a54b78ce87c2`，40 files / 2551.7 KiB）、生产 bundle `assets/app-5B4K88Yl.js` 与本地 SHA-256 一致、部署预览 `https://7c9da008.colophonapp.pages.dev/app/` 返回 200；独立执行 web typecheck / 100 tests / strict unused 全过、copy-lint 0 FAIL / 9 WARN、layout 既有基线 29 edge-left + 3 WARN；无未关闭功能 Low 残余，最终可交付。

## 7. 已记录的非阻塞边界

- **平台覆盖**：Edge / Firefox / Windows 无实机，Safari 仅验证菜单文案未执行添加到程序坞，认证工作台内 Chrome 原生安装弹窗未在可见窗口点击（已通过地址栏安装真实得到独立窗口）；不把未测项写成已通过。
- **登录与离线**：token 保持 `sessionStorage`，关闭独立窗口后离线重开以本地只读身份进入缓存工作台，重新登录 GitHub 前不能发布 / 删除 / 换主题 / 上传 / 同步；这是与 PLAN §3.1.7 一致的明确产品边界。
- **Low 残余**：无未关闭的 Low 残余。复审后的 Low-1（编辑器上传入口 / ReportIssue）与 Low-2（离线 / 未登录无缓存时的 History 与活动热力图明确说明）均已修复并完成生产验证。
- **布局基线**：Atelier 定制落地页的 29 条 `edge-left` + 3 条 WARN 是既有基线，`web/.taste-skill/waivers.json` 保留 5 条已记录取舍；原始 `layout/check.mjs` 不应用 waivers，未改版式。
- **GitHub Actions 警告**：官方 Action 依赖产生的 `DEP0040 punycode` 警告仍可能存在，与应用代码无关；Node.js 20 deprecation 已在 0.5.8 后修复。
