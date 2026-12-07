CREATE TABLE IF NOT EXISTS voyage_aggregate (
  kind TEXT NOT NULL CHECK(kind IN ('view', 'share_start', 'copy')),
  source TEXT NOT NULL CHECK(source IN ('direct', 'facebook', 'linkedin', 'whatsapp', 'copy')),
  total INTEGER NOT NULL DEFAULT 0 CHECK(total >= 0),
  PRIMARY KEY (kind, source)
);
CREATE TABLE IF NOT EXISTS voyage_stats_config (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  since TEXT NOT NULL
);
INSERT OR IGNORE INTO voyage_stats_config(id, since) VALUES (1, strftime('%Y-%m-%dT%H:%M:%fZ','now'));
CREATE TABLE IF NOT EXISTS voyage_extra_arrivals (
  source TEXT PRIMARY KEY CHECK(source IN ('instagram', 'x')),
  total INTEGER NOT NULL DEFAULT 0 CHECK(total >= 0)
);
CREATE TABLE IF NOT EXISTS voyage_extra_share_starts (
  source TEXT PRIMARY KEY CHECK(source = 'x'),
  total INTEGER NOT NULL DEFAULT 0 CHECK(total >= 0)
);
