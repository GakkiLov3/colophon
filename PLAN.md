# Colophon 开发计划

> `AGENTS.md` 定"为什么"和"不做什么"，本文定"先做什么、做到什么程度算完"。
> 冲突时以 `AGENTS.md` 为准。

修订：v0.3 · 2026-12-11 · 反映已上线的 0.1 与下一阶段

---

## 0. 现在的真实状态

0.1 已经上线并在真实账号上跑通：

| | |
|---|---|
| 应用 | **https://colophonapp.pages.dev** |
| 演示站 | **https://gakkilov3.github.io/colophon-demo/**（从模板生成的项目站） |
| 主题 | `colophon-theme-fuwari`（命中的是 1 套）、`colophon-theme-sphere`（只为验证抽象） |
| 能做的事 | 登录 → 建站 → 写文章 / 作品 / 资料 → 发布 → 约 50 秒后站点更新 |

一句话目标没有变：**不会命令行的学生，从打开网页到拿到自己的网址，不离开浏览器、不用终端、不超过 10 分钟。**

现在的差距不在功能，在**体感**：首屏 10–15 秒（见 §6），以及移动端和几处引导。

---

## 1. 成功判据

| 判据 | 目标 | 现状 |
|---|---|---|
| 新账号从登录到网站上线 | ≤ 10 分钟 | ✅ 实测约 3 分钟（含首次构建） |
| 首次发布后看到内容 | ≤ 3 分钟 | ✅ 54 秒 |
| 改一篇文章再发布 | ≤ 90 秒 | ✅ 47 秒 |
| 需要终端 / YAML / 装软件 | 0 次 | ✅ |
| 构建失败有中文提示 + 日志链接 | 100% | ✅ 直达 Actions |
| 换电脑 / 清缓存 | 重新登录即可继续 | ⚠️ 能继续，但需要先记住站点（已做），换浏览器仍会丢绑定 |
| 老师按 README 复现 | 30 分钟内 | ❌ 还没写面向老师的文档 |
| **打开应用看到自己的站** | **≤ 2 秒** | ✅ 冷启动 1.7s / 有缓存 0.4s |

---

## 2. 已交付（0.1）

### 2.1 产品能力

| 能力 | 说明 |
|---|---|
| GitHub 登录 / 退出 | OAuth App + 一个 Pages Function 换 token，token 只在 sessionStorage |
| 建站 | 从模板仓生成公开仓库 + 开 Pages；根地址 / 子路径二选一，实时查重名 |
| 名字被占 | 不覆盖、不静默改名；自动回退到子路径并解释原因（见 §7） |
| 回到已有站点 | localStorage 记 `owner/repo`，否则探测默认项目站名 |
| 资料 | name / tagline / avatar / bio / email / 社交链接 |
| 文章 | 列表、新建、编辑、删除；title / published / description / tags / cover + Markdown |
| 作品 | 同上，另有 link / order |
| 校验 | 发布前拦截，中文说明"哪里错、怎么改" |
| 发布 | 单次 commit → 排队 / 构建 / 部署 / 完成 四段进度 → 失败直达日志 |
| 中英切换 | 全部界面文案走字典 |

### 2.2 实测数字

| 场景 | 数字 |
|---|---|
| 发布（push → 部署完成） | **47–54 秒** |
| 首次构建 | 约 28 秒（fuwari）、32 秒（sphere） |
| 构建失败 | 旧站原样在线，坏页面从未上线 |
| API 单次往返（国内） | 0.5–1.3 秒 |
| 首屏（已登录） | **10–15 秒** ← 唯一真正的痛点 |

### 2.3 已知不足

