# Colophon 1.0.0 验收记录（发布候选；G1 待专用账号）

日期：2026-12-28  
状态：**未发布**。1.0 阻塞清单除 G1 外已实现并验证；G1（专用全新 GitHub 测试账号生产全链路）等待用户提供账号与授权。未打 `v1.0.0` tag，未创建 GitHub Release。

## 1. 范围与结果

按本地 `PLAN.md §3.1` 的 2026-12-28 阻塞清单执行，全部 U/P2、S/Low、G/P2 均为阻塞项。

| 组 | 结果 |
|---|---|
| U1–U22 体验 / 文案 / 无障碍 | 已修复并补测试；关键项经真实生产浏览器验证 |
| S1 主题供应链 | 12 套主题升级 Astro 7 + pnpm overrides；`check:theme all` 全通过；`pnpm audit --prod` 全部 0 critical / 0 high；Dependabot 从 1,568 alerts 降至约 97（0 critical / 0 high，剩余为构建期传递依赖 moderate / low） |
| S2–S7 安全 | 已修复并补测试；主仓 Dependabot 仅余 katex 重复告警，已合并为 0.19.1 |
| G2–G18 公开材料 / MCP M1+M2 / 发布元数据 | 已实现；G16 Projects 已关闭、PR #7 已关闭 |
| G1 专用账号全链路 | **待用户提供全新专用 GitHub 测试账号**，未完成，不计入通过 |

## 2. 主要改动

- 工作台 UX：`web/src/components/ReportIssue.tsx`、`TourOverlay.tsx`、`AuthTopbar.tsx`、`Layout.tsx`、`FeedbackDialog.tsx`、`AgentConnectSection.tsx`、`BootSkeleton.tsx`；`web/src/pages/Setup.tsx`、`History.tsx`、`Theme.tsx`、`Site.tsx`、`Overview.tsx`；`web/src/editor/WysiwygEditor.tsx`、`web/src/components/MarkdownEditor.tsx`、`web/src/lib/useApp.ts`、`i18n.ts`、`App.tsx`、`web/src/lib/pwa-policy.ts`、`web/admin/stats/index.html`、`web/public/privacy/index.html`、`web/public/manifest.webmanifest`。
- 安全：`core/src/validate.ts`、`core/src/publish.ts` 限制 `.site.json#content.profile` 到 `src/data/` 并拒绝 `site.json`；`web/functions/api/token.ts` 流式 16KB 上限；`mcp` zod 4、Vitest 4；根 `pnpm-workspace.yaml` 固定 wrangler 4.176.0 并合并 katex 0.19.1；`.github/workflows/ci.yml` 关闭 checkout 凭据持久化。
- MCP M1/M2：`mcp/src/session.ts` / `server.ts` / `mcp/README.md`；`get_site.query` 只读全文搜索；`rename_tag` / `delete_tag` 只暂存管理文章标签，按 trim 后精确匹配（schema 也先 trim 再限 1–30），合并已有 pending 且先用临时 map 构建全部文件变更后一次写入；`mcp/prompts/` 5 个静态提示词；本机无 Claude Code / Codex / Cursor，按计划降级为静态文档 + 通用 MCP 协议测试，工具数 16 → 18。
- 主题（`colophon-themes`）：`d6853c0`、`1b047c3`、`4f5bf52`。11 套主题及模板升级 Astro 7.4.13（Cactus 7.3.2），Fuwari 迁移到 Content Layer（`src/content.config.ts`、移除旧 config、`.id` 路由）并 `astro check` 0 errors；`pnpm-workspace.yaml` overrides 固定 high/critical 传递依赖；Cactus 用共享 `robotsResponse` 端点替代 `astro-robots-txt`。
- 公开材料：`CONTRIBUTING.md`、`docs/FAQ.md`、`CODE_OF_CONDUCT.md`、`.github/ISSUE_TEMPLATE/`、`.github/pull_request_template.md`；README / Landing 浏览器支持边界（Chrome + Edge，Firefox/Safari 未验证）；版本/changelog/SECURITY 同步 1.0.0；`docs/README.md` 索引补齐。

## 3. 本地门禁

