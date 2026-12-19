# Colophon 0.6.11 验收记录（对抗性审查修复）

日期：2026-12-19
基线：`v0.6.10`（tag `1cbc173` 保留不动）；应用仓维护提交至 `a80e5f7`；修复提交见本文件落库时 `git log`。
审查范围：`colophon`、`colophon-themes`、`colophon-template`、`colophon-theme-template` 与 12 个示例站；只读对抗性审查报告见对话记录与修复计划 `/Users/gyk/.opencode/plan/plan-0.6.10-adversarial-audit-fixes.md`。

## 1. 本地已完成的修复与证据

### 1.1 Core（提交 `7878e6a`）
- 大文件/不可读内容：`getSite` 固定 HEAD，Contents API 不可读时回退 Git Blob，非法 UTF-8 / 二进制标记 `broken` 并阻止覆盖；`encoding:"none"`、>1MB、403、GraphQL 文本缺失均覆盖（`core/test/audit-0611.test.ts`）。
- 发布一致性：修复 PATCH 响应丢失后按 ref/commit 对账、无 `expectedParentSha` 不再盲目重放陈旧 diff、路径校验区分 profile 文件 root、编码 ref/路径；`uploadImage` 回调异常不影响已成功结果。
- 校验与 agent：`validateManifest` 严格 schema（options/routes/build/content/languages）、`commitAgentChanges` 复用 options/profile/Markdown 校验并保留 AGENTS 标记外内容、`normalizeDate` 保留无时区字面日期、YAML 循环/非法输入受控错误、空正文拒绝、profile 数组拒绝。
- 站点与主题：`applyThemeWithResult` 保护 `scripts/**`、`.github/**`、根 README/LICENSE 等骨架文件，使用 `.colophon/theme-files.json` 快照清理旧主题文件；`createSite` 前置校验、失败清理新仓库、422 分类；`planRollback` 按当前 HEAD manifest 判断跨主题；GitHub 请求 GET/429 重试、`Retry-After`、非 JSON 2xx 受控错误；`smoke` 失败也还原；`runs` 回调异常隔离与 workflow 缓存 TTL。

### 1.2 MCP（提交 `a24a051`）
- 凭据文件：自定义目录仅新建时 `0700`、临时文件 `wx` 独占创建与原子替换、拒绝 symlink/非普通文件、读取 lstat 校验；device flow / 验证请求加 15s 超时；登录要求 `public_repo` scope。
- 会话与工具：固定 HEAD 与 manifest 消除竞态；GraphQL/REST 原始错误脱敏；`resolveSite` 不再吞网络/限流错误；上传 base64 长度与暂存总量限制；`get_site` 分页 `limit/offset`（默认 50，最大 100）；`update_profile` strict 拒绝未知字段；`list_templates` 单主题容错；译文 issue 解析 slug+locale；孤儿译文删除；`discard_changes` 离线；`publish`/`set_theme` 支持 signal 取消；standalone 输出默认 `mcp/dist`、`chmod +x`、保留合法注释。
- 证据：`pnpm --filter @colophon/mcp typecheck && test`（5 文件 / 80 tests）与 standalone 构建；`mcp/dist/colophon-mcp.mjs` 与 `web/public/mcp/colophon-mcp.mjs` SHA-256 一致（`6aeda1080b11…`），`--version` 输出 `0.6.11`。

