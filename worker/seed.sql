-- Remote POS — seed data (matches the sample products.json)
-- Run AFTER schema.sql:  wrangler d1 execute remote-pos --file=./seed.sql

INSERT OR REPLACE INTO platform (id, name, currency, application_fee_percent, base_domain, collect_shipping)
-- application_fee_percent = the PLATFORM's cut (2.1%). The vendor's all-in fee is
-- this 2.1% plus Stripe's own 2.9% + $0.30 (billed to the connected account),
-- which totals 5% + $0.30. Do NOT set this to 5 — that would charge 5% on top of Stripe.
VALUES (1, 'Remote POS', 'USD', 2.1, '', 0);

INSERT OR REPLACE INTO tenants (id, name, tagline, accent, stripe_account_id) VALUES
  ('bluegecko', 'Blue Gecko Goods', 'Handmade at the market', '#2e7d5b', 'acct_REPLACE_WITH_CONNECTED_ACCOUNT'),
  ('sunrise-bakes', 'Sunrise Bakes', 'Fresh this morning', '#b5541e', 'acct_REPLACE_WITH_CONNECTED_ACCOUNT');

INSERT OR REPLACE INTO products (tenant_id, id, name, price, unit, image, description, sold_out, position) VALUES
  ('bluegecko','honey-raw-12oz','Raw Wildflower Honey',12.00,'12 oz jar','https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800&q=80','Unfiltered raw honey from our own hives. Rich, floral, never heated.',0,0),
  ('bluegecko','candle-soy-lavender','Lavender Soy Candle',18.00,'8 oz tin','https://images.unsplash.com/photo-1602874801007-bd458bb1b8b6?w=800&q=80','Hand-poured soy candle with real lavender oil. ~40 hour burn.',0,1),
  ('sunrise-bakes','sourdough-loaf','Country Sourdough',8.00,'700g loaf','https://images.unsplash.com/photo-1585478259715-876acc5be8eb?w=800&q=80','48-hour cold-fermented sourdough. Crackly crust, open crumb.',0,0),
  ('sunrise-bakes','cinnamon-roll','Brown Butter Cinnamon Roll',5.50,'each','https://images.unsplash.com/photo-1509365465985-25d11c17e812?w=800&q=80','Gooey center, brown-butter glaze. Baked at 5am.',0,1);
