# 0.8.2 验收记录 — 隐私与信任收口

> 日期：2026-12-25。范围：公开双语隐私政策与使用条款、`SECURITY.md`、公开入口链接、D1 每日聚合行 365 天保留与无标识累计表、Cloudflare Web Analytics 实测披露、版本与文档同步。`PLAN.md` 仅本地维护，不上传 GitHub。

## 1. 需求与锁定口径

- 公开页面：`web/public/privacy/index.html` → `/privacy/`，`web/public/terms/index.html` → `/terms/`，静态双语（zh / en）、明暗、响应式；不加载 Colophon D1 / GoatCounter 请求，不新增第三方脚本；入口在 Landing 页脚、AuthTopbar（Login / Setup）与 AccountMenu，App 内新标签打开，热区 ≥36px。
- 隐私政策覆盖：平台与用户自建站点的边界；GitHub OAuth `public_repo` 与 token 仅存当前标签页 `sessionStorage`、服务端不保存；MCP 本地 Device Flow token 位置与唯一一次建站上报传输；D1 事件、HMAC 与不保存的原始数据；DNT/GPC 对浏览器页面的行为；Cloudflare Web Analytics、GoatCounter、GitHub、Cloudflare 第三方处理者与各自政策链接；365 天保留与无标识累计；浏览器本地存储与清除方式；GitHub Issues 与 Security Advisories 联系渠道。
- **MCP token 披露（High H1 修复）**：`/privacy/` 第 2 节与 `/terms/` 适用范围明确：MCP 是本地运行的服务器，唯一托管接口是 `https://colophonapp.pages.dev/api/site-created`；只有使用本地 Device Flow token 且 `create_site` 成功时，该 token 才通过 HTTPS JSON 请求体发送一次，服务端只用于调用 GitHub `/user` 派生匿名创建者 HMAC（不保存、不写日志，返回 204）；本地 `GITHUB_TOKEN` 环境变量不会被发送。
- **DNT / GPC**：浏览器中的 Colophon 页面在 DNT / GPC 下不发送 D1 事件、不加载 GoatCounter；DNT/GPC 是浏览器信号，MCP 在服务端成功建站仍会上报一次匿名 `site_created`。Cloudflare Web Analytics 不被 DNT/GPC 抑制，隐私页如实披露。
- Cloudflare Web Analytics 保留且如实披露：生产实测启用 DNT 或 GPC 时，Cloudflare beacon 仍加载并向 `cloudflareinsights.com/cdn-cgi/rum` 发送请求，且出现在 `/privacy/`、`/terms/`；隐私页第 4 节与 `docs/platform-stats.md` 同步。
- 保留期：
  - `web/migrations/0002_stats_retention.sql` 新增 `site_created_totals(source, sites, updated_at)`（无访客 / 创建者标识），从现有 `site_created_daily` 按来源回填。
  - `recordSiteCreated` 通过 D1 `batch` 双写每日行与累计表；`SITE_CREATED_TOTAL_UPSERT_SQL` 在累计表已有行时用 `MAX(sites + 1, SUM(site_created_daily.sites))` 追赶遗留行，缺行时以当前每日行总和为起点。
  - `pruneExpiredStats(db, now)` 在 `/api/site-created` 与 `/api/stats` 请求中执行：先幂等对账累计表（`RECONCILE_SITE_CREATED_TOTALS_SQL`，按 source 取 `MAX(existing, daily SUM)`），再删除 `day < utcDayStart(365, now)` 的 `visit_daily` 与 `site_created_daily` 行（含访客与创建者 HMAC）。
  - `pruneExpiredVisits(db, now)` 在 `/api/events` 请求中只清理过期 `visit_daily` 行，避免每次访问事件对账 / 扫描建站表；无定时 Worker / 新凭据。
  - 阈值与边界：每日行保留含今日在内的最近 365 天（UTC）；清理为惰性，`visit_daily` 由 `/api/events` 清理，`site_created_daily` 由 `/api/site-created` 或 `/api/stats` 清理；`site_created_totals` 不受清理影响。
  - 对账限制：MAX 对账要求每日行尚未被清理；0.8.2 之前没有清理逻辑，所有历史每日行完整保留到新 Functions 首次请求，因此本次升级窗口安全；未来在已有清理后升级需先独立回填 / 对账（见 `docs/platform-stats.md`）。
  - `GET /api/stats`：`sites.allTime` 只含无标识 `created`；新增 `sites.retainedCreators`（最近 365 天独立创建者）；移除 `allTime.creators`。看板、CLI 与 `docs/platform-stats.md` 同步。
