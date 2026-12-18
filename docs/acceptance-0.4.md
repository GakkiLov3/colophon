# Colophon 0.4 验收记录

> 文档状态：历史记录（对应版本快照）；当前定位与有效规则以 [AGENTS.md](../AGENTS.md)、[PLAN.md](../PLAN.md) 为准，文档索引见 [docs/README.md](./README.md)。

> **2026-12-17 修订（当前契约以 §12 为准）**：小笺不再支持 tags（Core/Web/四主题/checker 全部移除标签字段、标签输入与 `/notes/tag/` 路由，旧文件残留 tags 忽略）；四套主题的 `/notes/` 从月历改为 GitHub / flomo 风格最近一年活动热力图（53×7、0–4 级、主题主色 / 单色、有内容的日期格点击跳到当天时间线条目）；新增构建时区 UTC+1 窗口与旧站升级清理退役标签页。**本文 §0–§11 保留 0.4 首版验收的历史记录（其中 199 tests / 38 tests 等为当次运行快照；当前数字与 0.4.x 修补见 `docs/audit-0.4.x.md`），涉及“日历 / 标签筛选 / `/notes/tag/<slug>/` / 12 条路由”的描述均已被 §12 取代**；修订后的实现、自动化结果、真实生产证据与截图见 §12。

验收日期：2026-12-16（Asia/Shanghai）；修订验收：2026-12-17。真实生产环境：`https://colophonapp.pages.dev/app/` + GitHub Pages 测试站；浏览器：`ego-browser 0.6.5.30`（Chromium 158），通过 `task.newPage()` 操作真实页面。验收时使用本机 `gh auth token` 仅注入浏览器 `sessionStorage["colophon.token"]`（或用于只读 API 核验），未写入仓库、日志或本文档。

## 0. 结论

0.4「小笺 + 全主题小笺 + 工作台每日活动」**已完成并通过**（2026-12-17 修订后当前契约见 §12）：

- 7 个子阶段（P0 / P1 / P2 / P3A / P3B / P4 / P5）全部实现；每个子阶段均有独立只读 subagent 对抗式验收记录，首轮 FAIL 项均修复并复审 **PASS**（P3B 的 7 项发现在 P3A 复验中同时回归通过）。
- 小笺在 Fuwari、Cactus、Sphere、template 四套主题中为**地板能力**：`/notes/` 与 `/notes/tag/<slug>/` 在所有声明语言、根路径 `/` 与子路径 `/demo/` 下构建并通过 `check:theme all`。
- 真实生产环境验收通过：新建站点写入并发布小笺、三主题往返切换、旧站（含 0.3.8 站点）升级、回退删除与恢复、三选一冲突与不同文件合并、坏小笺构建失败与恢复、双标签租约与接管、活动热力图真实提交与断网重试。
- 自动化：Core **199 tests** / 15 files，Web **38 tests**，`pnpm sync:kit:check` 4 主题 × 16 文件一致，`node scripts/check-theme.mjs all` 4 套主题全部 PASS。

### 部署与版本

| 对象 | 位置 | 提交 / 结果 |
|---|---|---|
| 生产部署（本次） | `https://93524d00.colophonapp.pages.dev` | Wrangler Pages deploy 成功；生产别名 `https://colophonapp.pages.dev/app/` |
| App 功能基线 | `GakkiLov3/colophon` `main` | `0a3cfffb952ddda42bf1d4e35f90ddc7d0856ec5`（文档提交见 `git log`） |
| 线上 App 资源 | `https://colophonapp.pages.dev/assets/...` | `app-DVlBlfWS.js`（200，564700 B）、`app-D95g37hL.css`（200，68810 B）、懒加载 `ActivityHeatmap-DLmiiBHT.js`（200，9347 B，含 `colophon.activity.v1.`）；与本地 `web/dist/assets` `cmp` 一致 |
| 主题仓 | `GakkiLov3/colophon-themes` `main` | `0c5959fcff3201a0f4fcbb6893f99eb786d8c31a`；含 `15af483` 小笺全主题实现 + `0c5959f` checker/契约修复 |
| 独立模板仓 | `GakkiLov3/colophon-theme-template` `main` | `0a19f9c13051bcac951dbe09d89b2514476c293d`；Actions `49825352267` success；线上 `https://gakkilov3.github.io/colophon-theme-template/notes/` 200（17007 B，starter slug `20261216-1200`） |
| 主测试站 | `GakkiLov3/colophon-04-test` → `https://gakkilov3.github.io/colophon-04-test/` | HEAD `217d2704af9e5ea2625491becbfa63ce3a9f61c9`；最终 Actions `49835015338` success |
| 升级后的演示站 | `GakkiLov3/colophon-demo` → `https://gakkilov3.github.io/colophon-demo/` | HEAD `b75953ddf7bbf8e7951faffdb1056fd8ee3e8118`；旧站升级 `a1ee56a`，发布示例小笺 `b75953d`，Actions `49836356542` success |
| 0.3.8 旧站 | `GakkiLov3/colophon-036-test` → `https://gakkilov3.github.io/colophon-036-test/` | 升级主题提交 `6f49a181802d9c60c3ba42ff671fde325472eb74`；Actions `49837358385` success |

### 分阶段对抗式验收结果

