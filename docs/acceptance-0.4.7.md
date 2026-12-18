# Colophon 0.4.7 验收记录：剩余非阻断问题收口

> 文档状态：历史记录（对应版本快照）；当前定位与有效规则以 [AGENTS.md](../AGENTS.md)、[PLAN.md](../PLAN.md) 为准，文档索引见 [docs/README.md](./README.md)。

> 日期：2026-12-17。范围：把 0.4.5 / 0.4.6 交付后登记的剩余非阻断问题打包进一个小版本修完，仍按「实现 → 自动检查 → 独立 subagent 对抗式验收 → 真实生产环境本机 ego-browser 验证 → 最终报告」执行。

## 1. 结论与提交

**0.4.7 完成并上线**；每个修复项均有对应代码、测试/检查或生产实测证据。独立对抗式验收结果见 §3。

| 仓库 | 提交 | 说明 |
|---|---|---|
| App `GakkiLov3/colophon` | `e299a36` + `9ad3799` | 保存中 inert 锁背景、历史前进/后退栈追踪、反馈提交 helper/版本测试、清理死文案/样式、落地页演示链接统一；`9ad3799` 去掉对话框未用 import（strict unused 通过） |
| App `GakkiLov3/colophon` | `e96c36f` | 审计失败项修复：历史条目索引优先用 Navigation API 真实序号并保留 `history.state` 索引、缺 state/旧浏览器安全降级不连续后退、同条目合成 hashchange 不漂移；保存失败/冲突后焦点恢复到触发元素或主内容区；`focus-field` 自检跳转走守卫；新增 `history-index` / `saving-lock` 单测（Web 78 tests） |
| 主题 `GakkiLov3/colophon-themes` | `1cf56b2` | Cactus/Sphere/共享层本地化、小笺热力图初始对齐最近日期、KaTeX/Fontsource 只打包 woff2、多语言 `_astro` 初步去重 |
| 主题 `GakkiLov3/colophon-themes` | `dac3b06` | checker 新增视频 title/任务标签本地化、woff/ttf 清理与非默认语言无 `_astro` 副本回归断言 |
| 主题 `GakkiLov3/colophon-themes` | `92ff9f6` | 审计失败项修复：按归一化内容 SHA-256 跨 hash 文件名去重根 `_astro`、改写 Vite 运行时 preload helper 的语言 base 到站点根（不碰页面链接 helper）、相对引用/旧文件名重写；checker 增加 ja 映射、全部任务复选框、内容重复与运行时 helper/modulepreload 目标断言 |
| 独立模板 `colophon-theme-template` | `4660afa` | 同步 0.4.7 主题与多语言资源修复（Actions `49969171846` success） |
| `colophon-demo`（Fuwari 官方演示） | `fb72182` | 同步 0.4.7 主题与多语言资源修复（Actions `49969156611` success） |
| `colophon-cactus` | `ec2f4ed` | 同步 0.4.7 主题与多语言资源修复（Actions `49969161774` success） |
| `colophon-sphere` | `075ca6e` | 同步 0.4.7 主题与多语言资源修复，并同步 `preview:network` 脚本（Actions `49969166201` success） |

- App 生产部署：`e299a36` → `https://ec2710af.colophonapp.pages.dev`，`9ad3799` → `https://2810b63b.colophonapp.pages.dev`，最终 `e96c36f` → `https://184ab1c6.colophonapp.pages.dev`，别名 `https://colophonapp.pages.dev`；CI `49962650231` / `49964860015` / `49969590402` 均 **success**。
- 主题仓 Theme Contract CI：`1cf56b2` `49962644032`、`dac3b06` `49962981332`、`92ff9f6` `49969104893` 均 **success**。
- 测试站 `GakkiLov3/colophon-04-test`：审计探针误写入的 footer 改动已用正常新提交 `429acd9` 恢复（不重写历史）；`src/data/site.json` identity 回到父提交原值。
- 历史演示仓收口：`colophon-fuwari`、`colophon-demo-legacy`、`colophon-theme-fuwari-legacy` 均已 `archived=true` 且 `has_pages=false`（`https://gakkilov3.github.io/colophon-fuwari/` 现为 404）；当前活跃的 `colophon-demo` / `colophon-cactus` / `colophon-sphere` / `colophon-theme-template` 未归档，正常部署。

