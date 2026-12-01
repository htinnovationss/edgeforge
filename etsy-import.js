/**
 * Etsy syphon — populate a tenant's inventory from their Etsy shop.
 * ----------------------------------------------------------------
 * Pulls active listings (title, description, price, image) from the
 * Etsy Open API v3 and writes them into products.json under a tenant.
 *
 * Usage:
 *   export ETSY_API_KEY=your_etsy_keystring        # from an Etsy app (developers.etsy.com)
 *   # optional, only needed for private/draft listings or higher rate limits:
 *   export ETSY_OAUTH_TOKEN=your_oauth_access_token
 *
 *   node etsy-import.js --shop "YourShopName" --tenant bluegecko
 *   node etsy-import.js --shopId 12345678 --tenant bluegecko --limit 50
 *
 * Notes:
 *  - Prices from Etsy come as { amount, divisor, currency_code }; real price = amount / divisor.
 *  - Active public listings are readable with just ETSY_API_KEY (x-api-key).
 *  - Re-running updates the tenant's product list in place (matched by Etsy listing id).
 *  - Requires Node 18+ (built-in fetch).
 */

const fs = require("fs");
const path = require("path");

const API = "https://openapi.etsy.com/v3/application";
const KEY = process.env.ETSY_API_KEY;
const TOKEN = process.env.ETSY_OAUTH_TOKEN; // optional
const DATA_FILE = path.join(__dirname, "products.json");

if (!KEY) {
  console.error("Missing ETSY_API_KEY. Create an app at https://developers.etsy.com and copy its keystring.");
  process.exit(1);
}

// --- tiny arg parser -------------------------------------------------------
function arg(name, def) {
  const i = process.argv.indexOf("--" + name);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const SHOP_NAME = arg("shop");
const SHOP_ID = arg("shopId");
const TENANT_ID = arg("tenant");
const LIMIT = Math.min(100, parseInt(arg("limit", "50"), 10) || 50);

if (!TENANT_ID) { console.error("Pass --tenant <id> (which vendor to fill)."); process.exit(1); }
if (!SHOP_NAME && !SHOP_ID) { console.error("Pass --shop <name> or --shopId <number>."); process.exit(1); }

function headers() {
  const h = { "x-api-key": KEY };
  if (TOKEN) h["Authorization"] = "Bearer " + TOKEN;
  return h;
}

async function getJSON(url) {
  const r = await fetch(url, { headers: headers() });
  if (!r.ok) {
    const body = await r.text().catch(() => "");
    throw new Error(`Etsy API ${r.status} on ${url}\n${body}`);
  }
  return r.json();
}

async function resolveShopId() {
  if (SHOP_ID) return SHOP_ID;
  const data = await getJSON(`${API}/shops?shop_name=${encodeURIComponent(SHOP_NAME)}`);
  const shop = (data.results || [])[0];
  if (!shop) throw new Error(`No Etsy shop found for "${SHOP_NAME}".`);
  console.log(`Resolved shop "${SHOP_NAME}" -> shop_id ${shop.shop_id}`);
  return shop.shop_id;
}

function toSlug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 48);
}

async function fetchListings(shopId) {
  // includes=Images returns image URLs inline; state=active for public listings.
  const url = `${API}/shops/${shopId}/listings/active?limit=${LIMIT}&includes=Images`;
  const data = await getJSON(url);
  return data.results || [];
}

function mapListing(l) {
  const p = l.price || {};
  const price = p.amount != null && p.divisor ? p.amount / p.divisor : Number(l.price) || 0;
  const img = (l.images && l.images[0] && (l.images[0].url_570xN || l.images[0].url_fullxfull)) || "";
  return {
    id: `etsy-${l.listing_id}-${toSlug(l.title)}`,
    etsyListingId: l.listing_id,
    name: l.title,
    price: Math.round(price * 100) / 100,
    unit: l.quantity != null ? `${l.quantity} available` : "",
    image: img,
    description: (l.description || "").split("\n").slice(0, 3).join(" ").slice(0, 400),
    soldOut: (l.quantity || 0) <= 0
  };
}

function upsertProducts(tenant, incoming) {
  const existing = tenant.products || [];
  const byEtsy = new Map(existing.filter(p => p.etsyListingId).map(p => [p.etsyListingId, p]));
  const manual = existing.filter(p => !p.etsyListingId); // keep hand-added items
  const merged = [...manual];
  for (const item of incoming) {
    byEtsy.set(item.etsyListingId, item); // overwrite/insert
  }
  for (const p of byEtsy.values()) merged.push(p);
  tenant.products = merged;
  return incoming.length;
}

(async () => {
  try {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    const tenant = (data.tenants || []).find(t => t.id === TENANT_ID);
    if (!tenant) throw new Error(`Tenant "${TENANT_ID}" not found in products.json.`);

    const shopId = await resolveShopId();
    const listings = await fetchListings(shopId);
    const mapped = listings.map(mapListing).filter(p => p.name);
    const n = upsertProducts(tenant, mapped);

    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2) + "\n");
    console.log(`Imported ${n} Etsy listing(s) into tenant "${TENANT_ID}". products.json updated.`);
  } catch (err) {
    console.error("Import failed:\n" + err.message);
    process.exit(1);
  }
})();
