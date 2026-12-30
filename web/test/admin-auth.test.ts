import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { onRequest as onAdminSession } from "../functions/api/admin/session.ts";
import { onRequest as onStats } from "../functions/api/stats.ts";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  adminGithubId,
  clearAdminSessionCookie,
  createAdminSessionCookie,
  createAdminSessionValue,
  exchangeOAuthCode,
  parseCookie,
  verifyAdminRequestSession,
  verifyAdminSessionValue,
} from "../functions-lib/admin-auth.ts";
import { type D1DatabaseLike } from "../functions-lib/stats.ts";

const ORIGIN = "https://colophonapp.pages.dev";
const ADMIN_ID = 19407928;
const ADMIN_TOKEN = "gho_admin_secret_token";
const ADMIN_ENV = {
  GITHUB_CLIENT_ID: "client-id",
  GITHUB_CLIENT_SECRET: "client-secret",
  STATS_HASH_SECRET: "test-hash-secret",
  STATS_ADMIN_GITHUB_ID: String(ADMIN_ID),
};

function makeD1(): D1DatabaseLike & { raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  for (const file of ["0001_stats.sql", "0002_stats_retention.sql", "0003_rate_limits.sql"]) {
    raw.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
  }
  return {
    raw,
    prepare(query: string) {
      let values: unknown[] = [];
      const statement = {
        bind(...next: unknown[]) {
          values = next;
          return statement;
        },
        async run() {
          const result = raw.prepare(query).run(...values);
          return { success: true, meta: { changes: Number(result.changes) } };
        },
        async all<T>() {
          return { success: true, results: raw.prepare(query).all(...values) as T[] };
        },
      };
      return statement;
    },
    async batch<T = unknown>(statements) {
      raw.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push((await statement.run()) as { results?: T[] });
        raw.exec("COMMIT");
        return results;
      } catch (error) {
        raw.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function mockGitHub(overrides: {
  exchangeStatus?: number;
  exchangeBody?: unknown;
  userStatus?: number;
  userId?: number;
  seen?: Array<{ url: string; auth: string | null }>;
} = {}) {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    overrides.seen?.push({ url, auth: headers.get("Authorization") });
    if (url === "https://github.com/login/oauth/access_token") {
      return jsonResponse(
        overrides.exchangeBody ?? { access_token: ADMIN_TOKEN },
        overrides.exchangeStatus ?? 200,
      );
    }
    if (url === "https://api.github.com/user") {
      return jsonResponse(
        { id: overrides.userId ?? ADMIN_ID, login: "GakkiLov3" },
        overrides.userStatus ?? 200,
      );
    }
    return jsonResponse({ message: "unexpected" }, 404);
  }) as typeof fetch;
}

function adminRequest(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string>; ip?: string } = {},
): Request {
  const method = init.method ?? "POST";
  const body = init.body === undefined ? undefined : typeof init.body === "string" ? init.body : JSON.stringify(init.body);
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers: {
      Origin: ORIGIN,
      "Content-Type": "application/json",
      "CF-Connecting-IP": init.ip ?? "198.51.100.10",
      ...init.headers,
    },
    body: method === "GET" || method === "HEAD" ? undefined : body,
  });
}

