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

  const huge = await call("198.51.100.30", JSON.stringify({ code: "x".repeat(20_000) }));
  assert.equal(huge.status, 413);
  assert.deepEqual(await huge.json(), { error: "payload_too_large" });

  // 高基数 IP 流量下 Map 仍保持硬上限：最早的桶会被淘汰，新请求不会永久 429。
  for (let i = 0; i < 2000; i += 1) {
    const response = await call(`10.0.${Math.floor(i / 250)}.${i % 250}`, "{}");
    assert.equal(response.status, 400);
  }
  const fresh = await call("198.51.100.20", "{}");
  assert.equal(fresh.status, 400);
});

test("token endpoint rejects oversized streamed bodies without Content-Length before buffering", async () => {
  const env = { GITHUB_CLIENT_ID: "id", GITHUB_CLIENT_SECRET: "secret" };
  let cancelled = false;
  const chunk = new TextEncoder().encode(`{"code":"${"x".repeat(4096)}"}`);
  let sent = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent >= 6) {
        controller.close();
        return;
      }
      sent += 1;
      controller.enqueue(chunk);
    },
    cancel() {
      cancelled = true;
    },
  });
  const response = await onRequestPost({
    request: new Request("https://example.com/api/token", {
      method: "POST",
      headers: {
        Origin: "https://example.com",
        "Content-Type": "application/json",
        "CF-Connecting-IP": "198.51.100.40",
      },
      body,
      duplex: "half",
    } as RequestInit),
    env,
  });
  assert.equal(response.status, 413);
  assert.deepEqual(await response.json(), { error: "payload_too_large" });
  assert.equal(cancelled, true);
  assert.ok(sent < 6);
});
