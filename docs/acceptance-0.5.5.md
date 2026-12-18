# 0.5.5 验收记录：文章 / 作品逐条多语言与 AI 翻译能力

日期：2026-12-19

## 范围与设计

- 主条目仍是 `src/content/{posts,projects}/<slug>.md`，可选 `lang` 声明主语言；译文为同级扁平文件 `<slug>.<locale>.md`，frontmatter 含 `translationOf`、`lang`、译文 `title` / `description` 与 Markdown 正文；封面、标签、日期、链接、`order`、`start/end`、`draft` 等共享字段始终从主条目读取。
- 主题共享 `_shared/localized-content.ts`：按构建语言精确匹配（`zh_CN` 与 `zh_TW` 不混用）选择译文的标题/描述/正文并保持主条目 slug 与共享字段；缺译文或主题不支持该语言时回退主语言；译文不入列表 / 归档 / 标签 / 搜索 / RSS / sitemap / 独立路由。
- Core、MCP、工作台共用一套解析、序列化、校验与 `Change[]` 多文件写入；工作台与 MCP 均支持复制主语言内容、只改标题/摘要/正文、删除译文、删除主条目连带译文。
- MCP 保持 16 个工具；`get_site` 暴露 `lang` 与译文摘要，`upsert_post` / `upsert_project` 接受 `lang` 与 `translations`（局部 patch、`null` 删除），`preview_changes` 展示译文差异与完整内容，工具说明与 `core/src/agent-prompt.ts` 增加 AI 翻译规范（保留 Markdown、图片、视频、代码与公式）。

## 提交与部署

- 主仓：`89e4be5`（逐条多语言模型 / MCP / 工作台 / 四主题地板 / checker / 测试），`afd9cb0`（审查修复、主题预览、懒加载、删除文案、MCP 删除边界、版本与文档元数据）。
- 主题仓：`29d0035`、`0a99e26`；独立模板仓 `a38b5bc`。
- MCP 单文件：`mcp/dist/colophon-mcp.mjs` 与 `~/.config/colophon-mcp/server.mjs`、生产 `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs` SHA-256 均为 `0ceb8b14f1d6f4204cc3f88176cdfae6da455951ea1642e860ef0a936dc045e0`；`--version` 输出 `0.5.5`，`tools/list` 16 个工具且 `upsert_post` schema 含 `translations`；已执行 `magpie library sync`。生产通过 Device Flow 重新登录本机 MCP 凭据（token 未打印、未入库）。
- Web 生产部署：`https://04856241.colophonapp.pages.dev`，生产 `https://colophonapp.pages.dev/app/` 已加载新资源 `assets/app-BbCIll1G.js`。
- 示例站最终内容提交：`colophon-demo` `407c40f`、`colophon-cactus` `4e85274`、`colophon-sphere` `cfe4549`、`colophon-fuwari` `6584b6e`（最后两项包含临时验收条目的删除）。

## 本地门禁

- Core：`pnpm --filter @colophon/core typecheck` 通过；**22 files / 266 tests passed**（含新增 `test/translations.test.ts` 7 项）。
- MCP：`typecheck` 通过；**4 files / 67 tests passed**（含 `test/translations.test.ts` 4 项：发布/更新/删除译文、元数据摘要、会话新增译文不生成多余删除、未发布草稿删除清理译文）。
- Web：`typecheck` 通过；**79 tests passed**（含 `theme-thumb.test.ts`）；`pnpm build` 成功。
- 三包 strict `tsc --noEmit --noUnusedLocals --noUnusedParameters` 通过。
- `pnpm sync:kit:check` 通过；`pnpm check:theme all` 四主题根路径、`/demo/` 子路径与空小笺构建全部 PASS，checker 已覆盖 `zh_CN` 主语言 + `en` / `ko` 翻译 fixture、共享字段不回退、无译文回退、列表/归档/RSS 不重复、无译文独立路由、项目标签数据与归档筛选钩子。
- `copy-lint dist/index.html --kind software`：**0 FAIL / 2 WARN**（既有文案提示）。

## 内容模型与真实仓库一致性

四站（`colophon-demo`、`colophon-sphere`、`colophon-cactus`、`colophon-fuwari`）在验收后通过 `verify-055.mjs all`：

