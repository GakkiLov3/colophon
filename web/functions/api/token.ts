/**
 * GitHub OAuth code → access_token 交换。
 *
 * 这是 Colophon 唯一的服务端逻辑：无数据库、无会话、不落盘。
 * client_secret 只存在 Cloudflare 的环境变量里，永不进入静态产物。
 */

interface Env {
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
}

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

// 尽力而为的每 isolate 限流：Pages Function 无共享存储，跨 isolate 仍依赖 Cloudflare/GitHub 层限流。
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 20;
const RATE_MAX_BUCKETS = 2000;
const MAX_BODY_BYTES = 16_384;
const rateHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(request: Request): number | null {
  const now = Date.now();
  for (const [key, bucket] of rateHits) if (bucket.resetAt <= now) rateHits.delete(key);
  const key =
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const bucket = rateHits.get(key);
  if (!bucket || bucket.resetAt <= now) {
    // 硬上限：即使高基数活跃流量全是未过期桶，也淘汰最旧的桶，避免 isolate 内存无界增长。
    while (rateHits.size >= RATE_MAX_BUCKETS) {
      const oldest = rateHits.keys().next().value;
      if (oldest === undefined) break;
      rateHits.delete(oldest);
    }
    rateHits.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return null;
  }
  if (bucket.count >= RATE_MAX) return Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  bucket.count += 1;
  return null;
}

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
  const retryAfter = checkRateLimit(request);
  if (retryAfter !== null) {
    return json({ error: "rate_limited" }, 429, { "Retry-After": String(retryAfter) });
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
