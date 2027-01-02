# Colophon — 工程规范

> 只写**必须遵守的约束**和**已经定下、不要重开的决定**。
> 同一件事只写一处：约束在本文，排期与验收仅留本地（`PLAN.md`、`docs/ACCEPTANCE.md`、`docs/acceptance-*` 均不入库），踩坑在 [LESSONS.md](./LESSONS.md)，主题契约在 [docs/THEME_CONTRACT.md](./docs/THEME_CONTRACT.md) 与 `colophon-themes/THEMES.md`。不要往本文加临时状态、交付证据、`/tmp` 路径或内部 ID。

## 0. 先读哪一节

| 你要做的事 | 读 |
|---|---|
| 改应用 / core / 发布链路 | §1–§7 |
| 改主题、接新主题 | §8 + [docs/THEME_CONTRACT.md](./docs/THEME_CONTRACT.md) + [docs/theme-history.md](./docs/theme-history.md) |
| 改落地页、工作台导航、安全、PWA / 桌面壳 | [web/AGENTS.md](./web/AGENTS.md) + [desktop/README.md](./desktop/README.md) |
| 接 AI / MCP | [mcp/AGENTS.md](./mcp/AGENTS.md) |
| 改核心子系统 / 审查 PR | [docs/subsystems/README.md](./docs/subsystems/README.md)（发布、主题、MCP、桌面端契约） |
| 平台统计、限流、运维与轮换 | [docs/platform-stats.md](./docs/platform-stats.md) + [docs/rate-limiting.md](./docs/rate-limiting.md) + [docs/operations-runbook.md](./docs/operations-runbook.md) |
| 排期与本地验收 | 本地 `PLAN.md` 与 `docs/ACCEPTANCE.md`（不上传 GitHub） |

定位与称呼：Colophon 是**给所有人的个人网站发布平台**；活跃文档与面向用户的文案使用中性称呼（用户 / 你），不把受众写死为某类身份、职业或机构。

## 1. 产品是什么

Colophon 让任何人用自己的 GitHub 账号登录、选主题、写内容、点发布，得到可公开访问的个人网站；内容以 Markdown 存在用户自己的仓库里，可随时整包带走。

- 给谁：想拥有个人网站但不想碰命令行与构建配置的人；有 GitHub 账号即可，不要求编程或特定身份
- 设备：桌面浏览器（macOS / Windows），不做手机端
- 内容：个人介绍、作品集、文章 / 随笔、小笺，自由组织，不规定栏目
- 生命周期：长期使用；换工作、换工具、换主题或停止使用后内容仍可迁移

最重要的一句需求：**任何想在网上介绍自己的人，都能有一个可以发给别人看、真正属于自己的网站。** 它把“有 GitHub 账号”到“网站上线”的 20 步压成 3 次点击。

## 2. 已锁定的决定

| 层 | 决定 |
|---|---|
| 名字 | Colophon：一本书最后一页的署名，正是个人网站「关于」页的本质 |
| 内容 | Markdown + frontmatter，用户仓库里的内容可整包迁走 |
| 生成器 | Astro（fork 现成主题，统一内容目录；不自己写生成器） |
| 主题清单 | 每套主题自带 `.site.json`；加新主题时应用一行代码都不用改 |
| 外壳 | 浏览器 + 桌面 PWA + 主仓 Tauri v2 未签名桌面预览版（`desktop/`）；纯 Rust + CPUI 原生端独立建仓（`../ColophonGUI`） |
| 托管 / 登录 | GitHub Actions → Pages；GitHub OAuth App + 一个 serverless 回调（不用 PAT） |
| 入口 | 根地址 `/` 是静态落地页，工作台在 `/app/` |
| 组织内容 | 只用标签，不做分类；小笺不支持标签 |
| 统计 | 平台匿名聚合访问 / 建站统计 + 生产页自有 GoatCounter 只读补充；用户站点 GoatCounter 自接，不代持、不代理 |
| 预览 | 演示站秒开 / 正文预览 / 发布后看真站；不自研浏览器内渲染器 |
| AI | 不自建：没有 API key、模型选择或聊天框；走 MCP + 用户自带的 agent |
| 优先级 | 好看 > 速度；不为了少等一会儿牺牲成品站 |
| 演示站 | `colophon-demo`（Fuwari，真实发布验收站）与 11 套主题演示站（`colophon-<theme>`，同一人物「林小满 / 半满」）；历史快照仓已归档。清单以 `colophon-themes/themes.json` 与 [docs/THEME_CONTRACT.md](./docs/THEME_CONTRACT.md) 为准 |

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
- 服务端 Pages Functions 只提供 5 个端点：`/api/token`、`/api/admin/session`、`/api/events`、`/api/site-created`、`/api/stats`。无普通用户会话，不持久化 GitHub token（仅管理员看板用 8 小时 `HttpOnly` Cookie）；D1 只存匿名聚合与 HMAC 行（每日行 365 天清理，无标识累计表 `site_created_totals`），绝不存原始 IP / UA / token / GitHub id / 用户内容。详见 [docs/platform-stats.md](./docs/platform-stats.md) 与 [docs/rate-limiting.md](./docs/rate-limiting.md)。
- 隐私与统计：用户站点直连 GoatCounter（**绝不加服务端代理**，只读 key 仅存 `sessionStorage`）；`/privacy/`、`/terms/` 为静态双语页（无分析脚本）；安全问题走 GitHub Security Advisories（[SECURITY.md](./SECURITY.md)）；口径变更须同步 `/privacy/` 与 `docs/platform-stats.md`。
- 回退是新增一次 commit，只碰内容区（posts / projects / notes / profile / site.json），不改写历史；跨主题回退必须先切回那套主题。
- 主题会被**复制**进用户仓库，不是引用；老站点靠「更新主题文件」升级。
- 一次发布：`Change[] → ref/tree → blobs → tree(base_tree) → commit → PATCH ref → Actions（install → build → deploy-pages）→ 按 commit sha 找 run → 轮询 jobs → 三段进度（准备 / 渲染 / 上线）`。
- OAuth scope 只有 `public_repo`（管理员看板另用 `read:user`）；模板走“从骨架仓生成”，不需要 `workflow` scope。

