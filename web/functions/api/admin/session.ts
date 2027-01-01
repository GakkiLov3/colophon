/**
 * Admin session endpoint: POST /api/admin/session (GitHub OAuth code exchange)
 * and DELETE /api/admin/session (clear the HttpOnly session cookie).
 *
 * GitHub access tokens never leave this function; only a signed, short-lived
 * cookie scoped to /api/stats is returned on success.
 */

import {
  ADMIN_SESSION_MAX_AGE_SECONDS,
  adminGithubId,
  adminSessionSecret,
  clearAdminSessionCookie,
  createAdminSessionCookie,
  exchangeOAuthCode,
} from "../../../functions-lib/admin-auth.ts";
import {
  clientKey,
  createRateLimiter,
  emptyResponse,
  isJsonRequest,
  isRecord,
  jsonResponse,
  readJsonBody,
  sameOrigin,
  verifyGitHubUser,
  type PagesContext,
  type StatsEnv,
} from "../../../functions-lib/stats.ts";
import { RATE_LIMIT_WINDOW_MS, checkSharedRateLimit } from "../../../functions-lib/rate-limit.ts";

type AdminSessionEnv = StatsEnv & {
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
};

// OAuth code exchange shares the /api/token 20/min/IP budget via the same D1
// bucket; the local limiter below is the cheap isolate fast path.
const limiter = createRateLimiter({ windowMs: RATE_LIMIT_WINDOW_MS, max: 20 });
const MAX_BODY_BYTES = 16_384;

function noindex(response: Response): Response {
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

async function handleSession(request: Request, env: AdminSessionEnv): Promise<Response> {
  if (request.method !== "POST" && request.method !== "DELETE") {
    return jsonResponse({ error: "method_not_allowed" }, 405, { Allow: "POST, DELETE" });
  }
  if (!sameOrigin(request)) return jsonResponse({ error: "origin_not_allowed" }, 403);
  if (request.method === "DELETE") {
    return emptyResponse(204, { "Set-Cookie": clearAdminSessionCookie(request) });
  }

  const client = clientKey(request);
  const retryAfter = limiter.check(client);
  if (retryAfter !== null) {
    return jsonResponse({ error: "rate_limited" }, 429, { "Retry-After": String(retryAfter) });
  }
  const shared = await checkSharedRateLimit(env, {
    endpoint: "token",
    clientKey: client,
    max: 20,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });
  if (shared.retryAfter !== null) {
    return jsonResponse({ error: "rate_limited" }, 429, { "Retry-After": String(shared.retryAfter) });
  }
  if (!isJsonRequest(request)) return jsonResponse({ error: "invalid_content_type" }, 415);

  const body = await readJsonBody(request, MAX_BODY_BYTES);
  if (!body.ok) return body.response;
  if (!isRecord(body.value)) return jsonResponse({ error: "invalid_body" }, 400);
  const code = typeof body.value.code === "string" ? body.value.code.trim() : "";
  if (!code || code.length > 512) return jsonResponse({ error: "missing_code" }, 400);

  const adminId = adminGithubId(env);
  if (!adminId || !env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !adminSessionSecret(env)) {
    return jsonResponse({ error: "admin_unavailable" }, 503);
  }

  const exchanged = await exchangeOAuthCode({
    code,
    clientId: env.GITHUB_CLIENT_ID,
    clientSecret: env.GITHUB_CLIENT_SECRET,
  });
  if (!exchanged.ok) return jsonResponse({ error: exchanged.error }, exchanged.status);

  const identity = await verifyGitHubUser(exchanged.accessToken);
  if (!identity.ok) return jsonResponse({ error: identity.error }, identity.status);
  if (identity.id !== adminId) return jsonResponse({ error: "forbidden" }, 403);

  try {
    const cookie = await createAdminSessionCookie(request, env, adminId);
    return jsonResponse(
      { ok: true, expiresIn: ADMIN_SESSION_MAX_AGE_SECONDS },
      200,
      { "Set-Cookie": cookie },
    );
  } catch {
    return jsonResponse({ error: "admin_unavailable" }, 503);
  }
}

export async function onRequest(context: PagesContext): Promise<Response> {
  return noindex(await handleSession(context.request, context.env as AdminSessionEnv));
}
