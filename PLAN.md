# Colophon 开发计划

> 只写**接下来做什么、做到什么程度算完**。
> 已交付的细节在 git 历史、commit 和 Actions 里，不在这里；约束在 [AGENTS.md](./AGENTS.md)，踩坑在 [LESSONS.md](./LESSONS.md)。缺陷不再单独登记。
> 发版后：把已完成的小节压成 §2 的一行能力，删掉过程证据。

修订：2026-12-16

---

## 0. 现状

| | |
|---|---|
| 应用 | <https://colophonapp.pages.dev>（`/` 落地页，`/app/` 工作台） |
| 仓库 | <https://github.com/GakkiLov3/colophon>（MIT） |
| 演示站 | `gakkilov3.github.io/colophon-demo/` |
| 当前版本 | **0.3.8 已完成**（并发保护：同浏览器多标签页协调 + 多设备乐观并发；工作台体验与视觉已交付） |
| 下一版 | **0.4 小笺 + 主题统一便笺 + 工作台每日活动**（2–2.5 周） |
| 之后 | 0.4 小笺 → 0.5 Agent 契约 → 0.6/1.0 |

---

## 1. 成功判据

| 判据 | 目标 | 现状 |
|---|---|---|
| 新账号从登录到网站上线 | ≤ 10 分钟 | ✅ 约 3 分钟 |
| 首次发布后看到内容 | ≤ 3 分钟 | ✅ 47–54 秒 |
| 改一篇文章再发布 | ≤ 90 秒 | ✅ 47 秒 |
| 同一站点并发编辑 | 不互相覆盖草稿；同文件冲突必须提示，不静默覆盖 | ✅ 0.3.8 |
| 需要终端 / YAML / 装软件 | 0 次 | ✅ |
| 构建失败有中文提示 + 日志 | 100% | ✅ |
| 打开应用看到自己的站 | ≤ 2 秒 | ✅ 冷启动 1.7s / 有缓存 0.4s |
| 站点按访客语言显示 | 浏览器语言匹配时进对应外壳，所有主题一致 | ✅ Fuwari 4 种语言；Cactus / Sphere / 模板 zh_CN + en |
| 不懂 Markdown 也能写 | 按钮 + 粘贴，标记默认藏起 | ✅ |
| 能装到桌面、分享有卡 | manifest + 图标 + OG | ✅ |
| 访客数据不经过我们 | 学生浏览器直连自己的 GoatCounter | ✅ |
| 站点身份可配置 | logo / 图标 / 页脚 / 菜单在应用内完成 | ✅ 三套主题 |
| 按标签组织内容 | 标签聚合 + 反查 | ✅ 不做分类 |
| 小笺（日历 / 日 / 月 / 标签筛选） | 写一条选日期 → 发布 → 站点日历当天出现；每套内置主题都有入口与页面 | ❌ 0.4 |
| 工作台每日活动 | 概览显示过去一年站点仓库提交热力图；发布后当天 +1 | ❌ 0.4 |

---

## 2. 已交付能力

| 版本 | 能力 |
|---|---|
| 0.1–0.2.7 | GitHub 登录、建站、资料 / 文章 / 作品编辑、单次 commit 发布、换主题、图片上传、主题色、构建进度 |
| 0.2.8 | 站点语言：内容一份，按语言构建多套外壳（`/`、`/en/`、`/zh_TW/`、`/ko/`） |
| 0.2.9 | 写作体验：CodeMirror 编辑器、工具栏、藏标记、标签块、表格编辑、阅读预览 |
| 0.3–0.3.1 | 站点设置与主题设置分组、站点身份、菜单、分页、RSS / KaTeX / robots / 验证码、GoatCounter |
| 0.3.2 | 部署可观测性：按 commit 查步骤、失败定位、一键报告、发布历史、内容回退 |
| 0.3.4 | 三阶段进度、回退分级确认、三套主题目录 / 路由 / 能力统一、主题契约写进 AGENTS、审计发现全部清零 |
| 0.3.5 | 共享主题实现（head / i18n / robots / analytics / social / 多语言 / 通用 Markdown / 图片）、能力目录与选项过滤、`check:theme` 检查器、最小合规模板主题、PR / CI 贡献流程 |
| 0.3.6 | 独立 `colophon-fuwari` 演示站；`image` 主题选项与 Fuwari 头图；三套主题 KaTeX + 代码高亮/复制按钮；工作台视频/Admonition/GitHub 卡片/Spoiler/KaTeX/高亮预览与工具、图标化工具栏、Fuwari 风格主题色卡片 |
| 0.3.7 | 作品 `start`/`end`/`present` 与本地化时段；文章 + 作品双时间线排序、侧栏/等价内容卡片与 SSR 计数；站点分享图与 `og:image` 优先级；JSON-LD 统一与分页 `rel=prev/next`；图片 alt 提示、可读上传文件名、Search Console 指引、发布前自检 |
| 0.3.8 | 同浏览器多标签页租约、草稿 / 站点选择 / 发布进度同步与接管；发布、站点设置、换主题统一 `expectedParentSha` 与冲突路径分析，同文件三选一 / 不同文件合并确认；远端更新提示不覆盖表单；刷新 / 上传 / 设置自身提交基准修正；回退 HEAD 拦截 |

