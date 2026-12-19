# Colophon 0.6.13 验收记录（工作台表单与下拉箭头收尾）

日期：2026-12-20
基线：`v0.6.12`（tag 保留不动）；仅做 Site / Theme 设置可读性与全工作台 select 箭头留白，不改「更换主题 / 更新主题文件」文案。

## 1. 本地改动与门禁

- **字段标题与说明分行**：`web/src/pages/Site.tsx` 的 `FieldRow` 与默认语言行改为 `.field-copy`；`web/src/styles.css` 新增 `.field-copy`（`min-width: 0`、纵向 flex、3px gap、hint 行高 1.5、label 去 inline margin）。覆盖 Site 全部 `FieldRow`（头图、首页头图位置、每页文章数量、默认语言、分享标题、评论、SEO 等）与 Theme 全部设置项（image / boolean / number / select / text）。
- **下拉框箭头留白**：`web/src/styles.css` 增加明暗两套 `--select-chevron` SVG 变量；`web/src/atelier.css` 对 `.select` 与 `select.input` 统一 `appearance: none`、右侧 36px 内边距、12px 箭头（right 12px center）与 disabled 透明度；`.wys-field .wys-style-select`（编辑器 30px 高）单独 right 8px / padding-right 28px / 11px 箭头。覆盖 `Theme.tsx`、`Site.tsx`（菜单行 / 默认语言）、`ContentLanguageBar.tsx` 与 `WysiwygEditor.tsx`（样式 / 提示块 / 公式）共 7 处 `<select>`。
- **文案**：`web/src/lib/i18n.ts` 与 `docs/theme-capabilities.md` 未改。
- **版本与文档**：`APP_VERSION` / `mcp/package.json` / `SERVER_VERSION` / MCP server test → `0.6.13`；`web/public/changelog.json` 新增 0.6.13 条目；README / README.zh / PLAN / docs README 同步。
- **本地门禁**：见本轮 `pnpm verify` 输出（arch / core / mcp / web typecheck + tests + strict unused + build，Web 111 tests、MCP 82 tests、Core 310 tests 以实际输出为准）。

## 2. 真实生产验收

（待推送部署后回写）
