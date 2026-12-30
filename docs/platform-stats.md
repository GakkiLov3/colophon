# 平台访问与建站统计（v0.8.2 起；1.0.0 沿用）

Colophon 自身的匿名聚合统计，用于回答三类问题：Landing `/` 有多少访问、App `/app/` 被打开与各页面类别使用情况、有多少网站通过 Colophon 成功创建。0.8.1 起，受保护看板还通过服务端只读读取平台自有的 GoatCounter 站点，补充来源、设备、国家/地区、语言与热门页面；GoatCounter 只作为补充面板，不替代 D1 的匿名聚合口径。0.8.2 起，D1 每日聚合行保留 365 天并自动清理，累计建站总数改存不含标识的 `site_created_totals`；独立创建者只统计近 365 天（`retainedCreators`）。API 端点使用 `rate_limit_buckets` 做跨 isolate 共享限流（只存哈希桶键、窗口与计数），规则与运维步骤见 [rate-limiting.md](./rate-limiting.md)。公开的用户说明见 `/privacy/`、`/terms/` 与 `SECURITY.md`。用户自己站点的 GoatCounter 不受影响：仍由用户自接、浏览器直连读取，Colophon 不代理、不读取、不修改。

## 口径

| 指标 | 事件 / 来源 | 说明 |
|---|---|---|
| Landing 访问量 / 每日 UV | `landing_view` | 生产主机 `colophonapp.pages.dev` 的 `/` 每次页面加载一次；本地 / 预览域名不发；锚点切换不算新访问 |
| App 打开量 / 每日 UV | `app_open` | `/app/` 壳首次挂载一次（每次页面加载一次） |
| App 页面分布 | `app_route` | 初始路由及每次 `hashchange`；规范化白名单 `overview / posts / editor / notes / projects / profile / site / theme / history / login / setup / other`，不含文章 slug 或查询串 |
| 新建网站数 | `site_created` | App Setup `useApp.create` 中 `createSite` 成功返回后上报一次（`source:"app"`）；MCP `create_site` 成功后 fire-and-forget 上报一次（`source:"mcp"`）；连接已有站点不计 |
| 区间独立创建者 | `creator` | 服务端用 GitHub token 调 `https://api.github.com/user` 验证后，对数字用户 ID 做 HMAC-SHA-256；所选 `days` 内 `COUNT(DISTINCT creator)` 精确 |
| 近 365 天独立创建者 / 累计建站总数 | `creator` / `site_created_totals` | `sites.retainedCreators` 为保留窗口（最近 365 天）内 `COUNT(DISTINCT creator)`；`sites.allTime.created` 来自不含标识的 `site_created_totals` 累计表，不随每日行清理减少 |

### 匿名与隐私

