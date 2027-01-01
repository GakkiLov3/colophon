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
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1AllResult<T>[]>;
}

export interface StatsEnv {
  STATS_DB?: D1DatabaseLike;
  STATS_HASH_SECRET?: string;
  STATS_ADMIN_SESSION_SECRET?: string;
  STATS_ADMIN_TOKEN?: string;
  STATS_ADMIN_GITHUB_ID?: string;
  GOATCOUNTER_API_TOKEN?: string;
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

export const STATS_USER_AGENT = "colophon-stats/1.0.0";
export const STATS_RETENTION_DAYS = 365;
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
        "User-Agent": STATS_USER_AGENT,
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

export const SITE_CREATED_TOTAL_UPSERT_SQL = `INSERT INTO site_created_totals (source, sites, updated_at)
VALUES (?, COALESCE((SELECT SUM(sites) FROM site_created_daily WHERE source = ?), 0), ?)
ON CONFLICT(source)
DO UPDATE SET
  sites = MAX(
    site_created_totals.sites + 1,
    (SELECT COALESCE(SUM(sites), 0) FROM site_created_daily WHERE source = excluded.source)
  ),
  updated_at = excluded.updated_at`;

// Reconcile before pruning so rows written during a migration/deploy window
// are folded into the lifetime total before their daily rows are deleted.
export const RECONCILE_SITE_CREATED_TOTALS_SQL = `INSERT INTO site_created_totals (source, sites, updated_at)
SELECT source, COALESCE(SUM(sites), 0), COALESCE(MAX(last_seen), '')
FROM site_created_daily
WHERE true
GROUP BY source
ON CONFLICT(source)
DO UPDATE SET
  sites = MAX(site_created_totals.sites, excluded.sites),
  updated_at = MAX(site_created_totals.updated_at, excluded.updated_at)`;

export const PRUNE_VISITS_SQL = "DELETE FROM visit_daily WHERE day < ?";
export const PRUNE_SITE_CREATED_SQL = "DELETE FROM site_created_daily WHERE day < ?";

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
  const stamp = now.toISOString();
  await env.STATS_DB.batch([
    env.STATS_DB.prepare(SITE_CREATED_UPSERT_SQL).bind(day, source, creator, stamp, stamp),
    env.STATS_DB.prepare(SITE_CREATED_TOTAL_UPSERT_SQL).bind(source, source, stamp),
  ]);
}

/** Keeps visit rows bounded on high-frequency event requests without reconciling on every hit. */
export async function pruneExpiredVisits(db: D1DatabaseLike, now: Date = new Date()): Promise<{ cutoff: string }> {
  const cutoff = utcDayStart(STATS_RETENTION_DAYS, now);
  await db.prepare(PRUNE_VISITS_SQL).bind(cutoff).run();
  return { cutoff };
}

/**
 * Deletes daily rows older than the 365-day retention window. Lifetime site
 * creation totals live in identifier-free `site_created_totals`, so pruning
 * never changes the cumulative created count. Calls are idempotent.
 */
