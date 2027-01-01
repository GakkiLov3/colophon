# Colophon Web — 落地页与工作台规范（从根 AGENTS.md §9 拆出）

> 通用架构铁律、安全边界与主题契约见根 [AGENTS.md](../AGENTS.md)。本文件中的约束在 `web/` 范围内同等强制；各项视觉、对比度、字号、PWA 与守卫细节已由 `web/test/*.test.ts` 与 `scripts/check-landing.mjs` 自动化断言，本文只保留架构与产品级不可违背约束。

## 落地页与视觉（§9）

- **入口与回调**：根地址 `/` 是静态落地页（不加载 React）；应用在 `/app/`，hash 路由不变。OAuth 回调固定为 `https://colophonapp.pages.dev/`；`<head>` 内联脚本在首屏前完成 `?code=` / `?error=`（按 `admin.` state 区分 `/admin/stats/` 与 `/app/`）及 `/#/...` 转发、设定语言与明暗，并设置重定向标记阻止底部统计脚本在 OAuth 回调页执行——不要挪到 body 末尾。登录按钮指向 `/app/?signin=1`，不直连 GitHub。
- **双语与明暗**：Landing 每段用 `data-l="zh"` / `data-l="en"`，`<title>` / description 在底部 `META` 表同步更新，手动切换写 `localStorage["colophon.locale"]`。明暗默认跟随系统，写 `localStorage["colophon.mode"]`，新增区块须同时覆盖 `:root` 与 `html[data-theme="dark"]`。主色锁定 Atelier 浅色深绿 `#275c48` 与深色薄荷 `#a4d8b6`（`atelier.css` 覆盖 `styles.css` 基础层），不加第三主色、不用紫色。
- **主题卡与截图**：11 套主题各保留浅/深两张 1440×900 实际示例站截图 `web/public/landing/theme-<id>-{light,dark}.png`（抓图前清 `localStorage`，不含 token、真名或他人仓库），均须被落地页引用且切换无位移。11 张主题卡分别链接 `colophon-<id>`；`colophon-demo` 仅作 hero「看一个真实站点」验收入口，不绑定为主题卡目标。
- **版式与可访问性**：1440×900 下一屏一段、1200px 版心、交互目标 ≥44px；静态容器不做 hover 抬升，装饰编号只用于真实序列，不做滚动视差或自动轮播。字号统一使用 `rem` / type token 且下限 `0.75rem`（12px），满足对比度与 `prefers-reduced-motion` / `prefers-contrast: more` / `forced-colors: active`（由 `web/test/design-tokens.test.ts` 锁死）。
- **模态与焦点**：`ConfirmDialog` 危险操作默认聚焦取消、确认用 `.btn-danger-solid`；冲突弹窗默认聚焦「稍后处理」；`Modal` 设初始焦点，Esc 关闭并归还焦点；hash 切换把焦点移到 `main#main-content`，不抢保存锁 / 冲突 / 教程焦点。
- **验收门禁**：改动落地页必跑 `pnpm verify`（含 `scripts/check-landing.mjs`）；版式或文案改动后额外按 `design-taste-frontend` 技能跑 `copy-lint`（0 FAIL / 0 WARN）与 `layout/check`（1440×900 无 findings、390×844 仅允许 `web/.taste-skill/waivers.json` 登记豁免，最多 5 条且理由 ≥12 字）。部署命令：`cd web && pnpm exec wrangler pages deploy dist --project-name colophonapp`。

## 工作台运行、导航与发布安全约定

