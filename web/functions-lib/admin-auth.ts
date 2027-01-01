/**
 * Admin dashboard authentication for Colophon.
 *
 * The dashboard signs in through the existing GitHub OAuth App, but unlike the
 * public workspace it never exposes the GitHub access token to browser code.
 * The server exchanges the OAuth code, verifies the immutable numeric GitHub
 * user id against STATS_ADMIN_GITHUB_ID, and issues a short-lived HttpOnly
 * HMAC-signed session cookie scoped to /api/stats.
 */

import { constantTimeEqual, hmacHex, type StatsEnv } from "./stats.ts";

export const ADMIN_SESSION_COOKIE = "colophon_admin_session";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;
export const ADMIN_OAUTH_SCOPE = "read:user";
export const ADMIN_STATE_PREFIX = "admin.";

export type AdminAuthEnv = Pick<StatsEnv, "STATS_HASH_SECRET" | "STATS_ADMIN_SESSION_SECRET" | "STATS_ADMIN_GITHUB_ID">;

/** Resolve the admin session signing secret; dedicated secret takes precedence so revocation does not reset analytics hashes. */
export function adminSessionSecret(env: Pick<StatsEnv, "STATS_HASH_SECRET" | "STATS_ADMIN_SESSION_SECRET">): string {
  return (env.STATS_ADMIN_SESSION_SECRET ?? "").trim() || (env.STATS_HASH_SECRET ?? "").trim();
}

/** Parse the configured single admin GitHub numeric id; invalid/missing fails closed. */
export function adminGithubId(env: Pick<StatsEnv, "STATS_ADMIN_GITHUB_ID">): number | null {
  const raw = (env.STATS_ADMIN_GITHUB_ID ?? "").trim();
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function sessionSignature(secret: string, adminId: number, expiresAt: number): Promise<string> {
  return hmacHex(secret, `admin_session|${adminId}|${expiresAt}`);
}

/** Create a signed session value: v1.<expiresAtUnixSeconds>.<hmacHex>. */
export async function createAdminSessionValue(
  secret: string,
  adminId: number,
  nowMs: number = Date.now(),
): Promise<{ value: string; expiresAt: number }> {
  const expiresAt = Math.floor(nowMs / 1000) + ADMIN_SESSION_MAX_AGE_SECONDS;
  const signature = await sessionSignature(secret, adminId, expiresAt);
  return { value: `v1.${expiresAt}.${signature}`, expiresAt };
}

export async function verifyAdminSessionValue(
  env: AdminAuthEnv,
  value: string | null,
  nowMs: number = Date.now(),
): Promise<boolean> {
  const secret = adminSessionSecret(env);
  if (!value || !secret) return false;
  const adminId = adminGithubId(env);
  if (adminId === null) return false;
  const match = /^v1\.(\d+)\.([0-9a-f]{64})$/.exec(value);
  if (!match) return false;
  const expiresAt = Number(match[1]);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(nowMs / 1000)) return false;
  const expected = await sessionSignature(secret, adminId, expiresAt);
  return constantTimeEqual(match[2] ?? "", expected);
}

export function parseCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return null;
}

export function adminSessionCookie(request: Request, value: string, maxAgeSeconds: number): string {
  const secure = new URL(request.url).protocol === "https:";
  const attributes = [
    `${ADMIN_SESSION_COOKIE}=${value}`,
    "Path=/api/stats",
    `Max-Age=${maxAgeSeconds}`,
    "HttpOnly",
    "SameSite=Strict",
  ];
  if (secure) attributes.push("Secure");
  return attributes.join("; ");
}

export async function createAdminSessionCookie(
  request: Request,
  env: AdminAuthEnv,
  adminId: number,
  nowMs: number = Date.now(),
): Promise<string> {
  const secret = adminSessionSecret(env);
  if (!secret) throw new Error("admin_unavailable");
  const { value } = await createAdminSessionValue(secret, adminId, nowMs);
  return adminSessionCookie(request, value, ADMIN_SESSION_MAX_AGE_SECONDS);
}

export function clearAdminSessionCookie(request: Request): string {
  return adminSessionCookie(request, "", 0);
}

export async function verifyAdminRequestSession(
  request: Request,
  env: AdminAuthEnv,
  nowMs: number = Date.now(),
): Promise<boolean> {
  const value = parseCookie(request.headers.get("cookie"), ADMIN_SESSION_COOKIE);
  return verifyAdminSessionValue(env, value, nowMs);
}

export type OAuthExchangeResult =
  | { ok: true; accessToken: string }
  | { ok: false; status: 400 | 502; error: "exchange_failed" };

/** Exchange a GitHub OAuth code server-side; never log or echo the upstream payload. */
export async function exchangeOAuthCode(options: {
  code: string;
  clientId: string;
  clientSecret: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<OAuthExchangeResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 10_000);
  try {
    const upstream = await fetchImpl("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "colophon-admin-auth/1.0.0",
      },
      body: new URLSearchParams({
        client_id: options.clientId,
        client_secret: options.clientSecret,
        code: options.code,
      }),
      signal: controller.signal,
    });
    let parsed: unknown;
    try {
      parsed = await upstream.json();
    } catch {
      return { ok: false, status: 502, error: "exchange_failed" };
    }
    const accessToken =
      parsed && typeof parsed === "object" && typeof (parsed as { access_token?: unknown }).access_token === "string"
        ? (parsed as { access_token: string }).access_token
        : "";
    if (!upstream.ok && !accessToken) {
      return { ok: false, status: upstream.status >= 500 ? 502 : 400, error: "exchange_failed" };
    }
    if (!accessToken) return { ok: false, status: 400, error: "exchange_failed" };
    return { ok: true, accessToken };
  } catch {
    return { ok: false, status: 502, error: "exchange_failed" };
  } finally {
    clearTimeout(timer);
  }
}
