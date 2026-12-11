# Colophon 开发计划

> `AGENTS.md` 定"为什么"和"不做什么"，本文定"先做什么、做到什么程度算完"。
> 冲突时以 `AGENTS.md` 为准。

修订：v1.0 · 2026-12-11 · 在 0.2.7 之后重排路线（站点能力优先于 Agent）

---

## 0. 一句话与现状

**不会命令行的学生，从打开网页到拿到自己的网址，不离开浏览器、不用终端、不超过 10 分钟。**

这句话已经成立：登录 → 建站 → 写文章 → 发布 → 看到访问数，整条漏斗在真实 GitHub 账号上跑通。

但"站点本身的能力"还很薄——语言写死中文、没有分类/菜单/站点身份/闪念。对标 Gridea Pro，站点侧大约只做到两三成。接下来的版本全部补这一块，MCP/Agent 往后放。

| | |
|---|---|
| 应用 | **https://colophonapp.pages.dev** |
| 开源 | **https://github.com/GakkiLov3/colophon**（MIT） |
| 演示站 | `gakkilov3.github.io/colophon-v2/`（Fuwari）、`/colophon-cactus/`（Cactus） |

---

## 1. 成功判据

| 判据 | 目标 | 现状 |
|---|---|---|
| 新账号从登录到网站上线 | ≤ 10 分钟 | ✅ 约 3 分钟（含首次构建） |
| 首次发布后看到内容 | ≤ 3 分钟 | ✅ 47–54 秒 |
| 改一篇文章再发布 | ≤ 90 秒 | ✅ 47 秒 |
| 需要终端 / YAML / 装软件 | 0 次 | ✅ |
| 构建失败有中文提示 + 日志 | 100% | ✅ |
| 打开应用看到自己的站 | ≤ 2 秒 | ✅ 冷启动 1.7s / 有缓存 0.4s |
| **站点能按学生需要切换语言** | zh / en | ❌ 写死中文 → 0.2.8 |
| **站点身份可配置**（logo/图标/页脚/菜单） | 全部在应用内完成 | ❌ → 0.3 |
| **按分类/标签组织内容** | 分类页 + 标签反查 | ❌ → 0.3 |
| **闪念（日历/日/月）** | 发布后日历可见 | ❌ → 0.4 |

---

## 2. 已交付

### 2.1 产品能力（0.1–0.2.7）

| 能力 | 说明 |
|---|---|
| GitHub 登录 | OAuth App + 一个 Pages Function 换 token；token 只在 sessionStorage |
| 建站 | 从骨架仓生成公开仓库 + 复制主题目录 + 开 Pages；根地址/子路径二选一 |
| 名字被占 | 不覆盖、不静默改名；自动回退子路径并解释（见 §5） |
| 回到已有站点 | 记住 `owner/repo`，也可输入仓库名连接 |
| 资料 / 文章 / 作品 | 增删改 + 中文校验；单次 commit 发布 |
| 换主题 | 主题文件替换 + 内容迁移到新主题目录；不丢文章 |
| 图片上传 | 头像/封面 → `public/uploads/`，返回站内路径 |
| 站点选项 | 主题色写入 `src/data/site.json`，主题读取 |
| 访问统计 | D1 计数，概览显示今天/7 天/总计 + 最热页面 |
| UI | Studio 布局、日/夜/跟随系统、应用内 zh/en、主题缩略图 |

### 2.2 实测数字

| 场景 | 数字 |
|---|---|
| 发布（push → 部署完成） | **47–54 秒** |
| 首次构建 | 25–32 秒 |
| 建站（生成 + 复制主题 + 开 Pages） | 30–39 秒 |
| 冷启动（2 个请求：GraphQL + Actions） | **1.7 秒** |
| 有缓存打开 | **432–569ms** |
| 构建失败 | 旧站原样在线，坏页面不上线 |

### 2.3 已知不足

| 问题 | 影响 | 计划 |
|---|---|---|
| 站点语言写死 `zh_CN` | 给国外看的站也是中文外壳 | **0.2.8** |
| 无 logo/favicon/页脚/菜单配置 | 站点不像"自己的" | 0.3 |
| 无分类页、无标签反查 | 内容多了找不到 | 0.3 |
| 无闪念 | 轻量记录无处放 | 0.4 |
| 统计无鉴权、无 UV | 可被刷；数字是 PV | 0.5（token） |
| 移动端未打磨 | 手机能用不好看 | 明确不做，1.0 再评估 |

---

## 3. 路线图

顺序已按"站点能力优先"重排：**0.2.8 → 0.3 → 0.4 → 0.5（原 MCP）→ 0.6/1.0**。

