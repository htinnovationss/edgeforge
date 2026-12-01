# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Platform administrators operate the service across all vendors.
- Independent vendors manage only their own shop, inventory, QR codes, carts, and checkout handoffs.
- Customers scan item QR codes, review products, build a cart, and complete payment.

## Product Purpose

Remote POS lets small in-person vendors sell products through item QR codes without dedicated payment hardware. A vendor publishes inventory, customers scan products into a web cart, and payment is completed through Stripe-hosted Checkout.

## Positioning

The product turns every product label and a vendor's printable QR sheet into a lightweight point of sale. The same server-authoritative catalog and cart model supports both customer self-service and an owner-operated scanning session.

EdgeForge Works is freemium and requires **no credit card to sign up or start the free tier**. “No credit card required” is a primary acquisition message and should appear near “Start free” calls to action, not only in fine print. This promise applies to creating the EdgeForge Works account and beginning free setup; vendors must still complete Stripe's separate identity, business, banking, and payout verification before accepting card payments.

## Operating Context

- A customer scans an item's QR code, sees that product, and can pay immediately or add it to a cart.
- From the product web app, the customer can reopen the camera and scan another item without leaving the session for the phone's Camera app.
- A vendor can scan multiple item codes from a printed QR sheet using the Vendor Admin camera, accumulate quantities, and present a total.
- Checkout can open on the vendor's phone for the customer to approve, or the vendor can display a QR code containing the prepared checkout link for the customer to open on their own phone.

## Capabilities and Constraints

- Master Admin is platform-wide and owns vendor lifecycle, platform configuration, financial-account assignment, access, compliance, and cross-vendor oversight. It does not sell products or edit routine vendor inventory.
- Vendor Admin is tenant-scoped and owns shop details, inventory creation and editing, sold-out state, Etsy import, QR generation, camera scanning, cart management, and checkout handoff.
- Product QR codes contain product identity, not trusted prices or payment credentials. Catalog state and totals remain server-authoritative.
- Stripe-hosted Checkout is the primary card-payment path; Android Tap to Pay (Google Pay or Stripe Terminal) is the secondary/faster path for Android vendors.
- **Android Tap to Pay is a strategic requirement** based on competitive market research. Implementation will use Google Pay Tap to Pay API (no hardware required) or Stripe Terminal (hardware reader) as fallback. iOS Tap to Pay is not in scope.
- Etsy listing import uses Etsy OAuth and should synchronize as much listing data as Etsy exposes and the local catalog can represent. OAuth credentials and tokens must never be exposed to browser JavaScript.
- The current implementation is a static HTML/CSS/JavaScript web application served by a Cloudflare Worker with D1.

## Evidence on Hand

- Existing customer product and cart flow: `product.html` and `worker/public/product.html`.
- Existing vendor inventory and camera-scanning prototype: `vendor.html` and `worker/public/vendor.html`.
- Existing platform console requiring role separation: `admin.html` and `worker/public/admin.html`.
- Existing QR-sheet generator: `qr-sheet.html` and `worker/public/qr-sheet.html`.
- Existing Worker APIs and D1 data model: `worker/src/`, `worker/schema.sql`, and `worker/wrangler.jsonc`.
- No customer, revenue, conversion, or performance claims are established and none should be fabricated.

## Product Principles

1. Keep platform authority and vendor operations visibly and technically separate.
2. Let a scanning session continue without forcing users back into another camera application.
3. Make the checkout total authoritative, inspectable, and easy to hand off between phones.
4. Scope every vendor credential and data mutation to exactly one tenant.
5. Prefer ordinary web capabilities and printable QR codes over specialized payment hardware.
6. State “No credit card required” prominently wherever the free signup offer is presented, while keeping Stripe payout onboarding distinct and accurate.

## Accessibility & Inclusion

Camera workflows must include clear permission, unsupported-browser, and failure states plus a manual product-selection fallback. Cart actions and status changes must remain keyboard accessible and readable by assistive technology.
