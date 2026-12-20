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
  - `colophon-goatcounter-guide`（2026-12-20，`lang: zh_CN`，tags `["指南"]`，en 译文）：GoatCounter 注册与 Account name（站点代码）、填写并保存发布、验证统计脚本请求、账号菜单 → Preferences → API（`/user/api`）只读 key、仅 sessionStorage、记住 / 忘记、概览报表与阅读数开关、隐私边界与 FAQ。
  - 发布结果、构建 run 与四个 URL 的 HTTP 验证见 §2 / §3。
- **版本 / 文档**：`web/src/lib/feedback.ts`、`mcp/package.json`、`mcp/src/config.ts`、`mcp/test/server.test.ts`、`web/public/changelog.json`（首条 0.7.3）同步 `0.7.3`；`README.md` / `README.zh.md` / `PLAN.md`（§0 当前版本 + §3.3.4）/ `docs/README.md` / `web/AGENTS.md` 同步。
- **本地门禁**（最终代码 `pnpm verify`）：exit 0；arch OK（22 core files）；Core 26 文件 / 314 tests；MCP 5 文件 / 82 tests；Web **137 tests / 0 fail**；三包 typecheck + strict unused；MCP / Web build；SW 缓存 `colophon-shell-4e32271df4a3`；Landing `copy-lint` **0 FAIL / 0 WARN**、`layout/check.mjs` 1440×900 **no findings**、390×844 仅已登记 `hero-fold` 豁免；`node --check dist/app/sw.js` 通过。

## 2. 真实渠道与生产验收

### Colophon MCP 真实渠道（教程内容）

- 通过本地 Colophon MCP（发布时 `0.7.2` / 16 工具；发布后已同步 `0.7.3`）在单一 MCP 会话中暂存两篇 `upsert_post`（中文主条目 + `translations.en`），`preview_changes` 返回 4 条 `post / create`；`validate` → `ok:true`、`errors:0`、`warnings:0`、`issues:0`；`publish confirm=true` → `colophon-demo` commit `c9b25af8f148eab8cf36adfacc21982b59fe2a91`（4 files，previous `c562571c6cc2953d0bb08eb92dfeea851e00d20e`）；Actions run `50577885688` **success**。
- 发布前 `get_site colophon-demo`：17 posts / 5 projects / 35 notes / pending 0；发布后：**19 posts / 5 projects / 35 notes / pending 0**，`lastRun` 为 `c9b25af` completed success；`validate` `ok:true`、`errors:0`、`warnings:0`、`issues:0`；既有 17 篇内容未改。其余 11 套示例站未触碰。
- **复审后的内容准确性修订**（同一 MCP 会话，`upsert_post` 更新两篇主条目 + 两篇英文译文，`preview_changes` 4 条 `post / update`，`validate` 报 `ok:true`、`errors:0`、`warnings:0`、`issues:0`）→ `colophon-demo` commit `7eaa91dd9b569765bc39a33a3e4c6fa001dd045b`（4 files，previous `c9b25af8f148eab8cf36adfacc21982b59fe2a91`）；Actions run `50579137509` **success**；`get_site` 仍为 19 posts / 5 projects / 35 notes / pending 0、`lastRun` `7eaa91d` success。修订内容：GoatCounter 只读 key 明确为「刷新页面后仍保留，关闭标签页后需重填 / survives page reloads, closing the tab means entering it again」，FAQ 相应改为仅在点过「忘记」或关闭标签页后重填；Google / Bing 验证排查移除「前后空格导致失败」的错误说法（App 输入时会 `.trim()`），改为只提醒不要粘贴整个 `<meta>` 标签或引号。线上四个页面均 200 并已核对新文案、旧文案消失。
- 四篇页面（两个 slug × zh / en）HTTP 200 且标题 / 正文正确；正文中 `h2` 数量：搜索引擎中文 / 英文 5 / 5、GoatCounter 中文 / 英文 6 / 6；1440 宽度无横向溢出：
  - `https://gakkilov3.github.io/colophon-demo/posts/colophon-search-console-guide/` — 《让 Google 和 Bing 收录你的站：验证码、保存与提交》
  - `https://gakkilov3.github.io/colophon-demo/en/posts/colophon-search-console-guide/` — “Get Google and Bing to Index Your Site: Verification, Saving and Submission”
  - `https://gakkilov3.github.io/colophon-demo/posts/colophon-goatcounter-guide/` — 《用 GoatCounter 看访问统计：站点代码、只读 key 与隐私》
  - `https://gakkilov3.github.io/colophon-demo/en/posts/colophon-goatcounter-guide/` — “Visitor Stats with GoatCounter: Site Code, Read-Only Key and Privacy”
