# Colophon 所见即所得编辑器试验验收记录（分支 `feat/wysiwyg-editor`）

> 文档状态：历史记录（对应版本快照）；当前定位与有效规则以 [AGENTS.md](../AGENTS.md)、[PLAN.md](../PLAN.md) 为准，文档索引见 [docs/README.md](./README.md)。

> 本文件记录把正文编辑器从 CodeMirror 源码编辑替换为 **Milkdown / ProseMirror 直接所见即所得** 的试验实现与验收证据。
> 分支基于 main `8fb01f0`；在不污染 main 的前提下完成开发、对抗式验收、生产环境真实浏览器测试后，再通过 PR 合并到 `main`。

## 0. 分支与提交

| 项 | 内容 |
|---|---|
| 分支 / worktree | `feat/wysiwyg-editor` @ `/Users/gyk/GitHubProjects/Colophon-wysiwyg` |
| 核心提交 | `09b9799` 初始 WYSIWYG 替换<br>`ae13419` 修复同步/安全/HTML/表格问题<br>`42b4608` 修复 URL 反斜杠、列表列对齐、HTML 多余属性保留<br>`a14a66b` 修复连续插入块时前一个块被替换（生产实测发现） |
| 生产应用 | <https://colophonapp.pages.dev/app/>（分支试验部署 `--branch main`：<https://f3454ef0.colophonapp.pages.dev>；此前 `e07afec9`） |
| 生产测试站 | <https://gakkilov3.github.io/colophon-036-test/>（当前为 Sphere；`colophon: update theme sphere` 之后） |

## 1. 实现概要

- **默认正文编辑器**：`web/src/editor/WysiwygEditor.tsx`（Milkdown 7.25 + ProseMirror），按需懒加载 chunk；原 `MarkdownField` 变成薄包装；CodeMirror `MarkdownEditor` 仅作为可选的「源码模式」懒加载。
- **Markdown 契约不变**：`web/src/editor/remark-directives.ts` + `schema.ts` 把以下结构映射为富内容节点/marks，并可序列化回原格式：
  - 标题、段落、加粗/斜体/删除线/下划线/荧光笔/颜色/字号、剧透、列表/任务/引用/分割线、链接、图片（alt）、代码块、GFM 表格；
  - Admonitions（`:::note[...]` / `> [!NOTE]`）、GitHub 卡片 `::github{...}`、视频 `::video{...}`（真实 YouTube/Bilibili iframe，未知合法 URL 降级链接卡）、行内/块级 KaTeX（`$...$` / `$$...$$`）；
  - 既有 `<u>`、`<mark>`、`<span style="color:...">` / `font-size` 行内 HTML 可解析并重新序列化；未知 HTML 原样保留。
- **工具栏**：仅图标按钮 + 段落样式下拉，保留 `aria-label`/`title`/`data-tip` 悬浮与键盘 focus 提示；插入面板：图片（alt 队列）、视频、Admonition、GitHub 卡片、公式、链接、表格工具（插入 3×3、上下/左右加行列、删除行列、整列对齐）。
- **安全**：`web/src/editor/url-safety.ts` 强制资源/导航白名单（拒绝 `javascript:`、`data:`、`//`、反斜杠/控制字符、`https:evil`/`https:/evil`）；外部链接 DOM 带 `target="_blank" rel="noopener noreferrer"`；视频 iframe 只使用 `resolveVideo` 白名单域名。
- **交互**：`listenerConfigCtx` 设 `debounce: 0` + 切换源码前调用 `getMarkdown()` flush，避免快速切换/保存丢最后输入；源码模式与 WYSIWYG 互相往返；`ensureInsertionPoint` 避免未聚焦编辑器时把图片塞进标题；`insertBlockMarkdown` 使用 ProseMirror `parserCtx` + 事务直接在当前顶层块之后插入并放置光标，连续插入 GitHub/视频/Admonition/表格不再覆盖前一个块；表格 `Tab` 在末格自动加行。
- 依赖：`@milkdown/kit@7.25.0`、`remark-directive@^4.0.0`、`remark-math@^6.0.0`，移除未使用的 `@milkdown/react`。

## 2. 本地可复现检查

```bash
cd /Users/gyk/GitHubProjects/Colophon-wysiwyg
pnpm install --frozen-lockfile --offline
pnpm --filter @colophon/web test
pnpm --filter @colophon/web typecheck
pnpm --filter @colophon/web build
pnpm --filter @colophon/core test
```

实测结果：

