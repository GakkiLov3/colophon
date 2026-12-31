# Colophon 1.0.1 验收记录

日期：2026-12-30 至 2026-12-31（Asia/Shanghai）  
状态：**验收完成**。本验收文档随最终发布提交推送，经同 SHA CI、生产部署与 `verify-release` 核对后，以该提交创建 `v1.0.1` annotated tag 与 GitHub Release。

## 1. 范围与版本

- 版本：`1.0.1`。`web/package.json`、`core/package.json`、`mcp/package.json`、`APP_VERSION`（`web/src/lib/feedback.ts`）、`EXPECTED_VERSION`（`scripts/verify-release-lib.mjs`）、`SECURITY.md` 与 `web/public/changelog.json` 首条一致。
- 交付内容：
  1. **Setup 正反面**：`view: "create" | "connect"` 只挂载当前面，160ms 横向淡入（`prefers-reduced-motion` 关闭动画），切后聚焦该面 `h1`（初次挂载不抢焦点），表单与 consent 勾选状态保留在父组件，底部公共 `app.error` 与 ≥44px 互切链接；删除 Login / Setup 的「第一次使用？」折叠提示与 Setup 内联主题网格。
  2. **主题选择与工作台统一**：主题摘要卡复用 `theme-current-card` + `setup-theme-card` 紧凑样式，完整描述不截断，只保留「更换主题 / 对比全部主题功能 / 演示 ↗」三动作；`ThemePickerDialog` 新增 `mode="select"` 草稿确认模式（工作台默认 `mode="switch"` 不变），对比表复用 `ThemeComparisonDialog`（只逐项列 6 项 extra 能力，11 项地板能力一行汇总，徽标「已选择」）。
  3. **首建自动只读导览**：首次建站（发起 `create` 前 `app.site` 为空）成功后自动打开一次可立即跳过的导览（内存 ref 意图、租约 `active` 且 `busy=""`、无冲突/远端更新/系统弹窗时启动，60s 超时、锁占用、切站、刷新作废；同步消费 `loginUpdatesPending` 防更新弹窗抢占）。跳过按钮文案「跳过导览」，折叠胶囊拆为「继续 / 关闭」两个独立按钮（附独立关闭按钮），`optional` 步骤零尺寸下一帧直接跳过不闪缺失提示，首次构建未完成时预览步骤显示提示。Overview 引导卡只在本次首建或存在未完成导览进度时显示，附「写第一篇文章 / 继续导览 / 关闭引导卡」三个入口。
  4. **一次性 GitHub Star 顶栏图标**：工作台顶栏帮助左侧 `StarButton`，登录且本地未记且 GitHub 查询未 star 时显示；点击只发一次 `PUT /user/starred/GakkiLov3/colophon`（经 core GitHub client，无 DELETE、无自动重试），成功后写 `localStorage["colophon.star.done.<login>"]` 隐藏图标。`/privacy/` 中英披露已同步 `colophon.star.done.<login>` 与 `colophon.guideDismissed.v1.*`。
  5. **顺手修复**：create/connect 后 `resetHashRoute()`；失效的 `colophon.site` 缓存自动清理落 Setup；仓库名输入即时 `normalizeRepoInput`（2–39 位、首尾字母数字、去前导连字符、上限 39），`checkRepo` 失败给错误提示与重试；根地址占用区分「已是 Colophon 站（建议子路径）」与外部占用；`?signin=1` 在登录意图消费或进入 `ready`/`setup` 后立即作废并清理 URL 参数；`setup.lede` 改为真实耗时预期；`admin-auth.test.ts` 末位篡改可能撞到 `"0"` 导致 1/16 概率假失败的随机缺陷已消除。
  6. **推迟至 1.1**：Landing `?theme=` 跨 OAuth 预选主题、演示站页脚带主题入口、Landing 静态对比表脚本化与列顺序统一、连接输入框文案与 `inputMode="url"` 对齐（目前只接受当前账号下的仓库名）。

### 提交链

| 提交 | 说明 |
|---|---|
| `0abc4ad` | `feat: add one-time GitHub star prompt to studio topbar` |
| `f8c6ca3` / `55b1d65` | 合并两个 worktree 分支：`9aea339`（Setup 流程与共享主题弹窗）、`643c240`（首建自动导览与登录 URL 清理） |
| `df22b7b` | `release: 1.0.1 setup flow, auto tour, and star prompt`（版本号、changelog、文档与复审修复汇总） |
| `daffc25` | `fix(setup): keep theme thumbnail inside grid track so buttons stay clickable`（生产实测发现的图片遮挡按钮修复） |
| `38e396b` | `fix(auth): expire ?signin=1 intent once signed in so logout stays signed out`（生产实测发现的退出重登修复） |