- 教程内容与当前 App 文案 / 操作一致：验证码只复制 `content` 值、点「保存主题设置」后等待构建再回 Search Console / Bing 验证；GoatCounter 站点代码与只读 API key 区分、key 只存当前标签页、账号菜单 → Preferences → API、阅读数开关与隐私边界；含官方帮助链接。

### 真实生产浏览器（App 最终构建）

- **最终代码**：`697b77d`（功能）+ `11a6b70`（可访问名称保留可见文案）+ `f5b208e`（修正 GoatCounter 只读 key 的界面说明）+ `69617d1`（修正 key 提示为账号菜单 → Preferences → API）；本地 `pnpm verify` exit 0（Web **137 tests / 0 fail**；Core 314、MCP 82；SW `colophon-shell-4e32271df4a3`）。**最终部署**：Cloudflare Pages `60b717d5`（`https://colophonapp.pages.dev`；预览 `https://60b717d5.colophonapp.pages.dev`），产物 `assets/app-DMiR_cjl.js` / `assets/app-B0XMF_ih.css`，SW `colophon-shell-4e32271df4a3`；生产 `/app/` 引用上述资源、`/changelog.json` 首条 `0.7.3`、`/mcp/colophon-mcp.mjs` `an="0.7.3"`。App CI：`697b77d` run `50578211924` success、`11a6b70` run `50578450410` success、`f5b208e` run `50579169407` success、`69617d1` run `50601267799` success。
- **真实生产浏览器**（`ego-browser` 任务空间 `colophon-073-acceptance`，真实 GitHub 登录 `GakkiLov3`，站点 `colophon-demo`，1440×900 默认）：
  - 中文浅色 `/app/#/site`：两个 `a.guide-link` 分别在「搜索引擎」「访问」标题行右侧，可见「查看教程 ↗」；`href` 分别为 `https://gakkilov3.github.io/colophon-demo/posts/colophon-search-console-guide/` 与 `.../posts/colophon-goatcounter-guide/`；`target="_blank"`、`rel="noopener noreferrer"`；`aria-label` 为「查看教程：搜索引擎设置（在新标签页打开）」/「查看教程：GoatCounter 接入（在新标签页打开）」；计算高度 `36px`、字号 `13px`、下划线、颜色 `rgb(28, 36, 31)`，`overflowX=false`；原有 Search Console 三步盒、`#seo-google` / `#seo-bing` / `#seo-robots` / `#gc-id` / `#gc-show` / `#gc-key` 与 13 条字段 hint 全部保留。
  - 英文浅色 `/app/#/site`（账号菜单切换 English）：链接变为「View guide ↗」，`href` 带 `/en/posts/...`；`aria-label` 为 “View guide: search engine setup (opens in a new tab)” / “View guide: GoatCounter setup (opens in a new tab)”；36px / 13px / `overflowX=false`。悬停时第一处链接颜色变为 `rgb(39, 92, 72)`（`--ok`）。
  - 英文深色（账号菜单选夜间）：`data-theme="dark"`；两处链接颜色分别 `rgb(164, 216, 182)`（hover）与 `rgb(238, 233, 220)`，均清晰可见；随后恢复浅色 + 中文。
  - 键盘 / 焦点：对 `a.guide-link` 聚焦并键盘 Tab / Shift+Tab 往返后 `:focus-visible` 生效，computed `outline: solid 2px rgb(39, 92, 72)`。
  - 外链点击：真实鼠标点击第一处链接后当前 App 标签仍为 `https://colophonapp.pages.dev/app/#/site`、`hash="#/site"`、`modal=false`、`guideBox=true`，未离开站点设置页（`target="_blank"` 由浏览器打开新标签）。
  - 390×844 中文浅色：两处链接均换到区块标题下方，`.section-head` `300×110`，链接 `70×36`、右缘 115 ≤ 390；`overflowX=false`，字段与引导盒仍在。
  - 新标签页打开四个教程 URL：标题正确、`h2` 5 / 5 / 6 / 6、`overflowX=false`（见上）。
  - 最终部署（`app-DMiR_cjl.js` / `colophon-shell-4e32271df4a3`）复验：中文浅色 `/app/#/site` 两个外链 `href` / `target` / `rel` / `aria-label` 不变，`overflowX=false`、Search Console 引导盒存在、无弹窗；「访问」区提示显示「在 GoatCounter 右上角账号名 → Preferences → API 里生成只读 key。不会写进仓库，只在这个标签页有效，关闭标签页后需重填。」；旧文案「刷新标签页就要重填」与「设置 → API」不再出现。
