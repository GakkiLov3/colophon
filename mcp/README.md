# `@colophon/mcp`

把 Colophon 的校验、单次提交、站点设置与构建状态暴露给用户自己的 AI agent（OpenCode / WorkBuddy / Cursor / Claude Code 等）的薄 stdio 层。**不自建 AI、不存用户内容、不在服务端持有 token。**

## 接入

**主入口：复制提示词。** 打开工作台概览右侧「AI 助手」，点「复制 AI 提示词」，粘给支持 shell / MCP 的 agent。提示词含站点地址与步骤：agent 下载单文件服务器、添加 stdio MCP、引导 GitHub Device Flow 登录，然后只读查看站点。提示词不含 token。

单文件地址：`https://colophonapp.pages.dev/mcp/colophon-mcp.mjs`（Web 构建生成，`web/dist/mcp/colophon-mcp.mjs`）。已安装的本地副本（例如 magpie Library 指向的 `~/.config/colophon-mcp/server.mjs`）升级时要用新版本覆盖并重连 MCP 进程，再核对版本与工具数。

**开发 / 手动兜底：**

```bash
pnpm install
pnpm --filter @colophon/mcp build   # 同时生成 dist/colophon-mcp.mjs
node mcp/dist/index.js login         # GitHub Device Flow，仅请求 public_repo
node mcp/dist/index.js --help        # login / status / logout / stdio server
```

通用 MCP 配置示例：

```json
{ "mcpServers": { "colophon": { "command": "node", "args": ["/absolute/path/to/Colophon/mcp/dist/index.js"] } } }
```

无交互环境可设 `GITHUB_TOKEN`（优先于本地登录文件）。开发：`pnpm --filter @colophon/mcp dev`。构建 `dist/index.js` 打包 core，运行时外置 SDK / `zod` / `yaml`；`dist/colophon-mcp.mjs` 自包含。

## 客户端接入（Claude Code / Codex / Cursor）

三者都通过 stdio 运行同一份 `server.mjs`。先运行 `node ~/.config/colophon-mcp/server.mjs --version` 确认版本，再在客户端里检查 `list_tools` 是否出现 18 个工具，并先调用只读的 `get_site`。

**Claude Code**

```bash
claude mcp add --transport stdio colophon -- node ~/.config/colophon-mcp/server.mjs
claude mcp list
```

在会话里输入 `/mcp` 查看连接状态；如果显示未连接，重启会话后先调用 `get_site`，需要登录时按工作台提示运行 `node ~/.config/colophon-mcp/server.mjs login`。

**Codex**

```toml
# ~/.codex/config.toml
[mcp_servers.colophon]
command = "node"
args = ["/Users/you/.config/colophon-mcp/server.mjs"]
```

也可以用 `codex mcp add colophon -- node ~/.config/colophon-mcp/server.mjs`；重启 Codex 后输入 `/mcp` 确认工具列表。

**Cursor**

在 `~/.cursor/mcp.json` 或项目 `.cursor/mcp.json` 写入：

```json
{
  "mcpServers": {
    "colophon": {
      "command": "node",
      "args": ["/Users/you/.config/colophon-mcp/server.mjs"]
    }
  }
}
```

在 Cursor 的 Settings → MCP 确认 `colophon` 为绿色并列出 18 个工具；首次使用先在终端完成 `login`。

> 配置语法以对应客户端当前版本为准；本仓库不捆绑这些客户端。若客户端暂时不能添加 MCP server 或运行命令，请回到工作台概览复制接入提示词，按提示操作，不要假装已连接。没有安装客户端的开发环境无法做真实客户端握手，发布验收时会如实记录为“静态配置检查 + 通用 MCP 协议测试”，不冒充三端实机。

## 静态工作流提示词

`mcp/prompts/` 提供 5 个可直接复制给任意 MCP 客户端的提示词（不注册为 MCP prompts、不调用模型、不绕过暂存 / 预览 / 明确确认）：

- [site-health-check.md](./prompts/site-health-check.md)：只读站点健康检查；
- [content-review.md](./prompts/content-review.md)：只读内容检查与修改建议；
- [translate-post.md](./prompts/translate-post.md)：保留结构的文章翻译；
- [content-maintenance.md](./prompts/content-maintenance.md)：标签改名 / 删除与批量维护；
- [writing-assistant.md](./prompts/writing-assistant.md)：从笔记起草并先给你看草稿。

## 工具（18 个）

