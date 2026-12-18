# Colophon 0.5.x 全量代码审查与健壮性审计

> 审计基准：v0.5.5（`940ed93` 之后、0.5.6/0.5.7 主题与双语示例内容更新已在工作区完成），目标版本 0.5.8。
> 审查范围、维度与执行方式见 [PLAN.md §3.0.5](../PLAN.md)。

## 1. 轨道与基线

| 轨道 | 范围 | 方式 |
|---|---|---|
| A | `core/`、`mcp/`、Pages Function、CI 与 GitHub API 失败模式 | 独立只读 subagent + 红队探针；主线程复核与修复 |
| B | `web/` 工作台、落地页、OAuth、存储、可访问性与状态机 | 独立只读 subagent；主线程复核与修复 |
| C | `colophon-themes/_shared/`、四主题、独立模板仓、checker 与 CI | 独立只读 subagent（见 §4） |
| D | 五个示例/模板仓与生产站点、工作流、脚本、旧站兼容 | 独立只读 subagent（见 §5） |
| E | 红队与健壮性故障注入、边界输入、异常响应与并发 | 独立只读 subagent（见 §6） |

基线门禁（修复前）：Core 22 files / 269 tests、MCP 4 files / 67 tests、Web 79 tests 全通过；`pnpm sync:kit:check` 四主题一致；`pnpm check:theme all` 四主题 PASS；Web build 成功。基线遗留问题由 A/B/C/D/E 各轨发现并逐条登记在下方。

## 2. A 轨：Core / MCP / 网络与数据完整性

| ID | 级别 | 位置 | 问题与影响 | 修复与回归测试 |
|---|---|---|---|---|
| A-01 | Medium | `core/src/github.ts` | `fetch` 无超时，response 文本读取不在受控 try/catch，断流可永久挂起或抛裸错误 | 加入可配置 `timeoutMs`（默认 30s）、`AbortController`，读取 body 纳入同一错误映射；`core/test/audit-058.test.ts` 覆盖超时与 body 读取失败 → `network`（`09e9baa`） |
| A-02 | Medium | `core/src/github.ts` | 429 与 403 secondary rate limit / `retry-after` 未映射为 `rate_limited`，引导成权限错误 | 统一识别 429、`retry-after`、secondary/abuse/rate-limit 文案；`audit-058.test.ts` 覆盖三类响应（`09e9baa`） |
| A-03 | Medium | `core/src/site.ts` | `listSites` 只翻 10 页（约 1000 仓）即静默截断；重复 cursor 无保护 | 按 `hasNextPage` 翻页至上限 1000 页，超限或游标异常抛受控错误，不再静默缺站；`audit-058.test.ts` 用 12 页验证（`09e9baa`） |
| A-04 | Medium | `mcp/src/session.ts` | 账号无活跃站点时无法解析显式 archived 仓库；根 URL 解析失败导致误报 `not_found` | 新增 `parseSiteTargetRepo` 解析仓库名、`github.com` 与 `*.github.io` URL；无活跃站点时用 `gh.user()` 取得登录名再检查 `archived`；`mcp/test/translations.test.ts` 覆盖无活跃站点、仓库名与根 URL（`09e9baa`、`92d4def`） |
| A-05 | Medium | `core/src/options.ts`、`core/src/site.ts` | 换主题时合并全部旧 options，旧主题自定义键会触发 `option_unknown` 卡死校验 | 新增 `pruneOptionsForManifest`，换主题仅保留目标 manifest、站点级与隐藏内置键；`audit-058.test.ts` 验证自定义键被丢弃且站点级/隐藏键保留（`09e9baa`） |
| A-06 | Medium | `core/src/runs.ts`、`core/src/graphql-site.ts` | Actions 查询不区分 workflow，同 commit 多 workflow 会误取 CI；只取最近 20 条；`waitForCommitRun` 一次网络错误即失败；冷启动未带 branch | 按 `.github/workflows/deploy.y*ml`（或名称含 deploy/pages）筛选 `workflow_id`；按 50 条分页；轮询容忍连续 3 次瞬时错误；`loadSiteState` 使用默认分支查询最新 run；`audit-058.test.ts` 覆盖 workflow 筛选、分页与容错（`09e9baa`） |
| A-07 | Low | `core/src/publish.ts`、`core/src/github.ts` | 会话中站点归档后写入入口不复查 archived，先创建对象再被 403；归档 403 被误报为 `forbidden` | `commitChangesDetailed` 写入前 GET 仓库元数据确认 `archived`，归档则直接 `repo_archived` 且无 blob/tree/ref 写请求；403 archived 文案映射 `repo_archived`；`audit-058.test.ts` 断言零写请求（`09e9baa`） |
| A-08 | Low | `core/src/content.ts` | 空 frontmatter `---\n---` 不匹配；闭合分隔符 `---foo` 被当作合法结尾把 `foo` 漏进正文 | 修正正则支持空块、CRLF 与行尾锚点；`audit-058.test.ts` 覆盖空块/CRLF/伪闭合（`09e9baa`） |
| A-09 | Low | `web/functions/api/token.ts` | GitHub OAuth token 交换 fetch/json 无超时无受控错误，异常会返回非 JSON 500 | 10s `AbortController` + try/catch + 非 JSON/5xx 返回 502 `{error:"exchange_failed"}`（`09e9baa`） |
| A-10 | Low | `.github/workflows/ci.yml` | 无最小权限、无 job 超时、actions 使用可变 tag | `permissions: contents: read`、`timeout-minutes: 20`，三个 action 固定到经 GitHub API 核实的 commit SHA（`09e9baa`） |
| A-11 | Low | `mcp/src/session.ts`、`core/src/content.ts` | `null` 删除不存在的非法 locale 被静默接受；`isContentLangCode("")` 返回 true | 校验每个输入 locale（含 null 删除）必须为支持的语言，空串不再合法；`mcp/test/translations.test.ts` 覆盖 `../x`、`fr` 拒绝与无译文残留（`09e9baa`） |
| A-12 | Low | `core/src/validate.ts` | `.site.json` 只校验内容目录非空，不拒绝绝对路径 / `..` / 反斜杠 / 盘符 | 新增安全的仓库相对路径校验（保留 legacy 尾斜杠兼容）；`audit-058.test.ts` 覆盖越界与非法路径拒绝（`09e9baa`） |

