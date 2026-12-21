# v0.7.4 验收记录 —— 全量只读审计修复

日期：2026-12-20

## 1. 范围与实现

关闭 2026-12-20 全量只读审计（应用仓库、`colophon-themes`、`colophon-template`、`colophon-theme-template`）确认的问题；不新增主题、MCP 工具、后端或数据库，不改变只读导览与站点内容契约。

### 1.1 App：无障碍、导览性能与状态

- `web/src/components/HelpButton.tsx`：无障碍名称包含可见「帮助 / Help」与「打开全流程导览」；禁用时附加原因；帮助菜单 Tab 圈闭；点外关闭后若焦点落到 `body` 则归还帮助按钮。
- `web/src/components/AccountMenu.tsx`：已登录触发按钮的无障碍名称包含可见用户名（`账户 · <login>`）。
- `web/src/components/TourOverlay.tsx`：
  - 移除持续逐帧测量；目标位置与测量圆角只在滚动 / resize / ResizeObserver / 目标缺失轮询时更新；系统弹窗与未保存守卫打开期间停止测量；
  - MutationObserver 只检查新增 / 移除节点是否包含弹窗选择器，普通编辑器 DOM 变化不再触发全页查询；
  - 继续胶囊恢复遇到未保存守卫拦截时保持暂停，目标路由到达且弹窗关闭后才解除；守卫取消 350ms 后丢弃意图；
  - 目录改为 `role="group"` 并移除 `aria-haspopup="dialog"`；卡片定位使用 `transform`，`left/top` 固定为 0。
- `web/src/atelier.css`：`.tour-card` 过渡从 `left/top` 改为 `transform`（reduced-motion 仍禁用）。
- `web/src/pages/Setup.tsx`：`aria-controls` 只在主题选择器展开时设置；子路径选项徽标与 `checking / taken / free` 真实状态一致，根路径模式不再显示恒绿“可创建”。
- `web/src/pages/Overview.tsx`：导览按钮禁用原因写入 `aria-label`。
- 复审修正（`a967ec0`）：`TourOverlay.handleResume` 在路由已匹配或导航成功的恢复路径都会清除 `pendingResumeRef`，避免守卫取消后的窄窗口内残留标志导致下一次暂停被自动解除。
- 测试：`web/test/design-tokens.test.ts` 增加无障碍名称、事件驱动测量、目录角色、Setup `aria-controls` 与 Overview 禁用原因断言。

### 1.2 主题仓库（`colophon-themes`）

- 删除 `themes/firefly/pnpm-lock.yaml` 开头多余的 pnpm 12 第二 YAML 文档（原 1–177 行），保留真正 lockfile。
- 11 套主题 + `themes/template` 的 `.gitignore` 统一补齐 `.env` / `.env.*` / `.env.production` / `.DS_Store` / `*.log` / `.build/` / `.colophon-build.lock`；`scripts/check-theme.mjs` 强制检查。
- `themes.json` 为每套非模板主题登记 `upstream`；checker 要求 `LICENSE.upstream` 首行与登记 URL 完全一致。
- `requiredOfl` 纳入 Whono 的两个字体许可文件。
- `acquireThemeLock` 按仓库路径哈希命名锁文件，空 / 损坏 / 死进程锁可回收；`requiredOutputs` 现在验证 RSS / robots / sitemap 内容 needle；删除 `void expectedUrlBase` 死代码。
- `scripts/sync-kit.mjs` 与 `assertSync` 拒绝 `src/_colophon` / `_shared` 符号链接。
- `_shared/build-multilingual.mjs`：释放构建锁无法确认归属时不再删除；`_shared/social.ts` 清理死三元并同步到全部主题。
- 模板 `Base.astro` 的 `isNotesPage` 改用 `isNoteNavActive(noteHref(base, "notes/"), currentPath, base)`；同时修复 constructa / misthaven / multiterm / whono / zaggonaut / template 以及复审补充发现的 cactus `Header.astro`、fuwari `Navbar.astro` 同类误判（`1e77ae8`）。checker 新增 `findLegacyNotesRegex` 拒绝旧 `isNotesPage = /` 写法（`716c3a8`），防止回归。
- `capabilities.json` 的分页说明收窄为文章列表分页及 `rel=prev/next`（与 checker 实际验证范围一致）；App `docs/theme-capabilities.md` 同步。
- README / README.zh-CN / THEMES.md 修正 Sphere 工具链（Astro 5 · pnpm · Node 22）与当前版本 0.7.4。

