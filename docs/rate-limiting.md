# API 限流与配额防线（1.0 RC P0 / RC-10）

本文记录 Colophon Pages Functions 四个 API 端点的限流实现、降级策略、部署前迁移、429 验证方法，以及 Cloudflare 控制台配额 / 告警与 OAuth secret 轮换步骤。统计口径与隐私总览仍以 [platform-stats.md](./platform-stats.md) 为准。

## 为什么是 isolate + D1 两层

Cloudflare 账号下没有自定义 zone，Pages 项目 `colophonapp` 只使用 `colophonapp.pages.dev`，无法给 `pages.dev` 挂 zone 级 WAF Rate Limiting 规则。此前四个端点只有每 isolate 内存限流，跨 isolate 不共享。现在改为：

1. **isolate 内存快速路径**（`createRateLimiter`）：先按单 isolate 高频请求拒绝，尽量不写 D1。
2. **D1 共享限流**（`rate_limit_buckets`）：在现有 `STATS_DB`（`colophon-stats`）中按 endpoint + 客户端标识做 60 秒固定窗口计数，跨 isolate 共享。

超限统一返回 `429`、JSON `{"error":"rate_limited"}`、`Retry-After`（秒，1–60）、`Cache-Control: no-store`，无 CORS；两个层面只要有一层超限，请求都不会进入业务写入（token 不会调 GitHub 换取 token，stats 不会在鉴权后继续，events / site-created 不写统计表）。

## 阈值与执行顺序

| 端点 | 方法 | isolate 快速限流 | D1 共享阈值 | 窗口 | endpoint 桶名 | 执行时机 |
|---|---|---|---|---|---|---|
| `/api/token` | POST | 20 次 / 分钟 / IP | 20 次 / 分钟 / IP | 60s 固定窗口 | `token` | 同源检查后、读取 body / 交换 code 前 |
| `/api/admin/session` | POST | 20 次 / 分钟 / IP | 20 次 / 分钟 / IP | 60s 固定窗口 | `token`（与 `/api/token` 共用预算） | 同源检查后、读取 body / 交换 code 前；`DELETE` 退出登录不占限流桶 |
| `/api/events` | POST | 120 次 / 分钟 / IP | 120 次 / 分钟 / IP | 60s 固定窗口 | `events` | 方法与同源检查后、解析 body 前 |
| `/api/site-created` | POST | 30 次 / 分钟 / IP | 30 次 / 分钟 / IP | 60s 固定窗口 | `site-created` | 方法检查后、解析 body / 调 GitHub 前 |
| `/api/stats` | GET | 120 次 / 分钟 / IP | 120 次 / 分钟 / IP | 60s 固定窗口 | `stats` | 方法检查后、鉴权前（防暴力猜 token / 会话 Cookie） |

- 阈值沿用原 isolate 数值，不新增环境变量。
- 桶键按 endpoint 分开，同一客户端打满一个端点不会拖累其他端点；唯一共用桶的是两个 OAuth code 交换端点（`/api/token` 与 `/api/admin/session` POST，共享 `token` 桶 20 次 / 分钟 / IP）。
- 客户端标识由 `cf-connecting-ip` → `x-forwarded-for` 第一项 → `unknown` 依次取得（与既有 `clientKey` 一致）。

## 实现与数据边界

- 迁移：`web/migrations/0003_rate_limits.sql`
  - `rate_limit_buckets(bucket TEXT PRIMARY KEY, window_start INTEGER NOT NULL, count INTEGER NOT NULL)`
  - 索引 `idx_rate_limit_buckets_window_start(window_start)`
- 库：`web/functions-lib/rate-limit.ts`
  - 桶键：`HMAC-SHA-256(STATS_HASH_SECRET, "rate_limit|<endpoint>|<client-ip>")`，64 个十六进制字符（256 位）；前缀与访客 / 创建者 HMAC 不同，不冲突。
  - 原子累加：单条 `INSERT INTO rate_limit_buckets ... ON CONFLICT(bucket) DO UPDATE SET count = CASE WHEN rate_limit_buckets.window_start = excluded.window_start THEN rate_limit_buckets.count + 1 ELSE 1 END, window_start = excluded.window_start RETURNING count, window_start`；`window_start = floor(now / 60_000) * 60_000`，新窗口自动从 1 重新计数。
  - 超限：`count > max` 时 `retryAfter = max(1, ceil((window_start + 60_000 - now) / 1000))`。
  - 清理：`pruneExpiredRateLimitBuckets` 删除 `window_start < now - 60_000` 的最多 50 行（`WHERE bucket IN (SELECT ... ORDER BY window_start ASC LIMIT ?)`）；`checkSharedRateLimit` 在返回 `count === 1`（新桶或新窗口首计数）且桶哈希尾部 `% 32 === 0` 时确定性抽样触发，清理失败被吞掉，不影响限流结果与请求。
  - 隐私：D1 只存哈希桶键、窗口起点与计数，不存原始 IP、User-Agent、token、请求体或用户内容，也不写日志。`STATS_HASH_SECRET` 生产必须存在（现有 Cloudflare Pages secret 已配置）；未设置时仅测试 / 本地开发使用确定性 fallback 盐，不得用于生产。