- **清理**：测试期间只切换过界面语言 / 明暗并最终恢复 `zh-CN` / `light`；未修改站点设置字段、未保存任何设置、未发布 App 内容、未切换主题；`colophon-demo` 仅由 MCP 渠道新增两篇教程。

## 3. 边界与清理

- 未改 Site 字段、选项结构、`core/`、MCP 工具逻辑、服务端、主题、模板仓或 0.7.2 全流程导览；`useApp` 无改动。
- App 仅拼接静态 HTTPS 地址，无运行时抓取教程、无追踪参数、无新增网络请求；外链点击不离开当前未保存表单页面。
- 只有 `colophon-demo` 新增教程（17 → 19 posts），其余 11 套示例站未变；`colophon-demo` 的既有 17 posts / 5 projects / 35 notes 未被改写。
- 未在真实 Windows / Edge / Firefox / Safari 或 VoiceOver 真机执行；无后端 / 服务端变更。
- **MCP 只读回归（本地 `0.7.3` / 16 工具）**：`tools/list` 与 0.7.2 一致（16 个工具）；`get_site colophon-demo` 返回 林小满 / Fuwari / 19 posts、5 projects、35 notes、pending 0；`validate` `ok:true`、`errors:0`、`warnings:0`、`issues:0`；逐站只读核对 12 套示例站：只有 `colophon-demo` 为 19 posts，其余 11 套（`colophon-fuwari` / `firefly` / `gyoza` / `whono` / `constructa` / `starfolio` / `misthaven` / `zaggonaut` / `multiterm` / `cactus` / `sphere`）均为 17 posts / 5 projects / 35 notes / pending 0，主题与人物不变。

## 4. 独立只读 subagent 对抗式复审

- 独立只读 subagent（session `ses_d6e63880affeMQIy350F72MesA`）审查 `965d06d..11a6b70`、工作区、部署与已发布教程，结论 **PASS**：无 High / Medium；确认 URL 契约与语言回退、两条真实 `<a>` 的 `target="_blank"` / `rel` / 可访问名称（含可见文案）与 `focus-visible`、390 换行、无网络请求 / 追踪、未改 Site 字段结构 / core / MCP / 服务端 / 主题 / 导览、版本与 changelog、部署资源与验收证据一致。
- 复审指出的 3 个 Low 已全部修复并回归：
  1. **GoatCounter key 生命周期文案错误**：两篇教程（zh/en）改为「刷新页面后仍保留，关闭标签页后需重填」；App `analytics.keyHint` 中文同步改为「只在这个标签页有效，关闭标签页后需重填」、英文同步澄清（`f5b208e`），新增静态断言；线上教程与 App 构建均已核对。
  2. **SEO 教程空格错误说法**：两篇 SEO 教程排查改为只提醒不要粘贴整个 `<meta>` 标签或引号（App 输入框会 `.trim()` 空白），线上核对旧说法消失。
  3. **验收目录版本顺序**：`docs/README.md` 的 0.7.x 行整理为 0.7.0 → 0.7.1 → 0.7.2 → 0.7.3。
- 3 个 Low 修复后由同一只读 reviewer 逐项复核：GoatCounter key 生命周期文案（App + 两篇教程 + 线上页面）**CLOSED**、SEO 教程空格说法（两篇教程 + 线上页面）**CLOSED**、`docs/README.md` 版本顺序 **CLOSED**；**最终结论 PASS，无剩余可验证问题**（仅注明本轮 tag / Release 属于发布流程收尾，非阻塞项）。

## 5. 最终提交 / CI / 部署 / tag / Release

- 最终代码提交：`697b77d`（功能）、`11a6b70`（可访问名称）、`f5b208e`（key 提示修正）；教程内容提交：`colophon-demo@7eaa91d`（修订 `c9b25af` 的文案）。
- 最终 App CI：`50578211924`（`697b77d`）、`50578450410`（`11a6b70`）、`50579169407`（`f5b208e`）、`50601267799`（`69617d1`）均 **success**；教程 Actions：`50577885688`（`c9b25af`）、`50579137509`（`7eaa91d`）、`50580017366`（`09a8fb6`）、`50600178185`（`323d859`）、`50601194450`（`0eddc03`）均 **success**。
- 最终 Cloudflare Pages 部署：`60b717d5`（`https://colophonapp.pages.dev`），资源 `assets/app-DMiR_cjl.js` / `assets/app-B0XMF_ih.css`、SW `colophon-shell-4e32271df4a3`；`colophon-demo` 线上最新提交 `0eddc03`，四篇教程页面 200。
- 最终验收文档提交即 `v0.7.3` tag 指向的提交；GitHub Release：`https://github.com/GakkiLov3/colophon/releases/tag/v0.7.3`。本地 `pnpm verify` exit 0、Landing 门禁与真实生产浏览器 / MCP 回归见 §1–§4。


