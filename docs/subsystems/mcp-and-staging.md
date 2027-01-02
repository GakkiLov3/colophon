# 子系统契约：MCP 18 工具面与会话暂存安全边界

## 职责与边界

Colophon 不自建 AI；通过本地 stdio MCP 服务器把 `core/` 的校验与单次提交能力暴露给用户自带的 AI agent，同时保证**暂存隔离、显式确认、无原始仓库路径泄露、不越权改主题代码或工作流**。完整策略见 [mcp/AGENTS.md](../../mcp/AGENTS.md)。

## 唯一事实源与核心源码

| 模块 | 路径 | 职责 |
|---|---|---|
| 工具注册与响应格式 | [mcp/src/server.ts](../../mcp/src/server.ts) | 注册 18 个受控工具、工具注解与双语输出 |
| 会话级串行暂存 | [mcp/src/session.ts](../../mcp/src/session.ts) | 内存暂存（文章/作品/小笺/图片/删除/资料/选项）、`preview_changes`、`validate`、`publish`、`discard_changes` |
| 核心 Agent 写入口与安全边界 | [core/src/agent.ts](../../core/src/agent.ts) | `commitAgentChanges`、`deleteAgentChange`（模块内 WeakSet 凭证）、路径与内容白名单校验 |
| Device Flow 认证 | [mcp/src/auth.ts](../../mcp/src/auth.ts) / [mcp/src/config.ts](../../mcp/src/config.ts) | 复用公开 Client ID、`public_repo` scope、0700/0600 本地凭据文件、`SERVER_VERSION` |
| 单文件分发与本机同步 | [mcp/scripts/build-standalone.mjs](../../mcp/scripts/build-standalone.mjs) / [scripts/sync-mcp-local.mjs](../../scripts/sync-mcp-local.mjs) | 生成 `/mcp/colophon-mcp.mjs` 与同步本机已注册单文件并校验 SHA-256 / 18 工具数 |

## 主运行时路径

1. **读与搜索**：`get_site` 默认列出当前账号带 `.site.json` 的未归档公开仓库；指定站点后读取有效暂存视图，支持不区分大小写的 `query`（1–200 字符）搜索正文与译文，但绝不返回原始仓库路径。
2. **写与确认闭环**：所有内容修改（含 `rename_tag` / `delete_tag` 与多语言 `translations`）只进入当前会话内存暂存 → 调用 `preview_changes`（图片仅返回元信息与 SHA-256，不回显 base64）→ `validate` → 取得用户明确确认 → `publish(confirm=true)` 通过 `commitAgentChanges` 单次提交。
3. **受控破坏性操作**：`create_site`、`delete_content`、`delete_tag`、`set_theme`、`publish` 均在协议层要求 `confirm: true`；`set_theme` 在存在未发布暂存时拒绝执行。

## 关键不变量

- 工具面数量固定由 `web/test/audit-10.test.ts` 与 `scripts/sync-mcp-local.mjs` 共同守卫（当前 18 个）；修改工具面必须同步测试、文档与本机同步脚本。
- `commitAgentChanges` 仅允许内容目录、受控图片（`public/uploads/<合法名>` 且重验魔数与 ≤5 MB、拒 SVG）、带 WeakSet 凭证的受控删除、`profile.json`、`site.json` 与合法标记块 `AGENTS.md`；任何主题源码、`.site.json` 或 `.github/workflows/**` 写入一律拒绝。
- 错误对象只返回受控 `{ error: { code, message, hint?, issues? } }`，绝不泄露 token、本机路径或原始第三方响应。

## 验证命令

```bash
pnpm --filter @colophon/core test -- test/agent.test.ts test/agent-media.test.ts
pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build
```
