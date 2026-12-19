# v0.6.10 后续非阻塞残留清理

> 日期：2026-12-19。对象：`v0.6.10` 发布后记录在案的剩余非阻塞技术项。本次为 `v0.6.10` 之后的维护提交，不新增版本号、不改动已发布的 `v0.6.10` tag 与示例站内容。

## 1. 已关闭的残留

| 残留 | 根因 / 处理 | 验证 |
|---|---|---|
| 工作台 `prefers-reduced-motion` 未覆盖伪元素（0.6.9 复审小注） | `web/src/styles.css` 全局 reduced-motion 规则改为 `*, *::before, *::after { transition: none !important; animation: none !important; }`，并合并 `.theme-card:hover` 到同一规则，删除重复的末尾媒体查询 | 构建产物 `assets/app-BXR--fMf.css` 确认存在 `@media(prefers-reduced-motion:reduce){*,*:before,*:after{transition:none!important;animation:none!important}...}`；`.theme-features summary:after` 的 160ms 过渡被覆盖 |
| Landing `copy-lint` 9 条 WARN（→ 0 FAIL / 0 WARN） | 去掉 3 组外链文案末尾的 6 个手打 `↗`；17 个纯装饰编号（hero 流程条 01–04、三步 01–03、Agent 步骤 01–04、能力卡 01–06）加 `aria-hidden="true"`，保留视觉编号并让读屏跳过装饰；移除 h1 上方 `lh-eyebrow` 与 #more 上方 `pill-label`；4 个 h2 缩短到 ≤7 词；同步 `.taste-skill/copy.md` 的 Story join（`and` → `then`）、spine / Draft 标题及 3→11 主题数据 | `copy-lint.mjs dist/index.html --kind software`：**0 FAIL / 0 WARN**（exit 0）；只剩 INFO 风格提示 |
| Landing `layout/check.mjs` raw exit 1（29 条 `edge-left` + 3 WARN） | 让 Atelier 自定义版式真正落到 12 栏线：`.section-head` 与 `.editor-grid` / `.owner-grid` 改为 `690fr/486fr` 或 `486fr/690fr` + `24px` gap（第二列起点对齐 x=834 / x=630）；`.steps` 改为 3 列 + 24px gap（起点 120/528/936），移除 step 左内边距；`.ed-body` / `.agent-step` / `.more-card` 使用与父级一致的实色背景，使带内边距的卡片正文被识别为盒内文案；`#how` 补一句说明消除 thin-section；为自定义区块声明语义 `data-family` 与 `data-own`；`.taste-skill/waivers.json` 清空为 `[]` | `layout/check.mjs ... --profile .taste/chrome --sizes 1440x900`：**exit 0，no findings，0 WARN**；hero 900px 高、h1 2 行 545×166@120,218 |
| `.taste-skill/copy.md` 数据陈旧 | 主题数 3→11；Draft #themes Body 列出全部 11 套主题；同步最新 H2 文案 | 与页面文案一致，copy-lint 的 copy-story 不再告警 |
| Hero 预览主题切换按钮 36px（低于 AGENTS §9 的 44px 触控基线） | `.lh-switch button` 原同时写了 `min-height:44px` 与后面的 `min-height:36px`，后者生效；移除 36px 覆盖、保留 44px，移动端 padding 适配 | 生产 1440 下三个切换按钮实测高度均 44px；全页可见 a/button/summary 中除大卡片链接与浮窗控件（另有测试）外，高度 <44px 的可见控件为 0；hero 900px 不变 |

## 2. 受影响文件

- `web/index.html`
  - 文案：缩短 #how `三步上线 / Live in three steps`、#agent `接上你的 AI 助手 / Bring your own AI agent`、#languages `每篇文章，都有自己的语言 / Every post speaks its language`、#more `写作发布，一站完成 / Write and publish in one place`；删除过时眉题/小标签与手打箭头。
  - 版式对齐（1440 下与 12 栏线一致，1024/768/390 响应式布局保持无横向溢出）。
  - 无障碍：17 个装饰编号补 `aria-hidden="true"`；语义化 `data-family` / `data-own`。
- `web/src/styles.css`：reduced-motion 覆盖伪元素。
- `web/index.html` 补充：`.lh-switch button` 移除重复 `min-height:36px`，触控高度统一到 44px。
- `web/.taste-skill/copy.md`、`web/.taste-skill/waivers.json`（空数组）。
- `AGENTS.md §9`、`PLAN.md §3.2.7`、`docs/README.md`、`docs/design-atelier.md`、`docs/acceptance-0.6.10.md` 同步当前口径。

## 3. 自动化门禁

- `pnpm --filter @colophon/web test`：**100 pass / 0 fail**。
- `pnpm --filter @colophon/web typecheck`、`pnpm exec tsc --noEmit --noUnusedLocals --noUnusedParameters`：通过。
- `pnpm --filter @colophon/web build`：通过；`node --check web/dist/app/sw.js`：通过；SW 缓存 `colophon-shell-218ab1225901`。
- `copy-lint.mjs dist/index.html --kind software`：**0 FAIL / 0 WARN**（exit 0）。
- `layout/check.mjs --url dist/index.html --profile .taste/chrome --sizes 1440x900`：**exit 0，no findings**。
- Core / MCP / themes 未改动；MCP standalone 仍为 0.6.10、16 tools、SHA-256 `73dd51bf15e27b8cec521575003e51bb88ae6d18cc05f4d6ddd0047f00608b8e`。

## 4. 真实生产浏览器与部署

