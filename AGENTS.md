# Colophon — 工程规范

> 只写**必须遵守的约束**和**已经定下、不要重开的决定**。
> 同一件事只写一处：约束在本文，计划在 [PLAN.md](./PLAN.md)，踩坑在 [LESSONS.md](./LESSONS.md)，主题契约细节在 [colophon-themes/THEMES.md](https://github.com/GakkiLov3/colophon-themes/blob/main/THEMES.md)。不要往本文加临时状态、交付证据、`/tmp` 路径或内部 ID。

## 0. 先读哪一节

| 你要做的事 | 读 |
|---|---|
| 改应用 / core / 发布链路 | §1–§7 |
| 改主题、接新主题 | §8 + `colophon-themes/THEMES.md` |
| 改落地页、截图、明暗、双语 | §9 |
| 接 AI / MCP | §10 |
| 改工作台导航、安全、反馈、发布资产 | §11 |
| 更新自家站点、做新功能验收 | §5.1 |
| 排期、发版 | [PLAN.md](./PLAN.md) |

定位与称呼：Colophon 是**给所有人的个人网站发布平台**；活跃文档与面向用户的文案使用中性称呼（用户 / 你），不把受众写死为某类身份、职业或机构。

## 1. 产品是什么

Colophon 让任何人用自己的 GitHub 账号登录、选主题、写内容、点发布，得到可公开访问的个人网站；内容以 Markdown 存在用户自己的仓库里，可随时整包带走。

- 给谁：想拥有个人网站但不想碰命令行与构建配置的人；有 GitHub 账号即可，不要求编程或特定身份
- 设备：桌面浏览器（macOS / Windows），不做手机端
- 内容：个人介绍、作品集、文章 / 随笔、小笺，自由组织，不规定栏目
- 生命周期：长期使用；换工作、换工具、换主题或停止使用后内容仍可迁移
- 主题维护者：可能只有零散时间，靠 AI 写代码，能改主题但不愿从零设计

最重要的一句需求：**任何想在网上介绍自己的人，都能有一个可以发给别人看、真正属于自己的网站。** 它不是静态站生成器、博客平台或 CMS；它把“有 GitHub 账号”到“网站上线”的 20 步压成 3 次点击。

## 2. 已锁定的决定

| 层 | 决定 |
|---|---|
| 名字 | Colophon：一本书最后一页的署名，正是个人网站「关于」页的本质 |
| 内容 | Markdown + frontmatter，用户仓库里的内容可整包迁走 |
| 生成器 | Astro（fork 现成主题，统一内容目录；不自己写生成器） |
| 主题清单 | 每套主题自带 `.site.json`；加新主题时应用一行代码都不用改 |
| 外壳 | 浏览器 + PWA；不做需要签名 / 公证的桌面 App |
| 托管 / 登录 | GitHub Actions → Pages；GitHub OAuth App + 一个 serverless 回调（不用 PAT） |
| 入口 | 根地址 `/` 是静态落地页，工作台在 `/app/` |
| 组织内容 | 只用标签，不做分类；小笺不支持标签 |
| 统计 | 用户自接 GoatCounter；不代持数据，只给脚本和指引 |
| 预览 | 演示站秒开 / 正文预览 / 发布后看真站；不自研浏览器内渲染器 |
| AI | 不自建：没有 API key、模型选择或聊天框；走 MCP + 用户自带的 agent |
| 优先级 | 好看 > 速度；不为了少等一会儿牺牲成品站 |
| 演示站 | `colophon-demo`（Fuwari，也是真实发布验收站）、`colophon-fuwari`（Fuwari 独立演示站）、`colophon-firefly`（Firefly）、`colophon-gyoza`（Gyoza）、`colophon-whono`（Whono）、`colophon-constructa`（Constructa）、`colophon-starfolio`（Starfolio）、`colophon-misthaven`（Misthaven）、`colophon-zaggonaut`（Zaggonaut）、`colophon-multiterm`（Multiterm）、`colophon-cactus`、`colophon-sphere`、`colophon-theme-template`（模板）；十二套主题演示站是同一人物「林小满 / 半满」的完全一致内容，仅主题不同；历史上游快照仓已归档，不再作为官方链接 |

已否决、不要再提：Gridea / Gridea Pro、Jekyll + 浏览器 Liquid 预览、自研渲染器、WebContainer、表单式建站、微信小程序、自建构建服务器、多租户托管。

## 3. 架构与铁律

```text
浏览器（工作台）──┐
                  ├──► core/  纯 TS：内容、校验、单次提交、构建状态、站点设置
用户 agent / MCP ─┘        │
                           ▼ GitHub REST API
                 用户仓库（用户自己拥有）
                 ├── src/content/{posts,projects,notes}/*.md
                 ├── src/content/spec/about.md
                 ├── public/uploads/**、src/data/{profile,site}.json
                 ├── .site.json、AGENTS.md
                 └── .github/workflows/deploy.yml
                           │ Actions：装依赖 → astro build → 部署 Pages
                           ▼
                 https://<username>.github.io
```

- `core/` 不 import DOM、React、环境变量；浏览器和 Node 都能跑。新能力先写进 core，工作台与 MCP 共用同一套校验与写入口。
- `web/` 只做“取数据 → 渲染 → 调 core”，不直接写 GitHub API。
- 服务端只有一个 Pages Function：OAuth token 交换；无数据库、无会话、不存 token、**不存任何用户的访客数据**。
- 回退是新增一次 commit，只碰内容区（posts / projects / profile / site.json），不 `reset --hard`、不 force push、不改写历史；跨主题回退必须先切回那套主题。
- 主题会被**复制**进用户仓库，不是引用；老站点靠「更新主题文件」升级。
- 统计读取从用户浏览器直连 GoatCounter，**绝不加服务端代理**；只读 key 只进 `sessionStorage`。
- 一次发布：`Change[] → ref/tree → blobs → tree(base_tree) → commit → PATCH ref → Actions（install → build → deploy-pages）→ 按 commit sha 找 run → 轮询 jobs → 三段进度（准备 / 渲染 / 上线）`。
- OAuth scope 只有 `public_repo`；模板走“从骨架仓生成”，不需要 `workflow` scope。

## 4. 明确不做

- 组织管理后台、评分与进度系统；表单式建模（每套模板配一份表单）
- 自定义域名向导、自研静态站生成器
- 构建时转 WebP / 构建后改写用户 Markdown 里的图片地址（要省流量就在上传时转）
- 自建评论、自建统计 / 分析；应用内 LLM / API key / 模型选择 / 聊天框
- 替用户写内容并直接发布（AI 生成内容必须用户看过、自己确认发布）
- 微信小程序、多租户托管、移动端适配、CSP（会牵动 GitHub 头像等外链，等有真实需求再说）

## 5. 工作约定

- 环境：macOS，Node 24 / pnpm 11，`gh` 已登录；仓库用 pnpm，不换包管理器。
- 网络：中国大陆；失败回退顺序：直连 → `http://127.0.0.1:7897` 代理 → 国内镜像；同一处失败两次就停下来问。
- 语言：文档与注释中文；代码标识符与 commit message 英文。提交小步走，一条 commit 一件事。
- 安全：没有确认，不删改用户数据、不强制推送、不重写历史、不 `git clean -fd`。
- 密钥：token / secret 不进仓库；`site.json` 可放 GoatCounter 公开 code，绝不能放只读 API key。
- 验收：本地测试 / 构建通过不算完；主题或发布链路改动必须在真站验一遍（见 PLAN §6）。
- **版本发布同步 GitHub Release / tag**：每次发布新版本（含 0.x / 1.0），在最终提交推送且 `docs/acceptance-<version>.md`、`PLAN.md`、版本号与 changelog 更新后，必须同步创建或更新对应 tag 与 GitHub Release（如 `v0.6.0`）；Release 标题与正文至少包含中文 / 英文摘要、验收文档链接与已知边界，tag 必须指向最终已验证提交；发版后用 `gh release view <tag>` 与 `git ls-remote --tags` 核对目标提交与链接。历史版本不补改已发布 tag，后续版本必须同步更新。

### 5.1 Colophon 自有站点更新与双渠道验收（2026-12-18 起）

- **自家站点必须渠道化更新**：Colophon 自有演示站、示例站、主题演示站、官方博客的内容 / 资料 / 设置更新（文章、作品、小笺、资料、菜单、页脚、站点设置、主题选项等），每次从当前可达的真实渠道随机或轮换选一个：① 真实生产浏览器（本机 `ego-browser` 或 CUA Driver 操作已部署工作台 / 站点）；② Colophon MCP（通过已接入的工具暂存、校验、确认后发布）。禁止长期只用同一渠道，禁止直接改仓库文件或手写内容 commit 绕过。主题源码、依赖同步、CI、README 等工程提交不在此列。每次更新记录日期、站点、改动、渠道与证据，同时作为日常真实 dogfood。
  - 渠道边界：MCP 当前覆盖文章、作品、小笺、资料、站点设置、建站、上传图片、删除内容与切换主题；历史回退目前只有浏览器入口，按浏览器渠道执行并注明。纯 MCP 语义的确认门禁等仍需在浏览器侧核对结果站点 / 工作台可见状态。
- **新功能与验收必须双渠道**：任何新功能的标准验收和测试必须同时覆盖真实生产浏览器（Ego Browser / CUA Driver）与 Colophon MCP，并在排期 / 验收文档分别写出步骤与证据；只有本地测试或构建通过不算完成。缺某渠道入口 / 工具时先把补入口写进计划。只有以下两类显式单渠道语义例外可豁免对应渠道，且必须写明理由并做替代验证：
  1. **纯浏览器呈现**（如剪贴板失败弹窗、窄屏布局）：浏览器实测该呈现；MCP 侧验证绑定的契约（如提示词文本 / 版本）并记录“无对应 MCP 协议变化”。
  2. **纯 MCP 协议语义**（如 `confirm: true`、工具 schema、会话暂存 / 冲突）：MCP 侧做真实正向与负向测试；浏览器侧核对结果页面 / 工作台入口 / 版本并记录“无对应浏览器操作”。
  两渠道证据分别记入 `docs/acceptance-*.md`。

## 6. 已接受的代价

发布要 90–120 秒（装依赖 + build + 部署）；编辑时看不到主题皮肤，只看到正文排版；每接一套主题要做一次统一内容目录的改造；Pages 有约 10 分钟 CDN 缓存；删掉的内容仍在 git 历史里（提醒用户不要公开手机号、住址等）；免费 Pages 要求仓库公开，建站时强制公开并解释一句。

## 7. 本地开发与验收命令

```bash
pnpm install
pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build
pnpm --filter @colophon/web typecheck && pnpm --filter @colophon/web test && pnpm --filter @colophon/web build
pnpm --filter @colophon/core exec tsc --noEmit --noUnusedLocals --noUnusedParameters   # 严格 unused 可按包运行
(cd core && pnpm smoke)             # 真实 GitHub 冒烟（只读）；--publish 会真实提交
(cd web && npx wrangler pages dev dist --compatibility-date 2026-01-01)
(cd ../colophon-themes && pnpm sync:kit:check && pnpm check:theme all)
```

OAuth 的 `GITHUB_CLIENT_SECRET` 配在 Cloudflare Pages 项目里，本地写在 `web/.dev.vars`（已 gitignore）；`GITHUB_CLIENT_ID` 是公开的，写在 `web/src/lib/session.ts`。通用验收清单在 PLAN §6。

## 8. 主题契约

> 换主题只换外观，不换内容、不丢外链、不丢设置。完整字段、starter、checker 清单与接入步骤以 `colophon-themes/THEMES.md` 和 `CONTRIBUTING*.md` 为准；每套主题必须通过 `pnpm sync:kit:check` 与 `pnpm check:theme <id>`（含根路径 `/` 与子路径 `/demo/` 构建）。

- **内容位置（不可变）**：`src/content/posts/<slug>.md`（`title`、`published`、`description`、`tags`、`cover`，仅扁平文件）、`src/content/projects/<slug>.md`（`title`、`cover`、`link`、`description`、`order`，可选 `start` / `end`，`YYYY-MM` / `end: present`；不要求 `published` / `tags` / `repoUrl`；正文为 Markdown，文字与多图可在 `/projects/<slug>/` 详情页自由穿插，与文章内容能力对齐）、`src/content/notes/<slug>.md`（只有 `date: YYYY-MM-DD` 与 Markdown 正文；无标题 / 摘要 / 描述 / 封面 / `tags`；排序 date 倒序、同日 slug 倒序）、`src/content/spec/about.md`（允许空 frontmatter；缺失回退 `profile.bio || profile.tagline`；译文 `src/content/spec/about.<locale>.md`，frontmatter `lang: <locale>`、`translationOf: about`，主题用 `findLocalizedEntry(await getCollection("spec"), "about", buildLang)` 选择，无译文回退 `about.md`）、`src/data/profile.json`（首页 / 关于回退 / 页脚 / RSS / JSON-LD 都读它，禁止写死上游姓名）、`src/data/site.json`。schema 接受空字符串、未加引号的 `YYYY-MM-DD`、`tags` trim 去空；扩展字段可选且有默认值，warning 输入不能拒绝构建。
- **换主题保护**：`applyTheme` 只补缺省、保留用户已有值（含 `false` / `0` / `""` / 数组），保护 `site.json`、`src/content/spec/*` 与已发布小笺，不删用户内容；存在任何未发布小笺草稿时，换主题 / 更新主题文件先拦截并提示先发布或放弃。
- **必需路由（12 条 + 404）**：`/`、`/posts/<slug>/`、`/projects/`（按 `order` 升序 SSR 输出真实作品与本地化 `start`/`end` 时段，卡片标题链接到详情）、`/projects/<slug>/`（作品详情页）、`/about/`、`/archive/`（文章 + 作品双时间线，`data-timeline="posts"` / `"projects"`，锚点 `#posts` / `#projects`；作品按 `start` 倒序、无日期按 `order` 末尾）、`/tags/`（仅文章标签，安全单段 slug，规范化合并）、`/notes/`、`/404`、`/rss.xml`、`/robots.txt`、`/sitemap-index.xml`；旧路径保留带 `BASE_URL` 的静态 `noindex` 重定向页。
- **小笺 `/notes/` 是所有主题的地板（0.4 起，模板同要求）**：`capabilities.provides` 含 `notes`、`content.notes` 必填、`routes` 含 `/notes/`；SSR 输出最近 365 天 GitHub / flomo 风格热力图（`data-notes-heatmap`，53×7，365 个 `data-notes-heatmap-cell`，本地化月份标签，0–4 级图例，有内容的日期格带 `data-notes-day` / `data-note-count` / `data-note-level` 与 `href="#note-YYYY-MM-DD"`）和月→日时间线（`data-note-month-group` / `data-note-day`、当天 `id="note-YYYY-MM-DD"`），点击有内容的日期跳到当天；套用主题主色 / accent（Sphere 单色）；空目录 / 空小笺必须构建成功并显示本地化空状态，不注入 starter 小笺，不删已有内容；无 `/notes/tag/`、无标签 UI；小笺不进 `/archive/`、`/rss.xml`、`/tags/` 与共享搜索索引（`/notes/` 页面也不得输出搜索索引或主搜索结果）；旧 Pagefind 容器不再是地板依赖；日期矩阵 / 分级 / 排序 / URL 由 `_shared/notes.ts` 统一，样式来自 `_shared/notes.css`；正文 H1 降为 H2。应用按“provides 含 notes 且 content.notes 非空”决定显示入口，只是为了旧站安全降级，不是允许新主题缺失。
- **作品详情 `/projects/<slug>/` 是所有主题与模板的地板能力（与文章内容能力对齐）**：`capabilities.provides` 含 `projects.detail`，`src/pages/projects/[...slug].astro` 存在；`/projects/` 列表卡片标题链到详情；详情页用共享 Markdown 渲染完整正文（多段文字、穿插多图、`##` 及以下标题、列表、代码、Admonitions、GitHub 卡片、Spoiler、`::video`、KaTeX），展示题图 / 描述 / 本地化时段 / 安全外链（`target="_blank"` + `rel="noopener noreferrer"`）并有返回列表链接；正文图片 `loading="lazy"` + `decoding="async"`、本地 `public/` 图片读真实宽高；所有声明语言与根 / 子路径壳都输出完整 head（canonical / hreflang / 语言切换 / 单条 `WebSite` JSON-LD / 分享图 / `theme-color`）且 `h1=1`。题图突出程度、标题层级、卡片排版等呈现可因主题而异，内容展示能力不允许缩水；checker 注入含图片 / 标题 / 公式 / Admonition / Spoiler / 代码 / 外链的作品 fixture 逐项强制检查。
- **页脚 Colophon 署名是地板能力**：每页（含 `/404`、小笺与作品详情）页脚必须输出共享 `_shared/ColophonCredit.astro` 的 `data-colophon-credit` 容器：`Powered by Colophon`，`Colophon` 链接到 `https://colophonapp.pages.dev/` 且带 `target="_blank"` + `rel="noopener noreferrer"`；替换上游 `Powered by Astro & Fuwari` 等旧署名，不保留第二条署名；checker 在所有构建页面（含空状态与 404）断言。
- **站内搜索 / 分享 / GitHub 卡片（0.6.1 共享地板）**：所有主题与模板 `.site.json#capabilities.provides` 必须声明 `search`、`share`、`github.cards`，共享文件经 `pnpm sync:kit` 同步：
  - 搜索：`_shared/search.ts` 提供 `buildSearchRecords(entries, kind, base, maxBodyChars)`、`searchLabels(lang)`、`safeSearchJson`，只索引 posts + projects，按当前语言取译文并回退主语言，不含 notes / 草稿 / 重复译文；`_shared/Search.astro` + `search-client.ts` 提供共享搜索 UI / 内嵌索引（最多 12 条结果、清空 / Escape / 外部点击 / ARIA 本地化）。主题可决定入口位置与视觉皮肤，但不得绕过共享记录与交互契约；Fuwari / Cactus / Sphere / Firefly 的顶栏搜索与 Gyoza 的顶栏 `/search/` 入口、Whono 的侧栏搜索框与模板入口均指向共享实现。
  - 分享：`_shared/Share.astro` + `share.ts` + `share-client.ts` + 内置 MIT `qrcode.js` 为文章详情与作品详情提供复制当前语言绝对 canonical URL（成功 / 失败反馈）、本地生成的 SVG 二维码（绝不调用第三方二维码服务）与可选 `navigator.share`；弹层键盘可达、语言本地化，小笺不提供。
  - GitHub 卡片：`_shared/github-cards.mjs` 扫描内容里的 `::github{repo=...}`（最多 50 个、4 并发；单次超时默认 2000ms / `COLOPHON_GITHUB_CARDS_TIMEOUT_MS`，整体预算默认 4000ms / `COLOPHON_GITHUB_CARDS_TOTAL_TIMEOUT_MS`；可选 `GITHUB_TOKEN`；缓存 `node_modules/.cache/colophon-github-cards.json`），在构建前由 `_shared/build-multilingual.mjs` 注入 `COLOPHON_GITHUB_CARDS`；命中时静态渲染 `data-github-source="build"` 且不发起运行时 API 请求，失败 / 超时 / 限流保留旧缓存或降级 `data-github-source="runtime"` 的既有浏览器卡片，**失败不阻断构建且总等待有上限（默认 4 秒）**；checker 注入确定性 fixture 验证静态渲染、运行时降级与各语言本地化文案，不断言真实联网。
- **Firefly（0.6.1，新主题 id `firefly`，功能旗舰）**：Fuwari **保留**为轻量经典款，两者并行，不原地替换 `fuwari`；Firefly 源自 CuteLeaf/Firefly 6.17.0（MIT，Astro 7 / Svelte 5 / pnpm / Node 22，要求 ≥22.23.4），适配 Colophon 内容模型：作品 `link` 为字符串、`order` 升序、`start/end` 时段，封面映射 `cover`；保留 Banner 壁纸 / 侧栏 Profile / 站点统计 / 日历 / 标签 / 目录、字数统计与阅读时间、项目列表搜索筛选、明暗模式与更丰富阅读设置；新增完整 `/notes/` 热力图时间线、`/posts/`、`/projects/` 详情、纯归档、逐条译文与 About 译文、内容卡片、页脚 Colophon 署名、共享 Markdown、共享搜索 / 分享 / GitHub 卡片；`languages` 为 `zh_CN` + `en`。适配时删除上游评论、留言板、友链、动态 / 说说、独立相册页、赞助、番剧 / 游戏 / 书单 / 影视追踪、Live2D / Spine、分类 / 系列、加密文章等页面与依赖；音乐播放器与 Meting / 第三方 API 代码已移除；构建不发起上游在线请求（GitHub / VNDB / 字体子集 / Pagefind / LQIP 脚本均已移除），仅走 `src/_colophon/build-multilingual.mjs` 与共享 GitHub 卡片 best-effort；starter 的 Banner 标题 / 副标题 / 社交链接来自 `profile.json` 而非上游默认文案。主题示例站 `colophon-firefly` 与 Fuwari 示例站 `colophon-fuwari` 并存，十二套示例站内容一致。
- **Gyoza（0.6.2，新主题 id `gyoza`，轻盈手作风）**：源自 lxchapu/astro-gyoza（MIT），经 Colophon 改造为 Astro 5 + Tailwind 3（pnpm / Node 22）；保留 Gyoza 的圆形头像首屏、渐变高亮、胶囊悬浮导航、文章卡片 / 年份描边归档、iconfont、三态明暗（`localStorage["gyoza.theme"]`：light / system / dark）与 Gyoza markdown 排版；删除上游评论（Waline）、友链、分类、赞助、随机壁纸及 React / Framer Motion / Jotai / Swup / Pagefind 运行时依赖（导航抽屉与主题切换为原生脚本，CSS 动效支持 `prefers-reduced-motion`）；固定 Colophon 内容模型、作品 Markdown 详情、`/search/` 共享搜索页、共享分享 / GitHub 卡片 / 小笺热力图 / 逐条译文 / About 译文 / 内容卡片 / `Powered by Colophon` 署名；选项 `themeColorHue`（默认 350，按构建语言生成可见主色）、`postsPerPage`、`features.rss`、`features.katex`；`languages` 为 `zh_CN` + `en`；`readingTime` 为额外能力（构建期按正文估算字数 / 分钟数）；示例站 `colophon-gyoza` 与其余十一站内容一致。
- **Whono（0.6.3，新主题 id `whono`，中文极简双栏写作）**：当前可选主题 11 套（Fuwari、Firefly、Gyoza、Whono、Constructa、Starfolio、Misthaven、Zaggonaut、Multiterm、Cactus、Sphere；模板不计入）。源自 cxro/astro-whono（MIT），以 Astro 5 + 原生 CSS 承载 Whono 视觉：衬线排印（Noto Serif SC / LXGW WenKai Lite，全部 woff2 子集）、斜体侧栏手记、圆点侧栏导航、奶油白 / 炭黑双色、移动顶部横向导航；三态外观 `localStorage["whono.theme-mode"]` 与详情页沉浸阅读模式（隐藏侧栏与页脚、加大正文；正文右下角浮动退出按钮，Escape 也可退出并归还焦点）；主题色 `themeColorHue`（默认 0，可见朱红 / 珊瑚主色）；`:::note` / `:::tip` / `:::warning` 走共享 Admonitions，Whono 额外保留 `:::info` 手写感注释、`:::details` / `:::spoiler`、`==高亮==`、图注与正文图库样式（原始 HTML，同一 rehype 管线补齐图片懒加载与真实宽高）；固定 Colophon 内容模型（`essay / bits / memo` 并入 `/posts/` 与 `/notes/`）、作品 Markdown 详情、共享搜索（侧栏搜索框 + `/search/`）/ 分享 / GitHub 卡片 / 小笺热力图 / 逐条译文 / 内容卡片 / `Powered by Colophon` 署名；移除上游本地 Admin Console、`/admin` 与 `/api/admin`、Svelte / CodeMirror / AWS S3 上传依赖、开发期脚本、bits 草稿生成器、`/checks` 路由与分类 / 标签筛选页；`languages` 为 `zh_CN` + `en`；额外能力 `readingTime`（文章详情构建期估算字数 / 分钟）与 `readingMode`（详情页沉浸阅读）；不声明字数 / 站点统计地板；示例站 `colophon-whono` 与其余十一站内容一致。
- **Constructa（0.6.4，新主题 id `constructa`，构成主义作品集）**：源自 MiraHikari/astro-constructivist（MIT），以 Astro 5 + 原生 CSS 重建（Astro 5 / pnpm / Node 22，不打包 woff/ttf）；保留构成主义版画气质：奶油纸 `#f2eadb` / 炭黑 `#121110`、超大展示字、朱红圆形与倾斜黑块几何、黑底 marquee、粗边卡片与偏移硬阴影、项目 case file、可打印样式；**0.6.10 起恢复六色板开屏动画**（原生 JS + CSS + WAAPI 复刻上游 `SiteLoader`，可跳过、`prefers-reduced-motion` / 打印 / 页面恢复 / 7s fail-open 释放、无 JS 时首屏直接展示正文，并移除页脚巨型装饰字）；`themeColorHue` 默认 10（朱红），可用 220 蓝 / 145 绿 / 330 粉 / 24 橙 / 65 荧光黄绿，明暗与可见主色都由色相驱动；`postsPerPage` / `features.rss` / `features.katex`；不声明阅读时间 / 字数统计 / 站点统计等额外能力；固定 Colophon 内容模型（上游 `cv.json` → `profile.json` / `projects/*.md` / `site.json` / 主题选项），`/projects/` 列表 + `/projects/<slug>/` 完整 Markdown 详情、本地化时段、安全外链；补 `/search/` 共享搜索页 + 顶栏 SearchBox + ⌘/Ctrl+K 聚焦（排除小笺 / 草稿）、文章 / 作品分享与本地二维码、GitHub 卡片 best-effort、`/notes/` 365 天热力图、纯归档、标签、逐条译文 / About 译文、双语外壳、内容卡片、`Powered by Colophon`；不保留独立相册页，上游 PosterStudio / PixelGlobe / 自定义光标 / 命令面板重型交互未移植；示例站 `colophon-constructa` 与其余十一站内容一致。
- **Starfolio（0.6.5，新主题 id `starfolio`，极简开发者作品集；0.6.10 按上游视觉重做）**：源自 webrating/starfolio（MIT），以 `themes/template` 共享层 + Astro 5 + 原生 CSS + 原生 JS 重建（不引入 React 岛 / Tailwind / shadcn 运行时依赖）；**对齐上游原站 <https://astro-portfolio-template.stackrater.io/> 的极简单栏外观**：居中阅读栏、本地打包 Outfit + Geist Mono 可变 woff2 字体（中文回退系统字体）、shadcn 风格 oklch 单色明暗配色、顶部淡点阵呼吸网格（减少动效静止）、`Hi, I'm … / 你好，我是…` + 圆头像 hero、About 简介、居中徽标 + 顶部贯穿线的 `My Projects / Check out my latest work` 标题、双列项目卡片（16:10 封面、右上黑色胶囊「查看详情 / 访问网站」、标题行 + ↗、本地化时段、简介、chips）、Latest writing 列表、Topics 标签、点阵 `Get in Touch / 保持联系` 联系卡片、页脚导航 / 间距化内容计数 / 语言 / RSS / 站点地图 / `Powered by Colophon`，以及底部毛玻璃悬浮 Dock（页面 + 搜索 + 社交 + 主题切换，tooltip，移动端收起次要入口并可横向滚动）；不输出巨型装饰字或旧海报式占位外观；`themeColorHue` 默认 262（紫罗兰）驱动强调色 / 活跃 Dock / hover / 聚焦环 / 选区 / 标签描边，明暗分别校准对比度；选项 `themeColorHue` / `postsPerPage` / `features.rss` / `features.katex`，不声明阅读时间 / 字数 / 站点统计；上游 `resume` 数据映射到 `profile.json` / `projects/*.md` / `site.json`；补 `/search/` 共享搜索页 + ⌘/Ctrl+K、文章 / 作品分享 + 本地二维码、GitHub 卡片 best-effort、`/notes/` 365 天热力图、纯归档、标签、逐条译文 / About 译文、双语壳、内容卡片；不保留独立简历弹窗与表单提交；示例站 `colophon-starfolio` 与其余十一站内容一致。
- **Misthaven（0.6.6，新主题 id `misthaven`，安静极简博客）**：源自 CnBarrier404/astro-theme-misthaven（MIT），以 `themes/template` 共享层 + Astro 5 + 原生 CSS 重建；保留雾面留白、窄栏居中阅读、衬线展示标题与斜体 tagline、柔雾径向渐变背景、圆角作品行卡与居中简洁页脚；`themeColorHue` 默认 210（雾气蓝），亮色主色表面用 `color-mix` 深色化、暗色亮色相 + 深墨；选项 `themeColorHue` / `postsPerPage` / `features.rss` / `features.katex`，不声明额外阅读 / 统计能力；上游分类映射为标签（不新增分类模型），归档纯时间线，删除 Artalk 评论及依赖；补作品列表 / Markdown 详情、本地化时段、`/search/` 共享搜索 + 顶栏 SearchBox、分享与本地二维码、GitHub 卡片 best-effort、`/notes/` 365 天热力图（映射 `--mh-*` 变量）、逐条译文 / About 译文 / 双语壳、内容卡片与 `Powered by Colophon`；示例站 `colophon-misthaven` 与其余十一站内容一致。
- **Zaggonaut（0.6.7，新主题 id `zaggonaut`，复古高对比个人站）**：源自 RATIU5/zaggonaut（MIT），以 `themes/template` 共享层 + Astro 5 + 原生 CSS 重建；保留复古黑白高对比、细横纹纸面、2px 粗描边 + 偏移硬阴影卡片、像素感等宽大标题、切角绿块 + 旋转描边几何、滚动反色 marquee、等宽粗体小标签与硬朗网格；明暗主题（`localStorage["colophon.theme"]` + 跟随系统）；`themeColorHue` 默认 152（祖母绿），亮色主色表面混合深色 + 浅墨、暗色亮色相 + 深墨，保留标志性对比度；选项 `themeColorHue` / `postsPerPage` / `features.rss` / `features.katex`，不声明额外阅读 / 统计能力；上游 `configuration.toml` 配置迁到 `src/data/site.json` / `.site.json`；作品 frontmatter 映射 Colophon `cover/link/start/end/order` 升序，归档纯时间线；补 `/search/` 共享搜索 + 顶栏 SearchBox + ⌘/Ctrl+K、文章 / 作品分享 + 本地二维码、GitHub 卡片 best-effort、`/notes/` 365 天热力图（`--notes-*` 映 `--zg-*`）、逐条译文 / About 译文 / 双语壳、内容卡片与 `Powered by Colophon`；无评论 / 友链 / 独立相册等排除模块；示例站 `colophon-zaggonaut` 与其余十一站内容一致。
- **Multiterm（0.6.8，新主题 id `multiterm`，终端等宽风格个人站）**：源自 multiterm（MIT），以 `themes/template` 共享层 + Astro 5 + 原生 CSS 重建；保留深色终端窗口 / 浅色纸面双主题（`localStorage["colophon.theme"]` + 跟随系统）、等宽终端字体栈、提示符品牌（`~$`）与窗口标题栏、命令行式导航、下划线链接、终端卡片与输出行、等宽项目 / journal 列表；`themeColorHue` 默认 142（终端绿），亮暗主色表面由色相驱动并保持可读对比度；选项 `themeColorHue` / `postsPerPage` / `features.rss` / `features.katex`，不声明额外阅读 / 统计能力；上游 frontmatter / 配置映射到 Colophon `cover/link/start/end/order` 升序与 `src/data/site.json`；归档纯双时间线；补 `/search/` 共享搜索 + 顶栏 SearchBox + ⌘/Ctrl+K、文章 / 作品分享 + 本地二维码、GitHub 卡片 best-effort、`/notes/` 365 天热力图（`--notes-*` 映 `--mt-*`，主题变量完整）、逐条译文 / About 译文 / 双语壳、内容卡片与 `Powered by Colophon`；无评论 / 友链 / 独立相册等排除模块；示例站 `colophon-multiterm` 与其余十一站内容一致。
- **主题能力目录（0.6.9）**：`colophon-themes/capabilities.json` 是唯一来源（key、双语名称与说明、`tier: floor|extra`）；地板 11 项（`archive`、`tags`、`search`、`share`、`github.cards`、`notes`、`projects.detail`、`katex`、`pagination`、`jsonld`、`shareImage`），额外能力 6 项（`themeColor`、`toc`、`readingTime`、`readingMode`、`wordCount`、`banner`）；已排除项不进目录。`themes.json` 每主题带 `role`/`roleEn` 与 `capabilities`（与 `.site.json#capabilities.provides` 一致），`scripts/check-theme.mjs` 校验；Core 暴露 `getThemeCapabilityCatalog` 与 `ThemeInfo.role/capabilities`，MCP `list_templates` 返回定位、能力与 `capabilityCatalog`；App Theme / Setup 页展示定位并可展开中英双语功能清单（原生 `<details>` 键盘可达）；**Landing 自 0.6.10 起主题卡只展示缩略图 / 名称 / 定位，移除冗长地板清单，改由独立「对比全部主题功能」按钮打开浮窗对比表**（横向 11 套主题列：固定表头含截图 / 名称 / 定位；纵向只对比 6 项额外能力：首列固定；支持横纵滚动、Escape / 遮罩 / 关闭按钮、焦点陷阱与归还、键盘可达、双语 / 明暗 / 390px 移动端；不再在主题卡展开功能清单，避免超长空行）；公共文档 `docs/theme-capabilities.md` 含 11 套主题总表、地板 vs 额外、新手四步、草稿本机优先与「更新主题文件」升级恢复说明。
- **`.site.json`**：必填 `id`、`build`（`packageManager` / `node` / `command` / `output` / `rewriteBase`）、`content`、`postFields`、`projectFields`、`languages`、`options`、`routes`（`{path,label,labelEn?}[]`，含 `/notes/`）、`capabilities`（`{catalog:1, provides:string[]}`，必含 `notes`、`projects.detail`、`katex`、`search`、`share`、`github.cards`）。`packageManager: "pnpm"` 时 `package.json` 必须写 `packageManager`；`astro.config.*` 必须读 `SITE_URL` 与 `BASE_PATH`。`options[]` 字段：`key`、`label`、`labelEn?`、`type`（`number`/`boolean`/`string`/`select`/`image`）、`default`、可选 `min/max/step/choices/group/hint/requires`；工作台只渲染 `group` 为 `look/content/features` 且 `requires` 能力已提供的项。站点级设置：`lang`、`shareImage`、`identity.{logo,favicon,footer}`、`menu[{label,href}]`、`features.robots`、`analytics.{id,showOnSite}`、`verification.{google,bing}`。能力必须对应成品站可见效果；黑白极简主题（如 Sphere）不得声明 `themeColorHue` / `themeColor`。
- **头部与安全**：每页（含 `/404`）绝对 `canonical`；单条 JSON-LD（文章 `BlogPosting`，其余 `WebSite`，转义 `< > & \u2028 \u2029`）；`og:*` 与 `twitter:*`，分享图优先级：文章 `cover` → `site.json#shareImage` → 主题默认分享图；分页 `rel="prev/next"`；`theme-color`；站长验证码。URL 白名单：导航 / 联系链接允许 `/`、`http(s)`、`mailto:`；资源 / 图片只允许 `/`、`http(s)`；均拒绝 `javascript:`、`data:`、`//`、反斜杠；所有 `target="_blank"` 带 `rel="noopener noreferrer"`；每页恰好 1 个 `<h1>`。
- **多语言外壳与图片**：至少完整覆盖 `zh_CN` 与 `en`（所有界面、日期、空状态、404、aria）；`.site.json#languages` 的每种语言都构建，默认语言在 `/`、其余在 `/<code>/`，内容只有一份；默认语言页首屏前按 `localStorage["colophon-lang"]` → `navigator.languages` → 主语言 → 默认语言选择，非默认页不跳转；切换语言只改前缀，不重复拼 base；页脚切换器与 `hreflang` 覆盖全部语言；404 不做语言重定向；`<html lang>` 下划线转 `-`，`og:locale` 把 `en` 映为 `en_US`。
- **逐条多语言（0.5.5 地板）**：主条目可选 `lang`；译文存同级 `<slug>.<locale>.md`（`translationOf`、`lang`、译文 `title`/`description`/正文；共享字段始终取主条目），主题统一用 `_shared/localized-content.ts#localizeEntries(entries, buildLang)`：译文不进列表 / 归档 / 标签 / 搜索 / RSS / sitemap / 路由，无译文回退主语言（UI 英文也显示主中文），正文主体标注内容 `lang`，所有主题 schema 接受可选 `lang`/`translationOf`，checker 注入主 + `en` 译文 / 回退 fixture 验证根路径与 `/demo/`。工作台编辑器支持主语言、添加语言复制富文本与媒体、删除译文与保存锁；Core / MCP 共用多文件 Change、冲突与删除逻辑。
- **纯归档、内容卡片与主题交互（0.5.6 地板，覆盖 0.5.4 归档筛选）**：归档就是归档——`/archive/` 仅保留文章 + 作品双时间线、`data-timeline="posts|projects"`、`#posts` / `#projects` 锚点与排序 / 时段，不提供客户端筛选、`?tag=` 过滤、清除入口或空态，所有主题与模板不得出现 `ArchiveFilter` / `archive-filter` / `data-archive-filter` / `data-tag-item`；标签只走 `/tags/<slug>/`（Fuwari 补齐标签详情页，`getTagUrl` 不得返回 `/archive/?tag=`）。所有主题与模板内容卡片 `[data-content-card]` 的「文章 / 作品 / 小笺」分别指向首页（Fuwari 即文章列表）、`/projects/`、`/notes/`（保留 base / 语言前缀与 SSR 计数），不再指向 `/archive/#posts|#projects`。Fuwari 顶栏首页项显示「文章 / Posts」（`.site.json#routes` 的 `/` 标签同步为 文章 / Posts），作品列表标题链接移植首页 `PostCard` 的箭头 hover 动画（初始隐藏 `opacity-0 -translate-x-1`，hover 时显现并平移到 `translate-x-0`），封面与标题都可进入 `/projects/<slug>/`，不恢复「阅读全文 / 了解更多 / Read more」CTA；Sphere / Cactus 顶栏与 `.site.json#routes` 顺序为 首页、文章、作品、小笺、归档、关于（`/tags/` 保留在路由清单末尾，不占顶栏）。
- **图片与共享层**：正文 / 头像 / 封面非首屏 `<img>` 带 `loading="lazy"` + `decoding="async"`；本地 `public/` 图片构建时读真实宽高（处理中文 / 空格并校验不越界），读不到不得伪造；禁止构建期改写用户 Markdown 图片 `src` 或转 WebP。共享 `src/_colophon/` 与 `colophon-themes/_shared/` 逐字节一致。
- **通用 Markdown / 社交**：所有主题通过 `_shared/markdown.ts` + `.css` 渲染 Admonitions、GitHub 卡片 `::github{repo=...}`、Spoiler、`::video{src=...}`（YouTube / Bilibili 16:9 懒加载，无法识别降级链接；原始 iframe 兼容）；代码块高亮并带共享复制按钮；KaTeX 默认开启并受 `features.katex` 控制；社交用 `_shared/social.ts` 统一图标（微信为图标 + 微信号纯文本，不生成 `<a>`；未知平台通用图标）；Fuwari 侧栏 / 其他主题页脚提供内容卡片与 SSR 计数（`data-content-card` / `data-count="posts|projects|notes"`），Tags 卡片独立。
- **允许的差异**：配色、字体、字号、间距、圆角、卡片形态、明暗细节、首页排布、搜索控件视觉皮肤（共享索引与交互契约不可变）、阅读时间 / 目录 / 置顶 / 上下篇 / 作品列表卡片形态与详情页题图、标题排版、热力图与时间线配色细节。**不允许**差异：路径、必需路由、设置项行为、头部标签、语言覆盖、多语言外壳与切换、通用 Markdown 渲染结果、作品详情正文渲染、共享搜索记录范围、分享二维码本地生成、Colophon 页脚署名。
- **接入新主题**：从 `colophon-themes/themes/template` 开始（独立模板仓 `colophon-theme-template`；是开发模板与 CI 样例，**不在用户可选 `themes.json` 中**）；补齐 §8.1 starter 内容；分别以根路径 `/` 与 `/demo/` 构建并跑 `astro check`（无 `localhost` / 上游占位文案、无 `/notes/tag/`）；在 `colophon-themes/themes.json` 加一条（`id/name/description/descriptionEn/demo/dir/thumb`）；在 `https://colophonapp.pages.dev/app/` 新建测试站发布后逐条 `curl` 验收必需路由（含 `/projects/<slug>/`）、`og:image` 与页脚 `Powered by Colophon` 署名；0.6.1 起还须检查共享搜索索引（无小笺）、文章 / 作品详情分享配置与二维码本地生成、GitHub 卡片静态 / 运行时降级。

## 9. 落地页与截图

- 根地址 `/` 是静态落地页（不加载 React）；应用在 `/app/`，hash 路由不变。OAuth 回调是 `https://colophonapp.pages.dev/`；落地页 `<head>` 里的内联脚本把 `?code=` / `?error=` 转发到 `/app/`、把 `/#/...` 旧书签转到 `/app/#/...`，并在首屏前定好语言与明暗——不要挪到 body 末尾。登录按钮指向 `/app/?signin=1`，不要改成直连 GitHub。
- 双语：每段两个节点 `data-l="zh"` / `data-l="en"`，CSS 按 `<html data-lang>` 只显示一个；`<title>` / description 在页面底部 `META` 表里一起改；默认跟浏览器，手动切换写 `localStorage["colophon.locale"]`。
- 明暗：默认跟随系统，顶栏可切；色值写在 `:root` 与 `html[data-theme="dark"]`，**新增区块两边都写**；手动选择写 `localStorage["colophon.mode"]`；主色只有浅色深绿 `#2f6b57` 与深色薄荷 `#a1ffcb`，不加第三个主色、不用紫色；`prefers-reduced-motion` 下动效静止。
- 截图：每个主题两张（浅色 / 深色实际主题示例站样子），抓图前 `localStorage.clear()` 并显式设定主题模式，文件名 `theme-<id>-light.png` / `theme-<id>-dark.png`（1440×900），放在 `web/public/landing/` 且必须被落地页引用；落地页按 `html[data-theme]` 切换对应截图，切换不位移；Atelier 重设计后用 inline HTML 示意界面，旧的成对 `studio-*` / `editor-*` 截图不再维护。截图里不得出现 token、真名、别人的仓库。
- 主题卡链接：落地页 11 张主题卡各自链接到对应主题示例站（`colophon-fuwari`、`colophon-firefly`、`colophon-cactus`、`colophon-sphere`、`colophon-gyoza`、`colophon-whono`、`colophon-constructa`、`colophon-starfolio`、`colophon-misthaven`、`colophon-zaggonaut`、`colophon-multiterm`）；`themes.json#demo` 与主题 `.site.json#demo` 指向同一主题示例站；`colophon-demo` 是额外验收站（当前 Fuwari），不绑定为主题卡或主题 `demo` 的目标，hero 的「看一个真实站点」指向 `colophon-demo`。
- 版式：1440×900 下一屏一段；左右沿 1200px 版心；按钮 / 链接高度 ≥44px；hover 抬起 1–2px，图片放大 1.02；不做滚动动画、视差、自动轮播。
- 改完必须跑：`cd web && pnpm build`；`node ~/.agents/skills/design-taste-frontend/scripts/copy-lint.mjs dist/index.html --kind software`（**0 FAIL / 0 WARN**）；`node ~/.agents/skills/design-taste-frontend/assets/layout/check.mjs --url dist/index.html --profile .taste/chrome --sizes 1440x900`（**exit 0 / no findings**；仅确认为工具误报时写 `web/.taste-skill/waivers.json`，每条理由，最多 5 条；当前为空数组）；`npx wrangler pages deploy dist --project-name colophonapp`。手工看 1440/768/390 × 明暗，切明暗不位移、切语言无空白。

## 10. AI 策略

- **不自建 AI**：没有 API key、模型选择或聊天框；AI 由用户自带的 agent（OpenCode / WorkBuddy / Cursor / Claude Code 等）提供。三层供给：用户仓库 `AGENTS.md`（内容在哪、字段、怎么发布、常见报错）→ `.site.json`（机器可读清单）→ `@colophon/mcp`（`mcp/`，stdio 薄适配）。
- 当前 MCP 工具面 16 个：`list_templates`、`create_site`、`get_site`、`preview_changes`、`upsert_post`、`upsert_project`、`upsert_note`、`upload_image`、`delete_content`、`update_profile`、`update_options`、`set_theme`、`validate`、`publish`、`get_status`、`discard_changes`。**不暴露仓库原始路径**；历史回退不开放 MCP，仍只在浏览器工作台。
- 写入规则：内容修改（`upsert_post` / `upsert_project` / `upsert_note` / `upload_image` / `delete_content` / `update_profile` / `update_options`）只暂存在当前 MCP 会话内存，不写 GitHub；`preview_changes` 只读返回字段前后值与将写入内容（图片只返回文件名、站内路径、字节数、SHA-256，不回显 base64）；同一 server 的读写 / 暂存 / 发布调用串行执行。`publish` 与 `create_site` 必须 `confirm: true` 且先展示预览 / 确认仓库名、主题与公开可见；`delete_content` 必须 `confirm: true`（先展示目标并确认、再用 `preview_changes`），实际删除只在 `publish(confirm=true)` 生效；AI 不替用户发布未经确认的内容。
- `site.json` 校验唯一实现：`validateOptions` / `prepareOptionsUpdate` / `validateSiteState` 共用站点设置白名单（manifest 声明的主题选项、站点级键、隐藏内置选项）；未知键与 `key`/`token`/`secret`/`password` 等凭据字段一律报错，`publish` 拒绝提交。`update_options` 对普通对象深合并（局部 identity 保留兄弟值、空串 / null 清空；数组整体替换）。文章 / 作品 frontmatter 与 profile 的未声明扩展字段（`draft`、`pinned`、自定义键等）由 core 解析到 `extra` 并在更新时保留；小笺只接受 `date` 与正文，MCP 收到 `tags` / 标题 / 摘要 / 描述 / 封面应拒绝；主题不支持 notes 时 `upsert_note` 返回 `unsupported_capability`。
- `upload_image` 只接受带合法扩展名的 `name` + base64（png / jpg / gif / webp / avif、二进制 ≤5MB、拒绝 SVG，校验真实魔数；重名 `-2/-3`；不读任意本地路径或代抓 URL）；`commitAgentChanges` 只允许 `public/uploads/<合法文件名>` 并重新校验魔数 / 大小。删除只接受 `deleteAgentChange()` 生成且带模块内 WeakSet 凭证的受控标记（仅 posts / projects / 启用 notes 的 notes），任意 `content:null`、伪造标记、AGENTS / profile / site.json / uploads / 主题 / 工作流一律拒绝。历史回退仍只在浏览器。
- `set_theme` 走 Core `applyThemeWithResult`：`theme` 来自 `list_templates` 且 `confirm:true`，先展示目标主题、语言 / 能力与保留内容承诺并确认；有暂存时拒绝（先 publish 或 discard）；以 fresh HEAD + `expectedParentSha` 提交，冲突保留远端与内容；保留 posts / projects / notes / profile / site.json / spec / uploads / 隐藏设置并更新受管 `AGENTS.md`，返回 commit 详情后用 `get_status`；不允许编辑主题源码 / 工作流 / `.site.json`。浏览器未保存表单 / 小笺草稿在远端 HEAD 变化后发布必须冲突，不能静默覆盖。
- `publish` 通过 `commitAgentChanges` 一次提交，只允许内容目录、受控图片、受控内容删除、profile、`src/data/site.json` 与带标记的 `AGENTS.md`；不碰主题代码 / `.site.json` / 工作流；带 `expectedParentSha`，冲突返回 `commit_conflict` 并保留暂存（含图片字节）。
- **MCP 多语言与 AI 翻译**：`get_site` 返回逐条 `lang`/`translations`（`include_content=false` 只给标题/摘要）；`upsert_post` / `upsert_project` 接受 `lang` 与 `translations: { locale: { title?, description?, body? } | null }`；AI agent 可读取主条目、保留 Markdown 结构 / 图片 / 视频 / 公式并只翻译文字后提交，未提供字段沿用已有译文或主语言，共享字段始终取主条目，`null` 删除译文；`preview_changes` 按译文文件逐条展示 `locale` 与完整内容，`delete_content` 同步删除全部译文；工具数保持 16，提示词 / 工具描述 / `mcp/README.md` 说明该工作流。`AGENTS.md` 必须包含唯一、顺序正确且内容与当前 manifest 的 `renderAgentsGuide` 完全一致的标记块（`<!-- colophon:agents-guide:start/end -->`，标记外人工内容保留，标记损坏不覆盖）。工具输出不返回仓库原始路径；错误只给受控字段，不打印 token 或原始第三方响应；`get_site` 返回 `lastRun`，只显示同站点 pending，其他站点仅 `pendingSite`。`get_site` 不带 `site` 时只列出当前账号带 `.site.json` 的未归档公开仓库（GraphQL 读取 `isArchived` 过滤）；Web 站点切换器共用同一逻辑，归档仓库不出现在列表，直接连接 / 记住的站点被归档时 `connectSite` 返回 `repo_archived`（不读清单、不写入）。
- 双语：instructions、工具描述、错误 hint、登录错误与成功响应 `next` / `message` 为英中双语；核心校验 `message` 中文为主，agent 用用户语言解释并保留 `code` / 字段 / `hint`。Colophon 错误是受控 `{error:{code,message,hint?,issues?}}`；SDK schema 校验失败（如缺 `confirm`）是协议级 `MCP error -32602`，不包含 token 或路径。
- 认证：复用 Web 同一 OAuth App 的公开 Client ID 做 Device Flow（`node <server.mjs> login` 或 `colophon-mcp login`，仅 `public_repo`，无 client secret）；token 存本地文件（目录 0700 / 文件 0600，`COLOPHON_MCP_AUTH_FILE` 可覆盖），`GITHUB_TOKEN` 优先且不打印、不进仓库。
- 主接入方式是工作台概览「AI 助手」复制的自然语言 prompt（`core/src/agent-prompt.ts`）：agent 自己下载单文件服务器 `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs`（Web 构建生成）、添加 stdio、引导 `login` 并先只读 `get_site`；prompt 不含 token，客户端不能接入时要求如实回退，不假装连上；手动 JSON 配置只作兜底（见 `mcp/README.md`）。
- **MCP 服务端更新后同步本机 magpie 安装**：发布 / 修改 `mcp/` 或生产单文件后，更新本机 magpie Library 注册的 `colophon` 指向的 `~/.config/colophon-mcp/server.mjs`（路径以 `magpie library mcp show colophon` 为准），核对新文件 SHA-256 与生产构建一致、`--version`、`listTools()` 工具数（0.6.0 为 16），`magpie library sync` 后重启 / 重连 MCP 子进程；不改注册路径，不触碰或打印 token。
- 不做“AI 一键生成整站”；不在应用内接模型 / API key。

## 11. 工作台运行、导航与发布资产约定

- **安全 / 数据 / 发布**：资源 URL 仅 `/...`（拒绝 `//`、反斜杠、控制字符）与 http(s)，导航 / 联系额外允许 `mailto:`（Core `core/src/url.ts` 与主题共享层同规则）。所有 JSON 边界（`.site.json` / manifest / 选项）解析校验后抛 `CoreError` 明确错误码，不允许 raw TypeError；`updateOptions` 显式空 identity / menu 删除旧值并按目标主题 `languages` 归一化 `lang`。回退跨主题按 manifest `id` 拒绝并提示先切回主题；回退会删除当前小笺时 `removesNotes` 触发输入确认词。上传拒绝 SVG，按扩展名校验 MIME / 魔数与 5MB 上限，冲突重试不覆盖同名文件；GitHub 客户端不向第三方 origin 发送 token。换主题 / 更新主题文件前存在任何未发布小笺草稿一律阻止；发布轮询带总 deadline、连续失败容忍与告警，已成功提交不得误报发布失败。
- **离开确认 / 更新日志 / 反馈**：六个表单（PostEditor / ProjectEditor / ProfileEditor / Notes / Site / Theme）的站内离开确认必须用应用内弹窗「取消 / 放弃并离开 / 保存并离开」，只有确认才导航；`UnsavedGuardStore.isBlocking = dirty || pending || saving`，保存中阻止再次导航 / 重复保存，页面保存与「保存并离开」共享 in-flight promise，接受远端不得当已保存离开；关闭 / 刷新保留原生 `beforeunload`。`web/public/changelog.json` 是版本记录唯一来源（中英必填、倒序），`APP_VERSION` 与最新版本同步；一次性 OAuth 标记只在 `handleCallback()` 后设置并在 ready / 租约可用 / 无冲突后消费；`lastLoginAt` 仅在成功展示时按 GitHub login 写入 `localStorage`，关闭 / 刷新不自动弹。反馈只在登录后工作台出现；预览必须与实际 POST 的 issue title/body 一致（提交时重新采样并固定 attempted issue；IME composing 时 Escape 不关弹窗）；公开上下文不含 token、邮箱、草稿 / 正文 / 存储内容；直接 `POST /repos/GakkiLov3/colophon/issues`，不去重、不自动重试、无后端、不自动关闭 issue。
- **历史导航 / 保存锁 / 焦点**：保存并离开进行中给 `.app` 除 `.conflict-backdrop` 外的直接子元素加 `inert`，完成后移除；`.guard-saving` 用 `role=status` 并接管焦点，冲突弹窗保持可操作。未保存守卫浏览器前进 / 后退优先用 Navigation API `currentEntry.index`（同时写 `history.state.__colophonGuardIndex`）；被拦截的遍历用 `history.go` 恢复原条目，确认后沿原 delta 前进 / 后退，不用 `replaceState` 改写历史条目恢复 URL；没有 Navigation API 且条目缺 state 时原地恢复原 URL / 索引，绝不连续 `history.back()` 把用户带出应用；任何 `replaceState` 保留当前 `history.state`。保存失败 / 冲突关闭后焦点回到触发元素或 `#main-content`，冲突弹窗打开期间不抢焦点。
- **桌面 PWA（0.6.0）**：`manifest.webmanifest` 固定 `id` / `start_url` 为 `/app/`，专用 maskable 图标不放原图；Service Worker 只由 `web/scripts/build-sw.mjs` 生成，作用域 `/app/`、仅生产注册，只预缓存 Vite manifest 中 `/app/` 入口及动态 JS/CSS/字体与图标，禁止 `/api`、OAuth 回调、GitHub 响应、token、草稿、用户图片、landing 与 MCP；`install` 不自动 `skipWaiting`，更新由 `OfflineBanner` 用户确认并先走未保存守卫，`activate` 清理旧 `colophon-shell-*`，`/app/sw.js` 与 `/app/index.html` 通过 `_headers` 设 no-cache；离线时 `requireOnline` 与 UI 禁用双重拦截发布 / 主题 / 删除 / 上传 / 刷新 / 切站，本地编辑暂存保持可用；token 继续只在 `sessionStorage`，不新增 IndexedDB / 后台同步 / 自动发布。
- **多语言资源 / 字体 / 卫生**：主题可见与可访问文案按构建语言本地化（含 iframe `title`、GFM 任务复选框 `aria-label`）；窄屏小笺热力图初始 `scrollLeft` 对齐最近日期；KaTeX 与 Fontsource 只打包 woff2；多语言 `_astro` 按归一化后内容 SHA-256 去重到站点根并重写引用（含跨 hash 文件名），同时把 Vite 运行时资源拼接 helper 的语言 base 改回站点根 base（不碰 `url-utils` 等页面链接 helper）；checker 断言并由 `sync:kit` 同步共享层。历史快照仓 `colophon-demo-legacy`、`colophon-theme-fuwari-legacy` 保持归档并关闭 Pages，不再作为官方链接；`colophon-fuwari` 已取消归档并迁移为 Colophon 的 Fuwari 主题演示站；活跃演示仓 `colophon-demo`、`colophon-fuwari`、`colophon-firefly`、`colophon-gyoza`、`colophon-whono`、`colophon-cactus`、`colophon-sphere` 随主题更新且共享同一份内容。旧本地分支仅在确认是 `main` 祖先（或已备份）后删除；未跟踪设计资料移出仓库前先备份。

## 12. 一句话记住

> 引擎是别人的，构建是 GitHub 干的，托管是 Pages 给的。
> AI 是用户自己带的，我们只给一份契约和一个 MCP。
> **我们只做那 20 步里最劝退的部分，以及模板的审美。**

如果这个项目写了超过 5000 行代码，说明方向错了。
