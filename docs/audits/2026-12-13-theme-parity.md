# 三套主题横向检查 · 2026-12-13

前提：这三套主题是我们 fork 之后**自己维护**的，不是上游的只读副本。所以"主题=外观差异"是目标，不是现状。
本报告检查它们是否只有外观差异；不是的，逐条记为差距。

方法：逐主题读 `.site.json`、内容 schema、`src/pages`、`src/content`、`src/config|consts`、head 与 i18n；
不运行构建，只看声明与代码路径。

---

## 一、结论

**已经统一的（可以放心）**

| 维度 | 三套一致 |
|---|---|
| 作品目录 | `src/content/projects` |
| 资料文件 | `src/data/profile.json` |
| 站点设置来源 | 都读 `src/data/site.json` 的 identity / menu / analytics，Fuwari 与 Cactus、Sphere 都读 verification / features |
| 发布方式 | 都是静态站 + 同一个 workflow，`.site.json` 驱动构建 |
| 文章必需字段 | 三套都能接受 `title / published / description / tags / cover`（各自允许额外字段） |

**还没统一的（本报告的重点）**

| # | 差距 | 影响 | 判定 |
|---|---|---|---|
| T1 | Sphere 的文章目录是 `src/content/blog`，另两套是 `src/content/posts` | 跨主题回退会误删内容（0.3.2 已加护栏，但那是补丁） | **必须统一** |
| T2 | "关于"页：Fuwari 读 `src/content/spec/about.md`；Cactus 是**写死的样板文案**；Sphere **没有关于页** | 学生在应用里填的关于内容是假的，Cactus 还显示别人的介绍 | **必须统一** |
| T3 | 文章 URL：`/posts/` vs `/posts/` vs **`/blog/`** | 换主题后所有外链失效；sitemap 与统计路径全变 | **必须统一** |
| T4 | 归档页：Fuwari 有 `/archive`；Cactus、Sphere 没有 | 内容多了没法按时间翻 | **应当统一** |
| T5 | 标签页：Cactus 有 `/tags`；Fuwari 用 archive 的 query；Sphere 没有 | 同一份 tags 字段，三套呈现方式不同 | **应当统一** |
| T6 | 404 页：只有 Cactus 有 | 另两套在未命中时显示 GitHub 的 404 | **应当统一** |
| T7 | JSON-LD：只有 Fuwari 有 | Cactus / Sphere 的搜索结果没有作者、时间信息 | **应当统一** |
| T8 | 默认分享图：Cactus / Sphere 有，Fuwari 没有（只在有封面时输出） | Fuwari 用户的链接分享是空白卡片（BUGS B29） | **应当统一** |
| T9 | 分页：Fuwari / Cactus 有，Sphere 没有（`postsPerPage` 在 Sphere 上无效） | 同一项设置在三套主题上行为不同 | **应当统一** |
| T10 | i18n：Fuwari 有 10 种语言；Cactus / Sphere 只有我们补的"导航+页脚"小表 | 同一份 `lang` 值，三套主题能翻的范围差很多 | **应当统一**（至少 zh_CN / en 全量） |
| T11 | `theme-color`：三套都没有 | 手机浏览器地址栏与页面底色不一致 | 应当统一 |
| T12 | 正文图片：三套都没有 `width/height`，也没有 `loading="lazy"` | CLS 与长文加载（BUGS B42） | 应当统一 |

**允许不同的（外观与产品形态）**

- 配色、字体、间距、圆角、卡片形态、首页模块顺序
- 是否提供阅读时间、目录、相关文章、评论位
- 搜索的形态（Fuwari 是弹层、Cactus 是 pagefind 组件、Sphere 是独立 `/search` 页）——**有没有**要统一，**长什么样**不统一
- 作品详情页：Sphere 有 `/projects/<slug>`，另两套只有列表——这是"多给一点"，不是缺陷，不强制

---

## 二、矩阵

图例：✅ 有且工作 · ⚠️ 有但有差距 · ❌ 没有

### 2.1 内容契约

| 项 | Fuwari | Cactus | Sphere |
|---|---|---|---|
| 文章目录 | ✅ posts | ✅ posts | ⚠️ **blog**（T1） |
| 文章字段 | ✅ + category/lang | ✅ + pinned/ogImage | ✅ + draft |
| 作品目录 | ✅ projects | ✅ | ✅ |
| 作品字段 | ✅ 契约五项 | ✅ | ✅ 契约五项 + tags/published/repoUrl |
| 资料文件 | ✅ profile.json | ✅ | ✅ |
| 关于内容 | ✅ 读 spec/about.md | ⚠️ **写死**（T2） | ❌ 无关于页（T2） |

### 2.2 路由