- **安全 / 数据 / 发布**：资源 URL 仅 `/...` 与 `http(s)`，导航 / 联系额外允许 `mailto:`（与 `core/src/url.ts` 同规则）；WYSIWYG 颜色与字号须严格白名单校验，防止 CSS 注入。所有 JSON 边界抛受控 `CoreError`，不允许裸 `TypeError`。上传拒绝 SVG、提交前即校验 5MB 上限与真实魔数，冲突重试不覆盖同名文件；GitHub 客户端不向第三方 origin 发 token。存在未发布小笺草稿时一律阻止换主题 / 更新主题文件；写操作（发布、换主题、回退、上传、刷新、切站）均受 `busyRef` 互斥保护；所有构建轮询必须有总超时上限，已成功提交不得误报失败。
- **离开确认 / 保存锁 / 历史导航**：六个表单（Post / Project / Profile / Notes / Site / Theme）站内离开必须走应用内「取消 / 放弃并离开 / 保存并离开」弹窗；`UnsavedGuardStore.isBlocking = dirty || pending || saving`，共享 in-flight promise，接受远端不得当已保存离开；关闭 / 刷新保留原生 `beforeunload`。保存并离开期间对 `.app` 除 `.conflict-backdrop` 外的直接子元素设 `inert`。浏览器前进 / 后退优先用 Navigation API `currentEntry.index`（配合 `history.state.__colophonGuardIndex`），不用 `replaceState` 篡改历史条目，绝不连续 `history.back()` 带出应用。
- **更新日志 / 反馈 / 顶栏**：`web/public/changelog.json` 是版本记录唯一来源（中英倒序），与 `APP_VERSION` / `package.json` 同步；一次性 OAuth 标记仅在 ready / 租约激活 / 无冲突且导览 idle 时消费。反馈仅登录后工作台可见，预览与实际 POST `GakkiLov3/colophon` issue 一致（IME composing 时 Escape 不关窗），公开上下文不含 token / 邮箱 / 草稿 / 存储内容，并提供 Security Advisories 私密入口。顶栏常驻品牌 / 站点选择器 / 帮助（左侧一次性 `StarButton`，不发 DELETE）/ 账号菜单（承载更新日志、反馈、三态外观、语言、法律链接与退出）。
- **Setup 与主题选择**：`create` / `connect` 分面切换（状态留父组件，禁 `<details>` 提示或内联主题网格）；800px 卡片、复用共享 `ThemePickerDialog`（`select` 模式草稿确认、`switch` 模式保持原样）与对比弹窗；建站/连接后 `resetHashRoute()`。
- **全流程导览**：4 章 17 步只看不写、不发网络请求；仅在首次建站（`create` 前 `app.site` 为空）成功后且租约激活、空闲、无弹窗/冲突时自动启动一次（意图仅存内存 ref，60s / 切站 / 刷新作废），并同步消费更新弹窗标记；`connect` / 登录 / 刷新 / 已有站点新建不自动弹；进度仅写 `localStorage["colophon.tour.v2.<owner>/<repo>"]`。
- **站点设置教程外链**：站点页「搜索引擎」「访问」的「查看教程 ↗」只从 `web/src/lib/guides.ts` 拼 `colophon-demo` 静态 HTTPS 链接，不发起网络请求或追踪参数。
- **桌面 PWA 与 Tauri 预览壳**：`manifest.webmanifest` 固定 `id` / `start_url` 为 `/app/`；Service Worker 仅由 `web/scripts/build-sw.mjs` 生成、作用域 `/app/`、仅生产注册，只预缓存 Vite manifest 中的 `/app/` 静态资源与字体/图标，**严禁缓存** `/api`、OAuth 回调、GitHub 响应、token、草稿、用户图片、landing 与 MCP；`install` 不自动 `skipWaiting`，更新须用户确认并走未保存守卫；`/app/sw.js` 与 `/app/index.html` 通过 `_headers` 设 no-cache；离线时 `requireOnline` 与 UI 禁用双重拦截远端操作；浏览器 token 仅存 `sessionStorage`，不引入 IndexedDB / 后台同步 / 自动发布。主仓 Tauri v2 桌面预览壳（`desktop/`）通过 `web/src/lib/desktop.ts`（`withGlobalTauri`，不增 npm 依赖）走 GitHub Device Flow + 系统钥匙串、跳过 SW 注册与浏览器兼容告警，并将外链及 `/privacy/` `/terms/` 统一转发至系统浏览器；Rust 端必须开启 `reqwest` 系统代理（`system-proxy`、`socks`、`rustls-tls-native-roots`、`rustls-tls-webpki-roots`）与单实例保护（`tauri-plugin-single-instance`），仅返回结构化错误码由前端 `desktopAuthErrorKey` 按界面语言映射，启动时通过 `leaseClaimOptions` 0 延迟接管 `Cmd+Q` 残留租约。
