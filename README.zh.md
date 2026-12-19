[English](./README.md) | 中文

# Colophon

> **Put your name on your own work.**
> 一分钟拥有一个真正属于自己、署着自己名字的个人网站，不需要命令行。

Colophon 是一个给所有人的个人网站发布平台：用 GitHub 账号登录，选主题、写内容、点发布，得到 `https://<用户名>.github.io`。内容以 Markdown 存在你自己的仓库里，随时可以整包带走。

- 应用：<https://colophonapp.pages.dev>（`/` 落地页，`/app/` 工作台）
- 演示站（同一人物、同一份内容、不同主题）：[Fuwari](https://gakkilov3.github.io/colophon-demo/) · [Fuwari（fuwari）](https://gakkilov3.github.io/colophon-fuwari/) · [Firefly](https://gakkilov3.github.io/colophon-firefly/) · [Gyoza](https://gakkilov3.github.io/colophon-gyoza/) · [Whono](https://gakkilov3.github.io/colophon-whono/) · [Constructa](https://gakkilov3.github.io/colophon-constructa/) · [Starfolio](https://gakkilov3.github.io/colophon-starfolio/) · [Misthaven](https://gakkilov3.github.io/colophon-misthaven/) · [Zaggonaut](https://gakkilov3.github.io/colophon-zaggonaut/) · [Multiterm](https://gakkilov3.github.io/colophon-multiterm/) · [Cactus](https://gakkilov3.github.io/colophon-cactus/) · [Sphere](https://gakkilov3.github.io/colophon-sphere/)
- 版本更新：<https://github.com/GakkiLov3/colophon/releases> · 开源：MIT

## 功能

- **不用命令行、不配构建**：GitHub 登录、引导建站、选主题、写作与发布全在浏览器完成。
- **内容归你自己**：文章、作品、小笺与个人资料都是你自己 GitHub 仓库里的 Markdown / JSON；GitHub Actions 用 Astro 构建并部署到 GitHub Pages。
- **十一套内置主题**：Fuwari（轻量经典款）、Firefly（功能旗舰）、Gyoza（轻盈可爱手作风）、Whono（中文极简双栏写作）、Constructa（构成主义作品集）、Starfolio（现代开发者作品集）、Misthaven（安静极简博客）、Zaggonaut（复古高对比个人站）、Multiterm（终端等宽风格个人站）、Astro Cactus、Astro Sphere，另有最小模板；换主题保留内容、外链与设置。
- **共享搜索、分享与 GitHub 卡片**：所有主题都能搜索文章与作品（不搜小笺），文章与作品详情提供复制链接 / 原生分享 / 本地二维码，GitHub 卡片在构建期 best-effort 补全数据。
- **小笺与活动热力图**：`/notes/` 显示最近 365 天热力图与点击当天时间线；小笺不支持标签。
- **所见即所得 + Markdown**：实时编辑、主题选项、发布历史与回退、多标签 / 多设备冲突保护、中文 / 英文等多语言外壳。
- **带上你自己的 AI Agent**：在工作台复制接入提示词，让你自己的 agent 连接 `@colophon/mcp`；改动先暂存、校验、展示预览并确认，再以一次 commit 发布。历史回退仍只在浏览器工作台。
- **可安装的桌面 PWA**：在 macOS / Windows 把工作台安装成独立窗口；断网仍可编辑并保存本地草稿，新版本由你确认后刷新；token 不会进入离线缓存。
- **我们不做后端**：只有一个极小的 OAuth token 交换函数；没有数据库、会话或访客分析。可选统计从浏览器直连你自己的 GoatCounter。

## 快速开始

1. 打开 <https://colophonapp.pages.dev/app/>，用 GitHub 账号登录。
2. 选一套主题，写下内容，点击发布。
3. 之后随时回工作台编辑；也可以在工作台概览复制 **AI 提示词** 粘给你自己的 AI Agent，通过 Colophon MCP 维护站点。

当前版本 **0.6.11**（对抗性审查修复；16 个 MCP 工具；11 套主题：Fuwari、Firefly、Gyoza、Whono、Constructa、Starfolio、Misthaven、Zaggonaut、Multiterm、Cactus、Sphere；共享搜索 / 分享 / GitHub 卡片地板；macOS / Windows 可安装桌面 PWA）。本次修复覆盖 Core / MCP / Web / 主题共享层与示例站审查发现：仓库读取 fail-closed、冲突安全发布、凭据路径加固、主题安全（移除 Cactus Webmentions、移除 Whono 原始 HTML、修复 Firefly 注入）、全主题 `/notes/` 搜索入口、标签 slug 合并、UTC 日期、上游与 OFL 许可、Sphere 升级 Astro 5，以及工作台并发 / 无障碍 / PWA 修复。见 [Releases](https://github.com/GakkiLov3/colophon/releases)、[PLAN.md](./PLAN.md) 与 [docs/README.md](./docs/README.md)。

## 仓库结构

```text
core/   纯 TS：内容校验、单次提交发布、构建状态、站点选项
mcp/    @colophon/mcp：stdio MCP 适配层、CLI / Device Flow、单文件服务器
web/    静态落地页 + 工作台（Vite + React）；一个 Pages Function 负责 OAuth
```

独立仓库：`colophon-template`（站点骨架与通用 workflow）、`colophon-themes`（主题、契约检查器与模板）。

## 本地跑起来

```bash
pnpm install
pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build
pnpm --filter @colophon/web typecheck && pnpm --filter @colophon/web test && pnpm --filter @colophon/web build
(cd core && pnpm smoke)   # 只读的真实 GitHub 冒烟
(cd web && npx wrangler pages dev dist --compatibility-date 2026-01-01)
```

本地 OAuth 配置写在 `web/.dev.vars`；`GITHUB_CLIENT_SECRET` 在 Cloudflare Pages 项目里，`GITHUB_CLIENT_ID` 是公开的，在 `web/src/lib/session.ts`。

## 文档

- [PLAN.md](./PLAN.md)：路线图与验收标准
- [AGENTS.md](./AGENTS.md)：工程规范与已锁定决定
- [LESSONS.md](./LESSONS.md)：看起来该对、实际不对的踩坑
- [core/README.md](./core/README.md) · [mcp/README.md](./mcp/README.md)：各包的构建与用法
- [docs/README.md](./docs/README.md)：设计记录、审计与各版本验收索引

维护者文档（`AGENTS.md`、`PLAN.md`、`LESSONS.md`）使用中文。

## License

MIT（见 [LICENSE](./LICENSE)）。主题是各自上游项目的 MIT fork；你写的站点内容归你自己。

## 主题能力

全部 11 套主题的地板 / 额外能力矩阵、定位标签、新手引导与主题更新 / 升级说明见 [docs/theme-capabilities.md](./docs/theme-capabilities.md)。能力定义的唯一来源是 `colophon-themes/capabilities.json`。
