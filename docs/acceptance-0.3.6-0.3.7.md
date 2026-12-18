# Colophon 0.3.6 / 0.3.7 验收记录

> 文档状态：历史记录（对应版本快照）；当前定位与有效规则以 [AGENTS.md](../AGENTS.md)、[PLAN.md](../PLAN.md) 为准，文档索引见 [docs/README.md](./README.md)。

> 这个文件保留 0.3.6 与 0.3.7 的**可复现证据**：命令、结果、线上地址、构建 run、真实浏览器交互记录与对抗式验收结论。
> 契约在 [AGENTS.md](../AGENTS.md) §8，主题契约总表在 [colophon-themes/THEMES.md](https://github.com/GakkiLov3/colophon-themes/blob/main/THEMES.md)。

## 0. 交付物

| 项 | 地址 / 标识 |
|---|---|
| 应用 | <https://colophonapp.pages.dev/app/>（最终本次部署 <https://8e521308.colophonapp.pages.dev>） |
| 应用仓库 | <https://github.com/GakkiLov3/colophon>，代码提交见 §1 |
| 主题仓 | <https://github.com/GakkiLov3/colophon-themes>，最新 `3cd3714` |
| Fuwari 演示站 | <https://github.com/GakkiLov3/colophon-fuwari> → <https://gakkilov3.github.io/colophon-fuwari/> |
| 最小模板仓 | <https://github.com/GakkiLov3/colophon-theme-template>（同步至 `93037be`；演示站 run `49361566041` success） |
| 生产验收站 | <https://gakkilov3.github.io/colophon-036-test/>（子路径站点，Fuwari → Cactus → Sphere 实测） |
| Fuwari 演示站构建 | run `49345427230`（build + deploy success） |

应用代码提交：

- `55c698a` — `feat: add v0.3.6 workbench polish and v0.3.7 content and SEO details`（工作台 + core 合同 + 测试 + AGENTS 契约）
- `de1f973` — `fix: keep theme form edits after image upload and use local date in filenames`（生产实测发现：头图上传后表单状态被刷新、默认文件名用了 UTC 日期）
- `85dfa46` — `fix: resolve site share image preview through the repository`（生产实测发现：分享图预览在应用域用 `/uploads/...` 导致 404）
- 验收文档提交（本文件）

主题仓提交：

- `b26ad71` — `feat(themes): add banner, math, code copy, content timelines, share image and pagination metadata`
- `3cd3714` — `fix(markdown): parse titled admonitions adjacent to leaf directives`（生产实测发现：Sphere 中紧跟在 `::video` 后的带标题 Admonition 未被转换）
- CI：`Theme Contract CI` 在 `b26ad71`、`3cd3714` 上均 **success**（run `49353356329`、`49360739439`），矩阵覆盖 fuwari / cactus / sphere / template

## 1. 本地可复现检查

```bash
cd /Users/gyk/GitHubProjects/Colophon
cd core && pnpm test && pnpm typecheck
cd ../web && pnpm test && pnpm typecheck && pnpm build

cd ../colophon-themes
node scripts/sync-kit.mjs --check
node scripts/check-theme.mjs all
```

实测结果：

| 命令 | 结果 |
|---|---|
| `core: pnpm test` | 11 个测试文件、**154 项测试全部通过**（含 `preview.test.ts` 23 项、`v036-037.test.ts` 19 项） |
| `core: pnpm typecheck` | `tsc --noEmit` 通过 |
| `web: pnpm test` | `node --test test/*.test.ts`：3 pass / 0 fail（真实 `marked` 验证 `![截图 \[1\]](...)` → `<img alt="截图 [1]">`） |
| `web: pnpm typecheck && pnpm build` | 通过；Vite 构建 180 modules，约 0.9s（仅既有 >500 kB chunk 提示） |
| `sync-kit.mjs --check` | 4 套主题各 14 个共享文件逐字节一致（cactus / fuwari / sphere / template） |
| `check-theme.mjs all` | 4 套主题均 PASS，且每套都跑 **根路径 `/` + 子路径 `/demo/`** 两次构建 |
| `astro check` | Cactus / Sphere / Template：0 errors；Fuwari：仅既有 `Navbar.astro:66 <LightDarkSwitch client:only="svelte">` 1 个类型错误（运行时/生产正常），无新增错误 |
| 锁文件 | cactus / template / fuwari `pnpm install --frozen-lockfile --offline --ignore-scripts` 通过；sphere `npm ci --dry-run --offline --ignore-scripts` 通过 |

`check-theme.mjs all` 在 0.3.5 基础上新增断言（每项都在根路径、`/demo/` 与默认/en 语言外壳检查）：

- 主题选项 `type:"image"` / `select.choices` 校验；Fuwari `banner.src` fixture 真正渲染 `#banner-wrapper` / `#banner`（根路径 `/uploads/...`、子路径 `/demo/uploads/...`、`object-position: top`），且 fixture PNG 不存在时不再静默跳过。
- **KaTeX 地板**：静态要求 `capabilities.provides` 含 `katex`、`features.katex` 选项 `type:"boolean"` / `default:true` / `requires:"katex"`、`src/data/site.json#features.katex === true`；构建始终断言 `.katex` 标记 + CSS（负向：临时设 `features.katex=false` 时 checker 退出 1 并报 `src/data/site.json#features.katex 默认必须为 true`）。
- 代码高亮 + 共享复制按钮标记（`data-colophon-code-copy` + `.colophon-code-copy` 样式）；视频 YouTube / Bilibili `loading="lazy"` iframe、未知链接 fallback、原始 `<iframe>` 保留。
- fixture 包含 `::video` 后紧跟带标题 `:::note[TITLE]` 的相邻写法与 `> [!TIP]`，断言两者都被转换（防止 Sphere/Satteri 解析回退）。
- 注入 2 个临时作品（`2025-03 → present`、`2024-01 → 2024-06`）与 2 篇临时文章、2 个浏览器壳 fixture、临时 PNG；断言 `/archive/` 作品时段与排序（有日期按 `start` 倒序、`present` 本地化为「至今 / Present」等、无日期按 `order` 排末尾）、`/projects/` 仍按 `order`；内容卡片 SSR 计数与 `#posts` / `#projects` 链接带正确 base/语言前缀；`site.json#shareImage` fixture 生效于无封面文章与首页 `og:image`；文章 `BlogPosting` / 其他 `WebSite` 且每页恰好 1 条 JSON-LD；主分页链与 Cactus 标签分页链的 `rel=prev/next`（首/中/末页、根/子路径、默认/en）。
- 所有 fixture 在 `finally` 还原/删除（源码校验和恢复验证通过，无 `zz-colophon` 残留）；concurrent check 有 per-theme 临时锁。

## 2. 对抗式验收（每个子阶段独立 subagent）

| 子阶段 | 验收结论 | 发现 → 处理 → 复审 |
|---|---|---|
| 0.3.6 工作台 | **PASS** | 阻断 0；非阻断加固：围栏代码块内 `:::` 提前闭合、段中 leaf directive 嵌套 DOM、视频 URL 含 `}`、头像上传上下文；修复后 core 150 / web 3 测试通过 |
| 0.3.6 主题侧 | **PASS** | 阻断 0；后续补强：检查器 banner 不再静默跳过、Fuwari `ko` 补齐 `copyCode/copied` |
| 0.3.7 工作台 | **NOT PASS → PASS** | 阻断：`escapeImageAlt` 只转义 `]` 不转义 `[`，`截图 [1]` 导致预览/发布站无法渲染图片 → 同时转义 `\ [ ]` 并加真实 `marked` 测试；另外将作品纳入发布前自检、修正代码围栏/尖括号目标/无引号 alt 的误报漏报、上传文件名白名单清理 `#()[]%&'{}`、分享预览标题回退站点域名、`仍然发布` 焦点恢复；复审 **PASS** |
| 0.3.7 主题侧 | **NOT PASS → PASS** | 阻断 1：Cactus 标签分页缺 `rel=prev/next` → 接入并让 checker 覆盖标签分页链；阻断 2：客户端 bundle 丢 `SITE_LANG`（Sphere `/en/projects/` 交互后回中文、Fuwari `/en/` 客户端文案中文）→ 四套 `<html data-colophon-build-lang>` + 共享 `resolveBuildLang` 读 DOM；阻断 3：checker 不强制 KaTeX 地板 → 静态 + 构建强制断言并负向测试；文档同步；复审 **PASS** |

## 3. 真实生产环境验收（ego-browser，真实 GitHub Actions）

工具：本机 `ego-browser`（真实 Chromium 浏览器）驱动 `https://colophonapp.pages.dev/app/`；站点仓库 `GakkiLov3/colophon-036-test` 通过 GitHub Pages Actions 真实构建部署。

### 3.1 建站与基础

- 浏览器从登录态清空本地站点后重新走建站流程：子路径仓库名 `colophon-036-test`，主题 `Fuwari`，点「创建网站」。
- 初始 run `49353541769`：初始 commit 尚无 `.site.json`，build 作业步骤被跳过、deploy skipped；随后自动 run `49353671583` build + deploy success；线上 `https://gakkilov3.github.io/colophon-036-test/` 返回 **200**，以 `</html>` 收尾，`data-content-card`、`data-colophon-build-lang="zh_CN"` 存在。
- 0.3.7 期间所有对 `colophon-036-test` 的提交 run 均 success（`b67ea0d`、`fd9cba4`、`4e21ad8`、`6382cdf`、`5f00a10`、`18d7780`、`3b20b86`、`4873ce8`、`6a7d502`、`e27fa1a` 等；见 GitHub Actions 或下表）。

### 3.2 Fuwari 头图、主题色与换主题保留（0.3.6 验收 2、6）

| 步骤（浏览器真实操作） | 观测证据 |
|---|---|
| 打开 `#/theme` | 出现「头图」路径输入 + 上传 + 清除、位置下拉（顶部/居中/底部，默认 `center`）；主题色卡片有主色条、数值气泡、360° 渐变条（7-stop `linear-gradient(90deg, …)`）、恢复默认；仅 Fuwari 声明头图选项 |
| 拖动/改色相到 180、点「恢复默认」 | 气泡由 `250→180`，恢复默认按钮回 `250`；再次设 `200` |
| 上传 `/tmp/colophon-banner-test.png`（位置设为底部） | 文件实际 commit `colophon: upload 头图-2026-12-15.png`；表单值 `/uploads/头图-2026-12-15.png`、`bottom`、`200`；保存 commit `f1c89f8`，run `49354285498` success |
| 线上首页（Fuwari） | `#banner-wrapper` 存在；banner `<img>` `naturalWidth=1200`、`objectPosition: 50% 100%`、`width=2044`；`--configHue: 200`；`og:image` 等正常 |
| 点「清除」→ 保存 | `site.json` `banner.src:""`；commit `a127b01`，run `49354853283` success；线上 `id="banner-wrapper"` 出现次数 **0** |
| 再次上传同名头图 | 去重生成 `/uploads/头图-2026-12-15-2.png`（commit `70a8b3f`）；保存 commit `bda26fe`，run `49355279544` success；线上 banner 图片 src 为 `-2.png` |
| 切到 Astro Cactus | 浏览器点击「使用」，约 40s 完成；主题页选项只剩 themeColorHue / postsPerPage / features.rss / features.katex，**不显示头图**；`site.json` 中 `banner.src` 与 `banner.position` 仍保留；线上 Cactus 无 banner 且内容卡片正常 |
| 切回 Fuwari | 浏览器点击「使用」；主题页自动回填 `bannerSrc=/uploads/头图-2026-12-15-2.png`、`position=bottom`、`hue=200`；commit `8a735ae`，run `49356258068` success；线上再次出现 banner（`--configHue: 200`） |

> 附加：根路径与子路径（`/demo/`）的 banner 渲染、`object-position` 与非法 URL 拒绝（`//evil`、`javascript:`、`data:`）由 `check-theme.mjs all` 和对抗验收实测覆盖。

### 3.3 通用 Markdown、真实视频与编辑器（0.3.6 验收 3、4、5）

**真实视频测试（特殊要求）**

使用的真实视频（均通过公开接口核验，不是占位 ID）：

- YouTube：`https://www.youtube.com/watch?v=jNQXAC9IVRw`
  - oEmbed（经代理）返回 `title: "Me at the zoo"`, `author_name: "jawed"`, `thumbnail: i.ytimg.com/vi/jNQXAC9IVRw/...`；
  - 嵌入地址 `https://www.youtube-nocookie.com/embed/jNQXAC9IVRw` HTTP **200**，141707 bytes；
  - 在线上文章页 iframe 子树快照：根 `Me at the zoo - YouTube`、`YouTube 视频播放器`、`video`；点击「播放视频」后出现「暂停视频」与「已播放时长 3 seconds」。
- Bilibili：`https://www.bilibili.com/video/BV1GJ411x7h7`
  - `https://api.bilibili.com/x/web-interface/view?bvid=BV1GJ411x7h7` 返回 `code:0`，`title: "【官方 MV】Never Gonna Give You Up - Rick Astley"`；
  - 嵌入地址 `https://player.bilibili.com/player.html?bvid=BV1GJ411x7h7&page=1` HTTP **200**，6747 bytes；
  - 在线上文章页 iframe 子树快照：根 `External Player - 哔哩哔哩嵌入式外链播放器`、`哔哩哔哩播放器`、`video` 与弹幕文本。

**浏览器操作与线上结果**

- `#/posts/new`（真实工作台）：填写标题「视频与写作实测」/摘要；点图标工具栏「插入视频」→ 粘贴上述真实 YouTube、Bilibili URL 与未知 `https://example.com/colophon-not-video`，分别插入 `::video{...}`。
- 图标工具栏实测（浏览器 DOM）：主工具栏 11 个图标按钮只有 `<svg>`（textContent 为空）、`aria-label`/`title`/`data-tip` 齐全（加粗/斜体/删除线/下划线/荧光笔/更多格式/文字颜色/插入视频/表情/插入图片/显示标记；光标在表格内时额外出现「编辑表格」；「阅读预览」为文字按钮）；「更多格式」面板 19 个图标入口，含「提示块（Admonition）」「GitHub 仓库卡片」「剧透（悬停显示）」「插入视频」。
- 1440×1024 宽度：`.md-toolbar` / `.md-field` `scrollWidth == clientWidth`（1440 时 1004，1024 时 712），横向溢出 **0**；键盘 `focus` 到按钮有 `::after` 提示内容。
- 正文插入：`:::note[验收说明]`、`> [!NOTE]`、`::github{repo="GakkiLov3/colophon"}`、`:spoiler[隐藏的剧透内容]`、KaTeX、JS 代码块；通过工具栏图片按钮上传 `/tmp/我的 图片.png`（中文+空格原文件名），出现 `role="dialog"` alt 提示（`图片说明（alt）`，可跳过/插入），输入 `截图 [1]` 插入 `![截图 \[1\]](/uploads/视频与写作实测-2026-12-14.png)`。
- 工作台阅读预览实测：2 个 `.colophon-admonition`、1 个 `.colophon-github-card`、1 个 `.colophon-spoiler`（点击后 `is-revealed`）、2 个 `.katex`（含 1 个 display）、2 个 `loading="lazy"` 白名单视频 iframe（`https://player.bilibili.com/player.html?bvid=BV1GJ411x7h7&page=1` 与 `https://www.youtube-nocookie.com/embed/jNQXAC9IVRw`）、1 个 `.colophon-video-fallback` 链接、`.md-code` 有 `tok-*` 高亮 + 复制按钮（点击后 `aria-live` 显示「已复制」）、`<img alt="截图 [1]">`。
- 真实发布（commit `b67ea0d`，run `49356895473` success）后线上三主题文章 `/posts/post-20261214-guv2/`（Fuwari / Cactus / Sphere 依次切换后同一 URL）：

| 检查项 | Fuwari 线上 | Cactus 线上 | Sphere 线上（含 Markdown 修复后） |
|---|---|---|---|
| `h1` / canonical / JSON-LD 数 | 1 / 带 base / 1 | 1 / 带 base / 1 | 1 / 带 base / 1 |
| JSON-LD 类型 | BlogPosting（首页 WebSite） | BlogPosting | BlogPosting |
| Admonitions | 2（含标题「验收说明」） | 2 | 2（修复后含标题「验收说明」，无字面 `:::note`） |
| GitHub 卡片 / Spoiler | 1 / 1 | 1 / 1 | 1 / 1 |
| KaTeX | 3（1 display） | 3 | 3 |
| 视频 iframe | Bilibili + YouTube 2 个，均 `loading="lazy"`、`.colophon-video` aspect-ratio `16 / 9`（800×450） | 2 个，均 lazy、16/9（563×316） | 2 个，均 lazy、16/9（728×410） |
| 未知 URL fallback | 链接卡片 `colophon-video-fallback` href 原 URL | 同左 | 同左 |
| 代码高亮 + 复制按钮 | 高亮 spans/Expressive Code + copy button 1；`data-colophon-code-copy` hook 1 | 高亮 token 13 + Expressive Code copy button 1；hook 1 | 高亮 spans 8 + 共享按钮 aria「复制代码」；hook 1 |
| 图片 alt / 文件名 | `alt="截图 [1]"`、src `.../uploads/视频与写作实测-2026-12-14.png`、naturalWidth 640 | 同上（编码 URL） | 同上 |

- 真实 iframe 子树实测见上方「真实视频测试」；YouTube 点击播放成功并显示播放时长，Bilibili 播放器与真实视频页加载成功。

### 3.4 作品日期、双时间线、内容卡片与排序（0.3.7 验收 1、2）

浏览器 `#/projects/new` 创建/编辑：

- 表单出现 `type="month"` 的「开始月份」「结束月份」与「至今」复选框；结束月份早于开始月份时实时提示「结束月份不能早于开始月份」；勾选「至今」后结束月份输入禁用。
- 保留无日期示例作品（order 1）；新增「进行中的项目」（slug `dated-present`，order 2，start `2024-09`，end `present`）与「已结束项目」（slug `dated-finished`，order 3，start `2024-01`，end `2025-06`）。
- GitHub repo frontmatter 实测（commit `4e21ad8`，run `49357718907` success）：`dated-present.md` 含 `start: "2024-09"` / `end: present`；`dated-finished.md` 含 `start: "2024-01"` / `end: "2025-06"`；`sample-project.md` 仍无日期。

线上 `/archive/`（Fuwari，zh_CN / en）、Cactus、Sphere 实测：

| 站点外壳 | 作品时间线顺序与文案 | 计数入口 |
|---|---|---|
| Fuwari `/archive/` | `2024.09 — 至今 进行中的项目` → `2024.01 — 2025.06 已结束项目` → `#1 示例作品`（无日期按 order 末尾） | 侧栏「内容」：文章 2 / 作品 3；链接 `/colophon-036-test/archive/#posts`、`#projects`；Tags 卡片独立 |
| Fuwari `/en/archive/` | `Sep 2024 — Present` → `Jan 2024 — Jun 2025` → 无日期示例；内容卡片 `Posts 2 / Projects 3`，链接带 `/en/archive/#posts` | 无重复 base/语言前缀 |
| Cactus 线上 `/archive/`、`/en/archive/` | 中文 `2024.09 — 至今`、`2024.01 — 2025.06`；英文 `Sep 2024 — Present`、`Jan 2024 — Jun 2025`，顺序同上 | 页脚「内容 / Content」文章 2 / 作品 3，链接带 base/语言前缀 |
| Sphere 线上 `/archive/`、`/en/archive/` | 顺序与文案同上；`/en/projects/` 交互（搜索 `2024` + 点击排序 `Newest→Oldest`）后仍显示 `Showing 2 of 3 projects`、`Oldest`、`JAN 2024 — JUN 2025` / `SEP 2024 — PRESENT`，无中文 UI 文案、无控制台错误 | 页脚「内容 / Content」文章 2 / 作品 3 |

- 线上 `/projects/` 实测顺序仍按 `order`：示例作品（1）→ 进行中的项目（2）→ 已结束项目（3），同时显示本地化时间段（`2024.09 — 至今` / `2024.01 — 2025.06`）；Fuwari `/en/projects/` 显示 `Sep 2024 — Present` / `Jan 2024 — Jun 2025`。

### 3.5 社交链接与微信（0.3.7 验收 3）

浏览器 `#/profile` 实测：名称填「微信」时链接输入框 placeholder 自动变为「微信号」，可填纯文本 `colophon_live_wechat` 且保存无报错；另加 Steam 与未知平台 My Site，保存为待发布并发布（commit `18d7780`，run `49358642640` success）。线上 Fuwari / Cactus / Sphere 实测：

- `[data-social]` 具有 `github / wechat / steam / link / email`，每个条目内含共享 `<svg>` 图标；
- 微信条目为 `LI`（无 `href`），文本 `colophon_live_wechat`，包含它的 `<a>` 数量 **0**；
- 未知平台使用 `data-social="link"` 通用链接图标（未错误显示 GitHub）；
- 首页 / 页脚 / 关于至少一处可见；三套主题一致。

### 3.6 图片 alt 提示、可读文件名与发布前自检（0.3.7 验收 4、5、8）

- 上传原文件 `/tmp/我的 图片.png`（中文+空格）→ 工具自动给出 `视频与写作实测-2026-12-14.png`（标题-日期，中文保留、空格转连字符）；重复上传同一标题/日期自动去重（头图示例 `头图-2026-12-15-2.png`）。
- 工具栏图片按钮/粘贴上传均弹出 alt 提示（`role="dialog"`、`label`「图片说明（alt）」、输入框、跳过/插入按钮）；填 `截图 [1]` 后插入 `![截图 \[1\](...)]` 并在预览/发布 DOM 中恢复 `alt="截图 [1]"`（修复了只转义 `]` 未转义 `[` 的阻断 bug）。
- 在文章末尾临时加 `![](/uploads/temp-noalt.png)` 保存到待发布，点击「发布」弹出「发布前检查」模态（`role=dialog`、`aria-modal=true`、说明「这些只是提醒，不会阻止发布」）：列出「1 张图片没写说明（alt），第一张是 /uploads/temp-noalt.png」及无分享图提示；点该条「去修改」→ 跳转 `#/posts/post-20261214-guv2`，`document.activeElement.id === "body"`，模态关闭；删除临时图片后模态只剩分享图提示，点「仍然发布」成功创建发布 commit `b67ea0d`（非阻塞）；配置站点分享图后再次发布无任何 modal 直接发布（commit `18d7780`）。
- 作品也纳入自检（core 测试 + 生产模态列出「进行中的项目 / 已结束项目」无分享图提示；复审通过真实 ProjectEditor 验证跳转 `#title/#desc/#body/#cover`）。
- 模态键盘 Esc 可关闭并恢复焦点；Tab 焦点陷阱、`aria-modal` 由对抗验收实测。

### 3.7 站点分享图、预览、Search Console 与 SEO（0.3.7 验收 6、7）

- 浏览器 `#/site` 实测：
  - 「分享卡片」区有 `#site-share-image` 输入、上传（context 标题「站点分享图」）、清除；上传 `/tmp/colophon-share-test.png` 生成 `/uploads/站点分享图-2026-12-15.png`（commit `6382cdf`）；实时预览显示卡片：域名 `gakkilov3.github.io/colophon-036-test`、标题「你的名字」、描述、图片；图片 `src` 指向 `https://raw.githubusercontent.com/GakkiLov3/colophon-036-test/main/public/uploads/%E7%AB%99...png`，`naturalWidth=1200`（生产实测发现并修复了相对 `/uploads` 预览 404）。
  - 保存设置 commit `5f00a10`，run `49358262856` success；线上三主题无封面文章与首页 `og:image`、`twitter:image` 均为 `https://gakkilov3.github.io/colophon-036-test/uploads/%E7%AB%99%E7%82%B9%E5%88%86%E4%BA%AB%E5%9B%BE-2026-12-15.png`（Fuwari / Cactus / Sphere；Cactus 与 Sphere 的 `/en/` 外壳带 `/en/uploads/...`）。
  - 「让 Google 收录你的站」区含链接「去 Search Console 添加站点 ↗」→ `https://search.google.com/search-console/welcome`（`target="_blank"`、`rel="noopener noreferrer"`）和 3 步有序指引；`data-search-console-guide` 存在。
- JSON-LD 线上实测：三套主题首页 / 归档为 `WebSite`，文章为 `BlogPosting`，每页 JSON-LD 数量均为 1；canonical 均带 `/colophon-036-test/`（或 `/en/`）且不含重复 base。
- 列表分页 `rel=prev/next` 线上实测（把 `postsPerPage` 通过浏览器 Theme 页设为 1，commit `3b20b86`，run `49359126432` success）：
  - Fuwari：`/` `rel=next` → `/2/`；`/2/` `rel=prev` → `/`；`/en/` `rel=next` → `/en/2/`；`/en/2/` `rel=prev` → `/en/`。
  - Cactus / Sphere：`/posts/` `rel=next` → `/colophon-036-test/posts/2`；`/posts/2/` `rel=prev` → `/colophon-036-test/posts`；`/en/posts/` ↔ `/en/posts/2` 同样带语言前缀且无重复 base；末页无 `next`。
  - 根路径 `/` 与 `/demo/` 的同项断言由 `check-theme.mjs all` 对四套主题覆盖。

## 4. 真实生产测试发现并修复的问题

| 发现路径 | 问题 | 修复 | 验证 |
|---|---|---|---|
| 浏览器主题页上传头图 | 上传后 `loadState` 刷新使 `Theme` 表单重置，刚上传的 `banner.src` 被清空（保存会丢头图） | `Theme.tsx` effect 依赖 `savedKey`（JSON 字符串）而非 `saved` 对象引用 | 重新部署 `de1f973` 后浏览器上传 → 表单保留 `/uploads/头图-2026-12-15.png` → 保存/上线成功 |
| 同上 | 默认上传文件名日期用 UTC，在东八区凌晨会记成前一天 | `core/src/publish.ts` 的 `uploadFileName` 默认日期改本地日期 | 重新上传生成 `头图-2026-12-15.png` |
| 浏览器站点页上传分享图 | 预览 `<img src="/uploads/...">` 在应用域 404 | `Site.tsx` 对站内路径解析为仓库 `public/` 的 raw.githubusercontent URL（外部 `http(s)` 保留） | 部署 `85dfa46` 后预览 `naturalWidth=1200` |
| 浏览器线上 Sphere 文章 | `::video` 后无空行紧跟带标题 `:::note[验收说明]` 在 Sphere（自研 remark 文本指令管线）中未转换，显示字面 `:::` | `_shared/markdown.ts` 在 leaf directive 拆分后的 chunk/tail 也走 Admonition 解析；checker fixture 加入相邻带标题 Admonition 断言 | 主题 commit `3cd3714`；站点经应用「更新主题文件」commit `e27fa1a`，run `49360883681` success；线上 Sphere 文章 2 个 Admonition（标题「验收说明」）且无字面 `:::note` |

## 5. PLAN 验收逐条对照

### 0.3.6

| # | 验收项 | 结果与证据 |
|---|---|---|
| 1 | `colophon-fuwari` 在线、`themes.json` 指向它、上游最小示例 | ✅ 公开仓库、Pages workflow、run `49345427230` success；线上 `/`、`/posts/guide/`、`/posts/markdown-extended/`、`/archive/`、`/about/` 200，保留上游示例文章；`themes.json` / `.site.json` demo 指向新站 |
| 2 | 主题页头图上传 + 位置；上传出现 banner，清空恢复；换主题切回值仍在；根/子路径正常 | ✅ §3.2 全流程 + `check-theme.mjs` 根/`/demo/` fixture 断言 |
| 3 | 含真实 YouTube 与 Bilibili `::video` 的文章三主题显示响应式播放器，未知 URL 降级；预览/工具栏正常；原始 `<iframe>` 可用 | ✅ §3.3 真实视频实测（YouTube 播放 3s 计时、Bilibili 播放器加载）+ 三主题线上 iframe/fallback 表 + checker 原始 iframe 断言 |
| 4 | Admonitions / GitHub 卡片 / Spoiler / KaTeX / 代码块三主题正确；代码块高亮 + 复制按钮；预览与工具栏正常 | ✅ §3.3 三主题线上表（含 Sphere 修复后）+ 预览实测 + checker 负向 KaTeX/copy 断言 |
| 5 | 工具栏仅图标仍有 hover/focus 提示与 `aria-label`；Tab 可达；中英文无缺失；1440/1024 不溢出 | ✅ 浏览器 DOM：11 个主工具栏图标按钮均 SVG + `aria-label`/`title`/`data-tip`（表格内额外出现「编辑表格」，预览为文字按钮）；1440/1024 `scrollWidth==clientWidth`；i18n 扫描 377 keys 双语文案齐全；对抗验收键盘焦点/面板实测 |
| 6 | 主题色设置接近原版 Fuwari（渐变条 + 数值气泡 + 恢复默认）融入明暗；拖动实时更新，保存后真站生效 | ✅ §3.2 浏览器渐变/气泡/恢复默认 → 保存 live `--configHue: 200`；对抗验收明暗 token 与键盘操作 PASS |

### 0.3.7

| # | 验收项 | 结果与证据 |
|---|---|---|
| 1 | 作品支持开始/结束月份与「至今」（`end: present`）；老作品无日期不报错；`end < start` 提示 | ✅ §3.4 前端实测 + repo frontmatter + core round-trip/validate 测试（warning `project_dates_order`） |
| 2 | `/archive/` 两条时间线按时间排序；侧栏「内容」计数正确；三主题有等价入口；`/projects/` 仍按 `order` | ✅ §3.4 三主题 Fuwari/Cactus/Sphere 与 `/en/` 实测 + checker 逐语言断言 |
| 3 | 三主题社交图标一致（含 Steam/微信）；微信图标 + 微信号纯文本不可点；未知平台不再显示 GitHub | ✅ §3.5 线上三主题 DOM 证据 + checker 社交断言 |
| 4 | 插入图片出现 alt 输入；空 alt 发布出现非阻塞提示 | ✅ §3.6 浏览器 alt dialog + 预览/发布还原 `[1]` + 自检模态空 alt 提示且仍可发布 |
| 5 | 上传图片文件名可读（含标题与日期），中文/空格文件名正常 | ✅ §3.6 `/tmp/我的 图片.png` → 可读路径 + core 中文/空格/去重/敏感字符测试 |
| 6 | 站点设置可上传分享图，卡片预览显示该图；发布后无封面文章 `og:image` 指向它 | ✅ §3.7 上传/预览 `naturalWidth=1200` + 三主题线上 `og:image`/`twitter:image` |
| 7 | 站点页有 Search Console 添加指引；三套主题 JSON-LD 一致；列表页有 `rel=prev/next` | ✅ §3.7 浏览器指引 + 三主题线上 JSON-LD + 分页链（根/子路径/en 由 checker 全覆盖） |
| 8 | 发布前自检只提示不阻塞，能跳转到对应字段 | ✅ §3.6 模态列出 alt/分享图/作品提示；「去修改」聚焦 `#body`；「仍然发布」成功发布；对抗验收覆盖 title/desc/cover/project 跳转与焦点陷阱 |

## 6. 已知边界

- 生产账号根仓库名 `gakkilov3.github.io` 已存在（2023 年推送的旧仓库，当前线上返回 404 `Site not found`），无法作为根仓新建，因此生产实测站点在子路径 `/colophon-036-test/`；根路径构建由 `check-theme.mjs all`（四主题 `/` + `/demo/`）与主题 CI 覆盖。
- Fuwari `astro check` 仍有改动前就存在的 `src/components/Navbar.astro:66 <LightDarkSwitch client:only="svelte">` 类型错误（1 error），不影响构建与线上运行；四套主题各有共享 `CodeCopy.astro` 使用 `document.execCommand` 的 1 条 deprecation hint。
- `GakkiLov3/colophon-fuwari` 是保留上游示例内容的最小快照仓（非 GitHub fork 标记），差异仅为 `SITE_URL`/`BASE_PATH` 读取与 Pages workflow。
- 生产浏览器验收中每次应用部署后需清浏览器缓存（`Network.clearBrowserCache`）才取到新 HTML/JS；这是测试浏览器缓存行为，不是应用故障。
- 生产站点当前停在 Astro Sphere，保留 2 篇文章、3 个作品、WeChat/Steam/My Site 社交、站点分享图、主题色 200 与 Fuwari 头图设置（隐藏值），`postsPerPage=1` 用于验证分页链。
