[English](./README.md) | 中文

# Colophon

> **Put your name on your own work.**
> 给不会命令行的学生，一分钟拥有一个真正属于自己、署着自己名字的网站。

Colophon 是一个建站工具：学生用自己的 GitHub 账号登录，选一套主题，写点东西，点发布，
就得到 `https://<用户名>.github.io` 的个人网站。内容存成 Markdown，放在学生自己的仓库里。

- 应用：<https://colophonapp.pages.dev>（`/` 是落地页，`/app/` 是工作台）
- 演示站：<https://gakkilov3.github.io/colophon-demo/>
- 开源：MIT

---

## 它解决什么

从"我有一个 GitHub 账号"到"我的网站上线"，中间原本有二十来步：建仓库、装 Node、装主题、改配置、学 Markdown、配 Actions、开 Pages、等构建、处理报错……Colophon 把这一段压成三次点击。

| | |
|---|---|
| 给谁用 | 非计算机专业的学生。假定**完全不会命令行**，假定已有 GitHub 账号 |
| 用来做什么 | 作品集、随笔、简历页。内容自由，不规定栏目 |
| 多久见效 | 登录到上线约 3 分钟；改一篇文章到线上约 1 分钟 |
| 谁拥有 | 学生。仓库是他的，内容纯 Markdown，随时整包带走 |

**它不是**：博客平台、课程系统、CMS，也不自研静态站生成器。完整的"不做什么"在 [AGENTS.md](./AGENTS.md#4-明确不做)。

---

## 怎么运转

```text
浏览器（工作台）  ──┐
                    ├──►  core/  纯 TS：内容模型、校验、一次提交、构建状态
学生的 agent / MCP ─┘        │
                             ▼  GitHub REST API
                  学生的仓库（他自己拥有）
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

1. **构建交给 GitHub Actions**：我们不做构建服务器——渲染学生内容是攻击面，而且我们一停，所有站就停。
2. **内容就是 Markdown**，存在学生自己的仓库里。换工具、换主题、毕业以后，都能整包带走。
3. **AI 不强绑**：不内置模型，只提供内容契约与 MCP，学生用自己的 agent。

---

## 现在到哪了

0.4 已交付：小笺（`notes`）落地 Fuwari / Cactus / Sphere / template 四套主题（GitHub / flomo 风格活动热力图 + 点击跳到当天，套用主题主色或单色、共享 checker 契约、不支持标签）、工作台小笺编辑与每日活动热力图；0.3.8 的并发保护与回退继续生效。上述全仓 6 路审计后的 0.4.x 加固（0.4.1 安全与数据完整性、0.4.2 主题、0.4.3 Web 可访问性、0.4.4 精简与文档）记录见 [docs/audit-0.4.x.md](./docs/audit-0.4.x.md)。0.4.6 增加应用内离开确认与「保存并离开」、登录后最近更新 / 随时可开的更新日志、工作台自然语言反馈（预览后直接开 issue），记录见 [docs/acceptance-0.4.6.md](./docs/acceptance-0.4.6.md)。0.4.7 收口剩余非阻断项：保存中背景锁键盘、前进/后退历史栈、主题本地化与多语言资源/字体去重、落地页演示链接、死文案/样式与仓库卫生，记录见 [docs/acceptance-0.4.7.md](./docs/acceptance-0.4.7.md)。下一版是 0.5 Agent 契约。
验收证据见 [docs/acceptance-0.4.md](./docs/acceptance-0.4.md)、[docs/acceptance-0.4.6.md](./docs/acceptance-0.4.6.md)、[docs/acceptance-0.4.7.md](./docs/acceptance-0.4.7.md)。

版本范围、验收标准与未决问题见 [PLAN.md](./PLAN.md)。

---

## 文档地图

| 文件 | 写什么 | 什么时候读 |
|---|---|---|
| [README.md](./README.md) | English version | English |
| [README.zh.md](./README.zh.md) | 你在读的：项目介绍与上手 | 第一次来 |
| [AGENTS.md](./AGENTS.md) | 工程规范与已锁定的决定 | 动手改代码前 |
| [PLAN.md](./PLAN.md) | 接下来做什么、做到什么算完 | 排期、发版 |
| [LESSONS.md](./LESSONS.md) | 看起来该对、实际不对的事 | 接主题、写编辑器、验收 |

---

## 仓库结构

```text
core/    纯 TS：内容解析与校验、一次提交发布、构建状态查询、站点选项。浏览器和 Node 都能跑
web/     落地页（静态）+ 工作台（Vite + React）；functions/api/token.ts 是唯一的服务端
```

另外两个独立仓库（不在本仓库里）：

- `colophon-template` —— 学生仓库的骨架，只有一份通用 workflow
- `colophon-themes` —— 所有主题，一套主题一个目录

---

## 本地跑起来

```bash
pnpm install

# 测试与类型检查（在仓库根目录执行）
pnpm --filter @colophon/core test
pnpm --filter @colophon/core typecheck
pnpm --filter @colophon/web typecheck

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
