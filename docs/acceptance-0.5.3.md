# Colophon 0.5.3 验收记录（MCP 内容、媒体与站点能力扩展）

> 对应 [PLAN.md](../PLAN.md) §3.2；约束见 [AGENTS.md](../AGENTS.md) §5.1、§10。
> 按阶段独立只读 subagent 对抗式复审：Phase A → Phase B → Phase C；每阶段真实生产浏览器 + Colophon MCP 双渠道核对。

## 1. 交付范围

MCP 工具面由 0.5.1 的 10 个扩到 **16 个**：

- 既有 10 个：`list_templates`、`create_site`、`get_site`、`upsert_post`、`update_profile`、`update_options`、`validate`、`publish`、`get_status`、`discard_changes`。
- Phase A：`preview_changes`、`upsert_project`、`upsert_note`；扩展 `get_site`（`kind`/`slug`/`kinds` 过滤与单条读取）与 `list_templates`（languages/routes/supportsNotes/capabilities/options 元数据，不含主题目录路径）。
- Phase B：`upload_image`、`delete_content`。
- Phase C：`set_theme`。
- **不在 MCP**：历史回退 `rollback` / `rollbackTo` 继续只在浏览器工作台；不做 `delete_site`、任意文件读写、直接改 `.site.json` / workflow / 主题源码、通过 MCP 写 token 或统计 key、自动发布、服务端暂存。

### 1.1 Phase A —— 只读预览与内容补齐

- Core：`getThemeManifest`（拒绝非法目录、坏 base64 / 坏 manifest 为受控 `CoreError`）、`unsupported_capability` 错误码；扩展 `AGENTS.md` 指南与 `buildAgentConnectPrompt` 中英提示词。
- MCP session：`preview_changes`（无 pending 不触网；确定性字段前后值与将写入内容，图片不返回 base64）；`get_site` 过滤/单条/total，非法过滤组合在省略 site 时也先校验；`upsert_project`（局部更新、保留正文与扩展字段、自动 slug、`start`/`end` 空串清除）；`upsert_note`（仅 `date` + Markdown，拒绝 `tags/title/summary/description/cover`，主题不支持返回 `unsupported_capability`，自动 slug 与日期校验）；`list_templates` 元数据。
- Server：工具增至 13 个，instructions/描述双语更新，`preview_changes` 只读。
- 验证：Core **20 files / 251 tests**、MCP **3 files / 51 tests**、strict unused、MCP build；提交 `874fd4f`。真实生产 MCP 暂存/发布 `mcp-053a-acceptance-project` 与 `mcp-053a-acceptance-note`，commit `628c0f5c82ff57d0624ea12254de4adffb62eb3c`，Actions run `50282407898` success；真实生产站点 `/projects/` 与 `/notes/` 显示新作品/验收小笺，浏览器 `/notes/` 365 热力格、当天时间线与正文存在（`/tmp/colophon-053a/prod-a.json`）。
- 独立复审：`/tmp/colophon-audit/audit-053a-rereview.md` —— **PASS**（F1–F5 关闭；复审 session `ses_d7729e256ffeiwJMylwTdBm3xS`）。

### 1.2 Phase B —— 图片上传与受控删除

