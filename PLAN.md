# Colophon 开发计划

> 只写**接下来做什么、做到什么程度算完**。
> 已交付的细节在 git 历史、commit 和 Actions 里，不在这里；约束在 [AGENTS.md](./AGENTS.md)，踩坑在 [LESSONS.md](./LESSONS.md)。缺陷不再单独登记。
> 发版后：把已完成的小节压成 §2 的一行能力，删掉过程证据。

修订：2026-12-14

---

## 0. 现状

| | |
|---|---|
| 应用 | <https://colophonapp.pages.dev>（`/` 落地页，`/app/` 工作台） |
| 仓库 | <https://github.com/GakkiLov3/colophon>（MIT） |
| 演示站 | `gakkilov3.github.io/colophon-demo/` |
| 当前版本 | **0.3.4 已完成**（三套主题统一、进度阶段化、回退分级确认） |
| 下一版 | **0.3.5 主题架构与贡献规范** |
| 之后 | 0.3.6 体验对齐 → 0.3.7 内容模型与写作细节 → 0.4 闪念 → 0.5 Agent 契约 → 0.6/1.0 |

---

## 1. 成功判据

| 判据 | 目标 | 现状 |
|---|---|---|
| 新账号从登录到网站上线 | ≤ 10 分钟 | ✅ 约 3 分钟 |
| 首次发布后看到内容 | ≤ 3 分钟 | ✅ 47–54 秒 |
| 改一篇文章再发布 | ≤ 90 秒 | ✅ 47 秒 |
| 需要终端 / YAML / 装软件 | 0 次 | ✅ |
| 构建失败有中文提示 + 日志 | 100% | ✅ |
| 打开应用看到自己的站 | ≤ 2 秒 | ✅ 冷启动 1.7s / 有缓存 0.4s |
| 站点按访客语言显示 | 浏览器语言匹配时进对应外壳，三套主题一致 | 🔶 Fuwari 4 种语言；Cactus / Sphere 在 0.3.5 补齐 zh_CN + en |
| 不懂 Markdown 也能写 | 按钮 + 粘贴，标记默认藏起 | ✅ |
| 能装到桌面、分享有卡 | manifest + 图标 + OG | ✅ |
| 访客数据不经过我们 | 学生浏览器直连自己的 GoatCounter | ✅ |
| 站点身份可配置 | logo / 图标 / 页脚 / 菜单在应用内完成 | ✅ 三套主题 |
| 按标签组织内容 | 标签聚合 + 反查 | ✅ 不做分类 |
| 闪念（日历 / 日 / 月） | 发布后日历可见 | ❌ 0.4 |

---

## 2. 已交付能力

| 版本 | 能力 |
|---|---|
| 0.1–0.2.7 | GitHub 登录、建站、资料 / 文章 / 作品编辑、单次 commit 发布、换主题、图片上传、主题色、构建进度 |
| 0.2.8 | 站点语言：内容一份，按语言构建多套外壳（`/`、`/en/`、`/zh_TW/`、`/ko/`） |
| 0.2.9 | 写作体验：CodeMirror 编辑器、工具栏、藏标记、标签块、表格编辑、阅读预览 |
| 0.3–0.3.1 | 站点设置与主题设置分组、站点身份、菜单、分页、RSS / KaTeX / robots / 验证码、GoatCounter |
| 0.3.2 | 部署可观测性：按 commit 查步骤、失败定位、一键报告、发布历史、内容回退 |
| 0.3.4 | 三阶段进度、回退分级确认、三套主题目录 / 路由 / 能力统一、主题契约写进 AGENTS、审计发现全部清零 |

---

## 3. 路线图

### 3.1 v0.3.5 —— 主题架构与贡献规范（下一版）

**目标**：把"三套主题恰好能跑"变成"一套主题架构 + 三套实装"，让别人能照规范做新主题，任何新主题都能被应用直接接上。

现状问题：head、robots、统计脚本、i18n 在三套主题里各写一遍，已经漂移——canonical 有三份实现，JSON-LD 只有 Fuwari 有，pagefind 只有 Fuwari / Cactus 有。

#### A. 共享实现（约 2 天）

`colophon-themes/_shared/` 作为唯一来源：

