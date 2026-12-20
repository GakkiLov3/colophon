# Colophon 0.7.1 验收记录 — 主题上游 MIT 声明随站点仓库保留

> 日期：2026-12-20。范围：主题 MIT 上游声明合规链路（`colophon-themes`、Core `createSite` / `applyThemeWithResult`、生成站点 `AGENTS.md`、文档与版本同步）；不改变 0.7.0 新手教程行为。

## 1. 问题与修复

- **问题根因**：MIT 要求上游版权声明与许可全文随代码副本保留。主题代码从 `colophon-themes` 复制进每个用户站点仓库，但 `core/src/site.ts` 的 `isThemeRootDoc()` 过滤主题根 `README*` / `LICENSE*` / `COPYING*` / `LICENSE.upstream`；用户站点仓库只留下骨架 `LICENSE`（Colophon contributors），不含任何上游主题版权声明或许可全文。`colophon-themes/scripts/check-theme.mjs` 也只对硬编码的 6 个主题检查 `LICENSE.upstream` 是否存在。
- **colophon-themes**：
  - 全部 11 套非模板主题统一保留 `LICENSE`（`Copyright (c) 2026 Colophon contributors` + 完整 MIT 许可）与 `LICENSE.upstream`（首行 `Upstream theme: https://github.com/<owner>/<repo>` + 上游版权行 + 完整 MIT 许可全文）。
  - 为 Fuwari、Firefly、Astro Cactus、Astro Sphere 补齐 `LICENSE.upstream`（原单文件上游声明完整保留，现 `LICENSE` 为 Colophon 适配主题许可）；Whono 的 `LICENSE.upstream` 补上上游仓库 URL；其余主题保持原上游版权/许可文件内容。
  - `check-theme.mjs` 对所有非模板主题强制校验两份许可文件：`LICENSE` 必须与 `MIT License + Copyright (c) 2026 Colophon contributors + 标准 MIT 正文` 规范化后完全相等；`LICENSE.upstream` 第一行必须是 `Upstream theme: https://github.com/<owner>/<repo>`，空行后严格为 `MIT License`、至少一行非 Colophon contributors 的上游版权行与标准 MIT 正文完整等值（不是片段匹配），并校验 `template` 的 `LICENSE`；替换原来的 6 主题硬编码存在性检查。
  - README / README.zh-CN / CONTRIBUTING / CONTRIBUTING.zh-CN / THEMES 更新许可与上游声明规则；当前 Colophon 版本标注 0.7.1。
- **Colophon Core**：
  - `core/src/site.ts` 新增 `THIRD_PARTY_NOTICES_PATH = "THIRD_PARTY_NOTICES.md"`、`renderThemeNotices(theme, files)`、`themeNoticesChange(theme, files)`；`isThemeRootDoc()` 同时过滤主题根 `third-party-notices.md`（大小写 / 连字符 / 下划线 / 空格变体）避免与生成文件冲突；空 / 纯空白许可文件按缺失处理，存在 `LICENSE.upstream` 但缺少 `LICENSE` 时报 `template_unavailable`，不生成半截声明。
  - `createSite` 建站时随首次 commit 写入根 `THIRD_PARTY_NOTICES.md`（主题名 / id、Colophon 适配主题许可、上游许可全文）；`applyThemeWithResult` 在换主题与「更新主题文件」时写入 / 替换当前主题声明；目标主题没有 `LICENSE.upstream` 时删除旧声明，并按现有 blob 列表大小写不敏感清理历史不同命名的根通知文件；`keepPath()` 保护根文档，根 `README` / `LICENSE` 不被覆盖或删除。
  - `core/src/agents-guide.ts` 将 `THIRD_PARTY_NOTICES.md` 列为随主题维护的受管文件（不修改）。
  - 新增 `core/test/theme-licenses.test.ts`：覆盖渲染、缺少 / 空 `LICENSE.upstream` 返回 `null`、存在上游声明但缺 `LICENSE` 抛错、`createSite` 写入声明 + `AGENTS.md` 受管标记且不复制主题根文档入 snapshot、无 `LICENSE.upstream` 建站不生成声明、换主题替换新上游声明并保护用户根 README / LICENSE、同主题「更新主题文件」为无声明旧站补写声明、目标主题无上游声明时删除旧声明、历史不同大小写 / 连字符命名的通知文件替换或清理。
- **文档 / 版本**：主仓 README / README.zh（版本与 License 段）、docs/THEME_CONTRACT、PLAN §3.3.1、docs/README 索引、changelog 0.7.1 双语条目；`APP_VERSION`、`mcp/package.json`、`SERVER_VERSION` 与 MCP 测试为 `0.7.1`。

