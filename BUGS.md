# Bug 登记表

> 只登记**确认过是真问题**的缺陷：能复现、能指出哪段代码错了、修完能验证。
> 编号只增不改，commit message 会引用它。
> 未做的功能进 [PLAN.md](./PLAN.md)；"看起来该对、实际不对"的经验进 [LESSONS.md](./LESSONS.md)。
> 已修条目只保留一行：症状 / 根因 / 修法与提交。排查过程在 git 历史与当时的 commit 里。

状态：**69 条，全部已修**（截至 2026-12-14）。新缺陷从 B70 起追加，不回填旧编号。

---

## 一、构建与主题（B1–B10）

| # | 症状 | 根因 → 修法（提交） |
|---|---|---|
| B1 | 切到 Cactus 后线上构建必失败：`Cannot read properties of undefined (reading 'getTime')` | `collectionDateSort` 读 `publishDate`，契约字段是 `published` → 改读 `published`（主题仓 `7446b5b`） |
| B2 | Cactus 分页构建报 `siteOptions is not defined` | `[...page].astro` 用了 `siteOptions` 却没 import → 补 import（`c75cabd`） |
| B3 | Sphere 构建报 `siteIdentity is not defined` | `BaseHead.astro` 用了 `siteIdentity` 但 import 没生效 → 补 import（`beebc52`） |
| B4 | Sphere 构建报 `siteLang is not defined` | `PageLayout.astro` 的 import 列表漏了 `siteLang` → 补 import（`92d43a3`） |
| B5 | Cactus 的 `robots.txt` 永远 `Allow: /`，开关无效 | 自写 `src/pages/robots.txt.ts` 被 `astro-robots-txt` 集成覆盖 → 改成给集成传 `policy`（`a8b72f4`） |
| B6 | Cactus / Sphere 的 `<html lang>` 不跟站点语言 | 主题里硬编码 `zh-CN` / `en` → 读 `site.json#lang`（`ca7cd3c`） |
| B7 | Sphere 的 `robots.txt` Sitemap 指向域名根，少了 `/colophon-v2/` | 拼 URL 没带 `BASE_URL` → 补 `BASE_URL`（`f1668ae`） |
| B8 | `zh-TW` 访客被送到 `zh-CN` 副本 | 语言匹配只比主语言，`zh` 前缀先命中 `zh_CN` → 先精确匹配、再退主语言（`fa6e53e`） |
| B9 | 换一次主题，站点主题色和语言被清空 | `applyTheme` 用主题自带的 `site.json` 整体覆盖 → 学生值优先合并 + 单测（应用仓 `943df02`） |
| B10 | 正文里的 `/uploads/xxx.png` 在项目站上 404 | 根绝对路径不会被 Astro 自动加 `base` → 每种语言的构建产物内按各自 base 重写（`9fc9e46`） |

## 二、编辑器与代码（B11–B21）

| # | 症状 | 根因 → 修法（提交） |
|---|---|---|
| B11 | 表格编辑器选中表头行时「删除本行」静默无效 | `removeRow` 没有边界检查，`row = -1` 时直接返回 → 加范围判断（0.2.9b） |
| B12 | 引用块装饰把 `>` 后面一个字符藏掉，`>` 反而露出来 | 隐藏区间起点算错一位 → 区间改为 `line.from + len - 1` 起（0.2.9b） |
| B13 | 标题行左侧莫名出现折叠箭头 | `basicSetup` 自带 `foldGutter` → 改成显式列扩展，去掉折叠（0.2.9b） |
| B14 | 点「显示标记」后 `**` 仍不出现 | 装饰层在 Compartment 里，但没 reconfigure → 加 `useEffect` 派发 reconfigure（0.2.9b） |
| B15 | 阅读预览里公式和脚注不渲染，和真站不一致 | `marked` 默认没有 KaTeX / 脚注 → 接 `marked-katex-extension` + 最小脚注实现（`9065941`） |
| B16 | 切明暗时落地页像"错位" | 浅色截图 1440×900、深色 2056×1214 → 四张统一 1440×900 + 固定 16:10（`af6bafa`） |
| B17 | 主题预览图跟着访客明暗变化 | 预览图做成了明暗成对 → 每套固定一张"默认样子"（`af6bafa`） |
| B18 | 本地构建后 `git status` 出现一堆临时目录 | 多语言构建的 `.build/` 没进 `.gitignore` → 补 `.gitignore`（`db2e3c3`） |
| B19 | 类型检查报重复 i18n key（TS1117） | `table.save`、`editor.table` 各写了两次 → 删重复项（0.2.9） |
| B20 | 概览页偶发 React hook 顺序告警 | `useState` 写在 `if (!site) return null` 之后 → 把 state 提到早返回之前（`c494aae` 期间） |
| B21 | 切到英文外壳后，导航里的「作品」仍是中文 | Fuwari 导航项写死中文，而 i18n 依赖 config 会成环 → 用本地语言表映射（`63461e8`） |

