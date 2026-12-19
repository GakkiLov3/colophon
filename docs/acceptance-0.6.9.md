# Colophon 0.6.9 验收记录 — 主题能力目录、Landing / App 主题功能清单与公开前打磨

- 日期：2026-12-19
- 范围：v0.6.x 最后一个版本；不新增主题（仍是 11 套可选主题 + 模板、12 套同内容示例站），不新增业务后台。交付主题能力目录单一来源、主题定位与能力元数据、Core / MCP / Web 全链路展示、落地页与工作台可展开双语功能清单、新手引导、主题能力总表与升级恢复文档，以及最后的可访问性 / 中文化 / 文案检查。
- 生产地址：<https://colophonapp.pages.dev/>；最终 Web 部署预览 `https://69e3c12d.colophonapp.pages.dev`（别名生产）；MCP 生产产物 `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs`。

## 1. 交付内容

### 1.1 主题能力目录（`colophon-themes` 单一来源）

- 新增 `colophon-themes/capabilities.json`（单一来源）：17 项能力，每项含 `key`、中文 / 英文 `label` 与 `description`、`tier: "floor" | "extra"`。
  - **地板能力（11 项，所有主题与模板必须提供）**：`archive` 双时间线归档、`tags` 文章标签、`search` 站内搜索、`share` 分享与二维码、`github.cards` GitHub 卡片增强、`notes` 小笺热力图、`projects.detail` 作品详情、`katex` KaTeX 公式、`pagination` 分页、`jsonld` JSON-LD、`shareImage` 分享图。
  - **额外能力（6 项，可选、不强制、不按数量排序）**：`themeColor` 主题色相、`toc` 文章目录、`readingTime` 阅读时间、`readingMode` 沉浸阅读、`wordCount` 字数统计、`banner` 首页横幅。
  - 明确排除且不进入目录 / 界面：评论、留言板、友链、动态 / 说说、独立相册页、赞助 / 打赏、番剧 / 游戏 / 书单 / 影视追踪。
- `themes.json`：11 套主题全部补齐定位标签 `role` / `roleEn`（轻量经典、功能旗舰、轻盈手作风、中文极简双栏写作、构成主义作品集、现代开发者作品集、安静极简博客、复古高对比个人站、终端等宽风格、极简黑白、极简博客）与 `capabilities`（与各主题 `.site.json#capabilities.provides` 完全一致）；不打乱既有顺序（`fuwari, sphere, cactus, firefly, gyoza, whono, constructa, starfolio, misthaven, zaggonaut, multiterm`）。
- `scripts/check-theme.mjs`：静态校验增强——严格校验 `capabilities.json`（非空数组、对象、唯一非空 key、双语 label / description 非空、tier 仅 floor / extra、至少一项 floor）；`capabilities.provides` 只能引用已登记 key；所有 `tier: floor` 能力必须齐全；非 `template` 主题必须在 `themes.json` 注册，`dir`、`role`、`roleEn`、`capabilities` 与 `.site.json` 同步；`themes.json` 不得包含 `template`。
- 主题仓文档：`THEMES.md` 新增「主题能力目录（0.6.9）」章节；`README.md` / `README.zh-CN.md` 增加能力目录说明。
- 验证：`pnpm sync:kit:check` 五主题 + 模板各 29 个共享文件逐字节一致；`node scripts/check-theme.mjs all`（`pnpm check:theme all`）11 套主题 + 模板 root / `/demo/` / katex-disabled / empty-state 全 PASS；Theme Contract CI run `50467524992`（`colophon-themes@8ee4378`）全成功；复审后提交 `5d04740`（checker 严格校验目录条目 + 中文 README 段中文化）并推送，同源 CI 见 §3。

### 1.2 Core / MCP

