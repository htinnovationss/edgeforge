# EdgeForge Works — Claude Code Handoff

Last reconciled against the local workspace and live Cloudflare deployment: **August 9, 2026 (America/Phoenix)**.

This is the authoritative continuation document. `README.md` and `RESUME.md` contain stale deployment and onboarding statements; trust this file and the code under `worker/` when they disagree.

For the exact landing-page composition, animation behavior, price-tag regression, section order, copy details, and rejected visual directions, also read **`LANDING_DESIGN_HANDOFF.md` completely**. It is the design-level continuation record that accompanies this product/engineering handoff.

## Stop and read: the production domain changed

The canonical product and production application domain is now:

> **https://edgeforge.works**

This is a completed domain change, not a proposed one.

- Use `https://edgeforge.works` for public links, canonical metadata, social-login origins, OAuth callbacks, return URLs, screenshots, testing, and user instructions.
- The Cloudflare Worker still has a fallback `workers.dev` address, `https://remote-pos.htinnovations.workers.dev`, but it is **not the public brand URL**.
- Do not restore `remote-pos.htinnovations.workers.dev` as the homepage or canonical application URL.
- Do not restore the retired `schedule.edgeforge.works` branding or the old Google Cloud `calendar-502809` project.
- Google OAuth is configured around `edgeforge.works`; its callback is:
  `https://edgeforge.works/api/auth/callback/google`
- One intentional exception remains in `worker/wrangler.jsonc`: `ETSY_REDIRECT_URI` still points to the Worker fallback URL. Do not change it casually. First add/register the new exact callback in Etsy, then update the setting and test a full Etsy OAuth round trip.

## Current live deployment

| Item | Current value |
|---|---|
| Canonical URL | `https://edgeforge.works` |
| Worker fallback | `https://remote-pos.htinnovations.workers.dev` |
| Worker name | `remote-pos` |
| Cloudflare account ID | `bdb674a64b36e1a6d808d6eb77de0bb2` |
| Current deployed version | `14cceb6d-db17-457e-8ea0-7de92246fb2c` |
| D1 database | `remote-pos` |
| D1 database ID | `8f0e4693-614e-4209-b07d-0c2180b06a7b` |
| Runtime | Cloudflare Worker + Static Assets + D1 |

The latest deployment consolidated vendor authentication into one page. Live browser verification confirmed:

- unauthenticated `/setup` redirects to `/login?next=/setup`;
- unauthenticated `/vendor` redirects to `/login?next=/vendor`;
- `/login` contains Google sign-in and an expandable legacy access-code fallback;
- the legacy fallback validates the token before continuing;
- no browser console warnings or errors appeared during that verification.

## Product definition and non-negotiable decisions

EdgeForge Works is a freemium, multi-tenant, QR-led point-of-sale platform for independent makers and market vendors.

- **“No credit card required” is a major marketing promise and must be prominent anywhere the free signup offer appears.** It means no credit card is required to create an EdgeForge Works account or start the free tier. Do not bury this in fine print.
- Keep that promise accurate: Stripe's separate identity, business, banking, and payout verification is still required before a vendor can accept card payments. Do not describe Stripe onboarding as an EdgeForge Works signup charge or credit-card requirement.
- A customer scans a product QR code, views the product, pays immediately or adds it to a cart, and can scan another item inside the web session.
- A vendor can scan product QR codes from products or a printed sheet, accumulate a cart, and hand checkout to the customer on the vendor phone or by a ready-cart QR/link.
- Each vendor owns a separate tenant, catalog, console, Stripe connected account, and settlement path.
- The Master Admin is platform-wide. Vendor Admin is tenant-scoped. Do not merge these roles.
- Carts are single-vendor. Do not introduce a cross-vendor cart without redesigning the Stripe liability and funds-flow model.
- Tap to Pay, Stripe Terminal, and the native payment branch are discontinued. Do not resume them.
- The active card path is Stripe-hosted Checkout. Embedded Stripe Connect is used only for vendor account onboarding.
- Product QR codes carry identity, not trusted prices. The server remains authoritative for inventory, totals, fees, and checkout creation.
- The platform's internal application fee is `2.1%`. Customer-facing/vendor-facing disclosure is **5% + $0.30 per successful card payment**, representing the intended all-in transaction fee. Do not expose the split in marketing copy unless the product owner changes that decision.
- Etsy is optional and free. When a vendor has not enabled it, Etsy must be entirely absent from Vendor Admin. It may be enabled during signup or later after account creation.

