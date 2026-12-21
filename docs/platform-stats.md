# 平台访问与建站统计（v0.8.0）

Colophon 自身的匿名聚合统计，用于回答三类问题：Landing `/` 有多少访问、App `/app/` 被打开与各页面类别使用情况、有多少网站通过 Colophon 成功创建。用户自己站点的 GoatCounter 不受影响：仍由用户自接、浏览器直连读取，Colophon 不代理、不读取、不修改。

## 口径

| 指标 | 事件 / 来源 | 说明 |
|---|---|---|
| Landing 访问量 / 每日 UV | `landing_view` | 生产主机 `colophonapp.pages.dev` 的 `/` 每次页面加载一次；本地 / 预览域名不发；锚点切换不算新访问 |
| App 打开量 / 每日 UV | `app_open` | `/app/` 壳首次挂载一次（每次页面加载一次） |
| App 页面分布 | `app_route` | 初始路由及每次 `hashchange`；规范化白名单 `overview / posts / editor / notes / projects / profile / site / theme / history / login / setup / other`，不含文章 slug 或查询串 |
| 新建网站数 | `site_created` | App Setup `useApp.create` 中 `createSite` 成功返回后上报一次（`source:"app"`）；MCP `create_site` 成功后 fire-and-forget 上报一次（`source:"mcp"`）；连接已有站点不计 |
| 独立创建者 | `creator` | 服务端用 GitHub token 调 `https://api.github.com/user` 验证后，对数字用户 ID 做 HMAC-SHA-256；跨日累积 `COUNT(DISTINCT creator)` 精确 |

### 匿名与隐私

- Landing / App 访客：`HMAC-SHA256(STATS_HASH_SECRET, "day|client-ip|user-agent")`，按 UTC 日轮换；同日 UV 精确，**跨天不可相加**，接口与看板只展示每日 UV，不输出伪精确的跨日 UV。
- 建站创建者：`HMAC-SHA256(STATS_HASH_SECRET, "github:<numeric-id>")`，跨日稳定；用于精确累计独立创建者。
- D1 只保存聚合行：不存原始 IP、User-Agent、GitHub token、GitHub 数字 ID、用户内容或明细事件。
- 默认尊重 DNT / GPC：`navigator.doNotTrack === "1"` / `"yes"` 或 `navigator.globalPrivacyControl === true` 时客户端不发送事件。
- 不写访客 cookie 或 localStorage 标识；不加载第三方 analytics；不记录请求体或 token 到日志。
- 历史建站不回填；公开仓库扫描仅作人工参考，不写入 D1。
- MCP 上报凭据边界：`mcp/src/visit-stats.ts` + `mcp/src/session.ts` + `mcp/src/server.ts` 在 `create_site` 成功后调用可注入的 `reportSiteCreated(gh.token)`，生产默认 POST `https://colophonapp.pages.dev/api/site-created` `{token, source:"mcp"}`（3 s 超时、失败静默、不打印 token）；**只有 Colophon Device Flow 保存的本地 token 才上报，`GITHUB_TOKEN` 环境变量（可能是权限更宽的 PAT / CI 逃生舱）不上报**。

## 接口

### `POST /api/events`

同源 POST、`application/json`、请求体 ≤ 1 KB；事件白名单 `landing_view | app_open | app_route`；`app_route` 的 `route` 必须在白名单内。每 isolate 内存限流 120 次 / 分钟 / IP。成功返回 `204`；错误 `400 / 403 / 405 / 413 / 415 / 429 / 503`。响应 `Cache-Control: no-store`，无 CORS。

### `POST /api/site-created`

`application/json`、请求体 ≤ 4 KB；body `{ token, source: "app" | "mcp" }`。`source:"app"` 必须是浏览器同源请求（`Origin` 与请求源一致）；`source:"mcp"` 允许无 `Origin` 的服务端调用，但带外部 `Origin` 拒绝。服务端用 Bearer token 调 GitHub `/user`（5 s 超时），验证 2xx 且含正整数 `id` 后写聚合表；token 无效返回 `401`，GitHub 异常 `502`。每 isolate 限流 30 次 / 分钟 / IP。成功 `204`。

### `GET /api/stats?days=N`

