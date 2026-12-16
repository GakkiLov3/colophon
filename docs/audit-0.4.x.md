# Colophon 0.4.x 对抗式审计与版本修补记录

> 审计日期：2026-12-17。六个并行只读审计覆盖 Core/安全并发、Web 工作台与落地页、主题共享 kit/四主题/checker、全部产出站与演示站、红队复现、文件精简与文档仓库卫生。审计期间未修改运行中的仓库；所有复现探针都在 `/tmp` 副本执行。

## 1. 审计来源

| 报告 | 范围 | 结论摘要 |
|---|---|---|
| `01-core-security.md` | Core、数据与安全、并发、上游契约 | FAIL：High 3 / Medium 8 / Low 5 |
| `02-web-ui.md` | Web 工作台、落地页、Web Interface Guidelines | FAIL：High 1 / Medium 10 / Low 9 |
| `03-themes.md` | `_shared`、四主题、checker、主题契约、WIG | FAIL：High 2 / Medium 10 / Low 7 |
| `04-generated-blogs.md` | 真实产出站、演示站、全站 SEO/可访问性/性能 | FAIL：High 4 / Medium 8 / Low 6 |
| `05-redteam.md` | 只读红队复现、边界与测试盲区 | FAIL：Medium 3 / Low 4（含测试盲区） |
| `06-streamline-docs.md` | 文件精简、文档/仓库卫生、依赖/构建产物 | 量化盘点与清理候选 |

审计报告原文保留在 `/tmp/colophon-audit/`（临时复现产物不计入仓库）。本文件合并去重后的实施顺序按“安全与数据完整性 → 主题可用性与契约 → 工作台可访问性/本地化 → 精简与文档卫生”。

## 2. 版本编排与提交

### 0.4.1 — 安全、数据完整性与发布可靠性
- App commit：`58a4b81`（叠加 `e6bf41c` 基线），主题仓 commit：`822f372`；独立初审 FAIL 7 项，修复后独立复审 **PASS**（`/tmp/colophon-audit/audit-041-review.md`）。
- Core：统一 URL 白名单（资源/http(s)/导航+mailto/拒绝反斜杠与协议相对）、严格日历日期、manifest 解析与字段类型校验、选项 min/max/step、identity/menu 清空校验、语言归一化（applyTheme/updateOptions/rollback）、上传拒绝 SVG + MIME/魔数/5MB + 并发安全重试、`createSite` 预检在 `/generate` 前、GitHub 客户端禁止向第三方 origin 发 token、活动分页 exact-500 探测、回退跨主题 id 拒绝与删除全部小笺输入确认词。
- Web：未保存路由守卫（前进/后退/侧栏/程序导航/浏览器取消恢复）、可测发布轮询 helper（超时/连续失败/取消，不再把已提交误报失败）、Site payload 显式发送 identity/menu、boot 仅在永久错误忘记站点/仅 401/403 清 token、退出登录清活动缓存、History 日期 locale 与小笺删除警告。
- 主题/checker：共享 URL/base 幂等/sitemap root/404 仅匹配 shell 根、四主题 schema 过滤不安全 cover/link/ogImage、checker 临时副本+锁与 fixture 冲突保护+目标存在性断言+恶意 URL 回归 fixture。
- 自动验证：Core `typecheck` + **16 files / 221 tests**；Web `typecheck` + **48 tests** + `vite build`；`pnpm sync:kit:check` 4 主题 × 16 文件；`node scripts/check-theme.mjs all` 四主题 PASS。

### 0.4.2 — 主题可用性、可访问性与本地化
- 主题仓 commit：`f004a30`；独立对抗式审计首轮 **FAIL**：唯一阻断项为 Fuwari 移动端主题切换因面板 `hidden lg:block` 失效（`LightDarkSwitch.svelte`）；另有 Sphere 空 about 回退、Fuwari color-scheme/地标 `rel`/ko aria 等低风险项。修复与 0.4.4 清理合并于主题仓 `dec1f2f`，并重新通过 checker all、astro check（Fuwari 0 errors）。
- 共享：跳过链接样式、标题 scroll-margin、表格横向滚动、reduced-motion/touch、任务列表复选框 SSR aria-label、单段 `:::note` fallback 保留行内 Markdown、GitHub 卡片检查 `response.ok`、小笺热力图单元格尺寸/焦点/对比。
- Fuwari：暗色内容卡与页脚文字、重复 Footer/ID、可访问搜索与菜单、BackToTop/ButtonLink/分页/相邻文章死链、空头像占位、日期与 aria/alt/复制按钮本地化、系统主题/存储异常保护、`color-scheme`、字体与构建配置类型检查。
- Cactus：页脚内容卡与导航换行、Analytics views、ThemeProvider 系统/手动偏好、空 about 回退、Biome 排除同步 kit 并清零错误。
- Sphere：移除首屏 `.animate opacity:0` 与渲染阻塞脚本、粒子/星星遵循 reduced-motion/隐藏页暂停、主题 localStorage 仅手动切换写、搜索输入标签/焦点/无结果、筛选排序 URL 同步与 aria-pressed、Drawer inert/Escape、标签 slug 小写/非法字符归并。
- Template：暗色模式可达与切换、skip link/main、`color-scheme`、条件加载 KaTeX CSS、PNG 默认 OG、日期本地化与总计数量、空 about 回退、sitemap 根 base。
- 验证：四主题 `astro check` 0 errors（各 1 个共享 `execCommand` hint）；Cactus `biome check` 0 errors/6 warnings；`sync:kit:check` + `check-theme all` 四主题 PASS。

