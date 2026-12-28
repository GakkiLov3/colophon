# Content maintenance / 内容维护

**When to use:** bulk cleanup such as renaming or deleting a tag across posts, or updating a repeated detail in several entries.
**何时使用：** 清理标签、批量更新多篇文章或统一重复信息。

```text
Help me maintain my Colophon site "my-site" safely.
1. Read first: call get_site to locate the target entries/tags and show me exactly which posts/projects/notes are affected.
2. For a tag rename across posts, use rename_tag({ site: "my-site", from, to }). For tag removal, first show affected posts and get my confirmation, then use delete_tag with confirm=true. Tags are post-only in Colophon core; do not edit notes or project tags.
3. For repeated text edits, stage each change with upsert_post or upsert_project.
4. Show preview_changes for every staged entry, run validate, and wait for my explicit confirmation before publish(confirm=true). If I decline, call discard_changes.
```
