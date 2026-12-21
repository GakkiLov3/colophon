# Colophon 开发计划

> 只写**接下来做什么、做到什么程度算完**。已完成版本的细节在 git 历史、GitHub Releases 与 `docs/acceptance-*.md`；约束在 [AGENTS.md](./AGENTS.md)，踩坑在 [LESSONS.md](./LESSONS.md)。

修订：2026-12-20（0.5.4–0.5.8 均已交付并完成双渠道验收；**0.6.0 桌面 PWA 已交付，通过真实生产浏览器 / MCP 回归与四轮独立对抗式复审（最终 PASS）**，验收见 [docs/acceptance-0.6.0.md](./docs/acceptance-0.6.0.md)；双渠道验收见 AGENTS §5.1；**0.6.x 路线细化为 0.6.1–0.6.8 八个逐主题版本 + 0.6.9 主题能力清单与公开打磨，并补齐全站能力边界与 11 套主题横向对比（§3.2）；**能力清单复审已确认：站内搜索、分享 / 二维码 / 复制链接、GitHub 卡片 best-effort 构建增强升为共享地板，评论 / 留言板 / 友链 / 动态 / 独立相册页 / 赞助 / 追番影视追踪明确排除**；**Fuwari 明确保留不退役，与 Firefly 并行作为轻量经典 / 功能旗舰选择**；**0.6.1 Firefly 旗舰主题与共享搜索 / 分享 / GitHub 卡片地板已交付**，验收见 [docs/acceptance-0.6.1.md](./docs/acceptance-0.6.1.md)）；**0.6.1 Firefly、0.6.2 Gyoza、0.6.3 Whono 与 0.6.4 Constructa 均已交付并完成生产双渠道验收**（见 [acceptance-0.6.1](./docs/acceptance-0.6.1.md)、[acceptance-0.6.2](./docs/acceptance-0.6.2.md)、[acceptance-0.6.3](./docs/acceptance-0.6.3.md)、[acceptance-0.6.4](./docs/acceptance-0.6.4.md)），**0.6.1–0.6.9 全部交付**：八个逐主题版本 + 主题能力目录 / Landing 与 App 主题功能清单 / 公开前打磨；下一阶段为 1.0 公开准备（不新增主题或平台业务）。 **0.6.10 人工审核修订已交付**：按逐主题人工审核反馈重做 Starfolio 上游视觉对齐、恢复 Constructa 开屏动画、清理 5 套主题页脚巨型字、修复 Firefly / Whono / Misthaven / Multiterm 视觉与响应式问题，并将 Landing 主题功能清单改为独立浮窗对比表（只对比额外能力，固定表头）；跨主题补齐 1440 / 1024 / 768 / 390 主动审计；证据：[acceptance-0.6.10](./docs/acceptance-0.6.10.md)。**0.6.13 界面收尾已交付**：字段标题/说明分行与全工作台下拉框自定义 chevron。**0.7.0 全局新手教程已交付**（2026-12-20）：顶栏 Help / 概览入口、六步从概览到发布按钮、遮罩 / 高亮 / 指针 / 定位 / 目标缺失兜底、未保存与锁屏 / 冲突 / 离线 / 刷新安全暂停、localStorage 进度，真实生产浏览器与独立复审见 [acceptance-0.7.0](./docs/acceptance-0.7.0.md)；下一步 1.0 公开准备范围待确认（§4）。**0.7.1 主题上游 MIT 声明已交付**（2026-12-20）：colophon-themes 全套非模板主题统一 `LICENSE` + `LICENSE.upstream`（上游 URL / 版权行 / 完整 MIT 全文）并由 `check:theme` 强制校验；Colophon 建站、换主题、更新主题文件时在用户仓库根生成 / 替换 `THIRD_PARTY_NOTICES.md`，不覆盖用户根 README / LICENSE；证据见 [acceptance-0.7.1](./docs/acceptance-0.7.1.md)。**0.7.2 全流程导览与 UX 大优化已交付**（2026-12-20）：Apple HIG 导向的 UX 收口 + 只看不写的 4 章 17 步全流程导览替换 0.7.0 六步教程（页边批注 / SVG 实测圆角高亮 / 点击或 Tab 接管胶囊 / 目录跳章 / 不改数据不发布）；顶栏账号菜单与三态外观、登录 / Setup 品牌壳与首屏摘要、Landing 文案与 390 留白、对比度 / rem 字号 / 高对比 / 焦点与发布完成闭环；真实生产浏览器、MCP 只读回归与独立复审见 [acceptance-0.7.2](./docs/acceptance-0.7.2.md)。**0.7.3 站点设置教程直达已交付**（2026-12-20）：站点页「搜索引擎」「访问」标题旁各加按中英界面跳转的「查看教程 ↗」外链，指向 colophon-demo 新增的两篇中英双语流程教程（Google / Bing 验证与提交、GoatCounter 站点代码与只读 key）；现有引导盒、字段 hint 与全流程导览不变；证据见 [acceptance-0.7.3](./docs/acceptance-0.7.3.md)。 **0.7.4 全量审计修复已交付**（2026-12-20）：关闭全量只读审计的 6 个 Medium 与全部可执行 Low（无障碍、导览性能、主题与模板卫生、MCP / 服务端加固），证据见 [acceptance-0.7.4](./docs/acceptance-0.7.4.md)。 **0.7.5 落地页 CI 门禁与仓库卫生已交付**（2026-12-21）：自包含落地页回归检查接入 `pnpm verify` / CI；GitHub 仓库设置收口（wiki、Dependabot、分支保护、旧分支清理），证据见 [acceptance-0.7.5](./docs/acceptance-0.7.5.md)。

## 0. 现状

