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

## 7. 后续修订：Theme 页先选择、显式保存与可搜索主题选择器

按用户确认的 UX 设计计划实施，不改版本号与已发布 tag。

### 7.1 交互与结构

- **页面结构**（`web/src/pages/Theme.tsx`）：移除整页铺开的主题卡片网格；页面改为「当前主题摘要卡（缩略图 / 名称 / 定位 / 描述 / 更换主题 / 对比全部主题功能 / 演示 / 更新主题文件）→ 待保存选择条（仅选了新主题后出现）→ 成功提示 → 主题设置卡」。主题设置始终紧跟当前主题摘要，不再被长主题列表推到底部。
- **显式保存**：打开选择器点击候选主题只调用本地 `pickTheme` 更新 `pendingThemeId`，不调用 `switchTheme` / `updateOptions`；只有待保存条上的「保存并切换主题」触发一次 `app.switchTheme(pendingTheme.id)`（`createThemeActionGate` 单飞锁 + `themeSwitching` 状态防双击重复调用），成功后清空候选并显示「主题已保存并开始部署，约一分钟后生效。」；失败保留候选与当前主题，可重试或取消。
- **选择器**（`web/src/components/ThemePickerDialog.tsx` + `web/src/lib/theme-picker.ts`）：基于共享 `Modal`（portal / 焦点陷阱 / Escape / 遮罩 / 焦点归还）；打开自动聚焦搜索框；支持按名称 / 定位 / 描述 / 能力中英文与 key 搜索；按 6 项额外能力单选筛选；显示 `显示 X / Y 套主题`、空态和清除筛选；左侧紧凑列表（双列缩略图卡片，当前 / 已选择 badge，`aria-pressed`），右侧详情（大图、定位、描述、演示外链、全部基础能力提示、额外能力列表）。11 套主题本地截图，不依赖 GitHub raw；`theme-thumb.ts` 仍为全部 11 套本地图。
- **设置锁定**：存在待保存候选或切换进行中时，设置卡显示对应锁定说明并 `disabled` 字段集与保存设置按钮，待保存条提供取消选择 / 保存切换；当前主题设置未保存时禁止打开选择器并显示「先保存当前主题设置，再更换主题。」，避免同时存在两个待保存来源。离线时保存按钮禁用并说明原因，取消选择仍可用。
- **对比浮窗联动**：`ThemeComparisonDialog` 新增当前 / 已选择列 badge，与 Landing 保持一致的表结构（动态主题列 + 额外能力行 + 固定末行基础能力）。
- **离开守卫**：待保存主题选择计入 `useUnsavedGuard` 的 dirty；不提供保存并离开（`save` 为 `undefined` → `UnsavedGuardSnapshot.canSave=false`），`UnsavedChangesDialog` 隐藏「保存并离开」，显示「继续纠结 / 放弃选择并离开」，并使用主题专属提示文案；切换 / 更新主题文件进行中 `locked=true`，仅显示「正在保存并部署主题」与「留在此页」，拒绝保存或放弃；站内链接 / 浏览器历史 / 关闭刷新仍由同一守卫拦截。其它表单（帖子、作品、小笺、资料、站点、主题设置）保留原「保存并离开」行为。
- **浮层栈与焦点**：`useModalFocus` 采用 modal 栈，仅栈顶实例处理焦点重定向 / Escape / 焦点归还；主题选择器打开时由浏览器前进后退触发守卫弹窗不会互相抢焦点。关闭选择器即重置搜索与筛选，重开不闪旧结果；取消或切换成功后焦点回到「更换主题」或当前主题标题（按钮禁用时）；主题列表项 `aria-label` 含定位；更换主题禁用原因可见并由 `aria-describedby` 关联；更新按钮不再用 `aria-label` 覆盖可见 / busy 文案。
- **微调**：`.theme-role` 颜色从 `var(--accent)`（浅色下对比度不足）改为 `var(--ok)`；移除旧 `theme-features` 孤儿样式、`theme.use` / `theme.compareNote` 文案 key；修正移动端 `.modal.theme-picker-modal` / `.modal.theme-compare-modal` 选择器特异性使 94vh 与紧凑 padding 真正生效；统一 `themeRole` / `themeDescription` / `themeFloorSupport` helper 与空 floors 边界。

### 7.2 本地验证