| Phase | 实现内容 | 独立对抗式验收 | 关键提交 |
|---|---|---|---|
| P0 | 命名“小笺”、契约冻结到 PLAN / AGENTS / THEMES / CONTRIBUTING / README | **PASS**（首轮 FAIL 10 项修复后复审） | App `bbeabbf`/`b116f64`；主题 `47ec2a6`/`581b759` |
| P1 | Core 小笺模型、解析序列化、校验、pending、GraphQL/REST、换主题与回退、`getSiteActivity` | **PASS**（首轮 FAIL 6 项修复后复审） | `09becb3` + `fc6aa67`；Core 15 files / 199 tests |
| P2 | 工作台 `#/notes` 快速输入、日/月视图、标签筛选、草稿/删除、主题切换守卫、缓存升级、i18n | **PASS**（首轮 FAIL 7 项修复后复审） | `5b1bbb8` + `343170f`；Web 38 tests |
| P3A | `_shared/notes.ts`、`notes.css`、`i18n.ts`；template 参考实现；checker 小笺强制检查 | **PASS**（首轮 FAIL 7 项修复后复审；M1–M9 mutation 均 exit 1，M10 正向基线通过） | 主题 `15af483` + `0c5959f`；`sync:kit:check` + `check:theme all` |
| P3B | Fuwari / Cactus / Sphere 三套主题接入 + 导航 / 内容卡片 / 样式 | **PASS**（1 Medium + 6 Low 全部修复；四主题 `check:theme all`） | 主题 `15af483` + `0c5959f` |
| P4 | Core `getSiteActivity` + Web `buildActivityCalendar` / 懒加载热力图 / 缓存 / 离线重试 / 键盘可达 | **PASS**（首轮 FAIL 6 项修复后复审） | `8a5a865` + `0a3cfff`；Web 38 tests；Core 199 tests |
| P5 | 生产部署与真站全链路验收 | 本文第 1–9 节，全部通过 | 线上 App `0a3cfff` + 测试站/演示站提交见上表 |

> 验收方式：每阶段由独立只读 subagent 运行命令并逐项检查；P5 同时使用真实生产环境浏览器交互（`ego-browser`）与 GitHub API / Actions / Pages curl 核验，未使用 mock 替代生产发布。

---

## 1. 自动化检查与可复现命令

```bash
cd core && pnpm test && pnpm typecheck
# 15 test files, 199 tests passed；tsc --noEmit 无错误

cd ../web && pnpm test && pnpm typecheck && pnpm build
# 38 tests passed；typecheck 无错误；Vite build 成功
# 产物含独立懒加载 chunk ActivityHeatmap-DLmiiBHT.js (9347 B)

cd ../colophon-themes && pnpm sync:kit:check
# checked cactus (16 files)
# checked fuwari (16 files)
# checked sphere (16 files)
# checked template (16 files)

node scripts/check-theme.mjs all
# cactus / fuwari / sphere / template 各 PASS：
# static contract + shared kit sync + i18n coverage
# root build (/) head / multilingual / markdown / social / timeline / notes / share / pagination
# subpath build (/demo/) 同上
# empty-state build (notes directory absent)
```

真实只读活动 smoke（核心语义）与生产数据一致：主测试站最终仓库提交数 `gh api "repos/GakkiLov3/colophon-04-test/commits?per_page=100" --jq length` = **15**，工作台热力图显示 `过去一年共 15 次提交`、今天 `2026-12-16` = **15**，缓存 `headSha = 217d2704...`。

---

## 2. 生产环境：新建站点、小笺编辑与发布

主测试站由生产工作台真实创建（Setup 页填仓库名 `colophon-04-test`、选 Fuwari；创建耗时约 48 秒，Actions `49826167341` / `49826303786` 均 success）。初始 starter 小笺 slug `20261216-1200`。

### 2.1 工作台写入小笺并发布

- 在 `https://colophonapp.pages.dev/app/#/notes` 用快速输入写入正文、标签 `验收` / `A/B` / `A B`，日期默认今天 `2026-12-16`；保存后出现待发布徽标 `共 2 条` / `待发布` / `1 处改动待发布`，草稿保存在浏览器 pending（`web/src/lib/useApp.ts` 既有链路）。
- 待发布草稿存在时点主题页“使用 Cactus”：被阻止，提示
  `还有 1 条未发布的小笺草稿。换主题或更新主题文件前，请先发布，或在小笺页放弃这些草稿。`，当前主题仍为 Fuwari，返回小笺后草稿完整保留（`studio-theme-switch-blocked.png`）。
- 点击发布（发布前检查提示 starter 文章/作品缺分享图，点击“仍然发布”）。提交：

```text
575a6b7f89d0b760b869cdd62b82bceaa1b70b02  colophon: update 1 (1 file)
src/content/notes/20261216-1500.md  added
Actions run 49827039420  completed success
```

提交后的小笺文件（真实 GitHub API 读取）：

```markdown
---
date: 2026-12-16
tags: ["验收", "A/B", "A B"]
---

0.4 验收小笺：把想法写下来。

<br />

\# 验收标题

<br />

小笺也支持通用 Markdown。
```

### 2.2 真站 SSR / 标签页 / 多语言 / 子路径

主测试站部署在子路径 `BASE_PATH=/colophon-04-test/`，核验最终 HEAD（217d270）所有链接无重复拼接 base：

```bash
curl -sS https://gakkilov3.github.io/colophon-04-test/notes/
# 200, 53469 B
# data-notes-day="2026-12-16" data-note-count="2" ...
# data-note-slug="20261216-1500" / data-note-slug="20261216-1200"
# data-note-tag="验收" / "a-b" / "示例" / "小笺"
```

- `/notes/tag/a-b/`（200）：只包含带 `验收`/`A/B`/`A B` 标签的小笺 `20261216-1500`，标题 `#A/B`；starter 小笺不出现。`A/B` 与 `A B` 合并为安全单段 slug `a-b`，没有多级 `notes/tag/a/b/` 产物。
- `/notes/tag/%E9%AA%8C%E6%94%B6/`（200）：标签 `验收` 页面只包含对应小笺。
- 多语言产物（最终构建）：
  - `/en/notes/` 200，h1 `Notes`，slugs 2、tags 6；
  - `/zh_TW/notes/` 200，h1 `小箋`；
  - `/ko/notes/` 200，h1 `노트`；
  - 四语言页面/标签页 `colophon-04-test/colophon-04-test` 重复 base 命中 **0**；`hreflang` 与语言切换器指向带 `BASE_PATH` 和语言前缀的 URL（例如 `zh-TW` 标签页 href `https://gakkilov3.github.io/colophon-04-test/zh_TW/notes/tag/a-b/`）。
