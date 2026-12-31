# Colophon 1.0.2 验收记录

日期：2026-12-31（Asia/Shanghai）  
状态：代码、本地门禁与部署前预览已完成，生产复验后定稿并创建 `v1.0.2` tag 与 GitHub Release。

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

## 3. CI、生产部署与生产复验证据（定稿填入）

（待部署与生产 Ego 复验后填写。）
