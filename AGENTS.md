# Colophon

> **Put your name on your own work.** —— 给不会技术的学生，一分钟拥有一个真正属于自己、署着自己名字的网站。

这个文件是本项目的**工程规范 + 已锁定的决定**（五个文档各自写什么，见 §0）。它存在的目的只有一个：**让后来的人（包括 AI）不要重新讨论已经定下来的事。**

如果和你读到这个文件时的直觉冲突，先读第 3 节的「为什么」，再决定要不要推翻。推翻要有新证据，不能只是"我觉得这样更好"。

---

## 0. 文档分工（先看这里）

| 文件 | 写什么 | 不写什么 |
|---|---|---|
| **[README.md](./README.md)** | 项目介绍：给谁、解决什么、怎么跑、怎么加主题 | 决策理由、缺陷编号 |
| **AGENTS.md**（本文） | 工程规范与已锁定的决定：不做什么、边界在哪、主题怎么接 | 具体某个 bug、临时状态 |
| **[PLAN.md](./PLAN.md)** | 开发计划：版本范围、交付状态、验收标准 | 踩坑、缺陷细节 |
| **[BUGS.md](./BUGS.md)** | 缺陷登记：症状、根因、修法、提交号、状态（只增不改） | 未做的功能 |
| **[LESSONS.md](./LESSONS.md)** | 踩过的坑：看起来该对、实际不对的事，以及以后怎么做 | 有编号的缺陷（那些进 BUGS） |

判断标准：

- **改主意要理由** → 写 AGENTS
- **还没做的事** → 写 PLAN
- **做错了的事** → 写 BUGS（有编号）
- **差点做错的事** → 写 LESSONS

新增内容时先问"它属于哪一格"，不要五个文件都写一遍。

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
| 入口 | **根地址是落地页，应用在 `/app/`** | 根地址以前直接是登录框，陌生人打开不知道这是什么。详见第 10 节 |
| 组织内容 | **只用标签，不做分类** | 一篇一个分类对个人站是多余的负担；标签已经够用。Fuwari 侧栏原来的「分类」块换成标签 |
| 统计 | **学生自接 GoatCounter，我们只给脚本** | 不代持数据：脚本由主题渲染，读取由学生浏览器直连，服务端不接触、不落库。0.3 下线现有 D1 计数 |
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

所有主题**必须**使用以下固定内容位置，这是"换主题不丢内容"的前提（完整的主题契约——路由、设置、头部输出、i18n、图片规则——见第 12 节）：

```
src/content/posts/*.md        文章    frontmatter: title, published, description, tags, cover
src/content/projects/*.md     作品    frontmatter: title, cover, link, description, order
src/content/spec/about.md     关于    Markdown 正文（缺失回退 profile.bio）
src/data/profile.json         个人    name, tagline, avatar, bio, social[], email
src/data/site.json            设置    语言、身份、菜单、统计与主题选项（跨主题保留）
```

不规定学生写多少篇或怎么分组（无强制分类与作业配额）；但主题必须按第 12 节实现统一必需路由与空状态，保证换主题后外链与内容不断。

### `.site.json`（主题清单）

