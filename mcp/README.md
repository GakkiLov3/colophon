# `@colophon/mcp` — Colophon Agent 契约（0.5，开发中）

薄 stdio MCP 适配层：把 `@colophon/core` 的内容校验、单次提交、站点设置和构建状态暴露给用户自己带的 AI agent（Claude Code / Cursor 等）。**不自建 AI、不存用户内容、不在服务端持有 token。**

## 给用户的入口：复制提示词

打开 Colophon 工作台 `/#/`（概览）右侧「AI 助手」，点 **复制 AI 提示词**，粘给 Workbuddy、Cursor 或 Claude Code 等支持 shell / MCP 的 agent。提示词包含当前站点地址与接入步骤：agent 自己下载单文件服务器、添加 stdio MCP、引导 GitHub Device Flow 授权，然后只读查看站点；用户不需要理解全局/项目级 MCP 配置。提示词不含 token。

公开的单文件地址是 `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs`，由 Web 构建生成（`web/dist/mcp/colophon-mcp.mjs`）。分发方式以后可以替换，prompt 生成器和按钮不需要变；手动配置 JSON 只作兜底。

## 本地构建与手动接入（开发 / 兜底）

```bash
cd /path/to/Colophon
pnpm install
pnpm --filter @colophon/mcp build   # 同时生成 dist/colophon-mcp.mjs 单文件服务器
node mcp/dist/index.js login         # GitHub Device Flow；只请求 public_repo
```

然后把 stdio server 加进 MCP 客户端（以通用 JSON 配置为例）：

```json
{
  "mcpServers": {
    "colophon": {
      "command": "node",
      "args": ["/absolute/path/to/Colophon/mcp/dist/index.js"]
    }
  }
}
```

没有交互式登录的环境（CI / 临时验证）设置 `GITHUB_TOKEN`（需要能读写用户要发布的公开仓库，通常 `public_repo`）即可，环境变量优先于本地登录文件。

CLI：

```bash
node mcp/dist/index.js --help
node mcp/dist/index.js login     # 浏览器打开 GitHub 并输入一次性代码
node mcp/dist/index.js status    # 显示登录账号与来源，不打印 token
node mcp/dist/index.js logout    # 删除本地登录文件
node mcp/dist/index.js           # 在 stdio 启动 MCP server（stdout 只走 JSON-RPC）
```

开发时可用 `pnpm --filter @colophon/mcp dev`（`tsx src/index.ts`）。构建产物 `dist/index.js` 打包了 `@colophon/core` 的源码；运行时只外置 SDK、`zod` 和 `yaml`。`dist/colophon-mcp.mjs` 是完全自包含的单文件版本，给用户的 agent 下载运行；`web` 的 `dev` / `build` 会先把它写到 `public/mcp/colophon-mcp.mjs`（git 忽略）。

## 工具面

| 工具 | 是否写 GitHub | 说明 |
|---|---|---|
| `list_templates` | 否 | 读取主题清单（id、名称、说明、演示地址）；不暴露主题目录路径 |
| `create_site` | 是（立即） | 必须传 `confirm: true`；用选定主题创建公开仓库、写入主题与 `AGENTS.md`、开启 Pages；只在向用户确认仓库名、主题和公开可见后调用 |
| `get_site` | 否 | 不带 `site` 时列出站点；带 `site` 时返回资料、文章、作品、小笺、设置、主题可选选项/路由与暂存摘要；`include_content=false` 只看元数据 |
| `upsert_post` | **否，仅暂存** | 新建/更新文章；省略 `slug` 自动生成；已有 slug 只改传入字段；日期/标签/封面先过 core 校验 |
| `update_profile` | **否，仅暂存** | 局部更新个人资料；`social` 传入时整体替换 |
| `update_options` | **否，仅暂存** | 局部补丁更新语言、主题选项、identity、menu 等；`identity:null` / `menu:null` 清空 |
| `validate` | 否 | 校验当前站点 + 暂存改动；返回 `scope / slug / field / code / message / hint` 结构化问题，不暴露仓库文件路径 |
| `publish` | 是 | 必须传 `confirm: true`；把暂存改动与缺失的 `AGENTS.md` 指南写成一个 commit（带 `expectedParentSha`），触发 Actions；只在用户明确确认后调用 |
| `get_status` | 否 | 查看最新或指定 commit 的 Actions 构建阶段（准备 / 渲染 / 上线）与失败位置 |
| `discard_changes` | 否 | 放弃当前 MCP 会话的暂存改动 |