- Landing / App 访客：`HMAC-SHA256(STATS_HASH_SECRET, "day|client-ip|user-agent")`，按 UTC 日轮换；同日 UV 精确，**跨天不可相加**，接口与看板只展示每日 UV，不输出伪精确的跨日 UV。
- 建站创建者：`HMAC-SHA256(STATS_HASH_SECRET, "github:<numeric-id>")`，跨日稳定；仅保存在 `site_created_daily` 每日行中，满 365 天后删除；`site_created_totals` 只含 `source`、`sites`、`updated_at`，不含任何 hash。
- API 限流桶：`rate_limit_buckets` 只保存桶键 `HMAC-SHA256(STATS_HASH_SECRET, "rate_limit|<endpoint>|<client-ip>")`（64 位十六进制）、窗口起点（Unix ms）与计数；窗口 60 秒，过期桶由后续请求按确定性抽样惰性清理（每次至多 50 行）。不存原始 IP、User-Agent、token、请求体或用户内容。
- D1 只保存聚合行与匿名限流计数：不存原始 IP、User-Agent、GitHub token、GitHub 数字 ID、用户内容或明细事件。
- 默认尊重 DNT / GPC：`navigator.doNotTrack === "1"` / `"yes"` 或 `navigator.globalPrivacyControl === true` 时客户端不发送事件。DNT / GPC 是浏览器信号，只影响浏览器中的 Colophon 页面；MCP `create_site` 成功时仍按 §匿名与隐私 的凭据边界在服务端上报一次匿名 `site_created`。
- 第一方 D1 事件不写访客 cookie 或 localStorage 标识、不记录请求体或 token 到日志；D1 本身不加载第三方脚本。平台自有 Landing / App 在 0.8.1 起仅在生产域名且 DNT/GPC 未启用时加载 GoatCounter `count.js`（第三方统计，见下方「GoatCounter 补充统计」）；DNT/GPC 访问既不发送 D1 事件也不加载 GoatCounter。
- **Cloudflare Web Analytics（0.8.2 起明确披露，保留）**：Cloudflare Pages Analytics 自动向生产 HTML 页面（`/`、`/app/` 及隐私 / 条款页）注入 `https://static.cloudflareinsights.com/beacon.min.js` 并向 `https://cloudflareinsights.com/cdn-cgi/rum` 发送访问测量数据；它不是仓库源码。生产实测在 DNT=1 或 GPC=true 时 Cloudflare beacon 仍加载并发送请求，因此 DNT/GPC 只抑制 Colophon 的 D1 事件与 GoatCounter，**不抑制 Cloudflare Web Analytics**；完整说明见 `/privacy/`。
- 历史建站不回填；公开仓库扫描仅作人工参考，不写入 D1。
- MCP 上报凭据边界：`mcp/src/visit-stats.ts` + `mcp/src/session.ts` + `mcp/src/server.ts` 在 `create_site` 成功后调用可注入的 `reportSiteCreated(gh.token)`，生产默认 POST `https://colophonapp.pages.dev/api/site-created` `{token, source:"mcp"}`（3 s 超时、失败静默、不打印 token）；**只有 Colophon Device Flow 保存的本地 token 才上报，`GITHUB_TOKEN` 环境变量（可能是权限更宽的 PAT / CI 逃生舱）不上报**。该 token 传输已在公开 `/privacy/` 第 2 节明确披露：仅在 Device Flow token 且 `create_site` 成功时通过 HTTPS 请求体发送一次，服务端只用于调用 GitHub `/user` 派生匿名 HMAC，不保存、不写日志。

## 接口

### `POST /api/events`

同源 POST、`application/json`、请求体 ≤ 1 KB；事件白名单 `landing_view | app_open | app_route`；`app_route` 的 `route` 必须在白名单内。每 isolate 内存限流 120 次 / 分钟 / IP 作为快速路径，再由 D1 `rate_limit_buckets` 执行同阈值的跨 isolate 共享 60 秒固定窗口限流（按 endpoint 分桶）；超限返回 `429` JSON `{"error":"rate_limited"}` 与 `Retry-After`。D1 未绑定或查询失败时降级为 isolate 限流，不让正常请求返回 500。成功返回 `204`；错误 `400 / 403 / 405 / 413 / 415 / 429 / 503`。响应 `Cache-Control: no-store`，无 CORS。

### `POST /api/site-created`

`application/json`、请求体 ≤ 4 KB；body `{ token, source: "app" | "mcp" }`。`source:"app"` 必须是浏览器同源请求（`Origin` 与请求源一致）；`source:"mcp"` 允许无 `Origin` 的服务端调用，但带外部 `Origin` 拒绝。服务端用 Bearer token 调 GitHub `/user`（5 s 超时），验证 2xx 且含正整数 `id` 后写聚合表；token 无效返回 `401`，GitHub 异常 `502`。每 isolate 限流 30 次 / 分钟 / IP + D1 共享 30 次 / 分钟 / IP（同 events 的 60 秒固定窗口与降级策略）；超限 `429` + `Retry-After`。成功 `204`。

### `POST /api/admin/session` 与 `DELETE /api/admin/session`

管理员看板 GitHub 登录使用。`POST` 为同源 `application/json`，body `{ code }`（GitHub OAuth 授权码，≤ 512 字符，请求体 ≤ 16 KB），与服务端 `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` 换取 GitHub access token，再调 GitHub `/user` 取得不可变数字用户 ID；只有数字 ID 等于 Cloudflare 变量 `STATS_ADMIN_GITHUB_ID` 时才签发 HttpOnly 会话 Cookie `colophon_admin_session`（约 8 小时，值仅含过期时间与 HMAC-SHA-256 签名，`Path=/api/stats; HttpOnly; SameSite=Strict; Secure`，不含 token 或数字 ID）。GitHub access token 只在服务端使用，不返回浏览器、不写日志、不落库。非管理员账号 `403 forbidden`；缺少配置 `503 admin_unavailable`；exchange / GitHub 身份校验失败分别返回 `400 exchange_failed` / `401 unauthorized` / `502 upstream_failed`。`POST` 与 `/api/token` 共用 20 次 / 分钟 / IP 的 OAuth code 交换限流桶。`DELETE` 同源清除 Cookie（`204`，`Max-Age=0`）。所有响应 `Cache-Control: no-store`、`X-Robots-Tag: noindex, nofollow`，无 CORS。

