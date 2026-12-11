# Colophon

> **Put your name on your own work.** —— 给不会技术的学生，一分钟拥有一个真正属于自己、署着自己名字的网站。

这个文件是本项目的**决策记录 + 工作约定**。它存在的目的只有一个：**让后来的人（包括 AI）不要重新讨论已经定下来的事。**

如果和你读到这个文件时的直觉冲突，先读第 3 节的「为什么」，再决定要不要推翻。推翻要有新证据，不能只是"我觉得这样更好"。

---

## 1. 这是什么

一个 Web 应用（PWA）。学生用自己的 GitHub 账号登录，选一套模板，填自己的内容，点发布，就得到一个 `https://<username>.github.io` 的个人网站。

**它不是：**

- 不是一个静态站生成器（用 Astro，不自研）
- 不是一个博客平台（不托管内容，内容在学生的 GitHub 仓库里）
- 不是一个课程系统（不绑定课程、不评分、没有班级看板）
- 不是一个 CMS（不做表单式建模）

**它是一个漏斗**：把"我有 GitHub 账号"到"我的网站上线"之间的 20 步，压缩成 3 次点击。

---

## 2. 用户与场景

| | |
|---|---|
| 学生 | 非计算机专业本科生。假定**完全不会命令行**，假定**已有 GitHub 账号**（老师会要求注册） |
| 设备 | 笔记本，macOS + Windows，不考虑 iPad / 手机 |
| 内容 | 自由创作，不规定栏目。多数是作品集 + 几篇文章，但不做强制 |
| 语言 | 界面中英双语（中文学生 + 外国学生 + 出国留学需求） |
| 生命周期 | **学期结束后继续用**。毕业了拿去投简历。这一点决定了所有架构选择 |
| 老师 | 每周只有零散时间，靠 AI 写代码，能改模板但不愿从零设计 |

**最重要的一句需求**：`每个学生都能有一个可以发给别人看的网站。`

---

## 3. 已锁定的决定（不要重新讨论）

| 层 | 决定 | 为什么 |
|---|---|---|
| 名字 | **Colophon** | 一本书最后一页的署名，写着"这本书由谁做、用什么字体"。个人网站的「关于」页本质就是 colophon |
| 内容 | **Markdown + frontmatter** | 唯一不会白费的投资。学生毕业后可以整包迁走 |
| 生成器 | **Astro** | 只有 Astro 的主题够好看。老师明确表示 Jekyll 主题"好丑，Astro 好看一大截" |
| 主题来源 | **fork 现成 Astro 主题**，统一内容目录 | 不设计，只挑选和搬文件 |
| 主题清单 | 每个主题仓库自带 `.site.json` | 加新主题时 app 一行代码都不用改 |
| 外壳 | **浏览器 + PWA** | 零安装。桌面 App 要签名、要公证、要双平台测试，是最大的劝退点 |
| 托管 | **GitHub Actions → Pages** | 免费、公开仓库即可、学生零配置 |
| 登录 | **GitHub OAuth App + 一个 serverless 回调** | 不用 PAT。学生看不到 token |
| 预览 | 见下方「预览的三段式」 | 这是唯一被明确接受的降级 |
| AI | **不自建。走 MCP + 学生自带的 agent** | 不承担模型成本、不押注模型、不写提示词。详见第 11 节 |
| 优先级 | **好看 > 速度** | 老师原话："好看比时间重要一点" |

### 被明确否决的选项

| 否决 | 原因 |
|---|---|
| fork 老 Gridea | Electron 7.3.3 / Vue 2 全 EOL，583 个 issue 无人管，还有未修复的 RCE 级安全问题 |
| fork Gridea Pro | 桌面分发、GPL-3.0、且仍然是「本地构建推 HTML」，内容只在学生电脑上 |
| Jekyll + 浏览器 Liquid 子集预览 | Jekyll 主题被判定为丑 → 它唯一的优势（gem 主题一行切换）归零 |
| 自研渲染器（render.js） | 要自己移植所有主题，约 1500 行 + 1 天/套，与"薄"冲突 |
| WebContainer（浏览器里跑真 Astro） | 5–10MB 下载、3–10 秒冷启动、COOP/COEP、授权条款，工程最重 |
| 表单式建站 | 老师必须为每套模板设计一份表单——他明确不想做 |
| 微信小程序 | 不能托管网站；海外学生用不了 |
| 自建构建服务器 | 渲染不可信内容 = RCE 面；你一停，所有学生的站就停 |

---

## 4. 架构

