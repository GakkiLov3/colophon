# Colophon 开发计划

> `AGENTS.md` 定"为什么"和"不做什么"，本文定"先做什么、做到什么程度算完"。
> 缺陷编号在 [BUGS.md](./BUGS.md)，踩过的坑在 [LESSONS.md](./LESSONS.md)，项目介绍在 [README.md](./README.md)。
> 冲突时以 `AGENTS.md` 为准。

修订：v1.0 · 2026-12-11 · 在 0.2.7 之后重排路线（站点能力优先于 Agent）

---

## 0. 一句话与现状

**不会命令行的学生，从打开网页到拿到自己的网址，不离开浏览器、不用终端、不超过 10 分钟。**

这句话已经成立：登录 → 建站 → 写文章 → 发布 → 看到访问数，整条漏斗在真实 GitHub 账号上跑通。

但"站点本身的能力"还很薄——语言写死中文、没有分类/菜单/站点身份/闪念。对标 Gridea Pro，站点侧大约只做到两三成。接下来的版本全部补这一块，MCP/Agent 往后放。

| | |
|---|---|
| 应用 | **https://colophonapp.pages.dev** |
| 开源 | **https://github.com/GakkiLov3/colophon**（MIT） |
| 演示站 | `gakkilov3.github.io/colophon-v2/`（Fuwari）、`/colophon-cactus/`（Cactus） |

---

## 1. 成功判据

| 判据 | 目标 | 现状 |
|---|---|---|
| 新账号从登录到网站上线 | ≤ 10 分钟 | ✅ 约 3 分钟（含首次构建） |
| 首次发布后看到内容 | ≤ 3 分钟 | ✅ 47–54 秒 |
| 改一篇文章再发布 | ≤ 90 秒 | ✅ 47 秒 |
| 需要终端 / YAML / 装软件 | 0 次 | ✅ |
| 构建失败有中文提示 + 日志 | 100% | ✅ |
| 打开应用看到自己的站 | ≤ 2 秒 | ✅ 冷启动 1.7s / 有缓存 0.4s |
| **站点按访客语言显示** | 浏览器语言匹配时进对应语言的外壳 | ✅ 0.2.8：en / zh_TW / ko 已在真站验证 |
| **学生不需要懂 Markdown** | 标题/加粗/表格/插图全靠按钮与粘贴，标记默认藏起来 | ✅ 0.2.9：真站验证 |
| **能装到桌面、分享有卡** | manifest + 图标 + OG 卡齐备 | ❌ 装不上、分享是白板 → 0.3（并行） |
| **访客数据不经过我们** | 数字在应用概览和博客上都能看，但都由学生浏览器直连学生自己的 GoatCounter | ❌ 现在存在我们的 D1 → 0.3 一次换掉 |
| **站点身份可配置**（logo/图标/页脚/菜单） | 全部在应用内完成 | ❌ → 0.3 |
| **按标签组织内容** | 标签页聚合 + 反查 | ❌ → 0.3（**不做分类**，2026-12-12 决定） |
| **闪念（日历/日/月）** | 发布后日历可见 | ❌ → 0.4 |

---

## 2. 已交付

### 2.1 产品能力（0.1–0.2.7）

| 能力 | 说明 |
|---|---|
| GitHub 登录 | OAuth App + 一个 Pages Function 换 token；token 只在 sessionStorage |
| 建站 | 从骨架仓生成公开仓库 + 复制主题目录 + 开 Pages；根地址/子路径二选一 |
| 名字被占 | 不覆盖、不静默改名；自动回退子路径并解释（见 §5） |
| 回到已有站点 | 记住 `owner/repo`，也可输入仓库名连接 |
| 资料 / 文章 / 作品 | 增删改 + 中文校验；单次 commit 发布 |
| 换主题 | 主题文件替换 + 内容迁移到新主题目录；不丢文章 |
| 图片上传 | 头像/封面 → `public/uploads/`，返回站内路径 |
| 站点选项 | 主题色写入 `src/data/site.json`，主题读取 |
| 访问统计（自建，**待换家**） | D1 计数 + 概览卡片；**改为学生自接 GoatCounter**，见「插队清单」 |
| UI | Studio 布局、日/夜/跟随系统、应用内 zh/en、主题缩略图 |

### 2.2 实测数字

| 场景 | 数字 |
|---|---|
| 发布（push → 部署完成） | **47–54 秒** |
| 首次构建 | 25–32 秒 |
| 建站（生成 + 复制主题 + 开 Pages） | 30–39 秒 |
| 冷启动（2 个请求：GraphQL + Actions） | **1.7 秒** |
| 有缓存打开 | **432–569ms** |
| 构建失败 | 旧站原样在线，坏页面不上线 |

### 2.3 已知不足

| 问题 | 影响 | 计划 |
|---|---|---|
| ~~站点语言写死 `zh_CN`~~ | 已在 0.2.8 解决：按访客语言构建多份外壳 | ✅ 0.2.8 |
| ~~正文是纯 `<textarea>`~~ | 0.2.9 已换成带工具栏、藏标记、可编辑表格的编辑器 | ✅ 0.2.9 |
| ~~标签是逗号字符串~~ | 0.2.9a 已换成标签块，可点 × 删 | ✅ 0.2.9a |
| 无 PWA manifest 与图标 | 装不到桌面（与"PWA 外壳"的定位矛盾） | 插队清单 |
| 无 OG 卡 | 链接分享出去是白板 | 插队清单 |
| 登录页无视觉 | 纯文字卡片 | 插队清单（插画） |
| 无 logo/favicon/页脚/菜单配置 | 站点不像"自己的" | 0.3 |
| **待发布的内容只存在内存**（[BUGS.md](./BUGS.md) B27） | 保存到待发布之后，刷新页面或跳到别的页就没了 | **0.4 之前修** |
| 无标签页聚合 | 内容多了找不到 | 0.3（**分类不做**：一篇一个分类对个人站是多余的，标签已经够用） |
| 无闪念 | 轻量记录无处放 | 0.4 |
| **代持所有学生的流量数据** | 学生的访客数据存在我们的 D1 里：我们是控制者、我们担额度、我们担隐私 | 插队清单：下线并换 GoatCounter |
| 移动端未打磨 | 手机能用不好看 | 明确不做，1.0 再评估 |

---

## 3. 路线图

顺序已按"站点能力优先"重排：**0.2.8 → 0.2.9（写作体验）→ 0.3 → 0.4 → 0.5（原 MCP）→ 0.6/1.0**。

其中 0.2.9 提前到 0.3 之前，理由是**使用频率**：编辑器每开一次应用就用一次，站点设置整个学期可能只改两次。最常用的一环不能最劝退。

### 插队清单（**并入 0.3 并行完成**，2026-12-12 决定）

这些不单独发版，随 0.3 一起交付（每项半天以内，可与其他批次并行）。

| 事项 | 具体 | 为什么现在 |
|---|---|---|
| **计数换家：下线自建 + 接 GoatCounter（并入 0.3）** | 细节见下方「统计对接」 | 「所有学生的访客数据都存在我们的 D1 里」这件事本身不对，和免费额度够不够无关 |
| **PWA 三件套** | `manifest.webmanifest` + 图标 192/512/maskable + apple-touch-icon 180 + `theme-color` | `AGENTS.md` 把外壳定为「浏览器 + PWA」，但**现在没有 manifest，应用装不到桌面** |
| **OG / 社交分享卡** | 1200×630，贴链接到微信、X、Discord 时显示卡片 | 现在分享出去是白板 |
| **登录页插画** | 一张，表达"你的网站，署你自己的名字" | 现在登录页是纯文字卡片，没有视觉落点 |
| **落地页 + 入口挪到 `/app/`**（已交付） | `colophonapp.pages.dev/` 是给人看的落地页；应用在 `/app/`；两个按钮直达 GitHub 授权 | 之前根地址直接就是登录框，发给不熟的人看不懂这是什么 |

#### 统计对接：GoatCounter（已定，随下线一次做完）

**下线（第 1 步）**

1. 删 `web/functions/api/stats.ts`、D1 绑定与库、`web/src/lib/analytics.ts`、概览里的统计卡片
2. 三套主题 layout 里的 `is:inline` 计数脚本删掉，新站不再带：`fuwari/src/layouts/Layout.astro`、`cactus/src/layouts/Base.astro`、`sphere/src/layouts/PageLayout.astro`
3. `/api/hit` 先降级成 **204 空响应**保留一个过渡期，否则已发布的老站每次访问都会在控制台报错

**接上（第 2 步）**

- 应用里一个输入框（GoatCounter 的 code）+ 三步指引。**学生只复制一样东西就能发布**
- **脚本我们写**，放主题里读 `site.json.analytics` 渲染（落点就是刚删掉那段的位置），不从我们的服务器加载任何东西
- **概览看数字**：选填一个只读 API key，浏览器直连 `GET /api/v0/stats/total` 与 `/stats/hits`，**不经过我们的 Functions**
- **博客上显示阅读数**：`showOnSite` 开关，**默认关**；用公开的 `/counter/<path>.json`，不需要 key
- 数字缓存 5 分钟（GoatCounter 限速 4 请求/秒），不为统计拖慢"打开 ≤ 2 秒"
- `validate()` 校验 code 格式，把"填了没反应"变成当场报错；发布后抓一次首页确认 code 出现在 HTML 里
- 指引里写明 **GoatCounter 免费仅限非商业用途**

**不做的**：GA4 / Cloudflare Web Analytics（要 OAuth 换 token 或 CORS 不可用）。契约保留 `provider` 字段、界面不显示下拉，以后加第二家不破坏老站点。

**开工前 1 小时实测两处 CORS**：`/api/v0/*` 不通就往概览放"打开报表"的链接；`/counter/*.json` 不通就退回 `<img>` 计数图。**都不允许加服务端代理**——加了就等于又回到代持数据。

#### 落地页与入口（已交付，2026-12-12）

| 项 | 结果 |
|---|---|
| `/` | 静态落地页：首屏、三步、编辑器、三套主题、内容归你、收尾。深色，与 app 同一套字体与绿 |
| `/app/` | 原来的 Studio，hash 路由不变（`/app/#/posts`） |
| 登录 | 落地页按钮 → `/app/?signin=1` → 自动跳 GitHub；回调仍是 `/`，落地页把 `?code=` 转发给 `/app/`（OAuth App 的 callback 不用改） |
| 老链接 | `/#/posts` 自动转 `/app/#/posts` |
| 截图 | 真实产品界面，存在 `web/public/landing/`。产品图成对（明/暗）；**主题预览只有一张**，是各主题自己的默认（最有代表性）的样子，不跟随访客的明暗 |
| 明暗 | 跟随系统，也可手动切；首屏前定好，不闪。**产品截图跟着主题成对换**：四张（studio/编辑器 × 明/暗）都是 1440×900，卡片高度在切换前后**完全一致**（实测 598×375、y=302 不变） |
| 语言 | 中文 / English，默认跟浏览器，手动切换记在 `colophon.locale`；`<html lang>`、title、description 一起换 |
| 与 app 共用偏好 | 落地页写的就是 app 读的两个键（`colophon.mode`、`colophon.locale`），所以落地页选英文/浅色，进 `/app/` 就是英文/浅色 |
| 检查 | copy-lint `0 FAIL, 0 WARN`；1440/1024/768/390、浅色与深色都无横向溢出；可点元素均 ≥44px；六段在 1440 下各 900px |

已知与 kit 检查器的差异（`web/.taste-skill/waivers.json`）：`edge-left` 报的是 1200px 居中双栏的右栏起点，不是偏离网格；`sparse` 报的是刻意留白的三步区。

### 素材原则（不要重新发明）

| 素材 | 只能用哪种做法 |
|---|---|
| favicon、PWA 图标、apple-touch | **矢量光栅化**，从 `web/public/favicon.svg` 生成，不许用生成图。16px 下要能认出来，且必须与应用图标完全一致 |
| 主题缩略图 | **真截图**，永远不用生成图 |
| 学生站的 favicon / logo | 学生自己上传（0.3 站点身份），不是我们的素材 |
| 生成图（Minimax H3 等） | **只允许用在"插画位置"**：登录页、将来的落地页 hero、空状态。一个位置一张，不堆；母题走纸张/书脊/印章/签名笔迹，**不画人、不画电脑、不画"科技感"** |

生成图标尺：512 方形，留白足够，配色锁在 `#2f6b57`（绿）与 `#faf9f6`（米白）之间，不要第三种主色。

```bash
# 从 SVG 生成 512 图标（macOS 自带，无需安装）
cd web/public && qlmanage -t -s 512 -o . favicon.svg && mv favicon.svg.png icon-512.png
```

### 3.1 v0.2.8 —— 站点语言（已交付）

