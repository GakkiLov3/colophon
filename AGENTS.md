# Colophon — 工程规范

> 给在本仓库工作的人和 agent 的说明书。
> 只写**必须遵守的约束**和**已经定下、不要重开的决定**。
> 计划在 [PLAN.md](./PLAN.md)，踩坑在 [LESSONS.md](./LESSONS.md)。缺陷不再单独登记，修复见 commit 与 git 历史。

## 0. 先读哪一节

| 你要做的事 | 读 |
|---|---|
| 改应用 / core / 发布链路 | §1–§7 |
| 改主题、接新主题 | §8（主题契约） |
| 改落地页、截图、明暗、双语 | §9 |
| 接 AI / MCP | §10 |
| 改保存/历史/反馈/发布资产 | §11 |
| 更新自家站点、做新功能验收 | §5.1 |
| 排期、发版 | [PLAN.md](./PLAN.md) |

写文档的规矩：**同一件事只写一处**。约束进本文，计划进 PLAN，经验进 LESSONS。不要往本文加临时状态、交付证据、`/tmp` 截图路径或内部 ID。
> 定位与称呼：Colophon 是**给所有人的个人网站发布平台**；活跃文档与面向用户的文案使用中性称呼（用户 / 你），不把受众写死为某类身份、职业或机构。

---

## 1. 产品是什么

Colophon 是一个给所有人的个人网站发布平台：任何人用自己的 GitHub 账号登录，选一套主题，写下自己的内容，点发布，得到可公开访问的个人网站。内容以 Markdown 存入用户自己的 GitHub 仓库，可以随时整包带走。

- 给谁：所有想拥有个人网站、但不想碰命令行与构建配置的人；只要已有 GitHub 账号即可，不要求会编程，也不限定身份、职业或内容类型
- 设备：桌面浏览器（macOS / Windows），不做手机端
- 内容：个人介绍、作品集、文章 / 随笔、小笺等自由组织，不规定栏目
- 生命周期：长期使用；换工作、换工具、换主题或停止使用后，内容仍可迁移
- 主题维护者：可能只有零散时间，靠 AI 写代码，能改主题但不愿从零设计

最重要的一句需求：**任何想在网上介绍自己的人，都能有一个可以发给别人看、真正属于自己的网站。**

它不是静态站生成器、不是博客平台、不是 CMS。它对所有人做的是一个漏斗：把"我有 GitHub 账号"到"我的网站上线"之间的 20 步压成 3 次点击。

---

## 2. 已锁定的决定

| 层 | 决定 | 一句话理由 |
|---|---|---|
| 名字 | Colophon | 一本书最后一页的署名，正是个人网站「关于」页的本质 |
| 内容 | Markdown + frontmatter | 唯一不会白费的投资；换工具、换主题、多年后都能整包迁走 |
| 生成器 | Astro | 只有 Astro 的主题够好看；不自己写生成器 |
| 主题 | fork 现成 Astro 主题，统一内容目录 | 只挑选和搬文件，不做设计 |
| 主题清单 | 每套主题自带 `.site.json` | 加新主题时应用一行代码都不用改 |
| 外壳 | 浏览器 + PWA | 桌面 App 要签名、公证、双平台测试，是最大的劝退点 |
| 托管 | GitHub Actions → Pages | 免费、公开仓库即可、用户零配置 |
| 登录 | GitHub OAuth App + 一个 serverless 回调 | 不用 PAT，用户看不到 token |
| 入口 | 根地址是落地页，应用在 `/app/` | 陌生人打开根地址要知道这是什么 |
| 组织内容 | 只用标签，不做分类 | 一篇一个分类对个人站是多余负担 |
| 统计 | 用户自接 GoatCounter | 不代持数据；我们只给脚本和指引 |
| 预览 | 演示站秒开 / 正文预览 / 发布后看真站 | 即时主题预览只有自研渲染器或 WebContainer 能做，都已否决 |
| AI | 不自建，走 MCP + 用户自带的 agent | 不承担模型成本，不押注模型，不写提示词 |
| 优先级 | 好看 > 速度 | 审美优先于省几秒；不为了少等一会儿牺牲成品站 |
| Demo 站 | `GakkiLov3/colophon-demo` | Fuwari 官方演示站，也可用于真实发布验收；作品与文章为示例内容 |
| 主题演示站 | `colophon-cactus`、`colophon-sphere`、`colophon-theme-template`（Fuwari 用 `colophon-demo`） | 每套主题的在线样例与契约检查对象；历史上游 fork 已归档，不再作为官方链接 |

被否决过的选项（不要再提）：

| 否决 | 原因 |
|---|---|
| fork Gridea / Gridea Pro | Electron 7 / Vue 2 已 EOL，桌面分发、GPL，且内容锁在本地电脑 |
| Jekyll + 浏览器 Liquid 预览 | Jekyll 主题被判定为丑，它唯一的优势（gem 一行切换）归零 |
| 自研渲染器 | 约 1500 行 + 1 天/套，与"薄"冲突 |
| WebContainer | 5–10MB 下载、3–10 秒冷启动、COOP/COEP，工程最重 |
| 表单式建站 | 每套模板都要维护额外的表单与字段映射，与应用只读契约、保留主题设计的路线冲突 |
| 微信小程序 / 自建构建服务器 / 多租户托管 | 不能托管网站 / RCE 面且我们一停全停 / 一人一站 |

---

## 3. 架构与铁律

```text
浏览器（工作台）──┐
                  ├──► core/  纯 TS：内容、校验、提交、构建状态
用户 agent / MCP ─┘        │
                           ▼ GitHub REST API
                 用户仓库（自己拥有）
                 ├── src/content/posts/*.md
                 ├── src/content/projects/*.md
                 ├── src/content/notes/*.md
                 ├── src/content/spec/about.md
                 ├── public/uploads/**
                 ├── src/data/profile.json、site.json
                 ├── .site.json
                 └── .github/workflows/deploy.yml
                           │ Actions：装依赖 → astro build → 部署 Pages
                           ▼
                 https://<username>.github.io
```

铁律：