```
        ┌──────────────┐          ┌──────────────────────┐
        │  PWA（学生）  │          │  学生的 agent         │
        │  点按钮       │          │  Claude / Cursor / …  │
        └──────┬───────┘          └──────────┬───────────┘
               │                             │ MCP (stdio)
               │                             ▼
               │                  ┌──────────────────────┐
               │                  │  colophon-mcp        │
               │                  │  薄适配层（~100 行）   │
               │                  └──────────┬───────────┘
               └──────────────┬──────────────┘
                              ▼
                   ┌─────────────────────┐
                   │  core/  唯一实现     │  ← 无 UI、无框架、可在浏览器和 Node 里跑
                   │  site / content /   │
                   │  validate / publish │
                   └──────────┬──────────┘
                              │ GitHub REST API
                              ▼
┌─ 学生的仓库（他自己拥有）───────────────────────────┐
│  AGENTS.md             ← 给任何 agent 的说明书        │
│  src/content/posts/*.md                             │
│  src/content/projects/*.md                          │
│  src/data/profile.json                              │
│  .site.json            ← 主题清单，core 读它          │
│  .github/workflows/deploy.yml                       │
└───────────────────┬────────────────────────────────┘
                    │ Actions: 装依赖 → astro build → 部署
                    ▼
            https://<username>.github.io
```

**关键：PWA 和 MCP 不是两套实现，是同一个 `core/` 的两个入口。**
core 的函数签名 ≈ MCP 的 tool schema。任何一个新能力，先写进 core，两个入口自动都有。

### 内容约定（全系统唯一不可变的契约）

所有主题**必须**使用这三个位置，这是"换主题不丢内容"的前提：

```
src/content/posts/*.md        文章    frontmatter: title, published, description, tags, cover
src/content/projects/*.md     作品    frontmatter: title, cover, link, description, order
src/data/profile.json         个人    name, tagline, avatar, bio, social[], email
```

不规定栏目、不规定页面数量。模板自己决定怎么用这些数据。

### `.site.json`（主题清单）

```jsonc
{
  "name": "Fuwari",
  "demo": "https://fuwari-demo.example.com",   // 选模板时给学生看的真实站点
  "build": {
    "packageManager": "pnpm",   // npm | pnpm | bun
    "node": "22",
    "command": "pnpm build",
    "output": "dist",
    "rewriteBase": false        // 主题假定站点在域名根路径时置 true；构建后由 Colophon 给根绝对路径补 base
  },
  "content": {
    "posts": "src/content/posts",
    "projects": "src/content/projects",
    "profile": "src/data/profile.json"
  },
  "postFields": ["title", "published", "description", "tags", "cover"],
  "options": [
    { "key": "themeColorHue", "label": "主题色", "type": "number", "default": 250 }
  ]
}
```

**这就是"持续加模板"能成立的唯一机制。** 每套主题的包管理器、Node 版本、构建命令、frontmatter 字段都可能不同，全部由它自己声明，app 不写死任何一条。

### 预览的三段式（已知降级，已接受）

| 场景 | 体验 | 延迟 |
|---|---|---|
| 选模板 | 看真实部署的演示站，iframe 秒开 | 0 秒 |
| 写内容 | 干净的正文排版预览（**不是主题皮肤**，因为 Tailwind 样式要构建后才存在） | 0 秒 |
| 看真实效果 | 点发布 → iframe 加载自己的真站 | **90–120 秒** |

不要试图"优化"成即时主题预览——那只有自研渲染器或 WebContainer 能做到，两条都已被否决。**接受它，把精力放在"发布中"的进度反馈和"发布完成"的即时确认上。**

---

## 5. 明确不做（Non-goals）

写作时如果发现自己在做下面这些，停下来。

- ❌ 班级/课程看板、学生进度、评分
- ❌ 表单式建模（老师说要自己设计表单）
- ❌ 自定义域名向导（"能琢磨到这一步的人不需要这个工具"）
- ❌ 自研静态站生成器
- ❌ 自建评论系统（模板里留 Giscus 之类）
- ❌ 自建统计/分析
- ❌ 微信小程序
- ❌ 多租户托管（一人一站，站是学生自己的仓库）
- ❌ 移动端适配（只保证笔记本；响应式是主题的事）
- ❌ **应用内 LLM**：不接模型、不存 key、不做模型选择、不做聊天框（见第 11 节）
- ❌ 替学生写内容并直接发布（AI 生成的东西必须学生看过、自己按发布）

---

## 6. 已接受的代价（不要再抱怨）