## 2. 本地门禁

- **colophon-themes**：`pnpm sync:kit:check` 通过（12 个主题目录各 29 个共享文件）；`pnpm check:theme all` **12 个主题 / 模板全部 PASS**（cactus、constructa、firefly、fuwari、gyoza、misthaven、multiterm、sphere、starfolio、template、whono、zaggonaut；含根路径 `/`、子路径 `/demo/`、静态许可校验、KaTeX 关闭与空状态构建）。历史日志：`/private/var/folders/5j/9l3jnw552y79sjc5d3_k8d_00000gn/T/opencode/themes-check-071c.log`（`exit=0`，12 行 `PASS`，无 `✗` / `FAIL`）。
- **Colophon**：`pnpm verify` exit 0 —— arch OK；Core 26 文件 / 314 tests；MCP 5 文件 / 82 tests；Web 126 tests；三包 typecheck 与 strict unused；MCP / Web build；Web SW 缓存 `colophon-shell-5f2d42f35070`。
- **Landing**：`web/dist/index.html` copy-lint 0 FAIL / 0 WARN；`layout/check.mjs --profile web/.taste/chrome --sizes 1440x900` exit 0 / `no findings`。

## 3. 生产验收（双渠道）

- **发布内容与端点**：`colophon-themes` 推送 `6c49082`（`feat(themes): enforce full upstream MIT license notices`）；Colophon 代码提交 `e15a89c`（`feat(core): keep theme upstream MIT notices in generated sites (0.7.1)`）推送 `origin/main`，App CI run `50570579334` `success`。Cloudflare Pages 手动部署 `1ca9b87b`（preview `https://1ca9b87b.colophonapp.pages.dev`，production `https://colophonapp.pages.dev`；产物 `assets/app-j7nwmkAt.js` / `assets/app-BQT3vIbp.css`，SW 缓存 `colophon-shell-5f2d42f35070`）。生产 `/changelog.json` 首条为 `0.7.1`「主题上游 MIT 声明随站点仓库保留」；生产 `/mcp/colophon-mcp.mjs` 含 `an="0.7.1"`（664.8K）；`pnpm mcp:sync-local` 安装 `/Users/gyk/.config/colophon-mcp/server.mjs` 680748 bytes / SHA-256 `73090ec57bb15b79…` / `version: 0.7.1` / 16 工具。
- **真实生产浏览器渠道（ego-browser，GakkiLov3 生产登录态）**：
  - 验收前 `colophon-demo` HEAD `8d92f94`，根 `README.md` SHA `41e6f0492e0e28b9e277d605638f3b82be4de88d`、`LICENSE` SHA `08fa51c1bf4ff798cb4d3a77c5a85b727f891a35`，根 `THIRD_PARTY_NOTICES.md` 不存在（GitHub API 404）。
  - 打开 `https://colophonapp.pages.dev/app/?v=071#/theme`（无横向溢出），点击当前主题 Fuwari 的「更新主题文件」；按钮与帮助入口进入 busy 禁用态，约 11 秒后出现 `已更新，约一分钟后生效。`，按钮恢复可用、帮助入口恢复可用。
  - 生成 commit `c562571c6cc2953d0bb08eb92dfeea851e00d20e`（`colophon: update theme fuwari`，2026-12-20T02:32:02Z）；该 commit 的 Actions run `50570848040` `success`，生产演示站 `https://gakkilov3.github.io/colophon-demo/` HTTP 200。
  - 仓库根新增 `THIRD_PARTY_NOTICES.md`（2976 bytes）：含 Fuwari（`fuwari`）说明、`Copyright (c) 2026 Colophon contributors` 完整 MIT、`Upstream theme: https://github.com/saicaca/fuwari`、`Copyright (c) 2024 saicaca` 与完整上游 MIT；根 `README.md` / `LICENSE` SHA 与验收前完全一致；`AGENTS.md` 含 `THIRD_PARTY_NOTICES.md`（随主题同步的许可与上游声明）受管标记。
