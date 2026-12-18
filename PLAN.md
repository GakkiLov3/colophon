# Colophon 开发计划

> 只写**接下来做什么、做到什么程度算完**。
> 已交付的细节在 git 历史、commit 和 Actions 里，不在这里；约束在 [AGENTS.md](./AGENTS.md)，踩坑在 [LESSONS.md](./LESSONS.md)。缺陷不再单独登记。
> 发版后：把已完成的小节压成 §2 的一行能力，删掉过程证据。

修订：2026-12-18

---

## 0. 现状

| | |
|---|---|
| 应用 | <https://colophonapp.pages.dev>（`/` 落地页，`/app/` 工作台） |
| 仓库 | <https://github.com/GakkiLov3/colophon>（MIT） |
| 演示站 | `gakkilov3.github.io/colophon-demo/` |
| 当前版本 | **0.4.7**（0.4.6 的离开确认、更新日志与反馈之后，收口 0.4.5–0.4.6 遗留的非阻断问题：保存中 inert 锁背景、前进/后退历史栈、主题本地化/字体与多语言资源去重、死文案/样式与仓库卫生；审计修复见 [docs/audit-0.4.x.md](./docs/audit-0.4.x.md)，验收见 [docs/acceptance-0.4.6.md](./docs/acceptance-0.4.6.md) / [docs/acceptance-0.4.7.md](./docs/acceptance-0.4.7.md)） |
| 下一版 | **0.5 Agent 契约**（按契约 → MCP → 用户仓库 `AGENTS.md` → 生产验证的顺序推进） |
| 之后 | **0.6 / 1.0** 打磨、平台能力与公开 |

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
| 不会 Markdown 也能写 | 按钮 + 粘贴，标记默认藏起 | ✅ |
| 能装到桌面、分享有卡 | manifest + 图标 + OG | ✅ |
| 访客数据不经过我们 | 用户浏览器直连自己的 GoatCounter | ✅ |
| 站点身份可配置 | logo / 图标 / 页脚 / 菜单在应用内完成 | ✅ 内置主题 |
| 按标签组织内容 | 标签聚合 + 反查 | ✅ 不做分类 |
| 小笺（年度热力图 / 日 / 月 / 点击跳转，无标签） | 写一条选日期 → 发布 → 站点 `/notes/` 热力图当天格子出现，点击跳到当天时间线；每套内置主题都有入口与页面 | ✅ 0.4（四主题地板；热力图改版真站验证） |
| 工作台每日活动 | 概览显示过去一年站点仓库提交热力图；发布后当天 +1 | ✅ 0.4（真站热力图与断网重试验证） |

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
| 0.4 | 小笺（`notes`）成为四主题地板能力：`/notes/` GitHub / flomo 风格最近一年活动热力图（主题主色或单色、点击日期格跳到当天条目）与月/日时间线、本地化导航与内容卡片计数、共享 `_shared/notes` kit、checker 全量强制；**不支持标签**（无 `/notes/tag/`、无标签 UI/字段，旧 tags 忽略）；工作台 `#/notes` 快速输入 / 草稿与发布 / 回退 / 并发保护；概览每日活动热力图（真实提交、缓存 + `headSha` 失效、懒加载、键盘与明暗、断网重试）；旧站安全升级。验收证据见 [docs/acceptance-0.4.md](./docs/acceptance-0.4.md) |
| 0.4.x | 全仓 6 路对抗式审计修补：Core/主题 URL 白名单、严格日期与 manifest/选项校验、发布轮询容错、上传安全与并发、未保存路由守卫；四主题暗色/无 JS 可见性/reduced-motion/搜索/抽屉/本地化/表单可访问性；Web 焦点/AX/弹窗/落地页/本地化；清理未引用资源与文档漂移。验收与残余见 [docs/audit-0.4.x.md](./docs/audit-0.4.x.md) |
| 0.4.6 | 六个表单与应用内离开确认（取消 / 放弃并离开 / 保存并离开，保存中阻止重复提交与导航，接受远端留在原页）；双语更新日志（`/changelog.json`）与登录后最近更新、登录/落地页/顶栏入口；工作台反馈：自然语言 + 完整预览 + 最小化公开上下文，用当前 GitHub 账号直接开 issue（无后端、不自动重试、不泄露 token/草稿）；独立对抗审计与生产验证见 [docs/acceptance-0.4.6.md](./docs/acceptance-0.4.6.md) |
| 0.4.7 | 非阻断残余总收口：保存中锁工作台键盘/指针且冲突弹窗可用、浏览器前进/后退确认按原历史条目取消/恢复、历史栈不被重压；Cactus Webmentions/Pagefind、Sphere 日期/阅读时长、共享 iframe/任务标签本地化；窄屏小笺热力图初始对齐最近日期；KaTeX/Fontsource 仅 woff2、多语言 `_astro` 去重；补反馈提交/版本回归测试、清未用 i18n/CSS、统一落地页演示链接，归档历史演示仓与清旧本地分支；验收与生产证据见 [docs/acceptance-0.4.7.md](./docs/acceptance-0.4.7.md) |

