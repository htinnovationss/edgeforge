/**
 * Remote POS — multi-tenant Stripe Connect backend
 * -------------------------------------------------
 * One platform, many vendors (each a Stripe connected account).
 * 5% platform fee auto-collected. Frictionless PII capture via wallets.
 *
 * Env:
 *   STRIPE_SECRET_KEY   = sk_live_... / sk_test_...   (platform secret key)  [required]
 *   PUBLIC_URL          = https://your-host.example    (where files are served)
 *   ADMIN_TOKEN         = long-random-string           (unlocks admin.html) [required for admin]
 *   STRIPE_WEBHOOK_SECRET = whsec_...                  (for PII capture webhook)
 *
 * Run:  npm install && node server.js
 */

require('dotenv').config();

const express = require("express");
const path = require("path");
const fs = require("fs");
const Stripe = require("stripe");

const KEY = process.env.STRIPE_SECRET_KEY;
if (!KEY) { console.error("Missing STRIPE_SECRET_KEY (platform secret key)."); process.exit(1); }
const stripe = Stripe(KEY);

const PORT = process.env.PORT || 4242;
const PUBLIC_URL = (process.env.PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/$/, "");
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "";
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || "";
const DATA_FILE = path.join(__dirname, "products.json");
const CUSTOMERS_FILE = path.join(__dirname, "captured-customers.jsonl");

const app = express();

const loadData = () => JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
const findTenant = (d, id) => (d.tenants || []).find((t) => t.id === id);

/* ---------------------------------------------------------------------------
 * WEBHOOK — must be registered BEFORE express.json (needs the raw body).
 * Captures customer PII automatically after each paid checkout.
 * For Connect direct charges, register this as a *Connect* webhook; the event
 * carries `account` = the vendor's connected account id.
 * ------------------------------------------------------------------------- */