**A 轨已检查为 clean 的维度**：上传边界（base64 / 5MB / 魔数 / 命名冲突）、受控删除 WeakSet、URL 白名单与预览转义、翻译多文件正常暂存/发布/删除一致性、GraphQL 回退、expectedParentSha 冲突与回滚保护。

## 3. B 轨：Web 工作台、存储、OAuth 与可访问性

| ID | 级别 | 位置 | 问题与影响 | 修复与验证 |
|---|---|---|---|---|
| F1 | High | `useModalFocus.ts`、`UnsavedChangesDialog.tsx`、`ReportIssue.tsx` | `#root.inert` 把非 portal 的确认框自身变 inert，按钮不可点 | 两个弹窗 portal 到 `document.body`；生产浏览器验证确认框 `inRoot=false`、按钮可操作、取消保留表单、放弃后离开（`ea626c0`） |
| F2 | High | `PostEditor.tsx`、`useApp.ts`、`editor-issues.ts` | 确定性默认 slug 碰撞会覆盖已有文章 | `uniqueSlug` 避开已有 slug（`-2/-3…`），编辑器与 `savePost` 双重拒绝冲突并设 `slug_taken` 错误、聚焦 slug；`editor-issues.test.ts` + 生产浏览器验证重名报错且无 pending（`09e9baa`、`92d4def`） |
| F3 | High | `useApp.ts` | 先 `setSite(B)` 再加载 B 失败会把 A 的内容配给 B，甚至写进 B | 新增 `openConnected`：完整取回目标 site + state 后才原子切换；`openSite` / `handlePeerSite` / `locate` / `connect` / `create` 全部改为先加载后切换，失败保留旧站点；接管接管状态仅用最后一次远端快照（`useStorageOnly`），并加加载序号丢弃过期响应（`09e9baa`） |
| F4 | Medium | `unsaved-guard.ts`、`SiteSwitcher.tsx`、`Layout.tsx`、`UnsavedChangesDialog.tsx` | 切站、新建站点、退出登录绕过未保存确认，丢草稿 | Guard pending 支持 `run` 回调与 `runGuardedAction`；切站/新建/退出一律经过「取消 / 放弃并离开 / 保存并离开」；生产浏览器验证切站与退出均弹确认、取消保留编辑（`09e9baa`） |
| F5 | Medium | `useApp.ts`、`PostEditor.tsx`、`ProjectEditor.tsx` | 改 slug 不删除旧主文件/旧译文；改名到已有 slug 覆盖其他条目 | `savePost/saveProject(post, originalSlug)` 按旧 slug 找回原条目，原子写入新主文件与译文 + 删除旧主文件与全部旧译文；目标 slug 冲突拒绝；生产浏览器验证改名 pending 为 2 写 + 2 删，冲突时 `slug` aria-invalid 且无 pending（`09e9baa`、`92d4def`） |
| F6 | Medium | `session.ts`、`useApp.ts`、`analytics.ts`、`tabSync.ts` | 存储被禁用/配额满时登录抛错、租约永久卡在 claiming、统计 key 抛错 | `session.ts` 全部存储访问改为受控；`startLogin` 返回 false 并由 `login` 设置双语错误；`useApp` SITE_KEY 安全封装；`analytics` 存储异常降级；`tabSync` 内存租约回退；`tab-sync-fallback.test.ts` 覆盖 localStorage 全抛错仍可申领/释放租约（`09e9baa`） |
| F7 | Medium | `useApp.ts` | 根仓库归档/invalid 时 `locate` 死路；`SUGGESTED_REPO` 探测吞掉所有网络错误 | 根仓库 `repo_archived`/`invalid_manifest` 继续探测默认项目站并进入 Setup；建议站探测仅吞受控永久不存在错误，网络/限流继续抛出（`09e9baa`） |
| F8 | Medium | `Layout.tsx`、`useApp.ts` | 发布中被接管后旧标签清除不了已提交 pending；回退同样遗留；接管按钮可点 | `peerPublish.active` 时禁用接管（`takeOverEditing` 同样拦截）；发布提交成功即使失去租约也按 `remainingPendingAfterPublish` 从共享 pending 移除相同提交（保留新编辑）；回退在租约丢失且共享 pending 仍是回退前快照时清理旧草稿；`useStorageOnly` 失效旧加载；生产浏览器未触发破坏性接管，相关状态机由纯函数测试与代码路径复核（`09e9baa`、`92d4def`） |
| F9 | Low | `focus-field.ts`、`editor-issues.ts`、`PostEditor.tsx`、`ProjectEditor.tsx`、`ProfileEditor.tsx` | 译文校验错误聚焦主语言字段；社交 URL 错误没有可聚焦 id | `translationLocaleFromPath` 自动切到出错译文的标签并延迟聚焦；`issueTargetsField` 按当前语言视图过滤 aria-invalid/describedby；社交输入增加 `social-name-N` / `social-url-N` 与按路径映射；`editor-issues.test.ts` 覆盖；生产浏览器验证 English 译文标题为空时自动切到 English 标签并聚焦 `#title`、主语言不误标红（`09e9baa`） |
| F10 | Low | `useApp.ts`、`UploadButton.tsx` | 并发上传 / 保存期间上传争抢 `busy` 并可能产生冲突 | 统一 `setBusy` 同步更新 `busyRef`；`uploadImage` 在任何 busy 非空时直接拒绝并只清理自己的 busy；`loadState` 加请求序号防旧响应覆盖；生产构建后回归上传相关页面（`09e9baa`） |
| F11 | Low | `Site.tsx`、`Theme.tsx` | Site/Theme 保存进行中继续输入会在保存完成时被重置吞掉 | Site 与 Theme 表单整体包在 `<fieldset disabled={app.busy === "options"}>`，保存中不可再改；`.plain-fieldset` 重置边框间距；生产构建与输入/保存流程复核（`09e9baa`） |
| F12 | Low | `web/index.html` → `session.ts` | OAuth `error` 回调被忽略；token 端点非 JSON 泄露裸 SyntaxError | `handleCallback` 识别 `error` 清 URL 并抛出双语 `login.oauthFailed`；`exchangeCode` 捕获超时/非 JSON/缺 token 统一 `login.exchangeFailed`；`startLogin` 存储失败返回 false 并显示 `login.storageUnavailable`（`09e9baa`） |
| F13 | Low | `web/index.html` | 落地页移动导航 `aria-label` 硬编码中文不随语言切换 | `applyLang` 遍历 `header nav`，分别本地化桌面主导航与移动导航 aria-label（`09e9baa`） |