## 三、交互与信息架构（B22–B25）

| # | 症状 | 根因 → 修法（提交） |
|---|---|---|
| B22 | 老站点永远拿不到新主题文件（没有升级入口） | 主题是复制进学生仓库的，没有回拉机制 → 主题卡片加「更新主题文件」（`943df02`） |
| B23 | 搜索 / 统计设置只在 Fuwari 上有，换主题就消失 | 它们被当成"主题选项"声明 → 拆成站点级设置，所有主题都显示（`97e50f6`） |
| B24 | 同一个页面里开关一会儿在右侧、一会儿在标签下方 | 站点设置用 `row-between`，主题选项还是旧布局 → 统一 `FieldRow`（`97e50f6`） |
| B25 | 主题色只能用 12 个色点表达，250 这类值选不出来 | 把 0–360 色带换成了色点 → 改回色带 + 数值 + 预览（`97e50f6`） |

## 四、验收流程（B26）

| # | 症状 | 根因 → 修法（提交） |
|---|---|---|
| B26 | 差点把"KaTeX 没生效"当成线上 bug，实际是抓到了半截页面 | `curl` 拿到 6.8KB 的不完整响应（整页 12KB），只看字节数 > 1000 就采信 → 规则升级：**响应必须以 `</html>` 收尾才采纳**（`a0a5e16`） |

## 五、功能缺陷（B27）

| # | 症状 | 根因 → 修法（提交） |
|---|---|---|
| B27 | 「保存到待发布」的改动只存在内存里，刷新或跳页就丢，且没有任何提示 | `pending` 未持久化，`loadState` 在 `boot` / `uploadImage` / `updateOptions` 时无条件清空 → 按 `owner/repo` 持久化，净化异常 / 旧路径草稿，发布只移除已提交项，登出与换号彻底隔离缓存（`bd9e393`、`73de0e7`） |

## 六、审计发现（B28–B44，2026-12-13）

来源：对照 `addyosmani/web-quality-skills` 与 `vercel-labs/web-interface-guidelines` 的一次横向检查。全部 17 条已修复并线上验证。

