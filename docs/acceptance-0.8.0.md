# v0.8.0 验收记录 —— 平台访问 / 建站统计与发布收尾

日期：2026-12-21

## 1. 范围与实现

`v0.8.0` 在 0.7.x 收尾基础上新增 Colophon 自身的匿名平台统计；原计划的 `0.7.5` 不单独发行，其落地页 CI 门禁与 GitHub 仓库卫生一并吸收进本版本。用户站点 GoatCounter、主题、模板和用户内容模型不变；MCP 仍为 16 个工具。`PLAN.md` 从本版本起仅本地维护，不再上传 GitHub。

### 1.1 匿名平台统计（Pages Functions + D1）

- **指标口径**（完整说明见 [`docs/platform-stats.md`](./platform-stats.md)）：
  - `landing_view`：生产 `https://colophonapp.pages.dev/` 每次页面加载一次，Landing 访问量 + 每日 UV。
  - `app_open`：`/app/` 壳每次页面加载挂载一次，App 打开量 + 每日 UV。
  - `app_route`：初始路由与每次 `hashchange`，规范化白名单 `overview / posts / editor / notes / projects / profile / site / theme / history / login / setup / other`，不含 slug / 查询串。
  - `site_created`：App `useApp.create` 中 `createSite` 成功后上报一次（`source:"app"`）；MCP `create_site` 成功后 fire-and-forget 上报一次（`source:"mcp"`）；连接已有站点不计。
  - 匿名 hash：Landing / App 为 `HMAC-SHA256(STATS_HASH_SECRET, "day|ip|ua")` 按 UTC 日轮换；建站创建者为 GitHub token 经服务端 `/user` 验证后的数字 ID `HMAC-SHA256(STATS_HASH_SECRET, "github:<id>")`，跨日稳定。D1 不存原始 IP、UA、token、GitHub id 或用户内容；DNT / GPC 客户端不发送。
- **服务端文件**：
  - `web/functions-lib/stats.ts`：校验、同源、限流、HMAC、D1 upsert、`verifyGitHubUser`（5 s 超时 + 响应体超时）、`buildStatsReport` 聚合（`app.daily` / `landing.daily` 只含有对应事件的日期；`routes[].uv` 为每日 UV 合计，不做伪精确跨日去重）。
  - `web/functions/api/events.ts`：`POST /api/events`，同源、JSON、≤1 KB、事件/路由白名单、每 isolate 内存限流 120/min；成功 204。
  - `web/functions/api/site-created.ts`：`POST /api/site-created`，JSON、≤4 KB、限流 30/min；`source:"app"` 必须浏览器同源 `Origin`，`source:"mcp"` 允许服务端无 `Origin` 调用但拒绝外部 `Origin`；GitHub token 验证成功后写稳定 creator hash；401/502/503 不写行。
  - `web/functions/api/stats.ts`：`GET /api/stats?days=N`（1–365，默认 30），`Authorization: Bearer <STATS_ADMIN_TOKEN>` + 常量时间比较，只返回聚合 JSON；无 CORS、no-store、错误 token 统一 401；非法天数 400，POST 405。
  - `web/migrations/0001_stats.sql`：`visit_daily` / `site_created_daily` 两表与索引；`web/wrangler.toml` 增加 `STATS_DB` 绑定 `colophon-stats`（id `e04ba4a6-02db-4c0a-87a1-dbeb3d44a9f4`）。