| 检查 | 结果 |
|---|---|
| `web: pnpm test` | **12 / 12 通过**（`markdown-image` 3、`remark-directives` 7、`url-safety` 2） |
| `web: pnpm typecheck` | `tsc --noEmit` 通过 |
| `web: pnpm build` | 通过；主包 `app-*.js` 约 490KB / gzip 152KB 不再包含 Milkdown/CodeMirror/KaTeX；`WysiwygEditor` 懒加载 chunk 约 839KB / gzip 255KB；`MarkdownEditor`（源码模式）约 539KB / gzip 187KB；仅既有 >500KB chunk 警告 |
| `core: pnpm test` | 11 个测试文件、154 项通过 |
| 懒加载 | 初始文章页不请求 CodeMirror 与 KaTeX 运行时代码；点击「切换到源码模式」才请求 `MarkdownEditor-*.js`；主包不含 Milkdown |

`remark-directives.test.ts` 覆盖：指令/数学/HTML marks 转换、GitHub alert、属性转义、未知 HTML 保留、组合 `color + font-size` 嵌套、表格单元格 marks、游离闭合标签、嵌套 Admonition 幂等（无 `::\:` 污染）、未闭合 spoiler 保留、受支持标签带额外属性保持原文。<br>
`url-safety.test.ts` 覆盖：图片/链接白名单、`/\evil`、`\\evil`、`https:evil`、`https:/evil`、`javascript:`、`data:`、`mailto:` 等。

## 3. 对抗式验收（subagent）

| 轮次 | 结论 | 处理 |
|---|---|---|
| 第 1 轮（`09b9799`） | **NOT PASS**，6 个阻断 | ① 切换源码丢最近输入 → `debounce:0` + flush；② 链接面板写坏带 `[` 文字/带括号或空格 URL → 改用 ProseMirror link mark 事务 + URL 空格编码；③ HTML/指令往返丢标签与组合 style、嵌套 admonition、未闭合 spoiler → 重写行内 HTML 包装器并保留未知/多余属性、嵌套容器与未闭合文本幂等；④ Admonition 标题含 `]` 写坏语法 → 输入过滤 + 序列化转义 + 正文 `:::` 中和；⑤ 图片/链接 URL 白名单未强制 → 自定义 image/link schema + 安全 URL 模块 + 外部链接 `target/rel`；⑥ 表格编辑退化 → 表格工具面板 + `tableTabPlugin`（Tab/Shift+Tab，末格加行） |
| 第 2 轮（`ae13419`） | **NOT PASS**，3 个阻断 | ① `/\evil`、`https:evil` 绕过 URL 白名单 → 拒绝反斜杠/控制字符，严格 `https?://`，mailto 需 `@`；② 表体单元格对齐不生效 → `setColumnAlign` 同时更新表头与数据单元格；③ `<u class>`/`<mark id>`/`<span class style>` 丢属性 → 仅精确匹配无额外属性的受支持标签才转 marks，其余整段保留；新增单测 |
| 第 3 轮（`42b4608`） | **PASS** | 12 项 web 测试 + 154 项 core 测试 + 浏览器临时 harness 全部通过；无阻断 |
| 生产实测后补充（`a14a66b`） | 生产发现连续插入块覆盖前一块 → `insertBlockMarkdown` 直接事务插入；需最终复审确认 | 见 §4 真实测试与 §5 最终生产验收 |

## 4. 生产环境真实测试（ego-browser）

部署方式：从 worktree `feat/wysiwyg-editor` 构建后执行 `npx wrangler pages deploy dist --project-name colophonapp --branch main`，最终部署 <https://f3454ef0.colophonapp.pages.dev>（生产别名 <https://colophonapp.pages.dev>）。浏览器清缓存后确认加载最新资产 `app-B17gn9tK.js`。

### 4.1 既有复杂文章打开与渲染

打开 `https://colophonapp.pages.dev/app/?v=wysprod2#/posts/post-20261214-guv2`：

- 默认 `.ProseMirror` 存在、`.cm-editor` 不存在（无源码行号/语法）；22 个工具栏按钮全部为 SVG（`nonSvgButtons: []`）。
- `.ProseMirror` 文本不包含 `::video`/`:::note`/`::github` 等源码语法；渲染 2 个 Admonition、1 个 GitHub 卡片、2 个视频 iframe（Bilibili + YouTube 真实嵌入地址）、1 个 Spoiler、3 个 KaTeX 公式、1 个 `img`（`alt="截图 [1]"`）。
- 在编辑器内 iframe 子树快照：YouTube 根 `Me at the zoo - YouTube`（`YouTube 视频播放器` + `video`）；Bilibili 根 `External Player - 哔哩哔哩嵌入式外链播放器`（`video`）。

### 4.2 新建文章与完整 WYSIWYG 发布

`#/posts/new` 浏览器操作（标题「所见即所得实测」、slug `wysiwyg-live`）：