### 1.3 模板仓库

- `colophon-theme-template/.github/workflows/check.yml`：恢复 checkout `colophon-themes` + 将独立模板复制到 `themes/template` + 运行完整 `node scripts/check-theme.mjs template`，并新增 `pnpm check`（`astro check`）。
- 两个模板 `.gitignore` 补齐密钥 / 构建锁忽略。
- 两个模板 `deploy.yml` 同步：checkout `persist-credentials: false`；repo / owner 通过环境变量传入；根仓库判断大小写无关；`scripts/colophon-base.mjs` 缺失时显式失败。
- `colophon-theme-template` 同步 `_shared` 的 `build-multilingual.mjs` / `social.ts` 与 Base 修复。

### 1.4 Core / MCP / 服务端

- `mcp/src/session.ts`：`discardChanges` 的站点标识先归一化大小写与末尾斜杠，只接受 `siteId` / `repo` / `owner/repo` / 站点 URL 精确匹配；短子串拒绝。
- `mcp/src/auth.ts`：新增 `fetchJsonWithTimeout`，在读取响应体（`response.json()`）完成后再清除 15s 超时；覆盖 Device Flow 起始 / 轮询与 `verifyGitHubToken`。
- `web/src/lib/session.ts`：`exchangeCode` 的 `res.json()` 读取保持在同一 15s AbortController 超时内。
- `web/functions/api/token.ts`：`rateHits` Map 每个 isolate 硬上限 2000 桶（清理过期后仍超限则淘汰最旧桶）；请求体限制 16 KiB（Content-Length 与读取后字节数双重检查）。
- `core/package.json` 版本从 `0.1.0` 统一为 `0.7.4`；App / MCP / changelog / README / PLAN / 主题文档同步 0.7.4。
- 测试：`mcp/test/auth.test.ts` 增加响应体挂起超时测试；`mcp/test/session.test.ts` 增加 discard 精确匹配正反例；`web/test/token.test.ts` 增加请求体过大与 Map 硬上限测试。

## 2. 本地门禁

- `pnpm verify`（最终 `a967ec0` 之后复跑）：exit 0；`check-arch` OK（22 core files）；Core 26 files / **314** tests；MCP 5 files / **84** tests（新增 auth 响应体超时、discard 精确匹配测试）；Web **138** tests（新增 token 请求体 / Map 硬上限、无障碍与事件驱动导览断言）；三包 typecheck + strict unused 通过；MCP / Web build 通过；SW cache `colophon-shell-bb0e9b143b65`，产物 `assets/app-ogC5-s5_.js` / `assets/app-zYdwHc22.css`。
- Landing：`copy-lint dist/index.html --kind software` → **0 FAIL / 0 WARN**；`layout/check.mjs --sizes 1440x900` → exit 0 / **no findings**；`390x844` → 仅已登记 `hero-fold` 豁免（`#hero` ends at y 1172px），无 `empty-band`。

## 3. 主题与模板验证

- `colophon-themes`（最终提交 `716c3a8`；核心修复 `b435681` + notes 修复 `1e77ae8` + checker 防回归 `716c3a8`）：
  - `pnpm sync:kit:check`：12 个主题目录 × 29 个共享文件一致。
  - `node scripts/check-theme.mjs all`：**12 PASS**（11 套主题 + template；root / `/demo/`、KaTeX 关闭、空小笺；`.gitignore` 条目、`themes.json#upstream` 精确匹配、Whono OFL、RSS/robots/sitemap 内容校验、symlink 拒绝与 legacy notes 正则拒绝均通过）。
  - Firefly `pnpm-lock.yaml` 现为单文档（无 `---` 分隔符，首行 `lockfileVersion: '9.0'`）。
  - 所有主题的 notes 页面判断均改为共享 `isNoteNavActive(noteHref(...))` helper；`rg 'isNotesPage = /' themes` 为 0 命中。
  - GitHub Theme Contract CI：`b435681` run `50607518049` success；`1e77ae8` run `50702670999`（reviewer 核对 11/12 成功，fuwari 本地 checker PASS）；`716c3a8` 以本地 12 PASS 验证。
