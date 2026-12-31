# Colophon 1.0.2 验收记录

日期：2026-12-31（Asia/Shanghai）  
状态：**验收完成**。本验收文档随最终发布提交推送，经同 SHA CI、生产部署与 `verify-release` 核对后，以该提交创建 `v1.0.2` annotated tag 与 GitHub Release。

## 1. 范围

纯浏览器呈现微调（不改变数据契约、发布链路、主题或 MCP 协议）：

- Setup 卡片 `.setup-card` `max-width` 由 640px 放宽到 **800px**，内边距由 42px 调整为 **32px**。
- 「根地址 / 子路径」两个单选项在宽屏并排为两列（`.setup-address-options`），其中说明小字允许换行、URL 可断行（覆盖 `.item .meta` 全局 `nowrap` 省略号），不再截断英文说明。
- 四条知情确认 `.setup-consent__list` 改为 **2×2 网格**（4 个受控 checkbox、单处模板、`canCreate` 门槛与 `setup-consent.test.ts` 断言全部保持不变）。
- Setup 主题摘要卡缩略图固定 **16:10**（168×105px）并垂直居中（`align-self: center` 非 `stretch`，避免重现 1.0.1 的宽度撑大遮挡按钮）；「更换主题 / 对比全部主题功能 / 演示 ↗」三个按钮桌面端 `flex-wrap: nowrap` + `white-space: nowrap` 排成一行。
- 窄屏回落：`≤760px` 地址与确认区回到单列、按钮自然换行；`≤720px` 主题卡改为上下单列、缩略图顶对齐。
- 版本号、`APP_VERSION`、`EXPECTED_VERSION`、`SECURITY.md` 与 `changelog.json` 首条同步为 `1.0.2`。

## 2. 本地门禁与预览测量

- `pnpm verify`：exit 0（arch 含 `web/AGENTS.md` 12 KB 预算通过、typecheck、strict unused、core 320 / mcp 91 / web 262 测试、三包 build、landing check）。
- 本地 Vite 临时预览（挂载真实 `<Setup>` 与真实 `themes.json` / `capabilities.json` 共 11 套主题、17 项能力，Ego 浏览器测量，测完已删临时文件并关闭预览服务）：
  - 1440+ 桌面视口中文浅色：卡片宽 **800px**、高 **1038px**（同环境注入旧 640px 样式测得 **1275px**，高度减少约 **237px / 18.6%**）；三按钮 `btnRowCount = 1` 且逐个 `elementFromPoint` 命中按钮自身（无遮挡）；单选两列、确认两行（2×2）；缩略图 `168×105`。
  - 英文深色：三按钮仍一行（`Change theme / Compare all theme features / Demo ↗`），无折行。
  - 窄屏（390 视口）：无横向溢出（`scrollWidth <= innerWidth`），确认与地址单列回落。

## 3. CI 与生产部署核对

- 验收代码提交：`b54eae507cdd91fe4961f64bd51871941dd2590a`（`web/` 代码自此到 tag 提交零改动）。
  - App CI run `52887788772`：首轮在 `verify:landing` 启动 Chrome 时遇到 GitHub runner DevTools socket 抽风（`Chrome did not expose DevToolsActivePort: Could not parse server address`，与本次未改动的 `web/index.html` 无关，所有测试步骤均已通过）；`gh run rerun --failed` 后 **completed success**。
  - Cloudflare Pages Production 部署：`https://bd398c81.colophonapp.pages.dev`，Cloudflare API 核对 `commit_hash = b54eae507cdd91fe4961f64bd51871941dd2590a`、`commit_dirty = false`、`latest_stage.status = success`。
  - `verify-release --sha b54eae5…`：**20 项 PASS**（入口资产 `app-Dec1jv7O.js` / `app-CcRQJDEe.css` 同源，SW 缓存 `colophon-shell-4dcc59e71f00` 一致，线上 `/changelog.json` 首条 `1.0.2`）。
- 最终发布提交（含本文档定稿）：推送后同流程复跑 App CI、干净构建部署、`commit_dirty=false` 与 `verify-release --sha` 全部 PASS 后再打 tag 与 Release。

## 4. 生产 Ego 浏览器复验与 MCP 说明

- **渠道一：真实生产浏览器（Ego Browser，Profile 2 / `Neal1882`）**
  - 在 `https://colophonapp.pages.dev/app/` 通过顶栏「切换网站 → 新建网站」进入 Setup（只查看不创建，随后点「← 返回当前网站」回到原站概览，确认 `setupGone: true`、URL 回到概览，未创建任何仓库）。
  - 实测计算尺寸与状态：卡片宽 **800px**；「更换主题 / 对比全部主题功能 / 演示 ↗」`btnRowCount = 1`（同一行）；单选项两列并排；四条确认 2 行（2×2）；缩略图 **168×105（16:10）**；返回按钮存在；因该账号根站 `neal1882.github.io` 已占用，根单选正确禁用（徽标「已被占用」）并自动选中子路径，横幅提示「根地址已用于你现有的网站，可选用子路径再建一个站点。」。
  - 多站模式卡片高 1247px（比首建版多出「返回当前网站」按钮、子路径仓库名输入框/预览地址行与根占用横幅约 209px，与 §2 首建态 1038px 相符）。
  - 线上 `fetch("/changelog.json")` 首条为 `1.0.2`。
- **渠道二：Colophon MCP（单渠道例外说明，按 `docs/ACCEPTANCE.md` 例外 1）**
  - 本次改动全部为 CSS 布局与卡片宽度呈现，**无对应 MCP 协议变化**。
  - MCP 侧绑定契约替代核对：`verify-release.mjs` 已核对生产 `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs` HTTP 200 且仍含完整工具入口（`get_site`、`rename_tag`），与 1.0.1 验证过的 18 工具 MCP 产物一致；本次未改动 `core/`、`mcp/` 或任何仓库契约代码。
