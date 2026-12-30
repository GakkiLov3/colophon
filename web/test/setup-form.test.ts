import assert from "node:assert/strict";
import test from "node:test";

import { isValidRepoName, normalizeRepoInput, setupRootNoticeKind } from "../src/lib/setup-form.ts";
import { setLocale, t } from "../src/lib/i18n.ts";

test("normalizeRepoInput trims, lowercases, strips illegal chars and caps at 39 chars", () => {
  assert.equal(normalizeRepoInput("  My-Site_2026!  "), "my-site2026");
  assert.equal(normalizeRepoInput("HELLO World 123"), "helloworld123");
  assert.equal(normalizeRepoInput("中文-my-blog"), "-my-blog");
  assert.equal(normalizeRepoInput("a".repeat(60)).length, 39);
  assert.equal(normalizeRepoInput("".padStart(40, "b")), "b".repeat(39));
  assert.equal(normalizeRepoInput(""), "");
});

test("isValidRepoName enforces 2-39 chars and alphanumeric boundaries", () => {
  assert.equal(isValidRepoName("a"), false, "1 char is too short");
  assert.equal(isValidRepoName("ab"), true, "2 chars minimum");
  assert.equal(isValidRepoName("my-site"), true);
  assert.equal(isValidRepoName("a-b-c"), true);
  assert.equal(isValidRepoName("a".repeat(39)), true, "39 chars maximum");
  assert.equal(isValidRepoName("a".repeat(40)), false, "40 chars too long");
  assert.equal(isValidRepoName("-ab"), false, "leading hyphen rejected");
  assert.equal(isValidRepoName("ab-"), false, "trailing hyphen rejected");
  assert.equal(isValidRepoName("a_b"), false, "underscore rejected");
  assert.equal(isValidRepoName("My-Site"), false, "uppercase must be normalized first");
  assert.equal(isValidRepoName(normalizeRepoInput(" My-Site ")), true);
});

test("setupRootNoticeKind distinguishes current Colophon site from other root occupants", () => {
  assert.equal(setupRootNoticeKind(true), "colophon-site");
  assert.equal(setupRootNoticeKind(false), "rename");
  assert.equal(setupRootNoticeKind(undefined), "rename");
});

test("new setup and select-mode theme picker copy is bilingual and accurate", () => {
  const keys = [
    "setup.newTitlePlain",
    "setup.connectTitle",
    "setup.connectLede",
    "setup.switchToConnect",
    "setup.switchToCreate",
    "setup.connecting",
    "setup.connectAction",
    "setup.addressTypeLabel",
    "setup.selectedTheme",
    "setup.checkFailed",
    "setup.rootInUseBySite",
    "setup.invalidName",
    "theme.pickerSelectTitle",
    "theme.pickerSelectDesc",
    "theme.pickerSelectBadge",
    "theme.pickerSelectStatus",
    "theme.pickerSelectConfirm",
  ] as const;
  for (const key of keys) {
    setLocale("zh");
    const zh = t(key, { name: "Fuwari" }).trim();
    setLocale("en");
    const en = t(key, { name: "Fuwari" }).trim();
    assert.ok(zh.length > 0, `${key} zh empty`);
    assert.ok(en.length > 0, `${key} en empty`);
    assert.notEqual(zh, en, `${key} should be translated`);
  }

  setLocale("en");
  assert.equal(t("theme.pickerSelectStatus", { name: "Fuwari" }), "Fuwari will be used for your new site");
  assert.equal(t("theme.pickerSelectConfirm"), "Use this theme");
  assert.ok(!t("theme.pickerSelectDesc").includes("Save and switch theme"), "select desc never mentions theme page save flow");
  setLocale("zh");
  assert.equal(t("theme.pickerSelectStatus", { name: "Fuwari" }), "建站时将使用 Fuwari");
  assert.ok(!t("theme.pickerSelectDesc").includes("保存并切换"), "select 说明绝不出现回主题页保存提示");
});
