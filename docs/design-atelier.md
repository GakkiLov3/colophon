# Atelier 重设计与 UX 审查记录

> 文档状态：历史记录（对应版本快照）；当前定位与有效规则以 [AGENTS.md](../AGENTS.md)、PLAN.md 为准，文档索引见 [docs/README.md](./README.md)。
>
> 后续状态（2026-12-19）：v0.6.10 之后的残留清理已使 `copy-lint` 达到 0 FAIL / 0 WARN、`layout/check.mjs` 达到 exit 0 / no findings，`web/.taste-skill/waivers.json` 清空为 `[]`；当前门禁以 AGENTS §9 为准，记录见 [acceptance-0.6.10-residuals.md](./acceptance-0.6.10-residuals.md)。

## 选定方向

从三个本地方案（A · Atelier / B · Ledger / C · Mint Studio）中选定 **A · Atelier**，已落到正式页面并在后续部署替换线上：

- **落地页** `web/index.html`：暖纸色 `#f3efe6`、衬线标题（Georgia / Songti SC）、森林绿 `#275c48`，包含 Hero 工作台 HTML 示意、三步上线、所见即所得编辑器示意图、更多能力（6 项真实能力）、三套主题（当时）、文件归属、收尾 CTA；完整中英文、明暗切换，保留 OAuth `?code=` 与旧书签 `#/` 到 `/app/` 的跳转。
- **工作台** `web/src/atelier.css`（在 `styles.css` 之后引入）：暖纸背景、衬线页面标题、森林绿主色、圆角胶囊按钮、安静的面板阴影与侧栏索引；覆盖概览、编辑器（WYSIWYG）、主题、站点、资料、登录等真实页面，不改业务逻辑。
- 文案方向：面向**任何人**的个人网站工作台，突出**所见即所得**；去掉早期面向特定人群的过时表述；只宣传 Colophon 真正具备的能力（所见即所得编辑器、三套主题与可视化选项、一键发布到 GitHub Pages、内置 SEO / 分享图、Markdown 仓库归属、多语言界面）；手机/作品名等示例改为通用户内容。

## 一并修复

- **Cactus 演示站导航中英混用**：`GakkiLov3/colophon-cactus` 仓库 `src/site.config.ts` 的旧硬编码菜单 `Home / About / Blog / 作品` 改为 `首页 / 关于 / 文章 / 作品`（commit `40cccde`，Actions run `49479737814` success），线上已核实纯中文；`colophon-themes` 的 Cactus 源码默认菜单已走 i18n。
- **落地页 Sphere 主题演示链接 404**：`web/index.html` 中 `colophon-theme-sphere/` 改为实际演示站 `colophon-sphere/`（200），Fuwari 卡片同步到 `colophon-fuwari/`（后续官方演示映射改为 `colophon-demo`，见 AGENTS.md §2）。

## 上线后修复

- **概览页布局被压到左侧**：`atelier.css` 的 `.main { max-width: 1080px }` 在加载顺序上覆盖了基础样式给概览页的 `.main--wide { max-width: none }`，导致内容与右侧信息面板只占页面左侧。补充 `.main--wide { max-width: none }` 后恢复全宽工作台布局（1440 / 1920 / 2000 宽度验证，右侧面板回到页面右侧）。

## web-design-guidelines UX 审查与优化（上线前）

审查对象：`web/index.html`、`web/src/atelier.css`、`web/src/main.tsx` 以及受样式影响的 `Layout.tsx` / 登录 / 编辑器等页面。

