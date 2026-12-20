# Colophon 0.7.2 验收记录 — 全流程只看不写导览与 UX 大优化

> 对应 [PLAN.md §3.3.2 / §3.3.3](../PLAN.md)、版本 `0.7.2`。日期：2026-12-20。
> 范围仅 `web/` 的 HTML / CSS / TSX、测试与文档；不改 `core/`、`mcp/` 业务逻辑、`colophon-themes`、模板仓、主题契约或服务端。`useApp` 仅移除旧六步教程的 `POST_SAVED_EVENT` 派发。
> 验收方式：本地自动门禁 + 真实生产环境（`https://colophonapp.pages.dev`）浏览器验收（`ego-browser`，任务空间 `colophon-072-acceptance`）+ Colophon MCP 只读回归 + 独立只读 subagent 对抗式复审。0.7.2 为纯浏览器呈现 / 交互与文案改动，按 [docs/ACCEPTANCE.md](./ACCEPTANCE.md) §1 记录“纯浏览器呈现”单渠道语义例外，以 MCP 只读版本 / 16 工具 / 站点读取 / 校验回归作替代验证；未新增或变更 MCP 协议与工具。

## 1. 代码落点与本地门禁

- **导览 v2（4 章 17 步，只看不写）**：重写 `web/src/lib/tour.ts`、`web/src/components/TourOverlay.tsx`、`web/src/components/HelpButton.tsx`；`web/src/App.tsx`（进度状态机优先、跨路由常挂载、新鲜 / 继续 / 选章、焦点归还、路由焦点与后台标签页完成标题）、`web/src/pages/Overview.tsx`（引导卡入口 / 锚点）、`web/src/lib/i18n.ts`（中英全量导览 / 帮助 / 账号 / 外观 / Setup 文案）；移除 `web/src/lib/app-events.ts` 与 `useApp.ts` 中旧 `POST_SAVED_EVENT` 派发。步骤：`welcome` → `overview-preview` → `nav-map` → `overview-status` → `posts` → `post-editor` → `post-save` → `notes` → `projects` → `profile` → `site` → `theme` → `history` → `publish-flow` → `open-site` → `install-pwa`（可选自动跳过）→ `finish`；顺序、路由、锚点、只读静态断言在 `web/test/tour.test.ts`。
- **顶栏 / 账号菜单 / 外观**：新增 `web/src/components/AccountMenu.tsx`、`AppearanceControl.tsx`、`AuthTopbar.tsx`，移除 `AuthTools.tsx`；顶栏仅保留品牌 / 站点选择器 / 帮助 / 账号菜单；更新日志、反馈、三态外观（日间 / 夜间 / 跟随系统，`aria-pressed`）、语言、用户名、退出与登录收进菜单（Esc 关闭并归还焦点、Tab 约束在面板内、`hidden` 保持 Updates / Feedback 组件挂载）。登录与 Setup 共用 `AuthTopbar`，外层 `main#main-content[tabIndex=-1]`。
- **Setup 首屏**：`web/src/pages/Setup.tsx` 先展示地址模式、已选主题摘要卡（缩略图 / 名称 / 定位 / 能力摘要）与创建按钮；“更换主题”展开 11 套主题网格、能力清单、保留说明与“使用默认主题”入口；连接已有站点保持次要；默认逻辑仍为 `app.themes[0]?.id ?? DEFAULT_THEME`；不创建站点。
- **Landing / 样式 / 焦点**：`web/index.html` Agent 四步改为动作标题并降级工具名、删除 `#more` 装饰性 01–06 编号、390 收紧留白、高对比 / 强制颜色；`styles.css` / `atelier.css` 字号改 rem 且下限 0.75rem、静态容器去 hover 抬升、按压反馈 / reduced-motion、高对比 / forced-colors、`--muted` 加深与 `.caps-no` 去透明、发布完成摘要、热力图 12px、`.md-tool` / `.btn--sm` / `.tour-close` 等 ≥36px；`ConfirmDialog.tsx` 危险操作默认聚焦取消并使用 `.btn-danger-solid`，`Layout.tsx` 冲突弹窗默认聚焦「稍后处理」；`App.tsx` 非教程 / 无系统弹窗的 hash 路由切换将焦点移到 `main#main-content`。
- **测试**：`web/test/tour.test.ts`（4 章 17 步、状态机、启动门禁、v2 存储 / v1 不迁移、只读 / 无旧 action-terminal 静态断言、圆角路径、卡片定位）与新增 `web/test/design-tokens.test.ts`（三份样式 rem 字号下限与禁止 px、明暗对比度 ≥7:1 / ≥4.5:1、高对比 / 强制颜色 / reduced-motion、Landing 去编号 / Agent 文案 / 结构、危险确认与冲突焦点静态断言、Auth 壳 `main#main-content`）。
- **本地门禁**（最终代码，`pnpm verify`）：exit 0；arch OK（22 core files）；Core 26 文件 / 314 tests；MCP 5 文件 / 82 tests；Web 133 tests / 0 fail；三包 typecheck + strict unused；MCP / Web build；SW `colophon-shell-3f79cc0873b3`。
- **Landing 门禁**：`copy-lint` **0 FAIL / 0 WARN**；`layout/check.mjs --sizes 1440x900` **exit 0 / no findings**；`--sizes 390x844` 的 `#editor` `empty-band` 已清零，仅余已登记于 `web/.taste-skill/waivers.json` 的 `hero-fold`（保留 390 首屏标题 / 导语 / 双 CTA / 数据行 / 预览开头，理由见 waiver）。
- **文档 / 版本**：`web/src/lib/feedback.ts`、`mcp/package.json`、`mcp/src/config.ts`、`mcp/test/server.test.ts`、`web/public/changelog.json` 均为 `0.7.2`；README / README.zh / PLAN / docs/README / web/AGENTS / docs/design-atelier / .taste-skill/copy.md 同步。

