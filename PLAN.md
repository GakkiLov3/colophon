# Colophon 开发计划

> 只写**接下来做什么、做到什么程度算完**。
> 已交付的细节在 git 历史、commit 和 Actions 里，不在这里；约束在 [AGENTS.md](./AGENTS.md)，踩坑在 [LESSONS.md](./LESSONS.md)。缺陷不再单独登记。
> 发版后：把已完成的小节压成 §2 的一行能力，删掉过程证据。

修订：2026-12-18（写入 0.5.2 Low 残余与 0.5.3 MCP 能力扩展计划；0.5.1 已交付；双渠道验收规则见 AGENTS §5.1）

---

## 0. 现状

| | |
|---|---|
| 应用 | <https://colophonapp.pages.dev>（`/` 落地页，`/app/` 工作台） |
| 仓库 | <https://github.com/GakkiLov3/colophon>（MIT） |
| 演示站 | `gakkilov3.github.io/colophon-demo/` |
| 当前版本 | **0.5.1** —— Agent 契约：Core 校验 / 受管 `AGENTS.md` / 单次受控提交、10 个 MCP 工具、提示词接入与单文件服务器、Device Flow、`confirm: true` 门禁、站点设置白名单与扩展字段保留、双语工具层；验收见 [docs/acceptance-0.5.md](./docs/acceptance-0.5.md) |
| 下一版 | **0.5.2** —— 0.5.1 独立复审留下的 Low 残余清零（见 §3.1） |
| 再下一版 | **0.5.3** —— MCP 内容、媒体与站点能力扩展（见 §3.2；不含历史回退） |
| 之后 | **0.6 / 1.0** 打磨与公开 |
| 1.0 之后 | 长期候选：**活的个人作品集**（只记要点，不排期，见 §3.4） |

---

## 1. 成功判据

| 判据 | 目标 | 现状 |
|---|---|---|
| 新账号从登录到网站上线 | ≤ 10 分钟 | ✅ 约 3 分钟 |
| 首次发布后看到内容 | ≤ 3 分钟 | ✅ 47–54 秒 |
| 改一篇文章再发布 | ≤ 90 秒 | ✅ 47 秒 |
| 同一站点并发编辑 | 不互相覆盖草稿；同文件冲突必须提示，不静默覆盖 | ✅ 0.3.8 |
| 需要终端 / YAML / 装软件 | 0 次 | ✅ |
| 构建失败有中文提示 + 日志 | 100% | ✅ |
| 打开应用看到自己的站 | ≤ 2 秒 | ✅ 冷启动 1.7s / 有缓存 0.4s |
| 站点按访客语言显示 | 浏览器语言匹配时进对应外壳，所有主题一致 | ✅ Fuwari 4 种语言；Cactus / Sphere / 模板 zh_CN + en |
| 不会 Markdown 也能写 | 按钮 + 粘贴，标记默认藏起 | ✅ |
| 能装到桌面、分享有卡 | manifest + 图标 + OG | ✅ |
| 访客数据不经过我们 | 用户浏览器直连自己的 GoatCounter | ✅ |
| 站点身份可配置 | logo / 图标 / 页脚 / 菜单在应用内完成 | ✅ 内置主题 |
| 按标签组织内容 | 标签聚合 + 反查 | ✅ 不做分类 |
| 小笺（年度热力图 / 日 / 月 / 点击跳转，无标签） | 写一条选日期 → 发布 → 站点 `/notes/` 热力图当天格子出现，点击跳到当天时间线；每套内置主题都有入口与页面 | ✅ 0.4（四主题地板；热力图改版真站验证） |
| 工作台每日活动 | 概览显示过去一年站点仓库提交热力图；发布后当天 +1 | ✅ 0.4（真站热力图与断网重试验证） |

---

## 2. 已交付能力

