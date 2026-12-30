import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { onRequest as onEvents } from "../functions/api/events.ts";
import { onRequest as onSiteCreated } from "../functions/api/site-created.ts";
import { onRequest as onStats } from "../functions/api/stats.ts";
import {
  APP_ROUTES,
  STATS_RETENTION_DAYS,
  buildStatsReport,
  constantTimeEqual,
  createRateLimiter,
  creatorHash,
  dailyVisitorHash,
  hmacHex,
  pruneExpiredStats,
  recordSiteCreated,
  recordVisit,
  utcDay,
  utcDayStart,
  verifyGitHubUser,
  type D1DatabaseLike,
} from "../functions-lib/stats.ts";
import {
  normalizeAppRoute,
  sendStatsEvent,
  statsAllowed,
  trackAppRoute,
  trackAppOpen,
  trackSiteCreated,
} from "../src/lib/visits.ts";

const MIGRATION = readFileSync(new URL("../migrations/0001_stats.sql", import.meta.url), "utf8");
const MIGRATION_2 = readFileSync(new URL("../migrations/0002_stats_retention.sql", import.meta.url), "utf8");
const MIGRATION_3 = readFileSync(new URL("../migrations/0003_rate_limits.sql", import.meta.url), "utf8");
const ORIGIN = "https://colophonapp.pages.dev";