## 2. 修复项与验收标准

### 2.1 App（提交 `e299a36`）

| 遗留项 | 实现 | 验证 |
|---|---|---|
| 保存中遮罩只挡鼠标、不锁键盘焦点 | `UnsavedChangesDialog` 在 `snapshot.saving` 时给 `.app` 除 `.conflict-backdrop` 外的直接子元素加 `inert`，完成后恢复原有状态；`.guard-saving` 加 `ref`、`role=status`、`tabIndex=-1` 并聚焦；`.guard-saving:focus` 不显示多余 outline | `unsaved-guard.test.ts` 10+ 状态机用例；本地 `ego-browser`（CDP 暂停 GitHub API 请求于 Request 阶段）与生产 `ego-browser` 均观察到 `.guard-saving` 可见、焦点在其上、`.topbar`/`.body`/`.skip-link` 均 `inert=true`、尝试聚焦 `#footer` 后焦点仍在 guard；暂停请求随页面关闭中止，未写入仓库 |
| 浏览器前进/后退确认取消或确认时改写/重压历史栈 | `useUnsavedGuard.ts` 追踪条目序号（`e96c36f` 起优先 Navigation API `currentEntry.index`，同时保留 `history.state.__colophonGuardIndex`）；被拦截的遍历按真实 delta `history.go(-delta)` 恢复原条目，确认后沿原 delta 到达目标；缺方向信息时退回原地恢复原 URL/索引，绝不连续 `history.back()` 离开应用；`App.tsx` / `session.ts` / `useApp.ts` 的 `replaceState` 保留 `history.state` | `local047_history_out.json`：4 条历史下 back 拦截 → cancel → discard 到 index 2 → forward 回 index 3；`history.go(-3)` / forward / dirty forward 拦截均保持栈（`history.length` 全程 6）。生产 `prod047_app_out.json`：`studioPostNav.len=8`、backPrompt 恢复 `idx=3`、cancel `idx=3`、discard `idx=2`、forwardPrompt 恢复 `idx=0`、discard `idx=1`，`studioStackPreserved=true`；`e96c36f` 复审又验证旧条目缺 state、合法 traversal、clean 导航、站内链接放弃 push 与保存中异步成功 |
| 审计 F1：旧条目缺 `__colophonGuardIndex` 时链式后退跳过确认并离开应用（Medium） | 新增 `history-index.ts`：`readNavigationApiIndex` / `resolveIncomingIndex` 优先采用浏览器当前文档真实条目序号；`useUnsavedGuard.ts` 初始化、恢复、合法 traversal、clean 导航与 `allowedHash` 全部统一 `syncIndex`；移除会误判 push/traversal 的 popstate 逻辑；同条目 `replaceState` 后合成 hashchange 不递增；无 Navigation API 且条目缺 state 时 `restoreHashInPlace` 原地恢复，不调用 `window.history.back()`；`focus-field.ts` 自检跳转改走 `navigateHash` | 本地与生产 `ego-browser`（拦截所有写请求）：旧条目 state 清空并 reload 后连续 Back 4 次均停在 `#/posts/hello-world` `idx=2` `len=4` `modal=true`、`h1=编辑文章`，不再离开；禁用 `window.navigation` 降级探针单次/重复 Back 同样停在原页并显示 modal；取消保持 hash/idx/len，放弃按原栈到目标；新建 `history-index.test.ts` 3 用例通过 |
| 审计 F2：保存失败或冲突关闭后焦点落到 `body`（Low） | `UnsavedChangesDialog.tsx` 新增 `restoreFocusAfterSave`：保存结束清理 inert 时记录触发焦点，用 `MutationObserver` 等 `.conflict-modal` 关闭，再仅在当前焦点为 `body` 时恢复触发元素或 `#main-content`，不抢已有焦点；`saving-lock.ts` 抽出背景锁定排除冲突弹窗、焦点恢复纯决策 | 本地与生产 `ego-browser`：保存中 `.skip-link/.topbar/.body` 均 inert、焦点在 `.guard-saving`；失败后 `inertChildren=[] active=MAIN#main-content.main` 草稿保留并再次弹确认；冲突弹窗期间 `.conflict-backdrop` 不 inert、可点击；「稍后处理」与「保留我的版本」成功后 active=`MAIN#main-content.main`；`saving-lock.test.ts` 2 用例通过 |
| 审计 F3：历史索引与 inert/焦点逻辑缺自动化回归（Low） | 新增 `web/test/history-index.test.ts`（索引校验、状态合并、Navigation API 优先与恶意 getter 保护）和 `web/test/saving-lock.test.ts`（排除冲突背景、焦点恢复决策） | Web 测试 73 → **78 passed**；复审仍记录 Low：属纯 helper 单测，尚无自动化浏览器 DOM 集成覆盖真实 hashchange/inert/focus（由本地/生产探针与独立审计手工验证） |
| 反馈提交无直接测试、`APP_VERSION` 与 changelog 可能漂移 | 抽出 `web/src/lib/feedback-submit.ts` `submitFeedbackIssue(request, title, body)`：直接 `POST /repos/GakkiLov3/colophon/issues`，仅一次、不去重/不自动重试；`useApp.submitFeedback` 复用它；`APP_VERSION="0.4.7"`；`public/changelog.json` 顶部新增 0.4.7 并更新中英要点；`test/feedback-submit.test.ts` 2 用例 + changelog 测试断言首条 `id/version === APP_VERSION` | Web 测试 71→73，全部通过；typecheck + build 通过；提交边界由单测断言（调用次数=1、方法/路径/标题/正文精确、失败仅一次且返回错误） |
| `.feedback-preview` 缺少可见焦点样式 | `atelier.css` 新增 `.feedback-preview:focus-visible { outline: 2px solid var(--ok); outline-offset: 2px; border-radius: 6px; }` | 生产 `ego-browser`：打开反馈、展开预览、键盘 Tab 从 textarea 经 summary 到 `.feedback-preview`，`matches(':focus-visible')=true`，computed style `outlineStyle=solid`、`outlineWidth=2px`、`outlineColor=rgb(39, 92, 72)`；样式表规则存在于生产页面 |
| 未使用 i18n key / CSS 规则 | `i18n.ts` 按全仓字符串引用排查删除 37 个确定无引用 key（排除 `mode.*`、`editor.admonition.*` 动态拼接），key 数 542→505；`styles.css`/`atelier.css` 删除确认无引用的 `.md-field`、`.md-preview-bar`、`.md-copy-status`、`.hue-row/.hue-dot`、`.md-panel-grid/.md-panel-group/.md-panel-hint`、`.md-emoji`、`.md-alt-prompt`、`.md-placeholder-sr`、`.md-tool-icon`、`.section-title`、`.btn--danger`、`.btn--lg`、`.browser__empty`、`.thumbs/.thumb*`；保留 Core preview 使用的 `tok-*`/`cg-*`/`colophon-github-card-invalid` 与 CodeMirror/ProseMirror 动态类 | 复查脚本确认剩余 CSS 无确定未引用类；Web typecheck/73 tests/build/copy-lint 0 FAIL |
| 落地页仍链接旧 `colophon-fuwari` | `web/index.html` 两个链接（hero “看一个真实站点” + Fuwari 主题卡）改为 `https://gakkilov3.github.io/colophon-demo/` | 生产 `ego-browser`：落地页 `.hero-actions a.btn-secondary` 和 `.theme-card` 三链接指向 `colophon-demo` / `colophon-sphere` / `colophon-cactus`，含 `colophon-fuwari` 的链接数 0 |

