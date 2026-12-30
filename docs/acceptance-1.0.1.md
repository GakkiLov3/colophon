# Colophon 1.0.1 验收记录（进行中）

> 状态：代码与本地门禁已完成，生产浏览器与 MCP 双渠道验收进行中；定稿后随最终提交打 `v1.0.1` tag 与 GitHub Release。

## 1. 范围与版本

- 版本：`1.0.1`（版本号、`APP_VERSION`、`EXPECTED_VERSION`、`web/public/changelog.json` 首条一致）
- 内容：
  - Setup 新建 / 连接正反面翻转切换、底部公共错误区与切换入口，移除无效的「第一次使用？」提示。
  - Setup 主题摘要卡改为与工作台一致的三动作（更换主题 / 对比全部主题功能 / 演示）+ 完整描述，主题选择改走 `ThemePickerDialog` 草稿确认模式（`mode="select"`），对比表与工作台共用。
  - 首次建站（发起 `create` 前无已连接站点）成功后自动打开一次只读导览，可随时跳过；跳过胶囊补独立关闭按钮，`optional` 步骤目标缺失立即跳过，Overview 提供「写第一篇文章 / 导览」行动卡且可关闭。
  - 工作台顶栏一次性 GitHub Star 图标：点击为 `GakkiLov3/colophon` 点 Star 后图标永久隐藏（不触发 DELETE star、不自动重试）；隐私页同步披露本地存储键。
  - 顺手修复：create/connect 后 hash 路由复位、根地址占用提示区分 Colophon 主站与外部占用、仓库名即时规范化与检查失败重试、`?signin=1` 退出后误重登、可选步骤 1.8s 空等、`admin-auth.test.ts` 随机失败。
  - 延后 1.1：Landing `?theme=` 跨 OAuth 预选、Landing 静态对比表脚本化。

## 2. 本地门禁（定稿前记录最终 clean SHA 结果）

- `pnpm verify`：通过（arch、typecheck、strict unused、core / mcp / web 测试、三包 build、landing 检查）。
- 独立对抗式复审：首审 0 High / 3 Medium（select 候选与确认一致性、导览 observer 清理、老站引导卡误展示），已全部修复并由原复审员复核给出 **GO**。

## 3. 生产验收证据（待填）

- CI / Cloudflare 同 SHA 部署 / `verify-release` / Cloudflare `commit_hash` 与 `commit_dirty`：待填。
- 生产 Ego 模拟用户全流程（Profile 2 / `Neal1882`）：待填。
- Colophon MCP 渠道验证与例外说明：待填。
- 最终发布 tag 与 GitHub Release 核对：待填。