## 2. 真实生产环境验收

生产部署为 Cloudflare Pages `colophonapp` 手动部署。复审前的候选构建 `814fd20b` 已完成下表全流程验收（资源 `app-BdgYdO_z.js` / `app-PHhjFu3p.css`，SW `colophon-shell-c08a9162ce0d`）；复审后修复的最终构建、资源 hash、部署 ID 与最终生产复验见 §5。浏览器真实登录 `GakkiLov3`，站点 `colophon-demo`（Fuwari），验收前后未切换主题、未保存草稿、未发布；`colophon-demo` 站点侧 `get_site` 17 posts / 5 projects / 35 notes，pending 0，`lastRun` 仍为 `c562571`（2026-12-20T02:32Z，0.7.1 更新主题文件）；`validate` `ok:true, errors:0, warnings:0, issues:0`。

- **顶栏 / 账号菜单 / 三态外观**：DOM 顶栏只含 `.brand` / `.site-picker` / `.spacer` / `.help-menu-root` / `.account-menu`；账号面板包含日间 / 夜间 / 跟随系统（选中 `aria-pressed`）、语言、更新日志、反馈、退出；打开面板聚焦面板、`aria-expanded=true`，Esc 关闭且焦点回账号触发按钮；逐一点击三种外观写 `localStorage["colophon.mode"] = light/dark/system` 且 `html[data-theme]` 与 `aria-pressed` 同步（日间 light / 夜间 dark / 跟随系统解析 light）。
- **帮助菜单**：打开显示开始 / 继续（第 N 章 · x/y）/ 从头开始 / 四章选择；Esc 关闭且焦点回帮助按钮；完成后立即（无需刷新）不再显示继续，Overview 按钮在已完成进度下显示“重新观看 / 从头开始”语义（本轮完整导览后帮助菜单无“继续导览”，仅“从头开始”）。
- **路由焦点 / 热力图**：点击侧栏文章与概览后 `document.activeElement.id === "main-content"` 且 `document.title` 更新（文章 · Colophon / 概览 · Colophon）；Overview 热力图 365 个 `role=gridcell`，月份 / 星期 / 总计 / 图例 computed `font-size:12px`；聚焦日期格后方向键可移动（`ArrowLeft`/`ArrowRight` 为 ±7 天，边界不越界）。
- **4 章 17 步完整导览（只用「下一步 / 开始导览 / 完成导览」）**：从 Overview 帮助菜单启动，依次验证 17 步 `id / hash / 标题 / 章节进度`：
  `welcome #/ 欢迎来到 Colophon` → `overview-preview` → `nav-map` → `overview-status` → `posts #/posts` → `post-editor #/posts/new` → `post-save #/posts/new` → `notes #/notes` → `projects #/projects` → `profile #/profile` → `site #/site` → `theme #/theme` → `history #/history` → `publish-flow #/` → `open-site #/` → `install-pwa #/` → `finish #/`。除欢迎 / 收尾居中卡外，15 个锚点步骤均有 SVG 高亮路径，目标全部非空非零尺寸；步骤切换后焦点在说明卡内、`role=dialog` / `aria-modal=false`、`aria-live` 存在；最后点击“完成导览”结束，`pendingBar=false`、`articles=17`、导览 progress v2 `{lastStepId:"finish", completed:true, completedChapters:["overview","content","site","publish"]}`，未发布、未改站点。