### 2.2 主题与构建（提交 `1cf56b2` + `dac3b06`）

| 遗留项 | 实现 | 验证 |
|---|---|---|
| Cactus Webmentions / Pagefind 少量英文文案 | `src/i18n.ts` 新增 webmentions 键；Webmentions `index/Likes/Comments.astro` 全部读 `t()`，并用 `sr-only` 替代重复 `aria-labelledby="cmt-source"`；`Search.astro` 用 `toHtmlLang(siteBuildLang)` 给 `<pagefind-config lang>` 显式传语言 | 生产 `colophon-cactus`：`<html lang="zh-CN">`、`pagefind-config lang="zh-CN"`、触发按钮 `aria-label="搜索"`、弹窗输入框 `placeholder="搜索"`、弹窗文案 `站内搜索…`；四主题构建/astro check/checker 通过 |
| Sphere 日期与阅读时长仅 zh/en | `i18n.ts` 导出 `siteLanguage`、`toIntlLocale()`、`formatReadingMinutes()`；`utils.ts` `formatDate(date, lang)` 用 `Intl.DateTimeFormat` 支持 zh/ko/ja/en 等（未知回退 en-US），`readingTime(html, lang)` 中文/韩文/日文/英文各自本地化 | 生产 `colophon-sphere/en/blog/hello-world/`：日期 `Dec 11, 2026`、阅读时长 `1 min read`；中文首页日期 `2026年12月11日` |
| 共享视频 iframe `title="Embedded video"` 未本地化 | `_shared/markdown.ts` 新增 `colophonVideoTitle(lang)`/`colophonTaskLabels(lang)`；`colophonRemarkPlugin(options)` 通过各主题 `astro.config` 的 `[plugin, { videoTitle }]` 传参，Cactus Satteri 管线同样传 `videoTitle`；GFM 任务复选框 aria-label 同步按 zh_CN/zh_TW/ko/ja/en 本地化；四主题共享 kit 经 `sync:kit` 同步（18 文件一致） | `check-theme.mjs` 新增断言：四主题根路径/子路径/多语言构建中 YouTube iframe `title` 等于按默认语言生成的 `嵌入视频` 等、任务 checkbox `aria-label=未完成任务`；四主题 checker PASS |
| 手机上小笺热力图初始视口停在年初 | 新增 `_shared/notes-scroll.ts` 并同步四主题；四主题 `src/pages/notes/index.astro` 在布局 slot 内加载并调用 `alignNotesHeatmap()`：在首帧、`requestAnimationFrame` 及 `load` 时把 `.notes-heatmap-scroll` 的 `scrollLeft` 对齐到 `scrollWidth - clientWidth`（仅初始对齐） | `check-theme.mjs` 四主题根/子路径/空态构建 HTML 合法收尾 `</html>` 且 h1=1；生产 `ego-browser` 在 390×844 设备度量下 5 页（`colophon-demo`、`colophon-cactus`、`colophon-sphere`、`colophon-theme-template`、模板 `/en/`）均 365 cells、clientWidth 322–339、scrollWidth 616、`scrollLeft===maxScroll`（277/286/294），`atLatest=true` |
| KaTeX 三格式字体与 Fontsource woff 回退导致产物膨胀 | 新增 `_shared/katex.ts` Vite `enforce:"pre"` 插件，在 Vite 处理 CSS 前剥离 KaTeX 与 `@fontsource` CSS 中 woff/ttf 回退（保留 woff2）；四主题配置接入插件（Cactus 在 `vite.plugins` 首位）；四主题同步 | `check-theme.mjs` 断言 `_astro` 中无 `.woff/.ttf`，四主题 PASS；生产模板 CSS `katex.B5VstgL-.css` 27,215 B，`woff2=19 / woff=0 / ttf=0`，首个字体 `KaTeX_AMS-Regular.BQhdFMY1.woff2` HTTP 200 |
| 多语言 `_astro` 每种语言复制一套（Fuwari 旧构建 18M） | `_shared/build-multilingual.mjs` 构建各语言后 `dedupeLanguageAssets()` 将非默认语言 `_astro` 合并到根 `dist/_astro`；`92ff9f6` 进一步按归一化内容 SHA-256 跨 hash 文件名去重、改写 Vite 运行时 preload helper 的语言 base 到站点根 base（只匹配直接 return base+参数的函数/箭头 helper，不碰 `url-utils` 等页面链接 helper）、重写绝对前缀与相对旧文件名、根 `_astro` 再做内容合并并清理空目录；对 `BASE_PATH=/` 与 `/demo/` 均生效 | Fuwari 本地多语言构建 `dist` **18M → 4.8M**（初版）/ 五语言含 ja `dist` **5.2M**，`_astro` 96 文件、1,439,043 B、SHA-256 重复组 **0**；Template 2.9M→788K、Sphere 4.1M→1.7M、Cactus 4.9M→2.7M；checker 四主题根/子路径/空态 PASS，断言 `dist/<lang>/_astro` 不存在、根 `_astro` 无重复内容、JS 无 `<langBase>+param` helper、`_astro/<file>` 字面量存在；演示站生产 CSS 抓取重复组 0 |
| 审计 F1/F2/F4 收口：Fuwari 非默认语言运行时 modulepreload 404、根 `_astro` 仍有跨 hash 同内容 CSS、checker 覆盖缺口 | 见上行实现；`check-theme.mjs` 补 ja 视频/任务标签映射、全部 colophon task checkbox 逐项断言、根 `_astro` 内容 SHA 唯一断言、非默认语言运行时 helper 正则检查、非默认语言 HTML 静态 modulepreload 目标存在检查、JS 中 `_astro/<file>` 字面量存在检查 | 本地强制五语言（zh_CN/zh_TW/en/ko/ja）Fuwari `/demo/` 与 `/` 真实浏览器加载：每语言资源响应 `responseStatus>=400` 为 **0**、`/<lang>/_astro/` 请求 **0**、modulepreload 全为 `/demo/_astro/...` 或 `/_astro/...`；SPA 点击文章后 URL/h1 更新且无坏资源；生产 `colophon-demo` 根/en/zh_TW/ko 实测 `bad=0`、`langAstro=0`；`TMPDIR=/tmp/c047-check-all node scripts/check-theme.mjs all` 四主题 PASS |

