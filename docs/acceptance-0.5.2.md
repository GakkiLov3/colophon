# Colophon 0.5.2 验收记录（Low 残余清零）

> 对应 [PLAN.md](../PLAN.md) §3.1 v0.5.2；约束见 [AGENTS.md](../AGENTS.md) §5.1。
> 代码提交：`c1c053e7575ad4c925683b32a3f75b5f39ab0d1a`（`fix(core,mcp,web): close 0.5.2 low residuals`）。
> 复审后清理：`98bf5a0`（清既有 unused 符号、补 CI strict unused、修正隐藏选项注释，不改 0.5.2 产品行为）。

## 1. 完成项（L1–L7）

| 项 | 实现 | 验证 |
|---|---|---|
| L1 并发 `discard_changes` | `mcp/src/session.ts`：`discardChanges` 的 pending 判断、按需获取 GitHub auth、跨站校验全部在 `exclusive` 串行队列里；`mcp/src/server.ts` 传 `getGitHub` 函数。无 pending 时不触发 auth；拒绝跨站仍保留暂存。 | Session 单测（无 pending 时 auth provider 0 次；并发 upsert + discard 正确且无 PATCH）；Server 内存 MCP 协议并发探针（延迟 GitHub 读取，upsert 在队列中时 discard 排队，最终 `discarded:true, files:1`、`authCalls=2`、pending 清空、HEAD 未变、无 PATCH）。旧实现对照测试失败；纯 MCP 协议语义，按 §5.1 作为单渠道例外。 |
| L2 隐藏选项 canonical | `core/src/options.ts`：新增 `validateHiddenThemeOption`，对 manifest 未声明的隐藏键校验 `themeColorHue` 数字 0–360、`postsPerPage` 整数 1–50、`features.rss`/`features.katex` 布尔、`banner.src` 安全资源 URL/空串、`banner.position` `top`/`center`/`bottom`；已声明键沿用 manifest schema 与 capability 规则（包括 unsupported 跳过）。 | Core 单测（未声明隐藏键的合法值 / 越界 / 错类型 / 不安全 URL；`options.test.ts` 的已声明 unsupported 行为不回归）；MCP session 单测；真实生产 stdio 对 `colophon-sphere`（未声明 `themeColorHue`、`banner.position`）拒绝 400 与非法位置，`validate` 无 pending；浏览器侧未声明选项仍不显示。 |
| L3 验收时间线/发布清单 | 本文件记录代码提交、CI、复审报告、生产构建 SHA-256、未测客户端结论；复审后清理提交与文档记录见 §4/§6。 | 文档交叉核对；最终 CI success（见 §4/§6）。 |
| L4 auth_failed 双语提示 | `mcp/src/server.ts`：`auth_failed` 英文提示与 `AUTH_HINT` 同时给出 `node <server.mjs> login` 和 `colophon-mcp login`。 | Server 协议单测断言两种形式，旧实现失败；真实 stdio 用无效 `GITHUB_TOKEN` 返回脱敏 `unauthorized`，hint 同时含两种登录命令且不含测试 token；CLI `status` 无效 token 返回 `auth_failed` 脱敏文案。纯 MCP 文本语义例外。 |
| L5 fresh `lastRun` | `mcp/src/session.ts`：`getSite` 返回本次远端 `freshState.lastRun`（含 pending 时），不再用暂存快照里的旧 `lastRun`；`get_status` 仍查实时 run。 | Session 单测：暂存后远端新增 run，`get_site.lastRun` 返回新 run，pending 保留；原有跨站 pending 隔离与 `get_status` 测试保持通过；真实生产 `get_site` 返回最新 Actions run。纯 MCP 语义例外。 |
| L6 复制兜底焦点 | `web/src/components/AgentConnectSection.tsx`：点击处理器显式传 `event.currentTarget` 给 `copyText` / fallback；隐藏 textarea 清理后聚焦该触发按钮，不依赖 `document.activeElement`。 | 生产浏览器（ego-browser，`https://colophonapp.pages.dev/app/?t=052#/`，英文界面、真实登录站点）在 `activeElement=BODY`、clipboard 被拒绝、`execCommand=false` 时点击复制：fallback dialog 打开，提示词 2193 字符含站点 URL / repo / `confirm=true` 且无 token-like；Escape 后 modal 关闭，焦点回到 `.agent-connect__button`。纯浏览器呈现例外 + MCP 版本/文本核对。 |
| L7 证据卫生 | 临时探针改用最终构建；旧 `/tmp/colophon-051/server-pre-hardening.mjs` 重命名为 `server-051-pre-hardening-old.mjs`；本文件记录生产与本地单文件 SHA-256。 | 生产 `colophon-mcp.mjs?t=052` 与本地 `mcp/dist/colophon-mcp.mjs` SHA-256 均为 `9c540940cb3588b1f03be3d0b6632693a8ecb343828df9e7a465c34a968afa25`；`prod-mcp-052.json`、`prod-ui-052.json`、`prod-invalid-auth-052.json` 可复现。 |

