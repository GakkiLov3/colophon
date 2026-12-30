# Service incident / 服务故障公告

> Maintainer template. Paste into a GitHub issue (label `incident`), fill in the blanks, keep it short and factual. Never include tokens, logs with personal data or user repository contents. Delete this note before posting. / 维护者模板：复制到带 `incident` 标签的 GitHub Issue，不要粘贴 token、含个人数据的日志或用户仓库内容。

## Summary / 摘要

- **Status / 状态:** Investigating / 调查中 · Identified / 已定位 · Monitoring / 观察中 · Resolved / 已恢复
- **Started / 开始时间:** YYYY-MM-DD HH:MM UTC (北京时间 HH:MM)
- **Updated / 更新时间:** YYYY-MM-DD HH:MM UTC
- **Affected / 受影响:** e.g. Colophon Studio sign-in, publishing, landing page, admin dashboard / 例如工作台登录、发布、落地页、管理看板

## What is affected / 影响范围

- Colophon platform only (`https://colophonapp.pages.dev`): e.g. signing in, opening the Studio, loading the changelog or saving changes.
- **Not affected / 不受影响:** websites already published on GitHub Pages and their GitHub repositories (content, theme files, build workflows, domains) stay online and owned by each user. / 已发布到 GitHub Pages 的用户站点与仓库仍然在线；内容与主题文件在用户自己的仓库里，不由 Colophon 平台托管。
- Data safety: user content is stored in each user's GitHub repository; no content is deleted by a Colophon platform incident. / 用户内容保存在各自 GitHub 仓库，平台故障不会删除内容。

## Current impact / 当前影响

- Users may see: e.g. "无法登录 / Sign-in failed" / requests timeout / publish progress stuck.
- Workaround: e.g. wait and retry; editing locally keeps drafts in the browser; publishing resumes when GitHub Actions runs normally.

## Next update / 下次更新

- Next update by: YYYY-MM-DD HH:MM UTC (or "when status changes"). / 下次更新时间或状态变化时更新。

## Timeline / 时间线

- HH:MM UTC — First detected (healthcheck / report) / 首次发现（健康检查 / 用户反馈）
- HH:MM UTC — Mitigation applied (e.g. Cloudflare Pages rollback to deployment `<id>` / `git revert` commit) / 已采取缓解措施
- HH:MM UTC — Resolved; verified landing, Studio and changelog return 200 / 已恢复并核对主要路径