- **Head / meta / 主题色**：补齐 `color-scheme`、`theme-color`、Open Graph、Twitter Card、manifest、apple-touch-icon；切换明暗时同步 `color-scheme`、`theme-color` 与 `aria-pressed` / 动态无障碍名称。
- **无障碍名称与语义**：图标按钮 aria-label；装饰 SVG `aria-hidden`；skip link 可聚焦；保留 `:focus-visible` 2px 可见焦点；`prefers-reduced-motion` 下关闭入场与 hover 位移。
- **减少过时依赖的文案**：删除早期面向特定人群的表述，并重写全部落地页宣传语，使特性只对应当前真实功能；示例内容改为通用写作/项目/笔记，不再绑定单一场景或职业。
- **响应式与触控**：保留 1440/1024/768/390/320 断点；修复窄屏导航溢出、移动端链接点击高度；`touch-action: manipulation`；图片有明确 `width`/`height`、`loading="lazy"`、`decoding="async"`。
- **对比度与可读性**：正文/次要文案/按钮使用浅色与深色两套高对比 token（深绿 `#275c48` 对纸色、薄荷 `#a4d8b6` 对深色底）。
- **标题层级与排版**：示意界面里误用的 `h4` / `h5` 占位标题改为 `div`，文档只保留 `h1 → h2 → h3`；标题加 `text-wrap: balance`，正文加 `text-wrap: pretty`，数字概览用 `font-variant-numeric: tabular-nums`；移除 4 处不必要的 em dash。
- **深色模式对比度修复**：收尾区在深色模式翻转为浅色底后，导语 / 眉题 / 按钮描边 / 页脚仍写死浅色或白色半透明，现统一由 `--closing-fg` 派生；`file-card` 在深色模式保持深色代码面板与高对比文字；编辑器示意中的视频块固定深色背景。
- **触控目标与窄屏导航**：导航 / 页脚 / 主题源码链接最小高度 44px；`≤520px` 隐藏品牌文字并保证品牌、明暗、语言按钮均为 44×44；`≤420px` 导航 CTA 切换短标签（登录 / Sign in）；实测 320 / 390px 中英文均无横向溢出且导航不挤压。
- **动效与偏好**：`atelier.css` 的 `prefers-reduced-motion` 也关闭按钮 hover 位移；落地页保留 `scroll-padding-top` 避免锚点被固定导航遮挡。
- **落地页检查**：`copy-lint.mjs --kind software` 0 FAIL，仅余 2 条非阻断 WARN（步骤编号、区域眉题）；`layout/check.mjs` 320px 无横向溢出；其对自定义 landing 结构打印的 `edge-left` / `section-height` / `screen-short` 属已知偏差，不阻塞发布。
- **真实应用本地核对**（开发服务器 + 浏览器）：登录态下核对了概览、主题、编辑文章、站点、资料页实际渲染（暖纸底、衬线标题、森林绿主色、WYSIWYG、主题卡片/选项、表单标签均正常）。

## 上线与验收

- 2026-12-15 合并 `6075839` 到 `main`，并用 `npx wrangler pages deploy dist --project-name colophonapp --branch main` 部署到 `https://colophonapp.pages.dev/`。
- 线上检查：`/` 返回 200，标题与新文案均已生效，页面不含早期特定人群或校园场景文案；Fuwari / Sphere / Cactus 三套主题演示链接均可访问（200）。
- `/app/` 返回 200 并加载含 Atelier 样式的新构建；真实登录态下打开概览、主题、编辑文章、站点页面，暖纸背景、衬线标题、森林绿主色与 WYSIWYG 均正常，无错误提示。
- 本地检查：`@colophon/web` typecheck、build、14 项测试通过，`@colophon/core` 154 项测试通过；落地页 `copy-lint` 0 FAIL（2 条非阻断 WARN）。
- Cactus 演示站导航纯中文已在线上复核。


## HIG 收口（v0.7.2，2026-12-20）

> 本节记录 0.7.2 的 Apple HIG 导向 UX 大优化；规则以 [web/AGENTS.md](../web/AGENTS.md) 为准，证据见 [acceptance-0.7.2.md](./acceptance-0.7.2.md)。

