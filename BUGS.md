# Bug 登记表

> 只记**已经确认是真问题**的条目：有症状、有根因、有修法（或明确的"不修"）。
> 判断标准：能复现、能指出是哪段代码错了、修完能验证。
> 纯属"还没做的功能"不算 bug，进 `PLAN.md`。

状态：`已修` / `未修`。编号只增不改，方便以后引用。

---

## 一、代码缺陷（已修）

| # | 症状 | 根因 | 修法 / 提交 |
|---|---|---|---|
| B1 | 切到 Astro Cactus 后线上构建必失败：`Cannot read properties of undefined (reading 'getTime')` | Cactus `collectionDateSort` 读 `publishDate`，而内容契约字段是 `published` | 改读 `published`（主题仓 `7446b5b`） |
| B2 | Cactus 分页构建报 `siteOptions is not defined` | `[...page].astro` 用了 `siteOptions` 但没 import | 补 import（`c75cabd`） |
| B3 | Sphere 构建报 `siteIdentity is not defined` | `BaseHead.astro` 用了 `siteIdentity` 但 import 没生效 | 补 import（`beebc52`） |
| B4 | Sphere 构建报 `siteLang is not defined` | `PageLayout.astro` 的 import 列表没带 `siteLang` | 补 import（`92d43a3`） |
| B5 | Cactus 的 `robots.txt` 永远 `Allow: /`，开关无效 | 自己写的 `src/pages/robots.txt.ts` 被 `astro-robots-txt` 集成覆盖 | 改成给集成传 `policy`（`a8b72f4`） |
| B6 | Cactus / Sphere 的 `<html lang>` 不跟站点语言（Cactus 写死 `zh-CN`、Sphere 写死 `en`） | 主题里是硬编码字符串 | 读 `site.json#lang`（`ca7cd3c`） |
| B7 | Sphere 的 `robots.txt` Sitemap 指向域名根，少了 `/colophon-v2/` | 拼 URL 时没带 `BASE_URL` | 拼 `BASE_URL`（`f1668ae`） |
| B8 | `zh-TW` 访客被送到 `zh-CN` 副本 | 语言匹配只比主语言，`zh` 前缀先命中 `zh_CN` | 先精确匹配、再退主语言（`fa6e53e`） |
| B9 | 换一次主题，站点主题色和语言被清空 | `applyTheme` 用主题自带的 `site.json` 整体覆盖，没保留学生已设的值 | 学生值优先合并 + 单测（应用仓 `943df02`） |
| B10 | 正文里的 `/uploads/xxx.png` 在项目站上 404 | 根绝对路径不会被 Astro 自动加 `base` | 每种语言的构建产物内按各自 base 重写（`9fc9e46`） |
| B11 | 表格编辑器里选中表头行时「删除本行」静默无效 | `removeRow` 没有边界检查，`row = -1` 时直接返回 | 加范围判断（0.2.9b） |
| B12 | 引用块装饰把 `>` 后面一个字符藏掉，`>` 反而露出来 | 隐藏区间起点算错一位 | 区间改为 `line.from + len - 1` 起（0.2.9b） |
| B13 | 标题行左侧莫名出现折叠箭头 | `basicSetup` 自带 `foldGutter` | 改成显式列扩展，去掉折叠（0.2.9b） |
| B14 | 点「显示标记」后 `**` 仍不出现 | 装饰层存在 Compartment 里，但没 reconfigure | 加 `useEffect` 派发 reconfigure（0.2.9b） |
| B15 | 阅读预览里公式和脚注不渲染，和真站不一致 | `marked` 默认没有 KaTeX / 脚注 | 接 `marked-katex-extension` + 最小脚注实现（`9065941`） |
| B16 | 切明暗时落地页像"错位" | 浅色截图 1440×900、深色截图 2056×1214 | 四张统一 1440×900 + 固定 16:10（`af6bafa`） |
| B17 | 主题预览图跟着访客明暗变化，主题样子忽明忽暗 | 预览图做成了明暗成对 | 每套主题固定一张"默认样子"（`af6bafa`） |
| B18 | 本地构建后 `git status` 出现一堆临时目录 | 多语言构建的 `.build/` 没进 `.gitignore` | 补 `.gitignore`（`db2e3c3`） |
| B19 | 类型检查报重复 i18n key（TS1117） | `table.save`、`editor.table` 各写了两次 | 删重复项（0.2.9 期间，两次） |
| B20 | 概览页偶发 React hook 顺序告警 | `useState` 写在 `if (!site) return null` 之后 | 把 state 提到早返回之前（`c494aae` 期间） |
| B21 | 切到英文外壳后，导航里的「作品」仍是中文 | Fuwari 的导航项写死了中文，而 i18n 依赖 config 会成环 | 用本地语言表映射（`63461e8`） |

