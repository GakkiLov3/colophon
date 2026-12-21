/**
 * Shared server-side helpers for Colophon's anonymous platform statistics.
 *
 * This module is bundled by Pages Functions only. It is never imported by the
 * browser app bundle; it contains no user-site content or secrets.
 */

export interface D1RunResult {
  success?: boolean;
  meta?: { changes?: number };
}

export interface D1AllResult<T> {
  success?: boolean;
  results?: T[];
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  run(): Promise<D1RunResult>;
  all<T = Record<string, unknown>>(): Promise<D1AllResult<T>>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatement;
}

export interface StatsEnv {
  STATS_DB?: D1DatabaseLike;
  STATS_HASH_SECRET?: string;
  STATS_ADMIN_TOKEN?: string;
}

export interface PagesContext {
  request: Request;
  env: StatsEnv;
}

export const VISIT_EVENTS = ["landing_view", "app_open", "app_route"] as const;
export type VisitEvent = (typeof VISIT_EVENTS)[number];

export const APP_ROUTES = [
  "overview",
  "posts",
  "editor",
  "notes",
  "projects",
  "profile",
  "site",
  "theme",
  "history",
  "login",
  "setup",
  "other",
] as const;
export type AppRouteCategory = (typeof APP_ROUTES)[number];

export const SITE_SOURCES = ["app", "mcp"] as const;
export type SiteSource = (typeof SITE_SOURCES)[number];

export const MAX_EVENT_BODY_BYTES = 1024;
export const MAX_SITE_CREATED_BODY_BYTES = 4096;
export const MAX_SITE_CREATED_TOKEN_LENGTH = 512;
export const STATS_RATE_MAX_BUCKETS = 2000;

export const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
};

export function jsonResponse(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...NO_STORE_HEADERS, "Content-Type": "application/json; charset=utf-8", ...extraHeaders },
  });
}

export function emptyResponse(status = 204, extraHeaders: Record<string, string> = {}): Response {
  return new Response(null, { status, headers: { ...NO_STORE_HEADERS, ...extraHeaders } });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function sameOrigin(request: Request): boolean {
  return request.headers.get("Origin") === new URL(request.url).origin;
}

export function isJsonRequest(request: Request): boolean {
  return (request.headers.get("content-type")?.toLowerCase() ?? "").includes("application/json");
}

export async function readJsonBody(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; value: unknown } | { ok: false; response: Response }> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false, response: jsonResponse({ error: "payload_too_large" }, 413) };
  }
  let raw = "";
  if (request.body) {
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
          return { ok: false, response: jsonResponse({ error: "payload_too_large" }, 413) };
        }
        chunks.push(value);
      }
    } catch {
      return { ok: false, response: jsonResponse({ error: "invalid_body" }, 400) };
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    raw = new TextDecoder().decode(bytes);
  }
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false, response: jsonResponse({ error: "invalid_body" }, 400) };
  }
}

export function clientKey(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

export interface RateLimiter {
  check(key: string, now?: number): number | null;
}

/** Best-effort per-isolate limiter with a hard bucket cap (mirrors /api/token). */
export function createRateLimiter(options: { windowMs: number; max: number; maxBuckets?: number }): RateLimiter {
  const maxBuckets = options.maxBuckets ?? STATS_RATE_MAX_BUCKETS;
  const hits = new Map<string, { count: number; resetAt: number }>();
  return {
    check(key: string, now = Date.now()): number | null {
      for (const [entryKey, bucket] of hits) {
        if (bucket.resetAt <= now) hits.delete(entryKey);
      }
      const existing = hits.get(key);
      if (!existing || existing.resetAt <= now) {
        while (hits.size >= maxBuckets) {
          const oldest = hits.keys().next().value;
          if (oldest === undefined) break;
          hits.delete(oldest);
        }
        hits.set(key, { count: 1, resetAt: now + options.windowMs });
        return null;
      }
      if (existing.count >= options.max) {
        return Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      }
      existing.count += 1;
      return null;
    },
  };
}

const encoder = new TextEncoder();

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

export async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return toHex(new Uint8Array(signature));
}

export function utcDay(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function utcDayStart(days: number, now: Date = new Date()): string {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return start.toISOString().slice(0, 10);
}

/** Daily rotating visitor hash: no raw IP or UA is ever persisted. */
export async function dailyVisitorHash(secret: string, request: Request, day = utcDay()): Promise<string> {
  const ip = clientKey(request);
  const userAgent = request.headers.get("user-agent") ?? "";
  return hmacHex(secret, `${day}|${ip}|${userAgent}`);
}

/** Stable anonymous creator hash for a verified GitHub numeric user id. */
export async function creatorHash(secret: string, githubNumericId: number): Promise<string> {
  return hmacHex(secret, `github:${githubNumericId}`);
}

export async function constantTimeEqual(left: string, right: string): Promise<boolean> {
  const [leftHash, rightHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(left)),
    crypto.subtle.digest("SHA-256", encoder.encode(right)),
  ]);
  const a = new Uint8Array(leftHash);
  const b = new Uint8Array(rightHash);
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