**要解决的问题**：学生建完站之后，别人打开这个站时看到的是中文外壳。语言属于**访客**，与学生的写作语言、与应用界面语言都无关。

**已定做法**（2026-12-12 按 game-compendium 的做法验证后采用）：

- 主题声明 `languages`（Fuwari：`zh_CN` / `zh_TW` / `en` / `ko`）
- 内容**只有一份**，构建时**每种语言各构建一次**：默认语言在根（`/posts/x/`），其余在 `/<code>/`（`/en/posts/x/`）
- 默认语言在 `<head>` 里跑一段首屏前的脚本：读 `navigator.languages`，精确匹配优先（`zh-TW` 不会被 `zh-CN` 抢走），没匹配到就用默认；选择记在 `localStorage`，优先于浏览器语言
- 页脚有语言切换器，切换时写入同一个键，所以不会被弹回去
- 每种语言有自己的 RSS、sitemap 条目、pagefind 索引；`<html lang>` 与 hreflang 都是真的
- 应用里的选项叫「**默认语言**」：只在访客语言没匹配上时生效

| 已交付 | 位置 |
|---|---|
| `languages` 声明 + 校验 | 三套主题的 `.site.json`；`core/src/types.ts`、`validate.ts` |
| 按语言构建 + 合并产物 | `themes/fuwari/scripts/build-multilingual.mjs`、`astro.config.mjs`、`package.json` |
| 首屏跳转 + hreflang | `themes/fuwari/src/layouts/Layout.astro` |
| 页脚切换器 | `themes/fuwari/src/components/Footer.astro`、`constants/languages.ts` |
| 默认语言选择器 | `web/src/pages/Theme.tsx`、`lib/i18n.ts` |
| 「更新主题文件」按钮 | 同一页面；老站点靠它拿到新主题文件 |
| `applyTheme` 不再清空站点选项 | `core/src/site.ts` + 单测 |

**实测**（2026-12-12，`gakkilov3.github.io/colophon-v2/`）：

| 项 | 数字 |
|---|---|
| 四种语言全构建（本地） | 10.9 秒 |
| 推送 → 部署完成（CI） | 58–84 秒 |
| 浏览器 en / zh-TW / ko / zh-CN / ja | → `/en/` / `/zh_TW/` / `/ko/` / `/` / `/`（回退） |
| 内容 | 始终只有一份，从未翻译 |

**已知代价**（已接受，写在这里防止以后当成 bug）：

1. 英文外壳 + 中文正文是**常态**——学生只写一种语言。这是设计，不是缺陷。
2. HTML 体积 ≈ ×语言数；发布时长从 ~50 秒涨到 ~58–84 秒。
3. 学生正文里写死的内部链接（`[x](/posts/y/)`）永远指向默认语言。
4. 同一篇文章在统计里会有多条路径（`/posts/x/` 与 `/en/posts/x/`），0.3 接 GoatCounter 时要剥前缀。
5. 老站点不点「更新主题文件」就永远拿不到新主题文件——这是现有站点升级的唯一入口。

### 3.2 v0.2.9 —— 写作体验（已交付）

目标：**不会 Markdown 的学生也能写出排版正常的文章。**

已定架构：**文档永远是那一串 Markdown，编辑器只改变"怎么显示、怎么输入"。** 不引入富文本存储（Tiptap/Milkdown/Vine 那条路已否决），理由三条：内容可携带是核心承诺；0.5 的 MCP 读同一份文件；0.4 的闪念复用同一个编辑器。

**0.2.9a —— 能写（已交付）**

| 交付 | 位置 |
|---|---|
| CodeMirror 6 编辑器（行号、高亮、自动换行、Tab 缩进） | `web/src/components/MarkdownEditor.tsx` |
| 第一排按钮：**B** 加粗、*I* 斜体、删除线、下划线、荧光笔 + `⌘B` `⌘I` | 同上 |
| 第二排（「⋯」展开）：H1/H2/H3、无序/有序/任务列表、引用、行内代码、代码块、链接、表格、分割线、行内公式、块级公式、脚注 | 同上 |
| 文字颜色（8 色）与字号（14/16/20/24/32） | 同上，写进正文的是 `<span style>` |
| Emoji 选择器（30 个常用） | 同上 |
| 粘贴或拖入图片 → 自动上传 → 自动插入 `![](/uploads/…)` | 同上，复用 `app.uploadImage` |
| 阅读预览：marked + KaTeX + 脚注 + DOMPurify | `web/src/components/MarkdownField.tsx` |
| 标签块：回车 / `,` `，` `、` / 粘贴 / 失焦成块，点 × 删除，`isComposing` 时回车不提交 | `web/src/components/TagInput.tsx` |
| 文章与作品共用同一个编辑器 | `PostEditor.tsx`、`ProjectEditor.tsx` |
| 懒加载：编辑器单独成块，不进首屏 | 主包 408 kB，编辑器 623 kB 仅在打开编辑页时下载 |

**为什么这些功能不用改主题**：Fuwari 的 markdown 管线本来就渲染删除线、下划线（`<u>`）、荧光笔（`<mark>`）、内联 `<span style>`、表格、任务列表、脚注、KaTeX、代码块。缺的从来不是渲染，是**按钮**。这也正是"文档就是 Markdown"这条架构换来的好处——加一种格式 = 往正文插几个字符，不用碰主题。

**验收（2026-12-12，真实账号 + 真站 `gakkilov3.github.io/colophon-v2/`）**

| 功能 | 编辑区点按钮后写进 .md 的字符 | 发布后站上的渲染（`/`、`/en/`、`/ko/` 三份都查） |
|---|---|---|
| 加粗 | `**字**` | `<strong>` |
| 斜体 | `*字*` | `<em>` |
| 删除线 | `~~字~~` | `<del>` ✅ |
| 下划线 | `<u>字</u>` | `<u>` ✅ |
| 荧光笔 | `<mark>字</mark>` | `<mark>`（黄色）✅ |
| 文字颜色 | `<span style="color:#1a5276">字</span>` | `color: rgb(26, 82, 118)` ✅ |
| 字号 | `<span style="font-size:24px">字</span>` | `font-size: 24px` ✅ |
| H1/H2/H3 | `# `/`## `/`### ` | 对应标题 |
| 无序/有序/任务列表 | `- ` / `1. ` / `- [ ] ` | `<ul>`/`<ol>`/`<input type=checkbox>` ×2 ✅ |
| 引用 | `> ` | `<blockquote>` |
| 行内代码 / 代码块 | `` ` `` / ```` ```js ```` | `<code>` / expressive-code 块（带 JS 标签）✅ |
| 链接 | `[字](https://)` | `<a>` |
| 表格 | 3×3 骨架 | `<table>`，4 个单元格 ✅ |
| 分割线 | `---` | `<hr>` |
| 行内/块级公式 | `$…$` / `$$…$$` | `.katex` ×2 ✅ |
| 脚注 | `[^1]` + `[^1]: …` | footnote-ref + 脚注区 ✅ |
| Emoji | 插入字符 | 原样显示 |
| 粘贴图片 | `![](/uploads/…)` | `<img>` 加载成功 |
| 阅读预览 | — | KaTeX、脚注、表格、任务列表、`<u>`/`<mark>`/颜色/字号 全部渲染 |

发布 → 部署：**51 秒**（`07:59:28 → 08:00:19`）。

**与 Gridea Pro 编辑器对照**（只列差异，来源：其 `frontend/src/components/editor`）

| Gridea Pro 有 | 我们的处理 |
|---|---|
| 颜色（含渐变）、字号、下划线、荧光笔、删除线、下标/上标 | 除渐变与下标/上标外**都已做** |
| 表格增删行列、合并单元格 | 增删行列与列对齐**已做**（应用内表格编辑器）；GFM 没有合并单元格，不做 |
| 对齐（左中右） | 不做：只能靠 HTML，主题不一定支持 |
| Mermaid / 折叠面板 / RawHTML / Script | 不做：Fuwari 没有对应渲染，且 RawHTML、Script 与"内容可携带"冲突 |
| AI 润色、AI 摘要 | 不做：`AGENTS.md` 明确不内置 AI |
| 拖拽排序块、Slash 菜单、气泡菜单、快捷键面板 | Slash 菜单与快捷键面板可做（0.2.9c），拖拽排序不做（源码视图里无意义） |
| 富文本 / 源码双模式 | 我们只有源码 + 阅读预览，这是 0.2.9 的架构决定 |



**0.2.9b —— 好看 + 表格编辑（已交付）**

只改"怎么显示、怎么输入"，文档仍然是那一串 Markdown。

| 交付 | 位置 |
|---|---|
| 装饰层：藏掉 `##`、`**`、`*`、`~~`、`` ` ``、`<u>`、`<mark>`、`<span>`、`>`、`- `、`> ` 与图片语法 | `web/src/components/editor-decorations.ts` |
| 装饰层：标题放大、粗体、斜体、删除线、下划线、荧光笔、行内代码、链接、列表圆点、任务复选框、引用竖线、分割线、代码块底色 | 同上 + `styles.css` |
| 光标碰到哪个构造，那个构造的标记就露出来（否则没法改） | 同上（`touched()`） |
| 「¶」开关：隐藏标记 / 显示标记，记住选择 | `MarkdownField.tsx` |
| 表格编辑：表格解析、补列、对齐、序列化（纯函数，12 项单测） | `core/src/table.ts` |
| 表格编辑器：改单元格、上/下插行、左/右插列、删行、删列、循环列对齐、Markdown 源码折叠预览、取消不写回 | `web/src/components/TableEditor.tsx` |
| 光标进表格时工具栏出现「编辑表格」；保存才写回正文 | `MarkdownField.tsx` |
| 去掉 CodeMirror 的折叠箭头与自动补全（正文里碍事） | `MarkdownEditor.tsx` |

**验收（2026-12-12，真实账号 + 真站）**

| 检查 | 结果 |
|---|---|
| 打开一篇带粗体/标题/任务列表/引用的文章 | `**`、`##` 不显示，标题变大、任务列表变复选框、引用带竖线；`.cm-md-bold`=1、`.cm-md-h2`=2、复选框=2、引用=1 |
| 点「¶」显示标记 | `**`、`##` 立刻出现，装饰清空（装饰数 0）；再点回来恢复 |
| 光标进标题行 | 该行显示 `## 文字样式`，离开又藏起来 |
| 输入文字再 `⌘Z` | 输入成功、撤销成功（装饰层不影响编辑历史） |
| 光标不在表格里 | 工具栏没有「编辑表格」 |
| 光标进表格 | 出现「编辑表格」；打开后读到 `主题/支持` + `标题/是/公式/是` |
| 改表头与单元格 | 「能力」「不支持」写进源码 |
| 右插一列 / 下方插一行 | 3 列 3 行，源码 `| 能力 | 支持 | 列 3 |` |
| 列对齐 | 点一次从 `---` 变 `:---` |
| 删除本列 / 删除本行 | 3→2 列、3→2 行；表头选中时「删除本行」按设计禁用 |
| 取消 | 文档完全不动（仍含「列 3」「标题」） |
| 保存后阅读预览 | 表格 3 列、内容与编辑一致 |
| 发布 → 真站 | `/`、`/en/`、`/ko/` 三份都是新表：`能力/支持/列 3`、`标题/不支持` |
| 发布耗时 | 79 秒（`09:11:35 → 09:12:54`） |
| **打开老文章、不做任何编辑、直接保存** | git blob sha **前后完全一致**（`062c451…`），文件逐字节不变 |
| 单测 | core 51 passed（表格 13 项） |

**0.2.9 到此收尾**：能写（0.2.9a）+ 好看（0.2.9b）+ 表格不用碰源码。

### 3.3 v0.3 —— 站点设置与主题能力（1.5–2 周）

目标：学生在应用里把站点"变成自己的"，不写代码。

| 任务 | 说明 | 依赖 |
|---|---|---|
| 站点身份 | logo、favicon、icon、页脚文字；图片走已有上传 | 选项 + 主题 |
| 主题选项 | 每页文章数、RSS 开关、KaTeX、主题色（**构建时 WebP 不做**，见下） | 主题逐个接 |
| 标签反查 | 标签页聚合所有文章（已有 tags 字段）；Fuwari 侧栏的「分类」块换成标签 | 主题 |
| 自定义菜单 | `site.json.menu[]`，主题渲染顶栏/侧栏 | 选项 + 主题 |
| SEO / 分享 | title/description/OG/JSON-LD，统一在主题 head 生成 | 主题 |
| 站长验证 / 索引 | meta 验证标签、robots | 选项 |
| **统计换家** | 下线自建计数（应用 + 三套主题 + D1），改学生自接 GoatCounter | 应用 + 三套主题 |
| **插队项并行** | PWA manifest 与图标、OG 卡、登录页插画 | 详见「插队清单」 |

