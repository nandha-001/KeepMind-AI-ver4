CREATE TABLE IF NOT EXISTS km_users (
  user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS km_orgs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS km_invites (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES km_orgs(id),
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('manager','employee')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS km_members (
  user_id TEXT PRIMARY KEY REFERENCES km_users(user_id),
  org_id TEXT NOT NULL REFERENCES km_orgs(id),
  role TEXT NOT NULL CHECK(role IN ('admin','manager','employee')),
  invite_id TEXT UNIQUE REFERENCES km_invites(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS km_members_org ON km_members(org_id);
CREATE TABLE IF NOT EXISTS km_docs (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES km_orgs(id),
  title TEXT NOT NULL,
  owner TEXT NOT NULL,
  type TEXT NOT NULL,
  text TEXT NOT NULL,
  verify TEXT NOT NULL,
  created_by TEXT NOT NULL,
  updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS km_docs_org ON km_docs(org_id);
CREATE TABLE IF NOT EXISTS km_searches (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES km_orgs(id),
  actor_id TEXT NOT NULL,
  query TEXT NOT NULL,
  accepted INTEGER NOT NULL,
  result_json TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS km_searches_actor ON km_searches(org_id,actor_id,created);
CREATE TABLE IF NOT EXISTS km_reviews (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES km_orgs(id),
  search_id TEXT NOT NULL UNIQUE REFERENCES km_searches(id),
  actor_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('Pending','Reviewed','Needs follow-up')),
  comment TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT,
  reviewed_at TEXT,
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS km_reviews_org ON km_reviews(org_id,created);
CREATE TABLE IF NOT EXISTS km_cases (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES km_orgs(id),
  query TEXT NOT NULL,
  expected TEXT,
  created_by TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS km_cases_org ON km_cases(org_id);
CREATE TABLE IF NOT EXISTS km_audit (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES km_orgs(id),
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS km_audit_org ON km_audit(org_id,created);
CREATE TABLE IF NOT EXISTS km_invite_redemptions (
  invite_id TEXT PRIMARY KEY REFERENCES km_invites(id),
  user_id TEXT NOT NULL,
  redeemed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