### 1.3 主题共享层与 checker（主题仓提交 `e8f2d06`、`916cc1d`、`72a11ac`、`d794fc2`）
- 共享构建：语言码白名单、路径包含校验、构建锁、staging 原子替换、失败保留旧 `dist`、单次映射去重、引号/单引号 HTML 与 CSS URL 重写、移除 Pagefind 调用。
- 共享组件：Markdown directive/admonition AST 保留内联格式、`Head` 404 不跳转、analytics 不依赖可覆盖 class、robots 去掉 `_astro/`、social SVG 宽度/URL 点段/邮箱校验、搜索记录总预算、搜索 URL 加固、Island 多实例 ID、i18n 原型链防护、图片头校验与缓存、GitHub cards 原子缓存/TTL/排序与 https 校验。
- checker：`lang` 正则不再被 `data-lang` 命中；语言码重复/非法、草稿路由与归档/RSS/标签泄漏、每页可见搜索入口、sitemap shard 缺失、`themes.json` 描述与字段一致性、上游 `LICENSE.upstream` 与 OFL 文件存在性断言；构建超时与顶层临时副本过滤；静态/构建门禁覆盖根路径与 `/demo/` 子路径。
- 共享 kit：`node scripts/sync-kit.mjs --check`（12 个目录 × 29 文件逐字节一致）。
- 主题安全与契约：Cactus 移除全部 Webmentions 残留与 Pagefind 依赖、修复置顶重复、reduced-motion、`/notes/` 搜索入口；Whono 移除 `rehypeRaw` 与本地重复 Spoiler、本地化 details 摘要、修复 `/notes/` 搜索入口、不再用 `shareImage` 做首页 Hero；Firefly 修复目录/日历 `innerHTML` 注入、默认 hue、分页标题、清理 PlantUML/Memos/随机封面 URL 等死外部配置、调整默认站点统计日期与时区；Fuwari 清理 Pagefind、校验 hue、coerce published、补 `/search/` 与 `/notes/` 搜索入口；全主题标签按 slug 合并、UTC 日期、`postsPerPage` clamp 1..50、硬编码年份清理、localStorage 主题 key 统一为 `colophon.theme`（兼容旧 key）、路由补 `/search/`、`.site.json` 描述与 `themes.json` 对齐、补齐 6 套主题 `LICENSE.upstream` 与 Starfolio/Sphere OFL 文本。
- Sphere：升级 Astro 4 → 5（Astro 5.18.2 / Solid 5 / Sharp 0.34 / pnpm 11.28.5），迁移 `src/content.config.ts` 全局 loader，页面改用 `id` 与 `render(entry)`，项目搜索岛只序列化所需字段（修复完整条目/原始 frontmatter 泄漏），移除虚假 “All systems normal” 状态。
- 证据：`node scripts/check-theme.mjs all`（根路径 + `/demo/` 子路径 + katex-disabled + empty-state）12 套全部 PASS（`/tmp/themes-full-final.log`）。

### 1.4 Web（提交 `82834e1` 与后续小修）
- 并发与恢复：所有远端写入口检查统一 `busyRef`；`refreshFromRemote` 不与进行中操作并行；Site/Theme 在远端刷新时保留同站点未保存表单编辑；Setup effect 依赖稳定 `checkRepo` 且创建失败不再误判根仓库被占用；新增根级 `ErrorBoundary`。
- PWA 与安全：`manifest.webmanifest` scope 改 `/app/`；SW 预缓存 `/login.svg`；`_headers` 增加 nosniff / Referrer-Policy / X-Frame-Options / Permissions-Policy 与哈希静态资源 immutable 长缓存；token 端点增加 Content-Type 校验、nosniff、Pragma、Vary、受控上游错误，不向上游错误透传。
- 设计与无障碍：补 `.main` / `.modal` / `.guard-saving` focus-visible；分享图补 width/height；正文 label 与控件关联；上传按钮 try/finally；ReportIssue 弹窗 aria-labelledby 与发送 try/finally；OAuth state 错误本地化；落地页只保留首屏当前浅色 hero eager，删除隐藏截图强制 eager 脚本；GoatCounter 日期改浏览器本地日期。
- 证据：`pnpm verify` 全部通过（arch / core 25 文件 309 tests / web 110 tests / mcp 80 tests / strict unused / build）；`web/dist/index.html` copy-lint `0 FAIL, 0 WARN`。

### 1.5 应用仓文档与发布准备（提交 `1091e97`）
- 提交并修正拆出文档相对链接（`web/AGENTS.md`、`mcp/AGENTS.md`）；`.gitignore` 排除本机 `.agents/hooks.json` 与 `.opencode/`；版本号更新为 `0.6.11`（`APP_VERSION`、MCP package/config/测试）；新增 `changelog.json` 0.6.11 条目、README 中英文版本与计划记录。

