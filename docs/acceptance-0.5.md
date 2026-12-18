# 0.5 / 0.5.1 验收记录 —— Agent 契约、MCP 与双渠道

> 状态：**已交付 0.5.1**（2026-12-18）。本页覆盖 0.5 Agent 契约与 0.5.1 的确认门禁、双语文本层、安全校验、真实客户端与双渠道验收。
> 记录里的哈希、Actions run 与测试站内容是当时的快照；当前规则以 [AGENTS.md](../AGENTS.md) 与 [PLAN.md](../PLAN.md) 为准。

## 1. 交付范围

| 层 | 交付 |
|---|---|
| Core | `agent-prompt.ts` 生成中 / 英文可复制接入提示词；`agents-guide.ts` 按 manifest 生成 `AGENTS.md` 受管标记块并保留人工内容；`agent.ts` 提供 `validateSiteState` / `commitAgentChanges` 受控提交；`options.ts` 对 `site.json` 做白名单校验、未知键与凭据字段拒绝、嵌套对象深合并；文章 / 作品 / 资料解析保留未声明的扩展字段 |
| MCP | `@colophon/mcp` **0.5.1**，10 个工具：`list_templates`、`create_site`、`get_site`、`upsert_post`、`update_profile`、`update_options`、`validate`、`publish`、`get_status`、`discard_changes`。内容修改只在会话内存暂存；`publish` 与 `create_site` 都要 `confirm: true`；同一会话的读写与暂存调用串行执行；`get_site` 返回最近构建 `lastRun` 且只显示本站暂存；MCP instructions / 描述 / hint / 登录错误与成功响应 `next` 为英中双语 |
| Web | 概览「AI agent」卡片：按界面语言生成带站点地址与 `confirm=true` 授权步骤的提示词，一键复制；剪贴板被拦截失败时弹只读 textarea 手动复制，关闭后焦点回到触发按钮；英文与 390px 窄屏无横向溢出；`APP_VERSION = 0.5.1`，更新日志同步 |
| 分发 | Web 构建生成单文件 stdio MCP `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs`（**564,797 B**，SHA-256 `98c51e2d3c5518e9c31ab893484d58e245f0604e2de2e77f825cc4504c6bdb12`），用户不需要 clone 仓库或安装依赖，也没有新增后端 |
| CI | `.github/workflows/ci.yml` 覆盖 Core / Web / MCP 的 typecheck、test、build |

## 2. 真实 OpenCode 端到端基线（0.5，2026-12-18）

主会话把生产概览复制的提示词交给真实 OpenCode subagent（`ses_d77e3072dffeU8o6KSyHshYlm3`），未使用仓库内构建产物，也没有手改配置：

1. subagent 从生产 `/mcp/colophon-mcp.mjs` 下载到 `~/.config/colophon-mcp/server.mjs`，执行 `opencode mcp add colophon --global -- node ~/.config/colophon-mcp/server.mjs`；`opencode mcp list` 显示 `colophon connected`，当前会话热加载出 10 个工具。
2. 首次工具调用返回 `auth_required`；`node ~/.config/colophon-mcp/server.mjs login` 发起 Device Flow，用户在 GitHub 页面完成授权后写入 `~/.config/colophon-mcp/auth.json`（0600）。sudo / passkey 二次确认由用户完成；日志未打印 token。
3. `get_site({ site: "colophon-04-test" })` 只读成功：Fuwari、1 文章、1 作品、3 小笺、无待发布改动、最近构建 `#49969923513` 成功。
4. `upsert_post`（`opencode-mcp-smoke-test`）+ `update_options`（只改 `identity.footer`）→ `validate` `ok:true`、0 errors / 0 warnings；预览确认后 `publish({ confirm: true })`：
   - commit `9780dca41a16051c629c386f2b466042e8beb54c`（父 `429acd9`），信息 `colophon: agent update posts, site settings, agent guide (3 files)`；
   - 同时新增 `AGENTS.md`（39 行，受管标记块）、文章与 `site.json` 更新；
   - Actions run `50251632422` `completed/success`，`prepare` / `render` / `deploy` 全部通过；
   - 线上 `/posts/opencode-mcp-smoke-test/` 200，包含标题、摘要和页脚；首页也包含新页脚。证据保存在当时的 OpenCode 会话与 `/tmp/colophon-05*` 截图；本页以 GitHub commit / Actions / 生产 URL 为可复核锚点。

## 3. 0.5.1 真实生产 MCP 验收（2026-12-18）

