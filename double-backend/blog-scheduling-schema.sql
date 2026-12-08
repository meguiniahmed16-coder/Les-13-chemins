-- Apply once to the database bound as DB in ahmed-marie-double, before publishing code.
-- Null preserves each existing post's public date; no historical rows are rewritten.
ALTER TABLE posts ADD COLUMN display_date TEXT;
ALTER TABLE post_revisions ADD COLUMN display_date TEXT;
ALTER TABLE post_revisions ADD COLUMN publication_at TEXT;