| 问题 | 影响 | 计划 |
|---|---|---|
| 首屏（无缓存）1.7 秒 | 已修 | ✅ GraphQL 聚合 |
| 等待时只有「Loading…」 | 已修 | ✅ 骨架屏 |
| 换浏览器后找不到自己的项目站 | 已修 | ✅ 建站页可输入仓库名连接 |
| 新文章 slug 是 `post-日期-随机` | 不美观，但可改 | 0.2 从标题生成 |
| 移动端未打磨 | 手机能用但不好看 | 明确不做，1.0 再评估 |
| 面向老师的文档 | 无法交付给别人维护 | 0.1.1 补 README |

---

## 3. 路线图

### 3.1 v0.1.1 —— 性能与体感（已完成，2026-12-11）

目标：**打开应用 ≤ 2 秒看到自己的站**，而不是 10–15 秒的 Loading。

| 任务 | 做法 | 收益 |
|---|---|---|
| 项 | 状态 |
|---|---|
| 快照缓存（stale-while-revalidate） | ✅ 实测有缓存时 **487–569ms** 出现内容 |
| 骨架屏 | ✅ 无缓存时不再白屏，按最终布局占位 |
| 连接已有站点（输入 `owner/repo`） | ✅ 顺手补上，否则换浏览器找不回项目站 |
| 老师文档（根目录 README） | ✅ 跑起来、测试、部署、加主题 |
| 列表页不读正文 | ⏸ 推迟到 0.2 和 GraphQL/trees 一起做（只读 frontmatter 也得读文件，没有索引省不了请求） |

**另外修掉一个真 bug**：以前任何一次网络抖动都会 `clearToken()` 把人踢回登录页；现在只有 401/403 才登出。

验收：有缓存 ≤ 1 秒（✅ 487ms）；无缓存仍是 10–15 秒，0.2 治本。

### 3.2 v0.2 —— 主题与内容（进行中，2026-12-11）

| 任务 | 状态 |
|---|---|
| 主题选择器（建站时） | ✅ 读 `themes.json`，带演示站链接 |
| 换主题（建站后） | ✅ 主题文件替换 + 内容迁移到新主题的目录 |
| 切换不丢内容 | ✅ fuwari ⇄ sphere 双向验证，文章、作品、资料都在 |
| 图片上传 | ✅ 头像/封面上传到 `public/uploads/`，返回站内路径 |
| 站点选项 | ✅ 主题色 hue 写入 `src/data/site.json`，页面渲染读它 |
| 连接已有站点 | ✅ 0.1.1 已做 |
| 请求治本（9 次 → 2–3 次） | ✅ 一次 GraphQL 拿用户/站点/全部内容，Actions 并发查询 |
| 3 套主题 | ✅ Fuwari / Astro Sphere / Astro Cactus |

#### 真实浏览器验证（colophon-v2）

- 在应用里从 Fuwari 切到 Astro Sphere：构建成功，文章 `hello-world` 与作品都还在，站点标题变成 `Home | Astro Sphere`
- 再切回 Fuwari：构建成功，文章出现在 `/posts/hello-world/`，标题变回「你的名字」
- 上传一张 64×64 PNG：仓库多出 `public/uploads/mxil492h-4v9mv.png`（站点上 200，7853 字节），profile 的 avatar 变成 `/uploads/...`
- 主题色设为 345：`src/data/site.json` 变成 `{"themeColorHue":345}`，页面计算样式 `--hue: 345`、`--primary: oklch(.7 .14 345)`
- 冷启动（清空快照）用 performance entries 量：**2 个请求、1.7 秒**（`/graphql` 1256ms + `/actions/runs` 757ms 并发）
- 有缓存打开：**432ms**

- 第三套主题 Astro Cactus（Astro 7 + Tailwind 4 + pagefind）：建站 30 秒、构建成功，首页、`/projects/` 都以 `/colophon-cactus/` 子路径正常渲染；应用的主题页同时列出三套主题
- 0.2 结束时的主题目录：`themes.json` 三行，加第四套只需要再放一个目录

#### 0.2 踩到的坑

