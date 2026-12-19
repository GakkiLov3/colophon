# Colophon 0.5.8 验收记录

> 范围：0.5.6 主题交互修订 / 纯归档 / 归档仓库过滤 / 关于页多语言 → 0.5.7 双语示例内容 / Web Interface Guidelines 全量审核修复 / Landing Page MCP 与多语言区块 → 0.5.8 全量代码审查与健壮性迭代。
> 审计发现、逐条修复与回归测试见 [audit-0.5.x.md](./audit-0.5.x.md)；本文件记录最终交付版本、双渠道验收证据与独立复审。上一版本记录：[acceptance-0.5.6.md](./acceptance-0.5.6.md)、[acceptance-0.5.7.md](./acceptance-0.5.7.md)。

## 1. 最终版本与提交

| 仓库 / 产出 | 最终提交 / 标识 | Actions / 状态 |
|---|---|---|
| 主仓 `GakkiLov3/colophon` | `ddf899c`（主体功能、测试与 0.5.8 版本元数据）；`3ad744c`（首轮独立复审发现的 E-02 / E-03 / E-05 / E-06 修复与回归测试）；`f0641b6`（第二轮复审发现的发布路径 `pendingBaseRef` 优先修复与回归测试）；最终文档提交见本文件历史 | CI（core / mcp / web typecheck + tests + strict unused + web build）本地全通过 |
| 主题仓 `GakkiLov3/colophon-themes` | `42224a7`（语义 / 可访问性 / 健壮性修复）；`f0e2d33`（字面量 i18n key 检查）；`648f75e`（模板 README / `scripts/colophon-base.mjs` 与独立模板仓同步） | `pnpm sync:kit:check` 四主题 20 文件一致；`pnpm check:theme all` 四主题 PASS；`check:theme template` PASS |
| 独立模板仓 `GakkiLov3/colophon-theme-template` | `353fe24`（补齐 C6 的 `colophonMarkdownLabels` 配置） | `completed/success` |
| `colophon-demo` | `dddb2d9`（同上） | `completed/success` |
| `colophon-fuwari` | `188129f`（同上） | `completed/success` |
| `colophon-cactus` | `7cdb9b2`（同上） | `completed/success` |
| `colophon-sphere` | `d1c7b6c`（同上） | `completed/success` |
| 生产 Web | `https://c49ac388.colophonapp.pages.dev` → `https://colophonapp.pages.dev` | 最终部署成功；工作台 bundle `assets/app-DWHiZw7J.js`（与本地 `web/dist` SHA-256 `3082e379678855f47b278f1d2bdb712747451a1854901e774233af51a343d01d` 一致）；历史部署 `8fed842a` 为 `app-BWnTJuUo.js`、`9ae814c5` 为 `app-g2pwWSw7.js`、`dcdceb94` 为 `app-hLuV53ik.js` |
| 生产 MCP | `/mcp/colophon-mcp.mjs`、`mcp/dist/colophon-mcp.mjs`、`web/public/mcp/colophon-mcp.mjs`、`web/dist/mcp/colophon-mcp.mjs`、`~/.config/colophon-mcp/server.mjs` | SHA-256 全部 `254c7b6f477062d76d8c8fcefb815342d6c64fb08b7af64a6d0598c62b4b8080`；`--version = 0.5.8`；16 工具；`magpie library sync` 完成 |

版本元数据：`mcp/package.json` / `mcp/src/config.ts` / `mcp/src/server.ts` / `mcp/test/server.test.ts` / `web/src/lib/feedback.ts` 均为 0.5.8；`web/public/changelog.json` 新增 0.5.8、0.5.7、0.5.6 三笔双语版本记录；`README.md` / `README.zh.md` / `AGENTS.md` 工具面版本号已同步。

## 2. 本地门禁

