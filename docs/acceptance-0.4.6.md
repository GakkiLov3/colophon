# Colophon 0.4.6 验收记录：离开确认、更新日志与反馈

> 文档状态：历史记录（对应版本快照）；当前定位与有效规则以 [AGENTS.md](../AGENTS.md)、[PLAN.md](../PLAN.md) 为准，文档索引见 [docs/README.md](./README.md)。

> 对应提交：`25ee216`（功能）与 `1041ef2`（生产验收发现的标题修复）；文档提交见文末。
> 小笺契约（`notes` 无标签、四主题热力图地板能力）、GitHub 仓库唯一事实来源、token 不进日志、不自建后端均未改变。

## 1. 范围与决定

| 阶段 | 用户可见行为 | 关键实现 |
|---|---|---|
| A | 有未保存修改时点击站内链接/路由：不再弹浏览器原生 `confirm`，改为应用内浮动对话框，提供「取消 / 放弃并离开 / 保存并离开」。 | `unsaved-guard.ts` 状态机、`useUnsavedGuard.ts` 路由拦截、共享 `Modal` + `useModalFocus`、六个表单（文章、作品、资料、小笺、站点、主题）的保存函数分离；保存进行中保留遮罩并阻止再次导航；远端冲突选择接受远端时留在当前页并提示。 |
| B | 每次真实 OAuth 登录后自动打开「最近更新」（按该 GitHub 账号本机上次登录时间筛出之后发布的条目；没有新条目时仍显示最新一条并说明没有新变化）；右上角「更新日志」随时打开完整日志。 | `public/changelog.json`（双语）、`changelog.ts` 解析/排序/筛选/缓存失败可重试、`session.ts` 一次性 OAuth 标记、`App.tsx` 等 ready/租约后消费标记、`UpdatesButton/UpdatesDialog`、登录/Setup 的 `AuthTools`、工作台 `Layout`、落地页内联静态弹窗与 DOM 构建（`textContent`）。 |
| C | 登录后的工作台顶栏提供「反馈」：用自然语言写一段反馈，展开可预览将要提交的完整 issue（反馈正文 + 明确的附带信息）；提交后用当前 GitHub 账号在 `GakkiLov3/colophon` 开一条 issue，成功显示链接，失败保留文字。 | `feedback.ts`（4–4000 字符按 Unicode 码点校验、首句生成标题、固定上下文与标记）、`FeedbackButton/FeedbackDialog`、`useApp.submitFeedback` 直接 `POST /repos/GakkiLov3/colophon/issues`（不复用部署报告的标题搜索/去重）。 |

约束：

- 不新增后端、数据库、登录历史表；“最近更新”的“上次登录时间”按 GitHub login 存在浏览器 `localStorage`，一次性标记只存在 `sessionStorage`。
- 反馈只提交用户可见预览中的内容：登录名、当前路由、应用版本、界面语言、主题、当前站点 owner/repo/url、User-Agent、平台、视口/屏幕、提交时间与 `<!-- colophon-feedback v1 -->`。不包含 token、邮箱、草稿/文章/小笺正文、`localStorage/sessionStorage` 内容、上传文件或截图。
- 关闭/刷新标签页仍由浏览器原生 `beforeunload` 接管（浏览器不允许自定义）；应用内离开确认覆盖链接、`navigateHash` 与前进/后退。
- 更新日志入口在落地页、登录/Setup 与工作台；不注入用户生成的博客。反馈入口只在已登录工作台。

## 2. 分阶段独立对抗式验收