---

## 3. 路线图

### 3.1 v0.3.5 —— 主题架构与贡献规范（已完成）

已完成。共享实现、能力目录、检查器、模板主题与贡献流程的验收证据在 [docs/acceptance-0.3.5.md](./docs/acceptance-0.3.5.md)。

### 3.2 v0.3.6 —— Fuwari 体验对齐与工作台打磨（已完成）

已完成。演示站、头图主题选项、通用 Markdown/视频/KaTeX/代码复制、工作台预览与图标化、主题色卡片的验收证据在 [docs/acceptance-0.3.6-0.3.7.md](./docs/acceptance-0.3.6-0.3.7.md)。


### 3.3 v0.3.7 —— 内容模型、时间线与写作细节（已完成）

已完成。作品日期与双时间线、内容卡片、社交/微信、站点分享图、Search Console 指引、alt 提示与可读上传文件名、分页元数据与发布前自检的验收证据在 [docs/acceptance-0.3.6-0.3.7.md](./docs/acceptance-0.3.6-0.3.7.md)。


### 3.4 v0.3.8 —— 多标签页与多设备并发保护（已完成）

已完成。多标签页租约与同步、多设备乐观并发与冲突选择、远端更新提示、设置 / 主题 / 回退拦截及生产真实浏览器验收证据在 [docs/acceptance-0.3.8.md](./docs/acceptance-0.3.8.md)。

### 3.5 v0.4 —— 小笺 + 全主题便笺 + 工作台每日活动（2–2.5 周）

**范围**

| 模块 | 要做的事 |
|---|---|
| 内容契约 | 新内容类型 `notes`：`src/content/notes/*.md`，字段 `date: YYYY-MM-DD`、`tags`、正文；扁平目录、无标题/摘要/封面；slug 创建时生成 `YYYYMMDD-HHmm`（冲突 `-2`）且编辑不改名；排序 `date` 倒序、同日 slug 倒序 |
| Core | `Note` / `SiteState.notes`；解析、序列化、校验、路径、待发布 sanitize/apply、GraphQL + REST 读取、发布允许路径、回退 `contentRoots`、换主题目录保留 / 搬迁 / 非便笺主题保护；`getSiteActivity`（默认分支 + owner 作者 + 最近 12 个月提交，分页 / 封顶 / 截断） |
| 工作台 | 「小笺」导航与 `#/notes`：快速输入（复用 Markdown 编辑组件、图片上传、日期选择默认今天 + 今天/昨天快捷、标签输入）、日 / 月记录本视图、标签筛选、编辑 / 删除、待发布 / 发布 / 冲突 / 回退复用现有链路；换到无 notes 主题时拦截未发布草稿、不删已发布文件；缓存版本升级；中英文文案 |
| 主题（地板能力） | 0.4 起 `notes` 进入地板：Fuwari / Cactus / Sphere / template **全部**支持 `/notes/` 与 `/notes/tag/<slug>/`；默认导航（含移动抽屉）有本地化「小笺」；内容卡片显示便笺计数与链接；`routes` 含 `/notes/`；`_shared/notes.ts` + `notes.css` + `i18n.ts` 作为唯一共享实现；空状态、排序、聚合、`A/B` 与 `A B` 合并；小笺不进 `/archive/`、`/rss.xml`、`/tags/`、站内搜索 |
| 活动热力图 | 工作台概览主列（预览下方）显示 GitHub 风格过去一年每日活动：按仓库提交次数 5 档强度、本地时区归日、月份 / 星期 / 悬停 tooltip / 少→多图例 / 年度总数；localStorage 缓存 + `headSha` 变化 / 发布后刷新；懒加载不阻塞启动；错误就地重试；无新依赖、明暗与键盘可达 |
| 检查器与文档 | `check-theme` 对每套主题强制检查便笺字段 / 路由 / 标记 / 导航 / 内容卡片 / 语言外壳 / 空状态 / fixture 行为；`THEMES.md`、`CONTRIBUTING*.md`、`AGENTS.md §8`、`PLAN.md` 同步 |