所有直接探针都用 SDK stdio Client 启动生产下载的 0.5.1 单文件服务器，移除 `GITHUB_TOKEN` 走真实 Device Flow 登录文件；输出与证据 JSON 不含 token，原始 `auth.json` 未写进仓库。

| 路径 | 结果与锚点 |
|---|---|
| 只读与模板 | `list_templates` 返回 `fuwari`、`sphere`、`cactus`（不含内部目录）；`get_site({})` 列出真实站点；`get_site({ site: "colophon-04-test", include_content: false })` 返回 Fuwari、语言 / 选项、`lastRun` = run `50257231934`（`completed/success`）、`pending: []`，不暴露原始文件路径 |
| 设站点失败 → 不留暂存 | `upsert_post` 传空标题 + `published: "2026-02-30"` → `invalid_input`，结构化 issue `title_required` / `date_invalid`，无 `src/content`、`.md` 或 token；随后 `validate` 仍 `ok:true`、`pending: []` |
| 取消暂存不落盘 | 暂存 `discard-probe-051`，`validate` 显示 1 个待创建文件；`discard_changes` 返回 `discarded:true`、1 个摘要；随后 pending 清空、远端 HEAD 仍是 `9780dca…`、远端没有该文章 |
| 冲突保留暂存、不覆盖 | 暂存 `conflict-probe-051` 后，远端正常新提交 `8b11869…` 增加 `conflict-probe.txt`。`publish({ confirm: true })` 返回 `commit_conflict`（“仓库刚才有新提交，这次 Agent 改动没有提交…”），`validate` 同样冲突；`get_site` 显示 `pendingStale:true`；`discard_changes` 清掉 1 个待创建项。远端提交保留、暂存文章不在仓库，错误文本不含 `src/content` / `.md`（`/tmp/colophon-051/conflict-out.json`） |
| 资料真实发布 | `update_profile` 暂存 tagline `Colophon 0.5.1 · MCP 真实资料更新验收`，校验通过、确认后 `publish` 生成 commit `42fd9571dcc8515a4cef226082ce2dc178a21a51`（父 `8b11869…`，`colophon: agent update profile (1 file)`）；Actions run `50255951376` 成功，线上首页标题含新 tagline（`/tmp/colophon-051/profile-publish-out.json`） |
| 真实建站 | `create_site({ theme: "fuwari", repo: "colophon-051-test", description: "Colophon 0.5.1 MCP 真实建站验收站", confirm: true })` 成功：公开仓库、开启 Pages、初始文章 / 作品 / 小笺与带标记 `AGENTS.md`；commit `29bb81520717fe3087b47652a5e457d41af99988`，run `50256454587` 成功，`https://gakkilov3.github.io/colophon-051-test/` 返回 200（`/tmp/colophon-051/create-site-out.json`） |
| 确认门禁（负向） | 不传 `confirm` 调 `publish` 或 `create_site` 被 MCP SDK 输入 schema 在进入工具前拒绝：`MCP error -32602: Input validation error: … Invalid literal value, expected true at confirm`；不产生任何 GitHub 写请求。Colophon 自己返回的校验错误是受控 `{error:{code,message,hint?,issues?}}` |
| 硬安全加固后生产回查 | 生产单文件与本地构建 SHA-256 一致；`get_site` 返回 `lastRun`；`update_options` 传入 `analytics.key` 与未知键 `totallyUnknown` 被拒绝：`secret_field`（`analytics.key`）与 `option_unknown`（`totallyUnknown`），未产生暂存；`identity.footer` 局部 patch 只暂存 1 个站点设置摘要，`identity` 其余字段保留，随后 `discard_changes` 清空且远端 HEAD 不变（`/tmp/colophon-051/post-hardening-out.json`） |
| 六个真实站点设置兼容 | 用 Core 新 `validateOptions` + `validateIdentityAndMenu` 检查 `colophon-demo`、`colophon-cactus`、`colophon-sphere`、`colophon-04-test`、`colophon-051-test`、`colophon-theme-template` 的线上 `site.json`，全部 0 issue |

### 英文交互验收（真实英文 subagent）

使用英文界面提示词（2,194 字符）启动独立英文交互 subagent（`ses_d77be01baffebt377Rpj73T6Mc`）：