- **高亮轮廓与实测圆角**：读取 `getComputedStyle(target)` 的四角圆角并由同一轮廓生成 SVG mask 洞 + 2px 描边。实测：
  - 胶囊按钮 `[data-tour="new-post"]` / `[data-tour="new-project"]`：目标 82×36、`border-radius:999px` → 高亮外框 90×44（外扩 4px）弧半径 `A 22 22`；`[data-tour="post-save"]` 125×40 → 133×48、`A 24 24`。
  - 卡片 `[data-tour="editor-form"]` / `profile-form` / `site-identity` / `theme-current` / `notes-composer`：`border-radius:18px` → 外框圆角弧 `A 22 22`；无圆角 / 链接 / 列表目标（`nav-map`、`history-list`、`publish-status`、`open-site`、`install-pwa`）`0px` → 外框 `A 4 4` 偏移轮廓。
  - 页边批注卡与目标自动避让：1440×900 下卡片均在视口内；长页面平滑滚动到目标（Notes 步骤 2.5s 后目标 `top 72 / bottom 859` 完整可见、卡片 `top 663 / bottom 884`）；`prefers-reduced-motion: reduce` 下滚动即时且 `.tour-card` `transition-duration:0s / transition-property:none`。
- **接管暂停 / 恢复 / 目录 / 返回**：在 `nav-map` 步骤用真实点击页面标题，立即折叠为右下 `继续导览 · 第 1 章 3/4` 胶囊（`.tour-root` 卸载）；点胶囊恢复同一步并重新聚焦卡片。Tab 离开卡片（第 7 次 Tab）同样折叠；点胶囊恢复。打开「目录」显示四章及当前章 `aria-current="step"`；点第 3 章“站点：设置…”跳转到 `site #/site`；点“跳过本章”到 `publish-flow #/` 且 `completedChapters:["site"]`；点“上一步”回到 `history #/history` 且章节完成标记回退。
- **完成 / 继续 / 刷新 / v1 不迁移**：完成后帮助菜单无继续；从头开始清空 `completedChapters`（`[]`）并回到欢迎，进度写 `colophon.tour.v2.GakkiLov3/colophon-demo`；教程中刷新后无 `.tour-root` / `.tour-chip` 残留，重新打开帮助出现“继续导览（第 1 章 · 1/4）”并从欢迎恢复；手工写入旧 `colophon.tour.v1.GakkiLov3/colophon-demo (completed)` 时帮助只显示开始 / 章节，不显示继续，Overview 按钮为开始导览，验证后清理 v1 / v2。
- **未保存守卫与确认后推进**：跳到 `post-editor`，真实点击 `#title` 并输入测试标题；点胶囊恢复后“下一步”到 `post-save`，再“下一步”前往 `notes` 被未保存守卫拦截；弹窗（取消 / 放弃并离开 / 保存并离开）出现时 `.tour-root` 保留但 `visibility:hidden`、步骤停在 `post-save`；取消后弹窗关闭、导览恢复可见、输入保留、步骤保持；再次下一步并“放弃并离开”后路由到 `#/notes` 且导览自动推进到 `notes`（不折叠为胶囊、进度 `lastStepId:"notes"`）；测试未产生任何本地草稿 / 服务端内容。
- **系统弹窗暂停**：在 `notes` 步骤打开 UpdatesDialog（`modal-backdrop z-index:50`、`#root inert`），`.tour-root` 保留但 `visibility:hidden`、焦点在弹窗内；关闭后 `.tour-root` 恢复可见且仍在 `notes`，不抢回焦点；确认 `TourOverlay` 的 DOM 同步检查 + MutationObserver 处理。
- **锁屏接管恢复**：保持导览在 `notes`，模拟另一标签页写入 `colophon.lease.v1.gakkilov3/colophon-demo`（`tabId:"other-test-tab", epoch+1`）；3s 内心跳检测到并出现 `.lock-screen`（“此网站正在另一个标签页编辑”），`.tour-root` 卸载、帮助按钮禁用且 `aria-label` 带“需要先取得编辑权…”原因；点击“在此处继续”后锁屏关闭、帮助恢复可用、导览从 `notes` 恢复（未丢步骤）。
- **离线暂停 / 本地推进**：CDP 离线后离线横幅出现、帮助保持可用（离线只读导览），从 `notes` 点“下一步”仍可在本地路由推进到 `projects #/projects`（不发起教程网络请求）；恢复联网后离线横幅消失，步骤停留 `projects`。
- **登录 / Setup 壳与首屏**：
  - 新页面（未登录 session）确认 Login：`.auth-shell` + `.auth-topbar`（品牌链接 `/`、更新日志、三态外观、语言）、`main#main-content[tabIndex=-1]`、品牌按钮 / 登录 CTA / “第一次使用？”折叠提示可见，390×844 无横向溢出（顶栏 390、品牌文字隐藏、按钮 38/38/62 宽）。
  - 真实工作台通过“切换网站 → 新建网站”进入 Setup（不创建）：`.auth-shell` / `.auth-topbar` / `main#main-content` 一致，品牌 `href="/"`；1440×900 与 390×844 的地址模式、主题摘要卡、创建按钮均在首屏内（1440 创建按钮 bottom 765；390 bottom 790 < 844，`scrollY=0`），390 修复卡片宽度后 `scrollWidth=390` 无横向溢出；展开“更换主题”后 11 张主题卡、能力 / 保留说明 / “使用默认主题”可见，390 展开态无横向溢出（卡片右缘 364、picker 右缘 381），收起可用；“返回当前网站”回到工作台概览且顶栏恢复。