| 项目 | 结果 |
|---|---|
| Core typecheck / test | 24 files / **288 tests passed**（含 `core/test/audit-058.test.ts` 新增 pages.yml / 分页过滤，`audit-058b.test.ts`、`translations.test.ts`） |
| MCP typecheck / test / build | 4 files / **70 tests passed**（新增译文 extra 部分补丁保留）；standalone 构建成功 |
| Web typecheck / test / build | **89 tests passed**（含 cache 嵌套形状、配额失败内存草稿归属、发布路径内存 base 优先）；`pnpm --filter @colophon/web build` 成功 |
| 严格 unused | Core / MCP / Web `tsc --noEmit --noUnusedLocals --noUnusedParameters` 全部通过 |
| 主题共享层 | `pnpm sync:kit:check`：cactus / fuwari / sphere / template 各 20 文件一致 |
| 主题 checker | `pnpm check:theme all` 四主题均 PASS：static contract + shared kit sync + i18n coverage；root `/`；subpath `/demo/`；`katex-disabled` 构建；空小笺构建 |
| 落地页 | `copy-lint dist/index.html --kind software`：**0 FAIL** / 2 既有 WARN；原生 layout check 的 `edge-left` / `screen-short` / `screen-height` / `neighbour` 为既有基线项，已记录 5 条 Atelier 设计偏差于 `web/.taste-skill/waivers.json` |
| 模板一致性 | 独立模板仓与 `colophon-themes/themes/template` 逐文件一致（除 `.github`）；`README.md` 与 `scripts/colophon-base.mjs` 已双向同步；独立仓使用通用 `.site.json` 驱动 workflow |

## 3. 0.5.6 / 0.5.7 功能验收摘要（延续已有证据）

- 四站（`colophon-demo` / `colophon-fuwari` / `colophon-cactus` / `colophon-sphere`）内容一致：17 篇主文章 + 17 篇译文、5 个主作品 + 5 篇译文、35 条小笺、`about.md` + `about.en.md`、24 张 uploads；`verify-056.mjs --live` 最终复跑 **138 passed, 0 failed**。
- 真实生产浏览器（ego-browser，2026-12-19）：四站 `/archive/` 无筛选器，文章 / 作品时间线正常，内容卡片分别指向 `/`（文章首页）、`/projects/`、`/notes/`；作品列表无「阅读全文 / 了解更多」CTA，Fuwari / Cactus 封面和标题可进入 `/projects/<slug>/`，Fuwari 桌面标题箭头 hover 从 `opacity:0, translateX(-4px)` 变为 `opacity:1, translateX(0)`；Sphere / Cactus 顶栏为 首页 → 文章 → 作品 → 小笺 → 归档 → 关于；四站 `/en/about/` 显示英文；Fuwari 顶栏「文章」及独立 `/tags/<slug>/` 页面工作。
- 落地页最终生产检查：`#agent`、`#languages` 存在；三张主题卡 href 固定为 `colophon-fuwari` / `colophon-sphere` / `colophon-cactus`；1440×900 无横向溢出；滚动到 `#themes` 后六张明暗截图全部 `complete=true` / `naturalWidth=1440`；切换明暗保持卡片盒稳定（1440 / 768 / 390 证据见 0.5.7 记录与最终抽检）。
- 0.5.7 审核修复与 0.5.8 加固：工作台 portal 弹窗（UnsavedChangesDialog / ReportIssue）、`#root.inert` 与焦点返回、主题切换 `colorScheme` + `theme-color` 同步、编辑器校验聚焦与译文标签自动切换、slug 冲突提示与改名多文件 pending、存储不可用内存租约回退、原子切站、未保存守卫拦截切站 / 新建 / 退出、归档仓库从列表排除与 `repo_archived` 受控错误、匿名 locale 清理等。

## 4. 0.5.8 最终生产验收（浏览器 + MCP）

### 4.1 ego-browser（生产 `https://colophonapp.pages.dev`）