- 输入第一段→ Enter → 工具栏依次切换加粗/斜体/下划线/荧光笔/剧透 mark 并输入文字；换行后点击引用按钮输入「引用的句子」。
- 工具栏插入：YouTube `https://www.youtube.com/watch?v=jNQXAC9IVRw`、Bilibili `https://www.bilibili.com/video/BV1GJ411x7h7`、GitHub 卡片 `GakkiLov3/colophon`、Admonition（warning 标题「生产验收」）、行内公式 `E=mc^2`、块级公式 `a^2 + b^2 = c^2`、链接「示例链接」→ `https://example.com/wysiwyg`、3×3 表格、图片上传 `/tmp/我的 图片.png`（中文+空格文件名）。
- 上传图片触发 alt 面板（`#wys-alt-input` 聚焦）；输入 `截图 [1]` 点击「插入」后生成 `/uploads/所见即所得实测-2026-12-15-2.png`（首次上传遇网络抖动但 commit `39b7810` 已创建；重试后去重生成 `-2`，commit `06e2584`，alt 面板成功后写入）。
- 快速输入防抖：输入字符后立即点「切换到源码模式」，源码模式 `.cm-content` 包含最后输入；在源码模式追加段落再切回 WYSIWYG，追加段落保留。
- 保存到待发布（1 处改动）→ 发布无阻塞弹窗（站点分享图已配置、图片 alt 非空）→ commit `e3815b9`，run `49463928334` success。
- 线上页面 `https://gakkilov3.github.io/colophon-036-test/posts/wysiwyg-live/` HTTP 200：`h1=1`、BlogPosting JSON-LD；**strong/em/u/mark、spoiler「隐藏剧透」、quote、2 个视频 iframe（YouTube/Bilibili）、GitHub 卡片、warning Admonition「生产验收」、KaTeX 1、表格 1（表头可编辑）、图片 `alt="截图 [1]"` naturalWidth 640、链接 `https://example.com/wysiwyg`** 全部渲染；已提交 Markdown 中指令/公式/图片 alt 与契约一致。

### 4.3 既有文章往返编辑

清空浏览器 `colophon.state.v1.*` 缓存并重新加载 `post-20261214-guv2`，确认读取到最新仓库内容（2 个视频 iframe）。鼠标点击正文「公式：」段落并输入 ` 往返OK` → 保存待发布 → 发布 → commit `e2ff002`，run `49464970710` success。

对前后文件做 diff：新增文字、`> [!NOTE]` 归一化为等价 `:::note`、部分空行规范化；**`::video`（Bilibili/未知/YouTube）、`:::note[验收说明]`、GitHub 卡片、`:spoiler[...]`、两个公式、代码块、带转义 alt 的图片全部保留**，无内容丢失。线上文章仍为 200 并渲染视频/公式等。

### 4.4 生产表格工具与对齐

打开 `wysiwyg-live` 编辑：真实鼠标点击表体第 2 列单元格 → 表格工具面板点击「居中」→「下方加行」→ 取消；DOM 行数 3→4，body 列 2 所有单元格 `textAlign: center`、其余列保持 start；保存/发布 commit `db12c9e`，run `49465232306` success；提交 Markdown 表格分隔行变为 `| ----- | :-: | -- |` 且多一行。

### 4.5 回归检查

同一生产 app 构建下：

- `#/theme`：主题卡片仅 `Fuwari` / `Astro Sphere` / `Astro Cactus`（`Colophon Starter` 不显示）；Sphere 选项仅有 `postsPerPage` / `features.rss` / `features.katex`，无主题色。
- `#/site`：站点分享图 `/uploads/站点分享图-2026-12-15.png`，预览读取仓库 raw URL 且 `naturalWidth=1200`；Search Console 指引 3 步存在。
- 1440/1024 视口：`.wys-toolbar` / `.wys-field` 无页面横向溢出（`documentElement.scrollWidth === clientWidth`；tooltip 伪元素使 toolbar `scrollWidth` 略大 28px，无可见按钮裁切）；工具栏 22 个按钮全部 SVG 且有 aria-label。

### 4.6 生产实测发现并修复的额外缺陷

连续插入 GitHub 卡片、YouTube 视频、Bilibili 视频、Admonition 时，通用 Milkdown `insert` 宏会在相同位置替换前一个块；生产实测发现后以 `insertBlockMarkdown`（`parserCtx` + 事务直接插入在当前顶层块之后并移动光标到新段落/容器）修复，复现序列后 1 卡片 + 2 视频 + 1 提示块全部保留且源码顺序正确。

## 5. 最终验收与已知边界

