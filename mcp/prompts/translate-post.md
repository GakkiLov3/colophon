# Translate a post / 文章翻译

**When to use:** create or update a translation for one post while preserving its Markdown structure.
**何时使用：** 为一篇文章新增或更新译文，并保留 Markdown 结构。

```text
Translate my Colophon post "{slug}" on site "my-site" into {locale}.
1. Call get_site with kind="post", slug="{slug}" and read the primary entry and existing translations.
2. Keep headings, links, images, video, code, math and media URLs unchanged. Translate only title, description and body prose. Do not change shared metadata (published, tags, cover, or any theme-specific fields).
3. Call upsert_post with site, slug, lang (if missing) and translations: { "<locale>": { "title": ..., "description": ..., "body": ... } }. Stage only.
4. Show preview_changes and validate; ask me to confirm before publish(confirm=true). Never publish without my explicit confirmation.
```