export function isVisitEvent(value: unknown): value is VisitEvent {
  return typeof value === "string" && (VISIT_EVENTS as readonly string[]).includes(value);
}

export function isAppRoute(value: unknown): value is AppRouteCategory {
  return typeof value === "string" && (APP_ROUTES as readonly string[]).includes(value);
}

export function isSiteSource(value: unknown): value is SiteSource {
  return typeof value === "string" && (SITE_SOURCES as readonly string[]).includes(value);
}

export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization")?.trim() ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match?.[1]?.trim() || null;
}

export type GitHubIdentityResult =
  | { ok: true; id: number }
  | { ok: false; status: 401 | 502; error: "unauthorized" | "upstream_failed" };

/**
 * Verify the current GitHub token and return its immutable numeric user id.
 * The caller never stores the token or raw id.
 */
export async function verifyGitHubUser(
  token: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 5_000,
): Promise<GitHubIdentityResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "colophon-stats/0.8.0",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      signal: controller.signal,
    });
    if (response.status === 401) return { ok: false, status: 401, error: "unauthorized" };
    if (!response.ok) return { ok: false, status: 502, error: "upstream_failed" };
    let data: unknown;
    try {
      data = await response.json();
    } catch {
      return { ok: false, status: 502, error: "upstream_failed" };
    }
    if (!isRecord(data) || !Number.isSafeInteger(data.id) || (data.id as number) <= 0) {
      return { ok: false, status: 502, error: "upstream_failed" };
    }
    return { ok: true, id: data.id as number };
  } catch {
    return { ok: false, status: 502, error: "upstream_failed" };
  } finally {
    clearTimeout(timer);
  }
}

export const VISIT_UPSERT_SQL = `INSERT INTO visit_daily (day, event, route, visitor, views, last_seen)
VALUES (?, ?, ?, ?, 1, ?)
ON CONFLICT(day, event, route, visitor)
DO UPDATE SET views = views + 1, last_seen = excluded.last_seen`;

export const SITE_CREATED_UPSERT_SQL = `INSERT INTO site_created_daily (day, source, creator, sites, first_seen, last_seen)
VALUES (?, ?, ?, 1, ?, ?)
ON CONFLICT(day, source, creator)
DO UPDATE SET sites = sites + 1, last_seen = excluded.last_seen`;

export async function recordVisit(
  env: StatsEnv,
  event: VisitEvent,
  route: string,
  visitor: string,
  now: Date = new Date(),
): Promise<void> {
  if (!env.STATS_DB) throw new Error("stats_unavailable");
  const day = utcDay(now);
  await env.STATS_DB.prepare(VISIT_UPSERT_SQL).bind(day, event, route, visitor, now.toISOString()).run();
}

export async function recordSiteCreated(
  env: StatsEnv,
  source: SiteSource,
  creator: string,
  now: Date = new Date(),
): Promise<void> {
  if (!env.STATS_DB) throw new Error("stats_unavailable");
  const day = utcDay(now);
  await env.STATS_DB.prepare(SITE_CREATED_UPSERT_SQL)
    .bind(day, source, creator, now.toISOString(), now.toISOString())
    .run();
}

export interface DailyVisitRow {
  day: string;
  landing_views: number;
  landing_uv: number;
  app_opens: number;
  app_open_uv: number;
  app_route_views: number;
  app_route_uv: number;
}

export interface RouteRow {
  route: string;
  views: number;
  uv: number;
}

export interface DailySiteRow {
  day: string;
  created: number;
  creators: number;
}

export interface SourceRow {
  source: string;
  created: number;
}

export interface TotalsRow {
  created: number;
  creators: number;
}

export interface StatsReport {
  generatedAt: string;
  days: number;
  landing: { views: number; daily: { day: string; views: number; uv: number }[] };
  app: {
    opens: number;
    daily: { day: string; opens: number; uv: number }[];
    routes: { route: string; views: number; uv: number }[];
  };
  sites: {
    created: number;
    creators: number;
    daily: { day: string; created: number; creators: number }[];
    bySource: { source: string; created: number }[];
    allTime: { created: number; creators: number };
  };
}