| 版本 | 能力 |
|---|---|
| 0.1–0.2.7 | GitHub 登录、建站、资料 / 文章 / 作品编辑、单次 commit 发布、换主题、图片上传、主题色、构建进度 |
| 0.2.8 | 站点语言：内容一份，按语言构建多套外壳（`/`、`/en/`、`/zh_TW/`、`/ko/`） |
| 0.2.9 | 写作体验：CodeMirror 编辑器、工具栏、藏标记、标签块、表格编辑、阅读预览 |
| 0.3–0.3.1 | 站点设置与主题设置分组、站点身份、菜单、分页、RSS / KaTeX / robots / 验证码、GoatCounter |
| 0.3.2 | 部署可观测性：按 commit 查步骤、失败定位、一键报告、发布历史、内容回退 |
| 0.3.4 | 三阶段进度、回退分级确认、三套主题目录 / 路由 / 能力统一、主题契约写进 AGENTS、审计发现全部清零 |
| 0.3.5 | 共享主题实现（head / i18n / robots / analytics / social / 多语言 / 通用 Markdown / 图片）、能力目录与选项过滤、`check:theme` 检查器、最小合规模板主题、PR / CI 贡献流程 |
| 0.3.6 | 独立 `colophon-fuwari` 演示站；`image` 主题选项与 Fuwari 头图；三套主题 KaTeX + 代码高亮/复制按钮；工作台视频/Admonition/GitHub 卡片/Spoiler/KaTeX/高亮预览与工具、图标化工具栏、Fuwari 风格主题色卡片 |
| 0.3.7 | 作品 `start`/`end`/`present` 与本地化时段；文章 + 作品双时间线排序、侧栏/等价内容卡片与 SSR 计数；站点分享图与 `og:image` 优先级；JSON-LD 统一与分页 `rel=prev/next`；图片 alt 提示、可读上传文件名、Search Console 指引、发布前自检 |
| 0.3.8 | 同浏览器多标签页租约、草稿 / 站点选择 / 发布进度同步与接管；发布、站点设置、换主题统一 `expectedParentSha` 与冲突路径分析，同文件三选一 / 不同文件合并确认；远端更新提示不覆盖表单；刷新 / 上传 / 设置自身提交基准修正；回退 HEAD 拦截 |
| 0.4 | 小笺（`notes`）成为四主题地板能力：`/notes/` GitHub / flomo 风格最近一年活动热力图（主题主色或单色、点击日期格跳到当天条目）与月/日时间线、本地化导航与内容卡片计数、共享 `_shared/notes` kit、checker 全量强制；**不支持标签**（无 `/notes/tag/`、无标签 UI/字段，旧 tags 忽略）；工作台 `#/notes` 快速输入 / 草稿与发布 / 回退 / 并发保护；概览每日活动热力图（真实提交、缓存 + `headSha` 失效、懒加载、键盘与明暗、断网重试）；旧站安全升级。验收证据见 [docs/acceptance-0.4.md](./docs/acceptance-0.4.md) |
| 0.4.x | 全仓 6 路对抗式审计修补：Core/主题 URL 白名单、严格日期与 manifest/选项校验、发布轮询容错、上传安全与并发、未保存路由守卫；四主题暗色/无 JS 可见性/reduced-motion/搜索/抽屉/本地化/表单可访问性；Web 焦点/AX/弹窗/落地页/本地化；清理未引用资源与文档漂移。验收与残余见 [docs/audit-0.4.x.md](./docs/audit-0.4.x.md) |
| 0.4.6 | 六个表单与应用内离开确认（取消 / 放弃并离开 / 保存并离开，保存中阻止重复提交与导航，接受远端留在原页）；双语更新日志（`/changelog.json`）与登录后最近更新、登录/落地页/顶栏入口；工作台反馈：自然语言 + 完整预览 + 最小化公开上下文，用当前 GitHub 账号直接开 issue（无后端、不自动重试、不泄露 token/草稿）；独立对抗审计与生产验证见 [docs/acceptance-0.4.6.md](./docs/acceptance-0.4.6.md) |
| 0.4.7 | 非阻断残余总收口：保存中锁工作台键盘/指针且冲突弹窗可用、浏览器前进/后退确认按原历史条目取消/恢复、历史栈不被重压；Cactus Webmentions/Pagefind、Sphere 日期/阅读时长、共享 iframe/任务标签本地化；窄屏小笺热力图初始对齐最近日期；KaTeX/Fontsource 仅 woff2、多语言 `_astro` 去重；补反馈提交/版本回归测试、清未用 i18n/CSS、统一落地页演示链接，归档历史演示仓与清旧本地分支；验收与生产证据见 [docs/acceptance-0.4.7.md](./docs/acceptance-0.4.7.md) |
| 0.5 / 0.5.1 | Agent 契约与 MCP：每站 `AGENTS.md` 受管块、`validateSiteState` / `commitAgentChanges`；`@colophon/mcp` 10 工具 stdio 薄适配、会话内暂存 / 预览 / 确认发布 / 冲突保留 / 放弃、`list_templates` / `create_site` / `update_profile` / `update_options`；Device Flow + `GITHUB_TOKEN` 逃生舱；提示词主入口 + 单文件服务器；0.5.1 补 `create_site` 确认、双语 instructions / 描述 / hint / 成功与登录文案、站点设置白名单与凭据拒绝、嵌套深合并、未声明字段保留、并发调用串行、`lastRun` 与跨站暂存隔离、AGENTS 指南精确校验、桌面 / 移动工作台入口与焦点修复；真实 OpenCode、英文 subagent、WorkBuddy 与双渠道验收见 [docs/acceptance-0.5.md](./docs/acceptance-0.5.md) |