**站点设置 vs 主题设置（2026-12-12 改版）**

改版后应用把设置分成两类，避免"SEO 只在 Fuwari 里有"的困惑：

| 归属 | 内容 | 存哪 |
|---|---|---|
| **站点设置**（所有主题都显示） | 站点身份（图标/浏览器图标/页脚）、自定义菜单、默认语言、搜索引擎（Google/Bing 验证码、允许收录）、访问统计（GoatCounter 代码、是否显示阅读数、只读 key） | `src/data/site.json` |
| **主题设置**（只显示该主题声明的项） | 主题色、每页文章数、RSS、KaTeX | 同上，但由 `.site.json#options` 驱动 |

同一份数据，主题自己决定读不读。当前实际支持情况：

| 项 | Fuwari | Cactus | Sphere |
|---|---|---|---|
| 默认语言 | ✅ 4 种 | ❌（只声明 zh_CN） | ❌（只声明 zh_CN） |
| 站点图标 / 浏览器图标 / 页脚 | ✅ | ✅ | ✅ |
| 自定义菜单 | ✅ | ✅ | ✅ |
| Google/Bing 验证码 | ✅ | ❌ | ❌ |
| 允许收录（robots） | ✅ | ❌ | ❌ |
| GoatCounter 代码 / 阅读数 | ✅ | ✅ | ✅ |

未支持的项**仍然可以保存**（写进 site.json），只是对应的主题不渲染——这一列如实写在表里，不假装支持。

**构建时 WebP：不做（2026-12-12 决定）**

理由三条：

1. 主题里的 `public/uploads/*` 是**构建时不会经过 Astro 图像管线**的静态文件，要转就得在构建后遍历产物重写 URL。
2. 重写 URL 等于**改学生自己写的 Markdown 里的图片路径**，和"内容是你的、可携带"直接冲突。
3. 真正该做的地方是**上传时**（选图之后、提交之前转成 WebP），那时文件名还没被引用，不会破坏任何已有文章——但这是新功能，不是 0.3 的一部分。

所以列在 §4 契约里的 `features.webp` 只是**预留字段**，当前三套主题都不读它。

**范围：三套主题一次做全**（2026-12-12 决定）。Fuwari 全部支持；Sphere / Cactus 能接的都接，接不了的选项在界面标"该主题未提供"——但**不允许"只做一套主题"**。

验收：语言、logo、favicon、菜单、每页数、统计标识符全部在应用内改完；发布后站点生效；内容零丢失；**三套主题各自走一遍**。

**分批（顺序即交付顺序）**

| 批次 | 内容 | 估时 |
|---|---|---|
| **0.3a ✅** | 应用侧骨架：从 `.site.json#options` 自动生成选项表单（number / boolean / string / select，按 group 分组）、站点身份（logo/favicon/页脚）、自定义菜单（只允许指到主题已有路由） | 2–3 天 |
| **0.3b ✅** | 标签反查；Fuwari 侧栏「分类」块与「未分类」chip 移除 | 1–2 天 |
| **0.3c ✅** | canonical / JSON-LD / og:image（用封面）/ Google+Bing 验证码 / robots 开关 / 每页文章数 / RSS / KaTeX | 2 天 |
| **0.3d ✅（Fuwari）** | 删 `/api/hit`、`/api/stats`、概览统计卡与 `analytics.ts` 的旧实现；Fuwari 接 GoatCounter（脚本 + 每页阅读数开关）；应用里填 code + 只读 key（sessionStorage） | 1 天 |
| **0.3e ✅** | 三套主题补齐 + 每套真机验收；并行项 PWA、OG 卡、登录页插画**全部完成** | 2–3 天 |

0.3d 放在 0.3c 之后、0.3e 之前：统计要改三套主题，和 0.3e 的主题补齐一起验更省事，但**代码先落地**，避免"忘了它还活着"。

**实测（2026-12-12，真账号 + 真站 `colophon-v2`）**

| 项 | 证据 |
|---|---|
| 选项表单自动生成 | `.site.json#options` 的 9 项全部出现；分组「外观 / 内容 / 功能」；控件类型分别为 number / text / checkbox |
| 保存写入仓库 | `src/data/site.json` 出现 `postsPerPage: 2`、`features.rss: false`、`identity.footer`、`menu: [我的归档, 关于我]`、`analytics: { id: demo, showOnSite: true }` |
| 菜单生效 | 真站导航变成 `我的归档` / `关于我`，href 带 base（`/colophon-v2/archive/`） |
| 页脚生效 | 真站页脚出现 `© 2026 测试页脚` |
| RSS 关闭 | 真站首页 `rss.xml` 引用数为 0；`dist/rss.xml` 里 `<item>` 数为 0 |
| 每页文章数（本地） | 主题仓临时放 5 篇 + `postsPerPage: 2` → 构建出 `/2/`、`/3/`，每页 2 篇 |
| **每页文章数（真站）** | studio 里新写 2 篇并发布（`post-20261212-ej93`、`post-20261212-um6w`）→ 真站首页**正好 2 篇**、`/colophon-v2/2/` **正好 1 篇**（`hello-world`）；切到 Sphere 再切回 Fuwari 后仍是 2 + 1 |
| **内容零丢失** | 经 Cactus → Sphere → Fuwari 三次换主题后，`hello-world` 在真站逐项检查 **16/16 通过**：标题、首段、加粗、斜体、删除线、下划线、荧光笔、彩色文字、任务列表、表格、引用、公式 ×2、脚注、代码块、封面图、标签 |
| **标签反查（真站）** | 两篇文章分别打 `随笔`+`分页`（B）和 `分页`（A）。首页标签云点 `随笔` → `/archive/?tag=随笔` 只列 **2 篇**（B 与 hello-world）；点 `分页` → 只列 **2 篇**（A 与 B）；不存在的标签 → **0 篇**（说明是真过滤，不是全量列出） |
| 构建时 WebP | **不做**，理由与替代方案见 §3.3；契约里的 `features.webp` 标记为预留字段 |
| KaTeX 关闭 | 关掉后文章页 `.katex` 数量为 0 |
| **验证码 / robots / KaTeX（真站，关 → 开）** | 关：首页 `google-site-verification` 1 个、`msvalidate.01` 1 个；`robots.txt` = `User-agent: *` + `Disallow: /`；文章页 `.katex` **0**（正文里的 `行内公式` 仍是文字，说明内容在、只是没渲染）。开：两个 meta **0 个**；`robots.txt` 恢复 `Disallow: /_astro/` + `Sitemap`；文章页 `.katex` **7** |
| canonical / JSON-LD | 真站首页 `<link rel="canonical">` 存在，`application/ld+json` 存在 |
| 统计换家 | 真站文章页含 `data-goatcounter="https://demo.goatcounter.com/count"` 与 `gc-views` 计数位；**`colophonapp.pages.dev/api/hit` 引用数为 0**；`/api/hit`、`/api/stats` 的 POST 返回 405（函数已删） |
| 单测 | core **67 passed**（options 12 项 + pruneMenu 4 项） |

**0.3e 实测（2026-12-12）**

| 项 | 证据 |
|---|---|
| 切到 Astro Cactus | 真站变成 Cactus；导航只剩 `关于我`（`/archive/` 被剪掉，因为 Cactus 没有这个页面）；页脚 `© 2026 测试页脚`；`data-goatcounter` 存在；旧端点引用 **0** |
| 切到 Astro Sphere | 真站变成 Sphere；自定义菜单被剪到空 → 回落到主题默认 `Home / Work / Blog / Projects`；`data-goatcounter` 存在；旧端点引用 **0**；**页脚显示 `© 2026 测试页脚`，主题原来的 `All rights reserved` 消失**（线上验证） |
| 切回 Fuwari | 真站恢复 Fuwari 默认菜单；GoatCounter 仍在 |
| 菜单剪枝 | 换主题时指向新主题不存在页面的菜单项被自动删掉（core `pruneMenu`，4 项单测） |
| 站点图标 | Fuwari：真站导航出现 `<img>`，页脚仍是自定义文案。**Sphere**：真站首页出现 `<img src="/colophon-v2/uploads/mxk3vplt-5mqll.png" class="size-6 rounded object-contain">`（之前 Sphere 没接这个值，0.3 收尾时补上） |
| 浏览器图标 | 应用里填 `/uploads/mxk3vplt-5mqll.png` → 构建 72 秒 → 首页与文章页 `href="/colophon-v2/uploads/…png"`、英文副本 `href="/colophon-v2/en/uploads/…png"`；图片 `200 image/png 194762B`；浏览器里 `link[rel=icon]` 的 fetch 也是 200 |
| PWA | `manifest.webmanifest` 200 `application/manifest+json`；192 / 512 / maskable / apple-touch 四个图标全部 200；浏览器里 manifest 可解析、三个图标可加载 |
| OG 卡 | `/og.png` 1200×630、126 KB；落地页与 `/app/` 都带 `og:image`、`og:image:width/height`、`twitter:image` |
| 登录页插画 | `/login.svg`（纸、笔、印章，品牌绿）加载成功；1440 下卡片 720px 双栏，插画 x=835、标题右沿 807，**不重叠**；≤720px 隐藏 |

**中途被 CI 拦下的两处真 bug**（本地能过、线上必炸）：
1. Cactus 的 `[...page].astro` 用了 `siteOptions` 却没 import → `siteOptions is not defined`
2. Sphere 的 `BaseHead.astro` 用了 `siteIdentity` 却没 import

两处都在线上构建失败了，修完重新切换才通过。教训：**每套主题改完先本地 `pnpm build` 通过再推**，页面级错误只有构建时才暴露。


（统计对接不在这里做，已在「插队清单」里随自建计数下线一起交付。）

风险：**这是"主题数 × 功能数"的乘法**。每套主题要单独接；应用只展示该主题声明支持的选项（`.site.json.options`），不支持的显示"该主题未提供"。

### 3.3.1 v0.3.1 —— 设置重组 + 三套主题补齐（已交付，2026-12-12）

**交付（全部线上验过）**

| 批次 | 结果 | 证据 |
|---|---|---|
| 0.3.1a 设置重组 | ✅ | 左侧导航变成 `概览 / 资料 / 文章 / 作品 / 站点 / 主题`；`#/site` 有「站点身份 / 自定义菜单 / 默认语言 / 搜索引擎 / 访问」；`#/theme` 只剩「主题设置」 |
| 0.3.1b 控件统一 | ✅ | 主题色回到 0–360 色带（预览色块 + 数值 240）；RSS/KaTeX/收录/阅读数四个开关都在标签**右侧** |
| 0.3.1c 站点功能下沉 | ✅ | Cactus、Sphere 都能渲染 `google-site-verification` / `msvalidate.01` / `noindex`；Cactus 用 `astro-robots-txt` 的 policy 开关，Sphere 改成读 `site.json` |
| 0.3.1d Cactus i18n | ✅ | 新增 `src/i18n.ts`（zh_CN/en），替换 12 处文案；中文站 `>文章<`，英文站 `>Posts<` |
| 0.3.1e Sphere i18n | ✅ | 新增 `src/i18n.ts`，导航默认文案 + 页脚（回到顶部 / 一切正常 / 条款 / 隐私）跟随语言 |
| 0.3.1f 真机验收 | ✅ | 见下表 |

**线上验收记录（`colophon-v2`，2026-12-12 23:22–23:24）**

| 场景 | 结果 |
|---|---|
| Cactus + 中文 | `html lang=zh-CN`；导航「文章」；`robots.txt` 为 `Allow: /` + Sitemap；无验证 meta；GoatCounter 在位 |
| Cactus + 英文 | `html lang=en`；导航「Posts」；「文章」消失 |
| Cactus + 验证码 + 关收录 | head 出现 `google-site-verification=gtest123`、`msvalidate.01=btest456`、`robots=noindex`；`robots.txt` 变 `Disallow: /` |
| Cactus 恢复 | 回到 `zh-CN`、meta 清空、`robots.txt` 恢复 `Allow: /` |
| Sphere + 中文 | `html lang=zh-CN`（之前写死 `en`，已修）；中文导航「首页」；GoatCounter 在位；页脚 `© 2026 测试页脚`；`robots.txt` 的 Sitemap 带 `/colophon-v2/` |
| **Sphere + 英文 + 验证码 + 关收录** | `html lang=en`；导航 `Home / Work / Blog / Projects`（「首页」消失）；`google-site-verification=gtest123`；`msvalidate.01=btest456`；`<meta name="robots" content="noindex">`；`robots.txt = Disallow: /` |
| **Sphere 恢复** | `lang=zh-CN`；两个 meta 清空；中文导航回来；`robots.txt` 恢复 `Allow: /` + 带 base 的 Sitemap |
| 切回 Fuwari | 导航「主页/作品」；`html lang=zh-CN`；分页到 `/2/` 仍在；GoatCounter 在位 |