- `core/` 不 import DOM、React、环境变量；浏览器和 Node 都能跑。
- `web/` 只做"取数据 → 渲染 → 调 core"，不直接写 GitHub API。
- 服务端只有一个 Pages Function：OAuth token 交换。无数据库、无会话、不存 token、**不存任何用户的访客数据**。
- `core/` 的函数签名 ≈ 未来 MCP 的 tool schema；新能力先写进 core，两个入口自动都有。
- **回退是新增一次 commit**，只碰内容区（posts / projects / profile / site.json）。不 `reset --hard`、不 force push、不改写历史。跨主题回退必须先切回那套主题。
- 主题会被**复制**进用户仓库，不是引用；老站点靠「更新主题文件」升级。
- 统计读取从用户浏览器直连 GoatCounter，**绝不加服务端代理**；只读 key 只进 `sessionStorage`。

一次发布：

```text
Change[] → 读 ref/tree → blobs → tree(base_tree) → commit → PATCH ref
→ Actions: install → build → deploy-pages
→ 按 commit sha 找 run → 轮询 jobs → 三段进度（准备 / 渲染 / 上线）
```

scope 只有 `public_repo`；模板走"从骨架仓生成"，所以不需要 `workflow` scope。

---

## 4. 明确不做

- 组织管理后台、评分与进度系统
- 表单式建模（每套模板配一份表单）
- 自定义域名向导
- 自研静态站生成器
- 构建时 WebP / 构建后改写用户 Markdown 里的图片地址（要省流量就在**上传时**转，那是另一件事）
- 自建评论系统、自建统计 / 分析
- 微信小程序、多租户托管、移动端适配
- 应用内 LLM / API key / 模型选择 / 聊天框
- 替用户写内容并直接发布（AI 生成的内容必须用户看过、自己按发布）
- CSP（会牵动 GitHub 头像等外链，等有真实需求再说）

---

## 5. 工作约定

- 环境：macOS，Node 24 / pnpm 11；`gh` 已登录。仓库用 pnpm，不要换包管理器。
- 网络：中国大陆。失败回退顺序：直连 → `http://127.0.0.1:7897` 代理 → 国内镜像。同一处失败两次就停下来问。
- 语言：文档与注释中文；代码标识符与 commit message 英文。
- 提交：小步提交，一条 commit 一件事。
- 安全：没有确认，不删改用户数据、不强制推送、不重写历史、不 `git clean -fd`。
- 密钥：token / secret 不进仓库；`site.json` 可以放 GoatCounter 的公开 code，**绝不能**放只读 API key。
- 验收：本地测试 / 构建通过不算完；主题或发布链路的改动必须在**真站**上验一遍（见 [PLAN.md](./PLAN.md) §6）。

### 5.1 Colophon 自有站点更新与双渠道验收（2026-12-18 起）

- **自家站点必须渠道化更新**：Colophon 自有的演示站、示例站、主题演示站、官方博客等站点的内容 / 资料 / 设置更新（文章、作品、小笺、资料、菜单、页脚、站点设置、主题选项等），每次必须从**当前可达的真实渠道**里随机或轮换选一个来更新，禁止长期只用同一个渠道，禁止直接改仓库文件或手写内容 commit 绕过渠道：
  1. **真实生产浏览器**：用本机 Ego Browser（`ego-browser`）或 CUA Driver 操作已部署的 Colophon 工作台 / 站点完成；
  2. **Colophon MCP**：通过已接入的 Colophon MCP 工具暂存、校验并在确认后发布。
  - **渠道边界**：MCP 当前覆盖文章、作品、小笺（主题启用 notes 时）、个人资料、站点设置（含菜单 / 页脚、主题选项）、建站、上传图片、删除内容和切换主题；历史回退目前只有浏览器入口，按浏览器渠道执行并在记录里注明，不能谎称走过 MCP；以后为它增加 MCP 工具，才纳入 MCP 轮换。反过来，MCP 的确认门禁、暂存、校验和会话内放弃等只有 MCP 语义的更新，仍需在浏览器侧核对结果站点 / 工作台可见状态。
  - 每次更新在验收记录或对应说明里记下日期、站点、改动、渠道与证据；这些更新同时作为日常真实 dogfood / 随机验收。主题源码、依赖同步、CI、README 等工程提交不在此列。
- **新功能与验收必须双渠道**：从 2026-12-18 起，任何新功能的标准验收和测试**必须同时覆盖**真实生产浏览器渠道（Ego Browser 或 CUA Driver）和 Colophon MCP 渠道，并在排期 / 验收文档里分别写出两渠道步骤与证据；只通过一个渠道、只有本地测试或构建通过都不算完成。缺某渠道入口或工具时，先把补入口写进计划；只有以下两类明确的单渠道语义例外可以豁免对应渠道，但必须写明理由并做替代验证：
  1. **纯浏览器呈现**（如剪贴板失败弹窗、窄屏布局）：浏览器实测该呈现；MCP 侧验证与其绑定的契约（例如此例的提示词文本 / 版本）并记录“无对应 MCP 协议变化”。
  2. **纯 MCP 协议语义**（如 `publish` / `create_site` 的 `confirm: true`、工具 schema、会话暂存 / 冲突）：MCP 侧做真实正向与负向测试；浏览器侧核对结果页面 / 工作台入口 / 版本与提示词，并记录“无对应浏览器操作”。
  两个渠道的证据记录在对应的 `docs/acceptance-*.md`。

---

## 6. 已接受的代价

1. 发布要 90–120 秒（装依赖 + build + 部署）。
2. 编辑时看不到主题皮肤，只看到正文排版。
3. 每接一套主题要做一次"统一内容目录"的改造（约半天/套，是搬文件不是设计）。
4. Pages 有约 10 分钟的 CDN 缓存，改完可能刷不出来，这不是失败。
5. 删掉的内容还在 git 历史里；文档要提醒用户不要公开手机号、住址等个人信息。
6. 免费 Pages 要求仓库公开；建站时强制公开并解释一句。

---

## 7. 本地开发与验收命令

```bash
pnpm install
pnpm --filter @colophon/core test
pnpm --filter @colophon/core typecheck
pnpm --filter @colophon/web typecheck
pnpm --filter @colophon/web test
(cd core && pnpm smoke)             # 真实 GitHub 冒烟（只读）
(cd core && pnpm smoke -- --publish)
pnpm --filter @colophon/web build
(cd web && npx wrangler pages dev dist --compatibility-date 2026-01-01)
```