1. **换主题不会删旧主题的文件**：fuwari 的 `src/pages/posts/[...slug].astro` 留在 sphere 仓库里，导致 Rollup 找不到 `astro-icon`。修法是按"所有主题的文件并集 − 新主题文件 − 内容目录"删除，并且只删仓库里真实存在的路径（否则 422 BadObjectState）。
2. **sphere 的 projects 要求 `published`**：Colophon 契约里项目没有日期，迁移后 `Invalid date`。改成 optional，并给排序、卡片、文章页加空值保护。
3. **旧站点仍用旧 workflow**：colophon-demo 是旧模型建的，换主题后还是 pnpm-only 的 workflow。已迁移到骨架仓的通用 workflow。
4. **主题没声明 pnpm 版本**：cactus 的 package.json 没有 `packageManager`，`pnpm/action-setup` 直接报 "No pnpm version is specified"。已补上 `pnpm@11.28.5`；这是上架主题的硬性要求。

### 3.3 v0.3 —— Agent 契约（约 1–2 周）

| 任务 | 说明 |
|---|---|
| 每个学生仓内置 `AGENTS.md` | 内容在哪、字段是什么、怎么发布、常见错误怎么修（零基础设施，价值最大） |
| `colophon-mcp` | `get_site` / `validate` / `publish` 优先，写操作最后 |
| Device Flow 登录 | 给 CLI / MCP 用，复用同一个 OAuth App |

验收：在 Claude Code / Cursor 里说"帮我加一篇文章"，能跑通并发布。

### 3.4 v0.4 —— 打磨（约 1–2 周）

发布历史与一键回滚（git 本身就有历史）、错误文案全量中文化、新手引导、离线壳、首屏性能复测。

### 3.5 v1.0 —— 公开

6+ 主题、完整文档、版本升级路径、迁移说明（学生随时可以整包带走）。

---

## 4. 架构（现状）

```
Colophon/
├── AGENTS.md              决策记录
├── PLAN.md                本文
├── core/                  纯 TS，浏览器 + Node
│   ├── src/github.ts      薄 REST 客户端（错误码、限流、no-store）
│   ├── src/site.ts        建站 / 连接 / 读整站
│   ├── src/content.ts     解析 / 序列化 / 路径 / Change
│   ├── src/validate.ts    中文校验
│   ├── src/publish.ts     单次 commit + 冲突重试
│   ├── src/runs.ts        按 commit 找构建、阶段映射
│   ├── test/              33 个用例（GitHub 全 mock）
│   └── scripts/smoke.mts  对真实 GitHub 的冒烟测试
├── web/                   Vite + React + TS（无 Tailwind，见 §11）
│   ├── src/pages/         登录 / 建站 / 概览 / 资料 / 文章 / 作品
│   ├── src/lib/useApp.ts  唯一的状态与动作出口
│   ├── src/styles.css     设计 token + 组件样式
│   └── functions/api/token.ts   唯一的服务端逻辑
└── pnpm-workspace.yaml
```

### 分层铁律

- `core/` 不许 import DOM、React、环境变量。
- `web/` 只做"取数据 → 渲染 → 调 core"，不直接写 GitHub API。
- 服务端只有一个函数：`code` 换 `token`。无数据库、无会话、不存 token。
- core 的函数签名 ≈ 未来 MCP 的 tool schema，写新能力先写进 core。

### 一次发布的数据流

```
表单改动 → 暂存成 Change[]（内存）
  → publish()
      读 ref → 读 base tree
      POST /git/blobs     每个文件一个 blob
      POST /git/trees     带 base_tree 合并
      POST /git/commits   单父提交
      PATCH /git/refs     fast-forward
  → Actions: install → astro build → deploy-pages
  → 按 commit sha 找 run（不能看最新 run）→ 轮询 jobs → 四段进度
```

### core 函数面（≈ MCP tool schema）

```ts
createSite(gh, { skeleton, themes, themeId, repoName })
connectSite(gh, owner, repo)
getSite(gh, site)
publish(gh, site, changes)
waitForCommitRun(gh, { owner, repo, commitSha })
runStage(run, jobs)
validatePost / validateProject / validateProfile / validateManifest
```