**本轮抓到的真 bug（都记下来，别重复踩）**

1. **Cactus 换主题必然构建失败**：`collectionDateSort` 读 `publishDate`，而契约字段是 `published` → `Cannot read properties of undefined (reading 'getTime')`。修：读 `published`。（`7446b5b`）
2. **Sphere 两次 `is not defined`**：`siteIdentity`、`siteLang` 用了却没 import。修完都补上。（`beebc52`、`92d43a3`）
3. **Cactus 的 robots.txt 被 `astro-robots-txt` 覆盖**：自己写的 `src/pages/robots.txt.ts` 不生效，改成给集成传 policy。
4. **Cactus/Sphere 的 `<html lang>` 写死**：Cactus 写死 `zh-CN`、Sphere 写死 `en`，都不跟站点语言。改成读 `site.json#lang`。
5. **Sphere 的 robots Sitemap 少了子路径**：写成 `https://gakkilov3.github.io/sitemap-index.xml`，正确应是 `/colophon-v2/sitemap-index.xml`。修：拼 `BASE_URL`。（`f1668ae`）
6. **验收脚本的半截响应误报**：`curl` 拿到 6.8KB 的不完整页面（应有 12KB），差点判成"中文导航丢了"。规则升级：**必须 `</html>` 收尾才算拿到完整页面**。



由 2026-12-12 的四条反馈引出。**结论先写，方案在后。**

**结论**

1. **主题色应该用 0–360 色带，色点是退步。** Fuwari 原版就是 `<input type="range" min="0" max="360">`（`DisplaySettings.svelte`），我把它换成 12 个色点，反而表达不了中间值。
2. **开关位置确实错了。** 站点设置里用了"左文右控件"，但主题选项的 `OptionControl` 还是"标签一行、控件下一行"。要统一成左标签 + 右控件。
3. **站点设置不该塞在「主题」页里。** 左侧导航应新增顶级「站点」，主题页只留"选主题 + 主题自己的外观项"。
4. **支持矩阵里那几项是我们自己没做，不是主题不能做。** 主题是 fork 的，可以改：
   - **i18n**：Fuwari 有完整 i18n；Cactus 与 Sphere 是 0 个 i18n 文件，硬编码英文分别是 **17 处**和 **20–30 处**（含页脚 Terms/Privacy、"All systems normal"）。可以补。
   - **Google/Bing 验证码**：纯 head meta，三套主题都能加。
   - **robots**：Fuwari 有 `robots.txt.ts`；Sphere 有但写死 `Allow: /`；Cactus 完全没有。都能改。

**方案（约 3 天）**

| 批次 | 内容 | 估时 |
|---|---|---|
| **0.3.1a** | 设置重组：左侧导航加顶级「站点」（`#/site`），搬入站点身份、自定义菜单、默认语言、搜索引擎、访问统计；「主题」只留主题网格 + 主题选项 | 0.5 天 |
| **0.3.1b** | 控件统一：`FieldRow`（左标签+说明，右控件）；主题色改回 0–360 色带 + 数值 + 色块预览 | 0.5 天 |
| **0.3.1c** | 站点功能下沉到主题：三套主题都读 `verification.google/bing` 和 `features.robots`；Cactus 新建 `robots.txt.ts`，Sphere 改成可配置 | 0.5 天 |
| **0.3.1d** | Cactus i18n：新增 `src/i18n.ts`（zh_CN / en 两套），替换 17 处硬编码，默认菜单标题也跟着语言 | 0.5 天 |
| **0.3.1e** | Sphere i18n：同上，覆盖页脚与按钮文案 | 0.5–1 天 |
| **0.3.1f** | 真机验收：三套主题各切一次，验语言 / 验证码 / robots / 控件位置 / 色带 | 0.5 天 |

**验收（每套主题都要走一遍，线上）**

1. 左侧导航有「站点」与「主题」两个顶级项；「主题」页里不再有身份/菜单/SEO/统计。
2. 每个开关都在标签**右侧**；色带能拖，右侧数值实时变，站点主色跟着变。
3. 站点语言切到 `en`：导航、页脚、按钮变英文，**正文不译**；切回中文恢复。
4. 填 Google/Bing 验证码 → 真站 head 出现两个 meta；关收录 → `robots.txt` 变 `Disallow: /`。
5. 三套主题都满足以上四条。

**风险**

- Cactus / Sphere 的文案散在组件里，容易漏。兜底做法：中文站抽查 + `grep` 英文残留。
- 语言只换外壳，不译正文——这是既有决定，不重开。
- 老站点要手动点一次「更新主题文件」才能拿到新主题文件。
- 主题改动会影响已发布站点，改完必须在真站复验，不能只看本地构建。

### 3.3.2 v0.3.2 —— 部署可观测性与回退（已交付，2026-12-13）

**要解决的问题**：现在只有"发布中"那一刻有四段进度条，关掉标签页就没了；失败只给一句"失败"和一个 Actions 链接，学生看不懂，也不知道该不该来找我们。

**现状（已有什么，别重复做）**

| 已有 | 位置 |
|---|---|
| 发布时四段进度（排队 / 构建 / 部署 / 完成），失败有中文提示 | `web/src/components/Layout.tsx`（`progress.stage`） |
| 概览页「最近一次发布」+「构建记录 ↗」 | `Overview.tsx` |
| 按 commit sha 找 run、轮询 job 结论 | `core/src/runs.ts`、`core/src/publish.ts` |

**缺的**

1. 进度只在当前这次发布的内存里，刷新或换设备就看不到；也没有"到哪一步了"的细节。
2. 失败时不告诉学生**是哪一步**失败、下一步该做什么。
3. 学生遇到失败只能截图发给我们，信息（仓库、commit、步骤、日志）全靠人问。

**方案**

| 批次 | 内容 | 估时 |
|---|---|---|
| **0.3.2a** 进度持久 | 概览页把「最近一次发布」升级成**按 commit sha 查进度**：读 `GET /actions/runs/{id}/jobs` 的 `steps`（Setup → Install → Build → Rewrite base → configure-pages → upload → deploy），逐项标 ✓ / 进行中 / ✗；刷新页面、换标签页都还在 | 0.5 天 |
| **0.3.2b** 失败定位 | 失败时卡片显示**失败的步骤名**、一句可能的原因（按 step 名映射：Install → 依赖问题；Build → 内容或主题问题；deploy → 权限或额度），以及「查看完整日志 ↗」 | 0.5 天 |
| **0.3.2c** 一键报告 | 失败卡片上「报告这个问题」→ 先弹预览：标题 `[deploy] <theme> · <repo> · <sha7>`，正文含仓库、commit、run 链接、失败步骤、站点 URL、时间、主题版本。学生可编辑、可取消，确认后用**他自己的 token** 提交到 `GakkiLov3/colophon` 的 issue；同一 sha 已有 issue 就只给链接，不重复开 | 1 天 |
| **0.3.2d** 发布历史 | 新增「历史」页：列出所有 `colophon:` 开头的 commit（sha7、时间、改了几个文件——消息里已经写着，不用额外请求），点进去看这一版改了什么 | 0.5 天 |
| **0.3.2e** 一键回退 | 每条历史右侧「回到这一版」→ **二次确认**（见下，必须列出将变化/删除的文件并勾选确认才能执行）→ 用目标 commit 的内容覆盖当前内容，生成新 commit `colophon: roll back to <sha7>`，走同一条构建链路并显示进度 | 1.5 天 |

**二次确认必须说清楚的三件事**

回退会**删掉**那一版之后新增的文章，所以不能只弹一个"确定吗"：

```
回到这一版？  2026-12-12 23:41 · 0b45c17 · 改了 2 个文件

会恢复 1 个    src/content/posts/hello-world.md
会覆盖 2 个    src/data/site.json、src/data/profile.json
会删除 3 个    src/content/posts/分页测试 A.md
               src/content/posts/分页测试 B.md
               src/content/posts/zz-probe.md

删掉的 3 个文件不会真的消失：它们仍然在提交历史里，
再回退一次（回到 0b45c17 之前的版本）就能拿回来。

[ ] 我知道回退会删掉上面 3 个文件，并且会重新发布一次
                              [取消]  [回退并发布]（勾选后才可点）
```

- **必须列出文件名**，不能只说"N 个文件"；删除项单独分组。
- **必须勾选**才能执行，按钮在此之前保持禁用。
- 文案要说明"删掉的文件还在历史里，可以再回退回来"——这才是学生真正担心的点。

**交付证据（2026-12-13，全部线上实测）**

| 子阶段 | 证据 |
|---|---|
| 0.3.2a 进度持久 | 概览页渲染出该次运行的 **19 个 step**（Setup → Install → Build → Rewrite → configure-pages → upload → deploy），未完成时 3 秒轮询一次；刷新页面后仍在（按 run id 查，不靠内存） |
| 0.3.2b 失败定位 | 故意提交一个坏 frontmatter 的文件（commit `711f01e`），线上构建 `failure`（run 49050806971），失败步骤是 **Build**；概览页显示「失败在: Build」+「构建时失败了…一般是文章 frontmatter 或主题配置」，`✗` 标在 Build 那一行 |
| 0.3.2c 一键报告 | 弹窗先给预览（标题、正文、提交号、run 链接、失败步骤），确认后用学生账号在 `GakkiLov3/colophon` 建了 **issue #1**；再点一次返回「已经有人报过了」，issue 总数仍为 **1** |
| 0.3.2d 发布历史 | 历史页列出 20 条 `colophon:` 提交，带类型徽章（发布/换主题/设置/回退）、sha7、时间、文件数 |
| 0.3.2e 一键回退 | 回到 `496e276` 前先列清「会删除 1 个文件 src/content/posts/zz-broken.md」，勾选后按钮才可用；执行后生成新提交 `4b6d73d colophon: roll back to 496e276`，`zz-broken.md` 变 **404**，构建 success，线上恢复（首页 2 篇、导航与统计正常）；`git log` 里 `711f01e` **仍在**，历史没被改写 |
| 单测 | core **73 passed**（9 个文件，新增 `history.test.ts` 6 项：提交信息解析、树对比、内容根） |

两个只在开发中暴露的问题记在 [BUGS.md](./BUGS.md)：B45（坏 frontmatter 会让整个站点连不上）、B46（报告弹窗重开时残留上次结果）。

**独立复查后的修正（2026-12-13）**

subagent 对五个子阶段做了一次对抗式复查，提出 13 条，其中 5 条是必须修的，全部已修并补了测试：

| 复查发现 | 后果 | 修法 | 验证 |
|---|---|---|---|
| 跨主题回退会把内容删光（旧版用 sphere 的 `src/content/blog`，当前用 `src/content/posts`） | 点一次"回到这一版"= 全站文章消失 | 读目标提交的 `.site.json`，内容目录不一致时**拒绝并说明** | 单测 + 线上点 `03d747f`（sphere 时期）→ 弹窗不出现，页面提示"这一版是用另一套主题发布的…请先切回那套主题" |
| `describeCommit` 读不出 `update 3 (2 files, delete 1)` | 历史页文件数一律显示 0 | 正则去掉尾部括号要求，补 `apply theme` 分支 | 单测覆盖真实消息形状 |
| 轮询在"job 还没创建"时提前停止 | 刷新后步骤永远不出现 | 空数组/请求失败都继续轮询，上限 60 次（3 分钟）；跑完后顺带刷新徽章 | 线上：失败运行 19 个 step 正常出现 |
| 回退的轮询没有超时 | 卡住时按钮永久禁用 + 2.5s 疯狂请求 | 加 300 秒上限 | 代码 + 类型检查 |
| 报告弹窗：发送失败无提示、重开残留结果、焦点丢失 | 看起来像"点了没反应" | 失败在弹窗内显示；每次打开重置结果；打开聚焦、Esc 关闭、关闭后焦点回到按钮 | 线上按 Esc → 弹窗关闭，焦点回到「报告这个问题」 |
| 历史只列 `colophon:` 提交 | 学生用 GitHub 网页或 agent 直接提交后无法回退到那一版 | 列出全部提交，`kind: other` | 线上历史页出现 `711f01e`（`test: break the build`），徽章「其他」 |

第二轮复查又提了 7 条，其中 3 条会真的伤人，也已修：