OAuth 的 `GITHUB_CLIENT_SECRET` 配在 Cloudflare Pages 项目里，本地写在 `web/.dev.vars`（已 gitignore）。`GITHUB_CLIENT_ID` 是公开的，写在 `web/src/lib/session.ts`。

发版的通用验收清单在 [PLAN.md](./PLAN.md) §6。改主题时另外按 §8 逐条走。

---

## 8. 主题契约

> 换主题只换外观，不换内容、不丢外链、不丢设置。每套合入 `colophon-themes` 的主题都必须满足以下条目。
> 0.3.5 起，head / i18n / robots / analytics / social / multilingual / 通用 Markdown / 图片尺寸的唯一实现是 `colophon-themes/_shared/`，用 `pnpm sync:kit` 同步进每套主题的 `src/_colophon/`；主题不得再复制一份。

### 8.1 内容位置（不可变）

| 路径 | 字段 / 格式 |
|---|---|
| `src/content/posts/*.md` | `title`、`published`、`description`、`tags`、`cover`。只允许扁平 `*.md`，禁止 `<slug>/index.md`。schema 要接受空字符串、未加引号的 `YYYY-MM-DD`、`tags` trim 去空 |
| `src/content/projects/*.md` | `title`、`cover`、`link`、`description`、`order`；可选 `start` / `end`（`YYYY-MM`，`end: present` 表示至今）。只允许扁平 `*.md`。**不要**要求 `published`、`tags`、`repoUrl` |
| `src/content/notes/*.md` | 小笺：`date`（`YYYY-MM-DD`，接受引号 / 未引号 / YAML Date）、正文 Markdown。只允许扁平 `*.md`；无标题 / 摘要 / 描述 / 封面 / `tags` 字段（旧文件残留 tags 字段自然忽略）。slug 由工作台生成 `YYYYMMDD-HHmm`（冲突 `-2`），编辑不改文件名；排序 `date` 倒序，同日 slug 倒序 |
| `src/content/spec/about.md` | 关于页正文；允许空 frontmatter；缺失时回退 `profile.bio \|\| profile.tagline`，不允许构建报错 |
| `src/data/profile.json` | `name`、`tagline`、`avatar`、`bio`、`email`、`social[{name,url}]`。首页、关于回退、页脚、RSS、JSON-LD 都读它，禁止写死上游姓名 |
| `src/data/site.json` | 站点设置与主题选项。主题必须自带默认值，读取嵌套键时仍要防缺省 |

工作台只序列化上述 6 个内容位置里声明的契约字段，扩展字段（`draft`、`pinned`、`repoUrl` 等）必须可选且有默认值，且不能因为 `validate()` 只发 warning 的输入（如标题超 120 字）而拒绝构建。换主题时 `applyTheme` 只补缺省、保留用户已有值（含 `false` / `0` / `""` / 数组），并保护 `site.json` 与 `src/content/spec/*`。工作台存在任何未发布小笺草稿（新增 / 编辑 / 待删除）时，换主题或「更新主题文件」一律先拦截并提示先发布或放弃（换主题会清空待发布草稿）；已发布的小笺文件绝不删除。

### 8.2 必需路由

| 路由 | 要求 |
|---|---|
| `/` | 首页，`h1=1`；有空文章 / 空作品态，不出现上游样板文案 |
| `/posts/<slug>/` | 文章详情，标题用 `<h1>`；草稿不生成公开页 |
| `/projects/` | 作品列表，`h1=1`，按 `order` 升序，SSR 直接输出真实作品；带 `start`/`end` 的显示本地化时间段（如 `2024.09 — 至今` / `Sep 2024 — Present`） |
| `/about/` | 关于页，`h1=1`，读 `spec/about.md` |
| `/archive/` | 内容时间线，`h1=1`，同时 SSR 输出文章时间线与作品时间线（`data-timeline="posts"` / `"projects"`，锚点 `#posts` / `#projects`）；文章按 `published` 倒序，作品按 `start` 倒序、`end: present` 标「至今 / Present」、无日期作品按 `order` 排在末尾 |
| `/tags/` | 文章标签索引，`h1=1`；标签 slug 必须是安全单段，`A/B` 与 `A B` 规范化后合并；只收文章标签（小笺不支持标签） |
| `/notes/` | 小笺热力图页（地板要求），`h1=1`：SSR 输出 GitHub / flomo 风格最近一年活动热力图（`data-notes-heatmap`、53 列 × 7 行、窗口内 365 个日期格 `data-notes-heatmap-cell`、本地化月份标签 `data-notes-heatmap-month`、0–4 级图例；有内容的日期格带 `data-notes-day="YYYY-MM-DD"` / `data-note-count` / `data-note-level`，`href="#note-YYYY-MM-DD"` 点击跳到时间线当天）、按「月 → 日」聚合时间线（`data-note-month-group` / `data-note-day`、`data-note-slug`、当天分组 `id="note-YYYY-MM-DD"`）与本地化空状态；酷似参考图，套用主题主色 / accent（Sphere 保持单色）；无标签 UI、无 `/notes/tag/` 页面；导航与 `BASE_PATH` / 语言前缀正确；小笺**不进** `/archive/`、`/rss.xml`、`/tags/`、站内搜索 |
| `/404` | `dist/404.html`，`h1=1`，带返回首页链接与完整 `<head>`；**不做语言重定向** |
| `/rss.xml` | 有效 XML，过滤草稿，链接带 `BASE_URL`；`features.rss === false` 时输出空条目并隐藏自动发现标签 |
| `/robots.txt` | 动态生成（`_shared/robots.ts`）；`features.robots === false` 时 `Disallow: /`。有 `astro-robots-txt` 集成时给集成传 policy，不要再写会被遮蔽的路由 |
| `/sitemap-index.xml` | 自动生成；过滤规则先剥 `BASE_PATH` 再锚定根路径 |

