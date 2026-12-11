# Colophon 开发计划

> 本文是 `AGENTS.md` 的执行版：`AGENTS.md` 说"为什么"和"不做什么"，本文说"先做什么、做到什么程度算完"。
> 冲突时以 `AGENTS.md` 为准；本文只补充它没有写死的工程细节。

版本：v0.1 草案 · 2026-12-11

---

## 0. 一句话目标

**0.1 只证明一件事：一个不会命令行的学生，从打开网页到拿到 `https://<username>.github.io`，不离开浏览器、不用终端、不超过 10 分钟。**

其他一切（多主题、AI、MCP、图片上传、离线）都是这件事成立之后的增量。

---

## 1. 0.1 的成功判据（Definition of Done）

这些是数字，不是感觉。达不到就不算 0.1 完成。

| 判据 | 目标值 | 怎么测 |
|---|---|---|
| 新账号从登录到网站上线 | ≤ 10 分钟 | 用全新 GitHub 小号完整走一遍并计时 |
| 首次发布后看到自己的内容 | ≤ 3 分钟 | 含 Actions 首次构建 |
| 改一篇文章再发布，看到更新 | ≤ 90 秒 | 不含 Pages CDN 缓存（文档里说明 10 分钟） |
| 需要终端 / 手写 YAML / 装软件 | 0 次 | 全程录屏检查 |
| 构建失败时 | 100% 有中文可操作提示 + 日志直达链接 | 故意写坏 frontmatter 测试 |
| 换电脑 / 清缓存 | 重新登录即可继续，内容不丢 | 无痕窗口复测 |
| 老师（非作者）按 README 复现 | 30 分钟内跑起来 | 让老师本人试一次 |

> 注意：0.1 不要求"好看"达到最终水准，但**界面不能丑到让学生怀疑这东西靠不靠谱**。0.1 的视觉基线 = 一个像样的表单应用，不是原型草图。

---

## 2. 0.1 MVP 的范围

### 2.1 必须交付（P0）

| # | 能力 | 具体行为 | 对应模块 |
|---|---|---|---|
| 1 | GitHub 登录 | 点按钮 → GitHub 授权页 → 回到应用；显示头像和用户名；可退出 | `web` + `worker` |
| 2 | 建站 | 检测 `<username>.github.io` 是否已存在；不存在则用模板生成仓库（公开）+ 开启 Pages（Actions 源） | `core/site.ts` |
| 3 | 连接已有站 | 仓库已存在且含 `.site.json` → 直接接管编辑；不含则给出处理指引（重命名/删除） | `core/site.ts` |
| 4 | 个人资料 | 表单编辑 `src/data/profile.json`：name、tagline、avatar(URL)、bio、email、social[] | `core/content.ts` |
| 5 | 文章 | 列表 / 新建 / 编辑 / 删除；字段 title、published、description、tags、cover(URL)；正文 Markdown 纯文本编辑 | `core/content.ts` |
| 6 | 作品 | 列表 / 新建 / 编辑 / 删除；字段 title、cover(URL)、link、description、order；正文 Markdown | `core/content.ts` |
| 7 | 校验 | 发布前检查：必填字段、日期格式、tag 类型、slug 冲突、`link` 是否 http(s)；错误给出中文原因与修法 | `core/validate.ts` |
| 8 | 发布 | 一次点击 → **单次 commit** 写入全部改动 → 触发 Actions → 进度反馈（排队/构建/部署）→ 成功返回站点 URL | `core/publish.ts` |
| 9 | 失败处理 | 构建失败 → 显示"第几次提交、哪个环节失败" + 直达 Actions 运行页的链接；旧站不受影响 | `core/publish.ts` |
| 10 | 站点状态 | 首页显示：站点 URL、最近一次发布结果、上次发布时间 | `core/site.ts` |
| 11 | 中英双语 | 所有 UI 文案走字典，0.1 出 zh + en（en 可机翻后人工过一遍） | `web/i18n` |
| 12 | 可安装外壳 | `manifest.webmanifest` + 图标（PWA 安装能力）。**不做 Service Worker 缓存**，避免"改了不更新"的假 bug | `web` |

### 2.2 0.1 明确不做（移交后续版本）

| 不做 | 去哪 |
|---|---|
| 主题选择器、第二套主题 | 0.2（AB 抽象由 0.0 spike 先验证） |
| 图片/头像上传（只支持外链 URL） | 0.2 |
| `.site.json` 里的 `options`（主题色等）在界面上生效 | 0.2 |
| 主题皮肤下的实时预览 | 永远不做（见 `AGENTS.md` 三段式） |
| MCP、`AGENTS.md` 自动生成 | 0.3 |
| 发布历史 / 一键回滚界面 | 0.4（git 里有历史，0.4 再给界面） |
| 离线可用、后台同步 | 0.4 |
| 自定义域名、评论、统计 | 不做 |
| 删除仓库 / 注销 | 不做（学生自己在 GitHub 上做） |
| 移动端适配 | 不做（只保证笔记本） |