## 二、交互 / 信息架构问题（已修）

| # | 症状 | 根因 | 修法 |
|---|---|---|---|
| B22 | 老站点永远拿不到新主题文件（没有升级入口） | 主题是复制进学生仓库的，没有回拉机制 | 主题卡片加「更新主题文件」（`943df02`） |
| B23 | 搜索/统计设置只在 Fuwari 上有，换主题就消失 | 它们被当成"主题选项"声明 | 拆成站点级设置，所有主题都显示（`97e50f6`） |
| B24 | 同一个页面里开关一会儿在右侧、一会儿在标签下方 | 站点设置用 `row-between`，主题选项还是旧布局 | 统一 `FieldRow`（`97e50f6`） |
| B25 | 主题色只能用 12 个色点表达，250 这类值选不出来 | 我把 0–360 色带换成了色点 | 改回色带 + 数值 + 预览（`97e50f6`） |

## 三、验收流程缺陷（已修）

| # | 症状 | 根因 | 修法 |
|---|---|---|---|
| B26 | 差点把"KaTeX 没生效"当成线上 bug，实际是抓到了半截页面 | `curl` 拿到 6.8KB 的不完整响应（整页 12KB），只看字节数 > 1000 就采信 | 规则升级：**响应必须以 `</html>` 收尾才采纳**（`a0a5e16`） |

## 三之一、0.3.2 开发过程中抓到（已修）

| # | 症状 | 根因 | 修法 |
|---|---|---|---|
| B45 | 一篇文章的 frontmatter 坏掉，整个站点在应用里"连不上"（直接掉回建站页，没有任何提示） | `loadSiteState` 解析每篇文章时没有容错，一个文件抛错就整次加载失败，`locate()` 的 catch 把它当成"站点不存在" | 逐文件 try/catch，跳过坏文件并收集到 `SiteState.broken`；概览页列出是哪个文件、为什么读不出来 |
| B46 | 点「报告这个问题」发送过一次后，再打开弹窗直接显示上次的结果，没有预览也没有发送按钮 | `ReportIssue` 的 `result` 状态在重开时没重置 | 打开时 `setResult(null)` |

## 三之二、0.3.2 独立复查发现（已修）

| # | 症状 | 根因 | 修法 |
|---|---|---|---|
| B47 | 跨主题回退会删光现有文章 | 回退只按**当前**主题的内容目录筛目标树 | 读目标提交的 `.site.json`，目录不一致就拒绝 |
| B48 | 历史页文件数显示 0 | 正则要求 `files` 后面紧跟右括号，而真实消息是 `(2 files, delete 1)` | 放宽正则，补 `apply theme` 分支 |
| B49 | 刷新后步骤永远不出现 | 空 job 数组被当成"已完成" | 空数组/失败继续轮询，最多 3 分钟 |
| B50 | 回退卡住时按钮永久禁用 | 轮询没有超时 | 加 300 秒上限 |
| B51 | 报告失败时界面无反应 | 错误进了弹窗背后的 banner | 错误显示在弹窗内 |
| B52 | 同一提交可能开出第二条 issue | 搜索索引有延迟，重开弹窗会重置结果 | 按 sha 记住已开过的 issue，失败后再查一次 |
| B53 | 报告弹窗关闭后焦点丢失 / 没有 Esc | 按钮在弹窗打开时被卸载 | 重新渲染后按 `data-report-trigger` 找回焦点，补 Esc |

## 三之三、界面问题（2026-12-13，已修）

| # | 症状 | 根因 | 修法 |
|---|---|---|---|
| B54 | 建站页的三张主题卡被撑得很高：图只有 118px，卡片却有 408px，名称下方一大片空白，三张卡的名字还不在同一高度 | ① grid 默认 `align-items: stretch`，最高的那张（描述换行多）把所有卡片拉长；② 卡片是 `<button>`，内容在剩余空间里垂直居中；③ 描述没有行数限制 | `.theme-grid { align-items: start }`；卡片改 `display:flex; flex-direction:column`；描述 `-webkit-line-clamp: 2`。实测三张卡从 408px → **186px**，图片 118、名称距顶 119 完全一致 |