- `SECURITY.md`：最新 `0.x`（当前 `0.8.2`）与 `main` 支持版本、GitHub Security Advisories 私密报告、勿公开贴密钥、best-effort 无固定 SLA；不公开个人邮箱。GitHub 仓库私密漏洞报告已启用（`{"enabled":true}`）。
- 不新增 MCP 工具（仍 16 个）；不改 core 内容模型、主题、模板与用户站点 GoatCounter 行为。

## 2. 变更文件

- 服务端 / 数据：`web/migrations/0002_stats_retention.sql`、`web/functions-lib/stats.ts`、`web/functions/api/events.ts`、`web/functions/api/site-created.ts`、`web/functions/api/stats.ts`、`scripts/stats-report.mjs`。
- 页面 / 前端：`web/public/privacy/index.html`、`web/public/terms/index.html`、`web/index.html`（Landing 页脚与“服务端不保存 token”文案）、`web/src/components/AuthTopbar.tsx`、`web/src/components/AccountMenu.tsx`、`web/src/atelier.css`、`web/src/lib/i18n.ts`、`web/admin/stats/index.html`。
- 文档 / 版本：`SECURITY.md`、`README.md`、`README.zh.md`、`AGENTS.md`、`docs/README.md`、`docs/platform-stats.md`、`web/public/changelog.json`、`core/package.json`、`mcp/package.json`、`mcp/src/config.ts`、`mcp/test/server.test.ts`、`web/src/lib/feedback.ts`。
- 测试：`web/test/privacy.test.ts`（新增）、`web/test/stats.test.ts`、`web/test/stats-cli.test.ts`、`web/test/goatcounter.test.ts`。

## 3. 本地门禁

- 最终代码提交 `269865a` 上运行 `pnpm verify` exit 0：Core 26 files / 314 tests、MCP 6 files / 88 tests、Web 170 tests；三包 typecheck 与 strict unused 通过；`check-arch: OK (22 core files, AGENTS budgets verified)`（根 `AGENTS.md` 12285 bytes、`web/AGENTS.md` 12253 bytes，均 ≤12288）；`plan-local check: OK`。
- 构建：Service Worker `colophon-shell-744c8f36dbd2`，产物 `assets/app-CPqa0lhG.js` / `assets/app-Cn7-_LQ8.css`。
- Landing 手工门禁（`web/AGENTS.md` 要求）：
  - `copy-lint.mjs dist/index.html --kind software`：`0 FAIL, 0 WARN`。
  - `layout/check.mjs --url dist/index.html --profile .taste/chrome --sizes 1440x900`：exit 0，`no findings`。
  - `layout/check.mjs ... --sizes 390x844`：exit 1，仅已登记 `hero-fold` 豁免，无其他 findings。
- 测试新增覆盖：静态页双语 / 明暗 / head 首屏初始化 / Atelier accent / `prefers-contrast` / 无分析脚本或 fetch；H1 语义断言（必须披露 MCP `/api/site-created` 与 `GITHUB_TOKEN` 不发送，拒绝“不会发送给 Colophon 服务器”）；本地存储 `colophon.changelog.v1.<login>` 与退出清除范围；迁移回填、双写、365 天边界清理、累计 `created` 不变、遗留 gap 行对账 / 幂等 / 不重复累计 / 缺累计行时按每日行总和补齐、`/api/stats` 新字段、CLI 输出与看板文案。
- 未改 `web/AGENTS.md`（12 KB 预算仅剩 35 bytes；隐私 / 条款页规则写入根 `AGENTS.md`、`docs/platform-stats.md` 与本验收文档）。

