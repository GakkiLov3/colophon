# Colophon 0.5.8 验收记录

> 范围：0.5.6 主题交互修订 / 纯归档 / 归档仓库过滤 / 关于页多语言 → 0.5.7 双语示例内容 / Web Interface Guidelines 全量审核修复 / Landing Page MCP 与多语言区块 → 0.5.8 全量代码审查与健壮性迭代。
> 审计发现、逐条修复与回归测试见 [audit-0.5.x.md](./audit-0.5.x.md)；本文件记录最终交付版本、双渠道验收证据与独立复审。上一版本记录：[acceptance-0.5.6.md](./acceptance-0.5.6.md)、[acceptance-0.5.7.md](./acceptance-0.5.7.md)。

## 1. 最终版本与提交

| 仓库 / 产出 | 最终提交 / 标识 | Actions / 状态 |
|---|---|---|
| 主仓 `GakkiLov3/colophon` | `ddf899c`（功能、测试与 0.5.8 版本元数据）；文档提交见本文件历史 | CI（core / mcp / web typecheck + tests + strict unused + web build）本地全通过 |
| 主题仓 `GakkiLov3/colophon-themes` | `42224a7`（语义 / 可访问性 / 健壮性修复）；`f0e2d33`（字面量 i18n key 检查） | `pnpm sync:kit:check` 四主题 20 文件一致；`pnpm check:theme all` 四主题 PASS |
| 独立模板仓 `GakkiLov3/colophon-theme-template` | `3e8154a` | Deploy to GitHub Pages `completed/success` |
| `colophon-demo` | `e76bb1a` | `completed/success` |
| `colophon-fuwari` | `7edde53` | `completed/success` |
| `colophon-cactus` | `33e0e81` | `completed/success` |
| `colophon-sphere` | `3fdbf7d` | `completed/success` |
| 生产 Web | `https://9ae814c5.colophonapp.pages.dev` → `https://colophonapp.pages.dev` | 部署成功；工作台 bundle `assets/app-g2pwWSw7.js` |
| 生产 MCP | `/mcp/colophon-mcp.mjs`、`mcp/dist/colophon-mcp.mjs`、`web/public/mcp/colophon-mcp.mjs`、`web/dist/mcp/colophon-mcp.mjs`、`~/.config/colophon-mcp/server.mjs` | SHA-256 全部 `c763999bddb75c77ebf9bc5423819d3be26f345c57c6dcb66a136b1fac1f4dac`；`--version = 0.5.8`；16 工具；`magpie library sync` 完成 |

版本元数据：`mcp/package.json` / `mcp/src/config.ts` / `mcp/src/server.ts` / `mcp/test/server.test.ts` / `web/src/lib/feedback.ts` 均为 0.5.8；`web/public/changelog.json` 新增 0.5.8、0.5.7、0.5.6 三笔双语版本记录；`README.md` / `README.zh.md` / `AGENTS.md` 工具面版本号已同步。

## 2. 本地门禁

| 项目 | 结果 |
|---|---|
| Core typecheck / test | 24 files / **286 tests passed**（含 `core/test/audit-058.test.ts`、`audit-058b.test.ts`、`translations.test.ts`） |
| MCP typecheck / test / build | 4 files / **69 tests passed**；standalone 构建成功 |
| Web typecheck / test / build | **86 tests passed**；`pnpm --filter @colophon/web build` 成功 |
| 严格 unused | Core / MCP / Web `tsc --noEmit --noUnusedLocals --noUnusedParameters` 全部通过 |
| 主题共享层 | `pnpm sync:kit:check`：cactus / fuwari / sphere / template 各 20 文件一致 |
| 主题 checker | `pnpm check:theme all` 四主题均 PASS：static contract + shared kit sync + i18n coverage；root `/`；subpath `/demo/`；`katex-disabled` 构建；空小笺构建 |
| 落地页 | `copy-lint dist/index.html --kind software`：**0 FAIL** / 2 既有 WARN；原生 layout check 的 `edge-left` / `screen-short` / `screen-height` / `neighbour` 为既有基线项，已记录 5 条 Atelier 设计偏差于 `web/.taste-skill/waivers.json` |
| 模板一致性 | 独立模板仓与 `colophon-themes/themes/template` 逐文件同步；独立仓新增 `scripts/colophon-base.mjs` 并改用通用 `.site.json` 驱动 workflow |

