# Colophon 开发计划

> 只写**接下来做什么、做到什么程度算完**。已完成版本的细节在 git 历史、GitHub Releases 与 `docs/acceptance-*.md`；约束在 [AGENTS.md](./AGENTS.md)，踩坑在 [LESSONS.md](./LESSONS.md)。

修订：2026-12-18（0.5.3 已交付；下一版为 0.6.0 桌面 PWA；双渠道验收见 AGENTS §5.1）

## 0. 现状

| | |
|---|---|
| 应用 / 仓库 | <https://colophonapp.pages.dev>（`/` 落地页，`/app/` 工作台） / [GakkiLov3/colophon](https://github.com/GakkiLov3/colophon)（MIT） |
| 演示站 | `colophon-demo`（Fuwari）、`colophon-fuwari`（Fuwari）、`colophon-cactus`、`colophon-sphere`（四站同一人物内容，仅主题不同）、`colophon-theme-template`（模板） |
| 当前版本 | **0.5.3** —— Agent 契约：Core 校验 + 受管 `AGENTS.md` + 单次受控提交；`@colophon/mcp` 16 个工具（读 / 暂存预览 / 内容编辑 / 图片上传 / 受控删除 / 主题切换 / 发布 / 状态）；提示词接入、单文件服务器、Device Flow、`confirm: true` 门禁、站点设置白名单与双语工具层。验收：[0.5](./docs/acceptance-0.5.md)、[0.5.2](./docs/acceptance-0.5.2.md)、[0.5.3](./docs/acceptance-0.5.3.md) |
| 下一版 | **0.6.0** —— 桌面 PWA（macOS / Windows）：安装入口、离线应用壳与离线提示（§3.1）；之后是 0.6.x / 1.0 打磨与公开 |
| 1.0 之后 | 长期候选：**活的个人作品集**（只记要点，不排期，§3.3） |
| 历史版本 | [GitHub Releases](https://github.com/GakkiLov3/colophon/releases)（v0.1.0–v0.5.3）与 [docs/README.md](./docs/README.md) |

## 1. 成功判据

| 判据 | 目标 | 现状 |
|---|---|---|
| 新账号从登录到网站上线 | ≤ 10 分钟，无需终端 / YAML / 装软件 | ✅ 约 3 分钟 |
| 发布 / 更新可见 | 首次构建后看到内容；改文章到上线 ≤ 90 秒 | ✅ 约 47–54 秒 |
| 并发编辑不丢内容 | 不互相覆盖草稿；同文件冲突必须提示，不静默覆盖 | ✅ |
| 构建失败可理解 | 中文提示 + 失败位置 + 日志 | ✅ 100% |
| 打开应用看到自己的站 | ≤ 2 秒 | ✅ 冷启动 1.7s / 有缓存 0.4s |
| 写作与组织 | 不会 Markdown 也能写（所见即所得 + 预览）；文章 + 作品 + 小笺；只用标签 | ✅ |
| 多语言 | 所有主题按访客语言显示外壳，内容一份 | ✅ |
| 可安装、可离线 | manifest / 图标 / OG 已有；桌面安装入口、离线壳与离线提示 | 🟡 0.6.0 |
| 数据归用户 | 内容在自己仓库；统计浏览器直连自己的 GoatCounter | ✅ |
| 小笺 / 活动 | `/notes/` 365 天热力图 + 点击跳当天；工作台概览每日活动热力图 | ✅ 四主题地板 |

## 2. 已交付能力

| 阶段 | 摘要 |
|---|---|
| 0.1–0.3.8 | GitHub 登录、建站、资料 / 文章 / 作品编辑、图片上传、主题色、构建进度；三套主题 + 多语言外壳 + 写作体验；站点设置、GoatCounter、PWA manifest / OG；发布历史 / 回退、三阶段进度、并发保护与冲突三选一；主题契约与检查器、模板主题、双时间线 / 分享图 / SEO。 |
| 0.4.x | 小笺（无 tags）成为四主题地板：`/notes/` 365 天热力图 + 月 / 日时间线 + 点击跳当天；工作台小笺与概览活动热力图；全仓审计加固（URL 白名单、日期 / manifest / 选项校验、上传安全、发布轮询容错、离开确认、可访问性 / 本地化 / 主题资源去重）。证据：[acceptance-0.4](./docs/acceptance-0.4.md)、[acceptance-0.4.6](./docs/acceptance-0.4.6.md)、[acceptance-0.4.7](./docs/acceptance-0.4.7.md)、[audit-0.4.x](./docs/audit-0.4.x.md)。 |
| 0.5.x | Agent 契约：`AGENTS.md` 受管块、`validateSiteState` / `commitAgentChanges`、`@colophon/mcp` 16 工具（暂存 / 预览 / 校验 / 确认发布 / 冲突保留 / 放弃、项目与小笺、图片、受控删除、换主题）、Device Flow、提示词 + 单文件服务器、英文交互、站点设置白名单与扩展字段保留。历史回退不开放 MCP。证据：[acceptance-0.5](./docs/acceptance-0.5.md)、[0.5.2](./docs/acceptance-0.5.2.md)、[0.5.3](./docs/acceptance-0.5.3.md)。 |

## 3. 路线图

### 3.1 v0.6.0 —— 桌面 PWA（macOS / Windows，下一版先做）

> 只面向 macOS / Windows 桌面，不做移动端；桌面 PWA 是 0.6 第一个交付，之后进入 0.6.x / 1.0。现状：`manifest.webmanifest` 与图标已就绪，但没有 Service Worker、安装入口或离线处理。

- **安装入口**：工作台左下角固定「安装到桌面 / Install app」按钮（中英、明暗、可访问名称），已安装（standalone）时隐藏或显示已安装。
  - Chrome / Edge：监听并保存 `beforeinstallprompt`，点击调用原生安装；处理 `appinstalled`；不支持的浏览器不显示无效按钮。
  - macOS Safari：没有 JS 安装 API，点击给出菜单引导（「文件 → 添加到程序坞」），不假装一键安装；Firefox 桌面：隐藏或提示改用 Chrome / Edge。
- **离线壳（Service Worker）**：预缓存应用壳（HTML / JS / CSS / 字体 / 图标）；导航离线回退到应用壳；版本更新与旧缓存清理；**不缓存** `/api/token`、OAuth 回调、GitHub API 写请求或凭据；验证不干扰 OAuth 与 GitHub API。
- **离线行为**：监听 `online` / `offline`，显示不挡操作的「当前离线，正在使用本地缓存和草稿，联网后才能发布」提示；离线可读缓存站点状态（`colophon.state.v*`）与本地草稿（`colophon.pending.v1.*`）并继续编辑；Publish、换主题、删除、上传提交、重新拉取等真实 GitHub 操作禁用并说明。恢复网络后先读远端、检查冲突，用户确认后才发布；不做后台同步、自动合并、本地数据库或服务端暂存。
- **登录边界**：token 继续只存 `sessionStorage`，不持久化；安装后的窗口重开或 token 失效仍需联网登录；GitHub 仓库仍是唯一事实来源。
- **明确不做**：移动端 / iOS / Android 适配、离线推送 / 后台同步、自动合并、把 token 存进 `localStorage` / IndexedDB、自建评论或数据服务。
- **验收与退出条件**：真实生产浏览器验证 Chrome / Edge 安装入口 → 独立窗口、断网重开应用壳与离线提示、缓存 / 本地草稿可读可改、离线写操作禁用、恢复后可读取并正常发布；Safari 引导文案与菜单一致、已安装态隐藏、Firefox 无无效入口；检查 Service Worker 更新 / 旧缓存清理 / 敏感路径不缓存、不泄露 token 或草稿、断网重连不重复提交或静默覆盖；Web typecheck / tests / build / strict unused / copy-lint 通过；版本、changelog、README / PLAN / 验收文档更新；独立只读 subagent 对抗式复审 PASS，无未解释 High / Medium / Low；纯浏览器呈现按 [AGENTS.md](./AGENTS.md) §5.1 记录单渠道语义例外并做 MCP 在线回归。本机无 Windows 或 Safari 实机时必须如实列为未测边界，不得用本地模拟冒充通过。

### 3.2 之后的 0.6.x / 1.0 —— 打磨与公开

- 基础打磨：错误文案全量中文化、新手引导、本地优先草稿增强、文档、6+ 主题、升级路径（离线壳由 §3.1 完成）。
- 公开与稳定：内置主题可访问性与本地化继续达标、再评估移动端；不增加新的平台业务或服务器依赖。把 Agent 契约与桌面 PWA 变成稳定、可公开使用的版本。

### 3.3 1.0 之后（长期候选，不排期）—— 活的个人作品集（Live Portfolio）

> 只保留这个长期方向；放在 1.0 之后，不进入 0.5 / 0.6 / 1.0 的范围。这里只记要点。

- **一句话**：网站自己保持新鲜，用户只决定展示什么；不是 RSS 阅读器、自动简历或社交 feed。
- **来源**：首发只接 **GitHub 公开活动**（公开仓库与贡献，可固定 / 隐藏 / 补说明）与 **通用 RSS / Atom**（博客、Substack、播客、YouTube）；只抓公开数据，不做登录抓取、平台专用爬虫或自动编造。
- **展示**：首页「最近在做 / Recently」+ `/projects/` 自动条目区；手动项目优先，可固定 / 隐藏 / 覆盖文案；不新增必需路由，四套内置主题统一展示。
- **数据与安全**：来源配置与快照存用户仓库（例 `src/data/live.json`），构建只读快照；不新增后端、不在站点运行时请求第三方、不经过 Colophon 服务器；抓取失败沿用旧快照，不让站点构建失败；用户可断开并移除条目。
- **刷新**：第一版只在每次构建 / 发布时刷新 + 工作台「刷新活作品集」并显示上次刷新时间与失败原因；定时刷新以后单独决策（涉及骨架仓 workflow `schedule` / 写权限与旧站更新，当前 OAuth 只有 `public_repo`，不能偷偷扩 scope）。
- **成功标准 / 启动条件**：接入后作品页更完整、来源失效仍可构建并保留旧内容、30 天后无需手动填表也能看到持续活动证据；1.0 稳定后先写独立契约草案（数据模型、来源配置、快照格式、工作台交互、四主题展示与刷新策略）再排期。

## 4. 未决

| 问题 | 建议 |
|---|---|
| 是否建 `colophon` 组织 | 多人维护前再建，目前不影响代码 |
| 活作品集何时启动 | 1.0 之后；先确认是否仍需定时刷新及工作流更新 / 权限策略，再写契约草案 |

## 5. 风险

| 风险 | 对策 |
|---|---|
| 主题功能乘法 | 每主题单独接，应用按 `.site.json` 只显示支持的项；小笺是地板，checker 强制全部主题通过 |
| 主题 i18n / 多语言完整度 | 由 `check:theme` 强制校验；小笺共享 i18n 键 |
| 统计或凭据写入公开仓库 | 只读 key 只进 `sessionStorage`；`validateOptions` / `validateSiteState` / MCP `validate` / `publish` 白名单拒绝未知键与凭据；扩展字段按声明结构保留 |
| GoatCounter 不允许浏览器直连 | 开工前实测 CORS；不行就降级为打开报表链接，**不加服务端代理** |
| 改主题 / 换主题丢内容 | 迁移 + 删除旧主题文件 + 跨主题拒绝；每次真站验证；小笺目录跨主题保护 |
| 国内访问 GitHub 慢 | GraphQL + 缓存，冷启动 1.7s；接受为前提 |
| 并发保护拖慢发布 | 只在写路径校验 `expectedParentSha`；远端仅改不同文件时合并确认；冲突保留草稿并给明确选择 |

## 6. 验收（每版通用）

1. 全新测试账号：登录 → 建站 → 写一篇 → 发布 → 看到站点。
2. 故意写坏 frontmatter：构建失败，旧站仍在线上。
3. 清缓存重进：≤ 1 秒看到内容。
4. 改主题或发布链路：在真站逐条 `curl`，响应必须以 `</html>` 收尾。
5. 换主题：内容不丢、URL 不变、设置仍生效。
6. 每个子阶段由独立 subagent 做对抗式验收并留存证据。
7. 双渠道验收：真实生产浏览器（Ego Browser / CUA Driver）与 Colophon MCP 都必须覆盖并分别留存证据；只有 [AGENTS.md](./AGENTS.md) §5.1 的两类显式单渠道语义例外可豁免对应渠道，且必须在验收记录写明理由与替代验证。

各版本证据归档在 `docs/acceptance-*.md`，索引见 [docs/README.md](./docs/README.md)；全仓审计加固见 [docs/audit-0.4.x.md](./docs/audit-0.4.x.md)。已完成版本的过程与数字不重复写进本文件。

## 7. 命令

```bash
pnpm install
pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build
pnpm --filter @colophon/web typecheck && pnpm --filter @colophon/web test && pnpm --filter @colophon/web build
(cd core && pnpm smoke)             # 只读 GitHub 冒烟；--publish 会真实提交
(cd web && npx wrangler pages dev dist --compatibility-date 2026-01-01)
(cd ../colophon-themes && pnpm sync:kit:check && pnpm check:theme all)
(cd web && npx wrangler pages deploy dist --project-name colophonapp)
```

环境变量、OAuth 回调与部署令牌约定见 [AGENTS.md](./AGENTS.md) §7；令牌不写进仓库。