1. **发布要 90–120 秒**（`npm ci`/`pnpm install` + `astro build` + Pages 部署）。
2. **编辑时看不到主题皮肤**，只能看到正文。
3. **每个主题都要做一次"统一内容目录"的改造**（约半天/套，AI 辅助）——这是唯一躲不掉的"主题工作"，但它是搬文件，不是设计。
4. **Pages 有约 10 分钟的 CDN 缓存**，改完可能刷不出来。这不是失败。
5. **删掉的内容还在 git 历史里**。文档里必须提醒学生：不要往站上放手机号、住址。
6. **免费 Pages 要求仓库公开**（private repo 的 Pages 要付费）。建站时强制公开并解释一句。

---

## 7. 事实核查（2026-12，已实测，别重复调研）

### Gridea（`getgridea/gridea`）
- 10,211★ / 827 forks / MIT（`Copyright (c) 2019 EryouHao`）
- 最后 release **v0.9.3（2022-05-17）**；最后 commit 2023-02-05；**583 个 open issue**
- 技术栈：Electron **7.3.3**（EOL）、Vue 2（EOL）、`engines.node >= 10`
- 安全：issue #1197（2026-11）指出 `nodeIntegration: true`、`webSecurity: false`、`enableRemoteModule: true`、无 sandbox/contextIsolation —— **未修复**
- 发布链路：`src/server/deploy.ts` 本地构建到 `output/` → `git init` → add/commit → push 到 `https://<username>:<token>@github.com/...`（token 直接拼进 remote URL）
- **推的是构建产物 HTML，不是 Markdown** → 换电脑即丢（issue #1188）
- 主题：`src/server/theme.ts` 用 `fse.readdir` 读本地 `~/.gridea/themes/`；"更多主题"只是一个链接到 `gridea.dev/themes/`；**没有应用内商店、不能一键装**
- 主题格式：EJS 模板 + `config.json`（`customConfig[]` 声明式配置，界面自动生成）
- 因为内容模型是"个人博客 + 自建 VPS"，与本项目的场景不匹配

### Gridea Pro（`Gridea-Pro/gridea-pro`）
- 2026-02-05 创建 / 477★ / **GPL-3.0** / Go + Wails + Vue 3
- 活跃（v1.3.2 于 2026-12-10 发布），单人主导
- **已经有 OAuth + 自动建仓**：`backend/internal/service/oauth/repo_bootstrap.go` 调 `POST /user/repos` 创建 `<username>.github.io`，逻辑是"已存在绝不覆盖"
- OAuth 走 loopback：`http://127.0.0.1/oauth/callback`，client_id/secret 用 ldflags 打进二进制（桌面端模式）
- **仍是本地构建推产物**：`deploy_service.go` → `git_deployer.go` 在 `outputDir` 里 init/commit/push，未推源码
- 主题：`CustomConfig []ThemeConfigItem` 声明式，自动生成设置面板；EJS / Jinja2 / Go template 三选一；11 种语言

### Jekyll 生态
- `github-pages` gem 最新 **233（2026-11-03）**，Jekyll 锁在 3.9 线 + 白名单插件
- **Minimal Mistakes**：gem 主题，无 `_plugins`，Pages 原生可用
- **Chirpy**：有 `_plugins/` → 必须 Actions
- **al-folio**：**不是 gem 主题，是整站模板**；依赖 `jekyll-scholar` 解析 BibTeX → 必须 Actions，且浏览器无法预览论文区

### Astro 生态
- **fuwari**（5,214★，MIT）：Astro **5.13.10**，**只允许 pnpm**（`preinstall: npx only-allow pnpm`），44 个依赖，构建是 `astro build && pagefind --site dist`
- 内容目录只有 `src/content/posts`，**没有 projects** → 需要改造
- 其它候选：`astro-sphere`（698★）、`devportfolio`（5,005★）、`astro-erudite`（886★）

---

## 8. 开工前的第一件事：验证两条链路

**不要先写 UI。** 先用两个临时仓库把链路跑通，拿到真实数字。

1. `colophon-test-fuwari` —— 从 fuwari 复制，改造内容目录（加 `projects/`、`profile.json`、`.site.json`），配 workflow
   - 验证最坏情况：pnpm + pagefind + 44 依赖
2. `colophon-test-sphere` —— 从 astro-sphere 复制，同样改造
   - 验证 `.site.json` 的抽象够不够（**必须选一个技术栈不同的**：npm、无 pagefind、Node 版本不同）
   - 用一个例子验证抽象等于没验证

跑完记录：首次 Pages 生效耗时、改完再发的延迟、构建失败时旧站是否仍在。