- `core/src/themes.ts`：`ThemeInfo` 增加可选 `role`、`roleEn`、`capabilities`；`getThemeRegistry` 规范化返回这些元数据；新增 `ThemeCapabilityInfo` 与 `getThemeCapabilityCatalog(gh, owner, repo, branch)` —— 从 `colophon-themes/capabilities.json` 严格解析：非空数组、唯一非空 key、双语 label / description 必填、tier 只能 floor / extra 且至少一项 floor；任何缺失 / 重复 / 未知枚举均抛受控 `CoreError("invalid_manifest")`，不再静默丢弃条目。
- `mcp/src/session.ts`：`list_templates` 同时读取能力目录，每个主题新增 `positioning` / `positioningEn`，顶层新增 `capabilityCatalog`（17 项，含 `tier`）；不泄露仓库路径 / `dir`。
- 版本与契约：`mcp/package.json`、`mcp/src/config.ts`、`mcp/src/server.ts`（中英文 instructions）、`mcp/test/server.test.ts` 更新为 `0.6.9`；MCP 保持 **16 个工具**；`set_theme` 描述含 `fuwari、firefly、gyoza、whono、constructa、starfolio、misthaven、zaggonaut、multiterm、cactus、sphere`。
- 自动门禁：Core 24 files / **290 tests passed**，MCP 4 files / **70 tests passed**（`fake-github` 增加 `capabilities.json` 与 `themes.json` 定位 / 能力，server 测试断言 `capabilityCatalog` 与 `positioning`）；Core / MCP / Web 三包 `tsc --noEmit` 与 `tsc --noEmit --noUnusedLocals --noUnusedParameters` 全部 exit 0（Core 新增 2 个 `getThemeCapabilityCatalog` 正向 / 负向测试）。
- 生产 standalone：`mcp/dist/colophon-mcp.mjs`、`web/public/mcp/colophon-mcp.mjs`、`web/dist/mcp/colophon-mcp.mjs`、`~/.config/colophon-mcp/server.mjs`、生产 `/mcp/colophon-mcp.mjs` SHA-256 全部为 `f3be93e4898daad0d89f5407e41a9e247e5803d0ddce6cb0d7591f11e311754c`；`--version` 输出 `0.6.9`；已执行 `magpie library sync`（成功）。

### 1.3 工作台 Web

- `web/src/lib/useApp.ts`：`ensureThemes()` 并行读取 `getThemeRegistry` 与 `getThemeCapabilityCatalog`；二者分别 `Promise.allSettled`，一边失败不影响另一边，且用 `themeCapabilitiesLoaded` 单独记录目录加载状态——目录瞬时失败时不会锁死整个会话，下次进入 Theme / Setup 会重试；`AppApi` 公开 `themeCapabilities`。
- Theme 页：主题卡新增定位标签（英文界面用 `roleEn`，不再出现中文全角冒号）；每张卡带原生 `<details className="theme-features">`（summary 44px 高、键盘可聚焦、Enter 展开；`::after` 自绘 2px 箭头，收起 45°、展开 -135°，不依赖被 `display:flex` 隐藏的原生 marker）列出该主题提供的能力——**地板**与**额外**用不同胶囊标签，按地板在前、额外在后排序，中英双语名称与说明；卡片上方增加提示「主题决定外观与附加功能，内容与链接换主题不丢。」。
- Setup / 建站页：主题按钮显示定位标签；选中主题下方实时展示「这套主题提供的能力 · <主题名>」完整清单（当前选择为 Fuwari 时 15 项 = 11 地板 + 4 额外）与同一保留内容提示。
- Overview 概览：新增「第一次使用？按这四步来」引导卡——①选主题建站（外观与附加功能、随时可换）②写作与草稿本机优先（刷新 / 断网不先丢到远端）③发布 ≈ 一次 commit + Actions 自动构建上线、冲突不覆盖远端 ④Chrome / Edge 地址栏安装 PWA、断网重开写本地草稿、旧站「更新主题文件」升级；纯语义 `<section aria-labelledby>` + `<ol>`。
- 样式（`web/src/styles.css`）：新增 `.theme-features`、`.theme-cap-list`、`.theme-cap--floor/.theme-cap--extra`、`.theme-role`、`.theme-preserve-notice`、`.theme-selected-caps`、`.onboarding-card`；`prefers-reduced-motion` 下取消 hover 位移（并保留箭头方向状态）；明暗变量复用现有设计 token，无新增全局配色。
- 自动门禁：Web typecheck 通过；`web/test` **100 tests passed**；`pnpm --filter @colophon/web build` 通过；SW `node --check web/dist/app/sw.js` 通过（缓存 `colophon-shell-9f36f3c07ea8`，40 files / 2559.0 KiB）；`copy-lint dist/index.html --kind software` 0 FAIL；三包 strict unused 通过。

### 1.4 Landing 落地页