### GitHub 调用与权限

| 用途 | 端点 |
|---|---|
| 建站 | `POST /repos/{tpl_owner}/{tpl_repo}/generate` |
| 开 Pages | `POST /repos/{o}/{r}/pages {build_type:"workflow"}` |
| 读文件 | `GET /contents/{path}` |
| 批量提交 | `git/blobs` · `git/trees` · `git/commits` · `git/refs` |
| 构建状态 | `GET /actions/runs` · `/actions/runs/{id}/jobs` |

**scope 只有 `public_repo`。** 走模板生成而不是逐文件写，所以不需要 `workflow` scope。

### 成本

全部免费层：Cloudflare Pages（静态不限、函数 10 万次/天）、GitHub 公开仓 Actions（不计分钟）、OAuth App（免费）。超限是限流不是扣费。

---

## 5. 站点命名与冲突

`<username>.github.io` 每个账号唯一。规则：**永远不覆盖**，先查再停。

| 选项 | 结果 |
|---|---|
| A 根地址 | `https://<用户名>.github.io/`，需要名字空着 |
| B 子路径 | `https://<用户名>.github.io/<仓库名>/`，永远可用 |
| C 释放名字 | 学生在 GitHub 上给旧仓改名；旧站不会消失，只是移到 `/<旧名>/` |

特殊情况：旧仓是**私有**的，`public_repo` 看不见它，界面会先显示"可用"，创建时 422 再自动回退到 B 并说明。已实测。

---

## 6. 性能计划（重点）

### 诊断

一次进站要按顺序问 GitHub 9 次，每一步依赖上一步：

```
1  /user
2  /repos/{owner}/{repo}
3  /contents/.site.json
4  /contents/{posts}  ┐
5  /contents/{projects} ├ 并行
6  /contents/{profile} ┘
7  每篇文章正文（并行）
8  每个作品正文（并行）
9  /actions/runs
```

国内实测单次：`/user` 0.52s、`/repos` 0.87s、`/contents` 0.54–1.13s、`/actions/runs` 1.26s；TLS 握手本身 0.2s。串起来 5–10 秒是常态。

### 修复顺序

| # | 手段 | 成本 | 效果 | 版本 |
|---|---|---|---|---|
| 1 | 快照缓存 + 后台刷新 | 完成 | 有缓存 487ms | 0.1.1 |
| 2 | 骨架屏 | 完成 | 无白屏 | 0.1.1 |
| 3 | 一次 GraphQL 拿用户/站点/全部内容 + Actions 并发 | 完成 | 9 次 → **2 次**；冷启动 1.7s，有缓存 432ms | 0.2 |

验收：有缓存 ≤ 1 秒；无缓存 ≤ 5 秒；文章数从 1 到 50，请求数不变。

---

## 7. 内容契约（不可变）

```
src/content/posts/*.md      title, published, description, tags, cover
src/content/projects/*.md   title, cover, link, description, order
src/data/profile.json       name, tagline, avatar, bio, social[], email
.site.json                  主题清单与构建参数
```

- 序列化统一在 `core/content.ts`，字段顺序固定、日期一律 `YYYY-MM-DD`。
- 只允许改这三个位置；越界路径直接抛错。
- 每套主题必须消费 `profile.json`，否则不能上架。

---

## 8. 风险

| 风险 | 现状 | 对策 |
|---|---|---|
| 国内访问 GitHub 慢/不稳 | 实测 0.5–1.3s 单次 | §6；接受为产品前提 |
| `public_repo` 看不见私有仓 | 已复现 | 创建时 422 回退，已处理 |
| 主题跨文件 `@apply` 偶发失败 | 已复现（3 次坏 1 次） | 模板禁止跨文件 `@apply` |
| `configure-pages` 用 GITHUB_TOKEN 开不了 Pages | 已复现 | 建站时用用户 token 先开 |
| 换浏览器丢站点绑定 | 已知 | 0.2 加"连接已有站点" |
| 老师时间碎片化 | — | 每周必须有可演示切片 |