- **前端 / MCP 埋点**：
  - `web/index.html` 末尾 IIFE：仅生产 hostname `colophonapp.pages.dev`，尊重 DNT / GPC，`fetch(..., {keepalive:true})` 失败静默。
  - `web/src/lib/visits.ts` + `web/src/App.tsx`：`app_open` 每次 App 挂载防重；`app_route` 按 phase / 路由类别去重，不发送 slug；仅在允许的 host/DNT/GPC 下发送；只读导览 `tour.status === "active"` 期间不发 `app_route`，保持导览自身零网络请求。
  - `web/src/lib/useApp.ts`：`createSite` 成功返回后 `void trackSiteCreated("app", getToken())`，在 `openConnected` 之前 fire-and-forget，不阻塞或改变成功结果。
  - `mcp/src/visit-stats.ts` + `mcp/src/session.ts` + `mcp/src/server.ts` + `mcp/src/auth.ts`：`create_site` 成功后调用可注入的 `reportSiteCreated(gh.token)`；生产默认 POST `https://colophonapp.pages.dev/api/site-created` `{token, source:"mcp"}`，3 s 超时、失败静默、不打印 token；测试可注入 mock。**仅 Colophon Device Flow 本地文件 token 上报；`GITHUB_TOKEN` 环境变量可能是权限更宽的 PAT，不上报**（auth source 由 `makeGitHub` 记入 WeakMap，`shouldReportSiteCreated` 判定）。
- **只读 CLI**：`package.json` 新增 `stats:report` → `scripts/stats-report.mjs`；通过本地 `wrangler d1 execute ... --remote --json` 只读 SELECT，复用 `buildStatsReport` 聚合口径，参数 `--days N`（默认 7，1–365）与 `--json`；不读 secret，不输出跨日合并 UV。
- **受保护看板**：`web/admin/stats/index.html`（Vite 多入口 `adminStats`）→ `/admin/stats/`；`noindex,nofollow`、`no-store`、`X-Robots-Tag`；token 只进 `sessionStorage["colophon.statsKey"]`，支持 7/30/90 天、刷新、清除 token、中英切换、明暗、加载/401/网络错误/空数据态，无第三方库、无公开入口。
- **测试**：新增 `web/test/stats.test.ts`（端点校验/流式 413/site-created 405/415/token 长度/限流/upsert、日哈希轮换、原始 IP/UA/token 不落库、GitHub token 验证与超时、creator 稳定去重、聚合口径、401/400/405/503、前端规范化与 DNT/GPC、MCP helper、看板静态安全断言）与 `web/test/stats-cli.test.ts`（参数校验、SQL 引号/占位符、Wrangler 横幅/尾随日志 JSON 提取、人类报告与空态）、`mcp/test/visit-stats.test.ts`（payload、失败/超时/无 token、create_site 成功一次 / 失败零次 / 抛错 reporter 不影响 / env PAT 跳过）。

### 1.2 吸收原 0.7.5 收尾

- `scripts/check-landing.mjs` 复审 5 个 Low 加固全部落地：spawn error 与退出等待、profile 清理 `maxRetries` + try/catch；CDP 请求超时与 socket close/error 拒单；按带视口参数的 URL 等待真实文档 `location.href` + `readyState`；Windows Chrome / Edge 与 `CHROME_BIN` 路径；运行时中英双语文案占位符 / 长度检查。已接入 `pnpm verify:landing`、`pnpm verify` 与 App CI。
- GitHub 仓库卫生（用户 2026-12-21 批准）：`colophon` / `colophon-themes` / `colophon-theme-template` / `colophon-template` 设置 `has_wiki:false`、`delete_branch_on_merge:true`、Dependabot vulnerability alerts 与 automated security fixes；`colophon` main 保护要求 `test` status check、禁止 force push / 删除分支、`enforce_admins:false`；删除 3 个已合并旧分支（`design/landing-app-concepts` `6075839`、`feat/wysiwyg-editor` `75843a6`、`fix/wysiwyg-review` `6362002`）。Dependabot 后续自动创建的 PR 不由本次合并。

### 1.3 版本与规则

- `APP_VERSION` / `mcp/package.json` / `serverVersion` / `core/package.json` / MCP 测试期望统一 `0.8.0`。
- `web/public/changelog.json` 首条替换为 0.8.0；README / README.zh / root `AGENTS.md` / docs/README / 新增 `docs/platform-stats.md` 同步；原 `docs/acceptance-0.7.5.md` 改写为本文。
- `PLAN.md` 加入 `.gitignore` 并 `git rm --cached`（本地文件保留），新增 `scripts/check-plan-local.mjs` 接入 `pnpm verify:arch`，历史文档中指向 PLAN.md 的 Markdown 链接改为纯文本，避免 GitHub 死链。

