---
version: 1
slug: "product-html"
primary_target: "product.html"
related_targets: []
---

Scope: Customer product and cart web page. Mode: Operate.

Audience: a market customer holding their own phone.
Job: inspect an item, buy now or add it, scan another product without leaving the web session, and pay for one vendor's cart.
Primary task: product → add or buy → scan another → review cart → Stripe Checkout.
Constraints: same-vendor cart, server-authoritative prices, camera permission/failure states, manual product fallback.
Memorable moment: Scan another item keeps the cart while the camera opens in the same web app.
