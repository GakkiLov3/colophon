# 0.5.7 验收记录：双语示例内容、WIG 全量修复与 Landing Page 更新

日期：2026-12-19

## 范围与 PLAN 对齐

用户 2026-12-19 明确要求把三件追加事项写入 PLAN 并作为 0.5.x 的一部分：① 使用 `web-design-guidelines` 对全部 Colophon 相关站点 / 应用 / 主题做可达性与健壮性审核并记录进 PLAN；② 现有林小满内容全量中英双语；③ Landing Page 围绕 MCP、逐条多语言等独特能力更新。三项分别记录为 `PLAN.md` §3.0.4 的 1 / 2 / 3（提交 `8c73b95`、`3945a58`），本次全部落地。

## 1. 林小满示例内容全量中英双语

- 通过 MCP `upsert_post` / `upsert_project` 的 `lang` / `translations` 发布：
  - `colophon-demo` `cf74468`（46 files）
  - `colophon-fuwari` `3032176`（46 files）
  - `colophon-cactus` `bc1c67e`（46 files）
  - `colophon-sphere` `6bdc87f`（46 files）
  - 每站 `validate errors=0 warnings=0`，`preview_changes` `total=46`，`post:35`、`project:11`：17 主文章（12 篇中文主稿 + 5 篇英文主稿）+ 17 篇对应译文、5 主作品 + 5 英文译文；清理 0.5.5 遗留的两个 `ko` 译文（通过 `translations: null`）。
- 关于页译文由站点最终同步提交写入（MCP 工具面不含 about）：`about.en.md`（frontmatter `lang: en`、`translationOf: about`），四站最终同步提交 `8cb333b`（demo）、`097cc9e`（fuwari）、`dd954ce`（cactus）、`f682aa7`（sphere）（提交信息 `chore: remove archive filters, refine navigation and localize About`）。
- 四站最终内容验收（`verify-056.mjs --live`）：**138 项 ✓、0 项 ✗**：
  - 内容树 `src/content/{posts,projects,notes,spec}` 共 **81** 文件（34 posts = 17 主 + 17 英/中译文；10 projects = 5 主 + 5 英译文；35 notes；2 about）四站逐文件哈希一致；`public/uploads` 24 文件哈希一致；头像为女性 `/uploads/milo-avatar-2026-06-10.jpg`。
  - 线上 `/en/posts/half-full-and-liubai/` 为英文标题 *Half Full, and a Little Room to Spare*，`/posts/half-full-and-liubai/` 为中文；英文主稿 `notes-on-repairing-a-chair` 在 `/en/` 为英文 *Notes on Repairing a Chair*、在 `/posts/` 为中文译文《修椅子的笔记》；其余译文 / 回退路由按同一逻辑通过。
  - 线上 `/en/projects/wooden-stool-repair/` 为 *Old Wooden Stool Repair* 英文正文且保留两张过程图（HTTP 200）；`/projects/wooden-stool-repair/` 为中文《旧木凳修复》。
  - 四站 `/about/` 含中文「我是林小满」；`/en/about/` 含英文 “I’m Lin Xiaoman”；归档 / 标签 / RSS / 计数每个逻辑条目只出现一次，译文文件无独立路由（404），sitemap 不含 `.en` 文件路径。
  - 四站 Actions 全 success（最终双语 + 0.5.6 提交：demo run `50350694687`、fuwari `50350708246`、cactus `50350715209`、sphere `50350727571`）；模板仓 `50346065593`（`dbd54bf`）success。
  - 小笺仍为 35 条中文原文，不在本轮逐语言范围（PLAN §3.0.4 明确范围，保留全部时间戳与内容）。

## 2. Web Interface Guidelines 全量审核与修复

审核基准 `web-design-guidelines`（commit `434b7f9`）；完整原始发现与逐条严重度已在 `PLAN.md` §3.0.4 记录。修复情况：

### Landing Page（`web/index.html`）

