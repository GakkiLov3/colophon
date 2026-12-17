import assert from "node:assert/strict";
import test from "node:test";
import {
  APP_VERSION,
  FEEDBACK_MARKER,
  FEEDBACK_MAX_CHARS,
  buildFeedbackBody,
  buildFeedbackIssue,
  feedbackLength,
  feedbackTitle,
  validateFeedbackText,
  type FeedbackContext,
} from "../src/lib/feedback.ts";

const context: FeedbackContext = {
  appVersion: APP_VERSION,
  route: "#/posts/hello-world",
  locale: "zh",
  theme: "fuwari",
  site: { owner: "GakkiLov3", repo: "colophon-04-test", url: "https://gakkilov3.github.io/colophon-04-test/" },
  login: "GakkiLov3",
  userAgent: "Mozilla/5.0 Test",
  platform: "MacIntel",
  viewport: { width: 1440, height: 900 },
  screen: { width: 2560, height: 1440 },
  submittedAt: "2026-12-17T01:40:00.000Z",
};

test("feedback validation trims and enforces length", () => {
  assert.equal(validateFeedbackText(""), "empty");
  assert.equal(validateFeedbackText("  \n "), "empty");
  assert.equal(validateFeedbackText("试试"), "tooShort");
  assert.equal(validateFeedbackText("好的试试"), null);
  assert.equal(validateFeedbackText("a".repeat(FEEDBACK_MAX_CHARS + 1)), "tooLong");
  assert.equal(validateFeedbackText("好".repeat(4)), null);
  assert.equal(feedbackLength("😀"), 1);
  assert.equal(validateFeedbackText("😀😀😀"), "tooShort");
  assert.equal(validateFeedbackText("😀".repeat(4)), null);
  assert.equal(validateFeedbackText("😀".repeat(FEEDBACK_MAX_CHARS)), null);
  assert.equal(validateFeedbackText("😀".repeat(FEEDBACK_MAX_CHARS + 1)), "tooLong");
});

test("title uses the first line, strips markdown markers and truncates", () => {
  assert.equal(feedbackTitle("## 发布卡在渲染阶段\n\n更多细节", "zh"), "[反馈] 发布卡在渲染阶段");
  assert.equal(feedbackTitle("1. 主题切换后很慢", "en"), "[Feedback] 主题切换后很慢");
  assert.equal(feedbackTitle("1、主题切换后很慢", "zh"), "[反馈] 主题切换后很慢");
  assert.equal(feedbackTitle("0.4.6 生产验收测试", "zh"), "[反馈] 0.4.6 生产验收测试");
  assert.equal(feedbackTitle("", "en"), "[Feedback] General feedback");
  assert.equal(feedbackTitle("\n\n", "zh"), "[反馈] 使用反馈");
  const long = feedbackTitle("字".repeat(100), "zh");
  assert.ok(long.length < 80);
  assert.ok(long.endsWith("…"));
  const emoji = feedbackTitle("😀".repeat(100), "zh");
  assert.equal(/[\uD800-\uDFFF]/.test([...emoji].filter((c) => c !== "😀").join("")), false);
  assert.equal(emoji.endsWith("…"), true);
});

test("body contains user text, declared context and marker but no secrets", () => {
  const body = buildFeedbackBody("发布按钮没有反应，想看一下。", context);
  for (const expected of [
    "## 用户反馈",
    "发布按钮没有反应，想看一下。",
    "@GakkiLov3",
    "`#/posts/hello-world`",
    `应用版本：${APP_VERSION}`,
    "界面语言：zh",
    "当前主题：fuwari",
    "GakkiLov3/colophon-04-test",
    "https://gakkilov3.github.io/colophon-04-test/",
    "Mozilla/5.0 Test",
    "MacIntel",
    "1440×900",
    "2560×1440",
    "2026-12-17T01:40:00.000Z",
    FEEDBACK_MARKER,
  ]) {
    assert.ok(body.includes(expected), `missing ${expected}`);
  }
  assert.equal(body.includes("colophon.token"), false);
  assert.equal(body.includes("access_token"), false);
  assert.equal(body.includes("Authorization"), false);
});

test("missing site/theme falls back to explicit unknown values", () => {
  const body = buildFeedbackBody("想增加一个导出按钮。", { ...context, site: null, theme: null });
  assert.ok(body.includes("当前主题：未知"));
  assert.ok(body.includes("当前站点：未选择站点"));
});

test("buildFeedbackIssue uses the chosen locale and exact preview content", () => {
  const en = buildFeedbackIssue("Please add export", { ...context, locale: "en" });
  assert.equal(en.title, "[Feedback] Please add export");
  assert.equal(en.body, buildFeedbackBody("Please add export", { ...context, locale: "en" }));
  assert.ok(en.body.includes("## Feedback"));
  assert.ok(en.body.includes("## Context"));
  assert.ok(en.body.includes("- Submitted by: @GakkiLov3"));
  assert.ok(en.body.includes(`- App version: ${APP_VERSION}`));
  assert.ok(en.body.includes("- Page: `#/posts/hello-world`"));
  assert.equal(en.body.includes("用户反馈"), false);
  const zh = buildFeedbackIssue("想要一个导出按钮", context);
  assert.equal(zh.title, "[反馈] 想要一个导出按钮");
});