| 阶段 | 首轮结论与修复 | 复审结论 | 报告 |
|---|---|---|---|
| A | 首轮 **PASS**（无阻断；2 Medium：Site/Theme 页面保存与确认框保存并发重复提交、保存中 dirty=false 后导航可覆盖并泄漏 pending；另有焦点/历史栈等 Low）。修复：`isBlocking = dirty || pending || saving` 贯穿 DOM 守卫；`setActive(false)` 区分保存中与普通变更；Site/Theme `inFlightSave` 合并并发 `persist()`；`remote` 返回 false 留页，遮罩降到冲突弹窗之下，默认焦点Cancel。 | **PASS**（Medium 1/2 已确认；Low 4/5 修复，剩余历史栈/键盘焦点细节记为非阻断） | `/tmp/colophon-audit/audit-046a.md` |
| B | 首轮 **FAIL**（Medium：自动弹窗异步流程无取消/二次校验，可能退出/Setup 后仍写 lastLogin、与手动日志弹窗重复 id、冲突/锁屏期间仍弹出；Low：失败不重试、时间戳采样过早、落地页校验弱、滚动位置保留、320px 顶栏压缩）。修复：自动流程立即进入 loading 态并显示可重试错误；独立 fetch effect 取消；resolve 后按 `appRef.current` 重查 eligible + 同 login 才写时间戳（resolve 后采样）并展示；关闭/冲突/unmount 不再误写；落地页 `normalizeUpdates` 对齐严格校验并 `Object.create(null)` 去重、重开滚动归零；新按钮 `flex:none/min-width:40px`，≤340px 隐藏品牌文字防顶栏溢出；重试 loading 时焦点接回底部按钮。 | **PASS**（0 blocking/Medium；仅剩非阻断 Low，上述 Low 已一并补修） | `/tmp/colophon-audit/audit-046b.md` |
| C | 首轮 **FAIL**（2 Medium：上下文/提交时间采样于打开瞬间、IME composing 中 Escape 会误关闭；Low：UTF-16 emoji 计数/maxLength 截断、预览键盘不可聚焦、成功无 live region、英文正文仍中文、失败误标 aria-invalid）。修复：提交时重新采集当前时间/路由/窗口/站点/登录/语言，并把 POST 的 `issueNow` 固定为 `attempted`，预览用 `attempted ?? liveIssue`；`hashchange/resize` 刷新预览；Escape 忽略 `isComposing || keyCode===229`；码点计数且移除 maxLength 静默截断；预览 `role=region tabIndex=0`；成功视图 `role=status aria-live=polite`；英文正文与字段完整英文；aria-invalid 仅输入校验错误；补 emoji/英文测试。 | **PASS**（0 blocking/Medium） | `/tmp/colophon-audit/audit-046c.md` |

生产验收额外发现并修复一处审计未覆盖的问题：`feedbackTitle()` 原正则会把「0.4.6 …」前缀剥成「4.6 …」，已收窄有序列表前缀规则为 `^\d+[.)]\s+` / `^\d+、\s*` 并加回归测试（`1041ef2`）。

## 3. 自动化验证

在 `/Users/gyk/GitHubProjects/Colophon`：

```bash
cd core && pnpm typecheck && pnpm test
cd ../web && pnpm typecheck && pnpm test && pnpm build
cd ../web && npx tsc --noEmit --noUnusedLocals --noUnusedParameters
node ~/.agents/skills/design-taste-frontend/scripts/copy-lint.mjs dist/index.html --kind software
node ~/.agents/skills/design-taste-frontend/assets/layout/check.mjs --url dist/index.html --profile .taste/chrome --sizes 1440x900
```

结果：Core typecheck 通过、**221/221** tests；Web typecheck 通过、**71/71** tests（含 `unsaved-guard.test.ts`、`changelog.test.ts`、`feedback.test.ts`）；strict `tsc` 无输出；Vite build 成功并产出 `dist/changelog.json`。`copy-lint` 0 FAIL（2 WARN 既有 copy-numbered/copy-eyebrows）；`check.mjs` 仅输出 `.taste/chrome` 既有豁免的 `screen-short/screen-height/neighbour`（`#themes`、`#files`），无新增问题。

GitHub Actions：App CI `25ee216` run **49956176307** success；`1041ef2` run **49956594253** success。

## 4. 本地浏览器冒烟

在本地 `vite preview`（`127.0.0.1:4175`）用本机 `ego-browser` 验证（仅本机预览与 localStorage，未提交站点内容）：

- 落地页：更新日志按钮 99×44，点击读取 `/changelog.json` 渲染 7 条（首条 `v0.4.6`、中文日期、3 条要点），Escape/关闭恢复滚动，切英文 `aria-label=Changelog`。
- 自动最近更新：`sessionStorage` 一次性标记进入后等 ready 自动出现「最近更新」（1 条 `v0.4.6`），标记被消费并写入 `colophon.changelog.v1.gakkilov3`；关闭后刷新不再自动弹出。
- 未保存确认：修改 `#/posts/hello-world` 标题后点小笺侧栏链接，出现「还有未保存的修改」，焦点在「取消」，URL 保持原页；Escape 取消保留输入；「放弃并离开」跳到 `#/notes`，返回仍是原标题；「保存并离开」跳 `#/notes`，返回显示本地草稿标题。
- 反馈：表单/标签/计数/就地校验；预览包含正文、`## 附带信息`、`@GakkiLov3`、路由、`0.4.6`、`fuwari`、站点与标记，不含 token/邮箱；取消出现应用内「放弃这条反馈？」，Escape 回编辑保留文字，放弃关闭并恢复焦点到反馈按钮。
- 手动更新日志：工作台完整 7 条，Escape 关闭焦点回触发按钮。

## 5. 生产部署与真实生产验证