```jsonc
{
  "id": "fuwari",                              // 必须与 colophon-themes/themes.json#themes[].id 一致
  "name": "Fuwari",
  "demo": "https://fuwari-demo.example.com",   // 选模板时给学生看的真实站点
  "build": {
    "packageManager": "pnpm",                  // npm | pnpm | bun（pnpm 主题还须在 package.json 写 packageManager）
    "node": "22",
    "command": "pnpm build",
    "output": "dist",
    "rewriteBase": false                       // 主题假定站点在域名根路径时置 true；构建后由 Colophon 给根绝对路径补 base
  },
  "content": {
    "posts": "src/content/posts",
    "projects": "src/content/projects",
    "profile": "src/data/profile.json"
  },
  "postFields": ["title", "published", "description", "tags", "cover"],
  "projectFields": ["title", "cover", "link", "description", "order"],
  "languages": ["zh_CN", "en"],
  "options": [
    { "key": "themeColorHue", "label": "主题色", "labelEn": "Accent colour", "type": "number", "default": 250, "min": 0, "max": 360, "group": "look" }
  ],
  "routes": [
    { "path": "/", "label": "首页", "labelEn": "Home" },
    { "path": "/archive/", "label": "归档", "labelEn": "Archive" },
    { "path": "/tags/", "label": "标签", "labelEn": "Tags" },
    { "path": "/projects/", "label": "作品", "labelEn": "Projects" },
    { "path": "/about/", "label": "关于", "labelEn": "About" }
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
- ❌ **构建时 WebP / 构建后改写图片地址**：会改学生 Markdown 里的路径，和「内容可携带」冲突。要省流量就在**上传时**转，那是另一件事
- ❌ 自建评论系统（模板里留 Giscus 之类）
- ❌ **自建统计/分析**：不建数据库、不接收任何学生的访客数据。只提供 GoatCounter 的脚本片段 + 三步指引，数据落在学生自己的账号（0.3 起执行；之前的 D1 计数在 0.3 下线）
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

## 10. 落地页（`/`）与 studio（`/app/`）

根地址以前直接就是登录框，陌生人打开不知道这是什么。现在：

| 地址 | 是什么 |
|---|---|
| `colophonapp.pages.dev/` | 落地页。**一个静态 HTML 文件，不加载 React** |
| `colophonapp.pages.dev/app/` | Studio，原来的应用，hash 路由不变（`/app/#/posts`） |

### 10.1 路由与登录（改之前先读这一段）

- GitHub OAuth App 注册的回调是 `https://colophonapp.pages.dev/`。**不要随手改 `redirectUri()`**——改了就得去 OAuth App 里加回调，否则登录直接报错。
- 落地页开头有一段内联脚本，做三件事：把 `?code=` / `?error=` 原样转到 `/app/`；把老书签 `/#/posts` 转到 `/app/#/posts`；在首屏前定好语言和明暗。它在 `<head>` 里，**不要挪到 body 末尾**，否则会闪。
- 登录按钮指向 `/app/?signin=1`，app 看到就自动跳 GitHub。不要改成直接连 GitHub——那会动到 OAuth 配置。

### 10.2 文件在哪

| 文件 | 作用 |
|---|---|
| `web/index.html` | 落地页全部内容（样式与脚本内联，不引构建产物） |
| `web/app/index.html` | Studio 入口（挂 React） |
| `web/vite.config.ts` | 两个页面的多页构建 |
| `web/public/landing/*.png` | 落地页用的截图 |
| `web/.taste-skill/waivers.json` | 版式检查里已判定为误报的项 |

### 10.3 明暗：两套配色都要给

- 默认跟随系统，顶栏可手动切；首屏前定好，**不能闪**。
- 色值写在 `:root` 与 `html[data-theme="dark"]`；**新增区块两边都要写值**，只写一边就会有一半在另一种模式下看不清。
- 手动选择写进 `localStorage["colophon.mode"]`，和 app 共用：落地页选深色，进 `/app/` 也是深色。
- `prefers-reduced-motion` 下所有动效静止。
- 主色只有两个：浅色的深绿 `#2f6b57`、深色的薄荷 `#a1ffcb`。**不加第三个主色，不用紫色。**

### 10.4 截图：最容易出错的一条

**产品截图（studio、编辑器）必须成对，明暗各一张**，并且：

- 尺寸必须都是 **1440×900**（`page.screenshot` 输出的是 CSS 像素，与 `deviceScaleFactor` 无关）。
- 文件名固定：`studio-overview-light.png` / `studio-dark.png`、`editor-light.png` / `editor-dark.png`。
- 用 `<img class="only-light">` 与 `<img class="only-dark">` 并排放在同一个 `.frame` 里；CSS 已给 `.frame img` 固定 `aspect-ratio: 16/10`。
- **切换明暗时页面不允许位移**：切换前后容器的 `width / height / top` 必须完全一致（曾经因为一张 2056×1214、一张 1440×900，切换像"错位"）。