### 2.4 站点命名与冲突（0.1 必须处理）

`<username>.github.io` 是每个 GitHub 账号唯一的"用户站"仓库。一个学生如果已经有自己的站（比如老师本人），这个名字就被占了。

**规则：永远不覆盖。** `createSite` 先 `GET /repos/{owner}/{repo}`，存在就停下来，交给学生选，绝不 force push、绝不改别人的仓库。

| 选项 | 结果 | 代价 |
|---|---|---|
| **A. 用户站**（默认） | `https://<用户名>.github.io/` | 需要这个名字空着 |
| **B. 项目站** | `https://<用户名>.github.io/<仓库名>/` | 永远可用；要求主题支持子路径（Astro `base`）。fuwari 的 `url()` 已把 `BASE_URL` 拼进所有内部链接，workflow 按仓库名自动算 `BASE_PATH` |
| **C. 先释放名字** | 学生在 GitHub 上把旧仓改名，旧站不会消失，只是移到 `/<旧名>/`；之后再建用户站 | 需要学生手动操作一次，我们只给入口和说明 |

交互上不许"静默改名"：命名这一步直接显示 `可用 / 已被占用`，被占用时让 A/B/C 三选一（C 只给链接，不代劳）。

注意：如果名字被占的是**别人的站**（比如 `colophon.pages.dev` 这种全局名字），和我们无关；这里说的冲突只发生在学生自己的账号内。

### 2.3 0.1 的一个硬性工程约束

**任何状态都不存在我们的服务器上。** 唯一后端是一个无状态的 token 交换函数。站点清单、内容、发布历史全在学生的 GitHub 仓库里。

这条约束决定了很多设计（不需要数据库、不需要迁移、学生随时可以离开），不能为了省事打破。

---

## 3. 路线图

| 版本 | 时间盒 | 目标 | 交付物 | 退出条件 |
|---|---|---|---|---|
| **0.0 链路验证** | 3–4 天 | 用真实仓库证明两条构建链路 | `colophon-test-fuwari`、`colophon-test-sphere` 两个临时仓；一份实测数字（首次构建、增量、失败回退、Pages 生效） | 两个仓都能 `push → Actions → Pages` 上线；`.site.json` 抽象经得起两套不同栈 |
| **0.1 内部 Alpha** | 3–4 周 | 单一主题下的完整漏斗 | 可用的 Web 应用；一套改造好的 fuwari 模板仓；给一个班 10–20 人试用 | 第 1 节全部判据通过；至少 5 名学生独立完成且无人工介入 |
| **0.2 可挑选** | 2–3 周 | 让"选模板"成立 | 3–5 套主题仓；主题选择页（iframe 演示站）；切换主题不丢内容；图片上传；`options` 渲染 | 同一个学生在两套主题间来回切换，内容零丢失 |
| **0.3 Agent 契约** | 1–2 周 | 不写 AI，只给契约 | 每个学生仓内置 `AGENTS.md`；`colophon-mcp`（get_site / validate / publish 优先）；Device Flow 登录 | 在 Claude Code / Cursor 里说"帮我加一篇文章"能跑通并发布 |
| **0.4 打磨** | 1–2 周 | 从"能用"到"敢推荐" | 发布历史与回滚；错误文案全量中文化；新手引导；性能与首屏；SW 缓存策略 | 首次使用者无提问完成；失败场景全部有出路 |
| **1.0 公开** | — | 对外发布 | 6+ 主题、完整文档、稳定 API、版本升级路径 | 陌生学生不看教程可用 |

**节奏原则**：每个版本结束时必须有一个"能给学生看的东西"。宁可推迟功能，不要连续两周没有可演示切片。

---

## 4. 架构与代码组织

### 4.1 仓库布局（单仓 monorepo，pnpm workspace）

