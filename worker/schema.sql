-- Remote POS — D1 schema
-- Run: wrangler d1 execute remote-pos --file=./schema.sql

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS platform (
  id                      INTEGER PRIMARY KEY CHECK (id = 1),
  name                    TEXT,
  currency                TEXT DEFAULT 'USD',
  application_fee_percent REAL DEFAULT 2.1,  -- platform's cut; Stripe's 2.9%+$0.30 is separate
  base_domain             TEXT DEFAULT '',
  collect_shipping        INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tenants (
  id                TEXT PRIMARY KEY,          -- also the subdomain label
  name              TEXT NOT NULL,
  tagline           TEXT,
  accent            TEXT,
  stripe_account_id TEXT,                      -- acct_… (Connect connected account)
  contact_email     TEXT,
  etsy_enabled      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id              TEXT NOT NULL,
  tenant_id       TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  price           REAL NOT NULL DEFAULT 0,
  unit            TEXT,
  image           TEXT,
  description     TEXT,
  sold_out        INTEGER DEFAULT 0,
  etsy_listing_id INTEGER,
  position        INTEGER DEFAULT 0,
  PRIMARY KEY (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS idx_products_tenant ON products(tenant_id);

-- Frictionless PII captured from paid checkouts (wallet auto-fill)
CREATE TABLE IF NOT EXISTS customers (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  captured_at       TEXT,
  vendor_account    TEXT,
  tenant_id         TEXT,
  session_id        TEXT UNIQUE,
  amount_total      REAL,
  currency          TEXT,
  name              TEXT,
  email             TEXT,
  phone             TEXT,
  address_json      TEXT,
  marketing_consent INTEGER DEFAULT 0,
  stripe_customer   TEXT
);
CREATE INDEX IF NOT EXISTS idx_customers_tenant ON customers(tenant_id);

CREATE TABLE IF NOT EXISTS cash_sales (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ts         TEXT,
  tenant_id  TEXT,
  product_id TEXT,
  name       TEXT,
  amount     REAL,
  qty        INTEGER DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_cash_tenant ON cash_sales(tenant_id);

-- Per-vendor console credential. Each tenant gets its own console token
-- (stored only as a SHA-256 hash) that unlocks a console scoped to that tenant
-- alone. The platform ADMIN_TOKEN remains the master key across all tenants.
CREATE TABLE IF NOT EXISTS vendor_consoles (
  tenant_id  TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  created_at TEXT,
  last_seen  TEXT
);
CREATE INDEX IF NOT EXISTS idx_vendor_consoles_hash ON vendor_consoles(token_hash);

-- Better Auth social identity and server-side sessions. The identity email in
-- `user` is distinct from the business contact email stored on `tenants`.
CREATE TABLE IF NOT EXISTS user (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
  emailVerified INTEGER NOT NULL DEFAULT 0, image TEXT,
  createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS session (
  id TEXT PRIMARY KEY, expiresAt INTEGER NOT NULL, token TEXT NOT NULL UNIQUE,
  createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL,
  ipAddress TEXT, userAgent TEXT,
  userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_session_user ON session(userId);
CREATE TABLE IF NOT EXISTS account (
  id TEXT PRIMARY KEY, accountId TEXT NOT NULL, providerId TEXT NOT NULL,
  userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  accessToken TEXT, refreshToken TEXT, idToken TEXT,
  accessTokenExpiresAt INTEGER, refreshTokenExpiresAt INTEGER,
  scope TEXT, password TEXT, createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_account_user ON account(userId);
CREATE UNIQUE INDEX IF NOT EXISTS idx_account_provider ON account(providerId, accountId);
CREATE TABLE IF NOT EXISTS verification (
  id TEXT PRIMARY KEY, identifier TEXT NOT NULL, value TEXT NOT NULL,
  expiresAt INTEGER NOT NULL, createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_verification_identifier ON verification(identifier);

CREATE TABLE IF NOT EXISTS signup_drafts (
  token_hash TEXT PRIMARY KEY, shop_name TEXT NOT NULL, contact_name TEXT NOT NULL,
  business_email TEXT NOT NULL, phone TEXT,
  accent TEXT NOT NULL DEFAULT '#16735b', etsy_enabled INTEGER NOT NULL DEFAULT 0,
  tos_version TEXT NOT NULL, tos_accepted_at TEXT NOT NULL,
  created_at TEXT NOT NULL, expires_at TEXT NOT NULL, consumed_at TEXT,
  provisioned_user_id TEXT, provisioned_tenant_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_signup_drafts_expiry ON signup_drafts(expires_at);
CREATE TABLE IF NOT EXISTS tenant_memberships (
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner','admin','staff')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, tenant_id)
);
CREATE INDEX IF NOT EXISTS idx_tenant_memberships_tenant ON tenant_memberships(tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_tenant_owner
  ON tenant_memberships(tenant_id) WHERE role='owner';
CREATE TABLE IF NOT EXISTS vendor_profiles (
  user_id TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
  contact_name TEXT NOT NULL, phone TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

-- Etsy OAuth credentials are encrypted by the Worker with AES-256-GCM before
-- being written to D1. The encryption key is a Worker secret and is never
-- stored in this database.
CREATE TABLE IF NOT EXISTS etsy_connections (
  tenant_id             TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  etsy_user_id          INTEGER,
  shop_id               INTEGER,
  shop_name             TEXT,
  shop_json             TEXT,
  access_token_cipher   TEXT NOT NULL,
  refresh_token_cipher  TEXT NOT NULL,
  expires_at            TEXT NOT NULL,
  scopes                TEXT,
  connected_at          TEXT,
  updated_at            TEXT,
  last_sync_at          TEXT,
  last_sync_error       TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_etsy_connections_shop
  ON etsy_connections(shop_id) WHERE shop_id IS NOT NULL;

-- One-time, ten-minute PKCE state. The state itself is never stored and the
-- verifier is encrypted at rest.
CREATE TABLE IF NOT EXISTS etsy_oauth_states (
  state_hash       TEXT PRIMARY KEY,
  tenant_id        TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  verifier_cipher  TEXT NOT NULL,
  redirect_uri     TEXT NOT NULL,
  return_uri       TEXT NOT NULL,
  created_at       TEXT NOT NULL,
  expires_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_etsy_oauth_expiry ON etsy_oauth_states(expires_at);

-- Preserve Etsy's rich listing payload (including embedded images, inventory,
-- variations, personalization, videos and translations) alongside the small
-- normalized product projection used by the POS catalog.
CREATE TABLE IF NOT EXISTS etsy_listing_data (
  tenant_id      TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  listing_id     INTEGER NOT NULL,
  product_id     TEXT,
  state          TEXT,
  listing_json   TEXT NOT NULL,
  inventory_json TEXT,
  images_json    TEXT,
  synced_at      TEXT,
  PRIMARY KEY (tenant_id, listing_id)
);
CREATE INDEX IF NOT EXISTS idx_etsy_listing_product
  ON etsy_listing_data(tenant_id, product_id);

-- Recorded Terms of Service acceptances (proof of agreement before use).
CREATE TABLE IF NOT EXISTS tos_acceptances (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  accepted_at  TEXT,
  tos_version  TEXT,
  tenant_id    TEXT,
  device_id    TEXT,
  device_label TEXT
);
CREATE INDEX IF NOT EXISTS idx_tos_device ON tos_acceptances(device_id);