- Core：`validateImagePayload`、`prepareImageUpload`、`listUploadNames`、`deleteAgentChange`；图片仅 png/jpg/gif/webp/avif、真实魔数、≤5MB、拒绝 SVG；`uploadTitleSlug` 去连续点号；`resolveUploadDate` 严格真实日期（MCP 与直接 Core 调用共用）；`commitAgentChanges` 仅接受 `public/uploads/<合法文件名>` base64 与 `deleteAgentChange()` 用模块内 WeakSet 凭证生成的受控删除；任意 `content:null` / 伪造标记 / AGENTS / profile / site.json / uploads / notes 未启用 / 越界路径均拒绝。
- MCP：`upload_image` 暂存并在预览中返回名称、计划路径、字节数与 SHA-256（不回显 base64），重名 `-2/-3`；`delete_content` 必须 `confirm:true`，展示目标确认后才调用，删除未发布暂存新建仅撤销草稿，内容删除只在 `publish(confirm=true)` 生效；`preview_changes`/摘要处理图片与删除、AGENTS 动作 create/update 统一；`upload_image` 提示与 `delete_content` 均纳入双语流程。
- 验证：Core **21 files / 257 tests**、MCP **3 files / 59 tests**（Phase B 结束，后续 Phase C 后为 **61**）；strict unused、build。提交：`90e4920`（首版）、`12901fb`（审计修复）、`2f1dbbb`（Phase B 残余）。
- 首轮独立审计 `/tmp/colophon-audit/audit-053b.md` FAIL（M1 标题连续点号导致生成名 `..`、无扩展名名称与魔数扩展名不一致；以及若干 Low）；`12901fb` 修复后复审 `/tmp/colophon-audit/audit-053b-rereview.md` —— **PASS**；复审剩余两 Low（Core 日期严格化、instructions 暂存列表含 `delete_content`）由 `2f1dbbb` 关闭。
- 真实生产：两张 1×1 PNG 上传为 `MCP-053B-Media-2026-12-18.png` / `-2.png`（68 bytes），暂存 `mcp-053b-media-check` 项目与 `mcp-053b-delete-check` 文章，预览 5 条无 base64，`validate ok`，publish commit `0bb6c65d796847efe03df25f9d834ff207d7d71c`（5 files），Actions run `50289925476` success；浏览器确认线上项目/文章内图片 `naturalWidth=1`。随后 `delete_content` 删除项目与文章，预览 2 条 delete 的字段 before→null，publish commit `4dc638ad0fc4acf3d11cd3758104f5e4ed58fde8`，run `50290554502` success；线上文章 404、`/projects/` 标题消失、上传图片仍 200；浏览器工作台与站点同步移除。证据 `/tmp/colophon-053b/`。

### 1.3 Phase C —— 主题切换

- Core：新增 `applyThemeWithResult` 返回 `{ site, commit }`；`applyTheme` 保持原返回签名；使用 `commitChangesDetailed`、`expectedParentSha` 与冲突文案，成功后再读 manifest。
- MCP：新增 `set_theme` schema `{ site?, theme, confirm: true }`，annotations 外部写 / destructive；要求当前无 pending；fresh `getBranchHead` 后以 `expectedParentSha` 提交；返回 `status: "switched"`、前后主题、新主题语言/路由/supportsNotes、commitSha、previousSha、files、pending:[] 与双语 `get_status` 引导；不编辑主题源码/workflow、不暴露原始路径。instructions / 工具描述 / `AGENTS.md` 指南 / 提示词同步并说明先展示主题能力与保留承诺、取得确认、历史回退仍仅浏览器。
- 测试：MCP session 验证 Fuwari→Sphere→Cactus→Fuwari 连续切换，保留 posts/projects/notes/profile/site.json/about/uploads/受管 `AGENTS.md`，目标主题文件写入、旧主题文件清理；有 pending 时 `invalid_input` 并保留暂存，`discard_changes` 后清除且失败不 `PATCH`；未知主题 `template_unavailable`；首读 HEAD 后模拟远端移动返回 `commit_conflict`、不改 `.site.json`、不 `PATCH`。Server 协议测试验证无 confirm / confirm:false 被 SDK 拒绝且无写入；confirm:true 返回 commit 详情与 `get_status`。
- 本地门禁（残余 Low 修复后）：Core **21 files / 259 tests**；MCP **3 files / 63 tests**；Web **78 tests**；三包 typecheck、strict unused、MCP build（`dist/index.js 226.9kb` + standalone）、Web build、`copy-lint` 0 FAIL / 2 既有 WARN。
- 真实生产部署：`pnpm --filter @colophon/web run deploy` 成功，临时部署 `https://e00fb2d5.colophonapp.pages.dev`，别名 `https://colophonapp.pages.dev`；生产单文件 `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs?t=053c` 与本地 `mcp/dist/colophon-mcp.mjs` SHA-256 均为 `529e538b0b8408e392d0a5cfc1a0285d659f6eb327398589ba4bef58908e9d86`，`--version` = `0.5.3`。
- 真实生产 MCP（测试站 `GakkiLov3/colophon-04-test`，`/tmp/colophon-053c/prod-theme.mjs`，不打印 token）：
  - 服务版本 `0.5.3`、16 工具、instructions 含 `set_theme`；
  - 缺 confirm / `confirm:false` 均被协议拒绝 `MCP error -32602`；暂存 `theme-guard-check` 后 `set_theme confirm:true` 返回 `invalid_input`（“有暂存改动尚未发布…”），pending 保留，`discard_changes` 清空；
  - Fuwari → Sphere 提交 `a4e1a72acbbe8cdac165e0c5874693e917f9b0c0`、previous `4dc638ad...`、166 files、run `50295753782` success；`get_site` 前后对比 `contentExactPreserved:true`，3 篇文/2 作品/4 小笺、profile、站点设置与身份 footer 全部保留，`pending:[]`，主题元数据为 `Astro Sphere`（zh_CN/en，支持 notes）；`discard_changes` 返回 `discarded:false`；
  - 浏览器（ego-browser，`/tmp/colophon-053c/prod-browser-sphere.json`，task space 已关闭）：首页 `h1=你的名字`、CSS `/colophon-04-test/_astro/index.D3nssiFW.css`、主题脚本 `js/theme.js` / `js/scroll.js` / `js/bg.js`、正文含最新文章、背景黑色；`/notes/` 365 格、当天条目可见；`/projects/` 示例作品与验收作品均在；`/posts/opencode-mcp-smoke-test/` 标题与正文存在；`/en/notes/` 365 格；截图 `/tmp/colophon-053c/prod-sphere-home.png`、`prod-sphere-projects.png`。
  - Sphere → Fuwari 提交 `edf740dfa835155b3e05eb3143c67e008aa6ab75`、previous `a4e1a72a...`、166 files、run `50296350291` success；`contentExactPreserved:true`，pending:[]；生产浏览器（`/tmp/colophon-053c/prod-browser-fuwari.json`）：CSS 回到 `Layout.DSulWsr7.css` / `_page_*.css` 等 Fuwari 资源，`/notes/` 365 格、`/ko/notes/` 365 格且 `lang=ko`；登录后的生产 Studio `#/theme`（`h1=Theme`，资产 `app-Bn-Xu4vd.js`）显示 Fuwari **Current**、Sphere/Cactus 可选，未泄露 token；截图 `/tmp/colophon-053c/prod-fuwari-home.png`、`prod-studio-theme-fuwari.png`。