**不做**

- 未来新主题没有豁免：新主题从 template 继承，不提供 `notes` 不过检查；0.4 内 Fuwari / Cactus / Sphere / template 全部实现
- 便笺详情页、私有便笺、评论点赞、云草稿、服务端计数
- 小笺进 `/archive/`、`/rss.xml`、`/tags/`、站内搜索
- 热力图统计未发布本地草稿；工作台移动端

**分阶段**

| Phase | 内容 | 估算 |
|---|---|---|
| P0 | 命名「小笺」与契约冻结（PLAN / AGENTS / THEMES / CONTRIBUTING） | 0.5 天 |
| P1 | Core 便笺模型 + 测试 | 1.5 天 |
| P2 | 工作台小笺界面 + 测试 | 3 天 |
| P3A | `_shared` 便笺 kit + template 参考实现 + 检查器便笺检查 | 2 天 |
| P3B | Fuwari / Cactus / Sphere 三套主题接入 + 检查器全量通过 | 3 天 |
| P4 | Core `getSiteActivity` + 工作台热力图 + 测试 | 2 天 |
| P5 | 集成、真站全链路验收（三套主题 / 旧站升级 / 回退 / 并发）、部署、验收文档 | 2 天 |

**每阶段验收方式**：每个子阶段完成后由独立 subagent 做对抗式验收（只读核对代码、运行命令、对照验收项与证据），未通过先修再审；最终必须在真实生产环境（已部署 `colophonapp.pages.dev` + 真实 GitHub Pages 站点）用 ego-browser 走真实交互并留存证据。证据写入 `docs/acceptance-0.4.md`（命令、输出、部署地址、提交 SHA、curl 片段、浏览器截图路径）。

**总验收**：在应用里写一条小笺并选日期 → 发布 → 站点日历当天出现；tag 可筛选；三套主题都有 `/notes/`、导航入口、内容卡片与空状态；旧站更新主题文件后获得能力；换主题 / 回退 / 并发保护不丢小笺；工作台热力图与真实仓库提交一致且发布后当天 +1。

**风险**

| 风险 | 对策 |
|---|---|
| 三套主题导航 / 布局各异导致接入不一致 | 共享 `_shared/notes.ts` 数据与 URL 逻辑 + `notes.css` 基础标记；`check-theme` 全量强制；template 作为参考实现 |
| 旧主题站点（无 `notes`）直接打开工作台 | 应用按能力隐藏入口并保留文件；「更新主题文件」或换新主题后出现 |
| 旧站点升级时缺 `src/content/notes/` 目录 | 主题集合在缺失目录时返回空集合；检查器专门构建无目录 / 空状态 |
| 热力图作者过滤不准 / 拖慢启动 | Core 用真实只读 smoke 验证 GitHub 返回作者字段；懒加载 + 本地缓存 + `headSha` 失效 |
| 检查器时间变长 | 空状态只做一次根路径构建；fixture 与现有检查复用构建 |

### 3.6 v0.5 —— Agent 契约（1–2 周）

| 任务 | 说明 |
|---|---|
| 每个学生仓内置 `AGENTS.md` | 内容位置、字段、发布方式、常见错误 |
| `colophon-mcp` | `get_site` / `validate` / `publish` 优先；写操作最后 |
| Device Flow | CLI / MCP 登录，复用同一个 OAuth App |

验收：在 Claude Code / Cursor 里说"帮我加一篇文章 / 改菜单"，能跑通并发布。

### 3.7 v0.6 / v1.0 —— 打磨与公开

错误文案全量中文化、新手引导、离线壳、文档、6+ 主题、升级路径；再评估移动端。

---

## 4. 未决

| 问题 | 建议 |
|---|---|
| 小笺用 Markdown 还是 JSON | Markdown（可整包带走，与文章一致） |
| 是否建 `colophon` 组织 | 多人维护前再建，目前不影响任何代码 |

