# 0.5.4 验收记录：明暗主题缩略图、归档 URL 筛选与作品卡片交互

日期：2026-12-19

## 范围

- 落地页三套主题各两张 1440×900 实站截图（浅色 / 深色），按 `html[data-theme]` 双图层切换，不位移。
- 四主题 + template 归档页支持 `#posts` / `#projects` / `?tag=<tag>` 客户端筛选、标签状态、清除入口与空态；共享 `_shared/ArchiveFilter.astro` + `_shared/archive-filter.ts`。
- Fuwari / Cactus 作品列表移除「阅读全文 / 了解更多」CTA；标题 hover + 右侧箭头，封面与标题均可进入 `/projects/<slug>/`；审计 Sphere / Template 入口。
- 作品 schema 保留可选 `tags`，归档项目条目输出 `data-tags` 供 `?tag=` 筛选；checker 增加项目标签 fixture 与断言。
- 合并归档筛选与 `?tag=` 同时使用时按 hash 范围统计可见项并显示空态。
- 工作台主题卡片预览改用新截图路径与 1440×900 尺寸。

## 提交与部署

- 主仓：`89e4be5`（主题交互、双缩略图与逐条多语言主体），`afd9cb0`（对抗审查修复与 0.5.5 元数据收尾，含主题预览修复、懒加载恢复、删除文案、MCP 删除边界与文档版本）。
- 主题仓：`29d0035`（归档筛选、作品卡片交互、逐条多语言），`fe36fc7`（修复无 `hashchange` 的锚点点击筛选），`0a99e26`（韩文 fixture、项目 tags 与组合筛选空态）；独立模板仓 `GakkiLov3/colophon-theme-template` 同步到 `a38b5bc`。
- 四个示例站已同步最新主题文件：`colophon-demo` `407c40f`、`colophon-cactus` `4e85274`、`colophon-sphere` `cfe4549`、`colophon-fuwari` `574747f`（后续译文/验收提交见 0.5.5 文档）。
- 落地页生产部署：`https://04856241.colophonapp.pages.dev`，生产 `https://colophonapp.pages.dev/` 已加载新构建（`assets/app-BbCIll1G.js`）。

## 本地门禁

- `pnpm sync:kit:check`：cactus / fuwari / sphere / template 各 22 个共享文件一致。
- `pnpm check:theme all`：四主题在根路径 `/`、子路径 `/demo/` 与空小笺构建全部 **PASS**；包含 `en` / `ko` 译文 fixture、项目标签 `project-check` 数据、归档 `data-tag-item` / `data-tags`、无阅读 CTA 断言。
- Core `typecheck` + **266/266** tests；MCP `typecheck` + **67/67** tests；Web `typecheck` + **79/79** tests；三包 strict `tsc --noEmit --noUnusedLocals --noUnusedParameters` 通过。
- `cd web && pnpm build` 成功；`copy-lint.mjs dist/index.html --kind software`：**0 FAIL / 2 WARN**（既有 copy-numbered / copy-eyebrows）。
- `web/test/theme-thumb.test.ts` 断言三套本地主题预览文件存在且均为 1440×900；生产工作台「主题」页三张预览图 `naturalWidth=1440`、`naturalHeight=900`。
- `layout/check.mjs --url dist/index.html --profile .taste/chrome --sizes 1440x900` 的通用 kit 检查仍会输出既有 `edge-left` / `screen-short` / `screen-height` / `neighbour` 偏差；这些是 [design-atelier.md](./design-atelier.md) 已记录的 Atelier 自定义落地页设计选择，本次 0.5.4 未改版式结构，未新增布局问题。`web/.taste-skill/waivers.json` 的 5 条理由与 target 已更新为当前实际输出；真实浏览器确认新双图层截图无横向溢出、切换前后卡片位置与尺寸完全稳定。

## 真实生产浏览器验收（ego-browser）

### 落地页双缩略图

- 生产地址 `https://colophonapp.pages.dev/`，视口 1440×900 / 768×1024 / 390×844。
- 六张主题图均设置 `loading="lazy"`；页面 `load` 后隐藏的 `.shot-dark` 触发预加载，滚动到主题区时浅色图按懒加载完成；全部 `complete=true`、`naturalWidth=1440`。
- 1440×900：初始跟随系统为深色（`light opacity=0` / `dark opacity=1`），点击顶栏主题切换后 `theme=light`（`light opacity=1` / `dark opacity=0`）；切换前后卡片盒位置与尺寸完全一致（`boxesStable=true`），`overflowX=false`；768 与 390 宽度下同样稳定且无溢出。
- 工作台 `https://colophonapp.pages.dev/app/#/theme` 三张主题预览图加载正常（`/landing/theme-{fuwari,sphere,cactus}-light.png`，1440×900）。