| 工具 | 写 GitHub | 说明 |
|---|---|---|
| `list_templates` | 否 | 主题 id / 名称 / 说明 / 演示 / 语言 / 路由 / `supportsNotes` / 能力 / 选项摘要；不暴露主题目录 |
| `create_site` | 是，需 `confirm: true` | 先确认仓库名、主题与公开可见；创建公开仓库、写主题与 `AGENTS.md`、开启 Pages |
| `get_site` | 否 | 列站点（只含未归档、带 `.site.json` 的公开仓库）；指定站点返回资料、内容、`lang` / 逐条 `translations`、设置、主题选项 / 路由、`lastRun` 与暂存摘要；`kind` / `slug` / `kinds` 过滤；`query`（1–200 字符，不区分大小写）在所选类型中搜索标题、slug、摘要、标签、正文与译文，先过滤再分页并计入 `total`（`include_content=false` 仍搜正文但不返回正文；与 `slug` 同传要求单条命中，否则 `not_found`）；`include_content=false` 只返回元数据（含译文标题/摘要）；只显示同站 pending；指定已归档仓库返回 `repo_archived` |
| `preview_changes` | 否 | 只读确定性预览暂存：字段前后值、将写入的完整内容（译文条目另带 `locale`）、`AGENTS.md` 更新；图片只给文件名、站内路径、字节数、SHA-256，不回显 base64；与 `publish` 一致 |
| `upsert_post` | 仅暂存 | 新建 / 局部更新文章（Markdown 正文）；`lang` 主语言 + `translations: { "<locale>": { title?, description?, body? } | null }` 逐条译文（适合 AI 翻译，共享字段取主条目，`null` 删除译文）；保留未知扩展字段（如 `draft`、`pinned`）；省略 slug 自动生成 |
| `upsert_project` | 仅暂存 | 新建 / 局部更新作品：`title/description/cover/link/order/start/end`（`YYYY-MM` 或 `end:"present"`）、完整 Markdown 正文、`lang` / `translations` 逐条译文；保留扩展字段 |
| `upsert_note` | 仅暂存 | 小笺只有 `date`（真实 `YYYY-MM-DD`）与 Markdown 正文；主题需启用 notes，否则 `unsupported_capability`；`tags` / 标题 / 摘要 / 描述 / 封面会被拒绝 |
| `rename_tag` | 仅暂存 | 跨当前站点所有文章（posts）把标签 `from` 改名为 `to`；标签只属于文章（作品 / 小笺没有 core 标签）；去首尾空白后精确匹配、大小写敏感，`from`/`to` 1–30 字符且不能相同，自动去重并同步译文共享标签；无匹配为 no-op，不创建暂存；仍需 `preview_changes` → `validate` → 用户确认 → `publish(confirm=true)` |
| `delete_tag` | 仅暂存，需 `confirm: true` | 先展示受影响文章并取得用户明确确认，再传 `confirm=true` 从所有文章移除标签（同样匹配语义）；只暂存，仍需 `preview_changes` → `validate` → `publish(confirm=true)`；无匹配为 no-op |
| `upload_image` | 仅暂存 | `name`（合法扩展名）+ base64，可选 `title` / `date`；仅 png / jpg / gif / webp / avif、≤5MB、拒绝 SVG；校验真实魔数、重名 `-2/-3`、可读文件名；随 `publish` 写入 `public/uploads/` |
| `delete_content` | 仅暂存 | `kind`（post / project / note）+ `slug` + `confirm: true`；删除文章 / 作品时一并删除全部译文文件；先 `get_site` 展示目标并取得确认，再用 `preview_changes` 展示删除内容；实际删除只在 `publish(confirm: true)`；不能删整站 / 配置 / 上传 / 工作流 |
| `set_theme` | 是，需 `confirm: true` | 先展示目标主题、语言 / 能力与保留内容承诺并确认；要求无暂存改动；fresh HEAD + `expectedParentSha`；保留内容 / 小笺 / 资料 / 设置并更新 `AGENTS.md`，返回 commit 与 `get_status` 指引 |
| `update_profile` | 仅暂存 | 局部更新资料；`social` 整体替换；保留未知字段 |
| `update_options` | 仅暂存 | 局部更新语言 / 主题选项 / identity / menu 等；对象深合并、数组整体替换；`null` 清空；拒绝未知键与凭据字段 |
| `validate` | 否 | 校验站点 + 暂存；返回 `scope / slug / field / code / message / hint`，不暴露仓库路径 |
| `publish` | 是，需 `confirm: true` | 暂存改动与缺失的 `AGENTS.md` 一次 commit（带 `expectedParentSha`），触发 Actions；冲突保留暂存 |
| `get_status` | 否 | 最新或指定 commit 的 Actions 构建阶段与失败位置 |
| `discard_changes` | 否 | 放弃当前会话暂存 |

## 逐条多语言与 AI 翻译

- 文章与作品共用同一套译文模型：主条目 `<slug>.md` 可用 `lang` 声明主语言；译文写在同目录 `<slug>.<locale>.md`（`translationOf: <slug>`、`lang: <locale>`、译文 `title` / `description` 与 Markdown 正文）。主题按页面语言选择译文，没有对应译文时回退主语言内容。
- 翻译特别适合交给已接入的 AI Agent：先用 `get_site` 读取主条目，保留 Markdown 结构（标题层级、链接、图片、视频、代码、公式与媒体地址），只翻译 `title` / `description` / 正文，再调用：