- 部署：`https://ba3ec5da.colophonapp.pages.dev`（`25ee216`，别名 `https://colophonapp.pages.dev`）；标题修复后 `https://fedd7076.colophonapp.pages.dev`（`1041ef2`）。`curl https://colophonapp.pages.dev/changelog.json`：HTTP 200、`content-type: application/json`、内容首条 `id=0.4.6`。
- 生产验证任务：本机 `ego-browser` TaskSpace `colophon-prod-046`，真实访问 `https://colophonapp.pages.dev`（结束后 `finish({keep:[]})` 清理）。

### 5.1 落地页与登录页更新日志

| 检查 | 生产实测 |
|---|---|
| 落地页入口 | `[data-updates-toggle]` `aria-label=更新日志`，尺寸 **99×44**，初始弹窗 hidden |
| 打开落地页弹窗 | 渲染 **7** 个 `.updates-entry`，首条 `v0.4.6`「更安心地离开，也更容易反馈」；焦点在弹窗内；`document.body.style.overflow=hidden` |
| 关闭与焦点 | 关闭后 hidden、`overflow` 恢复、焦点回到触发按钮（`focus: true`） |
| 英文 | 切英文后 `html[data-lang=en]`、`aria-label=Changelog`、`title=Colophon · Turn what you make into a site of your own`；弹窗 `Close changelog`、首条英文标题 `A calmer Studio: safer leaving and easier feedback`、日期 `December 17, 2026` |
| 登录页 | `/app/` Login 显示 `.auth-tools`：更新日志、外观、`Switch to English`；点更新日志打开 7 条完整日志，首条 `v0.4.6` |

### 5.2 真实 OAuth 登录与「最近更新」

1. 在生产 Login 页点击「使用 GitHub 登录」完成真实 OAuth 回调到 `https://colophonapp.pages.dev/app/`。结果：`sessionStorage` 有 token、一次性标记 `colophon.loginUpdatesPending="1"` 在回调后存在；应用加载站点 `GakkiLov3/colophon-04-test` 后自动打开「最近更新」，**标记被消费（null）**，显示 1 条 `v0.4.6`（3 条要点），写入 `colophon.changelog.v1.gakkilov3=2026-12-17T02:05:36.332Z`，焦点在「知道了」按钮。
2. 关闭后普通刷新 `/app/?prod046=reload`：不自动打开；顶栏依次为 切换网站 / 更新日志 / 反馈 / 外观 / EN / 退出；手动打开完整日志 7 条（`v0.4.6` 到 `v0.4.0` 倒序），Escape 关闭后焦点回到更新日志触发按钮。
3. 退出登录后再次真实 OAuth 登录：回调后先把用户带到 Setup（`h1=给你的网站取个地址`），标记保留为 `"1"` 且**未**提前弹窗；通过 Setup 的「连接这个已有站点」真实输入 `colophon-04-test` 连接，等站点与工作台 ready 后自动弹出「最近更新」：文案 `上次登录后还没有新更新，这是最新的一条。`，条目 1 条 `v0.4.6`（3 条要点），`localStorage` 时间戳更新为 `2026-12-17T02:09:16.276Z`，标记被消费为 null，焦点在弹窗内。这同时验证了 Setup 不抢跑、无新条目时不误报以及跨真实登录的时间筛选。

### 5.3 应用内离开确认（生产工作台）

- 进入 `#/posts/hello-world`（原标题 `第一篇文章`），改写标题为 `第一篇文章 (prod unsaved)` 后点侧栏小笺链接：出现 `.modal--confirm[role=dialog]`，标题 `还有未保存的修改`、描述 `要保存这些修改再离开，还是放弃它们？`、按钮 `取消 / 放弃并离开 / 保存并离开`，焦点在 `取消`；`location.hash` 仍为 `#/posts/hello-world`；`window.confirm` 调用计数 **0**。
- Escape 取消：弹窗消失、hash 不变、标题输入保留。
- 再次点小笺 →「放弃并离开」：hash 变为 `#/notes`（h1 小笺）；返回文章标题恢复 `第一篇文章`（未保存修改已丢弃）。
- 再改标题为 `第一篇文章 (prod saved draft)` → 点小笺 →「保存并离开」：hash 变为 `#/notes`、守卫弹窗消失；返回文章标题为 `第一篇文章 (prod saved draft)`（仅保存为本地待发布草稿，未发布站点、未提交仓库）。

### 5.4 反馈提交、失败保留与精确预览