**B 轨生产浏览器证据（ego-browser；各部署 bundle 如实区分）**：部署 `8fed842a` 加载 `assets/app-BWnTJuUo.js`，实测退出按钮在未保存改动时弹出三按钮确认，取消保留编辑；退出按钮有未保存改动时弹出三按钮确认，取消保留编辑；切换网站选择 `colophon-demo` 时弹同一确认，取消仍为 `colophon-fuwari` 且标题保留；保存重名 slug 提示「这个链接名已经被另一篇内容使用，请换一个。」且无 pending；改名 `half-full-and-liubai` → `half-full-test-rename` 的 pending 精确为 `write half-full-test-rename.md` / `write half-full-test-rename.en.md` / `delete half-full-and-liubai.md` / `delete half-full-and-liubai.en.md`，随后只在本地清除测试草稿，远端未改动；译文校验自动切换 English 标签并聚焦标题；取消/放弃离开后 `localStorage` 无 pending 残留且 `#root.inert=false`。

## 4. C 轨：共享层、四主题与 checker

独立只读审查（`ses_d75b93b6dffeD7E6bi1sRk13w0`）覆盖 `_shared/`、四主题、checker 与模板一致性；首轮确认 `localized-content.ts`、`social.ts`、`images.ts`、`notes.ts`、`markdown.ts` 的 URL/嵌入校验、多语言 base 路径与 842ca41 的可访问性修复本身无回归。发现 C1–C9 后全部修复，主仓与主题提交 `42224a7` / `f0e2d33`。

