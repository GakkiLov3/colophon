# 子系统契约：发布、并发互斥、远端冲突与回退

## 职责与边界

保证 Web 工作台与 MCP 对用户 GitHub 仓库的写入**原子提交、不静默覆盖远端变更、构建进度可观测且有界超时、回退不改写 Git 历史**。`core/` 拥有唯一写入口，`web/` 只负责交互锁、草稿守卫与状态展示。

## 唯一事实源与核心源码

| 模块 | 路径 | 职责 |
|---|---|---|
| 原子提交与图片校验 | [core/src/publish.ts](../../core/src/publish.ts) | `Change[]` → blobs → `tree(base_tree)` → `commit(expectedParentSha)` → `PATCH ref`；上传魔数与 5 MB 校验 |
| 构建轮询 | [core/src/runs.ts](../../core/src/runs.ts) | 按 commit SHA 匹配 `.github/workflows/deploy.yml` run 并轮询 jobs → 三段进度（准备 / 渲染 / 上线） |
| 冲突检测 | [core/src/concurrency.ts](../../core/src/concurrency.ts) | 远端 HEAD 漂移分类与受影响路径冲突检查 |
| 内容区历史与回退 | [core/src/history.ts](../../core/src/history.ts) | 读取可回退提交、校验主题一致、构造只碰内容区的新提交 |
| 工作台状态编排与互斥锁 | [web/src/lib/useApp.ts](../../web/src/lib/useApp.ts) | `busyRef` / `rollbackBusyRef` 互斥、6 分钟轮询总超时、上传前 5 MB 预检 |
| 多标签页租约 | [web/src/lib/tabSync.ts](../../web/src/lib/tabSync.ts) | 同浏览器同站编辑租约与桌面端 `leaseClaimOptions` 0ms 抢占 |
| 未保存离开守卫 | [web/src/lib/unsaved-guard.ts](../../web/src/lib/unsaved-guard.ts) / [web/src/lib/saving-lock.ts](../../web/src/lib/saving-lock.ts) | 六表单站内离开确认、`isBlocking = dirty \|\| pending \|\| saving`、保存期间 `.app` 设 `inert` |
| 冲突恢复辅助 | [web/src/lib/recovery.ts](../../web/src/lib/recovery.ts) / [web/src/lib/publish-poll.ts](../../web/src/lib/publish-poll.ts) | 冲突选项规划与轮询恢复策略 |

## 主运行时路径

1. **常规发布**：编辑器/表单生成 `Change[]` → `useApp` 获取 `busyRef` 锁 → 调 `core/src/publish.ts` 携带 `expectedParentSha` 提交 → 若 `PATCH ref` 因远端 HEAD 前进失败，转入冲突检查与弹窗（不强制覆盖）→ 提交成功后记录新 SHA 并进入 `runs.ts` 轮询（总超时上限 6 分钟，已成功提交不得因轮询超时误报提交失败）。
2. **图片上传**：`useApp.uploadImage` 在 base64 编码前即拒绝超过 5 MB 文件 → `core/src/publish.ts` 拒绝 SVG 并校验真实文件魔数，重名自动编号 `-2/-3` 不覆盖已有文件。
3. **安全回退**：`history.ts` 检查目标提交主题与当前主题一致（跨主题回退必须先切回原主题）→ 仅恢复内容区（`posts` / `projects` / `notes` / `profile` / `site.json`）→ 以新增 commit 方式提交，不改写 Git 历史。

## 关键不变量

- 所有写操作（发布、换主题、回退、上传、刷新、切站）必须受 `busyRef` 互斥保护，且不允许静默覆盖未同步的远端 HEAD。
- 接受远端版本不得当作「已保存并离开」放行未保存守卫；关闭/刷新窗口保留原生 `beforeunload`。
- GitHub 客户端（[core/src/github.ts](../../core/src/github.ts)）绝不向非 GitHub origin 发送 token；JSON 边界异常统一包装为受控 `CoreError`。

## 验证命令

```bash
pnpm --filter @colophon/core test -- test/publish.test.ts test/concurrency.test.ts test/history.test.ts test/runs.test.ts
pnpm --filter @colophon/web test
```