## 三之四、0.3.4 独立复查发现（2026-12-13，已修）

| # | 症状 | 根因 | 修法 / 提交 |
|---|---|---|---|
| B55 | 换主题或更新主题文件时：`draft: true` 被剥离导致草稿直接上线；Sphere 作品扩展字段丢失；老目录与目标目录存在同名冲突文件时已解析文章静默覆盖目标文件 | `migrateContentChanges` 无条件重新序列化所有文章/作品/资料，且已解析文章绕过 `existingByPath` 冲突检查 | 目录不变时不重写已有文件；目录变化时全部文件统一走原始 git blob 逐字节搬家 + 冲突保护（不同 SHA 不覆盖不删旧），补全单测（应用仓 `4fd2492`） |
| B56 | 换主题后损坏 frontmatter 告警在工作台消失；`.site.json` 带尾斜杠（`"src/content/blog/"`）时快速启动读不到文章 | `getSiteStateGraphQL` 收集了 `broken` 但未返回；`loadSiteState` 只去前斜杠未去尾斜杠 | 返回 `broken`、统一首尾去斜杠、非标准目录回退 REST（应用仓 `4fd2492`） |
| B57 | 新建 Sphere 站带上游嵌套 `.mdx` 教程（import `@components/Counter`），切到 Cactus 后构建必炸；单篇文章页上下篇指向自己；`rss.xml` 泄露草稿且无日期作品输出 `1970-01-01` | Sphere 保留了上游 6 篇嵌套示例与 4 个嵌套作品；`ArticleBottomLayout` 未判 `items.length > 1`；`rss.xml.ts` 未过滤 `draft` 且用 `new Date(0)` 兜底 | 换成与 Fuwari/Cactus 一致的扁平 `hello-world.md` + `sample-project.md`；上下篇按 `items.length > 1 && index >= 0` 保护并修 `Next` 右对齐；RSS 过滤草稿且缺日期时省略 `pubDate`（主题仓 `59cb568`） |
| B58 | 渲染/上线失败时，前面已完成的「准备」阶段被错误标为「未执行」；取消运行在 `upload-pages-artifact` 后误报「已发布」；`timed_out`/`startup_failure` 结论被吞成 `null` 显示绿标「进行中」 | `summarizeRunStages` 把所有非失败阶段统一置 `dim`、未区分阶段内必经步骤与取消态、`mapRun`/`getRunJobs` 未归一化超时/启动失败结论 | 保留失败前已完成阶段为 `ok`（CSS 视觉弱化）、取消态校验必经步骤、统一归一化非标准失败结论并优先尊重成功结论（应用仓 `38c5bef`） |
| B59 | `Overview` 轮询在 build 完成到 deploy job 创建的空档提前停止导致界面卡死「进行中」；且完成时调用 `app.refresh()` 会清空未发布的草稿；切换 run 时会闪现上一次构建的失败步骤 | 仅按 `jobs.every(completed)` 判断完成而未查 run 状态、调用了会清 `pending` 的全量刷新、`jobs` 状态未按 `runId` 同步绑定 | 新增只更新 `lastRun` 的 `refreshRun`、结合 run+jobs 判断结束并限制空 jobs 重试次数、渲染期按 `runId` 同步取值（应用仓 `38c5bef`） |
| B60 | 进度面板 `role="alert"` 藏在折叠区导致读屏收不到失败提醒；低 opacity 导致浅色/深色对比度低于 WCAG AA 4.5:1，焦点框在浅色下仅 1.15:1 | 错误提示仅挂在展开态、用 `opacity: 0.42/0.55/0.65` 叠加 `--muted`、焦点框用了浅色薄荷 `--accent` | 常驻 `sr-only` 实时区域播报状态/失败、移除叠加低 opacity 改用合规 `--muted`、焦点框改 `var(--ok)`（应用仓 `38c5bef`） |
| B61 | 回退确认弹窗与实际提交之间存在 TOCTOU 窗口：若期间仓库出现新提交，`rollbackTo` 会按新 HEAD 重算并静默删掉未在弹窗展示的文件，且 `commitChanges` 遇到 409/422 会把旧 diff 重放到新树 | `planRollback` 直接读可变分支名、`rollbackTo` 未校验 `baseSha`、`commitOnce` 盲目重试 | `planRollback` 先锁不可变 `baseSha` 再读树；`rollbackTo` 校验 `expectedBaseSha` 并传 `expectedParentSha` 禁重试（应用仓 `034fb14`、`17e6de5`） |
| B62 | 回退提交已写入后，若后续 Actions 轮询或刷新偶发报错，`previousSha` 撤销提示被吞且弹窗不关；超时误报绿标成功且底部进度条永久卡在「排队中」 | 提交与轮询在同一个 `try/catch`；超时未设 `warning` 且 `progress` 只在 `done` 时清除 | 隔离提交与轮询异常，始终返回并展示 `previousSha`；区分 `done/failed/warn` 状态，超时/异常清理进度条并清空本地草稿（应用仓 `034fb14`、`17e6de5`） |
| B63 | 回退弹窗在执行态/点击背景后 `Shift+Tab` 会逃出弹窗，中文输入法按 Esc 会直接关闭弹窗；确认框危险标签被 `.field > label` 压成灰色，浅色焦点框仅 1.09:1 | 焦点陷阱未拦截 `activeElement === node`、Esc 未判 IME 组合态、`.danger` 优先级低于 `.field > label`、缺少 `color-scheme` | 修复 `Shift+Tab` 与 IME Esc 守卫、滚动列表 `tabIndex=0`、补 `.field > label.danger` 与 `color-scheme` 与高对比焦点环（应用仓 `034fb14`、`17e6de5`） |
| B64 | 换主题时已有 `src/content/spec/about.md` 会被目标主题样板覆盖；旧 Sphere 升级后静态 `public/robots.txt` 与上游 `legal/`、`work/` 残留不删，且自定义菜单里的 `/blog`、`/projects` 因无尾斜杠被 `pruneMenu` 误删 | `applyTheme` 仅在删旧时保留 `spec/` 而未跳过写入，且仅按其他主题现存树清理；`pruneMenu` 严格字符串比对无旧路由映射 | `applyTheme` 提前读树保留已有 `src/content/spec/*` 并清理 `DEPRECATED_THEME_FILES`；`pruneMenu` 归一化尾斜杠、丢弃空白 `href`、映射 `/blog`→`/posts/` 与 `/work`→`/projects/`（应用仓 `59dfb5b`、`2b1480b`、`890b0f0`） |
| B65 | Cactus 文章页 `og:image` 指向不存在的 `/og-image/<slug>.png` 导致分享图 404，绝对 URL 漏掉 `BASE_PATH`；Fuwari 文章页输出两份重复 JSON-LD 且三套主题 inline JSON-LD 未转义 `</script>` 存在 XSS 风险 | Cactus 移除了 satori 端点但未改 `BlogPost.astro`；Fuwari `Layout` 与 `[...slug]` 各自输出 JSON-LD；`JSON.stringify` 未转义 `<` | Cactus 改用 `ogImage \|\| cover \|\| /social-card.png` 并全量按 `BASE_URL` 拼绝对 URL；Fuwari 合并为单份 JSON-LD；三套主题统一转义 `<`/`>`/`&`/`\u2028`/`\u2029`（主题仓 `8e6028c`、`4ec9633`） |
| B66 | 三套主题的 `profile.social`、`project.link`、`menu[].href`、`identity.logo/favicon` 缺少协议白名单（可注入 `javascript:`）；Fuwari 外链 logo 经 `url()` 拼接后 404；多处 `target="_blank"` 缺少 `rel="noopener noreferrer"` | 未校验 URL 协议，Fuwari 无条件包 `url()` | 三套主题统一 `isSafeLink`/`isSafeAssetUrl` 过滤、Fuwari 区分外链 logo 与 `mailto:`、所有 `target="_blank"` 补 `rel="noopener noreferrer"`（主题仓 `4ec9633`、`6fe4cc2`） |
| B67 | Sphere 与 Cactus 标签含 `/`、`#`、`?`、`.`、`..` 或空字符串时动态路由崩溃构建或 404；Sphere `/projects/` 在 SSR 阶段渲染「还没有作品。」空态闪烁 | 原始标签直接拼进单段路径；`SearchCollection` 用 `createSignal([]) + createEffect` 在 SSR 不执行 | 新增安全单段 `tagToSlug`/`tagHref` 并在三套 schema 清理空标签；`SearchCollection` 改 `createMemo` 同步 SSR 渲染（主题仓 `4ec9633`、`6fe4cc2`） |
| B68 | Sphere `sitemap()` 过滤正则未剥离 `BASE_PATH` 且未锚定根路径，仓库名为 `blog`/`work` 时清空整个 sitemap 且误杀 `/posts/blog/` 等正常页；Fuwari 二级语言页脚 Sitemap 链接经 `rewriteRootUrls` 双重加前缀 404 | 正则无 `^` 且直接匹配带 base 路径；相对路径被多语言重写脚本再加一层语言前缀 | Sphere 先按路径段剥离 `BASE_PATH` 再匹配 `^/(blog\|work)(/\|$)`；Fuwari 页脚 Sitemap 改用绝对 URL（主题仓 `4ec9633`、`6fe4cc2`） |
| B69 | 若新主题未自带 `src/data/site.json`，`applyTheme` 会把学生原有的 `src/data/site.json` 当旧主题残留文件删掉；且合并默认设置时用浅拷贝，换主题后学生已设置的嵌套对象（如 `features`）不会补齐新主题的缺省子键（如 `features.katex`） | `core/src/site.ts` `keepPath` 误写 `"_site.json"` 且合并使用 `{ ...defaults, ...options }` 浅展开 | 修正 `keepPath` 保护 `"src/data/site.json"` 与 `".site.json"`，新增 `mergeOptionDefaults` 对嵌套普通对象深合并（保留学生值含 `false`/`0`/`""`/数组），并补齐单测（应用仓 `28db63c`） |

