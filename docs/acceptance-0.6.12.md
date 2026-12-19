# Colophon 0.6.12 验收记录（P3 边界收口）

日期：2026-12-20
基线：`v0.6.11`（tag 保留不动）；本次在本地工作区继续收口已列出的可修复 P3 项，不重写 git 历史。

## 1. 本地修复与证据

### 1.1 MCP
- 全部 16 个工具 handler 接入 `extra.signal`；`AgentSession` 的 `createSite`、`upsertPost/Project/Note`、`uploadImage`、`deleteContent`、`updateProfile/Options`、`getSite`、`previewChanges`、`validate`、`getStatus`、`discardChanges`、`listTemplates` 均接受并可检查取消信号；取消发生在暂存前/提交前时不写入 GitHub 且不污染 pending（回归测试覆盖 aborted upsertPost/updateOptions/discardChanges）。
- `readStoredToken` 拒绝非当前用户 owner 的凭据文件；`writeStoredToken` 拒绝 owner 不匹配的既有目录/文件（保留 symlink/类型/0700/0600 校验）。
- 证据：`pnpm --filter @colophon/mcp typecheck && test`（5 文件 / 81 tests，含新增取消回归）。

### 1.2 Core
- `runs.ts` 将 workflow runs 查询封装为 `fetchWorkflowRuns`：缓存 workflow id 对应 runs 端点返回 404 时主动失效缓存、重新解析 workflow 并重试一次；新增回归测试验证 workflowCalls=2、runCalls=2。
- `content.ts` 中 notes 未启用/缺少目录/文件名/译文翻译约束等错误全部改为 `CoreError`（`unsupported_capability` / `invalid_manifest` / `invalid_input`），不再抛裸 Error。
- 证据：`pnpm --filter @colophon/core typecheck && test`（25 文件 / 310 tests）。

### 1.3 Web
- 新增共享 `ConfirmDialog`（基于 `Modal`/`useModalFocus`，带 `aria-labelledby`/`aria-describedby`、焦点圈闭、Escape 取消），替换 `Posts.tsx`、`Projects.tsx`、`Notes.tsx`、`PostEditor.tsx`、`ProjectEditor.tsx` 的原生 `confirm()` / `window.confirm()`。
- 表单补 `name` 与 `autoComplete`（Site/Theme/PostEditor/ProjectEditor/ProfileEditor/Notes/History/UploadButton/ThemePickerDialog/WysiwygEditor/TableEditor 等输入）；`History` 与 `Layout` 的 conflict/selfCheck/lock 弹窗加入背景兄弟节点 `inert` 与 `focusin` 焦点拉回（新增 `lockModalBackground`）。
- 落地页初始内联脚本在首屏设置 `theme-color`（暗 `#151a17` / 浅 `#f3efe6`）；`theme.ts`、`AuthTools.tsx`、`index.html` 对 `MediaQueryList.addEventListener` 缺失回退 `addListener`。
- token 端点增加每 isolate 固定窗口限流（20 次/分钟/IP，429 + `Retry-After`），注明 Pages Function 无共享存储、跨 isolate 仍依赖 Cloudflare/GitHub 层；新增 `web/test/token.test.ts` 验证 nosniff/Pragma/415/20 次后 429。
- 证据：`pnpm verify` 全部通过（arch / core 25 文件 310 tests / mcp 81 tests / web 111 tests? web 计入 token.test 新增 1 个测试共 111? 以实际输出为准 / strict unused / build）。

### 1.4 主题
- Firefly `content.config.ts`：无有效 `start` 的项目不再写入 `new Date(0)`（`published` 为 `undefined`），消除 1970 占位日期；清除源码中 `transition-all` 类与 `transition: all` CSS，改为具名属性过渡。
- Constructa `Base.astro` 根 `<html>` 显式输出 `data-loader-enabled={showLoader ? "1" : undefined}`，使首访首页 loader 真正受控。
- Sphere `i18n.ts` 移除未使用的 `systemsNormal` 键。
- 证据：`check-theme firefly/sphere/constructa --root-only` PASS；`sync-kit:check` 通过；推送后 Theme Contract CI 运行完整矩阵。

### 1.5 文档与版本
- 版本号更新为 `0.6.12`（`APP_VERSION`、`mcp/package.json`、`SERVER_VERSION`、MCP server test、`web/public/changelog.json` 新增 0.6.12 条目）；README / PLAN / docs README 更新；`acceptance-0.6.11.md` §2 历史边界回写为“已在 0.6.12 收口”并指向本文件。

## 2. 仍保留的边界

- `docs/` 约 33MB 截图与 `.git` 体积治理：按不重写 git 历史原则暂不处理。
- 两个已归档 legacy 仓（`colophon-demo-legacy`、`colophon-theme-fuwari-legacy`）：GitHub archived 只读，无法修改 homepage/description。
- 真实 GitHub OAuth 登录后的生产完整发布流程需要真实账号授权，本轮未自动化执行；生产验证覆盖 HTTP 端点、ego-browser 匿名首屏与本机 standalone MCP 工具面。

## 3. 远端执行与验证结果

（待本次推送部署后回写。）
- 应用提交 `823c733` 推送 `origin/main`；App CI 成功（run `50513960327`）；Cloudflare Pages 部署预览 `https://861bbd6b.colophonapp.pages.dev`，生产 `https://colophonapp.pages.dev`；生产 `/changelog.json` 首条为 `0.6.12`，`/mcp/colophon-mcp.mjs` 含 `0.6.12`。
- `pnpm mcp:sync-local` 安装 `~/.config/colophon-mcp/server.mjs`（678585 bytes，SHA-256 `7f7556be64580e49…`），`version: 0.6.12`、`tools: 16`，已执行 magpie library sync。
- 主题仓提交 `289da22` 推送 `origin/main`；Theme Contract CI 成功（run `50513964094`），12 套主题矩阵全通过。
- 示例站同步并部署成功：`colophon-firefly` `f636f30`（run `50513970144`）、`colophon-sphere` `306abe5`（run `50513973519`）、`colophon-constructa` `c07a863`（run `50513976484`）。
- 本地门禁：`pnpm verify` 全部通过（Core 25 文件 / 310 tests，MCP 5 文件 / 82 tests（含 fake GitHub 二进制字节保真修复与图片字节回归），Web 111 tests，strict unused、build）；`sync-kit:check` 12 目录 × 29 文件通过；`check-theme firefly/sphere/constructa --root-only` PASS；主题仓 `THEMES.md` / README 版本更新为 `0.6.12`。
- 发布物：`colophon` 与 `colophon-themes` 创建 `v0.6.12` tag 与 GitHub Release；`colophon-template` / `colophon-theme-template` 本轮无代码改动，保持 `v0.6.11` 验证版本；不移动任何历史 tag。
