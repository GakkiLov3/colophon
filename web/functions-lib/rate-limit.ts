/**
 * Cross-isolate API rate limiting backed by D1, with a per-isolate fallback.
 *
 * Buckets are keyed by HMAC-SHA-256(secret, "rate_limit|endpoint|clientKey");
 * raw IPs, User-Agents, tokens and request bodies never reach D1 or logs.
 * When D1 is not bound or errors, the limiter degrades to the in-memory
 * per-isolate limiter so API requests keep working instead of failing with 5xx.
 */

import {
  createRateLimiter,
  hmacHex,
  type D1DatabaseLike,
  type RateLimiter,
  type StatsEnv,
} from "./stats.ts";

export const RATE_LIMIT_WINDOW_MS = 60_000;
export const RATE_LIMIT_PRUNE_LIMIT = 50;
export const RATE_LIMIT_PRUNE_MAX_LIMIT = 500;
// Deterministic salt for local/test environments without STATS_HASH_SECRET.
// Production must set a high-entropy STATS_HASH_SECRET (see docs/platform-stats.md).
export const RATE_LIMIT_DEV_FALLBACK_SECRET = "colophon-rate-limit-dev-fallback";
// Roughly 1/32 of window-resetting buckets trigger a bounded lazy cleanup.
const RATE_LIMIT_PRUNE_SAMPLE = 32;

export const RATE_LIMIT_UPSERT_SQL = `INSERT INTO rate_limit_buckets (bucket, window_start, count)
VALUES (?, ?, 1)
ON CONFLICT(bucket)
DO UPDATE SET
  count = CASE
    WHEN rate_limit_buckets.window_start = excluded.window_start
      THEN rate_limit_buckets.count + 1
    ELSE 1
  END,
  window_start = excluded.window_start
RETURNING count, window_start`;

export const PRUNE_RATE_LIMIT_BUCKETS_SQL = `DELETE FROM rate_limit_buckets
WHERE bucket IN (
  SELECT bucket FROM rate_limit_buckets
  WHERE window_start < ?
  ORDER BY window_start ASC
  LIMIT ?
)`;

export interface SharedRateLimitOptions {
  endpoint: string;
  clientKey: string;
  max: number;
  windowMs?: number;
  /** Injectable clock for deterministic tests. */
  now?: number;
}

export interface RateLimitDecision {
  retryAfter: number | null;
}

interface RateLimitRow {
  count?: unknown;
  window_start?: unknown;
}

const fallbackLimiters = new Map<string, RateLimiter>();

function checkFallback(
  options: SharedRateLimitOptions,
  windowMs: number,
  now: number,
): number | null {
  const limiterKey = `${options.endpoint}|${options.max}|${windowMs}`;
  let limiter = fallbackLimiters.get(limiterKey);
  if (!limiter) {
    limiter = createRateLimiter({ windowMs, max: options.max });
    fallbackLimiters.set(limiterKey, limiter);
  }
  return limiter.check(options.clientKey, now);
}

/** Bucket key: keyed HMAC over endpoint + client identifier, never the raw value. */
export async function rateLimitBucketKey(
  secret: string,
  endpoint: string,
  client: string,
): Promise<string> {
  return hmacHex(secret, `rate_limit|${endpoint}|${client}`);
}

/**
 * Deletes a bounded number of buckets whose window ended before `now - windowMs`.
 * Expired rows are only stale counters; callers may run this lazily and ignore errors.
 */
export async function pruneExpiredRateLimitBuckets(
  db: D1DatabaseLike,
  now: number = Date.now(),
  limit: number = RATE_LIMIT_PRUNE_LIMIT,
  windowMs: number = RATE_LIMIT_WINDOW_MS,
): Promise<number> {
  const cutoff = now - windowMs;
  const bounded = Math.min(Math.max(1, Math.floor(limit)), RATE_LIMIT_PRUNE_MAX_LIMIT);
  const result = await db.prepare(PRUNE_RATE_LIMIT_BUCKETS_SQL).bind(cutoff, bounded).run();
  return Number(result.meta?.changes ?? 0);
}

function shouldPruneRateLimitBucket(bucket: string): boolean {
  const sample = Number.parseInt(bucket.slice(-2), 16);
  return Number.isFinite(sample) && sample % RATE_LIMIT_PRUNE_SAMPLE === 0;
}

/**
 * Checks and increments the shared fixed-window counter for one endpoint/client.
 * Callers should run their per-isolate limiter first as the cheap fast path.
 * - D1 missing or failing -> isolate fallback limiter (never throws).
 * - `retryAfter` is seconds until the current fixed window ends when limited.
 */
export async function checkSharedRateLimit(
  env: Pick<StatsEnv, "STATS_DB" | "STATS_HASH_SECRET">,
  options: SharedRateLimitOptions,
): Promise<RateLimitDecision> {
  const windowMs = options.windowMs ?? RATE_LIMIT_WINDOW_MS;
  const now = options.now ?? Date.now();
  const db = env.STATS_DB;
  if (!db) {
    return { retryAfter: checkFallback(options, windowMs, now) };
  }
  try {
    const secret = env.STATS_HASH_SECRET || RATE_LIMIT_DEV_FALLBACK_SECRET;
    const bucket = await rateLimitBucketKey(secret, options.endpoint, options.clientKey);
    const windowStart = Math.floor(now / windowMs) * windowMs;
    const result = await db
      .prepare(RATE_LIMIT_UPSERT_SQL)
      .bind(bucket, windowStart)
      .all<RateLimitRow>();
    const row = result.results?.[0];
    if (!row) throw new Error("rate_limit_missing_row");
    const count = Number(row.count);
    const rowWindowStart = Number(row.window_start);
    if (!Number.isFinite(count) || !Number.isFinite(rowWindowStart)) {
      throw new Error("rate_limit_invalid_row");
    }
    if (count > options.max) {
      return {
        retryAfter: Math.max(1, Math.ceil((rowWindowStart + windowMs - now) / 1000)),
      };
    }
    if (count === 1 && shouldPruneRateLimitBucket(bucket)) {
      try {
        await pruneExpiredRateLimitBuckets(db, now, RATE_LIMIT_PRUNE_LIMIT, windowMs);
      } catch {
        // Best-effort cleanup must never change the rate limit decision.
      }
    }
    return { retryAfter: null };
  } catch {
    return { retryAfter: checkFallback(options, windowMs, now) };
  }
}