- **响应式 / 明暗 / 中英**：1440×900、1280×720、1024×768、768×900、390×844 下欢迎卡（居中 540 / 移动 358 宽）均在视口内、`overflowX=false`、按钮最小高度 ≥36px；390 下跳到 `site` 步骤时卡片 `16..374 / 594..811` 完整在视口、高亮存在、目标 `273..572` 可见；夜间 + 英文（可通过账号菜单切换）导览标题 / 正文 / 按钮 / 站点行均英文，卡片背景 `rgb(30,38,33)`、文字 `rgb(238,233,220)`；`prefers-reduced-motion` 已验；`prefers-contrast: more` / `forced-colors: active` 由 `design-tokens.test.ts` 静态断言与样式覆盖，未使用真实高对比 / 强制颜色操作系统配置做截图。
- **Landing 16 组合与交互**：1440×900 / 1024×768 / 768×1024 / 390×844 × zh/en × light/dark 全矩阵：`data-lang` / `data-theme` 均匹配，无横向溢出（`scrollWidth === innerWidth`），四步 Agent 标题为中英动作短语且工具名在 `.agent-tool`、`#more` 无 `.more-k` / 装饰编号，能力对比按钮高 44；真实点击 `[data-theme-toggle]` / `[data-lang-toggle]` 正确切 `colophon.mode` / `colophon.locale` / `aria-pressed` / `document.title`；点击能力对比打开 modal 后焦点进入 `.caps-modal`，Esc 关闭并归还 `[data-caps-open]`、恢复 body 滚动；等价 200% 缩放视口 720×450 无横向溢出；1440 下模拟 150% 文字（`html font-size:24px`）无横向溢出（h1 计算 80.64px、Agent 正文 25.5px）。
- **发布完成闭环 / 剪贴板 / 读屏**：发布完成摘要组件与后台标签页 `document.title` 完成标记由实现 + 类型 / 测试覆盖；本轮验收**未真实点击发布**（避免再次改动 `colophon-demo`；0.7.0 已有发布完成 / 回退记录），因此未在真实生产触发一次新的发布完成路径。`ego-browser snapshot` 已抽查 Landing / Login / Overview / Tour 的角色与名称（heading / button / dialog / aria-label）；**VoiceOver 真机朗读未执行**，作为平台边界记录。

### 双渠道 / 环境边界

- **Colophon MCP（本地 `0.7.2` / 16 工具）**：`tools/list` 与 0.7.1 一致（`list_templates`、`create_site`、`get_site`、`preview_changes`、`upsert_project`、`upsert_note`、`upload_image`、`delete_content`、`upsert_post`、`update_profile`、`update_options`、`set_theme`、`validate`、`publish`、`get_status`、`discard_changes`）；`get_site colophon-demo` 返回 profile 林小满、theme Fuwari、17 posts / 5 projects / 35 notes、pending 0、lastRun `c562571`；`validate` `ok:true, errors:0, warnings:0, issues:0`；本版无 MCP 协议 / 工具变更。
- **未制造 / 未执行的边界**：未在真实生产制造远端冲突（`conflict` / `remoteUpdate` 共用导览暂停卸载路径，锁屏接管已真实覆盖）；未对全部 12 个示例站逐站运行 MCP 全量脚本（本次只读回归覆盖 `colophon-demo` 与 16 工具契约）；未在 Windows / Edge / Firefox 真机、Safari 安装对话框或 VoiceOver 朗读环境执行；未修改 `colophon-themes` / 11 套主题源码 / 模板仓 / 服务端。所有浏览器测试未产生待发布草稿，测试后清理 `colophon.tour.v1` / `v2`、编辑器临时输入与 `colophon.mode`（恢复 light）/ `colophon.locale`（恢复 zh）。

## 3. 事故 / 清理

本轮未发生真实发布或站点数据改动；`colophon-demo` 保持 17 / 5 / 35，pending 0，lastRun `c562571`。测试临时写入的 `colophon.tour.v1/v2`、模拟租约（接管后由应用重新申领）与输入标题均在本轮清理；未修改 GitHub 远端内容。

## 4. 独立只读 subagent 对抗式复审

（待最终运行后回写结论、发现与收尾。）

## 5. 最终提交 / CI / 部署 / tag / Release

（待最终 git push、CI、Cloudflare Pages 部署、`v0.7.2` tag 与 GitHub Release 后回写。）