---

## 9. 验收清单（新号全流程）

已通过的部分打 ✅：

1. ✅ 登录 → 显示用户名
2. ✅ 建站 ≤ 30 秒（生成 + 开 Pages + 读 manifest）
3. ✅ 写文章 → 发布 → 四段进度
4. ✅ 54 秒内站点更新
5. ✅ 故意写坏 frontmatter → 构建失败，旧站在线
6. ⬜ 清缓存重进 ≤ 1 秒（0.1.1）
7. ⬜ 换浏览器能找回自己的站（0.2）
8. ⬜ 全新小号走一遍（还没做，需要一个新 GitHub 账号）

---

## 10. 决策记录

### 已定（本阶段拍板）

| 决定 | 结论 |
|---|---|
| 前端栈 | Vite + React + TS；**样式用手写 CSS + 设计 token，没上 Tailwind**（见下方说明） |
| 服务端 | 一个 Cloudflare Pages 项目：静态 SPA + 一个 `/api/token` 函数 |
| 0.1 主题数 | 1 套（fuwari）；sphere 只用于验证抽象 |
| OAuth scope | `public_repo` |
| 仓库形态 | 单仓 monorepo（pnpm workspace） |
| 路由 | hash 路由 |
| 主题子路径 | `.site.json` 增加 `build.rewriteBase`；重写脚本必须幂等 |
| `astro check` | 从发布路径移除，只作为主题维护者的 lint |

**关于 Tailwind**：原计划推荐 Tailwind，实际用了 5.6KB 的手写 CSS。理由是 0.1 的界面只有十来个组件，手写更快、产物更小、没有第二套样式系统要维护。如果 0.2 主题选择器让组件数量翻倍，可以再评估。

### 仍需拍板

| 问题 | 建议 |
|---|---|
| 模板仓 / 主题仓放个人账号还是组织 | 0.2 前建组织，方便多人维护 |
| 是否买域名（`colophon.xxx`） | 0.4 再决定；`pages.dev` 目前够用 |
| 主题上架标准 | 必须：统一内容目录、消费 profile、子路径可用、无跨文件 @apply、浏览器验收 |
| 是否提供导入已有 Markdown | 0.2 再评估，先不做 |

---

## 11. 附录：实测记录（2026-12-11）

### 环境

| 项 | 值 |
|---|---|
| Cloudflare | `colophonapp` → https://colophonapp.pages.dev |
| OAuth App | `Colophon`（id 4103385），Client ID `Ov23liRpc1itUcXFLL4M`，回调 `https://colophonapp.pages.dev/`，Device Flow 开 |
| 环境变量 | `GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`（Pages 加密变量；本地副本 `~/.config/colophon/oauth.json` 600） |
| 模板仓 | `GakkiLov3/colophon-theme-fuwari`、`GakkiLov3/colophon-theme-sphere`（均为 template repo） |

### 教训（都已写进代码或文档）

1. **顶层 `run.status` 不能直接显示**：build 完成、deploy 排队时会退回 `queued`。必须看 jobs。
2. **日期要区分时区**：纯日期用本地，带时间用 UTC，`YYYY-MM-DD` 原样。
3. **发布后按 commit sha 找构建**：最新 run 还是上一次的。
4. **浏览器 fetch 必须 `bind(globalThis)`**，否则 `Illegal invocation`。
5. **GitHub API 响应会被浏览器缓存**，所有请求加 `cache: "no-store"`。
6. **路径重写必须幂等**，Astro 自己会给 `/_astro/` 加 base。
7. **跨文件 `@apply` 会偶发失败**，模板里禁止。
8. **`configure-pages` 用 GITHUB_TOKEN 开不了 Pages**，必须建站时先用用户 token 开。
9. **GitHub 授权按钮需要真实鼠标交互**才从 disabled 变可点（自动化测试要注意）。

