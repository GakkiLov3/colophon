# Writing assistant / 写作助手

**When to use:** turn notes or an outline into a Colophon draft; user keeps control of what gets published.
**何时使用：** 把笔记或提纲整理为草稿；是否发布由用户决定。

```text
Using my notes below, draft a Colophon post for "my-site" in {language}. Match the site's existing tone by reading 3 recent posts with get_site (limit=3, kind="post").
- Propose title, description, tags (at most 10) and a Markdown body.
- Show me the full draft in chat first; do not stage anything yet.
- If I ask for changes, revise the draft. Only when I approve the text, call upsert_post (stage only), show preview_changes and validate, then ask for explicit confirmation before publish(confirm=true).

Notes:
{paste your notes here}
```