### 2.3 仓库与文档卫生

- 本地旧分支 `feat/wysiwyg-editor`、`fix/wysiwyg-review`、`design/landing-app-concepts` 均为 `main` 祖先（ahead=0），已用 `git branch -d` 清理；未跟踪 `design/` 先打 tar 备份再移出仓库，备份位于 `/tmp/colophon-047-cleanup/design-backup.tar.gz`（目录副本也在 `/tmp/colophon-047-cleanup/design/`），主工作树现只保留 `main`。
- 历史演示仓归档与 Pages 关闭见 §1；AGENTS 更新主题演示站映射与 0.4.7 约定（含 0.4.7 审计修复后的历史索引/焦点/资源去重实现约定）；PLAN/README/README.zh 更新到 0.4.7 并链接本文件；`docs/audit-0.4.x.md` 新增 §6 记录残余收口。
- 审计 F3：`colophon-sphere` 独立仓 `package.json` 的 `"preview:network"` 从 `astro dev --host` 同步为 `astro preview --host`（提交 `075ca6e`，raw 文件已核对）。

## 3. 独立对抗式验收

### 首轮（代码/主题修复提交后）均 FAIL

- **App** 独立只读审计（报告 `/tmp/colophon-audit/audit-047-app.md`）对 `9ad3799` 判 **FAIL**：
  - **F1 Medium**：旧历史条目缺少 `__colophonGuardIndex` 时，`useUnsavedGuard.ts` 的 `incomingIndex === null` 分支链式 `history.back()` 跳过确认并离开应用；`clean` 分支的默认递增也会让无索引条目索引倒转；`resetHashRoute()` 合成 hashchange 会漂移索引。
  - **F2 Low**：保存失败或冲突关闭后焦点落到 `body`。
  - **F3 Low**：历史索引与 inert 逻辑缺自动化回归测试。
