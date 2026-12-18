[English](./README.md) | 中文

# Colophon

> **Put your name on your own work.**
> 给所有想拥有个人网站的人，一分钟拥有一个真正属于自己、署着自己名字的网站。

Colophon 是一个给所有人的个人网站发布平台：用自己的 GitHub 账号登录，选一套主题，写下自己的内容，点发布，
就得到 `https://<用户名>.github.io` 的个人网站。内容存成 Markdown，放在你自己的仓库里。

- 应用：<https://colophonapp.pages.dev>（`/` 是落地页，`/app/` 是工作台）
- 演示站：<https://gakkilov3.github.io/colophon-demo/> · 主题演示：[Cactus](https://gakkilov3.github.io/colophon-cactus/) · [Sphere](https://gakkilov3.github.io/colophon-sphere/)
- 更新日志与版本：[GitHub Releases](https://github.com/GakkiLov3/colophon/releases)
- 开源：MIT

---

## 它解决什么

从"我有一个 GitHub 账号"到"我的网站上线"，中间原本有二十来步：建仓库、装 Node、装主题、改配置、学 Markdown、配 Actions、开 Pages、等构建、处理报错……Colophon 把这一段压成三次点击。

| | |
|---|---|
| 给谁用 | 所有想拥有个人网站、但不想碰命令行的人。已有 GitHub 账号即可，不要求会编程，不限定职业与内容类型 |
| 用来做什么 | 个人介绍、作品集、文章 / 随笔、小笺。内容自由，不规定栏目 |
| 多久见效 | 登录到上线约 3 分钟；改一篇文章到线上约 1 分钟 |
| 谁拥有 | 你。仓库是你的，内容纯 Markdown，随时整包带走 |

**它不是**：博客平台、CMS，也不自研静态站生成器。完整的"不做什么"在 [AGENTS.md](./AGENTS.md#4-明确不做)。

---

## 怎么运转

```text
浏览器（工作台）  ──┐
                    ├──►  core/  纯 TS：内容模型、校验、一次提交、构建状态
你的 agent / MCP   ─┘        │
                             ▼  GitHub REST API
                  你的仓库（自己拥有）
                  ├── src/content/posts/*.md
                  ├── src/content/notes/*.md
                  ├── src/content/projects/*.md
                  ├── src/data/profile.json、site.json
                  ├── .site.json        ← 主题清单，应用读它
                  └── .github/workflows/deploy.yml
                             │  Actions：装依赖 → astro build → 部署 Pages
                             ▼
                  https://<用户名>.github.io
```

三个关键取舍：

1. **构建交给 GitHub Actions**：我们不做构建服务器——渲染用户内容是攻击面，而且我们一停，所有站就停。
2. **内容就是 Markdown**，存在你自己的仓库里。换工具、换主题、多年以后，都能整包带走。
3. **AI 不强绑**：不内置模型，只提供内容契约与 MCP，用户用自己的 agent。

---

## 现在到哪了

当前版本是 **0.5.3 —— Agent 契约**：Fuwari / Cactus / Sphere / template 四套内置主题共享契约驱动的 kit；小笺以 Markdown 发布，带最近 365 天活动热力图与点击当天的时间线；工作台提供所见即所得编辑、主题选项、发布历史/回退、并发保护、应用内离开确认、更新日志与反馈。

0.5 增加每站 `AGENTS.md` 指南、受控的单次提交发布与 `@colophon/mcp`：可下载的单文件 stdio 服务器、Device Flow 登录、工作台里一键复制的 AI 提示词，让用户不用手改配置就能接入自己的 agent；内容修改只在会话内暂存，明确确认后才发布。0.5.1 加固站点设置校验、嵌套合并、未声明字段保留与双语工具指引；0.5.2 清零复审 Low 残余。0.5.3 把 MCP 扩展到 16 个工具：只读暂存预览、按类型或 slug 读取站点、完整主题元数据、作品与小笺编辑、经过校验的图片上传、受控内容删除，以及保留内容并需确认的主题切换；历史回退仍只在浏览器工作台。验收证据见 [docs/acceptance-0.5.md](./docs/acceptance-0.5.md)、[docs/acceptance-0.5.2.md](./docs/acceptance-0.5.2.md) 与 [docs/acceptance-0.5.3.md](./docs/acceptance-0.5.3.md)。

下一步是 **0.6.0 —— 桌面 PWA（macOS / Windows）**：安装到桌面的入口、离线应用壳与离线提示；之后是 0.6.x / 1.0 打磨与公开。见 [PLAN.md](./PLAN.md)，版本更新历史见 [GitHub Releases](https://github.com/GakkiLov3/colophon/releases)，各版本验收与审计索引见 [docs/README.md](./docs/README.md)。

## 文档地图

| 文件 | 写什么 | 什么时候读 |
|---|---|---|
| [README.md](./README.md) | English version | English |
| [README.zh.md](./README.zh.md) | 你在读的：项目介绍与上手 | 第一次来 |
| [AGENTS.md](./AGENTS.md) | 工程规范与已锁定的决定 | 动手改代码前 |
| [PLAN.md](./PLAN.md) | 接下来做什么、做到什么算完 | 排期、发版 |
| [LESSONS.md](./LESSONS.md) | 看起来该对、实际不对的事 | 接主题、写编辑器、验收 |
| [docs/README.md](./docs/README.md) | 设计记录、审计与各版本验收索引 | 查证据或历史 |
| [core/README.md](./core/README.md) | Core 模块、单测与真实冒烟 | 改内容/发布引擎 |
| [mcp/README.md](./mcp/README.md) | `@colophon/mcp` 的构建、工具面、登录与安全约定 | 使用或开发 0.5 Agent 契约 |

---

## 仓库结构

```text
core/    纯 TS：内容解析与校验、一次提交发布、构建状态查询、站点选项。浏览器和 Node 都能跑
mcp/     @colophon/mcp：stdio MCP 适配层、CLI / Device Flow 与分发给用户 agent 的单文件服务器
web/     落地页（静态）+ 工作台（Vite + React）；functions/api/token.ts 是唯一的服务端
```

另外两个独立仓库（不在本仓库里）：

- `colophon-template` —— 用户仓库的骨架，只有一份通用 workflow
- `colophon-themes` —— 所有主题，一套主题一个目录，含主题契约检查器与合规模板

---

## 本地跑起来

```bash
pnpm install

# 测试与类型检查（在仓库根目录执行）
pnpm --filter @colophon/core typecheck
pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck
pnpm --filter @colophon/mcp test
pnpm --filter @colophon/mcp build
pnpm --filter @colophon/web typecheck
pnpm --filter @colophon/web test

# 真实 GitHub 冒烟（只读）
(cd core && pnpm smoke)

# 工作台：需要 Pages Functions，先构建再用 wrangler 起本地服务
pnpm --filter @colophon/web build
(cd web && npx wrangler pages dev dist --compatibility-date 2026-01-01)
```

OAuth 的 `GITHUB_CLIENT_SECRET` 配在 Cloudflare Pages 项目里；本地开发写在 `web/.dev.vars`（已在 `.gitignore`）。`GITHUB_CLIENT_ID` 是公开的，写在 `web/src/lib/session.ts`。

## 部署

```bash
cd web && pnpm build
npx wrangler pages deploy dist --project-name colophonapp
```

## 加一套主题

1. 在 `colophon-themes` 里新建 `themes/<id>/`，放进完整的 Astro 项目
2. 按 [AGENTS.md §8](./AGENTS.md#8-主题契约) 满足内容契约、必需路由、头部输出、i18n 与图片规则
3. 带上 `.site.json`（包管理器、Node 版本、构建命令、产物目录、`rewriteBase`、支持语言、路由与可配置项）
4. 在 `colophon-themes/themes.json` 里加一行并推送 `main`
5. 在浏览器里新建测试站、发布一次编辑，逐条验收必需路由与子路径

不需要改本仓库的代码。

---

## License

MIT（见 [LICENSE](./LICENSE)）。主题是各自上游项目的 fork，同样以 MIT 发布；你写的站点内容归你自己。