| 复查发现 | 后果 | 修法 |
|---|---|---|
| 跨主题保护会在读不到目标清单时"放行" | 目标提交没有 `.site.json` 时会删光内容 | 改成**失败即拒绝**（读不到就不回退） |
| 回退失败只写进弹窗背后的 banner | 弹窗里看起来"点了没反应" | 回退错误显示在弹窗内，取消时焦点回到触发按钮 |
| `mode: "all"` 仍可写内容区之外 | 以后误用会改到主题代码 | 删掉这个模式，只保留内容回退 |

另外把「坏文件路径」改成按 manifest 的实际目录拼（原来是写死的 `src/content/posts`），并把步骤名从原始命令翻成人话（"Run node -e 'const m=require..." → 「读取构建方式」），条件不满足的步骤不再占位。单测从 73 → **80**。

**最终验收（2026-12-13）**

- core `pnpm test`：**80 passed / 80**（9 个文件）；`pnpm typecheck` 无输出
- web `pnpm typecheck` 无输出；`pnpm build` 成功（仅有既有的 >500 kB 分块提示）
- 线上概览：10 个可读步骤全部 ✓，徽章「成功」，无坏文件告警
- 线上历史：20 行，首行 `回退 ab02729 · roll back to 4b6d73d`
- 线上两次回退：`4b6d73d`（删 `zz-broken.md`）、`ab02729`（删 `zz-broken2.md`），每次都生成新提交、构建 success、线上恢复
- 线上跨主题回退：点 sphere 时期的 `03d747f` → 弹窗不出现，提示"这一版是用另一套主题发布的…请先切回那套主题"
- 线上报告：issue #1 由学生账号创建、按 sha 去重、验证后已关闭并注明原因

**约定**：回退只碰内容区（posts / projects / profile / `site.json`）。`public/uploads/` 里的图片不在回退范围——它们只会被新增，回退时保持原样，所以不会出现"文章回来了、图没了"。

**回退怎么实现（不重写历史）**

```
rollbackTo(site, sha, mode = "content")
  1. 读目标 commit 的内容区文件（posts / projects / profile / site.json）
  2. 与当前仓库比：目标有而当前没有 → 写入；两边不同 → 覆盖；当前有而目标没有 → 删除
  3. 交给现成的 commitChanges() 提交一次，消息写 `colophon: roll back to <sha7>`
  4. 之后的构建、进度、失败提示完全复用发布那条链路
```

- **不 `git reset --hard`、不 force push**：回退是一次新提交，历史留得住（`AGENTS.md` 的硬约束）。
- 默认只回退**内容**（文章、作品、资料、站点设置），不动主题代码——否则一次回退会把后来的主题升级也带走。
- 「整站回退」如果以后要，作为高级选项单独确认，不放在默认路径上。
- 回退本身也可以再被回退（就是再点一次），不需要特殊处理。

**为什么可以这样做**

- 发起 issue 用的是学生自己的 OAuth token（scope `public_repo` 覆盖公开仓库的 issue 写权限）。**动手前先用 smoke 验证一次**，不通就退回"复制内容 + 打开新 issue 页面"。
- 读 job 的 `steps` 是普通 REST，浏览器可直接调；日志是 302 到签名的 blob 地址，**跨域可能拿不到**——所以服务端只取步骤名，日志交给 Actions 页面链接，不硬抓。

**验收（真站，可复现）**

1. 正常发布：概览页能看到每一步的 ✓，刷新页面后仍在；点开能看到 run 链接。
2. 故意写坏 frontmatter 发布：卡片显示失败步骤（应为 Build），旧站仍在线上。
3. 点「报告这个问题」：预览内容不含 token；确认后 `GakkiLov3/colophon` 出现一条格式正确的 issue，作者是学生账号；同一 sha 再点只跳转到已有 issue。
4. 清理测试 issue（关掉并标注 test）。
5. 历史页列出本轮两次发布；点「回到这一版」回到第一次的状态：`src/content/posts` 的文件与第一次发布后**逐字节一致**，站点重新构建成功，页面回到当时的标题。
6. 回退之后 `git log` 是**新增一条** `colophon: roll back to …`，没有历史被改写（用 `git log --oneline` 的条数证明）。

**风险**

- 学生账号开 issue 会以他的身份出现在我们仓库里——必须在预览里把这一点写清楚，不能悄悄发。
- 公开仓库的 issue 是公开的：正文里不放日志全文，只放 run 链接。
- 若 GitHub 的 token 权限或 CORS 不如预期，0.3.2c 降级为"复制 + 打开新 issue 页面"，不阻塞 0.3.2a/b。

### 3.3.3 v0.3.3 —— 审计修复与 SEO 能力（计划，2026-12-13）

一次对照 `addyosmani/web-quality-skills`（seo / accessibility / performance / core-web-vitals / best-practices）
与 `vercel-labs/web-interface-guidelines` 的检查，报告在
[docs/audits/2026-12-13-seo-ui.md](./docs/audits/2026-12-13-seo-ui.md)。
缺陷已编号进 [BUGS.md](./BUGS.md)（B28–B44），这里只写**要做什么**。

### 分两条线

**A. 修缺陷（约 1.5 天）**

| 批次 | 内容 | 对应 |
|---|---|---|
| 0.3.3a 主题 SEO 基础 | 文章/归档/关于页的标题改成 `<h1>`；Fuwari 加默认分享图；sitemap 打开 `lastmod`；正文图片补 `width/height` 与 `loading="lazy"` | B28、B29、B30、B42 |
| 0.3.3b 工作台可达性 | 侧栏导航 `<button>` → `<a>`；进度条补 `role="progressbar"` + `aria-live`；上传控件改键盘可达；两个 label 绑定；缩略图补尺寸；表格输入框补焦点样式；弹窗补 `overscroll-behavior` 与焦点陷阱；加 skip link | B31–B38、B41 |
| 0.3.3c 剩余打磨 | 落地页锚点 `scroll-margin-top`；首屏图 `fetchpriority`、下面四张 `lazy`；表单错误 `aria-invalid`/`aria-describedby`；`beforeunload` 提醒 | B34、B39、B40、B43、B44 |

**B. 补能力（约 2 天）**

| 批次 | 能力 | 为什么必须做在应用里 |
|---|---|---|
| 0.3.3d 图片说得清 | 插入图片时问一句 alt（可跳过）；上传文件名从随机串改成"标题-日期" | 主题只能输出它拿到的东西，alt 和文件名是编辑器决定的 |
| 0.3.3e 分享有图 | 站点级分享图上传（一次，所有文章默认用它）+ 分享卡片预览（标题/摘要/图） | 学生不会自己写 `og:` 标签，必须给一个上传口 |
| 0.3.3f 搜索引擎入口 | 站点页加"去 Search Console 添加站点 ↗"与三步说明；Cactus / Sphere 补 JSON-LD；列表页补 `rel="prev"/"next"` | 验证码只解决"证明是我的"，不解决"怎么提交" |
| 0.3.3g 发布前自检 | 发布前跑一遍：缺 title/描述过长/alt 为空/没有分享图 → **提示但不阻塞**，可一键跳去改 | 学生不知道自己做错了什么，这是最便宜的一次提醒 |

### 验收（可复现）

1. 线上文章页 `h1` 计数 = 1；归档/关于页同样。
2. 没有封面的文章，`curl` 能看到 `og:image`。
3. `sitemap-0.xml` 的每条 `<url>` 都有 `<lastmod>`。
4. 工作台侧栏中键能新开标签；进度条在屏幕阅读器里能读出阶段（用 `aria-valuenow` 断言）。
5. 上传按钮 Tab 可达并触发文件选择（浏览器里键盘走一遍）。
6. 落地页点 `#editor`，标题不被顶栏遮住（截图或 `getBoundingClientRect().top >= 64`）。
7. 插入图片时弹出 alt 输入；空 alt 发布时出现一条非阻塞提示。
8. 站点设置里能上传分享图，分享卡片预览显示该图。

### 不做 / 只记录

- **内链辅助**：属于写作习惯，不做强制引导（LESSONS 里留个记录）。
- **自定义 title 模板**：维持"固定规则"，不开放给学生（`AGENTS.md` 已锁定）。
- **CSP**：会牵动 GitHub 头像等外链，等有真实需求再说。

---

### 3.3.4 v0.3.4 —— 进度界面改版与主题统一（✅ 已完成，2026-12-14）

按 A → E 的顺序做，字母顺序就是执行顺序。先统一目录（A），回退才不会因为"跨主题"被拒绝，B/C 的文案才好写。横向检查的完整报告在
[docs/audits/2026-12-13-theme-parity.md](./docs/audits/2026-12-13-theme-parity.md)。

#### A. 主题统一：目录与契约（1 天）

**T1**：Sphere 的文章目录从 `src/content/blog` 改成 `src/content/posts`，与另两套一致。
页面路由 `/blog/` 保持不变（改的是文件放哪，不是网址）；同步改集合名与 11 处引用。

迁移：老站点点「更新主题文件」时，如果"目标文章目录 ≠ 当前目录"，把文章搬过去、删旧目录，同一个 commit。
（`applyTheme` 里已有搬家逻辑，抽出来复用。）

#### B. 发布进度改成阶段显示（1 天）

现在右侧平铺 GitHub 的 17 条原始步骤，其中还有 `node -e 'const m=require…'` 这种两百多字符的命令：
一是撑破侧栏布局，二是学生根本读不懂。

**改成三个阶段**（不再显示原始命令）：

| 阶段 | 对应原始步骤 | 进行中 | 完成 |
|---|---|---|---|
| 准备 | checkout、读 `.site.json`、读构建配置、Node、包管理器 | 正在准备构建环境 | 构建环境就绪 |
| 渲染 | Install、Build、Rewrite base | 正在把你的文章变成网页 | 渲染完成（N 篇文章） |
| 上线 | configure-pages、上传产物、deploy-pages | 正在发布到你的网址 | 已发布 |

**部署成功就是完成**（2026-12-13 决定）：不加"生效 / CDN 刷新"这一步——CDN 的事不是学生能管的。

实现要点：

- 阶段名与副标题从 i18n 取，中英双语
- 副标题单行截断（`text-overflow: ellipsis`），`title` 里放全文；容器 `min-width: 0`，绝不换行
- 原始步骤名收进「详情」折叠区（可滚动、固定 `max-height`），默认不展开
- 失败时：失败阶段标红 + 一句人话 + 「看完整日志」「报告这个问题」，其余阶段置灰
- 三行固定高，成功/失败切换不推动下方「访问」「文章」区块

#### C. 回退确认改版（0.5 天）

- 列出将**恢复 / 覆盖 / 删除**的文件名，删除项单独分组标红
- 勾选确认才能执行；**删除 ≥ 3 个文件或超过当前内容一半时，改为输入「删除」两个字**
- 成功后提示"刚才那一版是 `<sha>`，随时可以退回来"
- 跨主题回退被拒绝时，明确告诉他"先切回那套主题"

#### D. 主题能力对齐（4 天）

按横向报告里的 T2–T12 逐项补齐，目标是"**换主题只换外观**"：

| 项 | 内容 |
|---|---|
| T2 关于页 | Cactus 改成读 `src/content/spec/about.md`（现在是写死的样板文案）；Sphere 新增 `/about/` |
| T3 文章 URL | Sphere `/blog/<slug>/` → `/posts/<slug>/`，旧地址用跳转兜住 |
| T4 归档页 | Cactus、Sphere 各补 `/archive/` |
| T5 标签页 | Sphere 补 `/tags/`；Fuwari 保留 query 但要有独立入口 |
| T6 404 | 两套各补一个，样式复用 Cactus |
| T7 JSON-LD | Cactus、Sphere 接 Fuwari 的实现（`BlogPosting` + `WebSite`） |
| T8 默认分享图 | Fuwari 补站点级默认图 |
| T9 分页 | Sphere 支持 `postsPerPage` |
| T10 i18n | Cactus、Sphere 补到 `zh_CN` / `en` 全量（导航、列表、分页、页脚、空状态、404） |
| T11 `theme-color` | 三套都输出 |
| T12 图片 | 三套的正文图片都补 `width`/`height` 与 `loading="lazy"` |

#### E. 写进规范（0.5 天）
把统一后的"主题契约"写进 `AGENTS.md`，作为接新主题的检查表：内容位置、必需路由、必须生效的设置、头部必输出项、i18n 最低要求、图片规则、允许的差异。

#### 验收（每批都要真站走一遍）

1. 进度：1440/1024 下侧栏不溢出、不换行，阶段切换时下方区块位置不变（`getBoundingClientRect` 对比）
2. 失败：显示失败阶段 + 人话 + 两个操作；成功后不出现"生效/CDN"字样
3. 回退：删除 3 个文件时必须输入「删除」；删除 2 个只要勾选
4. 三套主题：同一篇文章、同一份资料，在 `/posts/`、`/about/`、`/archive/`、`/tags/`、`/404`、`/rss.xml` 上都正常
5. 换主题：内容不丢、URL 不变、`postsPerPage` 与语言切换都生效