- `colophon-theme-template`（最终提交 `90c1dec`）：`pnpm check`（astro check）→ **0 errors / 0 warnings**（19 hints）；`pnpm build` 成功；本地 `check-theme template` PASS；独立模板 `src/_colophon` 与 `src/layouts/Base.astro` 和 `colophon-themes/themes/template` `diff -qr` 为空；GitHub Theme contract CI run **50702796120** `success`（含 astro check + 完整 checker），Deploy run **50702796101** `success`。
  - CI 调试记录：首次恢复 workflow 因 astro check 扫描嵌套 themes 仓（`1e8df2b`）失败；改为 astro check 后再 checkout themes（`6aaeddf`）；归档 tar 未排除嵌套 `colophon-themes` 导致递归卡住，最终排除 `./colophon-themes` 与 `./.build`（`90c1dec`）后 CI 全绿。
- `colophon-template`（提交 `031dfcd`）：`deploy.yml` 已与主题模板同步加固；`.gitignore` 补齐密钥 / 本地产物忽略；Deploy run `50607517887` `success`（无 `.site.json` 时安全跳过构建）。

## 4. 真实生产验收

- 应用最终代码提交 `a967ec0` 已推送 `main`（在 `6a6acde` 之上仅修正 `pendingResumeRef`）；App CI run **50702705788** `success`（headSha `a967ec077a2c7f014e11387e54c7afaf44009dcd`）；基础提交 `6a6acde` App CI run **50607531755** `success`。
- Cloudflare Pages 手动部署：最终 Deployment **`7e4527ce`**（`https://7e4527ce.colophonapp.pages.dev`；前一轮 `6fbc3b3e` 用于初始浏览器冒烟），生产 `https://colophonapp.pages.dev`：
  - `/app/` → `/assets/app-ogC5-s5_.js` / `/assets/app-zYdwHc22.css`（最终 curl 核对）；SW cache `colophon-shell-bb0e9b143b65`；
  - `/changelog.json` 首条 `0.7.4`（`2026-12-20T09:25:00Z`，`Full-audit remediation: accessibility, tour performance, templates and hygiene`）；
  - `/mcp/colophon-mcp.mjs` → `an="0.7.4"`（680893 bytes），本地 `pnpm mcp:sync-local` 后 `~/.config/colophon-mcp/server.mjs` 报告 `version: 0.7.4`、`tools: 16`。
- 真实生产浏览器（ego-browser，task space `colophon-074-acceptance`，登录 `GakkiLov3` / `colophon-demo`；在 `6fbc3b3e` 上执行，`a967ec0` 仅增加一行恢复标志清理并由 CI / 本地测试覆盖）：
  - 初登录锁屏存在时 Help 禁用：`aria-label="帮助 · 打开全流程导览 · 需要先取得编辑权，再开始全流程导览。"`；点击「在此处继续」后 Help 启用：`aria-label="帮助 · 打开全流程导览"`；Account 触发按钮 `aria-label="账户 · GakkiLov3"`；
  - 帮助菜单打开后焦点在「开始全流程导览」，`Shift+Tab` 绕到末项「第 4 章 · 发布：从改动到上线」，`Tab` 绕回首项；
  - 帮助菜单点击开始 → 欢迎卡；点击「开始导览」进入第 2 步「先看你的网站」，高亮 SVG 存在、卡片位于 `[594, 29, 380, 221]`；
  - 隐藏目标 `[data-tour="overview-preview"]` 后约 1.8s 显示 `找不到这个位置 — 界面可能还在加载或布局已变化。可以重试、上一步，或跳到下一步。`，按钮包含 `退出导览 / 目录 / 上一步 / 跳到下一步 / 重试定位`；
  - Esc 退出后 `.tour-root` / `.tour-chip` 均移除，焦点归还 `.help-trigger`；任务空间已 `finish` 关闭。