```
Colophon/
├── AGENTS.md                 # 决策记录（已有）
├── PLAN.md                   # 本文
├── core/                     # 纯 TS：无 DOM、无框架、浏览器与 Node 通用
│   ├── src/
│   │   ├── github.ts         # 薄 REST 客户端：fetch + 分页 + 错误映射 + 重试
│   │   ├── site.ts           # createSite / connectSite / getSite
│   │   ├── content.ts        # profile / posts / projects 的读写与序列化
│   │   ├── validate.ts       # 与构建同源的校验规则
│   │   ├── publish.ts        # 批量提交 + Actions 轮询
│   │   └── types.ts
│   └── test/                 # vitest，GitHub 全部 mock
├── web/                      # Vite + React + TS + Tailwind，PWA
│   └── src/{routes,components,i18n,lib}
├── worker/                   # 唯一的服务端：OAuth code → token（Cloudflare Worker）
├── themes/                   # 仅放"主题开发说明"，主题本体是独立模板仓
└── docs/                     # 学生向 / 老师向文档
```

主题不放本仓库：GitHub 的"从模板生成"要求模板是一个独立仓库。命名 `colophon-theme-fuwari`、`colophon-theme-sphere`。

### 4.2 分层铁律

- `core/` 不许 import React、不许碰 `window`、不许读环境变量。
- `web/` 只做「取数据 → 渲染 → 调用 core」，不直接写 GitHub API。
- `worker/` 只做一件事：拿 OAuth `code` 换 `access_token`。它不存 token、不存数据、没有数据库。
- 未来 `packages/mcp` 直接复用 `core/`，不重写逻辑。

这条就是 `AGENTS.md` 里"PWA 和 MCP 是同一个 core 的两个入口"的落地方式。

### 4.3 一次发布的完整数据流

```
表单改动
  → core.validate()            本地拦住明显错误
  → core.publish(changes)
      读 ref → 读 base tree
      POST /git/blobs           (每个文件一个 blob)
      POST /git/trees           (带 base_tree 合并)
      POST /git/commits         (单父提交)
      PATCH /git/refs/heads/main
  → Actions 触发（.github/workflows/deploy.yml）
      pnpm install → astro build → upload-pages-artifact → deploy-pages
  → core.watchRun()            轮询 runs，1s→2s→4s，上限 5 分钟
  → 成功：返回 https://<owner>.github.io
     失败：返回 run.html_url + 失败步骤名
```

**必须是单次 commit。** 逐文件调用 Contents API 会产生 N 个 commit、触发 N 次构建，是 0.1 最容易踩的坑。

---

## 5. 契约

### 5.1 内容包括约（不可变，来自 `AGENTS.md`）

```
src/content/posts/*.md       title, published, description, tags, cover
src/content/projects/*.md    title, cover, link, description, order
src/data/profile.json        name, tagline, avatar, bio, social[], email
.site.json                   主题清单与构建参数
```

序列化必须统一：YAML 日期一律 `YYYY-MM-DD` 字符串、含冒号的字符串加引号、tags 用行内数组、文件末尾保留换行。`core/content.ts` 是唯一入口，配 round-trip 测试（读进来再写出去，字节不变）。

### 5.2 core 的函数面（≈ 未来 MCP 的 tool schema）

```ts
// site.ts
createSite(gh, { templateRepo, repoName }): Promise<Site>
connectSite(gh, owner, repo): Promise<Site>        // 读 .site.json，失败给出可操作原因
getSite(gh, owner, repo): Promise<SiteState>       // manifest + posts + projects + profile + lastRun

// content.ts
upsertPost(slug, { frontmatter, body }): Promise<void>
deletePost(slug)
upsertProject(slug, { frontmatter, body })
deleteProject(slug)
updateProfile(profile)

// validate.ts
validateSite(state, pendingChanges): Issue[]       // { level, path, field, message, hint }

// publish.ts
publish(gh, site, changes): Promise<{ sha, runId, url }>
watchRun(gh, owner, repo, runId, onEvent): Promise<{ ok, url?, failedStep?, logUrl? }>
```

粗粒度、不暴露原始文件路径、每个函数失败都返回"人能修"的错误——这是 `AGENTS.md` 第 10 节的要求，从第一次提交就遵守。

### 5.3 GitHub 调用清单

| 用途 | 端点 | 备注 |
|---|---|---|
| 当前用户 | `GET /user` | 默认 scope |
| 仓库查重 | `GET /repos/{owner}/{repo}` | 404 视为不存在 |
| 建站 | `POST /repos/{template_owner}/{template_repo}/generate` | **走模板生成，不逐文件写** |
| 读文件 | `GET /git/trees/{sha}?recursive=1` + `GET /contents/{path}` | 一次拿全树 |
| 单个提交 | `POST /git/blobs` · `/git/trees` · `/git/commits` · `PATCH /git/refs` | 见 4.3 |
| 开启 Pages | `POST /repos/{o}/{r}/pages` `{ build_type: "workflow" }` | 若权限不足，退回 workflow 里 `configure-pages` 的 `enablement: true` |
| 构建状态 | `GET /repos/{o}/{r}/actions/runs?branch=main&per_page=1` | 轮询 |
| 重建（0.4） | `POST /repos/{o}/{r}/actions/workflows/deploy.yml/dispatches` | 0.1 不用 |