### 3.1 v0.2.8 —— 站点语言（0.5–1 天）

目标：学生写英文内容时，站点的导航、日期、页脚、RSS 也是英文。

| 任务 | 说明 |
|---|---|
| `lang` 选项 | 写入 `src/data/site.json`：`"lang": "zh_CN" \| "en"` |
| 主题读取 | Fuwari 的 `siteConfig.lang` 改为读选项；`<html lang>` 同步 |
| 日期 / RSS | 日期格式与 RSS 语言跟随 `lang` |
| 应用界面 | 主题页新增「站点语言」，与顶栏的「应用语言」分开 |
| 覆盖范围 | 先 Fuwari（i18n 完整），再 Sphere；Cactus 需要补文案 |

验收：同一个站切到 `en`，导航/日期/页脚/RSS 变英文，**文章内容不变**；切回 `zh_CN` 恢复。

风险：三套主题的 i18n 完整度不同；按主题逐个验收，不齐的标"未支持"。

### 3.2 v0.3 —— 站点设置与主题能力（1.5–2 周）

目标：学生在应用里把站点"变成自己的"，不写代码。

| 任务 | 说明 | 依赖 |
|---|---|---|
| 站点身份 | logo、favicon、icon、页脚文字；图片走已有上传 | 选项 + 主题 |
| 主题选项 | 每页文章数、RSS 开关、KaTeX、构建时 WebP、主题色 | 主题逐个接 |
| 分类 | posts frontmatter 增加可选 `category`；分类页 + 分类筛选 | schema + 主题 |
| 标签反查 | 标签页聚合所有文章（已有 tags 字段） | 主题 |
| 自定义菜单 | `site.json.menu[]`，主题渲染顶栏/侧栏 | 选项 + 主题 |
| SEO / 分享 | title/description/OG/JSON-LD，统一在主题 head 生成 | 主题 |
| 站长验证 / 索引 | meta 验证标签、robots | 选项 |
| Google Analytics（可选） | 学生填 GA ID；与自建计数并存、互不替代 | 选项 |

验收：语言、logo、favicon、菜单、每页数、分类、GA 全部在应用内改完；发布后站点生效；内容零丢失。

风险：**这是"主题数 × 功能数"的乘法**。每套主题要单独接；应用只展示该主题声明支持的选项（`.site.json.options`），不支持的显示"该主题未提供"。

### 3.3 v0.4 —— 闪念（1.5–2 周）

目标：像 Gridea 的"闪念"——快速记一句，按日历回看。

| 任务 | 说明 |
|---|---|
| 内容类型 | `src/content/notes/*.md`：`date`、`tags`、正文；与 posts 分离 |
| 应用界面 | 快速输入框 + 日期选择；日/月记录本视图 |
| 主题支持 | 日历页、按日/月聚合、tag 过滤；先做一套支持它的主题 |
| 发布 | 与现有单次 commit 流程一致 |

验收：在应用里写一条闪念并选日期 → 发布 → 站点日历当天出现；tag 可筛选。

风险：这是新内容类型，不是"选项"；没有主题支持就等于没有。需要至少一套主题先实现。

### 3.4 v0.5 —— Agent 契约（原 0.3，1–2 周）

| 任务 | 说明 |
|---|---|
| 每个学生仓内置 `AGENTS.md` | 内容位置、字段、发布方式、常见错误 |
| `colophon-mcp` | `get_site` / `validate` / `publish` 优先；写操作最后 |
| Device Flow | CLI / MCP 登录，复用同一个 OAuth App |
| 统计 token | 建站时生成 per-site token，Worker 校验，防刷 |

验收：Claude Code / Cursor 里说"帮我加一篇文章 / 改菜单"，能跑通并发布。

### 3.5 v0.6 / v1.0 —— 打磨与公开

发布历史与一键回滚、错误文案全量中文化、新手引导、离线壳、文档、6+ 主题、升级路径；统计 token 上线；再评估移动端。

---

## 4. 站点选项契约（0.2.8 起）

统一写进 **`src/data/site.json`**，主题读取；应用只展示主题声明支持的项。

```jsonc
{
  "lang": "zh_CN",                 // zh_CN | en（0.2.8）
  "themeColorHue": 250,            // 已有
  "identity": {                    // 0.3
    "logo": "/uploads/logo.png",
    "favicon": "/uploads/favicon.ico",
    "footer": "© 2026 你的名字"
  },
  "menu": [                        // 0.3
    { "label": "作品", "href": "/projects/" },
    { "label": "关于", "href": "/about/" }
  ],
  "postsPerPage": 10,              // 0.3
  "features": {                    // 0.3
    "rss": true,
    "katex": true,
    "webp": true
  },
  "analytics": { "gaId": "" }      // 0.3，可选
}
```