- 新任务空间 `colophon 058 final`：落地页加载生产资源；`title = Colophon · 把你想说的，写成自己的网站`；`#agent=true`、`#languages=true`；主题卡 href 指向 `colophon-fuwari` / `colophon-sphere` / `colophon-cactus`；无横向溢出；初始浅色图懒加载未请求、深色图已预加载（`naturalWidth=1440`）；滚动后六图全部 `complete=true, naturalWidth=1440`，明暗图 opacity 为 `1/0` 对应正确。
- 2026-12-19 最终部署 `https://c49ac388.colophonapp.pages.dev` / 生产 `https://colophonapp.pages.dev` 的浏览器抽检（ego-browser 任务空间 `colophon 058 final2`，禁用缓存并带 no-cache 头，1440×900）：落地页 `#agent=true`、`#languages=true`、三张主题卡 href 为 `colophon-fuwari` / `colophon-sphere` / `colophon-cactus`、无横向溢出；滚动到 `#themes` 后六张截图全部 `complete=true, naturalWidth=1440`，初始浅色图 opacity `1` / 深色图 opacity `0`；点击明暗切换后 light/dark opacity 翻转为 `0/1/0/1/0/1`，主题卡矩形前后完全一致（`stable=true`）；`/app/` 实际加载最终 bundle `https://colophonapp.pages.dev/assets/app-DWHiZw7J.js`（网络抓取 SHA-256 与本地 `web/dist` 一致），页面到达 GitHub 登录入口；该次点击登录后浏览器侧出现「连不上 GitHub，检查网络后重试。」网络失败，未能完成最终部署上的已登录工作台写入交互，故不把登录后浏览器证据记到最终 bundle 上。
- 历史生产部署的已登录工作台浏览器证据（与最终构建的差异仅版本 / 复审修复）：部署 `8fed842a` 加载 `assets/app-BWnTJuUo.js`，实测未保存退出确认框 / 切站确认框与取消保留编辑、译文标题为空自动切 English 并聚焦 `#title`、重名 slug 报错且无 pending、改名 pending 为 4 个文件操作（写新主文件与译文 + 删旧主文件与译文）、取消 / 放弃离开清理 pending 且 `#root.inert=false`；部署 `9ae814c5` 加载 `assets/app-g2pwWSw7.js`，登录后进入 `colophon-fuwari` 工作台概览（17 文章 / 5 作品 / 35 小笺）并打开 `#/posts/new` 编辑器（因另一旧标签页持有租约，`#title` 被顶层接管弹窗 inert，未写入测试内容）。最终 `DWHiZw7J` 构建上的交互依赖单元 / 回归测试与上述真实生产路径证据，最终部署已复测落地页、bundle 一致性、登录入口、MCP、站点与主题门禁。

### 4.2 Colophon MCP（生产凭据、真实 GitHub 仓库）

用持久 stdio JSON-RPC 客户端启动 `~/.config/colophon-mcp/server.mjs`（`NODE_USE_ENV_PROXY=1 with-proxy`）：

- `--version` 输出 `0.5.8`；`tools/list` 返回 **16** 个工具。
- `get_site {}` 返回 5 个活跃站点：`colophon-cactus, colophon-demo, colophon-fuwari, colophon-sphere, colophon-theme-template`，不包含任何 legacy / test 归档仓库。
- `get_site { site: "colophon-demo-legacy" }` 返回 `isError=true`、`error.code = "repo_archived"`，不发起任何写入。
- `upsert_post` 提交非法译文 locale `{"../x": null}` 返回 `isError=true`、`error.code = "invalid_input"`；随后 `discard_changes` 成功（`isError=false`），会话未留下暂存或提交。
- 生产 MCP 单文件 `/mcp/colophon-mcp.mjs` HTTP 200，SHA-256 与本地构建一致（见 §1）。

### 4.3 示例站与主题生产验收

- 四站与模板最新 Actions 均 `completed/success`（`dddb2d9` / `188129f` / `7cdb9b2` / `d1c7b6c` / `353fe24`，commit 见 §1）。复审后更新的站点配置已重新构建并成功部署；`verify-056.mjs --live` 再次 **138 passed, 0 failed**。
- 2026-12-19 生产抽检：
  - `colophon-demo`：`/projects/repairable-everyday-objects/` 的 `og:image` 为 `https://gakkilov3.github.io/colophon-demo/uploads/cover-prototype-2026-07-30.jpg`（作品封面优先，C1 修复生效）。
  - `robots.txt`：demo / fuwari / sphere / template 输出 `Disallow: /<repo>/_astro/`（带 `BASE_PATH`，D6 修复生效）；Cactus 使用 `astro-robots-txt` 生成策略（无该 `_astro` 规则，符合主题既有行为）。
  - `/en/about/`：五站（含模板）均 HTTP 200 且输出内容语言标注；demo / fuwari / sphere 页面含 `lang="en"` 与回退主语言的 `lang="zh_CN"`（D2 / C5 修复生效）。
  - `verify-056.mjs --live`：**138 passed, 0 failed**。
- 主题 WIG 验收：首轮主题独立复审（`ses_d75c787b6ffee5TokTArgsPBj3`）全面检查 Fuwari / Cactus / Sphere / Template 并在 `842ca41` 修复；生产检查 Fuwari 关闭态浮层 `inert`/可见性、键盘打开 / Esc 关闭与焦点返回，Cactus 移动按钮 44px、`aria-controls` 与返回顶部隐藏状态，Sphere 装饰 SVG `aria-hidden`；C 轨与 D 轨的最终修复由本文件 §5 独立复审复核。