### 四主题归档筛选与作品卡片

对 `colophon-demo`、`colophon-fuwari`、`colophon-cactus`、`colophon-sphere` 四站生产页面（CDP 禁用缓存）逐站验证：

- `/archive/` 初始显示文章 17 条 + 作品 5 条；点击 `#projects` 只显示作品 5 条（文章 `display:none`），点击 `#posts` 只显示文章 17 条（作品 `display:none`），点击「全部」恢复双时间线。
- `/archive/?tag=毕业设计` 只显示 3 条匹配文章，标签状态显示「标签: 毕业设计」，清除后回到无查询的 `/archive/`；`?tag=no-such-tag-zz` 显示空态「没有符合这个标签的内容。」且无可见条目。
- 组合筛选回归（demo 生产）：`?tag=毕业设计#projects` 无可见条目并显示空态；`?tag=毕业设计#posts` 显示 3 条文章且空态隐藏。
- 标签索引：Fuwari / demo 的标签链接进入 `/archive/?tag=City%20Walks` 并正常筛选；Cactus / Sphere 进入各自 `/tags/<slug>/` 标签页。
- `/projects/`：四站均无「阅读全文 / 了解更多 / Read more」CTA 控件，五件作品均有详情链接；Fuwari 与 Cactus 封面、标题均链接详情，Fuwari 标题 hover 颜色变化，Cactus 标题 hover 下划线加粗且带 `→`，点击封面进入 `/projects/repairable-everyday-objects/`；Sphere 标题卡片入口可点击进入详情。
- 已知边界：GitHub Pages / Fastly 对 HTML 有约 10 分钟缓存；首次验证归档修复时旧缓存脚本曾未含点击修复，绕过缓存后确认新代码生效，缓存过期后正常访问一致。

## 双渠道说明

- 0.5.4 是纯主题呈现与落地页/工作台预览视觉行为，无对应 MCP 协议变化（AGENTS §5.1 显式单渠道例外）。MCP 侧替代验证：主题共享代码与 `.site.json` 契约通过 `sync:kit:check` 与 `check:theme all`；站点内容/仓库同步后由 `verify-055.mjs` 与生产浏览器确认。

## 独立对抗式复审与收尾

- 第一轮只读 subagent 复审 FAIL，指出：工作台主题预览旧路径 404（High）、落地页移除懒加载（Medium）、三主题项目 schema 丢弃 tags（Medium）、checker 未覆盖 `/ko/` 译文与项目标签（Medium）、版本/文档/验收资产未更新（Medium）、组合筛选空态（Low）、删除译文提示文案（Low）、MCP 仅会话新增译文的删除预览不一致（Low）。
- 修复：
  - `web/src/lib/theme-thumb.ts` 改用 `theme-<id>-light.png`，新增 `THEME_THUMB_WIDTH/HEIGHT = 1440/900`、测试与 16:10 容器；Theme/Setup 使用常量。
  - `web/index.html` 六图恢复 `loading="lazy"`，load 后仅将隐藏暗图切为 eager 预加载。
  - Fuwari / Cactus / Template project schema 增加可选 `tags` 清洗；checker 注入项目 `project-check` 标签并断言 `data-tags`。
  - checker 注入 `.ko.md` 文章/作品译文 fixture，Fuwari `/ko/` 验证韩文标题/正文/共享字段/时段/归档/RSS，不支持的 `.ko` 文件不生成路由或重复条目。
  - `_shared/archive-filter.ts` 按 hash 范围统计 tag 匹配并显示空态，已同步四主题与模板。
  - 删除主条目文案在存在译文时显示「这会同时删除它的 N 个译文版本」；生产浏览器实际弹出确认并取消，未删除数据。
  - MCP `delete_content` 基于 baseline 译文生成删除并清理仅会话新增译文路径；新增两项边界单测（MCP 67 tests）。
  - README / PLAN / AGENTS / 主题 README 版本与状态更新；新增两份验收文档与索引。
- 第二轮只读 subagent 复审（2026-12-19）：**PASS**。确认第一轮 8 项问题全部关闭，无新增 High / Medium 或必须修复项，无修复回归；Core 22 files / 266 tests、MCP 4 files / 67 tests、Web 79 tests、`sync:kit:check` 与 `check:theme all` 全部通过；独立模板仓 `a38b5bc` 与 `themes/template` 逐文件一致（除 `.github`）。
- 非阻塞观察（已记录）：暗图在页面 load 后由脚本改为 eager 预加载，是以少量性能换切换明暗无闪烁的有意取舍，功能不受影响。

## 结论

**0.5.4 PASS**：本地门禁、真实生产浏览器四主题筛选、作品卡片交互、落地页明暗双图与工作台预览全部通过；第一轮 High / Medium / Low 全部修复或解释，第二轮对抗式复审 PASS。
