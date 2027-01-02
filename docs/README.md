# Colophon 文档索引

当前产品定位与必须遵守的工程约束只在根文件和这里列出的活跃文档里维护；版本发布摘要见 [GitHub Releases](https://github.com/GakkiLov3/colophon/releases)。排期（`PLAN.md`）与各版本验收记录（`docs/ACCEPTANCE.md`、`docs/acceptance-*`）仅保存在本地，不上传 GitHub。

## 活跃文档

| 文档 | 内容 |
|---|---|
| [README.md](../README.md) / [README.zh.md](../README.zh.md) | 项目介绍、快速开始、仓库结构与当前版本 |
| [AGENTS.md](../AGENTS.md) | 产品定义、已锁定决定、架构铁律与总约束 |
| [subsystems/README.md](./subsystems/README.md) | 核心子系统设计契约（发布冲突、主题切换、MCP 暂存、桌面端桥接）与 PR 审查核对清单 |
| [web/AGENTS.md](../web/AGENTS.md) | 落地页、明暗双语、工作台安全、保存锁、PWA 与发布门禁 |
| [mcp/AGENTS.md](../mcp/AGENTS.md) | MCP 工具面、写入/发布确认门禁、多语言与本机同步规范 |
| [THEME_CONTRACT.md](./THEME_CONTRACT.md) | 主题内容目录、必需路由、地板能力与换主题保护契约 |
| [theme-capabilities.md](./theme-capabilities.md) | 主题能力总表：11 套主题定位、地板 vs 额外能力、选主题建议、新手四步与升级 / 恢复说明 |
| [theme-history.md](./theme-history.md) | 主题与上游来源 / 演进历史 |
| [platform-stats.md](./platform-stats.md) | 平台匿名访问 / 建站统计：口径、365 天保留与无标识累计表、接口、D1 表、密钥、CLI、受保护看板与隐私边界 |
| [rate-limiting.md](./rate-limiting.md) | API 限流与配额防线：isolate 快速限流 + D1 `rate_limit_buckets` 跨 isolate 共享限流、阈值、降级与告警策略 |
| [operations-runbook.md](./operations-runbook.md) | 维护者运维：发布一致性核对、Cloudflare Pages 回滚、GitHub revert、tag / dirty 部署排查、OAuth 与 secrets 轮换、监控告警与首周巡检 |
| [FAQ.md](./FAQ.md) | 公开常见问题、浏览器支持、旧站升级到 1.0 与已知边界 |
| [LESSONS.md](../LESSONS.md) | 看起来正确、实际出过问题的经验（按主题分区） |
| [core/README.md](../core/README.md) | Core 模块职责、单测与真实 GitHub 冒烟 |
| [mcp/README.md](../mcp/README.md) | `@colophon/mcp` 的构建、18 个工具、客户端接入、静态工作流提示词、登录与安全约定 |
| [SECURITY.md](../SECURITY.md) | 安全漏洞与敏感问题的私密报告入口与支持版本 |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | 参与贡献、本地开发与 PR 约定 |
| [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md) | 行为准则摘要 |

## 历史设计与审计记录

| 文档 | 记录 |
|---|---|
| [design-atelier.md](./design-atelier.md) | Atelier 落地页与工作台视觉重设计、无障碍/响应式审查记录 |
| [audit-0.5.x.md](./audit-0.5.x.md) | 0.5.x 五轨全量代码审查发现、修复与回归测试记录 |
| [audit-0.4.x.md](./audit-0.4.x.md) | 0.4.x 六路全仓审计与版本修补记录 |

## 维护规则

- 只把**必须遵守**的约束写进 `AGENTS.md`，踩坑经验写进 `LESSONS.md`，同一件事只在一处展开。
- 排期与验收记录仅留本地（`PLAN.md`、`docs/ACCEPTANCE.md`、`docs/acceptance-*` 均由 `.gitignore` 与 `scripts/check-plan-local.mjs` 禁止入库）；正式发版通过 GitHub Tag / Release 与 `web/public/changelog.json` 对外记录。
- 面向用户的文字统一按「给所有人用的个人网站发布平台」表述：不限定身份、职业或内容类型。
