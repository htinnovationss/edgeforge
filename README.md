# Remote POS

A multi-tenant point-of-sale platform for festivals, farmers markets, and vendor events. Each vendor settles directly to its own Stripe Connect account while the platform collects a **2.1% application fee**.

EdgeForge Works is freemium: vendors can create an account and start the free tier with **no credit card required**. Stripe identity, business, banking, and payout verification is completed separately before a vendor can accept card payments.

Customers scan a product QR code and pay on their own phone through Stripe Checkout. Vendors can also scan their printed product QR codes in the web console to build a one-vendor cart, then present the resulting Stripe Checkout link or QR code to the customer. The project includes separate vendor and platform consoles plus offline catalog viewing.

> The experimental native Tap-to-Pay branch was discontinued. The supported card-payment path is the web QR/cart flow through Stripe Checkout.

> For deployment identifiers, API contracts, schema details, secrets, and the exact continuation checklist, read [`HANDOFF.md`](HANDOFF.md). It is the authoritative project record.

## Live deployment

- Worker: <https://remote-pos.htinnovations.workers.dev>
- Health check: <https://remote-pos.htinnovations.workers.dev/health>
- Runtime: Cloudflare Workers + Static Assets + D1
- Status: deployed and serving the catalog, APIs, and static interfaces

Live Stripe transactions are not enabled until the Worker secrets and real connected-account IDs are configured.

## Product surfaces

| Surface | Purpose |
|---|---|
| `/` | Marketing landing page (see `LANDING PAGE, FAQ, CLAUDE.MD SUPPORT JS.MD/landing.html`) |
| `/faq` | FAQ with bilingual EN/ES support (see `LANDING PAGE, FAQ, CLAUDE.MD SUPPORT JS.MD/FAQ.dc.html`) |
| `/setup` | Site-owned vendor onboarding: shop identity, Stripe Connect embedded onboarding, and optional Etsy enablement |
| `product.html` | Customer product page, one-vendor cart, in-session QR scanner, and Stripe Checkout |
| `vendor.html` | Token-scoped inventory console and bulk QR scanner → cart → Stripe Checkout |
| `admin.html` | Master platform control plane: platform, vendors, access, and compliance |
| `qr-sheet.html` | Printable product QR sheets |
| `tos.html` | Vendor Terms template and versioned acceptance flow (see `LANDING PAGE, FAQ, CLAUDE.MD SUPPORT JS.MD/tos.html`) |
| `worker/` | Production Worker, D1 schema, Stripe helpers, and deployment configuration |

## Payment model

- Stripe Connect **direct charges** are created on the selected vendor's connected account.
- The platform receives a **2.1% `application_fee_amount`**.
- Stripe processing fees are separate and charged to the connected account.
- A cart can contain products from only one vendor.
- Apple Pay and Google Pay are provided through Stripe Checkout when available.
- Card payment requires connectivity because the active flow redirects to Stripe Checkout. The web catalog can remain viewable from its cache, but payments are never queued offline.

## Vendor setup flow

Vendor onboarding starts on the platform-owned `/setup` route with the vendor's issued `ven_…` console credential. The page saves the vendor's shop name, business email, accent color, and Etsy opt-in through the tenant-scoped `/api/vendor/setup` API. A valid business email must be saved before a Stripe account can be created.

Stripe identity and payment onboarding use Stripe's official Connect embedded onboarding component, initialized with the public `STRIPE_PUBLISHABLE_KEY` and a short-lived client secret from `/api/vendor/stripe/account-session`. The platform creates or reuses the vendor's connected account through `/api/vendor/stripe/account`; it does not collect Stripe KYC or bank details in site-owned fields. When the embedded flow returns control to the app, `/setup` refreshes the server-reported account requirements and card-payment/payout readiness before directing the vendor onward to Vendor Admin.

Etsy import is explicitly opt-in. When `etsy_enabled` is false, Etsy controls are omitted entirely from Vendor Admin and the tenant-scoped Etsy endpoints reject use. Enabling Etsy during setup only exposes the feature; the vendor starts Etsy OAuth later from Vendor Admin, where the callback returns to the console.

## Production checklist

Before processing real payments:

1. Apply `worker/migrations/0003_vendor_onboarding.sql` to the target D1 database. It adds `tenants.contact_email` and the default-off `tenants.etsy_enabled` flag.
2. Set `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `ADMIN_TOKEN`, and `STRIPE_WEBHOOK_SECRET` with `wrangler secret put`.
3. Register the Connect webhook for `checkout.session.completed`.
4. Provision one `ven_…` vendor-console token per vendor. Existing tenants may use the setup flow to create their connected account; do not manually replace account IDs unless intentionally migrating an existing Stripe account.
5. If Etsy will be offered, configure its OAuth secrets and redirect URI; leave the per-vendor flag off otherwise.
6. Complete the bracketed Terms placeholders, publish a Privacy Policy, and obtain legal review.
7. Configure a custom domain and wildcard route if vendor subdomains are required.

Deployment is not complete merely because these files exist. Before declaring the setup flow live, stage every root static source used by the deployment, apply migration `0003`, set the required secrets, deploy, and run the setup checks below.

## Landing & Marketing

The canonical landing page is `LANDING PAGE, FAQ, CLAUDE.MD SUPPORT JS.MD/landing.html`. Old variants (`edgeforge-landingv12.html`, `qwenedgeforge.html`, `edgeforge-desktop-prototype.html`, etc.) are superseded and should not be deployed.

**Upcoming**: Landing, FAQ, and Terms pages are scheduled for a port to Next.js + Tailwind CSS + TypeScript. See [`CLAUDE.md`](CLAUDE.md) for project guidance.

### Setup deployment and testing checklist

- Confirm `/setup` is served by the deployed Worker and requires a valid vendor-console credential for tenant data and mutations.
- Save shop name, business email, accent, and Etsy preference; reload and confirm D1 persistence and tenant isolation.
- With `STRIPE_PUBLISHABLE_KEY` absent, confirm setup reports configuration failure without exposing secrets; with test keys set, confirm the official embedded component mounts.
- Create or reuse one connected account, complete/exit onboarding, return to the app, and confirm readiness is re-fetched rather than assumed from the browser event.
- Confirm Stripe KYC and external-account details are entered only inside Stripe's embedded component.
- Confirm Etsy is absent from Vendor Admin when disabled. Enable it, reload Vendor Admin, then start OAuth there and verify the callback returns to Vendor Admin.
- Run a test-mode one-vendor checkout only after Stripe reports card payments ready; verify the 2.1% application fee and webhook handling.
- Recheck `/health`, `/products.json`, `/setup`, `/vendor.html`, `/admin.html`, and a customer product URL after deployment.

## Local development

The root Express server and `products.json` are for local development only. Production inventory lives in D1.

```bash
npm install
export STRIPE_SECRET_KEY=sk_test_...
export PUBLIC_URL=http://localhost:3000
npm start
```

The Etsy importer currently updates local `products.json`; it still needs to be retargeted to the scoped Worker vendor API for production use.

## Deploying the Worker

`worker/public/` is the production static source of truth. Do not copy the older root HTML files over it before deployment.

```bash
cd worker
node --check src/index.js
./node_modules/.bin/wrangler deploy --dry-run
./node_modules/.bin/wrangler deploy
```

Never commit Stripe keys, Cloudflare tokens, admin tokens, webhook secrets, or issued vendor-console tokens.