## 四、审计发现（2026-12-13，已修）

来源：[docs/audits/2026-12-13-seo-ui.md](./docs/audits/2026-12-13-seo-ui.md)。
全部 17 条均已修复并线上验证。

| # | 症状 | 根因 / 位置 | 状态 / 提交 |
|---|---|---|---|
| B28 | 每篇文章页都没有 `<h1>`，大纲从 `<h2>` 开始 | Fuwari 把标题渲染成 `<div>`：`themes/fuwari/src/pages/posts/[...slug].astro:82` | P0 · **已修**（主题仓 `8e6028c`） |
| B29 | 文章没有封面时，分享出去是空白卡片 | Fuwari 只在有 cover 时输出 `og:image`：`themes/fuwari/src/layouts/Layout.astro:129`；Cactus / Sphere 都有默认图 | P1 · **已修**（主题仓 `8e6028c`，新增 `og-default.png`） |
| B30 | sitemap 的 32 条 URL 都没有 `lastmod` | `@astrojs/sitemap` 没开 lastmod | P1 · **已修**（主题仓 `e5d8e05`，三套主题启用 `lastmod: new Date()`；线上 `colophon-v2/sitemap-0.xml` 实测 36/36 条含 `<lastmod>`） |
| B31 | 侧栏导航用 `<button>`，不能中键 / ⌘+点击 / 右键新开 | `web/src/components/Layout.tsx:103–120` | P1 · **已修**（应用仓 `bd9e393`，改用 `<a href="#/...">` + `aria-current="page"`） |
| B32 | 发布进度条对屏幕阅读器静音 | `web/src/components/Layout.tsx:146` 缺 `role="progressbar"` 与 `aria-live` | P1 · **已修**（应用仓 `bd9e393`，补 `role="progressbar"`、`aria-valuemin/max/now`、`role="status"` 与 `aria-live="polite"`） |
| B33 | 上传图片只能用鼠标，键盘进不去 | `web/src/components/UploadButton.tsx:17` 用 `display:none` 藏 input | P1 · **已修**（应用仓 `bd9e393`，改用 `.sr-only` 视觉隐藏 + `.upload-btn:focus-within` 焦点框） |
| B34 | 落地页点导航后标题被 64px 顶栏盖住 | `web/index.html` 的锚点缺 `scroll-margin-top` | P1 · **已修**（应用仓 `bd9e393`，`.screen` 加 `scroll-margin-top: 64px`、`html` 加 `scroll-padding-top: 64px`） |
| B35 | 两个 `<label>` 没绑定输入框 | `web/src/pages/Site.tsx:116`、`:147` | P2 · **已修**（应用仓 `bd9e393`，绑定 `htmlFor="site-logo"` / `htmlFor="site-favicon"`） |
| B36 | 主题缩略图没有宽高，加载时高度会跳 | `web/src/pages/Theme.tsx:64` | P2 · **已修**（应用仓 `bd9e393`、`73de0e7`，`Theme.tsx` 与 `Setup.tsx` 补 `width={1720} height={1334} loading="lazy" decoding="async"` 且 `.theme-card img` 补 `height: auto`） |
| B37 | 表格编辑器里的输入框 Tab 进去看不出焦点 | `web/src/styles.css:552` 去掉 outline 后无替代 | P2 · **已修**（应用仓 `bd9e393`，补 `.table-grid input:focus-visible` 高对比边框与背景高亮） |
| B38 | 表格编辑弹窗滚动会带动背后页面，Tab 会跑出去 | `TableEditor.tsx` 缺 `overscroll-behavior: contain` 与焦点陷阱 | P2 · **已修**（应用仓 `bd9e393`，补 `overscroll-behavior: contain`、Tab/`Shift+Tab` 焦点陷阱、IME Esc 守卫与关闭焦点恢复） |
| B39 | 改了内容没保存就关标签，一句话都不提醒 | 没有 `beforeunload`（与 B27 同源） | P2 · **已修**（应用仓 `bd9e393`，新增 `useBeforeUnload` 在未保存表单与 `pending.length > 0` 时拦截离开） |
| B40 | 表单校验错误没和字段关联，读屏用户不知道错在哪 | 缺 `aria-invalid` / `aria-describedby` | P2 · **已修**（应用仓 `bd9e393`，`PostEditor`/`ProjectEditor`/`ProfileEditor`/`Setup` 全量关联 `aria-invalid`、`aria-describedby` 与 `role="alert"`） |
| B41 | 工作台没有跳转到正文的 skip link | `Layout.tsx` 只有 `<nav>` 与 `<main>`，没有 skip link | P2 · **已修**（应用仓 `bd9e393`，新增 `.skip-link` 聚焦 `#main-content` 且不破坏 hash 路由） |
| B42 | 学生正文图片没有 `width/height`、没有 lazy | 主题 markdown 输出未设尺寸 | P2 · **已修**（主题仓 `8e6028c`、`4ec9633`，三套主题正文图与 Fuwari `ImageWrapper` 补真实尺寸 + `loading="lazy"`） |
| B43 | 落地页字体外链 Google Fonts，渲染阻塞 | `web/index.html` | P2 · **已修**（应用仓 `bd9e393`，`web/index.html` 与 `web/app/index.html` 改为自托管 `web/public/fonts/*.woff2` + `font-display: swap` + preload，零外链） |
| B44 | 落地页首屏图无 `fetchpriority`，下面四张无 `lazy` | `web/index.html:463–551` | P2 · **已修**（应用仓 `bd9e393`，首屏双图补 `fetchpriority="high"`，下方五图补 `loading="lazy" decoding="async"`） |

