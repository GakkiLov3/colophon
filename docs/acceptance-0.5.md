# 0.5 验收记录 —— Agent 契约（进行中）

> 状态：**进行中**。本页记录已完成的真实接入与仍待完成的验收，不是 0.5 最终发布结论。

## 1. 真实 OpenCode 接入（2026-12-18）

环境：OpenCode V2；目标站 `GakkiLov3/colophon-04-test`（Fuwari）。由主会话先拉起一个真实 subagent，把生产概览「AI 助手 → 复制 AI 提示词」生成的提示词交给它，之后由主会话按用户确认推进。

### 已完成步骤

1. **下载单文件服务器**：subagent 未使用仓库里的构建产物，从 `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs` 下载并保存到 `~/.config/colophon-mcp/server.mjs`（537.4 KB）。
2. **接入 OpenCode**：`opencode mcp add colophon --global -- node /Users/gyk/.config/colophon-mcp/server.mjs`，配置写入全局 `mcp.servers.colophon`；`opencode mcp list` 显示 `colophon connected`。OpenCode 热加载后当前会话直接出现 10 个 Colophon MCP 工具，不需要重开。
3. **Device Flow 登录**：首次工具调用返回 `auth_required`，运行 `node ~/.config/colophon-mcp/server.mjs login` 发起真实 GitHub Device Flow；用户在 GitHub 页面完成授权后写入 `~/.config/colophon-mcp/auth.json`（权限 0600）。`status` 返回已登录为 `@GakkiLov3`，全程未打印 token。授权过程需要 GitHub 的 sudo / passkey 二次确认，由用户完成。
4. **只读读取**：`get_site({ site: "colophon-04-test" })` 返回 Fuwari、1 篇文章、1 个作品、3 条小笺、无待发布改动，最近构建 `#49969923513` 成功。
5. **暂存与校验**：`upsert_post` 新建 `opencode-mcp-smoke-test`（标题「OpenCode MCP 真实接入验收」，日期 `2026-12-18`，标签「验收」）+ `update_options` 把 `identity.footer` 改为 `Colophon 0.5 · OpenCode 真实接入验收`；`validate` 返回 `ok: true`，0 errors / 0 warnings。确认前没有写入 GitHub。
6. **确认后发布**：预览核对后明确确认，调用 `publish({ confirm: true })`；生成 commit `9780dca`（父 `429acd9`，`colophon: agent update posts, site settings, agent guide (3 files)`），一次提交 3 个文件：
   - `src/content/posts/opencode-mcp-smoke-test.md`（新增）
   - `src/data/site.json`（只改 `identity.footer`）
   - `AGENTS.md`（仓库原本没有，自动生成 39 行带标记的 Agent 指南）
7. **构建与上线**：`get_status` 查询 GitHub Actions run `#50251632422`，`completed` / `success`，`prepare` / `render` / `deploy` 全部通过。
8. **独立复核**：`gh api` 确认 commit 的 3 个文件与提交信息；`curl` 发布站 `/posts/opencode-mcp-smoke-test/` 返回 200，包含文章标题、摘要和页脚；首页包含新页脚；Actions 状态 `completed/success`。

### 当前测试站留下的痕迹

`colophon-04-test` 保留这次验收创建的文章和页脚文本；这是测试站，不是正式内容。0.5 完整收口时可决定清除或保留。

## 2. 仍未完成

- `create_site`、`update_profile`、`discard_changes` 的真实生产走查；冲突、过期基线和多客户端（WorkBuddy / Cursor / Claude Code）走查。
- 独立对抗式审计（工具输出不泄漏路径、确认门禁、token/凭据、暂存行为、热加载后的权限边界等）。
- 0.5 最终验收结论与 `PLAN.md` 状态更新；完成后再把本页从「进行中」改为正式验收记录。