```text
_shared/
├── head.ts            canonical / OG / JSON-LD / theme-color / 验证码
├── i18n.ts            字典骨架 + t()，主题只补自己的键
├── robots.ts          robots 路由（读 features.robots）
├── analytics.astro    GoatCounter 脚本与文章阅读数
├── social.ts          社交平台识别、统一图标与微信号（非链接）处理
├── multilingual.ts    languagePath、首屏语言跳转、页脚切换器
├── markdown.ts        Admonitions / GitHub 卡片 / Spoiler / ::video 的 remark-rehype 插件
├── markdown.css       上述通用 Markdown 扩展的基础样式（含 16:9 视频容器）
└── images.ts          Markdown 图片补尺寸与 lazy
```

`pnpm sync:kit` 把 `_shared/*` 同步进每套主题的 `src/_colophon/`，随主题复制进学生仓库；CI 断言同步后逐字节一致。**主题只写自己的外观与页面结构**，不再复制 head / i18n / robots 的实现。

#### B. 一致性检查器 + 贡献流程（约 2 天）

`pnpm check:theme <id>` 检查：

1. `.site.json` 字段齐全，`routes` / `languages` / `options` 与代码一致
2. 必需页面文件存在（缺 `/archive/` 直接报错）
3. `src/_colophon` 与 `_shared` 一致（无漂移）
4. i18n 键覆盖：`zh_CN`、`en` 都齐全
5. 关于页确实读 `spec/about.md`（不允许写死文案）
6. 构建产物 head 里有 canonical / JSON-LD / og:image / theme-color（构建后 grep）
7. 多语言：每种声明语言都有产物目录、页脚切换链接不重复 base、404 无语言重定向
8. 通用 Markdown：三套主题都渲染 Admonitions / GitHub 卡片 / Spoiler / `::video`，缺少共享扩展或样式直接报错
9. 社交与时间线：`profile.social` 非空时必须渲染（微信为图标 + 微信号纯文本，不走链接）；`/archive/` 同时包含文章与作品两类时间线

配套：

- `colophon-theme-template`：最小合规主题（首页 + 文章 + 关于 + 归档 + 404），别人从它开始
- `THEMES.md`：契约表 + 允许的差异 + 检查器怎么跑
- PR 模板：勾选"路径符合契约 / 设置项都生效 / `pnpm check:theme` 通过"

#### C. 能力目录（约 1 天）

主题规范不是"所有主题必须一模一样"，而是两层边界：

- **地板**：应用无条件依赖的能力。内容路径、`/`、`/posts/<slug>/`、`/projects/`、`/about/`、`/archive/`（文章 + 作品两类时间线）、`/404`、rss、robots、sitemap、canonical、og、theme-color、`zh_CN` + `en` 文案与多语言外壳、通用 Markdown 扩展（Admonitions / GitHub 卡片 / Spoiler / `::video`）、代码高亮与复制按钮、社交链接统一渲染、identity / menu / lang / analytics、图片尺寸。
- **天花板**：平台允许但不要求的能力。`search`、`archive`、`tags`、`pagination`、`toc`、`readingTime`、`projects.detail`、`comments`、`notes`、`jsonld`、`shareImage`、`katex`、`themeColor`。

`.site.json` 声明：

```jsonc
"capabilities": {
  "catalog": 1,
  "provides": ["archive", "tags", "search", "pagination", "jsonld", "shareImage"]
}
```

选项声明它依赖哪个能力：`{ "key": "postsPerPage", "requires": "pagination" }`。应用只显示主题声明支持的项；没声明就不显示（不是置灰）。新能力要提 id、数据契约、缺失降级、是否进地板；进入目录时 `catalog` 版本 +1，老主题无需改动。

#### D. 多语言外壳全主题同步（约 1–2 天）

**决定（2026-12-14）**：按访客浏览器语言切换外壳是主题契约的硬要求，三套主题与以后所有新主题都必须实现，不允许只有 Fuwari 支持。

- 把 Fuwari 已修好的多语言构建脚本（`scripts/build-multilingual.mjs`，含“站点根 base 不重复拼接”的修复）、`languagePath`、首屏语言跳转与页脚切换器抽入 `_shared/`，三套主题共用同一份实现。
- Cactus / Sphere 接入：各自 `languages` 声明的 `zh_CN`、`en` 各构建一份；默认语言在根路径，另一语言在 `/en/`；内容一份不翻译；页脚加切换器；404 不参与语言重定向。
- 同步主题契约：`AGENTS.md` §8.5 与 `colophon-themes/CONTRIBUTING*.md` 写入“每种声明语言都要构建外壳、首屏匹配、页脚切换、hreflang、404 不重定向”；`check:theme` 增加对应校验（目录存在、切换链接不重复 base、404 无重定向）。
- 以后所有新主题合入前必须通过上述检查，多语言外壳不再作为“可选增强”。