- `pnpm --filter @colophon/web test`：**110 pass / 0 fail**（新增 `web/test/theme-picker.test.ts` 覆盖点选当前取消候选、搜索、能力筛选、额外能力排序 / 地板计数、100 套主题搜索筛选、角色 / 描述本地化回退、切换开始条件、失败保留候选、单飞锁并发与异常恢复；`web/test/unsaved-guard.test.ts` 新增无保存函数时 `canSave=false` / 不会保存并离开 / 文案与 discard，以及切换中 `locked` 仅允许留下的用例）。
- `pnpm --filter @colophon/core test`：**293 pass / 0 fail**（24 files；含 GraphQL 批量读取主题文件、二进制回退 REST、混合提交文本内联 tree、删除项与并发 / 历史回归）；`pnpm --filter @colophon/mcp test`：**70 pass / 0 fail**（fake GitHub 支持 inline tree content）；`pnpm verify` 本地全绿（Web 110 / Core 293 / MCP 70，`check-arch: OK (22 core files)`）。
- `pnpm --filter @colophon/web typecheck`、`pnpm --filter @colophon/core typecheck`、`pnpm --filter @colophon/mcp typecheck`、Web / Core / MCP strict unused、`pnpm --filter @colophon/web build`（修复 `floors.total > 0` 边界后的最终 SW 缓存 `colophon-shell-6d1a3bec1ef7`，入口 `assets/app-CBd48zlK.js` / `assets/app-CDskevUb.css`；前序功能验收构建为 `colophon-shell-d1e4541cfbd2` / `app-C0t0T3J9.js`）、`node --check web/dist/app/sw.js` 通过。
- Landing `copy-lint` 0 FAIL / 0 WARN、layout check exit 0 / no findings（Landing 源文件未改）。
- 本地浏览器 harness（真实 `Theme` / `ThemePickerDialog` / `ThemeComparisonDialog` / `UnsavedChangesDialog` 与样式，1440×900 + 390×844）：
  - 初始：当前主题 Fuwari，`.theme-grid=false`、`.theme-features=0`，设置卡紧邻当前主题卡，4 个当前主题操作按钮，横纵无溢出。
  - 选择器：`role=dialog`，搜索框自动聚焦，11 项，结果 `显示 11 / 11 套主题`，6 个能力筛选 + 全部，搜索 `constructa` 得 1 项，`文章目录` 筛选得 3 项（Fuwari / Astro Cactus / Firefly），无结果空态与清除筛选正常；点击 Firefly 后详情 / 状态更新为已选择未保存、Fuwari 仍为当前，`window.__calls` 仍为 0（未调用 switchTheme / updateOptions）；Firefly 列表项 `aria-label` 含定位「功能旗舰」。
  - 待保存：关闭选择器出现待保存条「已选择 Firefly，尚未保存 / 当前使用：Fuwari / 点击保存并切换主题才会替换主题文件并触发部署，约 90–120 秒，开始后无法取消。」；设置字段集 disabled 并显示锁定说明；取消选择后恢复、调用数仍为 0。
  - 保存：程序化连续点击保存两次仅记录一次 `switchTheme("firefly")`，450ms 后当前主题变 Firefly、待保存条消失、成功提示出现、设置解锁、焦点回到「更换主题」。
  - 离开守卫 / 双 Modal：选择器打开时触发守卫弹窗位于栈顶且焦点在守卫框；Escape 仅关闭守卫框，焦点回选择器搜索框，候选保留；再次 Escape 关闭选择器；存在待保存选择时点击站内链接只有「继续纠结 / 放弃选择并离开」两按钮、无保存并离开，默认按钮行为正确。
  - 切换中离开锁定：模拟 `themeSwitching` 期间点击导航仅显示「正在保存并部署主题」与「留在此页」，无保存 / 放弃按钮；取消与保存按钮期间 disabled；设置锁显示切换中文案。
  - 离线与焦点：离线时候选保存 disabled 并提示离线原因，取消仍可用；取消后焦点回当前主题标题（按钮禁用 fallback）。
  - 设置未保存：切换 RSS 开关后显示「先保存当前主题设置，再更换主题。」且更换主题按钮 disabled。
  - 对比浮窗：11 列 × 7 行，末行基础能力 11/11 ✓。
  - 390×844：`scrollWidth=clientWidth=390`，当前主题卡宽 342，设置卡起点 y=778；选择器高 793.36px（94vh）、padding `16px 14px 12px`；对比浮窗高 793.36px、padding `16px 12px 12px`，11 项可见，无横向溢出。
