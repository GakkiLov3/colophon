# Colophon

把 GitHub 变成一个学生真的会用的个人网站：登录、写内容、点发布，约一分钟上线。

- 应用：<https://colophonapp.pages.dev>
- 决策记录：[AGENTS.md](./AGENTS.md)
- 开发计划：[PLAN.md](./PLAN.md)

## 仓库结构

```
core/      纯 TS：内容解析、校验、单次提交发布、构建状态。浏览器和 Node 都能跑
web/       Vite + React 的编辑器；functions/api/token.ts 是唯一的服务端
```

另外两个独立仓库（不在本仓库里）：

- `colophon-template` —— 学生仓库的骨架，只有一份通用 workflow
- `colophon-themes` —— 所有主题，一套主题一个目录

## 本地跑起来

```bash
pnpm install

# 测试与类型检查
cd core && pnpm test && pnpm typecheck

# 真实 GitHub 冒烟（只读）
cd core && pnpm smoke

# Web：需要 Pages Functions，所以先构建再用 wrangler 起本地服务
cd web && pnpm build
npx wrangler pages dev dist --compatibility-date 2026-01-01
```

OAuth 相关的环境变量（`GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`）在 Cloudflare Pages 项目里配置；
本地开发可以写在 `web/.dev.vars`（已在 .gitignore 里）。

## 部署 Web

```bash
cd web && pnpm build
export CLOUDFLARE_API_TOKEN=$(grep -E '^oauth_token' ~/Library/Preferences/.wrangler/config/default.toml | sed -E 's/.*"(.*)"/\1/')
npx wrangler pages deploy dist --project-name colophonapp
```

## 加一套主题

1. 在 `colophon-themes` 里新建 `themes/<id>/`，放进完整的 Astro 项目
2. 项目必须遵守内容契约：`src/content/posts`、`src/content/projects`、`src/data/profile.json`
3. 带上 `.site.json`，声明包管理器、Node 版本、构建命令、产物目录
4. 在 `colophon-themes/themes.json` 里加一行
5. 在浏览器里建一个站，确认样式、子路径、图片都正常

不需要改本仓库的代码，也不需要新建仓库。

## 约定

- 发布永远是一个 commit（blob → tree → commit → ref）
- core 的错误都是 `CoreError`，带 `code` 和中文 `message`
- 主题里禁止跨文件 `@apply`（在 Actions 上偶发解析失败）
- 只改内容区的文件，路径越界直接抛错

## License

MIT（见 [LICENSE](./LICENSE)）。主题是各自上游项目的 fork，同样以 MIT 发布；你写的站点内容归你自己。