## 后发布内容修正（2026-12-20，`v0.7.3` tag 之后）

用户复查两篇教程时发现中文 SEO 教程的站外链接错误：裸 URL 紧邻中文标点与文字时被 Markdown 自动链接吞入标点（例如 Bing 链接实际指向 `https://www.bing.com/webmasters），用`），同时人工复核补充了若干准确性问题。已通过 Colophon MCP 修正并发布：

- `colophon-demo` commit `09a8fb6a9dfb4fe604fe2f3bc637632ae9a33b48`（previous `7eaa91dd9b569765bc39a33a3e4c6fa001dd045b`，4 files：两篇主条目 + 两篇英文译文），`preview_changes` 4 条 update，`validate` `ok:true` / errors 0 / warnings 0 / issues 0，`publish confirm=true`；Actions run `50580017366` **success**；`get_site` 19 posts / 5 projects / 35 notes / pending 0，`lastRun` `09a8fb6` success。
- 四篇教程的所有站外 URL 改为显式 Markdown 链接；线上核对 `<article>` 内 10 处外部 `<a>` 的 `href` 与链接文字完全一致、无标点/文字混入（SEO zh / en 各 2 处，GoatCounter zh / en 各 3 处），5 个官方目标 URL 均 HTTP 200。
- 中文 SEO 教程：Google「请求建立索引」改为当前界面用语「请求编入索引」；中英文开头明确「不填验证码也能正常访问，搜索引擎仍可能自行发现收录；验证不是上线或收录前提」，避免误导。
- 两篇教程继续核对 App 实际控件与文案一致（保存主题设置、验证码字段、只读 API key、记住到本标签页 / 忘记、打开完整报表、GoatCounter 子域名与 sessionStorage 生命周期）；其余字段、选项、导览、core / MCP / 服务端 / 主题未改。
- 本次为已发布教程内容热修，不改变版本号；`v0.7.3` tag 仍指向发布时的 `7ee4094`。


## 后发布教程截图与实机界面校正（2026-12-20，`v0.7.3` tag 之后）

用户选择补 4–6 张关键界面截图后，使用真实生产浏览器（`ego-browser`，用户已登录的 Google Search Console / Bing Webmaster Tools / GoatCounter 账号）截取真实控制台界面，脱敏压缩后通过 Colophon MCP 上传并与正文同一次提交发布：

- `colophon-demo` commit `323d859ab01432495a061ebb26008616e811b847`（previous `09a8fb6a9dfb4fe604fe2f3bc637632ae9a33b48`，8 files：4 篇正文更新 + 4 张图片新建）；`preview_changes` 显示 4 条 post/update + 4 条 image/create；`validate` `ok:true` / errors 0 / warnings 0 / issues 0；`publish confirm=true`；Actions run `50600178185` **success**；`get_site` 仍为 19 posts / 5 projects / 35 notes / pending 0，`lastRun` `323d859` success。
- 4 张截图（均存 `public/uploads/`，随站点构建同步到 `/colophon-demo/uploads/` 与 `/colophon-demo/en/uploads/`，全部 HTTP 200 且字节一致）：
  - `guide-search-console-html-tag-2026-12-20.png`（242,965 bytes）：Search Console「验证所有权」窗口展开「其他验证方法 → HTML 标记」；插入 SEO 中英教程 Google 段落。
  - `guide-bing-meta-tag-2026-12-20.png`（140,392 bytes）：Bing Webmaster Tools「HTML Meta Tag」验证方式展开并显示 `msvalidate.01` meta 标签；插入 SEO 中英教程 Bing 段落。
  - `guide-goatcounter-signup-2026-12-20.png`（47,052 bytes）：GoatCounter 注册页（Account name / Site domain 说明）；插入 GoatCounter 中英教程第一步。
  - `guide-goatcounter-api-token-2026-12-20.png`（75,377 bytes）：GoatCounter「Add new API Token」表单，Name `colophon-studio`、仅勾选 `Read statistics`；插入 GoatCounter 中英教程第三步。