- **主题** 独立只读审计（报告 `/tmp/colophon-audit/audit-047-themes.md`）对 `dac3b06` 判 **FAIL**：
  - **F1 Medium**：Fuwari 非默认语言页面（根与 `/demo/` 及生产）运行时 modulepreload 固定 7 个 404——Vite `preload-helper` 运行时拼接语言 base，而 `_astro` 已合并到站点根。
  - **F2 Medium**：根 `_astro` 仍有同内容不同 hash 文件名的重复 CSS（Fuwari `about` ×5、`_page_` ×5，Cactus `Base` ×5，Template `katex` ×5），未按归一化内容去重。
  - **F3 Low**：`colophon-sphere` 独立仓 `preview:network` 仍为 `astro dev --host`。
  - **F4 Low**：checker 缺 ja 映射、全部任务复选框、跨文件名重复内容与运行时资源 URL 断言。

### 修复后复审：App PASS / 主题 PASS

- **App 复审**（`/tmp/colophon-audit/audit-047-app-review.md`，对象 `e96c36f`）：**PASS**。F1/F2/F3 全部关闭；Core 221 tests、Web 78 tests、typecheck/build/strict unused、copy-lint 0 FAIL；真实生产探针覆盖旧条目缺 state 连续 4 次 Back、禁用 Navigation API 降级、取消/放弃/异步保存成功、保存失败与冲突焦点恢复、`focus-field` 跳转；全部写请求浏览器内拦截，`origWriteCalls=0`，测试站 HEAD `429acd9` 未变。保留非阻断 Low：纯 helper 单测无自动浏览器 DOM 集成；旧浏览器原地恢复可能截断前向历史；`pendingFocus` 取消后保留至 8 秒过期。
- **主题复审**（`/tmp/colophon-audit/audit-047-themes-review.md`，对象 `92ff9f6`）：**PASS**。F1–F4 全部关闭；`sync:kit:check` 四主题 18 文件一致、`check-theme.mjs all` 四主题 PASS、四主题 astro check 0 errors/0 warnings、Cactus biome 0 errors；强制五语言（含 ja）根 `/` 与 `/demo/` 8/8 构建成功；Chrome CDP 真实加载 **4 主题 × 2 base × 5 语言 × home/fixture/notes = 120 页全部通过**（`status>=400` 0、语言 `_astro` 请求 0、加载失败 0、JS 异常 0）；Fuwari Swup SPA 根/子路径跳转 0 错误；生产四站抓取资源全部无 `>=400`（demo 112、cactus 43、sphere 44、template 31）、CSS 重复组 0、站内链接全部 200。保留非阻断 Low/观察：checker 默认构建语言是 `zh_CN` 不自动触发 ja 分支（已强制五语言独立验证）；任务标签断言未强制 done/todo 两项都出现；runtime helper checker 只校验 function 形式（arrow 由构建脚本处理）；Fuwari Swup footer 语言切换器 SPA 跳转后沿用初始页语言链接（直接加载正常、链接均带 base 且 200）；Sphere 上游 `public/fonts/*.woff` 保留（KaTeX/Fontsource `_astro` 范围外）；`kept` 同名异内容分支与 Pagefind 非默认语言结果 URL 为既有/理论观察。