#### 验收

1. 三套主题的 `src/_colophon/` 与 `_shared` 逐字节一致（CI 断言）
2. `pnpm check:theme fuwari|cactus|sphere` 全部通过；故意删掉 `/archive/` 或写死关于页 → 报错并指出文件
3. `colophon-theme-template` 从零建站能在应用里创建、发布、访问
4. 新主题只加 `themes.json` 一行就出现在应用的主题列表里
5. 换主题后内容不丢、URL 不变、`postsPerPage` 与语言切换仍生效
6. Cactus / Sphere 全部声明语言可访问，页脚切换链接正确且不重复 base，404 无重定向；根路径与子路径构建都通过

#### 非目标

- 不做设计系统 / 组件库（主题各自的视觉是卖点）
- 不做主题市场 / 在线安装（现在是"加一行 `themes.json`"）
- 不限制主题用 Svelte / Astro / 纯 HTML

**先统一、再抽象**：共享面要由**实际重复过的代码**决定，不能凭想象设计一套再往上套。

### 3.2 v0.3.6 —— Fuwari 体验对齐与工作台打磨（计划）

**调研结论（2026-12-14）**

| 能力 | 结论 | 位置 / 说明 |
|---|---|---|
| 站点整站头图（Banner） | 🟡 主题有实现，未开放；**定为主题选项**（至少先跟 Fuwari，其他主题可不支持或字段不同） | `themes/fuwari/src/config.ts` 写死 `banner.enable: false`；`MainGridLayout.astro` 已有 banner 渲染、position、credit 结构；`site.json` 无字段、`Site.tsx` 无上传入口；`src/assets/images/demo-banner.png` 在仓库里但未启用 |
| 文章首页图（Post cover） | ✅ 已有 | 内容契约 `cover`；`src/content/config.ts` 接受；`PostCard.astro` 在 `cover` 非空时渲染 28% 右侧封面；`PostEditor.tsx` 有输入框 + 上传按钮。Demo 示例文章 `cover` 为空所以没显示 |
| 文章内置视频播放器 | 🟡 发布站可用，编辑器缺体验；**定为跨主题通用能力** | 上游 Fuwari 没有专门组件，只是 Markdown 中直接写 `<iframe>`（YouTube / Bilibili，`width="100%"`）；我们主题沿用同一套 Astro Markdown 管线（无 sanitize 插件），发布后可渲染；工作台阅读预览的 `DOMPurify.sanitize` 默认会去掉 `iframe` / `video`，工具栏也没有插入视频入口。统一方案：共享 directive `::video{src="..."}` |
| 高级 Markdown | ✅ 发布站已有；🟡 工作台预览未对齐；**语法类扩展定为跨主题通用能力** | `astro.config.mjs` 与上游插件一致：GitHub 仓库卡 `::github{repo="owner/repo"}`、Admonitions `:::note/tip/important/warning/caution`、GitHub `> [!NOTE]`、Spoiler `:spoiler[...]`、Expressive Code（行号 / 折叠 / 复制按钮 / 语言徽标）、KaTeX；`MarkdownField.tsx` 预览只有 marked + KaTeX + 脚注，不渲染上述扩展，也没有工具栏按钮。通用子集：Admonitions / GitHub 卡片 / Spoiler / KaTeX / 代码高亮 + 复制按钮；Expressive Code 的行号 / 折叠 / 语言徽标 / 视觉留作主题自由 |
| 编辑器工具栏图标化 | ❌ 待做；**跟着编辑器走** | 当前「更多格式」面板是文字胶囊（一级标题…脚注），主工具栏为 B / I / S̶ / U̲ / ▨ 等字符；`MarkdownField.tsx`；计划改为内联 SVG 图标按钮 + hover / focus 提示 + `aria-label` 并分组 |
| 主题色设置 UI | ❌ 待做；**看齐 Fuwari 原版并适配 Colophon UI** | 当前 `Theme.tsx` 是原生 `input[type=range]` + 单一色点 + 数值；原版 Fuwari `DisplaySettings.svelte` 是 360° 彩虹渐变条 + 白色圆角滑块 + 右侧数值气泡 + 恢复默认按钮（`--color-selection-bar`） |
| `colophon-fuwari` 主题演示站 | ❌ 待建 | 目前 `themes.json` 的 fuwari demo 仍指向 `colophon-demo`；需新建 `GakkiLov3/colophon-fuwari`，按主题演示站约定基本沿用上游 Fuwari 并只做最小 Pages 适配，内容可保持原样，更新 `themes.json` 与仓库描述 |

