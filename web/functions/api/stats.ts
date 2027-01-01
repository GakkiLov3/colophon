import {
  bearerToken,
  buildStatsReport,
  clientKey,
  constantTimeEqual,
  createRateLimiter,
  fetchGoatCounterPanel,
  jsonResponse,
  pruneExpiredStats,
  type PagesContext,
} from "../../functions-lib/stats.ts";
import { RATE_LIMIT_WINDOW_MS, checkSharedRateLimit } from "../../functions-lib/rate-limit.ts";
import { adminGithubId, adminSessionSecret, verifyAdminRequestSession } from "../../functions-lib/admin-auth.ts";

// Per-isolate fast path; limiting runs before bearer-token auth to slow guessing.
// The D1 shared limiter below enforces the same threshold across isolates.
const limiter = createRateLimiter({ windowMs: RATE_LIMIT_WINDOW_MS, max: 120 });

function parseDays(request: Request): number | null {
  const raw = new URL(request.url).searchParams.get("days");
  if (raw === null) return 30;
  if (!/^\d+$/.test(raw)) return null;
  const days = Number(raw);
  return Number.isSafeInteger(days) && days >= 1 && days <= 365 ? days : null;
}

async function handleStats({ request, env }: PagesContext): Promise<Response> {
  if (request.method !== "GET") {
    return jsonResponse({ error: "method_not_allowed" }, 405, { Allow: "GET" });
  }
  const client = clientKey(request);
  const retryAfter = limiter.check(client);
  if (retryAfter !== null) {
    return jsonResponse({ error: "rate_limited" }, 429, { "Retry-After": String(retryAfter) });
  }
  const shared = await checkSharedRateLimit(env, {
    endpoint: "stats",
    clientKey: client,
    max: 120,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });
  if (shared.retryAfter !== null) {
    return jsonResponse({ error: "rate_limited" }, 429, { "Retry-After": String(shared.retryAfter) });
  }
  const adminSessionConfigured = Boolean(adminSessionSecret(env) && adminGithubId(env) !== null);
  if (!env.STATS_DB || (!env.STATS_ADMIN_TOKEN && !adminSessionConfigured)) {
    return jsonResponse({ error: "stats_unavailable" }, 503);
  }

  let authorized = false;
  const supplied = bearerToken(request);
  if (supplied && env.STATS_ADMIN_TOKEN) {
    authorized = await constantTimeEqual(supplied, env.STATS_ADMIN_TOKEN);
  }
  if (!authorized && adminSessionConfigured) {
    authorized = await verifyAdminRequestSession(request, env);
  }
  if (!authorized) return jsonResponse({ error: "unauthorized" }, 401);

  const days = parseDays(request);
  if (days === null) return jsonResponse({ error: "invalid_days" }, 400);

  try {
    const now = new Date();
    await pruneExpiredStats(env.STATS_DB, now);
    const [report, goatcounter] = await Promise.all([
      buildStatsReport(env.STATS_DB, days, now),
      fetchGoatCounterPanel(env.GOATCOUNTER_API_TOKEN, days, now),
    ]);
    return jsonResponse({ ...report, goatcounter }, 200);
  } catch {
    return jsonResponse({ error: "stats_unavailable" }, 503);
  }
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const response = await handleStats(context);
  // Pages Functions responses don't inherit public/_headers rules; set noindex directly.
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