旧路径（如 `/blog/`）保留带 `BASE_URL` 的静态重定向页（`canonical` + `meta refresh` + `location.replace` + `noindex`），确保外链不失效且不进 sitemap。

### 8.3 设置、能力目录与 `.site.json`

设置分两层：**主题选项**在 `.site.json#options` 声明，由 `/#/theme` 渲染；**站点级设置**由 `/#/site` 直接写入 `src/data/site.json`，不要重复声明。

| 设置 | 归属 | 行为 |
|---|---|---|
| `themeColorHue` | 主题选项 | 0–360 色相生效；工作台为彩虹渐变卡片 + 数值气泡 + 恢复默认 |
| `postsPerPage` | 主题选项 | 静态分页；`Number.isFinite(n) && n >= 1 ? Math.floor(n) : default`；仅 1 页时隐藏分页器 |
| `features.rss` / `features.katex` | 主题选项 | 控制 RSS 与公式；所有内置主题都声明 `katex` 能力与 `features.katex` |
| `banner.src` / `banner.position` | 主题选项 | Fuwari 的整站头图（`type: "image"` 路径/上传 + `select`：top / center / bottom）；空值恢复无头图；不声明该选项的主题不显示，换主题保留隐藏值 |
| `features.robots` | 站点级 | `false` 时 `robots.txt` + 页面 `noindex` |
| `lang` | 站点级 | 默认语言：驱动 `<html lang>`、`og:locale`、日期与界面文案；取值受 `.site.json#languages` 限制，每种声明语言都要构建外壳（§8.5） |
| `shareImage` | 站点级 | 站点级分享图（路径或 `https://` 外链）；文章无 `cover` 时所有主题的 `og:image` 回退到它，再回退主题默认分享图 |
| `analytics.id` / `showOnSite` | 站点级 | 仅当 id 匹配 `/^[a-z0-9-]+$/i` 时注入用户自己的 GoatCounter；**禁止**任何 Colophon 服务端计数或 API key |
| `identity.logo/favicon/footer` | 站点级 | 支持站内路径与 `https://` 外链 |
| `menu[]` | 站点级 | 非空时覆盖主题默认导航；路径受路由清单约束 |
| `verification.google/bing` | 站点级 | 非空时输出对应 meta |

`.site.json` 必填：`id`（与 `colophon-themes/themes.json` 一致）、`build`（`packageManager` / `node` / `command` / `output` / `rewriteBase`）、`content`（`posts` / `projects` / `profile` / `notes`；`notes` 在内置主题与模板中必填）、`postFields`、`projectFields`、`languages`、`options`、`routes`（`{path,label,labelEn?}[]`，`path` 尾斜杠与页面一致，含 `/notes/`）、`capabilities`（`{ catalog: 1, provides: string[] }`，含 `notes`）。

**小笺能力是地板（0.4 起）**：Fuwari / Cactus / Sphere / template 与所有新主题都必须声明 `capabilities.provides` 含 `notes`、声明 `content.notes` 并实现 `/notes/` 的热力图与点击跳转；不支持或缺失的主题契约说明我们自己改造主题，不接受只做月历或只做部分主题；导航默认含本地化「小笺」入口，内容卡片（`data-content-card`）含 `data-count="notes"` 与 `/notes/` 链接（带 base / 语言前缀）。应用仍按"`provides` 含 `notes` 且 `content.notes` 非空"判定是否显示工作台入口：这是为了让未更新主题文件的旧站点安全降级（不显示、不报错、不删已有 `src/content/notes/`），不是允许新主题不提供。

`options[]` 用 `requires` 声明依赖能力（如 `postsPerPage → pagination`、`themeColorHue → themeColor`、`features.katex → katex`）。应用只显示主题声明提供的能力对应选项；未声明就不显示（不是置灰）。能力目录的地板 / 天花板见 `colophon-themes/THEMES.md`。

**小笺内容契约**：`src/content/notes/*.md` 只有 `date` 是归属字段（不支持 tags）；正文走主题现有 Markdown 渲染链路（含 `_shared` 通用扩展与 KaTeX 开关）；热力图矩阵（最近 365 天，窗口末端取 UTC 今天 + 1 天以覆盖所有时区的本地今天）/ 强度分级 / 点击跳转目标与时间线分组 / 排序 / URL 由 `_shared/notes.ts` 统一，基础样式在 `_shared/notes.css`，主题用 `--notes-accent` 等变量套用自己的主色与设计语言（Sphere 单色），标记契约不变；无小笺（含目录不存在）时构建必须成功并显示本地化空状态且不输出空热力图；缺失目录的旧站点升级主题文件后不得注入 starter 小笺、不得删除已有内容。

**能力必须对应可见效果（所有现有及以后的主题）**：`capabilities.provides` 与 `options[].requires` 不是“主题会读这个字段”，而是“用户在成品站上能明确看到这个设置生效”。只把变量接到 `accent-color`、`:focus-visible`、`::selection` 等几乎不可见的属性不算提供能力。`themeColorHue` 仅在主题的主色（链接 / 按钮 / 强调 / 主视觉）随色相明显变化时声明 `themeColor`；以黑白极简为身份的主题不得声明 `themeColorHue` / `themeColor`（Sphere 即如此，应用自动隐藏该项；`site.json` 旧值保留供切回其他主题）。检查器对声明 `themeColor` 的主题校验构建 CSS 中色相变量用于可见主色。

凡 `packageManager: "pnpm"`，`package.json` 必须写 `"packageManager": "pnpm@<ver>"`，否则 `pnpm/action-setup` 立即失败。`astro.config.*` 必须读 `site: process.env.SITE_URL || …` 与 `base: process.env.BASE_PATH || "/"`。

`options[]` 每项：`key`、`label`、`labelEn?`、`type`（`number` / `boolean` / `string` / `select` / `image`）、`default`、可选 `min/max/step/choices/group/hint/requires`。`type: "image"` 渲染为路径输入 + 上传 + 清除（上传文件名「标题/区块-日期」可读并去重）。工作台只渲染 `group` 为 `look` / `content` / `features` 且所需能力已提供的项（省略 `group` 默认 `look`）。

### 8.4 头部与安全基线

每张公开 HTML 页面（含 `/404`，不含旧路径跳转页）的 `<head>` 必须输出：

