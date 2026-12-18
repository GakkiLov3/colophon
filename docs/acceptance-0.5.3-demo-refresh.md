# 0.5.3 示例站刷新与主题地板能力验收

> 日期：2026-12-18。范围：0.6.0 开始前的示例站重建、Fuwari 许可协议移除、作品详情与页脚署名地板能力、MCP 作品正文修复、落地页主题链接与缩略图刷新。0.6.0 本身尚未开始。

## 1. 示例站与内容

| 项目 | 结果 |
|---|---|
| 删除测试仓 | `GakkiLov3/colophon-051-test`、`GakkiLov3/colophon-04-test` 已删除；GitHub API 复核均 404 |
| `colophon-fuwari` | 已取消归档（`archived=false`、`has_pages=true`、`default_branch=main`），迁移为 Colophon Fuwari 主题演示站并部署成功 |
| 四个示例站 | `colophon-demo`（Fuwari）、`colophon-fuwari`（Fuwari）、`colophon-cactus`、`colophon-sphere` |
| 人物与内容 | 四站统一为林小满「半满」：17 篇文章、5 个作品、35 条小笺、同一份 `profile.json` 与 `about.md`；女性甜美头像 `/uploads/milo-avatar-2026-06-10.jpg`；小笺 `note-2026-12-08` 已中性化 |
| 图片 | 24 张（14 张初始头像 / 横幅 / Logo / 封面 + 10 张作品过程图），全部通过 magpie 调用 `minimax-cn/MiniMax-H3-Image` 生成；四站 `public/uploads` 仅保留这 24 个文件 |
| 内容一致性 | 四站 `src/content/{posts,projects,notes,spec}` + `src/data/profile.json` 树哈希均为 `9c4694852d11dd6e6c03c887b868c631e09e2f735e03091b04382e80cf55a18c`；`public/uploads` 树哈希均为 `95ea0bb8b6c3be3df9c9ee1107f18081da8ff4637beee718112ec9f29ac929ca` |
| 作品正文 | 5 个作品均含多段 Markdown 过程记录与 2 张穿插过程图；四站一致 |

内容与设置通过 Colophon MCP 暂存、`validate`（0 errors / 0 warnings）、预览后 `publish(confirm=true)`；`about.md` 刷新、主题文件同步与旧 uploads 清理因 MCP 无对应工具，按已知例外直接提交（四站 finalize 提交：`944309b`、`868845c`、`0c10183`、`d726d11`）。

最终内容提交与 Actions：

| 站点 | 最终内容提交 | Actions run | 结果 |
|---|---|---|---|
| `colophon-demo` | `4b0c3cd7` | `50322853235` | success |
| `colophon-sphere` | `1932eb2b` | `50322938974` | success |
| `colophon-cactus` | `d8bb1d38` | `50323025341` | success |
| `colophon-fuwari` | `c0e2fcf5` | `50323110596` | success |

## 2. 主题地板能力

- **移除许可协议**：`colophon-themes` `525dec9` 彻底删除 Fuwari 文章许可协议卡片组件、配置、类型、i18n key 及样式变量（删除 `src/components/misc/License.astro`）。
- **作品详情地板能力**：`colophon-themes` `0588f4a` 为 Fuwari、Cactus、Sphere、Template 统一 `/projects/<slug>/` 详情路由，使用共享 Markdown 管线渲染完整正文（多图、标题、提示块、公式、代码等与文章一致）；列表卡片链接到详情；`capabilities.provides` 必有 `projects.detail`；checker 注入富正文 fixture 并在根路径、子路径、默认语言与 `en` 外壳下验证详情页、图片、回链、外链安全属性与唯一 `h1`。
- **Powered by Colophon 地板能力**：新增共享 `_shared/ColophonCredit.astro`，同步到四主题；每页（含 404、小笺空态、作品详情）显示 `Powered by Colophon` 并链接 `https://colophonapp.pages.dev/`，旧 `Powered by Astro & Fuwari` 移除；checker 全覆盖。
- **模板仓**：`GakkiLov3/colophon-theme-template` 同步 `b787c3d`，Actions run `50320210615` success。
- **校验**：`pnpm sync:kit:check`（各主题 19 个共享文件）与 `pnpm check:theme all` 全 PASS。
- **文档**：`colophon-themes` `THEMES.md` / `README*.md` / `CONTRIBUTING*.md` 与主仓 `AGENTS.md §8` 写明作品详情与页脚署名为地板能力；`AGENTS.md §9` 与主题文档写明主题卡链接固定指向各自主题示例站。

## 3. MCP 作品正文修复

验收中发现 `upsert_project` 的 MCP inputSchema 与 `UpsertProjectInput` 未接收 `body`，导致作品正文写入为空。已修复：