## 4. 生产部署、数据与真实环境证据

### 4.1 D1 迁移（先于新 Functions 部署）

- 远程数据库 `colophon-stats`（`e04ba4a6-02db-4c0a-87a1-dbeb3d44a9f4`）此前由 `0001` 直接建表，`d1_migrations` 为空；先补记 `0001_stats.sql` 已应用，再运行 `npx wrangler d1 migrations apply colophon-stats --remote -y`：
  - `0002_stats_retention.sql` ✅（3 commands executed，Wrangler 失败自动回滚）。
  - 远程回读：`site_created_totals` 存在（迁移前累计建站 `mcp: 1` 已回填为无标识累计行）；`d1_migrations` 含 `0001_stats.sql` 与 `0002_stats_retention.sql`。
- 迁移只增加表与回填；新 Functions 部署后 `/api/stats?days=7` 返回 200（验证 D1 接受对账 batch SQL），`POST /api/events` 返回 204（验证 `pruneExpiredVisits` 在 D1 正常执行）。

### 4.2 提交、CI 与最终部署

- 代码提交（已推送 `main`）：
  - `8b5a87a` — `feat(privacy): add privacy notice, terms, retention and disclosures (0.8.2)`；App CI `51717146702` success。
  - `debb1c2` — `fix(privacy): close 0.8.2 review findings`；App CI `51717886331` success。
  - `1b9a975` — `fix(stats): tighten totals reconciliation and prune event traffic`；App CI `51718257184` success。
  - `269865a` — `fix(privacy): specify lazy pruning triggers in retention notice`；App CI `51718602487` success（见下）。
- **最终生产部署**：`7ad15385`（`https://7ad15385.colophonapp.pages.dev`，从 `269865a` 的 `dist` 部署；生产域名 `https://colophonapp.pages.dev` 指向它）：
  - `/`、`/app/`、`/privacy/`、`/terms/`、`/changelog.json` 均 200；`/app/` 资产 `assets/app-CPqa0lhG.js` / `assets/app-Cn7-_LQ8.css`、SW `colophon-shell-744c8f36dbd2`；`/changelog.json` 首条 `0.8.2`；`/mcp/colophon-mcp.mjs` 含 `0.8.2`。
  - `/privacy/`、`/terms/` 生产源码与仓库一致（除 Cloudflare 自动注入的注记 / beacon）；`/privacy/` 含最新惰性清理触发措辞（`visit_daily` → `/api/events`，`site_created_daily` → `/api/site-created` 或 `/api/stats`）。
  - `GET /api/stats?days=7`（管理员 Bearer token，不打印）HTTP 200，`Cache-Control: no-store`、`X-Robots-Tag: noindex, nofollow`（Function 直接设置；HEAD 请求按设计 405），返回 `sites.retainedCreators: 1`、`sites.allTime: {"created":1}`（无 `allTime.creators`），`goatcounter configured:true, available:true`；动态计数快照：Landing 11 / App 14 / 新建 1 / GoatCounter 12（随验收访问变化）。
  - `POST /api/events` 同源 `{"event":"app_route","route":"site"}` → 204（生产 D1 验证 `pruneExpiredVisits`）。
  - GitHub 私密漏洞报告：`gh api -X PUT repos/GakkiLov3/colophon/private-vulnerability-reporting` 后回读 `{"enabled":true}`；`SECURITY.md` 在 `main`；GitHub Issues / Security Advisories / Cloudflare / GoatCounter / GitHub 隐私政策链接均 HTTP 200。