- `src/content/{posts,projects,notes,spec}` + `profile.json` 哈希完全一致：`eace559b509a79112f4ad341e7dec6127014bd76a1438c523d220e8b0be82e8d`；`public/uploads` 哈希一致：`95ea0bb8b6c3be3df9c9ee1107f18081da8ff4637beee718112ec9f29ac929ca`（24 个文件）。
- 每站 17 篇主文章 + 2 个文章译文（`half-full-and-liubai.en.md` / `.ko.md`），5 件主作品 + 2 个作品译文（`wooden-stool-repair.en.md` / `.ko.md`），35 条小笺；四站 `AGENTS.md` 均含 `translationOf` 译文约定（各主题 manifest 不同故指南哈希不要求相同）。
- 源文件与生产线上验证（四站）：
  - `/en/posts/half-full-and-liubai/`：200，英文标题 / 正文，`h1=1`，不含中文主正文，含 Colophon 署名；`/ko/` 同理为韩文译文（Fuwari 主题站支持 `ko`；Sphere / Cactus / Template 未声明 `ko` 外壳，按契约不生成 `/ko/` 页面）。
  - `/en/projects/wooden-stool-repair/`：200，英文标题 / 正文 / 两张项目正文图片（HTTP 200）、本地化时段 `Sep 2026 — Sep 2026`、`h1=1`、署名；`/ko/` 韩文译文同理。
  - 回退：`/en/posts/grandfathers-plane/`、`/ko/posts/grandfathers-plane/`（Fuwari）、`/en/projects/wooden-chair-repair/` 显示主语言中文标题/正文且正文图片仍加载。
  - `/en/archive/` 与 `/ko/archive/`（支持语言）使用当前语言标题且不重复主条目；`/en/rss.xml`、`/ko/rss.xml` 使用译文标题且不含 `.en` / `.ko` 路径；`/en/projects/` 使用英文作品标题；译文文件无独立路由（`/en/posts/half-full-and-liubai.en/` 404）；sitemap 不含译文文件名。
  - 最新 Actions（验收时）：demo `407c40f` run `50339137570` success、cactus `4e85274` run `50339156655` success、sphere `cfe4549` run `50339169632` success、fuwari `6584b6e` run `50339554047` success。
  - `verify-055.mjs all` 最终结果：`exit 0`，**202 项 ✓，0 项 ✗，ALL CHECKS PASSED**（含内容一致性、所有译文/回退路由、图片 200、RSS/归档/项目列表去重、译文无独立路由、sitemap 排除译文、四站最新 Actions success）。

## 双渠道验收证据

### 渠道一：真实生产浏览器（ego-browser，`https://colophonapp.pages.dev/app/`）

1. **既有文章 / 作品编辑（`colophon-fuwari`）**
   - 编辑 `half-full-and-liubai`：显示主语言「简体中文」与主题支持语言；添加 English 后标题/摘要/正文自动复制主语言，切换到「源码模式」只改英文标题/摘要/正文，保留 Markdown；再添加 한국어 并替换为韩文；保存到待发布显示 **3 处改动**（主条目 + 2 译文），点击发布提交 `eb0564d`（6 files: post 3 + project 3）。
   - 编辑 `wooden-stool-repair`：添加 English / 한국어 时富文本正文及两张图片 Markdown 路径（`/uploads/project-stool-wedge-2026-09-02.jpg`、`/uploads/project-stool-entryway-2026-09-03.jpg`）自动复制到新译文；保存后累计 **6 处改动**，一次发布写入全部文件。
2. **译文复制与删除、守卫**
   - 项目编辑器添加 `繁體中文` 译文后源码检查确认主语言正文与两张图片路径完整复制；点击「删除这个译文」经确认后译文标签移除。
   - 修改状态触发离开守卫弹窗「还有未保存的修改 / 取消 / 放弃并离开 / 保存并离开」；点击取消留在编辑页，再次离开选择放弃并离开回到列表；未产生远端改动。
   - 删除带译文主条目确认提示：生产验证 `删除《半满，和一点留白》？这会同时删除它的 2 个译文版本，发布后才会真正消失。`；取消后数据保留。
