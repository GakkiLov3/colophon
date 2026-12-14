import assert from "node:assert/strict";
import test from "node:test";
import { marked } from "marked";
import { escapeImageAlt, imageMarkdown } from "../src/lib/markdown-image.ts";

test("escapeImageAlt escapes brackets, backslashes and newlines", () => {
  assert.equal(escapeImageAlt("截图 [1]\n说明\\"), "截图 \\[1\\] 说明\\\\");
  assert.equal(escapeImageAlt("a\r\nb\rc"), "a b c");
  assert.equal(escapeImageAlt("  \n "), "");
});

test("imageMarkdown renders an img with the original alt via marked", () => {
  const md = imageMarkdown("/uploads/shot.png", "截图 [1]");
  assert.equal(md, "![截图 \\[1\\]](/uploads/shot.png)");
  const html = marked.parse(md, { async: false }) as string;
  assert.match(html, /<img[^>]*alt="截图 \[1\]"[^>]*>/);
  assert.match(html, /src="\/uploads\/shot\.png"/);
});

test("imageMarkdown keeps empty alt as decorative markdown", () => {
  assert.equal(imageMarkdown("/uploads/a.png"), "![](/uploads/a.png)");
  assert.equal(imageMarkdown("/uploads/a.png", "  "), "![](/uploads/a.png)");
});