### 4.3 Cloudflare Web Analytics 与真实浏览器验收（Ego Browser，任务空间 `colophon-082-acceptance`）

- **Landing 普通访问**：加载脚本 `gc.zgo.at/count.js` 与 `static.cloudflareinsights.com/beacon.min.js`；资源含 `/api/events`、`colophonapp.goatcounter.com/count?p=%2F...`、`cloudflareinsights.com/cdn-cgi/rum`。
- **Landing DNT=1**：只有 `static.cloudflareinsights.com/beacon.min.js` 脚本；资源含 `cloudflareinsights.com/cdn-cgi/rum`；无 `gc.zgo.at` / GoatCounter / `/api/events`。
- **Landing GPC=true**：只有 Cloudflare beacon 脚本与 RUM 请求；无 Colophon D1 / GoatCounter。
- **`/privacy/` DNT=1 与 `/terms/` GPC=true（最终版本）**：均只有 Cloudflare beacon 脚本与 `cloudflareinsights.com/cdn-cgi/rum` 请求；无 Colophon D1 / GoatCounter；与隐私页第 4 节披露一致。
- **公开页渲染（最终版本）**：
  - `/privacy/` 与 `/terms/` 首屏 `<head>` 内联脚本先根据 `colophon.locale` / `colophon.mode` / 系统偏好设置 `<html lang>`、标题、`data-theme` 与主题色，无中文 / 明亮闪烁；默认（浏览器存储）en + dark accent `#a4d8b6`，切换后 zh + light accent `#275c48`；390×844 下 `scrollWidth == innerWidth == 390`，语言按钮高 44px；页脚隐私 / 条款链接高 44px。
  - 两页只加载 Cloudflare 注入 beacon（无 GoatCounter / 自有统计脚本）；内部隐私 ↔ 条款链接可用，外部政策链接 `target="_blank" rel="noopener noreferrer"`。
- **入口链接（最终版本）**：
  - Landing 页脚隐私 / 条款链接可见、高 44px；Landing 文案已改为“服务端也不保存 token” / “our servers do not store your token”。
  - AuthTopbar（登录 / Setup）`.auth-legal` 隐私 / 条款链接可见、高 36px、`_blank` + `noopener noreferrer`，文案中英随界面。
  - 登录态 AccountMenu 打开后隐私 / 条款链接可见、高 40px、`_blank` + `noopener noreferrer`（中文“隐私政策 / 使用条款”）。
- **管理员看板 `/admin/stats/`（最终版本）**：
  - 登录后 `#dashboard-view` 显示，标签「近 365 天独立创建者」值 `1`，备注「累计新建网站：1」，Landing 11 / App 14 / 新建 1 / GoatCounter 12（动态）；`7 / 30 / 90` 天切换成功（7 天响应约 3.6 秒，受 GoatCounter API 耗时影响；响应成功后才更新选中态）。
  - 管理员 token 仅存 `sessionStorage["colophon.statsKey"]`（`localStorage` 无统计 key、URL 不含 token）；390×844 无横向溢出；点击「清除 Token」清空 `sessionStorage` 并回到登录卡。
- **边界**：数值为验收时快照，会随正常访问变化；测试访问计入 D1 / GoatCounter 聚合；未删除 / 改写既有 GoatCounter 站点 `colophonapp` 数据。

### 4.4 最终验收清单