### `GET /api/stats?days=N`

鉴权二选一：管理员看板发送同源 Cookie `colophon_admin_session`（服务端校验 HMAC 签名、过期时间与 `STATS_ADMIN_GITHUB_ID`）；应急 / 脚本回退仍接受 `Authorization: Bearer <STATS_ADMIN_TOKEN>`。`days` 整数 1–365，默认 30。缺失 / 错误凭证统一 `401`；错误方法 `405`；非法天数 `400`；`STATS_DB` 或全部管理员鉴权配置缺失时 fail closed 返回 `503 stats_unavailable`。每 isolate 限流 120 次 / 分钟 / IP + D1 共享 120 次 / 分钟 / IP，且在鉴权前执行（防暴力猜 token / Cookie）；超限 `429` + `Retry-After`。只返回聚合 JSON，不包含 visitor / creator hash、原始 IP / UA / token / id 或明细行：

```json
{
  "generatedAt": "2026-12-21T03:00:00.000Z",
  "days": 30,
  "landing": { "views": 0, "daily": [{ "day": "2026-12-21", "views": 0, "uv": 0 }] },
  "app": {
    "opens": 0,
    "daily": [{ "day": "2026-12-21", "opens": 0, "uv": 0 }],
    "routes": [{ "route": "overview", "views": 0, "uv": 0 }]
  },
  "sites": {
    "created": 0,
    "creators": 0,
    "retainedCreators": 0,
    "daily": [{ "day": "2026-12-21", "created": 0, "creators": 0 }],
    "bySource": [{ "source": "app", "created": 0 }],
    "allTime": { "created": 0 }
  },
  "goatcounter": {
    "configured": true,
    "available": true,
    "code": "colophonapp",
    "dashboardUrl": "https://colophonapp.goatcounter.com",
    "total": 0,
    "daily": [{ "day": "2026-12-21", "count": 0 }],
    "pages": [{ "path": "/", "title": "Colophon", "count": 0 }],
    "refs": [{ "name": "Google", "count": 0 }],
    "browsers": [{ "name": "Chrome", "count": 0 }],
    "systems": [{ "name": "macOS", "count": 0 }],
    "locations": [{ "name": "Hong Kong", "count": 0 }],
    "languages": [{ "name": "zh", "count": 0 }]
  }
}
```

`goatcounter` 为 0.8.1 新增补充字段：未配置 `GOATCOUNTER_API_TOKEN` 时返回 `configured:false, available:false, reason:"not_configured"` 与空数组；读取失败时返回 `configured:true, available:false, reason:"unavailable"` 与空数组。两种降级都不影响上方 D1 字段与 HTTP 200。

`landing.daily` / `app.daily` 只包含有该事件的 UTC 日；`app.routes[].uv` 与 `sites.daily[].creators` 为每日统计合计 / 每日 creator 数合计；`sites.retainedCreators` 为最近 365 天保留窗口内的独立创建者数；`sites.allTime` 只含 `created`（来自无标识累计表，不受 `days` 限制），不再返回 `allTime.creators`。`/api/site-created` 与 `/api/stats` 在处理前调用 `pruneExpiredStats`（先对账累计表再清理 365 天窗口外的两个每日表）；`/api/events` 只调用 `pruneExpiredVisits` 清理过期 `visit_daily` 行，不在每次事件请求中对账或扫描 `site_created_daily`。Function 直接设置 `Cache-Control: no-store`、`Pragma: no-cache`、`X-Content-Type-Options: nosniff` 与 `X-Robots-Tag: noindex, nofollow`，无 CORS（Pages 的 `_headers` 不作用于 Function 响应）。`fetchGoatCounterPanel` 依次请求 7 个 GoatCounter 端点（`total`、`hits`、`toprefs`、`browsers`、`systems`、`locations`、`languages`），间隔 300ms 以遵守 4 次/秒限流，单请求 5s 超时、整批总时限 8s（超时即降级为 `available:false`），先校验 `/stats/total` 再请求其余端点；遇 429 最多重试一次（按 `Retry-After` / `X-Rate-Limit-Reset` 退避，上限 2s）；token 不进入响应、日志或错误文本。