---

## 3. 路线图

### 3.1 v0.5.2 —— Low 残余清零（下一版）

> 目标：关闭 0.5.1 独立复审确认的全部 **Low 残余**，不增加新的产品能力、工具或后端，不放松 `confirm: true`、路径隔离或 token 安全边界。来源：[docs/acceptance-0.5.md](./docs/acceptance-0.5.md) §9 与 `/tmp/colophon-audit/audit-051-rereview.md`。
>
> 验收规则按 [AGENTS.md](./AGENTS.md) §5.1：每项写明真实生产浏览器与 Colophon MCP 的验证或显式单渠道语义例外；最终由新的独立只读 subagent 对抗式复审 PASS，CI / 部署 / 验收文档同步收口。

| # | 残余（0.5.1 复审 Low） | 修复要求 | 验收 |
|---|---|---|---|
| L1 | `discard_changes` 在会话串行队列外预读 `hasPending`，极端并发 `upsert_post` 后可能返回误导性的 `unauthorized` | `mcp/src/server.ts` / `session.ts`：把 pending 判断与按需获取 GitHub auth 一起放进 `exclusive` 会话队列；无 pending 时不取 auth，拒绝跨站时仍保留对方暂存 | MCP 协议测试：延迟 auth / GitHub 请求下并发 `upsert_post` + `discard_changes`，结果一致、无 GitHub 写入、无误导性 `unauthorized`；真实 stdio 并发探针 + 浏览器核对测试站 HEAD 未变（纯 MCP 协议语义，按 §5.1 记录例外） |
| L2 | 隐藏内置主题选项（如 Sphere 下的 `themeColorHue`、`banner.src`）通过白名单但未按语义类型校验 | `core/src/options.ts`：为 `HIDDEN_THEME_OPTION_KEYS` 建立 canonical schema（`themeColorHue` 数字 0–360、`postsPerPage` 整数 ≥1、`features.rss` / `features.katex` 布尔、`banner.src` 字符串且安全资源 URL、`banner.position` `top/center/bottom`）；当前主题未声明时也校验，已声明时以 manifest schema 为准；保留跨主题切换的合法隐藏值 | Core 单测：各隐藏键合法 / 越界 / 错类型 / 不安全 URL 全覆盖，切换主题保留 `false` / `0` / `""`，不破坏四主题真实设置；MCP 真实 `update_options` 拒绝非法隐藏值并保留合法隐藏值；浏览器侧核对工作台不显示未声明选项、真实站点设置仍有效（校验边界按 §5.1 说明） |
| L3 | 验收文档时间线与发布清单：最终代码 / 文档提交的 CI run、未测客户端结论、复审报告路径需要固定可查 | 验收记录写最终代码与文档提交 SHA、对应 CI run 结论、复审报告与未测客户端结论（0.5.1 已在 `d699e34` 补录）；将这几项加入 0.5.2 发版检查，不再依赖事后补记 | 文档交叉核对：验收记录的提交 / CI / 报告路径存在且结论为 success / PASS；最终 CI 对最终提交成功；双渠道证据矩阵完整 |
| L4 | MCP 英文 `auth_failed` hint 仍只写 `colophon-mcp login`，未覆盖单文件安装 | `mcp/src/server.ts` 的认证错误提示统一同时给出 `node <server.mjs> login` 与 `colophon-mcp login`（与 `auth_required` / CLI 对齐），保持双语且不输出 token | server 单测 / MCP 协议测试断言两种命令形式；真实 stdio 用无效凭据返回脱敏 `auth_failed`，输出无 token / 路径；浏览器侧核对提示词中的登录指引一致（纯 MCP 错误文本语义，按 §5.1 记录例外） |
| L5 | 同站已有 pending 时，`get_site.lastRun` 可能显示暂存时的旧构建快照 | `mcp/src/session.ts`：`get_site` 的 `lastRun` 使用本次 `freshState` 的最新远端构建状态（或明确标注为暂存快照）；`get_status` 仍查实时 run，不改变暂存内容 | MCP 测试：暂存后远端出现新 run / 完成，`get_site.lastRun` 与 `get_status` 一致；真实 stdio 暂存探针 + 浏览器核对站点显示；纯 MCP 协议语义例外按 §5.1 记录 |
| L6 | 剪贴板 fallback 焦点恢复依赖 `document.activeElement`，Safari 等不自动聚焦按钮时可能丢失触发元素 | `web/src/components/AgentConnectSection.tsx`：点击处理器显式把触发按钮传入复制 / fallback 流程，Modal 关闭后归还该按钮；不依赖异步后的 `activeElement` | 真实生产浏览器（中文 / 英文、明暗、320 / 360 / 390px）：mock 剪贴板拒绝，弹窗可手动全选复制，Escape / 关闭按钮后焦点回到触发按钮；MCP 侧验证提示词文本与版本未变（纯浏览器呈现，按 §5.1 记录例外） |
| L7 | 证据卫生：`/tmp/colophon-051/server-pre-hardening.mjs` 命名误导；双语音工具描述的探针正则误判 `bilingualDesc:false` | 清理 / 重命名临时文件，所有探针改用最终构建并记录 SHA-256；双语探针按真实英文词与中文词判断而非“连续 20 个 ASCII 字符”；证据索引注明最终提交 / 构建 | 最终单文件 SHA-256 等于生产下载与本地构建；探针输出与证据 JSON 可复现；验收记录引用最终文件与输出 |

