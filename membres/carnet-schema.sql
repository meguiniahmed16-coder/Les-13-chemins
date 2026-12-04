PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS carnet_profiles (
  member_id TEXT PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
  avatar INTEGER NOT NULL CHECK (avatar BETWEEN 0 AND 5),
  display_name TEXT NOT NULL DEFAULT '',
  theme TEXT NOT NULL DEFAULT 'papier' CHECK (theme IN ('papier','foret','mer','crepuscule')),
  bio TEXT NOT NULL DEFAULT '',
  updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS carnet_feedback (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  game TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL CHECK (kind IN ('idee','bug','impression')),
  body TEXT NOT NULL,
  created INTEGER NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS carnet_feedback_by_member ON carnet_feedback(member_id,created DESC);
CREATE INDEX IF NOT EXISTS carnet_feedback_admin ON carnet_feedback(created DESC);
CREATE TABLE IF NOT EXISTS carnet_posts (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('draft','pending','returned','accepted')),
  review_note TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS carnet_posts_by_member ON carnet_posts(member_id,updated DESC);
CREATE INDEX IF NOT EXISTS carnet_posts_for_review ON carnet_posts(status,updated DESC);