## D1

- 绑定：`web/wrangler.toml` → `STATS_DB`（database `colophon-stats`）。
- 迁移：`web/migrations/0001_stats.sql`：
  - `visit_daily(day, event, route, visitor, views, last_seen)`，主键 `(day, event, route, visitor)`，`event` check `landing_view|app_open|app_route`，索引 `idx_visit_daily_day(day)`。
  - `site_created_daily(day, source, creator, sites, first_seen, last_seen)`，主键 `(day, source, creator)`，`source` check `app|mcp`，索引 `idx_site_created_day(day)`。
- 迁移 `web/migrations/0002_stats_retention.sql`：新增 `site_created_totals(source, sites, updated_at)`（无访客 / 创建者标识），并从现有 `site_created_daily` 按 `source` 汇总回填；部署查询新表的 Functions 前先应用迁移。
- 迁移 `web/migrations/0003_rate_limits.sql`：新增 `rate_limit_buckets(bucket TEXT PRIMARY KEY, window_start INTEGER NOT NULL, count INTEGER NOT NULL)` 与索引 `idx_rate_limit_buckets_window_start(window_start)`。`bucket` 为 endpoint + 客户端标识的 keyed HMAC（不存原始 IP）；单条 `INSERT ... ON CONFLICT(bucket) DO UPDATE SET count = CASE WHEN window_start = excluded.window_start THEN count + 1 ELSE 1 END, window_start = excluded.window_start RETURNING count, window_start` 原子累加，`window_start` 为 60 秒对齐窗口起点（Unix ms）；新窗口首次计数（返回 `count === 1`）且桶哈希尾部 `% 32 === 0` 时调用 `pruneExpiredRateLimitBuckets` 删除 `window_start < now - 60_000` 最多 50 行，清理失败不影响请求。部署新 Functions 前先应用迁移，命令与验证见 [rate-limiting.md](./rate-limiting.md)。
- 写入使用 `INSERT ... ON CONFLICT ... DO UPDATE` 累加 `views` / `sites`；`recordSiteCreated` 通过 D1 `batch` 同时写每日行与 `site_created_totals`。
- **保留期清理**：`pruneExpiredStats(db, now)` 在删除前先幂等对账累计表，再删除 `day < utcDayStart(365, now)` 的 `visit_daily` 与 `site_created_daily` 行（含访客与创建者 HMAC），由 `/api/site-created` 与 `/api/stats` 请求惰性触发；`pruneExpiredVisits(db, now)` 只清理过期 `visit_daily` 行，由 `/api/events` 请求调用，避免每次访问事件都扫描 / 对账建站表；`site_created_totals` 不受清理影响。
- **迁移 / 部署窗口对账**：若 `0002` 先应用、新 Functions 后上线，旧代码在窗口内只写入 `site_created_daily` 的行不会丢失。`pruneExpiredStats` 的 batch 首先执行 `RECONCILE_SITE_CREATED_TOTALS_SQL`：按 `source` 把 `SUM(site_created_daily.sites)` 与 `site_created_totals.sites` 取 `MAX` 合并（保留已有长期累计、不重复计数、更新时间取 `MAX`）；`SITE_CREATED_TOTAL_UPSERT_SQL` 在累计表已有行时用 `MAX(site_created_totals.sites + 1, SUM(site_created_daily.sites))` 追赶未对账遗留行，累计表缺行时以当前 `SUM(site_created_daily.sites)` 为起点（不重复加本次）。**前提**：MAX 对账要求每日行尚未被清理；0.8.2 升级前没有清理逻辑，所有历史每日行都完整保留到新 Functions 首次请求，因此本次升级窗口安全。未来若在已有清理后再次升级，必须先在新旧 Functions 切换窗口内完成独立回填 / 对账，不能只依赖 MAX(daily sum)。

## Secrets

在 Cloudflare Pages 项目 `colophonapp` 设置以下独立高熵 secret（不写进仓库 / 前端 bundle / 文档 / 日志），并配置管理员 GitHub 数字 ID：