- 绝对 `canonical`（含 `BASE_PATH`）
- 单条 JSON-LD：文章页 `BlogPosting`，其余 `WebSite`；序列化后转义 `<`、`>`、`&`、`\u2028`、`\u2029`（四套内置主题与模板统一读 `_shared/head.ts`）
- `og:type/title/description/url/site_name/locale/image` 与 `twitter:card/title/description/image`；分享图优先级：文章 `cover` → 站点级 `site.json#shareImage` → 主题自带且真实存在的默认分享图；URL 按 `BASE_URL` 拼绝对地址
- 分页列表页在 `<head>` 输出 `rel="prev"` / `rel="next"`（有上一页 / 下一页时，地址带 `BASE_PATH` 与语言前缀）
- `theme-color`（建议明暗成对）
- 站长验证码（有值时）

安全：用户可控 URL 分两套白名单，均拒绝 `javascript:`、`data:`、`//`：

- 导航 / 联系链接（`social`、`project.link`、`menu[].href`）：`/`、`http://`、`https://`、`mailto:`
- 资源 / 图片（`identity.logo/favicon`、`post.cover`、`project.cover`、`profile.avatar`）：`/`、`http://`、`https://`（拒绝 `mailto:`）

所有 `target="_blank"` 带 `rel="noopener noreferrer"`；每页 `<h1>` 恰好 1 个。

### 8.5 i18n、多语言外壳与图片

- 至少完整覆盖 `zh_CN` 与 `en`：导航、首页、列表、分页、归档、标签、搜索、关于回退、页脚、日期、空状态、404、`aria-label`。
- **多语言外壳是硬要求**：`.site.json#languages` 声明的每种语言都要构建一套外壳；默认语言在根路径 `/`，其余在 `/<code>/`（如 `/en/posts/x/`）。内容只有一份，不翻译正文。
- 默认语言页面在首屏前选语言：`localStorage["colophon-lang"]`（手动选择优先）→ `navigator.languages` 精确匹配 → 主语言回退 → 默认语言；非默认语言页面不跳转。切换语言只改 URL 前缀，**不得重复拼接 base**（`/repo/en/repo/...` 是 bug）。
- 页脚语言切换器列出全部声明语言、当前语言弱化或不可点、切换时写入 `colophon-lang`；链接必须带站点根 base（如 `/repo/zh_TW/about/`）。每个页面输出全部语言的 `<link rel="alternate" hreflang>`。
- 404 页面**不做**语言重定向（任意不存在的路径不能再被加前缀，否则无限循环）。
- 构建必须同时支持根路径与子路径（`BASE_PATH=/` 与 `/repo/`）；只有用户写的根相对内容链接（`/uploads/...`、`/posts/...`）才补语言前缀，已经带站点根 base 的链接原样保留。
- 切换 `lang` 只改外壳，不改用户正文。
- `<html lang>` 把 `_` 转成 `-`；`og:locale` 把 `en` 映射为 `en_US`。
- 正文与头像 / 封面等非首屏 `<img>` 带 `loading="lazy"` 与 `decoding="async"`。
- `public/` 下的本地图片构建时读取真实宽高并输出 `width` / `height`（`decodeURIComponent` 处理中文 / 空格，`realpath` 校验不越界）；远程或读不到尺寸的只加 lazy，**不得**伪造固定宽高。
- **禁止**构建期改写用户 Markdown 的图片 `src` 或转 WebP。
- 共享 `src/_colophon/` 与 `colophon-themes/_shared/` 逐字节一致（CI/检查器断言）。

### 8.6 通用 Markdown 与社交

- 所有主题必须通过 `_shared/markdown.ts` + `_shared/markdown.css` 渲染：Admonitions（`:::note/tip/important/warning/caution` 与 `> [!NOTE]`）、GitHub 卡片 `::github{repo="..."}`、Spoiler `:spoiler[...]`、`::video{src="..."}`（YouTube / Bilibili 响应式 16:9，`loading="lazy"`，无法识别降级链接卡片）。原始 `<iframe>` 继续兼容。工作台阅读预览渲染同一套通用子集；Expressive Code 的行号 / 折叠 / 语言徽标等视觉增强属于发布站主题自由。
- 代码块必须高亮并提供复制按钮（共享 `_shared/` 复制按钮脚本/样式，四套内置主题与模板一致）；KaTeX 受 `features.katex` 控制。
- 社交链接用 `_shared/social.ts` 统一识别与内联 SVG；`profile.social` 非空时首页 / 关于 / 页脚至少一处可见；微信条目不生成 `<a>`，显示图标 + 微信号纯文本（`validate` 不要求微信条目是 http(s)）；未知平台回退通用链接图标。
- 内容入口：Fuwari 侧栏在 Categories 原位置提供「内容」卡片（文章 N / 作品 N / 小笺 N，链到 `/archive/#posts`、`/archive/#projects` 与 `/notes/`），Cactus / Sphere / template 在页脚提供等价入口与 SSR 计数（`data-count="posts|projects|notes"`）；Tags 卡片保持独立。

### 8.7 允许的差异

配色、字体、字号、间距、圆角、卡片形态、明暗细节、首页排布、搜索交互形态、阅读时间 / 目录 / 置顶 / 上下篇 / 作品详情 / 评论位、小笺热力图与时间线的配色细节（不换热力图 / 点击跳转 / 聚合 / 排序行为与标记契约）。

**不允许**差异：路径、必需路由、设置项行为、头部标签、语言覆盖、多语言外壳构建与语言切换。

### 8.8 接入新主题

