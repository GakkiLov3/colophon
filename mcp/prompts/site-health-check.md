# Site health check / 站点健康检查

**When to use:** a read-only pass over one Colophon site before publishing or after a failed build.
**何时使用：** 发布前或构建失败后，对一个站点做只读体检。

```text
Please check my Colophon site "my-site" read-only and give me a concise health report:
1. Call get_site with include_content=false and summarize counts (posts, projects, notes), theme, language, pending changes, and lastRun status.
2. Call validate and list errors, warnings and pending items in plain language.
3. If lastRun exists, call get_status and say whether the build is running, succeeded or failed; when failed, use the available tools or the report from get_site to identify the first failing area.
4. Do not stage, edit or publish anything. End with the top 3 things I should fix or check next.
```
