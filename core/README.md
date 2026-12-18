# @colophon/core

Colophon 的唯一实现：内容模型、校验、单次提交、构建状态、站点设置。不依赖 DOM、React 或环境变量，浏览器和 Node 都能跑。

## 测试

```bash
cd core && pnpm typecheck && pnpm test
# 在仓库根目录：
pnpm --filter @colophon/core test
```

单测用假 GitHub（`test/helpers.ts`），不联网、不碰账号。

真实 GitHub 冒烟（默认 `GakkiLov3/colophon-demo`，可用 `--owner` / `--repo` 换站）：

```bash
cd core
pnpm smoke                         # 只读：读 .site.json / profile / 内容，跑校验，读最近构建
pnpm smoke -- --publish            # 真实提交两次：改 tagline 发布，再发布还原
```

`--publish` 会产生两个真实 commit，只在演示 / 测试站使用，不要指向正式站。认证用本机 `gh auth token`（或 `GH_TOKEN`）。

## 模块

| 文件 | 职责 |
|---|---|
| `src/index.ts` / `types.ts` / `errors.ts` | 公共出口、内容与站点类型、`CoreError` 错误码 |
| `src/github.ts` | REST 客户端：同源限制、错误码、限流、base64 |
| `src/graphql-site.ts` | 一次 GraphQL 读全站 |
| `src/site.ts` | 建站、连接已有站、换主题（含 `applyThemeWithResult`）、合并设置与选项 |
| `src/content.ts` | 解析 / 序列化 / 路径 / 变更对象（含小笺） |
| `src/options.ts` / `url.ts` / `table.ts` / `activity.ts` | 选项与站点设置校验合并、URL 白名单、Markdown 表格、站点活动提交 |
| `src/history.ts` / `runs.ts` | 发布历史、回退计划与跨主题保护、构建 run 查询与阶段映射 |
| `src/validate.ts` / `selfcheck.ts` / `preview.ts` | 内容校验、发布前自检、阅读预览纯逻辑 |
| `src/publish.ts` / `concurrency.ts` | 单次 commit、受控图片上传、并发租约与冲突分析 |
| `src/themes.ts` | 读主题注册表、主题文件树与 manifest 元数据 |
| `src/agent.ts` / `agents-guide.ts` / `agent-prompt.ts` | MCP / agent 的站点校验与唯一受控写入口、用户仓库 `AGENTS.md` 指南、接入提示词 |

## 约定

- 写操作只碰内容目录（文章 / 作品 / 小笺，含受控删除）、`src/data/site.json`、受控 `public/uploads/` 图片、带标记的 `AGENTS.md`；路径越界或非法输入直接拒绝。
- 发布永远是一个 commit；逐文件写会触发多次构建。
- 错误统一为 `CoreError`，带 `code` 与中文 `message`（UI / MCP 按 `code` 本地化或补充提示）。