**任务**

1. **新建 `colophon-fuwari` 主题演示站**：按 `colophon-<themeName>` 约定，从上游 `saicaca/fuwari` fork / 最小修改（`SITE_URL`、`BASE_PATH`、GitHub Pages workflow），不填充内容，可保留上游示例文章；启用 Pages；`themes.json` 的 fuwari `demo` 改为 `https://gakkilov3.github.io/colophon-fuwari/`。
2. **Banner 作为主题选项开放**：主题选项新增 `type: "image"`（路径输入 + 上传按钮，复用 `UploadButton`）；Fuwari 在 `.site.json#options` 声明 `banner.src`（image）与 `banner.position`（select：top / center / bottom），值存入 `src/data/site.json`；`config.ts` 以 `banner.src` 非空打开 `banner.enable`；其他主题不声明就不显示，换主题保留隐藏值、切回恢复。契约（`AGENTS.md §8.3`、`colophon-themes/CONTRIBUTING`）同步 `image` 选项类型。署名（credit）暂不开放。
3. **视频作为跨主题通用能力**：统一语法 `::video{src="..."}`，共享 remark-rehype 插件 + 样式进 0.3.5 `_shared/`，三套主题都引入；自动解析 YouTube / Bilibili URL 生成响应式 16:9 播放器（`loading="lazy"`），无法识别的 URL 降级为链接卡片；原始 `<iframe>` 继续兼容但不再是契约写法。工作台工具栏增加「视频」按钮，粘贴 URL 生成片段；阅读预览渲染受信任的视频 iframe（只对解析后的白名单域名生成）；补中英 i18n。
4. **高级 Markdown 作为跨主题通用能力**：通用子集 = Admonitions（`:::note` / `tip` / `important` / `warning` / `caution` + GitHub `> [!NOTE]`）、GitHub 仓库卡 `::github{repo="..."}`、Spoiler `:spoiler[...]`、KaTeX（受 `features.katex` 控制）、代码高亮 + 复制按钮；共享插件与基础样式进 0.3.5 `_shared/`，三套主题都渲染；Expressive Code 的行号 / 折叠 / 语言徽标 / 视觉保持主题自由。工作台预览补齐上述渲染，并在「更多格式」增加 Admonition / GitHub 卡片 / Spoiler 入口；说明哪些视觉增强仅发布站渲染。
5. **编辑器工具栏图标化**：把「更多格式」文字按钮和主工具栏按钮改为内联 SVG 图标（不引重型图标库），按组排列；hover / focus 时显示自定义提示（或原生 `title` 兜底），保留 `aria-label`；确认 1440 / 1024 宽度下换行与焦点可见性；纯 `web/` 改动。
6. **主题色设置对齐原版 Fuwari 并适配 Colophon**：`Theme.tsx` 的 `themeColorHue` 控件改成卡片式：标题左侧主色条、右侧数值气泡、全宽 360° 彩色渐变滑条（浅色圆角 thumb）、恢复默认按钮（值 = 选项 default）；颜色 / 圆角 / 字体使用 Colophon 的 `--panel` / `--surface` / `--line` token，明暗两套都适配；保留键盘可达、`aria-label` 与实时保存语义；样式写进 `styles.css`。只对声明了 `themeColorHue` 的主题显示。

**验收**

1. `colophon-fuwari` 在线可访问，`themes.json` fuwari demo 指向它；内容保持上游最小示例。
2. 主题页出现「头图」上传 + 位置选择；上传后 Fuwari 首页出现 banner，清空后回到无 banner 布局；换到其他主题再切回 Fuwari 时值仍在；根路径与子路径构建都正常。
3. 同一篇含 `::video{src="..."}`（YouTube 与 Bilibili 各一条）的文章发布后，三套主题都显示响应式播放器；无法识别的 URL 降级为链接；工作台预览与工具栏「视频」正常，原始 `<iframe>` 仍可用。
4. 同一篇含 Admonitions（`:::note` 与 `> [!NOTE]`）、GitHub 卡片、Spoiler、KaTeX、代码块的文章发布后，三套主题都正确渲染；代码块有高亮与复制按钮；工作台预览与工具栏入口正常。
5. 工具栏所有按钮仅图标时仍有 hover / focus 提示与 `aria-label`；键盘 Tab 可达；中英文均无缺失；1440 / 1024 不溢出。
6. 主题色设置外观接近原版 Fuwari（渐变条 + 数值气泡 + 恢复默认）且融入 Colophon 明暗界面，拖动实时更新，保存后真站生效。