0. 主题共享实现由 `cd ../colophon-themes && pnpm sync:kit` 同步；契约检查 `pnpm check:theme <id>`（含根路径 `/` 与子路径 `/demo/` 构建、head / 多语言 / 通用 Markdown / 社交 / 归档时间线 / 选项可见效果）；最小合规主题是 `colophon-themes/themes/template`（独立模板仓 `colophon-theme-template`；它是开发模板与 CI/检查器样例，**不在应用面向用户的 `themes.json` 列表里**，不要当作用户可选主题重新登记）。
1. 在 `colophon-themes/themes/<id>/` 放入主题源码，补齐 §8.1–§8.7 与 starter 内容（`posts/hello-world.md`、`projects/sample-project.md`、`notes/*.md`、`spec/about.md`、`data/profile.json`、`data/site.json`）
2. 分别以根路径与子路径构建（`SITE_URL=… BASE_PATH=/` 与 `/demo/`），跑 `astro check`；确认必需路由（含 `/notes/` 热力图与点击跳转、无小笺空状态）存在、`h1=1`、无 `localhost` / 上游占位文案；无 `/notes/tag/` 页面；每种声明语言都有产物，切换语言不重复 base，404 无语言重定向
3. 在 `colophon-themes/themes.json` 加一条（`id` / `name` / `description` / `demo` / `dir` / `thumb`），推送 `main`
4. 在 `https://colophonapp.pages.dev/app/` 用该主题新建测试站并发布一次，逐条 `curl` 验收 `/`、`/posts/hello-world/`、`/about/`、`/archive/`、`/tags/`、`/projects/`、`/notes/`、`/404`、`/rss.xml`、`/robots.txt`、`/sitemap-index.xml` 与 `og:image`；确认热力图日期格可点击跳转、无标签页

---

## 9. 落地页与截图

- 根地址 `/` 是静态落地页（不加载 React）；应用在 `/app/`，hash 路由不变。
- OAuth 回调仍是 `https://colophonapp.pages.dev/`。落地页 `<head>` 里的内联脚本把 `?code=` / `?error=` 转发到 `/app/`，把旧书签 `/#/posts` 转到 `/app/#/posts`，并在首屏前定好语言与明暗。**不要把它挪到 body 末尾**，否则会闪。
- 登录按钮指向 `/app/?signin=1`；不要改成直接连 GitHub，那会动 OAuth 配置。
- 双语文案：每段两个节点 `data-l="zh"` / `data-l="en"`，CSS 按 `<html data-lang>` 只显示一个。缺一个就是空白。`<title>` 与 description 在页面底部 `META` 表里，改文案要一起改。默认跟浏览器，手动切换写 `localStorage["colophon.locale"]`，与 app 共用。
- 明暗：默认跟随系统，顶栏可切；色值写在 `:root` 与 `html[data-theme="dark"]`，**新增区块两边都要写值**。手动选择写 `localStorage["colophon.mode"]`。主色只有浅色深绿 `#2f6b57` 与深色薄荷 `#a1ffcb`，**不加第三个主色，不用紫色**。`prefers-reduced-motion` 下所有动效静止。
- 主题预览图只有一张，是主题自己的默认样子；抓图前 `localStorage.clear()`，文件名 `theme-<id>.png`，位于 `web/public/landing/` 并必须被落地页实际引用。Atelier 重设计后的落地页用 inline HTML 示意界面，不再维护旧的 `studio-*`/`editor-*` 成对产品截图；新增截图规则以落地页现状与 `docs/design-atelier.md` 为准。
- 截图里不能出现 token、真名、别人的仓库；正文用示例文章。
- 版式：1440×900 下一屏一段；左右沿 1200px 版心；按钮 / 链接高度 ≥44px；hover 抬起 1–2px，图片放大 1.02；不做滚动动画、视差、自动轮播。
- 改完必须跑：

```bash
cd web && pnpm build
node ~/.agents/skills/design-taste-frontend/scripts/copy-lint.mjs dist/index.html --kind software
node ~/.agents/skills/design-taste-frontend/assets/layout/check.mjs --url dist/index.html --profile .taste/chrome --sizes 1440x900
npx wrangler pages deploy dist --project-name colophonapp
```

`copy-lint` 必须 0 FAIL。`check.mjs` 不读 waivers，会原样打印已知偏差（`edge-left` 是 1200px 居中双栏的右栏起点；`sparse` 是三步区刻意留白）；已判定误报写在 `web/.taste-skill/waivers.json`，每条要有理由，上限 5 条。手工再看 1440/768/390 × 明暗，切明暗不位移，切语言无空白。

---

## 10. AI 策略

**不自建 AI。** 没有 API key、模型选择、聊天框、token 账单。AI 由用户自带的 agent（Claude Code / Cursor / ChatGPT / 自己的脚本）提供，我们只给契约与 MCP。

三层供给：

1. 每个用户仓库里的 `AGENTS.md`：内容在哪、frontmatter 有哪些字段、怎么发布、常见错误怎么修。**这一层就是 80% 的价值。**
2. `.site.json`：机器可读的站点清单。
3. `colophon-mcp`（0.5）：薄适配层，stdio。

MCP（工作区 `mcp/`，包名 `@colophon/mcp`）当前工具面（0.5.3）：`list_templates`、`create_site`、`get_site`、`preview_changes`、`upsert_post`、`upsert_project`、`upsert_note`、`upload_image`、`delete_content`、`update_profile`、`update_options`、`set_theme`、`validate`、`publish`、`get_status`、`discard_changes`。**不暴露原始文件路径**；价值在校验与反馈，不在写文件。历史回退不开放 MCP。

