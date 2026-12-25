# 0.8.2 验收记录 — 隐私与信任收口

> 日期：2026-12-25。范围：公开双语隐私政策与使用条款、`SECURITY.md`、公开入口链接、D1 每日聚合行 365 天保留与无标识累计表、Cloudflare Web Analytics 实测披露、版本与文档同步。`PLAN.md` 仅本地维护，不上传 GitHub。

## 1. 需求与已锁定口径

- 公开页面：`web/public/privacy/index.html` → `/privacy/`，`web/public/terms/index.html` → `/terms/`，静态双语（zh / en）、明暗、响应式；不加载 Colophon D1 / GoatCounter 请求，不新增第三方脚本；入口在 Landing 页脚、AuthTopbar（Login / Setup）与 AccountMenu，App 内新标签打开，热区 ≥36px。
- 隐私政策覆盖：平台与用户自建站点的边界；GitHub OAuth `public_repo` 与 token 仅存当前标签页 `sessionStorage`；MCP 本地 token 位置；D1 事件、HMAC 与不保存的原始数据；DNT/GPC 对 Colophon 自有统计的行为；Cloudflare Web Analytics、GoatCounter、GitHub、Cloudflare 第三方处理者与各自政策链接；365 天保留与无标识累计；浏览器本地存储与清除方式；GitHub Issues 与 Security Advisories 联系渠道。
- Cloudflare Web Analytics 保留且如实披露：不关闭 Cloudflare beacon，不假设其遵守 DNT/GPC；生产实测后把行为写进隐私页。
- 保留期：
  - `web/migrations/0002_stats_retention.sql` 新增 `site_created_totals(source, sites, updated_at)`（无访客 / 创建者标识），从现有 `site_created_daily` 按来源回填。
  - `recordSiteCreated` 通过 D1 `batch` 双写每日行与累计表。
  - `pruneExpiredStats(db, now)` 删除 `day < utcDayStart(365, now)` 的 `visit_daily` / `site_created_daily`（含访客与创建者 HMAC），在 `/api/events`、`/api/site-created`、`/api/stats` 请求中惰性执行；无定时 Worker / 新凭据。
  - `GET /api/stats`：`sites.allTime` 只含无标识 `created`；新增 `sites.retainedCreators`（最近 365 天独立创建者）；移除 `allTime.creators`。看板、CLI 与 `docs/platform-stats.md` 同步。
- `SECURITY.md`：最新 `0.x`（当前 `0.8.2`）支持版本、GitHub Security Advisories 私密报告、勿公开贴密钥、best-effort 无固定 SLA；不公开个人邮箱。GitHub 仓库私密漏洞报告已启用。
- 不新增 MCP 工具（仍 16 个）；不改 core 内容模型、主题、模板与用户站点 GoatCounter 行为。

## 2. 变更文件

- 服务端 / 数据：`web/migrations/0002_stats_retention.sql`、`web/functions-lib/stats.ts`、`web/functions/api/events.ts`、`web/functions/api/site-created.ts`、`web/functions/api/stats.ts`、`scripts/stats-report.mjs`。
- 页面 / 前端：`web/public/privacy/index.html`、`web/public/terms/index.html`、`web/index.html`（Landing 页脚）、`web/src/components/AuthTopbar.tsx`、`web/src/components/AccountMenu.tsx`、`web/src/atelier.css`、`web/src/lib/i18n.ts`、`web/admin/stats/index.html`。
- 文档 / 版本：`SECURITY.md`、`README.md`、`README.zh.md`、`AGENTS.md`、`docs/README.md`、`docs/platform-stats.md`、`web/public/changelog.json`、`core/package.json`、`mcp/package.json`、`mcp/src/config.ts`、`mcp/test/server.test.ts`、`web/src/lib/feedback.ts`。
- 测试：`web/test/privacy.test.ts`（新增）、`web/test/stats.test.ts`、`web/test/stats-cli.test.ts`、`web/test/goatcounter.test.ts`。

