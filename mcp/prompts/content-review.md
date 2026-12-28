# Content review / 内容检查与建议

**When to use:** review drafts or published posts without changing them; ask for suggestions in chat first.
**何时使用：** 不改内容，先检查文章结构与表达，并在对话里给出建议。

```text
Review my Colophon site "my-site" read-only. First call get_site (use query if I give a keyword, otherwise limit=10) and read the selected posts. For each item, check:
- broken links or images, missing alt text, empty sections, inconsistent headings;
- unclear titles/summaries, typos, repeated phrasing;
- frontmatter issues that validate reports.
Return a prioritized list with the exact post slug and quoted location for every finding. Do not stage or publish changes. Only after I approve specific edits, use upsert_post for each edit, show preview_changes, run validate, and ask for confirmation before publish(confirm=true).
```
