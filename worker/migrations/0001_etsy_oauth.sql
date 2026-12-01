PRAGMA foreign_keys = ON;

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