- 每页 `<h1>` 恰好 1 个，完整 `</html>` 收尾；主题切换/内容更新后仍通过。

### 2.3 小笺不进 archive / RSS / tags / 站内搜索；进 sitemap

对最终生产构建（HEAD `217d270`）：

```text
/archive/     0 次命中 "0.4 验收小笺" / "远端设备修改 B"
/rss.xml      0 次命中 "0.4 验收小笺" / "20261216"
/tags/        0 次命中 "验收" / "a-b"
/sitemap-0.xml 含 notes/、notes/tag/...（含各语言版本）
```

Fuwari 站内搜索（Pagefind）在生产页面打开搜索面板：搜索 `验收小笺` 无结果；搜索 `第一篇文章` 返回真实文章结果（`site-fuwari-search-excludes-notes.png`）。小笺正文与 slug 未进入搜索索引。

---

## 3. 生产环境：三主题往返切换

同一主测试站按 **Fuwari → Cactus → Sphere → Fuwari** 真实点击主题页按钮切换；每次切换 commit / Actions / 线上校验：

| 切换 | Commit | Actions run | 线上状态 |
|---|---|---|---|
| → Cactus | `fa29aeeaa89103dd4c6ab9f7539e6bc8b8bdfa11` (`colophon: switch theme to cactus`) | `49827890333` success | `/notes/` 200 25342 B；h1 `小笺`；2 条小笺、标签 `验收` / `a-b` / `示例` / `小笺`；内容卡片 `小笺 2`；默认导航 `小笺` 当前页 `aria-current="page"`；`en/notes/` 200 |
| → Sphere | `8c6c8f292a4bd1bc6122ec268dc30c56970fee32` (`colophon: switch theme to sphere`) | `49828435750` success | `/notes/` 200 28091 B；2 条小笺、日历/时间线/标签全保留；单色设计；`en/notes/` 200 |
| → Fuwari | `7bcdd43efb11620a090ee19bf0ad3bd6d28e619b` (`colophon: switch theme to fuwari`) | `49829202344` success | `/notes/` 200 53508 B；2 条小笺完整保留；`/notes/tag/a-b/`、`/en/notes/`、`/zh_TW/notes/`、`/ko/notes/` 均 200；侧栏内容卡片 `小笺 2` + 链接 `/colophon-04-test/notes/` |

- 三套主题视觉与明暗截图：
  - Fuwari：`docs/acceptance-0.4/site-fuwari-notes-light.png` / `site-fuwari-notes-dark.png`（侧栏卡片布局）；
  - Cactus：`docs/acceptance-0.4/site-cactus-notes-light.png` / `site-cactus-notes-dark.png`（极简单栏；实测强调色 `oklch(0.5527 0.16 250)`，随主题色 hue 变化）；
  - Sphere：`docs/acceptance-0.4/site-sphere-notes-light.png` / `site-sphere-notes-dark.png`（黑白极简；实测 `rgb(255,255,255)`/`rgb(0,0,0)` 与灰阶文字，无 `themeColor` 声明/色相变量生效；`hueRules=[]`）。
- 每套主题均校验 `h1=1`、`overflow = scrollWidth - innerWidth = 0`、明暗主题切换后 tag/正文可读、导航当前页高亮。
- 主题专属日期的主题外壳只构建声明语言：Cactus 仅 `zh_CN` / `en`，因此 Cactus 阶段 `zh_TW/notes/`、`ko/notes/` 为 404 属预期；切回 Fuwari 后四语言全部可用。

---

## 4. 生产环境：活动热力图

### 4.1 真实数据与发布后 +1

- 新建测试站初始（2 次提交：初始 + apply theme）后，发布小笺提交 `575a6b7` 成功：热力图实时更新为 `过去一年共 3 次提交`，今天 `2026-12-16` 格子 `count="3" level="3"`，tooltip `2026年12月16日周三 · 3 次提交`；缓存 `colophon.activity.v1.GakkiLov3/colophon-04-test` 的 `headSha` 更新为 `575a6b7...`（发布前到发布后 +1）。
- 后续每次主题切换/发布/回退/远端提交也自动刷新；最终（HEAD `217d270`，仓库 15 次提交）：
  - 热力图 `过去一年共 15 次提交`，365 个日期格，今天格子 `count="15"`、`level="4"`；
  - 缓存 `data.commits.length = 15`、`truncated=false`、`headSha=217d2704af9e5ea2625491becbfa63ce3a9f61c9`；
  - 与 `gh api repos/GakkiLov3/colophon-04-test/commits?per_page=100 --jq length` = **15** 一致。
- 截图：`studio-overview-after-publish.png`（发布后 +1 的 3 次提交状态）与 `studio-final-overview.png`（最终 15 次提交）。

### 4.2 离线/错误重试、键盘与性能