原则：

- **选项只写值，不写实现**；主题决定怎么用，不支持就忽略。
- 应用从 `.site.json.options` 读"这套主题支持哪些项"，只渲染支持的，避免"改了没反应"。
- 新增字段必须向后兼容：老站点没有 `identity` 时用主题默认值。

---

## 5. 内容契约

```
src/content/posts/*.md      title, published, description, tags, cover
src/content/projects/*.md   title, cover, link, description, order
src/data/profile.json       name, tagline, avatar, bio, social[], email
src/data/site.json          站点选项（见 §4）
```

计划中的增量（向后兼容，全部可选）：

- posts 增加 `category`（0.3）
- 新增 `src/content/notes/*.md`（0.4）
- `lang` 只影响站点外壳，不翻译内容

序列化统一在 `core/content.ts`；只允许改内容区与 `site.json`，越界路径直接抛错。

---

## 6. Gridea Pro 功能对照

| 能力 | 属于哪层 | 现状 | 计划 |
|---|---|---|---|
| 站点语言 | 主题 + 选项 | ❌ | 0.2.8 |
| Logo / Favicon / Icon / 页脚 | 选项 + public | ❌ | 0.3 |
| 每页数 / RSS / KaTeX / WebP | 主题选项 | 主题自带未暴露 | 0.3 |
| 分类 / 标签反查 | schema + 页面 | 只有 tags | 0.3 |
| 自定义菜单 | 选项 + 主题 | ❌ | 0.3 |
| SEO / OG / 结构化数据 / 验证 | 主题 head | 部分 | 0.3 |
| Google Analytics ID | 选项 | ❌（有自建计数） | 0.3 |
| 闪念（日历/日/月/tag） | 新内容类型 + 主题 | ❌ | 0.4 |
| 自定义 CDN / 图床 | 部署层 | 不需要 | 不做 |
| 本地构建 / 桌面分发 | 架构 | 刻意不做 | 不做 |

**为什么不做本地构建/桌面端**：Gridea 的模型是本地构建推 HTML，内容锁在电脑上；我们选 Actions 构建，内容在 GitHub、站能带走。这是 `AGENTS.md` 锁定的，不重开。

---

## 7. 架构（现状）

```
Colophon/
├── core/        纯 TS：site / content / validate / publish / runs / themes / graphql-site
├── web/         Vite + React + TS；Studio 界面 + functions/api/{token,hit,stats}
├── design/      0.2.5 的 UI 探索（demo 与截图）
└── PLAN.md / AGENTS.md / README.md

colophon-template/   学生仓库骨架（通用 workflow + 脚本）
colophon-themes/     themes.json + themes/{fuwari,sphere,cactus} + previews/
```

### 分层铁律

- `core/` 不 import DOM、React、环境变量；浏览器和 Node 都能跑。
- `web/` 只做"取数据 → 渲染 → 调 core"，不直接写 GitHub API。
- 服务端只有 Pages Functions：token 交换、hit、stats。无数据库会话、不存 token。
- core 的函数签名 ≈ 未来 MCP 的 tool schema；新能力先写 core。

### 一次发布

```
Change[] → 读 ref/tree → blobs → tree(base_tree) → commit → PATCH ref
→ Actions: install → build → deploy-pages
→ 按 commit sha 找 run → 轮询 jobs → 四段进度
```

### 关键端点与权限

| 用途 | 端点 |
|---|---|
| 建站 | `POST /repos/{skeleton}/generate` |
| 开 Pages | `POST /repos/{o}/{r}/pages {build_type:"workflow"}` |
| 读内容 | `POST /graphql`（一次拿全站） |
| 提交 | `git/blobs` · `git/trees` · `git/commits` · `git/refs` |
| 构建 | `GET /actions/runs` · `/actions/runs/{id}/jobs` |

scope 只有 `public_repo`；模板走"从骨架生成"，所以不需要 `workflow` scope。

### 成本

Cloudflare Pages（静态不限、函数 10 万次/天）、D1（10 万写/天、500 万读/天）、GitHub 公开仓 Actions（不计分钟）、OAuth App 免费。超限是限流，不扣费。

---

## 8. 命名与冲突

`<username>.github.io` 每账号唯一，**永远不覆盖**。