**主题预览图只有一张，不跟随明暗**：

- 展示的是每个主题自己默认、最有代表性的样子（不是"访客模式下它会长什么样"）。
- 抓图前先清掉那个 demo 站自己的偏好：进站 → `localStorage.clear()` → 重新加载。
- 文件名 `theme-<id>.png`，同样 1440×900，卡片里 `object-fit: cover` 保证高度一致。

重新抓一张图的步骤：

1. 打开 `https://colophonapp.pages.dev/app/`，登录，连到要截的站（用测试站，不要用真实学生的站）。
2. `Emulation.setDeviceMetricsOverride`：`1440×900`，`deviceScaleFactor: 2`。
3. `Emulation.setEmulatedMedia`：`prefers-color-scheme` 设成 `light` 或 `dark`。
4. 设 `localStorage["colophon.mode"] = light|dark` 再**重新加载**，否则 app 会沿用上次的选择。
5. 截图覆盖对应文件。
6. `sips -g pixelWidth -g pixelHeight <文件>` 确认是 1440×900。

**截图里不能出现 token、真名、别人的仓库。** 正文内容用示例文章。

### 10.5 中英双语

- 每段文案两个节点：`data-l="zh"` 与 `data-l="en"`；CSS 按 `<html data-lang>` 只显示一个。**缺一个就是一片空白。**
- `<title>` 和 `<meta name="description">` 在页面底部脚本的 `META` 表里，改文案要一起改。
- 默认语言看浏览器；手动切换写进 `localStorage["colophon.locale"]`，和 app 共用。
- 新增文案必须**中英同时写**。

### 10.6 文案与数字

- 首屏三个数字是实测值（`3 分钟` 从登录到上线、`47 秒` 改一篇到生效、`0 行` 要记的命令）。重新测过就同步改，**不要让页面说谎**。
- 标题说清一件事，按钮是动词 + 对象；不写"最快/最好/颠覆"这类词。
- 图片下**不加说明文字**，署名只放页脚一行。
- 不做假评价、假用户数、假截图。

### 10.7 版式与动效

- 一屏一段：1440×900 下每段正好 900px；手机上段落随内容变长。
- 左右内容沿同一个 1200px 版心；按钮和链接高度 **≥44px**。
- 链接卡片 hover 抬起 1–2px，图片 hover 放大 1.02；首屏只入场一次。
- 不做滚动动画、不做视差、不做自动轮播。

### 10.8 改完必须跑的检查

```bash
cd web
pnpm build
node ~/.agents/skills/design-taste-frontend/scripts/copy-lint.mjs dist/index.html --kind software
node ~/.agents/skills/design-taste-frontend/assets/layout/check.mjs --url dist/index.html --profile .taste/chrome --sizes 1440x900
npx wrangler pages deploy dist --project-name colophonapp
```

（全部在 `web/` 里跑；waivers 在仓库根的 `web/.taste-skill/waivers.json`。）

- `copy-lint` 必须 **0 FAIL**；WARN 要么修掉，要么在交付说明里写清为什么留。
- `check.mjs` 会**原样打印已知偏差**（它不读 waivers，只有 `gate.mjs` 读）。当前这两类是设计选择，不是回归：

| 报的 id | 报的是什么 | 为什么留 |
|---|---|---|
| `edge-left` ×8 | 双栏/三栏里**右栏**的起点（x=552/721/941…） | 版心是 1200px 居中、外沿对齐；不是偏离网格 |
| `sparse` ×1 | `#how` 三步区内容只占 28% | 刻意留白，一屏只放三句话 |

  另外 `check.mjs` 的文本会把**两种语言的隐藏文案**一起算进去（"开源 · 免费 · 内容归你 Open source ·"），这是双语同页的必然结果，不是重复内容。

