# v0.8.1 验收记录 — 管理员看板 GoatCounter 补充统计

日期：2026-12-21。范围：在 0.8.0 匿名 D1 平台统计基础上，为 Colophon 自有 `colophonapp.goatcounter.com` 站点增加生产 Landing / App 采集与管理员看板 / `GET /api/stats` 只读补充面板；用户站点 GoatCounter 不变。

## 1. 本地门禁

- `pnpm verify`（2026-12-21，最终代码 `1801509`）：exit 0；`check-arch: OK (22 core files, AGENTS budgets verified)`（含 `plan-local check: OK`）；Core 26 files / 314 tests；MCP 6 files / 88 tests；Web **164 tests**（新增 `web/test/goatcounter.test.ts` 8 项：解析、未配置、7 端点读取、429 重试与降级、`/api/stats` 接线与 token 不泄漏、浏览器加载器与静态接线、6×300ms pacing / 429 重试上限 2000ms / 总超时 abort / 坏 total 快速失败、真实内联看板脚本 vm+fake DOM 测试 stale 响应与 `not_configured`/`unavailable` 状态）；三包 typecheck + strict unused + build 通过；SW cache `colophon-shell-58d465489b04`，产物 `assets/app-CPdac-G7.js` / `assets/app-zYdwHc22.css`。
- `pnpm verify:landing`：`landing check: 1440x900 ok`、`390x844 ok`、`PASS`。完整外部 `copy-lint dist/index.html --kind software`：**0 FAIL / 0 WARN**；`layout/check.mjs --sizes 1440x900`：**no findings**；`390x844` 仅剩已登记 `hero-fold` 豁免（`#hero` 高 1172px > 844px，`empty-band` 为 0）。
- 真实 token 的 helper 检查：`fetchGoatCounterPanel` 读取真实 `colophonapp.goatcounter.com` 返回 `configured:true, available:true`，7 个端点均成功（空站点时 `total:0, daily:7`，无列表项）。

## 2. GoatCounter 站点与密钥（真实 Ego Browser）

- 使用用户的 Ego Browser 登录 GoatCounter（账号 `gakkilov3`）；原有 `gakkilov3` 站点同时包含 `gakkilov3.github.io/game-compendium/zh` 与 `sonettogu14.github.io/xr` 的访问。
- 在 GoatCounter「设置 → 站点」新建独立站点 `colophonapp`（`https://colophonapp.goatcounter.com`），并把站点域名（`link_domain`）设为 `colophonapp.pages.dev`；未改动原 `gakkilov3` 站点。
- 在账号 API 页面创建 `colophon-platform-dashboard` token：仅 `Read statistics` 权限、仅可访问 `colophonapp.goatcounter.com`；token 只写入本地 `~/.config/colophon/goatcounter-api-token`（权限 `600`）并上传 Cloudflare Pages secret `GOATCOUNTER_API_TOKEN`，未打印、未入库、未进前端 bundle。

## 3. 生产环境验收

- 最终生产部署 **`9705d065`**（`https://9705d065.colophonapp.pages.dev`，对应最终代码 `1801509`；此前候选 `4b054625` / `f60ad779`）；生产 `https://colophonapp.pages.dev` 回读：`/`、`/app/`、`/changelog.json`、`/mcp/colophon-mcp.mjs`、`/admin/stats/` 均 200；`/app/` → `assets/app-CPdac-G7.js` / `assets/app-zYdwHc22.css`，`/app/sw.js` cache `colophon-shell-58d465489b04`，`/changelog.json` 首条 `0.8.1`（`2026-12-21T04:30:00Z`），`/mcp/colophon-mcp.mjs` `an="0.8.1"`；`/admin/stats/` 静态 HTML 与中英文案均为「GoatCounter 补充面板」/`GoatCounter supplement`，无旧「下方」方向文案，`.summary.gc-summary` 存在。
- `GET /api/stats?days=7`（管理员 Bearer token）：200，`Cache-Control: no-store`、`X-Robots-Tag: noindex, nofollow`；响应含 `goatcounter` 对象（`configured:true, available:true, code:"colophonapp", dashboardUrl:"https://colophonapp.goatcounter.com"`、`total`、`daily` 7 日、`pages/refs/browsers/systems/locations/languages` 数组）；GoatCounter token 不在响应 JSON 中（测试断言）。GoatCounter 故障降级为 `available:false, reason:"unavailable"` 且 `/api/stats` 仍 200 返回 D1 数据；429 单次重试与未配置 `not_configured` 由自动测试覆盖。
- 真实生产浏览器（Ego Browser，`colophon-081-acceptance`）：
  - Landing `/`：加载 `https://gc.zgo.at/count.js`（`script[src]` 与 Resource Timing 均可见），请求 `colophonapp.goatcounter.com/count?p=%2F...`；`no_onload` 手动计数后 canonical path 为 `/`（无视 `?v=` 缓存破坏参数）；无横向溢出；D1 `landing_view` 继续计数。
  - DNT：通过 CDP 在新文档把 `navigator.doNotTrack` 设为 `"1"` 后加载生产 Landing；`dnt:"1"`，无 `gc.zgo.at` 脚本、无任何 GoatCounter 请求、无 `/api/events` 请求。
  - App `/app/`：加载 `gc.zgo.at/count.js`；未登录时记录 `/app/` 与 `/app/login`；真实 GitHub 登录后（`gakkilov3.github.io/colophon-demo`）记录 `/app/`、`/app/overview`、`/app/notes`；无 slug/查询串；无横向溢出；D1 `app_open` / `app_route` 并行继续工作。
  - GoatCounter API 回读（只读 token）：`/api/v0/stats/hits` 返回 `/`、`/app`、`/app/login`、`/app/overview`、`/app/notes` 等路径与计数；`total` 有值。测试期间通过 curl 生成的 `/gc-test`、`/?v=081` 已在 GoatCounter「Manage pageviews」清除；其余真实/验收访问计入当前聚合值（含测试访问，非纯净生产样本）。
  - `/admin/stats/`：输入管理员 token 后看板显示（D1 摘要 +「GoatCounter 补充统计」区块）；面板显示 `gcTotal`、热门页面表、来源 / 浏览器 / 系统 / 国家地区 / 语言表；「打开 GoatCounter」`href="https://colophonapp.goatcounter.com"`、`target="_blank"`、`rel="noopener noreferrer"`；中英切换（`GoatCounter supplement` / `Open GoatCounter`）、暗色、390×844 均无横向溢出；管理员 token 仅 `sessionStorage`，URL 无 token；未出现 GoatCounter API token。最终 API/看板快照时面板 `total:6`（后续访问继续增加，不追求固定值）：页面 `/` 2、`/app/notes` 1、`/app/overview` 1、`/app/login` 1、`/app` 1；浏览器 Chrome 6、系统 macOS 6、位置 Hong Kong 5 / China 1、语言 `(unknown)` 4 / Chinese 2（语言收集开启后新访问生效）；来源为空。D1 同时保留第一方 `landing 4 / app opens 7 / routes login 5, overview 2, notes 1 / allTime sites 1, creators 1`。