1. 先只读报告站点现状；不传必填字段的发布尝试被 `invalid_input` 拒绝，日期 `2026-02-30` 返回 `date_invalid`，故没有暂存。
2. 通过 `upsert_post`（`english-mcp-acceptance-051`）和 `update_profile`（tagline `Colophon 0.5.1 · Managed in English via MCP`）暂存，`validate` 0 errors / 0 warnings，展示预览并取得明确确认后 `publish({ confirm: true })`。
3. 提交 `14d68bfb30e25d5cbbce3f26bf3b4cf35ae49785`（父 `42fd957…`），Actions run `50257231934` `completed/success`，暂存清空；无 token / 原始路径泄露。英文模型全程用英文交互与汇报，工具 instructions / 描述 / hint 为双语，Core 校验详情的原始 `message` 仍为中文并由 agent 用用户语言解释。

## 4. 工作台「AI agent」入口与生产浏览器验收

真实生产 `https://colophonapp.pages.dev/app/`，用本机 Ego Browser 完成（`/tmp/colophon-051/browser-ui-out.json`、截图 `/tmp/colophon-051/prod-b051-narrow-fixed.png`）：

- 英文界面（`html lang=en`）概览侧栏卡片文案：`AI agent` / `Copy a prompt and paste it into Workbuddy, Cursor, or Claude Code. The agent connects through Colophon MCP to maintain this site. No manual configuration.`；按钮 `Copy AI prompt`。
- 模拟剪贴板 `writeText` 拒绝且旧 `execCommand("copy")` 返回 false：点击按钮打开 `role=dialog` 的手动复制框，textarea 含 **2,193** 字符提示词，含 `colophon-04-test` 站点地址、仓库与 `confirm=true`，不含 token 形态字符串；Escape 关闭后 `document.activeElement` 回到触发按钮（`activeIsAgentButton: true`）。
- 收起更新弹窗后以 390×844 移动视口测英文工作台：`innerWidth=390`、`documentElement.scrollWidth=390`，卡片按钮 304×40 可见，topbar 所有可见项最右 378px，无横向溢出；对应截图。
- 中文界面：切到中文后 `html lang=zh-CN`，卡片为「AI 助手」与「复制 AI 提示词」；外观从日间切到夜间后 `data-theme=dark`，页面底色 `rgb(21, 26, 23)`（日间 `rgb(243, 239, 230)`）。320 / 360 / 390px 三档移动视口 `scrollWidth === innerWidth`，topbar 无溢出；证据 `/tmp/colophon-051/browser-ui-zh-dark-out.json` 与 `/tmp/colophon-051/prod-b051-dark-zh.png`。

### WorkBuddy 真实验收（优先客户端）

WorkBuddy 5.13.1 / 5.13.2（`com.tencent.workbuddy.mac`）通过 CUA Driver 在真实桌面操作，未手改其 MCP 配置后粘贴生产复制的提示词：

1. 新会话把中文提示词传给 WorkBuddy；它检查到会话 **没有原生 Colophon 工具**，随后自己下载了 `~/.config/colophon-mcp/server.mjs`（564,797 B，版本 0.5.1）并在 `~/.workbuddy/mcp.json` 写入 `mcpServers.colophon = {command:"node", args:[路径]}`；没有向用户索要 token，也没有读取/打印 token。
2. 由于该会话没有自动出现原生工具，WorkBuddy 自己写了一个临时 stdio 客户端脚本并调用 MCP，成功列出 10 个工具，读取到真实站点状态：Fuwari（支持 notes、四种语言）、3 篇文章（包含 `english-mcp-acceptance-051`、`opencode-mcp-smoke-test`、`hello-world`）、1 个作品、3 条小笺、主题选项与最近构建 `#50257231934` 成功、`pending: []`、只读未修改任何内容。
3. 退出并重开应用（升级到 5.13.2）后新建任务再次粘贴同一提示词；WorkBuddy 读取到配置中的 `colophon` 条目，但在新会话仍报告**没有暴露原生工具**，继续通过本机 stdio 客户端调用；截图证据 `/tmp/colophon-051/workbuddy-second.png`。WorkBuddy 自身日志记录了对 `mcp__colophon__get_site` / `upsert_post` / `update_options` 的 ToolSearch，但 `exactMatches` 为空，`~/.workbuddy/mcp-tool-list.json` 也没有 colophon 条目；说明客户端没有把运行后写入的这份 `mcp.json` 服务器加入可用工具表（未由我们手改审批）。**结论：WorkBuddy 可自行完成配置文件落地与真实 MCP stdio 读取，本机版本未把运行时新增的 MCP 暴露为 Agent 原生工具；这是 WorkBuddy 客户端的限制，不是 Colophon 服务器 / Device Flow 失败。**该客户端不满足“原生工具直接出现”的理想路径，按 AGENTS §5.1 不把它记作原生工具验收通过，另以 OpenCode 原生工具 + 英文 subagent 作为通过证据。临时脚本仅用于回退读取，用户安装的长期配置仍是标准 `mcp.json` + 单文件服务器。
4. 因此 WorkBuddy 的真实写入 / 菜单修改没有在本版另行操作；其读取到的状态与 OpenCode / 英文 subagent 写入后的结果一致，未把任何读取行为当作写入验收。

