-- Identifier-free lifetime site creation totals. This table intentionally has
-- no visitor or creator hash and survives the 365-day cleanup of daily rows.
CREATE TABLE site_created_totals (
  source TEXT NOT NULL CHECK (source IN ('app', 'mcp')),
  sites INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (source)
);

-- Backfill existing lifetime totals before any daily rows are pruned.
INSERT INTO site_created_totals (source, sites, updated_at)
SELECT source, COALESCE(SUM(sites), 0), COALESCE(MAX(last_seen), '')
FROM site_created_daily
GROUP BY source;
