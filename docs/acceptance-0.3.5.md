# Colophon 0.3.5 验收记录

> 文档状态：历史记录（对应版本快照）；当前定位与有效规则以 [AGENTS.md](../AGENTS.md)、[PLAN.md](../PLAN.md) 为准，文档索引见 [docs/README.md](./README.md)。

> 这个文件保留 0.3.5 的**可复现证据**：命令、结果、线上地址与构建 run。
> 契约在 [AGENTS.md](../AGENTS.md) §8，主题契约总表在 [colophon-themes/THEMES.md](https://github.com/GakkiLov3/colophon-themes/blob/main/THEMES.md)。

## 0. 交付物

| 项 | 地址 / 标识 |
|---|---|
| 应用 | <https://colophonapp.pages.dev/app/>（本次部署 <https://86b5663e.colophonapp.pages.dev>） |
| 主题仓 | <https://github.com/GakkiLov3/colophon-themes>（共享实现 + 检查器 + 模板） |
| 最小合规模板仓 | <https://github.com/GakkiLov3/colophon-theme-template>（GitHub template repo） |
| 模板演示站 | <https://gakkilov3.github.io/colophon-theme-template/> |
| 生产验收站 | <https://gakkilov3.github.io/colophon-035-test/>（完整换主题 / 内容验收）<br><https://gakkilov3.github.io/colophon-035-final/>（修复后全新创建，run `49339912809`） |

本次实现对应的主要 commit：

- `colophon-themes`：`c6ccdc6`（共享 kit / 多语言 / 三套主题接入）、`56c3732`（CI pnpm 版本）、`b74a6ab`（模板 pnpm allowBuilds）
- `colophon`：`837be8b`（能力目录的应用过滤与 112 项 core 测试）；本文件所在 commit 为验收文档
- `colophon-theme-template`：从 `themes/template` 拆出的独立模板仓；后续追加 `pnpm-workspace.yaml` 与 Pages 演示 workflow

## 1. 本地可复现检查

```bash
cd colophon-themes
pnpm sync:kit:check
pnpm check:theme all
```

结果：

- `pnpm sync:kit:check` → `checked cactus/fuwari/sphere/template (13 files)`，exit 0
- `pnpm check:theme all` → 四套主题全部 `root build (/)` + `subpath build (/demo/)` PASS，检查了 manifest / routes / languages / capabilities、必需页面、`src/_colophon` 字节一致、i18n、关于页读 `spec/about.md`、head（canonical / 单 JSON-LD / og:image / theme-color / `h1=1` / `</html>`）、语言目录与页脚切换链接、404 无重定向、通用 Markdown 与样式、微信纯文本社交、文章 + 作品双时间线。

负向检查（临时复制主题目录，检查后已清理）：

| 故意破坏 | 结果 |
|---|---|
| 删除 `src/pages/archive.astro` | exit 1，指出 `缺少必需页面文件：src/pages/archive.astro 或 src/pages/archive/index.astro` |
| 关于页写死文案、不读取 `spec/about.md` | exit 1，指出对应 `src/pages/about/index.astro` |
| 修改 `src/_colophon/i18n.ts` 造成漂移 | exit 1，指出 `src/_colophon/i18n.ts` 与 `_shared/i18n.ts` 不一致 |

应用侧：

```bash
cd colophon/core && pnpm test && pnpm typecheck
cd ../web && pnpm typecheck && pnpm build
```

- core：9 个测试文件、112 个测试全部通过；`tsc --noEmit` 通过
- web：`tsc --noEmit` 通过；Vite 构建成功（只有既有的大 chunk 提示）

主题 `astro check`：

- Cactus / Sphere / Template：0 errors
- Fuwari：0 errors for 0.3.5 新增代码；仍有一个改动前就存在的 `Navbar.astro` → `<LightDarkSwitch client:only="svelte">` 类型报错（运行时和线上发布均正常，未在本次扩大范围修改）

## 2. 对抗式验收

每个子阶段都由独立 subagent 做对抗式验收，发现问题后修复并复审：

| 子阶段 | 发现 | 处理 | 复审 |
|---|---|---|---|
| 1. 共享 kit / 三主题接入 | 非默认语言页的页脚切换链接被构建脚本二次补 base（`/en/`、`/demo/en/demo/`） | `build-multilingual.mjs` 保护语言切换器 nav；检查器改为逐语言、逐页面（index + archive）精确校验目标 href | PASS |
| 2. 能力目录 | 未发现阻断问题 | — | PASS |
| 3. 检查器 / 模板 / CI | `themes.json` 模板预览缺失、模板目录混入 dist/.astro/node_modules、CI 未覆盖模板 | 增加 1720×1334 `previews/template.png`、`.gitignore`、模板 lockfile、CI matrix；检查器加锁防并发 fixture 互踩 | PASS |

对抗验证还覆盖了：协议相对 URL / `javascript:` / `data:` 分享图回退、`/demo` 与 `/demo/` canonical 归一化、Satteri 与 remark 两种 Markdown 管线、微信不生成 `<a>`、未知社交平台通用图标、图片尺寸与 `..` 路径穿越。

## 3. 生产环境验收（ego-browser + GitHub Actions）

创建流程（真实浏览器）：GitHub 登录 → 子路径新建 `colophon-035-test` → 选择 `Colophon Starter` 主题 → 创建。首次构建 `run 49334944115` 因模板缺少 pnpm `allowBuilds` 失败；修复模板 `pnpm-workspace.yaml` 后同一仓库推送，`run 49335312063` 成功并部署。

修复后再从零创建第二个站 `colophon-035-final`（同一真实浏览器流程，选择 `Colophon Starter`）：`run 49339912809` 的 build + deploy 均 success，线上首页 200，`h1=1`、canonical、JSON-LD 正常。

线上路由审计（ego-browser，访问带 cache-bust 参数）：

| 路径 | 结果 |
|---|---|
| `/` | 200，`h1=1`，canonical，1 条 JSON-LD，og:image |
| `/posts/hello-world/` | 200，`h1=1`，canonical，1 条 JSON-LD |
| `/posts/colophon-kit-live/` | 200，2 个 Admonition、1 个 GitHub 卡片、1 个 Spoiler、1 个 16:9 YouTube iframe |
| `/projects/` `/about/` `/archive/` `/tags/` | 200，`h1=1`，canonical / JSON-LD / og:image 完整 |
| `/archive/` | 同时存在 `data-timeline="posts"` 与 `data-timeline="projects"` |
| `/en/` `/en/about/` `/en/archive/` | 200，`<html lang="en">`，canonical 带 `/en/` |
| `/404.html` 与不存在的路径 | 1 个 `h1`；不出现 `navigator.languages` 重定向；URL 不被加语言前缀 |
| `/rss.xml` `/robots.txt` `/sitemap-index.xml` | 200；robots `Sitemap:` 指向带 `/colophon-035-test/` base 的 sitemap |

语言切换（线上）：在 `/en/...` 页读取 `[data-colophon-language-switcher]` 的链接，默认语言目标为 `/colophon-035-test/...`，没有 `/colophon-035-test/en/...` 或重复语言前缀。

换主题（同一生产站，真实浏览器操作 + 每次 Actions run 成功）：

| 主题 | run | 线上审计 |
|---|---|---|
| Colophon Starter | `49335312063` | 2 种语言；路由 / 404 / 语言切换通过 |
| Fuwari | `49336308261` | 4 种语言（zh_CN / zh_TW / en / ko）；archive 双时间线 |
| Astro Cactus | `49336880196` | 2 种语言；archive 双时间线 |
| Astro Sphere | `49338020006` | 2 种语言；archive 双时间线 |

切换后文章、作品、关于页与设置均保留；主题选项按能力显示：Fuwari 出现「数学公式（KaTeX）」，Cactus / Sphere / Template 不出现。

设置保存（真实浏览器）：在 `colophon-035-final` 的主题页把主题色改为 210 并「保存设置」→ commit `f24e88c` → `run 49340565463` success；线上首页 `<html style="--theme-hue: 210;">`。

生产社交 fixture（GitHub API 写入测试站内容后 trigger build）：

- 首页与页脚共 2 个微信项：`data-social="wechat"`，显示 `colophon_live_wechat` 纯文本，**没有** `<a>`，含共享 SVG
- Steam 与未知平台：`data-social="steam"` / `data-social="link"`，均使用共享 SVG 图标

模板独立演示站：

- <https://gakkilov3.github.io/colophon-theme-template/> 200，`</html>` 收尾；canonical / hreflang / `/en/` 正常

## 4. 已知边界

- 生产验收使用现有 GitHub 账号 + 子路径站；根路径站仍由账号原有的静态站占用，未覆盖。
- GitHub Pages CDN 约 10 分钟缓存，验收访问均加 query 参数避免旧缓存。
- Fuwari `astro check` 的既有 Navbar client directive 类型报错见 §1，不影响构建、发布与线上渲染。