app.post("/api/webhook", express.raw({ type: "application/json" }), (req, res) => {
  let event;
  try {
    if (WEBHOOK_SECRET) {
      event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"], WEBHOOK_SECRET);
    } else {
      event = JSON.parse(req.body.toString()); // dev fallback (no signature check)
    }
  } catch (err) {
    return res.status(400).send(`Webhook error: ${err.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const s = event.data.object;
    const cd = s.customer_details || {};
    const record = {
      capturedAt: new Date().toISOString(),
      vendorAccount: event.account || null,        // which connected account
      sessionId: s.id,
      amountTotal: (s.amount_total || 0) / 100,
      currency: s.currency,
      // The PII — auto-filled by Apple Pay / Google Pay, no typing at the booth:
      name: cd.name || null,
      email: cd.email || null,
      phone: cd.phone || null,
      address: cd.address || null,
      marketingConsent: s.consent && s.consent.promotions === "opt_in",
      customerId: s.customer || null,
    };
    try { fs.appendFileSync(CUSTOMERS_FILE, JSON.stringify(record) + "\n"); } catch (e) {}
    console.log(`CAPTURED  ${record.email || "no-email"}  ${record.name || ""}  $${record.amountTotal}`);
    // TODO (production): write `record` to D1 / your CRM instead of a local file.
  }
  res.json({ received: true });
});

app.use(express.json());
app.use(express.static(__dirname));

/* ---------------------------------------------------------------------------
 * CHECKOUT — direct charge on the vendor's connected account, 5% platform fee,
 * frictionless PII collection (wallets return name/email/phone/address).
 * ------------------------------------------------------------------------- */
app.post("/api/checkout", async (req, res) => {
  try {
    // Accepts EITHER a single item ({productId, quantity})
    // OR a cart ({items:[{productId, quantity}, ...]}) — all from one vendor.
    const { tenant: tenantId, productId, quantity, items } = req.body || {};
    const data = loadData();
    const platform = data.platform || {};
    const tenant = findTenant(data, tenantId);
    if (!tenant) return res.status(404).json({ error: "Unknown vendor." });

    const acct = tenant.stripeAccountId;
    if (!acct || /REPLACE_WITH/.test(acct)) return res.status(400).json({ error: "Vendor has no connected Stripe account yet." });

    // Normalize to a cart list.
    const cart = Array.isArray(items) && items.length
      ? items
      : [{ productId, quantity }];

    const currency = (platform.currency || "USD").toLowerCase();
    // Platform's cut only (e.g. 2.1%). Stripe's 2.9% + $0.30 is billed to the
    // vendor's connected account automatically; do NOT add it here.
    const feePercent = Number(platform.applicationFeePercent || 0);

    const line_items = [];
    let cartTotalCents = 0;
    for (const entry of cart) {
      const product = (tenant.products || []).find((p) => p.id === entry.productId);
      if (!product) return res.status(404).json({ error: `Unknown product: ${entry.productId}` });
      if (product.soldOut) return res.status(409).json({ error: `${product.name} is sold out.` });
      const qty = Math.max(1, Math.min(99, parseInt(entry.quantity, 10) || 1));
      const unitAmount = Math.round(Number(product.price) * 100);
      cartTotalCents += unitAmount * qty;
      line_items.push({
        quantity: qty,
        price_data: {
          currency, unit_amount: unitAmount,
          product_data: { name: product.name, description: product.unit || undefined, images: product.image ? [product.image] : undefined },
        },
      });
    }
    if (!line_items.length) return res.status(400).json({ error: "Empty cart." });

    const applicationFee = Math.round(cartTotalCents * (feePercent / 100));
    const collectShipping = !!platform.collectShipping;
    const firstId = cart[0].productId;

    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        line_items,
        // --- frictionless PII: wallets auto-fill these in one tap ---
        phone_number_collection: { enabled: true },
        billing_address_collection: "auto",
        customer_creation: "always",                 // save a Customer with the details
        consent_collection: { promotions: "auto" },  // marketing opt-in checkbox
        ...(collectShipping ? { shipping_address_collection: { allowed_countries: platform.shippingCountries || ["US"] } } : {}),

        payment_intent_data: applicationFee > 0 ? { application_fee_amount: applicationFee } : undefined,
        success_url: `${PUBLIC_URL}/product.html?t=${encodeURIComponent(tenantId)}&id=${encodeURIComponent(firstId)}&paid=1&s={CHECKOUT_SESSION_ID}`,
        cancel_url: `${PUBLIC_URL}/product.html?t=${encodeURIComponent(tenantId)}&id=${encodeURIComponent(firstId)}`,
      },
      { stripeAccount: acct }
    );

    res.json({ url: session.url });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || "Checkout failed." });
  }
});

// Optional: cash sale record (server-side log; mirror to D1/CRM in production)
app.post("/api/cash", (req, res) => {
  try {
    const { tenant: tenantId, productId, quantity } = req.body || {};
    const data = loadData();
    const tenant = findTenant(data, tenantId);
    const product = tenant && (tenant.products || []).find((p) => p.id === productId);
    if (!product) return res.status(404).json({ error: "Unknown product." });
    const qty = Math.max(1, parseInt(quantity, 10) || 1);
    console.log(`CASH SALE  ${tenant.id}  ${product.id} x${qty}  $${(product.price * qty).toFixed(2)}`);
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ---------------------------------------------------------------------------
 * ADMIN — inventory read/write for admin.html. Guarded by ADMIN_TOKEN.
 * ------------------------------------------------------------------------- */
function requireAdmin(req, res) {
  if (!ADMIN_TOKEN) { res.status(401).json({ error: "Set ADMIN_TOKEN on the server to enable the console." }); return false; }
  if ((req.headers["x-admin-token"] || "") !== ADMIN_TOKEN) { res.status(401).json({ error: "Bad admin token." }); return false; }
  return true;
}

app.get("/api/admin/data", (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json(loadData());
});

app.post("/api/admin/save", (req, res) => {
  if (!requireAdmin(req, res)) return;
  const incoming = req.body;
  if (!incoming || !Array.isArray(incoming.tenants)) return res.status(400).json({ error: "Invalid data." });
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(incoming, null, 2) + "\n");
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Captured customer list for the console (most recent first)
app.get("/api/admin/customers", (req, res) => {
  if (!requireAdmin(req, res)) return;
  let rows = [];
  try {
    rows = fs.readFileSync(CUSTOMERS_FILE, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  } catch (e) {}
  res.json({ customers: rows.reverse() });
});

app.get("/health", (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`Remote POS on ${PUBLIC_URL} (port ${PORT})`);
  if (!ADMIN_TOKEN) console.warn("⚠  ADMIN_TOKEN not set — admin console is disabled until you set it.");
  if (!WEBHOOK_SECRET) console.warn("⚠  STRIPE_WEBHOOK_SECRET not set — PII webhook runs unverified (dev only).");
});