- Colophon MCP 只读回归（本地 0.7.4）：`tools/list` 16 个工具；`get_site colophon-demo` → 林小满 / 19 posts / 5 projects / 35 notes / `pending: []` / `lastRun 0eddc03 success`；`validate` → `ok:true, errors:0, warnings:0, issues:[]`。

## 5. 独立只读对抗式验收

- 独立只读 reviewer（session `ses_d69f61a5fffeMNnaPow0AVoZjv`，无文件修改 / 提交 / 推送 / 部署权限）对 0.7.4 审计修复进行对抗式验收：
  - 首轮发现：**Medium** cactus `Header.astro` 与 fuwari `Navbar.astro` 仍残留旧 `/\/notes\/?$/` 正则（checker 未覆盖）；**Low** `TourOverlay.pendingResumeRef` 成功恢复路径未清除；**Low** 新无障碍 / 导览逻辑只有源码正则断言的行为测试缺口。
  - 修复：notes 判断改为共享 helper（`1e77ae8`）；`pendingResumeRef` 成功恢复清除（`a967ec0`）；checker 新增 legacy notes 正则拒绝（`716c3a8`）；行为测试缺口作为已说明的 Low 残余接受（Web 测试使用 Node test runner，无 DOM harness，现有源码断言覆盖接线；后续如需组件级测试再引入轻量 DOM 环境）。
  - 复审结果：**PASS，无 High / Medium / 阻塞项**；确认 Cactus / Fuwari 修复与 `pendingResumeRef` 修复正确；模板 CI run `50702796120` `success`、App CI run `50702705788` `success`、生产 `app-ogC5-s5_.js` / `app-zYdwHc22.css` / SW `colophon-shell-bb0e9b143b65` / changelog `0.7.4` / MCP `an="0.7.4"` 均核对一致。
- 复审剩余 Low（不阻塞）：
  1. `web/test/design-tokens.test.ts:219-230` 源码级断言而非 DOM 行为测试（已接受并记录）。
  2. reviewer 建议的 notes 正则 guardrail 已在 `716c3a8` 补上，本地 checker 12 PASS，已关闭。

## 6. 发布与边界

- 最终代码提交：App `a967ec0`（文档提交随后推送，tag 指向最终文档提交）；`colophon-themes` `716c3a8`；`colophon-theme-template` `90c1dec`；`colophon-template` `031dfcd`。
- 版本元数据：App `APP_VERSION=0.7.4`、MCP `0.7.4`（16 工具）、`core/package.json` `0.7.4`、changelog 首条 `0.7.4`、README / README.zh / PLAN / docs / 主题文档同步。
- 发布同步：创建并推送 tag `v0.7.4`，创建 GitHub Release（双语摘要、验收文档链接、已知边界），发版后用 `gh release view v0.7.4` 与 `git ls-remote --tags` 核对；`colophon-themes` 同步创建 `v0.7.4` tag 与 Release（关闭主题仓自 `v0.6.12` 后无新 tag/Release 的卫生项）。
- 已知边界：
- Landing 的 `copy-lint` / `layout/check.mjs` 仍为依赖本地 skill 脚本的手工门禁，CI 未新增 vendored 第三方 checker。
- 仓库设置类卫生项（远端旧分支、Dependabot security updates、wiki 开关、分支保护策略）不在本次代码提交中自动修改；保留在交付说明中等待单独确认。
- 未在真实 Windows / Edge / Firefox / Safari / VoiceOver 上执行全矩阵测试；模板新 CI workflow 在推送前仅本地验证等价命令。
- 主题 `.gitignore` 保护对已有用户站点的生效仍依赖下一次「更新主题文件」或换主题，不重写用户仓库历史。