### 命令备忘

```bash
# 单测 + 类型检查
cd core && pnpm test && pnpm typecheck

# 真实仓库冒烟（只读）
cd core && pnpm smoke

# 真实发布链路（会提交两次：改 + 还原）
cd core && pnpm smoke -- --publish

# 部署 Web
cd web && pnpm build
export CLOUDFLARE_API_TOKEN=$(grep -E '^oauth_token' ~/Library/Preferences/.wrangler/config/default.toml | sed -E 's/.*"(.*)"/\1/')
npx wrangler pages deploy dist --project-name colophonapp
```

---

## 14. 0.2.5 UI —— Studio（已完成，2026-12-11）

方向 C「Studio」：预览是工作区的一部分，而不是一排后台卡片。

### 已实现

| 项 | 说明 |
|---|---|
| 布局 | 左 196px 分区 + 中间网站预览（iframe 真实站点，带地址栏）+ 右侧检查器（发布 / 主题缩略图 / 内容） |
| 明暗 | `light / dark / system` 三态，`data-theme` 切换；`index.html` 里的预渲染脚本防止闪白；跟随系统时监听 `matchMedia` 实时变 |
| 语言 | zh / en 全量字典；默认跟随浏览器，顶栏切换并持久化；`<html lang>` 同步 |
| 主题缩略图 | `themes.json` 的 `thumb` 指向 `colophon-themes/previews/*.png`；建站页和主题页都是三张卡片，当前主题描边 |
| 按钮/组件 | 一套 token：Urbanist + DM Mono，16px 正文，38/44px 控件，薄荷色只做状态与进度，暗色下主按钮变成薄荷 |

### 真实浏览器验收

- 日间：`data-theme=light`，概览右侧 3 张主题缩略图，iframe 显示真实站点
- 夜间：`body` 背景 `rgb(23,23,22)`、文字 `rgb(242,240,234)`，对比度正常
- 英文：顶栏与全部界面文案变英文（`Overview / Profile / Posts / Projects / Theme / Sign out`），资料内容保持学生自己的语言
- 主题页：三张卡片（Fuwari / Astro Sphere / Astro Cactus）+ 当前徽标 + 演示链接 + 主题色滑块

截图在 `design/demo/shots/app-*.png`（未入库），演示页在 `design/demo/`。

### 取舍记录

- 放弃 A（纯卡片后台）和 B（只换配色）：用户反馈"像后台、截图没有网感"
- C 和 D 都做了 demo，用户选 C：预览为主、检查器在右
- 概览用 iframe 而不是截图：学生看到的是真实站点，代价是首次加载多一次请求

---

## 15. 0.2.7 访问统计（已完成，2026-12-11）

学生不需要理解任何统计原理，打开应用就能看到「今天 / 7 天 / 总计」。

### 实现

| 层 | 做法 |
|---|---|
| 存储 | Cloudflare D1 `colophon-analytics`（id `6c87cbf8-1b58-4773-a61b-9e9381d0bd9d`），表 `hits(site, day, path, count)`，主键 `(site, day, path)` |
| 上报 | `POST /api/hit`，`INSERT … ON CONFLICT DO UPDATE count = count + 1`；尊重 `DNT` / `Sec-GPC`；不存 IP、不用 cookie |
| 读取 | `GET /api/stats?site=host/base`，返回 today / week / total / top paths |
| 主题 | 三套主题的 layout 末尾各加一个 `<script is:inline define:vars={{ base: import.meta.env.BASE_URL }}>`，用 `hostname + base` 作为站点 key |
| 界面 | 概览右侧「访问」：今天 / 7 天 / 总计 + 看得最多的页面；0 次时显示「还没有人访问，发出去就有了」 |

### 实测

```
POST /api/hit  {"site":"gakkilov3.github.io/colophon-v2","path":"/probe"}  → {"ok":true}
GET  /api/stats?site=gakkilov3.github.io/colophon-v2
     → {"today":2,"week":2,"total":2,"top":[{"path":"/probe","count":1},{"path":"/colophon-v2/","count":1}]}
```