| | |
|---|---|
| 应用 / 仓库 | <https://colophonapp.pages.dev>（`/` 落地页，`/app/` 工作台） / [GakkiLov3/colophon](https://github.com/GakkiLov3/colophon)（MIT） |
| 演示站 | `colophon-demo`（Fuwari）、`colophon-fuwari`（Fuwari）、`colophon-firefly`（Firefly）、`colophon-gyoza`（Gyoza）、`colophon-whono`（Whono）、`colophon-constructa`（Constructa）、`colophon-starfolio`（Starfolio）、`colophon-misthaven`（Misthaven）、`colophon-zaggonaut`（Zaggonaut）、`colophon-multiterm`（Multiterm）、`colophon-cactus`、`colophon-sphere`（十二站同一人物内容，仅主题不同）、`colophon-theme-template`（模板） |
| 当前版本 | **0.7.5（落地页 CI 门禁与仓库卫生）** —— 新增自包含 `scripts/check-landing.mjs` 并接入 `pnpm verify` / App CI（copy.md 结构、静态 metadata / 可访问性、真实无头 Chromium 1440×900 与 390×844 检查）；GitHub `colophon` / `colophon-themes` / `colophon-theme-template` / `colophon-template` 关闭 wiki、开启合并后删分支与 Dependabot 漏洞提醒 / 安全更新，`colophon` main 增加 `test` 必需检查与禁 force push / 删除保护，删除 3 个已合并旧远端分支；详见 [acceptance-0.7.5](./docs/acceptance-0.7.5.md)；上一版 **0.7.4（全量审计修复）** —— 关闭 2026-12-20 全量只读审计的可用性与卫生问题：帮助 / 账号菜单无障碍名称、帮助菜单焦点圈闭、Overview 禁用原因、Setup aria-controls 与子路径状态；导览改事件驱动测量并停止系统弹窗期间测量、弹窗观察器节点过滤、恢复守卫修复、目录角色与 transform 动画；主题与模板 `.gitignore`、Firefly lockfile、上游映射 / OFL / checker 锁与输出校验、模板契约 CI 与 notes 页面判断；MCP 精确 discard、OAuth 响应体超时、token 端点 Map 硬上限与请求体上限；`core/package.json` 与发布版本同步；详见 [acceptance-0.7.4](./docs/acceptance-0.7.4.md)；上一版 **0.7.3（站点设置教程直达）** —— 站点页「搜索引擎」与「访问」区块标题旁新增「查看教程 ↗」外链，按当前界面语言（zh / en）在新标签页打开林小满示例站 `colophon-demo` 的对应教程；新增两篇中英双语流程指南（Google Search Console / Bing Webmaster Tools 验证码与提交收录；GoatCounter 注册、站点代码、只读 API key、阅读数与隐私），保留现有 Search Console 三步引导盒、全部字段 hint 与 4 章 17 步只看不写导览；`colophon-demo` 变为 19 posts / 5 projects / 35 notes，其余 11 套示例站保持原内容；App 仅拼接静态 HTTPS 链接、不请求教程、不发送站点或账号数据；详见 [acceptance-0.7.3](./docs/acceptance-0.7.3.md)；上一版 **0.7.2（全流程导览与 UX 大优化）** —— 只看不写的 4 章 17 步全流程导览替换 0.7.0 六步教程：概览 / 内容 / 站点 / 发布四章，欢迎与收尾居中章节卡，其余页边批注，SVG 遮罩按目标实测圆角挖空；点击或 Tab 接管后折叠为「继续导览 · 第 N 章 x/y」胶囊，目录可跳章 / 跳过本章，1.8s 缺失兜底与 `install-pwa` 可选自动跳过；绝不创建 / 修改 / 删除 / 切换 / 保存 / 发布，系统弹窗 / 锁屏 / 冲突 / 远端更新暂停隐藏，刷新无残留；进度只写 `localStorage["colophon.tour.v2.<owner>/<repo>"]`；详见 [acceptance-0.7.2](./docs/acceptance-0.7.2.md)；上一版 **0.7.1（主题上游 MIT 声明随站点仓库保留）** —— colophon-themes 每套非模板主题统一保留 Colophon 适配 `LICENSE`（Colophon contributors）与 `LICENSE.upstream`（首行上游仓库 URL + 上游版权声明 + 完整 MIT 许可全文），Fuwari / Firefly / Astro Cactus / Astro Sphere 补齐 `LICENSE.upstream`、Whono 补上游 URL，`check:theme` 强制校验；新建站点、换主题与「更新主题文件」时在用户站点仓库根生成 / 替换 `THIRD_PARTY_NOTICES.md`（Colophon 适配许可 + 当前主题上游声明），不覆盖用户根 README / LICENSE，无上游声明的主题删除旧声明；生成站点 `AGENTS.md` 标记受管；详见 [acceptance-0.7.1](./docs/acceptance-0.7.1.md)；上一版 **0.7.0（全局新手教程）** —— 顶栏「帮助 / Help」与 Overview 引导卡随时启动六步教程（概览 → 文章 → 写新文章 → 编辑区 → 保存到待发布 → 高亮发布按钮）；半透明灰遮罩 + 四块 blocker 挖空目标、高亮 / 指针 / 涟漪、自动定位与 1.8s 目标缺失兜底；点击高亮目标或上一步 / 下一步 / 跳过推进，不自动发布、不增删内容；未保存表单 / 锁屏 / 冲突 / 远端更新 / 系统弹窗 / 刷新 / 路由变化安全暂停或退出；`localStorage` 进度；支持中英 / 明暗 / reduced-motion / 键盘焦点 / 1440–390；详见 [acceptance-0.7.0](./docs/acceptance-0.7.0.md)；上一版 0.6.13（工作台界面收尾） —— Site / Theme 设置字段标题与说明纵向分行（`.field-copy`，3px 间距 / 1.5 行高），修复「头图」等标题与说明粘连；全工作台 7 处 `<select>` 统一自定义 chevron 与右侧留白、补 disabled 态辨识度，不改主题操作文案；详见 [acceptance-0.6.13](./docs/acceptance-0.6.13.md)；0.6.12（P3 边界收口） —— 收口 0.6.11 保留的 P3 项（MCP 全工具取消、Web ConfirmDialog/无障碍/theme-color/旧 Safari、Core workflow 缓存 404 失效、Firefly 1970/transition-all、Constructa loader、Sphere 未使用键、token 端每 isolate 限流与文档回写）；详见 [acceptance-0.6.12](./docs/acceptance-0.6.12.md)；0.6.11（对抗性审查修复） —— 修复 2026-12-19 全量只读对抗性审查发现并保留 `v0.6.10` 历史 tag；详见 §3.2.9 与 [acceptance-0.6.11](./docs/acceptance-0.6.11.md)；上一版 0.6.10（已交付） —— 人工审核修订：Landing 主题卡移除冗长地板功能清单，改为独立「对比全部主题功能」浮窗对比表（11 套主题截图 / 名称 / 定位 × 6 项额外能力，横向 / 纵向滑动、表头与首列固定、键盘 / 双语 / 明暗 / 移动端）；Starfolio 按上游 `webrating/starfolio` 视觉重做（Outfit + Geist Mono、居中单栏、点阵首屏、双列项目卡片、联系卡片、悬浮 Dock）；Constructa 恢复六色板开屏动画（原生 JS / CSS / WAAPI、跳过、减少动效与无 JS 兜底）；Firefly 明暗正文颜色与页脚计数间距、Whono 社交图标、Misthaven 首屏留白、Multiterm 缺花括号导致的 1024 / 768 头部错位、5 套主题页脚巨型装饰字清理；**0.6.9 交付记录** —— 主题能力目录 `capabilities.json` 单一来源、`themes.json` 定位标签与能力登记、Core / MCP `capabilityCatalog`、Landing / App 主题功能展示、新手四步引导、主题能力总表与升级恢复文档；**0.6.8 交付记录** —— Multiterm 终端等宽风格主题；**0.6.7 交付记录** —— Zaggonaut 复古高对比个人站；**0.6.6 交付记录** —— Misthaven 安静极简博客；**0.6.5 交付记录** —— Starfolio 现代开发者作品集；**0.6.4 交付记录** —— Constructa 构成主义作品集；**0.6.3 交付记录** —— Whono 中文极简双栏写作；**0.6.2 交付记录** —— Gyoza 轻盈手作风；**0.6.1 交付记录** —— Firefly 功能旗舰与共享搜索 / 分享 / GitHub 卡片地板；**0.6.0 交付记录** —— 桌面 PWA；0.5.x 历史见 docs/README。 |
| 下一版 | 待定（0.7.5 已交付；1.0 公开准备范围待确认，见 §4） |
| 之后 | **1.0 公开准备**（范围与启动条件待确认；已确认方向：真实 GitHub 账号生产全链路验收硬门槛，不新增主题或平台业务） |
| 1.0 之后 | 长期候选：**活的个人作品集**（只记要点，不排期，§3.4） |
| 历史版本 | [GitHub Releases](https://github.com/GakkiLov3/colophon/releases) 与 [docs/README.md](./docs/README.md) |

## 1. 成功判据

| 判据 | 目标 | 现状 |
|---|---|---|
| 新账号从登录到网站上线 | ≤ 10 分钟，无需终端 / YAML / 装软件 | ✅ 约 3 分钟 |
| 发布 / 更新可见 | 首次构建后看到内容；改文章到上线 ≤ 90 秒 | ✅ 约 47–54 秒 |
| 并发编辑不丢内容 | 不互相覆盖草稿；同文件冲突必须提示，不静默覆盖 | ✅ |
| 构建失败可理解 | 中文提示 + 失败位置 + 日志 | ✅ 100% |
| 打开应用看到自己的站 | ≤ 2 秒 | ✅ 冷启动 1.7s / 有缓存 0.4s |
| 写作与组织 | 不会 Markdown 也能写（所见即所得 + 预览）；文章 + 作品 + 小笺；只用标签 | ✅ |
| 多语言 | 所有主题按访客语言显示外壳，内容一份 | ✅ |
| 可安装、可离线 | manifest / 图标 / 独立窗口安装入口、离线壳与离线提示、用户确认更新 | ✅ 0.6.0 |
| 数据归用户 | 内容在自己仓库；统计浏览器直连自己的 GoatCounter | ✅ |
| 小笺 / 活动 | `/notes/` 365 天热力图 + 点击跳当天；工作台概览每日活动热力图 | ✅ 全部主题地板 |
| 可访问性与阅读 | HIG 文本对比度 / 字号下限 / 键盘与读屏 / 缩放与高对比达标 | ✅ 0.7.2（设计 token / 12px 下限 / 焦点 / 对比度 / forced-colors 自动断言，生产浏览器验收；VoiceOver 真机与 Edge/Firefox/Windows 为记录边界） |

## 2. 已交付能力

| 阶段 | 摘要 |
|---|---|
| 0.1–0.3.8 | GitHub 登录、建站、资料 / 文章 / 作品编辑、图片上传、主题色、构建进度；三套主题 + 多语言外壳 + 写作体验；站点设置、GoatCounter、PWA manifest / OG；发布历史 / 回退、三阶段进度、并发保护与冲突三选一；主题契约与检查器、模板主题、双时间线 / 分享图 / SEO。 |
| 0.4.x | 小笺（无 tags）成为四主题地板：`/notes/` 365 天热力图 + 月 / 日时间线 + 点击跳当天；工作台小笺与概览活动热力图；全仓审计加固（URL 白名单、日期 / manifest / 选项校验、上传安全、发布轮询容错、离开确认、可访问性 / 本地化 / 主题资源去重）。证据：[acceptance-0.4](./docs/acceptance-0.4.md)、[acceptance-0.4.6](./docs/acceptance-0.4.6.md)、[acceptance-0.4.7](./docs/acceptance-0.4.7.md)、[audit-0.4.x](./docs/audit-0.4.x.md)。 |
| 0.5.x | Agent 契约：`AGENTS.md` 受管块、`validateSiteState` / `commitAgentChanges`、`@colophon/mcp` 16 工具（暂存 / 预览 / 校验 / 确认发布 / 冲突保留 / 放弃、项目与小笺、图片、受控删除、换主题）、Device Flow、提示词 + 单文件服务器、英文交互、站点设置白名单与扩展字段保留。0.5.4/0.5.5 补齐作品卡片交互、落地页明暗缩略图、文章/作品逐条多语言与 AI 翻译工具说明（归档筛选已撤销，见 0.5.6）。0.5.6 完成纯归档、导航 / hover / 内容卡片、关于页多语言、已归档仓库过滤与四站双语内容；0.5.7 完成落地页 MCP / 多语言区块与 WIG 全量修复；0.5.8 完成五轨全量代码审查与健壮性加固（见 [audit-0.5.x](./docs/audit-0.5.x.md)）。历史回退不开放 MCP。证据：[acceptance-0.5](./docs/acceptance-0.5.md)、[0.5.2](./docs/acceptance-0.5.2.md)、[0.5.3](./docs/acceptance-0.5.3.md)、[0.5.4](./docs/acceptance-0.5.4.md)、[0.5.5](./docs/acceptance-0.5.5.md)、[0.5.6](./docs/acceptance-0.5.6.md)、[0.5.7](./docs/acceptance-0.5.7.md)、[0.5.8](./docs/acceptance-0.5.8.md)。 |
| 0.6.0 | 桌面 PWA（macOS / Windows）：manifest `id` / 独立 maskable 图标、`/app/` 应用壳 Service Worker（Vite manifest 预缓存、网络优先壳、内容哈希版本缓存、不自动 skipWaiting、旧缓存清理、安全请求放行）、Chrome / Edge 安装入口与 Safari 引导、离线提示与本地草稿 / 只读重开、`requireOnline` 离线与未登录守卫、用户确认更新（含跨标签页 controller 变更与未保存守卫）、0.6.0 版本 / 文档 / MCP 只读回归与四轮独立对抗式复审（最终 PASS，记录见验收文档 §6）。证据：[acceptance-0.6.0](./docs/acceptance-0.6.0.md)。 |

| 0.6.1 | Firefly 主题（Astro 7 / Svelte 5，功能旗舰，保留 Fuwari 轻量经典）：协同上游改造为 Colophon 内容契约、共享搜索 / 分享 / GitHub 卡片地板、五套示例站与独立模板同步、`colophon-firefly` 新示例站；clean/prune 上游排除模块与在线构建脚本。证据：[acceptance-0.6.1](./docs/acceptance-0.6.1.md)。 |

| 0.6.2 | Gyoza 主题（Astro 5 / Tailwind 3，轻盈手作风）：保留圆形头像首屏、渐变高亮、胶囊悬浮导航、文章卡片、年份描边归档与三态明暗；移除 Waline 评论、友链、分类及 React / Framer Motion / Swup / Pagefind 依赖；接入共享搜索 / 分享 / GitHub 卡片 / 小笺热力图 / 逐条译文 / 作品 Markdown 详情；新增 `colophon-gyoza` 示例站，六套示例站内容一致；落地页主题墙更新为五套。证据：[acceptance-0.6.2](./docs/acceptance-0.6.2.md)。 |

| 0.6.3 | Whono 主题（Astro 5 + 原生 CSS，中文极简双栏写作）：保留 Noto Serif SC / LXGW WenKai 字体子集、斜体侧栏手记、圆点导航、奶油白 / 炭黑、三态外观与沉浸阅读模式、手写感注释 / 图注 / 图库样式；移除上游本地 Admin Console、Svelte / CodeMirror / S3 依赖与构建脚本；接入共享搜索 / 分享 / 卡片 / 小笺 / 逐条译文 / 作品详情；新增 `colophon-whono` 示例站，七套示例站内容一致；落地页主题墙更新为六套（3 + 3）。证据：[acceptance-0.6.3](./docs/acceptance-0.6.3.md)。 |
| 0.6.4 | Constructa 主题（Astro 5 + 原生 CSS，构成主义作品集）：`cv.json` → `profile.json` / `projects/*.md` / `site.json`；保留奶油纸 / 炭黑版画视觉、粗体海报、几何、marquee、case file、可打印样式与 `themeColorHue` 六套色相；补文章 / 小笺 / 标签 / 归档 / 共享搜索页 + ⌘K / 分享 / GitHub 卡片增强 / 双语；删除独立相册与上游重型交互；新增 `colophon-constructa` 示例站，八套示例站内容一致；落地页主题墙七套。证据：[acceptance-0.6.4](./docs/acceptance-0.6.4.md)。 |
| 0.6.5 | Starfolio 主题（现代开发者作品集，Astro 5 + 原生 CSS）：胶囊导航、微光渐变 hero、圆角项目卡片与 journal 列表，`themeColorHue` 默认 262；完整共享搜索 / 分享 / GitHub 卡片 / 小笺 / 双语 / 内容卡片 / `Powered by Colophon` 地板；无 React / Tailwind 依赖；新增 `colophon-starfolio` 示例站；九套示例站内容一致。证据：[acceptance-0.6.5](./docs/acceptance-0.6.5.md)。 |
| 0.6.6 | Misthaven 主题（安静极简博客，Astro 5 + 原生 CSS）：雾面留白、居中窄栏、衬线展示字、柔雾渐变与圆角作品行卡；`themeColorHue` 默认 210；分类→标签、纯归档、删除 Artalk 评论；完整共享搜索 / 分享 / GitHub 卡片 / 小笺 / 双语 / 内容卡片 / `Powered by Colophon` 地板；新增 `colophon-misthaven` 示例站；十套示例站内容一致。证据：[acceptance-0.6.6](./docs/acceptance-0.6.6.md)。 |
| 0.6.7 | Zaggonaut 主题（复古高对比个人站，Astro 5 + 原生 CSS）：细横纹纸面、粗描边与偏移硬阴影、像素感等宽标题、切角几何与反色 marquee；`themeColorHue` 默认 152；`configuration.toml` → 站点设置；`cover/link/start/end/order` 映射、纯归档；完整共享搜索 / 分享 / GitHub 卡片 / 小笺 / 双语 / 内容卡片 / `Powered by Colophon` 地板；新增 `colophon-zaggonaut` 示例站；十一套示例站内容一致。证据：[acceptance-0.6.7](./docs/acceptance-0.6.7.md)。 |
| 0.6.8 | Multiterm 主题（终端等宽风格个人站，Astro 5 + 原生 CSS）：深色终端窗口 / 浅色纸面、等宽字体栈、提示符品牌与窗口标题栏、命令行式导航、终端卡片与输出行；`themeColorHue` 默认 142；上游 frontmatter / 配置映射到 Colophon 站点数据与 `cover/link/start/end/order`；纯归档；完整共享搜索 / 分享 / GitHub 卡片 / 小笺 / 双语 / 内容卡片 / `Powered by Colophon` 地板；新增 `colophon-multiterm` 示例站；十二套示例站内容一致。证据：[acceptance-0.6.8](./docs/acceptance-0.6.8.md)。 |
| 0.6.9 | 主题能力目录与公开前打磨：`capabilities.json` 单一来源（11 地板 + 6 额外能力，双语名称 / 说明）、checker 校验所有主题只引用已登记 key 且地板齐全、`themes.json` 定位标签与能力同步；Core `getThemeCapabilityCatalog` / `ThemeInfo.role/capabilities`、MCP `list_templates.positioning/positioningEn/capabilityCatalog`；Landing 主题卡与 App Theme / Setup 可展开双语功能清单（地板 / 额外、换主题不丢内容与链接）、原生 `<details>` 键盘可达；工作台概览新手四步引导、草稿本机优先与升级路径；`docs/theme-capabilities.md` 主题能力总表与地板 vs 额外说明。证据：[acceptance-0.6.9](./docs/acceptance-0.6.9.md)。 |
| 0.6.10 | 人工审核主题修订（不新增主题）：Landing 主题卡移除冗长地板清单，新增独立「对比全部主题功能」浮窗对比表（11 套主题截图 / 名称 / 定位 × 6 项额外能力，固定表头与首列，横纵滑动，键盘 / Escape / 焦点归还 / 双语 / 明暗 / 移动端）；Starfolio 按上游原站重做为居中极简开发者作品集；Constructa 恢复六色板开屏动画并清理页脚巨型字；Firefly / Whono / Misthaven / Zaggonaut / Multiterm 视觉、间距、社交图标、头部响应式修复；11 套主题跨宽度主动审计；7 个受影响示例站同步与生产验收。证据：[acceptance-0.6.10](./docs/acceptance-0.6.10.md)。 |

## 3. 路线图

### 3.0 v0.5.x —— 0.6.0 前的体验补齐（先于 0.6.0）

> 0.5.3 之后、0.6.0 之前完成，不扩张 0.6.0 范围。已交付 0.5.4（界面与交互，需求 1–4）与 0.5.5（单篇多语言，需求 5）；2026-12-19 用户复核后新增 **0.5.6**（主题交互修订、纯归档、关于页多语言、已归档仓库不进入站点切换）、**0.5.7**（双语示例内容、Web Interface Guidelines 全量审核、MCP / 多语言落地页更新方案）与 **0.5.8**（全量代码审查与健壮性 / 鲁棒性迭代），仍记在 0.5.x，不进入 0.6.0。
>
> **状态（2026-12-19）：0.5.4 / 0.5.5 / 0.5.6 / 0.5.7 / 0.5.8 均已交付并完成双渠道验收；证据见 [acceptance-0.5.4](./docs/acceptance-0.5.4.md)、[acceptance-0.5.5](./docs/acceptance-0.5.5.md)、[acceptance-0.5.6](./docs/acceptance-0.5.6.md)、[acceptance-0.5.7](./docs/acceptance-0.5.7.md) 与 [acceptance-0.5.8](./docs/acceptance-0.5.8.md)；审计结果见 [audit-0.5.x](./docs/audit-0.5.x.md)。0.6.0 已按 §3.1 交付并通过生产验收与最终复审（见 [acceptance-0.6.0](./docs/acceptance-0.6.0.md)）。**

#### 3.0.1 v0.5.4 —— 落地页明暗缩略图与作品卡片交互（归档筛选已于 0.5.6 撤销）

- **落地页主题缩略图跟随明暗**：每套主题准备浅色 / 深色两张 1440×900 实际示例站截图（如 `theme-<id>-light.png` / `theme-<id>-dark.png`），分别从主题示例站的浅色 / 深色模式抓取，仍先清空存储、不得出现 token / 真名 / 别人的仓库；落地页初始脚本、顶栏手动切换与系统明暗（`prefers-color-scheme`）都同步切换卡片截图，用双图层或等价方式避免布局位移与闪烁，保留无障碍 alt、懒加载与现有 16:10 容器；同步更新 `AGENTS.md §9` 与主题文档。
- **归档页（已撤销筛选）**：归档就是纯归档——文章 + 作品双时间线，不做任何筛选器、`?tag=` 筛选、清除入口或筛选空态；0.5.4 当时的归档筛选实现已按 0.5.6 从四主题与模板中全部删除，以 3.0.3 为准。标签只走标签页（四主题 `/tags/<slug>/`）。
- **Fuwari 作品列表交互**：移除「阅读全文」按钮；与 Fuwari 文章卡片一致，标题 hover 显示可点击并带向右箭头；点击封面图也能进入 `/projects/<slug>/`（保证可访问链接名）；保留可选的「查看项目」外链；清理因本次改动不再使用的 i18n key。
- **Cactus 作品列表交互**：移除「了解更多 / 阅读全文」按钮；封面图与标题都链接到 `/projects/<slug>/`，hover 有明确反馈；保留可选外链；不出现孤立的阅读 CTA。同步审计 Sphere / Template 作品列表，保持标题 / 封面等自然详情入口，不新增阅读全文按钮。
- **验收与退出条件**：四主题 + template `pnpm sync:kit:check` 与 `pnpm check:theme all`（根路径、`/demo/` 子路径、空态、默认与 `en` 外壳）PASS；`cd web && pnpm build`、copy-lint 0 FAIL、明暗切换与 1440×900 缩略图核对无位移；真实生产浏览器在四主题示例站验证内容卡片计数链接、标签页、Fuwari 与 Cactus 的封面 / 标题 / 箭头跳转作品详情、无阅读全文 / 了解更多按钮；双渠道验收按 AGENTS §5.1 记录（纯主题呈现按规则记录单渠道语义例外并做替代验证）；版本、changelog、README / PLAN / 验收文档更新；独立只读 subagent 对抗式复审 PASS，无未解释 High / Medium / Low。

#### 3.0.2 v0.5.5 —— 单篇文章 / 作品的单篇多语言

- **目标**：文章与作品可逐条声明主语言并添加任意数量译文；主题按当前展示语言选择译文，缺失时回退主语言内容，不因 UI 语言而空白、隐藏或机器翻译。小笺不在本版范围。
- **语言声明**：沿用主题语言代码（如 `zh_CN`、`zh_TW`、`en`、`ko`）；编辑器主语言默认站点 `lang`，语言选项来自 Colophon 语言目录并标注当前主题是否支持；译文可提前保存为当前主题暂不支持的语言（换主题后仍可用），但只有主题支持并构建对应语言外壳时才展示，否则回退主语言。
- **内容模型与仓库布局**：
  - 主条目仍是 `src/content/posts/<slug>.md` / `src/content/projects/<slug>.md`，新增可选 `lang` 字段；旧内容缺失 `lang` 视为站点主语言，无需迁移。
  - 译文用同级扁平文件 `src/content/posts/<slug>.<locale>.md` / `projects/<slug>.<locale>.md`，frontmatter 含 `translationOf: <slug>`、`lang: <locale>` 与译文的 `title` / `description`，正文为译文 Markdown；slug、封面、标签、链接、日期、`order`、`start/end`、`draft` 等共享字段只从主条目读取，不重复保存。
  - 译文不单独生成路由、不作为独立条目出现在列表 / 归档 / 标签 / 搜索 / RSS / sitemap；每个页面只出现一次，使用当前展示语言的标题、描述与正文；canonical / `hreflang` / sitemap 正确关联已有译文与默认语言 URL。
- **Core、MCP 与写入**：`core` 统一解析 / 序列化 / 校验（语言代码白名单与归一化、主语言必填、同语言唯一、译文不可脱离主条目、主语言不可与译文重复、冲突与回退同时覆盖主条目和译文文件）；工作台与 MCP 共用同一套入口。`AGENTS.md` 受管指南说明译文约定；MCP `get_site` 返回译文摘要，`upsert_post` / `upsert_project` 增加可选 `lang` 与 `translations`（受控结构），`preview_changes` 展示译文差异与完整内容，`validate` / `publish` / 删除 / 回退同步处理译文，保持 16 个工具不新增工具。
- **工作台编辑体验（文章 / 作品编辑器）**：
  - 编辑器顶部显示主语言选择（默认站点语言）与「添加语言 / Add language」按钮；已添加的译文以标签 / 区块列出，可添加第二、第三…语言。
  - 点击添加语言后，把主语言版本已填写的内容完整复制一份：标题、摘要与正文（富文本 / Markdown、图片、视频、公式、代码块、外链全部保留，不重新上传媒体）；新译文默认选中，用户只需修改文字；每次添加默认从主语言复制，不复制其他译文的修改。
  - 仅 `title` / `description` / 正文随语言变化；共享字段（slug、封面、标签、外链、日期、`order`、`start/end`、`draft`）只显示一份并注明不随语言变化；切换语言保留未保存编辑；支持删除译文（确认）；修改主语言时目标语言若已有译文则明确提示阻止或提升已有译文，不静默丢内容。
  - 离开守卫、保存中锁、冲突弹窗与焦点规则覆盖多语言草稿（任一译文 dirty 都触发守卫）；一次保存 / 发布把主条目与全部译文作为同一次提交的多个文件写入；远端冲突不覆盖任何语言；删除主条目时提示并一并处理译文。
- **主题展示（全主题地板）**：
  - 共享 `_shared/` 语言解析与内容选择 helper，四主题 + template 同步：按站点构建 / 展示语言选择译文；存在对应译文且主题支持该语言时，列表、归档、标签、文章 / 作品详情、RSS、分页、阅读时长与上一篇 / 下一篇都使用译文标题 / 摘要 / 正文；不存在译文时显示主语言版本（列表、详情、RSS 都回退），即使 UI 外壳是英文而主语言是中文，正文仍显示中文。
  - 译文详情复用共享 Markdown 管线（图片、提示块、代码高亮、公式、视频、社交卡片与主语言一致）；封面、日期、标签、项目时段与外链等共享字段来自主条目；`<html lang>` 保持 UI 外壳语言，内容主体标注对应语言；OG / JSON-LD 使用当前显示内容；搜索语言属性与标签过滤正确。
  - 旧内容与缺 `lang` 条目向后兼容；checker 注入主语言 `zh_CN` + `en` / `ko` 译文 fixture（文章与作品各一），验证默认语言与 `/en/`、`/ko/` 外壳展示译文、无译文回退主语言、共享图片地址、列表 / 归档不重复、标签筛选、RSS / `hreflang`；根路径与 `/demo/` 子路径均通过。
- **验收与退出条件**：真实生产浏览器完整走通工作台：新建带主语言的文章与作品，添加第二 / 第三种语言并确认正文（含图片）自动复制，只改文字，保存发布，线上切换语言看到对应译文；无译文时切到英文外壳仍显示主语言；验证编辑 / 离开 / 冲突 / 删除边界；MCP 侧同样对 `get_site` / `upsert_*` / `preview_changes` / `validate` / `publish` / 删除做正反向验收并分别留存证据；Core / MCP / Web typecheck、tests、build、严格 unused、copy-lint、四主题 checker 全通过；版本（0.5.5）、`APP_VERSION` / `changelog.json`、`AGENTS.md`、`THEMES.md`、README / PLAN / 验收文档更新；独立只读 subagent 对抗式复审 PASS，无未解释 High / Medium / Low。

#### 3.0.3 v0.5.6 —— 主题交互修订、纯归档与关于页多语言

> **触发（2026-12-19 用户复核）**：归档不需要筛选，归档就是归档；内容卡片「文章 / 作品」应直达首页 / 作品列表；Fuwari 的「主页」改为「文章」；Fuwari 作品标题 hover 动画对齐首页文章卡片；Sphere / Cactus 顶栏顺序调整；「关于」也需要逐语言翻译。仍属 0.5.x。

- **删除归档筛选（四主题 + template 地板）**：
  - 删除共享 `_shared/ArchiveFilter.astro`、`_shared/archive-filter.ts` 及四主题 / 模板 `src/_colophon/` 同步副本；删除各主题归档页的筛选器 import / 渲染、`data-archive-filter`、`data-tag-item`、`data-tags`、`data-archive-group` 与 Fuwari 新增的筛选 i18n key。
  - `/archive/` 只保留文章 + 作品双时间线、`data-timeline="posts|projects"`、`#posts` / `#projects` 锚点、排序与项目时段；不接受 `#posts` / `#projects` 客户端筛选，不按 `?tag=` 过滤，不显示清除入口 / 筛选空态。标签只走标签页；Fuwari 补齐 `/tags/<tag>/` 标签详情页并把 `getTagUrl` 从 `/archive/?tag=...` 改到 `/tags/<slug>/`，保持标签点击有意义。
  - checker 删除筛选器 / `data-tag-item` / project-check 标签筛选断言，改为断言归档页不含筛选钩子；THEMES.md / AGENTS.md 同步为「纯归档」地板。
- **内容卡片入口（四主题 + template）**：内容卡片「文章 / 作品 / 小笺」分别链接到首页（`/`，Fuwari 即全部文章列表）、`/projects/`、`/notes/`，保留 base 与语言前缀、SSR 计数；不再指向 `/archive/#posts` / `/archive/#projects`；checker 更新预期链接并覆盖根路径 / `/demo/` 与 `/en/` 外壳。
- **Fuwari 导航与 hover 交互**：
  - 顶部导航把「主页 / Home」替换为「文章 / Posts」（`zh_CN` 文章、`zh_TW` 文章、`en` Posts、`ko` 게시물、`ja` 記事），因为 Fuwari 的 `/` 本来就是全部文章列表；`.site.json#routes` 的 `/` 标签同步为「文章 / Posts」。
  - 作品列表标题链接直接移植首页 `PostCard` 的标题 hover：箭头初始 `opacity-0` 且 `-translate-x-1`，hover 时 `opacity-100` + `translate-x-0`（保留 transition），标题 hover 变主色、active 使用标题 active 色；移动端显示箭头；封面与标题都可进入 `/projects/<slug>/`，不恢复「阅读全文」CTA。
- **Sphere / Cactus 顶栏顺序**：默认导航顺序统一为「首页、文章、作品、小笺、归档、关于」（`/`、`/posts/`、`/projects/`、`/notes/`、`/archive/`、`/about/`）；`.site.json#routes` 顺序同步（`/tags/` 保留在路由清单末尾，不占顶栏）。
- **关于页逐条多语言**：
  - 主文件 `src/content/spec/about.md`；译文 `src/content/spec/about.<locale>.md`（frontmatter `lang: <locale>`、`translationOf: about`，正文为译文 Markdown）；四主题 spec schema 接受可选 `lang` / `translationOf`。
  - 四主题关于页统一用 `findLocalizedEntry(await getCollection("spec"), "about", buildLang)` 选择当前语言并渲染（如 `about.en.md`），无译文回退 `about.md`，缺失 about 时仍回退 `profile.bio || profile.tagline`；checker 注入 `about.en.md`，验证 `/en/` 显示英文译文、其他语言显示主文件、不泄漏英文正文到非英文页；THEMES.md / AGENTS.md 更新关于页契约。
- **已归档仓库不进入站点切换列表（2026-12-19 用户反馈）**：
  - 事实核对：当前账号 7 个带 `.site.json` 的公开仓库中，`colophon-demo-legacy` 与 `colophon-theme-fuwari-legacy` 已归档（`archived=true`、`has_pages=false`），应从列表排除；`colophon-fuwari` 在 0.5.3 重建演示站时已取消归档（`archived=false`、在线），是正式 Fuwari 主题示例站，必须保留。`colophon-051-test` / `colophon-04-test` 已删除（API 404）。
  - 根因：`core/src/site.ts#listSites()` 的 GraphQL `SITE_LIST_QUERY` 只读取仓库 `name / description / updatedAt / HEAD:.site.json`，没有读取 `isArchived`；归档仓库仍保留 `.site.json`，因此被 Web `SiteSwitcher` 和 MCP `get_site` 无参数列表当作正常站点返回。
  - 修复：`SITE_LIST_QUERY` 增加 `isArchived` 并跳过已归档节点（不进入结果、不占用 `seen` 去重键，仅保留公开、`OWNER`、`HEAD:.site.json`、分页 / 去重规则）；`SiteSummary` 不返回 archived 字段，不向 UI 暴露 legacy 仓库名。
  - 边界保护：浏览器记住的 `colophon.site` 或直接传入的仓库若后来被归档，`connectSite()` 通过 `getRepo` 的 `archived` 信息抛受控错误 `repo_archived`（Web 中英文提示“该站点仓库已归档，请先在 GitHub 取消归档”），Web 启动定位时清除失效记忆并回到正常选择 / 建站流程；MCP 同样返回受控错误，不静默读写、不产生任何 GitHub 写请求或待发布改动。不删除、不改写归档仓库内容。
  - 测试与验收：`core/test/site.test.ts` 覆盖 archived 排除、分页混合、活跃站点顺序；`mcp/test/fake-github.ts` 与 MCP 列表测试覆盖 archived 不返回；更新 `AGENTS.md` §10 与 `mcp/README.md`。真实生产工作台「切换网站」与 MCP 生产 `get_site`（无 site）均只列 5 个活跃站点（`colophon-demo`、`colophon-fuwari`、`colophon-cactus`、`colophon-sphere`、`colophon-theme-template`），不含两个 legacy 仓库；已归档仓库直接连接 / 被记住场景返回受控提示。
- **验收与退出条件**：`pnpm sync:kit:check`（四主题 20 文件一致）与 `pnpm check:theme all`（四主题 root / `/demo/` / 空态 / 多语言 PASS）；同步四主题示例站并确认生产页面：归档页无筛选 UI、无 `data-archive-filter`；内容卡片三个入口指向正确且带 base；Fuwari 顶栏「文章」、Sphere / Cactus 顶栏顺序正确；Fuwari 作品标题 hover 箭头由隐藏左移变为显现平移动画；关于页 `/en/about/` 显示英文、`/about/` 显示中文；真实生产浏览器 / MCP 双渠道证据写入验收文档；subagent 对抗式复审 PASS。

#### 3.0.4 v0.5.7 —— 双语示例内容、Web Interface Guidelines 全量审核与 Landing Page 更新方案

> **触发（2026-12-19 用户追加）**：以下三件事也正式写入 PLAN，仍属 0.5.x，先于 0.6.0。

1. **Web Interface Guidelines 全量审核（审核意见如下；本轮先记录，修复排期另列）**
   - 审核基准：`web-design-guidelines` 内置规则快照（`references/command.md`，commit `434b7f9`），逐项核对 Accessibility、Focus States、Forms、Animation、Typography、Content Handling、Images、Performance、Navigation & State、Touch & Interaction、Safe Areas & Layout、Dark Mode & Theming、Locale & i18n、Hydration Safety、Hover & Interactive States、Content & Copy 与 Anti-patterns。
   - 审核范围：Colophon Landing Page（`web/index.html` + 生产 `https://colophonapp.pages.dev/`）、App Page / 工作台（`web/src/**` + 生产 `/app/`）、四套示例站与 `colophon-demo`（Fuwari / Cactus / Sphere / Template 源码与生产页面 `colophon-{demo,fuwari,cactus,sphere}`）。
   - **Landing Page 发现**（`web/index.html`）：
     - [Medium] L541 `.file-card` 的 `role="region" aria-label="站点仓库文件示例"` 未随 `applyLang()` 本地化，英文模式读屏仍读中文。
     - [Medium] L510/L514/L518 三张浅色主题截图 `alt` 写死中文，切换英文不更新且与卡片文字重复导致可访问名冗长；应改为本地化 alt 或 `alt=""`。
     - [Low] L367 + L652-653 主题按钮同时使用 `aria-pressed` 与随状态变化的 `aria-label`，语义冲突；L367 初始 `aria-label` 仅中文未随初始语言更新。
     - [Low] L43 语言检测只看 `navigator.language`，未遍历 `navigator.languages`；品牌词与 L541-553 文件树标识符缺少 `translate="no"`；L272 `.updates-modal:focus { outline:none }` 无焦点替代。
     - [Low] L510/L880-881 深色截图 load 后强制 eager 使全部 6 张 1440×900 图提前加载；L782 `fetch("/changelog.json")` 无超时 / AbortController；L5 声明 `viewport-fit=cover` 但顶栏 / 页脚 / 容器未用 `env(safe-area-inset-*)`；L276 更新弹窗关闭按钮 38×38 < 44px；深色 `.closing` 上按钮边界对比约 1.35:1；L99/L105 未显式设置 `-webkit-tap-highlight-color`；≤980px `.nav-links` 直接隐藏无替代菜单；英文文案 L438/L444/L504/L523 拼写数词未用数字、标题大小写不统一；L620-627 切语言未同步 `twitter:title` / `twitter:description`；L805-810 重复赋 `scrollTop=0` 死代码。
   - **App Page / 工作台发现**（`web/src/**`）：
     - [High] `web/src/components/AuthTools.tsx:14-17` 登录后内联 `style.colorScheme` 残留且 `theme.ts#applyMode()` 不更新，深浅切换后原生控件 / 滚动条停在旧 scheme；`theme-color` meta 也未同步。
     - [Medium] `web/src/components/Modal.tsx:35-58` 等自定义弹窗未给背景 `inert`（仅 Tab 陷阱），读屏 / 指针仍可触达弹窗后内容。
     - [Medium] `PostEditor.tsx:96-98`、`ProjectEditor.tsx:113-115`、`ProfileEditor.tsx:31-33` 校验错误只在底部 banner，未聚焦 / 滚动到首个错误字段。
     - [Medium] `Setup.tsx:28-59` 修改仓库名进入 checking 时旧 `taken=false` 未清空，防抖期间「Create site」仍可提交未检查完成的名字。
     - [Medium] `Theme.tsx:124-139` 重复「使用 / 更新主题文件」按钮可访问名不含主题名、卡片标题不是 heading；`ContentLanguageBar.tsx:91-124` 标签页模式不完整（无方向键 / Home / End、缺 tabpanel 关联）；`SiteSwitcher.tsx:110-151` 弹层无焦点管理；`WysiwygEditor.tsx:882` `accept` 含 `image/svg+xml` 但上传拒绝 SVG；`ReportIssue.tsx:27-48` 模板写死中文且发送中可 Esc 关闭丢失结果；`TagInput.tsx:26-27,85-95` 超长标签静默截断不提示。
     - [Low] `PostEditor.tsx:164` 每次渲染 `makeSlug(...Math.random())` 导致 placeholder 抖动且与保存 slug 不一致；各编辑器 / Site 表单缺 `name` / `autoComplete="off"` / URL `inputMode` / `spellCheck=false`；`Site.tsx:233` 页脚 placeholder 写死中文与年份、预览图缺宽高、`FieldRow` 缺 `htmlFor`；`ContentLanguageBar.tsx:57-88` 添加语言弹层不响应 Esc / 点击外部；`WysiwygEditor.tsx:521-535` / `MarkdownEditor.tsx:120` 切 UI 语言后编辑区 aria-label 不更新；`AuthTools.tsx:28` 图标按钮 aria-label 无当前模式 / 动作；`atelier.css:247-249` / `styles.css:360,462` 非交互卡片 hover 抬升造成假点击暗示；`styles.css:110` 裸文本链接无 hover；`styles.css:562-568` / `app/index.html:5` 无 `touch-action: manipulation` / tap-highlight，工具栏 30–34px 目标偏小。
   - **Demo 站 / 四主题发现**（`colophon-themes`）：
     - [High] Fuwari 关闭态浮层（`styles/main.css:23-28` + `NavMenuPanel.astro:15`、`Search.svelte:160-173`、`LightDarkSwitch.svelte:86`、`DisplaySettings.svelte:19`）仅 `opacity-0/pointer-events-none/-translate-y-1`，内部输入框 / 按钮 / 链接仍在 Tab 顺序，键盘会聚焦不可见元素。
     - [High] Fuwari 代码复制按钮（`styles/markdown.css:66-76`、`plugins/expressive-code/custom-copy-button.ts:22-28`）仅 `.frame:hover` 显现，键盘聚焦时不可见（需 `:focus-within` / `:focus-visible`）。
     - [High] Cactus 返回顶部按钮（`layouts/BlogPost.astro:45-50`）仅 `opacity-0 + translate-y-28` 隐藏，仍可被 Tab 聚焦且不可见。
     - [Medium] `_shared/markdown.css:212-215` 对粗指针也设置 `overscroll-behavior-y: none`，扼杀下拉刷新（应只限 `@media (pointer: fine)`）。
     - [Medium] 图片 CLS / LCP：`themes/template/src/pages/projects/index.astro:34-41`、`themes/cactus/src/pages/projects.astro:40-44`、`themes/sphere/src/pages/projects/[...slug].astro:38-41`、`themes/fuwari/src/components/misc/ImageWrapper.astro:62-64` 非本地 / 远程封面缺宽高；Fuwari banner / `#post-cover`（`ImageWrapper.astro:64`、`MainGridLayout.astro:72`）首屏图使用 lazy 且无 `fetchpriority="high"`。
     - [Medium] Fuwari `BackToTop.astro:9,36-39` 仅 opacity / translate 隐藏仍可聚焦；`Search.svelte:176-187` 搜索结果 / 空状态无 aria-live / role=status 且 placeholder 缺 `…`；`Navbar.astro:73-77,89-95,107-115` 菜单按钮缺 `aria-expanded` / `aria-controls`、无 Escape / 外部点击 / 焦点管理，旧脚本覆盖 switchBtn.onclick 与 Svelte 冲突；`Search` / `LightDarkSwitch` / `DisplaySettings` 为 `client:only` 导致 SSR 缺控件与布局位移；`Layout.astro:306-321,510` OverlayScrollbars 影响 scrollTo、scroll 未节流并在事件里读布局；`TOC.astro:147-151` smooth 未尊重 reduced-motion；`PostCard.astro:68` 等元信息 `text-black/30 dark:text-white/30` 对比度偏低。
     - [Medium] Cactus `BlogPost.astro:75-77` smooth 滚动未尊重 reduced-motion；`Header.astro:83-136` 移动菜单按钮 28px、aria-haspopup 无 menu 角色 / aria-controls、无 Escape / 外部关闭 / 焦点移动；`layouts/Base.astro:53-72` speculationrules 对所有路由 immediate prefetch + moderate prerender 造成带宽与统计副作用；Sphere `Search.tsx:40-56` / `SearchCollection.tsx:166-191` 结果计数 / 空状态无 aria-live，`projects/index.astro:22-42` 客户端渲染造成预水合空隙与无 JS 空列表。
     - [Low] 触控目标偏小（Cactus search / theme 36px、Template toggle 40px）；`_shared/i18n.ts:104-137` `formatProjectPeriod` 硬编码英文月份 / `YYYY.MM` 未用 `Intl.DateTimeFormat`；Fuwari `LightDarkSwitch.svelte:73-86` mouseleave 关闭忽略焦点；Fuwari `transition: all` 宽泛过渡与 `#swup-container outline:none`；Fuwari `PostMeta.astro:58,76` / `Footer.astro:49` / `Layout.astro:337` 中文站残留英文 aria-label / Sitemap / 公式容器文案；Sphere 装饰 SVG 缺 `aria-hidden`、重复 class 属性、`TwinklingStars` / `MeteorShower` interval 不清理、粒子层缺 `pointer-events-none` / reduced-motion 变化监听；Sphere `Drawer.astro:19` 动画 height、`public/js/scroll.js` 非 passive 未节流。
   - 以上审核结论按严重度记录，不阻塞 0.5.6 / 0.5.7 当前交付；修复按 High → Medium → Low 排入后续 0.5.x / 0.6 前体验补齐，并在修复后重新跑同一规则核对。

2. **林小满示例内容全量中英双语（四站完全一致）**
   - 范围：17 篇文章（12 篇中文主稿补英文译文；5 篇英文主稿声明 `lang: en` 并补 `zh_CN` 中文译文）、5 个作品（中文主稿 + 英文译文）、关于页（`about.md` + `about.en.md`）；小笺不在本轮逐语言范围（仍为中文原文，保留 35 条与全部时间点）。
   - 数据与发布：主稿 / 译文全部保留原有日期、标签、封面、图片地址与 Markdown 结构；译文与主稿通过 MCP `upsert_post` / `upsert_project` 的 `lang` / `translations` 同步到 `colophon-demo`、`colophon-fuwari`、`colophon-cactus`、`colophon-sphere`；清理 0.5.5 验收遗留的两个 `ko` 译文（`half-full-and-liubai`、`wooden-stool-repair`），使四站内容统一为 `zh_CN + en`。关于页译文不属于 MCP 工具面，按已记录的内容更新例外随站点最终同步提交（`src/content/spec/about.en.md`）。
   - 验收：四站 `src/content/{posts,projects,notes,spec}`、`profile.json`、`public/uploads` 逐文件哈希一致；17 主文章 + 17 译文、5 主作品 + 5 译文、35 小笺、about.md + about.en.md；`/en/posts/<slug>/` 显示英文标题 / 摘要 / 正文、`/posts/<slug>/` 显示中文；`/en/projects/<slug>/` 显示英文正文与两张过程图、`/projects/<slug>/` 显示中文；`/en/about/` 显示英文、`/about/` 显示中文；归档 / 标签 / RSS / 计数均每个逻辑条目只出现一次；照片 / 图片 HTTP 200；Actions success。站点构建允许四主题支持 `zh_CN` 与 `en`（Fuwari 另有 zh_TW / ko 外壳回退中文主稿或已声明的 `zh_CN` 译文按 helper 规则）。

3. **Landing Page 更新思考（MCP、多语言等独特能力如何呈现）**
   - 目标：让第一次来的人 10 秒内看懂 Colophon 不只是「又一个静态博客主题」，而是**自己的域名 / 仓库 / 内容可带走，并且有 AI Agent 与逐条多语言能力**的个人网站。
   - 信息层级方案（从现有 Atelier 落地页演进，不推倒重做）：
     - **Hero**：保留主标题与「看一个真实站点」；新增一句主张「内容在自己的 GitHub 仓库里，可按文章 / 作品 / 关于逐条多语言，可交给你的 AI Agent 维护」，主 CTA 仍是 GitHub 登录 / 看真实站点，不增加第二个主色。
     - **新增「为 AI Agent 而生」区块**：展示真实 MCP 工具面（16 工具：`get_site` → `upsert_post` → `preview_changes` → `validate` → `publish`，`confirm:true` 门禁与冲突保留），用一张可复制的两行示例 prompt / JSON 片段（如「把这篇中文文章译成英文并保留所有图片，先预览给我确认」），链接到 `mcp/README.md` 与一键下载单文件 MCP server；强调「不内置聊天框、不保管你的 token、不替你发布未经确认的内容」——差异化在克制与可控，而不是再做一个 AI 聊天框。
     - **新增「逐条多语言」区块**：用真实示例站的 `/en/posts/...` 与 `/posts/...` 同屏切换或双栏对照（从林小满示例站截图 / 用现有暗亮缩略图体系），说明「主语言 + 任意译文，同级 `.<locale>.md`，缺译文回退主语言，工作台一键复制正文与图片、AI 可只翻文字不动媒体」；同时展示「关于页也支持多语言」。
     - **主题契约区块更新**：四主题 + 模板一览增加「地板能力」徽标（小笺热力图、作品详情多图正文、逐条多语言含关于页、纯归档、Colophon 页脚署名），明暗双缩略图继续跟随落地页明暗；每张主题卡固定链接对应主题示例站。
     - **真实内容与链接**：四个示例站统一指向同一林小满「半满」中英双语站点（`colophon-fuwari` / `colophon-sphere` / `colophon-cactus` 固定主题 + `colophon-demo` 真实验收站），landing 文案可引用真实文章 / 作品 / 用户自行接 GoatCounter、可迁移仓库的事实；不放虚构用户 logo 或数据。
     - **交互与可访问性**：单屏一段的节奏、1440/768/390 明暗无位移；新增代码 / prompt 复制按钮键盘可达与 `aria-live` 反馈；按 §3.0.4 审核先修正 landing 现有 Medium / Low 项（本地化 aria、alt、主题按钮语义、navigator.languages、图片加载策略、触摸目标、数字与标题大小写、Twitter meta）。
   - 实施与验收：方案先行写入 PLAN；实际改版另开任务提交，需更新 `web/index.html`（含文案 / 数据 / 区块）、`copy-lint` 0 FAIL、layout check 清理或更新 waivers、`pnpm build`、生产部署并浏览器核对双渠道；不在本步直接改版。

#### 3.0.5 v0.5.8 —— 全量代码审查与健壮性 / 鲁棒性迭代

> **触发（2026-12-19 用户要求）**：针对所有 Colophon 相关需求做全量代码审查，并针对审查发现持续迭代修复；本轮额外把**健壮性与鲁棒性**作为独立审查维度与准入门槛，形成正式审计文档与验收记录。排在 0.5.6 / 0.5.7 之后、0.6.0 之前，仍属 0.5.x。

**审查范围（全部 Colophon 相关仓库与契约）**

1. **主仓 `Colophon`**：`core/`（content / types / site / options / validate / agent / publish / github / graphql-site / runs / history / url 等）、`mcp/`（session / server / 工具 schema / auth / preview / 并发与 confirm 门禁）、`web/`（工作台编辑器 / 列表 / 主题 / 站点 / 小笺 / 历史 / 设置、`useApp`、pending 与冲突、tab 同步、未保存守卫、发布轮询、WYSIWYG / Markdown 编辑器、i18n、`index.html` 落地页、样式与 PWA 资产）、Pages Function OAuth 回调、构建脚本、`.github/workflows` / CI、测试与文档。
2. **主题仓 `colophon-themes`**：`_shared/` 共享层（`localized-content`、`markdown`、`notes`、`i18n`、`images`、`ColophonCredit`、`build-multilingual`、`Head` 等）、Fuwari / Cactus / Sphere / Template 四套主题、`scripts/check-theme.mjs` / `sync-kit.mjs`、`themes.json`、CI、`THEMES.md` / README。
3. **独立模板仓 `colophon-theme-template`**：与 `colophon-themes/themes/template` 逐文件一致（除 `.github`），独立构建与 checker 一致。
4. **示例站与产出站**：`colophon-demo`、`colophon-fuwari`、`colophon-cactus`、`colophon-sphere`、`colophon-theme-template` 的仓库内容 / `.site.json` / workflow / `scripts/colophon-base.mjs` / `AGENTS.md`，以及线上页面、RSS、robots、sitemap、图片、跳转和缓存后的真实表现。
5. **跨仓库契约与文档真实性**：`AGENTS.md`、`THEMES.md`、`PLAN.md`、README（中英）、`mcp/README.md`、changelog / 版本号、验收与审计文档；核对工具 schema / 描述 / 指南文本是否与实际行为一致，旧站点升级 / 换主题 / 回退路径是否兼容。

**审查维度（健壮性与鲁棒性为一等维度）**

- **功能与契约正确性**：逐条对照 0.1–0.5.x 需求与主题地板能力——路由、内容字段与序列化、文章/作品逐条多语言与关于页译文、作品详情正文与多图、小笺热力图与隔离、纯归档、导航与内容卡片、落地页明暗缩略图与主题卡固定链接、工作台编辑/保存锁/冲突/删除、MCP 16 工具与 `confirm:true` 门禁、OAuth 仅 `public_repo`。
- **网络与 GitHub API 失败模式**：401 / 403 / 404 / 409 / 422 / 429 / 5xx、secondary rate limit、超时与 `AbortSignal`、断网/重连、部分成功响应、GraphQL 部分错误与空 `viewer`、分页边界（多页、空页、重复 cursor/循环、>100 仓与 >1000 仓截断、archived / fork / private 过滤、去重）、REST 兼容回退、Actions 轮询 deadline / 连续失败 / 取消、Pages 缓存（`max-age=600`）与重试幂等性。
- **并发、状态机与数据完整性**：多标签页广播/租约、刷新后 pending 恢复、远端 HEAD 漂移与冲突保留（包含图片 base64 与译文文件）、重复提交 / 双击、重试不重复 commit、删除主条目连带译文、归档仓库无写请求、保存中导航 / 卸载 / 关闭、冲突弹窗焦点与 inert、失败后不丢草稿。
- **输入边界与坏数据**：frontmatter YAML（引号、冒号、CRLF、BOM、emoji、控制字符、缺字段、重复键）、日期 / slug / 路径合法性、路径穿越与 symlink、大小写/Unicode 碰撞、tag NFC/NFD 与 slug 编码、超长 title/description/tags/正文、空文件/缺失文件/孤儿译文/无效 locale/重复译文、上传 5MB 边界与真实魔数、损坏 base64、主题 manifest/选项 JSON 异常、旧版本持久化 pending 结构。
- **浏览器与存储健壮性**：localStorage/sessionStorage 不可用、配额超限、写入失败、缓存损坏、旧 schema 迁移、OAuth 一次性回调重放与重复消费、token 仅 `sessionStorage`、token 失效 / 401 / 403 处理、离线 / 在线切换、未保存守卫（含浏览器前进/后退与 Navigation API 降级）、弹窗焦点陷阱与 Esc / 外部点击。
- **安全与隐私**：Markdown/HTML 渲染与 XSS、URL 白名单（`/`、`http(s)`、`mailto:`）、危险协议与协议相对 URL、外链 `rel`、iframe/video 降级、上传拒 SVG 与 MIME/魔数、删除受控 WeakSet 凭证、预览与实际提交一致性、GitHub 客户端不向第三方发 token、日志/错误不泄密、OAuth state/redirect 校验与开放重定向、依赖与供应链、GitHub Actions 权限最小化、`postMessage`/广播来源校验。
- **构建 / 部署与降级**：主题注册表 / 主题仓不可用、GitHub Actions 安装失败/超时/取消、多语言 `_astro` 去重与引用重写、子路径 `BASE_PATH` 与 base 不重复、各语言 shell 的 `hreflang/canonical/sitemap/RSS`、KaTeX/字体/图片懒加载与宽高、空站点（无文章/作品/小笺/关于缺失）构建与空态、缺失图片/资源 404 降级、无 JS 基线、reduced motion / 触控目标 / 暗色模式。
- **测试与可诊断性**：边界与失败路径的测试覆盖、fault-injection / fake GitHub 可靠性、是否依赖随机时间或外部网络、错误是否可操作且本地化、日志/诊断是否足够定位但不过度暴露。

**执行方式与迭代闭环**

1. **基线门禁**：Core / MCP / Web typecheck、测试、严格 unused、Web build；`pnpm sync:kit:check`、`pnpm check:theme all`；`copy-lint`、layout check；模板与主题模板一致性检查；记录基线结果。
2. **并行独立只读审查 + 红队探针**（subagent，只读或 `/tmp` 副本复现，不改运行中的仓库）：
   - A 轨：Core / 数据模型 / 安全 / 并发 / GitHub API / MCP 协议与门禁。
   - B 轨：Web 工作台 / 落地页 / OAuth / 存储 / 可访问性与本地化 / 健壮性。
   - C 轨：`_shared` + 四主题 + 独立模板 + checker / CI / 主题契约。
   - D 轨：五个示例 / 模板仓库（工作流、脚本、AGENTS、旧站升级兼容）与生产站点。
   - E 轨：红队与鲁棒性故障注入（异常响应、断网、超时、损坏数据、超大/Unicode/边界输入、并发竞争、恢复与重试）。
3. **审计文档与分级**：发现写入 `docs/audit-0.5.x.md`，每条包含 ID、轨道、严重级别（High / Medium / Low）、文件:行号、证据/复现、影响与修复建议；产出轨迹与未覆盖项如实记录。High / Medium 全部修复；Low 必须修复或有明确理由并经用户确认，不留“未解释残余”。
4. **迭代修复**：按「安全与数据完整性 → 健壮性/失败恢复 → 功能契约 → 体验/可访问性 → 清理与文档」排序，小步提交；每条修复补回归测试（优先补充对应 fake / fault-injection 测试）。每轮修复后重跑全套门禁并部署到真实生产，受影响的旧站 / 示例站同步验证。
5. **独立复审**：修复完成后用全新只读 subagent 复核原发现是否关闭、是否引入回归，并针对相同维度补抽查；首轮 FAIL 必须修复后复审，直至 PASS 且无未解释 High / Medium / Low。
6. **真实生产验收（双渠道，按 AGENTS §5.1）**：
   - 浏览器（ego-browser / CUA）：生产 `https://colophonapp.pages.dev/` 落地页与 `/app/` 工作台，覆盖登录、站点列表、读写、冲突 / 失败恢复、离线 / 缓存、多语言、删除边界、Esc / 焦点、明暗与响应式。
   - MCP：更新后的生产单文件 server（`~/.config/colophon-mcp/server.mjs`、`https://colophonapp.pages.dev/mcp/colophon-mcp.mjs`、`mcp/dist/colophon-mcp.mjs` 三者 SHA-256 一致，`--version` 与工具数正确）对真实示例站做只读 / 暂存 / 校验 / 发布 / 删除 / 错误分支的正反向验证；确认 `magpie library sync`。
   - 生产站点：`colophon-demo`、`colophon-fuwari`、`colophon-cactus`、`colophon-sphere`、`colophon-theme-template` 的 Actions、页面、资源与多语言路由；由于 Pages 约 10 分钟缓存，验证新部署时等待缓存过期或用缓存禁用探针，并在正常访问下复查最终状态。
7. **文档与交付**：更新 `PLAN.md` / `AGENTS.md`（如契约变更）/ README / `docs/README.md` / `docs/audit-0.5.x.md` / `docs/acceptance-0.5.8.md`；若发布新版本，同步 `APP_VERSION`、`changelog.json`、MCP 版本号、相关测试期望与文档中的工具面 / 版本号（不为了审计擅自增加工具面或服务器依赖）。

**验收与退出条件**

- 审计覆盖全部范围与维度，审计文档逐条列出发现、修复提交、回归测试与关闭状态；**无未解释 High / Medium / Low**，独立对抗式复审 **PASS**。
- Core / MCP / Web typecheck、全部测试、严格 unused、Web build 通过；`pnpm sync:kit:check`、`pnpm check:theme all` 四主题 root / `/demo/` / 空态 / 多语言 PASS；主题模板与独立模板仓一致；`copy-lint` 0 FAIL，layout check 无非豁免新增偏差；CI 全绿。
- Web Interface Guidelines 审核项（0.5.7 记录）已修复项复测通过，未修复项有明确取舍记录；真实生产浏览器与 MCP 双渠道证据齐全；真实站点全部可访问、无回归。
- 一条可复现的健壮性验收集（异常输入 / 网络失败 / 存储异常 / 并发冲突 / 边界数据）作为长期回归测试保留。

### 3.1 v0.6.0 —— 桌面 PWA（macOS / Windows，已交付）

> 只面向 macOS / Windows 桌面，不做移动端。**2026-12-19 已交付**：manifest `id` / 专用 maskable 图标、`/app/` 应用壳 Service Worker、安装入口与 Safari 引导、离线提示与动作守卫、用户确认更新与旧缓存清理；四轮独立对抗式复审最终 PASS，记录与验收见 [docs/acceptance-0.6.0.md](./docs/acceptance-0.6.0.md)。
>
> **2026-12-19 细化**：遵守 AGENTS 已锁定的「浏览器 + PWA」外壳决策，不引入 Electron / Tauri / 原生安装包 / 代码签名 / 公证 / 自动更新器；PWA 只是同一套 `/app/` 的可安装窗口，浏览器仍是完整回退。整个 0.6.0 不改 Core 内容模型、不改主题契约、不改 MCP 工具面（保持 16 个工具），不改 OAuth 交换逻辑与 GitHub 作为唯一事实来源的架构。

#### 3.1.1 范围与成功定义

**交付范围**

- 可安装的独立窗口：Chrome / Edge 在 macOS、Windows 上可一键安装，启动后直接进入 `/app/`，使用独立窗口与任务栏 / 程序坞入口；macOS Safari 给出与当前菜单一致的手动「添加到程序坞」引导；Firefox 桌面不显示无效入口。
- 可离线打开的桌面工作台：Service Worker 只预缓存并更新应用壳；断网、重开窗口或刷新后仍可进入工作台；离线时可查看已缓存的站点状态与本地待发布草稿，并继续编辑、保存本地草稿；所有真实 GitHub 操作禁用并解释原因。
- 更新可控：新版本发布后，旧窗口不静默中途刷新；显示非阻塞更新提示，由用户确认后切换，并清理旧缓存；有未保存编辑时先走既有未保存守卫。
- 安全边界不退化：token 仍只存 `sessionStorage`；Service Worker 不缓存凭据、OAuth 回调、GitHub API 响应或用户草稿；不新增服务端、数据库、后台同步或自动合并。

**明确不做**

- 移动端 / iOS / Android / 平板适配；Electron / Tauri / 原生菜单 / 开机自启 / 托盘 / 系统通知 / 自动更新二进制；应用商店上架与签名公证。
- 离线发布队列、后台同步（Background Sync）、自动合并、离线写入 GitHub、把 token 放进 `localStorage` / IndexedDB / Cache Storage、Service Worker 代理 GitHub API、自建评论 / 统计 / 数据服务。
- 不改变登录方式（仍走现有 GitHub OAuth + `sessionStorage`）；不新增「离线模式」开关或独立桌面设置页。

**用户视角的成功标准**

1. 在 Chrome / Edge 安装后，从桌面图标打开的是独立 Colophon 窗口，首屏进入工作台且不显示浏览器地址栏。
2. 在线打开过一次后断网重开（包括关闭窗口后无 token 的离线重开），应用壳仍可加载；能看到缓存站点资料和已有本地草稿，能继续改稿并保存为待发布改动；页面明确显示当前离线，不把失败伪装成成功；清除登录态不恢复写权限，需联网重新登录 GitHub 后才能执行真实 GitHub 动作。
3. 离线时点发布、换主题、删除、上传图片、刷新远端或切换站点，控件不可用且给出原因，不产生半截提交或重复提交。
4. 联网后先读取远端并走既有冲突流程，确认后才可发布；一次中断的发布不会在恢复网络后自动重复提交。
5. 新版本部署后，旧窗口提示「新版本已就绪」，用户确认后才刷新，旧版本缓存被清理，OAuth 与 GitHub API 不受 Service Worker 干扰。

#### 3.1.2 技术落点与文件职责

| 文件 / 模块 | 职责 | 关键要求 |
|---|---|---|
| `web/public/manifest.webmanifest` | PWA 身份与安装元数据 | 增加固定 `id: "/app/"`；`start_url: "/app/"`、`scope: "/"`（或经验证的最小 scope）、`display: "standalone"`、`lang` / `dir`、分类与主题色；保留 192 / 512 图标，新增独立 `icon-maskable-512.png`（安全区留白，不用原图直接兼作 maskable）；不声明 `file_handlers` / `share_target` 等超出范围能力 |
| `web/public/icon-maskable-512.png` | 专用 maskable 图标 | 512×512 PNG，主体位于安全区；与现有图标视觉一致 |
| `web/scripts/build-sw.mjs` | 构建后生成 `dist/app/sw.js` | 读取 Vite manifest（在 `vite.config.ts` 开启 `build.manifest`）收集 `/app/` 入口及其动态导入的 JS / CSS / 字体依赖；生成带构建内容哈希的预缓存清单与缓存名；按白名单排除 landing、MCP、changelog 与敏感路径；把生成结果写到 `dist/app/sw.js`；`pnpm --filter @colophon/web build` 串联执行并在清单异常时让构建失败 |
| `web/src/lib/pwa.ts`（及纯逻辑模块 `web/src/lib/pwa-policy.ts`） | PWA 运行时控制器 | 在 `main.tsx` 顶层尽早捕获 `beforeinstallprompt`（必须在 React 挂载前）；生产环境注册 `/app/sw.js`；暴露安装状态、standalone 检测、更新状态订阅；不把安装事件或 token 写入存储 |
| `web/src/components/InstallAppButton.tsx` | 安装入口 UI | 放在工作台左侧栏底部固定位置；显示条件、Safari 引导弹层、已安装 / 不支持态见 §3.1.3；键盘可达、焦点管理、中英双语、明暗两套样式 |
| `web/src/components/OfflineBanner.tsx` | 离线与更新提示 | 非阻塞状态条：离线提示；Service Worker 有等待更新时显示更新提示与「刷新更新」；`role="status"` / `aria-live="polite"`；不抢焦点、不锁滚动、不覆盖主内容 |
| `web/src/lib/useOnlineStatus.ts`（或等价 hook） | 在线状态 | 以 `navigator.onLine` 初始化，监听 `online` / `offline`；提供统一的离线能力判断；标记「`navigator.onLine` 只是提示，真实失败仍由既有网络错误处理兜底」 |
| `web/src/lib/useApp.ts` | 动作层离线守卫 | 对发布、合并发布、重新拉取、切换站点、换主题 / 更新主题文件、回退、删除已发布内容、上传图片等真实 GitHub 动作加统一 `requireOnline` 守卫；UI 禁用之外必须在这里再守一层，防止快捷键 / 过期事件绕过；单纯本地暂存 `stage` / `save*` / 本地草稿操作保持可用 |
| `web/src/components/Layout.tsx`、`web/src/lib/i18n.ts`、`web/src/styles.css` | 工作台集成 | 在侧栏底部挂载安装入口；在主内容顶部挂载离线 / 更新提示；新增全部文案的中英键与可访问名称；检查明暗、窄桌面宽度与现有 `.inert` / 弹层互不冲突 |
| `web/test/pwa.test.ts` 与 `web/scripts/build-sw` 的测试 | 自动化回归 | 用 `node --test` 覆盖纯策略：安装模式判定、离线能力矩阵、Service Worker 请求过滤 / 缓存白名单、缓存名版本比较、构建清单排除项；不依赖 jsdom |
| `web/public/_headers`（如需） | Pages 响应头 | 实测 Pages 默认缓存后，为 `/app/sw.js` 确认 `Cache-Control: no-cache`；必要时为 `/app/index.html` 设置 revalidate，确保新构建能及时拿到新 SW；不添加会缓存 `/api/` 或 OAuth 的规则 |

#### 3.1.3 安装入口

- **位置与名称**：工作台左侧栏底部固定显示；中文「安装到桌面」，英文「Install app」；带下载 / 桌面图标；44px 以上点击目标；明暗主题下使用现有 token。
- **Chrome / Edge（Chromium）**：
  - `pwa.ts` 在应用最早期监听 `beforeinstallprompt` 并 `preventDefault()` 保存事件；收到事件后才显示按钮。
  - 点击后调用保存的 `prompt()` 并读取 `userChoice`；用户接受后进入已安装态并隐藏按钮；用户取消后隐藏入口（`beforeinstallprompt` 事件已被消费，不保留死按钮、不伪造重复弹窗），等待浏览器下一次 `beforeinstallprompt` 事件或用户从地址栏安装；监听 `appinstalled` 清理状态。
  - 未收到事件、事件过期或环境不满足安装条件时隐藏按钮，不显示点了没反应的入口；已安装（`display-mode: standalone`）时隐藏。
  - 注册失败 / 浏览器不支持 Service Worker 时降级为普通浏览器工作台，不阻断写作与发布；安装按钮与 SW 注册结果解耦，不显示「安装成功」假状态。
- **macOS Safari**：
  - 桌面 Safari 没有 `beforeinstallprompt`；通过 UA 与平台判定为桌面 Safari 时显示入口，点击打开可关闭的引导弹层，说明「文件 → 添加到程序坞」；文案与当前 Safari 菜单一致；若版本没有该菜单则提示在 Safari 中打开网站并通过分享 / 文件菜单添加，不谎称支持一键安装。
  - 弹层支持 Escape、点击遮罩关闭、焦点回到触发按钮；已通过独立窗口 / standalone 检测到时隐藏入口；Safari 探测逻辑与 standalone 判定抽成纯函数并测试。
- **Firefox 桌面与其他不支持环境**：不显示安装按钮；不显示 disabled 的永久占位；在验收中确认页面没有无效入口或错位空格。
- **安装后的窗口**：启动 URL 为 `/app/`；窗口标题仍由现有 `document.title` / 应用状态控制；不新增桌面专属导航或第二套界面。

#### 3.1.4 Service Worker 与缓存策略

**基础原则**

- 作用域只覆盖 `/app/`：`web/scripts/build-sw.mjs` 生成 `dist/app/sw.js`，`pwa.ts` 以 `navigator.serviceWorker.register("/app/sw.js")` 注册；落地页 `/`、`/mcp/**` 与主题示例站不归它控制，避免把落地页或 OAuth 入口卷进离线壳。
- 只在生产构建注册：开发服务器不注册、不缓存，避免 Vite HMR 资源被旧缓存污染；`import.meta.env.PROD` 或等价构建标记控制。
- 构建期生成预缓存清单：清单包含 `/app/`（或 `/app/index.html`）、app 入口与其全部动态导入 chunk（编辑器 / Markdown / KaTeX 等）、对应 CSS、实际引用的字体、`manifest.webmanifest`、favicon、192 / 512 / maskable / apple-touch 图标；不手写文件名，不包含 `/mcp/colophon-mcp.mjs`、`/landing/**`、`/og.png`、`/changelog.json` 或任何用户图片。预缓存体积目标 ≤ 6 MB，超出时在构建日志列出明细并决定是否拆分到首次在线访问后运行时缓存，不能默默膨胀。
- 缓存名带构建内容哈希：`colophon-shell-<buildHash>`；`install` 只在全部预缓存成功后结束，**不调用 `skipWaiting()`**，等待用户确认后由页面发消息触发（见 §3.1.5）；`activate` 删除非当前 `colophon-shell-*` 缓存并 `clients.claim()`。
- Service Worker 只做应用壳缓存，不保存应用数据：站点状态、待发布草稿、token 继续由应用自身写入 `localStorage` / `sessionStorage`；SW 不读取、不复制也不序列化这些存储。

**请求策略**

| 请求类型 | 策略 | 说明 |
|---|---|---|
| 同源 `/app/` 导航请求（无 `code` / `error` 查询） | network-first，超时或离线回退缓存 `/app/index.html` | 在线时直接返回新 HTML 但不写入当前版本壳缓存（新 HTML 随新 SW 的 install 与同版本资源一起预缓存）；断网 / 超时回退当前版本缓存的 `/app/index.html`；不缓存带 OAuth 查询参数的响应 |
| 构建产物 `/assets/*`（预缓存清单内） | cache-first | 文件名带内容哈希，长期不可变；从缓存返回后不再重复请求 |
| 字体、图标、`manifest.webmanifest`（预缓存清单内） | cache-first 或 stale-while-revalidate | 体积小、更新少；清单变更通过新 SW 版本整体替换 |
| 其他同源 GET（如 `/changelog.json`、`/api/**`、未知路径） | 不接管 / 直接走网络 | 不扩大缓存面；`/api/**` 永不缓存 |
| 跨源请求（GitHub API、头像、上传图等） | 不接管 | `fetch` 事件对跨源请求直接返回，不调用 `respondWith`；不缓存 GitHub 响应 |
| 任何非 GET 请求（POST / PATCH / PUT / DELETE） | 不接管 | 写请求直接走网络 |
| 带 `Authorization` 头的请求 | 不接管、不缓存 | 即使同源也跳过；缓存匹配不读取凭据 |
| 带 `code` / `error` 查询的 `/app/` 请求 | 不接管、不缓存 | OAuth 回调必须直达网络，避免登录被离线壳劫持 |

**缓存与安全红线**

- 严禁缓存或持久化：`/api/token`、OAuth 回调 HTML、GitHub API 响应、token / sessionStorage 数据、待发布草稿、本地站点状态、用户上传图片或任何带凭据的响应。
- 不缓存第三方脚本或远程图片；不接入外部 CDN / Workbox 远程运行时；所有 precache URL 来自本次构建产物校验。
- Service Worker 代码不包含 `importScripts` 远程地址、`eval`、`new Function`；缓存清单生成后做一次静态断言，确认不包含 `/api/`、`/mcp/`、`/landing/`、`code=`、`error=` 与绝对跨源 URL。

#### 3.1.5 更新生命周期

- 新 SW 完成 `install` 预缓存后停在 `waiting`，**不自动 `skipWaiting`**、不中断正在写作或发布的窗口。
- `pwa.ts` 在页面加载、`visibilitychange`（节流，避免每次切页都打网络）和 `registration.update()` 后检查等待中的 worker；收到 `updatefound` 且新 worker 进入 `installed` 时进入「更新已就绪」态。
- `OfflineBanner` 显示非阻塞更新条：「新版本已就绪 / Update ready」+「刷新更新 / Refresh to update」按钮；用户确认后向等待中的 worker 发送 `SKIP_WAITING`，监听 `controllerchange` 后 `location.reload()`；若当前编辑器 / 小笺 / 站点 / 主题表单处于 dirty 或保存中，先走既有未保存守卫确认，不静默丢稿；刷新后草稿仍来自 localStorage。
- 用户不点更新时继续使用当前版本；离线状态下不出现「立即更新」误导按钮（离线时新版本本来也未下载完成）；恢复网络后再次检查。
- `activate` 清理旧的 `colophon-shell-*` 缓存；更新后 DevTools Cache Storage 只剩当前版本，旧哈希资源不可继续命中。
- 验收时用相邻两次真实构建 / 部署验证：旧窗口出现更新提示 → 点刷新 → 页面与资源变为新版本、旧缓存删除、未保存草稿保留、OAuth 与管理操作正常。

#### 3.1.6 离线行为、提示与动作守卫

- **提示条**：监听 `online` / `offline`；离线时在工作台主内容顶部显示非阻塞提示条，文案沿用「当前离线，正在使用本地缓存和草稿，联网后才能发布」/ "You're offline — using cached site data and local drafts. Connect to publish."；不断网时完全不占位；恢复联网后自动隐藏；不阻塞编辑、不抢焦点、不做模态。
- **离线能力矩阵**：

| 操作 | 离线是否可用 | 行为 / 说明 |
|---|---|---|
| 浏览已加载的当前站点 / 工作台路由 | 允许 | 来自应用壳与 `colophon.state.v*` 本地缓存；不发起远端刷新 |
| 编辑文章 / 作品 / 小笺 / 资料并保存为本地草稿 | 允许 | 继续走既有 `stage` / `save*` 写入 `colophon.pending.v1.*`；受既有 localStorage 配额失败保护；不伪装成已发布 |
| 修订 / 查看已有待发布改动 | 允许 | 仅本地操作；界面保持「待发布」而非「已发布」 |
| 发布 / 合并并发布 | 禁用 | 按钮禁用并说明「当前离线，联网后才能发布」；动作层 `requireOnline` 再拦截一次 |
| 换主题 / 更新主题文件 / 回退 | 禁用 | 需要重新读取主题模板与远端状态；离线按钮禁用并提示联网后操作 |
| 删除已发布内容 / 删除条目 | 禁用 | 即使删除只是本地暂存，也按离线规则阻止并说明；待发布本地草稿的放弃 / 撤销按既有本地流程处理 |
| 上传图片 / 插入新上传 | 禁用 | 依赖 GitHub 上传链路；按钮禁用并提示联网后再上传 |
| 重新拉取远端、切换站点、创建站点、重新登录 | 禁用 / 走既有登录边界 | `getSite` 需要网络；离线时给出明确网络提示，不清空当前缓存与草稿 |
| 反馈 / 更新日志 | 不可用则自然失败 | 不发写请求；现有网络错误提示保持可读，不新增加重试队列 |

- **动作层兜底**：不仅禁用按钮，`useApp.ts` 对上述远端动作统一检查在线状态并返回受控错误 / 提示，防止键盘快捷键、过期事件、弹层关闭后的延迟点击绕过；对本地 `stage` / 编辑保存不做离线拦截。
- **恢复网络**：`online` 事件只恢复 UI 与允许后续操作，**绝不自动发布、不自动合并、不自动重放上传或删除**；用户再次点发布时沿用现有的远端 HEAD 读取、冲突弹窗与确认流程。若离线发生在发布请求进行中，不把失败当成功，也不自动二次提交：沿用 0.5.8 的 pending / publish 对账逻辑，恢复后先重新读取远端确认该 commit 是否已产生，再让用户决定重试或放弃。
- **边界说明**：`navigator.onLine` 存在误报（连上路由器但 GitHub 不可达），因此界面状态只是提示；真实网络错误仍由 Core / `useApp` 的受控错误展示，不静默缓存失败响应。

#### 3.1.7 登录、安全与数据边界

- token 继续只存 `sessionStorage`；安装后的独立窗口重开、更新刷新或 token 过期后仍需联网重新登录；不提供「记住我 / 保持登录」或 token 持久化。没有 token 且离线但本地有站点缓存（与最近本地草稿）时，可进入缓存工作台的本地只读身份查看并编辑本地草稿；不恢复任何 token 或写权限，恢复联网后显示重新登录提示，发布 / 删除 / 换主题 / 上传 / 刷新 / 切换站点等真实 GitHub 动作由 `requireOnline`（在线 + token / 客户端）统一拒绝，未登录 / 离线时 UI 同步禁用并说明原因。
- OAuth 流程不变：落地页 `/` 继续处理 `?code=` / `?error=` 并转发 `/app/`；Service Worker 作用域与查询参数排除保证登录回调不被缓存、不被离线壳拦截；安装窗口内登录后仍可用现有守卫与 token 失效回退。
- Service Worker 不读取 Cookie、Authorization、sessionStorage / localStorage 内容；不向任何第三方发送缓存数据；不新增 IndexedDB、File System Access、WebSQL 或本地数据库。
- 所有新 UI 文案中英双语、明暗主题齐全；安装弹层与提示条满足焦点管理、Escape、`aria-expanded` / `aria-live`、不打断现有 `inert` 弹层与离开确认。
- 本次不改 `core/` 内容模型、`mcp/` 协议与工具、主题模板、`.site.json`、发布链路或 Pages Function；如版本号需要同步，只改版本元数据并重建单文件 MCP 后核对 SHA-256 与 16 个工具，不增删除任何工具。

#### 3.1.8 开发拆步与每步退出条件

按可独立验证的小步提交，每步先通过对应自动化检查再进下一步；最后统一版本、changelog、验收文档与独立复审。

1. **步骤 1：PWA 基础与可安装壳**
   - 细化并更新 `manifest.webmanifest`（含 `id` 与 maskable 图标）；实现 `build-sw.mjs` + Vite manifest 串接；实现 `pwa.ts` 注册与缓存版本管理；补 `build-sw` / manifest 静态测试。
   - 退出：`pnpm --filter @colophon/web build` 生成合法 `dist/app/sw.js` 且清单只含 app 壳资产；`node --check` 过；单元测试覆盖策略过滤；本地构建后 Chrome 打开 `/app/` 可看到 SW 已激活且资源来自缓存；OAuth 回调 `/app/?code=x` 不被缓存。
2. **步骤 2：安装入口**
   - 实现 `InstallAppButton`、Safari 引导弹层、standalone / Firefox 判定、i18n 与样式；`main.tsx` 顶级捕获 `beforeinstallprompt`；补纯函数测试。
   - 退出：Chrome 桌面出现入口并能安装到独立窗口；已安装态隐藏；Safari 桌面显示真实菜单引导；Firefox 无入口；明暗 / 键盘 / 焦点检查通过；不出现重复安装按钮或控制台报错。
3. **步骤 3：离线提示、能力矩阵与动作守卫**
   - 实现在线 hook、`OfflineBanner`、`useApp.ts` 守卫与禁用说明；补离线策略单元测试；检查本地草稿编辑与发布对账分支。
   - 退出：断网后应用壳可重开；离线提示出现；本地草稿可继续编辑并保存；发布 / 删除 / 换主题 / 上传 / 刷新 / 切换站点全部被 UI 与动作层双重拦住且说明原因；恢复联网不自动同步，手动发布走远端冲突检查；无重复 commit。
4. **步骤 4：更新流程与安全 / 缓存审计**
   - 实现 waiting worker 提示、用户确认刷新、未保存守卫衔接、旧缓存清理；加缓存清单静态断言与 DevTools 审查；补更新状态单元测试。
   - 退出：两次相邻构建验证更新提示 → 确认刷新 → 旧缓存删除；dirty 编辑器不被静默刷新；Cache Storage 无 `/api/`、OAuth、GitHub 响应、token、草稿；跨域与非 GET 请求不被 SW 接管；OAuth 登录与退出正常。
5. **步骤 5：发布门禁、双渠道验收与文档**
   - Web typecheck / tests / build / strict unused / copy-lint / layout check；MCP 在线只读回归（`get_site`、`validate`、工具数 16、`--version`）；更新版本 0.6.0、`changelog.json`、README / README.zh、PLAN / AGENTS 相关契约、`docs/acceptance-0.6.0.md`；提交独立只读 subagent 对抗式复审并关闭所有 High / Medium、解释或关闭全部 Low。
   - 退出：见 §3.1.9；验收文档写清每条证据、未测平台边界与单渠道语义例外。

#### 3.1.9 验收清单

**本地与构建门禁**

- `pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test`（回归，不改 Core 行为）
- `pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build`（回归 + 核对版本 / 16 工具 / standalone SHA-256）
- `pnpm --filter @colophon/web typecheck && pnpm --filter @colophon/web test && pnpm --filter @colophon/web build`
- `pnpm --filter @colophon/web exec tsc --noEmit --noUnusedLocals --noUnusedParameters`
- `node --check web/dist/app/sw.js` 与构建清单静态断言；`copy-lint dist/index.html --kind software` 0 FAIL（当前 9 条既有风格 WARN）；layout check 无新增非豁免偏差（当前 exit 1 为既有 Atelier 落地页 29 条 `edge-left` + 3 条 WARN 基线，5 条 waivers 见 `web/.taste-skill/waivers.json` 与 `docs/design-atelier.md`，0.6.0 未改版式）。
- 确认 `web/public/mcp/colophon-mcp.mjs`、`web/dist/mcp/colophon-mcp.mjs`、`mcp/dist/colophon-mcp.mjs` 与 `~/.config/colophon-mcp/server.mjs` 一致且 `--version` / 工具数与 0.6.0 约定一致。

**真实生产浏览器验收（ego-browser / CUA Driver）**

- **安装与窗口**：在 macOS Chrome 真实生产环境点击安装入口 → 原生安装确认 → 独立窗口打开 `/app/`；窗口重开、任务栏 / 程序坞启动、已安装态隐藏入口、卸载后重新安装；Edge（Chromium）同路径；如本机没有 Windows 或 Edge 实机，如实记录未测，不以模拟代替。
- **Safari / Firefox**：macOS Safari 核对引导文案与当前「文件 → 添加到程序坞」菜单一致，并按真实菜单完成一次添加程序坞（有环境时）；Firefox 桌面确认无安装入口、无空位或无效按钮。没有 Safari 实机则列明未测边界。
- **离线流程**：在线打开工作台并至少进入编辑页一次 → CDP `Network.emulateNetworkConditions` 或真实断网 → 刷新 / 关闭重开应用壳仍加载 → 离线提示可见且不遮挡操作 → 本地草稿可继续编辑保存 → 发布 / 删除 / 换主题 / 上传 / 刷新 / 切换站点禁用并显示原因 → 恢复联网提示消失，手动发布先读远端并正常走冲突 / 确认流程，commit 不重复；离线中断发布后恢复不自动二次提交。
- **更新流程**：连续两次真实生产部署（或预览部署）：旧窗口收到更新提示 → 有 dirty 草稿时不静默刷新 → 确认后刷新进入新版本、旧缓存清除、草稿保留、发布正常。
- **OAuth 与安全**：在已安装窗口完成登录 / 退出 / 重新打开（需重新登录）；检查 Cache Storage 无 token、无草稿、无 GitHub 响应、无 `/api/`、无 OAuth 回调页；DevTools Network 确认非 GET 与跨域未被 SW 接管；SW 只控制 `/app/`，落地页不受影响。
- **双渠道说明**：安装入口、独立窗口、离线壳与更新提示属于**纯浏览器呈现**，按 AGENTS §5.1 记录「无对应 MCP 协议变化」的单渠道例外；同时用真实生产 MCP 做在线只读回归（`get_site` 列表 / 内容、`validate`、版本 16 工具、归档仓库过滤），并确认浏览器在线发布后 MCP 可见最新 commit / 状态；不修改四个示例站内容。若发现任何跨渠道行为差异，按缺陷修复后重新验收。

**退出条件**

- §3.1.1 的成功标准全部满足；安装、离线、更新、安全四条证据链齐全；自动化门禁全绿；独立只读 subagent 对抗式复审 PASS，无未解释 High / Medium / Low；版本、changelog、README / PLAN / 验收文档与实现一致；任何未测平台或无法自动化的边界如实写入验收记录，不用模拟结果冒充真机通过。

#### 3.1.10 主要风险与对策

| 风险 | 对策 |
|---|---|
| 旧 Service Worker 把用户锁在旧版本 | SW 文件 no-cache；构建内容哈希缓存名；等待态更新提示 + 用户确认刷新；activate 清理旧缓存；连续两版真实更新验收 |
| SW 误缓存 OAuth 或 GitHub 数据 / 凭据 | 仅 `/app/` 作用域；跨源、非 GET、`Authorization`、`/api/`、`code` / `error` 查询直接放行；预缓存清单白名单 + 静态断言 + DevTools Cache Storage 审计 |
| 离线壳与 localStorage 配额 / 并发写入冲突 | 不把草稿放进 SW；沿用现有 pending / pendingBase / 存储失败保护与单飞写入；离线测试覆盖配额失败与恢复后不重复提交 |
| `navigator.onLine` 误判或发布中途断网 | UI 提示与动作层双重守卫；真实请求失败仍走既有受控错误；不自动重试或自动发布，恢复后重新读远端对账 |
| 更新提示打断写作 | waiting worker 不自动 skipWaiting；先走未保存守卫确认；只有用户点击刷新才 reload；离线不显示可立即更新 |
| Windows / Safari 环境缺失导致假通过 | 按实际环境如实记录测试矩阵；不可测边界写明，不用模拟结果冒充真机通过；Safari 引导文案与实机菜单核对 |
| 预缓存体积膨胀影响启动 | 只收 app 入口及动态依赖；设 ≤ 6 MB 目标并在构建日志列出明细；排除 landing / MCP / 用户图片；安装异步不阻塞首屏 |
### 3.2 v0.6.x —— 逐主题接入、主题能力矩阵与公开前打磨

> **2026-12-19 路线确认**：前面讨论过的新主题不搁置，全部各做一个 `0.6.x` 版本，按顺序 **Firefly → Gyoza → Whono → Constructa → Starfolio → Misthaven → Zaggonaut → Multiterm** 逐个开发、验收、发布；每版只推进一个主题，独立交付，不把多个主题塞进同一版。八个主题版本之后用 **0.6.9** 收口主题能力清单（Landing / App 主题功能列表）、公开前打磨与文档，再进入 1.0。
>
> **2026-12-19 能力清单复审确认**：站内搜索、分享 / 二维码 / 复制链接升为**主题地板（共享能力）**；GitHub 卡片构建期数据增强按 **best-effort 共享地板**落地（失败回退原卡片，不阻塞构建）；评论系统、留言板、友链、动态/说说、独立相册页、赞助/打赏、番剧/游戏/书单/影视追踪明确排除，动态类原生功能并入小笺，适配主题时直接删除对应页面、路由与依赖。
>
> **Fuwari 保留（2026-12-19 用户定案，不再重开）**：Fuwari **不退役**。Firefly 是功能更多的「Pro Max」上位版本，但功能面与设置项也更多，有用户更喜欢简单克制的选择；Fuwari 保留为**轻量经典款**，与 Firefly **并行提供**。0.6.1 以新主题 `firefly` 落地，不原地替换 `fuwari`；`colophon-fuwari` 主题示例站与固定主题卡链接继续保留，与 `colophon-firefly` 示例站并存。最终可选主题数为 **11 套**（Fuwari + Firefly + Cactus + Sphere + Gyoza + Whono + Constructa + Starfolio + Misthaven + Zaggonaut + Multiterm）。0.6.9 主题功能列表 / 工作台需明确区分「轻量经典」与「功能旗舰」定位，不把 Firefly 作为唯一或默认替代项，不静默替换已有用户站点。

#### 3.2.1 全站能力边界：平台能力、主题地板能力与主题额外能力

**A. 平台级能力（与主题无关，Colophon 统一提供）**

- GitHub OAuth（仅 `public_repo`）登录、建站、站点切换与连接已有站点；归档仓库自动排除。
- 统一内容模型：`posts`（文章）、`projects`（作品，正文 = 完整 Markdown）、`notes`（小笺）、`spec/about.md` + `about.<locale>.md`、`src/data/profile.json`、`src/data/site.json`；文章 / 作品 / 关于页同级译文文件。
- 工作台与 MCP 共用 Core 校验：单次提交发布、GitHub Actions 构建、进度 / 历史、回退与冲突处理、图片上传与安全校验、主题切换 / 更新主题文件。
- 站点级设置：`lang`、`shareImage`、`identity`、`menu`、`features.robots`、`analytics`（GoatCounter 直连）、`verification`；主题设置白名单与未知键 / 凭据拒绝。
- 16 个 MCP 工具、Device Flow、预览 / `validate` / `confirm: true` 门禁、受管 `AGENTS.md` 与双语错误；历史回退仍只在浏览器。
- 工作台中英双语、桌面 PWA（安装、离线壳、本地草稿、用户确认更新）、本地草稿与待发布暂存；不新增服务端 / 数据库 / 后台同步。

> 这些能力不属于某一个主题；新增主题不需要重写平台层。若某个主题需要新的平台级能力（例如音乐资产/歌单管理），先单独评审数据模型、权限与工作台入口，不默认扩 Core。

**B. 主题地板能力（所有可上架主题 + `themes/template`，checker 强制）**

| 能力域 | 地板要求（必须全部满足） |
|---|---|
| 路线与页面 | 12 条必需路由 + `/404`：`/`、`/posts/<slug>/`、`/projects/`、`/projects/<slug>/`、`/about/`、`/archive/`、`/tags/`、`/notes/`、`/rss.xml`、`/robots.txt`、`/sitemap-index.xml`、`/404`，加文章 / 标签等既有契约路由 |
| 内容契约 | 使用 Colophon 内容目录与扁平 Markdown 文件；文章 `title/published/description/tags/cover`；作品 `title/cover/link/description/order/start/end`（`order` 升序、`start/end` 为 `YYYY-MM` / `present`）；作品正文完整 Markdown；`about.md` 可空 frontmatter；小笺只有 `date` + Markdown。不要求用户改写成主题私有数据文件（`cv.json`、`resume.tsx`、`configuration.toml` 等必须改造为 Colophon 内容模型或生成适配层） |
| 作品详情 | `/projects/<slug>/` 渲染作品 Markdown（标题 / 封面 / 简介 / 时段 / 外链 / 返回列表），列表卡片链接到详情；正文使用共享 Markdown 能力，支持多图与文字穿插 |
| 小笺地板 | `/notes/` 365 天热力图（53×7、365 格、0–4 级、本地化月份）+ 月→日时间线 + 点击跳当天 + 本地化空状态；无 `/notes/tag/`、无标签 UI；不进归档 / RSS / 标签 / 搜索 |
| 归档与标签 | `/archive/` 只有文章 + 作品双时间线、`data-timeline="posts\|projects"`、`#posts` / `#projects` 锚点与排序 / 时段；**纯归档，不做任何筛选器、`?tag=` / `?category=` 过滤或空态**；标签只走 `/tags/` 与 `/tags/<slug>/` |
| 多语言内容 | 主题语言外壳（至少完整覆盖 `zh_CN` / `en`）；逐条文章 / 作品译文 `<slug>.<locale>.md`（`translationOf` / `lang`），共享字段以主条目为准，缺失回退主语言；关于页 `about.<locale>.md` 支持；译文不生成独立路由、不重复出现在列表 / 归档 / 标签 / RSS / sitemap；根路径与 `/demo/` 子路径均可构建 |
| 共享 Markdown / 社交 | `_shared/markdown.ts` 管线：Admonitions、GitHub 卡片（基础渲染 + 本地化加载 / 失败 / 无描述文案）、Spoiler、`::video`（YouTube / Bilibili 懒加载与降级）、KaTeX 开关、代码高亮 + 复制按钮、GFM 任务框、图片懒加载 / 真实尺寸；`_shared/social.ts` 图标规范 |
| GitHub 卡片构建期增强（共享 best-effort） | `_shared` 提供统一构建助手：扫描内容里的 `::github{repo=...}`，构建时尽力获取仓库描述 / 语言 / 头像等并缓存注入；超时 / 失败 / 限流时保留缓存或降级原有卡片，**绝不阻塞构建**；不要求用户 token；checker 验证卡片渲染、失败降级与本地化文案，不断言联网成功 |
| 站内搜索（共享地板） | 每个主题提供站内搜索入口与可用交互，由 `_shared` 统一搜索契约 / 可复用实现，主题可保留视觉皮肤；搜索文章 + 作品，按当前语言选译文并回退主语言；**不搜小笺、草稿、重复译文**；结果链接正确带 base / 语言前缀；入口、占位符、加载 / 失败 / 无结果与清除状态本地化，键盘可操作 |
| 分享 / 二维码 / 复制链接（共享地板） | 文章详情 + 作品详情提供统一分享能力，来自 `_shared` 组件；复制当前语言页面的绝对 canonical URL（带复制成功 / 失败反馈）；二维码本地生成，不调用第三方二维码 API；支持时可提供原生 Web Share；按钮 / 弹层键盘可达、文案本地化；小笺无单页链接不需要 |
| SEO / Head / 分享 | 每页 canonical、单条 JSON-LD（文章 `BlogPosting`，其余 `WebSite`）、`og:*` / `twitter:*`、分享图优先级（文章/作品封面 → `site.json#shareImage` → 默认分享图）、`theme-color`、站长验证码；RSS / robots / sitemap 完整 |
| 内容卡片 | `[data-content-card]`：文章 → 首页、作品 → `/projects/`、小笺 → `/notes/`，带 SSR 计数与 base / 语言前缀 |
| 品牌署名 | 每页（含 404、空小笺、作品详情、各语言壳）显示 `Powered by Colophon`，链接到 `https://colophonapp.pages.dev/`，统一来自 `_shared/ColophonCredit.astro` |
| 外壳与无障碍基线 | 每页恰好 1 个 `<h1>`；界面 / 日期 / 空状态 / 404 / iframe `title` / 表单控件 aria 本地化；语言切换器与 `hreflang`；URL 白名单、`target="_blank"` + `rel="noopener noreferrer"`；明暗主题、键盘焦点、减少动效偏好；共享 `_colophon/` 与 `_shared/` 逐字节一致（`sync:kit:check`） |

**不是地板的通用项**：目录（TOC）、阅读时间、**字数统计 / 站点统计**、分页、相关文章、系列 / 合集、置顶、音乐播放器、文章 / 作品内图片灯箱与画廊排版、动效 / 转场、额外配色选择器、Atom、`llms.txt` 等均属于 **主题额外能力**；任何主题都可以没有它们，也可以自愿提供。当前「分页」在十一套现有主题和模板里都提供，但 checker 不把它作为强制地板。

**C. 主题额外能力（天花板，非地板；按主题真实提供）**

| 类别 | 能力示例 | 规则 |
|---|---|---|
| 阅读体验 | 目录、阅读时间、**字数统计 / 站点统计**、分页、相关文章、系列 / 合集、置顶、代码组、Mermaid / PlantUML、MDX | 只有主题真实渲染且可见才在 `.site.json#capabilities.provides` 声明；不得虚假声明 |
| 视觉与交互 | Banner / 壁纸模式、主题色 / 配色切换、字体选项、Swup / 页面转场、滚动 / 进入动效、Live2D / 装饰效果、文章 / 作品内图片灯箱与画廊排版、沉浸阅读 | 额外设置必须来自 `.site.json#options` 白名单（`look/content/features` 组且 `requires` 能力已提供）；不得要求改主题源码才能用 |
| 作品展示增强 | 项目状态 / 标签 / 搜索筛选（仅作品列表；归档仍须纯时间线）、项目多链接与图标、封面版式、案例章节布局 / 阅读进度、作品统计 | 只增强展示，不能改变 Colophon 作品 frontmatter 与 `order` / 时段语义 |
| 其他 | Atom、`llms.txt`、字数 / 站点统计小组件、主题切换面板（多配色）、开发向终端配色等 | 作为主题差异点展示，不进入地板检查 |

- **字数统计 / 站点统计**：明确不作为地板，也不要求每主题都有；Firefly 等原生提供，后续主题支持就登记为额外能力，用户可在主题功能列表里看到。
- **外部服务边界**：音乐播放器可在额外能力中保留（本地模式默认 / Meting 默认关闭且明确可选）；不得强制依赖第三方 API、不得要求 Colophon 服务器 / 数据库、不得保存 token 或凭据、不得因外部请求失败阻塞构建；GitHub 卡片构建期增强按地板 best-effort 处理。
- **明确排除（不进入平台、地板或额外能力；适配主题时删除对应页面、路由与依赖）**：
  - 归档筛选器（`?tag=` / `?category=` / 空态 / 清除）；
  - 分类（categories）作为平台内容字段（上游分类映射为标签或移除）；
  - 评论系统（Giscus / Waline / Artalk 等）；
  - 留言板；
  - 友链；
  - 动态 / 说说（若有原生类似功能，直接并入小笺，不保留独立 dynamic 集合或页面）；
  - 独立相册 / 画廊页面（注意：文章 / 作品正文内的多图与图片灯箱不属于此类，仍可保留）；
  - 赞助 / 打赏入口；
  - 番剧 / 游戏 / 书单 / 影视追踪；
  - 加密文章 / 密码阅读；
  - 主题私有内容文件（`cv.json`、`resume.tsx`、`configuration.toml` 等）作为用户日常维护入口（仅可作构建适配来源，真实内容必须落在 Colophon 标准内容目录）；
  - 强制第三方运行时服务 / 服务端 / 数据库；
  - 原生移动端 App / 桌面安装包 / 自动后台同步。

#### 3.2.2 已有与计划主题横向对比（共 11 套 + 模板）

> 下表中「新主题」的上游能力来自 2026-12-19 对原生主页、README 与仓库源码的初步盘点，**最终能力以各版改造验收后 `.site.json#capabilities.provides` 与主题功能清单为准**；标记含义：✅ 原生已有 / 已改造支持，◐ 部分具备或需适配 / 待核查，— 上游无此能力（改造需新增或明确不提供），⚙ 外部服务默认关闭 / 可选。搜索、分享、GitHub 卡片构建期增强已是地板要求；评论 / 留言 / 友链 / 动态 / 独立相册 / 赞助 / 追踪类已排除，不再作为主题亮点保留。

| 主题（版本 / 状态） | 原生主页 / 上游 | 上游基底与保留的原生亮点（含额外能力） | 主要改造重点 / 地板缺口与删除项 |
|---|---|---|---|
| **Fuwari**（已交付，`fuwari`，**保留的轻量经典款**） | Colophon 示例：<https://gakkilov3.github.io/colophon-fuwari/>；上游 <https://github.com/saicaca/fuwari> | Astro 5 + Svelte；原生搜索、目录、阅读时间、分页、Banner、主题色、KaTeX、Swup；已有示例站与固定主题卡链接；功能克制、设置项少 | 0.6.0 基线已完成旧地板；**0.6.1 前置补齐搜索共享化、分享 / 二维码、GitHub 卡片 best-effort 增强**；**不退役、不原地替换**，与 Firefly 并行作为轻量经典款 |
| **Astro Cactus**（已交付，`cactus`） | <https://gakkilov3.github.io/colophon-cactus/>；上游 Astro Cactus | Astro；搜索、分页、目录、阅读时间、KaTeX、主题色；手作极简气质 | 已完成旧地板；0.6.1 前置补齐搜索共享化、分享、GitHub 卡片增强；可作为轻量极简基线 |
| **Astro Sphere**（已交付，`sphere`） | <https://gakkilov3.github.io/colophon-sphere/>；上游 Astro Sphere | Astro；搜索、分页、阅读时间、KaTeX、作品详情、单色极简；无主题色 / Banner | 已完成旧地板；0.6.1 前置补齐搜索共享化、分享、GitHub 卡片增强；可作为冷静作品集基线 |
| **Firefly**（**0.6.1 已交付**，新 id `firefly`，**功能旗舰 / Pro Max**） | <https://gakkilov3.github.io/colophon-firefly/>；<https://github.com/CuteLeaf/Firefly>（MIT，基于 Fuwari，Colophon 适配基于 6.17 / Astro 7 / Node ≥22.23.4） | 适配后保留 `/projects/` 列表（搜索筛选）+ `/projects/<slug>/` 作品详情、字数统计 / 站点统计、阅读时间、TOC、Banner / 壁纸模式、主题色、明暗与阅读设置、正文图片展示 | **旗舰精简重构**：作品 schema 映射为 Colophon `cover/link/start/end/order 升序`，`/projects/` 列表输出本地化时段（无 status 伪筛选）；归档改为纯时间线；补 notes 热力图、about / 逐条译文、内容卡片、页脚署名、共享 Markdown，统一共享搜索 / 分享 / GitHub 卡片；**删除评论 / 留言板 / 友链 / 动态 / 独立相册页 / 赞助 / 番剧与外部追踪 / Live2D / 音乐播放器及对应依赖与第三方配置**；构建无上游在线请求；**与 Fuwari 并行，不替换 `fuwari`**；0.6.1 适配、复核与验收见 [acceptance-0.6.1](./docs/acceptance-0.6.1.md) |
| **Gyoza**（**0.6.2 已交付**，`gyoza`，轻盈手作风） | <https://gakkilov3.github.io/colophon-gyoza/>；<https://github.com/lxchapu/astro-gyoza>（MIT，Colophon 适配基于 Astro 5 + Tailwind 3 / pnpm / Node 22；上游原为 Astro 4.6 + React 18 + Framer Motion + Pagefind） | 适配后保留圆形头像首屏、渐变高亮、悬浮胶囊导航、文章卡片、年份描边归档、Gyoza iconfont 与 markdown 排版、三态明暗（浅色 / 跟随系统 / 深色）；阅读时间 / 字数为额外能力（`readingTime` 构建期估算，显示在文章卡片与文章详情，仅作为额外能力登记） | 完整地板与精简改造：固定 Colophon 内容模型； projects YAML 改为作品 Markdown + `/projects/<slug>/` 详情；补 `/notes/` 热力图、`/search/` 共享搜索、文章 / 作品分享、GitHub 卡片 best-effort、About / 逐条译文、双语外壳、内容卡片、页脚署名；归档纯时间线；删除 Waline 评论、友链、分类、赞助、随机壁纸及 React / Framer Motion / Jotai / Swup / Pagefind 依赖；移除 woff / ttf 回退字体与 Atkinson woff；checker root / `/demo/` / KaTeX 关闭 / 空小笺全 PASS；验收见 [acceptance-0.6.2](./docs/acceptance-0.6.2.md) |
| **Whono**（**0.6.3 已交付**，`whono`，中文极简双栏写作） | <https://gakkilov3.github.io/colophon-whono/>；<https://github.com/cxro/astro-whono>（MIT，Colophon 适配基于 Astro 5 + 原生 CSS / pnpm / Node 22；上游为 Astro 7 + Svelte admin） | 保留 上游双栏布局、衬线排印、手写感字体与奶油白 / 炭黑外观、点状导航、三态外观、沉浸阅读模式、注释 / 图表 / 图库样式、KaTeX；额外能力 `readingTime`（文章详情构建期估算）与 `readingMode`（详情页沉浸阅读，浮动退出 + Escape）；主题色 `themeColorHue` 默认 0；移除本地 Admin Console 与开发脚本，bits / memo → `/notes/`、essay → `/posts/` | 完整地板：固定 Colophon 内容模型、作品 Markdown 详情与本地化时段、纯归档、共享搜索（侧栏搜索框 + `/search/`）、文章 / 作品分享、GitHub 卡片增强、365 天小笺热力图、逐条译文 / About 译文 / 双语外壳、内容卡片、`Powered by Colophon`；checker root / `/demo/` / KaTeX 关闭 / 空小笺全 PASS；验收见 [acceptance-0.6.3](./docs/acceptance-0.6.3.md) |
| **Constructa**（**0.6.4 已交付**，`constructa`） | <https://mirahikari.github.io/astro-constructivist/>；<https://github.com/MiraHikari/astro-constructivist>（MIT，Astro，无 React 岛） | 构成主义 / 粗体海报风作品集；单文件 `cv.json`（profile / projects / 文案 / 导航 / SEO / 六套配色 + 深色）；项目 case files、作品图片 contact-sheet / 灯箱、Cmd+K 搜索、章节转场、可打印 | **改造量最高**：`cv.json` → Colophon `profile.json` / `projects/*.md` / 站点设置；Cmd+K 搜索接入共享地板契约；补文章系统、标签 / 纯归档 / 小笺热力图 / about 译文 / 逐条译文 / 多语言壳 / 内容卡片 / 页脚 / 共享 Markdown、分享与 GitHub 卡片增强；保留构成主义视觉与动效但控制器需接 `.site.json` options；不保留独立相册页；0.6.4 已交付：验收见 [acceptance-0.6.4](./docs/acceptance-0.6.4.md) |
| **Starfolio**（**0.6.5 已交付**，`starfolio`） | <https://astro-portfolio-template.stackrater.io>；<https://github.com/webrating/starfolio>（MIT，Astro 6 + React + Tailwind 4 + shadcn/ui + MDX） | 现代开发者作品集 / 简历型；单文件 `resume.tsx`（bio / 工作经历 / 项目 / 技能 / 黑客松 / 社交）；明暗主题、SEO / OG / sitemap / robots、React 交互岛 | 把 `resume.tsx` 数据拆为 Colophon `profile` + `projects` Markdown；补文章 / 标签 / 纯归档 / 作品详情正文 / 小笺 / about 译文 / 逐条译文 / 多语言壳 / 内容卡片 / 页脚 / 共享 Markdown；新增共享搜索、分享、GitHub 卡片增强；评估保留 shadcn 交互岛的体积与无障碍 |
| **Misthaven**（**0.6.6 已交付**，`misthaven`） | <https://misthaven.cnbarrier.com>；<https://github.com/CnBarrier404/astro-theme-misthaven>（MIT） | 安静极简博客；原生文章专栏、目录、阅读时间、搜索、分类 / 标签、年份归档、RSS / sitemap / 分享图、明暗 / 跟随系统、键盘焦点 / 触控 / reduced-motion | 分类映射为标签（不新增分类模型）；归档纯化；**删除 Artalk 评论及依赖**；搜索接入共享地板；新增分享、GitHub 卡片增强、作品列表 / 作品详情 Markdown、小笺热力图、about 译文、逐条译文、多语言壳、内容卡片、页脚、共享 Markdown 与 checker |
| **Zaggonaut**（**0.6.7 已交付**，`zaggonaut`） | <https://zaggonaut.dev>；<https://github.com/RATIU5/zaggonaut>（MIT，Astro 7） | 复古黑白 / 高对比个人站；原生文章 `content/blogs` + 作品 `content/projects` Markdown、明暗 / 自定义色、响应式、可访问性、SEO、100 Lighthouse；`content/configuration.toml` 配置 | 把 `configuration.toml` 配置迁到 `site.json` / `.site.json` 并保留 Colophon 站点设置；补标签 / 纯归档 / 小笺热力图 / about 译文 / 逐条译文 / 多语言壳 / 内容卡片 / 页脚 / 共享 Markdown / KaTeX 与 checker；新增共享搜索、分享、GitHub 卡片增强；统一作品 frontmatter 映射与详情布局 |
| **Multiterm**（**0.6.8 已交付**，`multiterm`） | <https://multiterm.stelclementine.com>；<https://github.com/stelcodes/multiterm-astro>（MIT，单文件 `src/site.config.ts`） | 终端极客气质的程序员博客；59 套 Shiki 配色 + 明暗 / 自动、Admonitions、自动侧栏 TOC、KaTeX、MDX、阅读时间、RSS / sitemap、代码风格排版 | **删除 Giscus 评论及依赖**；新增作品列表 / 作品详情 Markdown、小笺热力图、about 译文、逐条译文、标签 / 纯归档、多语言壳、内容卡片、页脚、共享 Markdown / checker；新增共享搜索、分享、GitHub 卡片增强；`site.config.ts` 主题配色 / 选项映射 `.site.json`；单篇文章站升级为完整个人站 |
| **Template**（开发模板，不进入 `themes.json`） | 独立仓 `GakkiLov3/colophon-theme-template` | 最小可运行地板样例 | 每次共享 kit / 新主题模式变化同步更新；0.6.1 前置纳入共享搜索、分享、GitHub 卡片增强与 checker 新地板，保持与 `themes/template` 一致并通过 `check:theme template` |

#### 3.2.3 能力横向矩阵（初步盘点，最终以验收后能力清单为准）

> 搜索、分享 / 二维码 / 复制链接、GitHub 卡片构建期增强（best-effort）是主题地板，下表中「待接共享 / 需补（地板）」表示上游原生实现或缺口需按 0.6.1 共享地板统一改造；评论、留言、友链、动态、独立相册、赞助、追番 / 影视追踪已明确排除，不再列入矩阵。字数统计 / 站点统计仍为额外能力。 Whono 另声明 `readingMode`（详情页沉浸阅读：浮动退出按钮 + Escape），`readingTime` 仅在文章详情显示，不进入卡片列表。

| 主题 | 搜索（地板） | 分享 / 二维码（地板） | 目录 | 阅读时间 | 字数 / 站点统计 | 音乐播放器 | 作品展示 | 正文/作品图片灯箱 | 动效 / 转场 | 多语言 UI 壳 |
|---|---|---|---|---|---|---|---|---|---|---|
| Fuwari | ✅ 共享搜索 | ✅ 共享分享 / 二维码 | ✅ | ✅ | — | — | ✅ 详情 | — | ✅ Swup | ✅ zh_CN/zh_TW/en/ko |
| Cactus | ✅ 共享搜索 | ✅ 共享分享 / 二维码 | ✅ | ✅ | — | — | ✅ 详情 | — | ◐ | ✅ zh_CN/en |
| Sphere | ✅ 共享搜索 | ✅ 共享分享 / 二维码 | — | ✅ | — | — | ✅ 详情 | — | ◐ | ✅ zh_CN/en |
| Firefly | ✅ 共享搜索 | ✅ 共享分享 / 二维码 | ✅ | ✅ | ✅ 字数 / 站点统计 | — 已移除 | ✅ 详情 + 列表搜索筛选 | ✅ | ◐ 主题动效 | ✅ zh_CN/en |
| Gyoza | ✅ 共享搜索页 `/search/` | ✅ 共享分享 / 二维码 | — | ✅ 构建期估算 | — | — | ✅ 列表 + Markdown 详情 | — | ◐ CSS 动效（reduced-motion） | ✅ zh_CN/en |
| Whono | ✅ 侧栏搜索框 + `/search/` | ✅ 共享分享 / 二维码 | — | ✅ 构建期估算 | — | — | ✅ 列表 + Markdown 详情 | — | ✅ CSS / 少量原生脚本（含沉浸阅读） | ✅ zh_CN/en |
| Constructa | ✅ 顶栏搜索框 + `/search/` + ⌘/Ctrl+K | ✅ 共享分享 / 二维码 | — | — | — | — | ✅ 列表 + case file 详情 | —（正文图片样式保留，无独立相册） | ✅ CSS 动效（reduced-motion） | ✅ zh_CN/en |
| Starfolio | ✅ 顶栏搜索框 + `/search/` + ⌘/Ctrl+K | ✅ 共享分享 / 二维码 | — | — | — | — | ✅ 列表 + Markdown 详情 | — | ◐ CSS 过渡（reduced-motion） | ✅ zh_CN/en |
| Misthaven | ✅ 顶栏搜索框 + `/search/` | ✅ 共享分享 / 二维码 | — | — | — | — | ✅ 列表 + Markdown 详情 | — | ◐ CSS 过渡（reduced-motion） | ✅ zh_CN/en |
| Zaggonaut | ✅ 顶栏搜索框 + `/search/` + ⌘/Ctrl+K | ✅ 共享分享 / 二维码 | — | — | — | — | ✅ 列表 + Markdown 详情 | — | ◐ CSS 过渡（reduced-motion） | ✅ zh_CN/en |
| Multiterm | ✅ 顶栏搜索框 + `/search/` + ⌘/Ctrl+K | ✅ 共享分享 / 二维码 | — | — | — | — | ✅ 列表 + Markdown 详情 | — | ◐ CSS 过渡（reduced-motion） | ✅ zh_CN/en |

> 字数统计 / 站点统计明确不是地板；Firefly 原生支持，后续主题若支持则在 `.site.json#capabilities.provides` 与主题能力目录登记并显示在 Landing / App 主题功能列表中。

#### 3.2.4 逐版计划与验收模板

**0.6.1 公共前置（新增地板先行，所有主题共用）**：

1. 在 `_shared` 实现共享地板能力：**站内搜索**（共享接口 / 可复用客户端搜索与多语言 / base 链接处理，搜索文章 + 作品，排除小笺 / 草稿 / 重复译文）、**分享组件**（复制当前语言 canonical URL + 本地二维码 + 可选原生分享，复制反馈与无障碍）、**GitHub 卡片 best-effort 构建增强**（缓存、超时 / 失败 / 限流保留旧缓存或降级，绝不阻塞构建，不要求 token）。
2. 同步到 `themes/template` 与现有 `fuwari` / `cactus` / `sphere`，更新 checker fixtures 与断言（搜索键盘 / 结果 / 小笺隔离 / 多语言回退；分享 URL / 本地二维码 / 复制反馈 / 无障碍；GitHub 卡片渲染 / 降级 / 本地化，不断言联网成功）。
3. 更新 `THEMES.md`、`AGENTS.md §8`、独立模板仓与四站示例站共享层，完成生产回归后，Firefly 及后续新主题都按此新地板验收；不把未升级共享地板的主题作为参考实现。

| 版本 | 主题 / 目标 | 关键交付与专项风险 |
|---|---|---|
| **0.6.1** | **前置：共享地板升级** + Firefly（`firefly`，旗舰） | 先完成上述公共前置并让现有主题 / 模板 / checker 通过；再完成 Firefly 精简改造与新地板验收；新增 `colophon-firefly` 示例站与双语内容；作品 schema 映射、纯归档、删除排除模块与依赖（评论 / 留言 / 友链 / 动态→小笺 / 独立相册 / 赞助 / 追番追踪 / Live2D 等）、音乐播放器 / Meting 与上游配置已移除、构建时长与依赖体积实测；Firefly 与 Fuwari 并行：Fuwari 保留为轻量经典款（已定案），`colophon-firefly` 与 `colophon-fuwari` 示例站并存 |
| **0.6.2** | Gyoza（`gyoza`，已交付） | 可爱手作风；升级到 Astro 5 + Tailwind 3；projects YAML → Markdown 详情；删除 Waline 评论、友链、分类及 React / Framer Motion / Swup / Pagefind 依赖；接入共享搜索 / 分享 / GitHub 卡片增强；完整地板与检查；新增 `colophon-gyoza` 示例站；证据：[acceptance-0.6.2](./docs/acceptance-0.6.2.md) |
| **0.6.3** | Whono（`whono`，已交付） | 中文极简双栏；essay/bits/memo → posts/notes；补作品详情、共享搜索 / 分享 / GitHub 卡片增强与多语言；保留衬线排印 / 侧栏圆点导航 / 阅读模式 / 字体子集；移除本地 Admin Console、Svelte / CodeMirror / S3 依赖与开发脚本；新增 `colophon-whono` 示例站；证据：[acceptance-0.6.3](./docs/acceptance-0.6.3.md) |
| **0.6.4** | Constructa（`constructa`，已交付） | 构成主义作品集；`cv.json` → profile / projects 内容文件；补文章 / 小笺 / 标签 / 归档 / 共享搜索页 + ⌘K / 分享 / GitHub 卡片 / 双语；保留正文图片样式但不做独立相册；新增 `colophon-constructa` 示例站；证据：[acceptance-0.6.4](./docs/acceptance-0.6.4.md) |
| **0.6.5** | Starfolio（`starfolio`，已交付） | 现代开发者作品集；`resume.tsx` → profile / projects 内容文件；共享搜索 / 分享 / GitHub 卡片 / 小笺 / 双语 / 内容卡片 / `Powered by Colophon`；复用共享层 + 原生 CSS，不引入 React / Tailwind；新增 `colophon-starfolio` 示例站；证据：[acceptance-0.6.5](./docs/acceptance-0.6.5.md) |
| **0.6.6** | Misthaven（`misthaven`，已交付） | 安静极简博客；分类→标签、纯归档、删除评论；补作品详情 / 小笺 / 共享搜索 / 分享 / GitHub 卡片 / 双语；新增 `colophon-misthaven` 示例站；证据：[acceptance-0.6.6](./docs/acceptance-0.6.6.md) |
| **0.6.7** | Zaggonaut（`zaggonaut`，已交付） | 复古高对比个人站；`configuration.toml` → 站点设置；原生 blogs/projects 接 Colophon 内容；共享搜索 / 分享 / GitHub 卡片 / 小笺 / 双语 / 内容卡片 / `Powered by Colophon`；新增 `colophon-zaggonaut` 示例站；证据：[acceptance-0.6.7](./docs/acceptance-0.6.7.md) |
| **0.6.8** | Multiterm（`multiterm`，已交付） | 终端等宽风格个人站；上游配置 → Colophon 站点设置；共享搜索 / 分享 / GitHub 卡片 / 小笺 / 双语 / 内容卡片 / `Powered by Colophon`；新增 `colophon-multiterm` 示例站；证据：[acceptance-0.6.8](./docs/acceptance-0.6.8.md) |
| **0.6.9** | 主题能力清单与公开前打磨（已交付） | 见 §3.2.5；不新增主题；证据：[acceptance-0.6.9](./docs/acceptance-0.6.9.md) |
| **0.6.10** | 人工审核主题修订（已交付） | 见 §3.2.6；不新增主题；证据：[acceptance-0.6.10](./docs/acceptance-0.6.10.md) |

**每个主题版本（0.6.1–0.6.8）统一定义为 done 的条件**：

1. **主题改造**：从 `themes/template` 的共享层与结构出发；完成 §3.2.1 B 全部地板（含 0.6.1 新增的共享搜索、分享、GitHub 卡片 best-effort 增强）；上游额外能力按 §3.2.2 取舍，已明确排除的模块直接删除页面 / 路由 / 依赖；`.site.json`（`id/name/build/languages/capabilities/options/routes/demo`）合法且设置项可在工作台使用；不修改 Core 内容模型（如确需新平台能力，先回到 PLAN 单独评估）。
2. **静态与构建检查**：`pnpm sync:kit:check`（所有主题共享层一致）与 `pnpm check:theme <id>`（根路径 `/`、子路径 `/demo/`、KaTeX 关闭、空小笺）PASS；`themes/template` 同步并 `check:theme template` PASS；严格 unused / typecheck / tests / build 回归；copy-lint 0 FAIL（既有 WARN 记录）；layout 无新增非豁免偏差。
3. **示例站**：新建或更新独立示例站 `colophon-<id>`，使用与其他示例站一致的林小满双语内容（17 文章 + 译文、5 作品 + 译文、35 小笺、about 双语），通过检查并线上确认 `/`、`/en/`、`/archive/`、`/projects/`、作品详情、`/notes/`、`/about/`、`/rss.xml`、`/sitemap-index.xml`、`/404`、搜索、分享与页脚 `Powered by Colophon`；更新 `themes.json#demo`、主题 `.site.json#demo`、Landing 主题卡固定链接（指向该主题示例站）、首页 / 工作台双缩略图（1440×900 明暗）与工作台 Theme 页展示。
4. **真实生产双渠道（AGENTS §5.1）**：主题页面 / 交互 / 明暗 / 响应式 / 可访问性 / 搜索 / 分享 / GitHub 卡片在真实生产浏览器（ego-browser / CUA Driver）验证；主题列表 / 切换 / 更新主题文件与示例站结果通过生产 MCP 做只读 / 受控回归；纯主题呈现按 §5.1 记录单渠道语义例外并做替代验证；历史回退等未开放 MCP 能力注明浏览器渠道。
5. **独立对抗式复审**：使用只读 subagent 对抗式复审（检查实现、文档、验收证据与生产产物），关闭全部 High / Medium 与功能性 Low，残余须明确解释并写入验收文档。
6. **发布同步**：更新版本元数据（`APP_VERSION` / MCP 版本 / changelog / README / PLAN / AGENTS / `docs/acceptance-0.6.x.md` / `docs/README.md`）；最终提交推送后按 AGENTS §5 创建或更新对应 tag 与 GitHub Release（中英文摘要 + 验收链接 + 已知边界），核对 `gh release view` 与 `git ls-remote --tags`。

#### 3.2.5 v0.6.9 —— 主题能力清单展示与公开前打磨

- **主题能力目录单一来源**：在 `colophon-themes` 定义统一的能力目录（能力 key、中文 / 英文名称、说明、是否地板 / 额外；主题 `.site.json#capabilities.provides` 只能引用已登记 key，checker 校验；不把额外能力误标为地板；已排除项不进入目录）。
- **主题定位标签**：在主题功能列表 / Landing / App Theme 页清晰标注定位（轻量经典 / 功能旗舰 / 极简 / 作品集等），突出 Fuwari「轻量经典」与 Firefly「功能旗舰」的并行选择，不按功能数量作为唯一排序。
- **主题功能列表 / 对比**：Core 暴露主题能力元数据（来自 `.site.json` / 主题清单）；Landing Page 主题卡显示定位与明暗缩略图，额外功能通过独立按钮打开浮窗对比表查看（0.6.10 调整，原可展开清单见 acceptance-0.6.9）；Colophon App Page（工作台 Theme / Setup 主题选择）展示每套主题的地板能力 + 额外能力（如字数统计、音乐、正文图片灯箱等；已排除的评论 / 留言 / 友链 / 动态 / 独立相册 / 赞助 / 追踪不展示），并提示「主题决定外观与附加功能，内容与链接换主题不丢」；提供中英双语文案与无障碍键盘操作。
- **用户参考文档**：README / README.zh / `docs/` 增加「主题能力总表」与「地板 vs 额外能力」说明，供用户选主题；`colophon-themes/THEMES.md` 与模板保持同步。
- **公开前基础打磨**：错误文案全量中文化检查、新手引导（首次建站 / 写作 / 发布 / 安装 PWA）、本地优先草稿增强、升级路径（旧站“更新主题文件”说明与失败恢复）、文档与无障碍 / 本地化巡检；不新增服务器、数据库或平台业务。
- **退出条件**：能力目录与 checker 同步；Landing / App 主题功能列表在真实生产浏览器与 MCP 回归通过；0.6.x 全部主题矩阵无虚假声明；`docs/acceptance-0.6.9.md`、版本 / changelog / Release 完成；对抗式复审 PASS 后进入 1.0 公开准备。

#### 3.2.6 v0.6.10 —— 人工审核主题修订（已交付）

- **来源**：0.6.9 上线后，用户逐主题人工审核指出 Landing 功能清单冗余 / 展开空白、Firefly 关于与作品正文文字颜色及页脚计数无间距、Whono 邮件图标方框、Constructa 缺少开屏动画且页脚「构成」含义不明、Starfolio 与上游原站完全不像、Misthaven 按钮与分割线留白、Zaggonaut 页脚「ZAG 2026」、Multiterm 顶部搜索框排版错乱；并要求举一反三、主动审计同类问题。
- **Landing**：主题卡只保留缩略图、名称与定位；功能区移入独立按钮打开的浮窗对比表，**不列地板能力**，只对比 6 项额外能力；横向 11 套主题列（固定表头含截图 + 名称 + 定位）、纵向 6 行（首列固定），支持横纵滚动、Escape / 遮罩 / 关闭按钮、焦点陷阱与归还、语言切换、明暗与 390px 移动端；移除旧 `<details>` 功能清单，1B 空白问题随之消失。
- **主题修订**：Starfolio 放弃此前的 Constructa 脚手架外观，按 `webrating/starfolio` 原站重建布局、字体、配色、项目卡、联系卡与 Dock；Constructa 用原生 JS / CSS / WAAPI 复刻上游六色板 `SiteLoader`（可跳过、减少动效 / 打印 / 恢复 / 7s fail-open、无 JS 直接展示正文）；Constructa / Starfolio / Misthaven / Zaggonaut / Multiterm 移除页脚巨型装饰字；Firefly 显式映射 light / dark `--tw-prose-*` token 并给内容计数加 flex gap 与分隔点；Whono 社交图标去除方框；Misthaven hero 增加底部内边距；Multiterm 补回缺失 `}` 并清理 Misthaven CSS 注释语法告警。
- **主动审计**：11 套主题 × 1440 / 1024 / 768 / 390 检查横向溢出、搜索图标 / 屏幕阅读器文本、页脚巨型字、内容计数 flex 间距、社交图标边框与明暗自适应；检查全部主题 CSS 花括号 / 注释平衡；星站与受影响页面应用真实浏览器验证。
- **门禁与交付**：`pnpm sync:kit:check`（29 files × 11 + template）、`pnpm check:theme all`（12 PASS）、Starfolio / Constructa `astro check` 0 errors、Web build / copy-lint 0 FAIL / 0 WARN、layout check exit 0 / no findings（残留清理后）、Core / MCP / Web 测试与 strict unused、MCP standalone 版本 0.6.10 与 16 工具、7 个受影响示例站 Actions + 真实生产浏览器验证、独立只读 subagent 对抗式复审闭环、tag `v0.6.10` 与 GitHub Release 同步；证据：[acceptance-0.6.10](./docs/acceptance-0.6.10.md)。

#### 3.2.7 v0.6.10 后续残留清理（已完成，维护提交）

- **范围**：不改版本号与已发布 tag，清理 0.6.10 记录在案且可修复的非阻塞项：工作台 `prefers-reduced-motion` 覆盖伪元素；Landing `copy-lint` 9 WARN → 0 FAIL / 0 WARN；Landing `layout/check.mjs` 29 `edge-left` + 3 WARN → exit 0 / no findings（版式对齐 12 栏线、自定义区块声明 `data-family` / `data-own`、waivers 清空为 `[]`）；同步 `.taste-skill/copy.md` 与当前文档口径。
- **生产验证**：Web 重建部署（预览 `https://7b4dfdf4.colophonapp.pages.dev` → 生产 `https://colophonapp.pages.dev`），ego-browser 在 1440/1024/768/390 中英文与明暗下确认无横向溢出、hero 900px、对比浮窗 12×6 可用；记录于 [acceptance-0.6.10-residuals](./docs/acceptance-0.6.10-residuals.md)。
- **保留的真实环境边界**：Edge / Firefox / Windows 无本机实机、Safari 原生添加程序坞与认证后原生安装对话框未自动化（非代码缺陷，历史记录见 acceptance-0.6.0）。

#### 3.2.8 v0.6.10 后续 Theme 页 UX 修订（已完成，维护提交）

- **范围**：不改版本号与已发布 tag。Theme 页从“点击即切换 + 全部主题网格”改为「当前主题摘要卡 → 设置卡始终紧随 → 待保存条」；「更换主题」打开可搜索 / 按额外能力筛选的紧凑选择器，点选只设置待保存候选、不部署；仅「保存并切换主题」触发一次 `switchTheme` 并显示约 90–120 秒部署提示；待保存时锁定设置，设置 dirty 时禁止更换；待保存离开守卫只提供「继续纠结 / 放弃选择并离开」，切换进行中锁定为仅「留在此页」；modal 栈避免双浮层焦点冲突；对比浮窗标记当前 / 已选择。
- **生产验收发现并修复**：`core/src/themes.ts` 主题文件读取改为每批 50 文本 GraphQL + 二进制 REST 回退；`core/src/publish.ts` 文本内联 tree content + 仅二进制串行 blob，避免 GitHub secondary rate limit；`colophon-themes` 提交 `2aa8b19` 为 Fuwari / Sphere / Cactus 补齐 `scripts/colophon-base.mjs`，避免切换 / 更新时删除构建脚本。
- **门禁与交付**：Core 293 / Web 110 / MCP 70 tests、三包 typecheck 与 strict unused、Web build + SW 检查、Landing copy-lint 0 FAIL / 0 WARN、layout exit 0 / no findings；独立只读 subagent 对抗式复审闭环；真实生产浏览器（选择不部署 → 双 modal → 锁定守卫 → Firefly → Fuwari → 更新主题文件恢复脚本）与生产 MCP 全量 12 站只读回归；证据：[acceptance-0.6.10-residuals](./docs/acceptance-0.6.10-residuals.md) §7。


### 3.3 v0.7.0 —— 全局新手教程（工作台内到发布按钮，已交付 2026-12-20）

- **定位**：平台级 UX，不改 `core/` / MCP 业务逻辑 / 主题 / `.site.json` / 服务端；不加数据库、外部服务或 GitHub 写入口。目标用户为已有站点、第一次进入工作台的人。
- **入口**：顶栏「帮助 / Help」（更新日志与反馈之后）与 Overview 引导卡「开始新手教程」按钮；点击直接开始，不在登录 / 首次进入自动弹全屏；完成后可重开。
- **覆盖流程（6 步）**：概览欢迎 → 侧栏「文章」→「写新文章」→ 编辑区说明 → 「保存到待发布」（action，生成真实 pending 草稿并回到文章页）→ 有待发布栏时的「发布」按钮（terminal，先结束教程再放行真实发布）。不自动发布、不自动创建 / 修改 / 删除内容；跳过不清理待发布草稿。
- **交互与安全**：仅 `phase==="ready"` 且 `tabLock.status==="active"` 可启动；`busy` / `conflict` / `remoteUpdate` 时禁用并说明原因；表单 dirty 走现有未保存守卫；全局遮罩挂 `App` 根部跨路由不卸载，四块 blocker 挖空目标、2px 强调色描边 + 轻发光、装饰指针 + 点击涟漪（reduced-motion 静止）；提示卡自动避让 / 重算位置、目标缺失 1.5–2s fallback；无待发布内容时最后一步给居中兜底并可回到保存步骤；系统弹窗出现时暂停或退出，绝不留卡死遮罩；教程不发起自己的网络请求。
- **无障碍**：提示卡 `role="dialog"` `aria-modal="true"`、标题 / 描述关联、步骤切换 `aria-live="polite"`；Esc 退出 / 焦点归还触发按钮；允许键盘通过上一步 / 下一步完成流程，编辑步骤提供进入输入区的焦点路径；支持中英 / 明暗 / reduced-motion；1440 / 1024 / 768 完整可用，390 不横向溢出。
- **持久化**：`localStorage["colophon.tour.v1.<owner>/<repo>"]` 记录 completed / skipped；存储异常吞掉；刷新不自动续播；清残留遮罩。
- **代码落点**：新增 `web/src/lib/tour.ts`（纯状态机 / 步骤 / 定位函数）、`web/src/components/TourOverlay.tsx`、`web/src/components/HelpButton.tsx`；修改 `App.tsx` / `Layout.tsx` / `Overview.tsx` / `Posts.tsx` / `PostEditor.tsx` / `i18n.ts` / `styles.css` / `web/AGENTS.md`；新增 `web/test/tour.test.ts`。
- **退出条件**：状态机 / 定位 / 存储单测；`pnpm verify` / Web build / landing copy-lint & layout check（无回归）；真实生产浏览器完整走通帮助 → 概览 → 文章 → 写新文章 → 编辑 → 保存 → 高亮发布按钮（不自动发布、清理测试草稿），覆盖 1440 / 1024 / 768 × 中英 / 明暗 / 键盘 / 焦点 / Esc / reduced-motion / dirty guard / 离线 / 锁屏 / 冲突 / 更新弹窗 / 刷新 / 切站 / 登出 / 语言切换；MCP 只读回归（版本、16 工具、站点读取）并按 §5.1 记录「纯浏览器呈现」单渠道例外；独立只读 subagent 对抗式复审 PASS；`docs/acceptance-0.7.0.md`、版本 / changelog / PLAN / README / docs / tag / Release 同步。
- **0.7.x 后续候选（不在本版）**：发布后继续引导（构建进度 / 打开站点 / PWA）、登录与 Setup 建站教程、Theme / Site / MCP / History 分页面 mini-tour、首次访问轻提示；高亮轮廓按目标真实圆角 / 胶囊形状匹配待后续讨论。
- **交付记录（2026-12-20）**：代码提交 `8b25913`，App CI run `50525957008` success，Cloudflare Pages 生产部署 `2aad4c25`；真实生产浏览器全流程与边界、MCP 只读回归（0.7.0 / 16 工具 / `get_site` / `validate`）、三轮独立只读对抗式复审（最终 PASS，Low 全部收尾）与一次测试点击真实发布后的回退清理记录见 [acceptance-0.7.0](./docs/acceptance-0.7.0.md)；`v0.7.0` tag / GitHub Release 同步。

### 3.3.1 v0.7.1 —— 主题上游 MIT 声明随站点仓库保留（已交付 2026-12-20）

- **问题**：MIT 要求上游版权声明与许可全文随代码副本保留；主题代码会从 `colophon-themes` 复制进每个用户站点仓库，但 `isThemeRootDoc` 过滤了主题根 `README` / `LICENSE` / `LICENSE.upstream`，用户站点仓库只留下骨架 `LICENSE`（Colophon contributors），不包含上游主题声明。
- **主题仓（colophon-themes）**：所有非模板主题统一 `LICENSE`（`Copyright (c) 2026 Colophon contributors` + MIT 全文）与 `LICENSE.upstream`（首行 `Upstream theme: https://github.com/<owner>/<repo>` + 上游版权行 + MIT 全文）；Fuwari / Firefly / Astro Cactus / Astro Sphere 补齐 `LICENSE.upstream`，Whono 补上游 URL；`check-theme.mjs` 对所有非模板主题校验两份许可与完整 MIT 文本（替换原硬编码 6 主题存在性检查）；README / README.zh-CN / CONTRIBUTING / THEMES 同步许可规则。
- **Core（Colophon）**：新增 `renderThemeNotices` / `themeNoticesChange` 与 `THIRD_PARTY_NOTICES_PATH = "THIRD_PARTY_NOTICES.md"`；`createSite` 与 `applyThemeWithResult` 从主题 `LICENSE` + `LICENSE.upstream` 生成 / 更新用户仓库根 `THIRD_PARTY_NOTICES.md`（含主题名、id、Colophon 适配许可与上游声明全文），换主题时替换为新主题声明，目标主题无 `LICENSE.upstream` 时删除旧声明；`keepPath` 保护该路径并保留根 README / LICENSE 不被覆盖；生成站点 `AGENTS.md` 将该文件列为受管。新增 `core/test/theme-licenses.test.ts` 覆盖渲染、建站、换主题替换 / 删除与根文档保护。
- **文档与发布**：主仓 README / README.zh / docs/THEME_CONTRACT / PLAN / docs/README / changelog 更新；`web/src/lib/feedback.ts`、`mcp/package.json`、`mcp/src/config.ts`、MCP 测试与产物同步 `0.7.1`；colophon-themes 推送后验证生产新建 / 换主题 / 更新主题文件渠道；docs/acceptance-0.7.1.md、tag / Release 同步。

### 3.3.2 v0.7.2 —— Apple HIG 设计审查与全流程导览 UX 大优化（已交付 2026-12-20）

> **状态（2026-12-20）**：**已交付**；苹果 HIG 导向的公开前 UX 大优化版本，A 必修 / B 体验收口 / C 达标项进阶（含替换 0.7.0 六步教程的 4 章 17 步只看不写全流程导览）/ D 验收与文档全部纳入。交付证据、真实生产浏览器 / MCP 回归与独立对抗式复审见 [acceptance-0.7.2](./docs/acceptance-0.7.2.md)。范围只改 `web/` 的 HTML / CSS / TSX、测试与文档；不改 `core/`、`mcp/`、`colophon-themes`、模板仓或服务端，不改主题契约与桌面优先边界（`useApp` 仅移除仅供旧教程使用的 `POST_SAVED_EVENT` 派发）。

**A. 必修（第一批）**

- **对比度**：Landing 浅色 `--muted` 由 `#626c63` 调为 `#565f57`（与 Atelier 对齐；`--bg-soft #eae3d5` 上 5.19:1、`--bg` 上 5.77:1、`--panel` 上 6.25:1）；能力对比表 `.caps-no`（`web/index.html:297`）去掉 `opacity: .55`，`—` 用满强度 `--muted`（浅 5.77:1 / 深 7.79:1），保留 `.sr-only`；扫描两份 CSS 中 `--muted` 在 `--bg-soft` / 半透明表面上的其它用法。新增 `web/test/design-tokens.test.ts`（沿用 `node --test test/*.test.ts`，不加依赖）：解析三份样式中的明暗 token，断言正文主配对 ≥ 7:1、次要文字在每个声明表面 ≥ 4.5:1（muted 目标 ≥ 5:1）、非文字 / focus ≥ 3:1，并静态断言 `.caps-no` 无 <1 opacity。
- **模态焦点**：`ConfirmDialog`（`web/src/components/ConfirmDialog.tsx:46`）在危险操作时把 `data-autofocus` 移到取消按钮，确认按钮改用 `.btn-danger-solid`（`styles.css:1466`）；冲突弹窗（`Layout.tsx:597-609`）默认聚焦“稍后处理”而非“使用远端版本”；全量审计 `data-autofocus` 与首个可聚焦控件，破坏性动作永不自动聚焦，Esc 取消、关闭归还焦点；补焦点策略回归（优先抽纯函数 / 配置写单测，至少加静态源码断言）。
- **字号下限与热力图**：建立 type token——元信息 / 图例 / 月份与星期标签 / caption 下限 12px，功能标签 13px，App 正文 16px、Landing 正文 17px。`atelier.css`：热力图单元由 9–10px 提到 12px（≤1100px 降 11px，沿用 `.activity-scroll` 横向滚动）；月份 / 星期 / 图例 / 总计 / tooltip / 说明全部 12px；格子保留 `role="gridcell"`、方向键与 tooltip。按“数据标记”处理命中区，不做 20–24px 大热区（53 列 × 365 天在 1440 主栏下需要约 1060px，会强制横向滚动；若后续需要大命中区另立近 6 个月 / 横向滚动改版）。Landing `.lh-caption` / `.lh-flowbar` 由 10.5px 提到 12px、`.lh-chip` 文字 ≥ 12px，复核 1440 hero 仍 ≤ 900px；App 11–11.5px 界面小字统一上调（`.eyebrow`、`.site-picker__link`、`.updates-eyebrow`、`.update-version`、`.feedback-counter`、`.tour-step-label`、`.activity-total`、`.note-day__label`、`.site-menu__url` 等）。
- **登录 / Setup 壳层**：新增统一 Auth 顶栏（左侧品牌链接回 `/`，右侧沿用更新日志 / 外观 / 语言）；`Login` / `Setup` 外层改为 `<main id="main-content">`（`tabIndex={-1}`）并在 `App.tsx` 的 boot / login / setup 分支统一套壳；清理登录卡 `.auth-card--split` 的 `gap: 36px` 视觉空隙；不改变登录与建站逻辑。

**B. 体验收口（第二批）**

- **外观控件**：App 顶栏单图标三态循环改为显式三选控件（跟随系统 / 浅色 / 深色，显示选中态，`aria-checked` / `aria-pressed`），沿用 `colophon.mode` 与 `watchSystem`；可并入顶栏账号 / 更多菜单，但展开后必须一眼看到当前状态与三个选项。Landing 保持两态快速预览并写同一 `colophon.mode`。`web/AGENTS.md` 记录偏差：按仓库规定保留外观开关，默认跟随系统，控件显式化（HIG 建议不提供应用专属外观设置）。
- **Setup 首屏**：`Setup.tsx` 主题区改为已选主题摘要卡（缩略图 + 名称 + 定位 + 当前能力摘要）+ “更换主题”展开层；11 张主题卡网格、已选能力清单与保留说明收进展开层；创建按钮移到摘要卡之后、完整网格之前，“连接已有站点”保持次要位置；保持 `app.themes[0]?.id ?? DEFAULT_THEME` 默认逻辑；1440×900 与 390×844 首次加载不滚动即可看到地址模式、主题摘要与创建按钮。
- **Landing Agent 文案**：`web/index.html:719-722` 的 `h3` 由 `get_site` / `upsert_post` 等工具名改为中英动作短语（读取站点、暂存改动、预览并校验、确认发布），工具名降为次要等宽补充；同步 `.taste-skill/copy.md`，`copy-lint` 0 FAIL / 0 WARN。
- **Landing 390 布局**：`@media (max-width: 620px)` 收紧 `.screen` 上下 padding 与 split 区块间距，消除 `#editor` 尾部约 296px 连续空白带；hero 保留 390×844 首屏的标题 / 导语 / 双 CTA / 数据行 / 预览开头，不强行压进 844；在 1440×900 之外追加 390×844 的 `layout/check` 运行，`empty-band` 清零，`hero-fold` 若确认误报按既有规则写入 `web/.taste-skill/waivers.json`（附理由，≤5 条）并更新 `web/AGENTS.md` 命令。
- **rem 字号体系**：`html { font-size: 100% }`（16px 基准）；`index.html` / `styles.css` / `atelier.css` 的 `font-size` 与 `font` 简写字号改为 rem 或引用 type token，展示标题用 `clamp(rem, vw, rem)`，行高无单位，border / radius / 间距不强制转换；新增字号下限测试扫描 CSS 字号声明，断言 ≥ 0.75rem（仅装饰元素带理由例外）；200% 页面缩放与 150% 文字设置下无裁切 / 横向溢出。
- **视觉与交互反馈**：删除 `#more` 功能卡的装饰性 `01–06` 编号（保留 steps / agent-flow / flowbar 的真实序列编号）；移除静态容器 hover 抬升（`.card:hover`、`figure.browser:hover`，`styles.css` 与 `atelier.css` 两处），可点击卡片保留反馈；给 `.icon-btn`、`.modal-close`、`.tour-close`、`.updates-trigger`、`.feedback-trigger`、`.help-trigger`、`.site-picker__toggle` 补 `:active` 按压态；保持 `prefers-reduced-motion` 覆盖新增过渡。
- **顶栏收敛**：常驻品牌 / 站点选择器 / 帮助 / 账号菜单；更新日志、反馈、外观（三态控件）、语言、用户名、退出收进菜单（`aria-haspopup`、键盘导航、Esc、点击外关闭、焦点归还）；“安装到桌面”继续留在侧栏；帮助入口承载全流程导览的开始 / 继续（第 N 章 · x/y）/ 从头开始 / 选择章节，Overview 引导卡同步。
- **高对比与强制颜色**：Landing 与 App 补 `@media (prefers-contrast: more)`（加深 `--line` / `--line-strong`、收窄 `--muted` 至接近正文对比、focus outline 3px、禁用态不只靠 0.5 透明度）与 `@media (forced-colors: active)`（控件可见边框用 `currentColor` / 系统色、SVG 用 `currentColor`、选中态不单靠背景色）。

**C. 达标项进阶（同版收尾）**

- **发布完成闭环**：先核对现有 `publishbar` 完成态；补持久“已上线”摘要（发布时间、“打开网站”、“安装到桌面”），标签页在后台时用 `document.title` 加完成标记并在返回时恢复；不抢焦点、不加声音；失败态沿用 `role=alert` 与重试入口；真实发布验收后清理测试内容。
- **全流程只看不写导览（替换 0.7.0 六步教程）**：定位“从工作台到网站上线，先看一遍再动手”；4 章 17 步覆盖工作台全貌、内容创作（文章 / 小笺 / 作品 / 资料）、站点（设置 / 主题 / 历史）、发布闭环（待发布 / 上线 / 打开网站 / 安装 PWA / 收尾）。**绝不在教程中创建 / 修改 / 删除内容、切换主题、保存草稿或发布**；移除旧 `action` / `terminal` / `POST_SAVED_EVENT` / `savedTransitionSlug` / 保存与待发布依赖，`下一步` 永远可用并自动切换路由（脏表单先走现有未保存守卫）。
  - **视觉**：欢迎 / 收尾用居中章节卡（带站点名与四章地图），其余为“页边批注”模式；高亮描边与遮罩挖空使用目标实测四角 `border-radius`（胶囊按钮 / 卡片 / 侧栏链接 / 无圆角标题均精确贴合），以 SVG mask 挖洞、2px 强调色 + 柔和光晕；去掉假鼠标指针与点击涟漪；提示卡细连接线自动避让并 clamp 视口；用现有 accent / panel token、rem 字号、reduced-motion / 高对比 / 强制颜色。
  - **用户接管与安全**：目标外页面轻压暗但不拦截交互；用户点击或 Tab 离开后立即折叠为右下角 `继续导览 · 第 N 章 x/y` 胶囊，用户正常操作，点胶囊恢复；`目录` popover 显示四章、当前章与完成状态，可跳章 / 跳过本章；退出 / 上一步 / 下一步 / 目录按钮 ≥36px；目标缺失约 1.8s 显示重试 / 上一章 / 跳到下一步（仅 `install-pwa` 可选步骤自动跳过）；系统弹窗 / 锁屏 / 冲突 / 远端更新暂停并隐藏，恢复后继续；刷新不续播、无残留遮罩；不发起教程自己的网络请求。
  - **入口与持久化**：顶栏帮助菜单与 Overview 引导卡手动进入，不在登录 / Setup / 首次访问自动弹全屏；启动门禁沿用 `phase==="ready"` + 站点 + 编辑锁，busy / 冲突 / 远端更新禁用并说明。新键 `localStorage["colophon.tour.v2.<owner>/<repo>"]`（`lastChapterId` / `lastStepId` / `completedChapters` / `updatedAt`），异常吞掉；旧 `v1` 不迁移；登录 / Setup 仅保留一行可展开提示。
  - **锚点与代码**：保留现有 `data-tour`（`overview-heading` / `nav-posts` / `new-post` / `editor-form` / `post-save` / `publish-button`）并补新增锚点：`overview-preview`、`nav-map`、`overview-inspect`、`publish-status`、`open-site`、`install-pwa`、`notes-composer`、`new-project`、`profile-form`、`site-identity`、`theme-current`、`history-list`。重写 `web/src/lib/tour.ts`（`TOUR_CHAPTERS` / 步骤状态机 / 进度）、`TourOverlay.tsx`、`HelpButton.tsx`（菜单）、`Overview.tsx` 入口、`App.tsx` 控制器、`i18n.ts`（中英全量章节 / 步骤 / 菜单文案）、`atelier.css`（`.tour-*` v2），同步 `web/test/tour.test.ts` 与新增锚点 / 只读断言。
  - **完成标准**：只用 `下一步` 从帮助走完 4 章 17 步且不输入 / 不保存 / 不发布、`colophon-demo` HEAD 与 pending 不变；胶囊 / 卡片 / 侧栏链接 / 标题四类高亮圆角与 computed radius 一致；页面接管暂停 / 恢复、目录跳章、Esc 焦点归还、键盘 / 读屏、中英明暗、1440 / 1280 / 1024 / 768 / 390、200% 缩放 / 150% 文字、reduced-motion / 高对比 / 强制颜色、系统弹窗 / 锁屏 / 冲突 / 离线 / 脏表单守卫全部验证；独立只读复审 PASS。
- **读屏与路由焦点**：VoiceOver 实测（Landing 跳转正文、换肤按钮、能力对比与更新日志弹窗；`/app/` 登录页；工作台 Overview / 文章 / 编辑器 / 教程）并记录（若当前环境无法真机朗读，明确记录无障碍树角色 / 名称抽查结果与平台边界例外）；hash 路由切换（非初始、非教程驱动场景需专门处理）后把焦点移到 `<main id="main-content">` 或页面 h1，保留 `document.title` 更新，且不与保存锁 / 冲突弹窗 / 教程定位抢焦点；核对所有 icon-only 控件有可访问名称与按压态。
- **字体跨平台**：审计 Windows 下中文衬线回退（当前 `Georgia, "Songti SC", "STSong", "Noto Serif SC", serif` 可能落到 SimSun），评估打包 Noto Serif SC 中文子集（WOFF2、`font-display: swap`、控制资产体积）或补 `"Source Han Serif SC"` / `"SimSun"` 回退；核对 Windows 中文无衬线回退与 DM Mono 小尺寸可读性；无 Windows 真机则如实记录验证边界。
- **控件与文案**：`.tour-close` 32→36、`.btn--sm` 34→36、`.md-tool` 保持 30 视觉但工具条间距提到 6px 并按需扩热区（≥36px 目标）；核对 1024 宽度工具条换行；统一 Landing / App 术语与按钮文案（登录 CTA、外观命名、`guard.keepChoosing`、`feedback.tooShort` 的“我们”口吻），保留品牌语气，中英文同步。
- **平台 / 窗口矩阵**：常规验收补 1280×720、1024×640、150% 页面缩放；App 保持桌面优先、不扩张移动端范围；继续记录 Edge / Firefox / Windows / Safari 安装对话框等真实环境边界。

**D. 护栏、文档与验收**

- **文档**：`web/AGENTS.md` 对齐实际主色（浅色深绿 `#275c48` / 深色薄荷 `#a4d8b6`，注明 `styles.css` 基础层与 Atelier 覆盖层关系），清理与主题无关的旧主色兜底（landing `--lh-stage` 默认、`styles.css` 主色兜底；保留 `--md-note` 等语义色）；写入 type token 与 12px 下限、对比度预算与测试命令、Landing layout check 1440+390、模态初始焦点规则、装饰性编号不用于非序列内容、静态容器不做 hover 抬升、外观开关偏差规则。`docs/design-atelier.md` 增补 HIG 口径；`.taste-skill/copy.md` 随文案同步。
- **自动门禁**：Core / MCP / Web typecheck + test + build（Core / MCP 虽不改仍回归）；`web/test/design-tokens.test.ts` 与字号下限测试全绿；strict unused；`node --check web/dist/app/sw.js`；Landing `copy-lint` **0 FAIL / 0 WARN**；`layout/check.mjs --sizes 1440x900` **exit 0 / no findings**，追加 390×844 运行（`hero-fold` 豁免按 B 的规则处理）。
- **真实浏览器验收**：Landing 1440×900（中英 × 明暗）、1024×768、768×1024、390×844（中英 × 明暗）+ 200% 缩放 / 150% 文字，弹窗键盘焦点 / 换肤按钮 / 无横向溢出与空白带；App 1440×900、1280×720、1024×768，登录 / Setup（品牌顶栏、首屏创建按钮、主题摘要 / 展开层、返回 `/`）、工作台（顶栏菜单、三态外观、删除确认默认焦点、冲突弹窗默认焦点、热力图键盘与字号、发布完成闭环、全流程只看不写导览 4 章 17 步与接管暂停 / 目录跳章 / 高亮圆角）、明暗两套；VoiceOver 抽查；按 AGENTS §5.1 做真实生产双渠道验收并分别留存证据（纯呈现按规则记录单渠道语义例外与替代验证）。
- **退出条件**：独立只读 subagent 对抗式复审 PASS，无未解释 High / Medium / Low；`docs/acceptance-0.7.2.md`、版本 `0.7.2`、`APP_VERSION` / `changelog.json`、README / PLAN / docs、`tag v0.7.2` 与 GitHub Release 同步；如拆批执行，最终验收以全部 A–D 完成为准。

### 3.3.3 v0.7.2 交付记录

- **代码范围**：仅 `web/` HTML / CSS / TSX、测试与文档；`useApp` 仅移除旧教程 `POST_SAVED_EVENT`；未改 `core/` / `mcp/` 业务逻辑、主题、模板或服务端。
- **A 必修**：对比度 token 与 `.caps-no` 去透明；rem 字号体系与 12px 下限；`web/test/design-tokens.test.ts` 自动断言；危险确认默认取消 / 冲突默认稍后；登录 / Setup 品牌顶栏与 `main#main-content`。
- **B 体验收口**：三态外观（`aria-pressed`）与账号菜单；Setup 首屏地址 / 主题摘要与创建按钮、可展开主题网格；Landing Agent 动作标题、390 `empty-band` 清零与 `hero-fold` 豁免；静态容器去 hover 抬升、装饰编号清理、按压反馈；帮助菜单与全流程导览。
- **C 达标项进阶**：4 章 17 步只看不写导览（`tour.ts` / `TourOverlay.tsx` / `HelpButton.tsx` / `Overview.tsx` / `App.tsx` / `i18n.ts` / `atelier.css`），SVG 实测圆角、页边批注、接管胶囊、目录跳章、1.8s 兜底、optional 自动跳过、守卫确认后继续推进、系统弹窗 / 锁屏 / 远端更新暂停、脏表单守卫、离线本地导览；发布完成摘要与后台标签页标题标记；hash 路由焦点移入主内容；热力图 12px 与键盘方向键；控件 ≥36px 目标与跨平台字体回退；术语 / 按钮文案统一。
- **D 验收**：`pnpm verify`、Landing `copy-lint` 0 FAIL / 0 WARN、`layout/check.mjs` 1440×900 无发现与 390×844 仅 `hero-fold` 豁免；真实生产浏览器覆盖 Landing 16 组合、App 1440/1280/1024/768/390 + 1024×640 / 150% 文字、明暗 / 中英 / reduced-motion、Setup / Login、账号菜单、三态外观、17 步导览、接管、目录（含发布章跳过本章）、未保存守卫、系统弹窗、锁屏接管、离线、热力图 12px / 11px 与方向键；MCP 只读回归（0.7.2 / 16 工具 / `get_site` / `validate`）；独立只读复审首轮 3 Medium / 10 Low 全部修复后复审 PASS；最终提交 `0a4adb6`、CI、部署 `d8923ee7`、`v0.7.2` tag / GitHub Release 与 [acceptance-0.7.2](./docs/acceptance-0.7.2.md) 同步。

### 3.3.4 v0.7.3 —— 站点设置教程直达（已交付 2026-12-20）

> **状态（2026-12-20）**：**已交付**。站点页「搜索引擎」与「访问」区块标题旁新增按界面语言跳转的「查看教程 ↗」外部链接；教程为 `colophon-demo` 新增的两篇中英双语流程文章。验收与发布证据见 [acceptance-0.7.3](./docs/acceptance-0.7.3.md)。

- **接口**：新增 `web/src/lib/guides.ts`（`GUIDE_BASE_URL` / `guide` 路径表 / `buildGuideUrl(topic, locale)`）：`seo` → `/posts/colophon-search-console-guide/`（zh）/ `/en/posts/colophon-search-console-guide/`（en）；`analytics` → `/posts/colophon-goatcounter-guide/`（zh）/ `/en/posts/colophon-goatcounter-guide/`（en）；非 zh locale 回退 en。
- **入口**：`Site.tsx` 两个区块标题行使用 `.section-head` / `.guide-link` 真实 `<a>`，`target="_blank" rel="noopener noreferrer"`，箭头 `↗` `aria-hidden`，各自 `aria-label` 区分上下文（`site.seoGuideAria` / `site.analyticsGuideAria`）；i18n 新增 `site.guideLink`（查看教程 / View guide）；命中热区 ≥36px、hover / focus-visible、390 换行不溢出；保留现有 Search Console 三步盒、全部字段 hint 与报表链接。
- **教程内容（colophon-demo，通过 Colophon MCP 写入并发布）**：两篇 2026-12-20 文章，中文主条目 `lang: zh_CN` + `translations.en`，标签「指南」，首版无新增图片 / 封面（后发布按验收文档补充 4 张教程截图）：
  - `colophon-search-console-guide`：Google Search Console 网址前缀 / HTML 标记验证、只复制 `content` 值、保存设置 / 构建 / 验证 / 请求索引；Bing Webmaster Tools 的 `msvalidate.01` 验证与提交；robots 开关与验证后仍搜不到的排查。
  - `colophon-goatcounter-guide`：GoatCounter 注册与 Account name（站点代码）定义、保存代码并发布、验证脚本请求；账号菜单 → Preferences → API（`/user/api`）只读 key（只勾 `Read statistics`）、仅 sessionStorage、记住 / 忘记、概览报表与阅读数开关；隐私边界、常见问题与官方帮助链接。
- **边界**：不改 Site 字段 / 选项结构 / core / MCP 工具 / 服务端 / 主题 / 模板 / 0.7.2 导览；App 不抓取教程内容、无追踪参数；只有 `colophon-demo` 内容新增两篇（19 posts / 5 projects / 35 notes），其余 11 套示例站保持 17 / 5 / 35；教程与 App 链接必须同时可用，四个 URL 200 后才发布 App。
- **验收**：`guides.test.ts` 断言 URL 映射 / 语言回退 / 两处外链与无障碍属性 / 保留引导盒；`pnpm verify`、Landing copy-lint / layout 回归；MCP 渠道发布并核验 `get_site` / `validate` / 构建成功 / 四个 URL 200；真实生产浏览器 `/app/#/site` 中英 / 明暗 / 1440 / 390 验证 href、新标签、hover / focus、390 无溢出与现有内容不丢；按 AGENTS §5.1 记录教程内容走 MCP 渠道、App 纯呈现单渠道例外 + MCP 只读回归；独立只读 subagent 对抗式复审 PASS 且 Low 残余关闭；版本 / changelog / README / PLAN / docs / tag `v0.7.3` / GitHub Release 同步。

### 3.3.5 v0.7.4 —— 全量审计修复（已交付 2026-12-20）

> **状态（2026-12-20）**：**已交付**。关闭全量只读审计的可用性与卫生发现；验收与发布证据见 [acceptance-0.7.4](./docs/acceptance-0.7.4.md)。

- **App 无障碍与导览**：HelpButton 无障碍名称包含可见「帮助 / Help」并支持菜单 Tab 圈闭、点外关闭焦点回收；AccountMenu 名称包含用户名；Overview 禁用原因可被读屏获取；Setup `aria-controls` 仅在展开时指向面板，子路径状态徽标与 checking / taken / free 一致。`TourOverlay` 测量改为滚动 / 缩放 / ResizeObserver / 缺失轮询事件驱动，系统弹窗期间停止测量，MutationObserver 只筛选弹窗节点；继续胶囊恢复遇到未保存守卫时等待目标路由后再解除暂停；目录改为 `role="group"`；卡片移动使用 transform。
- **主题与模板**：删除 Firefly `pnpm-lock.yaml` 开头重复的 pnpm 12 文档；全部主题与模板 `.gitignore` 补齐 `.env*` / `.DS_Store` / `*.log` / `.build/` / `.colophon-build.lock` 并由 checker 强制；`themes.json#upstream` 与 `LICENSE.upstream` 首行交叉校验；Whono OFL 纳入检查；同步 kit 与 checker 拒绝符号链接；锁文件带仓库命名空间且可回收空 / 损坏锁；校验 RSS / robots / sitemap 内容；构建锁释放只在归属当前进程时删除；清理死三元；模板 `Base.astro` 的 notes 页面判断改用共享路径 helper（并将修复同步到全部使用旧正则的主题）；分页能力说明收窄为文章分页；主题模板 CI 恢复完整契约检查与 `astro check`；两个模板 `deploy.yml` 同步大小写无关 BASE_PATH、helper 缺失保护、`persist-credentials: false` 与 env 传递 owner/repo。
- **Core / MCP / 服务端**：`discard_changes` 只接受精确站点标识（大小写与末尾斜杠归一化）；OAuth Device Flow 与 `verifyGitHubToken` 的响应体读取保持 15s 超时；Web `exchangeCode` 的 `res.json()` 也在超时内；`/api/token` 限流 Map 维持 2000 桶硬上限并限制请求体 16 KiB；`core/package.json` 版本统一为 0.7.4。
- **验证**：`pnpm verify`（Core 314、MCP 84、Web 138 tests）；Landing `copy-lint` 0 FAIL / 0 WARN，layout 1440 无发现、390 仅已登记 `hero-fold`；`colophon-themes` `sync:kit:check` 与 `check:theme all` 12 PASS；`colophon-theme-template` `astro check` 0 errors 0 warnings、构建通过；真实生产浏览器 / MCP 只读回归与独立只读 subagent 对抗式验收结果见 acceptance-0.7.4。

### 3.3.6 v0.7.5 —— 落地页 CI 门禁与仓库卫生（已交付 2026-12-21）

> **状态（2026-12-21）**：**已交付**。关闭 0.7.4 验收记录中保留的“可做但需确认”边界；证据见 [acceptance-0.7.5](./docs/acceptance-0.7.5.md)。

- **落地页 CI 回归门禁**：新增项目内自包含 `scripts/check-landing.mjs`，接入根 `pnpm verify` 与 `.github/workflows/ci.yml`（Web build 后运行）。静态检查覆盖 `web/.taste-skill/copy.md` 的 voice / story 标记、`web/dist/index.html` viewport / site-kind / 双语 title 与 copy span / 8 个必需 section / 图片 alt 与 width-height / `_blank` rel=noopener / `waivers.json` 结构；浏览器检查使用本机或 runner 的 Chrome / Chromium 无头模式，在 1440×900 与 390×844 验证无横向溢出、唯一非空 h1、section 非零高度、`#editor` 高度、可见 `.btn` ≥36px、1440 首屏 hero 折线、390 `hero-fold` 已登记豁免、可见文案无占位符残留。不 vendor 外部 12MB 设计 skill 工具链；完整外部 `copy-lint` / `layout/check.mjs` 仍是改落地页版式或文案后的手工设计审查门禁（`web/AGENTS.md` 同步说明）。
- **GitHub 仓库设置收口**（用户 2026-12-21 授权）：`colophon`、`colophon-themes`、`colophon-theme-template`、`colophon-template` 关闭 wiki、开启 `delete_branch_on_merge`、开启 vulnerability alerts 与 Dependabot automated security fixes；`colophon` main 增加分支保护（required status check `test`，`strict:false`，禁止 force push / 删除分支，`enforce_admins:false` 保留管理员紧急绕过）；删除 3 个已合并且 `ahead_by:0` 的旧远端分支（`design/landing-app-concepts` `6075839`、`feat/wysiwyg-editor` `75843a6`、`fix/wysiwyg-review` `6362002`）。
- **不改范围**：产品 UI、导览、主题、模板、MCP 工具均无行为变化；已有用户站点 `.gitignore` 批次更新与多浏览器 / Windows / VoiceOver 全矩阵仍按原边界保留。
- **验证**：`pnpm verify`（含 `verify:landing`）；GitHub App CI（含 landing check）；真实 GitHub API 回读设置；`v0.7.5` tag / Release 同步。

### 3.4 1.0 之后（长期候选，不排期）—— 活的个人作品集（Live Portfolio）

> 只保留这个长期方向；放在 1.0 之后，不进入 0.5 / 0.6 / 1.0 的范围。这里只记要点。

- **一句话**：网站自己保持新鲜，用户只决定展示什么；不是 RSS 阅读器、自动简历或社交 feed。
- **来源**：首发只接 **GitHub 公开活动**（公开仓库与贡献，可固定 / 隐藏 / 补说明）与 **通用 RSS / Atom**（博客、Substack、播客、YouTube）；只抓公开数据，不做登录抓取、平台专用爬虫或自动编造。
- **展示**：首页「最近在做 / Recently」+ `/projects/` 自动条目区；手动项目优先，可固定 / 隐藏 / 覆盖文案；不新增必需路由，全部内置主题统一展示。
- **数据与安全**：来源配置与快照存用户仓库（例 `src/data/live.json`），构建只读快照；不新增后端、不在站点运行时请求第三方、不经过 Colophon 服务器；抓取失败沿用旧快照，不让站点构建失败；用户可断开并移除条目。
- **刷新**：第一版只在每次构建 / 发布时刷新 + 工作台「刷新活作品集」并显示上次刷新时间与失败原因；定时刷新以后单独决策（涉及骨架仓 workflow `schedule` / 写权限与旧站更新，当前 OAuth 只有 `public_repo`，不能偷偷扩 scope）。
- **成功标准 / 启动条件**：接入后作品页更完整、来源失效仍可构建并保留旧内容、30 天后无需手动填表也能看到持续活动证据；1.0 稳定后先写独立契约草案（数据模型、来源配置、快照格式、工作台交互、四主题展示与刷新策略）再排期。

## 4. 未决

| 问题 | 建议 |
|---|---|
| 是否建 `colophon` 组织 | 多人维护前再建，目前不影响代码 |
| 活作品集何时启动 | 1.0 之后；先确认是否仍需定时刷新及工作流更新 / 权限策略，再写契约草案 |
| 1.0 公开准备的范围 | 0.7.0 / 0.7.1 / 0.7.2 / 0.7.3 / 0.7.4 / 0.7.5 已交付；待用户确认 1.0 范围与启动条件（已确认方向：真实 GitHub 账号生产全链路验收作为硬门槛，不新增功能） |

## 5. 风险

| 风险 | 对策 |
|---|---|
| 主题功能乘法 | 每主题单独接，应用按 `.site.json` 只显示支持的项；小笺是地板，checker 强制全部主题通过 |
| 主题 i18n / 多语言完整度 | 由 `check:theme` 强制校验；小笺共享 i18n 键 |
| 统计或凭据写入公开仓库 | 只读 key 只进 `sessionStorage`；`validateOptions` / `validateSiteState` / MCP `validate` / `publish` 白名单拒绝未知键与凭据；扩展字段按声明结构保留 |
| GoatCounter 不允许浏览器直连 | 开工前实测 CORS；不行就降级为打开报表链接，**不加服务端代理** |
| 改主题 / 换主题丢内容 | 迁移 + 删除旧主题文件 + 跨主题拒绝；每次真站验证；小笺目录跨主题保护 |
| 国内访问 GitHub 慢 | GraphQL + 缓存，冷启动 1.7s；接受为前提 |
| 并发保护拖慢发布 | 只在写路径校验 `expectedParentSha`；远端仅改不同文件时合并确认；冲突保留草稿并给明确选择 |
| 设计规范回退（对比度 / 小字号 / 布局空白） | `design-tokens` 与字号下限测试、Landing 1440+390 layout check、每版验收清单（0.7.2 起） |

## 6. 验收（每版通用）

1. 全新测试账号：登录 → 建站 → 写一篇 → 发布 → 看到站点。
2. 故意写坏 frontmatter：构建失败，旧站仍在线上。
3. 清缓存重进：≤ 1 秒看到内容。
4. 改主题或发布链路：在真站逐条 `curl`，响应必须以 `</html>` 收尾。
5. 换主题：内容不丢、URL 不变、设置仍生效。
6. 每个子阶段由独立 subagent 做对抗式验收并留存证据。
7. 双渠道验收：真实生产浏览器（Ego Browser / CUA Driver）与 Colophon MCP 都必须覆盖并分别留存证据；只有 [AGENTS.md](./AGENTS.md) §5.1 的两类显式单渠道语义例外可豁免对应渠道，且必须在验收记录写明理由与替代验证。
8. 设计 / 可访问性门禁：`design-tokens` / 字号下限测试；Landing `copy-lint` 0 FAIL / 0 WARN 与 layout check 1440×900（0.7.2 起追加 390×844，`hero-fold` 豁免须写明理由）；真实浏览器 1440 / 1280×720 / 1024 / 768 / 390 × 明暗 × 中英 + 200% 缩放 / 150% 文字 + VoiceOver 抽查。

各版本证据归档在 `docs/acceptance-*.md`，索引见 [docs/README.md](./docs/README.md)；全仓审计加固见 [docs/audit-0.4.x.md](./docs/audit-0.4.x.md)。已完成版本的过程与数字不重复写进本文件。

## 7. 命令

```bash
pnpm install
pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build
pnpm --filter @colophon/web typecheck && pnpm --filter @colophon/web test && pnpm --filter @colophon/web build
(cd core && pnpm smoke)             # 只读 GitHub 冒烟；--publish 会真实提交
(cd web && npx wrangler pages dev dist --compatibility-date 2026-01-01)
(cd ../colophon-themes && pnpm sync:kit:check && pnpm check:theme all)
(cd web && npx wrangler pages deploy dist --project-name colophonapp)
```

环境变量、OAuth 回调与部署令牌约定见 [AGENTS.md](./AGENTS.md) §7；令牌不写进仓库。


#### 3.2.9 v0.6.11 —— 对抗性审查修复（2026-12-19）

- **范围**：按只读全量对抗性审查修复计划完成 P1/P2 修复并补回归测试：Core 数据读取 fail-closed、Git Blob 大文件回退、发布冲突与 PATCH 对账、manifest/agent 写入口校验、回退 manifest 快照、createSite 清理与分类、applyTheme 骨架脚本保护与受管文件快照；MCP 凭据文件独占创建 / symlink 拒绝、auth/device flow 超时、HEAD 竞态、错误脱敏、取消、上传与 get_site 限额、strict profile、publicIssue 译文解析、离线 discard；主题共享构建语言码白名单 / 路径限制 / 构建锁 / 原子 staging / URL 与 Markdown AST / SVG / 日期 / 搜索 / 缓存 / robots / social 加固，checker `lang` 正则、草稿与搜索入口、sitemap、metadata 校验；Cactus 移除 Webmentions、Whono 移除 rehypeRaw、Firefly 注入修复与目录 / 日历 DOM 化、全主题 /notes/ 搜索入口、标签 slug 合并、UTC 日期、许可证与 OFL、Sphere Astro 5 内容集合迁移；Web 并发锁、刷新守卫、ErrorBoundary、PWA scope `/app/`、token 端点与 `_headers`、无障碍与落地页图片；应用仓文档 / CI / 版本 / 历史 tag 对齐；演示站与模板仓按授权清理同步。
- **未关闭 / 取舍**：见 [acceptance-0.6.11](./docs/acceptance-0.6.11.md) 的已知边界（P3 低优先级项与需外部授权的远端步骤）。
- **门禁**：Core / MCP / Web typecheck + tests + strict unused + `pnpm verify`；`pnpm sync:kit:check`；`node scripts/check-theme.mjs all`（根路径与 `/demo/` 子路径）；生产双渠道验收后发布 `v0.6.11` 及主题 / 模板仓 tag 与 Release。

#### 3.2.10 v0.6.12 —— P3 边界收口（2026-12-20）

- **范围**：MCP 全部 16 个工具接入 `extra.signal`、凭据 owner 校验、回归测试；Core `runs.ts` workflow 缓存 404 失效重试、`content.ts` 裸 Error 统一 `CoreError`；Web `ConfirmDialog` 替换 5 处原生 `confirm()`、表单 `name`/`autoComplete`、History/Layout 弹窗背景 inert 与 focusin 拉回、落地页首屏 `theme-color`、旧 Safari `MediaQueryList` 回退、token 端点每 isolate 限流（文档说明非分布式）；主题 Firefly 1970 占位日期与 `transition-all`、Constructa loader 标记、Sphere 未使用 i18n 键；验收 §2 历史边界回写。
- **仍保留的外部边界**：`docs/` 33MB 与 `.git` 体积治理按不重写历史原则暂不做；两个归档 legacy 仓只读无法修改元数据；真实 GitHub OAuth 登录后的生产完整发布路径需人工账号授权，未在自动化中执行。

#### 3.2.11 v0.6.13 —— 工作台界面收尾（2026-12-20）

- **范围**：Site / Theme 设置字段标题与说明改为纵向 `.field-copy`（3px 间距、1.5 行高、label 去 inline margin），修复「头图」等标题与说明粘连；全工作台 7 处下拉框统一 `appearance: none` + 自定义 chevron（常规右侧 12px / padding-right 36px，编辑器 30px 样式下拉右侧 8px / padding-right 28px），处理 `styles.css` 与 `atelier.css` 背景简写覆盖并补 disabled 态；不改「更换主题 / 更新主题文件」文案。
- **验收**：`pnpm verify` / Web build；真实生产浏览器 1440 / 1024 / 768 / 390 × 中英 × 明暗检查 Theme / Site 字段分行与全部下拉框；证据：[acceptance-0.6.13](./docs/acceptance-0.6.13.md)。