## 4. 自动化验证

| 检查 | 结果 |
|---|---|
| Core `pnpm typecheck && pnpm test` | 16 files / **221 passed** |
| Web `pnpm typecheck` | 通过 |
| Web `pnpm test` | **78 tests passed**（0.4.6 基线 71 + `feedback-submit.test.ts` 2 + `history-index.test.ts` 3 + `saving-lock.test.ts` 2） |
| Web strict `tsc --noEmit --noUnusedLocals --noUnusedParameters` | 退出码 0、无输出（`9ad3799` 修正 `UnsavedChangesDialog` 未用 `useState` 后；`e96c36f` 复审重跑同样通过） |
| Web `pnpm build` | 成功，`dist/changelog.json` 首条 `0.4.7` |
| `copy-lint.mjs dist/index.html --kind software` | 0 FAIL，仅既有 2 WARN（copy-numbered / copy-eyebrows） |
| `layout/check.mjs --url dist/index.html --profile .taste/chrome --sizes 1440x900` | 仅既有 `.taste/chrome` 布局检查输出（`screen-short` / `screen-height` / `neighbour`），未改落地页版式 |
| 主题 `node scripts/sync-kit.mjs --check` | 四主题 × 18 文件一致 |
| 主题 `node scripts/check-theme.mjs all` | cactus / fuwari / sphere / template 四主题全部 PASS（根 `/`、子路径 `/demo/`、空态、本地化/字体/去重/运行时 helper/重复内容断言；`TMPDIR=/tmp/c047-check-all` 与复审 `TMPDIR=/tmp/c047-audit2-tmp` 均 PASS） |
| 四主题 `astro check` | 0 errors / 0 warnings（共享 CodeCopy `execCommand` 1 hint）；Cactus `biome check .` 58 files：0 errors，6 个既有 warnings + 1 info（均为未改动既有行） |
| Cactus `biome check` 受影响文件 | 0 errors |