export async function pruneExpiredStats(db: D1DatabaseLike, now: Date = new Date()): Promise<{ cutoff: string }> {
  const cutoff = utcDayStart(STATS_RETENTION_DAYS, now);
  await db.batch([
    db.prepare(RECONCILE_SITE_CREATED_TOTALS_SQL),
    db.prepare(PRUNE_VISITS_SQL).bind(cutoff),
    db.prepare(PRUNE_SITE_CREATED_SQL).bind(cutoff),
  ]);
  return { cutoff };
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

export interface CreatedTotalRow {
  created: number;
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
    retainedCreators: number;
    daily: { day: string; created: number; creators: number }[];
    bySource: { source: string; created: number }[];
    allTime: { created: number };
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
  COALESCE(SUM(sites), 0) AS created
FROM site_created_totals`;

const RETAINED_CREATORS_SQL = `SELECT
  COUNT(DISTINCT creator) AS creators
FROM site_created_daily
WHERE day >= ?`;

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
  const retainedStartDay = utcDayStart(STATS_RETENTION_DAYS, now);
  const [visitsResult, routesResult, dailySitesResult, rangeSitesResult, allTimeSitesResult, retainedCreatorsResult, sourcesResult] =
    await Promise.all([
      db.prepare(DAILY_VISITS_SQL).bind(startDay).all<DailyVisitRow>(),
      db.prepare(ROUTE_SQL).bind(startDay).all<RouteRow>(),
      db.prepare(DAILY_SITES_SQL).bind(startDay).all<DailySiteRow>(),
      db.prepare(RANGE_SITES_SQL).bind(startDay).all<TotalsRow>(),
      db.prepare(ALL_TIME_SITES_SQL).all<CreatedTotalRow>(),
      db.prepare(RETAINED_CREATORS_SQL).bind(retainedStartDay).all<{ creators: number }>(),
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
  const retainedCreators = rows(retainedCreatorsResult)[0];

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
      retainedCreators: Number(retainedCreators?.creators ?? 0),
      daily: dailySites,
      bySource: rows(sourcesResult).map((row) => ({ source: String(row.source), created: Number(row.created) })),
      allTime: {
        created: Number(allTimeSites?.created ?? 0),
      },
    },
  };
}

export const GOATCOUNTER_SITE_CODE = "colophonapp";
export const GOATCOUNTER_DASHBOARD_URL = `https://${GOATCOUNTER_SITE_CODE}.goatcounter.com`;
const GOATCOUNTER_API_BASE = `${GOATCOUNTER_DASHBOARD_URL}/api/v0`;
const GOATCOUNTER_LIMIT = 10;
const GOATCOUNTER_TIMEOUT_MS = 5_000;
const GOATCOUNTER_MIN_INTERVAL_MS = 300;

export interface GoatCounterEntry {
  name: string;
  count: number;
}

export interface GoatCounterPage {
  path: string;
  title: string;
  count: number;
}

export interface GoatCounterDaily {
  day: string;
  count: number;
}

export interface GoatCounterPanel {
  configured: boolean;
  available: boolean;
  code: string;
  dashboardUrl: string;
  total: number | null;
  daily: GoatCounterDaily[];
  pages: GoatCounterPage[];
  refs: GoatCounterEntry[];
  browsers: GoatCounterEntry[];
  systems: GoatCounterEntry[];
  locations: GoatCounterEntry[];
  languages: GoatCounterEntry[];
  reason?: "not_configured" | "unavailable";
}

function nonNegativeCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
}

export function parseGoatCounterTotal(
  payload: unknown,
  startDay?: string,
  endDay?: string,
): { total: number; daily: GoatCounterDaily[] } | null {
  if (!isRecord(payload)) return null;
  if (payload.total === undefined && !Array.isArray(payload.stats)) return null;
  const parsedTotal = payload.total === undefined ? null : nonNegativeCount(payload.total);
  if (payload.total !== undefined && parsedTotal === null) return null;
  const daily: GoatCounterDaily[] = [];
  const rawStats = Array.isArray(payload.stats) ? payload.stats : [];
  for (const row of rawStats) {
    if (!isRecord(row)) continue;
    const day = typeof row.day === "string" ? row.day : "";
    const count = nonNegativeCount(row.daily);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || count === null) continue;
    if (startDay && day < startDay) continue;
    if (endDay && day > endDay) continue;
    daily.push({ day, count });
  }
  daily.sort((a, b) => a.day.localeCompare(b.day));
  const total = parsedTotal ?? daily.reduce((sum, row) => sum + row.count, 0);
  return { total, daily };
}

export function parseGoatCounterStats(payload: unknown): GoatCounterEntry[] {
  if (!isRecord(payload) || !Array.isArray(payload.stats)) return [];
  const entries: GoatCounterEntry[] = [];
  for (const row of payload.stats) {
    if (!isRecord(row)) continue;
    const name = typeof row.name === "string" ? row.name.trim() : "";
    const count = nonNegativeCount(row.count);
    if (name && count !== null) entries.push({ name, count });
  }
  return entries.slice(0, GOATCOUNTER_LIMIT);
}

export function parseGoatCounterHits(payload: unknown): GoatCounterPage[] {
  if (!isRecord(payload) || !Array.isArray(payload.hits)) return [];
  const entries: GoatCounterPage[] = [];
  for (const row of payload.hits) {
    if (!isRecord(row)) continue;
    const path = typeof row.path === "string" ? row.path.trim() : "";
    const title = typeof row.title === "string" ? row.title.trim() : "";
    const count = nonNegativeCount(row.count);
    if (path && count !== null) entries.push({ path, title, count });
  }
  return entries.slice(0, GOATCOUNTER_LIMIT);
}