## 2. 本地门禁

- `pnpm verify`（2026-12-21，最终修复后）：exit 0；`check-arch: OK (22 core files, AGENTS budgets verified)`（含 `plan-local check: OK`）；Core 26 files / 314 tests；MCP 6 files / 88 tests；Web 156 tests；三包 typecheck + strict unused + build 通过；SW cache `colophon-shell-61274ed1c53b`，产物 `assets/app-BXY-CvQ-.js` / `assets/app-zYdwHc22.css`；`landing check: 1440x900 ok`、`390x844 ok`、`PASS`。
- 主题仓 / 模板仓在 0.7.4 已通过 `sync:kit:check`、`check:theme all` 12 PASS、`astro check` 0 errors / 0 warnings、契约 CI；0.8.0 未改主题 / 模板，不重跑其构建。
- 完整外部 `copy-lint` / `layout/check.mjs` 未在本轮重跑（0.8.0 未改落地页样式/文案，仅加统计 beacon；自包含 landing guard 已通过）。

## 3. 生产基础设施与真实生产验收

### 3.1 D1 与 secrets

- 创建 D1 `colophon-stats`（APAC），`database_id` `e04ba4a6-02db-4c0a-87a1-dbeb3d44a9f4`；`npx wrangler d1 execute colophon-stats --remote --file migrations/0001_stats.sql` 成功（`num_tables: 2`）。未复用来源不明的旧库 `colophon-analytics`。
- `npx wrangler pages secret put STATS_HASH_SECRET --project-name colophonapp` 与 `STATS_ADMIN_TOKEN` 上传成功；两个值分别由 `openssl rand -hex 32` 生成、通过 stdin 管道提交，未出现在命令输出、文档或仓库；hash 临时文件已删除，admin token 临时文件仅用于验收且验收后删除。
- Cloudflare Pages 生产部署：早期候选 `5f11987c`、`88ed4158`；最终修复后部署 **`685ba03b`**（`https://685ba03b.colophonapp.pages.dev`），生产 `https://colophonapp.pages.dev` 回读：`/app/` → `assets/app-BXY-CvQ-.js` / `assets/app-zYdwHc22.css`，SW `colophon-shell-61274ed1c53b`，`/changelog.json` 首条 `0.8.0`，`/mcp/colophon-mcp.mjs` `an="0.8.0"`；`/api/stats` 401 直接带 `x-robots-tag: noindex, nofollow`（Pages `_headers` 不作用于 Function 响应，已由 Function 响应头设置）；`/admin/stats` 308 与 `/admin/stats/` 200 均带 `cache-control: no-store` / `x-robots-tag: noindex, nofollow`。

### 3.2 端点 / MCP 真实写入

- `POST /api/events`（curl 无伪造 `CF-Connecting-IP`，带同源 `Origin`）→ `204`；随后 `/api/stats` 聚合出现 `landing.views` / `daily.uv`；`/api/stats` 无 token → `401 {"error":"unauthorized"}`。
- 通过本地 0.8.0 MCP（16 工具）调用 `create_site` 创建临时公开仓库 `GakkiLov3/colophon-stats-accept-1221`（主题 Fuwari）成功；生产统计随即出现 `sites.bySource: [{"source":"mcp","created":1}]`、`sites.creators:1`、`allTime.created:1`；随后 `DELETE` 仓库返回 204、GET 404，仓库已清理。
- 只读 SQL 核对 D1：`visit_daily` / `site_created_daily` 仅含 `day/event/route/views` / `day/source/sites` 与 64 位 hex `visitor` / `creator`；不含原始 IP、UA、GitHub token、GitHub id 或用户内容。临时建站作为验收数据保留在匿名聚合中（不篡改统计）。
- 本地 `pnpm mcp:sync-local`（最终修复后）：`~/.config/colophon-mcp/server.mjs` 681603 bytes，SHA-256 前缀 `63295dff00b0caf7…`，version `0.8.0`，tools `16`。只读回归：`get_site colophon-demo` → 林小满 / Fuwari / 19 posts / 5 projects / 35 notes / pending 0 / no test slugs，`lastRun 0eddc03 success`；`validate` → `ok:true, errors:0, warnings:0, issues:[]`。
- CLI：`pnpm stats:report --days 7 --json` 与 `GET /api/stats?days=7` 对 `days/landing/app/sites` 全字段一致；人类可读输出也正确展示概览、按日趋势、路由分布、建站来源与“每日 UV 不可跨天相加”说明。

