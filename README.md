# Colophon

> **Put your name on your own work.**
> 给不会命令行的学生，一分钟拥有一个真正属于自己、署着自己名字的网站。

Colophon 是一个建站工具：学生用自己的 GitHub 账号登录，选一套主题，写点东西，点发布，
就得到 `https://<用户名>.github.io` 的个人网站。内容存成 Markdown，放在学生自己的仓库里。

- 应用：<https://colophonapp.pages.dev>（`/` 是落地页，`/app/` 是工作台）
- 示例站点：<https://gakkilov3.github.io/colophon-v2/>
- 开源：MIT

---

## 它解决什么

从"我有一个 GitHub 账号"到"我的网站上线"，中间原本有二十来步：建仓库、装 Node、装主题、
改配置、学 Markdown、配 Actions、开 Pages、等构建、处理报错……Colophon 把这一段压成三次点击。

| | |
|---|---|
| 给谁用 | 非计算机专业的学生。假定**完全不会命令行**，假定已有 GitHub 账号 |
| 用来做什么 | 作品集、随笔、简历页。内容自由，不规定栏目 |
| 多久见效 | 登录到上线约 3 分钟；改一篇文章到线上约 1 分钟 |
| 谁拥有 | 学生。仓库是他的，内容是纯 Markdown，随时整包带走 |

**它不是**：不是博客平台（不托管内容）、不是课程系统、不是 CMS、不自建静态站生成器。
完整的"不做什么"在 [AGENTS.md](./AGENTS.md)。

---

## 怎么运转

```
浏览器（工作台）  ──┐
                    ├──►  core/  纯 TS：内容模型、校验、一次提交、构建状态
学生的 agent / MCP ─┘        │
                             ▼  GitHub REST API
                  学生的仓库（他自己拥有）
                  ├── src/content/posts/*.md
                  ├── src/content/projects/*.md
                  ├── src/data/profile.json、site.json
                  ├── .site.json        ← 主题清单，应用读它
                  └── .github/workflows/deploy.yml
                             │  Actions：装依赖 → astro build → 部署 Pages
                             ▼
                  https://<用户名>.github.io
```

三个关键取舍：

1. **构建交给 GitHub Actions**，我们不做构建服务器——渲染学生内容是攻击面，而且我们一停，所有站就停。
2. **内容就是 Markdown**，存在学生自己的仓库里。换工具、换主题、毕业以后，都能整包带走。
3. **AI 不强绑**：不内置模型，只提供内容契约与 MCP，学生用自己的 agent。

---

## 现在到哪了

| 版本 | 内容 |
|---|---|
| 0.2.7 | 登录、建站、内容编辑、发布、构建进度——整条漏斗在真实账号上跑通 |
| 0.2.8 | 站点语言：按访客浏览器语言给出 `/`、`/en/`、`/zh_TW/`、`/ko/` 四套外壳（内容只有一份） |
| 0.2.9 | 写作体验：带工具栏的 Markdown 编辑器、粘贴上传、标签块、藏标记、表格编辑、阅读预览 |
| 0.3 | 站点设置：站点图标/浏览器图标/页脚、自定义菜单、每页文章数、RSS/KaTeX 开关、验证码与收录、学生自接 GoatCounter |
| 0.3.1 | 设置重组（站点与主题分开）、色带与开关、三套主题补齐验证码/robots/i18n |
| 0.3.2 | 概览页与发布记录、历史回退、失败报告与容错 |
| 0.3.4 | 三阶段发布进度、回退分级确认、三套主题能力与目录统一、主题契约规范、遗留审计缺陷全清零（B1–B69） |

下一步是 0.4（闪念）。范围与验收标准见 [PLAN.md](./PLAN.md)。

---

## 文档地图

| 文件 | 内容 |
|---|---|
| [README.md](./README.md) | 你在读的：项目介绍与上手 |
| [AGENTS.md](./AGENTS.md) | 工程规范与已锁定的决定（**动手前先读**） |
| [PLAN.md](./PLAN.md) | 开发计划、版本范围、验收标准 |
| [BUGS.md](./BUGS.md) | 缺陷登记：症状、根因、修法、状态 |
| [LESSONS.md](./LESSONS.md) | 踩过的坑与以后的做法 |

---

## 仓库结构

本仓库：

```
core/    纯 TS：内容解析与校验、一次提交发布、构建状态查询、站点选项。浏览器和 Node 都能跑
web/     落地页（静态）+ 工作台（Vite + React）；functions/api/token.ts 是唯一的服务端
design/  UI 探索时期的样例与截图
```

另外两个独立仓库（不在本仓库里）：

- `colophon-template` —— 学生仓库的骨架，只有一份通用 workflow
- `colophon-themes` —— 所有主题，一套主题一个目录

---

## 本地跑起来

```bash
pnpm install

# 测试与类型检查
cd core && pnpm test && pnpm typecheck
cd ../web && pnpm typecheck

# 真实 GitHub 冒烟（只读）
cd core && pnpm smoke

# 工作台：需要 Pages Functions，所以先构建再用 wrangler 起本地服务
cd web && pnpm build
npx wrangler pages dev dist --compatibility-date 2026-01-01
```

OAuth 的 `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` 配在 Cloudflare Pages 项目里；
本地开发写在 `web/.dev.vars`（已在 `.gitignore`）。

## 部署

```bash
cd web && pnpm build
npx wrangler pages deploy dist --project-name colophonapp
```

## 加一套主题

1. 在 `colophon-themes` 里新建 `themes/<id>/`，放进完整的 Astro 项目
2. 按 [AGENTS.md §12](./AGENTS.md#12-主题契约theme-contract) 满足内容契约（`src/content/posts`、`projects`、`spec/about.md`、`src/data/profile.json`、`site.json`）、必需路由、头部输出、i18n 与图片规则
3. 带上 `.site.json`（包管理器、Node 版本、构建命令、产物目录、`rewriteBase`、支持语言、路由与可配置项）
4. 在 `colophon-themes/themes.json` 里加一行并推送 `main`
5. 在浏览器里新建测试站、发布一次编辑并逐条验收必需路由与子路径

不需要改本仓库的代码。完整的主题契约与最小接入步骤见 [AGENTS.md §12](./AGENTS.md#12-主题契约theme-contract)。

---

## License

MIT（见 [LICENSE](./LICENSE)）。主题是各自上游项目的 fork，同样以 MIT 发布；你写的站点内容归你自己。