```bash
cd web
pnpm exec wrangler pages secret put STATS_HASH_SECRET --project-name colophonapp
pnpm exec wrangler pages secret put STATS_ADMIN_TOKEN --project-name colophonapp
pnpm exec wrangler pages secret put GOATCOUNTER_API_TOKEN --project-name colophonapp
pnpm exec wrangler pages secret put STATS_ADMIN_GITHUB_ID --project-name colophonapp
```

本地联调只写 `web/.dev.vars`（已 gitignore）。`STATS_HASH_SECRET` 用于访客 / 创建者 HMAC、API 共享限流桶键与管理员会话 Cookie 签名，**生产必须设置高熵值**（未设置时仅测试 / 本地开发回退到确定性常量盐，不得用于生产）；`STATS_ADMIN_GITHUB_ID` 是允许登录管理看板的单个 GitHub 不可变数字用户 ID（当前生产为 `19407928` / `GakkiLov3`，不是密钥；缺失或非法时管理员登录与 Cookie 鉴权 fail closed）；`STATS_ADMIN_TOKEN` 仅保留为 `/api/stats` 的 Bearer 应急 / 脚本回退，看板 UI 不再使用；`GOATCOUNTER_API_TOKEN` 是 GoatCounter 中仅授予 `Read statistics` 且只限 `colophonapp.goatcounter.com` 的只读 token（`colophon-platform-dashboard`），由 `/api/stats` 服务端读取，绝不发送到浏览器。创建路径：GoatCounter 右上角账号名 → Preferences → API → Add new API Token；更新 token 后需重新部署 Pages 才生效。OAuth 的 `GITHUB_CLIENT_SECRET` 另在 Cloudflare Pages 项目设置（`/api/token` 与 `/api/admin/session` 共用），轮换步骤见 [operations-runbook.md](./operations-runbook.md)。

## CLI 报告

```bash
pnpm stats:report                 # 最近 7 天，人类可读
pnpm stats:report --days 30 --json
```

脚本 `scripts/stats-report.mjs` 通过本机 `wrangler` 登录执行只读 SELECT，与 `/api/stats` 共用 `buildStatsReport` 聚合逻辑；不读取 secret，不输出跨日合并 UV；输出「累计新建网站（无标识累计表）」与「近 365 天独立创建者」。未登录时提示 `pnpm exec wrangler login`。

## GoatCounter 补充统计（0.8.1）

- 平台自有站点：GoatCounter 账号下独立站点 `colophonapp`（`https://colophonapp.goatcounter.com`，站点域名 `colophonapp.pages.dev`），与用户的 `gakkilov3` 等站点数据互相隔离；GoatCounter 一个账号支持在「设置 → 站点」创建多个独立站点，一个 site 也可接收多个域名。
- 采集（仅生产）：Landing `web/index.html` 与 App 通过 `web/src/lib/visits.ts` 只在 `colophonapp.pages.dev` 且 DNT/GPC 未启用时加载 `https://gc.zgo.at/count.js`，`data-goatcounter` 指向 `https://colophonapp.goatcounter.com/count`；本地、预览域名、DNT/GPC 均不加载。Landing 自动记录 `/`；App 使用 `data-goatcounter-settings='{"no_onload":true}'`，打开时记录 `/app/`，每个规范化路由记录 `/app/<category>`（仅白名单类别，不含 slug / 查询串；只读导览激活期间不记录路由），与 D1 的 `app_open` / `app_route` 并行。
- 读取：`GET /api/stats` 除 D1 字段外返回 `goatcounter` 对象（总访问、按日、热门页面、来源、浏览器、系统、国家/地区、语言），由服务端以 `GOATCOUNTER_API_TOKEN` 只读请求 GoatCounter API；不返回 token、原始明细或用户内容。GoatCounter 超时、限流重试失败或未配置时只把 `goatcounter.available` 置 false，不使 `/api/stats` 失败。
- 看板：`/admin/stats/` 新增「GoatCounter 补充统计」区块（中英、明暗、响应式）和「打开 GoatCounter」外链；现以管理员 GitHub 登录（HttpOnly 会话 Cookie）保护，Landing 页脚仅保留低对比的 `·` 隐藏入口。
- 口径差异：GoatCounter 的访问量按其自身口径统计（页面浏览 / 会话 / 自动过滤机器人等），与 D1 的 `landing_view` / `app_open` / `app_route` 事件不完全相同；两者并列展示，不互相回填或替换。
- 边界：GoatCounter 是第三方脚本，可能被广告拦截器拦截；断网、DNT/GPC、禁用 JS 或 GoatCounter 瞬时不可用会少计。`pnpm stats:report` CLI 仍只输出 D1 第一方报表；GoatCounter 面板只在受保护看板与 `/api/stats` 中提供。