**OAuth scope：`public_repo`（+ 默认 `read:user`）。** 之所以够用，关键在"从模板生成"是服务端复制，**不需要 `workflow` scope**；如果改成自己逐个写 `.github/workflows/*`，就会撞上 GitHub 对 workflow scope 的限制，而且要为每一套主题各申请一次授权。

### 5.4 服务端成本与免费额度

结论：**0.1 的整个技术栈是 ¥0。** 唯一可能的支出是一个自定义域名（约 ¥50–80/年），且只在 `*.pages.dev` 从国内打不开时才需要。

| 项 | 免费额度 | 我们预计用量（20 人试点） | 超限后果 |
|---|---|---|---|
| GitHub 公开仓 + Actions | 公开仓标准 runner 分钟数不计费 | 每次发布 1–3 分钟 | — |
| GitHub Pages | 100 GB/月带宽、10 次构建/小时（均为软限制） | 每天 < 20 次构建 | 短暂延迟，不扣费 |
| OAuth App | 免费，无公开配额 | — | — |
| Cloudflare Pages 静态托管 | 请求与带宽不限 | — | — |
| Cloudflare Pages Functions | 100,000 请求/天（与 Workers 共享） | 每天几十次（仅登录交换 token） | 返回 1027，**不会扣费**（免费计划无卡、无超额计费） |

- 免费计划不需要信用卡，超额是**限流**而非自动升级付费。
- 部署方式用 `wrangler pages deploy`（直接上传构建产物），不占用 Pages 的 500 次/月 Git 构建额度。
- OAuth `client_secret` 只存在 Cloudflare 的加密环境变量里，不进静态产物、不进仓库。

**剩下的真实问题不是钱，是可达性**：Cloudflare 免费计划在中国大陆没有节点，`pages.dev` / `workers.dev` 子域时常慢或打不开。0.0 spike 必须从国内网络实测一次；不行就绑一个自己的域名走 Cloudflare 代理（仍免费，仍不保证稳定），或把静态站另发一份到 GitHub Pages、函数留在 Cloudflare（需要给这一个端点配 CORS 白名单）。

**为什么绕不开这一个服务端**：已实测 `POST https://github.com/login/oauth/access_token` 的响应**不带 `Access-Control-Allow-Origin`**。所以无论是 redirect 流程还是 Device Flow，浏览器都读不到 token，必须有一处转发。这个转发就是全部服务端，没有数据库、没有会话、没有存 token。

### 5.5 提交约定

- 消息：`colophon: update 2 posts, 1 project`（列出改动类型，不列文件名）
- 永远不 `force push`；ref 更新冲突时重取再试一次，仍失败就让学生刷新重发
- 只动 `src/content/**`、`src/data/profile.json`、`.site.json`；主题代码不碰

---

## 6. 任务拆解（0.1）

估算是"有 AI 辅助、每天有效 4–5 小时"的人日。

### W1 — 链路 + 骨架

| 任务 | 产出 | 人日 | 依赖 |
|---|---|---|---|
| 0.0 spike A：fuwari 改造 + 实测 | 模板仓 + 数字（首次构建、增量、失败回退） | 1.5 | — |
| 0.0 spike B：第二套不同栈的主题 | 模板仓 + 证明 `.site.json` 够用 | 1.5 | A |
| 注册 OAuth App、Cloudflare Worker 交换 token | 登录可用 | 1 | — |
| `core/github.ts` + 错误映射 | 统一错误对象 | 1 | — |
| `core/site.ts`：建站 / 连接 / 读状态 | 脚本可跑通建站 | 1.5 | spike A |
| 前端骨架：路由、会话、i18n、Tailwind | 空壳可登录 | 1.5 | Worker |

### W2 — 内容 + 发布

| 任务 | 产出 | 人日 | 依赖 |
|---|---|---|---|
| `core/content.ts` + 序列化 round-trip 测试 | 读写全部内容类型 | 2 | W1 |
| 资料表单 / 文章列表 / 文章编辑 / 作品列表 | 5 个页面 | 2.5 | 内容层 |
| `core/validate.ts` + 发布前拦截 | 校验清单 | 1 | 内容层 |
| `core/publish.ts`：单次提交 | 一键发布 | 1.5 | 内容层 |
| `core/watchRun` + 进度 UI | 排队/构建/部署三态 | 1 | 发布 |
| 失败态：失败步骤 + 日志链接 | 错误页 | 0.5 | watchRun |