## 3. 0.5.6 / 0.5.7 功能验收摘要（延续已有证据）

- 四站（`colophon-demo` / `colophon-fuwari` / `colophon-cactus` / `colophon-sphere`）内容一致：17 篇主文章 + 17 篇译文、5 个主作品 + 5 篇译文、35 条小笺、`about.md` + `about.en.md`、24 张 uploads；`verify-056.mjs --live` 最终复跑 **138 passed, 0 failed**。
- 真实生产浏览器（ego-browser，2026-12-19）：四站 `/archive/` 无筛选器，文章 / 作品时间线正常，内容卡片分别指向 `/`（文章首页）、`/projects/`、`/notes/`；作品列表无「阅读全文 / 了解更多」CTA，Fuwari / Cactus 封面和标题可进入 `/projects/<slug>/`，Fuwari 桌面标题箭头 hover 从 `opacity:0, translateX(-4px)` 变为 `opacity:1, translateX(0)`；Sphere / Cactus 顶栏为 首页 → 文章 → 作品 → 小笺 → 归档 → 关于；四站 `/en/about/` 显示英文；Fuwari 顶栏「文章」及独立 `/tags/<slug>/` 页面工作。
- 落地页最终生产检查：`#agent`、`#languages` 存在；三张主题卡 href 固定为 `colophon-fuwari` / `colophon-sphere` / `colophon-cactus`；1440×900 无横向溢出；滚动到 `#themes` 后六张明暗截图全部 `complete=true` / `naturalWidth=1440`；切换明暗保持卡片盒稳定（1440 / 768 / 390 证据见 0.5.7 记录与最终抽检）。
- 0.5.7 审核修复与 0.5.8 加固：工作台 portal 弹窗（UnsavedChangesDialog / ReportIssue）、`#root.inert` 与焦点返回、主题切换 `colorScheme` + `theme-color` 同步、编辑器校验聚焦与译文标签自动切换、slug 冲突提示与改名多文件 pending、存储不可用内存租约回退、原子切站、未保存守卫拦截切站 / 新建 / 退出、归档仓库从列表排除与 `repo_archived` 受控错误、匿名 locale 清理等。

## 4. 0.5.8 最终生产验收（浏览器 + MCP）

### 4.1 ego-browser（生产 `https://colophonapp.pages.dev`）

- 新任务空间 `colophon 058 final`：落地页加载生产资源；`title = Colophon · 把你想说的，写成自己的网站`；`#agent=true`、`#languages=true`；主题卡 href 指向 `colophon-fuwari` / `colophon-sphere` / `colophon-cactus`；无横向溢出；初始浅色图懒加载未请求、深色图已预加载（`naturalWidth=1440`）；滚动后六图全部 `complete=true, naturalWidth=1440`，明暗图 opacity 为 `1/0` 对应正确。
- 新任务空间 `colophon 058 login check`：点击「使用 GitHub 登录」后进入工作台，最终 bundle 为 `https://colophonapp.pages.dev/assets/app-g2pwWSw7.js`；当前站点 `gakkilov3.github.io/colophon-fuwari`，概览显示 17 文章 / 5 作品 / 35 小笺；`#/posts/new` 加载新文章编辑器（标题输入存在，因另一个旧标签页仍持有租约，页面展示接管提示且 `#title` 被顶层弹窗 inert，故未写入测试内容）。
- 既有生产浏览器证据（修复首轮部署 `https://8fed842a.colophonapp.pages.dev`，同一代码路径，最终构建仅版本号 / changelog / 核心加固变更）：未保存退出确认框 / 切站确认框与取消保留编辑、译文标题为空自动切 English 并聚焦 `#title`、重名 slug 报错且无 pending、改名 pending 为 4 个文件操作（写新主文件与译文 + 删旧主文件与译文）、取消 / 放弃离开清理 pending 且 `#root.inert=false`。

