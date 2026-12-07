CREATE TABLE IF NOT EXISTS voyage_extra_arrivals (
  source TEXT PRIMARY KEY CHECK(source IN ('instagram', 'x')),
  total INTEGER NOT NULL DEFAULT 0 CHECK(total >= 0)
);
