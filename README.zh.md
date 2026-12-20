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

当前版本 **0.7.2**（全流程导览与 UX 大优化；16 个 MCP 工具；11 套主题；桌面 PWA）。顶栏「帮助」与概览引导卡打开只看不写的 4 章 17 步全流程导览：工作台全貌 → 内容（文章 / 小笺 / 作品 / 资料）→ 站点（设置 / 主题 / 历史）→ 发布闭环（待发布 / 打开网站 / 安装到桌面 / 收尾）。欢迎与收尾为居中章节卡，其余步骤为页边批注，SVG 遮罩按目标实测圆角挖空（胶囊按钮、卡片、侧栏与方形标题均贴合）；点击或 Tab 接管后折叠为「继续导览」胶囊，目录可跳章或跳过本章。导览绝不创建、修改、删除、切换、保存或发布。顶栏收敛为品牌 / 站点选择器 / 帮助 / 账号菜单（更新日志、反馈、三态外观、语言、账号与退出）；登录与 Setup 共用品牌顶栏，Setup 首屏先展示地址模式、已选主题摘要与创建按钮。同版包含对比度、rem 字号与 12px 下限、高对比 / 强制颜色、危险确认默认取消、冲突默认稍后、发布完成摘要、路由焦点与 390 宽度留白收口；进度只写 `localStorage["colophon.tour.v2.<owner>/<repo>"]`，旧 v1 不迁移；0.7.1 的主题上游 MIT 声明保持不变。见 [Releases](https://github.com/GakkiLov3/colophon/releases)、[PLAN.md](./PLAN.md) 与 [docs/README.md](./docs/README.md)。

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

MIT（见 [LICENSE](./LICENSE)）。主题基于各自以 MIT 许可发布的上游项目改造：每套主题保留 Colophon 适配主题的 `LICENSE` 与 `LICENSE.upstream`；每个由 Colophon 生成的站点在根目录 `THIRD_PARTY_NOTICES.md` 携带当前主题的许可与上游版权声明（换主题 / 更新主题文件时同步更新）。你写的站点内容归你自己。

## 主题能力

全部 11 套主题的地板 / 额外能力矩阵、定位标签、新手引导与主题更新 / 升级说明见 [docs/theme-capabilities.md](./docs/theme-capabilities.md)。能力定义的唯一来源是 `colophon-themes/capabilities.json`。