### 0.4.3 — 工作台与落地页 WIG/可访问性
- App commit：`56fa01f`；独立对抗式审计首轮 **FAIL**（6 Medium）：仅 color/font 内联面板接 dialog/Escape/Tab/外点关闭、`aria-pressed` 未读 ProseMirror stored marks、Source→WYSIWYG 后内容区 aria 名称丢失、英文主题描述未消费 `descriptionEn`、AuthTools 语言按钮 aria-label 误用“主题”、ReportIssue 焦点可逃逸到 body。全部修复于本次 App 提交：所有内联面板加 `data-wys-panel` 并传入触发按钮、恢复焦点；selection 读取 `state.storedMarks`；内容区 effect 依赖 `[sourceMode, ready]`；`themes.json` 提供 `descriptionEn` 且 Theme/Setup 使用；语言按钮改为明确切语言文案；ReportIssue 加 focusin 重定向、Tab 回绕、`tabIndex=-1` 与 mousedown 防失焦。
- 路由级未保存守卫接入所有表单；缺失文章/作品 slug 呈现本地化 not-found 并禁止回退保存；浅色 token 对比度、按钮/上传按钮统一样式、编辑区/TagInput 可见焦点与 AX 名称；WYSIWYG 内联面板 dialog/焦点/Escape/外点关闭与格式按钮 `aria-pressed`；主题/站点/Setup 表单 label 关联和本地化；登录/Setup 语言与明暗控制；浏览器语言回退与 t() 占位符安全；落地页按钮不换行、初始不写 localStorage、OG/aria 本地化；主题缩略图本地资源 + 失败占位；History 日期 locale、ReportIssue 焦点圈闭、TableEditor 遮罩不丢编辑；列表编辑改为链接、删除加条目 aria-label；新建文章默认本地日期；清理未使用符号。
- 验证：Core typecheck + 221 tests；Web typecheck + 48 tests + build；`tsc --noUnusedLocals --noUnusedParameters` 无输出。

### 0.4.4 — 精简、文档与仓库卫生
- 已落地（主题仓 `dec1f2f` 与本次 App 提交）：清理主题死资源（Fuwari 未引用 demo banner/avatar、死脚本与两个死组件、Cactus `.github` 6 文件/测试标签/未用字体、Sphere 重复锁文件与未引用预览资源、`previews/template.png`）及 App 落地页 4 张未引用图片，共删除约 **2.14 MB** 源文件；更新 Cactus/Sphere README、主题路由数 11、core/README 模块与测试说明、PLAN/README/AGENTS；统一 Fuwari `packageManager` 为 `pnpm@11.28.5`（主题仓已提交）与 Web deploy 使用 `npx wrangler`；清理 `AUTH_STRINGS`、重复 skip-link CSS、未使用 `theme.switchFailed` 等本次引入冗余。
- 最终自动验证：Core typecheck + 221/221 tests；Web typecheck + 48/48 tests + `tsc --noUnusedLocals --noUnusedParameters` 干净 + Vite build；`pnpm sync:kit:check` 4×16；`node scripts/check-theme.mjs all` 四主题 PASS；Fuwari/Sphere astro check 0 errors（共享 CodeCopy execCommand 1 hint）。
- 保留：历史验收文本、真实截图证据、共享 `_colophon` 副本（契约要求）、有效示例与测试 fixture。

## 3. 已知残余 / 需要运维决策
- 三个上游主题演示快照（`colophon-fuwari` / `colophon-cactus` / `colophon-sphere`）及 `colophon-demo` 的线上主题文件刷新属于发布后运维（需推送主题仓并逐站更新）；`colophon-04-test` 与 `colophon-demo` 是工作台真实 Fuwari 验收站。
- 隐私/低风险项（Pagefind 分语言 binary 扫描、Fuwari 少量剩余外文 aria、新语言需要扩展共享标签表、极少数月末热力图月份标签轻微挤压）不阻塞 0.4.x。
- 审计截图与历史记录保留在 `docs/acceptance-0.4/` 与 `/tmp/colophon-audit/`。
