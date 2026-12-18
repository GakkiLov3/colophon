# 0.5.6 验收记录：纯归档、主题交互修订与归档仓库过滤

日期：2026-12-19

## 范围

- 删除四主题与模板的归档筛选（共享 `ArchiveFilter.astro` / `archive-filter.ts` 及所有同步副本、归档页筛选钩子、i18n key、checker 筛选断言）；`/archive/` 只保留文章 + 作品双时间线、`#posts` / `#projects` 锚点与排序。
- 内容卡片入口统一为首页（`/`，Fuwari 即文章列表）、`/projects/`、`/notes/`，保留 base / 语言前缀与 SSR 计数。
- Fuwari 顶栏「主页」改为「文章 / Posts」（`.site.json#routes` 同步）；作品列表标题 hover 动画直接移植首页 `PostCard`（箭头 `opacity-0 -translate-x-1` → `opacity-100 translate-x-0`），封面和标题都能进详情，不恢复 CTA；补齐 `/tags/<slug>/` 标签详情页，标签链接不再指向 `/archive/?tag=`。
- Sphere / Cactus 顶栏与 `.site.json#routes` 顺序统一为 首页、文章、作品、小笺、归档、关于（`/tags/` 保留在路由清单末尾，不占顶栏）。
- 关于页逐条多语言：主文件 `src/content/spec/about.md`，译文 `about.<locale>.md`（`lang` / `translationOf: about`）；四主题 spec schema 接受字段并用 `findLocalizedEntry(getCollection("spec"), "about", buildLang)` 选择，无译文回退主文件；checker 注入 `about.en.md` 验证 `/en/about/` 与主语言页面。
- 归档仓库过滤：`listSites()` 的 GraphQL 查询读取 `isArchived` 并跳过归档仓库（不占 `seen`）；`connectSite()` 对归档仓库抛受控 `repo_archived`（不读 manifest、不产生 GitHub 写请求）；`loadSiteState()` 对归档站点返回 `null` 走 REST 受控路径；Web 启动定位清除失效记忆并回到正常选择；MCP 列表与显式连接同规则，返回双语 hint。
- 四示例站统一为林小满「半满」全量中英双语内容：17 主文章（12 中文主稿 + 5 英文主稿）+ 17 英文或中文译文、5 主作品 + 5 英文译文、35 条小笺、`about.md` + `about.en.md`；清理 0.5.5 遗留的两个 `ko` 译文。

## 提交与同步

- 主题仓：`ef62a06` `feat: remove archive filters and add localized About pages`（47 files changed，+199 / −970），已推送。
- 独立模板仓 `GakkiLov3/colophon-theme-template`：`dbd54bf` `feat: remove archive filters and localize About pages in template`，已推送且与主题模板树一致（除 `.github`）。
- 主仓：`a79c387` `fix: exclude archived repositories from site lists and block archived site access`（14 files，+172 / −9）；`7456d04` `docs(agents): sync pure archive, navigation and localized About contracts`；`8c73b95` / `3945a58` 为 PLAN 增补记录。
- 示例站：主题 + about 同步提交 `colophon-demo` `8cb333b`、`colophon-fuwari` `097cc9e`、`colophon-cactus` `dd954ce`、`colophon-sphere` `f682aa7`；双语内容由 MCP 发布后由同步提交补齐 about 文件，四站最终内容哈希一致。
- 示例站最新 Actions（验收时均为 `completed / success`）：demo run `50350694687`（`8cb333b`）、fuwari run `50350708246`（`097cc9e`）、cactus run `50350715209`（`dd954ce`）、sphere run `50350727571`（`f682aa7`）；模板仓 run `50346065593`（`dbd54bf`）success。
- 主仓 CI：run `50351490755`（`940ed93`）及之前 `a79c387`、`3945a58`、`8c73b95` 均 success。

## 本地门禁与 checker

