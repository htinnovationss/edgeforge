# remote-pos (Cloudflare Workers)

## Overview

A single Worker serves the static POS pages (from `./public`) **and** the
`/api/*` backend. Inventory, captured customers, and cash sales all live in a
D1 database. Per-vendor subdomains are resolved from the incoming `Host`
header, so one deployment backs every vendor. Product QR pages and the scoped
vendor console both build one-vendor carts and hand them to Stripe-hosted
Checkout. The discontinued native Tap-to-Pay branch is not part of the active
API contract.

## Prerequisites

- A Cloudflare account.
- `npm i -g wrangler`
- `wrangler login`

## Deploy

1. **Use the checked-in `./public` bundle.** It contains the marketing page,
   vendor setup, and the Etsy-gated Vendor Admin. Do not overwrite it from a
   stale copy. When changing a mirrored repo-root page, update both copies and
   verify they are byte-identical.

   Note: `products.json` is **not** copied. It is now served dynamically from
   D1 at `/products.json`.

2. **Create the D1 database:**

   ```sh
   wrangler d1 create remote-pos
   ```

   Paste the returned `database_id` into `wrangler.jsonc` (replace
   `REPLACE_WITH_D1_ID`).

3. **Load schema + seed:**

   ```sh
   npm run db:schema
   npm run db:seed
   ```

4. **Set secrets** (never committed to `wrangler.jsonc`):

   ```sh
   wrangler secret put STRIPE_SECRET_KEY
   wrangler secret put STRIPE_PUBLISHABLE_KEY
   wrangler secret put ADMIN_TOKEN
   wrangler secret put STRIPE_WEBHOOK_SECRET
   ```

   To enable vendor Etsy OAuth, register the exact HTTPS callback URL from
   `ETSY_REDIRECT_URI` in the Etsy developer portal, then set:

   ```sh
   wrangler secret put ETSY_CLIENT_ID
   wrangler secret put ETSY_API_KEY
   wrangler secret put ETSY_TOKEN_ENCRYPTION_KEY
   ```

   `ETSY_CLIENT_ID` is the app keystring. `ETSY_API_KEY` is Etsy's complete
   `keystring:shared_secret` value for the `x-api-key` header.
   `ETSY_TOKEN_ENCRYPTION_KEY` must be 32 random bytes encoded as base64url.
   Back it up securely: losing or rotating it requires vendors to reconnect.

5. **Deploy:**

   ```sh
   npm run deploy
   ```

6. **Point DNS:** add a wildcard `*.yourdomain.com` record, then set
   `platform.base_domain` in D1 so generated links and QR codes use each
   vendor's subdomain. Uncomment the `routes` block in `wrangler.jsonc` and
   set your `zone_name`.

7. **Stripe webhook:** in the Stripe Dashboard, add a **Connect** webhook
   endpoint pointing to `https://<your-worker-domain>/api/webhook`, subscribed
   to `checkout.session.completed`. Copy its signing secret into the
   `STRIPE_WEBHOOK_SECRET` secret. This is what auto-captures customer PII
   (name / email / phone) from wallet payments.

## Per-vendor consoles

`admin.html` (master, `ADMIN_TOKEN`) sees and manages every vendor. Each vendor
also gets their **own** scoped console, `vendor.html`, which shows and edits only
that vendor's inventory and can bulk-scan item QR codes into one cart and submit
it for payment.

Provision a vendor console token with the admin token:

```sh
# Create/replace a vendor's console token (returns ven_… ONCE)
curl -X POST https://<worker>/api/admin/vendor-console \
  -H "x-admin-token: $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"tenant":"bluegecko"}'

# List vendor consoles (no tokens)
curl https://<worker>/api/admin/vendor-consoles -H "x-admin-token: $ADMIN_TOKEN"
```

The vendor opens `vendor.html` (e.g. `honey.yourdomain.com/vendor.html`) and
enters the `ven_…` token. It is stored only as a SHA-256 hash server-side; the
scoped routes `GET /api/vendor/data` and `POST /api/vendor/save` resolve the
tenant from the token and only ever return or modify that one vendor's data. A
vendor cannot read or edit another vendor's inventory or Stripe account. The
master `ADMIN_TOKEN` deliberately cannot impersonate a vendor console.

## Etsy OAuth inventory sync

Etsy access is per vendor and uses Authorization Code + PKCE with the minimum
`listings_r shops_r` scopes. Access tokens, refresh tokens, and PKCE verifiers
are encrypted with AES-256-GCM before D1 storage and never returned to clients.

Apply the migrations to an existing D1 database. Fresh databases receive the
same tables through `schema.sql`. The second migration removes the discontinued
Terminal device table. Routes:

```sh
npx wrangler d1 execute remote-pos --file=./migrations/0001_etsy_oauth.sql
npx wrangler d1 execute remote-pos --file=./migrations/0002_remove_terminal.sql
npx wrangler d1 execute remote-pos --file=./migrations/0003_vendor_onboarding.sql
```

- `POST /api/vendor/etsy/auth/start` — creates one-time state and returns the
  Etsy authorization URL.
- `GET /api/vendor/etsy/oauth/callback` — validates state, exchanges the code,
  discovers the seller's own shop, and redirects to `vendor.html`.
- `GET /api/vendor/etsy/status` — returns non-secret connection/sync status.
- `POST /api/vendor/etsy/disconnect` — deletes credentials but keeps products.
- `POST /api/vendor/etsy/sync` — refreshes tokens when needed, paginates the
  seller's listings, and upserts only the authenticated POS tenant.

Sync covers active, inactive, sold-out, draft, and expired listings with a
1,000-listing safety cap. Etsy's rich listing response—including embedded
images, inventory/variations, personalization, translations, videos, and
shipping data—is retained in `etsy_listing_data`; `products` is the normalized
projection used by the POS. The browser never supplies an Etsy token or shop
ID, preventing one vendor from selecting another seller's shop.

## How tenant routing works

`honey.yourdomain.com` hits the Worker, which reads the `Host` header and
resolves the tenant `honey`. `/products.json` then returns only that vendor's
catalog. The admin console (`admin.yourdomain.com`) uses the token-gated
`/api/admin/*` endpoints for the full catalog across vendors.

## Local dev

The local Node server (`server.js` in the parent folder) remains for local
development. The same `product.html` / `admin.html` work against either
backend, since both expose the same `/api` routes.