- Web 部署最终预览：`https://7b4dfdf4.colophonapp.pages.dev` → 生产 `https://colophonapp.pages.dev`；生产 HTML 已包含新标题、`aria-hidden` 装饰编号、`data-family` / `data-own`，且无 `lh-eyebrow` / `pill-label` / `↗` 文本箭头；生产 CSS 确认含 `*::before/*::after` reduced-motion 覆盖，三个 hero 主题切换按钮实测 44px 高。
- ego-browser 生产（macOS Chromium）验证：
  - 1440×900 中文浅色：`scrollWidth=clientWidth=1440`，hero 高 900，7 个 h2 为最新文案，`.lh-eyebrow/.pill-label/.theme-features` = 0，可见 `↗` = 0，17 个装饰编号均为 `aria-hidden="true"`；对比浮窗 12 列表头 × 6 行额外能力可打开。
  - 1440×900 英文深色：`scrollWidth=clientWidth=1440`，hero 高 900，7 个英文 h2 为最新文案。
  - 1024×768、768×1024、390×844 中文浅色：均 `scrollWidth=clientWidth` 无横向溢出，11 张主题卡与对比浮窗保留。
  - 截图：`docs/acceptance-0.6.10-residuals/landing-how-editor.png`、`landing-more.png`、`landing-themes.png`、`landing-modal.png`、`landing-mobile.png`。
- 平台覆盖边界（非代码缺陷，无法在本机消除）：Edge / Firefox / Windows 未安装或无实机；Safari 原生「添加到程序坞」与认证态浏览器原生安装对话框未自动化实机验证（延续 `docs/acceptance-0.6.0.md` 真实边界记录；macOS Chromium 的全量验证成立）。

## 5. 后续修订：对比表基础能力行

按用户要求，主题功能对比表最末固定新增「Colophon 基础能力 / Colophon core capabilities」行：11 套主题全部 ✓，小字卖点 `全系标配：文章、作品、小笺、搜索、分享、归档、多语言、RSS…`；与 6 项额外能力之间以 2px 墨色顶边与淡色底纹清楚分隔，末行始终为 `tbody` 最后一行，横向滚动时首列 sticky 与底色保持完整。`copy-lint` 0 FAIL / 0 WARN、layout check exit 0 / no findings；浏览器实测 7 行 / 末行 11 个 ✓ / 桌面与 390 无溢出；生产部署 `https://8ea43c84.colophonapp.pages.dev`（生产已验证），截图 `caps-base-row.png`。


## 6. 后续修订：App Theme 页功能对比浮窗

- `web/src/pages/Theme.tsx` 移除每张主题卡内的 `<details class="theme-features">` 下拉清单，新增「对比全部主题功能 / Compare all theme features」入口；`web/src/components/ThemeComparisonDialog.tsx` 复用共享 `Modal`（portal、焦点陷阱、Escape / 遮罩 / 关闭、焦点归还），表格由 `app.themes` 与 `app.themeCapabilities` 动态生成：11 套主题列（固定表头含本地截图、名称、定位、示例站外链）、6 行额外能力、末行固定「Colophon 基础能力 / Colophon core capabilities」（全部主题 ✓ + 小字卖点），带 2px 墨色分割线、淡色底纹、横纵滚动与 sticky 首列 / 表头；中英 / 明暗自适应。
- `web/src/lib/theme-thumb.ts` 将全部 11 套主题预览扩展到本地 `/landing/theme-<id>-light.png`，不再依赖 GitHub raw 远程缩略图；`web/test/theme-thumb.test.ts` 覆盖 11 套主题的 1440×900 本地截图。
- 验证：`pnpm --filter @colophon/web test` 100 pass / 0 fail；typecheck、strict unused、web build、`node --check web/dist/app/sw.js` 通过；Landing `copy-lint` 0 FAIL / 0 WARN、layout check exit 0 / no findings。独立浏览器 harness（复用真实组件与样式）在 1440×900 / 390×844 下验证：7 行（末行 `theme-compare-base-row`）、11 列、末行 11/11 ✓、2px 顶边与色差、初始焦点在关闭按钮、Escape 关闭并能重开、横纵滚动与 sticky 首列、无页面横向溢出；11 张本地主题截图全部加载（1440×900）。截图：`docs/acceptance-0.6.10-residuals/app-theme-compare.png`。
- 生产发布：推送 `306edd6..ee2379f` 到 `main`，wrangler 预览 `https://1d7c5f56.colophonapp.pages.dev` → 生产 `https://colophonapp.pages.dev`。
- 生产验证：`/app/` 入口 `assets/app-BnbY0eRE.js` + `assets/app-nbQJOjJU.css`；JS 包含 `theme.compareOpen` / `.theme-compare-base-row` 与 `theme-firefly-light.png`、`theme-multiterm-light.png` 等本地缩略图路径，CSS 包含 `.theme-compare-modal` / `.theme-compare-base-row` 且已无 `.theme-features`；`/landing/theme-firefly-light.png` 返回 200。
- 真实生产浏览器（ego-browser 登录态，macOS Chromium）：`/app/#/theme` 11 张主题卡、`.theme-features = 0`，点击「对比全部主题功能」打开浮窗：11 列 × 7 行，末行 `Colophon 基础能力` 11/11 ✓，顶边 `2px`，11 张本地截图全部加载（1440×900），1440 无横向溢出；Escape 关闭后可重开；390×844 下弹窗打开、`scrollWidth=clientWidth=390`、基础能力行 11/11 ✓；截图 `docs/acceptance-0.6.10-residuals/app-theme-compare-prod.png`。
- 未改动：换主题的选择 / 保存流程与主题网格布局仅给出设计计划，待确认后再实施。