- 浏览器未保存草稿 × 远端主题切换冲突（真实双渠道）：
  - 真实生产 Studio（已登录测试站）打开 `#/posts/hello-world`，在英文界面把标题改为脏值 `… [browser dirty]`，页面显示 `1 changes waiting`；
  - 同时通过真实生产 MCP 以 `set_theme(confirm:true)` 把测试站从 Sphere 切回 Fuwari：commit `e49abb83ee9abd883d62aad454b3f54e8b9604ed`、previous `d7c0ed4d...`；期间一次中间切换 `d7c0ed4d2783efca56ad752f93cb42c9adfac9c6`（Fuwari→Sphere，run `50296971835` success）用于让冲突测试前状态为 Sphere；最终 run `50297719545` success；
  - 浏览器点击 Publish → 通过 “Before you publish” 提醒点 “Publish anyway” 后，出现 `New remote commit: confirm before publishing` 冲突弹窗：显示远端 `e49abb8` 与 “Later / Merge and publish”，编辑器保留 `#/posts/hello-world` 和脏标题，未自动覆盖远端；随后关闭 task space，未点击合并发布。GitHub 上 `hello-world.md` 的标题仍为 `第一篇文章`，HEAD 保持 `e49abb8`。证据 `/tmp/colophon-053c/prod-browser-conflict2.json`、`prod-dirty-conflict2.png`。说明：浏览器本地 localStorage 中遗留的早期草稿标题（带 `Review Focus …`）被载入后只增加本地脏标记，不代表远端内容；冲突对比的远端提交仍是 16 个主题文件变化，未触及文章。