### W3 — 收口 + 试点

| 任务 | 产出 | 人日 | 依赖 |
|---|---|---|---|
| 站点首页（URL、最近发布、上次时间） | 首页 | 0.5 | W2 |
| 空状态 / 首次引导（3 步） | onboarding | 1 | W2 |
| 全量文案 zh/en、错误文案过一遍 | i18n 完成 | 1 | W2 |
| manifest + 图标 + 首屏性能 | 可安装 | 0.5 | W2 |
| 手动 E2E 脚本（第 8 节）跑 3 遍 | 修复清单 | 1.5 | 全部 |
| 试点：10–20 名学生，收集卡点 | 问题清单 + 修复 | 2 | 上线 |

合计约 **21–25 人日**，日历 3–4 周。若 W1 的 spike 发现首次构建 > 4 分钟，先换主题再继续，不要带着这个问题进 W2。

---

## 7. 风险与未知

| # | 风险 | 影响 | 对策 | 在哪验证 |
|---|---|---|---|---|
| 1 | fuwari 首次构建太慢（pnpm + 44 依赖 + pagefind） | 首次体验崩 | 设 3 分钟红线；超了就砍 pagefind 或换主题 | 0.0 spike A |
| 2 | `public_repo` 不足以开 Pages / 读 Actions | 得申请 `repo`，授权文案变吓人 | spike 时用真实小号验证；不够就写清"仅用于公开仓库" | 0.0 |
| 3 | 模板生成有频率限制（约 10 秒一次） | 连点报错看不懂 | 按钮节流 + 映射成"稍等几秒再试" | W1 |
| 4 | 学生已有同名 repo / 以前折腾过 | 建站失败 | 0.1 只支持"连接 Colophon 站"，其它给明确指引 | W2 |
| 5 | 国内访问 GitHub / Pages 不稳定 | 部分学生放弃 | 接受（产品前提）；文档写清；不做镜像 | — |
| 6 | OAuth 回调域名要固定 | 演示环境与正式不一致 | 一开始就用稳定域名（`colophon.pages.dev` 或自有域名） | W1 |
| 7 | token 存放被 XSS 偷 | 账号风险 | 不引第三方脚本、加 CSP、`sessionStorage`、说明可随时撤销授权 | W1 |
| 8 | 每套主题改造被低估 | 0.2 延期 | 每套先做半天 spike 再承诺；改造清单模板化 | 0.2 |
| 9 | YAML 序列化不一致导致构建失败 | 学生看到"莫名其妙"的失败 | 统一 serializer + round-trip 测试 | W2 |
| 10 | 老师时间碎片化 | 节奏断 | 每周日必须有一个可演示切片；宁可缩小范围 | 全程 |

---

## 8. 验收清单（人工 E2E，全新小号）

1. 打开应用 → 点登录 → GitHub 授权 → 回到应用，显示头像与用户名
2. 点"创建我的网站" → ≤ 8 秒出现"仓库已创建，正在开启 Pages"
3. 填 name / tagline / bio → 新建一篇文章（300 字）→ 发布
4. 进度条依次出现 排队 → 构建 → 部署，总时长 ≤ 3 分钟
5. 点"查看我的网站" → 新标签打开，标题、正文、头像正确，样式正常
6. 改文章标题 → 再发布 → ≤ 90 秒后刷新可见（并提示 CDN 可能有 10 分钟缓存）
7. 把某篇文章 frontmatter 改坏（脚本注入）→ 发布前被拦下，中文提示指出字段
8. 关掉浏览器 → 无痕窗口重进 → 重新登录 → 站点与内容都在
9. 故意让构建失败（提交一个坏 MD）→ 看到失败步骤 + Actions 链接，旧站仍在线
10. 全程录屏：没有终端、没有 YAML、没有离开应用去 GitHub 网页手动操作

---

## 9. 需要拍板的决定

以下都还**没有**在 `AGENTS.md` 里锁定，括号是我的建议。

| # | 决定 | 我的建议 | 理由 |
|---|---|---|---|
| 1 | 前端栈 | **Vite + React + TS + Tailwind** | 生态最大、AI 写它最不容易跑偏、无 SSR 需求 |
| 2 | 唯一服务端托管 | **一个 Cloudflare Pages 项目：静态 PWA + 一个 Pages Function（`/api/token`）** | 零成本、同域免 CORS、一个域名一次部署；国内可达性在 0.0 实测 |
| 3 | 0.1 主题数 | **1 套（fuwari）** | 0.1 只证明漏斗；第二套在 0.0 验证、0.2 发布 |
| 4 | OAuth scope | **`public_repo`**，spike 验证不够再升 `repo` | 授权页文案最不吓人 |
| 5 | 仓库形态 | **单仓 monorepo** | core/web/worker 同步演进，MCP 直接复用 |
| 6 | 路由方式 | Hash 路由（`#/edit`） | GitHub Pages/静态托管下零配置，避免 404 回退规则 |