function makeD1(includeRetentionMigration = true): D1DatabaseLike & { raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  raw.exec(MIGRATION);
  if (includeRetentionMigration) raw.exec(MIGRATION_2);
  raw.exec(MIGRATION_3);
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

function makeEnv() {
  const db = makeD1();
  return {
    env: { STATS_DB: db, STATS_HASH_SECRET: "test-hash-secret", STATS_ADMIN_TOKEN: "test-admin-token" },
    db,
  };
}

function post(path: string, body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: {
      Origin: ORIGIN,
      "Content-Type": "application/json",
      "CF-Connecting-IP": "203.0.113.10",
      "User-Agent": "stats-test-agent",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function getStats(query = "days=7", headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}/api/stats?${query}`, {
    method: "GET",
    headers: { Authorization: "Bearer test-admin-token", "CF-Connecting-IP": "203.0.113.20", ...headers },
  });
}

test("events endpoint validates method, origin, content type, body size, and allowlists", async () => {
  const { env } = makeEnv();
  const get = await onEvents({ request: new Request(`${ORIGIN}/api/events`), env });
  assert.equal(get.status, 405);
  assert.equal(get.headers.get("Allow"), "POST");
  assert.equal((await onEvents({ request: post("/api/events", { event: "landing_view" }, { Origin: "https://evil.example" }), env })).status, 403);
  assert.equal((await onEvents({ request: post("/api/events", { event: "landing_view" }, { "Content-Type": "text/plain" }), env })).status, 415);
  assert.equal((await onEvents({ request: post("/api/events", JSON.stringify({ event: "landing_view", pad: "x".repeat(1200) })), env })).status, 413);
  assert.equal((await onEvents({ request: post("/api/events", "{bad"), env })).status, 400);
  assert.equal((await onEvents({ request: post("/api/events", { event: "site_created" }), env })).status, 400);
  assert.equal((await onEvents({ request: post("/api/events", { event: "app_route", route: "../secret-slug" }), env })).status, 400);
  assert.equal((await onEvents({ request: post("/api/events", { event: "app_route", route: "overview?token=x" }), env })).status, 400);
});

test("events endpoint upserts daily views and requires SELECT-backed allowlisted routes", async () => {
  const { env, db } = makeEnv();
  const body = { event: "landing_view" };
  const first = await onEvents({ request: post("/api/events", body), env });
  assert.equal(first.status, 204);
  assert.equal(first.headers.get("Cache-Control"), "no-store");
  assert.equal(first.headers.get("Access-Control-Allow-Origin"), null);
  const second = await onEvents({ request: post("/api/events", body), env });
  assert.equal(second.status, 204);
  assert.equal((await onEvents({ request: post("/api/events", { event: "app_open" }), env })).status, 204);
  assert.equal((await onEvents({ request: post("/api/events", { event: "app_route", route: "editor" }), env })).status, 204);
  assert.equal((await onEvents({ request: post("/api/events", { event: "app_route", route: "overview" }), env })).status, 204);
  assert.equal((await onEvents({ request: post("/api/events", { event: "landing_view" }, { "CF-Connecting-IP": "203.0.113.11" }), env })).status, 204);

  const rows = db.raw.prepare("SELECT event, route, views FROM visit_daily ORDER BY event, route, views").all() as {
    event: string;
    route: string;
    views: number;
  }[];
  assert.deepEqual(
    rows.map((row) => [row.event, row.route, row.views]),
    [
      ["app_open", "", 1],
      ["app_route", "editor", 1],
      ["app_route", "overview", 1],
      ["landing_view", "", 1],
      ["landing_view", "", 2],
    ],
  );
  const report = await buildStatsReport(db, 7);
  assert.equal(report.landing.views, 3);
  assert.equal(report.landing.daily[0]?.uv, 2);
  assert.equal(report.app.opens, 1);
  assert.deepEqual(report.app.routes.map((row) => [row.route, row.views, row.uv]), [
    ["editor", 1, 1],
    ["overview", 1, 1],
  ]);
});

test("daily visitor hash changes by day and raw IP/UA never appears in D1", async () => {
  const { env, db } = makeEnv();
  const request = post("/api/events", { event: "landing_view" }, {
    "CF-Connecting-IP": "198.51.100.77",
    "User-Agent": "very-unique-ua-123",
  });
  const dayOne = await dailyVisitorHash("test-hash-secret", request, "2026-12-21");
  const dayOneAgain = await dailyVisitorHash("test-hash-secret", request, "2026-12-21");
  const dayTwo = await dailyVisitorHash("test-hash-secret", request, "2026-12-22");
  assert.equal(dayOne, dayOneAgain);
  assert.notEqual(dayOne, dayTwo);
  assert.equal(dayOne.length, 64);

  await recordVisit(env, "landing_view", "", dayOne, new Date("2026-12-21T10:00:00Z"));
  await recordVisit(env, "landing_view", "", dayOne, new Date("2026-12-21T11:00:00Z"));
  await recordVisit(env, "landing_view", "", dayTwo, new Date("2026-12-22T11:00:00Z"));
  const stored = JSON.stringify(db.raw.prepare("SELECT * FROM visit_daily").all());
  assert.equal(stored.includes("198.51.100.77"), false);
  assert.equal(stored.includes("very-unique-ua-123"), false);
  const report = await buildStatsReport(db, 7, new Date("2026-12-22T12:00:00Z"));
  assert.equal(report.landing.daily.length, 2);
  assert.equal(report.landing.daily[0]?.uv, 1);
  assert.equal(report.landing.daily[1]?.uv, 1);
  assert.equal(report.landing.views, 3);
});

test("site-created endpoint validates GitHub token, stores stable anonymous creator, and never stores token/id", async () => {
  const { env, db } = makeEnv();
  const originalFetch = globalThis.fetch;
  let seenAuth = "";
  let seenUrl = "";
  try {
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      seenUrl = String(input);
      seenAuth = new Headers(init?.headers).get("Authorization") ?? "";
      return new Response(JSON.stringify({ id: 12345, login: "example" }), { status: 200, headers: { "Content-Type": "application/json" } });
    }) as typeof fetch;

    const badSource = await onSiteCreated({ request: post("/api/site-created", { token: "t0ken", source: "other" }, { "CF-Connecting-IP": "203.0.113.31" }), env });
    assert.equal(badSource.status, 400);
    const missing = await onSiteCreated({ request: post("/api/site-created", { source: "app" }, { "CF-Connecting-IP": "203.0.113.32" }), env });
    assert.equal(missing.status, 401);
    const ok = await onSiteCreated({ request: post("/api/site-created", { token: "gho_secret_token", source: "app" }, { "CF-Connecting-IP": "203.0.113.33" }), env });
    assert.equal(ok.status, 204);
    assert.equal(seenUrl, "https://api.github.com/user");
    assert.equal(seenAuth, "Bearer gho_secret_token");
    const okMcp = await onSiteCreated({ request: post("/api/site-created", { token: "gho_secret_token", source: "mcp" }, { "CF-Connecting-IP": "203.0.113.34" }), env });
    assert.equal(okMcp.status, 204);
    const mcpWithoutOrigin = await onSiteCreated({
      request: new Request(`${ORIGIN}/api/site-created`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.38" },
        body: JSON.stringify({ token: "gho_secret_token", source: "mcp" }),
      }),
      env,
    });
    assert.equal(mcpWithoutOrigin.status, 204);
    const appWithoutOrigin = await onSiteCreated({
      request: new Request(`${ORIGIN}/api/site-created`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.39" },
        body: JSON.stringify({ token: "gho_secret_token", source: "app" }),
      }),
      env,
    });
    assert.equal(appWithoutOrigin.status, 403);
    const crossOriginMcp = await onSiteCreated({
      request: new Request(`${ORIGIN}/api/site-created`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "https://evil.example", "CF-Connecting-IP": "203.0.113.40" },
        body: JSON.stringify({ token: "gho_secret_token", source: "mcp" }),
      }),
      env,
    });
    assert.equal(crossOriginMcp.status, 403);

    const stored = db.raw.prepare("SELECT * FROM site_created_daily ORDER BY source, creator").all() as {
      source: string;
      creator: string;
      sites: number;
      day: string;
    }[];
    assert.equal(stored.length, 2);
    assert.deepEqual(stored.map((row) => [row.source, row.sites]), [["app", 1], ["mcp", 2]]);
    const expected = await creatorHash("test-hash-secret", 12345);
    assert.equal(stored.every((row) => row.creator === expected), true);
    const serialized = JSON.stringify(stored);
    assert.equal(serialized.includes("gho_secret_token"), false);
    assert.equal(serialized.includes("12345"), false);
    assert.equal(JSON.stringify(db.raw.prepare("SELECT * FROM visit_daily").all()).includes("gho_secret_token"), false);
    const totals = db.raw.prepare("SELECT * FROM site_created_totals ORDER BY source").all() as {
      source: string;
      sites: number;
      updated_at: string;
    }[];
    assert.deepEqual(totals.map((row) => [row.source, row.sites]), [["app", 1], ["mcp", 2]]);
    assert.equal("creator" in (totals[0] ?? {}), false);
    assert.equal(JSON.stringify(totals).includes(expected), false);
    assert.equal(JSON.stringify(totals).includes("gho_secret_token"), false);

    // Expired token and malformed upstream responses never write rows.
    globalThis.fetch = (async () => new Response(JSON.stringify({ message: "Bad credentials" }), { status: 401 })) as typeof fetch;
    const expired = await onSiteCreated({ request: post("/api/site-created", { token: "bad", source: "app" }, { "CF-Connecting-IP": "203.0.113.35" }), env });
    assert.equal(expired.status, 401);
    assert.equal((await expired.json()).error, "unauthorized");
    globalThis.fetch = (async () => new Response(JSON.stringify({ login: "no-id" }), { status: 200 })) as typeof fetch;
    const malformed = await onSiteCreated({ request: post("/api/site-created", { token: "weird", source: "app" }, { "CF-Connecting-IP": "203.0.113.36" }), env });
    assert.equal(malformed.status, 502);
    assert.equal((db.raw.prepare("SELECT COUNT(*) AS count FROM site_created_daily").get() as { count: number }).count, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("site-created endpoint guards method, content type, and oversized token within the body limit", async () => {
  const { env } = makeEnv();
  const get = await onSiteCreated({ request: new Request(`${ORIGIN}/api/site-created`), env });
  assert.equal(get.status, 405);
  assert.equal(get.headers.get("Allow"), "POST");
  const wrongType = await onSiteCreated({ request: post("/api/site-created", { token: "t", source: "app" }, { "Content-Type": "text/plain", "CF-Connecting-IP": "203.0.113.61" }), env });
  assert.equal(wrongType.status, 415);
  const longToken = await onSiteCreated({ request: post("/api/site-created", { token: "x".repeat(600), source: "app" }, { "CF-Connecting-IP": "203.0.113.62" }), env });
  assert.equal(longToken.status, 401);
  assert.equal((await longToken.json()).error, "invalid_token");
});

test("events endpoint enforces the body limit while streaming even without Content-Length", async () => {
  const { env } = makeEnv();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(JSON.stringify({ event: "landing_view", pad: "x".repeat(600) })));
      controller.enqueue(new TextEncoder().encode(JSON.stringify({ pad: "y".repeat(600) })));
      controller.close();
    },
  });
  const request = new Request(`${ORIGIN}/api/events`, {
    method: "POST",
    headers: { Origin: ORIGIN, "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.63" },
    body: stream,
    duplex: "half",
  } as RequestInit);
  const response = await onEvents({ request, env });
  assert.equal(response.status, 413);
  assert.equal((await response.json()).error, "payload_too_large");
});

test("verifyGitHubUser handles 401, non-2xx, malformed JSON, timeout, and token-length guard", async () => {
  assert.equal((await verifyGitHubUser("token", (async () => new Response("{}", { status: 401 })) as typeof fetch)).status, 401);
  assert.equal((await verifyGitHubUser("token", (async () => new Response("{}", { status: 500 })) as typeof fetch)).status, 502);
  assert.equal((await verifyGitHubUser("token", (async () => new Response("not-json", { status: 200 })) as typeof fetch)).status, 502);
  const hang = ((_: string | URL | Request, init?: RequestInit) =>
    new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    })) as typeof fetch;
  assert.equal((await verifyGitHubUser("token", hang, 10)).status, 502);
  const { env } = makeEnv();
  const huge = await onSiteCreated({ request: post("/api/site-created", { token: "x".repeat(5000), source: "app" }, { "CF-Connecting-IP": "203.0.113.37" }), env });
  assert.equal(huge.status, 413);
});

test("site creation creators use stable HMAC across days and sites/creators aggregate exactly", async () => {
  const { env, db } = makeEnv();
  const creatorA = await creatorHash("test-hash-secret", 1001);
  const creatorB = await creatorHash("test-hash-secret", 2002);
  assert.notEqual(creatorA, creatorB);
  await recordSiteCreated(env, "app", creatorA, new Date("2026-12-20T09:00:00Z"));
  await recordSiteCreated(env, "app", creatorA, new Date("2026-12-21T09:00:00Z"));
  await recordSiteCreated(env, "mcp", creatorB, new Date("2026-12-21T10:00:00Z"));
  const report = await buildStatsReport(db, 2, new Date("2026-12-21T12:00:00Z"));
  assert.equal(report.sites.created, 3);
  assert.equal(report.sites.creators, 2);
  assert.equal(report.sites.retainedCreators, 2);
  assert.equal(report.sites.allTime.created, 3);
  assert.equal("creators" in report.sites.allTime, false);
  assert.deepEqual(report.sites.bySource, [
    { source: "app", created: 2 },
    { source: "mcp", created: 1 },
  ]);
  const old = await buildStatsReport(db, 1, new Date("2026-12-21T12:00:00Z"));
  assert.equal(old.sites.created, 2);
  assert.equal(old.sites.creators, 2);
  assert.equal(old.sites.allTime.created, 3);
  assert.equal(old.sites.retainedCreators, 2);
});

test("migration 0002 backfills identifier-free lifetime totals from existing daily rows", async () => {
  const db = makeD1(false);
  db.raw.exec(`INSERT INTO site_created_daily (day, source, creator, sites, first_seen, last_seen)
    VALUES ('2026-12-20', 'app', 'creator-hash-a', 2, '2026-12-20T09:00:00Z', '2026-12-20T09:00:00Z'),
           ('2026-12-21', 'mcp', 'creator-hash-b', 1, '2026-12-21T10:00:00Z', '2026-12-21T10:00:00Z')`);
  db.raw.exec(MIGRATION_2);
  const totals = db.raw.prepare("SELECT source, sites, updated_at FROM site_created_totals ORDER BY source").all();
  assert.deepEqual(
    totals.map((row) => ({ source: row.source, sites: row.sites, updated_at: row.updated_at })),
    [
      { source: "app", sites: 2, updated_at: "2026-12-20T09:00:00Z" },
      { source: "mcp", sites: 1, updated_at: "2026-12-21T10:00:00Z" },
    ],
  );
  const serialized = JSON.stringify(db.raw.prepare("SELECT * FROM site_created_totals").all());
  assert.equal(serialized.includes("creator-hash"), false);
  const report = await buildStatsReport(db, 7, new Date("2026-12-21T12:00:00Z"));
  assert.equal(report.sites.allTime.created, 3);
  assert.equal(report.sites.retainedCreators, 2);
});

test("365-day pruning deletes old daily rows, keeps the boundary window, and preserves lifetime created totals", async () => {
  const { env, db } = makeEnv();
  const now = new Date("2026-12-21T12:00:00Z");
  const oldDay = utcDayStart(STATS_RETENTION_DAYS + 1, now);
  const boundaryDay = utcDayStart(STATS_RETENTION_DAYS, now);
  const creator = await creatorHash("test-hash-secret", 777);
  await recordVisit(env, "landing_view", "", "old-visitor", new Date(`${oldDay}T08:00:00Z`));
  await recordVisit(env, "landing_view", "", "boundary-visitor", new Date(`${boundaryDay}T08:00:00Z`));
  await recordSiteCreated(env, "app", creator, new Date(`${oldDay}T09:00:00Z`));
  await recordSiteCreated(env, "mcp", creator, new Date(`${boundaryDay}T09:00:00Z`));
  await recordSiteCreated(env, "app", creator, new Date(`${utcDay(now)}T09:00:00Z`));

  const result = await pruneExpiredStats(db, now);
  assert.equal(result.cutoff, boundaryDay);
  const visitDays = (db.raw.prepare("SELECT day FROM visit_daily ORDER BY day").all() as { day: string }[]).map((row) => row.day);
  assert.deepEqual(visitDays, [boundaryDay]);
  const siteDays = (db.raw.prepare("SELECT day FROM site_created_daily ORDER BY day").all() as { day: string }[]).map((row) => row.day);
  assert.deepEqual(siteDays, [boundaryDay, utcDay(now)]);
  const totals = db.raw.prepare("SELECT source, sites FROM site_created_totals ORDER BY source").all();
  assert.deepEqual(
    totals.map((row) => ({ source: row.source, sites: row.sites })),
    [{ source: "app", sites: 2 }, { source: "mcp", sites: 1 }],
  );
  const report = await buildStatsReport(db, 7, now);
  assert.equal(report.sites.allTime.created, 3);
  assert.equal(report.sites.retainedCreators, 1);

  // A stats write triggers pruning automatically using the current UTC day.
  const realNow = new Date();
  const expiredDay = utcDayStart(STATS_RETENTION_DAYS + 1, realNow);
  await recordVisit(env, "landing_view", "", "expired-visitor", new Date(`${expiredDay}T08:00:00Z`));
  const response = await onEvents({ request: post("/api/events", { event: "landing_view" }), env });
  assert.equal(response.status, 204);
  assert.equal(
    (db.raw.prepare("SELECT COUNT(*) AS count FROM visit_daily WHERE day < ?").get(utcDayStart(STATS_RETENTION_DAYS, realNow)) as { count: number }).count,
    0,
  );

  // The stats endpoint prunes both daily tables too while reporting lifetime totals.
  await recordVisit(env, "landing_view", "", "expired-stats-visitor", new Date(`${expiredDay}T09:00:00Z`));
  await recordSiteCreated(env, "app", creator, new Date(`${expiredDay}T09:00:00Z`));
  const series = await onStats({ request: getStats("days=7", { "CF-Connecting-IP": "203.0.113.49" }), env });
  assert.equal(series.status, 200);
  const statsBody = await series.json();
  assert.equal(statsBody.sites.allTime.created, 4);
  const cutoff = utcDayStart(STATS_RETENTION_DAYS, realNow);
  const expectedRetained = (db.raw.prepare("SELECT COUNT(DISTINCT creator) AS count FROM site_created_daily WHERE day >= ?").get(cutoff) as { count: number }).count;
  assert.equal(statsBody.sites.retainedCreators, expectedRetained);
  assert.equal(
    (db.raw.prepare("SELECT COUNT(*) AS count FROM visit_daily WHERE day < ?").get(cutoff) as { count: number }).count,
    0,
  );
  assert.equal(
    (db.raw.prepare("SELECT COUNT(*) AS count FROM site_created_daily WHERE day < ?").get(cutoff) as { count: number }).count,
    0,
  );
});

test("lifetime totals reconcile legacy daily rows before pruning and never double count", async () => {
  const { env, db } = makeEnv();
  const now = new Date("2026-12-21T12:00:00Z");
  const oldDay = utcDayStart(STATS_RETENTION_DAYS + 1, now);
  const boundaryDay = utcDayStart(STATS_RETENTION_DAYS, now);
  const today = utcDay(now);
  const creatorA = await creatorHash("test-hash-secret", 801);
  const creatorB = await creatorHash("test-hash-secret", 802);
  const creatorC = await creatorHash("test-hash-secret", 803);
  const insertDaily = (day: string, creator: string, sites: number) =>
    db.raw.prepare(
      `INSERT INTO site_created_daily (day, source, creator, sites, first_seen, last_seen)
       VALUES (?, 'app', ?, ?, ?, ?)
       ON CONFLICT(day, source, creator) DO UPDATE SET sites = sites + excluded.sites`,
    ).run(day, creator, sites, `${day}T08:00:00Z`, `${day}T08:00:00Z`);

  // Simulate rows written by the old functions in the migration/deploy gap:
  // they exist only in site_created_daily, not in site_created_totals yet.
  insertDaily(oldDay, creatorA, 2);
  insertDaily(boundaryDay, creatorB, 1);
  assert.equal((db.raw.prepare("SELECT COUNT(*) AS count FROM site_created_totals").get() as { count: number }).count, 0);

  await pruneExpiredStats(db, now);
  const total = () => (db.raw.prepare("SELECT sites FROM site_created_totals WHERE source = 'app'").get() as { sites: number }).sites;
  const dailyDays = () => (db.raw.prepare("SELECT day FROM site_created_daily ORDER BY day").all() as { day: string }[]).map((row) => row.day);
  assert.equal(total(), 3);
  assert.deepEqual(dailyDays(), [boundaryDay]);

  // Idempotent: another prune never adds the retained boundary row twice.
  await pruneExpiredStats(db, now);
  assert.equal(total(), 3);

  // A direct new record catches up unreconciled gap rows via MAX(total + 1, daily sum):
  // daily sum becomes 1 (boundary) + 5 (gap) + 1 (new) = 7; sites + 1 alone would be 4.
  insertDaily(today, creatorC, 5);
  await recordSiteCreated(env, "app", creatorA, now);
  assert.equal(total(), 7);

  // Missing totals row: the INSERT branch starts from all existing daily rows instead of 1.
  db.raw.exec("DELETE FROM site_created_totals");
  await recordSiteCreated(env, "app", creatorB, now);
  assert.equal(total(), 8); // boundary 1 + today 5 + creatorA 1 + creatorB 1
});

test("stats endpoint requires admin bearer token, validates days/method, and returns aggregates only", async () => {
  const { env, db } = makeEnv();
  // The endpoint uses the current UTC day, so fixture rows must stay inside its 7-day window.
  const now = new Date();
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 8, 0, 0));
  const at = (minutes: number) => new Date(base.getTime() + minutes * 60_000);
  await recordVisit(env, "landing_view", "", "visitor-a", at(0));
  await recordVisit(env, "app_open", "", "visitor-a", at(1));
  await recordVisit(env, "app_route", "posts", "visitor-a", at(2));
  await recordVisit(env, "app_route", "posts", "visitor-b", at(3));
  await recordSiteCreated(env, "app", await creatorHash("test-hash-secret", 55), at(4));

  const noToken = await onStats({ request: new Request(`${ORIGIN}/api/stats`, { headers: { "CF-Connecting-IP": "203.0.113.40" } }), env });
  assert.equal(noToken.status, 401);
  assert.equal(noToken.headers.get("Access-Control-Allow-Origin"), null);
  assert.equal(noToken.headers.get("X-Robots-Tag"), "noindex, nofollow");
  const wrongToken = await onStats({ request: getStats("days=7", { Authorization: "Bearer wrong-token", "CF-Connecting-IP": "203.0.113.41" }), env });
  assert.equal(wrongToken.status, 401);
  const post = await onStats({ request: new Request(`${ORIGIN}/api/stats`, { method: "POST", headers: { Authorization: "Bearer test-admin-token", "CF-Connecting-IP": "203.0.113.42" } }), env });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get("Allow"), "GET");
  for (const invalid of ["days=0", "days=366", "days=abc", "days=1.5", "days=-1", "days="]) {
    const response = await onStats({ request: getStats(invalid, { "CF-Connecting-IP": `203.0.113.${43 + invalid.length}` }), env });
    assert.equal(response.status, 400, invalid);
  }

  const response = await onStats({ request: getStats("days=7", { "CF-Connecting-IP": "203.0.113.50" }), env });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(response.headers.get("X-Robots-Tag"), "noindex, nofollow");
  const report = await response.json();
  assert.equal(report.days, 7);
  assert.equal(report.landing.views, 1);
  assert.equal(report.landing.daily[0].uv, 1);
  assert.equal(report.app.opens, 1);
  assert.equal(report.app.daily[0].uv, 1);
  assert.deepEqual(report.app.routes, [{ route: "posts", views: 2, uv: 2 }]);
  assert.equal(report.sites.created, 1);
  assert.equal(report.sites.creators, 1);
  assert.equal(report.sites.retainedCreators, 1);
  assert.equal(report.sites.allTime.created, 1);
  assert.equal("creators" in report.sites.allTime, false);
  assert.equal(JSON.stringify(report).includes("visitor"), false);
  assert.equal(JSON.stringify(report).includes("creator"), true); // field name creators is aggregate; no hash value
  assert.equal(JSON.stringify(report).includes("visitor-a"), false);
  assert.equal(JSON.stringify(report).includes("test-admin-token"), false);
  assert.equal(db.raw.prepare("SELECT COUNT(*) AS count FROM visit_daily").get()!.count, 4);
});

test("stats endpoint fails closed when env configuration is missing and aggregation helper is deterministic", async () => {
  const { env, db } = makeEnv();
  const missing = await onStats({ request: getStats("days=7"), env: { STATS_DB: db } });
  assert.equal(missing.status, 503);
  const missingSecret = await onStats({ request: getStats("days=7"), env: { STATS_DB: db, STATS_ADMIN_TOKEN: "test-admin-token" } });
  assert.equal(missingSecret.status, 200); // read-only aggregate report does not need the hashing secret
  const missingToken = await onStats({ request: getStats("days=7"), env: { STATS_DB: db, STATS_HASH_SECRET: "only-hash" } });
  assert.equal(missingToken.status, 503);
  const fixed = new Date("2026-12-21T12:00:00Z");
  const empty = await buildStatsReport(db, 30, fixed);
  assert.deepEqual(empty, {
    generatedAt: "2026-12-21T12:00:00.000Z",
    days: 30,
    landing: { views: 0, daily: [] },
    app: { opens: 0, daily: [], routes: [] },
    sites: { created: 0, creators: 0, retainedCreators: 0, daily: [], bySource: [], allTime: { created: 0 } },
  });
  assert.equal(utcDay(fixed), "2026-12-21");
  assert.equal(await hmacHex("secret", "message"), await hmacHex("secret", "message"));
  assert.equal(await constantTimeEqual("same", "same"), true);
  assert.equal(await constantTimeEqual("same", "other"), false);
});

test("rate limiter bounds buckets and resets after its window", () => {
  const limiter = createRateLimiter({ windowMs: 1000, max: 2, maxBuckets: 2 });
  assert.equal(limiter.check("a", 0), null);
  assert.equal(limiter.check("a", 1), null);
  assert.equal(limiter.check("a", 2), 1);
  assert.equal(limiter.check("b", 3), null);
  assert.equal(limiter.check("c", 4), null);
  assert.equal(limiter.check("a", 5), null); // old bucket evicted by maxBuckets
  assert.equal(limiter.check("c", 1004), null); // window reset
  assert.equal(limiter.check("c", 1005), null);
  assert.equal(limiter.check("c", 1006), 1);
});

test("front-end visit helpers normalize routes, honor host/DNT/GPC, and never send on failure", async () => {
  for (const route of APP_ROUTES) {
    assert.equal(normalizeAppRoute(route), route);
  }
  assert.equal(normalizeAppRoute(""), "overview");
  assert.equal(normalizeAppRoute("#/posts"), "posts");
  assert.equal(normalizeAppRoute("posts/new"), "editor");
  assert.equal(normalizeAppRoute("posts/secret-slug?x=1"), "editor");
  assert.equal(normalizeAppRoute("projects/new"), "projects");
  assert.equal(normalizeAppRoute("projects/secret-slug"), "projects");
  assert.equal(normalizeAppRoute("unknown/secret"), "other");
  assert.equal(normalizeAppRoute("posts?token=secret"), "posts");

  assert.equal(statsAllowed({ hostname: "colophonapp.pages.dev" }), true);
  assert.equal(statsAllowed({ hostname: "preview.colophonapp.pages.dev" }), false);
  assert.equal(statsAllowed({ hostname: "localhost" }), false);
  assert.equal(statsAllowed({ hostname: "colophonapp.pages.dev", doNotTrack: "1" }), false);
  assert.equal(statsAllowed({ hostname: "colophonapp.pages.dev", doNotTrack: "yes" }), false);
  assert.equal(statsAllowed({ hostname: "colophonapp.pages.dev", globalPrivacyControl: true }), false);

  let calls = 0;
  let seenBody = "";
  let seenInit: RequestInit | undefined;
  const mockFetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    calls += 1;
    seenBody = String(init?.body ?? "");
    seenInit = init;
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  assert.equal(await sendStatsEvent("/api/events", { event: "landing_view" }, { fetchImpl: mockFetch, allowed: false }), false);
  assert.equal(calls, 0);
  assert.equal(await trackAppOpen({ fetchImpl: mockFetch, allowed: true }), true);
  assert.equal(calls, 1);
  assert.deepEqual(JSON.parse(seenBody), { event: "app_open" });
  assert.equal(seenInit?.method, "POST");
  assert.equal(seenInit?.keepalive, true);
  assert.equal((seenInit?.headers as Record<string, string>)["Content-Type"], "application/json");
  assert.equal(await trackAppRoute("overview", { fetchImpl: mockFetch, allowed: true }), true);
  assert.deepEqual(JSON.parse(seenBody), { event: "app_route", route: "overview" });
  assert.equal(await trackSiteCreated("app", "", { fetchImpl: mockFetch, allowed: true }), false);
  assert.equal(await trackSiteCreated("app", "token-123", { fetchImpl: mockFetch, allowed: true }), true);
  assert.deepEqual(JSON.parse(seenBody), { token: "token-123", source: "app" });
  const failingFetch = (async () => {
    throw new Error("offline");
  }) as typeof fetch;
  assert.equal(await trackAppOpen({ fetchImpl: failingFetch, allowed: true }), false);
  assert.equal(calls, 3);
});

test("landing, app, create flow, and dashboard are wired without leaking secrets or public admin links", () => {
  const landing = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(landing, /event: "landing_view"/);
  assert.match(landing, /location\.hostname !== "colophonapp\.pages\.dev"/);
  assert.match(landing, /navigator\.doNotTrack === "1"/);
  assert.match(landing, /navigator\.globalPrivacyControl === true/);
  assert.match(landing, /keepalive: true/);

  const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  assert.match(app, /trackAppOpen\(\)/);
  assert.match(app, /tour\.status === "active"[\s\S]*?trackAppRoute\(category\)/);
  const useApp = readFileSync(new URL("../src/lib/useApp.ts", import.meta.url), "utf8");
  assert.match(useApp, /const created = await createSite\([\s\S]*?void trackSiteCreated\("app", getToken\(\)\);[\s\S]*?await openConnected\(created/);
  assert.equal(useApp.match(/trackSiteCreated\(/g)?.length, 1);

  const dashboard = readFileSync(new URL("../admin/stats/index.html", import.meta.url), "utf8");
  assert.match(dashboard, /<meta name="robots" content="noindex,nofollow" \/>/);
  assert.match(dashboard, /id="github-login-btn"/);
  assert.match(dashboard, /\/api\/admin\/session/);
  assert.match(dashboard, /credentials: "same-origin"/);
  assert.match(dashboard, /fetch\("\/api\/stats\?days="/);
  assert.equal(/localStorage\.(getItem|setItem)\("colophon\.statsKey"/.test(dashboard), false);
  assert.equal(/sessionStorage\.(getItem|setItem)\("colophon\.statsKey"/.test(dashboard), false);
  assert.equal(/Authorization": "Bearer|admin-token|type="password"/.test(dashboard), false);
  assert.equal(/console\.(log|debug|info)/.test(dashboard), false);
  assert.equal(/<script[^>]+src=/.test(dashboard), false);
  assert.equal(/%s.*token|token=/.test(dashboard), false);
  assert.match(readFileSync(new URL("../public/_headers", import.meta.url), "utf8"), /\/admin\/stats[\s\S]*X-Robots-Tag: noindex, nofollow/);
  assert.match(dashboard, /requestSeq/);
  assert.match(dashboard, /state\.days = Number\(report\.days\) \|\| days/);
  assert.match(landing, /<a class="footer-admin" href="\/admin\/stats\/"/);
});

test("MCP site-created reporting helper is fire-and-forget and sends only expected fields", async () => {
  const module = await import("../../mcp/src/visit-stats.ts");
  let seenUrl = "";
  let seenInit: RequestInit | undefined;
  let seenBody = "";
  let failCalls = 0;
  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    seenUrl = String(input);
    seenInit = init;
    seenBody = String(init?.body ?? "");
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  module.reportSiteCreated("token-mcp", mockFetch);
  assert.equal(seenUrl, "https://colophonapp.pages.dev/api/site-created");
  assert.equal(seenInit?.method, "POST");
  assert.equal(seenInit?.cache, "no-store");
  assert.equal(seenInit?.signal instanceof AbortSignal, true);
  assert.deepEqual(JSON.parse(seenBody), { token: "token-mcp", source: "mcp" });
  module.reportSiteCreated("", (async () => {
    failCalls += 1;
    return new Response(null, { status: 204 });
  }) as typeof fetch);
  assert.equal(failCalls, 0);
  module.reportSiteCreated("token-fails", (async () => {
    throw new Error("offline");
  }) as typeof fetch);
  await new Promise((resolve) => setTimeout(resolve, 10));
});