### 3.3 真实生产浏览器（ego-browser，任务空间 `colophon-080-acceptance`，page p2）

- Landing `https://colophonapp.pages.dev/`：title `Colophon · 把你想说的，写成自己的网站`、`lang:zh-CN`、无横向溢出；页面无 `/admin/stats` 链接、无公开导航入口。
- App `/app/?v=080`：加载 `assets/app-Dzj04611.js`，未登录首屏为登录视图，无横向溢出；点击“用 GitHub 登录”恢复已有 GitHub 会话后统计记录 `app_open` 2（首次打开 + OAuth 返回重新加载，按页面加载口径）与 `app_route: login 1 / overview 1`；同日 App UV 为 1。
- 受保护看板 `/admin/stats/?v=080`：
  - 初始只显示 token 输入卡（`authVisible:true`，`dashboardHidden:true`，无 session token，`meta robots noindex,nofollow`）。
  - 输入错误 token 提交：停留登录卡并显示 `Token 无效或已失效，请重新输入。`，不写 `sessionStorage`。
  - 输入正确管理员 token：显示概览 `Landing 访问量 2 / 今日 UV 2`、`App 打开量 2 / 今日 UV 1`、`新建网站 1 / 独立创建者 1`、累计创建者 1 / 累计建站 1；按日 1 行；App 路由 `login 1 1`、`overview 1 1`；来源 `mcp 1`；无横向溢出；`sessionStorage` 有 key、`localStorage` 无、URL 不含 token。
  - 刷新后仍通过 `sessionStorage` 加载同一看板；点击 `7 天` 后 `aria-pressed` 切到 `7` 且数据保持；切英文后 `lang=en`、标题 `Platform stats`、`Landing views`、`Daily trend`，按钮选中态保持；切回中文再切主题后 `data-theme=dark`。
  - 390×844 视口：`overflowX:false`，汇总卡两列 `177px 177px`，所有可见按钮高度 36px；恢复 1440×900 后点击“清除 Token”回到登录卡，`sessionStorage` 已清除且输入框为空。
- 最终修复部署 `685ba03b` 后再次真实浏览器验证 `/admin/stats/`：初始登录卡 → 管理员 token → 30 天数据（Landing 2 / 今日 UV 2、App 2 / 今日 UV 1、建站 1）；切 7 天、切回 30 天 `aria-pressed` 与数据一致；模拟断网点击 7 天后仍保持 `30` 选中与旧 30 天数据，并显示 `加载失败，请检查网络或稍后重试。`（不会出现“7 天选中但显示 30 天数据”）；恢复正常后清除 token 回到登录卡，`sessionStorage` 清除、URL 无 token。
- 产物/来源边界：App `source:"app"` 的同源 `/api/site-created` 由 `web/test/stats.test.ts` 覆盖并验证无 Origin 403、合法 token 写入；本次生产真实建站写入通过 MCP `source:"mcp"` 完成（临时仓库已删除，聚合计数保留）。DNT / GPC、日哈希轮换、限流、超时等由单测覆盖；未在真实设备制造 DNT/GPC 浏览器或广告拦截场景。

## 4. CI 与最终发布

- 代码提交：`932cde9`（平台统计实现）→ `810df8a`（关闭独立复审 M1 + L1–L7）；主线推送 `origin/main` 成功；App CI 在 `932cde9` 与 `810df8a` 均包含 `pnpm verify:arch`（含 plan-local guard）、Web 156 tests、`pnpm verify:landing`、MCP 88 tests、三包 strict unused、Web/MCP build 全绿。
- 最终 Cloudflare Pages 部署 `685ba03b`（对应 `810df8a` 构建）；发布文档提交随后推送并创建 `v0.8.0` tag / GitHub Release，核对远程 tag 指向最终文档提交。

