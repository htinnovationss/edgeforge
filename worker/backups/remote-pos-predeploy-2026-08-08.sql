PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE platform (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT,
  currency TEXT DEFAULT 'USD',
  application_fee_percent REAL DEFAULT 2.1,
  base_domain TEXT DEFAULT '',
  collect_shipping INTEGER DEFAULT 0
);
INSERT INTO "platform" ("id","name","currency","application_fee_percent","base_domain","collect_shipping") VALUES(1,'Remote POS','USD',2.1,'',0);
CREATE TABLE tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tagline TEXT,
  accent TEXT,
  stripe_account_id TEXT
);
INSERT INTO "tenants" ("id","name","tagline","accent","stripe_account_id") VALUES('bluegecko','Blue Gecko Goods','Handmade at the market','#2e7d5b','acct_REPLACE_WITH_CONNECTED_ACCOUNT');
INSERT INTO "tenants" ("id","name","tagline","accent","stripe_account_id") VALUES('sunrise-bakes','Sunrise Bakes','Fresh this morning','#b5541e','acct_REPLACE_WITH_CONNECTED_ACCOUNT');
CREATE TABLE products (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price REAL NOT NULL DEFAULT 0,
  unit TEXT,
  image TEXT,
  description TEXT,
  sold_out INTEGER DEFAULT 0,
  etsy_listing_id INTEGER,
  position INTEGER DEFAULT 0,
  PRIMARY KEY (tenant_id, id)
);
INSERT INTO "products" ("id","tenant_id","name","price","unit","image","description","sold_out","etsy_listing_id","position") VALUES('honey-raw-12oz','bluegecko','Raw Wildflower Honey',12,'12 oz jar','https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800&q=80','Unfiltered raw honey from our own hives. Rich, floral, never heated.',0,NULL,0);
INSERT INTO "products" ("id","tenant_id","name","price","unit","image","description","sold_out","etsy_listing_id","position") VALUES('candle-soy-lavender','bluegecko','Lavender Soy Candle',18,'8 oz tin','https://images.unsplash.com/photo-1602874801007-bd458bb1b8b6?w=800&q=80','Hand-poured soy candle with real lavender oil. ~40 hour burn.',0,NULL,1);
INSERT INTO "products" ("id","tenant_id","name","price","unit","image","description","sold_out","etsy_listing_id","position") VALUES('sourdough-loaf','sunrise-bakes','Country Sourdough',8,'700g loaf','https://images.unsplash.com/photo-1585478259715-876acc5be8eb?w=800&q=80','48-hour cold-fermented sourdough. Crackly crust, open crumb.',0,NULL,0);
INSERT INTO "products" ("id","tenant_id","name","price","unit","image","description","sold_out","etsy_listing_id","position") VALUES('cinnamon-roll','sunrise-bakes','Brown Butter Cinnamon Roll',5.5,'each','https://images.unsplash.com/photo-1509365465985-25d11c17e812?w=800&q=80','Gooey center, brown-butter glaze. Baked at 5am.',0,NULL,1);
CREATE TABLE customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  captured_at TEXT,
  vendor_account TEXT,
  tenant_id TEXT,
  session_id TEXT UNIQUE,
  amount_total REAL,
  currency TEXT,
  name TEXT,
  email TEXT,
  phone TEXT,
  address_json TEXT,
  marketing_consent INTEGER DEFAULT 0,
  stripe_customer TEXT
);
CREATE TABLE cash_sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT,
  tenant_id TEXT,
  product_id TEXT,
  name TEXT,
  amount REAL,
  qty INTEGER DEFAULT 1
);
CREATE TABLE pos_devices (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  tenant_id TEXT,
  label TEXT,
  active INTEGER DEFAULT 1,
  created_at TEXT,
  last_seen TEXT
);
CREATE TABLE vendor_consoles (
  tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  created_at TEXT,
  last_seen TEXT
);
CREATE TABLE tos_acceptances (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  accepted_at TEXT,
  tos_version TEXT,
  tenant_id TEXT,
  device_id TEXT,
  device_label TEXT
);
DELETE FROM sqlite_sequence;
CREATE INDEX idx_products_tenant ON products(tenant_id);
CREATE INDEX idx_customers_tenant ON customers(tenant_id);
CREATE INDEX idx_cash_tenant ON cash_sales(tenant_id);
CREATE INDEX idx_pos_devices_token ON pos_devices(token_hash);
CREATE INDEX idx_vendor_consoles_hash ON vendor_consoles(token_hash);
CREATE INDEX idx_tos_device ON tos_acceptances(device_id);