- **Colophon MCP 渠道（本地 0.7.1 / 16 工具）**：
  - `create_site` 创建临时站 `GakkiLov3/colophon-mit-notice-accept-1220`（主题 `fuwari`，提交 `20f10f8` `colophon: apply theme fuwari`）：根 `THIRD_PARTY_NOTICES.md` 含 Fuwari / `Upstream theme: https://github.com/saicaca/fuwari` / `Copyright (c) 2024 saicaca` / `Copyright (c) 2026 Colophon contributors` 与完整 MIT；根 `LICENSE` 为 Colophon contributors MIT、`README.md` 为 Colophon 站点骨架说明；Actions run `50570933069` `success`。
  - `set_theme` 切换为 `cactus`：提交 `5fd143a57cb05cd1d9409b58bd6538e5e92474cc`（`colophon: switch theme to cactus`）成功；根 `THIRD_PARTY_NOTICES.md` 更新为 Astro Cactus（`cactus`）/ `Upstream theme: https://github.com/chrismwilliams/astro-theme-cactus` / `Copyright (c) 2022 Chris Williams` / 完整 MIT，旧 `fuwari` / `saicaca` 引用数为 0；根 `LICENSE` SHA `471c59c829b17b8fe3c0e0a3ae3fa18e843d9fc2` 与 `README.md` SHA `2bf57d35f78d415802500296e3e2d763fd0d67e5` 与初始提交 `e9f44e8` 完全相同；Actions run `50570989586` `success`。
  - 清理临时仓 `colophon-mit-notice-accept-1220`：DELETE 返回 HTTP 204，随后 GET 返回 404。
  - 生产只读回归：`get_site colophon-demo` 返回 profile `林小满`、主题 `fuwari`、17 posts / 5 projects / 35 notes、`lastRun` completed `c562571`；`validate colophon-demo` 为 `ok: true / issues: 0`。

## 4. 独立复审

只读 subagent 审查 `Colophon` 与 `colophon-themes` 工作树修改并复审修复：

- **首轮**：无 High；1 个 Medium —— `check-theme.mjs` 只做 MIT 片段匹配，未校验完整标准正文、URL 首行位置与 Colophon 版权年份 → 已改为 `LICENSE` 规范化全等、`LICENSE.upstream` 首行严格匹配 `Upstream theme: https://github.com/<owner>/<repo>`、完整标准 MIT 正文等值，Colophon 版权行固定 `2026`。3 个 Low —— ① 根通知文件大小写 / 分隔符变体清理只做精确匹配 → 新增 `isThemeNoticesPath` 大小写不敏感匹配并收集 / 删除历史别名路径；② 空或缺失许可生成半截通知 → `themeRootFile` trim 空返回 `null`，有上游声明但缺 `LICENSE` 时抛 `template_unavailable`；③ 缺少同主题更新、`AGENTS.md` 受管标记、无上游声明建站测试 → `theme-licenses.test.ts` 全部补齐。
- **复审跟进**：4 项均确认 closed；指出 1 个剩余 Low —— `LICENSE.upstream` 版权行仍接受 `Colophon contributors` 冒充上游版权 → 已拒绝 Colophon contributors 版权行，并收紧 `Upstream theme:` 与 `MIT License` 之间为严格单个空行。
- **最终闭环**：复审复核全部 11 套非模板主题许可静态校验符合（`bad=0`），确认剩余 Low 关闭，**无剩余可验证问题（PASS）**；Core 314 tests 与 typecheck 通过。

## 5. 最终提交、部署与发布

- 代码 / 主题提交：`colophon-themes` `6c49082`、`Colophon` `e15a89c` 已推送 `main`；App CI run `50570579334` `success`。
- 生产部署：Cloudflare Pages 手动部署 `1ca9b87b`（`https://colophonapp.pages.dev`，产物 `assets/app-j7nwmkAt.js` / `assets/app-BQT3vIbp.css`，SW 缓存 `colophon-shell-5f2d42f35070`）。
- 文档回写：本验收文档与 `PLAN.md` / `docs/README.md` 的 0.7.1 交付记录作为 `e15a89c` 之后的文档提交推送；`v0.7.1` tag 指向该最终文档提交。
- GitHub Release：`https://github.com/GakkiLov3/colophon/releases/tag/v0.7.1`（中英文摘要、验收文档链接、已知边界）；用 `gh release view v0.7.1` 与 `git ls-remote --tags origin v0.7.1` 核对 tag 指向最终提交。
- 已知边界：既有站点仅在下次通过真实渠道切换主题 /「更新主题文件」时获得 `THIRD_PARTY_NOTICES.md`（不在打开工作台或发布内容时隐式写入）；不追溯重写历史站点；只保证主题源码保留上游声明并在每个站点仓库生成根通知文件，不要求在渲染页面展示可见署名；本次未修改 `colophon-themes` 主题视觉与 0.7.0 教程行为。