> 以上为最终代码提交（App `e96c36f` / 主题 `92ff9f6`）与独立复审复跑结果一致的门禁数据；文档提交本身不改代码。

## 5. 真实生产环境验证

使用本机 `ego-browser`，真实访问 `https://colophonapp.pages.dev` 与各 GitHub Pages 演示站；所有任务空间完成后 `finish({keep:[]})`。证据 JSON/日志保存在 `/tmp/prod047_*.json|log`、`/tmp/local047_*.json`。

### 5.1 App 生产

- 落地页（清空 `localStorage`/`sessionStorage` 后首次加载）：`localStorage` 为空（`__imt_handshake_page_id` 是浏览器扩展写入的 sessionStorage，不属于应用），`<html data-lang="zh">`，标题、更新日志按钮（99×44，aria `更新日志`）、hero 演示链接 = `colophon-demo`、三张主题卡 = `colophon-demo`/`colophon-sphere`/`colophon-cactus`、旧 `colophon-fuwari` 链接 0。
- 落地页更新日志：点开渲染 **8** 条，首条文本 `v0.4.7 2026年12月17日 把剩余的边角也修好 …`，`body.style.overflow=hidden`；Escape 关闭后 `hidden=true`、`activeElement===updates-btn`。
- 登录/Setup 页 AuthTools：清空存储后经真实 GitHub 会话进入 Setup（`h1=给你的网站取个地址`），顶栏按顺序 `更新日志 / ☾外观 / EN`，无反馈入口；点更新日志渲染 8 条，首条徽标 `v0.4.7`、标题 `把剩余的边角也修好`。
- 历史栈（Studio `#/posts/hello-world`，草稿标题修改只写本地）：如 §2.1 表中生产数据，`history.length=8` 全程不变，`studioStackPreserved=true`；取消保留未保存标题，丢弃后返回文章恢复原标题。
- 保存中 inert：`#/site` 修改 footer 后启用 CDP `Fetch.enable` 暂停 `https://api.github.com/*`（Request 阶段，未发出），点击侧栏 →「保存并离开」：`savingSeen=true`，`.guard-saving` 文本 `正在保存…`、`role=status`、`focusedGuard=true`；`.app` 直接子元素 `.skip-link`/`.topbar`/`.body` 均 `inert=true`；聚焦 `#footer` 后 `focusStillOnGuard=true`、`footerInert=true`；确认框 `confirmModalOpen=false`。随后关闭页面/任务空间，暂停请求未发送，仓库无提交。
- 反馈预览焦点：展开预览后用键盘操作，`.feedback-preview` 获得真实 `:focus-visible`（solid 2px #275c48），预览包含 `0.4.7`；未提交 issue，取消/放弃后弹窗关闭。
- 审计修复后生产复核（`e96c36f`，`/tmp/prod047_app_guard_out.json`、`/tmp/prod047_app_inert_out.json`、`/tmp/prod047_app_conflict_out.json`，全部 GitHub 写请求在浏览器内 mock/intercept）：
  - 旧条目 `history.state` 清空并 reload 后 dirty 连续 Back 4 次：每次都停在 `#/posts/hello-world`、`stateIdx=2`、`len=4`、`modal=true`、`h1=编辑文章`，不再离开应用；独立审计在真实生产及禁用 `window.navigation` 降级分支、取消/放弃/异步保存成功路径也复测通过（`backRepeatStayed=true`、`fallbackBack1Stayed=true`、`origWriteCalls=0`）。
  - 站点页保存失败：保存中 `.skip-link`/`.topbar`/`.body` 三个 direct child 全 inert、焦点在 `.guard-saving`；失败后 `inert=0`、`active=MAIN#main-content.main`、footer 草稿保留、`error=simulated failure×`、再次导航仍弹确认。
  - 冲突流程：冲突弹窗打开时 `.conflict-backdrop` 保持非 inert、鼠标命中冲突按钮、焦点在「使用远端版本」；「稍后处理」后 `active=MAIN#main-content.main`、inert 清空、草稿保留；「保留我的版本」mock 提交成功后到 `#/notes`、`active=MAIN.main`、`idx=2 len=4`、无错误。
  - `focus-field` 自检跳转：独立审计生产/本地探针确认干净与 dirty 冒烟：dirty 先弹未保存确认，放弃后到目标路由并聚焦字段、`pending=null`。

