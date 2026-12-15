import assert from "node:assert/strict";
import test from "node:test";
import {
  isExternalHref,
  resolveEditorImageSrc,
  safeImageSrc,
  safeLinkHref,
  serializeImageMarkdownUrl,
  serializeLinkMarkdownUrl,
} from "../src/editor/url-safety.ts";

test("image resource whitelist only allows /... and http(s)", () => {
  assert.equal(safeImageSrc("/uploads/demo.png"), "/uploads/demo.png");
  assert.equal(safeImageSrc("https://cdn.example.com/a.png"), "https://cdn.example.com/a.png");
  assert.equal(safeImageSrc("http://example.com/a.png"), "http://example.com/a.png");
  assert.equal(safeImageSrc("/uploads/my file.png"), "/uploads/my%20file.png");
  for (const bad of [
    "//evil.example/x.png",
    "/\\evil.example/x.png",
    "\\\\evil.example/x.png",
    "javascript:alert(1)",
    "data:image/svg+xml,<svg/>",
    "mailto:a@b.c",
    "ftp://x/y",
    "https:evil.example/x.png",
    "https:/evil.example/x.png",
  ]) {
    assert.equal(safeImageSrc(bad), "", bad);
  }
});

test("link navigation whitelist allows /, http(s), mailto and rejects unsafe schemes", () => {
  assert.equal(safeLinkHref("https://en.wikipedia.org/wiki/Foo_(bar)"), "https://en.wikipedia.org/wiki/Foo_(bar)");
  assert.equal(safeLinkHref("https://example.com/a b"), "https://example.com/a%20b");
  assert.equal(safeLinkHref("mailto:you@example.com"), "mailto:you@example.com");
  assert.equal(safeLinkHref("/posts/hello/"), "/posts/hello/");
  for (const bad of [
    "//evil.example/a",
    "/\\evil.example/path",
    "\\\\evil.example/path",
    "javascript:alert(1)",
    "data:text/html,x",
    "vbscript:x",
    "https:evil.example",
    "https:/evil.example",
    "mailto:not-an-address",
  ]) {
    assert.equal(safeLinkHref(bad), "", bad);
  }
  assert.equal(isExternalHref("https://example.com"), true);
  assert.equal(isExternalHref("/local"), false);
  assert.equal(isExternalHref("mailto:a@b.c"), false);
});

test("relative Markdown URLs and anchors survive round-trip serialization", () => {
  assert.equal(safeLinkHref("#section"), "#section");
  assert.equal(safeLinkHref("./file.pdf"), "./file.pdf");
  assert.equal(safeLinkHref("wiki/Foo_(bar)"), "wiki/Foo_(bar)");
  assert.equal(safeImageSrc("./diagram.png"), "./diagram.png");
  assert.equal(safeImageSrc("images/a.png"), "images/a.png");
  assert.equal(serializeLinkMarkdownUrl("#section"), "#section");
  assert.equal(serializeLinkMarkdownUrl("./file.pdf"), "./file.pdf");
  assert.equal(serializeLinkMarkdownUrl("https://example.com/a b"), "https://example.com/a%20b");
  assert.equal(serializeImageMarkdownUrl("./diagram.png"), "./diagram.png");
  assert.equal(serializeLinkMarkdownUrl("javascript:alert(1)"), "");
  assert.equal(serializeImageMarkdownUrl("data:image/png;base64,AAAA"), "");
});

test("resolves uploaded/public images against the student's site without changing paths", () => {
  const context = {
    siteUrl: "https://student.github.io/my-site/",
    rawRepoBase: "https://raw.githubusercontent.com/student/my-site/main/",
  };
  assert.equal(
    resolveEditorImageSrc("/uploads/我的 图片.png".replace(" ", "%20"), context),
    "https://raw.githubusercontent.com/student/my-site/main/public/uploads/%E6%88%91%E7%9A%84%20%E5%9B%BE%E7%89%87.png",
  );
  assert.equal(
    resolveEditorImageSrc("/images/avatar.png", context),
    "https://student.github.io/my-site/images/avatar.png",
  );
  assert.equal(resolveEditorImageSrc("https://cdn.example.com/a.png", context), "https://cdn.example.com/a.png");
  assert.equal(resolveEditorImageSrc("/uploads/a.png", null), "/uploads/a.png");
});
