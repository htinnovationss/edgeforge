# Remote POS — Resume Pointer

This file intentionally no longer duplicates the project status.

Read [`HANDOFF.md`](HANDOFF.md) before continuing. It is the single authoritative source for:

- the live Cloudflare Worker and D1 deployment;
- the 2.1% platform-fee model;
- implemented web QR scanning/cart/Stripe Checkout, vendor-console authentication, and Terms work;
- API routes, database tables, deployment commands, and operational constraints;
- the site-owned `/setup` flow, Stripe Connect embedded onboarding, and Etsy opt-in boundary;
- secrets and Stripe configuration that remain outstanding;
- the prioritized continuation checklist.

The freemium acquisition promise is explicit: **no credit card is required to create an EdgeForge Works account or start the free tier**. Marketing should place “No credit card required” next to the primary “Start free” call to action. Stripe verification remains a separate prerequisite for accepting card payments and receiving payouts.

## Current continuation point

The previously recorded system is deployed, but the new vendor-setup work must not be treated as live until the `/setup` static surface is staged and deployed, `worker/migrations/0003_vendor_onboarding.sql` is applied, and `STRIPE_PUBLISHABLE_KEY` plus the other Stripe secrets are configured. Then run the setup test gate in `HANDOFF.md`: exercise official embedded onboarding and its status refresh on return, verify Etsy is completely absent while disabled, and start Etsy OAuth later from Vendor Admin only after opt-in.

New vendors should use `/setup` to create or resume their Stripe connected account. Manually assigning an `acct_…` value is reserved for intentional migration of an existing connected account. The active sales path remains the vendor web scanner/cart and customer-facing Stripe Checkout flow.

Do not restore older notes describing a 5% platform fee or resume the discontinued native Tap-to-Pay branch. Those directions are obsolete.
