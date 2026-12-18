# Colophon 开发计划

> 只写**接下来做什么、做到什么程度算完**。已完成版本的细节在 git 历史、GitHub Releases 与 `docs/acceptance-*.md`；约束在 [AGENTS.md](./AGENTS.md)，踩坑在 [LESSONS.md](./LESSONS.md)。

修订：2026-12-19（0.5.4–0.5.8 均已交付并完成双渠道验收；0.5.6 主题交互修订 / 纯归档 / 归档仓库过滤 / 关于页多语言，0.5.7 双语示例内容 / WIG 全量审核修复 / 落地页 MCP 与多语言区块，0.5.8 全量代码审查与健壮性迭代；下一版进入 0.6.0 桌面 PWA；双渠道验收见 AGENTS §5.1）

## 0. 现状

| | |
|---|---|
| 应用 / 仓库 | <https://colophonapp.pages.dev>（`/` 落地页，`/app/` 工作台） / [GakkiLov3/colophon](https://github.com/GakkiLov3/colophon)（MIT） |
| 演示站 | `colophon-demo`（Fuwari）、`colophon-fuwari`（Fuwari）、`colophon-cactus`、`colophon-sphere`（四站同一人物内容，仅主题不同）、`colophon-theme-template`（模板） |
| 当前版本 | **0.5.8（已交付）** —— 0.5.4 落地页明暗缩略图与作品卡片交互（归档筛选已撤销）；0.5.5 文章/作品逐条多语言与 AI 翻译 MCP 能力；0.5.6 纯归档、导航 / hover / 内容卡片、关于页多语言、已归档仓库过滤与四站双语内容；0.5.7 落地页 MCP / 多语言区块与 WIG 全量修复；0.5.8 全量代码审查、A–E 五轨修复与健壮性回归测试。保留 Agent 契约：Core 校验 + 受管 `AGENTS.md` + 单次受控提交、`@colophon/mcp` 16 个工具、Device Flow、`confirm: true` 门禁与站点设置白名单。验收：[0.5](./docs/acceptance-0.5.md)、[0.5.2](./docs/acceptance-0.5.2.md)、[0.5.3](./docs/acceptance-0.5.3.md)、[0.5.4](./docs/acceptance-0.5.4.md)、[0.5.5](./docs/acceptance-0.5.5.md)、[0.5.6](./docs/acceptance-0.5.6.md)、[0.5.7](./docs/acceptance-0.5.7.md)、[0.5.8](./docs/acceptance-0.5.8.md)；审计：[audit-0.5.x](./docs/audit-0.5.x.md) |
| 下一版 | **0.6.0 —— 桌面 PWA（macOS / Windows，§3.1）**；0.5.6–0.5.8 已全部交付（见 §3.0.3–3.0.5 与验收记录） |
| 1.0 之后 | 长期候选：**活的个人作品集**（只记要点，不排期，§3.3） |
| 历史版本 | [GitHub Releases](https://github.com/GakkiLov3/colophon/releases)（v0.1.0–v0.5.8）与 [docs/README.md](./docs/README.md) |

## 1. 成功判据

| 判据 | 目标 | 现状 |
|---|---|---|
| 新账号从登录到网站上线 | ≤ 10 分钟，无需终端 / YAML / 装软件 | ✅ 约 3 分钟 |
| 发布 / 更新可见 | 首次构建后看到内容；改文章到上线 ≤ 90 秒 | ✅ 约 47–54 秒 |
| 并发编辑不丢内容 | 不互相覆盖草稿；同文件冲突必须提示，不静默覆盖 | ✅ |
| 构建失败可理解 | 中文提示 + 失败位置 + 日志 | ✅ 100% |
| 打开应用看到自己的站 | ≤ 2 秒 | ✅ 冷启动 1.7s / 有缓存 0.4s |
| 写作与组织 | 不会 Markdown 也能写（所见即所得 + 预览）；文章 + 作品 + 小笺；只用标签 | ✅ |
| 多语言 | 所有主题按访客语言显示外壳，内容一份 | ✅ |
| 可安装、可离线 | manifest / 图标 / OG 已有；桌面安装入口、离线壳与离线提示 | 🟡 0.6.0 |
| 数据归用户 | 内容在自己仓库；统计浏览器直连自己的 GoatCounter | ✅ |
| 小笺 / 活动 | `/notes/` 365 天热力图 + 点击跳当天；工作台概览每日活动热力图 | ✅ 四主题地板 |

## 2. 已交付能力

| 阶段 | 摘要 |
|---|---|
| 0.1–0.3.8 | GitHub 登录、建站、资料 / 文章 / 作品编辑、图片上传、主题色、构建进度；三套主题 + 多语言外壳 + 写作体验；站点设置、GoatCounter、PWA manifest / OG；发布历史 / 回退、三阶段进度、并发保护与冲突三选一；主题契约与检查器、模板主题、双时间线 / 分享图 / SEO。 |
| 0.4.x | 小笺（无 tags）成为四主题地板：`/notes/` 365 天热力图 + 月 / 日时间线 + 点击跳当天；工作台小笺与概览活动热力图；全仓审计加固（URL 白名单、日期 / manifest / 选项校验、上传安全、发布轮询容错、离开确认、可访问性 / 本地化 / 主题资源去重）。证据：[acceptance-0.4](./docs/acceptance-0.4.md)、[acceptance-0.4.6](./docs/acceptance-0.4.6.md)、[acceptance-0.4.7](./docs/acceptance-0.4.7.md)、[audit-0.4.x](./docs/audit-0.4.x.md)。 |
| 0.5.x | Agent 契约：`AGENTS.md` 受管块、`validateSiteState` / `commitAgentChanges`、`@colophon/mcp` 16 工具（暂存 / 预览 / 校验 / 确认发布 / 冲突保留 / 放弃、项目与小笺、图片、受控删除、换主题）、Device Flow、提示词 + 单文件服务器、英文交互、站点设置白名单与扩展字段保留。0.5.4/0.5.5 补齐作品卡片交互、落地页明暗缩略图、文章/作品逐条多语言与 AI 翻译工具说明（归档筛选已撤销，见 0.5.6）。0.5.6 完成纯归档、导航 / hover / 内容卡片、关于页多语言、已归档仓库过滤与四站双语内容；0.5.7 完成落地页 MCP / 多语言区块与 WIG 全量修复；0.5.8 完成五轨全量代码审查与健壮性加固（见 [audit-0.5.x](./docs/audit-0.5.x.md)）。历史回退不开放 MCP。证据：[acceptance-0.5](./docs/acceptance-0.5.md)、[0.5.2](./docs/acceptance-0.5.2.md)、[0.5.3](./docs/acceptance-0.5.3.md)、[0.5.4](./docs/acceptance-0.5.4.md)、[0.5.5](./docs/acceptance-0.5.5.md)、[0.5.6](./docs/acceptance-0.5.6.md)、[0.5.7](./docs/acceptance-0.5.7.md)、[0.5.8](./docs/acceptance-0.5.8.md)。 |

## 3. 路线图

### 3.0 v0.5.x —— 0.6.0 前的体验补齐（先于 0.6.0）

> 0.5.3 之后、0.6.0 之前完成，不扩张 0.6.0 范围。已交付 0.5.4（界面与交互，需求 1–4）与 0.5.5（单篇多语言，需求 5）；2026-12-19 用户复核后新增 **0.5.6**（主题交互修订、纯归档、关于页多语言、已归档仓库不进入站点切换）、**0.5.7**（双语示例内容、Web Interface Guidelines 全量审核、MCP / 多语言落地页更新方案）与 **0.5.8**（全量代码审查与健壮性 / 鲁棒性迭代），仍记在 0.5.x，不进入 0.6.0。
>
> **状态（2026-12-19）：0.5.4 / 0.5.5 / 0.5.6 / 0.5.7 / 0.5.8 均已交付并完成双渠道验收；证据见 [acceptance-0.5.4](./docs/acceptance-0.5.4.md)、[acceptance-0.5.5](./docs/acceptance-0.5.5.md)、[acceptance-0.5.6](./docs/acceptance-0.5.6.md)、[acceptance-0.5.7](./docs/acceptance-0.5.7.md) 与 [acceptance-0.5.8](./docs/acceptance-0.5.8.md)；审计结果见 [audit-0.5.x](./docs/audit-0.5.x.md)。下一步进入 0.6.0。**

#### 3.0.1 v0.5.4 —— 落地页明暗缩略图与作品卡片交互（归档筛选已于 0.5.6 撤销）

- **落地页主题缩略图跟随明暗**：每套主题准备浅色 / 深色两张 1440×900 实际示例站截图（如 `theme-<id>-light.png` / `theme-<id>-dark.png`），分别从主题示例站的浅色 / 深色模式抓取，仍先清空存储、不得出现 token / 真名 / 别人的仓库；落地页初始脚本、顶栏手动切换与系统明暗（`prefers-color-scheme`）都同步切换卡片截图，用双图层或等价方式避免布局位移与闪烁，保留无障碍 alt、懒加载与现有 16:10 容器；同步更新 `AGENTS.md §9` 与主题文档。
- **归档页（已撤销筛选）**：归档就是纯归档——文章 + 作品双时间线，不做任何筛选器、`?tag=` 筛选、清除入口或筛选空态；0.5.4 当时的归档筛选实现已按 0.5.6 从四主题与模板中全部删除，以 3.0.3 为准。标签只走标签页（四主题 `/tags/<slug>/`）。
- **Fuwari 作品列表交互**：移除「阅读全文」按钮；与 Fuwari 文章卡片一致，标题 hover 显示可点击并带向右箭头；点击封面图也能进入 `/projects/<slug>/`（保证可访问链接名）；保留可选的「查看项目」外链；清理因本次改动不再使用的 i18n key。
- **Cactus 作品列表交互**：移除「了解更多 / 阅读全文」按钮；封面图与标题都链接到 `/projects/<slug>/`，hover 有明确反馈；保留可选外链；不出现孤立的阅读 CTA。同步审计 Sphere / Template 作品列表，保持标题 / 封面等自然详情入口，不新增阅读全文按钮。
- **验收与退出条件**：四主题 + template `pnpm sync:kit:check` 与 `pnpm check:theme all`（根路径、`/demo/` 子路径、空态、默认与 `en` 外壳）PASS；`cd web && pnpm build`、copy-lint 0 FAIL、明暗切换与 1440×900 缩略图核对无位移；真实生产浏览器在四主题示例站验证内容卡片计数链接、标签页、Fuwari 与 Cactus 的封面 / 标题 / 箭头跳转作品详情、无阅读全文 / 了解更多按钮；双渠道验收按 AGENTS §5.1 记录（纯主题呈现按规则记录单渠道语义例外并做替代验证）；版本、changelog、README / PLAN / 验收文档更新；独立只读 subagent 对抗式复审 PASS，无未解释 High / Medium / Low。

#### 3.0.2 v0.5.5 —— 单篇文章 / 作品的单篇多语言

- **目标**：文章与作品可逐条声明主语言并添加任意数量译文；主题按当前展示语言选择译文，缺失时回退主语言内容，不因 UI 语言而空白、隐藏或机器翻译。小笺不在本版范围。
- **语言声明**：沿用主题语言代码（如 `zh_CN`、`zh_TW`、`en`、`ko`）；编辑器主语言默认站点 `lang`，语言选项来自 Colophon 语言目录并标注当前主题是否支持；译文可提前保存为当前主题暂不支持的语言（换主题后仍可用），但只有主题支持并构建对应语言外壳时才展示，否则回退主语言。
- **内容模型与仓库布局**：
  - 主条目仍是 `src/content/posts/<slug>.md` / `src/content/projects/<slug>.md`，新增可选 `lang` 字段；旧内容缺失 `lang` 视为站点主语言，无需迁移。
  - 译文用同级扁平文件 `src/content/posts/<slug>.<locale>.md` / `projects/<slug>.<locale>.md`，frontmatter 含 `translationOf: <slug>`、`lang: <locale>` 与译文的 `title` / `description`，正文为译文 Markdown；slug、封面、标签、链接、日期、`order`、`start/end`、`draft` 等共享字段只从主条目读取，不重复保存。
  - 译文不单独生成路由、不作为独立条目出现在列表 / 归档 / 标签 / 搜索 / RSS / sitemap；每个页面只出现一次，使用当前展示语言的标题、描述与正文；canonical / `hreflang` / sitemap 正确关联已有译文与默认语言 URL。
- **Core、MCP 与写入**：`core` 统一解析 / 序列化 / 校验（语言代码白名单与归一化、主语言必填、同语言唯一、译文不可脱离主条目、主语言不可与译文重复、冲突与回退同时覆盖主条目和译文文件）；工作台与 MCP 共用同一套入口。`AGENTS.md` 受管指南说明译文约定；MCP `get_site` 返回译文摘要，`upsert_post` / `upsert_project` 增加可选 `lang` 与 `translations`（受控结构），`preview_changes` 展示译文差异与完整内容，`validate` / `publish` / 删除 / 回退同步处理译文，保持 16 个工具不新增工具。
- **工作台编辑体验（文章 / 作品编辑器）**：
  - 编辑器顶部显示主语言选择（默认站点语言）与「添加语言 / Add language」按钮；已添加的译文以标签 / 区块列出，可添加第二、第三…语言。
  - 点击添加语言后，把主语言版本已填写的内容完整复制一份：标题、摘要与正文（富文本 / Markdown、图片、视频、公式、代码块、外链全部保留，不重新上传媒体）；新译文默认选中，用户只需修改文字；每次添加默认从主语言复制，不复制其他译文的修改。
  - 仅 `title` / `description` / 正文随语言变化；共享字段（slug、封面、标签、外链、日期、`order`、`start/end`、`draft`）只显示一份并注明不随语言变化；切换语言保留未保存编辑；支持删除译文（确认）；修改主语言时目标语言若已有译文则明确提示阻止或提升已有译文，不静默丢内容。
  - 离开守卫、保存中锁、冲突弹窗与焦点规则覆盖多语言草稿（任一译文 dirty 都触发守卫）；一次保存 / 发布把主条目与全部译文作为同一次提交的多个文件写入；远端冲突不覆盖任何语言；删除主条目时提示并一并处理译文。
- **主题展示（全主题地板）**：
  - 共享 `_shared/` 语言解析与内容选择 helper，四主题 + template 同步：按站点构建 / 展示语言选择译文；存在对应译文且主题支持该语言时，列表、归档、标签、文章 / 作品详情、RSS、分页、阅读时长与上一篇 / 下一篇都使用译文标题 / 摘要 / 正文；不存在译文时显示主语言版本（列表、详情、RSS 都回退），即使 UI 外壳是英文而主语言是中文，正文仍显示中文。
  - 译文详情复用共享 Markdown 管线（图片、提示块、代码高亮、公式、视频、社交卡片与主语言一致）；封面、日期、标签、项目时段与外链等共享字段来自主条目；`<html lang>` 保持 UI 外壳语言，内容主体标注对应语言；OG / JSON-LD 使用当前显示内容；搜索语言属性与标签过滤正确。
  - 旧内容与缺 `lang` 条目向后兼容；checker 注入主语言 `zh_CN` + `en` / `ko` 译文 fixture（文章与作品各一），验证默认语言与 `/en/`、`/ko/` 外壳展示译文、无译文回退主语言、共享图片地址、列表 / 归档不重复、标签筛选、RSS / `hreflang`；根路径与 `/demo/` 子路径均通过。
- **验收与退出条件**：真实生产浏览器完整走通工作台：新建带主语言的文章与作品，添加第二 / 第三种语言并确认正文（含图片）自动复制，只改文字，保存发布，线上切换语言看到对应译文；无译文时切到英文外壳仍显示主语言；验证编辑 / 离开 / 冲突 / 删除边界；MCP 侧同样对 `get_site` / `upsert_*` / `preview_changes` / `validate` / `publish` / 删除做正反向验收并分别留存证据；Core / MCP / Web typecheck、tests、build、严格 unused、copy-lint、四主题 checker 全通过；版本（0.5.5）、`APP_VERSION` / `changelog.json`、`AGENTS.md`、`THEMES.md`、README / PLAN / 验收文档更新；独立只读 subagent 对抗式复审 PASS，无未解释 High / Medium / Low。

#### 3.0.3 v0.5.6 —— 主题交互修订、纯归档与关于页多语言

> **触发（2026-12-19 用户复核）**：归档不需要筛选，归档就是归档；内容卡片「文章 / 作品」应直达首页 / 作品列表；Fuwari 的「主页」改为「文章」；Fuwari 作品标题 hover 动画对齐首页文章卡片；Sphere / Cactus 顶栏顺序调整；「关于」也需要逐语言翻译。仍属 0.5.x。

- **删除归档筛选（四主题 + template 地板）**：
  - 删除共享 `_shared/ArchiveFilter.astro`、`_shared/archive-filter.ts` 及四主题 / 模板 `src/_colophon/` 同步副本；删除各主题归档页的筛选器 import / 渲染、`data-archive-filter`、`data-tag-item`、`data-tags`、`data-archive-group` 与 Fuwari 新增的筛选 i18n key。
  - `/archive/` 只保留文章 + 作品双时间线、`data-timeline="posts|projects"`、`#posts` / `#projects` 锚点、排序与项目时段；不接受 `#posts` / `#projects` 客户端筛选，不按 `?tag=` 过滤，不显示清除入口 / 筛选空态。标签只走标签页；Fuwari 补齐 `/tags/<tag>/` 标签详情页并把 `getTagUrl` 从 `/archive/?tag=...` 改到 `/tags/<slug>/`，保持标签点击有意义。
  - checker 删除筛选器 / `data-tag-item` / project-check 标签筛选断言，改为断言归档页不含筛选钩子；THEMES.md / AGENTS.md 同步为「纯归档」地板。
- **内容卡片入口（四主题 + template）**：内容卡片「文章 / 作品 / 小笺」分别链接到首页（`/`，Fuwari 即全部文章列表）、`/projects/`、`/notes/`，保留 base 与语言前缀、SSR 计数；不再指向 `/archive/#posts` / `/archive/#projects`；checker 更新预期链接并覆盖根路径 / `/demo/` 与 `/en/` 外壳。
- **Fuwari 导航与 hover 交互**：
  - 顶部导航把「主页 / Home」替换为「文章 / Posts」（`zh_CN` 文章、`zh_TW` 文章、`en` Posts、`ko` 게시물、`ja` 記事），因为 Fuwari 的 `/` 本来就是全部文章列表；`.site.json#routes` 的 `/` 标签同步为「文章 / Posts」。
  - 作品列表标题链接直接移植首页 `PostCard` 的标题 hover：箭头初始 `opacity-0` 且 `-translate-x-1`，hover 时 `opacity-100` + `translate-x-0`（保留 transition），标题 hover 变主色、active 使用标题 active 色；移动端显示箭头；封面与标题都可进入 `/projects/<slug>/`，不恢复「阅读全文」CTA。
- **Sphere / Cactus 顶栏顺序**：默认导航顺序统一为「首页、文章、作品、小笺、归档、关于」（`/`、`/posts/`、`/projects/`、`/notes/`、`/archive/`、`/about/`）；`.site.json#routes` 顺序同步（`/tags/` 保留在路由清单末尾，不占顶栏）。
- **关于页逐条多语言**：
  - 主文件 `src/content/spec/about.md`；译文 `src/content/spec/about.<locale>.md`（frontmatter `lang: <locale>`、`translationOf: about`，正文为译文 Markdown）；四主题 spec schema 接受可选 `lang` / `translationOf`。
  - 四主题关于页统一用 `findLocalizedEntry(await getCollection("spec"), "about", buildLang)` 选择当前语言并渲染（如 `about.en.md`），无译文回退 `about.md`，缺失 about 时仍回退 `profile.bio || profile.tagline`；checker 注入 `about.en.md`，验证 `/en/` 显示英文译文、其他语言显示主文件、不泄漏英文正文到非英文页；THEMES.md / AGENTS.md 更新关于页契约。
- **已归档仓库不进入站点切换列表（2026-12-19 用户反馈）**：
  - 事实核对：当前账号 7 个带 `.site.json` 的公开仓库中，`colophon-demo-legacy` 与 `colophon-theme-fuwari-legacy` 已归档（`archived=true`、`has_pages=false`），应从列表排除；`colophon-fuwari` 在 0.5.3 重建演示站时已取消归档（`archived=false`、在线），是正式 Fuwari 主题示例站，必须保留。`colophon-051-test` / `colophon-04-test` 已删除（API 404）。
  - 根因：`core/src/site.ts#listSites()` 的 GraphQL `SITE_LIST_QUERY` 只读取仓库 `name / description / updatedAt / HEAD:.site.json`，没有读取 `isArchived`；归档仓库仍保留 `.site.json`，因此被 Web `SiteSwitcher` 和 MCP `get_site` 无参数列表当作正常站点返回。
  - 修复：`SITE_LIST_QUERY` 增加 `isArchived` 并跳过已归档节点（不进入结果、不占用 `seen` 去重键，仅保留公开、`OWNER`、`HEAD:.site.json`、分页 / 去重规则）；`SiteSummary` 不返回 archived 字段，不向 UI 暴露 legacy 仓库名。
  - 边界保护：浏览器记住的 `colophon.site` 或直接传入的仓库若后来被归档，`connectSite()` 通过 `getRepo` 的 `archived` 信息抛受控错误 `repo_archived`（Web 中英文提示“该站点仓库已归档，请先在 GitHub 取消归档”），Web 启动定位时清除失效记忆并回到正常选择 / 建站流程；MCP 同样返回受控错误，不静默读写、不产生任何 GitHub 写请求或待发布改动。不删除、不改写归档仓库内容。
  - 测试与验收：`core/test/site.test.ts` 覆盖 archived 排除、分页混合、活跃站点顺序；`mcp/test/fake-github.ts` 与 MCP 列表测试覆盖 archived 不返回；更新 `AGENTS.md` §10 与 `mcp/README.md`。真实生产工作台「切换网站」与 MCP 生产 `get_site`（无 site）均只列 5 个活跃站点（`colophon-demo`、`colophon-fuwari`、`colophon-cactus`、`colophon-sphere`、`colophon-theme-template`），不含两个 legacy 仓库；已归档仓库直接连接 / 被记住场景返回受控提示。
- **验收与退出条件**：`pnpm sync:kit:check`（四主题 20 文件一致）与 `pnpm check:theme all`（四主题 root / `/demo/` / 空态 / 多语言 PASS）；同步四主题示例站并确认生产页面：归档页无筛选 UI、无 `data-archive-filter`；内容卡片三个入口指向正确且带 base；Fuwari 顶栏「文章」、Sphere / Cactus 顶栏顺序正确；Fuwari 作品标题 hover 箭头由隐藏左移变为显现平移动画；关于页 `/en/about/` 显示英文、`/about/` 显示中文；真实生产浏览器 / MCP 双渠道证据写入验收文档；subagent 对抗式复审 PASS。

#### 3.0.4 v0.5.7 —— 双语示例内容、Web Interface Guidelines 全量审核与 Landing Page 更新方案

> **触发（2026-12-19 用户追加）**：以下三件事也正式写入 PLAN，仍属 0.5.x，先于 0.6.0。

1. **Web Interface Guidelines 全量审核（审核意见如下；本轮先记录，修复排期另列）**
   - 审核基准：`web-design-guidelines` 内置规则快照（`references/command.md`，commit `434b7f9`），逐项核对 Accessibility、Focus States、Forms、Animation、Typography、Content Handling、Images、Performance、Navigation & State、Touch & Interaction、Safe Areas & Layout、Dark Mode & Theming、Locale & i18n、Hydration Safety、Hover & Interactive States、Content & Copy 与 Anti-patterns。
   - 审核范围：Colophon Landing Page（`web/index.html` + 生产 `https://colophonapp.pages.dev/`）、App Page / 工作台（`web/src/**` + 生产 `/app/`）、四套示例站与 `colophon-demo`（Fuwari / Cactus / Sphere / Template 源码与生产页面 `colophon-{demo,fuwari,cactus,sphere}`）。
   - **Landing Page 发现**（`web/index.html`）：
     - [Medium] L541 `.file-card` 的 `role="region" aria-label="站点仓库文件示例"` 未随 `applyLang()` 本地化，英文模式读屏仍读中文。
     - [Medium] L510/L514/L518 三张浅色主题截图 `alt` 写死中文，切换英文不更新且与卡片文字重复导致可访问名冗长；应改为本地化 alt 或 `alt=""`。
     - [Low] L367 + L652-653 主题按钮同时使用 `aria-pressed` 与随状态变化的 `aria-label`，语义冲突；L367 初始 `aria-label` 仅中文未随初始语言更新。
     - [Low] L43 语言检测只看 `navigator.language`，未遍历 `navigator.languages`；品牌词与 L541-553 文件树标识符缺少 `translate="no"`；L272 `.updates-modal:focus { outline:none }` 无焦点替代。
     - [Low] L510/L880-881 深色截图 load 后强制 eager 使全部 6 张 1440×900 图提前加载；L782 `fetch("/changelog.json")` 无超时 / AbortController；L5 声明 `viewport-fit=cover` 但顶栏 / 页脚 / 容器未用 `env(safe-area-inset-*)`；L276 更新弹窗关闭按钮 38×38 < 44px；深色 `.closing` 上按钮边界对比约 1.35:1；L99/L105 未显式设置 `-webkit-tap-highlight-color`；≤980px `.nav-links` 直接隐藏无替代菜单；英文文案 L438/L444/L504/L523 拼写数词未用数字、标题大小写不统一；L620-627 切语言未同步 `twitter:title` / `twitter:description`；L805-810 重复赋 `scrollTop=0` 死代码。
   - **App Page / 工作台发现**（`web/src/**`）：
     - [High] `web/src/components/AuthTools.tsx:14-17` 登录后内联 `style.colorScheme` 残留且 `theme.ts#applyMode()` 不更新，深浅切换后原生控件 / 滚动条停在旧 scheme；`theme-color` meta 也未同步。
     - [Medium] `web/src/components/Modal.tsx:35-58` 等自定义弹窗未给背景 `inert`（仅 Tab 陷阱），读屏 / 指针仍可触达弹窗后内容。
     - [Medium] `PostEditor.tsx:96-98`、`ProjectEditor.tsx:113-115`、`ProfileEditor.tsx:31-33` 校验错误只在底部 banner，未聚焦 / 滚动到首个错误字段。
     - [Medium] `Setup.tsx:28-59` 修改仓库名进入 checking 时旧 `taken=false` 未清空，防抖期间「Create site」仍可提交未检查完成的名字。
     - [Medium] `Theme.tsx:124-139` 重复「使用 / 更新主题文件」按钮可访问名不含主题名、卡片标题不是 heading；`ContentLanguageBar.tsx:91-124` 标签页模式不完整（无方向键 / Home / End、缺 tabpanel 关联）；`SiteSwitcher.tsx:110-151` 弹层无焦点管理；`WysiwygEditor.tsx:882` `accept` 含 `image/svg+xml` 但上传拒绝 SVG；`ReportIssue.tsx:27-48` 模板写死中文且发送中可 Esc 关闭丢失结果；`TagInput.tsx:26-27,85-95` 超长标签静默截断不提示。
     - [Low] `PostEditor.tsx:164` 每次渲染 `makeSlug(...Math.random())` 导致 placeholder 抖动且与保存 slug 不一致；各编辑器 / Site 表单缺 `name` / `autoComplete="off"` / URL `inputMode` / `spellCheck=false`；`Site.tsx:233` 页脚 placeholder 写死中文与年份、预览图缺宽高、`FieldRow` 缺 `htmlFor`；`ContentLanguageBar.tsx:57-88` 添加语言弹层不响应 Esc / 点击外部；`WysiwygEditor.tsx:521-535` / `MarkdownEditor.tsx:120` 切 UI 语言后编辑区 aria-label 不更新；`AuthTools.tsx:28` 图标按钮 aria-label 无当前模式 / 动作；`atelier.css:247-249` / `styles.css:360,462` 非交互卡片 hover 抬升造成假点击暗示；`styles.css:110` 裸文本链接无 hover；`styles.css:562-568` / `app/index.html:5` 无 `touch-action: manipulation` / tap-highlight，工具栏 30–34px 目标偏小。
   - **Demo 站 / 四主题发现**（`colophon-themes`）：
     - [High] Fuwari 关闭态浮层（`styles/main.css:23-28` + `NavMenuPanel.astro:15`、`Search.svelte:160-173`、`LightDarkSwitch.svelte:86`、`DisplaySettings.svelte:19`）仅 `opacity-0/pointer-events-none/-translate-y-1`，内部输入框 / 按钮 / 链接仍在 Tab 顺序，键盘会聚焦不可见元素。
     - [High] Fuwari 代码复制按钮（`styles/markdown.css:66-76`、`plugins/expressive-code/custom-copy-button.ts:22-28`）仅 `.frame:hover` 显现，键盘聚焦时不可见（需 `:focus-within` / `:focus-visible`）。
     - [High] Cactus 返回顶部按钮（`layouts/BlogPost.astro:45-50`）仅 `opacity-0 + translate-y-28` 隐藏，仍可被 Tab 聚焦且不可见。
     - [Medium] `_shared/markdown.css:212-215` 对粗指针也设置 `overscroll-behavior-y: none`，扼杀下拉刷新（应只限 `@media (pointer: fine)`）。
     - [Medium] 图片 CLS / LCP：`themes/template/src/pages/projects/index.astro:34-41`、`themes/cactus/src/pages/projects.astro:40-44`、`themes/sphere/src/pages/projects/[...slug].astro:38-41`、`themes/fuwari/src/components/misc/ImageWrapper.astro:62-64` 非本地 / 远程封面缺宽高；Fuwari banner / `#post-cover`（`ImageWrapper.astro:64`、`MainGridLayout.astro:72`）首屏图使用 lazy 且无 `fetchpriority="high"`。
     - [Medium] Fuwari `BackToTop.astro:9,36-39` 仅 opacity / translate 隐藏仍可聚焦；`Search.svelte:176-187` 搜索结果 / 空状态无 aria-live / role=status 且 placeholder 缺 `…`；`Navbar.astro:73-77,89-95,107-115` 菜单按钮缺 `aria-expanded` / `aria-controls`、无 Escape / 外部点击 / 焦点管理，旧脚本覆盖 switchBtn.onclick 与 Svelte 冲突；`Search` / `LightDarkSwitch` / `DisplaySettings` 为 `client:only` 导致 SSR 缺控件与布局位移；`Layout.astro:306-321,510` OverlayScrollbars 影响 scrollTo、scroll 未节流并在事件里读布局；`TOC.astro:147-151` smooth 未尊重 reduced-motion；`PostCard.astro:68` 等元信息 `text-black/30 dark:text-white/30` 对比度偏低。
     - [Medium] Cactus `BlogPost.astro:75-77` smooth 滚动未尊重 reduced-motion；`Header.astro:83-136` 移动菜单按钮 28px、aria-haspopup 无 menu 角色 / aria-controls、无 Escape / 外部关闭 / 焦点移动；`layouts/Base.astro:53-72` speculationrules 对所有路由 immediate prefetch + moderate prerender 造成带宽与统计副作用；Sphere `Search.tsx:40-56` / `SearchCollection.tsx:166-191` 结果计数 / 空状态无 aria-live，`projects/index.astro:22-42` 客户端渲染造成预水合空隙与无 JS 空列表。
     - [Low] 触控目标偏小（Cactus search / theme 36px、Template toggle 40px）；`_shared/i18n.ts:104-137` `formatProjectPeriod` 硬编码英文月份 / `YYYY.MM` 未用 `Intl.DateTimeFormat`；Fuwari `LightDarkSwitch.svelte:73-86` mouseleave 关闭忽略焦点；Fuwari `transition: all` 宽泛过渡与 `#swup-container outline:none`；Fuwari `PostMeta.astro:58,76` / `Footer.astro:49` / `Layout.astro:337` 中文站残留英文 aria-label / Sitemap / 公式容器文案；Sphere 装饰 SVG 缺 `aria-hidden`、重复 class 属性、`TwinklingStars` / `MeteorShower` interval 不清理、粒子层缺 `pointer-events-none` / reduced-motion 变化监听；Sphere `Drawer.astro:19` 动画 height、`public/js/scroll.js` 非 passive 未节流。
   - 以上审核结论按严重度记录，不阻塞 0.5.6 / 0.5.7 当前交付；修复按 High → Medium → Low 排入后续 0.5.x / 0.6 前体验补齐，并在修复后重新跑同一规则核对。

2. **林小满示例内容全量中英双语（四站完全一致）**
   - 范围：17 篇文章（12 篇中文主稿补英文译文；5 篇英文主稿声明 `lang: en` 并补 `zh_CN` 中文译文）、5 个作品（中文主稿 + 英文译文）、关于页（`about.md` + `about.en.md`）；小笺不在本轮逐语言范围（仍为中文原文，保留 35 条与全部时间点）。
   - 数据与发布：主稿 / 译文全部保留原有日期、标签、封面、图片地址与 Markdown 结构；译文与主稿通过 MCP `upsert_post` / `upsert_project` 的 `lang` / `translations` 同步到 `colophon-demo`、`colophon-fuwari`、`colophon-cactus`、`colophon-sphere`；清理 0.5.5 验收遗留的两个 `ko` 译文（`half-full-and-liubai`、`wooden-stool-repair`），使四站内容统一为 `zh_CN + en`。关于页译文不属于 MCP 工具面，按已记录的内容更新例外随站点最终同步提交（`src/content/spec/about.en.md`）。
   - 验收：四站 `src/content/{posts,projects,notes,spec}`、`profile.json`、`public/uploads` 逐文件哈希一致；17 主文章 + 17 译文、5 主作品 + 5 译文、35 小笺、about.md + about.en.md；`/en/posts/<slug>/` 显示英文标题 / 摘要 / 正文、`/posts/<slug>/` 显示中文；`/en/projects/<slug>/` 显示英文正文与两张过程图、`/projects/<slug>/` 显示中文；`/en/about/` 显示英文、`/about/` 显示中文；归档 / 标签 / RSS / 计数均每个逻辑条目只出现一次；照片 / 图片 HTTP 200；Actions success。站点构建允许四主题支持 `zh_CN` 与 `en`（Fuwari 另有 zh_TW / ko 外壳回退中文主稿或已声明的 `zh_CN` 译文按 helper 规则）。

3. **Landing Page 更新思考（MCP、多语言等独特能力如何呈现）**
   - 目标：让第一次来的人 10 秒内看懂 Colophon 不只是「又一个静态博客主题」，而是**自己的域名 / 仓库 / 内容可带走，并且有 AI Agent 与逐条多语言能力**的个人网站。
   - 信息层级方案（从现有 Atelier 落地页演进，不推倒重做）：
     - **Hero**：保留主标题与「看一个真实站点」；新增一句主张「内容在自己的 GitHub 仓库里，可按文章 / 作品 / 关于逐条多语言，可交给你的 AI Agent 维护」，主 CTA 仍是 GitHub 登录 / 看真实站点，不增加第二个主色。
     - **新增「为 AI Agent 而生」区块**：展示真实 MCP 工具面（16 工具：`get_site` → `upsert_post` → `preview_changes` → `validate` → `publish`，`confirm:true` 门禁与冲突保留），用一张可复制的两行示例 prompt / JSON 片段（如「把这篇中文文章译成英文并保留所有图片，先预览给我确认」），链接到 `mcp/README.md` 与一键下载单文件 MCP server；强调「不内置聊天框、不保管你的 token、不替你发布未经确认的内容」——差异化在克制与可控，而不是再做一个 AI 聊天框。
     - **新增「逐条多语言」区块**：用真实示例站的 `/en/posts/...` 与 `/posts/...` 同屏切换或双栏对照（从林小满示例站截图 / 用现有暗亮缩略图体系），说明「主语言 + 任意译文，同级 `.<locale>.md`，缺译文回退主语言，工作台一键复制正文与图片、AI 可只翻文字不动媒体」；同时展示「关于页也支持多语言」。
     - **主题契约区块更新**：四主题 + 模板一览增加「地板能力」徽标（小笺热力图、作品详情多图正文、逐条多语言含关于页、纯归档、Colophon 页脚署名），明暗双缩略图继续跟随落地页明暗；每张主题卡固定链接对应主题示例站。
     - **真实内容与链接**：四个示例站统一指向同一林小满「半满」中英双语站点（`colophon-fuwari` / `colophon-sphere` / `colophon-cactus` 固定主题 + `colophon-demo` 真实验收站），landing 文案可引用真实文章 / 作品 / 用户自行接 GoatCounter、可迁移仓库的事实；不放虚构用户 logo 或数据。
     - **交互与可访问性**：单屏一段的节奏、1440/768/390 明暗无位移；新增代码 / prompt 复制按钮键盘可达与 `aria-live` 反馈；按 §3.0.4 审核先修正 landing 现有 Medium / Low 项（本地化 aria、alt、主题按钮语义、navigator.languages、图片加载策略、触摸目标、数字与标题大小写、Twitter meta）。
   - 实施与验收：方案先行写入 PLAN；实际改版另开任务提交，需更新 `web/index.html`（含文案 / 数据 / 区块）、`copy-lint` 0 FAIL、layout check 清理或更新 waivers、`pnpm build`、生产部署并浏览器核对双渠道；不在本步直接改版。

#### 3.0.5 v0.5.8 —— 全量代码审查与健壮性 / 鲁棒性迭代

> **触发（2026-12-19 用户要求）**：针对所有 Colophon 相关需求做全量代码审查，并针对审查发现持续迭代修复；本轮额外把**健壮性与鲁棒性**作为独立审查维度与准入门槛，形成正式审计文档与验收记录。排在 0.5.6 / 0.5.7 之后、0.6.0 之前，仍属 0.5.x。

**审查范围（全部 Colophon 相关仓库与契约）**

1. **主仓 `Colophon`**：`core/`（content / types / site / options / validate / agent / publish / github / graphql-site / runs / history / url 等）、`mcp/`（session / server / 工具 schema / auth / preview / 并发与 confirm 门禁）、`web/`（工作台编辑器 / 列表 / 主题 / 站点 / 小笺 / 历史 / 设置、`useApp`、pending 与冲突、tab 同步、未保存守卫、发布轮询、WYSIWYG / Markdown 编辑器、i18n、`index.html` 落地页、样式与 PWA 资产）、Pages Function OAuth 回调、构建脚本、`.github/workflows` / CI、测试与文档。
2. **主题仓 `colophon-themes`**：`_shared/` 共享层（`localized-content`、`markdown`、`notes`、`i18n`、`images`、`ColophonCredit`、`build-multilingual`、`Head` 等）、Fuwari / Cactus / Sphere / Template 四套主题、`scripts/check-theme.mjs` / `sync-kit.mjs`、`themes.json`、CI、`THEMES.md` / README。
3. **独立模板仓 `colophon-theme-template`**：与 `colophon-themes/themes/template` 逐文件一致（除 `.github`），独立构建与 checker 一致。
4. **示例站与产出站**：`colophon-demo`、`colophon-fuwari`、`colophon-cactus`、`colophon-sphere`、`colophon-theme-template` 的仓库内容 / `.site.json` / workflow / `scripts/colophon-base.mjs` / `AGENTS.md`，以及线上页面、RSS、robots、sitemap、图片、跳转和缓存后的真实表现。
5. **跨仓库契约与文档真实性**：`AGENTS.md`、`THEMES.md`、`PLAN.md`、README（中英）、`mcp/README.md`、changelog / 版本号、验收与审计文档；核对工具 schema / 描述 / 指南文本是否与实际行为一致，旧站点升级 / 换主题 / 回退路径是否兼容。

**审查维度（健壮性与鲁棒性为一等维度）**

- **功能与契约正确性**：逐条对照 0.1–0.5.x 需求与主题地板能力——路由、内容字段与序列化、文章/作品逐条多语言与关于页译文、作品详情正文与多图、小笺热力图与隔离、纯归档、导航与内容卡片、落地页明暗缩略图与主题卡固定链接、工作台编辑/保存锁/冲突/删除、MCP 16 工具与 `confirm:true` 门禁、OAuth 仅 `public_repo`。
- **网络与 GitHub API 失败模式**：401 / 403 / 404 / 409 / 422 / 429 / 5xx、secondary rate limit、超时与 `AbortSignal`、断网/重连、部分成功响应、GraphQL 部分错误与空 `viewer`、分页边界（多页、空页、重复 cursor/循环、>100 仓与 >1000 仓截断、archived / fork / private 过滤、去重）、REST 兼容回退、Actions 轮询 deadline / 连续失败 / 取消、Pages 缓存（`max-age=600`）与重试幂等性。
- **并发、状态机与数据完整性**：多标签页广播/租约、刷新后 pending 恢复、远端 HEAD 漂移与冲突保留（包含图片 base64 与译文文件）、重复提交 / 双击、重试不重复 commit、删除主条目连带译文、归档仓库无写请求、保存中导航 / 卸载 / 关闭、冲突弹窗焦点与 inert、失败后不丢草稿。
- **输入边界与坏数据**：frontmatter YAML（引号、冒号、CRLF、BOM、emoji、控制字符、缺字段、重复键）、日期 / slug / 路径合法性、路径穿越与 symlink、大小写/Unicode 碰撞、tag NFC/NFD 与 slug 编码、超长 title/description/tags/正文、空文件/缺失文件/孤儿译文/无效 locale/重复译文、上传 5MB 边界与真实魔数、损坏 base64、主题 manifest/选项 JSON 异常、旧版本持久化 pending 结构。
- **浏览器与存储健壮性**：localStorage/sessionStorage 不可用、配额超限、写入失败、缓存损坏、旧 schema 迁移、OAuth 一次性回调重放与重复消费、token 仅 `sessionStorage`、token 失效 / 401 / 403 处理、离线 / 在线切换、未保存守卫（含浏览器前进/后退与 Navigation API 降级）、弹窗焦点陷阱与 Esc / 外部点击。
- **安全与隐私**：Markdown/HTML 渲染与 XSS、URL 白名单（`/`、`http(s)`、`mailto:`）、危险协议与协议相对 URL、外链 `rel`、iframe/video 降级、上传拒 SVG 与 MIME/魔数、删除受控 WeakSet 凭证、预览与实际提交一致性、GitHub 客户端不向第三方发 token、日志/错误不泄密、OAuth state/redirect 校验与开放重定向、依赖与供应链、GitHub Actions 权限最小化、`postMessage`/广播来源校验。
- **构建 / 部署与降级**：主题注册表 / 主题仓不可用、GitHub Actions 安装失败/超时/取消、多语言 `_astro` 去重与引用重写、子路径 `BASE_PATH` 与 base 不重复、各语言 shell 的 `hreflang/canonical/sitemap/RSS`、KaTeX/字体/图片懒加载与宽高、空站点（无文章/作品/小笺/关于缺失）构建与空态、缺失图片/资源 404 降级、无 JS 基线、reduced motion / 触控目标 / 暗色模式。
- **测试与可诊断性**：边界与失败路径的测试覆盖、fault-injection / fake GitHub 可靠性、是否依赖随机时间或外部网络、错误是否可操作且本地化、日志/诊断是否足够定位但不过度暴露。

**执行方式与迭代闭环**

1. **基线门禁**：Core / MCP / Web typecheck、测试、严格 unused、Web build；`pnpm sync:kit:check`、`pnpm check:theme all`；`copy-lint`、layout check；模板与主题模板一致性检查；记录基线结果。
2. **并行独立只读审查 + 红队探针**（subagent，只读或 `/tmp` 副本复现，不改运行中的仓库）：
   - A 轨：Core / 数据模型 / 安全 / 并发 / GitHub API / MCP 协议与门禁。
   - B 轨：Web 工作台 / 落地页 / OAuth / 存储 / 可访问性与本地化 / 健壮性。
   - C 轨：`_shared` + 四主题 + 独立模板 + checker / CI / 主题契约。
   - D 轨：五个示例 / 模板仓库（工作流、脚本、AGENTS、旧站升级兼容）与生产站点。
   - E 轨：红队与鲁棒性故障注入（异常响应、断网、超时、损坏数据、超大/Unicode/边界输入、并发竞争、恢复与重试）。
3. **审计文档与分级**：发现写入 `docs/audit-0.5.x.md`，每条包含 ID、轨道、严重级别（High / Medium / Low）、文件:行号、证据/复现、影响与修复建议；产出轨迹与未覆盖项如实记录。High / Medium 全部修复；Low 必须修复或有明确理由并经用户确认，不留“未解释残余”。
4. **迭代修复**：按「安全与数据完整性 → 健壮性/失败恢复 → 功能契约 → 体验/可访问性 → 清理与文档」排序，小步提交；每条修复补回归测试（优先补充对应 fake / fault-injection 测试）。每轮修复后重跑全套门禁并部署到真实生产，受影响的旧站 / 示例站同步验证。
5. **独立复审**：修复完成后用全新只读 subagent 复核原发现是否关闭、是否引入回归，并针对相同维度补抽查；首轮 FAIL 必须修复后复审，直至 PASS 且无未解释 High / Medium / Low。
6. **真实生产验收（双渠道，按 AGENTS §5.1）**：
   - 浏览器（ego-browser / CUA）：生产 `https://colophonapp.pages.dev/` 落地页与 `/app/` 工作台，覆盖登录、站点列表、读写、冲突 / 失败恢复、离线 / 缓存、多语言、删除边界、Esc / 焦点、明暗与响应式。
   - MCP：更新后的生产单文件 server（`~/.config/colophon-mcp/server.mjs`、`https://colophonapp.pages.dev/mcp/colophon-mcp.mjs`、`mcp/dist/colophon-mcp.mjs` 三者 SHA-256 一致，`--version` 与工具数正确）对真实示例站做只读 / 暂存 / 校验 / 发布 / 删除 / 错误分支的正反向验证；确认 `magpie library sync`。
   - 生产站点：`colophon-demo`、`colophon-fuwari`、`colophon-cactus`、`colophon-sphere`、`colophon-theme-template` 的 Actions、页面、资源与多语言路由；由于 Pages 约 10 分钟缓存，验证新部署时等待缓存过期或用缓存禁用探针，并在正常访问下复查最终状态。
7. **文档与交付**：更新 `PLAN.md` / `AGENTS.md`（如契约变更）/ README / `docs/README.md` / `docs/audit-0.5.x.md` / `docs/acceptance-0.5.8.md`；若发布新版本，同步 `APP_VERSION`、`changelog.json`、MCP 版本号、相关测试期望与文档中的工具面 / 版本号（不为了审计擅自增加工具面或服务器依赖）。

**验收与退出条件**

- 审计覆盖全部范围与维度，审计文档逐条列出发现、修复提交、回归测试与关闭状态；**无未解释 High / Medium / Low**，独立对抗式复审 **PASS**。
- Core / MCP / Web typecheck、全部测试、严格 unused、Web build 通过；`pnpm sync:kit:check`、`pnpm check:theme all` 四主题 root / `/demo/` / 空态 / 多语言 PASS；主题模板与独立模板仓一致；`copy-lint` 0 FAIL，layout check 无非豁免新增偏差；CI 全绿。
- Web Interface Guidelines 审核项（0.5.7 记录）已修复项复测通过，未修复项有明确取舍记录；真实生产浏览器与 MCP 双渠道证据齐全；真实站点全部可访问、无回归。
- 一条可复现的健壮性验收集（异常输入 / 网络失败 / 存储异常 / 并发冲突 / 边界数据）作为长期回归测试保留。

### 3.1 v0.6.0 —— 桌面 PWA（macOS / Windows，下一版先做）

> 只面向 macOS / Windows 桌面，不做移动端；桌面 PWA 是 0.6 第一个交付，之后进入 0.6.x / 1.0。现状：`manifest.webmanifest` 与图标已就绪，但没有 Service Worker、安装入口或离线处理。

- **安装入口**：工作台左下角固定「安装到桌面 / Install app」按钮（中英、明暗、可访问名称），已安装（standalone）时隐藏或显示已安装。
  - Chrome / Edge：监听并保存 `beforeinstallprompt`，点击调用原生安装；处理 `appinstalled`；不支持的浏览器不显示无效按钮。
  - macOS Safari：没有 JS 安装 API，点击给出菜单引导（「文件 → 添加到程序坞」），不假装一键安装；Firefox 桌面：隐藏或提示改用 Chrome / Edge。
- **离线壳（Service Worker）**：预缓存应用壳（HTML / JS / CSS / 字体 / 图标）；导航离线回退到应用壳；版本更新与旧缓存清理；**不缓存** `/api/token`、OAuth 回调、GitHub API 写请求或凭据；验证不干扰 OAuth 与 GitHub API。
- **离线行为**：监听 `online` / `offline`，显示不挡操作的「当前离线，正在使用本地缓存和草稿，联网后才能发布」提示；离线可读缓存站点状态（`colophon.state.v*`）与本地草稿（`colophon.pending.v1.*`）并继续编辑；Publish、换主题、删除、上传提交、重新拉取等真实 GitHub 操作禁用并说明。恢复网络后先读远端、检查冲突，用户确认后才发布；不做后台同步、自动合并、本地数据库或服务端暂存。
- **登录边界**：token 继续只存 `sessionStorage`，不持久化；安装后的窗口重开或 token 失效仍需联网登录；GitHub 仓库仍是唯一事实来源。
- **明确不做**：移动端 / iOS / Android 适配、离线推送 / 后台同步、自动合并、把 token 存进 `localStorage` / IndexedDB、自建评论或数据服务。
- **验收与退出条件**：真实生产浏览器验证 Chrome / Edge 安装入口 → 独立窗口、断网重开应用壳与离线提示、缓存 / 本地草稿可读可改、离线写操作禁用、恢复后可读取并正常发布；Safari 引导文案与菜单一致、已安装态隐藏、Firefox 无无效入口；检查 Service Worker 更新 / 旧缓存清理 / 敏感路径不缓存、不泄露 token 或草稿、断网重连不重复提交或静默覆盖；Web typecheck / tests / build / strict unused / copy-lint 通过；版本、changelog、README / PLAN / 验收文档更新；独立只读 subagent 对抗式复审 PASS，无未解释 High / Medium / Low；纯浏览器呈现按 [AGENTS.md](./AGENTS.md) §5.1 记录单渠道语义例外并做 MCP 在线回归。本机无 Windows 或 Safari 实机时必须如实列为未测边界，不得用本地模拟冒充通过。

### 3.2 之后的 0.6.x / 1.0 —— 打磨与公开

- 基础打磨：错误文案全量中文化、新手引导、本地优先草稿增强、文档、6+ 主题、升级路径（离线壳由 §3.1 完成）。
- 公开与稳定：内置主题可访问性与本地化继续达标、再评估移动端；不增加新的平台业务或服务器依赖。把 Agent 契约与桌面 PWA 变成稳定、可公开使用的版本。

### 3.3 1.0 之后（长期候选，不排期）—— 活的个人作品集（Live Portfolio）

> 只保留这个长期方向；放在 1.0 之后，不进入 0.5 / 0.6 / 1.0 的范围。这里只记要点。

- **一句话**：网站自己保持新鲜，用户只决定展示什么；不是 RSS 阅读器、自动简历或社交 feed。
- **来源**：首发只接 **GitHub 公开活动**（公开仓库与贡献，可固定 / 隐藏 / 补说明）与 **通用 RSS / Atom**（博客、Substack、播客、YouTube）；只抓公开数据，不做登录抓取、平台专用爬虫或自动编造。
- **展示**：首页「最近在做 / Recently」+ `/projects/` 自动条目区；手动项目优先，可固定 / 隐藏 / 覆盖文案；不新增必需路由，四套内置主题统一展示。
- **数据与安全**：来源配置与快照存用户仓库（例 `src/data/live.json`），构建只读快照；不新增后端、不在站点运行时请求第三方、不经过 Colophon 服务器；抓取失败沿用旧快照，不让站点构建失败；用户可断开并移除条目。
- **刷新**：第一版只在每次构建 / 发布时刷新 + 工作台「刷新活作品集」并显示上次刷新时间与失败原因；定时刷新以后单独决策（涉及骨架仓 workflow `schedule` / 写权限与旧站更新，当前 OAuth 只有 `public_repo`，不能偷偷扩 scope）。
- **成功标准 / 启动条件**：接入后作品页更完整、来源失效仍可构建并保留旧内容、30 天后无需手动填表也能看到持续活动证据；1.0 稳定后先写独立契约草案（数据模型、来源配置、快照格式、工作台交互、四主题展示与刷新策略）再排期。

## 4. 未决

| 问题 | 建议 |
|---|---|
| 是否建 `colophon` 组织 | 多人维护前再建，目前不影响代码 |
| 活作品集何时启动 | 1.0 之后；先确认是否仍需定时刷新及工作流更新 / 权限策略，再写契约草案 |

## 5. 风险

| 风险 | 对策 |
|---|---|
| 主题功能乘法 | 每主题单独接，应用按 `.site.json` 只显示支持的项；小笺是地板，checker 强制全部主题通过 |
| 主题 i18n / 多语言完整度 | 由 `check:theme` 强制校验；小笺共享 i18n 键 |
| 统计或凭据写入公开仓库 | 只读 key 只进 `sessionStorage`；`validateOptions` / `validateSiteState` / MCP `validate` / `publish` 白名单拒绝未知键与凭据；扩展字段按声明结构保留 |
| GoatCounter 不允许浏览器直连 | 开工前实测 CORS；不行就降级为打开报表链接，**不加服务端代理** |
| 改主题 / 换主题丢内容 | 迁移 + 删除旧主题文件 + 跨主题拒绝；每次真站验证；小笺目录跨主题保护 |
| 国内访问 GitHub 慢 | GraphQL + 缓存，冷启动 1.7s；接受为前提 |
| 并发保护拖慢发布 | 只在写路径校验 `expectedParentSha`；远端仅改不同文件时合并确认；冲突保留草稿并给明确选择 |

## 6. 验收（每版通用）

1. 全新测试账号：登录 → 建站 → 写一篇 → 发布 → 看到站点。
2. 故意写坏 frontmatter：构建失败，旧站仍在线上。
3. 清缓存重进：≤ 1 秒看到内容。
4. 改主题或发布链路：在真站逐条 `curl`，响应必须以 `</html>` 收尾。
5. 换主题：内容不丢、URL 不变、设置仍生效。
6. 每个子阶段由独立 subagent 做对抗式验收并留存证据。
7. 双渠道验收：真实生产浏览器（Ego Browser / CUA Driver）与 Colophon MCP 都必须覆盖并分别留存证据；只有 [AGENTS.md](./AGENTS.md) §5.1 的两类显式单渠道语义例外可豁免对应渠道，且必须在验收记录写明理由与替代验证。

各版本证据归档在 `docs/acceptance-*.md`，索引见 [docs/README.md](./docs/README.md)；全仓审计加固见 [docs/audit-0.4.x.md](./docs/audit-0.4.x.md)。已完成版本的过程与数字不重复写进本文件。

## 7. 命令

```bash
pnpm install
pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build
pnpm --filter @colophon/web typecheck && pnpm --filter @colophon/web test && pnpm --filter @colophon/web build
(cd core && pnpm smoke)             # 只读 GitHub 冒烟；--publish 会真实提交
(cd web && npx wrangler pages dev dist --compatibility-date 2026-01-01)
(cd ../colophon-themes && pnpm sync:kit:check && pnpm check:theme all)
(cd web && npx wrangler pages deploy dist --project-name colophonapp)
```

环境变量、OAuth 回调与部署令牌约定见 [AGENTS.md](./AGENTS.md) §7；令牌不写进仓库。