- 在真实生产页 `#/` 清空活动缓存，CDP `Network.setBlockedURLs(["https://api.github.com/*"])` 后重新挂载概览：活动面板显示 `活动读取失败，请重试。` + `重试` 按钮，高度保持 204px、365 格为 0、旧页面无横向溢出（`studio-activity-error.png`）；解除阻断点击重试后恢复 365 格 / 15 次提交 / 缓存写入（`studio-activity-recovered.png`）。
- 键盘：聚焦今日格，`ArrowLeft` 后焦点移动到 `2026-12-09`，tooltip `2026年12月9日周三 · 0 次提交` 且 `visibility: visible`；布局 `overflow=0`。审计复审在 1024/1280/1366/1440 及 1280×360 验证了 tooltip 视口夹取与滚动后可见。
- 性能/懒加载：线上 App 主脚本不含热力图 chunk，`ActivityHeatmap-DLmiiBHT.js` 为独立懒加载 chunk；真实生产导航取样 `domContentLoaded=347ms`、`load=352ms`、first-paint/FCP `376ms`（预热缓存），面板固定 `min-height: 204px`，骨架高度稳定；`core` `getSiteActivity` 默认 365 天/5 页/500 提交上限，无新增依赖。
- 登录的 `author.login` 与站点 owner 大小写不敏感匹配；只读真实 smoke 早期在 `GakkiLov3/colophon-demo` 验证 119 条提交全部作者匹配；生产主站 15 条均由 `GakkiLov3` 提交，计数一致。

---

## 5. 生产环境：回退删除与恢复小笺

历史页（`#/history`）显示真实提交列表；点击 `回到这一版 f1faef3`（加小笺之前的 apply theme commit），确认弹窗列出：

```text
回到这一版？ f1faef3 · 2026/12/16 22:58:03
会覆盖 1 个文件 src/data/site.json
会删除 1 个文件 src/content/notes/20261216-1500.md
```

勾选确认并点击“回退并发布”（`studio-rollback-plan.png`）：

```text
7e4fb944ac12e6ae4ec44b474ba708227c873701  colophon: roll back to f1faef3
src/content/notes/20261216-1500.md  removed
src/data/site.json  modified
Actions run 49830541336  completed success
```

线上核验：

```text
/notes/ 200，仅 data-note-slug="20261216-1200"（starter），data-notes-day 2026-12-16 count="1"
/notes/tag/a-b/ 404
/posts/hello-world/ 200；/projects/ 200；/archive/ 200；/tags/ 200（旧文章/作品/页面完整）
```

随后再次回退到 `575a6b7` 恢复：

```text
88499cdd9115f8e8ba7fd49616366c442b1d9fb4  colophon: roll back to 575a6b7
src/content/notes/20261216-1500.md  added
Actions run 49831192330  completed success
```

恢复后 `/notes/` 200（53508 B，day count 2，`20261216-1500` 与 `20261216-1200` 都在），`/notes/tag/a-b/` 200（50137 B）。回退没有 force push / reset，历史完整保留在提交记录中。

---

## 6. 生产环境：多设备并发与双标签租约

### 6.1 同一条小笺冲突三选一

以第一台设备（生产工作台）编辑已发布小笺 `20261216-1500.md` 保存到待发布（基准 HEAD `88499cd`）；再用 GitHub Contents API 模拟另一设备提交同文件（`67a1db7`，追加“远端设备修改 R1。”）。点击发布、通过发布前检查后，真实冲突弹窗出现（`studio-conflict-note.png`）：

```text
远端有新提交，发布前请确认
远端分支已经前进到 67a1db7。请确认怎么处理你的改动。
远端和本地改到了同一个文件。Colophon 不做逐行自动合并，请选择保留哪一边。
两边都改了的文件 src/content/notes/20261216-1500.md
[使用远端版本] [稍后处理] [保留我的版本]
```

- **稍后处理**：弹窗关闭，提示 `已保留你的本地草稿。冲突还没有解决，再次发布时会重新提示。`，待发布 badge 仍在，pending 路径与 base `88499cd` 保持。
- **保留我的版本**：再次发布 → 再遇冲突 → 选择保留我的版本；生成提交 `afd395f9ed11c65610e6251fb74c7176b1077b3e`（`colophon: update 1 (1 file)`，parent `67a1db7`），文件内容为本地修改 A，无远端 R1；Actions `49831730589` success。
- **使用远端版本**：再次编辑本地为“本地修改 B”（base `afd395f`），外部提交同文件追加 `远端设备修改 R2。`（`a35218e`）；发布冲突再选择使用远端版本：提示 `已采用远端版本，放弃了 1 个冲突文件上的本地改动；其余改动仍保留在待发布草稿里。`，pending 清空、base 清空，本地展示远端内容 `本地修改 A。\n\n远端设备修改 R2。`；远端提交 `a35218e` 的 Actions `49832260865` success。

### 6.2 不同便笺合并

本地编辑小笺 `20261216-1500.md` 为“本地修改 C”（base `a35218e`）；外部提交另一小笺 `src/content/notes/20261216-1200.md` 追加“远端设备修改 B 小笺。”（commit `1567a23`）。发布冲突弹窗显示（`studio-conflict-different-notes.png`）：

```text
远端只改了其他 1 个文件，和你的改动没有重叠。可以基于最新版本合并后继续。
[稍后处理] [合并并发布]
```

点击“合并并发布”生成：

```text
7a78fb54a050b0b75049445b31e4a846909ac325  colophon: update 1 (1 file)
parents: 1567a23ea3d545a8ff332d33a6f6b89f2dead6e1
files: src/content/notes/20261216-1500.md  modified
Actions run 49832661078  completed success
```

随后读取两文件：`20261216-1500.md` = 本地修改 C；`20261216-1200.md` = starter 正文 + `远端设备修改 B 小笺。`，两边都保留且无行级自动合并。

### 6.3 双标签租约 / 接管回归

同一浏览器打开第二个生产工作台标签页（同站点 `colophon-04-test`）：第二个标签页显示锁屏 `此网站正在另一个标签页编辑` / `在此处继续`（不丢草稿），第一个标签页仍正常。

在第二个标签页点击“在此处继续”接管：第二个标签页进入正常编辑，第一个标签页切为锁屏（截图 `studio-tab-lease-blocked.png` 为第一个标签页被接管后的锁屏状态）；再在第一个标签页点击“在此处继续”，第一个恢复、第二个锁定。之后关闭第二个标签页。租约链路与 0.3.8 一致且未回归。

