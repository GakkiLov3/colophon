# Colophon 0.7.3 验收记录 — 站点设置教程直达

> 对应 [PLAN.md §3.3.4](../PLAN.md)、版本 `0.7.3`。日期：2026-12-20。
> 范围：`web/` 站点设置页两处区块级教程外链、`web/src/lib/guides.ts`、i18n、样式与测试；`colophon-demo` 两篇中英双语教程文章通过 Colophon MCP 渠道发布；不改 Site 字段、选项结构、`core/`、MCP 工具逻辑、服务端、主题或模板仓。
> 验收方式：本地自动门禁 + Colophon MCP 真实渠道（教程内容发布与只读回归）+ 真实生产浏览器（App 外链与两个教程 URL）+ 独立只读 subagent 对抗式复审。教程内容属于真实渠道发布；App 为纯浏览器呈现改动，按 [docs/ACCEPTANCE.md](./ACCEPTANCE.md) §1 记录「纯浏览器呈现」单渠道语义例外，以 MCP 只读版本 / 16 工具 / 站点读取 / 校验回归作替代验证。

## 1. 实现与本地门禁

- **教程 URL 单一来源**：新增 `web/src/lib/guides.ts`：`GUIDE_BASE_URL = "https://gakkilov3.github.io/colophon-demo"`，`buildGuideUrl("seo" | "analytics", locale)` 按 locale 是否以 `zh` 开头选择 zh / en，非 zh 回退 en；`seo` → `/posts/colophon-search-console-guide/`、`/en/posts/colophon-search-console-guide/`；`analytics` → `/posts/colophon-goatcounter-guide/`、`/en/posts/colophon-goatcounter-guide/`。
- **Site 页入口**：`web/src/pages/Site.tsx`「搜索引擎」与「访问」标题行改为 `.section-head` / `.section-head__copy`，各加真实 `<a className="guide-link">`：`target="_blank" rel="noopener noreferrer"`、`aria-label={t("site.seoGuideAria" | "site.analyticsGuideAria")}`、可见文案「查看教程 / View guide」+ `aria-hidden` 的 `↗`；链接放在 `web/src/atelier.css` 末尾（`min-height: 36px`、rem 字号、hover / focus-visible、390 换行）。保留 Search Console 三步引导盒（`data-search-console-guide`）、全部字段 title / hint 与 GoatCounter 报表链接。
- **i18n**：`web/src/lib/i18n.ts` 新增 `site.guideLink`、`site.seoGuideAria`、`site.analyticsGuideAria` 中英条目；既有 `theme.change` / `theme.update` 文案未改。
- **教程内容（colophon-demo）**：通过本地 Colophon MCP `0.7.2`（16 工具）在单一会话中 `upsert_post` 两篇中文主条目 + `translations.en`，`preview_changes` / `validate` 后 `publish confirm=true`：
  - `colophon-search-console-guide`（2026-12-20，`lang: zh_CN`，tags `["指南"]`，en 译文）：Google Search Console 网址前缀 / HTML 标记验证、只复制 `content` 值、保存主题设置 / 构建 / 验证 / 请求索引；Bing Webmaster Tools `msvalidate.01`、导入与提交；robots 开关与常见排查。
  - `colophon-goatcounter-guide`（2026-12-20，`lang: zh_CN`，tags `["指南"]`，en 译文）：GoatCounter 注册与站点代码、填写并保存发布、验证统计脚本请求、Settings → API 只读 key、仅 sessionStorage、记住 / 忘记、概览报表与阅读数开关、隐私边界与 FAQ。
  - 发布结果、构建 run 与四个 URL 的 HTTP 验证见 §2 / §3。
- **版本 / 文档**：`web/src/lib/feedback.ts`、`mcp/package.json`、`mcp/src/config.ts`、`mcp/test/server.test.ts`、`web/public/changelog.json`（首条 0.7.3）同步 `0.7.3`；`README.md` / `README.zh.md` / `PLAN.md`（§0 当前版本 + §3.3.4）/ `docs/README.md` / `web/AGENTS.md` 同步。
- **本地门禁**（最终代码 `pnpm verify`）：exit 0；arch OK（22 core files）；Core 26 文件 / 314 tests；MCP 5 文件 / 82 tests；Web **137 tests / 0 fail**；三包 typecheck + strict unused；MCP / Web build；SW 缓存 `colophon-shell-b200d6787a0f`；Landing `copy-lint` / `layout/check.mjs` 无回归（见 §3 最终记录）。

## 2. 真实渠道与生产验收

（待 colophon-demo 构建完成、App 最终部署与真实生产浏览器复验后回写。）

## 3. 边界与清理

（待回写。）

## 4. 独立只读 subagent 对抗式复审

（待复审后回写。）

## 5. 最终提交 / CI / 部署 / tag / Release

（待最终部署与发布后回写。）