| ID | 级别 | 问题 | 修复与验证 |
|---|---|---|---|
| C1 | Medium | `_shared/head.ts` 只在 `isArticle` 时使用传入分享图，四主题作品详情的 `cover` 永远不会成为 `og:image` | 改为 `suppliedShare || effectiveDefaultShare`，`isArticle` 只决定 JSON-LD 类型 / `og:type`；checker 给作品 fixture B 加入安全封面并断言四主题各语言壳的作品详情 `og:image` 精确等于 base/语言前缀后的封面 URL |
| C2 | Low | Template 分页 `<nav aria-label={t("pagination")}>` 无对应字典键，输出原始 `pagination` | `_shared/i18n.ts` 增加 `pagination: ["分页","Pagination"]`；checker 断言分页页 `aria-label` 不再是原始小写 key，并在 `assertI18n` 扫描全部字面量 `t("…")` 调用，未定义 key 直接失败 |
| C3 | Low | Fuwari 遗留 `category` 展示仍生成指向纯归档的 `?category=` 死链接，`getCategoryList` 为死代码 | 删除 `PostMeta` 分类块、`getCategoryUrl` / `getCategoryList`、`uncategorized` / `viewCategoryPosts` 字典键；schema 仍接受旧 `category` 字段但不再渲染，无遗留分类链接（同 D1） |
| C4 | Low | Fuwari / Sphere / Cactus 在 `features.katex=false` 时仍无条件打包并加载 KaTeX CSS | 三主题改用 `katex/dist/katex.css?url`，由 `siteFeatures.katex` 条件输出 `<link>`（与 Template 一致）；checker 新增 `katex-disabled` 构建，断言所有 HTML 不加载 KaTeX 样式表 |
| C5 | Low | 主条目缺省 `lang` 时正文主体无语言标注，英文壳回退中文正文时屏幕阅读器误读 | `_shared/localized-content.ts` 增加 `contentLangAttr(lang, siteDefaultLanguage)`，四主题文章 / 作品 / 关于页 / 小笺正文容器统一输出 BCP-47 内容语言（译文用译文语言，缺省回退站点默认语言）；checker 断言作品详情与关于页的内容 `lang` 标注及回退标注（同 D2） |
| C6 | Low | 共享 GitHub repo 卡片断网 / 限流后永久停在英文 `Loading repository…`，成功无描述也硬编码英文 | `_shared/markdown.ts` 增加 `colophonMarkdownLabels(lang)`，本地化加载 / 失败 / 无描述文案并由四主题配置传入；`.catch` 替换失败文案并隐藏省略号统计；成功时使用本地化无描述文案。复审发现首轮只更新了主题仓 `themes/*/astro.config.*` 而未同步五个示例 / 模板站配置，已修正：五个站点 `astro.config.{mjs,ts}` 全部改用 `colophonMarkdownLabels(buildLang)` 并传完整 labels 给 remark / mdast 插件；提交 `dddb2d9` / `188129f` / `7cdb9b2` / `d1c7b6c` / `353fe24`，主题仓模板文档与 `themes/template/scripts/colophon-base.mjs` 同步为 `648f75e` |
| C7 | Low | Cactus schema 的 `removeDupsAndLowerCase` 破坏作者标签大小写（`TypeScript` → `typescript`） | 改为按 trim 后小写去重、保留首次出现的作者原始大小写；`tagToSlug()` 仍负责 URL 小写化；checker 通过 |
| C8 | Low | `_shared/build-multilingual.mjs` 只合并 `sitemap-0.xml`，大站多 shard 时非默认语言 URL 丢失且残留语言目录 sitemap | `mergeSitemaps` 枚举每个非默认语言目录的全部 `sitemap-*.xml`，把 `<url>` 合并进根 sitemap 并删除语言目录下全部 shard 与 index；checker 断言根 sitemap 含所有非默认语言前缀且无残留 `en/sitemap-*` |
| C9 | Low | checker 覆盖缺口使 C1/C2/C4/C5/C8 与多语言分页可漏过 | 补齐：正向作品封面 `og:image`、分页 `aria-label`、字面量 `t()` key 解析、`features.katex=false` 构建、内容 `lang` 与回退标注、RSS `<item><link>` base/语言前缀断言、sitemap 多语言合并与残留断言、分页链扩展到 manifest 全部语言（Fuwari `zh_TW` / `ko` 一并覆盖） |