test("admin session values are HMAC-signed, scoped, HttpOnly and reject tampering or expiry", async () => {
  assert.equal(adminGithubId({ STATS_ADMIN_GITHUB_ID: String(ADMIN_ID) }), ADMIN_ID);
  assert.equal(adminGithubId({ STATS_ADMIN_GITHUB_ID: "" }), null);
  assert.equal(adminGithubId({ STATS_ADMIN_GITHUB_ID: "0" }), null);
  assert.equal(adminGithubId({ STATS_ADMIN_GITHUB_ID: "abc" }), null);

  const now = Date.UTC(2026, 11, 30, 12, 0, 0);
  const created = await createAdminSessionValue("session-secret", ADMIN_ID, now);
  assert.equal(created.expiresAt, Math.floor(now / 1000) + ADMIN_SESSION_MAX_AGE_SECONDS);
  const env = { STATS_HASH_SECRET: "session-secret", STATS_ADMIN_GITHUB_ID: String(ADMIN_ID) };
  assert.equal(await verifyAdminSessionValue(env, created.value, now), true);
  assert.equal(await verifyAdminSessionValue(env, created.value, now + ADMIN_SESSION_MAX_AGE_SECONDS * 1000 + 1), false);
  assert.equal(await verifyAdminSessionValue(env, `${created.value}0`, now), false);
  assert.equal(await verifyAdminSessionValue({ ...env, STATS_ADMIN_GITHUB_ID: "999" }, created.value, now), false);
  assert.equal(await verifyAdminSessionValue({ STATS_HASH_SECRET: "session-secret" }, created.value, now), false);
  assert.equal(await verifyAdminSessionValue(env, null, now), false);

  const request = new Request(`${ORIGIN}/api/admin/session`, { headers: { Cookie: "a=1; colophon_admin_session=other" } });
  const cookie = await createAdminSessionCookie(
    new Request(`${ORIGIN}/api/admin/session`, { method: "POST" }),
    env,
    ADMIN_ID,
    now,
  );
  assert.match(cookie, new RegExp(`^${ADMIN_SESSION_COOKIE}=v1\\.`));
  assert.match(cookie, /Path=\/api\/stats/);
  assert.match(cookie, new RegExp(`Max-Age=${ADMIN_SESSION_MAX_AGE_SECONDS}`));
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Secure/);
  assert.equal(parseCookie(request.headers.get("cookie"), ADMIN_SESSION_COOKIE), "other");
  const value = cookie.slice(`${ADMIN_SESSION_COOKIE}=`.length).split(";")[0] ?? "";
  assert.equal(
    await verifyAdminRequestSession(
      new Request(`${ORIGIN}/api/stats`, { headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${value}` } }),
      env,
      now,
    ),
    true,
  );
  const cleared = clearAdminSessionCookie(request);
  assert.match(cleared, new RegExp(`^${ADMIN_SESSION_COOKIE}=;`));
  assert.match(cleared, /Max-Age=0/);
  // HTTP localhost does not receive the Secure flag; HTTPS production does.
  const local = await createAdminSessionCookie(
    new Request("http://127.0.0.1:8788/api/admin/session", { method: "POST" }),
    env,
    ADMIN_ID,
    now,
  );
  assert.equal(/;\s*Secure/.test(local), false);
});

test("admin session endpoint exchanges the code server-side, checks the GitHub id, and sets a cookie without leaking the token", async () => {
  const seen: Array<{ url: string; auth: string | null }> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mockGitHub({ seen });
  try {
    const response = await onAdminSession({
      request: adminRequest("/api/admin/session", { body: { code: "oauth-code" }, ip: "198.51.100.20" }),
      env: ADMIN_ENV,
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow");
    const setCookie = response.headers.get("Set-Cookie") ?? "";
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Strict/);
    assert.match(setCookie, /Path=\/api\/stats/);
    const payload = await response.text();
    assert.equal(payload.includes(ADMIN_TOKEN), false);
    assert.equal(payload.includes(String(ADMIN_ID)), false);
    assert.deepEqual(JSON.parse(payload), { ok: true, expiresIn: ADMIN_SESSION_MAX_AGE_SECONDS });
    assert.deepEqual(seen.map((entry) => entry.url), [
      "https://github.com/login/oauth/access_token",
      "https://api.github.com/user",
    ]);
    assert.equal(seen[1]?.auth, `Bearer ${ADMIN_TOKEN}`);
    const value = setCookie.slice(`${ADMIN_SESSION_COOKIE}=`.length).split(";")[0] ?? "";
    const sessionRequest = new Request(`${ORIGIN}/api/stats`, {
      headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${value}` },
    });
    assert.equal(await verifyAdminRequestSession(sessionRequest, ADMIN_ENV), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("admin session endpoint rejects non-admin accounts, bad requests, config gaps, and enforces the OAuth rate limit", async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  const forbiddenFetch = mockGitHub({ userId: 42 });
  globalThis.fetch = (async (...args: Parameters<typeof fetch>) => {
    called = true;
    return forbiddenFetch(...args);
  }) as typeof fetch;
  try {
    const forbidden = await onAdminSession({
      request: adminRequest("/api/admin/session", { body: { code: "oauth-code" }, ip: "198.51.100.30" }),
      env: ADMIN_ENV,
    });
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.headers.get("Set-Cookie"), null);
    assert.deepEqual(await forbidden.json(), { error: "forbidden" });
  } finally {
    globalThis.fetch = originalFetch;
  }

  called = false;
  globalThis.fetch = (async () => {
    called = true;
    return jsonResponse({});
  }) as typeof fetch;
  try {
    const foreign = await onAdminSession({
      request: adminRequest("/api/admin/session", { body: { code: "x" }, headers: { Origin: "https://evil.example" } }),
      env: ADMIN_ENV,
    });
    assert.equal(foreign.status, 403);
    assert.equal(called, false);
    const get = await onAdminSession({ request: adminRequest("/api/admin/session", { method: "GET" }), env: ADMIN_ENV });
    assert.equal(get.status, 405);
    assert.equal(get.headers.get("Allow"), "POST, DELETE");
    const wrongType = await onAdminSession({
      request: adminRequest("/api/admin/session", { body: "{}", headers: { "Content-Type": "text/plain" } }),
      env: ADMIN_ENV,
    });
    assert.equal(wrongType.status, 415);
    const missingCode = await onAdminSession({
      request: adminRequest("/api/admin/session", { body: {} }),
      env: ADMIN_ENV,
    });
    assert.equal(missingCode.status, 400);
    const invalidJson = await onAdminSession({
      request: adminRequest("/api/admin/session", { body: "{bad" }),
      env: ADMIN_ENV,
    });
    assert.equal(invalidJson.status, 400);
    const huge = await onAdminSession({
      request: adminRequest("/api/admin/session", { body: { code: "x".repeat(20_000) } }),
      env: ADMIN_ENV,
    });
    assert.equal(huge.status, 413);
    const missingConfig = await onAdminSession({
      request: adminRequest("/api/admin/session", { body: { code: "x" } }),
      env: { ...ADMIN_ENV, STATS_ADMIN_GITHUB_ID: "" },
    });
    assert.equal(missingConfig.status, 503);
    assert.deepEqual(await missingConfig.json(), { error: "admin_unavailable" });
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }

  globalThis.fetch = mockGitHub({ exchangeStatus: 400, exchangeBody: { error: "bad_verification_code" } });
  try {
    const exchangeFailed = await onAdminSession({
      request: adminRequest("/api/admin/session", { body: { code: "bad" }, ip: "198.51.100.31" }),
      env: ADMIN_ENV,
    });
    assert.equal(exchangeFailed.status, 400);
    assert.deepEqual(await exchangeFailed.json(), { error: "exchange_failed" });
  } finally {
    globalThis.fetch = originalFetch;
  }

  globalThis.fetch = mockGitHub({ userStatus: 401, userId: ADMIN_ID });
  try {
    const identityFailed = await onAdminSession({
      request: adminRequest("/api/admin/session", { body: { code: "good" }, ip: "198.51.100.32" }),
      env: ADMIN_ENV,
    });
    assert.equal(identityFailed.status, 401);
    assert.deepEqual(await identityFailed.json(), { error: "unauthorized" });
  } finally {
    globalThis.fetch = originalFetch;
  }

  const clear = await onAdminSession({
    request: adminRequest("/api/admin/session", { method: "DELETE", ip: "198.51.100.33" }),
    env: ADMIN_ENV,
  });
  assert.equal(clear.status, 204);
  assert.match(clear.headers.get("Set-Cookie") ?? "", /Max-Age=0/);
  assert.equal(clear.headers.get("X-Robots-Tag"), "noindex, nofollow");

  for (let i = 0; i < 20; i += 1) {
    const response = await onAdminSession({
      request: adminRequest("/api/admin/session", { body: {}, ip: "198.51.100.34" }),
      env: ADMIN_ENV,
    });
    assert.equal(response.status, 400);
  }
  const limited = await onAdminSession({
    request: adminRequest("/api/admin/session", { body: {}, ip: "198.51.100.34" }),
    env: ADMIN_ENV,
  });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("Retry-After")) > 0);
});