- 生产工作台 `#/posts/hello-world` 打开反馈弹窗：标题「告诉我们哪里可以更好」、label「你的反馈」、焦点在 textarea、计数 `0 / 4000`。
- 空提交 → `请先写一点反馈。`、`aria-invalid=true`；输入 `试试`（2 / 4000）提交 → `再多写几个字，方便我们理解问题。`；合法文本（含 emoji，68 / 4000）展开预览：`role=region tabIndex=0`，包含 `## 附带信息`、`@GakkiLov3`、页面 `#/posts/hello-world`、应用版本 `0.4.6`、主题 `fuwari`、站点 `GakkiLov3/colophon-04-test · https://gakkilov3.github.io/colophon-04-test/`、UA/平台/视口 `2044×1087`/屏幕 `2056×1329`、提交时间与 `<!-- colophon-feedback v1 -->`；`leakedToken=false`、无邮箱字段。
- 点击取消 → 应用内「放弃这条反馈？」（按钮 继续编辑/放弃，焦点在继续编辑）；点继续编辑 → 回到表单且草稿保留。再次提交：点击后按钮变为「正在提交…」且取消/提交均 disabled，`attempted` 预览固定为本次将要 POST 的内容。
- **成功提交**：界面 `role=status aria-live=polite`「反馈已提交」、`谢谢！这条反馈已经以 @GakkiLov3 的身份提交到 GitHub。`，链接 `https://github.com/GakkiLov3/colophon/issues/5`、`target=_blank rel=noopener noreferrer`、焦点在链接上；关闭弹窗后焦点回到反馈触发按钮。
- **Issue #5 核对**（GitHub API）：author `GakkiLov3`，title `[反馈] 0.4.6 生产验收复测：确认反馈标题保留版本号，预览与提交内容一致。这是一条测试，验收后关闭。`；**标题与点击提交时 `attempted` 预览逐字相等，body 与 `attempted` 预览正文逐字相等（450 字节，`bodyMatchesAttemptedPreview=true`）**，含 `- 应用版本：0.4.6`、不含 token 字段；已以验收说明关闭。
- 首条生产提交 issue #4 发现标题前缀缺陷（`0.4.6` 被剥成 `4.6`，见 §2），修复后由 #5 复测通过；#4 与 #5 均已关闭。
- **失败路径（CDP `Network.setBlockedURLs` 阻断 `https://api.github.com/*`）**：提交后显示 `#feedback-error[role=alert]` `没能提交反馈。 连不上 GitHub，检查网络后重试。`，草稿原样保留，按钮恢复可点，`aria-invalid` 为空（不把网络错误标成输入非法），无成功视图；解除阻断后以取消 → 放弃确认关闭，焦点回到反馈按钮；未产生新 issue（issues 列表仍只有 4/5/6 三条测试与既有 #1）。另在演练中曾尝试页面内替换 `window.fetch` 但 bundle 内客户端未使用被替换的引用而成功创建 #6，该测试 issue 已关闭并记录为演练产物，非产品重复提交。

### 5.5 窄屏顶栏

CDP 设备度量覆盖为 320px（`mobile=true`）后：`.topbar` 宽度 **320**、`scrollWidth=320` 无横向溢出，品牌文字字号 0（仅保留 mark，宽 26）；新增按钮更新日志/反馈均 **40×40**，外观 40×40，语言 34×40，退出 56×34；`documentElement.scrollWidth` 与视口一致，无溢出。清除度量覆盖恢复桌面。

## 6. 保留的非阻断项

- 关闭/刷新标签页的原生离开提示无法替换。
- GitHub issue 提交无自动重试，避免网络重试造成重复 issue；失败时文字保留，可手动再提交。
- 最近更新的“上次登录时间”为单浏览器本地记录，不跨设备；首次登录显示最新一条，无新条目时仍显示最新一条并说明。
- 反馈为公开 issue，提交前明确提示不要在文字中填写隐私信息；附带信息不含 token、邮箱或用户内容。
- 历史前进/后退条目在未保存确认取消/放弃后的栈细节、键盘焦点保存遮罩未锁键盘输入等 Low 由独立审计记录为非阻断。
- 落地页预览头图/已知布局豁免不变，沿用 `docs/acceptance-0.4.6.md` 与既有 `.taste/chrome` 记录。

## 7. 结论

**0.4.6 PASS**：Phase A、B、C 均经过独立只读对抗式验收并 PASS；Core 221/221、Web 71/71、strict tsc、Vite build、copy-lint 0 FAIL、CI 两项 success；生产真实 OAuth、Setup 连接、自动最近更新/无新更新、完整日志、六表单离开确认、反馈精确预览/真实提交/失败保留全部在 `https://colophonapp.pages.dev` 用本机 `ego-browser` 验证并有上述数值与 GitHub issue 证据。

文档与上线提交：

- 功能 `25ee216 feat(web): add leave confirmation, updates log and feedback`
- 修复 `1041ef2 fix(web): preserve version numbers in feedback titles`
- 验收文档（本文件）与 PLAN/README/AGENTS 记录 `docs: record 0.4.6 acceptance and production verification`