**C 轨复核**：`pnpm sync:kit:check` 四主题各 20 文件一致；`pnpm check:theme all` 四主题均 PASS，包含 root `/`、subpath `/demo/`、`katex-disabled`、空小笺四种构建；独立模板仓已同步 `template` 同名改动（`3e8154a`）。

## 5. D 轨：示例站、模板仓与生产站点

独立只读审查（`ses_d75be8fdcffeLPYmuqrRwOiwEi`）覆盖五个示例 / 模板仓与线上页面，无 High；D1–D9 处置如下，站点同步提交：`colophon-demo e76bb1a`、`colophon-fuwari 7edde53`、`colophon-cactus 33e0e81`、`colophon-sphere 3fdbf7d`、`colophon-theme-template 3e8154a`（五个仓库最新 Actions 均 `completed/success`；线上 138 项内容 / 路由校验 `138 passed, 0 failed`）。

| ID | 级别 | 问题 | 修复与验证 |
|---|---|---|---|
| D1 | Medium | Fuwari 遗留 `category` 渲染 `/archive/?category=` 死链接 | 随 C3 移除分类展示和 URL 辅助函数，schema 兼容保留旧字段；checker 与四站构建通过 |
| D2 | Medium | Template 主内容 / About / 小笺缺少正文语言标注，英文壳回退中文无 `lang` | 随 C5 统一 `contentLangAttr`；四站 Template 与独立模板仓已同步；生产 `/en/about/` 等页面验证出现内容 `lang`，checker 覆盖 |
| D3 | Low | 四站 `AGENTS.md` 受管块仍只写 `about.md`，未说明 `about.<locale>.md` | `core/src/agents-guide.ts` 的关于页说明更新为双语契约；用同一行替换同步四站 `AGENTS.md` 受管块（不改标记外人工内容）；主仓 `ddf899c`、四站同步提交 |
| D4 | Low | 示例站 / 模板 workflow 顶层授予 `pages: write` / `id-token: write`，actions 用可变 tag，无超时；Fuwari / demo 的 `npx only-allow` 未固定版本 | 五个仓库统一改为通用最小权限 workflow：顶层 `contents: read`、build job 仅 `contents: read` + `timeout-minutes: 15`、deploy job 仅 `pages: write` + `id-token: write` + `timeout-minutes: 10`；actions 全部固定到经 GitHub API 核实的 commit SHA；`preinstall` 固定 `npx --yes only-allow@1.2.2 pnpm`；五个仓库 Actions 均成功 |
| D5 | Medium | 独立模板仓 `.site.json` 声明 `rewriteBase: true`，但缺 `scripts/colophon-base.mjs`，workflow 硬编码仓库路径且绕过 manifest | 独立模板仓补入 `scripts/colophon-base.mjs`，改用由 `.site.json` 驱动的通用最小权限 workflow，不再硬编码仓库名 / base / Node 版本；Actions 成功（`colophon-theme-template` run on `3e8154a`） |
| D6 | Low | 四个项目站的 `robots.txt` 输出 `Disallow: /_astro/`，未包含站点 `BASE_PATH`，规则不生效 | `_shared/robots.ts` 改为基于 `rootSiteBase(baseUrl)` 输出 `${base}_astro/`；Cactus 保持由 `astro-robots-txt` 管理；四站生产 `robots.txt` 已验证为 `Disallow: /<repo>/_astro/`（Cactus 无该规则） |
| D7 | Low | Cactus / Sphere README 仍称演示 starter 且写「0.5.3 配套」；模板仓 README 路由列表遗漏 `/posts/` 并缺新地板说明 | 更新 Cactus / Sphere README 为林小满「半满」共享双语示例站与 0.5.8 契约；独立模板仓 README 更新为完整构建路由（含 `/posts/`、动态作品详情、标签页）及纯归档 / 作品详情 / 多语言 / 页脚地板说明 |
| D8 | Low | 模板仓残留未引用的 `public/og-default.svg` | 主题模板与独立模板仓均删除该文件；主题 checker 与四站构建通过 |
| D9 | Low | Sphere `.site.json` 固定 Node 20（已 EOL），Astro 4 较旧 | Sphere `.site.json#build.node` 升至 `22`，主题仓与 `colophon-sphere` 同步并 Actions 成功；Astro 4 主版本升级属破坏性升级、不在 0.5.8 收口范围内，留作后续主题升级候选并在此明确说明 |

