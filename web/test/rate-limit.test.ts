import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { onRequest as onEvents } from "../functions/api/events.ts";
import { onRequest as onSiteCreated } from "../functions/api/site-created.ts";
import { onRequest as onStats } from "../functions/api/stats.ts";
import { onRequestPost as onToken } from "../functions/api/token.ts";
import {
  PRUNE_RATE_LIMIT_BUCKETS_SQL,
  RATE_LIMIT_DEV_FALLBACK_SECRET,
  RATE_LIMIT_UPSERT_SQL,
  RATE_LIMIT_WINDOW_MS,
  checkSharedRateLimit,
  pruneExpiredRateLimitBuckets,
  rateLimitBucketKey,
} from "../functions-lib/rate-limit.ts";
import { dailyVisitorHash, hmacHex, type D1DatabaseLike } from "../functions-lib/stats.ts";

const ORIGIN = "https://colophonapp.pages.dev";
const FIXED_NOW = Date.UTC(2026, 11, 30, 12, 0, 30);
const SECRET = "rate-limit-secret";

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

function makeEnv(db: D1DatabaseLike) {
  return {
    STATS_DB: db,
    STATS_HASH_SECRET: SECRET,
    STATS_ADMIN_TOKEN: "test-admin-token",
  };
}

function makeFailingRateLimitD1(): D1DatabaseLike & { raw: DatabaseSync } {
  const base = makeD1();
  return {
    raw: base.raw,
    prepare(query) {
      if (query.includes("rate_limit_buckets")) throw new Error("rate_limit_d1_down");
      return base.prepare(query);
    },
    batch(statements) {
      return base.batch(statements);
    },
  };
}