## 2. 本地门禁与独立复审

- `pnpm verify`（2026-12-31 于 `38e396b` 复跑）：exit 0。`check-arch` OK（含 `web/AGENTS.md` 12 KB 预算）；typecheck 与 strict `--noUnusedLocals --noUnusedParameters` 全过；测试 **core 320/320、MCP 91/91、web 262/262** 全过；三包 build 与 `scripts/check-landing.mjs`（1440×900、390×844）PASS。
- 外部 Landing 手工门禁：`copy-lint.mjs web/dist/index.html --kind software` exit 0；`layout/check.mjs` `--sizes 1440x900` `no findings` exit 0，`--sizes 390x844` 仅剩已登记的 `hero-fold` 豁免、exit 0。
- 独立对抗式复审（只读 subagent）：
  - 首审结论：0 High / 3 Medium（① select 模式异步加载与搜索筛选后候选、详情与确认提交值不一致；② 首建导览意图消费后 `MutationObserver` 清理不及时、60s 无主动定时器；③ Overview 引导卡对从未跑过导览的老站常驻且无关闭入口）。另指出 `admin-auth.test.ts` 1/16 概率随机失败。
  - 全部修复后由原复审员只读复核，结论 **GO**（复核实跑 web 261/261，后续 signin 修复补至 262）。

## 3. CI 与生产部署核对

| 项 | 结果 |
|---|---|
| 最终验收代码 SHA | `38e396be92bbd650bcd95dde2a81d9873e639f36` |
| App CI（同 SHA） | run `52715903077`（App CI on `38e396b`）`success` |
| Cloudflare Pages Production 部署 | 从干净工作树 `pnpm --filter @colophon/web build` 后 `wrangler pages deploy dist --project-name colophonapp --branch main`；Production deployment URL `https://b936f524.colophonapp.pages.dev`，Cloudflare API 核对 `commit_hash = 38e396be92bbd650bcd95dde2a81d9873e639f36`、`commit_dirty = false`、`latest_stage.status = success` |
| `node scripts/verify-release.mjs --sha 38e396b…` | **20 项 PASS**（入口资源 `app-Dgrgi7Yz.js` 同源核对；SW 缓存 `colophon-shell-d0d384186c05` 一致；`/changelog.json` 首条 `1.0.1`；`/mcp/colophon-mcp.mjs` 含 `get_site`、`rename_tag`） |

> 注：`colophonapp` Pages 项目无 push 自动构建（CI workflow 仅跑验证不部署），遵循 `docs/operations-runbook.md` 在 CI 同 SHA 全绿后由干净本地工作树 `wrangler pages deploy` 部署。最终发布文档提交推送后，另按同流程对最终 tag 提交复跑 CI、干净部署、`commit_dirty=false` 与 `verify-release` 后才打 tag 与 Release（`web/` 代码自 `38e396b` 起零改动）。

## 4. 渠道一：真实生产浏览器模拟用户测试（Ego Browser）

- 环境：本机 Ego Browser（`ego-browser` skill），`profileId: "Profile 2"`（已登录 GitHub 账号 `Neal1882`），目标 `https://colophonapp.pages.dev` 真实生产环境。
- 账号前置状态：公开仓库仅 `CAT105GroupProject`、`CAT105RepoForGit`、`CAT105YearBook`、`FirstRepo`；`Neal1882.github.io` 与 `my-site` 均 404 不存在；localStorage 残留已删除旧站的 `colophon.site = "Neal1882/g1-retest-2"`（404）。