- [x] 本地 `pnpm verify`、Landing copy-lint / layout 与构建产物核对（提交 `269865a`）。
- [x] D1 `0002` 迁移先于新 Functions 应用，线上 `GET /api/stats` 200 与 `POST /api/events` 204。
- [x] 最终部署 `7ad15385` 回读页面、资产、SW、changelog、MCP `an="0.8.2"`、API headers。
- [x] 真实 Ego Browser：`/privacy/`、`/terms/` 中英 / 明暗 / 390、无 Colophon 统计脚本、head 首屏初始化；DNT / GPC 下 Cloudflare beacon 实测披露。
- [x] Landing 页脚、AuthTopbar、AccountMenu 入口（新标签、热区 ≥36px）；管理员看板字段 / 范围切换 / token 生命周期 / 390。
- [x] 真实 Colophon MCP 只读回归：`~/.config/colophon-mcp/server.mjs` 681,603 bytes、SHA-256 前缀 `7372258e7ca6f569…`、version `0.8.2`、16 tools；`get_site colophon-demo` → `GakkiLov3/colophon-demo` / `fuwari`；`validate` → `ok:true, errors:0, warnings:0, pending:[]`。
- [x] `pnpm stats:report --days 7`：exit 0，输出「累计新建网站: 1（无标识累计表，不随每日行清理）」「近 365 天独立创建者: 1」与 365 天说明。
- [x] 清理：仓库无临时文件 / 密钥；长期本地管理员凭据 `/Users/gyk/.config/colophon/stats-admin-token`（mode `600`，不入库）保留供管理员使用，未复制为临时文件或打印；早期 `.colophon-stats-admin` 临时文件不存在。
- [x] 独立只读对抗式复审无阻塞，代码 / 候选 PASS，所有 Low 关闭（见 §5）；发布收尾（文档提交、tag、GitHub Release）见文末。

## 5. 独立对抗式复审与 Low 关闭

独立只读 reviewer 会话 `ses_d54c1d6a2ffeb17b1TINYQBYHQ`（不改文件、不提交、不部署、不读取密钥）多轮复核：

1. **首轮（`8b5a87a` / 候选 `10341df8`）：BLOCKED — 1 High / 1 Medium / 5 Low**
   - **H1（High）**：隐私页称 MCP Device Flow token “不会发送给 Colophon 服务器”，与 `mcp/src/visit-stats.ts` → `mcp/src/session.ts` → `/api/site-created` 的实际传输及内部文档矛盾。→ 已在 `/privacy/` 第 2 节 / 适用范围与 `/terms/` 重写为准确披露（仅 Device Flow token + `create_site` 成功时发送一次，服务端用于 GitHub `/user` → HMAC，不保存 / 不写日志，`GITHUB_TOKEN` 环境变量不发送）；`privacy.test.ts` 加语义与否定断言。
   - **M1（Medium）**：迁移先于新 Functions 部署的窗口内，旧函数只写 `site_created_daily`，可能导致累计建站数永久少计。→ `pruneExpiredStats` 删除前先幂等对账（`RECONCILE_SITE_CREATED_TOTALS_SQL`，`MAX(existing, daily SUM)`）；`SITE_CREATED_TOTAL_UPSERT_SQL` 用 `MAX(sites + 1, daily SUM)` 并在缺行时以每日行总和起步；增加遗留 gap 行 / 幂等 / 缺行测试；文档记录 0.8.2 升级不变式与后续升级限制。
   - **L1（Low）**：本地存储列表漏 `colophon.changelog.v1.<login>`，退出登录清除范围写错。→ 已补披露，精确区分退出清除与会话外保留项，并加测试。
   - **L2（Low）**：“完整简短说明 / short Terms for the full summary” 文案矛盾。→ 改为“完整说明见使用条款 / See the Terms for details.”，测试拒绝旧文案。
   - **L3（Low）**：隐私测试仅关键词、365 天测试写死日期会随时间失败。→ 加语义 / 否定断言；测试期望改为按 cutoff 动态计算；补充对账测试。
   - **L4（Low）**：静态页语言 / 明暗在 body 末尾初始化会闪烁，且使用了 Atelier 主色之外的 accent。→ `lang` / `theme` / `title` 初始化移入 `<head>` 首屏前；accent 改为 `#275c48` / `#a4d8b6`；补 `prefers-contrast: more`；测试断言。
   - **L5（Low）**：发布收尾未完成（tag / Release 未建、验收占位）。→ 本文档提交、`v0.8.2` tag、GitHub Release 与最终复核完成。
