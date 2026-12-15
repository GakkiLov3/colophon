import assert from "node:assert/strict";
import test from "node:test";
import { isExternalHref, safeImageSrc, safeLinkHref } from "../src/editor/url-safety.ts";

test("image resource whitelist only allows /... and http(s)", () => {
  assert.equal(safeImageSrc("/uploads/demo.png"), "/uploads/demo.png");
  assert.equal(safeImageSrc("https://cdn.example.com/a.png"), "https://cdn.example.com/a.png");
  assert.equal(safeImageSrc("http://example.com/a.png"), "http://example.com/a.png");
  assert.equal(safeImageSrc("/uploads/my file.png"), "/uploads/my%20file.png");
  for (const bad of ["//evil.example/x.png", "javascript:alert(1)", "data:image/svg+xml,<svg/>", "mailto:a@b.c", "ftp://x/y"]) {
    assert.equal(safeImageSrc(bad), "", bad);
  }
});

test("link navigation whitelist allows /, http(s), mailto and rejects unsafe schemes", () => {
  assert.equal(safeLinkHref("https://en.wikipedia.org/wiki/Foo_(bar)"), "https://en.wikipedia.org/wiki/Foo_(bar)");
  assert.equal(safeLinkHref("https://example.com/a b"), "https://example.com/a%20b");
  assert.equal(safeLinkHref("mailto:you@example.com"), "mailto:you@example.com");
  assert.equal(safeLinkHref("/posts/hello/"), "/posts/hello/");
  for (const bad of ["//evil.example/a", "javascript:alert(1)", "data:text/html,x", "vbscript:x"]) {
    assert.equal(safeLinkHref(bad), "", bad);
  }
  assert.equal(isExternalHref("https://example.com"), true);
  assert.equal(isExternalHref("/local"), false);
  assert.equal(isExternalHref("mailto:a@b.c"), false);
});