---

## 7. 生产环境：坏小笺构建失败、旧站在线、修复恢复

通过 Contents API 在工作台外提交坏 frontmatter 小笺 `src/content/notes/zz-broken.md`（缺少 `date`）：

```text
9f58f873cc4ae09e5652f2e4fb85fb17731245ce  test: add broken note fixture
Actions run 49834805120  completed failure
```

失败日志（截取）：

```text
[InvalidContentEntryDataError] notes → zz-broken data does not match collection schema.
  date**: **date: Did not match union.
Error: .../node_modules/.bin/astro exited with 1
```

失败期间旧站仍在线：

```text
curl https://gakkilov3.github.io/colophon-04-test/notes/
200, 53469 B；data-note-slug 仍为 20261216-1500 / 20261216-1200；含“本地修改 C”，无 zz-broken
```

随后提交删除坏文件：

```text
217d2704af9e5ea2625491becbfa63ce3a9f61c9  test: remove broken note fixture
Actions run 49835015338  completed success
```

线上恢复 `200`、小笺 2 条（day count 2）、无坏文件；远端合并的“远端设备修改 B 小笺。”与本地 C 都在。

---

## 8. 生产环境：旧站升级（Fuwari 旧 manifest 与 0.3.8 站点）

### 8.1 `colophon-demo`（旧 Fuwari manifest，无 notes/capabilities）

- 升级前真实工作台加载：无“小笺”导航（`hasNotesNav=false`）；直接 `#/notes` 显示本地化说明卡：`当前主题还没有小笺` / `当前主题文件不支持小笺。到主题页更新这套主题的文件，或换到支持小笺的主题后再写；已经发布的小笺不会被删除。` + `去主题页`（`studio-old-demo-unsupported.png`）。
- 在 `#/theme` 点击当前 Fuwari 的“更新主题文件”：成功提示 `已更新，约一分钟后生效。`；提交：

```text
a1ee56af9dd40527acc9728e97b88dc3485c6073  colophon: update theme fuwari
Actions run 49835882251  completed success
```

  提交只包含主题文件与 `.site.json` 变更；仓库 `src/content/` 树仍只有 `config.ts`、3 篇文章、1 个作品、about，**没有创建 `src/content/notes/` 目录，也没有注入 starter 小笺**。
- 升级后线上 `/notes/` 200（46376 B）：`<h1>小笺` + `还没有小笺` + 无 `data-note-slug` / `data-note-tag`；工作台出现 `小笺 0` 入口与空状态 composer（`studio-demo-upgraded-notes-empty.png`）。旧内容页 `/`、`/posts/hello-world/`、`/posts/why-markdown/`、`/projects/`、`/about/`、`/archive/` 全部 200，原“林小满 / 示例作品 / 用按钮写作”等内容保持。
- 在升级后的工作台真实写一条小笺（日期默认 2026-12-16，标签 `升级`、`0.4`）并发布：

```text
b75953ddf7bbf8e7951faffdb1056fd8ee3e8118  colophon: update 1 (1 file)
src/content/notes/20261216-1542.md  added
Actions run 49836356542  completed success
```

  线上 `/notes/` 200（49822 B）：h1 `小笺`、day count 1、`data-note-slug="20261216-1542"`、标签 `#升级` / `#0.4`、正文“这是升级到 0.4 后发布的第一条小笺：旧站内容都在，小笺也开始记录。”；`/notes/tag/0.4/` 与 `/notes/tag/%E5%8D%87%E7%BA%A7/` 均 200；`/posts/why-markdown/`、`/projects/`、`/about/` 仍 200（`site-demo-upgraded-notes.png`）。演示站旧内容未丢，升级后入口与空状态正常，再发布可见。

### 8.2 `colophon-036-test`（0.3.8 旧测试站，旧 Sphere manifest）

- 升级前工作台无小笺入口，`#/notes` 显示不支持引导；`#/theme` 当前 `Astro Sphere` 点击“更新主题文件”。
- 提交 `6f49a181802d9c60c3ba42ff671fde325472eb74`（`colophon: update theme sphere`），Actions `49837358385` success；线上 `/notes/` 200（27643 B）显示 `<h1>小笺` + `还没有小笺`，无 `data-note-slug`；仓库 `src/content/` 树与升级前基线完全一致（只有 `config.ts`、原有 3 篇文章、3 个作品、about；无 notes 目录/starter）。旧帖 `/posts/hello-world/`、`/projects/`、`/about/`、`/archive/` 全部 200，原内容保持。
- 结论：旧站未更新前工作台安全降级且不报错；更新主题文件后获得小笺能力、旧内容不丢、不注入 starter。

---

## 9. 审计发现与残余风险

### 9.1 首轮审计修复摘要

- **P1 Core**：parseNote 标签 trim/去空/去重；`notePath` 先 gate 启用能力；严格日历日期校验（拒绝 `2026-02-30`）；`notesEnabled` 对 whitespace-only `content.notes` 安全；活动日期回退 committer 并用时间戳窗口比较；`applyTheme` 对非字符串 `content.notes` 报 `invalid_manifest` 而非 raw TypeError。
- **P2 Web**：切主题/更新主题文件前，只要存在未发布小笺草稿（新增/编辑/待删除）一律阻止（因为现有切主题会清空全部 pending）；保存后清空 issues、重新挂载编辑器避免外部值回声；缺失 slug 显示本地化 not-found 而非静默新建；文案/markdown 扩展/主题切换按钮完整性修复。
- **P3A/3B**：checker 强制所有标签链接 href 为带 base/语言前缀的安全单段编码 URL，禁止多级 `notes/tag/a/b/`；校验所有声明语言导航文案与当前页高亮、hreflang、语言切换器、内容卡片计数与链接；Pagefind 主题强制 `data-pagefind-ignore` 且禁止 `data-pagefind-body`，全产物防小笺泄漏；模板 `navHref` 保留 query/hash；正文 `#` 标题统一降级为 `h2`（remark 与 Satteri 管线）并加 fixture 断言；README/贡献文档对齐选项与示例。
- **P4**：活动窗口上界（`until=now` 过滤未来）、不完整月标签、缓存畸形数据整体失效、英文单复数、tooltip 实测尺寸视口夹取与焦点滚动后保持可见、scroll padding。