| 路由 | Fuwari | Cactus | Sphere |
|---|---|---|---|
| `/` | ✅ | ✅ | ✅ |
| 文章列表 | ✅ `/` + `/2/` | ✅ `/posts/` | ✅ `/blog/` |
| 文章详情 | ✅ `/posts/<slug>/` | ✅ 同 | ⚠️ `/blog/<slug>/`（T3） |
| 作品 | ✅ `/projects/` | ✅ | ✅ `/projects/` + 详情 |
| 关于 | ✅ `/about/` | ⚠️ 写死 | ❌（T2） |
| 归档 | ✅ `/archive/` | ❌（T4） | ❌ |
| 标签 | ⚠️ `?tag=` 查询 | ✅ `/tags/` | ❌（T5） |
| 搜索 | ✅ 弹层 | ✅ 弹层 | ✅ 独立页 |
| 404 | ❌（T6） | ✅ | ❌ |
| rss / robots / sitemap | ✅ | ✅ | ✅ |

### 2.3 头部与分享

| 项 | Fuwari | Cactus | Sphere |
|---|---|---|---|
| canonical | ✅ | ✅ | ✅ |
| JSON-LD | ✅ | ❌（T7） | ❌ |
| `og:image` 默认值 | ⚠️ 仅封面（T8） | ✅ `/social-card.png` | ✅ `/open-graph.jpg` |
| `og:locale` | ⚠️ 无 | ✅ | ❌ |
| `theme-color` | ❌ | ❌ | ❌（T11） |

### 2.4 功能

| 项 | Fuwari | Cactus | Sphere |
|---|---|---|---|
| 分页 + `postsPerPage` | ✅ | ✅ | ❌（T9） |
| i18n 覆盖 | ✅ 10 种 | ⚠️ 导航/页脚（T10） | ⚠️ 导航/页脚 |
| 站点图标 / favicon / 页脚 | ✅ | ✅ | ✅ |
| 自定义菜单 | ✅ | ✅ | ✅ |
| GoatCounter | ✅ | ✅ | ✅ |
| 验证码 / robots | ✅ | ✅ | ✅ |

---

## 三、建议的统一架构

一条可执行的契约，写进 `AGENTS.md`，新主题也必须满足：

1. **内容位置固定**：`src/content/posts`、`src/content/projects`、`src/content/spec/about.md`、`src/data/profile.json`、`src/data/site.json`。
2. **必需路由固定**：`/`、`/posts/<slug>/`、`/projects/`、`/about/`、`/archive/`、`/tags/`、`/404`、`/rss.xml`、`/robots.txt`、sitemap。路径不随主题变。
3. **数值设置生效**：`postsPerPage`、`themeColorHue`、`features.rss/katex/robots`、`analytics.id/showOnSite`、`identity.*`、`menu`、`lang`。
4. **头部必输出**：canonical、JSON-LD、`og:*`（带默认图）、`twitter:*`、`theme-color`、`og:locale`。
5. **i18n 最低要求**：`zh_CN` 与 `en` 全量（导航、列表、分页、页脚、空状态、404）。
6. **图片**：所有 `<img>` 带 `width`/`height`，非首屏带 `loading="lazy"`。
7. **允许的差异**：颜色、字体、间距、卡片形态、首页模块顺序、搜索的界面形态、可选模块（阅读时间/目录/评论位/作品详情页）。

## 四、工作量

| 差距 | 估时 |
|---|---|
| T1 目录统一 + 老站点迁移 | 1 天 |
| T2 关于页读内容（Cactus 改成读 `spec/about.md`，Sphere 新增 `/about/`） | 0.5 天 |
| T3 文章 URL 统一（Sphere `/blog` → `/posts`，保留 `/blog` 301/重定向跳转） | 0.5 天 |
| T4 归档页（Cactus、Sphere 各一个） | 0.5 天 |
| T5 标签页（Sphere 加 `/tags/`，Fuwari 保持 query 也可，但要有独立入口） | 0.5 天 |
| T6 404（两套各一个，复用 Cactus 的样式） | 0.3 天 |
| T7 JSON-LD（两套接 Fuwari 的实现） | 0.5 天 |
| T8 默认分享图（Fuwari 补） | 0.2 天 |
| T9 Sphere 分页 | 0.3 天 |
| T10 i18n 全量（Cactus、Sphere） | 1 天 |
| T11 `theme-color`（三套） | 0.2 天 |
| T12 图片尺寸与 lazy（三套 markdown 输出） | 0.5 天 |

合计约 **6 天**，可以分批交付，每批切到真站验收。

## 五、这次检查没做的

- 没有逐页对比三套主题的**视觉**（那是设计问题，不是架构问题）
- 没有跑构建（本报告只基于声明与代码路径；每批改动时再真站验）
- 没有检查三套主题的依赖版本是否一致（`package.json` 差异留着，等有人升级时再统一）