- 新增 `#agent`（真实 MCP 16 工具工作流四步卡片、可复制指令、下载单文件 MCP server、MCP 文档链接、强调不内置聊天框 / 不保管 token / 不替用户未经确认发布）与 `#languages`（逐条多语言 `<slug>.<locale>.md`、真实中英对照文章及关于页链接）区块；更新页面内导航与移动端 `<details class="nav-mobile">` 菜单。
- 修复审核项：
  - `.file-card` region aria-label 随 `applyLang()` 本地化；`data-aria-key="files"`；路径 `translate="no"`。
  - 三张主题卡改为浅 / 深双图：`theme-<id>-light.png` 为懒加载、`theme-<id>-dark.png` 加载后 eager 预加载，`html[data-theme]` 只切 opacity，暗亮切换不产生位移（同时修复 0.5.6 工作台主题缩略图路径与 1440×900 宽高声明）。
  - 主题按钮不再同时修改 `aria-pressed` 与动态 `aria-label`；`navigator.languages` 遍历检测语言；顶栏 / 页脚 / 弹窗使用 `env(safe-area-inset-*)`；`-webkit-tap-highlight-color: transparent`；更新弹窗关闭按钮 44×44、`:focus-visible` 轮廓、深色次按钮边界对比 58%。
  - `fetch("/changelog.json")` 加 8 秒 `AbortController`；切语言同步 `twitter:title` / `twitter:description`；删死代码；主题卡固定指向 `colophon-fuwari` / `colophon-sphere` / `colophon-cactus`；文案中英文数词与标题一致（copy-lint 对比度提示降至 INFO 1/2）。
  - 新增复制指令逻辑（Clipboard → 选区 `execCommand` 回退）与 `aria-live` 反馈；移动菜单链接点击后自动关闭。
- 验证：`pnpm --filter @colophon/web build` 成功；`copy-lint dist/index.html --kind software` **0 FAIL / 2 WARN**（既有 numbered / eyebrows 提示）；生产部署 `https://a2931a33.colophonapp.pages.dev`。
- 真实生产浏览器（ego-browser，`https://colophonapp.pages.dev/`，CDP 禁用缓存）：
  - 页面存在 `#agent`、`#languages`、`[data-copy-target="agent-prompt"]`、`details.nav-mobile`；三张主题卡 href 为 `colophon-fuwari`、`colophon-sphere`、`colophon-cactus`。
  - 初始未滚动时 dark 三图 `complete=true, naturalWidth=1440`，light 三图 `loading=lazy` 未加载；滚动到 `#themes` 后六张图全部 `complete=true, naturalWidth=1440`；暗色下 light opacity `0` / dark `1`；切换明暗后六图 opacity 反转、三张卡 `getBoundingClientRect` 完全一致（无位移/无 overflow-x）、`theme-color` 同步 `#f3efe6`；1440×900 下三卡横向无溢出。
  - 390×844：`overflowX=false`，移动 `<details class="nav-mobile">` 可见，展开含 7 个导航链接，无横向溢出。
  - 点击复制指令：`#agent-copy-status` 文本变为「已复制到剪贴板」。
- 残余说明：仓库自带通用 kit `layout/check.mjs` 是固定 12 栏 kit 规则，Atelier 定制落地页从基线起就有 `edge-left` / `screen-short` / `screen-height` / `neighbour` 命中；原始脚本不读取 waivers（只有 `gate.mjs` 应用且最多 5 条），新增 `#agent` / `#languages` 为同一版式自然延展，未改变既定 Atelier 版式，属已记录、非阻断的既有设计基线偏差（`docs/design-atelier.md`）。

### App / 工作台（`web/src/**`）

