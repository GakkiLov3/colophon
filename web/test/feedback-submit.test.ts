import assert from "node:assert/strict";
import test from "node:test";
import { submitFeedbackIssue } from "../src/lib/feedback-submit.ts";

test("feedback submission POSTs directly once and never searches or retries", async () => {
  const calls: { method: string; path: string; body: unknown }[] = [];
  const request = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    calls.push({ method, path, body });
    return { html_url: "https://github.com/GakkiLov3/colophon/issues/42" } as T;
  };
  const result = await submitFeedbackIssue(request, "[反馈] 标题", "正文\n<!-- colophon-feedback v1 -->");
  assert.deepEqual(result, {
    ok: true,
    url: "https://github.com/GakkiLov3/colophon/issues/42",
    existed: false,
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0]!.method, "POST");
  assert.equal(calls[0]!.path, "/repos/GakkiLov3/colophon/issues");
  assert.deepEqual(calls[0]!.body, { title: "[反馈] 标题", body: "正文\n<!-- colophon-feedback v1 -->" });
});

test("feedback failure returns the error and does not retry", async () => {
  let count = 0;
  const request = async <T>(): Promise<T> => {
    count += 1;
    throw new Error("network down");
  };
  const result = await submitFeedbackIssue(request, "title", "body");
  assert.deepEqual(result, { ok: false, message: "network down" });
  assert.equal(count, 1);
});