#### 0.3.4 交付证据（2026-12-13，逐阶段线上实测 + 独立复查）

- **子阶段 C（Sphere 目录统一）✅**：
  - 提交：主题仓 `6b16b0c` + `59cb568`；应用仓 `8cb1b1b` + `4fd2492`；部署 `https://6b0a4ad3.colophonapp.pages.dev`（`colophonapp.pages.dev` main）
  - 本地检查：`core` `pnpm test` **88 passed / 88**（9 个文件），`pnpm typecheck` 0 错；`web` `pnpm typecheck` + `pnpm build` 通过；`themes/sphere` `npm run build` 9 pages + `astro check` 0 错
  - 线上验收（`colophon-v2`）：切到 Sphere（commit `02652de` / `191cd3b`，`postsChanged: 0` 逐字节无重写）→ 3 篇文章位于 `src/content/posts/`，`src/content/blog` 返回 404 → Actions run `49124074806` / `49126265761` 均 `success` → 线上 `curl` `/blog/` 200（25511B，`</html>` 完整）、`/blog/hello-world/` 200（20535B）、`/rss.xml` 200（1281B，`has_1970=False`）→ 切回 Fuwari（run `49124581465` `success`）→ 历史页对 Sphere 时期 commit `02652de` / `191cd3b` 点回退弹出确认框（`hasModal: true, hasError: false`，截图 `/tmp/phase-c-sphere-rollback-ok.png`、`/tmp/phase-c-round2-rollback.png`），不再出现「另一套主题」拒绝；旧未迁移 commit `03d747f` 仍安全拦截
  - 独立复查：首轮抓出 6 项阻断（记入 BUGS B55–B57），全部修复并补单测后，次轮复查 **PASS**（0 阻断）
- **子阶段 A（发布进度阶段化）✅**：
  - 提交：应用仓 `55bc787` + `38c5bef`；部署 `https://a0038d26.colophonapp.pages.dev`（`colophonapp.pages.dev` main）
  - 本地检查：`core` `pnpm test` **94 passed / 94**（9 个文件），`pnpm typecheck` 0 错；`web` `pnpm typecheck` + `pnpm build` 通过
  - 线上验收（`colophon-v2`）：
    - 成功态（1440×900 & 1024×768）：3 个阶段（`准备 / 渲染 / 上线`），每阶段 `h=40, nameLines=1, subLines=1`，`asideOverflow=false`（263/263），`footOverflow=false`，`hasCDN=false`，`hasRawCmd=false`，`detailsOpenByDefault=false`；展开「详情」显示 10 个友好步骤、无原始命令
    - 真实失败态（提交 `c8bc070` 触发 Actions run `https://github.com/GakkiLov3/colophon-v2/actions/runs/49127441890`，失败步骤 `Build`）：`render` 标红 + 人话提示 + 「报告问题」与「完整日志 ↗」同行无换行；1440 / 1024 及 EN 切换均 `asideOverflow=false`、`footChildrenWrap=false`
    - 布局稳定性对比（成功 vs 失败）：`pubHeight=237 vs 237`、`visitsTop=349 vs 349`（`Δ=0px`）、`postsTop=460 vs 460`（`Δ=0px`）；复查修复后实测（恢复构建 run `49127585282` `success`）浅色 1440 与深色 1024 均为 `headH=28, pubHeight=239, visitsTop=351, postsTop=462`，常驻 `role="status"` / `aria-live="polite"`；截图 `/tmp/phase-a-success-1440.png`、`/tmp/phase-a-failure-1440.png`、`/tmp/phase-a-failure-en-1024.png`、`/tmp/phase-a-r2-light-1440.png`、`/tmp/phase-a-r2-dark-1024.png`
  - 独立复查：首轮抓出 8 项阻断（记入 BUGS B58–B60），全部修复并补单测后，次轮复查 **PASS**（0 阻断）
- **子阶段 B（回退确认改版）✅**：
  - 提交：应用仓 `52bfd18` + `034fb14` + `17e6de5`；部署 `https://40bab6b5.colophonapp.pages.dev`（`colophonapp.pages.dev` main）
  - 本地检查：`core` `pnpm test` **98 passed / 98**（9 个文件），`pnpm typecheck` 0 错；`web` `pnpm typecheck` + `pnpm build` 通过
  - 线上验收（`colophon-v2`）：
    - 场景 1（删 1 个文件，`1992763` → `89123e4`）：独立红框 `[data-group="remove"]` 列 `zz-b-del1.md`，仅显示勾选框（`hasCheckbox=true, hasTypeInput=false`），未勾选禁用、勾选后解锁；执行后生成 `9a93165`，顶部提示「已回退并发布。刚才那一版是 `1992763`，随时可以退回来。」；截图 `/tmp/phase-b-delete-1.png`、`/tmp/phase-b-delete-1-done.png`
    - 场景 2（删 3 个文件，`47cea37` → `9a93165`）：独立红框列 `zz-b-del3-a/b/c.md`，无勾选框，要求输入「删除」（`disabledOnEnglish=true, disabledOnPartial=true, disabledOnExact=false`）；执行后生成 `f20170c`（Actions run `49131937006` `success`），提示「已回退并发布。刚才那一版是 `47cea37`，随时可以退回来。」，仓库恢复 3 篇干净文章；截图 `/tmp/phase-b-delete-3-locked.png`、`/tmp/phase-b-delete-3.png`、`/tmp/phase-b-delete-3-done.png`
    - 复查回归：纯恢复弹窗（`47cea37`）列 3 篇待恢复文件并显示恢复文案（截图 `/tmp/phase-b-r2-restore.png`）；相同内容（`9a93165`）显示「无需回退 + 关闭」；`Tab` 与 `Shift+Tab`（含焦点在 `.modal` 容器时）均锁在弹窗内，Esc 关闭后焦点回到触发按钮
  - 独立复查：前两轮共抓出 7 项阻断（记入 BUGS B61–B63），全部修复并补单测后，第三轮复查 **PASS**（0 阻断）
- **子阶段 D（主题能力对齐 T2–T12）✅**：
  - 提交：应用仓 `59dfb5b` + `2b1480b` + `890b0f0`；主题仓 `8e6028c` + `4ec9633` + `6fe4cc2`；部署 `https://cfdf0aa6.colophonapp.pages.dev`（`colophonapp.pages.dev` main）
  - 本地检查：`core` `pnpm test` **100 passed / 100**（9 个文件），`pnpm typecheck` 0 错；`web` `pnpm typecheck` + `pnpm build` 通过；三套主题全量本地构建通过（`cactus` `astro check` 0 错、`sphere` `astro check` 0 错、`BASE_PATH=/blog/` 实测 Sphere sitemap 保留 10 条规范 URL 且排除重定向路由）
  - 线上验收（`https://gakkilov3.github.io/colophon-v2/`，同一篇带 64×64 本地图的 `hello-world.md` + 同一份 `profile.json` + 同一份自定义 `src/content/spec/about.md` 连续切完三套主题，且自定义 `about.md` 全程保留）：
    - **Fuwari**（Actions run `49135844835` / `49185788634` `success`）：`/`、`/posts/hello-world/`、`/about/`、`/archive/`、`/tags/`、`/projects/`、`/404` 全部 200 且完整 HTML、`h1=1`、`canonical=true`、单条 JSON-LD（文章 `BlogPosting`、其余 `WebSite`）、`og:image=https://gakkilov3.github.io/colophon-v2/og-default.png`（200, 25921B）、`og:locale=zh_CN`、`theme-color`×2、GoatCounter 脚本存在；正文图与侧栏头像均为 `width="64" height="64" loading="lazy"`；`/rss.xml`（200, 2777B, channel link 含 `/colophon-v2/`）、`/robots.txt`（200, 含 `/colophon-v2/sitemap-index.xml`）、`/2/` 分页（200, 46651B）、`/en/about/`（200, `lang="en"`）、`/en/` 页脚 Sitemap 指向根 `/colophon-v2/sitemap-index.xml`；截图 `/tmp/phase-d-fuwari.png`
    - **Cactus**（Actions run `49136466862` / `49185483546` `success`）：7 条 HTML 路由全部 200、`h1=1`、`canonical=true`、单条 JSON-LD、`og:image=https://gakkilov3.github.io/colophon-v2/social-card.png`（200, 8088B）、`og:title="首页 • 你的名字"`、`aria-current="page"` 生效、`og:locale=zh_CN`、`theme-color`×2、GoatCounter 存在；`/about/` 渲染学生 `spec/about.md`（非硬编码样板）；正文图 `64x64, lazy=true`；`/rss.xml`（200, 1072B）、`/robots.txt`（200）、`/posts/2/` 分页（200, 12992B）；截图 `/tmp/phase-d-cactus.png`
    - **Sphere**（Actions run `49136755491` / `49184765757` / `49187949003` `success`）：7 条 HTML 路由全部 200、`h1=1`、`canonical=true`、单条 JSON-LD、`og:image=https://gakkilov3.github.io/colophon-v2/open-graph.jpg`（200, 66556B）、`og:locale=zh_CN`、`theme-color`×2、GoatCounter 存在；`/about/` 渲染学生 `spec/about.md`；正文图 `64x64, lazy=true`；`/blog/` 与 `/blog/hello-world/` 静态重定向至 `/colophon-v2/posts/`（200）；`/posts/2/` 分页（200, 18293B）；`/projects/` SSR 渲染真实作品（无空态闪烁）；`/sitemap-0.xml` 仅含 15 条规范 URL（无 `/blog/`、`/work/`、`/legal/`）；升级自动删除旧 `public/robots.txt` 与上游 `work/` 样板（API 404）；截图 `/tmp/phase-d-sphere.png`
  - 独立复查：首轮抓出 11 项阻断（XSS、协议过滤、特殊标签、旧版迁移、图片处理、SSR 空态、robots noindex、sitemap 等，记入 BUGS B64–B68 及修复 B28/B29/B42），次轮抓出 1 项 Sphere sitemap 过滤回归，全部修复重测并线上复验后，第三轮复查 **PASS**（0 阻断）
- **子阶段 E（主题契约写入规范与新主题端到端验证）✅**：
  - 提交：应用仓 `c90dd3c` + `295f239` + `28db63c`；主题仓 `bdc810f`（临时 `cactus-check`）→ `cb50a08`（验收后洁净回退）+ `33777d6`（三套主题对齐 `analytics.id` 校验与细节）；部署 `https://4844b480.colophonapp.pages.dev`（`colophonapp.pages.dev` main）
  - 规范交付：`AGENTS.md` §12 完整沉淀主题契约（§12.1 内容位置与 Schema/回退边界、§12.2 必需路由与重定向/Tag 冲突、§12.3 站点级与主题级设置/构建环境变量/`rewriteBase`/`.site.json`、§12.4 头部输出与双套协议安全基线、§12.5 i18n 最低要求、§12.6 图片规则、§12.7 允许差异、§12.8 接入步骤），同步更新 `AGENTS.md` §4 与 `README.md`
  - 本地检查：`core` `pnpm test` **102 passed / 102**（9 个文件），`pnpm typecheck` 0 错；`web` `pnpm typecheck` + `pnpm build` 通过；`cactus`/`sphere` `astro check` 0 错 + build 通过、`fuwari` 4 语言 build 通过
  - 线上验收（按 §12 注册 `themes/cactus-check`，应用零改动自动发现 4 张主题卡，截图 `/tmp/phase-e-setup.png`）：
    - 在线上 Studio 新建 `GakkiLov3/colophon-phase-e-check`（commit `d29cc08`，Actions run `49189816919` `success`，24s+9s）
    - 在 Studio 编辑器修改首篇文章并点击发布（commit `4c036b9`，Actions run `49190132220` `success`，29s+14s）
    - 线上 `curl` `https://gakkilov3.github.io/colophon-phase-e-check/`：`/`、`/posts/hello-world/`（含新发布文案）、`/about/`、`/archive/`、`/tags/`、`/projects/`、`/404` 全部 200 且完整 HTML、`h1=1`、`canonical=true`、单条 JSON-LD、`og:image=.../social-card.png`（200, 8403B）、`og:locale=zh_CN`、`theme-color=#fafafa`；不存在路径 `/no-such-page-check` 返回 HTTP 404；`/rss.xml`（200, 597B）、`/robots.txt`（200, 含 `/colophon-phase-e-check/sitemap-index.xml`）、`/sitemap-index.xml`（200）与 `/sitemap-0.xml`（200, 8 条带前缀规范 URL）；截图 `/tmp/phase-e-live.png`
  - 独立复查：首轮抓出 4 项阻断（含 B69：`applyTheme` `keepPath` 误写 `"_site.json"` 与浅合并、`AGENTS.md` 缺构建环境变量/`.site.json` 细则与双套安全白名单），全部修复补单测并对齐三套主题后，次轮复查 **PASS**（0 阻断）