- High：`AuthTools` 不再写内联 `style.colorScheme`；`theme.ts#applyMode()` 同时更新 `document.documentElement.style.colorScheme` 与 `meta[name="theme-color"]`，并监听系统明暗变化（`systemDark` state 更新图标 / 标签）。
- Medium：
  - `useModalFocus` 在打开模态期间对 `#root` 设置 `inert`（计数多个弹窗），关闭最后一个后恢复并归还焦点；`ReportIssue` 复用同一 hook。
  - 表单保存失败时 `focusFirstIssue()` 聚焦并滚动到第一个错误字段（`PostEditor` / `ProjectEditor` / `ProfileEditor`；`title`、`slug`、`date`、`desc`、`body` 等映射）；浏览器验证：新文章空标题点击「保存到待发布」后 `activeElement.id="title"`、`aria-invalid=true`、出现「标题不能为空」。
  - `Setup` 改仓库名立即清空旧 `taken` 并进入 `checking`，完成前禁用创建；输入补 `name` / `inputMode="url"` / `spellCheck=false` / `autoCapitalize=off`。
  - `Theme` 卡片标题改 `<h2>`；使用 / 更新按钮 `aria-label` 带主题名；`ContentLanguageBar` 完整 `tablist` → `tab` → `tabpanel(language-fields)`、roving `tabIndex`、方向键 / Home / End、添加语言弹层 Esc 与点击外部关闭并回焦；`SiteSwitcher` 打开聚焦 `.site-menu`、Tab 循环、Esc 关闭回焦「切换网站」；`WysiwygEditor` 文件 accept 移除 `image/svg+xml`；`ReportIssue` 模板与标题按 UI 语言生成、发送中禁用取消并阻止 Esc 关闭；`TagInput` 超长不静默截断（保留草稿并提示 `editor.tagTooLong`）。
- Low：`PostEditor` slug 候选由随机改为日期 + 标题稳定哈希，placeholder 与保存值一致；`MarkdownEditor` `aria-label` 随 UI 语言更新（Wysiwyg 已有 MutationObserver）；`Site.tsx` 页脚 placeholder 本地化、`FieldRow` 无 `htmlFor` 时改 `<span>` 不再用悬空 label；`AuthTools` 图标按钮 label 区分日间 / 夜间；部分表单补 `name` / `autoComplete` / `spellCheck`。
- 验证：`pnpm --filter @colophon/web typecheck`、`test`（**79 tests passed**）、`build` 成功。生产浏览器（ego-browser）验证：
  - 新文章页 `document.documentElement.style.colorScheme="light"`、meta `#f3efe6`；空标题保存后 `#title` 聚焦且 `aria-invalid=true`；更新日志弹窗打开时 `#root.inert=true`、焦点在弹窗按钮，Esc 关闭后 `inert=false` 且焦点回到「更新日志」触发按钮。
  - 生产「切换网站」只列 5 个活跃仓库（详见 [acceptance-0.5.6](./acceptance-0.5.6.md)），弹层打开焦点进入 `.site-menu`、Esc 回焦触发按钮。

### Demo 站 / 四主题 WIG 修复（`colophon-themes`）

subagent 完成主题侧全部 High / Medium 与可做 Low（PLAN §3.0.4 列表），核心改动：