- 内容修改（`upsert_post` / `upsert_project` / `upsert_note` / `upload_image` / `delete_content` / `update_profile` / `update_options`）只暂存在当前 MCP 会话内存，不直接写 GitHub；`preview_changes` 只读返回字段前后值、将写入的完整文本内容与图片的文件名 / 计划 `/uploads/...` 站内路径 / 字节数 / SHA-256（不返回 base64），不写 GitHub。图片字节最终随 `publish(confirm=true)` 与其它改动同一次提交；删除未发布的暂存新建只撤销草稿，不生成远端删除。同一 MCP server 内这些调用与 validate / publish / discard / get_site / get_status 串行执行，避免并发 `await` 互相覆盖暂存或丢弃两个并发改动之一。`publish` 必须带 `confirm: true`，工具说明与 MCP instructions 要求先展示预览并取得用户明确确认；`create_site`（创建公开仓库）同样必须带 `confirm: true` 且先取得用户确认；`delete_content` 也必须 `confirm: true`（先用 `get_site` 展示目标并取得用户明确确认后才调用，再用 `preview_changes` 展示将删除的字段），实际删除只在 `publish(confirm=true)` 生效。AI 不替用户发布未经确认的内容。MCP instructions / 工具描述 / 错误 hint、登录错误与成功响应的 `next` / `message` 为英中双语，英文用户由 agent 用英文交互；核心校验 `message` 仍以中文为主，agent 用用户语言解释并保留 `code` / 字段 / `hint`。MCP SDK 在进入工具前的 schema 校验错误（如缺少必填 `confirm`）是协议级 `MCP error -32602`，不属于 Colophon 的受控错误对象，不包含 token 或文件路径。
- `site.json` 校验唯一实现：`validateOptions` / `prepareOptionsUpdate` / `validateSiteState` 共享站点设置白名单：`manifest.options[].key`、站点级键（`lang`、`shareImage`、`identity.{logo,favicon,footer}`、`menu[{label,href}]`、`features.robots`、`analytics.{id,showOnSite}`、`verification.{google,bing}`）与内置主题曾声明的隐藏选项键；任意层的未知键与 `key` / `token` / `secret` / `password` 等凭据字段一律报错，`validate()` 返回 `ok:false`、`publish` 拒绝提交。`update_options` 对普通对象深合并（identity 局部字段保留兄弟值，空字符串 / null 清空；数组整体替换），不丢已有字段。
- 文章 / 作品 frontmatter 与 `profile.json` 的未声明扩展字段（如 `draft`、`pinned`、`ogImage`、`repoUrl`、自定义键）由 core 解析到 `extra` 并在更新 contract 字段时按原值保留；MCP `upsert_post` / `upsert_project` / `update_profile` 必须透传 `extra`（仍只写内容目录与 `profile.json` / `site.json` / `AGENTS.md`）。小笺只接受 `date` 与 Markdown 正文，不支持 `tags` / 标题 / 摘要 / 描述 / 封面，MCP 收到这些字段应拒绝；主题未启用 notes 能力时 `upsert_note` 返回 `unsupported_capability`。
- MCP 图片与删除必须走 Core 受控入口：`upload_image` 只接受 `name` + base64（png / jpg / gif / webp / avif、二进制 ≤5MB、拒绝 SVG，文件名必须带合法扩展名，校验真实魔数，重名 `-2/-3`，不得读取任意本地路径或代抓远程 URL）；暂存与预览绝不回显 base64。`uploadTitleSlug` 把连续点号改为连字符，保证生成名不会含 `..` 且可发布。`commitAgentChanges` 仅允许 `public/uploads/<合法文件名>` 的 base64 图片并重新校验魔数/大小；删除只接受 `deleteAgentChange()` 生成并由模块内 WeakSet 凭证确认的受控标记（只有 posts / projects / 启用 notes 的 notes 合法路径），任意 `content:null`、伪造标记、AGENTS/profile/site.json/uploads/主题/工作流一律拒绝。历史回退仍只在浏览器工作台。
- `set_theme` 走 Core `applyThemeWithResult`（`applyTheme` 保留原返回签名）：必须 `theme` 来自 `list_templates` 且 `confirm:true`，工具说明/instructions 要求先展示目标主题、语言与能力、保留内容的承诺并取得用户明确确认；当前 MCP 会话有暂存时拒绝（只能先 publish 或 discard），以 fresh `getBranchHead` + `expectedParentSha` 提交，冲突保留远端与用户内容。切换保留 posts / projects / notes / profile / site.json / spec / uploads / 隐藏设置并更新受管 `AGENTS.md`，返回 commit SHA、父 SHA、文件数、前后主题及新主题元数据，之后用 `get_status`；不允许编辑主题源码/工作流/`.site.json`。浏览器未保存表单/小笺草稿在远端 HEAD 变化后发布须冲突，不得静默覆盖。
- `publish` 通过 core `commitAgentChanges` 一次提交，只允许内容目录、受控图片上传（`public/uploads`）、由 `deleteAgentChange()` 标记的合法内容删除、个人资料、`src/data/site.json` 与带标记的 `AGENTS.md`；不碰主题代码 / `.site.json` / 工作流；带 `expectedParentSha`，冲突返回 `commit_conflict` 并保留暂存（含图片字节），由用户决定重试或 `discard_changes`。`AGENTS.md` 必须是唯一、顺序正确的标记块且块内容与当前 manifest 的 `renderAgentsGuide` 完全一致（标记外人工内容可保留），伪造块被拒绝。
- 工具输出不返回仓库原始文件路径；校验问题转换为 `{scope, slug?, field?, code, message, hint?}`。错误只返回受控字段；不打印 token 或第三方原始响应。`get_site` 返回最近一次构建摘要 `lastRun`；暂存只显示给同一站点，其他站点只给 `pendingSite`，不把 A 站暂存混进 B 站响应。
- 认证复用同一个 OAuth App 的公开 Client ID 的 Device Flow（`node <server.mjs> login` 或 `colophon-mcp login`，仅 `public_repo`，不需要 client secret），token 存本地配置文件（目录 0700 / 文件 0600；`COLOPHON_MCP_AUTH_FILE` 可覆盖）；`GITHUB_TOKEN` 作为逃生舱且优先。token 不进仓库、不打印。
- `AGENTS.md` 由 core `renderAgentsGuide` 根据 manifest 生成，用 `<!-- colophon:agents-guide:start/end -->` 标记块维护；建站、换主题 / 更新主题文件、MCP 发布时自动补建或更新，保留标记外人工内容；标记不完整或重复时原样保留，不覆盖用户文件。
- 主接入方式是**自然语言 prompt**，不是让用户手改 MCP JSON：`core/src/agent-prompt.ts` 生成带站点地址的提示词（概览「AI 助手」复制）；agent 自行下载单文件服务器 `web/dist/mcp/colophon-mcp.mjs`（构建时由 `mcp/scripts/build-standalone.mjs` 生成，公开地址 `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs`，不新增后端）、添加 stdio server、引导 `login` 并先只读 `get_site`。prompt 不包含任何 token；全局/项目级配置由客户端 agent 自行处理，客户端不能自动接入时提示词要求如实回退，不假装连上。手动 JSON 配置只作兜底，放在 `mcp/README.md`。
- **MCP 服务端更新后同步本机 magpie 安装**：发布或修改 `mcp/` / 生产单文件 `colophon-mcp.mjs` 后，必须同步更新本机 magpie Library 注册的 `colophon` 指向的 `~/.config/colophon-mcp/server.mjs`（以 `magpie library mcp show colophon` 的路径为准），核对新文件 SHA-256 与生产构建一致、`--version`、`listTools()` 返回的工具数（0.5.3 为 16），并在 `magpie library sync` 后重启 / 重连 agent 的 MCP 子进程；只更新构建而不更新本地运行副本会让 agent 继续跑旧工具（例如 0.5.1 文件只有 10 个工具）。不改 magpie 注册路径，不触碰或打印 token / 凭据。