## 5. 独立对抗式复审

### 5.1 首轮独立复审（`ses_d7590b0e4ffeJP6PI1v6p7mwLL`）：FAIL

首轮独立只读复审确认本地门禁全绿、生产 MCP SHA 与文档一致，且 E-01 / E-04 / E-07 / E-08、C1 / C4 / C5 / C7 / C8、D1 / D3 / D4 / D6 / D8 / D9 等已被验证正确，但指出 6 项未闭环：

1. **Medium E-02**：`mcp/src/session.ts#mergeTranslationPatch` 重写译文时未复制 `previous.extra`，MCP 部分补丁会丢译文专属 frontmatter 字段。→ 已复制 `extra` 并新增文章 / 作品 partial patch 回归测试（MCP 70 tests）。
2. **Medium E-03**：`deleteNote`、`applyPublishRemote`、`restorePending` 在配额写失败后仍可能读旧 storage，覆盖内存草稿。→ 统一为持有租约时以 `pendingRef` / `pendingBaseRef` 为事实来源，takeover 显式从 storage 刷新；新增 `pendingSourceFollowsMemory` / `choosePendingSnapshot` 与回归测试（Web 88 tests）。
3. **Low E-05**：`isDeployRun` 在 `path` 存在时忽略 `name`，且 `getRunForCommit` 用过滤后的 runs 长度提前结束分页。→ 改为路径或名称匹配、分页判断使用原始页长度；新增两条 Core 测试（Core 288 tests）。
4. **Low C6**：五个已部署示例 / 模板站的 `astro.config.*` 仍传旧 `{ videoTitle }`，未启用 `colophonMarkdownLabels`，且模板 README / scripts 未与独立模板仓同步。→ 已重新同步五站配置、主题模板 README 与 `scripts/colophon-base.mjs`，提交 `dddb2d9` / `188129f` / `7cdb9b2` / `d1c7b6c` / `353fe24` / `648f75e`。
5. **Low E-06**：cache 校验未覆盖 `state.broken` 与 posts / projects / notes / profile social 元素形状。→ 新增嵌套字段校验与多条缓存回归测试。
6. **Low 文档 / 复审占位**：审计与验收文档在复审未通过前写成了已闭环且复审章节为空。→ 代码与站点修复完成后更新本文档、`docs/audit-0.5.x.md` 与最终复审结论，再由新一轮独立只读 subagent 复核。

### 5.2 第二轮独立复审（`ses_d757dade8ffeb3Un93iMVM6JIw`）：FAIL（2 Low）

第二轮独立只读复审确认首轮 6 项主修复、门禁、生产 MCP 哈希、五站配置与既有地板抽检均通过，但发现 2 个 Low 级问题：

1. **E-03 同类的发布路径残留**：`publishNow` 与 `finishPublish` 仍先读 `readPendingBase(...) ?? pendingBaseRef.current`，配额失败后内存 base 前进到 B 时会用旧 A 作为 `expectedParentSha`，导致无效冲突循环或把旧 base 写回。→ 新增 `selectPendingBaseForDraft`，两处改为持有租约时内存 base 优先（失租约分支继续读取共享 storage），并新增回归测试；Web 89 tests 通过。
2. **文档中的生产浏览器 bundle 证据不准确**：文档把旧 bundle `app-g2pwWSw7.js` / `app-hLuV53ik.js` 的浏览器证据混写到最终部署；且 `8fed842a` 实际加载 `app-BWnTJuUo.js`。→ 已如实区分各部署 assets，对最终部署 `c49ac388` 补记当前浏览器抽检（落地页、明暗切换、bundle 一致性、登录入口；登录时浏览器出现 GitHub 网络失败如实记录），并将已登录工作台交互证据明确归到 `8fed842a` / `9ae814c5`。

### 5.3 第三轮独立复审（`ses_d756eccefffeMxqkdDpZVzJ8Bs`）：PASS

在修复提交 `f0641b6`、最终部署 `c49ac388` 与文档更新（HEAD `8a46d45`）后，由全新只读 subagent 复核，结论 **PASS — no blocking findings**：

