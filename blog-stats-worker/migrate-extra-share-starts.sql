CREATE TABLE IF NOT EXISTS voyage_extra_share_starts (
  source TEXT PRIMARY KEY CHECK(source = 'x'),
  total INTEGER NOT NULL DEFAULT 0 CHECK(total >= 0)
);