- 测试站最终状态（审计残余修复后的生产复验）：主题 **Fuwari**，HEAD `ff95a6a4ba12c6e517d52dfc4409a620c7152656`（提交 `ff95a6a4...`，run `50304026435` success；上一轮 `609eeb16...` / run `50301919196` 亦 success），保留 Phase A/B 验收文章、项目、小笺、上传图片与验收页脚，工作树无未提交改动。
- 残余 Low 修复后重新部署（第一轮 `57070f5`）：`https://fcf8f68c.colophonapp.pages.dev`；生产单文件 SHA-256 `8947761099dbd48f0306813602f597e84516bbc6be2ff47c9bcfbfdd86c77923`；`/tmp/colophon-053c/prod-theme-fixed.mjs` 真实生产验证 pending 拦截、discard、`set_theme(fuwari, confirm:true)` 同主题更新 commit `609eeb16...`、previous `e49abb83...`、MCP 返回 `files:117`（GitHub 公开 API diff 0 个文件：树与父提交相同）、run `50301919196` success，`contentExactPreserved:true`、pending:[]，证据 `/tmp/colophon-053c/prod-theme-fixed.json`。
- 最终残余修复后重新部署（post-commit manifest 固定到 `commitSha`）：`pnpm --filter @colophon/web run deploy` 成功，临时部署 `https://e68ecc93.colophonapp.pages.dev`，别名 `https://colophonapp.pages.dev`；生产单文件 `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs?t=053c-fixed2` 与本地 `mcp/dist/colophon-mcp.mjs` SHA-256 均为 `d0c7d90dc06506ef7ea99ec79328aa53e399c90b0383525733ece8a4b8c243d7`，`--version 0.5.3`；`/tmp/colophon-053c/prod-theme-fixed2.mjs` 真实生产验证 pending 拦截/discard、`set_theme(fuwari, confirm:true)` 成功 commit `ff95a6a4ba12c6e517d52dfc4409a620c7152656`、previous `609eeb16...`、files:117（diff 0）、run `50304026435` success、`contentExactPreserved:true`、pending:[]，证据 `/tmp/colophon-053c/prod-theme-fixed2.json`。

## 2. 本地门禁（最终）

- Core：`pnpm --filter @colophon/core typecheck` 通过；**21 files / 259 tests passed**（残余 Low 修复后）；strict unused 通过。
- MCP：`pnpm --filter @colophon/mcp typecheck` 通过；**3 files / 63 tests passed**（残余 Low 修复后）；strict unused 通过；`build` 成功并生成 standalone，`--version 0.5.3`。
- Web：`pnpm --filter @colophon/web typecheck` 通过；**78 tests passed**；strict unused 通过；`pnpm build` 成功；`copy-lint.mjs web/dist/index.html --kind software` 0 FAIL / 2 既有 WARN（copy-numbered、copy-eyebrows）。
- 未改主题源码；主题沿用 0.4.7/0.5.1 四主题契约检查结果。

## 3. 独立对抗式复审

- Phase A：`/tmp/colophon-audit/audit-053a.md` 首轮 FAIL（F1 Medium `get_site` 省略 site 时跳过过滤校验；F2–F5 Low）；`874fd4f` 修复，`/tmp/colophon-audit/audit-053a-rereview.md` **PASS**，session `ses_d7729e256ffeiwJMylwTdBm3xS`。
- Phase B：`/tmp/colophon-audit/audit-053b.md` 首轮 FAIL（M1 图片命名/扩展名；Low）；`12901fb` + `2f1dbbb` 修复，`/tmp/colophon-audit/audit-053b-rereview.md` **PASS**（同一 session）。
- Phase C：`/tmp/colophon-audit/audit-053c.md` —— **PASS**（同一只读审计 session `ses_d7729e256ffeiwJMylwTdBm3xS`，审计对象 `c877d36`，无阻断项）。审计同时提出 3 个非阻断 Low，均已在本轮收尾修复：
  1. `resolveSite` 读到旧 manifest 与 `getBranchHead` 之间存在窄竞态：`set_theme` 现在用 `readManifest(..., ref=headSha)` 读取与 fresh HEAD 同一提交的 manifest 再 `applyThemeWithResult`，并补 session 回归测试（首次 manifest 读取后模拟远端切到 Cactus；结果 `previousTheme` 为 Cactus、父提交为 head2、目标 Fuwari 文件写入、Cactus 文件清理）；
  2. `set_theme` 冲突复用暂存发布 hint：`handle` / `failure` 增加工具级冲突提示，`set_theme` 返回主题切换专属双语 hint（说明主题未切换、未覆盖新提交，不要再提示 `discard_changes`），并补 server 协议冲突测试；
  3. Core 直接单测缺口：`core/test/site.test.ts` 新增 `applyThemeWithResult` 返回 `{site, commit}` 字段与 `switch theme` / `update theme` 两种提交消息断言；Session 连续切换覆盖 Fuwari→Sphere→Cactus→Fuwari。
  残余修复后本地门禁：Core 21 files / **259** tests、MCP 3 files / **63** tests、Web 78 tests、strict unused、build 全部通过；修复后生产单文件与新提交复验见 §5。