### 3.3 v0.3.7 —— 内容模型、时间线与写作细节（计划）

#### A. 作品时间段与两条时间线（项目级通用能力）

- **内容契约**：`projects/*.md` 增加可选 `start` / `end`（格式 `YYYY-MM`；`end: present` 表示至今）。老作品没有这两个字段仍可正常构建；`order` 继续用于 `/projects/` 作品集排序。显示格式：中文 `2024.09 — 至今` / `2024.09 — 2025.06`，英文 `Sep 2024 — Present` / `Sep 2024 — Jun 2025`（按站点语言本地化）。
- **core + 编辑器**：`Project` 类型、序列化 / 解析、校验、`ProjectEditor` 增加开始 / 结束月份输入（`type="month"`）与「至今」勾选；`end` 早于 `start` 给出校验提示；`present` 写入 frontmatter 为 `end: present`。
- **`/archive/` 升级为内容时间线**：SSR 输出两段——文章（按 `published` 倒序）+ 作品（按 `start` 倒序，`end: present` 标「至今」，无日期作品按 `order` 排在末尾）；保留锚点 `#posts` / `#projects`；不强制 tab 切换（主题可用分段或 tab，但两段内容必须 SSR 存在）；`/projects/` 仍按 `order` 展示作品集。
- **侧边栏 / 等价入口**：Fuwari 恢复原 Categories 卡片位置，改为「内容」卡片：文章 N / 作品 N，分别链接到时间线对应段落；Cactus / Sphere 加等价入口；Tags 卡片保持独立。
- 写入主题契约（`AGENTS.md §8`、`colophon-themes/CONTRIBUTING`）并由 `check:theme` 检查两类时间线与计数。

#### B. 社交链接统一与微信（项目级通用能力）

- `profile.social[]` 继续作为唯一来源；`_shared/social.ts` 统一平台识别与图标：X / GitHub / Steam / 微信 / Bilibili / Weibo / Instagram / YouTube / LinkedIn / Telegram / Mastodon / Email，未知平台用通用链接图标；使用共享内联 SVG，三套主题不再各写一套（修掉 Sphere 未知平台显示成 GitHub 的 bug，补齐 Steam）。
- **微信**：不走超链。沿用现有 `social[]` 条目与老字段（`url` 存微信号，不改数据结构），名称识别为微信 / WeChat / 微信时按纯文本展示微信图标 + 微信号，不生成 `<a>`；`validate` 对微信条目不要求 http(s)；编辑器占位符与提示改为「微信号」。
- 契约要求：`profile.social` 非空时，三套主题必须在首页 / 关于页 / 页脚至少一处可见渲染；以后 Demo 内容带示例社交链接。

#### C. 写作与 SEO 细节（原 0.3.3 B 线）

来源：原 0.3.3 审计后规划的 B 线能力，一直未实现，2026-12-14 确认补回。

| 任务 | 说明 |
|---|---|
| 图片 alt 提示 | 编辑器插入 / 上传图片时询问一句 alt（可跳过）；粘贴图片同步提示 |
| 上传文件名可读 | 上传图片文件名从随机串改成「标题-日期」形式（保留去重） |
| 站点分享图 | 站点级分享图上传（一次，所有文章默认使用）+ 分享卡片预览（标题 / 摘要 / 图）；主题按 `og:image` 读取 |
| Search Console 指引 | 站点页加「去 Search Console 添加站点 ↗」与三步说明；Cactus / Sphere 补齐现有 JSON-LD 差异；列表页补 `rel="prev"/"next"` |
| 发布前自检 | 发布前检查：缺 title、描述过长、alt 为空、没有分享图 / 封面 → 提示但不阻塞，可一键跳去改 |

**验收**

