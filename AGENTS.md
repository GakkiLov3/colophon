# Colophon — 工程规范

> 只写**必须遵守的约束**和**已经定下、不要重开的决定**。
> 同一件事只写一处：约束在本文，计划在本地 `PLAN.md`（从 0.8.0 起不再上传 GitHub），踩坑在 [LESSONS.md](./LESSONS.md)，主题契约细节在 [colophon-themes/THEMES.md](https://github.com/GakkiLov3/colophon-themes/blob/main/THEMES.md)。不要往本文加临时状态、交付证据、`/tmp` 路径或内部 ID。

## 0. 先读哪一节

| 你要做的事 | 读 |
|---|---|
| 改应用 / core / 发布链路 | §1–§7 |
| 改主题、接新主题 | §8 + [docs/THEME_CONTRACT.md](./docs/THEME_CONTRACT.md) + [docs/theme-history.md](./docs/theme-history.md) + `colophon-themes/THEMES.md` |
| 改落地页、截图、明暗、双语 | [web/AGENTS.md](./web/AGENTS.md) |
| 接 AI / MCP | [mcp/AGENTS.md](./mcp/AGENTS.md) |
| 改工作台导航、安全、反馈、发布资产 | [web/AGENTS.md](./web/AGENTS.md) |
| 更新自家站点、做新功能验收 | §5 + [docs/ACCEPTANCE.md](./docs/ACCEPTANCE.md) |
| 排期、发版 | 本地 `PLAN.md`（不入库） |

定位与称呼：Colophon 是**给所有人的个人网站发布平台**；活跃文档与面向用户的文案使用中性称呼（用户 / 你），不把受众写死为某类身份、职业或机构。

## 1. 产品是什么

Colophon 让任何人用自己的 GitHub 账号登录、选主题、写内容、点发布，得到可公开访问的个人网站；内容以 Markdown 存在用户自己的仓库里，可随时整包带走。

- 给谁：想拥有个人网站但不想碰命令行与构建配置的人；有 GitHub 账号即可，不要求编程或特定身份
- 设备：桌面浏览器（macOS / Windows），不做手机端
- 内容：个人介绍、作品集、文章 / 随笔、小笺，自由组织，不规定栏目
- 生命周期：长期使用；换工作、换工具、换主题或停止使用后内容仍可迁移
- 主题维护者：可能只有零散时间，靠 AI 写代码，能改主题但不愿从零设计

最重要的一句需求：**任何想在网上介绍自己的人，都能有一个可以发给别人看、真正属于自己的网站。** 它不是静态站生成器、博客平台或 CMS；它把“有 GitHub 账号”到“网站上线”的 20 步压成 3 次点击。

## 2. 已锁定的决定

| 层 | 决定 |
|---|---|
| 名字 | Colophon：一本书最后一页的署名，正是个人网站「关于」页的本质 |
| 内容 | Markdown + frontmatter，用户仓库里的内容可整包迁走 |
| 生成器 | Astro（fork 现成主题，统一内容目录；不自己写生成器） |
| 主题清单 | 每套主题自带 `.site.json`；加新主题时应用一行代码都不用改 |
| 外壳 | 浏览器 + PWA；不做需要签名 / 公证的桌面 App |
| 托管 / 登录 | GitHub Actions → Pages；GitHub OAuth App + 一个 serverless 回调（不用 PAT） |
| 入口 | 根地址 `/` 是静态落地页，工作台在 `/app/` |
| 组织内容 | 只用标签，不做分类；小笺不支持标签 |
| 统计 | 平台匿名聚合访问 / 建站统计 + 生产页自有 GoatCounter 只读补充；用户站点 GoatCounter 自接，不代持、不代理 |
| 预览 | 演示站秒开 / 正文预览 / 发布后看真站；不自研浏览器内渲染器 |
| AI | 不自建：没有 API key、模型选择或聊天框；走 MCP + 用户自带的 agent |
| 优先级 | 好看 > 速度；不为了少等一会儿牺牲成品站 |
| 演示站 | `colophon-demo`（Fuwari，真实发布验收站）与 11 套主题演示站（`colophon-<theme>`，内容均为同一人物「林小满 / 半满」）；历史快照仓已归档，不再作为官方链接。当前主题与示例站清单以 `colophon-themes/themes.json` 与 [docs/THEME_CONTRACT.md](./docs/THEME_CONTRACT.md) 为准 |

已否决、不要再提：Gridea / Gridea Pro、Jekyll + 浏览器 Liquid 预览、自研渲染器、WebContainer、表单式建站、微信小程序、自建构建服务器、多租户托管。

## 3. 架构与铁律

```text
浏览器（工作台）──┐
                  ├──► core/  纯 TS：内容、校验、单次提交、构建状态、站点设置
用户 agent / MCP ─┘        │
                           ▼ GitHub REST API
                 用户仓库（用户自己拥有）
                 ├── src/content/{posts,projects,notes}/*.md
                 ├── src/content/spec/about.md
                 ├── public/uploads/**、src/data/{profile,site}.json
                 ├── .site.json、AGENTS.md
                 └── .github/workflows/deploy.yml
                           │ Actions：装依赖 → astro build → 部署 Pages
                           ▼
                 https://<username>.github.io
```

- `core/` 不 import DOM、React、环境变量；浏览器和 Node 都能跑。新能力先写进 core，工作台与 MCP 共用同一套校验与写入口。
- `web/` 只做“取数据 → 渲染 → 调 core”，不直接写 GitHub API。
- 服务端 Pages Functions 只做 OAuth token 交换与匿名平台统计（`/api/events`、`/api/site-created`、`/api/stats` 与受保护看板）；`/api/stats` 另以 `GOATCOUNTER_API_TOKEN` 只读拉取平台 GoatCounter 补充；无会话、不存 GitHub token；D1 只存匿名聚合行（每日行含 HMAC 保留 365 天后由统计请求惰性清理，累计建站总数用无标识 `site_created_totals`），不存原始 IP / UA / token / GitHub id / 用户内容。
- 回退是新增一次 commit，只碰内容区（posts / projects / profile / site.json），不 `reset --hard`、不 force push、不改写历史；跨主题回退必须先切回那套主题。
- 主题会被**复制**进用户仓库，不是引用；老站点靠「更新主题文件」升级。
- 用户站点统计从浏览器直连 GoatCounter，**绝不加服务端代理**；只读 key 只进 `sessionStorage`。平台自有 Landing / App 的 GoatCounter **仅生产域名且 DNT/GPC 未启用时加载**；服务端只读 `GOATCOUNTER_API_TOKEN` 读取 `colophonapp.goatcounter.com`；三个统计 secret 只存 Cloudflare / 本地 `.dev.vars`，不入库、不进前端 bundle、日志或 URL。
- 隐私与信任（0.8.2）：`/privacy/`、`/terms/` 为静态双语页（无分析脚本或 fetch），Landing 页脚、AuthTopbar、AccountMenu 留入口；`SECURITY.md` 指向 GitHub Security Advisories。Cloudflare Pages Analytics 自动注入的 beacon 保留并在 `/privacy/` 披露（实测 DNT/GPC 仍加载），DNT/GPC 只抑制 Colophon 的 D1 事件与 GoatCounter；口径变更同步 `/privacy/` 与 `docs/platform-stats.md`。
- 一次发布：`Change[] → ref/tree → blobs → tree(base_tree) → commit → PATCH ref → Actions（install → build → deploy-pages）→ 按 commit sha 找 run → 轮询 jobs → 三段进度（准备 / 渲染 / 上线）`。
- OAuth scope 只有 `public_repo`；模板走“从骨架仓生成”，不需要 `workflow` scope。

## 4. 明确不做

- 组织管理后台、评分与进度系统；表单式建模（每套模板配一份表单）
- 自定义域名向导、自研静态站生成器
- 构建时转 WebP / 构建后改写用户 Markdown 里的图片地址（要省流量就在上传时转）
- 自建评论、第三方或用户站点统计代理；平台自身仅做匿名聚合访问 / 建站统计与生产页 GoatCounter 补充；应用内 LLM / API key / 模型选择 / 聊天框
- 替用户写内容并直接发布（AI 生成内容必须用户看过、自己确认发布）
- 微信小程序、多租户托管、移动端适配、CSP（会牵动 GitHub 头像等外链，等有真实需求再说）

## 5. 工作约定

- 环境：macOS，Node 24 / pnpm 11，`gh` 已登录；仓库用 pnpm，不换包管理器。
- 网络：中国大陆；失败回退顺序：直连 → `http://127.0.0.1:7897` 代理 → 国内镜像；同一处失败两次就停下来问。
- 语言：文档与注释中文；代码标识符与 commit message 英文。提交小步走，一条 commit 一件事。
- 安全：没有确认，不删改用户数据、不强制推送、不重写历史、不 `git clean -fd`。
- 密钥：token / secret 不进仓库；`site.json` 可放 GoatCounter 公开 code，绝不能放只读 API key。
- 验收：本地测试 / 构建通过不算完；主题或发布链路改动必须在真站验一遍（见 PLAN §6）。
- **版本发布同步 GitHub Release / tag**：每次发布（含 0.x / 1.0）在最终提交推送、`docs/acceptance-<version>.md`、本地 `PLAN.md`、版本号与 changelog 更新后，创建对应 tag 与 GitHub Release；Release 至少含中英文摘要、验收链接与已知边界，tag 必须指向最终已验证提交；发版后用 `gh release view <tag>` 与 `git ls-remote --tags` 核对。历史版本不补改 tag。

### 5.1 自有站点更新与双渠道验收（强制）

- **自家站点必须渠道化更新**（真实生产浏览器或 Colophon MCP 轮换，禁止直接改仓库）；**新功能与验收必须双渠道**（真实生产浏览器 + Colophon MCP；单渠道例外须写明理由并做替代验证）。规则与边界见 [docs/ACCEPTANCE.md](./docs/ACCEPTANCE.md)，证据记入 `docs/acceptance-*.md`。

## 6. 已接受的代价

发布要 90–120 秒；编辑时只能看到正文排版，看不到主题皮肤；每接一套主题要统一内容目录；Pages CDN 缓存约 10 分钟；删除内容仍留在 git 历史（提醒勿公开手机号、住址等）；免费 Pages 要求公开仓库，建站时强制公开并说明。

## 7. 本地开发与验收命令

```bash
pnpm install
pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build
pnpm --filter @colophon/web typecheck && pnpm --filter @colophon/web test && pnpm --filter @colophon/web build
pnpm --filter @colophon/core exec tsc --noEmit --noUnusedLocals --noUnusedParameters   # 严格 unused 可按包运行
(cd core && pnpm smoke)        # 真实 GitHub 冒烟（只读）；--publish 会真实提交
(cd web && pnpm exec wrangler pages dev dist --compatibility-date 2026-01-01)
(cd ../colophon-themes && pnpm sync:kit:check && pnpm check:theme all)
```

OAuth 的 `GITHUB_CLIENT_SECRET` 配在 Cloudflare Pages 项目里，本地写在 `web/.dev.vars`（已 gitignore）；`GITHUB_CLIENT_ID` 是公开的，写在 `web/src/lib/session.ts`。通用验收清单在 PLAN §6。

## 8. 主题契约（摘要；完整契约见 [docs/THEME_CONTRACT.md](./docs/THEME_CONTRACT.md) 与 [docs/theme-history.md](./docs/theme-history.md)）

> 每套主题必须通过 `pnpm sync:kit:check` 与 `pnpm check:theme <id>`（含根路径 `/` 与子路径 `/demo/` 构建）。

- **内容位置（不可变）**：`src/content/{posts,projects,notes}/<slug>.md`、`spec/about.md`、`src/data/{profile,site}.json`；字段与 schema 见契约文档。
- **换主题保护**：`applyTheme` 只补缺省、保留已有值、不删用户内容；存在未发布小笺草稿时先拦截。
- **地板能力**（见契约，不得降级）：小笺 `/notes/`、作品详情 `/projects/<slug>/`、Colophon 页脚署名、共享搜索 / 分享 / GitHub 卡片、逐条多语言、纯归档、内容卡片、图片与共享层、Markdown、头部与安全；`.site.json#capabilities.provides` 必须声明；能力目录唯一来源 `colophon-themes/capabilities.json`。

## 9. 落地页与工作台

见 [web/AGENTS.md](./web/AGENTS.md)：落地页 / 截图 / 明暗 / 双语 / 版式，以及工作台安全、保存锁、PWA、离开确认、更新日志、反馈、多语言资源与现场门禁（`pnpm build`、copy-lint、layout check、部署）。

## 10. AI 策略与 MCP

见 [mcp/AGENTS.md](./mcp/AGENTS.md)：不自建 AI、18 个 MCP 工具面与写入 / 发布 / 多语言 / `set_theme` 规则、本机 magpie 安装同步（`pnpm mcp:sync-local`）。

## 11. 一句话记住

> 引擎是别人的，构建是 GitHub 干的，托管是 Pages 给的。
> AI 是用户自己带的，我们只给一份契约和一个 MCP。
> **我们只做那 20 步里最劝退的部分，以及模板的审美。**
