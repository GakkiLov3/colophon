import assert from "node:assert/strict";
import test from "node:test";

import { previewRunKey, previewSrc, shouldRefreshPreview } from "../src/lib/preview-refresh.ts";

test("previewSrc adds a cache-busting query only after a refresh", () => {
  const url = "https://student.github.io/site/";
  assert.equal(previewSrc(url, 0), url);
  assert.equal(previewSrc(url, 2), "https://student.github.io/site/?colophon_preview=2");
  assert.equal(
    previewSrc("https://student.github.io/site/?lang=en#top", 3),
    "https://student.github.io/site/?lang=en&colophon_preview=3#top",
  );
  assert.equal(previewSrc("not a url", 4), "not a url");
});

test("preview reloads on the transition into a successful publish, not on mount", () => {
  const running = { id: 7, status: "in_progress", conclusion: null };
  const success = { id: 7, status: "completed", conclusion: "success" };
  const failed = { id: 7, status: "completed", conclusion: "failure" };
  const nextSuccess = { id: 8, status: "completed", conclusion: "success" };

  assert.equal(shouldRefreshPreview(undefined, previewRunKey(success), success), false);
  assert.equal(shouldRefreshPreview(previewRunKey(success), previewRunKey(success), success), false);
  assert.equal(shouldRefreshPreview(previewRunKey(running), previewRunKey(success), success), true);
  assert.equal(shouldRefreshPreview(previewRunKey(success), previewRunKey(nextSuccess), nextSuccess), true);
  assert.equal(shouldRefreshPreview(previewRunKey(failed), previewRunKey(success), success), true);
  assert.equal(shouldRefreshPreview(previewRunKey(running), previewRunKey(failed), failed), false);
  assert.equal(shouldRefreshPreview(previewRunKey(success), null, null), false);
});