- **可读性与对比度**：Landing 浅色 `--muted` 调为 `#565f57`、`.caps-no` 去掉半透明；三份样式（Landing、`styles.css`、`atelier.css`）字号统一为 rem，`html { font-size: 100% }`，元信息 / 图例 / caption 下限 12px；`web/test/design-tokens.test.ts` 解析明暗 token 断言正文 ≥ 7:1、次要文字 ≥ 4.5:1、强调按钮 ≥ 4.5:1，并扫描字号声明禁止 px 与低于 0.75rem。
- **语义与可访问**：危险确认框默认聚焦取消（`.btn-danger-solid` 作为确认按钮），冲突弹窗默认聚焦「稍后处理」；模态框默认按 `[data-autofocus]` 选首个焦点目标；`prefers-contrast: more` 加深边线并收窄次要文字，`forced-colors: active` 为控件 / 选中态 / 导览高亮提供系统色可见性；hash 路由切换把焦点移到 `main#main-content`，非教程 / 弹窗场景不抢焦点。
- **登录 / Setup / 顶栏**：登录与 Setup 共用品牌顶栏（品牌回 `/`、更新日志、三态外观、语言）并包进 `main#main-content`；工作台顶栏收敛为「品牌 / 站点选择器 / 帮助 / 账号菜单」，账号菜单收纳更新日志、反馈、日间 / 夜间 / 跟随系统三态外观、语言、用户名与退出；保留仓库规定的外观开关，默认跟随系统，Landing 保持两态快速切换并写同一 `colophon.mode`。
- **Setup 首屏（1.0.1）**：正面展示地址模式、所选主题紧凑摘要卡（复用 `theme-current-card` 视觉、完整描述，按钮为更换主题 / 对比全部主题功能 / 演示 ↗，选择器与对比表均用共享弹窗）、公开仓库说明、4 项知情同意与创建按钮；底部「已有站点？连接到已有站点」切换到连接面（160ms 横向淡入位移，reduced-motion 无动画），连接面可一键返回。首次建站成功后自动打开一次可跳过的只读导览；老用户新建第二站或连接已有站不自动弹。
- **Landing**：Agent 流程改为动作短语标题（读取站点 / 暂存改写与译文 / 预览并校验 / 确认后发布），工具名降为等宽补充；删除 `#more` 功能卡装饰性 01–06 编号；静态容器去掉 hover 抬升；390×844 收紧分区留白，`empty-band` 清零，`hero-fold` 为保留首屏必需内容的已登记豁免。
- **视觉与动效**：可交互图标按钮、选择器、导览按钮补按压反馈；`.btn--sm` / `.tour-close` 等目标 ≥ 36px；`prefers-reduced-motion` 覆盖新增过渡与按压位移；发布完成补持久摘要（打开网站 / 安装到桌面）与后台标签页标题完成标记。
- **全流程只看不写导览**：4 章 17 步替换 0.7.0 六步教程；欢迎 / 收尾为居中章节卡与四章地图；其余为页边批注，不做全屏拦截，点击或 Tab 接管后折叠为「继续导览」胶囊；SVG 遮罩按目标实测四角圆角挖空并绘制 2px 高亮；目录可跳章 / 跳过本章；目标缺失 1.8s 提醒重试 / 上一步 / 下一步，`install-pwa` 可选自动跳过；系统弹窗 / 锁屏 / 冲突 / 远端更新暂停并隐藏；不调用保存 / 发布 / 换主题，不发起教程自己的网络请求；进度只写 `localStorage["colophon.tour.v2.<owner>/<repo>"]`，旧 v1 不迁移。
- **门禁与边界**：Core / MCP / Web typecheck + tests + build、strict unused；`copy-lint` 0 FAIL / 0 WARN；layout check `1440x900` exit 0 / no findings，`390x844` 仅 `hero-fold` 豁免；真实生产浏览器与 Colophon MCP 只读回归按 AGENTS §5.1 记录；Windows / Edge / Firefox / Safari 与 VoiceOver 真机边界如实写入验收文档。
