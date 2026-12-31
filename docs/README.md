# Colophon 文档索引

当前产品定位与必须遵守的工程约束只在根文件和这里列出的活跃文档里维护；历史验收与审计按当时版本保留，用来追溯证据，不作为新的规范来源。版本更新历史见 [GitHub Releases](https://github.com/GakkiLov3/colophon/releases)。

## 活跃文档

| 文档 | 内容 |
|---|---|
| [README.md](../README.md) / [README.zh.md](../README.zh.md) | 项目介绍、快速开始、仓库结构与当前版本 |
| [AGENTS.md](../AGENTS.md) | 产品定义、已锁定决定、架构铁律、主题契约与工作台运行约定 |
| [theme-capabilities.md](./theme-capabilities.md) | 主题能力总表：11 套主题定位、地板 vs 额外能力、选主题建议、新手四步与升级 / 恢复说明 |
| [platform-stats.md](./platform-stats.md) | 平台匿名访问 / 建站统计（v0.8.2 起，1.0.0 沿用）：口径、365 天保留与无标识累计表、接口、D1 表、密钥、CLI、受保护看板与隐私边界；含 GoatCounter 只读补充统计与 Cloudflare Web Analytics 披露 |
| [rate-limiting.md](./rate-limiting.md) | API 限流与配额防线（1.0 RC P0）：isolate 快速限流 + D1 `rate_limit_buckets` 跨 isolate 共享限流、阈值与降级策略、部署前迁移命令、429 curl 验证、Cloudflare 配额 / 告警与 OAuth secret 轮换 |
| [LESSONS.md](../LESSONS.md) | 看起来正确、实际出过问题的经验（按主题分区） |
| [core/README.md](../core/README.md) | Core 模块职责、单测与真实 GitHub 冒烟 |
| [mcp/README.md](../mcp/README.md) | `@colophon/mcp` 的构建、18 个工具、客户端接入、静态工作流提示词、登录与安全约定 |
| [theme-history.md](./theme-history.md) | 主题与上游来源 / 演进历史 |
| [ACCEPTANCE.md](./ACCEPTANCE.md) | 双渠道验收规则、例外与证据要求 |
| [FAQ.md](./FAQ.md) | 公开常见问题、浏览器支持、旧站升级到 1.0 与已知边界 |
| [operations-runbook.md](./operations-runbook.md) | 维护者运维：发布一致性核对、Cloudflare Pages 回滚、GitHub revert、tag / dirty 部署排查、OAuth 与 secrets 轮换、监控告警与故障沟通、1.0 首周巡检 |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | 参与贡献、本地开发与 PR 约定 |
| [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md) | 行为准则摘要 |

## 设计与历史记录

| 文档 | 记录 |
|---|---|
| [design-atelier.md](./design-atelier.md) | Atelier 落地页与工作台视觉重设计、无障碍/响应式审查记录 |
| [acceptance-wysiwyg.md](./acceptance-wysiwyg.md) | Milkdown / ProseMirror 所见即所得编辑器试验验收 |

## 版本验收记录

| 文档 | 版本 |
|---|---|
| [acceptance-0.3.5.md](./acceptance-0.3.5.md) | 0.3.5：主题契约、四套主题与生产验收 |
| [acceptance-0.3.6-0.3.7.md](./acceptance-0.3.6-0.3.7.md) | 0.3.6–0.3.7：小笺、归档/作品、多语言、SEO 等 |
| [acceptance-0.3.8.md](./acceptance-0.3.8.md) | 0.3.8：多标签页租约与多设备并发保护 |
| [acceptance-0.4.md](./acceptance-0.4.md) | 0.4：小笺、主题活动热力图与工作台活动热力图（末尾 §12 修订） |
| [acceptance-0.4.6.md](./acceptance-0.4.6.md) | 0.4.6：应用内离开确认、更新日志、反馈 |
| [acceptance-0.4.7.md](./acceptance-0.4.7.md) | 0.4.7：非阻断残余总收口、独立审计与主题资源去重 |
| [acceptance-0.5.md](./acceptance-0.5.md) | 0.5 / 0.5.1：Agent 契约、MCP 工具与确认门禁、双语文本层、真实客户端与双渠道验收（已交付） |
| [acceptance-0.5.2.md](./acceptance-0.5.2.md) | 0.5.2：0.5.1 复审 Low 残余清零（并发 discard、隐藏选项校验、fresh lastRun、复制焦点）与复审 PASS（已交付） |
| [acceptance-0.5.3.md](./acceptance-0.5.3.md) | 0.5.3：MCP 扩展 Phase A/B/C——预览、过滤与主题元数据、作品/小笺、图片/删除、主题切换及双渠道对比验收（已交付） |
| [acceptance-0.5.4.md](./acceptance-0.5.4.md) | 0.5.4：落地页明暗主题双缩略图、四主题归档 URL 筛选与作品卡片交互（已交付） |
| [acceptance-0.5.5.md](./acceptance-0.5.5.md) | 0.5.5：文章 / 作品逐条多语言、工作台语言编辑与 AI 翻译 MCP 能力（已交付） |
| [acceptance-0.5.6.md](./acceptance-0.5.6.md) | 0.5.6：纯归档、导航 / hover / 内容卡片、关于页多语言、归档仓库过滤与四站双语内容（已交付） |
| [acceptance-0.5.7.md](./acceptance-0.5.7.md) | 0.5.7：双语示例内容、Web Interface Guidelines 全量修复、Landing Page MCP / 多语言更新（已交付） |
| [acceptance-0.5.8.md](./acceptance-0.5.8.md) | 0.5.8：五轨全量代码审查与健壮性迭代、示例站 / 模板同步、生产双渠道验收与独立复审（已交付） |
| [acceptance-0.6.0.md](./acceptance-0.6.0.md) | 0.6.0：桌面 PWA——安装入口与独立窗口、Service Worker 壳缓存、离线提示与能力守卫、用户确认更新、生产双渠道验收与独立复审（已交付） |
| [acceptance-0.6.1.md](./acceptance-0.6.1.md) | 0.6.1：Firefly 功能旗舰主题与共享搜索 / 分享 / GitHub 卡片地板；五套示例站与模板同步；生产双渠道验收与独立复审（已交付） |
| [acceptance-0.6.2.md](./acceptance-0.6.2.md) | 0.6.2：Gyoza 轻盈手作风主题；共享搜索 / 分享 / GitHub 卡片与小笺地板；六套示例站；生产双渠道验收与独立复审（已交付） |
| [acceptance-0.6.3.md](./acceptance-0.6.3.md) | 0.6.3：Whono 中文极简双栏写作主题；共享搜索 / 分享 / GitHub 卡片与小笺地板；七套示例站；生产双渠道验收与独立复审（已交付） |
| [acceptance-0.6.4.md](./acceptance-0.6.4.md) | 0.6.4：Constructa 构成主义作品集主题；共享搜索 / 分享 / GitHub 卡片与小笺地板；八套示例站；生产双渠道验收与独立复审 |
| [acceptance-0.6.5.md](./acceptance-0.6.5.md) | 0.6.5：Starfolio 现代开发者作品集主题；共享搜索 / 分享 / GitHub 卡片与小笺地板；九套示例站；生产双渠道验收与独立复审 |
| [acceptance-0.6.6.md](./acceptance-0.6.6.md) | 0.6.6：Misthaven 安静极简博客主题；共享搜索 / 分享 / GitHub 卡片与小笺地板；十套示例站；生产双渠道验收与独立复审 |
| [acceptance-0.6.7.md](./acceptance-0.6.7.md) | 0.6.7：Zaggonaut 复古高对比个人站主题；共享搜索 / 分享 / GitHub 卡片与小笺地板；十一套示例站；生产双渠道验收与独立复审 |
| [acceptance-0.6.8.md](./acceptance-0.6.8.md) | 0.6.8：Multiterm 终端等宽风格个人站主题；共享地板；十二套示例站；生产双渠道验收与独立复审 |
| [acceptance-0.6.9.md](./acceptance-0.6.9.md) | 0.6.9：主题能力目录与公开前打磨；Landing / App 主题定位与功能清单、MCP 能力目录、新手引导与文档、生产双渠道验收与独立复审 |
| [acceptance-0.6.10.md](./acceptance-0.6.10.md) | 0.6.10：人工审核主题修订；Landing 主题功能浮窗对比表、Starfolio 上游视觉重做、Constructa 开屏动画、Firefly / Whono / Misthaven / Zaggonaut / Multiterm 视觉与响应式修复、跨主题主动审计与生产验收 |
| [acceptance-0.6.10-residuals.md](./acceptance-0.6.10-residuals.md) | 0.6.10 后续非阻塞残留清理：Landing copy-lint 0 FAIL/0 WARN、layout check exit 0 / no findings、工作台 reduced-motion 伪元素覆盖与生产复验 |
| [acceptance-0.6.11.md](./acceptance-0.6.11.md) | 0.6.11：对抗性审查修复（Core/MCP/Web/主题共享层/主题安全与升级；本地门禁与远端执行证据） |
| [acceptance-0.6.12.md](./acceptance-0.6.12.md) | 0.6.12：P3 边界收口（MCP 全工具取消与 owner 校验、Core workflow 缓存失效、Web ConfirmDialog/无障碍/限流、主题清理与发布证据） |
| [acceptance-0.6.13.md](./acceptance-0.6.13.md) | 0.6.13：工作台表单收尾（字段标题/说明分行、全工作台 7 处下拉框自定义箭头与右侧留白、disabled 态；不改主题操作文案） |
| [acceptance-0.7.0.md](./acceptance-0.7.0.md) | 0.7.0：全局新手教程（顶栏帮助 / 概览入口、六步到发布按钮、遮罩高亮与点击目标、未保存 / 锁屏 / 离线 / 刷新边界、真实生产浏览器与 MCP 只读回归、独立复审） |
| [acceptance-0.7.1.md](./acceptance-0.7.1.md) | 0.7.1：主题上游 MIT 声明随站点仓库保留（11 套主题 LICENSE / LICENSE.upstream 校验、建站 / 换主题 / 更新主题文件生成 THIRD_PARTY_NOTICES.md、生产双渠道验收） |
| [acceptance-0.7.2.md](./acceptance-0.7.2.md) | 0.7.2：全流程只看不写导览（4 章 17 步替换六步教程、实测圆角高亮、接管胶囊与目录）、账号菜单与三态外观、Setup 首屏、Landing / 对比度 / rem 字号 / 焦点与高对比收口；双渠道真实生产验收与独立复审 |
| [acceptance-0.7.3.md](./acceptance-0.7.3.md) | 0.7.3：站点页「搜索引擎」「访问」区块标题的「查看教程 ↗」按中英界面跳转到 colophon-demo 两篇双语流程教程（Google / Bing 验证与提交、GoatCounter 站点代码与只读 key）；保留现有引导盒与字段 hint；仅 colophon-demo 新增教程内容 |
| [acceptance-0.7.4.md](./acceptance-0.7.4.md) | 0.7.4：全量只读审计修复（帮助 / 账号菜单无障碍、事件驱动导览测量与恢复守卫、Setup 状态、主题与模板 `.gitignore` / lockfile / checker / 契约 CI、MCP 精确 discard 与 OAuth 超时、token 端点限额与请求体上限、版本与 tag 同步） |
| [acceptance-0.8.0.md](./acceptance-0.8.0.md) | 0.8.0：匿名平台访问 / 建站统计（Pages Functions + D1、三个统计端点、Landing / App / MCP 上报、只读 CLI、受保护看板）并吸收 0.7.5 落地页 CI 门禁与 GitHub 仓库卫生 |
| [acceptance-0.8.1.md](./acceptance-0.8.1.md) | 0.8.1：管理员看板 GoatCounter 只读补充统计；生产 Landing / App 加载 GoatCounter `count.js`；`/api/stats` 聚合字段、限速/降级、密钥与真实生产验收 |
| [acceptance-0.8.2.md](./acceptance-0.8.2.md) | 0.8.2：隐私与信任收口——公开双语 `/privacy/`、`/terms/`、`SECURITY.md`、入口链接与 Cloudflare Web Analytics 实测披露；D1 每日行 365 天清理与无标识累计表；真实生产验收与独立复审 |
| [acceptance-1.0.md](./acceptance-1.0.md) | 1.0.0：1.0 阻塞清单 U1–U22 / S1–S7 / G2–G18、MCP 18 工具与静态提示词、Astro 7 主题升级、公开治理材料、G1 与 RC-01–RC-10 生产验收及对抗式复审 |
| [acceptance-1.0.2.md](./acceptance-1.0.2.md) | 1.0.2：Setup 卡片加宽至 800px、地址并排与确认 2×2、主题三按钮桌面同行与 16:10 缩略图；本地门禁与生产复验 |
| [acceptance-1.0.1.md](./acceptance-1.0.1.md) | 1.0.1：Setup 正反面与共享主题选择/对比弹窗（select 模式草稿确认）、首次建站自动可跳过导览、一次性 GitHub Star 入口、首建流程细节修复；本地门禁、生产 ego 浏览器与 MCP 验收、对抗式复审 |
| [audit-0.5.x.md](./audit-0.5.x.md) | 0.5.8：A–E 五轨全量代码审查发现、修复与回归测试记录 |
| [audit-0.4.x.md](./audit-0.4.x.md) | 0.4.x 六路全仓审计、版本编排与复审结论 |

截图证据在 [`acceptance-0.4/`](./acceptance-0.4/)。历史文档里的提交哈希、GitHub Actions run、旧测试站地址与 `/tmp` 证据路径都是当时快照；当前有效规则以 [AGENTS.md](../AGENTS.md) 为准；`PLAN.md` 从 0.8.0 起仅本地维护、不再上传 GitHub。

## 维护规则

- 新版本发布：验收证据写入 `docs/acceptance-<version>.md`，在本地 `PLAN.md` 压成一条已交付能力并更新文档索引；最终提交推送后必须同步创建或更新 tag 与 GitHub Release（中英文摘要 + 验收链接 + 已知边界），规则见 AGENTS §5。
- 只把**必须遵守**的约束写进 `AGENTS.md`，下一步计划写进本地 `PLAN.md`，踩坑经验写进 `LESSONS.md`；同一件事只在一处展开。
- 面向用户的文字统一按「给所有人用的个人网站发布平台」表述：不限定身份、职业、内容类型；技术历史记录保留事实，但不再使用单一受众画像。
