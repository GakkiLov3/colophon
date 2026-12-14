# Colophon 开发计划

> 只写**接下来做什么、做到什么程度算完**。
> 已交付的细节在 git 历史、commit 和 Actions 里，不在这里；约束在 [AGENTS.md](./AGENTS.md)，踩坑在 [LESSONS.md](./LESSONS.md)。缺陷不再单独登记。
> 发版后：把已完成的小节压成 §2 的一行能力，删掉过程证据。

修订：2026-12-15

---

## 0. 现状

| | |
|---|---|
| 应用 | <https://colophonapp.pages.dev>（`/` 落地页，`/app/` 工作台） |
| 仓库 | <https://github.com/GakkiLov3/colophon>（MIT） |
| 演示站 | `gakkilov3.github.io/colophon-demo/` |
| 当前版本 | **0.3.7 已完成**（内容模型、时间线与写作细节；Fuwari 体验对齐与工作台打磨已交付） |
| 下一版 | **0.4 闪念** |
| 之后 | 0.4 闪念 → 0.5 Agent 契约 → 0.6/1.0 |

---

## 1. 成功判据

| 判据 | 目标 | 现状 |
|---|---|---|
| 新账号从登录到网站上线 | ≤ 10 分钟 | ✅ 约 3 分钟 |
| 首次发布后看到内容 | ≤ 3 分钟 | ✅ 47–54 秒 |
| 改一篇文章再发布 | ≤ 90 秒 | ✅ 47 秒 |
| 需要终端 / YAML / 装软件 | 0 次 | ✅ |
| 构建失败有中文提示 + 日志 | 100% | ✅ |
| 打开应用看到自己的站 | ≤ 2 秒 | ✅ 冷启动 1.7s / 有缓存 0.4s |
| 站点按访客语言显示 | 浏览器语言匹配时进对应外壳，所有主题一致 | ✅ Fuwari 4 种语言；Cactus / Sphere / 模板 zh_CN + en |
| 不懂 Markdown 也能写 | 按钮 + 粘贴，标记默认藏起 | ✅ |
| 能装到桌面、分享有卡 | manifest + 图标 + OG | ✅ |
| 访客数据不经过我们 | 学生浏览器直连自己的 GoatCounter | ✅ |
| 站点身份可配置 | logo / 图标 / 页脚 / 菜单在应用内完成 | ✅ 三套主题 |
| 按标签组织内容 | 标签聚合 + 反查 | ✅ 不做分类 |
| 闪念（日历 / 日 / 月） | 发布后日历可见 | ❌ 0.4 |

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

---

## 3. 路线图

### 3.1 v0.3.5 —— 主题架构与贡献规范（已完成）

已完成。共享实现、能力目录、检查器、模板主题与贡献流程的验收证据在 [docs/acceptance-0.3.5.md](./docs/acceptance-0.3.5.md)。

### 3.2 v0.3.6 —— Fuwari 体验对齐与工作台打磨（已完成）

已完成。演示站、头图主题选项、通用 Markdown/视频/KaTeX/代码复制、工作台预览与图标化、主题色卡片的验收证据在 [docs/acceptance-0.3.6-0.3.7.md](./docs/acceptance-0.3.6-0.3.7.md)。


### 3.3 v0.3.7 —— 内容模型、时间线与写作细节（已完成）

已完成。作品日期与双时间线、内容卡片、社交/微信、站点分享图、Search Console 指引、alt 提示与可读上传文件名、分页元数据与发布前自检的验收证据在 [docs/acceptance-0.3.6-0.3.7.md](./docs/acceptance-0.3.6-0.3.7.md)。


### 3.4 v0.4 —— 闪念（1.5–2 周）