- **最终生产对抗式验收：PASS**（subagent 对 `53dbd5d`、生产实测与本文档逐项复核）：确认 `a14a66b` 连续插入 GitHub/YouTube/Bilibili/Admonition/表格全部保留且光标位置正确，行内插入无回归；线上 `colophonapp.pages.dev` 资产 `app-B17gn9tK.js` / `WysiwygEditor-DlRS5oez.js` 与本地分支构建 **SHA-256 逐字节一致**；`wysiwyg-live` 与 `post-20261214-guv2` 的页面内容、提交 run（`e3815b9`/`49463928334`、`e2ff002`/`49464970710`、`db12c9e`/`49465232306`）、主题页/站点页回归均核实；web 12/12、core 154/154、typecheck、build、frozen install 通过。
- 已知边界 / 非阻断：
  - 源码模式（高级回退）图片上传传递了 `uploadContext` 但仍直接插入 `![]()`，没有 alt 弹窗；
  - `.wys-image-invalid` 无独立样式；未知 HTML 在 WYSIWYG 中以原始标签文本节点呈现（源码模式可编辑）；
  - WYSIWYG chunk 约 839KB / gzip 255KB，触发既有 >500KB Vite 警告；主包反而降到约 490KB；
  - 工具栏 tooltip 伪元素导致 `scrollWidth` 多 28px（页面无横向溢出）；
  - 编辑器展示统一的富文本排版；不同主题最终视觉仍需发布后看真站。
  - `insertBlockMarkdown` 在原子块/表格后追加空段落以放置光标；若后面原本已有内容，保存后可能留下一个 `<br />` 空段落（不丢内容、往返幂等，用户在新段落输入后消失），后续可清理。
  - 线上 Sphere 的 Admonition 内容中写行内公式 `$E=mc^2$` 时，主题行内 KaTeX 渲染为纯文本（块级公式正常）；原始 Markdown 正确，属于 Sphere 主题既有行为，与编辑器无关。
  - 生产 app 当前部署的是分支构建（供真实环境验收）；PR 已提交到 `main` 等待合并，合并后 main 与线上代码一致。

## 6. Copilot PR 评论查证与跟进（branch `fix/wysiwyg-review`）

PR #2 合并后 Copilot 提出 7 条 inline 评论，逐条查证**全部属实**并在跟进分支修复（提交 `3de150d`、`32e515b`）：

| # | Copilot 指出 | 查证结论 / 修复 |
|---|---|---|
| 1 | 颜色/字号复用 `toggleMark` 按类型开关，选红改蓝会清除 mark | 属实。新增 `setMark`（按属性替换：range 先 remove 同类型再 add 新 attrs；折叠光标 `setStoredMarks` 替换同类型），红→蓝、24→14 均生效 |
| 2 | 段落样式下拉不同步当前选区，无法把标题改回正文/正文改标题 | 属实。`selectionUpdated` 回调里的 `selection.$from` 计算标题级别（`view.state` 在回调时尚未更新，`32e515b` 修正），初始/点击/键盘移动同步；正文→H2→正文正常 |
| 3 | 插入面板 Enter/Escape 未判断 IME 组合输入 | 属实。所有面板输入统一 `isImeComposing`（`isComposing` 或 keyCode 229），中文选词回车不误提交，正常 Enter/Escape 正常 |
| 4 | 折叠光标清除颜色未处理 stored marks | 属实。`clearMark` 对空选区过滤 `storedMarks`/当前 marks 并 `setStoredMarks`；光标处继续输入不再带颜色 |
| 5 | 组合 `color + font-size` span 关闭时只弹出一层 | 属实。闭合时找到整个 group 起点并一次弹出所有同组 wrapper，`</span>` 后普通文字不再被染进外层 color span |
| 6 | `safeLinkHref`/`safeImageSrc` 在 parse/serialize 时丢弃 `#section`、`./file.pdf`、`./diagram.png` 等相对 URL | 属实。拆分为安全渲染函数与 Markdown 序列化函数：相对路径/锚点/合法 http(s)/mailto 原样往返，危险协议（`javascript:`/`data:`/`//`/反斜杠/`https:evil`）仍被拒绝 |
| 7 | Studio 把 `/uploads/...` 当工作台域名相对地址导致图片损坏 | 属实。新增 `imageContextCtx`（`siteUrl` + `repo rawBase`）与 `resolveEditorImageSrc`：`/uploads/...` 解析到 raw.githubusercontent 的 repo public 文件、站内 `/...` 解析到用户站点 URL、外链不变；`data-markdown-src` 与 Markdown 输出保留原 `/uploads/...` 路径。生产实测 `naturalWidth=640` |

验证：web 测试 **14/14**（新增相对 URL/锚点往返、图片解析等用例）、core **154/154**、typecheck、build、frozen install 全部通过；生产部署分支构建实测图片显示、颜色替换（红→蓝）、标题同步（点击 正文/H2 下拉同步）、IME 回车拦截；独立 subagent 首轮发现标题下拉滞后（finding 2 修正不完整）→ `32e515b` 修复后复验 **PASS**（初始 H1=1 / P→0 / H2→2 / P→0 / H1→1 与方向键移动全部正确，无回归）。