| 场景 | 实测步骤与结果 |
|---|---|
| 登录前 PWA 更新与 OAuth | 首屏出现「新版本已就绪 / 刷新更新」提示，点击「刷新更新」后 SW 切到新版本；点「用 GitHub 登录」OAuth 顺畅回调。 |
| 失效站点缓存恢复 | localStorage 指向已 404 的 `Neal1882/g1-retest-2` 时，登录后自动清理 `colophon.site`（变 `null`）并落入 Setup 新建页，`app.site` 为空。 |
| Setup 卡片初始与正反面 | 页面无 `.auth-tour-hint`；`checkbox` 恰 4 个且未勾选时「创建网站」`disabled`；主题摘要卡为 Fuwari、3 个动作齐、描述完整（「侧栏卡片式，适合作品集 + 随笔。」）。点底部「已有站点？连接到已有站点 →」（实测高 44px）→ 切为 `h1`「连接已有站点」且焦点落在该 `h1`，底部变「← 返回新建网站」；连接面输入值往返切换保留；创建面 `repo-name` 输入 `  My_Blog_中文-test!!  ` 即时清洗为 `myblog-test`（`maxLength=39`）。 |
| 主题选择草稿与对比表 | 点「更换主题」打开 `ThemePickerDialog`（标题「选择主题」、底部「建站时将使用 Fuwari」、主按钮「使用这套主题」）。选 Astro Sphere 后按 Esc → 弹窗关闭、背景仍 Fuwari；再打开搜索 `Sphere` → 列表高亮 `Astro Sphere 已选择`、右侧详情 `Astro Sphere`、底部状态 `建站时将使用 Astro Sphere` 三者一致；点「使用这套主题」→ 弹窗关闭，背景切为 `Astro Sphere`（描述「大标题首页，单页叙事感强。」，演示链接 `colophon-sphere`）。点「对比全部主题功能」→ 表格 7 行（6 extra + 1 地板汇总行，末行「Colophon 基础能力全系标配…」全 `✓ 支持`），徽标「已选择」，Esc 关闭。 |
| 真实创建根站点与自动导览 | 保持默认 Fuwari 主题，勾选 4 项知情同意后根地址 `https://neal1882.github.io/` 显示「可以用」，点「创建网站」（2026-12-30 08:50:38 UTC）→ 约 46 秒完成并进入工作台概览（`h1` 为资料名「你的名字」，URL 回到概览而非旧 hash），**自动弹出导览**欢迎卡（「欢迎来到 Colophon」「这是一段只看不写的导览…随时可以跳过」、当前站点 `neal1882.github.io/`、「跳过导览」与「开始导览」均可见），无「最近更新」弹窗抢占。点「开始导览」进入第 2/4 步「先看你的网站」，因首次构建未完成正确显示「首次构建通常还需 1–2 分钟，真站预览稍后刷新即可看到。」 |
| 顶栏 Star 点亮与消失 | 进入工作台后顶栏出现「给 Colophon 点个 Star」图标。点击后：`gh api repos/GakkiLov3/colophon/stargazers` 返回列表包含 `Neal1882`；图标立即从 DOM 消失；`localStorage["colophon.star.done.neal1882"] === "1"`。导览同时按规则折叠为胶囊「继续导览 · 第 1 章 2/4」，胶囊内有独立关闭按钮。 |
| 跳过、胶囊关闭与刷新不重弹 | 点胶囊关闭按钮 → 导览 UI 全部消失，`colophon.tour.v2.Neal1882/Neal1882.github.io` 写入 `completed: false`。Overview 引导卡显示「接下来：写第一篇属于你自己的文章」+「写第一篇文章 / 继续导览 / 关闭引导卡」。点「关闭引导卡」后刷新页面：导览不再自动弹、Star 图标不再出现、引导卡也不再出现。 |
| 写文章 → 发布 → 真站上线 | 在 `#/posts/new` 填写标题「Colophon 1.0.1 生产验收」、slug `colophon-101-acceptance`、摘要与正文，点「保存到待发布」→ 文章列表 1→2，底部出现「1 处改动待发布」。首次点「发布 → 仍然发布」遇到本机瞬时网络中断，顶部显示「连不上 GitHub，检查网络后重试。」，改动仍完整留在待发布区（未误报成功）。网络恢复后重新点发布：依次显示「排队中 → 构建中 → 部署中」（约 84 秒完成），无报错、待发布计数清零。GitHub 提交 `4f14537`（`colophon: update 1 (1 file)`），`Deploy to GitHub Pages` run `52718937613` `success`。公网 curl 与 Ego 浏览器访问 `https://neal1882.github.io/` 与 `https://neal1882.github.io/posts/colophon-101-acceptance/` 均 **HTTP 200**，`h1` 为「Colophon 1.0.1 生产验收」，HTML 以 `</html>` 完整闭合。 |
| `?signin=1` 与退出不重登（含生产回归抓虫） | 首次在 `df22b7b`/`daffc25` 上测试：SPA 内访问 `?signin=1` 被清理、退出后不重登通过；但随后测试「带 `?signin=1` **完整加载页面**（首帧 `phase=boot`）→ 登录态访问 → 点退出」发现仍会被自动拉回 GitHub OAuth。根因：`signinIntentRef` 只在 `phase === "login"` 分支清零，已登录时未作废。修复为纯函数状态机 `advanceSigninIntent`（进入 `ready`/`setup` 即作废意图）+ 单测。在 `38e396b` 生产重新实测：带 `?signin=1` 访问 → URL 参数被清除 → 点「退出」后 8 秒仍停留在登录页（`h1`「你的网站，从这里开始」、`hasToken=false`）→ 手动点「用 GitHub 登录」回到工作台，老站不弹自动导览、Star 图标不出现。 |

