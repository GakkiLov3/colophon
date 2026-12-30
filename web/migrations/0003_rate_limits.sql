-- Cross-isolate API rate limit buckets. `bucket` is a keyed HMAC-SHA-256 digest
-- of endpoint + client identifier; no raw IP, User-Agent, token, or content is stored.
CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  bucket TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_window_start ON rate_limit_buckets(window_start);