- 健康边界：桶表在迁移后生效；若新 Functions 先于迁移部署、或 D1 不可用，限流自动降级回 isolate 内存限流，接口不会因限流查询失败返回 500。

## 降级策略（含 token 端点选择）

`checkSharedRateLimit` 永不抛出：

- **D1 未绑定**：直接使用 isolate 回退限流器（同时端点本身已有 isolate 快速路径）。
- **D1 查询 / upsert / `RETURNING` 异常或表不存在**：吞掉错误并回退到 isolate 内存限流器，业务继续。
- **`/api/token` 与 `/api/admin/session` 端点选择**：D1 故障时**不 fail-closed**，而是降级为每 isolate 20 次 / 分钟 / IP 并继续正常换取 GitHub OAuth token / 管理员会话（仍由 GitHub 校验 code 合法性、同源检查与管理员数字 ID 校验保护）。理由：D1 瞬时故障不应打断登录；代价是 D1 故障期间跨 isolate 的分布式攻击只受每 isolate 限额约束，且这是从旧行为（仅 isolate）的平滑降级。该选择由 `web/test/rate-limit.test.ts` 显式覆盖（D1 抛错时 20 次请求仍按原逻辑返回，第 21 次 429）。
- **统计端点**：限流表故障时 `/api/events`、`/api/site-created`、`/api/stats` 照常服务（若整个 D1 不可用，业务表写入本身仍按原逻辑返回 503，不是限流层引入的 500）。

## 部署前迁移（先迁移，再部署 Functions）

现有 `0001_stats.sql` / `0002_stats_retention.sql` 已通过 `wrangler d1 migrations apply` 记录在 `d1_migrations`（见 `docs/acceptance-0.8.2.md`）。部署新 Functions 前必须应用 `0003_rate_limits.sql`。

```bash
cd web
# 1) 只读确认表是否已存在（返回空结果表示尚未迁移）
pnpm exec wrangler d1 execute colophon-stats --remote \
  --command "SELECT type, name FROM sqlite_master WHERE name IN ('rate_limit_buckets','idx_rate_limit_buckets_window_start')"
```

确认尚未迁移后，任选一种方式（wrangler 4.176.0 核对）：

```bash
# 推荐：沿用已有 d1_migrations 跟踪，只应列出 0003_rate_limits.sql 待应用
pnpm exec wrangler d1 migrations apply colophon-stats --remote

# 或按 RC-10 指定命令直接执行文件（不写入 d1_migrations；
# 之后再次 migrations apply 会因 IF NOT EXISTS 幂等重跑并补记）
pnpm exec wrangler d1 execute colophon-stats --file migrations/0003_rate_limits.sql --remote
```

迁移后回读验证：

```bash
cd web
pnpm exec wrangler d1 execute colophon-stats --remote \
  --command "SELECT type, name FROM sqlite_master WHERE name IN ('rate_limit_buckets','idx_rate_limit_buckets_window_start')"
pnpm exec wrangler d1 execute colophon-stats --remote \
  --command "SELECT COUNT(*) AS buckets FROM rate_limit_buckets"
```

- 预期 `sqlite_master` 返回 `table rate_limit_buckets` 与 `index idx_rate_limit_buckets_window_start`。
- 抽查 `SELECT bucket FROM rate_limit_buckets LIMIT 1` 应为 64 位十六进制哈希，不含原始 IP。
- 如果新 Functions 已提前部署，未迁移期间共享限流降级为 isolate 限流（不 500），补跑迁移即可恢复跨 isolate 共享。
- 不需要修改 `web/wrangler.toml`：`STATS_DB` 绑定已存在。

## 429 验证方法（curl）

以下请求都会在限流层被计数；用无效 body / 无 token 请求验证 429，避免产生业务写入或调用 GitHub。请只在受控验收期间执行，同一出口 IP 在窗口内会被临时限流，等待下一个 60 秒窗口自动恢复。