2. **第二轮（`debb1c2` / 候选 `c984428a`）：PASS（代码 + 候选），无 High / Medium**；确认 H1、M1（本次上线路径）、L1–L4 关闭，提出 3 个新 Low：
   - **Low 1**：对账 catch-up 测试未真正走到 MAX 分支，缺累计行 INSERT 分支未覆盖；MAX 对已清理历史有理论限制。→ `SITE_CREATED_TOTAL_UPSERT_SQL` 缺行分支改以每日行总和为起点；测试改为 gap `sites=5` 断言 7（旧 `sites+1` 仅 4）并增加删除累计表后断言 8；文档记录 MAX 限制与升级前提。
   - **Low 2**：若每次 `/api/events` 都跑对账会带来不必要 D1 写 / 扫描成本。→ 新增 `pruneExpiredVisits`，`/api/events` 只清理过期 `visit_daily`；完整对账 / 两表清理保留在 `/api/site-created` 与 `/api/stats`；文档同步。
   - **Low 3**：changelog 的 DNT 表述未写“浏览器页面”。→ 中英文改为 browser-page，并注明 MCP 服务端建站仍上报匿名 `site_created`。
3. **第三轮（`1b9a975` / 候选 `ce12ed61`）：PASS（代码 + 候选），Low 1–3 关闭，无新阻塞**；提出 2 个 Low：
   - **Low 1**：隐私页保留期限写“统计接口下一次请求清理”对 `site_created_daily` 不够精确。→ `269865a` 更新 `/privacy/` §7 中英文：`visit_daily` 在后续 `/api/events` 清理，`site_created_daily` 在后续 `/api/site-created` 或 `/api/stats` 清理；测试断言新文案。
   - **Low 2**：本验收文档仍为旧占位 / 旧 endpoint 描述。→ 本文档最终化。
4. **发布收尾复核**：`269865a` 部署 `7ad15385` 后的最终 tag / GitHub Release 核对见 §4.2 与 GitHub Release；reviewer 最终 L5 复核记录在交付消息中，不追改已发布验收文档。

## 6. 已知边界

- Cloudflare Web Analytics 由 Cloudflare Pages 自动注入，Colophon 不控制其是否运行；DNT/GPC 不抑制它，已在隐私页与本文档披露，用户需自行用浏览器 / 扩展阻止 `static.cloudflareinsights.com` 与 `cloudflareinsights.com`。
- D1 每日行（含访客 / 创建者 HMAC）只保留最近 365 天（UTC，含今日）；`visit_daily` 在 `/api/events` 清理，`site_created_daily` 在 `/api/site-created` 或 `/api/stats` 清理；无对应请求时过期行可能短暂滞留；无标识 `site_created_totals` 长期保留；`retainedCreators` 只统计保留窗口内，不能与历史累计混用。
- 对账限制：`MAX` 对账依赖每日行尚未被清理；0.8.2 之前无清理逻辑，本次上线窗口安全；未来在已有清理后升级必须先完成独立回填 / 对账，不能只依赖每日行求和。
- 本版是简短隐私政策 / 使用条款与安全联系渠道，不提供法律实体、DPO、完整合同或 SLA；不替用户自建站点生成隐私政策，不代理用户站点 GoatCounter。
- 未新增 MCP 工具、主题、模板或 core 内容模型变更；历史验收文档中的旧统计口径快照不回写。
- 保留 `0001_stats.sql` 直接建表历史：远程 `d1_migrations` 补记 `0001` 后应用 `0002`，仅修正迁移跟踪，不改表结构或数据。
- 长期本地管理员凭据 `/Users/gyk/.config/colophon/stats-admin-token`（mode `600`，不入库）保留供管理员使用；验收期间未打印或提交。