`Authorization: Bearer <STATS_ADMIN_TOKEN>`；`days` 整数 1–365，默认 30。缺失 / 错误 token 统一 `401`；错误方法 `405`；非法天数 `400`。只返回聚合 JSON，不包含 visitor / creator hash、原始 IP / UA / token / id 或明细行：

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
    "daily": [{ "day": "2026-12-21", "created": 0, "creators": 0 }],
    "bySource": [{ "source": "app", "created": 0 }],
    "allTime": { "created": 0, "creators": 0 }
  }
}
```

`landing.daily` / `app.daily` 只包含有该事件的 UTC 日；`app.routes[].uv` 与 `sites.daily[].creators` 为每日统计合计 / 每日 creator 数合计；`sites.allTime` 不受 `days` 限制。Function 直接设置 `Cache-Control: no-store`、`Pragma: no-cache`、`X-Content-Type-Options: nosniff` 与 `X-Robots-Tag: noindex, nofollow`，无 CORS（Pages 的 `_headers` 不作用于 Function 响应）。

## D1

- 绑定：`web/wrangler.toml` → `STATS_DB`（database `colophon-stats`）。
- 迁移：`web/migrations/0001_stats.sql`：
  - `visit_daily(day, event, route, visitor, views, last_seen)`，主键 `(day, event, route, visitor)`，`event` check `landing_view|app_open|app_route`，索引 `idx_visit_daily_day(day)`。
  - `site_created_daily(day, source, creator, sites, first_seen, last_seen)`，主键 `(day, source, creator)`，`source` check `app|mcp`，索引 `idx_site_created_day(day)`。
- 写入使用 `INSERT ... ON CONFLICT ... DO UPDATE` 累加 `views` / `sites`。

## Secrets

在 Cloudflare Pages 项目 `colophonapp` 设置两个独立高熵 secret（不写进仓库 / 前端 bundle / 文档 / 日志）：

```bash
cd web
npx wrangler pages secret put STATS_HASH_SECRET --project-name colophonapp
npx wrangler pages secret put STATS_ADMIN_TOKEN --project-name colophonapp
```

本地联调只写 `web/.dev.vars`（已 gitignore）。`STATS_HASH_SECRET` 用于 HMAC；`STATS_ADMIN_TOKEN` 仅用于读取 `/api/stats` 与受保护看板。

## CLI 报告

```bash
pnpm stats:report                 # 最近 7 天，人类可读
pnpm stats:report --days 30 --json
```

脚本 `scripts/stats-report.mjs` 通过本机 `wrangler` 登录执行只读 SELECT，与 `/api/stats` 共用 `buildStatsReport` 聚合逻辑；不读取 secret，不输出跨日合并 UV。未登录时提示 `npx wrangler login`。

## 受保护看板 `/admin/stats/`

- 公开可到达的页面壳，但**不含数据或 token**；`<meta name="robots" content="noindex,nofollow">`，不在 Landing / App / MCP / 公开导航放入口。
- 输入管理员 token 后调 `GET /api/stats`；token 只保存在当前标签页 `sessionStorage["colophon.statsKey"]`，支持清除 / 替换，不进入 URL、localStorage、cookie、HTML 或 JS bundle，不打印到 console。
- 支持 7 / 30 / 90 天切换、刷新、中英切换、明暗（沿用 `colophon.locale` / `colophon.mode`）、加载 / 401 / 网络错误 / 空数据态，以及 1440 / 1024 / 768 / 390 响应式。
- v1 用 `STATS_ADMIN_TOKEN` 保护，不依赖 Cloudflare Access；后续可在外层叠加 Access。无第三方图表库。

## 限制与边界

- 客户端事件为趋势指标：广告拦截、DNT / GPC、禁 JS、断网或 D1 瞬时失败会少计，不是计费级精确访问日志。
- 限流是每 isolate 内存限流，不跨 isolate 共享；写接口均可被刷，故 `/api/stats` 不暴露明细、D1 只存聚合行。
- 当前只统计 `colophonapp.pages.dev`；未来若启用自定义域名需同步调整生产 host 白名单。
- 尚未自动清理历史聚合行；隐私保留期限以后按需加迁移。
- 平台统计不替代、不代理用户站点的 GoatCounter；用户站点 Google Search Console / Bing / GoatCounter 指南保持不变。