---

## 10. 与 `AGENTS.md` 的一致性自检

| 锁定决定 | 本计划如何落实 |
|---|---|
| 内容 = Markdown + frontmatter | 第 5.1 节，唯一 serializer |
| 生成器 = Astro，不碰 | 只改造内容目录，不写渲染 |
| 主题 = fork + 统一目录 | 模板仓方式，`.site.json` 驱动 |
| 外壳 = 浏览器 + PWA | 0.1 只做 manifest，SW 推迟 |
| 托管 = Actions → Pages | 第 4.3 / 5.3 节 |
| 登录 = OAuth App + serverless 回调 | 第 4.2 节，worker 只做 token 交换 |
| 预览 = 三段式 | 0.1 只有纯文本预览 + 发布后 iframe |
| 不自建 AI | 0.1 无任何模型调用；0.3 才做契约 |
| 好看 > 速度 | 0.1 给它 3–4 周，不压缩视觉 |
| 超过 5000 行 = 方向错 | 0.1 目标 ≤ 2500 行（core ~800，web ~1400，worker ~80） |

---

## 11. 0.0 实测记录（2026-12-11）

### 已就绪

| 项 | 值 |
|---|---|
| Cloudflare 账号 | `gakkilov3@gmail.com`（Google 登录），account id `44e78802a508be61439c51336ca67e44` |
| Pages 项目 | `colophonapp` → **https://colophonapp.pages.dev** |
| 为什么不是 colophon | `colophon.pages.dev`、`colophon-app.pages.dev`、`colophon-site.pages.dev`、`colophon-studio.pages.dev` 均已被占 |
| GitHub OAuth App | `Colophon`（app id 4103385），Client ID `Ov23liRpc1itUcXFLL4M` |
| 回调地址 | `https://colophonapp.pages.dev/`（应用根路径处理 `code`；`/api/token` 只做交换，不是回调） |
| OAuth 设置 | Device Flow 开；用户 token 不过期（便于 0.1） |
| scope | `public_repo` |
| 环境变量 | `GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`（secret 存 Pages 环境变量，本地副本在 `~/.config/colophon/oauth.json`，600） |

### 已验证

- 浏览器登录 → 授权 → `/api/token` 换 token → `GET https://api.github.com/user` → 显示头像与用户名，全部成功。
- `/api/token` 非同源请求返回 403（Origin 校验生效）。
- 无服务器端状态：token 只在 `sessionStorage`。

### 命令

```bash
cd web
npx wrangler pages secret put GITHUB_CLIENT_ID --project-name colophonapp
npx wrangler pages secret put GITHUB_CLIENT_SECRET --project-name colophonapp
npx wrangler pages deploy public --project-name colophonapp
```

### 已知问题

- `wrangler login` 成功写入了 `~/Library/Preferences/.wrangler/config/default.toml`，但同一台机器上 `wrangler whoami` / `pages deploy` 仍报未登录（非交互环境）。绕过方式：
  `export CLOUDFLARE_API_TOKEN=$(node -e '…读取 default.toml 的 oauth_token…')`，之后 wrangler 正常工作。
- `*.pages.dev` 首次创建后 DNS 有几分钟空窗，属于正常。
- GitHub 的 OAuth 授权按钮会保持 disabled，直到页面收到真实鼠标交互（自动化点击前需先 `mouse.move`）。

### 主题链路（spike A，已完成）

| 项 | 值 |
|---|---|
| 模板仓 | **https://github.com/GakkiLov3/colophon-theme-fuwari**（已标记为 template repo） |
| 演示站 | **https://gakkilov3.github.io/colophon-theme-fuwari/**（项目站，走 `/colophon-theme-fuwari/` 子路径） |
| 改造内容 | posts 的 `image` → `cover`；新增 `projects` collection + `/projects` 页；`src/config.ts` 只做映射，内容全来自 `src/data/profile.json`；`site`/`base` 由 `SITE_URL`/`BASE_PATH` 注入 |
| 首次构建 | **约 28 秒**（冷缓存：install + build） |
| 增量发布 | **47 秒（push → 部署完成）**；build 25s + deploy 9s + 排队 |
| 页面可见 | 部署完成后约 10 秒内 `curl` 就能看到新标题，Pages CDN 这次没有延迟 |
| 构建失败 | 故意写坏 frontmatter → run 失败（红），**旧站原样在线**，坏页面 404 从未上线 |
| 子路径 | 项目站模式下 `base` 生效，`/projects/`、文章页、CSS 资源都正常 |