## 2. 本地门禁

- Core：`pnpm --filter @colophon/core typecheck` 通过；`test` **19 files / 248 tests passed**；strict unused 通过。
- MCP：`pnpm --filter @colophon/mcp typecheck` 通过；`test` **3 files / 39 tests passed**；`build` 成功，单文件 `--version` 输出 `0.5.2`；strict unused 通过。
- Web：`pnpm --filter @colophon/web typecheck` 通过；`test` **78 tests passed**；`build` 成功；strict unused 通过；`copy-lint.mjs web/dist/index.html --kind software` 0 FAIL / 2 既有 WARN（与 0.4.7 记录一致）。
- 复审后清理提交 `98bf5a0` 在 CI 中为三包追加 strict unused 检查；0.5.2 修复未改动主题仓，主题沿用 0.5.1/0.4.7 门禁结果。

## 3. 真实生产验证

- 部署：`pnpm --filter @colophon/web run deploy` 成功，临时部署 `https://99ba7f0d.colophonapp.pages.dev`，别名 `https://colophonapp.pages.dev`；App 资产 `assets/app-DgiUdgli.js` / `assets/app-BLZj3kQf.css`。
- 生产单文件：`https://colophonapp.pages.dev/mcp/colophon-mcp.mjs?t=052` 下载 566334 字节，`node ... --version` = `0.5.2`，SHA-256 同上，等于本地构建。
- 真实生产 stdio MCP（下载的单文件 + 本地 `~/.config/colophon-mcp/auth.json`，不打印 token）：
  - `get_site(colophon-04-test)` 返回 Fuwari、`lastRun.id=50257231934`、`pending=[]`，无路径泄露；
  - `get_site(colophon-sphere, include_content:false)` 显示 Sphere 主题、无 pending；
  - `update_options(colophon-sphere,{patch:{themeColorHue:400}})` 返回 `invalid_input`，issues `scope:"site", field:"themeColorHue", code:"option_range"`；
  - `update_options(colophon-sphere,{patch:{banner:{position:"side"}}})` 返回 `invalid_input`，issues `scope:"site", field:"banner.position", code:"option_type"`；
  - 两次拒绝后 `validate` 为 `ok:true, pending:[]`；`discard_changes` 返回 `discarded:false, files:0`，无 `unauthorized`。
- 生产浏览器（ego-browser，真实登录 `GakkiLov3/colophon-04-test`）：见 L6 证据；App 无写操作；task space `colophon-prod-052` 已 `finish({keep:[]})`。
- 本地/生产证据：
  - `/tmp/colophon-052/prod-mcp-052.json`
  - `/tmp/colophon-052/prod-ui-052.json`
  - `/tmp/colophon-052/prod-invalid-auth-052.json`
  - `/tmp/mcp-052-prod.mjs`（生产下载；SHA-256 见上）

## 4. 独立对抗式复审与 CI

- 独立只读 subagent 复审报告：`/tmp/colophon-audit/audit-052.md`，裁决 **PASS**（0 阻断项；session `ses_d77435acbffeOJJYTs04VULkbD`）。L1/L2/L4/L5/L6/L7 全部关闭；确认新增测试在父提交旧实现上失败，非空转；独立边界探针 16 项全部通过。
- 复审提出的非阻断观察已处理：Core/MCP 既有 unused 符号清理、CI 增加三包 strict unused、修正 `core/src/options.ts` 注释措辞；已声明主题 `postsPerPage` 的小数仍遵循既有 manifest schema（四套内置主题均声明该键，未声明时 canonical 拒绝小数），作为既有行为记录，不属 0.5.2 回归。
- 代码提交 CI：App CI run `50277556041`（`c1c053e`）`completed/success`。
- 复审后清理提交 `98bf5a0` 的 CI 与文档发布记录见 §6（最终 CI 以 `gh run list` 结果为准）。

## 5. 未测客户端 / 单渠道例外

按 0.5.1 记录延续：Cursor / Claude Code 未安装、未实机验收；WorkBuddy 当前版本可通过子进程调用 MCP 但不暴露原生 MCP 工具；OpenCode 为真实原生 MCP 主验收客户端。0.5.2 的 L1/L4/L5 为纯 MCP 协议/文本语义，浏览器侧只核对 UI 未受影响；L2 通过真实 MCP 拒绝 + 浏览器未声明选项不显示核对；L6 为纯浏览器呈现，通过真实生产浏览器 + MCP 单文件版本/提示词未变核对。

## 6. 文档与发布记录

- 代码提交：`c1c053e7575ad4c925683b32a3f75b5f39ab0d1a`；CI `50277556041` success。
- 复审后清理：`98bf5a0`；CI 待本节提交后补记（见下）。
- 文档：本文件随 0.5.2 文档提交归档；最终提交 SHA / CI 以 `git log`、GitHub Actions 与最终验收报告为准。
- 生产部署别名：`https://colophonapp.pages.dev`（`https://99ba7f0d.colophonapp.pages.dev`）。
