---
version: 1
slug: "vendor-html"
primary_target: "vendor.html"
related_targets: []
---

Scope: Vendor Admin web console. Mode: Operate.

Audience: one authenticated vendor managing only their own shop.
Job: maintain shop settings and inventory, connect Etsy, scan products into a sale, and hand a prepared Stripe Checkout to the customer.
Primary task: Shop → Inventory → Sell & scan → stable checkout handoff.
Constraints: never expose Stripe routing or Etsy tokens; one vendor per cart; camera failure needs a manual picker; totals come from the server.
Memorable moment: the scanner stops and becomes a stable, customer-ready checkout QR with Open, Copy, and Share alternatives.
Unresolved: live paid/expired polling is not yet implemented.
