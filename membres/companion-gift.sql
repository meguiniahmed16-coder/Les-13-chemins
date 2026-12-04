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