Read `PRODUCT.md` and `DESIGN.md` before changing product boundaries or the established interface language.

## Confirmed tenant and storefront architecture

Do **not** build one Cloudflare subdomain and one copied storefront bundle per vendor. The product owner explicitly chose the simpler automated model:

- `edgeforge.works` remains the platform and canonical application origin;
- one shared static/runtime fileset renders every vendor experience;
- D1 records are partitioned by `tenant_id` and all server queries must enforce that scope;
- a vendor's public full store is selected by a stable path/slug, for example `/store/<vendor-slug>` (final route spelling still needs to be chosen);
- product and widget URLs may carry tenant/product identifiers, but the server—not the browser—resolves them to public records;
- no vendor-specific HTML is generated or copied during provisioning;
- custom domains can be added later by resolving the incoming hostname to a tenant and rendering the same shared storefront application.

The path route represents a **vendor's complete store**, not an alternate copy of the EdgeForge platform marketing site. The platform homepage, signup, login, setup, Vendor Admin, and Master Admin remain separate surfaces. Tenant isolation is a data and authorization boundary, not a filesystem boundary.

This architecture is intended to make signup and product releases fully automated: one deployed frontend can gain new features for every tenant without migrating or replacing each vendor's site.

## Marketing-site design continuation

**Current state**: The canonical landing page is `LANDING PAGE, FAQ, CLAUDE.MD SUPPORT JS.MD/landing.html`. This is the production source—do not deploy old variants. Old files (`edgeforge-landingv8.html`, `edgeforge-landingv12.html`, `qwenedgeforge.html`, `edgeforge-desktop-prototype.html`, etc.) are superseded.

**Upcoming**: This landing page will be ported to Next.js + Tailwind CSS + TypeScript. See `CLAUDE.md` for guidance.

The prototype is deliberately desktop-first. It has **not** been designed for mobile yet. The product owner wants a dedicated mobile stylesheet/behavior pass after the desktop flow is resolved. Preserve semantic HTML and shared tokens, but do not let premature mobile compromises flatten the desktop art direction.

### Established design language

- Editorial, warm maker-market presentation rather than a generic SaaS dashboard.
- Deep green, paper neutrals, near-black type, and a restrained coral brand accent.
- Serif display type paired with a plain, readable sans serif.
- The hero uses a market video background, a high-contrast signup card, an animated phone checkout demonstration, and an item price-tag QR prop.
- The second panel is the emotional payoff: the vendor receives one clear payment confirmation while continuing the customer conversation.
- Avoid excessive rounded cards, gradients, badges, and interchangeable feature tiles.

The product-owner-approved hero message is the product outcome: **“Turn every product into a checkout.”** The freemium promise must appear with its CTA as **“No credit card required.”** New-vendor CTAs must go to `/signup`, not `/setup`; `/login` remains only for existing vendors.

The item tag is an important visual proof, not decoration. Keep the visible example **“Soy Candle — Fig · $6.50”** with its QR code beside the phone in the hero composition. Do not shrink it into an unreadable floating square, move it below the phone, or substitute a blurry/stretched logo or placeholder.

### Intended single-page narrative

The final marketing site should be one continuous page. Develop sections as separate partial files/components if that improves iteration, but assemble them into one production page/build; do not turn each section into a customer-facing route.

Continue the page in this order:

1. **Hero** — outcome, phone interaction, readable price-tag QR, Start free, no credit card required.
2. **Payoff** — payment lands without interrupting the vendor.
3. **Three-step workflow with concise demo** — establish ease before discussing fees:
   - Add products manually or import existing inventory. Do not name Etsy yet.
   - EdgeForge automatically generates the QR code for every product entry.
   - Customers scan, add another item in-session, and pay; vendors can also scan items into a cart and hand it off by ready-cart QR/link.
   - A concise visual demo belongs inside this section; it is not a separate numbered page section. It should show the real workflow with a poster/static fallback, captions, reduced-motion behavior, and lazy loading.
4. **Product embeds** — important differentiator: generate a live product card beside Inventory, paste it into an existing site, and keep price/availability synchronized from EdgeForge.
5. **EdgeForge Works vs Shopify Starter** — sourced comparison, including which fuller storefront capabilities move Shopify users to Basic.
6. **Freemium/fees** — $0 monthly platform subscription, no credit card required to start, then the disclosed `5% + $0.30` per successful card payment.
7. **Account setup** — Google account creation, shop preferences/optional Etsy, Stripe verification only when activating card payments, ready to sell.
8. **Final CTA and footer** — signup, existing-vendor login, privacy, terms, support.

Etsy is supporting convenience, not the opening premise. **Introduce Etsy for the first time in the Shopify comparison**, where it appears as an additional EdgeForge differentiator. The workflow may say “import existing inventory” without naming the provider. After the comparison introduces Etsy, it may be reinforced in the freemium and setup sections as an optional free integration. Do not show Etsy controls in Vendor Admin unless the vendor opted in during signup or enabled it later.

### Shopify comparison rules

The local production page now contains the requested US comparison grid. Keep it factual and source-linked:

- compare against **Shopify Starter**, the direct $5/month target, not all of Shopify;
- acknowledge that Shopify Buy Button is included on Shopify plans—do not claim product embeds are absent;
- identify the documented Starter limitations and state that Shopify's full-featured online store/additional templates require Basic, currently shown as $39/month when paid monthly or $29/month when paid yearly as of August 9, 2026;
- distinguish documented absence from absolute impossibility with language such as “not identified as a native Starter workflow”;
- recheck official Shopify pricing, Starter-plan, and Buy Button pages before every public copy change;
- retain the trademark/non-affiliation note.

The positioning is narrowly a stronger alternative to Shopify's $5 Starter target for makers—not an unsupported claim that EdgeForge replaces every Shopify plan.

### Product-widget implementation direction

The initial wrapper is now present locally:

- `worker/public/widget.js` is the pasteable loader;
- `worker/public/embed.html` is an isolated responsive card;
- `GET /api/public/product` returns the minimal public record;
- Vendor Admin shows **Embed** beside each inventory product, saves the authoritative product, previews the card, and copies the snippet;
- the snippet loads from `https://edgeforge.works` and identifies the tenant and product;
- checkout totals and availability remain server-authoritative;
- cross-window messages validate origins, and Stripe navigation accepts only the exact `checkout.stripe.com` hostname.

Do not promise that the widget can be pasted directly into arbitrary Facebook posts/pages; many social platforms strip scripts. It is intended for websites and builders that allow HTML/custom-code blocks. Platform-specific share links/cards can be designed separately.

## Product backlog captured during design discussions

These are approved directions or recorded opportunities, not permission to interrupt the current landing-page and production-verification work.

### Contextual physical QR merchandise

Offer optional 3D-printed QR displays and laser-engraved anodized-aluminum QR cards from Vendor Admin. This should look like a contextual sponsored/paid offer beside a product or QR-management workflow—not a core marketing-site promise and not a blocking upsell. The vendor should be able to preview the product-linked code and order physical display pieces without re-entering product data.

### Support, logging, and assisted resolution

Build support around an inexpensive Cloudflare-native first line:

- structured application logs with request/correlation ID, tenant ID, route, operation, safe error code, integration provider, latency, and outcome;
- never log secrets, tokens, full payment data, or unnecessary customer PII;
- searchable product documentation and troubleshooting articles in a RAG index;
- a tenant-aware ticketing surface that asks for the correlation ID and relevant operation;
- Workers AI for retrieval and common guided fixes;
- escalation to a stronger third-party model only with redacted, explicitly scoped evidence;
- deterministic checks for Stripe/Etsy status before model speculation;
- human escalation for security, money movement, data loss, privacy, or unresolved integration faults.

Stripe account verification and payout problems should route to Stripe when they are provider-owned, while EdgeForge still explains the handoff and records enough status to avoid sending users in circles. Etsy outages and permission failures need actionable status even when the external cause is outside EdgeForge's control. Product/inventory configuration should be designed to prevent support demand through clear defaults and validation.

### Usage monitoring and inactive-account lifecycle

Add platform usage monitoring before scale: last login, last catalog change, last QR/product view, last checkout attempt, last completed sale, Etsy connection state, and stored-resource counts. Create Master Admin views/alerts for active, dormant, and abandoned tenants.

Do not silently delete accounts on a timer. Define inactivity thresholds, legal/financial retention requirements, export options, repeated notices, a reversible suspension/archive period, and a final deletion schedule. Payment, Terms, security, and tax/audit records may require retention even when storefront data is purged. Purge jobs must be tenant-scoped, idempotent, logged, and recoverable during the stated grace period.

### Customer data boundary

Customers should not need an EdgeForge account to scan, cart, or check out. Collect only the customer details needed for payment, receipt, fulfillment, consented vendor follow-up, fraud handling, and support. Prefer Stripe Checkout's supported collection fields where appropriate, copy only the required normalized result into EdgeForge after a verified webhook, and clearly separate transactional contact from marketing consent. Do not expose a customer sign-in surface beside vendor signup/login.

### Event discovery

A categorized events list may be valuable for makers and could increase transaction volume. Capture vendor industry during signup using a simplified user-facing taxonomy mapped internally to NAICS or another maintained classification. Future event ingestion must respect each source's terms, robots rules, licensing, attribution, and update cadence; prefer feeds/APIs/partnerships over indiscriminate scraping. Start with a narrow geography/category pilot and measure whether listings produce vendor applications or sales before expanding.

Possible monetization should support recurring transactions rather than distract with one-off micropayments: promoted events, organizer tools, verified listings, or transaction-linked vendor acquisition are candidates, but none is committed.

### Etsy publishing and inventory synchronization

The future “publish EdgeForge products to Etsy” direction is detailed in the Etsy section below. It must be opt-in, create drafts before paid activation, request new write permission transparently, and use idempotent bidirectional inventory updates.

### Economics and infrastructure guardrails

The current infrastructure assumption is the approximately **$5/month Cloudflare Workers paid plan**, with D1/static assets and included Cloudflare capabilities used carefully. The business model depends primarily on the platform's internal `2.1%` share of successful sales, not subscriptions or one-off micropayment fees. The public all-in fee remains `5% + $0.30`; do not advertise the internal split.

Favor features that improve vendor GMV and therefore recurring transaction revenue: easier multi-item checkout, embeds, useful event discovery, Etsy synchronization, and low-friction repeat selling. Physical QR merchandise can create separate margin but is ancillary. Track gross payment volume, completed transactions, active selling vendors, platform application fees, Stripe/provider costs, refunds/disputes that affect platform economics, infrastructure/model usage, and support cost per active vendor before making profitability claims. “Fewer than 300 vendors can be meaningful” is a scenario dependent on actual GMV, not a guaranteed forecast.

## Workspace facts

Project root:

```text
/Users/bluegecko/Desktop/POS VENDORS
```

Production project:

```text
/Users/bluegecko/Desktop/POS VENDORS/worker
```

There is currently **no Git repository** in this folder. Do not assume commits, branches, or a recoverable Git history exist. Preserve files carefully and use targeted edits.

`worker/public/` is the currently deployed static source of truth. Older root-level HTML files are not guaranteed to match production. Do not run the old README instruction that copies root HTML over `worker/public/`; that can overwrite the current marketing, OAuth, setup, and vendor surfaces with stale versions.