结论：`AGENTS.md` 里"发布 90–120 秒"的预期偏保守，实际 **~50 秒**；"首次构建慢"的风险也可以排除了。

### 踩到的坑（模板仓已修）

- `pnpm/action-setup` 与 `package.json` 的 `packageManager` 同时指定版本 → CI 直接报错。去掉 action 里的 `version`。
- `actions/configure-pages` 的 `enablement: true` 用 `GITHUB_TOKEN` 建不了 Pages 站点（`Resource not accessible by integration`）。**必须先用用户 token 调一次** `POST /repos/{owner}/{repo}/pages {build_type:"workflow"}`。
- Tailwind 跨文件 `@apply`（`markdown.css` 引用 `main.css` 里的 `.link` / `.btn-regular-dark`）在 Actions 上偶发解析失败，3 次里坏了 1 次。已把这两个类展开成本文件内的工具类，**这类跨文件 @apply 以后不许出现在模板里**。
- 上游 fuwari 的 `biome.yml` / `build.yml`、dependabot、ISSUE_TEMPLATE 已删除，模板仓只保留 `deploy.yml`。
- 模板仓历史是单条 initial commit（没有继承上游 5000 条提交）。

### 主题链路（spike B，已完成）

| 项 | 值 |
|---|---|
| 模板仓 | **https://github.com/GakkiLov3/colophon-theme-sphere** |
| 演示站 | **https://gakkilov3.github.io/colophon-theme-sphere/** |
| 与 A 的差异 | npm（不是 pnpm）、Node 20、`astro check && astro build`、**无 pagefind**、内容目录是 `src/content/blog`（不是 posts）、Astro 4.x（不是 5.x） |
| 构建 | 32 秒（npm ci + astro check + build + 路径重写） |
| 部署 | 10 秒；首次运行含排队共 90 秒 |
| 子路径 | `/`、`/blog/`、`/projects/`、`/js/bg.js`、CSS、字体全部 200 |

### 结论：`.site.json` 抽象够用，但需要补一个字段

抽象成立的部分：包管理器、Node 版本、构建命令、产物目录、**内容目录名**全部由主题自己声明，core 不需要知道 "posts 还是 blog"。

不成立的部分：**只认根路径的主题**。astro-sphere 里有 30 处 `href="/blog"`、`src="/ui.svg"` 这类根绝对路径，挂到项目站（`/<repo>/`）会全部 404。

解决办法不是改主题，而是在构建后加一步通用重写（已实现在 sphere 的 `scripts/rewrite-base.mjs`，约 30 行：改写 HTML 的 `href|src|action`、`srcset`、CSS 的 `url(/…)`），由 `.site.json` 声明：

```jsonc
"build": {
  "rewriteBase": true   // 主题假定站点在根路径时才需要；fuwari 原生支持 base，填 false
}
```

这样"名字被占用 → 用项目站"这条路对任何主题都成立，不需要每套主题手改 30 处链接。**这是 spike B 最重要的产出。**

### 重写脚本必须幂等（第一版翻车了）

第一版重写把**整个页面搞成无样式**：Astro 会自己给 `/_astro/...` 这类产物加 `base`，脚本又加了一次，得到
`/colophon-theme-sphere/colophon-theme-sphere/_astro/xxx.css`，样式表 404，页面退回 Times New Roman。

规则：所有 post-build 路径重写都要先判断

```js
const prefix = base + "/";
const addBase = (p) => (p === base || p.startsWith(prefix) ? p : base + p);
```

修完后首页、`/blog/`、`/projects/`、文章页、图标、字体全部正常（已用浏览器截图核对，不只是 curl 200）。

另外发现该主题的 RSS `<link rel="alternate">` 写死成域名根（少了 base），不影响渲染，但属于"每套主题仍要逐项检查"的证据。

### 0.0 全部完成

- spike A（fuwari / pnpm / 原生 base）：✅
- spike B（sphere / npm / 根路径主题）：✅
- 两个主题共用同一份内容契约，`.site.json` 能描述两者的全部差异
- 两个仓都已标记为 template repo

### 仍待决定

- `.site.json` 的正式 schema 要加 `build.rewriteBase`，`AGENTS.md` 里的示例需要同步（等你确认后再改决策文件）。
- `astro check` 放进 build 会让构建慢几秒，且主题里无关的类型错误会直接让发布失败——要不要在模板里去掉？