- **全量回归（三套主题 × 发布 / 回退 / 语言切换 / 统计脚本）✅**：
  - 基线：Studio `https://4844b480.colophonapp.pages.dev`（`colophonapp.pages.dev` main，含 B69 深合并）、`colophon-themes` `33777d6`、真站 `https://gakkilov3.github.io/colophon-v2/`（13 次 Actions 构建全部 `success`）
  - **Sphere**：更新至 `33777d6`（`96a7570`，run `49195628502`）→ 发布编辑 `post-20261212-um6w`（`9315a0c`，run `49195831644`，`REG_SPHERE_PUBLISH_OK` `markerFound=true`）→ 历史页回退至 `96a7570`（`0c7206f`，run `49196169652`，弹窗确认 + 提示「刚才那一版是 `9315a0c`」，`markerFound=false`）→ 语言切换 `zh_CN → en`（`7f99cf5`，run `49196395891`，`htmlLang="en"`, `ogLocale="en_US"`, `about.h1="About"`, `p404.h1="Page not found"`, 中文正文 `zhPostIntact=true`）；全程 `data-goatcounter="https://demo.goatcounter.com/count"` 存在且无 `/api/hit`
  - **Cactus**：从 Sphere(`en`) 切入 Cactus（`bb77c53`，run `49196669858`，保留 `en`、`analytics.id="demo"`、`spec/about.md`）→ 语言切换 `en → zh_CN`（`81bc7e3`，run `49196888910`，`htmlLang="zh-CN"`, `about.h1="关于"`, `p404.h1="404 | 找不到这一页"`）→ 发布编辑（`56de88a`，run `49197049144`，`REG_CACTUS_PUBLISH_OK` `markerFound=true`）→ 历史页回退至 `81bc7e3`（`93f00e7`，run `49197566805`，提示「刚才那一版是 `56de88a`」，`markerFound=false`）；全程 GoatCounter 脚本存在且无 `/api/hit`
  - **Fuwari**：从 Cactus(`zh_CN`) 切入 Fuwari（`51b916c`，run `49197910121`，线上实证 B69 深合并：`site.json` 自动补齐 `features.katex: true` 同时保留 `features.rss/robots`、`themeColorHue: 240`、`postsPerPage: 2`、`analytics`、`identity`；`/en/about/` 200）→ 发布编辑（`38cc777`，run `49198153420`，`REG_FUWARI_PUBLISH_OK` `markerFound=true`）→ 历史页回退至 `51b916c`（`2ea45b6`，run `49198414506`，提示「刚才那一版是 `38cc777`」，`markerFound=false`）→ 语言切换 `zh_CN → en`（`faa369e`，run `49198687014`，`htmlLang="en"`, `ogLocale="en_US"`, `about.h1="About"`, `p404.h1="Page not found"`, 中文正文完整）→ 恢复 `en → zh_CN` 基线（`0cfd56f`，run `49198928369`）；全程 GoatCounter 脚本存在且无 `/api/hit`；最终工作台截图 `/tmp/regression-final-studio.png`

### 3.3.5 v0.3.5 —— 主题架构与贡献规范（计划，2026-12-13）

**一句话**：把"三套主题恰好能跑"变成"一套主题架构 + 三套实装"，让别人能照规范做新主题，让任何新主题都能被应用直接接上。

#### 为什么现在做

0.3.4 只是把现有的三套对齐；如果停在那里，下次再 fork 一套好看的主题，又会出现新的 `blog` 目录、新的 `/blog/` 路由、新的写死关于页。
真正要沉淀的是**判断标准**，不是三套主题的现状。

现状证据：head、robots、统计脚本、i18n 在三个主题里各写一遍，已经出现漂移——

| 实现 | Fuwari | Cactus | Sphere |
|---|---|---|---|
| canonical | ✅ | ✅（另一份实现） | ✅（又一份） |
| JSON-LD | ✅ | ❌ | ❌ |
| pagefind | ✅ | ✅ | ❌ |
| i18n 字典 | 48 行（10 语言） | 32 行（自建） | 27 行（自建） |

#### 主题架构的三层

**第一层：契约（写进 AGENTS.md，人可读、机器可校验）**

| 类别 | 必须满足 |
|---|---|
| 内容 | `src/content/posts`、`src/content/projects`、`src/content/spec/about.md`、`src/data/profile.json`、`src/data/site.json` |
| 路由 | `/`、`/posts/<slug>/`、`/projects/`、`/about/`、`/archive/`、`/tags/`、`/404`、`/rss.xml`、`/robots.txt`、sitemap |
| 设置 | `postsPerPage`、`themeColorHue`、`features.rss/katex/robots`、`analytics.id/showOnSite`、`identity.*`、`menu`、`lang` 全部生效 |
| 头部 | canonical、JSON-LD、`og:*`（带默认图）、`twitter:*`、`theme-color`、`og:locale` |
| 语言 | `zh_CN` 与 `en` 全量文案（含空状态、404、分页） |
| 图片 | `<img>` 带 `width`/`height`，非首屏 `loading="lazy"` |
| 声明 | `.site.json` 里 `content`、`routes`、`languages`、`options` 与实际一致 |

**第二层：共享实现（`themes/_shared/`，单一来源）**

主题会被**复制进学生仓库**，所以共享代码必须跟着主题走。做法：

```
colophon-themes/
├── _shared/               ← 唯一来源
│   ├── head.ts            canonical / OG / JSON-LD / theme-color / 验证码
│   ├── i18n.ts            字典骨架 + t()，主题只补自己的键
│   ├── robots.ts          robots 路由（读 features.robots）
│   ├── analytics.astro    GoatCounter 脚本与文章阅读数
│   └── images.ts          markdown 图片补尺寸与 lazy
└── themes/fuwari/src/_colophon/   ← 由脚本同步进来，随主题复制
```

- `pnpm sync:kit` 把 `_shared/*` 同步进每套主题的 `src/_colophon/`
- CI 校验"同步后的文件与 `_shared` 一致"，防止各自改动导致漂移
- 主题只写自己的外观与页面结构，不再复制 head/i18n/robots 的实现

**第三层：一致性检查器（`colophon-themes` 的 CI）**

`pnpm check:theme <id>` 检查：

1. `.site.json` 字段齐全，`routes`/`languages`/`options` 与代码一致
2. 必需页面文件存在（缺 `/archive/` 直接报错）
3. `src/_colophon` 与源一致（无漂移）
4. i18n 键覆盖：`zh_CN`、`en` 都齐全
5. 关于页确实读 `spec/about.md`（不允许写死文案）
6. 构建产物 head 里有 canonical / JSON-LD / og:image / theme-color（构建后 grep）

#### 能力模型：一个"地板"，一个"天花板"

主题规范不是"所有主题必须一模一样"，而是**两层边界**：

```
        ┌──────────────── 天花板：能力目录（v1）────────────────┐
        │  search · archive · tags · pagination · toc           │
        │  readingTime · projects.detail · comments · notes     │
        │  jsonld · shareImage · katex · themeColor …           │
        ├──────────────── 地板：不可省略 ────────────────────────┤
        │  内容路径 · / · /posts/<slug>/ · /projects/ · /about/  │
        │  /404 · rss · robots · sitemap                        │
        │  canonical · og · theme-color · zh_CN+en 文案          │
        │  identity · menu · lang · analytics · 图片尺寸         │
        └───────────────────────────────────────────────────────┘
```

- **地板**：应用会无条件依赖的东西。缺了就不是一个能用 Colophon 发布的主题（例如关于页读不到内容、没有 404、head 没有 canonical）。
- **天花板**：平台**允许**但**不要求**的能力。每套主题用 `.site.json` 声明自己提供了哪些。
- 一个"什么都支持"的主题是合法的——它就是声明了全部能力的主题。
- 地板以外的一切，主题少给一点不算错；应用负责降级，不负责假装。

**声明格式**（`.site.json`）

```jsonc
"capabilities": {
  "catalog": 1,                    // 遵循的能力目录版本
  "provides": ["archive", "tags", "search", "pagination",
               "jsonld", "shareImage", "toc", "readingTime"]
}
```

**选项与能力绑定**：每个 option 声明它依赖哪个能力，应用据此决定显示还是置灰。

```jsonc
{ "key": "postsPerPage", "label": "每页文章数", "type": "number",
  "requires": "pagination" }
```

| 情况 | 应用的行为 |
|---|---|
| 主题声明了能力，选项也在 `options` 里 | 正常显示、可改、发布生效 |
| 主题声明了能力，但没给选项 | 用主题默认值，界面不显示这一项 |
| 主题没声明能力 | 相关选项**不显示**（不是置灰），主题卡片标注"未提供：archive" |
| 主题声明了目录里没有的能力 | 应用忽略并记录日志；`check:theme` 报错 |

**扩展流程（能力目录版本化）**

1. 有人做出（或 fork 出）一套主题，需要目录里没有的能力 → **提一个能力**，不是自己发明一个字段。
2. 新能力要有：`id`、数据契约（读哪个设置、输出什么路由/标签）、缺失时的降级、是否进地板。
3. 加进目录时 `catalog` 版本 +1；老主题无需改动（它们不声明，就按"未提供"处理）。
4. 如果某个能力反复被需要、并且是所有能力的基础（例如 `archive`），可以**升进地板**——那是一次显式的 BREAKING 变更，要写进 AGENTS 并迁移三套主题。
5. `check:theme` 按同一份目录校验：声明了就必须真的实现，没声明就不许半实现。

这套模型的用处：**边界可以长大，但不需要每次都重新定义架构。** 新主题超出天花板时，我们扩目录；主题少于地板时，检查器直接拒绝。

#### 贡献流程

- `colophon-theme-template`：一个最小可用的合规主题（只有首页 + 文章页 + 关于 + 归档 + 404），别人从它开始
- `THEMES.md`：上面那张契约表 + 允许的差异 + 检查器怎么跑
- PR 模板：勾选"路径符合契约 / 设置项都生效 / `pnpm check:theme` 通过"
- 新增主题只需在 `themes.json` 加一行——这条 0.2 就已经成立

#### 允许的差异（这是贡献者的创作空间）

配色、字体、间距、圆角、卡片形态、首页模块顺序、搜索的界面形态、是否提供阅读时间/目录/评论位/作品详情页。
**不允许**差异的是路径、必需路由、设置项行为、头部标签、语言覆盖。

#### 非目标

- 不做设计系统 / 组件库（主题各自的视觉是卖点）
- 不做主题市场 / 在线安装（现在是"加一行 themes.json"）
- 不引入 JS 框架约束（主题可以用 Svelte/Astro/纯 HTML）

#### 排期

| 批次 | 内容 | 依赖 |
|---|---|---|
| 0.3.4（前面那节） | 先统一三套主题的现状（目录、路由、能力） | — |
| **0.3.5a** | 抽 `_shared`，三套主题改用它；`pnpm sync:kit` | 0.3.4 |
| **0.3.5b** | `pnpm check:theme` + CI；`THEMES.md`；`colophon-theme-template` | 0.3.5a |
| **0.3.5c** | 用检查器重新走一遍三套主题，修剩余不一致 | 0.3.5b |

先统一、再抽象：共享面要由**实际重复过的代码**决定，不能凭想象设计一套再往上套。

#### 验收

1. 三套主题的 `src/_colophon/` 与 `_shared` 逐字节一致（CI 断言）
2. `pnpm check:theme fuwari|cactus|sphere` 全部通过
3. 故意破坏一处（把 `/archive/` 删掉、把关于页写死）→ 检查器报错并指出文件
4. `colophon-theme-template` 从零建站能在应用里正常创建、发布、访问
5. 新主题只加 `themes.json` 一行即可出现在应用的主题列表里

### 3.4 v0.4 —— 闪念（1.5–2 周）

目标：像 Gridea 的"闪念"——快速记一句，按日历回看。

| 任务 | 说明 |
|---|---|
| 内容类型 | `src/content/notes/*.md`：`date`、`tags`、正文；与 posts 分离 |
| 应用界面 | 快速输入框 + 日期选择；日/月记录本视图 |
| 主题支持 | 日历页、按日/月聚合、tag 过滤；先做一套支持它的主题 |
| 发布 | 与现有单次 commit 流程一致 |

验收：在应用里写一条闪念并选日期 → 发布 → 站点日历当天出现；tag 可筛选。

风险：这是新内容类型，不是"选项"；没有主题支持就等于没有。需要至少一套主题先实现。

### 3.5 v0.5 —— Agent 契约（原 0.3，1–2 周）