- **第二轮 2 Low 关闭**：确认 `selectPendingBaseForDraft` 在 `finishPublish` 与 `publishNow` 初始 `expectedParentSha` 的接线正确，失租约分支仍共享 storage 优先；Web 89 tests 通过（测试为 helper 级契约 + 调用点核对）。生产 `/app/` 直接网络核验加载 `app-DWHiZw7J.js`，抓取 SHA-256 `3082e379…d01d` 与本地 `web/dist` 一致；文档已准确区分最终部署与历史部署的浏览器证据，最终部署登录尝试网络失败已如实披露，无虚构的已登录最终 bundle 声明。
- **此前全部发现保持关闭**：E-02（MCP partial patch 保留 translation extra）、E-03（内存草稿 / base 优先，takeover 重读共享 storage）、E-05（path/name 匹配与原始页长度分页）、E-06（cache 嵌套形状校验）、E-01 / E-04 / E-07 / E-08，C1 / C4 / C5 / C6 / C7 / C8 与 D1 / D3 / D4 / D6 / D8 / D9；五站配置与模板一致，`verify-056.mjs --live` **138 passed, 0 failed**，线上 `/en/about/`、sitemap、项目详情 `og:image`、`robots.txt` 抽检通过，五站 Actions `completed/success`，主仓与主题仓远端 HEAD 与本地一致且 CI success。
- **最终门禁复核**：Core 24 files / 288 tests、MCP 4 files / 70 tests、Web 89 tests 全通过，三包 typecheck + strict unused 通过；生产 MCP 哈希与全部本地副本一致且 `--version = 0.5.8`，16 工具；工作区干净。
- **接受的残余**：落地页版式检查保留 5 条已评审 Atelier 基线偏差；Sphere Astro 4 主版本升级明确留待后续；GitHub Pages 约 10 分钟缓存行为已记录。第三轮审查者未重新执行全量 `check:theme all` 或浏览器自动化（只读范围），依据主题契约 CI、五站 Actions、线上 HTTP 与 `sync:kit:check` / `verify-056` 结果，并与前两轮本地记录互证。

## 6. 残余与边界

- 落地页原生 layout check 保留既有 `edge-left` / `screen-short` / `screen-height` / `neighbour` 基线偏差；5 条已评审 Atelier 偏差写入 `web/.taste-skill/waivers.json`，本次未改版式。
- Sphere 的 Astro 4 主版本破坏性升级不在 0.5.8 范围；已将其 Node 构建版本从 EOL 的 20 升至 22 并验证 Actions 成功。
- 生产 GitHub Pages 具有约 10 分钟 CDN / 浏览器缓存（`max-age=600`）；本轮站点抽检在 Actions 成功且 CDN 生效后进行，浏览器落地页 / 工作台读取启用 cache 禁用探针以确认最新构建。
- 无未解释 High / Medium / Low；0.6.0 桌面 PWA 尚未开始。


## 7. 后续维护（2026-12-19）：GitHub Actions Node 24 运行时

GitHub Actions 日志提示 `Node.js 20 is deprecated`，原因是 workflow 中固定的 action 版本仍声明 Node 20 运行时（并非 Fuwari 或站点构建 Node 版本；构建阶段仍为 Node 22 / 24）。已将所有 Colophon 相关 workflow 的 action 统一升级到使用 Node 24 运行时的版本并固定 commit SHA：

- `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1`（v7.0.1）
- `actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`（v7.2.0）
- `pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115`（v6.1.1）
- `actions/configure-pages@45bfe0192ca1faeb007ade9deae92b16b8254a0d`（v6.0.0）
- `actions/upload-pages-artifact@184611a949513b20f61dfa428290541c8711cfdf`（v5.0.1，内部使用 Node 24 的 upload-artifact）
- `actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346`（v5.0.1）
- `oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6`（v2.2.0，原有 SHA 已是 Node 24）

涉及提交：主仓 `6cbc9a0`、主题仓 `1cb1ce5`（同时把主题 CI 的 Sphere 矩阵从 Node 20 升为 22 并固定 action SHA / 最小权限 / 超时）、`colophon-demo 769eef1`、`colophon-fuwari abbae3f`、`colophon-cactus 5bccf6b`、`colophon-sphere bf0bf64`、`colophon-theme-template f644dd4`，以及新建站点的骨架仓 `colophon-template a502394`（同步为同一份通用最小权限 workflow）。主仓 App CI、主题仓 Theme Contract CI、四站 Deploy 与模板仓 Actions 均已成功，日志中不再出现 `Node.js 20 is deprecated` 警告；`actions/deploy-pages` 自身的 `punycode` 提示属于 GitHub action 依赖输出。