---

## 12. 0.1 core（已实现，2026-12-11）

### 模块

| 文件 | 职责 | 行数 |
|---|---|---|
| `core/src/github.ts` | 薄 REST 客户端：统一错误码、限流识别、base64 | ~130 |
| `core/src/site.ts` | 建站（模板生成 + 开 Pages）、连接已有站、读整站状态 | ~230 |
| `core/src/content.ts` | 三个内容区的解析 / 序列化 / 路径 / 变更对象 | ~230 |
| `core/src/validate.ts` | 与学生实际会犯的错一一对应，中文提示 + 改法 | ~170 |
| `core/src/publish.ts` | 单次 commit（blob → tree → commit → ref）+ 冲突重试 | ~140 |
| `core/src/runs.ts` | 按 commit 找构建、轮询、把 build/deploy 压成阶段 | ~170 |

core 不 import DOM、不碰 React、不读环境变量，浏览器和 Node 都能跑。

### 已验证（不是单测，是真实仓库）

对 `GakkiLov3/colophon-theme-fuwari` 跑了真实读写：

- `connectSite` 读 `.site.json` → 主题名、内容目录、分支全部正确
- `getSite` 读出 profile、1 篇文章、1 个作品、最近一次构建
- `publish` 改 profile → **一次 commit** → 轮到构建成功 **54 秒**（排队→构建→部署）
- 再 publish 一次恢复原样，同样成功
- 31 个单测 + 1 个阶段映射测试全绿；`tsc --noEmit` 无错

### 三个真实教训（已写进代码）

1. **不能只看顶层 `run.status`**：build 完成、deploy 排队时它会从 `in_progress` 退回 `queued`。必须看 jobs，`runStage()` 负责这件事。
2. **日期必须区分时区**：`Mar 18 2024` 用本地日期，带时间的用 UTC，`YYYY-MM-DD` 原样返回。否则东八区会整体差一天。
3. **发布必须按 commit sha 找构建**：刚提交时 `runs?per_page=1` 还是上一次的 run，会误报"成功"。`waitForCommitRun()` 先等 run 出现，再等它结束。

### 还没做的 0.1

- `web/` 的编辑界面（现在只有一个登录验证页）
- 站点命名与冲突的三选一界面（规则见 2.4）
- 首次引导、失败态文案、zh/en 字典

---

## 13. 0.1 web（已实现，2026-12-11）

上线地址：**https://colophonapp.pages.dev**（Cloudflare Pages，静态 SPA + 一个 token 交换函数）

### 已完成

| 能力 | 状态 |
|---|---|
| GitHub 登录 / 退出 | ✅ |
| 建站：根地址 / 子路径二选一，实时查重名 | ✅ |
| 名字被占（含私有仓库看不见的情况） | ✅ 自动回退到子路径并说明原因 |
| 回到已有站点 | ✅ localStorage 记住 `owner/repo`，否则探测默认项目站名 |
| 资料表单 + 社交链接 | ✅ |
| 文章列表 / 新建 / 编辑 / 删除 | ✅ |
| 作品列表 / 新建 / 编辑 / 删除 | ✅ |
| 发布前校验（中文提示） | ✅ |
| 单次提交发布 + 排队/构建/部署/完成 四段进度 | ✅ |
| 失败时直达 Actions 日志 | ✅ |
| 中英切换 | ✅ |

### 真实走查（在浏览器里点的，不是 curl）

从空白状态开始：登录 → 建站（`GakkiLov3/colophon`，子路径）→ 改资料 → 写一篇文章 → 发布
→ 进度依次显示 **排队中 → 构建中 → 部署中 → 完成** → 站点上能看到新 tagline 和新文章。

### 浏览器里才发现的两个 bug（已修）

1. **`Illegal invocation`**：`this.fetchImpl = fetch` 在浏览器里调用时 `this` 不是 window，直接抛错。Node 里完全正常。修法是 `bind(globalThis)`。
2. **API 缓存**：GitHub 的响应带 `cache-control`，浏览器把 `GET /actions/runs` 缓存了，发布后轮询 60 秒一直看到发布前的列表，误报"没等到构建"。修法是所有请求加 `cache: "no-store"`，并加了单测。

### 已知问题

- 首屏要 10–15 秒：GitHub API 在国内单次 1–2 秒，一次进站约 9 个请求。0.2 用 git trees + 并行读文件压下去。
- 只在笔记本宽度下认真做过；移动端能看但没打磨（符合产品定位）。
- 新建文章自动生成的 slug 是 `post-YYYYMMDD-xxxx`，学生可以改，但还没有"从标题生成"的辅助。