### 暂存与确认

- `upsert_post` / `update_profile` / `update_options` **不会**写 GitHub；改动只存在当前 MCP server 进程内存里（`discard_changes` 或重启后清空）。草稿不持久化，避免在用户仓库里留下未发布内容。
- `publish` 前必须把改动摘要与正文预览展示给用户，并得到明确同意；`confirm` 是必填的 `true`。若仓库在暂存后有新提交，publish 返回 `commit_conflict` 并保留暂存，由用户决定丢弃重来。
- MCP 的 instructions、工具描述、错误 hint 与登录错误为**英文 + 中文双语**，英文用户可以让 agent 全程用英文交互；核心校验 `message` 仍以中文为主，agent 应用用户语言解释（保留 `code` / 字段 / `hint`）。
- 写路径只允许内容目录、个人资料、`src/data/site.json` 和带 Colophon 标记的 `AGENTS.md`；不能改主题代码、`.site.json` 或工作流，也不支持删除内容。
- 工具结果不返回仓库原始文件路径（校验问题转换成 `scope`/`slug`/`field`）；错误只输出受控的 `{error:{code,message,hint,issues?}}`。

## 登录与安全

- 复用 Web 端同一个 GitHub OAuth App 的公开 Client ID（`Ov23liRpc1itUcXFLL4M`）；Device Flow 不需要 client secret。OAuth App 需启用 Device Flow。
- 登录成功后 token 写入 `$XDG_CONFIG_HOME/colophon-mcp/auth.json`（默认 `~/.config/colophon-mcp/auth.json`），目录权限 0700、文件权限 0600；可用 `COLOPHON_MCP_AUTH_FILE` 覆盖路径。
- 优先级：`GITHUB_TOKEN` 环境变量 > 本地登录文件。token 只发给 `api.github.com` / GitHub OAuth 端点；不打印、不写入仓库、不出现在 MCP 工具结果里。
- `create_site` 会创建**公开**仓库（免费 GitHub Pages 前提）并开启 Pages，`confirm: true` 是必填参数；工具说明与 MCP instructions 要求先向用户确认仓库名、主题和公开可见。`publish` 同样必须 `confirm: true`。

## `AGENTS.md` 契约

用户仓库根目录的 `AGENTS.md` 由 core 根据当前主题 manifest 生成（内容目录、字段、日期/slug/链接规则、如何通过 MCP 暂存与发布、常见报错），用标记块维护：

```markdown
<!-- colophon:agents-guide:start -->
...
<!-- colophon:agents-guide:end -->
```

- `create_site`、换主题/更新主题文件、以及 MCP `publish` 时自动补建或更新标记块；标记外的人工内容原样保留。
- 标记不完整或重复时不猜测、不覆盖（原样保留）。`mcp` 不暴露任意文件写入工具。
- 生成的指南会根据 manifest 说明：小笺无 tags；没有 notes 能力的主题不写小笺路径。

## 环境变量

| 变量 | 用途 |
|---|---|
| `GITHUB_TOKEN` | 逃生舱 / CI token，优先于本地登录文件 |
| `COLOPHON_CLIENT_ID` | 覆盖 OAuth App Client ID |
| `COLOPHON_MCP_AUTH_FILE` | 覆盖本地 token 文件路径 |
| `COLOPHON_SKELETON_REPO` | 覆盖建站骨架仓（默认 `GakkiLov3/colophon-template`） |
| `COLOPHON_THEMES_REPO` | 覆盖主题仓（默认 `GakkiLov3/colophon-themes`） |

## 本地检查

```bash
pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build
```

测试用内存传输走真实 MCP 协议（`test/server.test.ts`），并用本地假 GitHub 验证读取、暂存、校验、冲突、单次提交、`AGENTS.md` 更新与构建状态；Device Flow/CLI 在 `test/auth.test.ts` 用假 OAuth 响应覆盖。真实生产 dogfood 与独立对抗式验收记录将在 0.5 收口时写入 `docs/acceptance-0.5.md`。