浏览器打开 `colophon-v2` 后计数 +1；应用概览显示「2 今天 · 2 7 天 · 2 总计」。

### 已知限制

- 计数是粗略的：同一人多刷新会多算，没有 UV 去重（刻意不做，避免 cookie 和指纹）
- 只统计启用新主题布局的站点；已有站点要重新应用一次主题
- 按 UTC 日期分天，不按本地时区

---

## 16. Gridea Pro 功能对照与路线调整（2026-12-11）

用户下载 Gridea Pro 后提出：它的定位才是"完全不懂 GitHub 的人"，功能深度比现在的 0.2.5 强很多，且这些能力比原计划的 MCP/AI 更值得先做。本节记录对照结论，并**取代 §3 中 0.3 的顺序**。

### 一个必须先澄清的误解：站点语言 ≠ 应用语言

- 应用界面已经有 zh/en，但**学生构建出来的站**用的是主题自己的语言。
- 我们改造主题时把 `siteConfig.lang` 写死成了 `zh_CN`，所以 Fuwari 站点永远是中文界面（导航、日期、RSS），即使学生写英文内容。
- 结论：这是真缺口。站点语言要成为**站点选项**，写入 `src/data/site.json` 的 `lang`，主题读取后切换 UI 文案、`<html lang>`、日期格式、RSS 语言；**文章内容本身不翻译**。

### 功能对照

| Gridea Pro 能力 | 属于哪一层 | 我们的现状 | 计划 |
|---|---|---|---|
| 站点语言（中/英） | 主题 + 选项 | ❌ 写死中文 | 0.2.8 |
| Logo / Favicon / Icon / 页脚 | 选项 + public 资源 | ❌ | 0.3 |
| 每页文章数、RSS、KaTeX、WebP | 主题选项（构建时） | 部分（主题自带，未暴露） | 0.3 |
| 分类 / 标签 / 按标签反查 | 主题 schema + 页面 | 只有 tags 字段，无分类页 | 0.3 |
| 自定义菜单 | 选项 + 主题渲染 | ❌ | 0.3 |
| SEO / OG / 结构化数据 / 站长验证 | 主题 head | 主题自带一部分，未暴露 | 0.3 |
| Google Analytics ID | 选项 | ❌（我们有自建计数） | 0.3（可选，与自建并存） |
| 闪念（日历、日/月记录、tag） | 新内容类型 + 主题 | ❌ | 0.4 |
| 自定义 CDN / 图床 | 部署层 | 不需要（GitHub Pages） | 不做 |
| 本地构建、桌面分发 | 架构 | 刻意不做（Actions 构建） | 不做 |

### 路线调整（新顺序）

1. **0.2.8 站点语言**（半天到一天）：`lang` 选项 + 三套主题读取；验收：同站切 en，导航/日期/页脚/RSS 变英文，文章内容不变。
2. **0.3 站点设置与主题能力**（1–2 周）：身份（logo/favicon/footer）、主题选项（每页数/RSS/KaTeX/WebP/主题色）、分类与标签页、自定义菜单、SEO/OG/结构化数据、可选 GA。
3. **0.4 闪念**（1–2 周）：新内容类型 `notes` + 日历 + 日/月视图 + tag；主题按需支持。
4. **0.5 Agent 契约**（原 0.3 的 MCP）：站点能力补齐后，agent 能改的东西才够多——AGENTS.md + MCP + Device Flow 挪到这里。
5. **0.6 打磨 / 1.0**。

### 现状的诚实评估

漏斗（登录 → 建站 → 写 → 发布 → 统计）已经通了，但**站点侧的能力深度大约只有 Gridea Pro 的两三成**。它做了七八年的桌面端积累，我们才做了几天；优势是零安装、内容在 GitHub、站点可带走，不是功能数量。