- `web/index.html` 主题区文案更新：共享搜索、分享 / 二维码、GitHub 卡片与小笺是每套主题的地板，可展开卡片查看定位与功能清单；保留换主题不丢内容与链接说明。
- 11 张主题卡改为 `<article class="theme-card" data-theme-id="…">`：截图与名称/定位链接包在 `.theme-card-link`，下方新增原生 `<details class="theme-features">`（summary 双语「功能清单（N）」/「Features (N)」），每项能力按 `lf-floor` / `lf-extra` 分类、双语名称与说明（共 **144** 个能力条目，其中地板 121、额外 23），不改变主题顺序与截图加载属性。
- 样式：新增 `.theme-card-link`、`.theme-features`、`.lf-list`、`.lf-tier`、`.lf-floor/.lf-extra`；summary 44px、hover / open 主色、focus-visible 2px 外框、自绘 `::after` 箭头随展开旋转（收起 45° / 展开 -135°）；prefers-reduced-motion 下取消 hover 位移与截图缩放。
- 浏览器（ego-browser，生产 `https://colophonapp.pages.dev/?v=069a`，1440×900，CDP 禁缓存）：
  - 11 张卡、11 个 `<details>`、144 个能力条目；定位文本依次为轻量经典、功能旗舰、轻盈手作风、中文极简双栏写作、构成主义作品集、现代开发者作品集、安静极简博客、复古高对比个人站、终端等宽风格、极简黑白、极简博客。
  - 点击第一张卡 summary 后 `open=true`、15 项能力可见、summary 高 44px；对第二个 summary `.focus()` + Enter 可展开（`open=true`、activeElement=SUMMARY）；`sw=cw=1440`。
  - 英文环境（locale=en）定位变为 Lightweight classic / Feature flagship / Light hand-crafted，说明句为 `Shared search, share / QR, GitHub cards and notes are floors of every theme`；390×844 下 `sw=cw=390`、11 张卡、单卡宽 342、无横向溢出。
  - 截图：`docs/acceptance-0.6.9/landing-capabilities.png`（首卡已展开）。

### 1.5 生产工作台真实浏览器验收（ego-browser）

- **Theme 页**（生产 `/app/#/theme`，已登录并打开 `GakkiLov3/colophon-multiterm`，1440×900）：
  - 标题「主题 · Colophon」；主题卡 **11** 张，定位依次轻量经典、极简黑白、极简博客、功能旗舰、轻盈手作风、中文极简双栏写作、构成主义作品集、现代开发者作品集、安静极简博客、复古高对比个人站、终端等宽风格（顺序与 `themes.json` 一致）；`<details>` 11 个、能力条目 144 个；保留内容提示文本正确；summary 高 44px；`sw=cw=1440`。
  - 展开 Fuwari 后 15 项能力可见，首项「地板 | 双时间线归档 | 文章与作品各一条时间线，纯归档、不提供筛选器。」。
  - 英文 locale：定位为 `Lightweight classic` / `Minimal monochrome` / `Minimal blog`（无中文全角冒号）；提示为 `Themes change appearance and extras; your content and links are kept when you switch.`；summary `Features (15)`；390×844 下 11 张卡、`sw=cw=390`。
  - 截图：`docs/acceptance-0.6.9/app-theme-capabilities.png`。
- **Setup 建站页**（临时清除本地已记住站点后重新进入生产 `/app/`，真实登录身份根仓库与默认项目站均不可连接，进入 `phase=setup`）：
  - h1「给你的网站取个地址」；等待主题列表后 11 个主题按钮：Fuwari、Astro Sphere、Astro Cactus、Firefly、Gyoza、Whono、Constructa、Starfolio、Misthaven、Zaggonaut、Multiterm；前 5 个定位为轻量经典、极简黑白、极简博客、功能旗舰、轻盈手作风。
  - 选中 Fuwari 时显示「这套主题提供的能力 · Fuwari」：**15** 项（11 地板 + 4 额外），首项双时间线归档说明与 Theme 页一致；保留内容提示存在；无横向溢出（窗口宽 2044 时 `sw=cw=2044`）。
  - 截图：`docs/acceptance-0.6.9/app-setup-capabilities.png`。未点击「创建站点」等写操作（只读验证）。
- **Overview 概览**（生产 `/app/#/`，同一登录站点）：h1「林小满」；`.onboarding-card` 含四步引导 4 个 `<li>`，文本包含「第一次使用？按这四步来」「草稿优先保存在本机」「更新主题文件」等关键说明。

### 1.6 生产 MCP 只读回归