| # | 症状 | 根因 → 修法（提交） |
|---|---|---|
| B28 | 每篇文章页都没有 `<h1>`，大纲从 `<h2>` 开始 | Fuwari 把标题渲染成 `<div>` → 改 `<h1>`（主题仓 `8e6028c`） |
| B29 | 文章没有封面时，分享出去是空白卡片 | Fuwari 只在有 cover 时输出 `og:image` → 加默认图 `og-default.png`（`8e6028c`） |
| B30 | sitemap 的 URL 都没有 `lastmod` | `@astrojs/sitemap` 没开 lastmod → 三套主题启用（`e5d8e05`） |
| B31 | 侧栏导航用 `<button>`，不能中键 / ⌘+点击 / 右键新开 | `Layout.tsx` → 改用 `<a href>` + `aria-current="page"`（`bd9e393`） |
| B32 | 发布进度条对屏幕阅读器静音 | 缺 `role="progressbar"` 与 `aria-live` → 补 `role` / `aria-valuenow` / `role="status"`（`bd9e393`） |
| B33 | 上传图片只能用鼠标，键盘进不去 | `UploadButton.tsx` 用 `display:none` 藏 input → `.sr-only` 视觉隐藏 + `:focus-within` 焦点框（`bd9e393`） |
| B34 | 落地页点导航后标题被 64px 顶栏盖住 | 锚点缺 `scroll-margin-top` → 补 64px 与 `scroll-padding-top`（`bd9e393`） |
| B35 | 两个 `<label>` 没绑定输入框 | `Site.tsx` 缺 `htmlFor` → 补 `site-logo` / `site-favicon`（`bd9e393`） |
| B36 | 主题缩略图没有宽高，加载时高度会跳 | `Theme.tsx` / `Setup.tsx` 缺尺寸 → 补 `width` / `height` / lazy / `height:auto`（`bd9e393`、`73de0e7`） |
| B37 | 表格编辑器里的输入框 Tab 进去看不出焦点 | `styles.css` 去掉 outline 后无替代 → 补 `:focus-visible` 高对比边框（`bd9e393`） |
| B38 | 表格编辑弹窗滚动会带动背后页面，Tab 会跑出去 | 缺 `overscroll-behavior` 与焦点陷阱 → 补 `contain`、Tab / Shift+Tab 陷阱、IME Esc 守卫（`bd9e393`） |
| B39 | 改了内容没保存就关标签，一句话都不提醒 | 没有 `beforeunload` → `useBeforeUnload` 在未保存表单与 `pending.length > 0` 时拦截（`bd9e393`） |
| B40 | 表单校验错误没和字段关联，读屏用户不知道错在哪 | 缺 `aria-invalid` / `aria-describedby` → 四个编辑器全量关联（`bd9e393`） |
| B41 | 工作台没有跳转到正文的 skip link | `Layout.tsx` 只有 `<nav>` 与 `<main>` → 新增 `.skip-link` 指向 `#main-content`（`bd9e393`） |
| B42 | 学生正文图片没有 `width` / `height`、没有 lazy | 主题 markdown 输出未设尺寸 → 三套主题正文图补真实尺寸 + lazy（`8e6028c`、`4ec9633`） |
| B43 | 落地页字体外链 Google Fonts，渲染阻塞 | `web/index.html` → 自托管 `web/public/fonts/*.woff2` + `font-display: swap` + preload（`bd9e393`） |
| B44 | 落地页首屏图无 `fetchpriority`，下面四张无 `lazy` | 缺属性 → 首屏双图 `fetchpriority="high"`，下方五图 lazy（`bd9e393`） |

## 七、0.3.2–0.3.4 复查与界面（B45–B69）