## 4. 明确不做

- 组织管理后台、评分与进度系统；表单式建模（每套模板配一份表单）
- 自定义域名向导、自研静态站生成器
- 构建时转 WebP / 构建后改写用户 Markdown 里的图片地址（要省流量就在上传时转）
- 自建评论、用户站点统计代理、应用内 LLM / API key / 模型选择 / 聊天框
- 替用户写内容并直接发布（AI 生成内容必须用户看过、自己确认发布）
- 微信小程序、多租户托管、移动端适配、CSP（等有真实需求再评估）

## 5. 工作约定

- 环境：macOS，Node 24 / pnpm 11，`gh` 已登录；仓库用 pnpm，不换包管理器。
- 语言：文档与注释中文；代码标识符与 commit message 英文。
- 分支与 PR：**禁止直接向 `main` 提交或推送**（含日常开发、依赖升级、文档改动、发版与常规回滚）；所有改动均从 `main` 开短命分支（`feat/*`、`fix/*`、`chore/*`、`docs/*`、`release/*`、`revert/*`）→ 提 PR → 等 `App CI` 全绿 → **Squash Merge**（自动删分支），不 force push、不改写历史。仅 P0 线上紧急回滚可在记录原因后使用管理员 bypass。
- 密钥补充：`site.json` 可放 GoatCounter 公开 code，绝不能放只读 API key（其余安全 / 密钥 / 网络回退遵循全局规范）。
- 验收与发版：本地通过不算完，主题或发布链路改动必须在真站验一遍；自家站点更新与双渠道验收按本地 `docs/ACCEPTANCE.md` 执行（不上传 GitHub）。正式发版按 [docs/operations-runbook.md](./docs/operations-runbook.md) §a 执行：`release/<version>` 分支跑 `pnpm version:bump <version> --init-changelog` 同步版本号并补齐双语 `changelog.json` → PR 过 `App CI` 后 Squash 合入 `main` → 推送 `v<version>` annotated tag 触发 `.github/workflows/release.yml` 自动打包、生成校验和 / Attestation 与 GitHub Release（按需部署 Cloudflare Pages 并跑 `verify:release` 与 `pnpm mcp:sync-local`）；历史版本不补改 tag。

## 6. 已接受的代价

发布要 90–120 秒；编辑时只能看到正文排版，看不到主题皮肤；每接一套主题要统一内容目录；Pages CDN 缓存约 10 分钟；删除内容仍留在 git 历史（提醒勿公开手机号、住址等）；免费 Pages 要求公开仓库，建站时强制公开并说明。

## 7. 本地开发与验收命令

```bash
pnpm install
pnpm verify                    # 架构 / 文档 / 类型 / unused / 全量测试 / 构建 / 落地页检查
(cd core && pnpm smoke)        # 真实 GitHub 冒烟（只读）；--publish 会真实提交
(cd web && pnpm exec wrangler pages dev dist --compatibility-date 2026-01-01)
(cd ../colophon-themes && pnpm sync:kit:check && pnpm check:theme all)
cargo test --locked --manifest-path desktop/src-tauri/Cargo.toml   # 桌面端 Rust 单测（另跑 clippy -D warnings）
```

OAuth 的 `GITHUB_CLIENT_SECRET` 配在 Cloudflare Pages 项目里，本地写在 `web/.dev.vars`（已 gitignore）；`GITHUB_CLIENT_ID` 是公开的，写在 `web/src/lib/session.ts`。

## 8. 主题契约

完整契约、内容位置、地板能力与换主题保护规则见 [docs/THEME_CONTRACT.md](./docs/THEME_CONTRACT.md) 与 [docs/theme-history.md](./docs/theme-history.md)。每套主题必须通过 `pnpm sync:kit:check` 与 `pnpm check:theme <id>`（根路径 `/` 与子路径 `/demo/`）；能力目录唯一来源为 `colophon-themes/capabilities.json`。

## 9. 落地页与工作台

见 [web/AGENTS.md](./web/AGENTS.md)：落地页 / 明暗 / 双语 / 截图 / 版式，以及工作台安全、保存锁、未保存守卫、PWA、导览、Setup、更新日志与反馈约定。

## 10. AI 策略与 MCP

见 [mcp/AGENTS.md](./mcp/AGENTS.md)：不自建 AI、18 个 MCP 工具面、写入 / 发布 / 多语言 / `set_theme` 规则及本机单文件同步（`pnpm mcp:sync-local`）。

## 11. 一句话记住

> 引擎是别人的，构建是 GitHub 干的，托管是 Pages 给的。
> AI 是用户自己带的，我们只给一份契约和一个 MCP。
> **我们只做那 20 步里最劝退的部分，以及模板的审美。**
