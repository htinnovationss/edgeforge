-- Better Auth 1.6.26 core schema plus EdgeForge Works vendor ownership.
-- Social identity and business contact data are intentionally separate.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS user (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  emailVerified INTEGER NOT NULL DEFAULT 0,
  image         TEXT,
  createdAt     INTEGER NOT NULL,
  updatedAt     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS session (
  id        TEXT PRIMARY KEY,
  expiresAt INTEGER NOT NULL,
  token     TEXT NOT NULL UNIQUE,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL,
  ipAddress TEXT,
  userAgent TEXT,
  userId    TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_session_user ON session(userId);

CREATE TABLE IF NOT EXISTS account (
  id                    TEXT PRIMARY KEY,
  accountId             TEXT NOT NULL,
  providerId            TEXT NOT NULL,
  userId                TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  accessToken           TEXT,
  refreshToken          TEXT,
  idToken               TEXT,
  accessTokenExpiresAt  INTEGER,
  refreshTokenExpiresAt INTEGER,
  scope                 TEXT,
  password              TEXT,
  createdAt             INTEGER NOT NULL,
  updatedAt             INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_account_user ON account(userId);
CREATE UNIQUE INDEX IF NOT EXISTS idx_account_provider
  ON account(providerId, accountId);

CREATE TABLE IF NOT EXISTS verification (
  id         TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  value      TEXT NOT NULL,
  expiresAt  INTEGER NOT NULL,
  createdAt  INTEGER NOT NULL,
  updatedAt  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_verification_identifier
  ON verification(identifier);

CREATE TABLE IF NOT EXISTS signup_drafts (
  token_hash            TEXT PRIMARY KEY,
  shop_name             TEXT NOT NULL,
  contact_name          TEXT NOT NULL,
  business_email        TEXT NOT NULL,
  phone                 TEXT,
  accent                TEXT NOT NULL DEFAULT '#16735b',
  etsy_enabled          INTEGER NOT NULL DEFAULT 0,
  tos_version           TEXT NOT NULL,
  tos_accepted_at       TEXT NOT NULL,
  created_at            TEXT NOT NULL,
  expires_at            TEXT NOT NULL,
  consumed_at           TEXT,
  provisioned_user_id   TEXT,
  provisioned_tenant_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_signup_drafts_expiry
  ON signup_drafts(expires_at);

CREATE TABLE IF NOT EXISTS tenant_memberships (
  user_id    TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  tenant_id  TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'staff')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, tenant_id)
);
CREATE INDEX IF NOT EXISTS idx_tenant_memberships_tenant
  ON tenant_memberships(tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_tenant_owner
  ON tenant_memberships(tenant_id) WHERE role='owner';

CREATE TABLE IF NOT EXISTS vendor_profiles (
  user_id      TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
  contact_name TEXT NOT NULL,
  phone        TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