## 2. 已知边界 / 未关闭的 P3（不静默丢弃）
- **远端步骤尚未执行（需用户确认门禁）**：见 §3；因此真实生产双渠道（浏览器 + 生产 MCP）验收、Actions 构建与生产站点检查尚未完成，当前结论为“本地全部门禁通过，待远端发布与真站验收”。
- MCP：仅 `publish` / `set_theme` 接入 `extra.signal`，其余 upsert/upload/delete/update 工具尚未逐项传递取消信号；fake GitHub 仍以 REST fallback 为主，GraphQL 生产分支与二进制字节完整性未补独立测试桩；凭据文件 owner 校验未做（已做 symlink/类型与权限创建）。
- Web：部分破坏性操作仍使用浏览器原生 `confirm()`（Posts/Projects/Notes/PostEditor/ProjectEditor）；部分表单 `name`/`autoComplete` 与 History/Layout 弹窗的全局 inert/focusin 回归待补；落地页 `theme-color` 深色首屏同步、Safari 旧版 `MediaQueryList.addEventListener` 兜底未做；token 端点无状态限流（Pages Function 无共享存储，仅依赖 GitHub/Cloudflare 层）。
- Core：`runs.ts` workflow 缓存 404 主动失效、部分导出函数裸 Error 包装未全部收口；`docs/` 33MB 截图与 `.git` 体积治理未做（按计划不重写历史）。
- 主题：Firefly 无 `start` 项目的 1970 占位日期、部分 Tailwind `transition-all` 与体积治理未全清；Constructa Loader 已改为仅首次首页 ≤300ms；少量 i18n 未使用键（如 Sphere `systemsNormal`）保留不阻断。
- 演示站与模板仓：干跑清单见 §3，尚未写远端。

## 3. 远端待执行干跑清单（只读核对结果）
1. **应用仓 `colophon`**：push 本地 main 到 `origin/main`；部署 `colophonapp.pages.dev`；创建 tag `v0.6.11` 与 GitHub Release（不移动 `v0.6.10`）；同步本机 MCP standalone 到 magpie Library。
2. **主题仓 `colophon-themes`**：push 4 个修复提交；创建 tag `v0.6.11` 与 GitHub Release；更新仓库描述列出全部 11 套主题（当前描述仍只列早期三套）。
3. **模板仓**：`colophon-template` 更新 deploy workflow（用户站判定大小写不敏感、从 `.site.json#build.output` 读输出目录、分支/手动触发）与 `scripts/colophon-base.mjs`（单双引号、带引号 CSS、xml/js/json 与错误诊断）；`colophon-theme-template` 增加契约 CI 并与 `themes/template` 同步；两仓补 `v0.6.11` tag/release。
4. **12 个示例站**：
   - 补 `AGENTS.md`：`colophon-constructa`、`colophon-starfolio`、`colophon-misthaven`、`colophon-zaggonaut`、`colophon-multiterm`；修正 `colophon-firefly/AGENTS.md` 仓库/链接指向自身。
   - 清理上游残留（只读 API 已核对仍存在）：`colophon-firefly` 约 136 个文件 / 33.2MB（`CLAUDE.md`、`CONTRIBUTING.md`、`README.en.md`、`_frontmatter.json`、`biome.json`、`playwright.config.ts`、`docs/images` + sponsor 图片、`public/pio` Live2D/Spine、`public/assets/music/*.mp3` 等）；`colophon-gyoza` 约 26 个残留（`CLAUDE.md`、`CONTRIBUTING.md`、`README.en.md`、`_frontmatter.json`、`biome.json`、`playwright.config.ts`、`docs/*`；保留 `scripts/colophon-base.mjs`）。
   - 同步旧共享文件与元数据：`fuwari` / `cactus` / `sphere` / `gyoza` 的 `src/_colophon/markdown.ts` 等主题文件更新至当前主题仓；修复 `colophon-gyoza` README/LICENSE 错配、Constructa/Starfolio/Misthaven/Zaggonaut/Multiterm README、Whono 缺 README、Starfolio `.site.json` 描述；清理 Fuwari `preinstall` 与双 Fuwari demo 差异；检查 `.gitignore` 重复项；保留所有 `public/uploads` 与用户内容。
   - GitHub 元数据：12 个示例站统一 `homepageUrl` / description / topics；修正两个已归档 legacy 仓的失效 homepage 说明。
5. **发布后验收**：生产浏览器（ego-browser）与生产 MCP 双渠道验证落地页/工作台/12 示例站构建与关键路径；证据回写本文件 §4。

## 4. 远端执行与真站验收结果（2026-12-19）

