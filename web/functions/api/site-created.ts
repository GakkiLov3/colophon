import {
  MAX_SITE_CREATED_BODY_BYTES,
  MAX_SITE_CREATED_TOKEN_LENGTH,
  clientKey,
  createRateLimiter,
  creatorHash,
  emptyResponse,
  isJsonRequest,
  isRecord,
  isSiteSource,
  jsonResponse,
  pruneExpiredStats,
  readJsonBody,
  recordSiteCreated,
  sameOrigin,
  verifyGitHubUser,
  type PagesContext,
} from "../../functions-lib/stats.ts";
import { RATE_LIMIT_WINDOW_MS, checkSharedRateLimit } from "../../functions-lib/rate-limit.ts";

// Per-isolate fast path; the D1 shared limiter below enforces the same
// threshold across isolates without storing raw IPs.
const limiter = createRateLimiter({ windowMs: RATE_LIMIT_WINDOW_MS, max: 30 });

export async function onRequest({ request, env }: PagesContext): Promise<Response> {
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, { Allow: "POST" });
  }
  if (request.headers.get("Origin") !== null && !sameOrigin(request)) {
    return jsonResponse({ error: "origin_not_allowed" }, 403);
  }
  if (!isJsonRequest(request)) return jsonResponse({ error: "invalid_content_type" }, 415);
  const client = clientKey(request);
  const retryAfter = limiter.check(client);
  if (retryAfter !== null) {
    return jsonResponse({ error: "rate_limited" }, 429, { "Retry-After": String(retryAfter) });
  }
  const shared = await checkSharedRateLimit(env, {
    endpoint: "site-created",
    clientKey: client,
    max: 30,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });
  if (shared.retryAfter !== null) {
    return jsonResponse({ error: "rate_limited" }, 429, { "Retry-After": String(shared.retryAfter) });
  }

  const body = await readJsonBody(request, MAX_SITE_CREATED_BODY_BYTES);
  if (!body.ok) return body.response;
  if (!isRecord(body.value)) return jsonResponse({ error: "invalid_body" }, 400);

  const source = body.value.source;
  if (!isSiteSource(source)) return jsonResponse({ error: "invalid_source" }, 400);
  // App reports are browser same-origin requests; MCP reports are server-to-server
  // with no Origin header (but must never carry a foreign Origin).
  if (source === "app" && !sameOrigin(request)) return jsonResponse({ error: "origin_not_allowed" }, 403);
  if (source === "mcp" && request.headers.get("Origin") !== null && !sameOrigin(request)) {
    return jsonResponse({ error: "origin_not_allowed" }, 403);
  }

  const token = typeof body.value.token === "string" ? body.value.token.trim() : "";
  if (!token || token.length > MAX_SITE_CREATED_TOKEN_LENGTH) {
    return jsonResponse({ error: "invalid_token" }, 401);
  }

  if (!env.STATS_DB || !env.STATS_HASH_SECRET) {
    return jsonResponse({ error: "stats_unavailable" }, 503);
  }

  const identity = await verifyGitHubUser(token);
  if (!identity.ok) return jsonResponse({ error: identity.error }, identity.status);

  try {
    const creator = await creatorHash(env.STATS_HASH_SECRET, identity.id);
    await pruneExpiredStats(env.STATS_DB);
    await recordSiteCreated(env, source, creator);
    return emptyResponse(204);
  } catch {
    return jsonResponse({ error: "stats_unavailable" }, 503);
  }
}
