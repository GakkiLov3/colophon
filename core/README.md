# @colophon/core

Colophon 的唯一实现。不依赖 DOM、React 或环境变量，浏览器和 Node 都能跑。

## 两种测试

### 1. 单测（秒级，随便跑）

```bash
cd core
pnpm test          # 全部单测：序列化 / 校验 / 单次提交 / 构建匹配 / 回退 / 选项 / 小笺 / 活动 / 审计回归
pnpm typecheck
```

在仓库根目录也可以：

```bash
pnpm --filter @colophon/core test
```

单测里 GitHub 是假的（`test/helpers.ts` 里的 stub），不联网、不碰你的账号。

### 2. 冒烟测试（真实 GitHub，读你的仓库）

```bash
cd core
pnpm smoke                       # 只读
pnpm smoke -- --publish          # 读写（会真的提交两次）
```

`pnpm smoke` 做的事情：

- 用 `gh auth token` 登录（也可以自己 `export GH_TOKEN=...`）
- 读 `.site.json`、profile、文章、作品
- 跑一遍校验并打印问题
- 取最近一次构建，把 build/deploy 压成阶段

默认目标是 `GakkiLov3/colophon-demo`，换站点：

```bash
pnpm smoke -- --owner <用户名> --repo <仓库名>
```

`--publish` 会：改 profile 的 tagline → 发布（一个 commit）→ 等构建结束 → 再发布一次还原。
**会产生两个真实 commit，只在演示仓上跑，不要指向正式站。**

## 目录

| 文件 | 职责 |
|---|---|
| `src/index.ts` / `src/types.ts` / `src/errors.ts` | 公共出口、内容与站点类型、`CoreError` 错误码 |
| `src/github.ts` | REST 客户端：同源限制、错误码、限流、base64 |
| `src/graphql-site.ts` | 一次 GraphQL 读全站 |
| `src/site.ts` | 建站、连接已有站、换主题、合并站点设置与选项 |
| `src/content.ts` | 解析 / 序列化 / 路径 / 变更对象（含小笺） |
| `src/history.ts` | 发布历史、回退计划、跨主题保护 |
| `src/table.ts` | Markdown 表格解析与序列化 |
| `src/options.ts` | 主题选项与站点设置的合并 / 校验 |
| `src/url.ts` | 资源 / 导航 URL 白名单 |
| `src/activity.ts` | 站点 owner 最近一年提交（分页、去重、截断） |
| `src/validate.ts` | 内容校验与中文提示 |
| `src/selfcheck.ts` | 发布前非阻断提示（标题、描述、图片 alt / 分享图） |
| `src/preview.ts` | 阅读预览与主题共享 Markdown 扩展的纯逻辑语义 |
| `src/publish.ts` / `src/concurrency.ts` | 单次 commit、受控图片上传、并发租约辅助 |
| `src/runs.ts` | 按 commit 找构建、轮询、阶段映射 |
| `src/themes.ts` | 读 `colophon-themes` 的注册表、主题文件树与主题 manifest 元数据 |
| `src/agent.ts` / `src/agents-guide.ts` / `src/agent-prompt.ts` | MCP / agent 的站点校验与唯一受控写入口、用户仓库 `AGENTS.md` 指南与标记块合并、工作台复制的接入提示词；`prepareOptionsUpdate` 在 `src/options.ts` 复用 |

## 约定

- 所有写操作只碰 `content.posts`、`content.projects`、`content.profile`、`content.notes`（声明小笺能力时）、`src/data/site.json`、受控 `public/uploads/` 图片、带标记的 `AGENTS.md` 与受控内容删除，路径越界直接抛错。
- 发布永远是**一个 commit**；逐文件写会触发 N 次构建。
- 错误一律是 `CoreError`，带 `code`（UI/MCP 按它本地化）和中文 `message`。
