/**
 * GitHub OAuth code → access_token 交换。
 *
 * 无会话、不持久化 token 或用户内容；client_secret 只存在 Cloudflare 的环境变量里，
 * 永不进入静态产物。限流为 isolate 快速路径 + D1 共享哈希计数（D1 缺失或故障时
 * 降级回 isolate 限流，避免 D1 抖动打断登录）。
 */

import { clientKey, createRateLimiter, type StatsEnv } from "../../functions-lib/stats.ts";
import { RATE_LIMIT_WINDOW_MS, checkSharedRateLimit } from "../../functions-lib/rate-limit.ts";

type Env = StatsEnv & {
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
};

const NO_STORE = {
  "Cache-Control": "no-store",
  "Pragma": "no-cache",
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  "Vary": "Origin",
};

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...NO_STORE, ...headers } });
}

const RATE_WINDOW_MS = RATE_LIMIT_WINDOW_MS;
const RATE_MAX = 20;
const RATE_MAX_BUCKETS = 2000;
const MAX_BODY_BYTES = 16_384;
const rateLimiter = createRateLimiter({
  windowMs: RATE_WINDOW_MS,
  max: RATE_MAX,
  maxBuckets: RATE_MAX_BUCKETS,
});

async function readBodyText(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false; status: number }> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) return { ok: false, status: 413 };
  if (!request.body) return { ok: true, text: "" };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400 };
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, text: new TextDecoder().decode(bytes) };
}

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  // 只接受同源请求：这个端点只服务于我们自己的页面。
  const sameOrigin = request.headers.get("Origin") === new URL(request.url).origin;
  if (!sameOrigin) return json({ error: "origin_not_allowed" }, 403);
  const client = clientKey(request);
  const retryAfter = rateLimiter.check(client);
  if (retryAfter !== null) {
    return json({ error: "rate_limited" }, 429, { "Retry-After": String(retryAfter) });
  }
  const shared = await checkSharedRateLimit(env, {
    endpoint: "token",
    clientKey: client,
    max: RATE_MAX,
    windowMs: RATE_WINDOW_MS,
  });
  if (shared.retryAfter !== null) {
    return json({ error: "rate_limited" }, 429, { "Retry-After": String(shared.retryAfter) });
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return json({ error: "invalid_content_type" }, 415);
  }

  const body = await readBodyText(request, MAX_BODY_BYTES);
  if (!body.ok) {
    return json({ error: body.status === 413 ? "payload_too_large" : "invalid_body" }, body.status);
  }
  const raw = body.text;
  let code: unknown;
  try {
    ({ code } = JSON.parse(raw) as { code?: unknown });
  } catch {
    return json({ error: "invalid_body" }, 400);
  }
  if (typeof code !== "string" || code.length === 0 || code.length > 512) {
    return json({ error: "missing_code" }, 400);
  }
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    return json({ error: "oauth_unavailable" }, 503);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  let data: {
    access_token?: string;
    token_type?: string;
    scope?: string;
    error?: string;
    error_description?: string;
  };
  try {
    const upstream = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json" },
      body: new URLSearchParams({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code,
      }),
      signal: controller.signal,
    });
    let parsed: unknown;
    try {
      parsed = await upstream.json();
    } catch {
      return json({ error: "exchange_failed" }, 502);
    }
    if (!parsed || typeof parsed !== "object") return json({ error: "exchange_failed" }, 502);
    data = parsed as typeof data;
    if (!upstream.ok && !data.access_token) {
      return json({ error: "exchange_failed" }, upstream.status >= 500 ? 502 : 400);
    }
  } catch {
    return json({ error: "exchange_failed" }, 502);
  } finally {
    clearTimeout(timer);
  }

  if (!data.access_token) {
    return json({ error: "exchange_failed" }, 400);
  }

  return json({
    access_token: data.access_token,
    scope: data.scope,
    token_type: data.token_type,
  });
};

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  if (context.request.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405, { Allow: "POST" });
  }
  return onRequestPost(context);
};