### 9.2 已知非阻断残余（不影响 0.4 验收）

1. `scripts/check-theme.mjs` 的 Pagefind 二进制扫描目前针对根 `dist/pagefind`；Fuwari/Cactus 按语言的 `dist/<lang>/pagefind` 未逐个解包扫描，但已逐语言强制 `data-pagefind-ignore` / 禁止 `data-pagefind-body`，且非 notes 文本资产全量防泄漏扫描；生产真实搜索已实测无小笺结果。
2. checker 以 `manifest.languages[0]` 作为默认语言假设；当前四套主题的 `.site.json` 与 starter `site.json#lang` 一致，无现网影响。
3. `noteNavLabel` 显式映射 zh / en / ko / ja；未来新增非这些语言时需同步扩展 checker 期望文案。
4. 活动热力图在极少数年份窗口起始日恰为月末最后一天时（如窗口从 `2025-03-31` 开始），相邻两个短月标签可能相距一周而轻微挤压；不影响数据/交互，为既有 Low 视觉边界项。
5. Fuwari 的 `ko` 小笺日期/星期文案沿用共享 `formatNoteDay` 的英文月份回退（契约最低强制 zh_CN + en 完整；计数与空状态/导航已本地化）；如需完整韩语日期格式可在后续版本单独增强。

---

## 10. 截图索引

截图位于 `docs/acceptance-0.4/`，由真实生产浏览器 `ego-browser` 捕获；未包含 token / 私有信息。

| 文件 | 内容 | 实际像素 |
|---|---|---|
| `site-fuwari-notes-light.png` | 主测试站 Fuwari `/notes/` 明色 | 1708×1202 |
| `site-fuwari-notes-dark.png` | 主测试站 Fuwari `/notes/` 暗色 | 1708×1202 |
| `site-cactus-notes-light.png` | 主测试站 Cactus `/notes/` 明色 | 1440×900 |
| `site-cactus-notes-dark.png` | 主测试站 Cactus `/notes/` 暗色 | 1708×1202 |
| `site-sphere-notes-light.png` | 主测试站 Sphere `/notes/` 明色（单色） | 1708×1202 |
| `site-sphere-notes-dark.png` | 主测试站 Sphere `/notes/` 暗色 | 1708×1202 |
| `site-fuwari-search-excludes-notes.png` | Fuwari 搜索 `第一篇文章` 有结果，`验收小笺` 无结果 | 2044×1144 |
| `site-demo-upgraded-notes.png` | `colophon-demo` 升级后发布小笺的线上 `/notes/` | 2044×1144 |
| `studio-notes-draft.png` | 工作台小笺保存为待发布 | 1708×1145 |
| `studio-theme-switch-blocked.png` | 有待发布小笺草稿时换主题被阻止 | 1708×1145 |
| `studio-overview-after-publish.png` | 发布后热力图当天 +1（3 次提交） | 1708×1145 |
| `studio-final-overview.png` | 最终热力图 15 次提交 / 缓存 headSha | 2044×1144 |
| `studio-activity-error.png` | 阻断 api.github.com 后热力图错误与重试 | 1708×1145 |
| `studio-activity-recovered.png` | 解除阻断点击重试后热力图恢复 | 1708×1145 |
| `studio-rollback-plan.png` | 回退到加小笺前 commit 的确认弹窗 | 1708×1145 |
| `studio-conflict-note.png` | 同一小笺文件三选一冲突弹窗 | 2044×1202 |
| `studio-conflict-different-notes.png` | 不同小笺文件合并确认弹窗 | 2044×1202 |
| `studio-tab-lease-blocked.png` | 双标签接管后的只读锁屏 | 2044×1144 |
| `studio-old-demo-unsupported.png` | 旧 Fuwari manifest 直接打开 `#/notes` 安全降级 | 2044×1144 |
| `studio-demo-upgraded-notes-empty.png` | `colophon-demo` 更新主题后空状态与小笺入口 | 2044×1144 |

---

## 11. 关键决定记录

1. **小笺命名与能力**：中文名“小笺”，代码/路由/能力 `notes`；Fuwari / Cactus / Sphere / template 四套主题为地板能力，不保留未来主题豁免。
2. **换主题守卫更严格**：由于当前换主题/更新主题实现会清空全部待发布草稿，工作台在**任何**换主题或“更新主题文件”前检测到未发布小笺草稿就阻止，并提示先发布或放弃；已发布小笺文件永不删除。生产已按此规则验证。
3. **共享实现唯一来源**：排序/分组/日历/标签 slug/URL/标题降级/基础样式/核心 i18n 在 `_shared/`，`pnpm sync:kit` 同步到四主题 `src/_colophon/` 逐字节一致；主题只做版式与配色。
4. **独立模板仓与演示站**：`colophon-theme-template` 已同步 `0a19f9c` 并由 Actions 部署；`colophon-demo` 是主演示与旧站升级验证对象，已升级并补一条小笺示例；`colophon-fuwari` / `colophon-cactus` / `colophon-sphere` 按既有约定保留为上游演示快照，不当作本地主题源码镜像重写。
5. **无服务端状态**：活动数据直接从浏览器调用 GitHub REST API（只读提交元数据），不新增服务端存储/代理/数据库；小笺仍是用户仓库里的 Markdown，无自动行级合并。