## 6. E 轨：红队与健壮性故障注入

独立红队只读审查（`ses_d75abb267ffePChPUNFyL713Pj`）对 HEAD `92d4def` + 工作区编辑做故障注入，发现 E-01–E-08，全部修复并加入回归测试（`core/test/audit-058b.test.ts`、`web/test/robustness-058.test.ts` 等）。

| ID | 级别 | 攻击 / 故障面与影响 | 修复与验证 |
|---|---|---|---|
| E-01 | Medium | 损坏的 `site.json` / `profile.json` 被静默解析成 `{}`，下一次部分保存覆盖原有全部设置 / 资料 | `core/src/content.ts` 增加 `jsonObjectProblem`；REST 与 GraphQL 加载器把损坏 JSON 记入 `broken`；`updateOptions`、`applyThemeWithResult`、MCP `updateProfile` / `updateOptions`、Web `saveProfile` 在文件损坏时拒绝覆盖并给出受控提示；`audit-058b` 验证 `updateOptions` 拒绝且零 PATCH |
| E-02 | Medium | 译文专属 frontmatter 扩展字段在分组 / 重写时丢失，主条目扩展字段被复制到所有译文；复审发现 MCP `mergeTranslationPatch` 对已有译文打补丁时重建对象未保留 `previous.extra` | `ContentTranslation` 增加独立 `extra`；分组时保存译文自身 `extra`；`serializePostTranslation` / `serializeProjectTranslation` 只写译文 `extra`，主条目不再泄漏；`applyPendingChanges` 同步保留；`audit-058b` roundtrip 断言译文含 `translationOnly`、不含 `primaryOnly`。复审后 `mcp/src/session.ts#mergeTranslationPatch` 重建译文时复制 `previous.extra`，`mcp/test/translations.test.ts` 新增文章与作品部分补丁带 `translationOnly` 往返断言，MCP 70 tests 通过 |
| E-03 | Medium | 配额满导致 `localStorage` 写失败后，`stageMany` / `discardNoteDraft` 下次仍优先读旧存储，静默丢掉内存中已暂存编辑；复审发现 `deleteNote`、`applyPublishRemote`、`restorePending` 及发布路径的 base 读取仍有回读旧存储问题 | `writePending` 返回布尔值；新增 `pendingSourceFollowsMemory` / `choosePendingSnapshot` / `selectPendingBaseForDraft`，`stageMany`、`discardNoteDraft`、`deleteNote`、`applyPublishRemote`、`adoptOwnCommit`、`restorePending`、`publishNow`（初始 `expectedParentSha`）与 `finishPublish`（提交后剩余草稿 base）在持有租约时统一以内存 `pendingRef` / `pendingBaseRef` 为事实来源；`restorePending` 的 takeover 路径显式 `fromStorage=true` 重新读共享存储；`publishNow` 失租约后的共享 pending 清理分支仍以共享 storage 为准；`web/test/robustness-058.test.ts` 覆盖配额失败后旧存储不覆盖内存草稿、接管读取共享存储、发布优先内存 base 后的剩余草稿基准，Web 89 tests 通过 |
| E-04 | Low | 任意 409/422（包括 blob/tree 校验失败）都被误报为 `commit_conflict`，引导用户丢弃草稿 | `core/src/publish.ts` 只在 ref `PATCH` 的 409/422 上包装 `commit_conflict`；重试条件也只看 `commit_conflict`；`audit-058b` 用 tree 422 断言不是 `commit_conflict` 且无 PATCH |
| E-05 | Low | workflow 列表请求失败后回退全仓 runs，可能把同 SHA 的 CI run 当成部署状态；复审发现显式 `path` 存在时忽略 `name`，且 `getRunForCommit` 用过滤后的数量提前终止分页 | `core/src/runs.ts` 的 `isDeployRun` 统一按路径或名称匹配（`deploy.y*ml` 或 `deploy` / `github pages`），与 `resolveDeployWorkflowId` 一致；`getRunForCommit` 分页结束判断使用过滤前原始页长度；`audit-058b` 新增 `pages.yml` + `Deploy to GitHub Pages` 命中、以及第一页 50 条 CI run 被全部过滤后仍翻到第二页命中部署 run 的测试（Core 288 tests） |
| E-06 | Low | 损坏或旧结构的缓存快照通过 `readCache`，`restorePending` 异常使启动永久停在 `boot`；复审发现 `state.broken` 非数组或内容数组元素形状错误仍可进入运行时 | `web/src/lib/cache.ts` 校验 version、site / manifest.content、state / site 归属，新增 `isProfileLike` / `isPostLike` / `isProjectLike` / `isNoteLike` / `isBrokenList` 逐项验证 profile social、posts / projects / notes 元素必要字段与 `broken: {path, reason}[]`；`useApp.boot` 捕获恢复异常、清除本地快照与暂存并继续网络启动；`robustness-058` 覆盖缺 state、坏 `broken`、坏内容元素与坏 social 元素均返回 null（Web 88 tests） |
| E-07 | Low | manifest 路径校验接受 `?`、`#`、百分号编码穿越；REST 用 `encodeURI` 留下查询 / 片段语义 | `safeRepoPath` 额外拒绝 `?`、`#`、解码失败的百分号序列，以及解码后为 `.` / `..` / 分隔符 / 控制字符的段；`core/src/site.ts` 对 contents API 路径逐段 `encodeURIComponent`；`audit-058b` 覆盖三类非法路径 |
| E-08 | Low | 非法 base64 抛裸 `DOMException` 而非受控 `CoreError` | `core/src/github.ts#fromBase64` 包裹解码异常为 `CoreError("unknown", "GitHub 返回的 base64 内容无法解码。")`；`audit-058b` 验证 `@@@` 报受控错误 |