## 受保护看板 `/admin/stats/`

- 公开可到达的页面壳，但**不含数据、token 或 Cookie 值**；`<meta name="robots" content="noindex,nofollow">`；不在 App / MCP / 公开导航放入口，Landing 页脚保留一个低对比 `·` 隐藏链接（`aria-label="管理员统计 / Admin stats"`，仅供维护者快速打开，不是安全边界）。
- 管理员点击「用 GitHub 登录」后走 GitHub OAuth（同一 OAuth App，scope `read:user`，随机 `state` 存 `sessionStorage["colophon.adminState"]`）；Landing 回调按 `state` 前缀 `admin.` 转回 `/admin/stats/`，页面用授权码 `POST /api/admin/session`。服务端换取 GitHub token、校验 `/user` 的不可变数字 ID 等于 `STATS_ADMIN_GITHUB_ID`，成功后设置 8 小时 `colophon_admin_session` HttpOnly Cookie；GitHub token 只在服务端使用，不进入页面、URL、`sessionStorage` / `localStorage`、HTML 或 JS bundle，不打印到 console。
- 登录后调 `GET /api/stats`（同源 `credentials` 携带 Cookie）；「退出登录」调用 `DELETE /api/admin/session` 清除 Cookie。`STATS_ADMIN_TOKEN` 仅保留为服务端 / curl 的 Bearer 回退，页面不再提供 token 输入。
- 支持 7 / 30 / 90 天切换、刷新、中英切换、明暗（沿用 `colophon.locale` / `colophon.mode`）、加载 / 401 会话失效 / 403 非管理员 / 网络错误 / 空数据态，以及 1440 / 1024 / 768 / 390 响应式；0.8.1 增加 GoatCounter 补充区块，未配置 / 不可用 / 空数据均有独立提示，不影响 D1 区块；0.8.2 将创建者卡片改为「近 365 天独立创建者」并注明 365 天保留与无标识累计口径。
- 不依赖 Cloudflare Access；后续可在外层叠加 Access。无第三方图表库。

## 限制与边界

- 客户端事件为趋势指标：广告拦截、DNT / GPC、禁 JS、断网或 D1 瞬时失败会少计，不是计费级精确访问日志。
- 限流：每 isolate 内存快速限流 + D1 `rate_limit_buckets` 跨 isolate 共享限流（`endpoint + 客户端标识` 的 HMAC 桶键、60 秒固定窗口，阈值见接口节）；D1 未绑定或故障时降级回 isolate 限流并继续服务（`/api/token` 登录也不因 D1 故障中断），不返回 500；D1 只存哈希计数与窗口，不存原始 IP / UA / token / 请求体。写接口仍可能被分布式刷量，故 `/api/stats` 不暴露明细、D1 只存聚合行与匿名计数。详见 [rate-limiting.md](./rate-limiting.md)。
- 当前只统计 `colophonapp.pages.dev`；未来若启用自定义域名需同步调整生产 host 白名单。
- 保留期：D1 每日行（含 HMAC）保留最近 365 天（含今日，UTC），由统计接口请求惰性清理；无标识 `site_created_totals` 长期保留；`rate_limit_buckets` 仅保留当前与过期待清理的 60 秒窗口哈希计数（过期行由采样请求清理，清理前可能短暂滞留）。Cloudflare、GitHub 与 GoatCounter 自身的日志 / 统计保留期按其各自政策，不在 Colophon 控制内。
- Cloudflare Web Analytics：Cloudflare Pages Analytics 会在生产 HTML 页自动注入 beacon，DNT/GPC 下仍加载并上报（见 `/privacy/` 第 4 节与 0.8.2 验收）；公开隐私页、条款页与 `SECURITY.md` 是当前口径的单一公开说明。
- 平台统计的 GoatCounter 补充只针对 Colophon 自有的 `colophonapp.goatcounter.com`；不替代、不代理用户站点的 GoatCounter，用户站点 Google Search Console / Bing / GoatCounter 指南保持不变。