- 截图证据：`docs/acceptance-0.6.10-residuals/theme-page-initial.png`、`theme-picker-dialog.png`、`theme-pending-bar.png`、`theme-pending-leave-guard.png`、`theme-page-initial-390.png`、`theme-picker-390.png`、`theme-ux-mobile-compare.png`。

### 7.3 审查与生产验收

#### 7.3.1 独立只读对抗式复审

- 首轮复审（只读 subagent）：**FAIL**（2 High / 3 Medium / 若干 Low）：① 未跟踪的 CI/文档/截图会破坏提交与 CI；② `ThemePickerDialog` 与离开守卫同时打开时两个 modal 的焦点陷阱互相重定向；③ 切换进行中可点「放弃选择并离开」导航而提交继续；④ 双渠道验收占位与截图未跟踪；⑤ 新状态机缺少自动化测试；Low：孤儿 i18n key / CSS、加载中文案误导、移动端 modal 特异性失效、列表 `aria-label` 缺定位、取消/成功后焦点落 body、禁用原因不可达、更新按钮 `aria-label` 覆盖 busy 文案、`saveOptionsFirst` 提到不存在的撤销、选择器重开闪旧结果、重复 helper / 空 floors 边界。
- 已关闭：
  - High-2：`useModalFocus` modal 栈（仅栈顶处理 focusin / Escape / 焦点归还）；本地 harness 与生产验证双 modal 栈顶、Escape 分层关闭、焦点回搜索框。
  - Medium-3：`themeSwitching` + `unsaved-guard` `locked` 模式；切换中仅「留在此页」，拒绝 discard/save；`createThemeActionGate` 保证双击单次调用、失败保留 pending；`pendingAfterSwitchOutcome` 等纯函数补单测。
  - Medium-4：真实生产浏览器 + 生产 MCP 双渠道验收完成（见 7.3.2）；新截图随本提交纳入。
  - Medium-5：`theme-picker.ts` 抽出 `themeRole` / `themeDescription` / `canStartThemeSwitch` / `pendingAfterSwitchOutcome` / `createThemeActionGate` 并补状态转移 / 并发 / 异常测试；`unsaved-guard.test.ts` 补 locked 用例；Web 测试 110。
  - Low：删除 `theme.compareNote` 与孤儿 `.theme-compare-*bar/btn/note` CSS；新增 `theme.loadingThemesShort` / `theme.switchingLock` / `theme.switchingLeaveMessage` / `guard.lockedTitle` / `guard.stayHere`；修正移动端 `.modal.theme-picker-modal` / `.modal.theme-compare-modal` 选择器（390 宽实测 793.36px / 紧凑 padding）；列表 `aria-label` 加定位；取消/成功焦点回「更换主题」/标题 fallback；更换按钮禁用原因可见 + `aria-describedby`；更新按钮去掉 `aria-label` 覆盖；`saveOptionsFirst` 改为「先保存当前主题设置」；关闭选择器即重置筛选；统一 `themeRole` / `themeDescription` / `themeFloorSupport`。
  - High-1：未暂存用户并行的 CI / AGENTS / package.json / 拆分文档 / 脚本；本提交只包含本功能及明确依赖的新组件、测试、截图、验收文档，远程旧 CI 所需文件齐全；验收文档不引用未跟踪文件。
- 修复后闭环复审（只读 subagent，基于修复后的工作区、测试与生产证据复核）：**PASS**——确认上一轮 2 High / 3 Medium / 功能性与文档类 Low 全部关闭，未发现新的 High / Medium 缺陷。非阻塞观察：① 验收边界措辞已补充说明共享 Core 改动不在 MCP 生产写入侧单独复测（见 7.3.2 边界）；② `floors.total === 0` 时选择器核心能力文案不一致已在最终构建中补 `floors.total > 0 &&` 守卫并重建部署（见 7.2 / 7.3.2）；③ `theme-picker.ts` 的 `role/roleEn` 拼接重复为无害代码，不影响行为。

#### 7.3.2 真实生产验收（双渠道）