## 5. 独立对抗式审计

### 首轮（FAIL，已修复）

- 报告：`/tmp/colophon-audit/audit-051.md`，审计对象 `dd0cb8c`；独立只读 subagent 返回 **FAIL**。
- 主要发现及处置：
  - **F1（High）**：`validateOptions` / `validateSiteState` 忽略未知站点键与 `site.json` 里的 `analytics.key` 等字段，`update_options` → `validate` → `publish` 可把凭据写进公开仓库。修复：站点设置白名单 + 任意层未知键 / 凭据字段拒绝；`validate` / `publish` 校验；Core 与 MCP 回归测试 + 生产真实拒绝探针。
  - **F2（Medium）**：`update_options` 嵌套对象替换会丢 `identity.logo/favicon` 或兄弟主题选项。修复：普通对象深合并、数组整体替换、null/空串清空；生产暂存 / 丢弃与单元测试覆盖。
  - **F3（Medium）**：MCP 更新文章 / 资料丢未声明字段（如 `draft:true`、自定义 frontmatter/profile 键）。修复：Core 解析 / 序列化保留 `extra` 并透传；测试验证 `draft`、`customField`、`customKey` 保留。
  - **F4–F12（Low）**：`get_site` 缺 `lastRun`；单文件 auth 提示缺少 `node <server.mjs> login`；跨站 pending 摘要串到其他站点；并发暂存竞争；`commitAgentChanges` 只查标记子串不检完整；auth 目录权限可能保持 0755；成功文案偏中文；剪贴板 fallback 丢触发焦点；README 错误契约与 SDK 实际 `-32602` 不一致。均修复并有对应单元测试 / 生产浏览器或 MCP 回查。
  - **F13（Medium，收口一致性）**：`AGENTS.md §5.1`、`PLAN.md`（原 §3.2 / §6）、`mcp/README.md`、验收记录与版本说明对“双渠道”的表述不一致。修复：§5.1 明确自有站点按可达渠道轮换、MCP 覆盖边界、新功能双渠道与两类显式单渠道语义例外；本页矩阵逐项列证据与例外；PLAN / README / 文档索引同步到 0.5.1。

### 修复后独立复审（PASS）

- 报告：`/tmp/colophon-audit/audit-051-rereview.md`；独立只读审计对象为提交 `0ab28a765dac91cb37730e582c92e4bd3a1eb038`；全程未写仓库、未改生产仓库、未打印 token。
- **裁决：PASS（0 个阻断项）**。首轮 F1–F13 全部关闭：任意层未知键 / `analytics.key` / 嵌套 `secret` / `menu[0].token` 被统一校验拒绝；普通对象深合并保留 `identity.logo/favicon`、`features.katex/robots`、`banner.position` 与 `false` / `0` / `""`；文章与 profile 未声明字段往返保留并由 MCP 透传；`lastRun`、跨站暂存隔离、目录 `0755→0700` / 文件 `0600`、受管 `AGENTS.md` 精确校验、错误契约、双语工具层、剪贴板 fallback 焦点与文档双渠道矩阵均复核通过。
- 复审还独立核对了 `colophon-051-test` 的 Actions `50256454587` 与线上 HTML、`colophon-04-test` 的 `50257231934` / `50255951376` 提交链，以及 App CI：`bb0c998` 的 run `50259906642` 与 `0ab28a7` 的 run `50265241854` 均 `completed/success`。

## 6. 本地门禁

| 包 / 检查 | 结果 |
|---|---|
| `pnpm --filter @colophon/core typecheck && test` | **19 files / 246 tests passed** |
| `pnpm --filter @colophon/mcp typecheck && test` | **3 files / 35 tests passed** |
| `pnpm --filter @colophon/web typecheck && test` | **78 tests passed** |
| `pnpm --filter @colophon/web build` | 成功（含生成 standalone MCP） |
| `cd web && npx tsc --noEmit --noUnusedLocals --noUnusedParameters` | 通过（strict unused） |
| `copy-lint.mjs web/dist/index.html --kind software` | **0 FAIL / 2 既有 WARN** |
| 主题仓 `sync:kit:check`、`check-theme.mjs all` | 本版未改主题；2026-12-17 主题 0.4.7 收口门禁已通过 |
| App CI | `bb0c998` → run `50259906642` `completed/success`；文档收口 `0ab28a7` → run `50265241854` `completed/success` |