### 4.1 应用发布与生产验证
- 应用提交推送至 `origin/main`（`4a1506b` 及本验收文档提交）；App CI `App CI` 成功（`https://github.com/GakkiLov3/colophon/actions/runs/50505698522`）。
- Cloudflare Pages 部署预览：`https://82de8959.colophonapp.pages.dev`；生产：`https://colophonapp.pages.dev`。
- 生产端点核对：`/changelog.json` 首条 `0.6.11`；`/manifest.webmanifest` 返回 `id=/app/`、`start_url=/app/`、`scope=/app/`；`/mcp/colophon-mcp.mjs` 包含 `0.6.11` 且与本地 standalone SHA-256 一致（`6aeda1080b11…`）；首页返回 `X-Content-Type-Options: nosniff` / `Referrer-Policy` / `X-Frame-Options: DENY`；`/app/sw.js` 返回 `Cache-Control: no-cache, no-store, must-revalidate`。
- 真实生产浏览器（ego-browser，新开 about:blank 后访问生产）：落地页标题 `Colophon · 把你想说的，写成自己的网站`，11 张主题卡，仅 1 张 hero 图 eager（当前浅色），可见浅/深 hero 均已加载；`/app/` 正常挂载并显示 GitHub 登录首屏（`rootChildren=2`）。浏览器旧 profile 缓存中的 manifest 仍可能返回旧 `scope=/`，网络/CDN 端点已是 `/app/`。

### 4.2 MCP 本机同步
- `pnpm mcp:sync-local` 成功安装 `~/.config/colophon-mcp/server.mjs`（676864 bytes，SHA-256 `6aeda1080b11abd1…`），`--version` 输出 `0.6.11`，`listTools()` 返回 16 个工具；已执行 `magpie library sync`（提示重启/重连 MCP 客户端生效）。

### 4.3 主题仓与模板仓
- `colophon-themes` 推送至 `d72d581`；Themes Contract CI 成功（run `50506517471`），12 个矩阵 job 全通过（Sphere 改用 pnpm 并批准 esbuild/sharp 构建脚本）。
- `colophon-template` 推送至 `b872cb1`：deploy workflow 大小写不敏感用户站判定、`scripts/colophon-base.mjs` 存在性检查与扩展后的重写器（OUT_DIR / .site.json、单双引号、带引号 CSS、xml/js/json、缺目录诊断）；部署工作流运行成功。
- `colophon-theme-template` 同步 `themes/template` 全部文件并增加 CI；最终提交 `6e8e79f`（Deploy 成功，模板 CI 新提交见 GitHub Actions）。

### 4.4 12 个示例站同步与部署
- 已清理上游残留并同步主题与骨架文件（保留 `src/content/**`、`src/data/{profile,site}.json`、`public/uploads/**`、`.site.json` 内容与用户内容；新增/修正 AGENTS.md、README、LICENSE/OFL 与元数据），全部推送并部署成功：
  - `colophon-demo` `7b7415d` run `50506111750`；`colophon-fuwari` `67615be` run `50506115350`；`colophon-firefly` `3d57723` run `50505835709`；`colophon-gyoza` `00b64fe` run `50505843471`；
  - `colophon-whono` `ff0e97a` run `50505860544`；`colophon-cactus` `fb70b56` run `50505826066`；`colophon-sphere` `298cf65` run `50506521036`；`colophon-starfolio` `19289a8` run `50505857204`；
  - `colophon-constructa` `8c81814` run `50505828641`；`colophon-misthaven` `16c657c` run `50505847027`；`colophon-zaggonaut` `eb02a75` run `50505864010`；`colophon-multiterm` `b9a326a` run `50505850819`。
- GitHub 元数据：12 个示例站与 `colophon` / `colophon-themes` / 两个模板仓已更新 description / homepage / topics；两个已归档 legacy 仓保持 archived（GitHub 对 archived 仓返回 403 read-only，无法修改 homepage，文档中已标注不再作为官方链接）。

### 4.5 发布物
- `colophon` 创建 `v0.6.11` tag 与 GitHub Release，`colophon-themes` / `colophon-template` / `colophon-theme-template` 同步创建对应 `v0.6.11` tag 与 Release；不移动 `v0.6.10` 或任何历史 tag。最终 tag 指向经过本地门禁、CI 与生产验证的提交，核对命令：`gh release view v0.6.11`、`git ls-remote --tags`。
