# Security Policy / 安全策略

## Supported versions / 支持版本

Security fixes are provided for the latest released Colophon `1.x` version (currently `1.0.3`) and the `main` branch. Older releases may not receive fixes; please reproduce on the latest release before reporting.

安全问题针对最新发布的 Colophon `1.x` 版本（当前 `1.0.3`）和 `main` 分支处理；旧版本不保证修复。报告前请先在最新版本上复现。

## Reporting a vulnerability / 报告漏洞

**Please do not open a public GitHub Issue for security vulnerabilities or include secrets, tokens, private repository data or exploit details in public issues.**

请**不要**通过公开 GitHub Issue 报告安全漏洞，也不要在公开 Issue 中粘贴密钥、token、私有仓库数据或可被直接利用的细节。

Use GitHub's private vulnerability reporting:

- Open a private report: <https://github.com/GakkiLov3/colophon/security/advisories/new>
- Or go to the repository's **Security → Advisories → Report a vulnerability** tab.

请使用 GitHub 私密漏洞报告：

- 打开私密报告：<https://github.com/GakkiLov3/colophon/security/advisories/new>
- 或在仓库页面进入 **Security → Advisories → Report a vulnerability**。

Please include:

- affected version / commit and component (`web`, `core`, `mcp`, `colophon-themes`, templates);
- reproduction steps and expected vs. observed behavior;
- impact assessment and any suggested fix;
- whether the report can be disclosed publicly after a fix.

请尽量包含：受影响的版本 / commit 与组件（`web`、`core`、`mcp`、`colophon-themes`、模板）；复现步骤与预期 / 实际行为；影响评估与修复建议；修复后是否可以公开致谢 / 披露。

## What to expect / 响应说明

This is a volunteer open-source project; responses are **best-effort** and no fixed SLA is promised. We aim to acknowledge reports within a reasonable time, investigate privately, and coordinate disclosure after a fix is available. Please allow time for a fix before public disclosure.

这是一个由志愿者维护的开源项目，响应为 **best-effort**，不承诺固定 SLA。我们会尽力在合理时间内确认收到报告、私下调查，并在修复发布后协调披露；公开披露前请给修复留出时间。

## Scope / 范围

In scope: the Colophon platform (`https://colophonapp.pages.dev`), `web`, `core`, `mcp`, `colophon-themes`, the official site skeleton/template repositories, and the published MCP server bundle.

Out of scope: vulnerabilities in third-party services (report them to GitHub, Cloudflare or GoatCounter directly), findings requiring access to someone else's account/private data, missing security headers without a demonstrated impact, and automated scanner output without reproduction.

范围包括：Colophon 平台（`https://colophonapp.pages.dev`）、`web`、`core`、`mcp`、`colophon-themes`、官方站点骨架 / 模板仓库以及发布的 MCP 单文件服务器。第三方服务自身漏洞请直接报告给 GitHub、Cloudflare 或 GoatCounter；需要访问他人账号 / 私有数据才能复现的问题、没有证明影响的缺失响应头、以及没有复现步骤的自动扫描结果不在范围内。

## Privacy, account and other issues / 隐私、账号与其他问题

For security vulnerabilities, privacy or account concerns, site-deletion requests, or anything else sensitive, use GitHub Security Advisories privately: <https://github.com/GakkiLov3/colophon/security/advisories/new>. Do not include secrets, tokens, personal email addresses or private data in a public issue.

Public GitHub Issues (<https://github.com/GakkiLov3/colophon/issues>) are for non-sensitive bugs and feature requests only. See the [Privacy Notice](https://colophonapp.pages.dev/privacy/) and [Terms](https://colophonapp.pages.dev/terms/).

安全漏洞、隐私或账号问题、删站请求及其他敏感事项，请通过 GitHub Security Advisories 私密报告：<https://github.com/GakkiLov3/colophon/security/advisories/new>。不要在公开 Issue 中附上密钥、token、个人邮箱或隐私数据。

公开的 GitHub Issues（<https://github.com/GakkiLov3/colophon/issues>）仅用于非敏感的缺陷与功能建议。数据说明见 [隐私政策](https://colophonapp.pages.dev/privacy/) 与 [使用条款](https://colophonapp.pages.dev/terms/)。