**E 轨已检查为 clean 的维度**：上传边界（SVG 拒绝 / 5MB / 魔数 / 重名）、受控删除凭证、URL 白名单与预览转义、OAuth state/replay/redirect、存储不可用降级、租约内存回退、翻译多文件原子提交、`expectedParentSha` 冲突检测与回滚清理、Actions 轮询 deadline 与连续错误容忍。

## 7. 迭代门禁与结论

- 最终本地门禁（首轮 `ddf899c`；复审修复 `3ad744c` / `f0641b6`）：Core **24 files / 288 tests**、MCP **4 files / 70 tests**、Web **89 tests** 全通过；Core / MCP / Web typecheck 与严格 `tsc --noEmit --noUnusedLocals --noUnusedParameters` 全通过；Web `pnpm build` 成功；`copy-lint dist/index.html --kind software` **0 FAIL / 2 WARN**（既有文案节奏提示）。
- 主题门禁：`pnpm sync:kit:check` 四主题 20 文件一致；`pnpm check:theme all` 四主题 PASS（root、subpath、`katex-disabled`、空小笺）；独立模板仓与 `themes/template` 逐文件一致（除 `.github`），README 与 `scripts/colophon-base.mjs` 已同步。主题提交 `42224a7` / `f0e2d33` / `648f75e`；最终 `check:theme template` PASS。
- 示例站：四站 `e76bb1a` / `7edde53` / `33e0e81` / `3fdbf7d` 与模板 `3e8154a` Actions 已成功；复审后最终配置提交 `dddb2d9` / `188129f` / `7cdb9b2` / `d1c7b6c` / `353fe24` 的 Actions 状态与最终生产抽检见 `docs/acceptance-0.5.8.md` §3；`verify-056.mjs --live` **138 passed, 0 failed**；生产 `robots.txt`、`/en/about/` 语言标注、项目详情 `og:image` 封面均抽检通过；四站内容与 uploads 哈希保持一致。
- 生产 Web 最终部署 `https://c49ac388.colophonapp.pages.dev`（生产 `https://colophonapp.pages.dev`）：最终 bundle `assets/app-DWHiZw7J.js` 与本地 `web/dist` 一致（SHA-256 `3082e379678855f47b278f1d2bdb712747451a1854901e774233af51a343d01d`）。最终部署上的浏览器抽检（ego-browser，任务空间 `colophon 058 final2`，禁用缓存）：落地页 `#agent` / `#languages` 存在，三张主题卡固定指向对应主题示例站，无横向溢出；滚动后六张明暗截图全部 `complete=true, naturalWidth=1440`，明暗 opacity 正确；点击切换后卡片矩形稳定且 opacity 翻转；`/app/` 加载 `assets/app-DWHiZw7J.js` 并到达 GitHub 登录入口，该次点击登录遭遇浏览器侧网络错误（「连不上 GitHub」），因此未声称在最终 bundle 上完成了登录后写入交互。已登录工作台真实生产证据来自部署 `8fed842a`（加载 `assets/app-BWnTJuUo.js`：未保存退出 / 切站确认与取消保留编辑、译文校验聚焦、重名 slug 报错、改名 4 文件 pending、取消 / 放弃离开清 pending 且 `#root.inert=false`）与部署 `9ae814c5`（加载 `assets/app-g2pwWSw7.js`：GitHub 登录后进入 `colophon-fuwari` 概览 17 文章 / 5 作品 / 35 小笺，并打开 `#/posts/new` 编辑器）；后续构建差异为版本号 / 复审修复并以单元测试和真实生产路径验证。
- 生产 MCP：`/mcp/colophon-mcp.mjs`、`mcp/dist`、`web/public/mcp`、`web/dist/mcp`、`~/.config/colophon-mcp/server.mjs` SHA-256 均为 `254c7b6f477062d76d8c8fcefb815342d6c64fb08b7af64a6d0598c62b4b8080`；`--version = 0.5.8`，16 个工具；真实生产 `get_site {}` 仅返回 5 个活跃仓库，显式请求 `colophon-demo-legacy` 返回受控 `repo_archived`，非法译文 locale `../x` 返回 `invalid_input`，`discard_changes` 正常。
- 残余：落地页版式检查原生命令仍有既有 `edge-left` / `screen-short` / `screen-height` / `neighbour` 基线项（`.taste-skill/waivers.json` 记录了 5 条已评审的 Atelier 设计偏差，非本次改动引入）；Sphere Astro 4 主版本升级留待后续主题升级；除此之外无未解释 High / Medium / Low。独立复审经历三轮（首轮 FAIL 6 项、第二轮 FAIL 2 Low、第三轮 PASS），完整结论与关闭记录见 `docs/acceptance-0.5.8.md` §5。