const DAILY_VISITS_SQL = `SELECT
  day,
  COALESCE(SUM(CASE WHEN event = 'landing_view' THEN views ELSE 0 END), 0) AS landing_views,
  COUNT(DISTINCT CASE WHEN event = 'landing_view' THEN visitor END) AS landing_uv,
  COALESCE(SUM(CASE WHEN event = 'app_open' THEN views ELSE 0 END), 0) AS app_opens,
  COUNT(DISTINCT CASE WHEN event = 'app_open' THEN visitor END) AS app_open_uv,
  COALESCE(SUM(CASE WHEN event = 'app_route' THEN views ELSE 0 END), 0) AS app_route_views,
  COUNT(DISTINCT CASE WHEN event = 'app_route' THEN visitor END) AS app_route_uv
FROM visit_daily
WHERE day >= ?
GROUP BY day
ORDER BY day ASC`;

const ROUTE_SQL = `SELECT
  route,
  COALESCE(SUM(views), 0) AS views,
  COALESCE(SUM(day_uv), 0) AS uv
FROM (
  SELECT
    day,
    route,
    SUM(views) AS views,
    COUNT(DISTINCT visitor) AS day_uv
  FROM visit_daily
  WHERE event = 'app_route' AND day >= ?
  GROUP BY day, route
)
GROUP BY route
ORDER BY views DESC, route ASC`;

const DAILY_SITES_SQL = `SELECT
  day,
  COALESCE(SUM(sites), 0) AS created,
  COUNT(DISTINCT creator) AS creators
FROM site_created_daily
WHERE day >= ?
GROUP BY day
ORDER BY day ASC`;

const RANGE_SITES_SQL = `SELECT
  COALESCE(SUM(sites), 0) AS created,
  COUNT(DISTINCT creator) AS creators
FROM site_created_daily
WHERE day >= ?`;

const ALL_TIME_SITES_SQL = `SELECT
  COALESCE(SUM(sites), 0) AS created,
  COUNT(DISTINCT creator) AS creators
FROM site_created_daily`;

const SOURCE_SQL = `SELECT
  source,
  COALESCE(SUM(sites), 0) AS created
FROM site_created_daily
WHERE day >= ?
GROUP BY source
ORDER BY source ASC`;

function rows<T>(result: D1AllResult<T> | undefined): T[] {
  return Array.isArray(result?.results) ? result.results : [];
}

export async function buildStatsReport(
  db: D1DatabaseLike,
  days: number,
  now: Date = new Date(),
): Promise<StatsReport> {
  const startDay = utcDayStart(days, now);
  const [visitsResult, routesResult, dailySitesResult, rangeSitesResult, allTimeSitesResult, sourcesResult] =
    await Promise.all([
      db.prepare(DAILY_VISITS_SQL).bind(startDay).all<DailyVisitRow>(),
      db.prepare(ROUTE_SQL).bind(startDay).all<RouteRow>(),
      db.prepare(DAILY_SITES_SQL).bind(startDay).all<DailySiteRow>(),
      db.prepare(RANGE_SITES_SQL).bind(startDay).all<TotalsRow>(),
      db.prepare(ALL_TIME_SITES_SQL).all<TotalsRow>(),
      db.prepare(SOURCE_SQL).bind(startDay).all<SourceRow>(),
    ]);

  const visitRows = rows(visitsResult);
  const landingDaily = visitRows
    .filter((row) => Number(row.landing_views) > 0)
    .map((row) => ({
      day: String(row.day),
      views: Number(row.landing_views),
      uv: Number(row.landing_uv),
    }));
  const appDaily = visitRows
    .filter((row) => Number(row.app_opens) > 0)
    .map((row) => ({
      day: String(row.day),
      opens: Number(row.app_opens),
      uv: Number(row.app_open_uv),
    }));
  const routeRows = rows(routesResult).map((row) => ({
    route: String(row.route),
    views: Number(row.views),
    uv: Number(row.uv),
  }));
  const dailySites = rows(dailySitesResult).map((row) => ({
    day: String(row.day),
    created: Number(row.created),
    creators: Number(row.creators),
  }));
  const rangeSites = rows(rangeSitesResult)[0];
  const allTimeSites = rows(allTimeSitesResult)[0];

  return {
    generatedAt: now.toISOString(),
    days,
    landing: {
      views: landingDaily.reduce((sum, row) => sum + row.views, 0),
      daily: landingDaily,
    },
    app: {
      opens: appDaily.reduce((sum, row) => sum + row.opens, 0),
      daily: appDaily,
      routes: routeRows,
    },
    sites: {
      created: Number(rangeSites?.created ?? 0),
      creators: Number(rangeSites?.creators ?? 0),
      daily: dailySites,
      bySource: rows(sourcesResult).map((row) => ({ source: String(row.source), created: Number(row.created) })),
      allTime: {
        created: Number(allTimeSites?.created ?? 0),
        creators: Number(allTimeSites?.creators ?? 0),
      },
    },
  };
}