后续 MCP 能力排期以 [PLAN.md](./PLAN.md) §3.2 为准；其中**历史回退（`rollback` / `rollbackTo`）暂不开放 MCP**，仍只在浏览器工作台。

不做"AI 一键生成整站"；不在应用内接模型 / API key。

---

## 11. 工作台运行、导航与发布资产约定

### 11.1 安全、数据完整性与发布可靠性

- URL 白名单唯一规则：资源仅 `/...`（拒绝 `//`、`/\`、反斜杠、控制字符）与合法 http(s)；导航/联系链接额外允许合法 `mailto:`。Core `core/src/url.ts` 与主题共享层执行同一规则。
- 所有 JSON 边界（`.site.json` / 主题 manifest / 选项）必须解析校验后抛 `CoreError` 的明确错误码，不允许 raw TypeError；`updateOptions` 显式空 identity/menu 删除旧值并按目标主题 `languages` 归一化 `lang`。
- 回退跨主题必须按 manifest `id` 拒绝并提示先切回主题；回退会删除当前小笺时 `removesNotes` 必须触发输入确认词。
- 上传拒绝 SVG；按扩展名校验 MIME/魔数与 5MB 二进制上限；上传失败冲突重试不得覆盖同名文件。GitHub 客户端不得向第三方 origin 发送 token。
- 换主题或「更新主题文件」前存在任何未发布小笺草稿一律阻止；发布轮询必须带总 deadline、连续失败容忍与告警，已成功提交不得误报发布失败。
- 每套主题的 `/notes/` 为地板能力（热力图 + 点击当天）；共享 `_shared` kit 同步字节一致。工作台与主题的无障碍、本地化规则继续按 §8–§9 与 Web Interface Guidelines 执行。

### 11.2 未保存确认、更新日志与反馈

- 站内离开确认（六个表单）必须用应用内弹窗「取消 / 放弃并离开 / 保存并离开」；只有用户确认才导航。`UnsavedGuardStore.isBlocking = dirty || pending || saving`；保存进行中阻止再次导航/重复保存，页面保存与「保存并离开」共享 in-flight promise；远端冲突选接受远端不得当作已保存离开。关闭/刷新标签页保留原生 `beforeunload`。
- `web/public/changelog.json` 是新版本记录的唯一来源（中英必填，倒序）；`APP_VERSION` 与最新版本同步。一次性 OAuth 标记只在 `handleCallback()` 后设置并在 ready/租约可用/无冲突后消费；首次登录/无新条目显示最新一条，无新条目文案说明；`lastLoginAt` 仅在成功展示时按 GitHub login 写入 `localStorage`，失败/取消/冲突/登录切换不写。关闭/刷新标签页不自动弹。
- 反馈只在登录后的工作台出现；页面内预览必须与实际 POST 的 issue title/body 一致（提交时重新采样上下文并固定 attempted issue；IME composing 时 Escape 不关闭弹窗）；公开上下文只含约定的最小字段，绝不包含 token、邮箱、草稿/正文/存储内容；直接 `POST /repos/GakkiLov3/colophon/issues`，不做标题去重/自动重试；无后端、无数据库、不自动创建关闭 issue。

### 11.3 历史导航、保存锁与焦点

- 保存并离开进行中，给 `.app` 除 `.conflict-backdrop` 外的直接子元素加 `inert`，完成后移除；`.guard-saving` 用 `role=status` 并接管焦点，冲突解决弹窗保持可操作。
- 未保存守卫的浏览器前进/后退优先用 Navigation API `currentEntry.index`（同时写入 `history.state.__colophonGuardIndex`）；被拦截的遍历用 `history.go` 恢复原条目，确认后沿原 delta 前进/后退，不用 `replaceState` 改写历史条目来恢复 URL。旧浏览器没有 Navigation API 且条目缺 state 时退回原地恢复原 URL/索引，绝不连续 `history.back()` 把用户带出应用。任何 `replaceState` 必须保留当前 `history.state`。保存失败/冲突后焦点回到保存前触发元素或 `#main-content`，冲突弹窗打开期间不抢焦点。

### 11.4 多语言资源、字体与仓库卫生

- 主题的可见/可访问文案按构建语言本地化（含 iframe `title`、GFM 任务复选框 `aria-label`）；窄屏小笺热力图初始 `scrollLeft` 对齐最近日期；KaTeX 与 Fontsource 只打包 woff2；多语言 `_astro` 按归一化后内容 SHA-256 去重到站点根并重写引用（含跨 hash 文件名），同时把 Vite 运行时资源拼接 helper 的语言 base 改回站点根 base（不碰 `url-utils` 等页面链接 helper）；由主题 checker 断言并由 `sync:kit` 同步共享层。
- 历史快照仓（`colophon-fuwari`、`colophon-demo-legacy`、`colophon-theme-fuwari-legacy`）保持归档并关闭 Pages，不再作为官方演示链接；活跃演示仓 `colophon-demo`（Fuwari）、`colophon-cactus`、`colophon-sphere` 等随主题更新。旧本地分支仅在确认是 `main` 祖先（或已备份）后删除；未跟踪设计资料移出仓库前先备份。

---

## 12. 一句话记住

> 引擎是别人的，构建是 GitHub 干的，托管是 Pages 给的。
> AI 是用户自己带的，我们只给一份契约和一个 MCP。
> **我们只做那 20 步里最劝退的部分，以及模板的审美。**

如果这个项目写了超过 5000 行代码，说明方向错了。