| 任务 | 说明 |
|---|---|
| 每个学生仓内置 `AGENTS.md` | 内容位置、字段、发布方式、常见错误 |
| `colophon-mcp` | `get_site` / `validate` / `publish` 优先；写操作最后 |
| Device Flow | CLI / MCP 登录，复用同一个 OAuth App |

验收：Claude Code / Cursor 里说"帮我加一篇文章 / 改菜单"，能跑通并发布。

### 3.6 v0.6 / v1.0 —— 打磨与公开

发布历史与一键回滚、错误文案全量中文化、新手引导、离线壳、文档、6+ 主题、升级路径；再评估移动端。

---

## 4. 站点选项契约（0.2.8 起）

统一写进 **`src/data/site.json`**，主题读取；应用只展示主题声明支持的项。

```jsonc
{
  "lang": "zh_CN",                 // 站点外壳语言，取值受主题 .site.json#languages 限制（0.2.8）
  "themeColorHue": 250,            // 已有
  "identity": {                    // 0.3
    "logo": "/uploads/logo.png",
    "favicon": "/uploads/favicon.ico",
    "footer": "© 2026 你的名字"
  },
  "menu": [                        // 0.3
    { "label": "作品", "href": "/projects/" },
    { "label": "关于", "href": "/about/" }
  ],
  "postsPerPage": 10,              // 0.3
  "features": {                    // 0.3
    "rss": true,
    "katex": true,
    "webp": true             // 预留字段：当前没有主题读它（构建时 WebP 不做，见 §3.3）
  },
  "analytics": {                   // 插队清单起：学生自己的账号
    "provider": "none",            // none | goatcounter（目前只实现这家，字段保留给以后加第二家）
    "id": "",                      // GoatCounter 的 code，即 https://<code>.goatcounter.com
    "showOnSite": false            // 博客上是否显示逐页阅读数（仅 goatcounter 支持）
  }
}
```

原则：

- **选项只写值，不写实现**；主题决定怎么用，不支持就忽略。
- 应用从 `.site.json.options` 读"这套主题支持哪些项"，只渲染支持的，避免"改了没反应"。
- 新增字段必须向后兼容：老站点没有 `identity` 时用主题默认值。
- `analytics` 是这条契约里的例外：它不是"给主题看的偏好"，而是**学生自己账号的标识符**。`id` 可以写进公开仓库；**读取用的只读 key 绝不能**——学生仓库是公开的，key 只存在浏览器的 sessionStorage 里，我们任何地方都不落。
- **绝不加服务端代理**。所有读统计的请求从学生浏览器直连 GoatCounter；一旦经过我们的 Functions，就又变成我们代持学生数据了。

---

## 5. 内容契约

```
src/content/posts/*.md      title, published, description, tags, cover
src/content/projects/*.md   title, cover, link, description, order
src/data/profile.json       name, tagline, avatar, bio, social[], email
src/data/site.json          站点选项（见 §4）
```

计划中的增量（向后兼容，全部可选）：

- 新增 `src/content/notes/*.md`（0.4）
- `lang` 只影响站点外壳，不翻译内容
- **不做多语言内容**：同一篇文章不存多语言版本，不做 `/en/` 路由、不做语言切换器、不做 hreflang。学生写一遍就够——这是保证"写作量不翻倍"的边界，不要因为有人提"支持多语言"就滑过去

序列化统一在 `core/content.ts`；只允许改内容区与 `site.json`，越界路径直接抛错。

---

## 6. Gridea Pro 功能对照

| 能力 | 属于哪层 | 现状 | 计划 |
|---|---|---|---|
| 站点语言 | 主题 + 选项 | ❌ | 0.2.8 |
| Logo / Favicon / Icon / 页脚 | 选项 + public | ❌ | 0.3 |
| 每页数 / RSS / KaTeX | 主题选项 | 主题自带未暴露 | ✅ 0.3 |
| 构建时 WebP | — | 不做 | **否决**（2026-12-12）：见 §3.3 的理由 |
| 标签反查 | 主题页面 | 只有 tags 字段，没有聚合页 | 0.3 |
| 分类 | — | 不做 | **否决**（2026-12-12） |
| 自定义菜单 | 选项 + 主题 | ❌ | 0.3 |
| SEO / OG / 结构化数据 / 验证 | 主题 head | 部分 | 0.3 |
| Google Analytics ID | 选项 | 单一 GA 字段，自建计数并存 | **插队清单改为学生自接 GoatCounter**，我们不再计数 |
| 闪念（日历/日/月/tag） | 新内容类型 + 主题 | ❌ | 0.4 |
| 自定义 CDN / 图床 | 部署层 | 不需要 | 不做 |
| 本地构建 / 桌面分发 | 架构 | 刻意不做 | 不做 |

**为什么不做本地构建/桌面端**：Gridea 的模型是本地构建推 HTML，内容锁在电脑上；我们选 Actions 构建，内容在 GitHub、站能带走。这是 `AGENTS.md` 锁定的，不重开。

---

## 7. 架构（现状）

```
Colophon/
├── core/        纯 TS：site / content / validate / publish / runs / themes / graphql-site
├── web/         Vite + React + TS；Studio 界面 + functions/api/{token}
├── design/      0.2.5 的 UI 探索（demo 与截图）
└── PLAN.md / AGENTS.md / README.md

colophon-template/   学生仓库骨架（通用 workflow + 脚本）
colophon-themes/     themes.json + themes/{fuwari,sphere,cactus} + previews/
```

### 分层铁律

- `core/` 不 import DOM、React、环境变量；浏览器和 Node 都能跑。
- `web/` 只做"取数据 → 渲染 → 调 core"，不直接写 GitHub API。
- 服务端只有 Pages Functions，且只有一个：OAuth token 交换。无数据库、无会话、不存 token、**不存任何学生的访客数据**。
- core 的函数签名 ≈ 未来 MCP 的 tool schema；新能力先写 core。

### 一次发布

```
Change[] → 读 ref/tree → blobs → tree(base_tree) → commit → PATCH ref
→ Actions: install → build → deploy-pages
→ 按 commit sha 找 run → 轮询 jobs → 四段进度
```

### 关键端点与权限

| 用途 | 端点 |
|---|---|
| 建站 | `POST /repos/{skeleton}/generate` |
| 开 Pages | `POST /repos/{o}/{r}/pages {build_type:"workflow"}` |
| 读内容 | `POST /graphql`（一次拿全站） |
| 提交 | `git/blobs` · `git/trees` · `git/commits` · `git/refs` |
| 构建 | `GET /actions/runs` · `/actions/runs/{id}/jobs` |

scope 只有 `public_repo`；模板走"从骨架生成"，所以不需要 `workflow` scope。

### 成本

Cloudflare Pages（静态不限、函数 10 万次/天）、GitHub 公开仓 Actions（不计分钟）、OAuth App 免费。超限是限流，不扣费。

**我们不再承担任何存储**：没有 D1、没有学生的访客数据。统计属于学生自己的账号，成本与额度也归学生。

---

## 8. 命名与冲突

`<username>.github.io` 每账号唯一，**永远不覆盖**。

| 选项 | 结果 |
|---|---|
| A 根地址 | `https://<用户名>.github.io/`（需要名字空着） |
| B 子路径 | `https://<用户名>.github.io/<仓库>/`（永远可用） |
| C 释放名字 | 学生给旧仓改名；旧站移到 `/<旧名>/`，不会消失 |

私有旧仓对 `public_repo` 不可见：界面先显示"可用"，创建时 422 再自动回退 B 并说明。已实测。

---

## 9. 风险

| 风险 | 现状/对策 |
|---|---|
| 主题功能是乘法 | 每主题单独接；应用按 `.site.json.options` 只显示支持的项 |
| 三套主题 i18n 完整度不同 | 0.2.8 先 Fuwari，未支持的主题明确标注 |
| 学生不会填统计标识符 | 3 步图文指引 + `validate()` 按格式当场报错 + 发布后抓首页确认 code 出现在 HTML 里 |
| 只读 key 被写进公开仓库 | key 只进 sessionStorage，界面不提供"记住/保存"；`validate()` 检查 `site.json` 里不出现 key 字段 |
| GoatCounter API 不允许浏览器直连 | 开工前 1 小时验证 CORS；不行就降级为"只给打开报表的链接"，**不加服务端代理** |
| 改主题/换主题丢内容 | 已实现迁移 + 删除旧主题文件；真实站点验证过 |
| 跨文件 `@apply` 偶发失败 | 模板禁止（曾 3 次坏 1 次） |
| `configure-pages` 用 GITHUB_TOKEN 开不了 Pages | 建站时用用户 token 先开（已实现） |
| 国内访问 GitHub 慢 | 走 GraphQL + 缓存，冷启动 1.7s；接受为前提 |

---

## 10. 验收（每个版本结束都要走）

通用：

1. 全新小号：登录 → 建站 → 写一篇 → 发布 → 看到站点。
2. 故意写坏 frontmatter：构建失败，旧站在线。
3. 清缓存重进：≤ 1 秒看到内容。

（手机不在验收范围——应用本身暂不考虑手机使用，见 §2.3。主题自己的响应式是主题的事。）

0.2.8 追加：切 `en` 后导航/日期/页脚/RSS 变英文，内容不变。

0.2.9 追加：不懂 Markdown 的人能靠按钮写出标题/加粗/列表/表格，粘贴截图自动上传；中文输入法下回车选词不会误建标签；标记默认藏起来、可一键显示；表格能改行列不用碰源码；老文章原样保存后文件逐字节不变（git blob sha 相同）。

0.3 追加：改 logo、favicon、菜单、每页数、统计标识符，发布后全部生效，内容零丢失；标签页能聚合全部文章；三套主题各走一遍。

0.4 追加：写一条闪念 → 日历出现 → tag 可筛。

0.5 追加：在 Claude Code 里"帮我加一篇文章"，能发布。

插队清单追加：装到桌面后图标正常（192/512/maskable 三档，16px 也认得出）；把应用链接贴到微信/X/Discord，出现卡片而不是白板；`/api/stats` 与 D1 已删除、`/api/hit` 只回 204，应用不再接收任何学生的访客数据；填一个 GoatCounter code 发布后站上脚本出现、学生自己的后台有数据；填错 code 当场报错；填了只读 key 后概览能看到今日/7 天/总计/最热页面；打开「博客上显示阅读数」后每页出现数字，**默认关闭**。

---

## 11. 仍需拍板

| 问题 | 建议 |
|---|---|
| 站点语言支持哪些 | **已定**：应用界面只 zh/en；站点语言由主题声明，应用取交集。Fuwari 挂 zh_CN/zh_TW/en/ko，ja 补齐 3 条后挂 |
| 闪念用 Markdown 还是 JSON | Markdown（可整包带走，和文章一致） |
| ~~分类是单选还是多选~~ | **已定：不做分类**。标签已经够用，一篇一个分类对个人站多余；Fuwari 侧栏的分类块换成标签 |
| 主题支持矩阵怎么展示 | 主题页标注"支持：语言/菜单/分类…"，不支持的置灰 |
| GA 与自建计数 | **已定**：自建计数下线；改为学生自接 **GoatCounter 一家**，我们只给脚本和指引，不代持数据 |
| 是否建 `colophon` 组织 | 0.3 前，方便多人维护 |

---

## 12. 附录：环境与命令

| 项 | 值 |
|---|---|
| Cloudflare 账号 | `44e78802a508be61439c51336ca67e44` |
| Pages 项目 | `colophonapp` |
| OAuth App | `Colophon`（4103385），Client ID `Ov23liRpc1itUcXFLL4M`，回调 `https://colophonapp.pages.dev/` |
| D1 | ~~`colophon-analytics`~~（`6c87cbf8-…`）：**待删除**，改为学生自接第三方统计 |
| 主题仓 | `GakkiLov3/colophon-themes`（fuwari / sphere / cactus） |
| 骨架仓 | `GakkiLov3/colophon-template` |

```bash
# 测试 / 类型
cd core && pnpm test && pnpm typecheck

# 真实仓库冒烟（只读 / 发布）
cd core && pnpm smoke
cd core && pnpm smoke -- --publish

# 部署 Web
cd web && pnpm build
export CLOUDFLARE_API_TOKEN=$(grep -E '^oauth_token' ~/Library/Preferences/.wrangler/config/default.toml | sed -E 's/.*"(.*)"/\1/')
npx wrangler pages deploy dist --project-name colophonapp
```

### 踩过的坑

不在本文维护——见 [LESSONS.md](./LESSONS.md)（34 条，按 GitHub/构建、主题、编辑器、验收、工具分组）。
本文只放**开发计划与交付状态**；缺陷编号与修复情况在 [BUGS.md](./BUGS.md)。