## 7. 双渠道验收矩阵（按 AGENTS §5.1）

| 功能 / 改动 | 真实生产浏览器渠道 | Colophon MCP 渠道 | 例外或说明 |
|---|---|---|---|
| 工作台复制 AI 提示词 / 中英文入口 / 剪贴板失败弹窗 | Ego Browser 实测生产英文 / 中文界面与明暗切换：fallback `role=dialog`、英文提示词 2,193 字符含站点 / `confirm=true`、Escape 后焦点回按钮；320 / 360 / 390px 无溢出 | `buildAgentConnectPrompt` 中英文单测；真实单文件 MCP SDK 握手读取 instructions；英文 subagent 实际使用英文提示词 | 纯浏览器呈现：浏览器侧测 UI，MCP 侧测同一提示词文本与版本；无对应 MCP 协议变化 |
| 从提示词自行接入客户端并登录 | WorkBuddy 真实桌面：自己下载服务器、写 `mcp.json`、用 stdio 调用读取；客户端限制见 §4 | OpenCode 原生热加载 10 工具；Device Flow 真实登录写入 0600 文件；英文 subagent 全程英文运行 | WorkBuddy 原生工具未加载已如实记录；不以读取替代写入 |
| Claude Code / Cursor 适配结论 | 本机未安装这两个客户端，未做真实客户端操作；不伪称已验收 | 标准 stdio MCP 配置与单文件服务器可被任何支持 stdio MCP 的客户端使用；`mcp/README.md` 给出兜底 JSON；提示词要求客户端不能自动添加 MCP 时如实指引，不假装连上 | 这两个客户端不在本次实机通过证据内；客户端不能自动接入时走 AGENTS §5.1 的回退指引，后续可用同样提示词补测 |
| 暂存 → 校验 → 预览确认 → 发布文章 / 资料 | 生产首页 / Studio 实测看到英文验收流程写入的 tagline、文章 / 页脚等结果；生产浏览器回查站点内容 | 真实发布 `9780dca`、`42fd957`、`14d68bf`，Actions 成功；无 confirm 的 schema 拒绝；失败校验不落盘 | 纯 MCP 协议语义（`confirm:true`、schema、暂存）用真实 MCP 正 / 负测试；浏览器核对结果页面 |
| 站点设置更新 / 安全校验 | 工作台页面只展示受控设置项；生产站点显示结果 | `update_options` 深合并暂存 / 丢弃、`analytics.key` 与未知键真实拒绝；六个真实站点设置校验通过；Core / MCP 单元测试 | 未知键 / 凭据无法从正常 UI 产生，属 MCP 输入边界；浏览器侧核对站点状态 |
| 暂存冲突 / 放弃 | 生产页面核对远端已有内容仍在，无内容被覆盖 | 真实冲突产生 `commit_conflict`、保留暂存；`discard_changes` 清空；HEAD 不变 | 暂存与冲突是 MCP 会话语义；浏览器侧观察结果 |
| `create_site`（新站） | 生产站点 `https://gakkilov3.github.io/colophon-051-test/` 已上线可访问；工作台可切换站点 | 真实 `confirm:true` 创建公开仓库、开启 Pages、初始项目 / 文章 / 小笺、`AGENTS.md`，run 成功；缺 confirm 被拒 | 新功能是 MCP 建站能力；浏览器侧作为结果站验收；工作台内旧建站链路未被替换 |
| 基线提示词接入（OpenCode） | 工作台复制入口与生产站点结果 | 真实 OpenCode subagent 下载、接入、Device Flow、只读、暂存、确认发布、状态查询 | 两端均有真实证据 |

## 8. 收口、边界与测试站