## 五、功能缺陷（已修）

| # | 症状 | 根因 | 修法 / 提交 |
|---|---|---|---|
| B27 | 「保存到待发布」的改动只存在内存里，刷新或跳页就丢，且没有任何提示 | `pending` 未持久化，`loadState` 在 `boot`/`uploadImage`/`updateOptions` 时无条件清空 `pending` | 按 `owner/repo` 持久化 `pending` 到 `localStorage`（`web/src/lib/pending.ts`），新增 `sanitizePendingChanges` + `applyPendingChanges`（`core/src/content.ts`）净化异常/旧路径草稿并叠回状态，发布仅移除已提交项防并发竞态，登出与换号彻底隔离缓存/草稿/`colophon.site`（应用仓 `bd9e393`、`73de0e7`） |

---

## 统计

- 代码缺陷：**21** 条（B1–B21），全部已修
- 交互 / 信息架构：**4** 条（B22–B25），全部已修
- 验收流程：**1** 条（B26），已修
- 功能缺陷：**1** 条（B27），已修
- 审计发现：**17** 条（B28–B44），全部已修
- 0.3.2–0.3.4 复查与界面缺陷：**25** 条（B45–B69），全部已修

**合计 69 条：已修 69 条，未修 0 条。**

其中 **B1、B5、B6、B7** 是只在线上构建/线上站点才暴露的（本地构建看不出来），这也是"每套主题改完必须真站验一遍"这条规则的由来。
