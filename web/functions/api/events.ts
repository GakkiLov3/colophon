import {
  MAX_EVENT_BODY_BYTES,
  clientKey,
  createRateLimiter,
  dailyVisitorHash,
  emptyResponse,
  isAppRoute,
  isJsonRequest,
  isRecord,
  isVisitEvent,
  jsonResponse,
  pruneExpiredVisits,
  readJsonBody,
  recordVisit,
  sameOrigin,
  type PagesContext,
} from "../../functions-lib/stats.ts";
import { RATE_LIMIT_WINDOW_MS, checkSharedRateLimit } from "../../functions-lib/rate-limit.ts";

// Per-isolate fast path; the D1 shared limiter below enforces the same
// threshold across isolates without storing raw IPs.
const limiter = createRateLimiter({ windowMs: RATE_LIMIT_WINDOW_MS, max: 120 });

export async function onRequest({ request, env }: PagesContext): Promise<Response> {
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, { Allow: "POST" });
  }
  if (!sameOrigin(request)) return jsonResponse({ error: "origin_not_allowed" }, 403);
  const client = clientKey(request);
  const retryAfter = limiter.check(client);
  if (retryAfter !== null) {
    return jsonResponse({ error: "rate_limited" }, 429, { "Retry-After": String(retryAfter) });
  }
  const shared = await checkSharedRateLimit(env, {
    endpoint: "events",
    clientKey: client,
    max: 120,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });
  if (shared.retryAfter !== null) {
    return jsonResponse({ error: "rate_limited" }, 429, { "Retry-After": String(shared.retryAfter) });
  }
  if (!isJsonRequest(request)) return jsonResponse({ error: "invalid_content_type" }, 415);

  const body = await readJsonBody(request, MAX_EVENT_BODY_BYTES);
  if (!body.ok) return body.response;
  if (!isRecord(body.value)) return jsonResponse({ error: "invalid_body" }, 400);

  const { event } = body.value;
  if (!isVisitEvent(event)) return jsonResponse({ error: "invalid_event" }, 400);

  let route = "";
  if (event === "app_route") {
    const requested = body.value.route;
    if (!isAppRoute(requested)) return jsonResponse({ error: "invalid_route" }, 400);
    route = requested;
  }

  if (!env.STATS_DB || !env.STATS_HASH_SECRET) {
    return jsonResponse({ error: "stats_unavailable" }, 503);
  }

  try {
    const visitor = await dailyVisitorHash(env.STATS_HASH_SECRET, request);
    await pruneExpiredVisits(env.STATS_DB);
    await recordVisit(env, event, route, visitor);
    return emptyResponse(204);
  } catch {
    return jsonResponse({ error: "stats_unavailable" }, 503);
  }
}
