import assert from "node:assert/strict";
import test from "node:test";
import {
  fieldIdForIssuePath,
  issueTargetsField,
  projectSlugFromTitle,
  translationLocaleFromPath,
  uniqueSlug,
} from "../src/lib/editor-issues.ts";

test("default slugs never collide with existing entries", () => {
  assert.equal(uniqueSlug("post-20261219-ab12", []), "post-20261219-ab12");
  assert.equal(uniqueSlug("post-20261219-ab12", ["post-20261219-ab12"]), "post-20261219-ab12-2");
  assert.equal(
    uniqueSlug("post-20261219-ab12", ["post-20261219-ab12", "post-20261219-ab12-2"]),
    "post-20261219-ab12-3",
  );
  assert.match(projectSlugFromTitle("旧木凳修复"), /^project-[a-z0-9]{4}$/);
  assert.equal(projectSlugFromTitle("Old Stool"), projectSlugFromTitle("  old stool  "));
});

test("translation issues map to the active language tab and translated fields", () => {
  assert.equal(translationLocaleFromPath("posts/hello.en.md#title"), "en");
  assert.equal(translationLocaleFromPath("posts/hello.zh_CN.md#description"), "zh_CN");
  assert.equal(translationLocaleFromPath("posts/hello.md#title"), null);
  const issues = [
    { level: "error", path: "posts/hello.en.md#title" },
    { level: "error", path: "posts/hello.md#title" },
  ];
  assert.equal(issueTargetsField(issues, "title", "en"), true);
  assert.equal(issueTargetsField(issues, "title", "zh_CN"), false);
  assert.equal(issueTargetsField(issues, "title", ""), true);
  assert.equal(issueTargetsField(issues, "description", "en"), false);
});

test("focus mapping resolves translated fields and per-row social inputs", () => {
  assert.equal(fieldIdForIssuePath("posts/hello.en.md#title"), "title");
  assert.equal(fieldIdForIssuePath("profile.social[2].url"), "social-url-2");
  assert.equal(fieldIdForIssuePath("profile.social[0].name"), "social-name-0");
  assert.equal(fieldIdForIssuePath("profile.email"), "email");
});