- `pnpm verify`：exit 0；Core 314 tests（26 files）、MCP **91** tests、Web **184** tests；typecheck / strict unused / build / SW / `check-arch` / `plan-local` / Landing 1440×900 与 390×844 PASS。
- Landing 手工门禁：`copy-lint dist/index.html --kind software` 0 FAIL / 0 WARN（仅 INFO）；layout 1440×900 `no findings`；390×844 仅已登记的 `hero-fold` waiver。
- `colophon-themes`：`pnpm sync:kit:check` 通过；`pnpm check:theme all` 12/12 PASS；Fuwari `astro check` 0 errors / 0 warnings；各主题 `pnpm audit --prod` 0 critical、0 high。
- MCP 本地同步：`pnpm mcp:sync-local` → `~/.config/colophon-mcp/server.mjs`，version 1.0.0，18 tools。真实 stdio 只读检查：`get_site` `GakkiLov3/colophon-demo` / Fuwari；`validate` `ok:true, errors:0, warnings:0, issues:[], pending:[]`。

## 4. 生产候选与真实浏览器验收

候选部署 `73d42469`、`1e753488`（`https://colophonapp.pages.dev`，最终部署待最后一次提交后回写）。`/` `/app/` `/privacy/` `/terms/` `/changelog.json` `/mcp/colophon-mcp.mjs` 均 200；changelog 首条 1.0.0；MCP 单文件 1.0.0、18 tools。

真实 Ego Browser 任务 `colophon-10-acceptance`（Chrome）：
- Landing：标题/中文 lang 正常；无横向溢出；Privacy / Terms 链接与 favicon.ico 存在；页面含 18 tools；加载 1.0.0 更新日志。
- 未登录 App：标题由原先误显示“概览 · Colophon”变为“登录 · Colophon”；存在 `a.skip-link[href="#main-content"]`；主按钮/隐私条款入口正常；无横向溢出。
- 登录后工作台（现有 `GakkiLov3/colophon-demo`，Fuwari，19 posts / 5 projects / 35 notes）：Updates 弹窗显示 1.0.0 高亮；关闭后进入各路由。
- History：路由切换瞬间显示“加载中…”，没有闪现“还没有发布过”；随后显示真实发布 `0eddc03` 与记录。
- Site：SEO 输入框 placeholder 为“只粘贴 content 的值”；存在 `#site-visits` 与两个教程外链；无横向溢出。
- Overview：已有站点不再显示新手引导卡；无横向溢出。
- **用户反馈修复（19:14 生产验证）**：`#/overview` 原先因 `Layout` 只对空 route 加 `main--wide`，在 1908px 窗口下 `.main` 被限制 1080px，右侧发布卡离视口右缘 644px。修复为按 `tab === "overview"` 加 `main--wide`，部署 `1e753488` 后绕过旧 Service Worker 缓存重载验证：`mainClass: "main main--wide"`，main 宽度 1684（右缘 1908），`.studio` 右缘 1868，`.inspect` 右缘 1868，右缘留白 40px（即 main 右侧 padding），无横向溢出。

## 5. 独立对抗式复审

Reviewer 会话 `ses_d444c2ae8ffeADw7xtEfMomaXj`（只读）：
- 首轮（`2e67e7d`，部分范围）判 BLOCKED（仅因 G1 待账号），无 High；提出 1 Medium（MCP 标签工具缺翻译同步 / extra 字段 / pending 合并 / 出错不丢状态测试）与 2 Low（标签 schema 先验证原始长度再 trim、`mutatePostTags` 中途抛错可能留下部分暂存）。
- 已在 `84afe96` 修复：`TAG_ARG` 先 trim 再校验 1–30；`stagedChanges` 临时 Map 全部生成成功后才合并进 `pending.changes`；新增协议测试覆盖翻译文件 tags 同步、extra 保留、已有 pending upsert 合并、错误后保留已有暂存、trim 后长度边界。MCP tests 89→91。
- 全量范围复审（含 S1/S4–S7/公开材料/privacy/admin/manifest/Fuwari）：**进行中，结果待回写**。

## 6. 未完成 / 边界

- **G1 待用户提供专用全新 GitHub 测试账号**：需在真实生产环境由该账号完成 登录 → 建站（首次 OAuth / 仓库 / Pages）→ 写内容 → 发布 → 上线 → 更新 → 回退，并记录证据；在此之前不得声称 1.0 全链路验收通过，也不打 `v1.0.0` tag。
- 待办：最后一次提交后重建/部署并回写最终部署 hash/资产；CI 最终状态；`docs/README.md` 加入本验收记录；`PLAN.md` 最终状态；`v1.0.0` annotated tag 与 GitHub Release。
- 已记录边界：Chrome + Edge 为支持范围，Firefox / Safari 未验证；Cloudflare Pages Analytics beacon 仍在 DNT/GPC 下加载（0.8.2 披露）；D1 每日行 365 天懒清理；MCP 建站成功后仍上报匿名 `site_created`；`PLAN.md` 仅本地；历史验收文档不重写；主题剩余 moderate/low 为构建期传递依赖；`pnpm audit` 主仓剩余项待重扫确认。