async function requestGoatCounterJson(
  path: string,
  params: Record<string, string>,
  token: string,
  fetchImpl: typeof fetch,
  sleep: (ms: number) => Promise<void>,
  deadline: number,
): Promise<unknown> {
  const url = new URL(`${GOATCOUNTER_API_BASE}${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error("goatcounter_unavailable");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(GOATCOUNTER_TIMEOUT_MS, Math.max(1, remaining)));
    let retryWait = 0;
    try {
      const response = await fetchImpl(url.toString(), {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "User-Agent": STATS_USER_AGENT,
        },
        signal: controller.signal,
      });
      if (response.status === 429 && attempt === 0) {
        const retryAfter = Number(response.headers.get("retry-after") ?? "");
        const reset = Number(response.headers.get("x-rate-limit-reset") ?? "");
        const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1_000
          : Number.isFinite(reset) && reset > 0
            ? reset * 1_000
            : 1_000;
        retryWait = Math.min(Math.max(waitMs, 250), 2_000);
      } else if (!response.ok) {
        throw new Error("goatcounter_unavailable");
      } else {
        return await response.json();
      }
    } catch (error) {
      if (retryWait === 0) throw error;
    } finally {
      clearTimeout(timer);
    }
    if (Date.now() + retryWait >= deadline) throw new Error("goatcounter_unavailable");
    await sleep(retryWait);
  }
  throw new Error("goatcounter_unavailable");
}

/**
 * Reads the Colophon-owned GoatCounter site with a read-only token. Failures
 * degrade to `available:false` so the D1 report and admin dashboard keep
 * working when GoatCounter is slow, ratelimited, or unconfigured.
 */
export async function fetchGoatCounterPanel(
  token: string | undefined,
  days: number,
  now: Date = new Date(),
  options: {
    fetchImpl?: typeof fetch;
    sleep?: (ms: number) => Promise<void>;
    minIntervalMs?: number;
    totalTimeoutMs?: number;
  } = {},
): Promise<GoatCounterPanel> {
  const base = {
    code: GOATCOUNTER_SITE_CODE,
    dashboardUrl: GOATCOUNTER_DASHBOARD_URL,
  };
  const unavailable = (configured: boolean, reason: GoatCounterPanel["reason"]): GoatCounterPanel => ({
    ...base,
    configured,
    available: false,
    total: null,
    daily: [],
    pages: [],
    refs: [],
    browsers: [],
    systems: [],
    locations: [],
    languages: [],
    ...(reason ? { reason } : {}),
  });
  if (!token) return unavailable(false, "not_configured");
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const minIntervalMs = options.minIntervalMs ?? GOATCOUNTER_MIN_INTERVAL_MS;
  const deadline = Date.now() + (options.totalTimeoutMs ?? 8_000);
  const startDay = utcDayStart(days, now);
  const endDay = utcDay(now);
  const range = { start: `${startDay}T00:00:00Z`, end: `${endDay}T23:59:59Z` };
  const limited = { ...range, limit: String(GOATCOUNTER_LIMIT) };
  try {
    const calls: { path: string; params: Record<string, string> }[] = [
      { path: "/stats/total", params: range },
      { path: "/stats/hits", params: limited },
      { path: "/stats/toprefs", params: limited },
      { path: "/stats/browsers", params: limited },
      { path: "/stats/systems", params: limited },
      { path: "/stats/locations", params: limited },
      { path: "/stats/languages", params: limited },
    ];
    const first = calls[0]!;
    const totalPayload = await requestGoatCounterJson(first.path, first.params, token, fetchImpl, sleep, deadline);
    const total = parseGoatCounterTotal(totalPayload, startDay, endDay);
    if (!total) throw new Error("goatcounter_unavailable");
    const payloads: unknown[] = [totalPayload];
    for (let i = 1; i < calls.length; i += 1) {
      if (minIntervalMs > 0) {
        if (Date.now() + minIntervalMs >= deadline) throw new Error("goatcounter_unavailable");
        await sleep(minIntervalMs);
      }
      const call = calls[i]!;
      payloads.push(await requestGoatCounterJson(call.path, call.params, token, fetchImpl, sleep, deadline));
    }
    return {
      ...base,
      configured: true,
      available: true,
      total: total.total,
      daily: total.daily,
      pages: parseGoatCounterHits(payloads[1]),
      refs: parseGoatCounterStats(payloads[2]),
      browsers: parseGoatCounterStats(payloads[3]),
      systems: parseGoatCounterStats(payloads[4]),
      locations: parseGoatCounterStats(payloads[5]),
      languages: parseGoatCounterStats(payloads[6]),
    };
  } catch {
    return unavailable(true, "unavailable");
  }
}