- **Fuwari**：关闭态浮层（NavMenu / DisplaySettings / Search / LightDarkSwitch）`inert` + `aria-hidden` + `visibility:hidden` 同步，触发按钮 `aria-expanded` / `aria-controls`，Escape / 外部点击 / 焦点返回；代码复制按钮 `:focus-within` / `:focus-visible` 可见；`BackToTop` 隐藏时 `inert` + `visibility:hidden` + `aria-hidden`；`ImageWrapper` 支持 eager / `fetchpriority=high` 且未知尺寸加 `aspect-ratio`，首屏 banner / 封面改 eager；`Search` 结果与空态 `aria-live/role=status`、placeholder 补 `…`；`Navbar` 移除与 Svelte 冲突的旧 onclick；`Search` / `LightDarkSwitch` / `DisplaySettings` 从 `client:only` 改 `client:load`（`setting-utils` SSR 守卫）；移除 body OverlayScrollbars；滚动 / resize rAF 节流 + passive；KaTeX observer 清理；`TOC` 自动滚动尊重 reduced-motion；提升元信息对比度；补齐中文站英文残留 aria-label / i18n keys；`transition` 收窄等。
- **Cactus**：返回顶部隐藏时 `inert` + `visibility:hidden` + `aria-hidden`；移动菜单按钮 44×44、`aria-controls`、Escape / 外部点击 / 聚焦首项 / 回焦；删除 `speculationrules` 预取；平滑滚动尊重 reduced-motion；触控目标 36/40 → 44；Pagefind 触发按钮 44。
- **Sphere**：搜索 / 搜索结果计数与空态 `role=status` / `aria-live`；作品列表移除预水合空隙（SSR 基线，Solid `client:load`）；装饰 SVG `aria-hidden`，修复重复 class，interval 清理并响应 reduced-motion，粒子层 `pointer-events-none`；`Drawer` 高度动画改 opacity / visibility；`scroll.js` passive + rAF。
- **Template**：`formatProjectPeriod` 用 `Intl.DateTimeFormat`（zh 保持 `YYYY.MM`，其他语言短月）；非本地项目封面 `aspect-ratio` 防 CLS；主题切换按钮 44px；同步更新共享 `i18n.ts` / `markdown.css`。
- 共享 `markdown.css`：`overscroll-behavior-y: none` 只作用于 `@media (pointer: fine)`，保留粗指针下拉刷新。
- 验证：
  - `pnpm sync:kit` / `sync:kit:check`：四主题各 20 文件一致；`pnpm check:theme all`：cactus / fuwari / sphere / template 根路径、`/demo/`、空小笺构建全部 PASS（最终复核日志见提交门禁）。
  - 各主题 `astro check` 均 0 errors（仅既有 hint）；`git diff --check` 通过。
  - 主题提交 `842ca41`（61 files，+705 / −349）；独立模板仓 `b25dc1a`（4 files，+34 / −9）；四站同步提交 `c425895`（demo，28 files）、`941f49e`（fuwari，28 files）、`f240444`（cactus，7 files）、`38c4e2c`（sphere，20 files，含 `public/js` 资源）。
  - 四站同步后 Actions 均 success：demo `50353509550`（`c425895`）、fuwari `50353518173`（`941f49e`）、cactus `50353527645`（`f240444`）、sphere `50353536167`（`38c4e2c`）；模板仓 `50353484952`（`b25dc1a`）success。
  - 生产浏览器复核（ego-browser，CDP 禁缓存）：Fuwari 关闭态四个浮层 `nav-menu-panel` / `display-setting` / `search-panel` / `light-dark-panel` 均 `inert=true`、`aria-hidden=true`、`visibility=hidden`，触发按钮 `aria-expanded=false` 且有 `aria-controls`；键盘聚焦 `#scheme-switch` 按 Enter 打开时 `aria-expanded=true`、`inert=false`、`visibility=visible`，Esc 后恢复 `expanded=false, inert=true` 且焦点回到 `#scheme-switch`；Cactus 移动端搜索 / 主题 / 打开菜单按钮均为 44×44，菜单按钮带 `aria-controls=navigation-menu`、`aria-expanded=false`；Sphere 首页 21 个 SVG 中可见且无 `aria-hidden` 的装饰 SVG 为 0；重跑 `verify-056.mjs --live` 仍 **138 passed / 0 failed**。

## 3. Landing Page 更新与方案落点

- PLAN §3.0.4 第 3 项要求的“目标 / 信息层级方案 / 实施与验收”已完整写入 PLAN（包含 Hero 主张、AI Agent 区块、逐条多语言区块、主题地板徽标、真实内容与链接、交互与可访问性）。本次按该方案在现有 Atelier 落地页上增量实现 `#agent` 与 `#languages` 两个区块及相关本地化、交互与可访问性修复，未推倒重做。
- 主题卡固定链接规则保持：Fuwari → `colophon-fuwari`，Sphere → `colophon-sphere`，Cactus → `colophon-cactus`；`colophon-demo` 仅为真实验收站，仍在 Hero「看一个真实站点」使用。
- 主题缩略图为林小满三站的浅 / 深真实截图（1440×900）：`web/public/landing/theme-{fuwari,sphere,cactus}-{light,dark}.png`；Fuwari 两张已做 256 色量化优化体积。

## 结论

**0.5.7 核心交付完成**：双语示例内容四站一致并通过 138 项生产验收；Web Interface Guidelines 审核项在 Landing / App / 四主题侧修复到可验证状态，本地门禁与生产浏览器证据齐备；Landing Page 已上线 MCP 与多语言区块并完成明暗 / 移动 / 复制交互验证。仅保留已记录的 generic kit layout 基线残差说明；后续 0.5.8 会对全仓做独立对抗式审查与健壮性迭代。