### 生产验收中拦截并已修复的问题（上线前拦截，未流入 tag）

1. **Setup 主题卡缩略图盖住「更换主题」按钮**（`daffc25` 修复）：桌面两栏 156px 网格列中，`.theme-current-shot` 同时设了 `align-self: stretch` 与 `aspect-ratio: 16/10`，浏览器按行高（221.7px）反推出图片容器宽 354.77px，绝对定位图片溢出盖住右侧按钮（Ego 真实点击报 `<img> intercepts pointer events`）。改为 `width: 100%; height: 100%; aspect-ratio: auto`（≤720px 单列恢复 `aspect-ratio: 16/10`），并加 CSS 防回归断言。修复后 `shotW = 156`，`elementFromPoint` 命中按钮本身，Ego 可正常点开弹窗。
2. **带 `?signin=1` 完整加载后 SPA 内退出被自动重登**（`38e396b` 修复）：见上表最后一行，已在生产复验通过。

## 5. 渠道二：Colophon MCP 验证与单渠道例外说明

- **例外说明（按 `docs/ACCEPTANCE.md` 例外 1：纯浏览器呈现）**：本版本 Setup 正反面切换、选主题草稿弹窗、自动导览遮罩与胶囊、顶栏 Star 图标均为工作台浏览器 UI 交互，**无对应 MCP 协议变化**（MCP 无 UI 点击、弹窗或导览工具）。
- **MCP 侧绑定契约与跨渠道一致性替代验证**（真实 stdio MCP client + `Client`/`StdioClientTransport` 连接从生产 `https://colophonapp.pages.dev/mcp/colophon-mcp.mjs` 下载的独立 MCP 包，token 经 0600 临时文件注入环境变量、用完即删、全程不打印）：
  - `tools/list` 返回 **18 个工具**（`list_templates`、`create_site`、`get_site`、`preview_changes`、`upsert_project`、`upsert_note`、`rename_tag`、`delete_tag`、`upload_image`、`delete_content`、`upsert_post`、`update_profile`、`update_options`、`set_theme`、`validate`、`publish`、`get_status`、`discard_changes`），与契约数量一致。
  - `list_templates` 返回 `isError=false`、含 `fuwari` 在内 **11 套主题**，与 Setup 摘要卡/选择器读取的 11 套主题目录一致。
  - 跨渠道一致性正向验证：`get_site({})` 在 `Neal1882` 账号下列出刚由**浏览器**创建的站点 `Neal1882.github.io`（URL `https://neal1882.github.io/`）；`get_site({ site: "Neal1882/Neal1882.github.io", include_content: false, kind: "post", query: "colophon-101-acceptance" })` 返回 `isError=false`、`site.theme.id === "fuwari"`（浏览器建站的默认主题在 MCP 侧解析一致），并精确检索到刚由**浏览器**发布的文章 `slug: "colophon-101-acceptance"`、`title: "Colophon 1.0.1 生产验收"`（`total: 1`）。证明浏览器渠道与 MCP 渠道读写同一份站点契约、内容互通。

## 6. 测试遗留物与已知边界

- **保留未删的测试产物**：按「未经确认不删仓库」原则，`Neal1882/Neal1882.github.io`（含 1 篇测试验收文章，Fuwari 主题）保留未删除；`Neal1882` 给 `GakkiLov3/colophon` 点的 1 个 Star 也保留（正好主仓从 0 Star 起步）。
- 已知边界（与产品既定约束一致）：
  - 免费 GitHub Pages 要求公开仓库；创建约 46–60 秒，首次 Actions 构建上线还需 1–2 分钟；发布一次约 1.5–3 分钟；Pages CDN 缓存约 10 分钟。
  - GitHub 自身的 `pages build and deployment`（legacy dynamic workflow）在 Actions-based Pages 站点上会因 Jekyll 路径失败，Colophon 的 `deploy.yml`（`Deploy to GitHub Pages`）为唯一有效构建且全部 `success`，站点正常服务（既有行为）。
  - 本次浏览器实测在 Chrome 系（Ego Browser）完成；未单独测 Edge（同内核）、Firefox 与 Safari。
  - 连接已有站点输入框目前只接受当前账号下的仓库名（支持 `.`、`-`、`_`），不支持粘贴完整 URL 或 `owner/repo`；输入框 `inputMode="url"` 与提示文案对齐推迟至 1.1。