**0.5.2 退出条件**：7 项全部关闭；Core / MCP / Web 的 typecheck、test、build 与 strict unused 检查通过；App CI 成功；独立只读 subagent 复审 PASS（0 阻断项）；按 §5.1 完成真实生产双渠道核对（或记录明确的单渠道语义例外）并更新 [docs/acceptance-0.5.md](./docs/acceptance-0.5.md) 或新增 0.5.2 验收记录；无未解释的 Low 遗留。

### 3.2 v0.5.3 —— MCP 内容、媒体与站点能力扩展（规划）

> 目标：把 MCP 从“文章 / 资料 / 站点设置”补成个人站的完整维护入口。所有能力先实现为 Core 共享校验 / 操作，再由 MCP 做薄适配；工作台与 MCP 共用同一套规则。仍然无 Colophon 后端、无服务端暂存或数据库、不暴露仓库原始路径或 token、不放松 `publish(confirm: true)`。
>
> 双渠道按 [AGENTS.md](./AGENTS.md) §5.1：每个新工具在真实 stdio MCP 与真实生产浏览器分别验证，浏览器侧同时核对提示词 / AGENTS 指南和工作台；纯协议语义的单渠道例外必须写明理由与替代验证。实现顺序为 **A 只读 / 内容补齐 → B 媒体 / 删除 → C 主题切换**，每阶段独立只读 subagent 对抗式复审 PASS 后再进入下一阶段。
>
> 每新增或改动一个工具，同步更新 `mcp/src/server.ts` 的 instructions / 描述 / schema、`mcp/README.md`、`core/src/agents-guide.ts`、`core/src/agent-prompt.ts` 与对应测试，避免“能力列表”和真实工具面漂移。

#### A. 只读预览与内容补齐（低风险，先做）