## 3. 本地门禁

- `pnpm verify` exit 0：Core 26 files / 314 tests、MCP 6 files / 88 tests、Web 169 tests（现行 `main` 首次验证；后续补充统计端点清理断言后复跑见 §4）；三包 typecheck 与 strict unused 通过；`check-arch: OK (22 core files, AGENTS budgets verified)`（根 `AGENTS.md` 12285 bytes、`web/AGENTS.md` 12253 bytes，均 ≤12288）；`plan-local check: OK`。
- 构建：Service Worker `colophon-shell-744c8f36dbd2`，产物 `assets/app-CPqa0lhG.js` / `assets/app-Cn7-_LQ8.css`。
- Landing 手工门禁（`web/AGENTS.md` 要求）：
  - `copy-lint.mjs dist/index.html --kind software`：`0 FAIL, 0 WARN`。
  - `layout/check.mjs --url dist/index.html --profile .taste/chrome --sizes 1440x900`：exit 0，`no findings`。
  - `layout/check.mjs ... --sizes 390x844`：exit 1，仅已登记 `hero-fold` 豁免，无其他 findings。
- 尚未改 `web/AGENTS.md`（12 KB 预算仅剩 35 bytes；隐私 / 条款页规则已写入根 `AGENTS.md`、`docs/platform-stats.md` 与本验收文档）。

## 4. 生产部署、数据与真实环境证据

### 4.1 D1 迁移（先于新 Functions 部署）

- 远程数据库 `colophon-stats`（`e04ba4a6-02db-4c0a-87a1-dbeb3d44a9f4`）此前由 `0001` 直接建表，`d1_migrations` 为空；先补记 `0001_stats.sql` 已应用，再运行 `npx wrangler d1 migrations apply colophon-stats --remote -y`：
  - `0002_stats_retention.sql` ✅（3 commands executed，rollback-on-error 机制由 Wrangler 提供）。
  - 远程回读：`site_created_totals` 存在（迁移前累计建站 `mcp: 1` 已回填为无标识累计行）；`d1_migrations` 含 `0001_stats.sql` 与 `0002_stats_retention.sql`。
- `0002` 仅增加表与回填，不修改 / 删除旧行；旧行清理由新 Functions 请求惰性执行。

### 4.2 候选部署 `10341df8`

- 部署命令：`cd web && npx wrangler pages deploy dist --project-name colophonapp`（经本机代理）→ `https://10341df8.colophonapp.pages.dev`，随后生产域名回读：
  - `/privacy/` 200（41,215 bytes）、`/terms/` 200（18,368 bytes）、`/privacy` / `/terms` 308 到带斜杠路径；`/changelog.json` 首条 `0.8.2`；`/mcp/colophon-mcp.mjs` 含 `an="0.8.2"`；`/app/`、`/` 200。
  - `/api/stats?days=7`（管理员 Bearer token，不打印）：HTTP 200，含 `sites.retainedCreators: 1`、`sites.allTime.created: 1`，无 `allTime.creators`；`goatcounter configured:true, available:true`；`Cache-Control: no-store`、`X-Robots-Tag: noindex, nofollow` 由 Function 响应直接设置（`curl -I` 的 HEAD 请求按设计 405，GET 用 `-D -` 验证）。
  - 仓库 GitHub 私密漏洞报告：`gh api -X PUT repos/GakkiLov3/colophon/private-vulnerability-reporting` → 回读 `{"enabled":true}`。

### 4.3 真实浏览器（Ego Browser，任务空间 `colophon-082-privacy-probe`）

在生产域名 `https://colophonapp.pages.dev/`（部署 0.8.1 时基线探测；候选部署 `10341df8` 下隐私 / 条款页已由 curl 确认注入 Cloudflare beacon，最终 0.8.2 部署后复测见下）：