function postRequest(path: string, body: unknown, ip: string, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: {
      Origin: ORIGIN,
      "Content-Type": "application/json",
      "CF-Connecting-IP": ip,
      "User-Agent": "rate-limit-test-agent",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function statsRequest(ip: string, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}/api/stats?days=7`, {
    method: "GET",
    headers: { "CF-Connecting-IP": ip, ...headers },
  });
}

async function atNow<T>(now: number, fn: () => Promise<T>): Promise<T> {
  const original = Date.now;
  Date.now = () => now;
  try {
    return await fn();
  } finally {
    Date.now = original;
  }
}

async function seedBucket(
  db: D1DatabaseLike & { raw: DatabaseSync },
  endpoint: string,
  ip: string,
  count: number,
  now = FIXED_NOW,
): Promise<void> {
  const bucket = await rateLimitBucketKey(SECRET, endpoint, ip);
  const windowStart = Math.floor(now / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_WINDOW_MS;
  db.raw
    .prepare(
      `INSERT INTO rate_limit_buckets (bucket, window_start, count) VALUES (?, ?, ?)
       ON CONFLICT(bucket) DO UPDATE SET window_start = excluded.window_start, count = excluded.count`,
    )
    .run(bucket, windowStart, count);
}

test("migration 0003 defines the rate limit table, index, and bounded cleanup / upsert SQL", async () => {
  const migration = readFileSync(new URL("../migrations/0003_rate_limits.sql", import.meta.url), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS rate_limit_buckets/);
  assert.match(migration, /bucket TEXT PRIMARY KEY/);
  assert.match(migration, /window_start INTEGER NOT NULL/);
  assert.match(migration, /count INTEGER NOT NULL/);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_window_start ON rate_limit_buckets\(window_start\)/);
  assert.match(RATE_LIMIT_UPSERT_SQL, /INSERT INTO rate_limit_buckets \(bucket, window_start, count\)/);
  assert.match(RATE_LIMIT_UPSERT_SQL, /ON CONFLICT\(bucket\)\s+DO UPDATE SET/);
  assert.match(RATE_LIMIT_UPSERT_SQL, /count = CASE[\s\S]*?rate_limit_buckets\.count \+ 1[\s\S]*?ELSE 1/);
  assert.match(RATE_LIMIT_UPSERT_SQL, /window_start = excluded\.window_start/);
  assert.match(RATE_LIMIT_UPSERT_SQL, /RETURNING count, window_start/);
  assert.match(PRUNE_RATE_LIMIT_BUCKETS_SQL, /DELETE FROM rate_limit_buckets/);
  assert.match(PRUNE_RATE_LIMIT_BUCKETS_SQL, /WHERE window_start < \?/);
  assert.match(PRUNE_RATE_LIMIT_BUCKETS_SQL, /LIMIT \?/);

  const db = makeD1();
  const index = db.raw
    .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_rate_limit_buckets_window_start'")
    .get() as { name?: string } | undefined;
  assert.equal(index?.name, "idx_rate_limit_buckets_window_start");

  const upsert = db.raw.prepare(RATE_LIMIT_UPSERT_SQL);
  const plain = (rows: unknown[]) =>
    rows.map((row) => ({ ...(row as { count: number; window_start: number }) }));
  assert.deepEqual(plain(upsert.all("bucket-a", 60_000)), [{ count: 1, window_start: 60_000 }]);
  assert.deepEqual(plain(upsert.all("bucket-a", 60_000)), [{ count: 2, window_start: 60_000 }]);
  assert.deepEqual(plain(upsert.all("bucket-a", 120_000)), [{ count: 1, window_start: 120_000 }]);

  db.raw.exec("DELETE FROM rate_limit_buckets");
  const insertOld = db.raw.prepare("INSERT INTO rate_limit_buckets (bucket, window_start, count) VALUES (?, ?, ?)");
  for (let i = 0; i < 60; i += 1) {
    insertOld.run(`old-${i}`, FIXED_NOW - 2 * RATE_LIMIT_WINDOW_MS, 3);
  }
  db.raw.prepare("INSERT INTO rate_limit_buckets (bucket, window_start, count) VALUES (?, ?, ?)")
    .run("active", Math.floor(FIXED_NOW / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_WINDOW_MS, 1);

  assert.equal(await pruneExpiredRateLimitBuckets(db, FIXED_NOW, 50), 50);
  assert.equal((db.raw.prepare("SELECT COUNT(*) AS count FROM rate_limit_buckets").get() as { count: number }).count, 11);
  assert.equal(await pruneExpiredRateLimitBuckets(db, FIXED_NOW, 50), 10);
  const remaining = db.raw.prepare("SELECT bucket FROM rate_limit_buckets").all() as { bucket: string }[];
  assert.deepEqual(remaining.map((row) => row.bucket), ["active"]);
});

test("bucket keys are endpoint-scoped HMAC hashes distinct from visitor hashes and never store raw IPs", async () => {
  const ip = "203.0.113.99";
  const bucket = await rateLimitBucketKey(SECRET, "events", ip);
  assert.match(bucket, /^[0-9a-f]{64}$/);
  assert.equal(bucket, await rateLimitBucketKey(SECRET, "events", ip));
  assert.notEqual(bucket, await rateLimitBucketKey(SECRET, "stats", ip));
  assert.notEqual(bucket, await rateLimitBucketKey("other-secret", "events", ip));
  assert.notEqual(bucket, await hmacHex(SECRET, ip));
  const request = postRequest("/api/events", { event: "landing_view" }, ip);
  assert.notEqual(bucket, await dailyVisitorHash(SECRET, request, "2026-12-30"));

  const db = makeD1();
  const env = makeEnv(db);
  await atNow(FIXED_NOW, async () => {
    const response = await onEvents({ request: postRequest("/api/events", { event: "landing_view" }, ip), env });
    assert.equal(response.status, 204);
  });
  const rows = db.raw.prepare("SELECT * FROM rate_limit_buckets").all() as {
    bucket: string;
    window_start: number;
    count: number;
  }[];
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.bucket, bucket);
  assert.equal(rows[0]?.count, 1);
  assert.equal(rows[0]?.window_start, Math.floor(FIXED_NOW / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_WINDOW_MS);
  const serialized = JSON.stringify(rows);
  assert.equal(serialized.includes(ip), false);
  assert.equal(serialized.includes("rate-limit-test-agent"), false);
});

test("shared limiter counts across isolates, scopes buckets by endpoint, and computes Retry-After", async () => {
  const db = makeD1();
  const env = makeEnv(db);
  const ip = "198.51.100.74";
  await atNow(FIXED_NOW, async () => {
    const first = await checkSharedRateLimit(env, { endpoint: "unit-events", clientKey: ip, max: 2, now: FIXED_NOW });
    const second = await checkSharedRateLimit(env, { endpoint: "unit-events", clientKey: ip, max: 2, now: FIXED_NOW });
    const third = await checkSharedRateLimit(env, { endpoint: "unit-events", clientKey: ip, max: 2, now: FIXED_NOW });
    assert.deepEqual([first.retryAfter, second.retryAfter], [null, null]);
    assert.equal(third.retryAfter, 30);
    const otherEndpoint = await checkSharedRateLimit(env, { endpoint: "unit-stats", clientKey: ip, max: 2, now: FIXED_NOW });
    assert.equal(otherEndpoint.retryAfter, null);
    // Fixed window resets on the next 60s boundary.
    const nextWindow = await checkSharedRateLimit(env, {
      endpoint: "unit-events",
      clientKey: ip,
      max: 2,
      now: FIXED_NOW + RATE_LIMIT_WINDOW_MS,
    });
    assert.equal(nextWindow.retryAfter, null);
  });
});

test("two token isolate module instances share one D1 counter without sharing isolate memory", async () => {
  const db = makeD1();
  const env = makeEnv(db);
  const ip = "198.51.100.72";
  const isolateA = await import("../functions/api/token.ts?isolate=a");
  const isolateB = await import("../functions/api/token.ts?isolate=b");
  assert.notEqual(isolateA.onRequestPost, isolateB.onRequestPost);
  const call = (mod: typeof isolateA) =>
    mod.onRequestPost({
      request: postRequest("/api/token", {}, ip),
      env: { GITHUB_CLIENT_ID: "id", GITHUB_CLIENT_SECRET: "secret", ...env },
    });
  await atNow(FIXED_NOW, async () => {
    for (let i = 0; i < 10; i += 1) assert.equal((await call(isolateA)).status, 400);
    for (let i = 0; i < 10; i += 1) assert.equal((await call(isolateB)).status, 400);
    const limited = await call(isolateB);
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get("Retry-After"), "30");
    assert.deepEqual(await limited.json(), { error: "rate_limited" });
  });
  const rows = db.raw.prepare("SELECT bucket, window_start, count FROM rate_limit_buckets").all() as {
    bucket: string;
    window_start: number;
    count: number;
  }[];
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.count, 21);
  assert.equal(JSON.stringify(rows).includes(ip), false);
});

test("all four endpoints return 429 JSON and Retry-After from the shared limiter", async () => {
  {
    const db = makeD1();
    const env = makeEnv(db);
    const ip = "198.51.100.75";
    await seedBucket(db, "events", ip, 120);
    const response = await atNow(FIXED_NOW, () =>
      onEvents({ request: postRequest("/api/events", { event: "landing_view" }, ip), env }),
    );
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("Retry-After"), "30");
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), null);
    assert.deepEqual(await response.json(), { error: "rate_limited" });
  }
  {
    const db = makeD1();
    const env = makeEnv(db);
    const ip = "198.51.100.76";
    await seedBucket(db, "site-created", ip, 30);
    const response = await atNow(FIXED_NOW, () =>
      onSiteCreated({ request: postRequest("/api/site-created", { token: "t", source: "app" }, ip), env }),
    );
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("Retry-After"), "30");
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.deepEqual(await response.json(), { error: "rate_limited" });
  }
  {
    const db = makeD1();
    const env = makeEnv(db);
    const ip = "198.51.100.77";
    await seedBucket(db, "stats", ip, 120);
    const response = await atNow(FIXED_NOW, () => onStats({ request: statsRequest(ip), env }));
    assert.equal(response.status, 429); // before auth: missing bearer token would otherwise be 401
    assert.equal(response.headers.get("Retry-After"), "30");
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow");
    assert.deepEqual(await response.json(), { error: "rate_limited" });
  }
  {
    const db = makeD1();
    const env = makeEnv(db);
    const ip = "198.51.100.78";
    await seedBucket(db, "token", ip, 20);
    const response = await atNow(FIXED_NOW, () =>
      onToken({
        request: postRequest("/api/token", {}, ip),
        env: { GITHUB_CLIENT_ID: "id", GITHUB_CLIENT_SECRET: "secret", ...env },
      }),
    );
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("Retry-After"), "30");
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.equal(response.headers.get("Pragma"), "no-cache");
    assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
    assert.deepEqual(await response.json(), { error: "rate_limited" });
  }
  {
    // Exhausting one endpoint bucket must not throttle another endpoint for the same client.
    const db = makeD1();
    const env = makeEnv(db);
    const ip = "198.51.100.79";
    await seedBucket(db, "events", ip, 120);
    const stats = await atNow(FIXED_NOW, () => onStats({ request: statsRequest(ip), env }));
    assert.equal(stats.status, 401);
    const events = await atNow(FIXED_NOW, () =>
      onEvents({ request: postRequest("/api/events", { event: "landing_view" }, ip), env }),
    );
    assert.equal(events.status, 429);
  }
});

test("D1 failures degrade to the isolate limiter without failing requests or token login", async () => {
  const failing = makeFailingRateLimitD1();
  const env = makeEnv(failing);
  const fallback = await atNow(FIXED_NOW, async () => {
    const results = [];
    for (let i = 0; i < 3; i += 1) {
      results.push(
        await checkSharedRateLimit(
          { STATS_DB: failing },
          { endpoint: "d1-failure-unit", clientKey: "198.51.100.80", max: 2, now: FIXED_NOW },
        ),
      );
    }
    return results;
  });
  assert.deepEqual(fallback.map((result) => result.retryAfter === null), [true, true, false]);

  await atNow(FIXED_NOW, async () => {
    // Token: corrupted D1 still lets 20 isolate-limited attempts through, then 429.
    const tokenEnv = { GITHUB_CLIENT_ID: "id", GITHUB_CLIENT_SECRET: "secret", ...env };
    for (let i = 0; i < 20; i += 1) {
      const response = await onToken({
        request: postRequest("/api/token", {}, "198.51.100.81"),
        env: tokenEnv,
      });
      assert.equal(response.status, 400);
    }
    const tokenLimited = await onToken({
      request: postRequest("/api/token", {}, "198.51.100.81"),
      env: tokenEnv,
    });
    assert.equal(tokenLimited.status, 429);
    assert.ok(Number(tokenLimited.headers.get("Retry-After")) > 0);

    const events = await onEvents({
      request: postRequest("/api/events", { event: "landing_view" }, "198.51.100.82"),
      env,
    });
    assert.equal(events.status, 204);

    const stats = await onStats({
      request: statsRequest("198.51.100.83", { Authorization: "Bearer test-admin-token" }),
      env,
    });
    assert.equal(stats.status, 200);
    assert.equal((await stats.json()).days, 7);

    const originalFetch = globalThis.fetch;
    try {
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ id: 4242 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })) as typeof fetch;
      const siteCreated = await onSiteCreated({
        request: postRequest(
          "/api/site-created",
          { token: "gho_rate_limit_test", source: "app" },
          "198.51.100.84",
        ),
        env,
      });
      assert.equal(siteCreated.status, 204);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

test("shared limiter runs deterministically without STATS_HASH_SECRET for test / dev environments", async () => {
  const db = makeD1();
  const ip = "198.51.100.85";
  const env = { STATS_DB: db };
  const first = await checkSharedRateLimit(env, {
    endpoint: "no-secret-unit",
    clientKey: ip,
    max: 1,
    now: FIXED_NOW,
  });
  assert.equal(first.retryAfter, null);
  const second = await checkSharedRateLimit(env, {
    endpoint: "no-secret-unit",
    clientKey: ip,
    max: 1,
    now: FIXED_NOW,
  });
  assert.equal(second.retryAfter, 30);
  const rows = db.raw.prepare("SELECT bucket FROM rate_limit_buckets").all() as { bucket: string }[];
  assert.equal(
    rows[0]?.bucket,
    await rateLimitBucketKey(RATE_LIMIT_DEV_FALLBACK_SECRET, "no-secret-unit", ip),
  );
  assert.match(rows[0]?.bucket ?? "", /^[0-9a-f]{64}$/);
  assert.equal(JSON.stringify(rows).includes(ip), false);
});
