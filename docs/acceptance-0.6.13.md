# Colophon 0.6.13 验收记录（工作台表单与下拉箭头收尾）

日期：2026-12-20
基线：`v0.6.12`（tag 保留不动）；仅做 Site / Theme 设置可读性与全工作台 select 箭头留白，不改「更换主题 / 更新主题文件」文案。

## 1. 本地改动与门禁

- **字段标题与说明分行**：`web/src/pages/Site.tsx` 的 `FieldRow` 与默认语言行改为 `.field-copy`；`web/src/styles.css` 新增 `.field-copy`（`min-width: 0`、纵向 flex、3px gap、hint 行高 1.5、label 去 inline margin）。覆盖 Site 全部 `FieldRow`（头图、首页头图位置、每页文章数量、默认语言、分享标题、评论、SEO 等）与 Theme 全部设置项（image / boolean / number / select / text）。
- **下拉框箭头留白**：`web/src/styles.css` 增加明暗两套 `--select-chevron` SVG 变量；`web/src/atelier.css` 对 `.select` 与 `select.input` 统一 `appearance: none`、右侧 36px 内边距、12px 箭头（right 12px center）与 disabled 透明度；`.wys-field .wys-style-select`（编辑器 30px 高）单独 right 8px / padding-right 28px / 11px 箭头。覆盖 `Theme.tsx`、`Site.tsx`（菜单行 / 默认语言）、`ContentLanguageBar.tsx` 与 `WysiwygEditor.tsx`（样式 / 提示块 / 公式）共 7 处 `<select>`。
- **文案**：`web/src/lib/i18n.ts` 与 `docs/theme-capabilities.md` 未改。
- **版本与文档**：`APP_VERSION` / `mcp/package.json` / `SERVER_VERSION` / MCP server test → `0.6.13`；`web/public/changelog.json` 新增 0.6.13 条目；README / README.zh / PLAN / docs README 同步。
- **本地门禁**：`pnpm verify` 通过（arch OK；Core 25 文件 / 310 tests；MCP 5 文件 / 82 tests；Web 111 tests；三包 typecheck 与 strict unused；MCP build 与 Web build + SW `colophon-shell-1d2318d493e5`）。Landing `copy-lint` 0 FAIL / 0 WARN；`layout/check.mjs --sizes 1440x900` exit 0 / no findings。
- **生产 MCP 发布物**：`https://colophonapp.pages.dev/mcp/colophon-mcp.mjs` 为 `0.6.13`；本机 `pnpm mcp:sync-local` 安装 `~/.config/colophon-mcp/server.mjs`（678585 bytes，SHA-256 `1cea45b1823ec1f4…`），`version: 0.6.13`、`tools: 16`。

## 2. 真实生产验收

- **部署**：`6df7b09` 推送 `origin/main`；App CI run `50518389654` success；Cloudflare Pages Production 部署 `2b689638-40a7-4980-bd78-406c9423c307`（源 `6df7b09`，预览 `https://2b689638.colophonapp.pages.dev`，生产 `https://colophonapp.pages.dev`）。生产 `/changelog.json` 首条 `0.6.13`，`/app/` 引用新构建 `app-Clj6kbMK.js` / `app-B-Wkv9dn.css`；HTTP 200，`/` 响应以 `</html>` 收尾。
- **真实生产浏览器（ego-browser，已登录 `GakkiLov3` / `colophon-demo`）**：在 **1440×900 / 1024×768 / 768×900 / 390×844 × 中文 / English × 浅色 / 深色（16 组合）** 下检查 Site 与 Theme 页：
  - **Site**：16 组合均 `overflowX = 0`；3 组 label+hint（默认语言、允许搜索引擎收录、在文章页显示阅读数）全部 `flex-direction: column`，label 底边到 hint 顶边 `gap = 3px`，hint 行高 `18.75px`（1.5）；`#site-lang` 为 `appearance: none`、`padding-right: 36px`、`background-image` 命中 SVG chevron、定位 `calc(100% - 12px) 50%` / `12px 12px`。
  - **Theme（当前 Fuwari）**：16 组合均 `overflowX = 0`；`头图`、`头图位置`、`数学公式（KaTeX）` 等所有带说明字段均为纵向 `.field-copy`，`gap = 3px`、hint 行高 `18.75px`；`#opt-banner.position` 下拉框为 `appearance: none`、`padding-right: 36px`、SVG chevron `calc(100% - 12px) 50%` / `12px 12px`。
  - **编辑器 / 多语言栏**：`#/posts/new` 在浅色 / 深色下，`ContentLanguageBar` 的 `select.input` 为 `appearance: none`、`padding-right: 36px`、`12px` chevron；30px 高的 `.wys-style-select`（段落样式）为 `appearance: none`、`padding-right: 28px`、`calc(100% - 8px) 50%` / `11px 11px`。
- **保留边界**：未修改主题源码、`core/` 与 MCP 业务逻辑；未切换当前站点主题（只读浏览，不产生内容/设置改动）；真实 OAuth 全链路留待 0.7 后 1.0 讨论；disabled 态由 CSS `opacity: 0.55` / `cursor: not-allowed` 覆盖（当前多语言站点默认语言下拉可用，未改变站点语言设置）。