- 从生产下载 `/mcp/colophon-mcp.mjs` 并核对 SHA-256 `f3be93…754c`（与本地一致）；SDK stdio 客户端以 `GITHUB_TOKEN`（`gh auth token`，未打印）连接：
  - `serverVersion=0.6.9`，`tools/list` **16** 个工具不变。
  - `list_templates`：11 个主题、`capabilityCatalog` **17** 项（floor 11 / extra 6）；Firefly `positioning=功能旗舰`、`positioningEn=Feature flagship`、`capabilities.provides` 16 项；列表不含 `dir`。
  - `validate` 站点 `GakkiLov3/colophon-multiterm`：`ok=true, errors=0, warnings=0, issues=[]`。
  - 12 套示例站 `get_site` 全部成功：`colophon-demo/fuwari/firefly/gyoza/whono/constructa/starfolio/misthaven/zaggonaut/multiterm/cactus/sphere` 主题分别为 `fuwari/fuwari/firefly/gyoza/whono/constructa/starfolio/misthaven/zaggonaut/multiterm/cactus/sphere`，`profile.name=林小满`，`total=57`（17 文章 + 5 作品 + 35 小笺）。
- 生产 Web `/changelog.json` 首条为 `0.6.9`（主题能力目录与公开前打磨）；Landing 与 Theme / Setup 页均加载生产最终 bundle（最终预览 `https://69e3c12d.colophonapp.pages.dev`）。

### 1.7 回归与文档

- 既有 0.6.8 生产只读全量脚本 `docs/acceptance-0.6.8/verify-live.mjs` 在 0.6.9 部署后重跑：**1306 passed / 0 failed**（12 站 16 条路由、搜索 / 分享 / 小笺 / 归档 / 双语 / 404 / 唯一 h1 / credit / RSS / robots / sitemap / MCP 版本等全部回归通过）。
- 新增 `docs/theme-capabilities.md`：17 项能力总表（地板 11 + 额外 6，含中英双语说明）、11 套主题定位与能力矩阵（选择理由、额外能力逐项列出）、地板 vs 额外怎么选、公开前使用说明（新手四步、本机草稿、发布、PWA 安装、旧站「更新主题文件」升级与失败恢复、文档中文化与无障碍巡检）。
- `README.md` / `README.zh.md`、`AGENTS.md §8`、`PLAN.md`（修订行、当前版本、历史版本、0.6.9 交付行）、`docs/README.md` 索引、`web/public/changelog.json` 同步 0.6.9；`docs/README.md` 增加 `theme-capabilities.md` 与 `acceptance-0.6.9.md`。
- `web/src/lib/feedback.ts`、`mcp/package.json`、`mcp/src/config.ts`、`mcp/src/server.ts`、`mcp/test/server.test.ts` 版本 `0.6.9`。

## 2. 边界与已知说明

- 本次不改主题源码，不在主题仓提交新主题；`themes.json` 仍保留 11 套既有主题顺序，无新增 / 移除。
- 工作台 Setup 页只在账号没有可连接站点时出现；生产验证通过清除本页 `colophon.site` 后真实进入 Setup 页完成，只读未创建站点；Theme 页验证使用已有站点 `GakkiLov3/colophon-multiterm`，不修改任何站点内容。
- 真实浏览器环境为 macOS Chromium（ego-browser）；Edge / Firefox / Windows 无实机未测（与 0.6.0–0.6.8 边界一致）。
- Landing 主题缩略图沿用 0.6.8 的 22 张 1440×900 明暗截图；本次仅新增角色标签与可展开功能清单，未改变主题外观截图。
- 原始 `layout/check.mjs` 仍为既有 Atelier 基线（未新增豁免）；`copy-lint` 为 0 FAIL / 既有文案 WARN（与 0.6.8 一致）。

## 3. 独立对抗式复审

首轮独立只读对抗式复审：**FAIL（0 High / 0 Medium / 5 Low）**，功能与生产证据均 PASS，全部 Low 已修复：