### 生产 / 预览环境

```bash
BASE=https://colophonapp.pages.dev

# events：120 次/分钟；前 120 次返回 400（无效事件，不写 visit_daily），第 121 次 429
for i in $(seq 1 121); do
  curl -s -o /dev/null -D - -X POST "$BASE/api/events" \
    -H 'Origin: https://colophonapp.pages.dev' \
    -H 'Content-Type: application/json' \
    --data '{}' | awk -v n="$i" '/^HTTP\//{code=$2} /^retry-after:/{ra=$2} END{if (n>=119) printf "%s -> %s retry-after=%s\n", n, code, ra}'
done

# site-created：30 次/分钟；前 30 次 400（无效 source），第 31 次 429
# （不要带真实 GitHub token）
for i in $(seq 1 31); do
  curl -s -o /dev/null -w "$i -> %{http_code}\n" -X POST "$BASE/api/site-created" \
    -H 'Origin: https://colophonapp.pages.dev' -H 'Content-Type: application/json' \
    --data '{}'
done

# stats：120 次/分钟；前 120 次 401（无 token），第 121 次 429（限流在鉴权前）
for i in $(seq 1 121); do
  curl -s -o /dev/null -w "$i -> %{http_code}\n" "$BASE/api/stats?days=7"
done

# token：20 次/分钟；前 20 次 400（missing_code），第 21 次 429；
# 验证后本次登录需等 60 秒窗口重置
for i in $(seq 1 21); do
  curl -s -o /dev/null -w "$i -> %{http_code}\n" -X POST "$BASE/api/token" \
    -H 'Origin: https://colophonapp.pages.dev' -H 'Content-Type: application/json' \
    --data '{}'
done
```

查看 429 响应头与 body（以 events 为例，可接在上面的循环之后立即执行）：

```bash
curl -s -i -X POST "$BASE/api/events" \
  -H 'Origin: https://colophonapp.pages.dev' \
  -H 'Content-Type: application/json' \
  --data '{}'
# 预期：HTTP 429、Cache-Control: no-store、Retry-After: 1..60、
# Content-Type: application/json; charset=utf-8、body {"error":"rate_limited"}
# 无 Access-Control-Allow-Origin
```

- 无法从同一出口 IP 稳定连发时，可在本地 `wrangler pages dev` 或单元测试中验证；生产验收优先看 Cloudflare 日志 / Function 响应头。
- 限流计数按 endpoint 分桶；验证一个端点不会影响其他端点的配额。

## Cloudflare 控制台配额与告警

Cloudflare Pages 项目 `colophonapp` 只绑定现有 D1 `colophon-stats`，没有新增账单资源。请在 Cloudflare Dashboard 核对并配置：

- **D1 配额预算**：`Storage & Databases → D1 → colophon-stats`，查看当前套餐的行读取 / 行写入配额、存储与近 24h 指标。共享限流会让每次通过 isolate 快速路径的 API 请求多一次 `rate_limit_buckets` upsert（写入 / 冲突更新）。按现有阈值，单个 IP 每分钟四个端点合计最多 290 次请求（20 + 120 + 30 + 120），理论最坏约 41.7 万次行写入/天，超过 D1 免费套餐约 10 万行写入/天的额度；异常流量持续数小时可能耗尽免费写入额度，使统计写入返回 503，并让共享限流降级回 isolate（不会 500）。因此首周巡检必须关注 D1 行写入量与 `rate_limit_buckets` 增长；若记录到异常来源，按下方故障处置下调端点常量或升级套餐。
- **Workers & Pages / Functions**：`Workers & Pages → colophonapp` 的请求、错误与调用指标；Pages Functions 请求数与套餐上限以控制台当前显示为准。
- **告警**：Cloudflare Notifications 已为本账号配置邮件通知策略（见下方“已配置的通知策略”）；请在 Dashboard 的 Notifications → Policies 确认策略启用，并定期检查 D1 `rate_limit_buckets` 行数与表大小，确认过期桶被惰性清理、没有异常增长。Cloudflare 免费套餐不提供硬配额熔断，达到额度后相关写入会失败，因此告警 + 首周巡检是主要防线。
- **为什么不用 WAF Rate Limiting**：`pages.dev` 不属于自定义 zone，无法挂 zone 级 WAF 规则。未来若启用自定义域名并接入 Cloudflare zone，可在 D1 应用层限流外再叠加 WAF Rate Limiting 规则作为边缘缓解。
- 若出现持续异常流量：优先下调对应 endpoint 常量（`web/functions/api/*.ts` 与本文阈值表同步，需走代码发布）或升级套餐；不要删除迁移表（删除后共享限流会静默降级为 isolate，见上）。