- 实机核对发现并修正的教程准确性问题：
  - GoatCounter 当前注册页字段是 **Account name**（决定 `https://[account-name].goatcounter.com`），不是「Site code / subdomain」；正文改为 Account name，并说明已有账号可在 Settings 页查看 Code。
  - GoatCounter API 实际位于右上角账号菜单 → Preferences → **API**（`https://<code>.goatcounter.com/user/api`），不是「Settings → API」；正文改为点击右上角账号名进入 Preferences → API（或直接打开 `/user/api`），在 Add new API Token 填 Name、Permissions **只勾选 `Read statistics`**、Access to sites 保持默认 `All sites`（或只选自己的站点）、点 Add new 生成并复制 token；明确无需 Record pageviews / Create sites / Update sites 等写权限。
  - SEO 中英教程补充「截图来自当前版本、后台界面可能更新」提示；四篇渲染页均含对应图片（`src` 为 `/colophon-demo/uploads/...` 或 `/colophon-demo/en/uploads/...`）、双语 alt 与图注；浏览器实测首图 `naturalWidth 1000`、显示宽 800（390 下 348，页面无横向溢出）。
- 隐私与清理：截图均裁掉 / 遮盖个人账号与站点标识（Google 头像裁出对话框、Bing 顶栏个人名称裁出对话框、GoatCounter 顶栏裁出且 `gakkilov3.goatcounter.com` 站点标签遮盖）；GoatCounter 页面仅填写表单未提交、未创建 token、未改动账号；Google Search Console 临时添加 `https://gakkilov3.github.io/colophon-demo/` 未验证资源用于取图后已通过「移除资源」删除（页面提示已成功移除）；Bing Webmaster Tools 临时添加 `https://gakkilov3.github.io/colophon-demo/` 未验证站点用于取图（未点击验证，站点保留在用户 Bing 账户中待按需移除）；未点击任何「验证」按钮。
- 本次同样为已发布教程内容热修，不改变版本号；`v0.7.3` tag 仍指向发布时的 `7ee4094`。


### 截图补充后的独立复审与 Low 收尾

- 同一只读 reviewer 复审 `323d859`（4 张截图 + 正文 + 验收文档），结论 **PASS**，无 High / Medium；隐私核验确认 4 张 PNG 无个人账号、邮箱、API key 或私有 token，发布副本与本地字节一致（sha256 匹配），GoatCounter API 页面仅显示空 token 列表与示例表单（`colophon-studio` + 仅勾选 `Read statistics`），无 EXIF / 文本元数据。
- 2 个 Low 已全部修复：
  1. **SEO 图注与正文矛盾**：图注原写「复制显示的 meta 标签」与正文「只复制 content 值」不一致；已通过 Colophon MCP 修正并发布 `colophon-demo` commit `0eddc033cd6d3809d342dfef1dbe1b67a099dc5f`（previous `323d859`，2 files：SEO zh/en），`validate` 0 issues，Actions run `50601194450` **success**；线上中英页面图注已改为「只复制 meta 标签里 content 的值 / copy only the value inside content…」，旧图注消失。
  2. **残留「Settings → API」**：App `analytics.keyHint` 改为「在 GoatCounter 右上角账号名 → Preferences → API 里生成只读 key… / Create a read-only key under your GoatCounter account name → Preferences → API…」（`69617d1`），`guides.test.ts` 锁定新文案并断言旧文案不存在；`pnpm verify` exit 0（Web 137 / Core 314 / MCP 82，SW `colophon-shell-4e32271df4a3`）；App CI run `50601267799` success；Cloudflare Pages 部署 `60b717d5`（`app-DMiR_cjl.js` / `app-B0XMF_ih.css` / SW `colophon-shell-4e32271df4a3`）；真实生产浏览器 `/app/#/site` 已加载最终 JS 并确认新提示出现、旧「设置 → API」消失、两个教程外链仍在、无横向溢出。`PLAN.md` 与验收文档的对应描述同步为账号菜单 → Preferences → API / `/user/api`；文档中仅保留一句「不是 Settings → API」的历史对比说明。
- 上述两项 Low 修复后由同一只读 reviewer 逐项复核：SEO 图注 **CLOSED**、残留「Settings → API」 **CLOSED**；线上中英页面、App 产物 `app-DMiR_cjl.js` / SW `colophon-shell-4e32271df4a3`、测试与工作区文档均核对一致；**最终结论 PASS，无剩余可验证问题**。本次为内容与文案热修，不改变版本号；`v0.7.3` tag 仍指向 `7ee4094`。