---

## 3. 路线图

### 3.1 v0.5 —— Agent 契约（下一版，1–2 周）

| 任务 | 说明 |
|---|---|
| 每个用户仓库内置 `AGENTS.md` | 内容位置、字段、发布方式、常见错误怎么修 |
| `colophon-mcp` | `list_templates` / `create_site` / `get_site` / `upsert_post` / `update_profile` / `validate` / `publish` / `get_status`；不暴露原始文件路径，写操作最后 |
| Device Flow | CLI / MCP 登录，复用同一个 OAuth App；`GITHUB_TOKEN` 作为逃生舱 |

验收：在 Claude Code / Cursor 里说"帮我加一篇文章 / 改菜单"，能跑通并发布；AI 不替用户直接发布未经确认的内容。完成后按独立对抗式验收与真实生产环境验证，再把证据归档到 `docs/acceptance-0.5.md`。

### 3.2 v0.6 / v1.0 —— 打磨、平台能力与公开

- **基础打磨**：错误文案全量中文化、新手引导、离线壳 / 本地优先草稿、文档与升级路径。
- **平台能力（按真实需求验证后排期）**：可携带身份（导入、导出、离线静态包、打印 / JSON / `portfolio.json`）；用户自有的受众洞察（浏览器直连自己的统计，不经过 Colophon）；自动更新与分发（构建时公开数据集成、RSS / JSON Feed）；认证主题生态与创建工具链；站点体检与长期护理。
- **公开与稳定**：6+ 主题、四套内置主题可访问性与本地化继续达标、再评估移动端；任何新方向都不增加服务器依赖、不锁定用户内容、不内置模型。

---

## 4. 未决

| 问题 | 建议 |
|---|---|
| 是否建 `colophon` 组织 | 多人维护前再建，目前不影响任何代码 |
| 0.6 平台能力优先级 | 先以用户需求和付费/使用验证排序，实施前再写入 §3.2 的具体版本 |

---

## 5. 风险

| 风险 | 对策 |
|---|---|
| 主题功能是乘法 | 每主题单独接；应用按 `.site.json` 只显示支持的项；小笺已进入地板，检查器强制全部主题通过 |
| 四套内置主题 i18n / 多语言完整度不同 | 0.3.5 统一补齐；以后由 `check:theme` 强制校验；小笺共享 i18n 键 |
| 用户不会填统计标识符 | 三步指引 + `validate()` 当场报错 + 发布后抓首页确认 code 出现 |
| 只读 key 被写进公开仓库 | 只进 `sessionStorage`；`validate()` 检查 `site.json` 不出现 key 字段 |
| GoatCounter 不允许浏览器直连 | 开工前实测 CORS；不行就降级为"打开报表"链接，**不加服务端代理** |
| 改主题 / 换主题丢内容 | 迁移 + 删除旧主题文件 + 跨主题拒绝；每次真站验证；小笺目录跨主题保护 |
| 国内访问 GitHub 慢 | GraphQL + 缓存，冷启动 1.7s；接受为前提 |
| 并发保护拖慢或阻断发布 | 只在写路径校验 `expectedParentSha`；远端只改不同文件时合并确认；冲突时保留草稿并提供明确选择；不引入服务端状态 |

---

## 6. 验收（每版通用）

1. 全新测试账号：登录 → 建站 → 写一篇 → 发布 → 看到站点。
2. 故意写坏 frontmatter：构建失败，旧站仍在线上。
3. 清缓存重进：≤ 1 秒看到内容。
4. 改动主题或发布链路：在**真站**上逐条 `curl`，响应必须以 `</html>` 收尾才算完整。
5. 换主题：内容不丢、URL 不变、设置仍生效。
6. 每个子阶段由独立 subagent 做对抗式验收并留存证据。

各版本验收证据归档在 `docs/acceptance-*.md`，索引见 [docs/README.md](./docs/README.md)；全仓审计加固见 `docs/audit-0.4.x.md`。已完成版本的详细过程和数字不重复写进本文件。

## 7. 命令

```bash
pnpm install
pnpm --filter @colophon/core test
pnpm --filter @colophon/core typecheck
pnpm --filter @colophon/web test
pnpm --filter @colophon/web typecheck
pnpm --filter @colophon/web build
(cd core && pnpm smoke)             # read-only GitHub smoke
(cd core && pnpm smoke -- --publish)
(cd web && npx wrangler pages dev dist --compatibility-date 2026-01-01)
(cd ../colophon-themes && pnpm sync:kit:check && pnpm check:theme all)
(cd web && npx wrangler pages deploy dist --project-name colophonapp)
```

环境变量与回调地址见 [AGENTS.md](./AGENTS.md) §7。内部账号 ID、环境变量与部署令牌不写进仓库。