- Phase C 残余 Low 复审：`/tmp/colophon-audit/audit-053c-rereview.md` 对 `57070f5` 给出 **PASS**，上轮 3 个 Low 均关闭（新回归测试在父提交 `c877d36` 上失败，非空转）。复审同时新发现 3 个非阻断 Low，已继续收尾：
  1. `applyThemeWithResult` 成功提交后的 `readManifest` 改为按 `commit.commitSha` 读取（防提交瞬间远端再次改名导致返回 `site` 主题元数据与本次切换不一致）；Core 单测断言 POST commit 后 GET `/contents/.site.json?ref=c1`，MCP session 回归断言 `?ref=head2` 与 `?ref=commit1`；
  2. 新增 `readManifest` 显式 `ref` 的查询编码单测（`abc/../x y` → `abc%2F..%2Fx%20y`）；
  3. 验收记录明确：生产同主题更新 MCP 返回 `files:117` 是 tree 条目数，GitHub 公开 API diff 为 0 个文件（树与父提交相同），无内容变更。
- 最终残余复审：`/tmp/colophon-audit/audit-053c-final-review.md` 对 `fb1a4bf` 给出 **PASS**；上述 3 个 Low 全部关闭（将新测试放回父提交 `57070f5` 运行，Core 1 failed、MCP 1 failed，证明非空转），无 Medium / High 或功能性 findings。唯一剩余 Low 为证据文件索引漏列 `prod-theme-fixed*.json` 与探针脚本，由本验收文档提交补齐。

## 4. 单渠道语义例外与边界

- 历史回退 `rollback` / `rollbackTo` 明确不开放 MCP，仅浏览器入口；0.5.3 不新增该工具。
- `preview_changes`、`set_theme` 的确认门禁、暂存串行、冲突错误等 MCP 协议语义主要通过真实 MCP + 单元测试验证；浏览器侧核对结果站点外观、内容保留、工作台 Theme 当前项与远端冲突弹窗（见 §1.3）。
- Cursor / Claude Code 未安装；WorkBuddy 版本限制与 OpenCode 原生验收记录沿用 [docs/acceptance-0.5.md](./docs/acceptance-0.5.md)。
- 证据文件：`/tmp/colophon-053a/prod-a.json`、`/tmp/colophon-053b/`、`/tmp/colophon-053c/prod-theme-sphere.json`、`/tmp/colophon-053c/prod-theme-fuwari.json`、`/tmp/colophon-053c/prod-browser-sphere.json`、`/tmp/colophon-053c/prod-browser-fuwari.json`、`/tmp/colophon-053c/prod-browser-conflict2.json`、`/tmp/colophon-053c/prod-theme-fixed.json`、`/tmp/colophon-053c/prod-theme-fixed2.json` 及对应 PNG 与探针脚本（`prod-theme.mjs`、`prod-theme-fixed.mjs`、`prod-theme-fixed2.mjs`、`prod-browser-*.js`、`browser-conflict2.js`）。

## 5. 发布记录

- 代码提交：Phase A `874fd4f`（CI 见 Phase A 记录）；Phase B `90e4920` → `12901fb` → `2f1dbbb`（App CI `50294614060` 等成功）；Phase C `c877d36`（App CI `50298938025` success）；残余 Low 收尾 `57070f5`（App CI `50302248001` success）；最终残余修复 `fb1a4bf`（App CI `50304377338` success）；文档收尾提交见 `git log`。
- 生产部署：`https://colophonapp.pages.dev`（Phase C 临时部署 `https://e00fb2d5.colophonapp.pages.dev`；残余修复后 `https://fcf8f68c.colophonapp.pages.dev`；最终残余修复 `https://e68ecc93.colophonapp.pages.dev`）；生产 MCP 单文件 SHA-256 分别为 §1.3 所述 `894776...` 与最终 `d0c7d90...`；`docs/acceptance-0.5.3.md`、PLAN、README 与 docs 索引随文档提交定稿。