- `mcp/src/server.ts` 增加 `body` schema 与描述；`mcp/src/session.ts` 的 `UpsertProjectInput` 增加 `body`，更新时 `input.body ?? base.body`（省略保留原文，空字符串可清空）。
- 单测补充创建、部分更新保留正文、显式更新正文、MCP 预览正文断言；`pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test`：63 passed。
- 主仓提交 `e2311e3`。
- 重新构建 standalone 并同步本机 magpie 安装 `~/.config/colophon-mcp/server.mjs`：SHA-256 `e7dddcf7f371249a1fb077e4173adbc1e78b1aa15a4574cd48567475410c94f9`，`--version` 为 `0.5.3`，`listTools()` 16 个且含 `upsert_project.body`；`magpie library sync` 通过。
- 四站重新通过 MCP `upsert_project` 发布 5 个作品正文（各站 `preview total=5 kinds={"project":5}`，`validate` 0/0；提交 `4b0c3cd7`、`1932eb2b`、`d8bb1d38`、`c0e2fcf5`）。

## 4. 落地页

- 三张主题卡 `href` 固定对应主题示例站：Fuwari → `https://gakkilov3.github.io/colophon-fuwari/`、Sphere → `colophon-sphere`、Cactus → `colophon-cactus`；hero「看一个真实站点」仍指向可换主题的 `colophon-demo`。主仓 `a7e1cc5`、`colophon-themes` `211f8e3` / `8a2cc5a`（`themes.json#demo` 与 Fuwari `.site.json#demo` 同步）。
- 三张主题缩略图从线上林小满示例站抓取（1440×900；抓图前清空 `localStorage` / `sessionStorage`，设置默认中文与浅色），替换 `web/public/landing/theme-{fuwari,sphere,cactus}.png`，主仓 `8ba987f`。
- `cd web && pnpm build` 通过；`copy-lint` 0 FAIL / 2 WARN（既有文案提示）；`wrangler pages deploy dist --project-name colophonapp` 生产部署完成（`c27c47e2`）。
- 生产核对：`https://colophonapp.pages.dev/` 三张主题卡链接正确；`/landing/theme-{fuwari,sphere,cactus}.png` 均 HTTP 200 且 SHA-256 与本地文件逐一相同；浏览器滚动到主题区后三图 `complete=true`、`naturalWidth=1440`、`naturalHeight=900`。

## 5. 双渠道验收证据

### MCP 渠道

- 四站内容（图片、文章、小笺、作品、资料、设置）均由 MCP 暂存、预览、`publish(confirm=true)` 发布；作品正文修复后再次由 MCP 发布 5 篇正文。
- 最终 `src/content/{posts,projects,notes,spec}`、`profile.json`、`uploads` 四站树哈希一致；5 个作品各含 2 张 `/uploads/project-*` 图片且文件存在。
- `verify-sites.mjs content`：全部检查通过。

### 真实浏览器渠道（ego-browser）

- 使用生产浏览器访问四站 `/projects/wooden-chair-repair/`：`h1=1`、正文两张项目图加载成功（`naturalWidth=1536`）、正文文本 `Powered by Colophon` 链接、无旧 `Powered by Astro/Fuwari`、无许可协议卡片文案；四站 `/projects/` 列表到详情链接存在。
- 使用生产浏览器访问 `https://colophonapp.pages.dev/`：三张主题卡链接分别指向 `colophon-fuwari` / `colophon-sphere` / `colophon-cactus`，主题缩略图全部加载并显示林小满站点画面。
- 浏览器任务空间已 `finish({keep:[]})`。

### HTTP / 构建渠道

- `verify-sites.mjs live` 全部通过：四站首页、`/about/`、`/projects/`、5 个作品详情页、项目图片、`/notes/`（含中性化小笺）、`/en/` 及 `/en/projects/wooden-chair-repair/` 均 200；每页唯一 `h1`、页脚 `data-colophon-credit` 与 `Powered by Colophon` 链接存在、无 `CC BY-NC-SA` 许可卡片标记；四站最新 Actions 最新 run 均 success。
- 旧头像 `milo-avatar-2026-06-08.jpg`、旧 starter uploads、`.gitkeep` 已从四站清理；删除的两个测试仓 API 复核 404；`colophon-fuwari` `archived=false` 且 Pages 在线。

## 6. 结论

四个林小满示例站已统一并全部重新部署成功；主题层的地板能力（作品详情、页脚署名）与 Fuwari 许可协议移除已落地并通过四主题检查；MCP 作品正文修复已发布并与本机 magpie 安装同步；落地页 Fuwari 主题卡与三张缩略图已更新到生产。0.6.0 可在此之上开始。