| 工具 / 能力 | 行为 | 安全边界与验收要点 |
|---|---|---|
| `preview_changes`（只读） | 返回当前 MCP 会话暂存改动的确定性预览：逐项 `kind` / `action`（create / update / delete）/ `slug` / `title`、字段前后值、将写入的完整正文或设置值；无暂存时返回空列表 | 仅读，不写 GitHub；结果不含原始仓库路径；与 `publish` 实际提交的最终内容一致。测试 create / update / delete 混合暂存、profile、site、AGENTS 指南；真实 stdio 预览后再 publish 对比；浏览器侧核对用户可见预览与实际站点一致 |
| `get_site` 单条读取与过滤（扩展现有只读工具） | 增加可选 `kind`（`post` / `project` / `note`）、`slug`、`kinds` 过滤；指定 `kind + slug` 时只返回该条（默认含正文，`include_content=false` 时只返回元数据），省略时保持现有全部返回结构；返回匹配总数 | 不存在 / 不匹配返回受控 `not_found` / `invalid_input`，不泄露原始文件路径；不改变现有 `get_site({site})` 调用兼容性。测试单条、过滤、空结果、与 pending 合并后的视图；真实大站点按条读取；浏览器侧核对条目可见性 |
| `list_templates` 补元数据 | 在现有 id / name / description / descriptionEn / demo / thumb 外，增加 `languages`、`routes`、`supportsNotes`、`capabilities` 与选项摘要（key / type / 默认值 / 能力要求，不输出主题目录路径） | 只读；字段来自主题 manifest 解析结果而非目录枚举；用于建站 / 换主题前让 agent 说明主题支持的语言、小笺与功能。测试不泄露 `dir` 等内部字段，四套内置主题与模板信息完整；真实 stdio 调用；浏览器侧核对主题选择文案 |
| `upsert_project`（暂存写入） | 新建 / 更新作品：`slug`（省略新建时自动生成）、`title`、`description`、`cover`、`link`、`order`、`start` / `end`（`YYYY-MM` 或 `end: "present"`）；已有 slug 只更新传入字段，保留未知扩展字段 | 复用 Core `parseProject` / `validateProject` / `projectChange` 与 `commitAgentChanges`；校验安全 URL、日期 / 时间段与 slug；不写外部链接抓取、不直接删除作品。测试字段校验、局部更新、扩展字段保留、pending 摘要；真实 MCP 暂存 → validate → 确认发布 → 页面出现；浏览器核对 `/projects/` 与 MCP 结果一致 |
| `upsert_note`（暂存写入） | 新建 / 更新小笺：`date`（`YYYY-MM-DD`）、`body` Markdown；新建省略 `slug` 时用 Core `makeNoteSlug` 生成且与现有 slug 避冲突；已有 slug 更新时保留未传字段，明确拒绝 `tags` / 标题 / 摘要 / 封面字段 | 先检查当前主题 `notesEnabled` / `supportsNotes`，不支持的主题返回受控 `unsupported_capability`；一句话规则仍为无 tags；复用 `parseNote` / `validateNote` / `noteChange`。测试日期合法性与严格日历校验、空正文、slug 冲突、主题不支持、扩展字段保留；真实 MCP 发布后 `/notes/` 热力图与当天时间线可见；浏览器核对工作台与站点 |

#### B. 媒体与删除（单独确认，中等风险）

| 工具 / 能力 | 行为 | 安全边界与验收要点 |
|---|---|---|
| `upload_image`（暂存图片） | 接收 `name`、`base64`、可选 `title` / `date`；返回计划写入的站内 `/uploads/...` 路径与可读文件名；图片进入当前会话暂存，`publish(confirm: true)` 与内容一起在一次 commit 写入，或单独暂存后发布 | 复用 Core `uploadImage` 的扩展名、魔数、5MB 上限、拒绝 SVG、可读文件名与重名追加规则；先在 Core 抽出校验 / 文件名校验，不能走立即提交绕过暂存；冲突保留暂存；预计先做 base64 输入，不读取任意本地路径、不代抓远程 URL。测试 png / jpg / gif / webp / avif 通过、SVG / 伪造扩展名 / 超大 / 非法 base64 拒绝、重名 `-2`、并发冲突；真实 MCP 上传并发布，浏览器检查图片与路径；MCP 单文件 / 提示词大小边界写入文档 |
| `delete_content`（暂存删除，需确认） | `site`、`kind`（`post` / `project` / `note`）、`slug`、`confirm: true`；只在暂存里标记删除并展示将删除条目标题 / 摘要，由 `publish(confirm: true)` 最终提交；传 `confirm:false` / 缺失不删除 | 先展示目标并取得用户确认才可传 `confirm:true`；Core 增加受控删除能力（仅允许合法内容目录、禁止主题 / 配置 / AGENTS / 上传文件 / 工作流），`commitAgentChanges` 仅接受由 `delete_content` 标记的删除改动，不能接受任意 `content:null`；不存在 / 已过期返回受控错误；删除小笺遵守当前主题是否启用；测试误删、空删、冲突与 `discard_changes` 恢复。真实 MCP 发布后站点对应 URL 移除 / 返回预期 404；浏览器核对工作台列表与站点；操作前提示删除仍可能保留在 Git 历史。`delete_site` 明确不做 |