- GoatCounter 站点侧：新建站点 `colophonapp` 的「数据收集 → 语言」已启用（其余默认采集项保持）；引用来源当前为空（直接访问），后续有引荐流量自动出现。

## 4. 最终 CI / 部署 / 发布

- 代码提交均已推送 `origin/main`：`3fa4437`（`feat(stats): add GoatCounter supplement to platform dashboard (0.8.1)`）、`bd57b21`（`fix(stats): bound GoatCounter panel latency and close 0.8.1 review notes`）、`1801509`（`test(stats): cover GoatCounter dashboard states and stale responses`）。
- App CI runs `50724310953`（`3fa4437`）、`50724714167`（`bd57b21`）、`50724908827`（`1801509`）均 **success**（含 `pnpm verify:arch` / `plan-local`、Web 164 tests、`pnpm verify:landing`、MCP 88 tests、strict unused、Web/MCP build）。
- 最终生产部署 `9705d065`（对应 `1801509` 构建；`/app/` assets `app-CPdac-G7.js` / `app-zYdwHc22.css`，SW `colophon-shell-58d465489b04`）；生产回读见 §3。
- 本验收文档随最终 docs 提交推送后，以该文档提交创建 `v0.8.1` tag（annotated）与 GitHub Release；Release 链接：`https://github.com/GakkiLov3/colophon/releases/tag/v0.8.1`。发布后用 `gh release view v0.8.1` 与 `git ls-remote --tags` 核对 tag 指向与 Release 状态。

## 5. 独立对抗式复审

- 独立只读 reviewer（session `ses_d69439e9bffeyFoxGsSpEm65V0`）审查 `d37e42a..3fa4437`，初始结论 **PASS**（High 无）并指认 1 个 Medium + 3 个 Low：
  - Medium：`/api/stats` 的 GoatCounter 面板无整批总时限，7 个顺序请求（单请求 5s + 6×300ms 间隔，慢成功最坏约 36.8s）会拖住已经算完的 D1 报告；且 `/stats/total` 在全部 7 请求后才校验。
  - Low：看板隐私说明方向写反（面板在上方）；`verifyGitHubUser` 的 User-Agent 仍为 `colophon-stats/0.8.0`；缺少 300ms pacing / 5s 超时 / 重试上限与看板渲染状态的自动测试。
- 修复提交 `bd57b21`：`fetchGoatCounterPanel` 增加默认 **8s 总时限**（各请求超时取剩余时间，pacing/重试 sleep 前检查剩余时间，超时 abort 后降级 `available:false, reason:"unavailable"`），`/stats/total` 解析提前到第一个请求后、坏数据立即失败；共享 `STATS_USER_AGENT = "colophon-stats/0.8.1"`；隐私文案改为不指方向的中性描述；新增单测覆盖 6×300ms pacing、`Retry-After: 99` 上限 2000ms、总超时 abort、坏 total 只发 1 次请求；Web 163 tests 通过。复审确认 Medium 与 UA Low **CLOSED**。
- 修复提交 `1801509`：静态 HTML 备用隐私文案同步去除「下方」；新增 `node:vm` + 最小 fake DOM 测试执行真实内联看板脚本，验证 30 天旧响应晚于 7 天响应返回时被忽略（`gc-total` 保持 7、`aria-pressed` 保持 7 天）以及 `not_configured`/`unavailable` 隐藏内容区并显示本地化状态；Web **164 tests** 通过。
- 最终复审 `bd57b21..1801509`：两个 Low 均 **CLOSED**；**High 无 / Medium 无 / Low 无，最终 PASS**。真实生产部署 `9705d065` 回读见 §3（复审确认时代码构建已提交，最终部署 curl 核对由主线程完成）。

## 6. 边界

- GoatCounter 使用自身统计口径（页面浏览 / 会话 / bot 过滤等），与 D1 的 `landing_view` / `app_open` / `app_route` 事件不完全相同；两者并列展示，不互相回填。
- GoatCounter 脚本只在生产主机且 DNT / GPC 未启用时加载；本地、预览、广告拦截、断网或 GoatCounter 瞬时不可用会少计；`pnpm stats:report` CLI 仍只输出 D1 第一方报表。
- 用户站点 GoatCounter 继续由用户自接、浏览器直连读取，Colophon 不代理、不读取、不修改。