---

## 5. 风险

| 风险 | 对策 |
|---|---|
| 主题功能是乘法 | 每主题单独接；应用按 `.site.json` 只显示支持的项；小笺已进入地板，检查器强制全部主题通过 |
| 三套主题 i18n / 多语言完整度不同 | 0.3.5 统一补齐；以后由 `check:theme` 强制校验；小笺共享 i18n 键 |
| 学生不会填统计标识符 | 三步指引 + `validate()` 当场报错 + 发布后抓首页确认 code 出现 |
| 只读 key 被写进公开仓库 | 只进 `sessionStorage`；`validate()` 检查 `site.json` 不出现 key 字段 |
| GoatCounter 不允许浏览器直连 | 开工前实测 CORS；不行就降级为"打开报表"链接，**不加服务端代理** |
| 改主题 / 换主题丢内容 | 迁移 + 删除旧主题文件 + 跨主题拒绝；每次真站验证；小笺目录跨主题保护 |
| 国内访问 GitHub 慢 | GraphQL + 缓存，冷启动 1.7s；接受为前提 |
| 并发保护拖慢或阻断发布 | 只在写路径校验 `expectedParentSha`；远端只改不同文件时合并确认；冲突时保留草稿并提供明确选择；不引入服务端状态 |

---

## 6. 验收（每版通用）

1. 全新小号：登录 → 建站 → 写一篇 → 发布 → 看到站点。
2. 故意写坏 frontmatter：构建失败，旧站仍在线上。
3. 清缓存重进：≤ 1 秒看到内容。
4. 改动主题或发布链路：在**真站**上逐条 `curl`，响应必须以 `</html>` 收尾才算完整。
5. 换主题：内容不丢、URL 不变、设置仍生效。
6. 每个子阶段由独立 subagent 做对抗式验收并留存证据。

0.3.5 已完成，验收证据见 [docs/acceptance-0.3.5.md](./docs/acceptance-0.3.5.md)。
0.3.6 / 0.3.7 已完成，验收证据见 [docs/acceptance-0.3.6-0.3.7.md](./docs/acceptance-0.3.6-0.3.7.md)。
0.3.8 已完成，验收证据见 [docs/acceptance-0.3.8.md](./docs/acceptance-0.3.8.md)。追加：同浏览器双标签页不互相覆盖草稿；两台设备从同一 HEAD 改同一文件时，后发布者看到冲突选择而非静默覆盖；改不同文件两边都保留。

0.4 追加验收（真站 + 真实浏览器，证据写入 `docs/acceptance-0.4.md`）：
- 写一条小笺并选日期 → 发布 → 站点 `/notes/` 日历当天出现；`/notes/tag/<tag>/` 可筛；日历标记与月 / 日聚合 SSR 正确
- Fuwari / Cactus / Sphere 三套主题均有 `/notes/`、默认导航「小笺」、内容卡片计数与链接、空状态、明暗样式
- 旧 0.3.8 站点「更新主题文件」后获得小笺能力，原内容不丢；未更新前工作台不显示入口也不报错
- 换主题（Fuwari → Cactus → Sphere → Fuwari）小笺与页面保留；未发布小笺草稿换到无能力主题前被拦截；回退可撤销小笺；并发改同一小笺触发冲突三选一
- 概览每日活动热力图与真实仓库提交一致、发布后当天 +1、断网重试可用、首个页面加载不因热力图超时
- 0.4 所有检查命令全绿：`core` test/typecheck、`web` test/typecheck/build、`colophon-themes` sync:kit:check + check:theme all

（手机不在验收范围；主题自己的响应式是主题的事。）

---

## 7. 命令

```bash
pnpm install
cd core && pnpm test && pnpm typecheck
cd ../web && pnpm test && pnpm typecheck
cd core && pnpm smoke            # 真实 GitHub 冒烟（只读）
cd core && pnpm smoke -- --publish
cd web && pnpm build
npx wrangler pages dev dist --compatibility-date 2026-01-01
cd ../colophon-themes && pnpm sync:kit:check && pnpm check:theme all
cd ../web && npx wrangler pages deploy dist --project-name colophonapp
```

环境变量与回调地址见 [AGENTS.md](./AGENTS.md) §7。内部账号 ID、D1 库名、部署令牌不写进仓库。