- 已判定为误报的项写在 `web/.taste-skill/waivers.json`，每条要有理由；上限 5 条，超了说明该改设计而不是继续豁免。
- 手工三件事：1440 / 768 / 390 三个宽度 × 明暗两种都要看；切明暗不位移；切语言没有空白。
- 上线：`cd web && pnpm build && npx wrangler pages deploy dist --project-name colophonapp`。

---

## 11. AI 策略：不自建 AI，只提供 MCP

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

## 12. 主题契约（Theme Contract）

> **换主题只换外观，不换内容、不丢外链、不丢设置。**
> 每一套合入 `colophon-themes` 的主题都必须满足以下 7 条契约（由 v0.3.4 在 Fuwari / Cactus / Sphere 三套主题上逐一实测落地）。

### 12.1 内容位置与 Schema 契约（全系统不可变）

所有主题**必须**从以下固定路径读取内容，禁止改名或自建平行目录：

| 路径 | 含义 | 必需字段 / 格式 |
|---|---|---|
| `src/content/posts/*.md` | 文章（**仅扁平直接子文件 `*.md`**，禁止嵌套 `<slug>/index.md`，否则工作台读不到） | `title`, `published`, `description`, `tags`, `cover`（schema 须接受空字符串、未加引号的 YAML `YYYY-MM-DD` 日期，并对 `tags` 做 `trim` 与去空） |
| `src/content/projects/*.md` | 作品（**仅扁平直接子文件 `*.md`**） | `title`, `cover`, `link`, `description`, `order`（**严禁**要求 `published`、`tags`、`repoUrl` 等非契约必填字段） |
| `src/content/spec/about.md` | 关于页正文 | Markdown（允许空 frontmatter `---`）；文件缺失时**必须**回退到 `profile.bio \|\| profile.tagline`，禁止构建报错 |
| `src/data/profile.json` | 个人资料 | `name`, `tagline`, `avatar`, `bio`, `email`, `social[{ name, url }]`；首页、关于回退、页脚、RSS、JSON-LD 作者均须读它，禁止保留上游写死姓名/简介 |
| `src/data/site.json` | 站点与主题选项 | 每套主题**必须自带**默认 `src/data/site.json`，且代码读取嵌套键时仍须提供防缺省回退（如 `features?.katex !== false`）；换主题时 `applyTheme` 对嵌套对象做深合并（只补缺省、保留学生已有值含 `false`/`0`/`""`/数组），并保护 `src/data/site.json` 与已有 `src/content/spec/*` 不被覆盖或误删 |

工作台序列化与回退边界：
- 工作台保存文章/作品（`core/src/content.ts`）时只序列化上述 5 个契约字段，其余扩展 frontmatter 字段会在保存时被剥离；因此**所有**非契约扩展字段（`draft`、`pinned`、`repoUrl`、`demoUrl` 等）都必须是可选且带默认值，且主题 schema 不应对 `core/src/validate.ts` 仅发 `warning` 的输入（如标题超 120 字）硬性拒收导致构建失败。
- 内容回退（`core/src/history.ts` `contentRoots()`）覆盖 `posts/`、`projects/`、`profile.json`、`site.json`，**不覆盖** `src/content/spec/about.md`（关于页改动不随文章历史回退被误抹）。

### 12.2 必需路由（URL 不随主题改变）

