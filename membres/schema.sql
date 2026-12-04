CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY, provider TEXT NOT NULL, subject TEXT NOT NULL,
  email TEXT NOT NULL, secret TEXT, pseudo TEXT NOT NULL, birth TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '', gender TEXT NOT NULL DEFAULT '', avatar TEXT NOT NULL, created INTEGER NOT NULL,
  UNIQUE(provider,subject)
);
CREATE TABLE IF NOT EXISTS member_sessions (token TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id), expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_expiry ON member_sessions(expires);
CREATE TABLE IF NOT EXISTS member_activity (member TEXT NOT NULL REFERENCES members(id), kind TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY(member,kind,item));
CREATE TABLE IF NOT EXISTS member_limits (key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS member_oauth (state TEXT PRIMARY KEY, provider TEXT NOT NULL, verifier TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS member_checkout (ref TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id), created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS member_subscriptions (id TEXT PRIMARY KEY, member TEXT, paid_until INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT '', changed INTEGER NOT NULL DEFAULT 0, ending INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS subscription_owner ON member_subscriptions(member);
CREATE TABLE IF NOT EXISTS member_admin_settings (key TEXT PRIMARY KEY,value TEXT NOT NULL);

-- Inclusions idempotentes pour les bases neuves (production : migrations séparées).
CREATE TABLE IF NOT EXISTS member_companion_gifts (
  token_hash TEXT PRIMARY KEY NOT NULL CHECK(length(token_hash)=64),
  recipient_email TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  claimed_member TEXT REFERENCES members(id) ON DELETE CASCADE,
  claimed_at INTEGER,
  revoked_at INTEGER,
  CHECK(expires_at > created_at),
  CHECK((claimed_member IS NULL) = (claimed_at IS NULL))
);
CREATE INDEX IF NOT EXISTS member_companion_gifts_claimed ON member_companion_gifts(claimed_member) WHERE revoked_at IS NULL;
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