#### C. 主题切换（高影响，最后做）

| 工具 / 能力 | 行为 | 安全边界与验收要点 |
|---|---|---|
| `set_theme`（真实站点变更，需确认） | `site`、`theme`（来自 `list_templates`）、`confirm: true`；先展示目标主题名称、语言 / 小笺支持与保留内容承诺，取得明确确认后调用 Core `applyTheme` 复制目标主题文件、切换 manifest、保留文章 / 作品 / 小笺 / 资料 / `site.json` / about；可同时更新受管 `AGENTS.md`；返回 commit 与用 `get_status` 查构建 | 与 `publish` / `create_site` 同级外部写，必须独立确认，不走内容暂存 commit；调用前要求没有未发布 MCP 暂存，并使用 `expectedParentSha` / fresh HEAD 防覆盖；浏览器若有未保存表单或未发布小笺草稿，切主题后远端 HEAD 变化必须让旧草稿发布冲突，不能静默覆盖；换主题失败不能删除用户内容；检查目标主题 manifest / 文件完整后再提交；测试四主题互换、内容 / 小笺 / 隐藏选项 / 资料保留、notes 不支持主题、冲突、缺主题错误、`discard_changes` 不误清主题结果；真实生产测试站切换并在浏览器 / MCP 两侧核对站点外观、路由与旧内容；不提供通过 MCP 编辑主题源码或放任一 `.github/workflows` |

#### 明确不进入 0.5.3 的能力

- **历史回退（`rollback` / `rollbackTo`）暂不开放 MCP**：继续只在浏览器工作台（含 `planRollback` 分级确认与 `removesNotes` 保护）。历史回退涉及批量删除与跨版本内容恢复，待未来单独评估，不加入本次能力列表。
- 不做 `delete_site`、任意文件读写、直接改 `.site.json` / 工作流 / 主题源码、通过 MCP 写入 token / 统计只读 key、自动发布、服务端暂存或数据库。

**0.5.3 退出条件**：A / B / C 阶段工具全部完成且同步 instructions、提示词、`AGENTS.md` 指南、`mcp/README.md` 与 Core/MCP 测试；Core / MCP / Web 门禁与 CI 通过；新增写入 / 删除 / 图片 / 主题能力均有真实 MCP 与真实生产浏览器双渠道证据（或按 §5.1 记录明确例外）；独立只读 subagent 复审 PASS；无未解释的 High / Medium / Low 遗留；更新验收文档与版本 / changelog。

### 3.3 v0.6 / v1.0 —— 打磨与公开

- **基础打磨**：错误文案全量中文化、新手引导、离线壳 / 本地优先草稿、文档、6+ 主题、升级路径。
- **公开与稳定**：四套内置主题可访问性与本地化继续达标、再评估移动端；不增加新的平台业务或服务器依赖。
- 目标：把 0.5 的 Agent 契约变成稳定、可公开使用的版本。

### 3.4 1.0 之后（长期候选，不排期）—— 活的个人作品集（Live Portfolio）

> 用户决定：只保留这个长期方向；放在 **1.0 之后**，不进入 0.5 / 0.6 / 1.0 的范围，也不在近期实现。这里只记要点。

- **一句话**：网站自己保持新鲜，用户只决定哪些值得展示。不是 RSS 阅读器、不是自动生成的简历，也不是社交 feed。
- **来源**：首发只接 **GitHub 公开活动**（公开仓库与贡献；可固定 / 隐藏 / 补说明）和 **通用 RSS / Atom**（个人博客、Substack、播客、YouTube 频道）。只抓公开数据；不做登录后抓取、平台专用爬虫或自动编造内容。
- **展示**：首页「最近在做 / Recently」+ `/projects/` 自动条目区；手动项目永远优先，可固定 / 隐藏 / 覆盖文案；不新增必需路由，四套内置主题统一展示。
- **数据与安全**：来源配置与抓取快照存在用户自己的仓库（例如 `src/data/live.json`），构建只读快照；不新增后端、不在站点运行时请求第三方、不经过 Colophon 服务器。抓取失败沿用上次快照，绝不因此让站点构建失败；用户可随时断开来源并移除条目。
- **刷新时机**：第一版只承诺每次构建 / 发布时刷新 + 工作台「刷新活作品集」+ 显示上次刷新时间和失败原因；定时自动刷新以后单独决策——它会涉及骨架仓工作流增加 `schedule` / 写权限，已有站点需要更新 `.github/workflows`，而当前 OAuth 只有 `public_repo`，不能偷偷扩 scope。
- **成功标准**：接入一个公开来源后，作品页比纯手动维护更完整；来源失效时站点仍正常构建并保留旧内容；30 天后不手动填表也能看到持续活动的证据。
- **启动条件**：1.0 稳定之后，先写独立的 Live Portfolio 契约草案（数据模型、来源配置、快照格式、工作台交互、四主题展示与刷新策略），再决定是否排期。