| # | 症状 | 根因 → 修法（提交） |
|---|---|---|
| B45 | 一篇文章的 frontmatter 坏掉，整个站点在应用里"连不上"（直接掉回建站页） | `loadSiteState` 逐篇解析无容错，一个文件抛错就整次失败，`locate()` 当成"站点不存在" → 逐文件 try/catch，跳过坏文件并收集 `broken`；概览页列出文件与原因 |
| B46 | 点「报告这个问题」发送过一次后，再打开直接显示上次结果 | `ReportIssue` 的 `result` 重开时没重置 → 打开时 `setResult(null)` |
| B47 | 跨主题回退会删光现有文章 | 回退只按**当前**主题的内容目录筛目标树 → 读目标提交的 `.site.json`，目录不一致就拒绝 |
| B48 | 历史页文件数显示 0 | 正则要求 `files` 后紧跟右括号，真实消息是 `(2 files, delete 1)` → 放宽正则，补 `apply theme` 分支 |
| B49 | 刷新后步骤永远不出现 | 空 job 数组被当成"已完成" → 空数组 / 失败继续轮询，最多 3 分钟 |
| B50 | 回退卡住时按钮永久禁用 | 轮询没有超时 → 加 300 秒上限 |
| B51 | 报告失败时界面无反应 | 错误进了弹窗背后的 banner → 错误显示在弹窗内 |
| B52 | 同一提交可能开出第二条 issue | 搜索索引有延迟，重开弹窗会重置结果 → 按 sha 记住已开 issue，失败后再查一次 |
| B53 | 报告弹窗关闭后焦点丢失 / 没有 Esc | 按钮在弹窗打开时被卸载 → 按 `data-report-trigger` 找回焦点，补 Esc |
| B54 | 建站页三张主题卡被撑到 408px，图 118px，名称不在同一高度 | grid 默认 stretch + 卡片是 `<button>` 垂直居中 + 描述不限行 → `align-items:start` + flex 列 + 描述 2 行截断（实测 186px） |
| B55 | 换主题 / 更新主题文件时：`draft: true` 被剥离导致草稿上线；Sphere 扩展字段丢失；同名文件被静默覆盖 | `migrateContentChanges` 无条件重新序列化，且已解析文章绕过 `existingByPath` 冲突检查 → 目录不变不重写；目录变化统一按 git blob 逐字节搬家 + 冲突保护（`4fd2492`） |
| B56 | 换主题后坏 frontmatter 告警消失；`.site.json` 带尾斜杠时快速启动读不到文章 | GraphQL 收集了 `broken` 未返回；`loadSiteState` 只去前斜杠 → 返回 `broken`、首尾去斜杠、非标准目录回退 REST（`4fd2492`） |
| B57 | Sphere 带上游嵌套 `.mdx` 教程，切主题后构建必炸；上下篇指向自己；RSS 泄露草稿且无日期作品输出 `1970-01-01` | 保留了上游 6 篇嵌套示例；未判 `items.length > 1`；未过滤 `draft` 且用 `new Date(0)` 兜底 → 换扁平 starter；补上下篇保护；RSS 过滤草稿并省略 `pubDate`（主题仓 `59cb568`） |
| B58 | 失败时前面已完成的阶段被标「未执行」；取消误报「已发布」；`timed_out` / `startup_failure` 显示绿标「进行中」 | `summarizeRunStages` 把所有非失败阶段置 `dim`；未区分取消态；未归一化结论 → 保留失败前阶段为 `ok`；校验必经步骤；统一归一化并尊重成功结论（`38c5bef`） |
| B59 | 轮询在 build 完成到 deploy job 创建的空档提前停止；完成时全量刷新清空草稿；切 run 闪上一次的失败步骤 | 只看 `jobs.every(completed)`；调用了会清 `pending` 的 `app.refresh()`；`jobs` 未按 `runId` 绑定 → 新增 `refreshRun`；结合 run + jobs 判断；渲染期按 `runId` 取值（`38c5bef`） |
| B60 | 进度面板 `role="alert"` 藏在折叠区；低 opacity 对比度低于 WCAG AA；浅色焦点框仅 1.15:1 | 错误提示只挂展开态；`opacity: 0.42/0.55/0.65` 叠加 `--muted`；焦点框用浅色薄荷 → 常驻 `sr-only` 实时区；改用合规 `--muted`；焦点框改 `var(--ok)`（`38c5bef`） |
| B61 | 回退确认与实际提交之间存在 TOCTOU：期间新提交会被静默删除；409/422 时旧 diff 被重放到新树 | `planRollback` 读可变分支名；`rollbackTo` 未校验 `baseSha`；`commitOnce` 盲目重试 → 先锁不可变 `baseSha`；校验 `expectedBaseSha` 并传 `expectedParentSha` 禁重试（`034fb14`、`17e6de5`） |
| B62 | 回退提交已写入后，轮询报错会吞掉 `previousSha` 撤销提示；超时误报绿标成功且进度条卡在「排队中」 | 提交与轮询在同一个 `try/catch`；超时未设 `warning`；`progress` 只在 `done` 时清除 → 隔离异常；区分 `done/failed/warn`；超时清理进度条与本地草稿（`034fb14`、`17e6de5`） |
| B63 | 回退弹窗 `Shift+Tab` 会逃出弹窗；中文输入法按 Esc 直接关闭；危险标签被压成灰色，焦点框对比度 1.09:1 | 焦点陷阱未拦 `activeElement === node`；Esc 未判 IME；`.danger` 优先级低于 `.field > label`；缺 `color-scheme` → 修复焦点与 IME 守卫；补 `.field > label.danger` 与高对比焦点环（`034fb14`、`17e6de5`） |
| B64 | 换主题时已有 `spec/about.md` 被样板覆盖；旧 Sphere 的 `public/robots.txt` 与上游 `legal/`、`work/` 残留不删；自定义菜单 `/blog`、`/projects` 被误删 | `applyTheme` 仅在删旧时保留 `spec/`，未跳过写入；只按其他主题现存树清理；`pruneMenu` 严格字符串比对 → 提前读树保留 `src/content/spec/*`；清理 `DEPRECATED_THEME_FILES`；归一化尾斜杠并映射 `/blog`→`/posts/`、`/work`→`/projects/`（`59dfb5b`、`2b1480b`、`890b0f0`） |
| B65 | Cactus 文章页 `og:image` 指向不存在的图且漏 `BASE_PATH`；Fuwari 输出两份 JSON-LD；三套主题 JSON-LD 未转义 `</script>` | Cactus 移除了 satori 端点但未改 `BlogPost.astro`；Fuwari `Layout` 与 `[...slug]` 各输出一份；`JSON.stringify` 未转义 `<` → 改用 `ogImage \|\| cover \|\| /social-card.png` 并按 `BASE_URL` 拼绝对 URL；合并为单份；统一转义 `<` / `>` / `&` / `\u2028` / `\u2029`（`8e6028c`、`4ec9633`） |
| B66 | `profile.social`、`project.link`、`menu[].href`、`identity.logo/favicon` 可注入 `javascript:`；Fuwari 外链 logo 经 `url()` 后 404；多处 `target="_blank"` 缺 `rel` | 未校验协议；Fuwari 无条件包 `url()` → 三套统一 `isSafeLink` / `isSafeAssetUrl`；区分外链 logo 与 `mailto:`；补 `rel="noopener noreferrer"`（`4ec9633`、`6fe4cc2`） |
| B67 | 标签含 `/`、`#`、`?`、`.`、`..` 或空字符串时路由崩溃 / 404；Sphere `/projects/` SSR 阶段闪烁空态 | 原始标签直接拼进单段路径；`SearchCollection` 用 `createSignal([]) + createEffect`，SSR 不执行 → 新增 `tagToSlug` / `tagHref` 并清理空标签；改 `createMemo` 同步 SSR（`4ec9633`、`6fe4cc2`） |
| B68 | Sphere sitemap 未剥 `BASE_PATH` 且未锚定根路径，仓库名为 `blog` / `work` 时清空 sitemap 并误杀 `/posts/blog/`；Fuwari 页脚 Sitemap 双前缀 404 | 正则无 `^` 且直接匹配带 base 路径；相对路径被多语言脚本再加前缀 → 先按路径段剥 `BASE_PATH` 再匹配 `^/(blog\|work)(/\|$)`；页脚改绝对 URL（`4ec9633`、`6fe4cc2`） |
| B69 | 新主题未自带 `src/data/site.json` 时，`applyTheme` 会删掉学生原有的 `site.json`；浅拷贝合并不补嵌套缺省（如 `features.katex`） | `keepPath` 误写 `"_site.json"`；合并用 `{ ...defaults, ...options }` → 修正 `keepPath`；新增 `mergeOptionDefaults` 深合并（保留 `false` / `0` / `""` / 数组）+ 单测（`28db63c`） |

---

## 统计

| 类别 | 编号 | 数量 | 状态 |
|---|---|---|---|
| 构建与主题 | B1–B10 | 10 | 全部已修 |
| 编辑器与代码 | B11–B21 | 11 | 全部已修 |
| 交互与信息架构 | B22–B25 | 4 | 全部已修 |
| 验收流程 | B26 | 1 | 已修 |
| 功能缺陷 | B27 | 1 | 已修 |
| 审计发现 | B28–B44 | 17 | 全部已修 |
| 0.3.2–0.3.4 复查与界面 | B45–B69 | 25 | 全部已修 |
| **合计** | **B1–B69** | **69** | **已修 69，未修 0** |

B1、B5、B6、B7 只在线上构建 / 线上站点才暴露（本地构建看不出来）。这是"每套主题改完必须真站验一遍"这条规则的由来。