- **生产部署**：功能验收构建入口 `assets/app-C0t0T3J9.js` / `assets/app-CDskevUb.css`，SW 缓存 `colophon-shell-d1e4541cfbd2`（wrangler 预览 `https://3fbf7f58.colophonapp.pages.dev`）；闭环复审后补 `floors.total > 0` 守卫并重建最终构建入口 `assets/app-CBd48zlK.js` / `assets/app-CDskevUb.css`，SW 缓存 `colophon-shell-6d1a3bec1ef7`，wrangler 预览 `https://7b2a4e80.colophonapp.pages.dev` 已晋升生产 `https://colophonapp.pages.dev`。生产 `/app/` 实际加载 `app-CBd48zlK.js`；生产浏览器最终轻量回归：主题页当前 Fuwari、计数正常、选择器 11 项、核心能力行「含全部 11 项 Colophon 基础能力」、无横向溢出、关闭选择器后无待保存条。前序生产浏览器主流程在 `app-C0t0T3J9.js` 上完成（两版仅差 `floors.total === 0` 理论分支守卫，其余代码与 110 项测试一致）。
- **真实生产浏览器（ego-browser，macOS Chromium，已登录 `GakkiLov3/colophon-demo`，p3）**：
  - 初始 Theme 页：当前主题 Fuwari，单页不再铺主题网格；选择器 11 项、本地截图、搜索 / 6 项额外能力筛选、选择 Firefly 仅在待保存条出现（`已选择 Firefly，尚未保存` / 当前 Fuwari），不发生提交；待保存时主题设置锁定；对比浮窗 11 列 × 7 行、末行基础能力 11/11 ✓；截图 `theme-ux-prod-pending.png`。
  - 双 Modal / 离开守卫：选择器打开时浏览器历史触发离开守卫，守卫位于栈顶且聚焦；Escape 仅关闭守卫，焦点回选择器搜索框，再 Escape 关闭选择器，候选保留；截图 `theme-ux-prod-dual-modal.png`。
  - 切换中锁定：点击保存并切换后立即尝试站内导航，只出现「正在保存并部署主题」与「留在此页」，无放弃 / 保存按钮；页面保持主题页；截图 `theme-ux-prod-locked-guard.png`。
  - 保存 Firefly（真实提交 + 部署）：双击保存只产生一个提交 `cb0acf3269a208ed362705d00a56d0355f9d5a55`（`colophon: switch theme to firefly`），耗时约 47,316 ms；GitHub Actions run `50492906902` **success**；生产站点 `https://gakkilov3.github.io/colophon-demo/` 返回 200 且首页可见 `firefly` 主题标记（3 处）；App 侧栏内容计数仍 17 篇文章 / 35 条小笺 / 5 个作品；成功提示「主题已保存并开始部署，约一分钟后生效。」、待保存条消失、设置解锁，焦点回「更换主题」。
  - 恢复 Fuwari：选择 Fuwari（仅待保存）→ 保存，耗时约 35,104 ms，提交 `71ae61e82354e6bee53fc3923e3bd3e07df14390`（`colophon: switch theme to fuwari`）。GitHub Actions run `50493099219` **failure**：`Cannot find module .../scripts/colophon-base.mjs`——生产验收发现的真实底层缺陷（见下）。
  - 修复后更新主题文件：点击「更新主题文件」，切换中设置锁显示「正在保存并切换主题，完成前暂时不能编辑主题设置。」、按钮 disabled；耗时约 39,942 ms，显示「已更新，约一分钟后生效。」；提交 `36a9f8f7027c46a8c1725c53943680dd5be7d255`（`colophon: update theme fuwari`）恢复 `scripts/colophon-base.mjs`；Actions run `50493628181` **success**；生产站点 HTTP 200，`<title>林小满 - 半满 · 设计、代码，和一些没想好的事。</title>`；demo 恢复 Fuwari。
- **生产验收发现并修复的底层问题**：
  - **GitHub secondary rate limit**：Firefly 主题 250 文件（236 文本 + 14 二进制）；旧实现读取时并发 GET 250 个 blob、提交时并发 POST 250 个 `/git/blobs`，生产触发 HTTP 403 `You have exceeded a secondary rate limit`（`retry-after: 60`）。修复：`core/src/themes.ts#getThemeFiles` 每批 50 个文本 Blob 串行 GraphQL 取 `text/isBinary`，二进制或 GraphQL 不可用才回退 REST `/git/blobs/{sha}`（`mapLimit` 4）；`core/src/publish.ts#commitOnce` 文本文件以 `content` 内联写入 `git/trees`，仅无法无损 UTF-8 解码的二进制走串行 `/git/blobs`（`decodeUtf8Base64` + 含 NUL / round-trip 校验）。配套 fake GitHub（`mcp/test/fake-github.ts`）与 Core 测试（293 pass），生产实测 Firefly 切换从 403 失败变为 47.3s 成功。
  - **切换 / 更新主题文件缺少 `scripts/colophon-base.mjs`**：主题仓 `fuwari`、`sphere`、`cactus` 三套 `rewriteBase: true` 主题漏带该脚本；从其他主题切回时旧主题清理会删除站内脚本，导致 Pages 构建失败。修复：`colophon-themes` 提交 `2aa8b19`（`fix: ship base-path rewrite helper with Fuwari, Sphere and Cactus`）为三套主题补齐脚本；Theme CI run `50493553557` **success**；生产浏览器通过「更新主题文件」将脚本同步回 `colophon-demo`（提交 `36a9f8f`），Actions 成功。
