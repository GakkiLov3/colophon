import assert from "node:assert/strict";
import test from "node:test";
import { onRequestPost } from "../functions/api/token.ts";

test("token endpoint returns hardening headers and enforces a per-isolate rate limit", async () => {
  const env = { GITHUB_CLIENT_ID: "id", GITHUB_CLIENT_SECRET: "secret" };
  const call = (ip: string, body: string, contentType = "application/json") =>
    onRequestPost({
      request: new Request("https://example.com/api/token", {
        method: "POST",
        headers: {
          Origin: "https://example.com",
          "Content-Type": contentType,
          "CF-Connecting-IP": ip,
        },
        body,
      }),
      env,
    });

  const badType = await call("198.51.100.10", "{}", "text/plain");
  assert.equal(badType.status, 415);
  assert.equal(badType.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(badType.headers.get("Pragma"), "no-cache");

  for (let i = 0; i < 20; i += 1) {
    const response = await call("198.51.100.20", "{}");
    assert.equal(response.status, 400);
  }
  const limited = await call("198.51.100.20", "{}");
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("Retry-After")) > 0);
  assert.deepEqual(await limited.json(), { error: "rate_limited" });
});