Important production files:

| Path | Responsibility |
|---|---|
| `worker/src/index.js` | Worker router, Better Auth, signup provisioning, vendor/admin APIs, Stripe/Etsy orchestration, D1 access |
| `worker/src/stripe.js` | SDK-free Stripe API calls, Checkout, Connect account/session operations, webhook verification |
| `worker/wrangler.jsonc` | Worker, custom domain, assets, D1 binding, public variables |
| `worker/schema.sql` | Consolidated current D1 schema |
| `worker/migrations/0001_etsy_oauth.sql` | Etsy schema |
| `worker/migrations/0002_remove_terminal.sql` | Removes discontinued Terminal model |
| `worker/migrations/0003_vendor_onboarding.sql` | Contact email and Etsy enablement |
| `worker/migrations/0004_social_auth.sql` | Better Auth, signup drafts, memberships, vendor profiles |
| `worker/public/index.html` | Marketing homepage |
| `worker/public/signup.html` | New-vendor business form and Google account creation entry |
| `worker/public/signup-complete.html` | Finishes tenant provisioning after Google returns |
| `worker/public/login.html` | Single existing-vendor sign-in surface; Google plus legacy fallback |
| `worker/public/setup.html` | Authenticated three-step shop/Stripe onboarding |
| `worker/public/vendor.html` | Tenant-scoped Vendor Admin, inventory, Etsy, scanner/cart/handoff |
| `worker/public/admin.html` | Master Admin console |
| `worker/public/product.html` | Customer product/cart/checkout flow |
| `worker/public/embed.html` | Isolated, responsive single-product widget surface |
| `worker/public/widget.js` | Third-party embed loader, iframe resize bridge, and validated Stripe handoff |
| `worker/public/privacy.html` | Public privacy policy |
| `worker/public/tos.html` | Public terms; code version is `2026-08-08-web-1` |
| `worker/public/assets/edgeforge-works-logo-v2.png` | Correct full-size EdgeForge Works raster logo |

## Current public routes

- `/` — marketing homepage
- `/signup` — new vendor signup; business details first, then Google
- `/signup-complete` — server-backed signup completion page
- `/login` — existing vendor sign-in
- `/setup` — authenticated vendor setup
- `/vendor` — Vendor Admin
- `/admin` — Master Admin
- `/product.html?t=<tenant>&id=<product>` — customer product entry
- `/embed.html?t=<tenant>&id=<product>` — embeddable single-product card
- `/widget.js` — pasteable third-party website loader
- `/qr-sheet.html?t=<tenant>` — printable vendor QR sheet
- `/privacy` — privacy policy
- `/tos` — terms
- `/health` — Worker health response
- `/products.json` — public catalog response, with private routing fields removed
- `/api/public/product?tenant=<tenant>&product=<product>` — minimal public product record used by embeds

## Authentication state

Authentication uses `better-auth@1.6.26` with Cloudflare D1.

Implemented provider:

- **Google only** at present.
- Email/password is disabled.
- Facebook/Instagram was discussed but is not implemented in `createAuth()` and no Meta secrets are configured.
- Apple sign-in was explicitly deprioritized.

Google implementation details:

- Better Auth base URL: `https://edgeforge.works`
- Better Auth base path: `/api/auth`
- Secure, HTTP-only, SameSite=Lax cookies
- Seven-day sessions, refreshed daily
- Implicit social signup is disabled
- New signup deliberately uses `requestSignUp: true`
- Existing login deliberately uses `requestSignUp: false`
- Google basic profile identity is separate from the vendor's business-contact data
- A vendor session is authorized through `tenant_memberships`; legacy `ven_…` tokens remain supported during migration

Google Cloud status:

- A new EdgeForge Works OAuth project/client was created after the obsolete Calendar-branded project caused verification conflicts.
- The OAuth app is still expected to be in **Testing**, with `htinnovations@gmail.com` added as a test user.
- The client ID and secret are already stored as Worker secrets.
- Do not recreate or reuse the former `EdgeForge Schedule` branding.
- A complete signup that provisions a new tenant has **not yet been exercised end to end**. Authorization URL generation and the public auth pages were tested, but the full production signup sequence remains a priority test.

Signup sequence:

1. `/signup` collects shop name, contact name, business email, optional phone, Etsy preference, and Terms acceptance.
2. `POST /api/signup/draft` stores a hashed, 15-minute draft and sets an HTTP-only draft cookie.
3. Better Auth sends the user to Google.
4. Google returns to `/api/auth/callback/google`, then `/signup-complete`.
5. `POST /api/signup/complete` creates the tenant, vendor profile, owner membership, and Terms acceptance.
6. The vendor proceeds to `/setup`.

Existing-vendor sequence:

1. `/login` offers Google sign-in.
2. A legacy access-code fallback is contained on the same page under an expandable disclosure.
3. Safe `next` targets are restricted to `/setup` or `/vendor`.
4. `/setup` and `/vendor` redirect unauthenticated visitors to this single sign-in surface.

## Vendor setup state

The redundant pre-authentication setup step was removed in the latest deployment.

Authenticated `/setup` now contains three actual setup stages:

1. Shop preferences
2. Payments and payouts
3. Ready to sell

Shop preferences include name, business email, accent, and Etsy enablement. Stripe's official embedded Connect onboarding collects regulated identity, tax, banking, and payout information; site-owned HTML must never replace those Stripe fields.

The setup page re-fetches server state after Stripe exits. Do not mark a vendor ready based only on a client callback.

## Database state and migration warning

Production D1 has the current schema, including Better Auth tables and the `tenants.contact_email` and `tenants.etsy_enabled` columns. A read-only inspection confirmed the social-auth core tables and onboarding columns exist.

However, the schema was applied with direct `wrangler d1 execute` commands rather than Wrangler's migration ledger. Therefore:

```bash
npx wrangler d1 migrations list remote-pos --remote
```

currently reports all four migration files as pending even though their schema changes are present. **Do not blindly run `migrations apply` in production.** Inspect the live schema and each migration first; statements such as repeated `ALTER TABLE` operations can fail or produce drift.

Relevant tables include:

- `platform`, `tenants`, `products`
- `customers`, `cash_sales`, `tos_acceptances`
- `vendor_consoles`
- `etsy_connections`, `etsy_oauth_states`, `etsy_listing_data`
- Better Auth: `user`, `session`, `account`, `verification`
- `signup_drafts`, `tenant_memberships`, `vendor_profiles`

## Configured Worker secrets

The following secret **names** are present in Cloudflare. Their values are intentionally not in this workspace and must never be printed or committed:

- `ADMIN_TOKEN`
- `BETTER_AUTH_SECRET`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `STRIPE_SECRET_KEY`
- `STRIPE_PUBLISHABLE_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `ETSY_CLIENT_ID`
- `ETSY_API_KEY`
- `ETSY_TOKEN_ENCRYPTION_KEY`

Facebook/Meta secrets do not exist because Meta login is not yet implemented.

The presence of a secret proves configuration, not external account readiness. Stripe live-payment activation and the registered webhook endpoint should still be confirmed in the Stripe Dashboard. Etsy callback registration and a real sync should likewise be verified.

## Stripe and fee model

- Checkout uses Stripe Connect direct charges on the vendor's connected account.
- The platform computes a `2.1%` `application_fee_amount` internally.
- Customer/vendor marketing discloses a unified `5% + $0.30` successful-card-payment fee.
- Stripe Checkout is the active payment page.
- Stripe embedded Connect onboarding is mounted inside `/setup`.
- Payment readiness, payout readiness, and outstanding requirements come from the server/Stripe account state.
- Full production activation, webhook delivery, a completed test checkout, the application fee, and captured customer data still require end-to-end verification.

## Etsy state

Etsy is OAuth-based and requests `listings_r shops_r`. The importer supports pagination and these listing states: active, inactive, sold out, draft, and expired. Tokens and PKCE state are encrypted server-side.

The intended behavior is strict:

- vendor did not opt in: no Etsy tab or Etsy language in Vendor Admin;
- vendor opted in: Etsy tools become visible;
- connection occurs later from Vendor Admin;
- imported data remains tenant-scoped;
- disabling Etsy disconnects the integration but does not silently delete imported products.

The Etsy secret names are configured, but a full production OAuth/import/disconnect cycle remains to be verified. The current callback variable still uses the Worker fallback domain as noted at the top of this handoff.

### Future: publish EdgeForge products to Etsy

Add an opt-in, bidirectional Etsy workflow after the existing import path is production-ready. Products created manually in EdgeForge should be eligible for individual or bulk **Publish to Etsy** actions. This is future work and is not part of the current importer.

The intended publishing flow is:

1. Use the EdgeForge product as the source record.
2. Collect any Etsy-only fields that are missing, including Etsy taxonomy, maker/era declarations, physical or digital type, processing and shipping profiles, variations, personalization, and at least one valid image.
3. Create an Etsy draft first so the vendor can review it.
4. Require explicit vendor confirmation before activating the Etsy listing or incurring an Etsy listing charge.
5. Persist the Etsy shop ID, listing ID, variation/SKU mapping, sync status, last-sync timestamp, and actionable API errors against the tenant-scoped product.

Inventory must synchronize in both directions without duplicate adjustments: EdgeForge/QR sales update the corresponding Etsy inventory, and Etsy paid-order webhooks update EdgeForge inventory. Store Etsy receipt/order IDs as idempotency keys and define conflict handling before enabling automatic quantity writes. Never publish every EdgeForge product automatically.

Implementation will require expanding OAuth beyond the current read-only scopes to Etsy's approved write scope (`listings_w`), image/listing/inventory endpoints, signed webhook handling, and Etsy Commercial Access for broad multi-vendor use. Treat the permission expansion as a new vendor consent event rather than silently changing an existing connection.

## Known stale or unfinished items

### Marketing and product-embed work awaiting deployment verification

The local `worker/public/` build now corrects the old access-code-first marketing flow and adds:

- `/signup` links for every new-vendor CTA while `/login` remains separate;
- prominent **“No credit card required”** language in the first viewport and free-tier section;
- the current account → preferences → Stripe → sell onboarding story;
- a product-embed differentiator between the core workflow and pricing/free-tier content;
- a sourced US comparison with Shopify Starter and a clearly identified Basic-plan upgrade boundary;
- an inventory-row Embed generator that saves the product, previews the live widget, and copies a one-line snippet;
- a minimal public product endpoint plus isolated widget loader and card surface.

Syntax checks and `wrangler deploy --dry-run` passed locally on August 9, 2026 (the sandbox emitted only the known log-file `EPERM` warning). The changes still must be visually checked, deployed, and verified on desktop/mobile before this section can be marked live. Comparison claims were checked against Shopify's official pricing, Starter-plan, and Buy Button documentation on August 9, 2026; recheck them whenever pricing or copy changes.

Do not merge `/signup` and `/login`. The product owner explicitly required separate signup and sign-in surfaces.

### Remaining production verification

1. Run one full new-vendor Google signup using an approved Google test user. This creates production D1 records, so coordinate before creating disposable data.
2. Verify duplicate-account behavior, expired signup drafts, canceled Google auth, and safe recovery.
3. Complete/resume Stripe embedded onboarding and confirm the automatic return to `/setup` plus server-reported readiness.
4. Confirm the Stripe webhook endpoint is registered for Connect events and receives `checkout.session.completed`.
5. Complete one Stripe test checkout and verify the intended fee, vendor routing, success/cancel return, and customer capture.
6. Exercise Etsy connect, import, re-sync, disconnect, and the hidden-when-disabled boundary.
7. Decide whether to implement Facebook Login. If added, extend Better Auth, add Meta provider credentials, update exact redirect URIs, and keep signup/login separation.
8. Move the Google OAuth app from Testing to production only after the domain, consent-screen branding, policies, and full flow are stable.
9. Have qualified counsel review the Terms and Privacy Policy before relying on them commercially.
10. Add a real Git repository and commit discipline before broad refactoring.

## API map

Public/auth:

- `GET /health`
- `GET /products.json`
- `GET /api/public/product?tenant=<tenant>&product=<product>`
- `POST /api/checkout`
- `POST /api/webhook`
- `/api/auth/*` — Better Auth handler
- `POST /api/signup/draft`
- `POST /api/signup/complete`
- `GET /api/me`
- `GET /api/tos/version`

Vendor auth accepts a Better Auth session or a legacy tenant-scoped token:

- `GET /api/vendor/data`
- `POST /api/vendor/save`
- `GET /api/vendor/setup`
- `PATCH /api/vendor/setup`
- `POST /api/vendor/stripe/account`
- `POST /api/vendor/stripe/account-session`
- `/api/vendor/etsy/*` — OAuth, status, sync, disconnect

Master Admin requires `x-admin-token`:

- `GET /api/admin/data`
- `PATCH /api/admin/platform`
- `POST /api/admin/vendors`
- `PATCH /api/admin/vendors/:id`
- `GET /api/admin/customers`
- `POST /api/admin/vendor-console`
- `GET /api/admin/vendor-consoles`
- `GET /api/admin/tos`

`POST /api/admin/save` is retired and returns `410`.

## Safe continuation commands

```bash
cd "/Users/bluegecko/Desktop/POS VENDORS/worker"

# Syntax check
node --check src/index.js

# Build/package validation without publishing
npx wrangler deploy --dry-run

# Read-only production checks
npx wrangler versions list
npx wrangler secret list
npx wrangler d1 execute remote-pos --remote --command \
  "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"

# Deploy only after targeted tests
npx wrangler deploy
```

Wrangler may emit an `EPERM` warning when it cannot write under `~/.wrangler/logs` in a sandbox. The dry run can still complete successfully; read the actual Wrangler result rather than treating the log-file warning alone as a failed build.

## Deployment discipline

Before each deployment:

1. Work in `worker/`; do not overwrite `worker/public/` from stale root HTML.
2. Inspect the exact changed files.
3. Run `node --check src/index.js` for Worker changes.
4. Run `npx wrangler deploy --dry-run`.
5. Deploy with `npx wrangler deploy`.
6. Record the new version ID in this file.
7. Test the live canonical `https://edgeforge.works` routes—not only the Worker fallback URL.
8. Check browser console errors and verify at least desktop and mobile for UI changes.

Never place OAuth secrets, Stripe keys, Cloudflare tokens, admin tokens, webhook secrets, Etsy encryption keys, session cookies, issued legacy vendor tokens, or customer PII in source, terminal transcripts, screenshots, or documentation.

## Recommended first task for the next coding session

Resume the desktop landing-page design without discarding either existing artifact:

1. copy `/Users/bluegecko/Downloads/edgeforge-landingv8.html` into a clearly named project design/workbench path without altering the original;
2. preserve its hero/payoff interaction and `/signup` CTA correction;
3. preserve the restored readable “Soy Candle — Fig · $6.50” QR price tag beside the phone;
4. preserve the completed three-step workflow panel: add/import product, automatically create QR, scan/cart/pay;
5. design website section 4—the live-product embed differentiator—as the next continuous panel;
6. continue with the sourced Shopify comparison, freemium, setup, and final-CTA sequence documented above;
7. keep sections modular while designing, then assemble them into the single scrolling production page;
8. show the desktop continuation for product-owner approval before replacing `worker/public/index.html` or beginning the dedicated mobile stylesheet;
9. after approval, reconcile the prototype with the already implemented widget/comparison functionality, visually test, deploy, and verify `https://edgeforge.works`;
10. then coordinate the first complete Google signup test rather than creating production test tenants without notice.