- **Colophon MCP 生产回归**（独立从 `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs` 下载运行，SHA-256 `5826e934708c3a47fe5d0278f8f58eb89100cdf7aa450adf8c69ddbef703158c`，与 `web/public/mcp/colophon-mcp.mjs`、`web/dist/mcp/colophon-mcp.mjs` 一致）：
  - `serverVersion`: `0.6.10`；`tools/list` **16** 个工具，工具名与 0.6.0 契约一致；`list_templates` 返回 **11** 主题（fuwari / sphere / cactus / firefly / gyoza / whono / constructa / starfolio / misthaven / zaggonaut / multiterm），`capabilityCatalog` **17** 项（11 floor + 6 extra）；Firefly 能力含 `search` / `share` / `github.cards` / `notes` / `projects.detail` 等地板。
  - `validate GakkiLov3/colophon-demo`: `ok=true`, `issues=0`。
  - `get_site` 全量 12 套示例站：`colophon-demo`、`colophon-fuwari`、`colophon-sphere`、`colophon-cactus`、`colophon-firefly`、`colophon-gyoza`、`colophon-whono`、`colophon-constructa`、`colophon-starfolio`、`colophon-misthaven`、`colophon-zaggonaut`、`colophon-multiterm` 全部 `error=null`、profile `林小满`、**17 posts / 5 projects / 35 notes**，主题 id 与站点一一对应；`colophon-demo` 的 `lastRun` 为 `completed/success`，sha `36a9f8f`。
  - 本地 MCP standalone 已同步：`mcp/dist/colophon-mcp.mjs`、`web/public/mcp/colophon-mcp.mjs`、`web/dist/mcp/colophon-mcp.mjs`、`~/.config/colophon-mcp/server.mjs` 同一 SHA `5826e934708c3a47fe5d0278f8f58eb89100cdf7aa450adf8c69ddbef703158c`；`node ~/.config/colophon-mcp/server.mjs --version` 输出 `0.6.10`；`magpie library sync` 成功。
- **验收边界**：本功能属纯浏览器呈现（选择器 / 设置锁 / 离开守卫 / 焦点 / 移动端样式），无新增 MCP 协议变化；MCP 侧验证 0.6.10 / 16 工具 / 11 主题 / 能力目录 / 全量 12 站只读契约与 `validate`。本提交同时包含共享 Core 改动（`core/src/themes.ts` 批量读取与 `core/src/publish.ts` 文本内联 tree），MCP 的 `set_theme` / `publish` 共用同一 Core；生产端到端写入通过工作台浏览器渠道完成，MCP 生产侧未单独执行写入，仅做只读回归，并由 Core 293 项测试与 MCP 70 项测试覆盖共享 Core 行为。Edge / Firefox / Windows 与 Safari 原生安装边界延续 0.6.0 / 0.6.10 记录，不冒充实机通过。

#### 7.3.3 结论

Theme 页「先选择、显式保存、可搜索主题选择器、设置紧随当前主题」UX 修订已完成并通过本地门禁、真实生产浏览器流程（选择不部署 → 显式保存单次部署 → 双 modal / 锁定守卫 → 切 Firefly 与恢复 Fuwari → 修复主题文件更新）及生产 MCP 全量只读回归；生产验收发现的 rate-limit 与主题脚本遗漏已一并修复并记录。不改变已发布的 `v0.6.10` tag / 版本号，作为 0.6.10 后续维护提交交付。独立只读 subagent 闭环复审结论：**PASS**（2 High / 3 Medium / 功能性与文档类 Low 全部关闭，无新增阻塞项）。维护提交 `0004024ac29861d513576a9476e7230243eb7ccd`（`feat(web): refine theme selection UX and harden theme file writes`），App CI run `50494832870` success；关联 `colophon-themes` 提交 `2aa8b19`（Theme CI `50493553557` success）；`colophon-demo` 最终更新主题文件提交 `36a9f8f`（Actions `50493628181` success）。