| 路由 | 要求 |
|---|---|
| `/` | 首页，`h1=1`；有空文章/空作品态，不出现上游样板文案 |
| `/posts/<slug>/` | 文章详情页，`h1=1`（文章标题必须用 `<h1>`），草稿不生成公开页 |
| `/projects/` | 作品列表页，`h1=1`，按 `order` 升序排列，SSR 须直接输出真实作品（禁止首屏闪烁空态） |
| `/about/` | 关于页，`h1=1`，读 `src/content/spec/about.md`（缺失回退 `profile.bio`） |
| `/archive/` | 归档页，`h1=1`，按年份倒序聚合全部已发布文章 |
| `/tags/` | 标签索引页，`h1=1`，列全部非空标签与文章数；若提供 `/tags/<slug>/`，须将含 `/`/`#`/`?`/空格/`.`/`..` 的标签规范为安全单段 slug，并在 `getStaticPaths` 合并规范化后同 slug 的标签（如 `A/B` 与 `A B`），防止重复路径崩溃构建或 404 |
| `/404`（`dist/404.html`） | 自定义 404 页，`h1=1`，带返回首页链接与完整 `<head>`（GitHub Pages 直接访问 `/404` 返回 200，访问不存在路径返回 404 并渲染此页） |
| `/rss.xml` | 有效 XML，过滤草稿、文章链接带 `BASE_URL` 且统一 `/posts/<slug>/`、`<channel><link>` 带 `BASE_URL`；`features.rss === false` 时输出空条目并隐藏 `<link rel="alternate">` |
| `/robots.txt` | 动态生成（禁止放静态 `public/robots.txt` 遮蔽）；`features.robots === false` 时输出 `Disallow: /`，否则输出带 `BASE_URL` 的 `Sitemap:`（若主题使用 `astro-robots-txt` 集成，直接配置其 `policy`/`sitemap`，不要再建会被遮蔽的 `src/pages/robots.txt.ts`，见 `LESSONS.md` #11） |
| `/sitemap-index.xml` | 自动生成；禁止提交带 `noindex` 的跳转页或上游占位页；过滤规则必须先按路径段剥离 `BASE_PATH` 再锚定根路径 |

历史兼容：若某主题曾使用旧路径（如 `/blog/`、`/blog/<slug>/`），须保留带 `BASE_URL` 的静态重定向页（`canonical` + `meta refresh` + `location.replace` + `noindex`），确保旧外链不失效且不进 sitemap。

### 12.3 必须生效的设置、`.site.json` 与构建子路径契约

设置分两层：**主题选项**须在 `.site.json#options` 声明（由 `/#/theme` 渲染）；**站点级设置**由 `/#/site` 直接写入 `src/data/site.json`，**不要**重复声明到 `.site.json#options`。

| 设置键 | 归属 | 行为要求 |
|---|---|---|
| `themeColorHue` | `.site.json#options` | 0–360 色相数值生效（至少作用于强调色或焦点/选区视觉变量） |
| `postsPerPage` | `.site.json#options` | 文章列表静态分页生效；须做 `Number.isFinite(n) && n >= 1 ? Math.floor(n) : default` 校验，仅 1 页时隐藏分页器 |
| `features.rss` | `.site.json#options` | 控制 `/rss.xml` 内容、`<head>` RSS 自动发现标签与导航/页脚 RSS 入口 |
| `features.katex` | `.site.json#options`（可选） | 若主题支持数学公式，须受此开关控制 |
| `lang` | 站点级（须在 `.site.json#languages` 声明可选值） | 驱动 `<html lang>`、`og:locale`、日期格式与全站界面文案 |
| `features.robots` | 站点级 | 为 `false` 时同时输出 `robots.txt` `Disallow: /` 与页面 `<meta name="robots" content="noindex" />` |
| `analytics.id` | 站点级 | 仅当通过子域名格式校验（`/^[a-z0-9-]+$/i`）时注入学生自己的 GoatCounter 脚本（`https://<id>.goatcounter.com/count`），禁止接入任何 Colophon 服务端计数（`analytics.showOnSite` 为可选页脚公开计数展示）；学生仓库公开，**严禁**在主题或 `src/data/site.json` 存放或读取任何 GoatCounter API key（只读 key 仅存工作台 `sessionStorage`） |
| `identity.logo` / `favicon` / `footer` | 站点级 | 替换主题默认 logo、favicon 与页脚署名；须支持站内路径与 `https://` 外链且通过资源 URL 协议校验 |
| `menu[]` | 站点级 | 非空时覆盖主题默认导航；可选路径受 `.site.json#routes` 约束 |
| `verification.google` / `bing` | 站点级 | 非空时在 `<head>` 输出 `google-site-verification` / `msvalidate.01` |