1. **[Low] 能力目录 schema 校验不严格**：`getThemeCapabilityCatalog` 原先静默跳过非法条目、checker 未校验 tier / 双语字段 / 重复 key。已改为 Core 严格校验（非空数组、对象、唯一非空 key、双语字段非空、tier 枚举、至少一项 floor），异常抛受控 `CoreError("invalid_manifest")`，新增 2 个单测（Core 288 → **290** tests）；`check-theme.mjs` 增加同一组静态校验，`fuwari --root-only` 复跑 PASS；负向测试覆盖坏 tier / 缺双语字段 / 重复 key / 无 floor / 非数组 / null。
2. **[Low] `<details>` 缺少可见展开箭头**：`display:flex` 隐藏了原生 marker。落地页与工作台 `.theme-features summary` 改为 `list-style:none` + 隐藏 `::-webkit-details-marker` + 自绘 `::after` 箭头（45° → 展开 -135°，`prefers-reduced-motion` 下不依赖过渡）；生产浏览器复核 computed `content:""`、2px 边、展开后 `matrix(-0.707…)` 旋转，截图已重拍。
3. **[Low] 主题仓中文 README 段落未中文化**：`README.zh-CN.md` 的“主题能力目录”段改为中文；与 checker 严格校验一起提交 `colophon-themes@5d04740` 并推送。
4. **[Low] 验收文档构建证据与最终构建不一致**：最终构建 SW 缓存更新为 `colophon-shell-9f36f3c07ea8`；生产 MCP 最终 SHA-256 更新为 `f3be93e4898daad0d89f5407e41a9e247e5803d0ddce6cb0d7591f11e311754c`（加入 Core 严格校验后重建并重新同步 `mcp/dist`、`web/public/mcp`、`web/dist/mcp`、`~/.config/colophon-mcp/server.mjs` 与 `magpie library sync`）；最终 Web 预览更新为 `https://69e3c12d.colophonapp.pages.dev`；重拍 `landing-capabilities.png`（带箭头、首卡展开）与 `app-theme-capabilities.png`（最终 UI，无旧“定位：”前缀、带箭头）。
5. **[Low] 能力目录瞬时失败后同会话不重试**：`ensureThemes()` 现在分别追踪 `themes` 与 `themeCapabilitiesLoaded`，目录失败不标记已加载，保留空目录但下次进入 Theme / Setup 重新请求；主题列表已有且目录已加载时才提前返回。

复审修复后重跑：Core 290 tests、MCP 70 tests、Web 100 tests、三包 typecheck / strict unused、Web build / SW `node --check`（缓存 `colophon-shell-9f36f3c07ea8`）、Fuwari checker `--root-only`；生产浏览器复核落地页 11 卡 / 144 条能力 / 箭头旋转 / summary 44px，工作台 Theme 11 卡 / 144 条能力 / 中文定位无旧前缀；生产 MCP `0.6.9`、16 tools、catalog 17、validate ok、12 站 total 57；生产 `verify-live.mjs` 在最终部署后重跑：**1306 passed / 0 failed**。

闭环复审（独立只读）：**PASS** —— 5 项 Low 全部关闭、未发现回归；复核确认 Core 严格校验与 7 组负向单测、checker 静态校验（`fuwari --root-only` PASS）、箭头 CSS 在落地页与工作台均已上线、中文 README 段落、生产 `/changelog.json` 首条 `0.6.9`、生产预览 `69e3c12d`、SW 缓存 `colophon-shell-9f36f3c07ea8`、四处本地与生产 MCP SHA 全部一致（`f3be93…754c`）、Theme Contract CI `50467524992`（`8ee4378`）与 `50468738695`（`5d04740`）均 completed/success、`ensureThemes` 目录失败独立重试；唯一非阻塞小注为工作台 `prefers-reduced-motion` 未显式 `transition:none`，不影响箭头状态或可访问性，记录为已知非阻塞残余。

**0.6.9 已交付。** 主题能力目录（`capabilities.json` 17 项：11 地板 + 6 额外，双语名称与说明）、checker 严格校验、`themes.json` 11 套主题定位与能力登记、Core / MCP `capabilityCatalog`、落地页与工作台 Theme / Setup 可展开双语功能清单（旋转箭头、原生 `<details>`、44px 点击区、键盘可达、地板 / 额外标签、换主题不丢内容与链接）、Overview 新手四步引导、`docs/theme-capabilities.md` 与全部文档同步均已完成；真实生产浏览器（Landing / Theme / Setup / Overview）、生产 HTTP 回归 1306/0、生产 MCP 0.6.9（16 tools / 17 目录 / 12 站 total 57 / validate ok）、独立对抗式复审 FAIL→PASS 全部通过。主仓版本、changelog、README、AGENTS、PLAN 与 MCP standalone 同步完成；发布记录见 annotated tag `v0.6.9` 与 GitHub Release。至此 0.6.x 全路线（0.6.0–0.6.9）交付完毕，下一阶段为 1.0 公开准备（长期候选，不新增主题）。
