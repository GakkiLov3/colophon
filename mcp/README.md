# `@colophon/mcp` — Colophon Agent 契约（0.5.3）

薄 stdio MCP 适配层：把 `@colophon/core` 的内容校验、单次提交、站点设置和构建状态暴露给用户自己带的 AI agent（OpenCode / WorkBuddy / Cursor / Claude Code 等）。**不自建 AI、不存用户内容、不在服务端持有 token。**

## 给用户的入口：复制提示词

打开 Colophon 工作台 `/#/`（概览）右侧「AI 助手」，点 **复制 AI 提示词**，粘给 Workbuddy、Cursor 或 Claude Code 等支持 shell / MCP 的 agent。提示词包含当前站点地址与接入步骤：agent 自己下载单文件服务器、添加 stdio MCP、引导 GitHub Device Flow 授权，然后只读查看站点；用户不需要理解全局/项目级 MCP 配置。提示词不含 token。

公开的单文件地址是 `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs`，由 Web 构建生成（`web/dist/mcp/colophon-mcp.mjs`）。分发方式以后可以替换，prompt 生成器和按钮不需要变；手动配置 JSON 只作兜底。已安装过的单文件客户端（例如 magpie Library 的 `colophon` 指向 `~/.config/colophon-mcp/server.mjs`）升级时要用新版本覆盖该文件并重启/重连 MCP 进程，再核对版本与工具数；只更新构建而保留旧本地副本会让客户端继续运行旧工具。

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
| `list_templates` | 否 | 读取主题清单（id、名称、说明、演示地址、语言、路由、`supportsNotes`、能力目录、选项摘要）；不暴露主题目录路径 |
| `create_site` | 是（立即） | 必须传 `confirm: true`；用选定主题创建公开仓库、写入主题与 `AGENTS.md`、开启 Pages；只在向用户确认仓库名、主题和公开可见后调用 |
| `get_site` | 否 | 不带 `site` 时列出站点；带 `site` 时返回资料、文章、作品、小笺、设置、主题可选选项/路由、最近构建摘要 `lastRun` 与暂存摘要；`include_content=false` 只看元数据；`kinds` 过滤内容类型，`kind` + `slug` 只读单条，`total` 为匹配总数；只返回当前站点的暂存摘要 |
| `preview_changes` | 否 | 只读确定性预览当前暂存：逐项 kind/action/slug/title/date、字段前后值、将写入的完整正文/设置内容与 `AGENTS.md` 指南更新；结果与实际 `publish` 写入一致，不含仓库原始路径、不写 GitHub |
| `upsert_post` | **否，仅暂存** | 新建/更新文章；省略 `slug` 自动生成；已有 slug 只改传入字段，并保留 `draft` / `pinned` / 自定义 frontmatter 扩展字段；日期/标签/封面先过 core 校验 |
| `upsert_project` | **否，仅暂存** | 新建/更新作品；支持 `slug/title/description/cover/link/order/start/end`（`YYYY-MM` 或 `end:"present"`，空串清除时间段）；省略 slug 自动生成；保留正文、未传字段与扩展字段；复用 Core 项目校验 |
| `upsert_note` | **否，仅暂存** | 新建/更新小笺，只有 `date`（真实 `YYYY-MM-DD`）与 Markdown 正文；主题需启用 notes 能力，否则 `unsupported_capability`；传 `tags` / 标题 / 摘要 / 描述 / 封面会被拒绝；省略 slug 用 Core 规则生成 |
| `upload_image` | **否，仅暂存** | 传入带合法扩展名的 `name` + base64 图片数据（可选 `title` / `date`，`date` 非空且为真实 `YYYY-MM-DD`）：只支持 png / jpg / gif / webp / avif、二进制 ≤5MB、拒绝 SVG；Core 校验扩展名、真实魔数与重名自动 `-2/-3`，连续点号标题转为连字符；返回可读文件名、`/uploads/...` 站内路径、字节数与 SHA-256，不返回 base64；最终随同一次 `publish` 写入 `public/uploads/` |
| `delete_content` | **否，仅暂存** | 用 `get_site` 展示目标并取得用户明确确认后，传 `confirm: true` 暂存删除一篇文章/作品/小笺；再用 `preview_changes` 展示将删除的字段/内容，真正删除只在 `publish(confirm: true)`；不能删整站、配置、主题源码、工作流或上传图片；Git 历史仍保留旧内容，历史回退仍只在浏览器工作台 |
| `set_theme` | 是（立即） | 切换站点主题，必须传 `theme`（来自 `list_templates`）与 `confirm: true`；先向用户展示目标主题名称、语言/能力与保留内容的承诺并取得明确确认。要求当前 MCP 会话无暂存改动；使用 fresh HEAD / `expectedParentSha`，冲突不覆盖；保留文章/作品/小笺/资料/站点设置/about/uploads，更新受管 `AGENTS.md` 并返回 commit 详情；不编辑主题源码或工作流 |
| `update_profile` | **否，仅暂存** | 局部更新个人资料；`social` 传入时整体替换；保留 `profile.json` 的未声明扩展字段 |
| `update_options` | **否，仅暂存** | 局部补丁更新语言、主题选项、identity、menu 等；普通对象深合并（局部 identity 更新保留 logo/favicon 等兄弟键），数组整体替换；`identity:null` / `menu:null` 清空；未知键与 key/token/secret 类字段会被拒绝 |
| `validate` | 否 | 校验当前站点 + 暂存改动（含 `site.json` 白名单与敏感字段）；返回 `scope / slug / field / code / message / hint` 结构化问题，不暴露仓库文件路径 |
| `publish` | 是 | 必须传 `confirm: true`；把暂存改动与缺失的 `AGENTS.md` 指南写成一个 commit（带 `expectedParentSha`），触发 Actions；只在用户明确确认后调用 |
| `get_status` | 否 | 查看最新或指定 commit 的 Actions 构建阶段（准备 / 渲染 / 上线）与失败位置 |
| `discard_changes` | 否 | 放弃当前 MCP 会话的暂存改动 |