`.site.json` 与构建契约（确保零改动接入应用与 CI）：
- `id`：**必须**与 `colophon-themes/themes.json#themes[].id` 严格一致，否则工作台无法识别当前主题并隐藏「更新主题文件」。
- `build`：`packageManager`（`npm` / `pnpm` / `bun`）、`node`、`command`、`output`、`rewriteBase`。凡 `packageManager: "pnpm"` 的主题，**必须**在 `package.json` 声明 `"packageManager": "pnpm@<ver>"`，否则 GitHub Actions 的 `pnpm/action-setup` 会立即失败（见 `LESSONS.md` #4）。
- 环境变量与子路径：`astro.config.*` **必须**读取 `site: process.env.SITE_URL || ...` 与 `base: process.env.BASE_PATH || "/"`（deploy workflow 在项目站会自动注入二者）。若主题模板内写了根相对 HTML/CSS 链接（如 `/posts/`、`/uploads/...`），须声明 `"rewriteBase": true`（或像 Fuwari 在构建脚本内重写）；但即便开启 `rewriteBase: true`，所有 XML/TXT 与绝对 meta 输出（`canonical`、`og:image`、`twitter:image`、JSON-LD、`rss.xml`、`robots.txt` `Sitemap:`、旧路径重定向页）仍**必须**直接用 `Astro.site` + `import.meta.env.BASE_URL` 拼接。
- `routes`：**必须**为 `{ path, label, labelEn? }[]` 对象数组且 `path` 尾斜杠与实际页面一致（省略会导致 `/#/site` 自定义菜单禁点，并跳过换主题时的 `pruneMenu` 死链裁剪）。
- `options[]`：每项包含 `key`、`label`、`labelEn?`、`type`（`"number" | "boolean" | "string" | "select"`）、`default`（及可选 `min`/`max`/`step`/`choices`/`group`/`hint`/`hintEn`）。**注意**：工作台 `Theme.tsx` 仅渲染 `group` 属于 `"look" | "content" | "features"` 的选项（省略时默认 `"look"`），其它 `group` 值会被静默隐藏。
- `languages`：使用下划线语言码数组（如 `["zh_CN", "en"]`）；工作台在 `languages.length >= 2` 时才启用语言切换器。主题内部须在 `<html lang>` 与 `Intl.DateTimeFormat` 将 `_` 转为 `-`（`zh-CN`），在 `og:locale` 将 `en` 映射为 `en_US`。

### 12.4 头部必输出项与安全基线

每一张公开 HTML 页面（含 `/404`，不含仅作旧外链兼容的静态跳转页）的 `<head>` 必须输出：

- `<link rel="canonical" href="...">`（绝对 URL，含项目站 `BASE_PATH`）
- 单条 `<script is:inline type="application/ld+json">`：文章页为 `BlogPosting`（含 `headline`、`description`、`url`、`image`、`datePublished`、`author`、`publisher`、`inLanguage`，有标签时含 `keywords`），其余页为 `WebSite`；序列化后**必须**转义 `<`、`>`、`&`、`\u2028`、`\u2029` 防 `</script>` 注入
- Open Graph 与 Twitter Card：`og:type`、`og:title`、`og:description`、`og:url`、`og:site_name`、`og:locale`、`og:image`（有封面用封面，无封面**必须**回退到主题自带且真实存在的默认分享图，且均按 `BASE_URL` 拼绝对 URL）、`twitter:card`、`twitter:title`、`twitter:description`、`twitter:image`
- `<meta name="theme-color" ...>`（建议浅/深色 `media="(prefers-color-scheme: ...)"` 成对输出）
- 站长验证码：`verification.google` → `google-site-verification`，`verification.bing` → `msvalidate.01`

安全与可访问性基线：
- 用户可控 URL 必须按用途分两套协议白名单校验（均拒绝 `javascript:`、`data:`、`//`）：
  - **导航与联系链接**（`profile.social`、`project.link`、`project.repoUrl`、`menu[].href`）：允许 `/`（非 `//`）、`http://`、`https://`、`mailto:`
  - **资源与图片地址**（`identity.logo`、`identity.favicon`、`post.cover`、`project.cover`、`profile.avatar`）：仅允许 `/`（非 `//`）、`http://`、`https://`（**拒绝 `mailto:`**）
