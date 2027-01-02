# 子系统契约：主题清单、能力目录与换主题保护

## 职责与边界

让应用通过清单驱动全部官方主题（加新主题时应用不改代码），并在「换主题」与「更新主题文件」时严格保护用户内容与站点设置。完整内容目录与路由契约见 [THEME_CONTRACT.md](../THEME_CONTRACT.md)。

## 唯一事实源与核心源码

| 模块 | 路径 | 职责 |
|---|---|---|
| 主题拉取与文件树 | [core/src/themes.ts](../../core/src/themes.ts) | 从 `GakkiLov3/colophon-themes` 读取 `themes.json`、`capabilities.json` 与主题文件树（GraphQL 限流映射与避免 REST 风暴） |
| 换主题与更新编排 | [core/src/site.ts](../../core/src/site.ts) | `applyThemeWithResult`、`connectSite`（含归档仓 `repo_archived` 阻断）、`createSite` |
| 站点选项白名单与合并 | [core/src/options.ts](../../core/src/options.ts) | `validateOptions`、`prepareOptionsUpdate`、`writeOption`；拒绝未知键与凭据键 |
| 受管 `AGENTS.md` 生成 | [core/src/agents-guide.ts](../../core/src/agents-guide.ts) | 维护用户仓库内 `<!-- colophon:agents-guide:start/end -->` 区块，保留标记外人工内容 |
| 主题选择器与对比 | [web/src/lib/theme-picker.ts](../../web/src/lib/theme-picker.ts) / [web/src/lib/useApp.ts](../../web/src/lib/useApp.ts) | 候选主题保留、未发布小笺草稿阻断、统一换主题流程 |

## 主运行时路径

1. **连接站点**：`connectSite` 先确认仓库未归档（归档仓库直接返回 `repo_archived`，不读清单、不写入），读取 `.site.json`、内容索引与站点设置。
2. **换主题 / 更新主题文件**：
   - 前置门禁：存在未发布小笺草稿或 MCP 暂存改动时一律拒绝执行。
   - 文件规划：按目标主题树复制主题代码、工作流、`.site.json` 与对应 `THIRD_PARTY_NOTICES.md`，按旧主题路径清单清理失效主题文件。
   - 保护区：`src/content/{posts,projects,notes}/**`、`src/content/spec/about*.md`、`public/uploads/**`、`src/data/profile.json`、`src/data/site.json`（只补新主题缺省项，保留用户已有值含 `false`/`0`/`""`/数组）。
   - 单次提交：以 fresh HEAD + `expectedParentSha` 提交，冲突时保留远端与用户内容。

## 关键不变量

- 主题是被**复制**进用户仓库，不是运行时引用；老站点通过「更新主题文件」升级。
- `capabilities.json`（位于 `colophon-themes`）是能力目录唯一来源；`.site.json#content.profile` 必须限定在 `src/data/` 下，在 validate / publish / agent 三层共同防御。
- 切换主题不得覆盖用户 `AGENTS.md` 标记块之外的手写内容；标记块损坏时拒绝覆盖。

## 验证命令

```bash
pnpm --filter @colophon/core test -- test/themes.test.ts test/site.test.ts test/options.test.ts test/theme-licenses.test.ts
(cd ../colophon-themes && pnpm sync:kit:check && pnpm check:theme all)
```