test("exchangeOAuthCode handles malformed, failed, and hung upstream responses without leaking details", async () => {
  const ok = await exchangeOAuthCode({
    code: "code",
    clientId: "id",
    clientSecret: "secret",
    fetchImpl: (async () => jsonResponse({ access_token: "token" })) as typeof fetch,
  });
  assert.deepEqual(ok, { ok: true, accessToken: "token" });
  const malformed = await exchangeOAuthCode({
    code: "code",
    clientId: "id",
    clientSecret: "secret",
    fetchImpl: (async () => new Response("not-json", { status: 200 })) as typeof fetch,
  });
  assert.deepEqual(malformed, { ok: false, status: 502, error: "exchange_failed" });
  const failed = await exchangeOAuthCode({
    code: "code",
    clientId: "id",
    clientSecret: "secret",
    fetchImpl: (async () => jsonResponse({ error: "bad" }, 500)) as typeof fetch,
  });
  assert.deepEqual(failed, { ok: false, status: 502, error: "exchange_failed" });
  const hung = await exchangeOAuthCode({
    code: "code",
    clientId: "id",
    clientSecret: "secret",
    timeoutMs: 10,
    fetchImpl: ((_: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      })) as typeof fetch,
  });
  assert.deepEqual(hung, { ok: false, status: 502, error: "exchange_failed" });
});