---

## 4. 未决

| 问题 | 建议 |
|---|---|
| 是否建 `colophon` 组织 | 多人维护前再建，目前不影响任何代码 |
| 活作品集何时启动 | 1.0 之后；先确认是否仍需要定时刷新及工作流更新 / 权限策略，再写契约草案 |

---

## 5. 风险

| 风险 | 对策 |
|---|---|
| 主题功能是乘法 | 每主题单独接；应用按 `.site.json` 只显示支持的项；小笺已进入地板，检查器强制全部主题通过 |
| 四套内置主题 i18n / 多语言完整度不同 | 0.3.5 统一补齐；以后由 `check:theme` 强制校验；小笺共享 i18n 键 |
| 用户不会填统计标识符 | 三步指引 + `validate()` 当场报错 + 发布后抓首页确认 code 出现 |
| 只读 key 被写进公开仓库 | 只读 key 只进 `sessionStorage`；`validateOptions` / `validateSiteState` / MCP `validate` 与 `publish` 按站点设置白名单拒绝未知键与 `key` / `token` / `secret` / `password` 类字段；扩展字段只按声明结构保留 |
| GoatCounter 不允许浏览器直连 | 开工前实测 CORS；不行就降级为"打开报表"链接，**不加服务端代理** |
| 改主题 / 换主题丢内容 | 迁移 + 删除旧主题文件 + 跨主题拒绝；每次真站验证；小笺目录跨主题保护 |
| 国内访问 GitHub 慢 | GraphQL + 缓存，冷启动 1.7s；接受为前提 |
| 并发保护拖慢或阻断发布 | 只在写路径校验 `expectedParentSha`；远端只改不同文件时合并确认；冲突时保留草稿并提供明确选择；不引入服务端状态 |

---

## 6. 验收（每版通用）

1. 全新测试账号：登录 → 建站 → 写一篇 → 发布 → 看到站点。
2. 故意写坏 frontmatter：构建失败，旧站仍在线上。
3. 清缓存重进：≤ 1 秒看到内容。
4. 改动主题或发布链路：在**真站**上逐条 `curl`，响应必须以 `</html>` 收尾才算完整。
5. 换主题：内容不丢、URL 不变、设置仍生效。
6. 每个子阶段由独立 subagent 做对抗式验收并留存证据。
7. 双渠道验收：真实生产浏览器（Ego Browser / CUA Driver）与 Colophon MCP 都必须覆盖，分别留存证据；只有 [AGENTS.md](./AGENTS.md) §5.1 写明的两类显式单渠道语义例外（纯浏览器呈现 / 纯 MCP 协议语义）可豁免对应渠道，并必须在验收记录写明理由与替代验证。

各版本验收证据归档在 `docs/acceptance-*.md`，索引见 [docs/README.md](./docs/README.md)；全仓审计加固见 `docs/audit-0.4.x.md`。已完成版本的详细过程和数字不重复写进本文件。

## 7. 命令

```bash
pnpm install
pnpm --filter @colophon/core test
pnpm --filter @colophon/core typecheck
pnpm --filter @colophon/web test
pnpm --filter @colophon/web typecheck
pnpm --filter @colophon/mcp typecheck
pnpm --filter @colophon/mcp test
pnpm --filter @colophon/mcp build
pnpm --filter @colophon/web build
(cd core && pnpm smoke)             # read-only GitHub smoke
(cd core && pnpm smoke -- --publish)
(cd web && npx wrangler pages dev dist --compatibility-date 2026-01-01)
(cd ../colophon-themes && pnpm sync:kit:check && pnpm check:theme all)
(cd web && npx wrangler pages deploy dist --project-name colophonapp)
```

环境变量与回调地址见 [AGENTS.md](./AGENTS.md) §7。内部账号 ID、环境变量与部署令牌不写进仓库。