### 5.2 主题生产

- 所有官方演示站 0.4.7 Action 部署成功（见 §1），Actions run 均为 success；`/notes/`、模板 `/en/notes/` 等页面 HTTP 200，365 个热力图日期格。
- 模板生产 CSS：`/colophon-theme-template/_astro/katex.B5VstgL-.css` 只有 19 个 `.woff2` URL，零 `.woff`/`truetype`；字体文件 HTTP 200；`/en/notes/` 的样式/脚本引用根 `/_astro/` 而非 `/en/_astro/`。
- 四个官方演示站 `/en/` 生产 HTML：`colophon-demo` 根 `_astro` 引用 16、`colophon-cactus` 4、`colophon-sphere` 2、`colophon-theme-template` 2；各自 `/en/_astro/` 引用均为 0。
- 移动端小笺：390×844 下五页 `atLatest=true`（见 §2.2 表）；日期格 365，无横向页面溢出（`visualViewportWidth=390` 时滚动容器 clientWidth 322–339，内部横向滚动到最近端）。
- Cactus 搜索：`pagefind-config lang="zh-CN"`，触发按钮 aria `搜索`，弹窗 `dialog.open=true`、输入框 `placeholder="搜索"`、文案 `站内搜索…`。
- Sphere 英文：文章页 `Dec 11, 2026`、`1 min read`；中文首页 `2026年12月11日`。
- 多语言运行时资源（`/tmp/prod047_theme_runtime_out.json`）：生产 `colophon-demo` 根/`en`/`zh_TW`/`ko` 各页 `responseStatus>=400` 为 **0**、`langAstro=0`、modulepreload 全部指向 `/colophon-demo/_astro/...`（`/ja/` 因官方演示站 `.site.json languages` 未声明而为 404，不属于构建缺陷）；本地强制五语言含 ja 的 `/demo/` 与 `/` 构建实测五语言均 `bad=0`、`langAstro=0`、`res` 38，`en` 站内点击文章 SPA 后 URL/h1 正确且 0 坏资源、0 语言 `_astro` 请求。
- 内容级去重生产核对：抓取 `colophon-demo`/`colophon-cactus`/`colophon-sphere`/`colophon-theme-template` 生产多语言 HTML 引用的 CSS 并计算 SHA-256，重复组 **0**（`colophon-demo` 7 个 CSS、其余 1–2 个）；四站 `/notes/` 均 HTTP 200；`colophon-sphere` raw `package.json` 的 `preview:network` 为 `astro preview --host`。

## 6. 边界与保留项

- 关闭/刷新标签页仍只能由浏览器原生 `beforeunload` 拦截（浏览器不允许自定义该瞬间 UI）。
- 直接由外部脚本设置 `location.hash`/浏览器前进后退时，有 Navigation API 的浏览器由真实条目索引拦截并用 `history.go(-delta)` 恢复原条目；没有 Navigation API 且条目缺 `history.state` 的旧浏览器降级为原地 `replaceState` 恢复原 URL/索引——不会再连续 `history.back()` 把用户带离应用，但可能覆盖当前条目并截断其前向条目（独立复审记录的 Low 边界）。
- `focus-field` 自检在 `navigateHash` 前先把 pending 写到 `sessionStorage`；若未保存确认被取消，该 pending 保留到 8 秒过期；只有 8 秒内导航到同一目标才可能用旧 pending 聚焦（独立复审 Low）。
- 审计 F3 仍为 Low：新增测试是纯 helper 单测，真实 hashchange/历史/inert/焦点时序由本地与生产 `ego-browser` 探针及独立审计覆盖，尚无自动化浏览器 DOM 集成测试（0.4.7 延续既有极简测试栈的选择）。
- 反馈公开 issue 的边界、最近更新的单浏览器时间戳、用户站主题更新顺序等沿用 `docs/acceptance-0.4.6.md` 与 `docs/audit-0.4.x.md` 的约定；不在本版本改动。
- 独立审计结果与非阻断观察见 §3。