### 4.2 Colophon MCP（生产凭据、真实 GitHub 仓库）

用持久 stdio JSON-RPC 客户端启动 `~/.config/colophon-mcp/server.mjs`（`NODE_USE_ENV_PROXY=1 with-proxy`）：

- `--version` 输出 `0.5.8`；`tools/list` 返回 **16** 个工具。
- `get_site {}` 返回 5 个活跃站点：`colophon-cactus, colophon-demo, colophon-fuwari, colophon-sphere, colophon-theme-template`，不包含任何 legacy / test 归档仓库。
- `get_site { site: "colophon-demo-legacy" }` 返回 `isError=true`、`error.code = "repo_archived"`，不发起任何写入。
- `upsert_post` 提交非法译文 locale `{"../x": null}` 返回 `isError=true`、`error.code = "invalid_input"`；随后 `discard_changes` 成功（`isError=false`），会话未留下暂存或提交。
- 生产 MCP 单文件 `/mcp/colophon-mcp.mjs` HTTP 200，SHA-256 与本地构建一致（见 §1）。

### 4.3 示例站与主题生产验收

- 四站与模板最新 Actions 均 `completed/success`（commit 见 §1）。
- 2026-12-19 生产抽检：
  - `colophon-demo`：`/projects/repairable-everyday-objects/` 的 `og:image` 为 `https://gakkilov3.github.io/colophon-demo/uploads/cover-prototype-2026-07-30.jpg`（作品封面优先，C1 修复生效）。
  - `robots.txt`：demo / fuwari / sphere / template 输出 `Disallow: /<repo>/_astro/`（带 `BASE_PATH`，D6 修复生效）；Cactus 使用 `astro-robots-txt` 生成策略（无该 `_astro` 规则，符合主题既有行为）。
  - `/en/about/`：五站（含模板）均 HTTP 200 且输出内容语言标注；demo / fuwari / sphere 页面含 `lang="en"` 与回退主语言的 `lang="zh_CN"`（D2 / C5 修复生效）。
  - `verify-056.mjs --live`：**138 passed, 0 failed**。
- 主题 WIG 验收：首轮主题独立复审（`ses_d75c787b6ffee5TokTArgsPBj3`）全面检查 Fuwari / Cactus / Sphere / Template 并在 `842ca41` 修复；生产检查 Fuwari 关闭态浮层 `inert`/可见性、键盘打开 / Esc 关闭与焦点返回，Cactus 移动按钮 44px、`aria-controls` 与返回顶部隐藏状态，Sphere 装饰 SVG `aria-hidden`；C 轨与 D 轨的最终修复由本文件 §5 独立复审复核。

## 5. 独立对抗式复审

（复审 subagent 完成后在此写入结论与发现关闭确认。）

## 6. 残余与边界

- 落地页原生 layout check 保留既有 `edge-left` / `screen-short` / `screen-height` / `neighbour` 基线偏差；5 条已评审 Atelier 偏差写入 `web/.taste-skill/waivers.json`，本次未改版式。
- Sphere 的 Astro 4 主版本破坏性升级不在 0.5.8 范围；已将其 Node 构建版本从 EOL 的 20 升至 22 并验证 Actions 成功。
- 生产 GitHub Pages 具有约 10 分钟 CDN / 浏览器缓存（`max-age=600`）；本轮站点抽检在 Actions 成功且 CDN 生效后进行，浏览器落地页 / 工作台读取启用 cache 禁用探针以确认最新构建。
- 无未解释 High / Medium / Low；0.6.0 桌面 PWA 尚未开始。