- **版本与文档**：Core / MCP / Web 统一 **0.5.1**；`web/src/lib/feedback.ts` 的 `APP_VERSION=0.5.1`；`web/public/changelog.json` 新增 0.5.0 / 0.5.1（0.5.1 首条）；PLAN §0 / §2 / §3、README / README.zh、docs/README、`mcp/README.md` 同步。
- **保留的测试站痕迹**：`GakkiLov3/colophon-04-test` 保留验收文章 `opencode-mcp-smoke-test`、`english-mcp-acceptance-051`、页脚与 tagline；`GakkiLov3/colophon-051-test` 是 0.5.1 真实建站验收站，保留为测试站，不加入官方演示链接。`colophon-04-test` 的误写提交 `c0abe65` 已用正常提交 `429acd9` 恢复，未重写历史。
- **本机集成状态**：OpenCode 全局配置已有 `colophon`（0.5 验收），WorkBuddy `~/.workbuddy/mcp.json` 已有 `colophon`；单文件服务器在 `~/.config/colophon-mcp/server.mjs`（0.5.1，SHA-256 与生产一致）；登录凭据在 `~/.config/colophon-mcp/auth.json`（0600），不复制进仓库、不打印。WorkBuddy 第一次尝试生成的临时 `~/.config/colophon-mcp/call.mjs` 仅作客户端回退脚本，长期工具入口是标准 `mcp.json` + `node server.mjs`。
- **已知边界（不是 0.5.1 缺陷）**：
  - MCP 暂存只在进程内存，进程重启 / 丢弃会丢未发布草稿；暂不新增换主题、上传图片、编辑作品 / 小笺、删除、历史回退等工具；这些操作只在浏览器工作台，按 AGENTS §5.1 的渠道边界记录。
  - `confirm: true` 是工具协议门禁，不是对模型行为的强制沙箱；instructions / 描述要求先展示预览并取得用户明确确认，用户应核对预览后再批准。
  - MCP SDK 的输入 schema 错误（如缺 `confirm`）以协议级 `-32602` 呈现，不是 Colophon 的受控 `{error}`；Colophon 自己的工具错误才使用受控结构。
  - 英文体验依赖 agent 解释 Core 中文校验 `message`；MCP instructions / 描述 / hint / 若干成功与登录文案已双语，Core 校验细节仍中文，已由英文 subagent 实际验收。
  - WorkBuddy 本机版本不暴露运行时新增 MCP 原生工具（见 §4），客户端支持情况以未来版本为准。

## 9. 复审确认的可接受 Low 残余（不阻断 0.5.1 交付）

1. `mcp/src/server.ts` + `session.ts`：`discard_changes` 在会话串行队列外预读 `hasPending`；极端并发 `upsert_post` 后紧跟 `discard_changes({site})` 可能返回误导性的 `unauthorized`（不写 GitHub、不丢已发布内容、不泄露 token）。后续可把判断与按需取 auth 一起移入 `exclusive`。
2. `core/src/options.ts`：当前主题未声明的隐藏内置选项键（例如 Sphere 下的 `themeColorHue`）通过白名单但未做该主题语义类型校验；`validateOptions` 只做白名单与基础结构校验。后续可改成按 canonical 内置选项 schema 校验或只在目标主题声明后接收。
3. 文档时间线：`docs/acceptance-0.5.md` 最终版本会晚于被审计的 `0ab28a7` 一个文档提交，代码与主题未变；该文档更新只补 §5 / §9 / §10 复审结果与 CI 记录。
4. `mcp/src/server.ts`：MCP 内部错误映射的英文 `auth_failed` hint 仍只写 `colophon-mcp login`，未同时提示单文件安装的 `node <server.mjs> login`；CLI 与初始 `auth_required` hint 已覆盖单文件形式。
5. `mcp/src/session.ts`：同站已有 pending 时，`get_site.lastRun` 可能显示暂存时的历史快照而不是最新远端 run；`get_status` 可查询实时构建状态。
6. `web/src/components/AgentConnectSection.tsx`：剪贴板 fallback 依赖点击时 `activeElement` 是触发按钮；Chromium 生产实测已通过，Safari 等不自动聚焦按钮的浏览器属于可选加固边界。
7. 证据目录中的 `/tmp/colophon-051/server-pre-hardening.mjs` 是复制的生产文件（与实际部署同 hash），文件名中的 pre-hardening 不代表旧构建；`/tmp` 证据 JSON 为本次审计可追溯快照，不进入仓库。

## 10. 最终结论

0.5.1 的 Core / MCP / Web 代码、真实生产 MCP 写入与冲突路径、英文交互、浏览器入口和双渠道矩阵均已交付；首轮独立对抗审计 FAIL 的阻断项已修复，独立复审在提交 `0ab28a7` 上 **PASS，0 个阻断项**。本页文档收尾只记录复审结果，不改变被审计代码。