| 选项 | 结果 |
|---|---|
| A 根地址 | `https://<用户名>.github.io/`（需要名字空着） |
| B 子路径 | `https://<用户名>.github.io/<仓库>/`（永远可用） |
| C 释放名字 | 学生给旧仓改名；旧站移到 `/<旧名>/`，不会消失 |

私有旧仓对 `public_repo` 不可见：界面先显示"可用"，创建时 422 再自动回退 B 并说明。已实测。

---

## 9. 风险

| 风险 | 现状/对策 |
|---|---|
| 主题功能是乘法 | 每主题单独接；应用按 `.site.json.options` 只显示支持的项 |
| 三套主题 i18n 完整度不同 | 0.2.8 先 Fuwari，未支持的主题明确标注 |
| 统计可被刷 | 0.5 加 per-site token；当前仅内部试用 |
| 统计额度在项目方 | 免费额度足够一个学院；公开前文档说明 |
| 改主题/换主题丢内容 | 已实现迁移 + 删除旧主题文件；真实站点验证过 |
| 跨文件 `@apply` 偶发失败 | 模板禁止（曾 3 次坏 1 次） |
| `configure-pages` 用 GITHUB_TOKEN 开不了 Pages | 建站时用用户 token 先开（已实现） |
| 国内访问 GitHub 慢 | 走 GraphQL + 缓存，冷启动 1.7s；接受为前提 |

---

## 10. 验收（每个版本结束都要走）

通用：

1. 全新小号：登录 → 建站 → 写一篇 → 发布 → 看到站点。
2. 故意写坏 frontmatter：构建失败，旧站在线。
3. 清缓存重进：≤ 1 秒看到内容。
4. 手机宽度：不横向滚动，按钮可点。

0.2.8 追加：切 `en` 后导航/日期/页脚/RSS 变英文，内容不变。

0.3 追加：改 logo、favicon、菜单、每页数、分类、GA，发布后全部生效，内容零丢失。

0.4 追加：写一条闪念 → 日历出现 → tag 可筛。

0.5 追加：在 Claude Code 里"帮我加一篇文章"，能发布。

---

## 11. 仍需拍板

| 问题 | 建议 |
|---|---|
| 站点语言支持哪些 | 先 zh_CN + en；ja 等看需求 |
| 闪念用 Markdown 还是 JSON | Markdown（可整包带走，和文章一致） |
| 分类是单选还是多选 | 单选 `category`；多分类用 tags |
| 主题支持矩阵怎么展示 | 主题页标注"支持：语言/菜单/分类…"，不支持的置灰 |
| GA 与自建计数 | 并存，GA 可选；自建计数默认开 |
| 是否建 `colophon` 组织 | 0.3 前，方便多人维护 |

---

## 12. 附录：环境与命令

| 项 | 值 |
|---|---|
| Cloudflare 账号 | `44e78802a508be61439c51336ca67e44` |
| Pages 项目 | `colophonapp` |
| OAuth App | `Colophon`（4103385），Client ID `Ov23liRpc1itUcXFLL4M`，回调 `https://colophonapp.pages.dev/` |
| D1 | `colophon-analytics`（`6c87cbf8-1b58-4773-a61b-9e9381d0bd9d`） |
| 主题仓 | `GakkiLov3/colophon-themes`（fuwari / sphere / cactus） |
| 骨架仓 | `GakkiLov3/colophon-template` |

```bash
# 测试 / 类型
cd core && pnpm test && pnpm typecheck

# 真实仓库冒烟（只读 / 发布）
cd core && pnpm smoke
cd core && pnpm smoke -- --publish

# 部署 Web
cd web && pnpm build
export CLOUDFLARE_API_TOKEN=$(grep -E '^oauth_token' ~/Library/Preferences/.wrangler/config/default.toml | sed -E 's/.*"(.*)"/\1/')
npx wrangler pages deploy dist --project-name colophonapp
```

### 教训（都写进了代码）

1. 顶层 `run.status` 会在 build 完成、deploy 排队时退回 `queued`——必须看 jobs。
2. 纯日期按本地、带时间按 UTC、`YYYY-MM-DD` 原样，否则东八区差一天。
3. 发布后按 commit sha 找 run，最新 run 还是上一次的。
4. 浏览器 `fetch` 必须 `bind(globalThis)`，否则 Illegal invocation。
5. GitHub API 响应会被浏览器缓存，请求要 `cache: "no-store"`。
6. 路径重写必须幂等（Astro 自己会给 `/_astro/` 加 base）。
7. 换主题要删除旧主题文件，否则两个主题的页面共存。
8. 主题必须声明 `packageManager`，否则 `pnpm/action-setup` 报版本缺失。
9. 主题的 projects 不要强制日期（契约里没有）。