### 已配置的通知策略

以下策略已在 Cloudflare 账号通知中心创建并启用，接收人为 Cloudflare 账号管理员邮箱（不写进仓库）；无需代码或 secret：

- **Colophon 1.0 billing budget alert**（`billing_budget_alert`，`total_spend_dollars >= 1` USD，策略 ID `33935b58f4da4f69875127af1a737552`）：出现任何非零账单消费时提醒，防止意外开启付费资源；
- **Colophon Pages production deployment failure alerts**（`pages_event_alert`，项目 `colophonapp`，环境 `ENVIRONMENT_PRODUCTION`，事件 `EVENT_DEPLOYMENT_FAILED`，策略 ID `4755645d2a214f0da19b83bdecd87ca2`）：生产部署失败时提醒。

Cloudflare 当前不为 D1 免费套餐提供专门的用量阈值告警；D1 行写入量与 API 健康依赖首周每日人工巡检（`docs/operations-runbook.md` §g）查看 D1 与 `/api/stats` 管理看板。30 分钟一次的 `.github/workflows/healthcheck.yml` 只探测 `/`、`/app/`、`/changelog.json` 三个公开静态路径，不调用带鉴权的 `/api/stats`，也不验证 D1 写路径，不能替代人工巡检。策略可通过 API `GET /accounts/{account_id}/alerting/v3/policies` 或 Dashboard → Notifications → Policies 核对；不要创建 webhook destination 或写入第三方 token。

## OAuth secret 轮换

`GITHUB_CLIENT_SECRET` 只存在 Cloudflare Pages 项目环境变量 / 本地 `web/.dev.vars`，不入库、不进前端 bundle、不打印。`GITHUB_CLIENT_ID` 是公开值（`web/src/lib/session.ts` 的 `CLIENT_ID = "Ov23liRpc1itUcXFLL4M"`）。

1. **低峰窗口操作**：GitHub → Settings → Developer settings → OAuth Apps → Colophon → Client secrets。若 GitHub 允许并存新旧 secret，先新增新 secret，完成第 2–4 步后再删除旧 secret；若只能重置单个 secret，重置后旧 secret 立即失效，需尽快完成第 2–3 步，登录短暂受影响时让用户重新触发登录。
2. **上传到 Cloudflare Pages**（通过 stdin 输入，绝不出现在命令历史 / 输出 / 文档 / 仓库）：

   ```bash
   cd web
   pnpm exec wrangler pages secret put GITHUB_CLIENT_SECRET --project-name colophonapp
   ```

3. **重新部署让 secret 生效**：Cloudflare Pages 的环境变量 / secret 变更需要新部署应用到新的 Functions 实例；触发一次正式部署（`pnpm exec wrangler pages deploy dist --project-name colophonapp` 或 CI 重新部署）。
4. **验证**：用真实浏览器访问 `https://colophonapp.pages.dev/app/?signin=1` 完成一次 OAuth 登录，确认 `/api/token` 返回 200（仅同源），旧会话无需保存 token；检查 Cloudflare 日志无 secret。
5. **清理**：在 GitHub 删除旧 client secret；本地 `web/.dev.vars` 同步为新值（已 gitignore），不要提交。
6. **若更换 OAuth App（非普通轮换）**：同时更新 `web/src/lib/session.ts` 的公开 `CLIENT_ID`，重新构建并部署；同步修改 Cloudflare 项目环境变量 `GITHUB_CLIENT_ID`。

其他 secret 轮换提示：

- `STATS_HASH_SECRET`：`pnpm exec wrangler pages secret put STATS_HASH_SECRET --project-name colophonapp` + 重新部署。轮换后当日访客 HMAC 与限流桶键都会变化（旧桶不再命中，按 60 秒窗口自然过期并被抽样清理），跨天 / 跨密钥的 UV 不可合并比较；建议低峰轮换。
- `STATS_ADMIN_TOKEN`：同样用 `wrangler pages secret put` 更新并重新部署；管理员看板 / CLI 需重新输入新 token（仅存当前标签页 `sessionStorage`）。
- `GOATCOUNTER_API_TOKEN`：在 GoatCounter 重新生成只读 token 后更新 Pages secret 并重新部署；读取失败只会让 `goatcounter.available=false`，不影响 `/api/stats` 的 D1 字段与 HTTP 200。