---

## 12. 2026-12-17 修订验收：小笺去标签 + 主题活动热力图

### 12.1 结论与提交

修订完成并在真实生产环境复核通过；独立只读 subagent 对抗式复验结论 **PASS（无阻断项）**，仅记录若干文档措辞/checker 覆盖低风险备注：

- 小笺只保留 `date: YYYY-MM-DD` 与 Markdown 正文；不生成、不渲染、不校验 `tags`；旧小笺里的残留 `tags` frontmatter 被忽略，编辑保存后移除。四主题删除 `notes/tag` 页面与标签 UI，`/tags/` 仍只收文章标签。
- 四套主题 `/notes/` 都是最近 365 天活动热力图（53 列 × 7 行，0–4 级基于每日条数 0 / 1 / 2 / 3–4 / ≥5），有内容的日期格为 `<a href="#note-YYYY-MM-DD">`，点击滚动到当天时间线条目并高亮；Fuwari / Cactus / template 套用主题 accent，Sphere 保持单色；空状态不输出热力图。
- 修复两个生产实检问题：① 旧 0.4 站点「更新主题文件」保留旧 `src/pages/notes/tag/[tag].astro` 导致构建失败（首次 run `49847077562` failure，`listNoteTags` 未导出）→ `applyTheme` 的退役文件清单清理该页后 run `49847750717` success；② GitHub Actions 以 UTC 构建时，东八区当天的日期会被窗口末端当成未来而漏掉 → `buildNoteHeatmap` 窗口末端改为 UTC 今天 + 1 天（365 格），本地 `TZ=UTC` 构建与线上均验证当天格子出现。

| 对象 | 位置 / 提交 | 说明 |
|---|---|---|
| App 修订 | `5d91a51`（去标签 + 文档/契约，14 files +46/-248）；`34e144a`（旧站清理退役 `notes/tag` 页，2 files +3） | 功能提交已推送 `origin/main`（后续验收文档提交见 `git log`） |
| App 生产部署 | `https://c94bd628.colophonapp.pages.dev` → `https://colophonapp.pages.dev/app/` | 线上引用 `/assets/app-mZET1shx.js`、`/assets/app-CS7JXKkG.css` |
| 主题仓 | `2894b8f`（43 files +2196/-2312）+ `7448789`（UTC+1 窗口，5 files +95/-70） | 功能 HEAD `7448789`，已推送（后续文档提交见 `git log`） |
| 独立模板仓 | `60c0ff6` + `48d8d20` | 最新 Actions `49849787763` success；`https://gakkilov3.github.io/colophon-theme-template/notes/` 200（45542 B），热力图标记存在、旧日历/标签标记 0 |
| 主测试站 | `GakkiLov3/colophon-04-test` | 最终 HEAD `1012b8900531cf94fea4dd9c212c8537e31347dd`（Fuwari），Actions `49851540438` success |

### 12.2 自动化检查（本轮重跑）

```bash
cd core && pnpm typecheck && pnpm test
# tsc --noEmit 通过；15 test files / 199 tests passed

cd ../web && pnpm typecheck && pnpm test && pnpm build
# tsc --noEmit 通过；37 tests passed；Vite build 成功

cd ../colophon-themes && pnpm sync:kit:check
# checked cactus / fuwari / sphere / template (16 files each)

cd ../colophon-themes && node scripts/check-theme.mjs all
# cactus / fuwari / sphere / template 全部 PASS
# 每套：static contract + root `/` + subpath `/demo/` + empty-state
```

本地另以 `TZ=UTC` 构建含 `date: 2026-12-17` 小笺的 Fuwari，`dist/notes/index.html` 同时输出 `data-notes-day="2026-12-17"` 活动格（`count=1`、`level=1`），确认构建机时区不再漏掉东八区当天。

### 12.3 生产工作台：无标签与发布

- 真实生产 `#/notes` 打开站点 `colophon-04-test`：`tagInputs=0`、`tagChips=0`、`.notes-filter=0`；无标签输入/筛选/标签 UI。
- 新建当天小笺（日期默认 `2026-12-17`，正文「热力图验收小笺：点击今天（2026-12-17）的方块，应跳到今天的记录。」），点「保存到待发布」后本地 pending 内容为：
  ```md
  ---
  date: 2026-12-17
  ---

  热力图验收小笺：点击今天（2026-12-17）的方块，应跳到今天的记录。
  ```
  只有 `date`，无 `tags`；徽标 `待发布` / `1 处改动待发布`。
- 点「发布」→ 发布前检查（仅 starter 文章/作品缺分享图的警告）→「仍然发布」。GitHub commit `0aafd7311d335f92f87f2a6d275e7c81b26b4f6a`，message `colophon: update 1 (1 file)`，新增 `src/content/notes/20261216-1637.md`（slug 为 UTC 分钟，`date` 为本地日历日 2026-12-17），Actions `49848602347` success。
- 发布后重新打开 `#/notes`：3 张卡片，无待发布徽标，`colophon.pending.v1.GakkiLov3/colophon-04-test = "[]"`；截图 `redesign-studio-notes.png`。

### 12.4 生产站点：Fuwari 热力图、点击跳转与隔离

最终 Fuwari 构建（`694c529` 修复旧页清理、`bc2d0188` 修复时区后；站点 HEAD `1012b890`）真实浏览器 `1440×900`：

- `/notes/`：`h1=1`（小笺）、`</html>` 收尾；`[data-notes-heatmap-cell]` = **365** 个唯一日期；旧 `data-notes-calendar` = 0；标签引用 `data-note-tag` / `.notes-tag-link` / `/notes/tag/` = **0**；图例 `data-note-level` = `0,1,2,3,4`；月份标签 13 个（窗口跨 2025-12 至 2026-12，首尾均显示「12月」）。
- 活动日期格：
  - `2026-12-16`：`data-note-count="2"`、`data-note-level="2"`、`href="#note-2026-12-16"`；
  - `2026-12-17`：`data-note-count="1"`、`data-note-level="1"`、`href="#note-2026-12-17"`，`title="12月17日 · 1 条小笺"`。