- Core `22 files / 269 tests`、MCP `4 files / 67 tests`、Web `79 tests` 全部通过；core / mcp / web strict `tsc --noEmit --noUnusedLocals --noUnusedParameters` 通过（归档仓库过滤改动新增 core GraphQL / REST、MCP fake GitHub / 列表、Web boot-policy 回归用例）。
- `pnpm sync:kit:check` 通过；`pnpm check:theme all` 四主题根路径、`/demo/`、空小笺构建全部 PASS，checker 断言归档无筛选钩子、内容卡片目标、关于页译文与回退、项目标签等，最终共用样式与 checker 调整在后续主题提交中一并复核。
- 示例站内容验收脚本 `verify-056.mjs --live`：**138 项 ✓、0 项 ✗**，覆盖四站本地内容哈希一致（81 个内容文件：34 posts + 10 projects + 35 notes + 2 about；24 uploads）、归档无筛选源码、线上 `/en/about/` 英文与 `/about/` 中文、译文 / 回退 / 图片 / 内容卡片 / 归档 / RSS 与图片 HTTP 200 等。

## 真实生产浏览器验收（ego-browser，CDP 绕 Pages 缓存但使用生产 URL）

- **四站归档页**（`/archive/`）：`[data-archive-filter]` 不存在（false），`[data-tag-item]` 为 0，`data-timeline="posts"` 与 `"projects"` 双时间线存在；内容卡片 href 分别指向 `/<site>/`、`/<site>/projects/`、`/<site>/notes/`。
- **四站作品页**：无「阅读全文 / 了解更多 / Read more」CTA（计数 0），存在 5 个作品详情链接；封面（Fuwari / Cactus）和标题均可点击进入详情（浏览器点击封面后落在 `/projects/repairable-everyday-objects/`）；Fuwari 桌面端标题箭头 hover 前 `opacity=0`、`transform: matrix(1,0,0,1,-4,2)`，hover 后 `opacity=1`、`transform: matrix(1,0,0,1,0,2)`；移动端显示右侧箭头、隐藏桌面动画箭头。
- **Fuwari 顶栏**：生产页面 `header` 链接为 林小满 / 文章 / 作品 / 小笺 / 归档 / 关于，首页项文字为「文章」，无「主页」；标签索引链接为 `/colophon-fuwari/tags/<slug>/`。
- **Cactus / Sphere 顶栏**：可见导航顺序均为 首页 → 文章 → 作品 → 小笺 → 归档 → 关于（英文外壳为 Home → Posts → Projects → Notes → Archive → About）。
- **关于页**：四站 `/about/` 正文均含中文自述「我是林小满…」，`/en/about/` `lang="en"` 且正文以英文 “I’m Lin Xiaoman…” 呈现（中文页面正文约 400 汉字；英文页面仅 10–76 个残留汉字，来自不参与逐条翻译的站点资料 tagline 等）；`<h1>`=1。
- **工作台归档仓库过滤**：真实登录 `https://colophonapp.pages.dev/app/`（设备流授权）后打开「切换网站」弹层：列表仅 5 个活跃站点 `colophon-fuwari`（当前）、`colophon-sphere`、`colophon-cactus`、`colophon-demo`、`colophon-theme-template` 与「＋ 新建网站」；`legacy` / `051-test` / `04-test` 均不在列表（`archivedAbsent=true`）；弹层打开时焦点落在弹层内，Escape 关闭后焦点回到「切换网站」触发按钮。

## 归档仓库边界（本地测试与生产 MCP）

- Core 测试覆盖：`listSites()` GraphQL 查询含 `isArchived`、归档节点排除、分页混合、`connectSite` 拒绝归档且不读取 `.site.json`、`loadSiteState` 归档返回 `null`。
- MCP 测试覆盖：`get_site` 无参数列表排除归档仓库，显式请求归档仓库返回受控错误 `repo_archived`，fake GitHub 无写入断言。
- 生产 MCP 验收：在重建并替换本机 magpie 注册的 `~/.config/colophon-mcp/server.mjs`（并与 `mcp/dist`、生产 `/mcp/colophon-mcp.mjs` SHA-256 一致）后，`get_site {}` 只返回 5 个活跃仓库，不含两个 legacy；显式 `get_site {"site":"colophon-demo-legacy"}` 返回 `repo_archived` 双语提示且无任何写请求。此前旧版单文件在重建前仍返回 legacy，已通过重新构建与 `magpie library sync` 修正；这是发布流程必须同步单文件服务器的直接证据。

## 结论

**0.5.6 PASS**：主题与模板纯归档、导航 / hover / 内容卡片、关于页多语言、归档仓库过滤及四站双语示例内容均通过源码、checker、真实生产浏览器与真实 MCP 验收；模板仓与主题模板一致，Actions 全绿。