### 规划之外的边界

当前发布的 MCP 有上表的 16 个工具；0.5.3 规划的能力已全部提供：

- **主题**：`set_theme`（需独立确认；保留内容、资料、小笺与设置；无 pending、fresh HEAD / `expectedParentSha`）。
- **明确不开放 / 不做**：历史回退（`rollback` / `rollbackTo`）暂不开放 MCP，继续只在浏览器工作台；不做 `delete_site`、任意文件读写、直接改 `.site.json` / 工作流 / 主题源码、通过 MCP 写入 token 或统计 key、自动发布、服务端暂存。

### 暂存与确认

- `upsert_post` / `upsert_project` / `upsert_note` / `upload_image` / `delete_content` / `update_profile` / `update_options` **不会**写 GitHub；改动只存在当前 MCP server 进程内存里（`discard_changes` 或重启后清空）。草稿与图片 base64 不持久化，避免在用户仓库里留下未发布内容；`preview_changes` 只读展示字段前后值、将写入的完整文本内容与图片的文件名、计划站内路径、字节数、SHA-256（不返回 base64），图片本身的字节随 `publish` 提交；删除未发布的暂存新建只会撤销草稿，不生成远端删除。
- `set_theme` 与 `publish` / `create_site` 同级：真实外部写、必须单独确认；要求当前没有暂存改动，不能绕过暂存门禁。成功后不产生 pending，`discard_changes` 不会撤销已提交的主题切换；仓库在切换前有新提交时返回 `commit_conflict`，保留远端与用户内容。
- `publish` 前必须把改动摘要与正文预览展示给用户，并得到明确同意；`confirm` 是必填的 `true`。若仓库在暂存后有新提交，publish 返回 `commit_conflict` 并保留暂存，由用户决定丢弃重来。
- 同一 MCP server 的读写/暂存/发布调用**串行执行**，并发工具调用不会互相覆盖 pending 或丢掉其中一次修改；待发布草稿仍只在进程内存里。
- MCP 的 instructions、工具描述、错误 hint、登录错误与成功响应的 `next` / `message` 为**英文 + 中文双语**，英文用户可以让 agent 全程用英文交互；核心校验 `message` 仍以中文为主，agent 应用用户语言解释（保留 `code` / 字段 / `hint`）。
- Colophon 自己返回的错误是受控的 `{error:{code,message,hint?,issues?}}`；MCP SDK 在进入工具前做的 schema 校验（例如缺少必填 `confirm: true`）会以协议级 `MCP error -32602` 返回，不包含 token 或文件路径。
- 写路径只允许内容目录（含受控删除文章/作品/小笺）、个人资料、`src/data/site.json`、`public/uploads/` 下通过魔数校验的受控图片（含合法 base64 编码）和带 Colophon 标记的 `AGENTS.md`；不能改主题代码、`.site.json` 或工作流，拒绝任意 `content: null` 删除、目录穿越、SVG 或超过 5MB 的图片。`AGENTS.md` 只能包含与当前 manifest 的 `renderAgentsGuide` 完全一致的唯一受管块，标记外人工内容可保留。
- 工具结果不返回仓库原始文件路径（校验问题转换成 `scope`/`slug`/`field`）。
- `site.json` 只允许当前 manifest 声明的主题选项、已知内置主题的隐藏选项、`lang`、`shareImage`、`identity.{logo,favicon,footer}`、`menu[{label,href}]`、`features.robots`、`analytics.{id,showOnSite}`、`verification.{google,bing}`；任意层未知键或 `key`/`token`/`secret`/`password` 等凭据字段会被 `validate` / `publish` 拒绝，凭据绝不写入公开仓库。

## 登录与安全

- 复用 Web 端同一个 GitHub OAuth App 的公开 Client ID（`Ov23liRpc1itUcXFLL4M`）；Device Flow 不需要 client secret。OAuth App 需启用 Device Flow。
- 登录成功后 token 写入 `$XDG_CONFIG_HOME/colophon-mcp/auth.json`（单文件安装默认 `~/.config/colophon-mcp/auth.json`），目录权限收紧到 0700、文件权限 0600；可用 `COLOPHON_MCP_AUTH_FILE` 覆盖路径。单文件服务器用 `node ~/.config/colophon-mcp/server.mjs login`（等价于 `colophon-mcp login`）。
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

测试用内存传输走真实 MCP 协议（`test/server.test.ts`），并用本地假 GitHub 验证读取、暂存、选项白名单/深合并、扩展字段保留、并发暂存、冲突、单次提交、图片校验与删除确认、主题切换与内容保留、`AGENTS.md` 更新与构建状态；Device Flow/CLI 在 `test/auth.test.ts` 用假 OAuth 响应覆盖。0.5 / 0.5.1 的真实生产走查、英文交互、冲突与独立对抗式复审记录见 [`docs/acceptance-0.5.md`](../docs/acceptance-0.5.md)；0.5.2 Low 残余清零与复审见 [`docs/acceptance-0.5.2.md`](../docs/acceptance-0.5.2.md)；0.5.3 Phase A/B/C 扩展与双渠道验收见 [`docs/acceptance-0.5.3.md`](../docs/acceptance-0.5.3.md)。