| 任务 | 说明 |
|---|---|
| 内容类型 | `src/content/notes/*.md`：`date`、`tags`、正文；与 posts 分离 |
| 应用界面 | 快速输入框 + 日期选择；日 / 月记录本视图 |
| 主题支持 | 日历页、按日 / 月聚合、tag 过滤；先做一套支持它的主题 |
| 发布 | 复用现有单次 commit 流程 |

验收：在应用里写一条闪念并选日期 → 发布 → 站点日历当天出现；tag 可筛选。

风险：这是新内容类型，不是"选项"；没有主题支持就等于没有。

### 3.5 v0.5 —— Agent 契约（1–2 周）

| 任务 | 说明 |
|---|---|
| 每个学生仓内置 `AGENTS.md` | 内容位置、字段、发布方式、常见错误 |
| `colophon-mcp` | `get_site` / `validate` / `publish` 优先；写操作最后 |
| Device Flow | CLI / MCP 登录，复用同一个 OAuth App |

验收：在 Claude Code / Cursor 里说"帮我加一篇文章 / 改菜单"，能跑通并发布。

### 3.6 v0.6 / v1.0 —— 打磨与公开

错误文案全量中文化、新手引导、离线壳、文档、6+ 主题、升级路径；再评估移动端。

---

## 4. 未决

| 问题 | 建议 |
|---|---|
| 闪念用 Markdown 还是 JSON | Markdown（可整包带走，与文章一致） |
| 是否建 `colophon` 组织 | 多人维护前再建，目前不影响任何代码 |

---

## 5. 风险

| 风险 | 对策 |
|---|---|
| 主题功能是乘法 | 每主题单独接；应用按 `.site.json` 只显示支持的项 |
| 三套主题 i18n / 多语言完整度不同 | 0.3.5 统一补齐；以后由 `check:theme` 强制校验 |
| 学生不会填统计标识符 | 三步指引 + `validate()` 当场报错 + 发布后抓首页确认 code 出现 |
| 只读 key 被写进公开仓库 | 只进 `sessionStorage`；`validate()` 检查 `site.json` 不出现 key 字段 |
| GoatCounter 不允许浏览器直连 | 开工前实测 CORS；不行就降级为"打开报表"链接，**不加服务端代理** |
| 改主题 / 换主题丢内容 | 迁移 + 删除旧主题文件 + 跨主题拒绝；每次真站验证 |
| 国内访问 GitHub 慢 | GraphQL + 缓存，冷启动 1.7s；接受为前提 |

---

## 6. 验收（每版通用）

1. 全新小号：登录 → 建站 → 写一篇 → 发布 → 看到站点。
2. 故意写坏 frontmatter：构建失败，旧站仍在线上。
3. 清缓存重进：≤ 1 秒看到内容。
4. 改动主题或发布链路：在**真站**上逐条 `curl`，响应必须以 `</html>` 收尾才算完整。
5. 换主题：内容不丢、URL 不变、设置仍生效。

0.3.5 已完成，验收证据见 [docs/acceptance-0.3.5.md](./docs/acceptance-0.3.5.md)。
0.3.6 / 0.3.7 已完成，验收证据见 [docs/acceptance-0.3.6-0.3.7.md](./docs/acceptance-0.3.6-0.3.7.md)。
0.4 追加：写一条闪念 → 日历出现 → tag 可筛。
0.5 追加：在 Claude Code 里"帮我加一篇文章"，能发布。

（手机不在验收范围；主题自己的响应式是主题的事。）

---

## 7. 命令

```bash
pnpm install
cd core && pnpm test && pnpm typecheck
cd ../web && pnpm typecheck
cd core && pnpm smoke            # 真实 GitHub 冒烟（只读）
cd core && pnpm smoke -- --publish
cd web && pnpm build
npx wrangler pages dev dist --compatibility-date 2026-01-01
cd web && npx wrangler pages deploy dist --project-name colophonapp
```

环境变量与回调地址见 [AGENTS.md](./AGENTS.md) §7。内部账号 ID、D1 库名、部署令牌不写进仓库。
