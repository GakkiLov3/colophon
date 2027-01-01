[English](./README.md) | 中文

# Colophon

> **Put your name on your own work.**
> 约 1–3 分钟拥有一个真正属于自己、署着自己名字的个人网站，不需要命令行。

Colophon 是一个给所有人的个人网站发布平台：用 GitHub 账号登录，选主题、写内容、点发布，得到 `https://<用户名>.github.io`。内容以 Markdown 存在你自己的仓库里，随时可以整包带走。

- 应用：<https://colophonapp.pages.dev>（`/` 落地页，`/app/` 工作台）
- 演示站（同一人物、同一份内容、不同主题）：[Colophon 演示站（Fuwari）](https://gakkilov3.github.io/colophon-demo/) · [Fuwari（colophon-fuwari）](https://gakkilov3.github.io/colophon-fuwari/) · [Firefly](https://gakkilov3.github.io/colophon-firefly/) · [Gyoza](https://gakkilov3.github.io/colophon-gyoza/) · [Whono](https://gakkilov3.github.io/colophon-whono/) · [Constructa](https://gakkilov3.github.io/colophon-constructa/) · [Starfolio](https://gakkilov3.github.io/colophon-starfolio/) · [Misthaven](https://gakkilov3.github.io/colophon-misthaven/) · [Zaggonaut](https://gakkilov3.github.io/colophon-zaggonaut/) · [Multiterm](https://gakkilov3.github.io/colophon-multiterm/) · [Cactus](https://gakkilov3.github.io/colophon-cactus/) · [Sphere](https://gakkilov3.github.io/colophon-sphere/)
- 版本更新：<https://github.com/GakkiLov3/colophon/releases> · 开源：MIT · [参与贡献](./CONTRIBUTING.md) · [常见问题与已知边界](./docs/FAQ.md)
- 隐私与条款：[隐私政策](https://colophonapp.pages.dev/privacy/) · [使用条款](https://colophonapp.pages.dev/terms/) · 安全：[SECURITY.md](./SECURITY.md)
- 退场与带走数据：[六步退出清单](https://colophonapp.pages.dev/terms/#leaving) · [常见问题：如何退出？](./docs/FAQ.md#leaving)

## 功能

- **不用命令行、不配构建**：GitHub 登录、引导建站、选主题、写作与发布全在浏览器完成。
- **内容归你自己**：文章、作品、小笺与个人资料都是你自己 GitHub 仓库里的 Markdown / JSON；GitHub Actions 用 Astro 构建并部署到 GitHub Pages。
- **十一套内置主题**：Fuwari（轻量经典款）、Firefly（功能旗舰）、Gyoza（轻盈可爱手作风）、Whono（中文极简双栏写作）、Constructa（构成主义作品集）、Starfolio（现代开发者作品集）、Misthaven（安静极简博客）、Zaggonaut（复古高对比个人站）、Multiterm（终端等宽风格个人站）、Astro Cactus、Astro Sphere，另有最小模板；换主题保留内容、外链与设置。
- **共享搜索、分享与 GitHub 卡片**：所有主题都能搜索文章与作品（不搜小笺），文章与作品详情提供复制链接 / 原生分享 / 本地二维码，GitHub 卡片在构建期 best-effort 补全数据。
- **小笺与活动热力图**：`/notes/` 显示最近 365 天热力图与点击当天时间线；小笺不支持标签。
- **所见即所得 + Markdown**：实时编辑、主题选项、发布历史与回退、多标签 / 多设备冲突保护、中文 / 英文等多语言外壳。
- **带上你自己的 AI Agent**：在工作台复制接入提示词，让你自己的 agent 连接 `@colophon/mcp`；改动先暂存、校验、展示预览并确认，再以一次 commit 发布。历史回退仍只在浏览器工作台。
- **可安装的桌面 PWA（Chrome / Edge）**：在 macOS / Windows 的桌面 Chrome 或 Edge 把工作台安装成独立窗口；断网仍可编辑并保存本地草稿，新版本由你确认后刷新；token 不会进入离线缓存。1.0 不验证 Firefox / Safari，详见[浏览器支持与已知边界](./docs/FAQ.md)。
- **我们只保留最小后端**：极小的 OAuth token 交换函数，加上平台自身的匿名聚合统计（D1）与生产页 GoatCounter 只读补充统计；不存普通用户会话（仅只读管理员看板使用 8 小时 `HttpOnly` Cookie）。用户站点统计仍从浏览器直连你自己的 GoatCounter。
- **隐私默认，口径写清楚**：公开双语隐私政策说明 D1、Cloudflare Web Analytics、GoatCounter 与 GitHub 的数据流；D1 每日聚合行满 365 天删除，累计建站总数用不含标识的累计表保存。DNT / GPC 会抑制浏览器中 Colophon 页面的 D1 事件与 GoatCounter（MCP `create_site` 上报没有浏览器信号；Cloudflare Web Analytics 在隐私政策中单独披露）。

## 快速开始

1. 打开 <https://colophonapp.pages.dev/app/>，用 GitHub 账号登录。
2. 选一套主题，写下内容，点击发布。
3. 之后随时回工作台编辑；也可以在工作台概览复制 **AI 提示词** 粘给你自己的 AI Agent，通过 Colophon MCP 维护站点。

当前版本 **1.0.2** —— 更宽敞的 800px 建站卡片（地址并排、确认 2×2 网格、主题三按钮同行、完整 16:10 缩略图），基于 **1.0.1** 更顺手的首次建站体验（新建/连接分面切换、与工作台统一的主题选择与对比弹窗、首次建站后自动打开可跳过的导览）、一次性 GitHub Star 入口与多项首建细节修复。上一个稳定版 **1.0.0** 内容如下（完整历史见 Releases）：新增 MCP `get_site.query`、`rename_tag`、`delete_tag`（18 个工具）、Claude Code / Codex / Cursor 接入教程与 5 个静态工作流提示词；修复 1.0 审计发现的工作台问题（键盘、焦点、加载 / 错误态、安全链接、中英文案、受保护 profile 路径、流式请求大小限制）；主题构建依赖升级到 Astro 7（含 Fuwari 内容层迁移），CI 固定 Vitest / zod / Wrangler；补齐公开[隐私政策](https://colophonapp.pages.dev/privacy/)、[使用条款](https://colophonapp.pages.dev/terms/)、`SECURITY.md`、贡献指南、FAQ、issue 模板与行为准则。验证的桌面浏览器为 Chrome 与 Edge；Firefox / Safari 未验证。站点页「搜索引擎」与「访问」标题旁保留按中英界面跳转到 `colophon-demo` 教程的「查看教程 ↗」外链；App 仅拼接静态 HTTPS 地址，不请求教程内容或发送站点数据。MCP 通过单文件服务器（`/mcp/colophon-mcp.mjs`，18 个工具）安装；`@colophon/mcp` 不发布到 npm。见 [Releases](https://github.com/GakkiLov3/colophon/releases) 与 [docs/README.md](./docs/README.md)。

## 仓库结构

```text
core/   纯 TS：内容校验、单次提交发布、构建状态、站点选项
mcp/    @colophon/mcp：stdio MCP 适配层、CLI / Device Flow、单文件服务器
web/    静态落地页 + 工作台（Vite + React）+ 受保护统计看板；Pages Functions 负责 OAuth 与匿名平台统计
```

独立仓库：`colophon-template`（站点骨架与通用 workflow）、`colophon-themes`（主题、契约检查器与模板）。

## 本地跑起来

```bash
pnpm install
pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build
pnpm --filter @colophon/web typecheck && pnpm --filter @colophon/web test && pnpm --filter @colophon/web build
(cd core && pnpm smoke)   # 只读的真实 GitHub 冒烟
(cd web && pnpm exec wrangler pages dev dist --compatibility-date 2026-01-01)
```

本地 OAuth 配置写在 `web/.dev.vars`；`GITHUB_CLIENT_SECRET` 在 Cloudflare Pages 项目里，`GITHUB_CLIENT_ID` 是公开的，在 `web/src/lib/session.ts`。

## 文档

- [AGENTS.md](./AGENTS.md)：工程规范与已锁定决定
- [LESSONS.md](./LESSONS.md)：看起来该对、实际不对的踩坑
- [core/README.md](./core/README.md) · [mcp/README.md](./mcp/README.md)：各包的构建与用法
- [docs/README.md](./docs/README.md)：主题契约、平台统计、限流与运维文档索引

维护者文档（`AGENTS.md`、`LESSONS.md`）使用中文；排期与验收记录（`PLAN.md`、`docs/ACCEPTANCE.md`、`docs/acceptance-*`）仅保留在本地，不上传到 GitHub。

## License

MIT（见 [LICENSE](./LICENSE)）。主题基于各自以 MIT 许可发布的上游项目改造：每套主题保留 Colophon 适配主题的 `LICENSE` 与 `LICENSE.upstream`；每个由 Colophon 生成的站点在根目录 `THIRD_PARTY_NOTICES.md` 携带当前主题的许可与上游版权声明（换主题 / 更新主题文件时同步更新）。你写的站点内容归你自己。

## 主题能力

全部 11 套主题的地板 / 额外能力矩阵、定位标签、新手引导与主题更新 / 升级说明见 [docs/theme-capabilities.md](./docs/theme-capabilities.md)。能力定义的唯一来源是 `colophon-themes/capabilities.json`。