1. 作品支持开始 / 结束月份与「至今」（`end: present`）；老作品无日期不报错；`end` 早于 `start` 有提示。
2. `/archive/` 同时有文章与作品两条时间线且按时间排序；侧栏「内容」卡片计数正确；三套主题都有等价入口；`/projects/` 仍按 `order`。
3. 三套主题社交图标一致（含 Steam / 微信）；微信显示图标 + 微信号且不可点击；未知平台不再错误显示 GitHub 图标。
4. 插入图片时出现 alt 输入；空 alt 发布时出现非阻塞提示。
5. 上传的图片文件名可读（含标题与日期），中文 / 空格文件名正常。
6. 站点设置里能上传分享图，分享卡片预览显示该图；发布后无封面文章的 `og:image` 指向该分享图。
7. 站点页有 Search Console 添加指引；三套主题 JSON-LD 一致；列表页有 `rel="prev"/"next"`。
8. 发布前自检只提示不阻塞，能跳转到对应字段。

### 3.4 v0.4 —— 闪念（1.5–2 周）

| 任务 | 说明 |
|---|---|
| 内容类型 | `src/content/notes/*.md`：`date`、`tags`、正文；与 posts 分离 |
| 应用界面 | 快速输入框 + 日期选择；日 / 月记录本视图 |
| 主题支持 | 日历页、按日 / 月聚合、tag 过滤；先做一套支持它的主题 |
| 发布 | 复用现有单次 commit 流程 |

验收：在应用里写一条闪念并选日期 → 发布 → 站点日历当天出现；tag 可筛选。

风险：这是新内容类型，不是"选项"；没有主题支持就等于没有。

### 3.5 v0.5 —— Agent 契约（1–2 周）

| 任务 | 说明 |
|---|---|
| 每个学生仓内置 `AGENTS.md` | 内容位置、字段、发布方式、常见错误 |
| `colophon-mcp` | `get_site` / `validate` / `publish` 优先；写操作最后 |
| Device Flow | CLI / MCP 登录，复用同一个 OAuth App |

验收：在 Claude Code / Cursor 里说"帮我加一篇文章 / 改菜单"，能跑通并发布。

### 3.6 v0.6 / v1.0 —— 打磨与公开

错误文案全量中文化、新手引导、离线壳、文档、6+ 主题、升级路径；再评估移动端。

---

## 4. 未决

| 问题 | 建议 |
|---|---|
| 闪念用 Markdown 还是 JSON | Markdown（可整包带走，与文章一致） |
| 是否建 `colophon` 组织 | 多人维护前再建，目前不影响任何代码 |

---

## 5. 风险

| 风险 | 对策 |
|---|---|
| 主题功能是乘法 | 每主题单独接；应用按 `.site.json` 只显示支持的项 |
| 三套主题 i18n / 多语言完整度不同 | 0.3.5 统一补齐；以后由 `check:theme` 强制校验 |
| 学生不会填统计标识符 | 三步指引 + `validate()` 当场报错 + 发布后抓首页确认 code 出现 |
| 只读 key 被写进公开仓库 | 只进 `sessionStorage`；`validate()` 检查 `site.json` 不出现 key 字段 |
| GoatCounter 不允许浏览器直连 | 开工前实测 CORS；不行就降级为"打开报表"链接，**不加服务端代理** |
| 改主题 / 换主题丢内容 | 迁移 + 删除旧主题文件 + 跨主题拒绝；每次真站验证 |
| 国内访问 GitHub 慢 | GraphQL + 缓存，冷启动 1.7s；接受为前提 |

---

## 6. 验收（每版通用）

1. 全新小号：登录 → 建站 → 写一篇 → 发布 → 看到站点。
2. 故意写坏 frontmatter：构建失败，旧站仍在线上。
3. 清缓存重进：≤ 1 秒看到内容。
4. 改动主题或发布链路：在**真站**上逐条 `curl`，响应必须以 `</html>` 收尾才算完整。
5. 换主题：内容不丢、URL 不变、设置仍生效。

0.3.5 追加：见 §3.1 验收。
0.4 追加：写一条闪念 → 日历出现 → tag 可筛。
0.5 追加：在 Claude Code 里"帮我加一篇文章"，能发布。

（手机不在验收范围；主题自己的响应式是主题的事。）

---

## 7. 命令

```bash
pnpm install
cd core && pnpm test && pnpm typecheck
cd ../web && pnpm typecheck
cd core && pnpm smoke            # 真实 GitHub 冒烟（只读）
cd core && pnpm smoke -- --publish
cd web && pnpm build
npx wrangler pages dev dist --compatibility-date 2026-01-01
cd web && npx wrangler pages deploy dist --project-name colophonapp
```

环境变量与回调地址见 [AGENTS.md](./AGENTS.md) §7。内部账号 ID、D1 库名、部署令牌不写进仓库。