两条都通了，再开始写 app。

---

## 9. 工作约定

- **环境**：macOS，Node 24 / pnpm 11 / bun 1.3；`gh` 已登录 `SonettoGu14`（scopes: gist, read:org, repo, workflow）
- **网络**：中国大陆环境。GitHub / npm 偶发超时，回退顺序：直连 → `http://127.0.0.1:7897` 代理 → 国内镜像。同一处失败两次就停下来问
- **语言**：文档与注释中文，代码标识符与 commit message 英文
- **提交**：小步提交，一条 commit 一件事
- **不要**在没有确认的情况下删改学生数据、强制推送、重写历史

---

## 10. AI 策略：不自建 AI，只提供 MCP

**已定：Colophon 不内置任何模型。** 没有 API key、没有模型选择、没有聊天框、没有 token 账单。

AI 由**学生自带的 agent** 提供（Claude Code / Cursor / ChatGPT / 学生自己写的脚本）。Colophon 只负责两件事：**给出机器可读的契约**，以及**提供一个 MCP 服务器**。

### 为什么

1. 学生手里已经有 agent 了。我们内置一个，只会更差、更贵、更难维护。
2. 不承担模型成本，不押注某家模型，不用处理"学生把简历传给模型"的合规问题。
3. 与产品定位一致：**Colophon 是署名工具，不是代写工具。**

### 三层供给（从免费到昂贵）

| 层 | 是什么 | 成本 |
|---|---|---|
| **1. 每个学生 repo 里的 `AGENTS.md`** | 告诉任何 agent：内容在哪、frontmatter 有哪些字段、怎么发布、常见错误怎么修 | **零基础设施，今天就能用。这一层就是 80% 的价值。** |
| **2. `.site.json`** | 机器可读的站点清单（已有） | 零 |
| **3. MCP 服务器** | `npx colophon-mcp`，stdio 传输 | 约 100 行适配层 |

**先做第 1 层。** 一个学生把 Claude Code 打开在自己的仓库里，读一遍 `AGENTS.md` 就能改站——不需要我们做任何东西。

### MCP 的工具面（六个，粗粒度、安全）

| tool | 作用 |
|---|---|
| `list_templates` | 列出可用模板 |
| `create_site` | 从模板建站 |
| `get_site` | 读站点结构、内容清单、主题可选项 |
| `upsert_post` / `update_profile` | 按 slug 写文章、改资料 |
| `validate` | 跑与构建相同的校验：frontmatter 字段、图片路径、失效链接 |
| `publish` / `get_status` | 提交、轮询构建、返回 URL 或错误 |

**不暴露原始文件路径。** 让 agent 说"写这篇文章"，而不是"写 `src/content/posts/x.md`"——后者它一定会写错目录。

### 关键洞察：MCP 的价值在"校验 + 反馈"，不在"写文件"

学生的仓库里有 workflow，agent 直接 commit 就能触发构建，**它根本不需要我们的 MCP 才能改文件**。MCP 真正补的是三个盲区：

- 不知道该填什么 frontmatter → `get_site` 告诉它
- 改完不知道会不会炸 → `validate` 告诉它
- 发完不知道成没成 → `get_status` 告诉它

所以实现顺序是 **`get_site` → `validate` → `publish` → 最后才做写操作**。

### 认证

- 用**同一个 GitHub OAuth App，开启 Device Flow**。agent 打印 8 位码，用户在浏览器点一下。
- 不用 PAT（对学生不友好），但支持 `GITHUB_TOKEN` 环境变量作为逃生舱——给老师批量操作用。

### 不做的

- ❌ 应用内 LLM / API key / 模型选择 / 聊天框
- ❌ "AI 一键生成整站"
- ❌ 自动替学生发布未经他确认的内容

### 节奏

| 阶段 | 内容 |
|---|---|
| **v1** | `core/` 分层 + 每个学生 repo 自带 `AGENTS.md` |
| **v1.1** | MCP：`get_site` / `validate` / `publish`（只读 + 校验 + 发布） |
| **v2** | MCP：`create_site` / `upsert_post`（写操作） |
| **v3** | 只有在学生真的用起来之后，才考虑应用内 AI |

---

## 11. 一句话记住

> 引擎是别人的，构建是 GitHub 干的，托管是 Pages 给的。
> AI 是学生自己带的，我们只给一份契约和一个 MCP。
> **我们只做那 20 步里最劝退的部分，以及模板的审美。**

如果这个项目写了超过 5000 行代码，说明方向错了。