- 所有 `target="_blank"` 外链必须带 `rel="noopener noreferrer"`（`mailto:` 不设 `target="_blank"`）
- 每张页面 `<h1>` 数量严格等于 1

### 12.5 i18n 最低要求

- 至少完整覆盖 **`zh_CN` 与 `en`**（在 `.site.json#languages` 声明）
- 覆盖范围包括**全部外壳文案**：导航、首页标题与区块、文章/作品列表、分页、归档、标签、搜索、关于回退、页脚、日期与阅读时长、空状态（0 文章 / 0 作品 / 0 标签）、404、无障碍 `aria-label`
- 界面翻译与文章正文分离：切换 `lang` 只改站点外壳，不改动学生 Markdown 正文

### 12.6 图片规则

- 正文 Markdown 渲染出的所有 `<img>`（以及主题头像/封面等非首屏 `<img>`）必须带 `loading="lazy"` 与 `decoding="async"`
- 对位于 `public/` 下的本地图片（含学生上传的 `/uploads/...`），构建时读取真实像素宽高并输出 `width` 与 `height`（须 `decodeURIComponent` 处理中文/空格文件名，并用 `realpath` 校验路径不越出 `public/` 目录）
- 远程或无法读取尺寸的图片只加 `loading="lazy"` 与 `decoding="async"`，**不得**注入伪造的固定宽高（避免小徽章被撑大或竖图变形）
- **禁止**在构建期改写学生 Markdown 里的图片 `src` 或转码 WebP（与「内容可携带」冲突）

### 12.7 允许的差异（视觉与体验自由度）

以下维度属于主题个性，**不做统一**：
- 配色方案、字体、字号、间距、圆角、卡片形态、明暗切换细节
- 首页模块排布与首屏视觉（如侧栏卡片、极简单栏、大标题叙事）
- 搜索交互形态（弹层 Pagefind、独立 `/search/` 页等——**有没有**统一，**长什么样**自由）
- 可选增强模块：阅读时间、目录（TOC）、置顶文章、上下篇导航、作品详情页（`/projects/<slug>/`）、评论位、多语言多副本构建（如 Fuwari 的 4 语言构建）

### 12.8 接入一套新主题的最小步骤

1. 在 `colophon-themes/themes/<id>/` 放入主题源码，补齐上述 §12.1–§12.6、`.site.json` 与 starter 内容（`posts/hello-world.md`、`projects/sample-project.md`、`spec/about.md`、`data/profile.json`、`data/site.json`）
2. 本地分别以根路径（`SITE_URL=https://example.github.io BASE_PATH=/`）与子路径（`SITE_URL=https://example.github.io BASE_PATH=/demo/`）构建并跑 `astro check`，确认 0 错误、全部必需路由存在且 `h1=1`、无 `localhost` 或上游占位文案
3. 在 `colophon-themes/themes.json` 新增一条记录（`id` / `name` / `description` / `demo` / `dir` / `thumb`），推送 `main`
4. 在 `https://colophonapp.pages.dev/app/` 中直接用该主题新建测试站并发布一次编辑，等待 Actions 绿灯，逐条 `curl` 验收 `/`, `/posts/hello-world/`, `/about/`, `/archive/`, `/tags/`, `/projects/`, `/404`, `/rss.xml`, `/robots.txt`, `/sitemap-index.xml`（及子 `sitemap-0.xml`）与 `og:image`

---

## 13. 一句话记住

> 引擎是别人的，构建是 GitHub 干的，托管是 Pages 给的。
> AI 是学生自己带的，我们只给一份契约和一个 MCP。
> **我们只做那 20 步里最劝退的部分，以及模板的审美。**

如果这个项目写了超过 5000 行代码，说明方向错了。