- 点击 `2026-12-17` 方块：`location.hash` 变为 `#note-2026-12-17`，页面滚动 `0 → 460`，目标 `#note-2026-12-17` 存在并进入视口（420px 高视口下 `targetTop ≈ 0.2px`，无固定遮挡）；暗色截图 `redesign-fuwari-jump-highlight.png` 可见当天分组 accent 高亮边框。
- 归档隔离：生产 `fetch` 检查对 `/archive/`、`/rss.xml`、`/tags/` 搜索「热力图验收小笺 / 0.4 验收小笺」命中均为 **0**；`/sitemap-0.xml` 含 `/notes/`，不含 `/notes/tag/`；`/notes/tag/a-b/` 返回 **404**。
- 热力图不挤占其他内容：侧栏内容卡片小笺计数 **3**，`文章 1 / 作品 1` 保留；3 条小笺与旧文章/作品仍在。
- 截图：`redesign-fuwari-notes-light.png`、`redesign-fuwari-notes-dark.png`（均为 1440×900）。

### 12.5 主题往返（生产真实切换）

同一 `colophon-04-test` 从 Fuwari 真实点击主题页切换：

| 切换 | commit | Actions run | 结果 |
|---|---|---|---|
| Fuwari → Cactus | `d404545e61554c102675a211a685be4457422e6d` | `49850641404` success | `/notes/` 365 格、活动 12/16（2/level 2）+ 12/17（1/level 1）、`tagStatus=404`、`--notes-accent = oklch(0.7091 0.1415 250)`、活动格背景 `oklab(0.7091 -0.0484 -0.133 / 0.44)` |
| Cactus → Sphere | `2dfc1601468fd3224b178ff7f4f894f86c504411` | `49851058066` success | `/notes/` 365 格、同样两个活动日期、`tagStatus=404`、`--notes-accent = currentColor`、`--theme-hue` 规则 0、暗色 `bodyBg = rgb(0, 0, 0)`（保持黑白） |
| Sphere → Fuwari | `1012b8900531cf94fea4dd9c212c8537e31347dd` | `49851540438` success | 3 条小笺与旧内容全部保留；12/16 与 12/17 活动格正确；见 §12.4 |

- 截图：`redesign-cactus-notes.png`（暗色，1440×900）、`redesign-sphere-notes.png`（暗色单色，1440×900）。
- 失败回归与修复：首次「更新主题文件」提交 `ef2b8ddf`（run `49847077562`）因旧 `src/pages/notes/tag/[tag].astro` 残留导致构建失败；App `34e144a` 将该页加入 `DEPRECATED_THEME_FILES`，再次更新主题 `694c529`（run `49847750717` success）后线上恢复并显示热力图，标签页产物不再存在。旧站 `colophon-demo` / `colophon-036-test` 的后续「更新主题文件」同样会清理该页（Core 单测 `site.test.ts` 增加断言）。

### 12.6 工作台每日活动热力图复核

修订后生产工作台概览仍正常（与 GitHub API 一致）：

- `gh api repos/GakkiLov3/colophon-04-test/commits?per_page=100 --jq length` = **22**；工作台显示「过去一年共 **22** 次提交」，本地今天 `2026-12-17` 格 `count=7`、`level=4`（北京时间 12-17 零点后在 `colophon-04-test` 产生的提交），缓存 `colophon.activity.v1.GakkiLov3/colophon-04-test` 的 `headSha = 1012b890...`、`data.commits.length = 22`、`truncated = false`（截图 `/tmp` 未入库的浏览器采集见上文数据；工作台小笺页截图 `redesign-studio-notes.png`）。

### 12.7 新增截图（`docs/acceptance-0.4/`，1440×900）

| 文件 | 内容 |
|---|---|
| `redesign-fuwari-notes-light.png` | 生产主测试站 Fuwari `/notes/` 明色：365 格热力图 + 12/16 level 2、12/17 level 1 + 时间线 |
| `redesign-fuwari-notes-dark.png` | 同上暗色 |
| `redesign-cactus-notes.png` | 生产 Cactus `/notes/` 暗色：主题色相 250 热力图 |
| `redesign-sphere-notes.png` | 生产 Sphere `/notes/` 暗色：单色热力图 |
| `redesign-fuwari-jump-highlight.png` | 暗色点击日期格跳转后：当天分组高亮边框 |
| `redesign-studio-notes.png` | 生产工作台 `#/notes`：无标签输入/筛选，3 条小笺，无待发布 |

### 12.8 修订契约决定与残余

- 决定：`notes` 仅支持日期 + Markdown 正文；`/notes/tag/` 不再属于契约，`/tags/` 只服务文章；主题热力图与点击跳转保留为所有主题地板功能，视觉配色可主题化但标记/交互/排序/聚合不变。
- 决定：热力图窗口按 UTC+1 宽限（365 天），避免 GitHub Actions UTC 构建漏掉东八区等时区的本地当天；代价是西侧时区窗口末端会比本地今天晚 1–2 天（出现最多 2 个空日期格，最老 1–2 个本地日期不在固定 365 天窗口内），不影响已纳入日期的归属。
- 残余低风险：主题内热力图与工作台热力图同属纯 SSR 静态窗口，用户本地浏览器时区与构建 UTC 不同时，页面“今天”视觉不依赖 JS；所有小笺仍按 `date` 字段准确落到日历格，无时间推断。原 §9.2 的 checker 残余项继续保留。

