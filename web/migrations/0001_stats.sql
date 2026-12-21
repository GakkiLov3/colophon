-- Colophon platform statistics: daily aggregate rows only, no raw IP/UA/token/content.
CREATE TABLE IF NOT EXISTS visit_daily (
  day TEXT NOT NULL,
  event TEXT NOT NULL CHECK (event IN ('landing_view', 'app_open', 'app_route')),
  route TEXT NOT NULL DEFAULT '',
  visitor TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 1,
  last_seen TEXT NOT NULL,
  PRIMARY KEY (day, event, route, visitor)
);

CREATE INDEX IF NOT EXISTS idx_visit_daily_day ON visit_daily(day);

CREATE TABLE IF NOT EXISTS site_created_daily (
  day TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('app', 'mcp')),
  creator TEXT NOT NULL,
  sites INTEGER NOT NULL DEFAULT 1,
  first_seen TEXT NOT NULL,
  last_seen TEXT NOT NULL,
  PRIMARY KEY (day, source, creator)
);

CREATE INDEX IF NOT EXISTS idx_site_created_day ON site_created_daily(day);