- 普通 Landing：`scripts: ["https://gc.zgo.at/count.js", "https://static.cloudflareinsights.com/beacon.min.js"]`；资源含 `/api/events`、`colophonapp.goatcounter.com/count?p=%2F...`、`cloudflareinsights.com/cdn-cgi/rum`。
- 注入 `navigator.doNotTrack = "1"` 的 Landing：`dnt:"1"`；只有 `static.cloudflareinsights.com/beacon.min.js` 脚本；资源含 `cloudflareinsights.com/cdn-cgi/rum`；**无 `gc.zgo.at`、无 GoatCounter、无 `/api/events`**。
- 注入 `navigator.globalPrivacyControl = true` 的 Landing：`gpc:true`；同样只有 Cloudflare beacon 脚本与 RUM 请求；**无 Colophon D1 / GoatCounter**。
- 普通 App `/app/`：脚本含 `app-*.js`、`gc.zgo.at/count.js`、Cloudflare beacon；资源含 `/api/events`（`app_open` / `app_route`）、GoatCounter `/app/` 与 `/app/login`、Cloudflare RUM。
- 结论：DNT/GPC 精准抑制 Colophon 自有 D1 与 GoatCounter，但 **Cloudflare Web Analytics beacon 在 DNT 与 GPC 下仍加载并上报**，与隐私页第 4 节披露一致。候选部署 `/privacy/` 与 `/terms/` 响应均被 Cloudflare 注入 beacon（curl 源码计数），因此隐私页“可能出现在包括本页与条款页”的表述与实测一致。

### 4.4 待最终部署回写的验收

- [ ] 最终提交 / CI / 最终生产部署哈希与 assets 回读（提交前避免把候选哈希当最终哈希）。
- [ ] 0.8.2 生产浏览器：`/privacy/` 与 `/terms/` 的中英 / 明暗 / 390 无横向溢出、无 Colophon 统计脚本（GoatCounter 脚本标签为 0；Cloudflare 自动注入除外）、内部链接可达；Landing 页脚、登录 / Setup 页脚、AccountMenu 的隐私 / 条款入口（新标签、≥36px）。
- [ ] 生产浏览器 DNT / GPC 下 `/privacy/` 与 `/terms/` 的 Cloudflare beacon 仍加载（核实披露）；管理员看板「近 365 天独立创建者」与累计建站字段渲染、7/30/90 切换。
- [ ] 真实 Colophon MCP 只读回归（16 tools / `get_site colophon-demo` / `validate`）；公开 demo 站未受影响。
- [ ] 清理临时 admin token 文件（`/Users/gyk/.config/colophon/stats-admin-token` 为长期本地管理员凭据，若保留需明确记录；验收用临时副本删除）。

## 5. 独立对抗式复审

待提交实现后由独立只读 subagent 审查代码、生产候选与隐私口径；阻塞项必须清零，Low 残余全部关闭后回写本节与最终提交 / tag / Release。

## 6. 已知边界

- Cloudflare Web Analytics 由 Cloudflare Pages 自动注入，Colophon 不控制其是否运行；DNT/GPC 不抑制它，已在隐私页与本文档披露，用户需自行用扩展 / 拦截器停止。
- D1 每日行（含访客 / 创建者 HMAC）只保留最近 365 天；清理在统计 Functions 下一次请求时执行（无定时任务）；无标识 `site_created_totals` 长期保留；`retainedCreators` 只统计保留窗口内，不能与历史累计混用。
- 本版是简短隐私政策 / 使用条款与安全联系渠道，不提供法律实体、DPO、完整合同或 SLA；不替用户自建站点生成隐私政策，不代理用户站点 GoatCounter。
- 未新增 MCP 工具、主题、模板或 core 内容模型变更；历史验收文档中的旧统计口径快照不回写。
- 保留 `0001_stats.sql` 直接建表历史：远程 `d1_migrations` 补记 `0001` 后应用 `0002`，仅修正迁移跟踪，不改表结构或数据。