3. **新建带译文条目与冲突处理**
   - 新建临时文章 `tmp-055-acceptance`（主语言 zh_CN，正文含 Markdown 图片）与临时作品 `tmp-055-project`（主语言 zh_CN，正文含图片），分别添加 English 译文；添加时源码检查确认标题/摘要/正文（含图片 Markdown）已自动复制；保存后 **4 处改动**。
   - 发布时遇到远端前进到 `cabc226` 的冲突弹窗，提示远端只改其他 1 个文件且无重叠，提供「稍后处理 / 合并并发布」；点击「合并并发布」成功提交 `64d6769`（4 files），未覆盖远端。
   - 临时文章在 `colophon-fuwari` 博客列表删除并发布（`a0e7ed3`，delete 2 files）；临时作品记录已由 MCP 删除；最终四站内容哈希恢复到一致状态。

### 渠道二：真实 Colophon MCP（生产仓库）

- 使用持久 stdio JSON-RPC 客户端启动 `~/.config/colophon-mcp/server.mjs`，经代理访问 GitHub；对 `colophon-demo`、`colophon-cactus`、`colophon-sphere`（随后对 `colophon-fuwari` 统一 `AGENTS.md`）执行：
  - `get_site` 读取当前状态；`upsert_post` / `upsert_project` 传入 `lang: "zh_CN"` 与 `translations.en/ko`（仅翻译标题/摘要/正文与正文图片路径），对四站内容逐字一致。
  - `validate`：每站 `errors=0 warnings=0`；`preview_changes` 每站 `total=7`（`post:3` 主条目 + en + ko、`project:3` 主条目 + en + ko、`agentGuide:1`）；`publish(confirm:true)` 成功：demo `90866be`、cactus `d172082`、sphere `03269dd`、fuwari `cabc226`。
  - 落盘后四站译文文件与浏览器工作台生成文件字节一致（源内容哈希一致），验证 MCP / Web 共用同一 Core 入口。
- 删除与正反向边界（在临时作品 `tmp-055-project` 上）：
  - `get_site` 返回作品 `translations.en` 完整译文；缺少 `confirm` 调用 `delete_content` 被协议层拒绝：`MCP error -32602: Input validation error: Invalid literal value, expected true at confirm`，无改动产生。
  - `delete_content(confirm:true)` 暂存 1 条逻辑删除；`preview_changes` `total=2`，同时列出 `project delete tmp-055-project` 与 `project delete tmp-055-project locale=en`，与最终提交一致；`publish(confirm:true)` 提交 `6584b6e`（files=2）。
  - 此前单元测试另覆盖：局部译文 patch 保留省略字段、`null` 删除译文、删除主条目连带译文、会话新增译文不生成远端删除、未发布草稿删除清理全部译文路径。

## 独立对抗式复审与残余

- 第一轮只读 subagent 复审结论 FAIL，High / Medium / Low 问题均已在 `afd9cb0` / `0a99e26` / 模板 `a38b5bc` 修复并复测（详见 [acceptance-0.5.4](./acceptance-0.5.4.md) 对应章节）。
- 残余 Low 说明：
  - 落地页通用 kit 布局检查的非阻断偏差属 `design-atelier.md` 记载的 Atelier 定制版式；已在 0.5.4 文档说明并更新 waivers。
  - 浏览器缓存 / Pages CDN 约 10 分钟缓存是既有平台行为，验收中通过过期后重载 / CDP 绕缓存确认服务端产物正确。
- 第二轮只读复审（2026-12-19，修复与文档完成后）：**PASS**。确认第一轮 8 项问题（High 工作台主题预览、Medium 落地页懒加载 / 项目 tags / checker 韩文与项目标签覆盖 / 版本文档与验收资产、Low 组合筛选空态 / 删除译文提示 / MCP 删除边界）全部关闭；无新增 High / Medium 或必须修复项、无修复回归；复核 Core 266 / MCP 67 / Web 79 tests、`sync:kit:check`、`check:theme all` 与模板仓 `a38b5bc` 同步一致；复审为非阻塞观察记录：暗图 load 后 eager 预加载是为无闪烁的有意取舍，生产外部检查证据来自本验收文档记录。

## 结论

**0.5.5 PASS**：工作台与 MCP 双渠道均完成逐条多语言正向/负向验收，四主题 checker、本地测试与构建、真实生产四站线上路由与内容一致性全部通过；0.5.4 / 0.5.5 达到退出条件，可进入 0.6.0。