test("stats endpoint accepts the signed admin session cookie while keeping the legacy bearer token working", async () => {
  const db = makeD1();
  const base = {
    STATS_DB: db,
    STATS_HASH_SECRET: "test-hash-secret",
    STATS_ADMIN_GITHUB_ID: String(ADMIN_ID),
  };
  const cookie = await createAdminSessionCookie(
    new Request(`${ORIGIN}/api/admin/session`, { method: "POST" }),
    base,
    ADMIN_ID,
  );
  const value = cookie.slice(`${ADMIN_SESSION_COOKIE}=`.length).split(";")[0] ?? "";

  const sessionStats = await onStats({
    request: new Request(`${ORIGIN}/api/stats?days=7`, {
      headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${value}`, "CF-Connecting-IP": "198.51.100.40" },
    }),
    env: base,
  });
  assert.equal(sessionStats.status, 200);
  const lastChar = value.endsWith("0") ? "1" : "0";
  const tamperedCookie = ADMIN_SESSION_COOKIE + "=" + value.slice(0, -1) + lastChar;
  const tampered = await onStats({
    request: new Request(`${ORIGIN}/api/stats?days=7`, {
      headers: { Cookie: tamperedCookie, "CF-Connecting-IP": "198.51.100.41" },
    }),
    env: base,
  });
  assert.equal(tampered.status, 401);
  const noAuth = await onStats({
    request: new Request(`${ORIGIN}/api/stats?days=7`, { headers: { "CF-Connecting-IP": "198.51.100.42" } }),
    env: base,
  });
  assert.equal(noAuth.status, 401);
  const legacy = await onStats({
    request: new Request(`${ORIGIN}/api/stats?days=7`, {
      headers: { Authorization: "Bearer legacy-admin-token", "CF-Connecting-IP": "198.51.100.43" },
    }),
    env: { ...base, STATS_ADMIN_TOKEN: "legacy-admin-token" },
  });
  assert.equal(legacy.status, 200);
  const wrongLegacy = await onStats({
    request: new Request(`${ORIGIN}/api/stats?days=7`, {
      headers: { Authorization: "Bearer wrong", "CF-Connecting-IP": "198.51.100.44" },
    }),
    env: { ...base, STATS_ADMIN_TOKEN: "legacy-admin-token" },
  });
  assert.equal(wrongLegacy.status, 401);
  const unconfigured = await onStats({
    request: new Request(`${ORIGIN}/api/stats?days=7`, {
      headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${value}`, "CF-Connecting-IP": "198.51.100.45" },
    }),
    env: { STATS_DB: db, STATS_HASH_SECRET: "test-hash-secret" },
  });
  assert.equal(unconfigured.status, 503);
});

test("landing footer exposes the discreet admin link and OAuth callback routing while dashboard uses GitHub login", () => {
  const landing = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(landing, /<a class="footer-admin" href="\/admin\/stats\/" aria-label="管理员统计 \/ Admin stats" title="Admin stats">·<\/a>/);
  assert.match(landing, /\.footer-row \.footer-admin \{[\s\S]*?opacity: \.32/);
  assert.match(landing, /oauthState\.indexOf\("admin\."\) === 0[\s\S]*?location\.replace\("\/admin\/stats\/" \+ search/);
  assert.match(landing, /location\.replace\("\/app\/" \+ search/);

  const dashboard = readFileSync(new URL("../admin/stats/index.html", import.meta.url), "utf8");
  assert.match(dashboard, /id="github-login-btn"/);
  assert.match(dashboard, /\/api\/admin\/session/);
  assert.match(dashboard, /credentials: "same-origin"/);
  assert.match(dashboard, /OAUTH_SCOPES = "read:user"/);
  assert.match(dashboard, /var CLIENT_ID = "Ov23liRpc1itUcXFLL4M"/);
  assert.equal(/type="password"|admin-token|colophon\.statsKey|Authorization": "Bearer|readToken\(|writeToken\(/.test(dashboard), false);
  assert.equal(/console\.(log|debug|info)/.test(dashboard), false);
  assert.match(dashboard, /id="logout-btn"/);
  assert.match(dashboard, /<meta name="robots" content="noindex,nofollow" \/>/);
  assert.equal(readFileSync(new URL("../src/lib/session.ts", import.meta.url), "utf8").includes('CLIENT_ID = "Ov23liRpc1itUcXFLL4M"'), true);
});