## 5. 独立对抗式审查

- 独立只读 reviewer（会话 `ses_d6964376affeGX7L3RDylqBQjy`）审查 diff `d70a24f..932cde9` 与工作区，结论 **PASS**（无 High / 阻塞），提出 1 个 Medium + 7 个 Low：
  - **M1**：MCP 把 `GITHUB_TOKEN`（可能是宽权限 PAT）在 `create_site` 后 POST 到统计端点 → 已在 `810df8a` 修复：`makeGitHub` 记录 auth source 到 WeakMap，`shouldReportSiteCreated` 跳过 `env` 来源，仅 Colophon Device Flow 本地文件 token 上报；`AgentSessionOptions.createSiteImpl` 支持行为测试；`docs/platform-stats.md` 记录。
  - **L1**：`/api/stats` 的 `_headers` 规则不作用于 Function 响应，生产缺 `X-Robots-Tag` → Function 直接设置响应头；移除无效规则、添加 `/admin/stats` 重定向规则；生产 curl 回读通过。
  - **L2**：看板范围切换旧请求可覆盖新范围 → 加 `requestSeq` 忽略过期响应；`state.days` 只由成功响应 `report.days` 提交；断网/清除 token 递增序列；`685ba03b` 真实浏览器断网场景已验证。
  - **L3**：无 Content-Length 时分块请求会把整个 body 先读进内存 → `readJsonBody` 改为流式 reader 累计字节，超限立即 cancel 并返回 413；补流式测试。
  - **L4**：landing check 的 Chrome exit 计时器泄漏与 WebSocket open 无超时 → 清理 exit timer，WebSocket open 10 s 超时并关闭 socket。
  - **L5**：CLI 无测试且 JSON 提取脆弱 → 导出可测函数、平衡括号/字符串感知提取，容忍 Wrangler 横幅与尾随日志，新增 `web/test/stats-cli.test.ts` 4 项。
  - **L6**：测试缺口 → 去除恒真断言；新增 `/api/site-created` 405/415/600 字符 token 401、流式 413、看板序列静态断言、MCP 成功一次/失败零次/抛错 reporter 隔离/env skip 行为测试。
  - **L7**：只读导览路由变化会发送 `app_route` → `App.tsx` 在 `tour.status === "active"` 时跳过路由统计；退出导览后正常统计一次所在路由；测试覆盖。
- 修复后同一 reviewer 只读复核 `810df8a` 并核对生产 `685ba03b`：**M1 与 L1–L7 全部 CLOSED，无新 High/Medium/Low，最终 PASS**。其余已核查项（端点鉴权/校验/HMAC/聚合口径、D1 不落原始 IP/UA/token/id、看板 token 生命周期与无 XSS、无公开入口、MCP 工具面与外发边界、PLAN 本地化 guard、版本一致性）均无问题。

## 6. 边界与已知限制

- 平台统计是匿名趋势指标：客户端事件会被广告拦截、DNT / GPC、禁 JS、断网或 D1 瞬时失败少计；限流为每 isolate 内存限流，不跨 isolate 共享；写端点都可被刷，因此只存聚合行、`/api/stats` 不返回明细。
- 当前只统计 `colophonapp.pages.dev`，未来自定义域名需调 host 白名单；历史建站不回填；未自动清理历史聚合行。
- 用户站点 GoatCounter 保持不变，不代理、不读取、不修改；主题、模板、core 内容模型与 MCP 16 工具面不变。
- 已有用户站点 `.gitignore` 更新仍需下一次主题更新 / 换主题；未批量改写用户仓库；未跑完整 Windows / Edge / Firefox / Safari / VoiceOver 矩阵。
- 分支保护 `enforce_admins:false` 允许仓库 owner 紧急绕过；Dependabot 自动 PR 不随本版本合并。
- 独立只读 reviewer 的发现与 Low 残余处理见 §5；复审 PASS 后未遗留阻塞问题。MCP 对 `GITHUB_TOKEN` 环境变量 token 不上报建站统计（避免宽权限 PAT 外发）。