```json
{
  "site": "my-site",
  "slug": "hello-world",
  "lang": "zh_CN",
  "translations": {
    "en": { "title": "Hello, world", "description": "English summary", "body": "Translated Markdown..." }
  }
}
```

- `translations` 支持一次添加多个语言；省略字段保留已有译文（新增时复制主语言），`null` 删除该语言译文；共享字段（`published`、`tags`、`cover`、`link`、`order`、`start/end`）始终来自主条目，不应在译文里维护。`preview_changes` 会逐条列出译文文件及 `locale` 和完整写入内容，仍需用户明确确认后才可 `publish(confirm: true)`。
- 校验拒绝未知语言、与主语言重复的译文、空译文标题与脱离主条目的译文；删除主条目会连同译文一起删除；历史回退 / 主题切换保留译文文件，若目标主题不支持对应语言则回退主语言显示。

## 规则与边界

- **暂存**：所有写入工具只改当前 MCP 进程内存（`discard_changes` 或重启清空）；`publish` 前必须展示预览并得到用户明确确认，`confirm: true` 必填。`publish` / `create_site` / `set_theme` / `delete_content` 缺 `confirm` 会被 SDK 以协议级 `MCP error -32602` 拒绝（不属于 Colophon 受控错误）。
- **串行**：同一 server 的读写 / 暂存 / 发布调用串行执行，不会互相覆盖 pending；冲突返回 `commit_conflict` 并保留暂存。
- **白名单**：`site.json` 只允许主题选项、隐藏内置选项、`lang`、`shareImage`、`identity.{logo,favicon,footer}`、`menu`、`features.robots`、`analytics.{id,showOnSite}`、`verification.{google,bing}`；未知键与 `key`/`token`/`secret`/`password` 等凭据字段被拒绝。`update_options` 对象深合并、数组替换。
- **写入路径**：内容目录（含受控删除）、`profile.json`、`src/data/site.json`、受控 `public/uploads/` 图片、带唯一受管标记块的 `AGENTS.md`；不改主题代码 / `.site.json` / 工作流；拒绝 `content: null` 任意删除、目录穿越、SVG、超限图片。结果不返回仓库原始路径。
- **标签模型**：Colophon core 的 `Post` 正式支持 `tags`；`Project` 没有 core 标签，`Note` 也没有标签。部分主题可自行在作品 frontmatter 读取额外字段，但不属于 core 模型，MCP 的标签工具与 `upsert_project` 不管理它。
- **历史回退不开放 MCP**，继续只在浏览器工作台。不做 `delete_site`、任意文件读写、自动发布、服务端暂存。
- **双语**：instructions / 工具描述 / hint / 登录与成功提示为英中双语；核心校验 `message` 以中文为主，agent 按用户语言解释并保留 `code` / 字段 / `hint`。
- **登录**：复用 Web 的公开 OAuth Client ID 做 Device Flow（`node <server.mjs> login` 或 `colophon-mcp login`，仅 `public_repo`，无 client secret）；token 存 `$XDG_CONFIG_HOME/colophon-mcp/auth.json`（目录 0700 / 文件 0600，`COLOPHON_MCP_AUTH_FILE` 可覆盖）；`GITHUB_TOKEN` 优先。token 不打印、不写入仓库、不出现在工具结果。
- **`AGENTS.md`**：由 core 根据 manifest 生成，用 `<!-- colophon:agents-guide:start/end -->` 标记块维护；建站、换主题 / 更新主题文件、MCP `publish` 自动补建或更新，标记外人工内容保留，标记损坏不覆盖。

## 环境变量与检查

| 变量 | 用途 |
|---|---|
| `GITHUB_TOKEN` | 逃生舱 / CI token，优先于本地登录文件 |
| `COLOPHON_CLIENT_ID` / `COLOPHON_MCP_AUTH_FILE` | 覆盖 OAuth Client ID / token 文件路径 |
| `COLOPHON_SKELETON_REPO` / `COLOPHON_THEMES_REPO` | 覆盖骨架仓 / 主题仓（默认 `GakkiLov3/colophon-template`、`GakkiLov3/colophon-themes`） |

```bash
pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build
```

测试覆盖真实 MCP 协议（内存传输 + 假 GitHub）、暂存 / 校验 / 冲突 / 并发 / 图片 / 删除 / 主题切换与 CLI / Device Flow。真实生产验收见 [docs/acceptance-0.5.md](../docs/acceptance-0.5.md)、[0.5.2](../docs/acceptance-0.5.2.md)、[0.5.3](../docs/acceptance-0.5.3.md)、[0.5.4](../docs/acceptance-0.5.4.md)、[0.5.5](../docs/acceptance-0.5.5.md)。
