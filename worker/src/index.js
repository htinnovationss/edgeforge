// Multi-tenant Stripe Connect remote-POS backend.
// Cloudflare Worker (ES module). Backed by D1, serves static assets.
// Uses ONLY Workers-runtime APIs (fetch, URL, crypto, etc.).

import {
  createConnectAccountSession,
  createConnectedAccount,
  createCheckoutSession,
  retrieveConnectedAccount,
  verifyWebhook,
} from "./stripe.js";
import { betterAuth } from "better-auth";

// Current Terms of Service version. Must match tos.html (data-tos-version).
// Bump this when you publish materially new Terms to force re-acceptance.
const TOS_VERSION = "2026-08-08-web-1";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

// JSON response helper.
function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...extraHeaders },
  });
}

// Derive a tenant id from the request host (subdomain), or null.
// The default *.workers.dev deploy domain is NOT a vendor subdomain (the first
// label is the Worker name), so we never scope by tenant there.
function tenantFromHost(host) {
  host = String(host || "");
  if (host.endsWith(".workers.dev")) return null;
  const labels = host.split(".");
  if (labels.length > 2 && !["www", "admin", "app"].includes(labels[0])) {
    return labels[0];
  }
  return null;
}

// Simple slug helper (used as a product id fallback).
function slugify(name) {
  return String(name || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function createAuth(env) {
  return betterAuth({
    database: env.DB,
    baseURL: "https://edgeforge.works",
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: ["https://edgeforge.works"],
    emailAndPassword: { enabled: false },
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        disableImplicitSignUp: true,
      },
    },
    account: {
      accountLinking: {
        enabled: true,
        disableImplicitLinking: true,
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    advanced: {
      useSecureCookies: true,
      defaultCookieAttributes: {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
      },
    },
  });
}

function cookieValue(request, name) {
  const cookie = request.headers.get("cookie") || "";
  for (const part of cookie.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

function signupDraftCookie(value, maxAge) {
  return `ew_signup_draft=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function requestIsSameOrigin(request) {
  return request.headers.get("origin") === new URL(request.url).origin;
}

const ETSY_API_ORIGIN = "https://api.etsy.com";
const ETSY_AUTHORIZE_URL = "https://www.etsy.com/oauth/connect";
const ETSY_SCOPES = "listings_r shops_r";
const ETSY_LISTING_STATES = new Set(["active", "inactive", "sold_out", "draft", "expired"]);
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(value) {
  const padded = String(value).replace(/-/g, "+").replace(/_/g, "/").padEnd(
    Math.ceil(String(value).length / 4) * 4,
    "="
  );
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function randomBase64Url(byteLength = 32) {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(byteLength)));
}

async function sha256Base64Url(value) {
  return bytesToBase64Url(
    new Uint8Array(await crypto.subtle.digest("SHA-256", textEncoder.encode(value)))
  );
}

async function etsyEncryptionKey(env) {
  if (!env.ETSY_TOKEN_ENCRYPTION_KEY) {
    throw new Error("Etsy token encryption is not configured.");
  }
  let raw;
  try {
    raw = base64UrlToBytes(env.ETSY_TOKEN_ENCRYPTION_KEY);
  } catch (_error) {
    throw new Error("ETSY_TOKEN_ENCRYPTION_KEY must be base64url encoded.");
  }
  if (raw.byteLength !== 32) {
    throw new Error("ETSY_TOKEN_ENCRYPTION_KEY must decode to exactly 32 bytes.");
  }
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function encryptEtsySecret(env, plaintext, context) {
  const key = await etsyEncryptionKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: textEncoder.encode(context) },
    key,
    textEncoder.encode(plaintext)
  );
  return `v1.${bytesToBase64Url(iv)}.${bytesToBase64Url(new Uint8Array(ciphertext))}`;
}

async function decryptEtsySecret(env, packed, context) {
  const [version, ivValue, ciphertextValue] = String(packed || "").split(".");
  if (version !== "v1" || !ivValue || !ciphertextValue) {
    throw new Error("Stored Etsy credentials are invalid.");
  }
  const key = await etsyEncryptionKey(env);
  const plaintext = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: base64UrlToBytes(ivValue),
      additionalData: textEncoder.encode(context),
    },
    key,
    base64UrlToBytes(ciphertextValue)
  );
  return textDecoder.decode(plaintext);
}

function requireEtsyConfig(env) {
  const clientId = String(env.ETSY_CLIENT_ID || "").trim();
  const apiKey = String(env.ETSY_API_KEY || "").trim();
  const redirectUri = String(env.ETSY_REDIRECT_URI || "").trim();
  if (!clientId || !apiKey || !redirectUri || !env.ETSY_TOKEN_ENCRYPTION_KEY) {
    throw new Error("Etsy OAuth is not configured.");
  }
  let redirect;
  try {
    redirect = new URL(redirectUri);
  } catch (_error) {
    throw new Error("ETSY_REDIRECT_URI is invalid.");
  }
  if (redirect.protocol !== "https:") {
    throw new Error("ETSY_REDIRECT_URI must use HTTPS.");
  }
  return { clientId, apiKey, redirectUri: redirect.toString() };
}

class EtsyApiError extends Error {
  constructor(status) {
    super(`Etsy request failed (HTTP ${status}).`);
    this.status = status;
  }
}

async function etsyJson(env, path, accessToken, init = {}) {
  const config = requireEtsyConfig(env);
  if (!path.startsWith("/v3/")) throw new Error("Invalid Etsy API path.");
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("x-api-key", config.apiKey);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  const response = await fetch(`${ETSY_API_ORIGIN}${path}`, { ...init, headers });
  if (!response.ok) throw new EtsyApiError(response.status);
  return response.json();
}

async function exchangeEtsyToken(env, params) {
  const config = requireEtsyConfig(env);
  const response = await fetch(`${ETSY_API_ORIGIN}/v3/public/oauth/token`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
      "x-api-key": config.apiKey,
    },
    body: new URLSearchParams(params),
  });
  if (!response.ok) throw new EtsyApiError(response.status);
  const token = await response.json();
  if (!token.access_token || !token.refresh_token || !Number.isFinite(Number(token.expires_in))) {
    throw new Error("Etsy returned an invalid OAuth token response.");
  }
  return token;
}

async function saveEtsyTokens(env, tenantId, token, details = {}) {
  const accessCipher = await encryptEtsySecret(env, token.access_token, `${tenantId}:access`);
  const refreshCipher = await encryptEtsySecret(env, token.refresh_token, `${tenantId}:refresh`);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + Number(token.expires_in) * 1000).toISOString();
  await env.DB.prepare(
    `INSERT INTO etsy_connections
       (tenant_id, etsy_user_id, shop_id, shop_name, shop_json, access_token_cipher,
        refresh_token_cipher, expires_at, scopes, connected_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(tenant_id) DO UPDATE SET
       etsy_user_id=COALESCE(excluded.etsy_user_id, etsy_connections.etsy_user_id),
       shop_id=COALESCE(excluded.shop_id, etsy_connections.shop_id),
       shop_name=COALESCE(excluded.shop_name, etsy_connections.shop_name),
       shop_json=COALESCE(excluded.shop_json, etsy_connections.shop_json),
       access_token_cipher=excluded.access_token_cipher,
       refresh_token_cipher=excluded.refresh_token_cipher,
       expires_at=excluded.expires_at,
       scopes=excluded.scopes,
       updated_at=excluded.updated_at`
  )
    .bind(
      tenantId,
      details.userId || null,
      details.shopId || null,
      details.shopName || null,
      details.shop ? JSON.stringify(details.shop) : null,
      accessCipher,
      refreshCipher,
      expiresAt,
      token.scope || ETSY_SCOPES,
      now.toISOString(),
      now.toISOString()
    )
    .run();
  return { expiresAt };
}

async function etsyAccessToken(env, connection) {
  const tenantId = connection.tenant_id;
  if (Date.parse(connection.expires_at || "") > Date.now() + 5 * 60 * 1000) {
    return decryptEtsySecret(env, connection.access_token_cipher, `${tenantId}:access`);
  }
  const refreshToken = await decryptEtsySecret(
    env,
    connection.refresh_token_cipher,
    `${tenantId}:refresh`
  );
  const config = requireEtsyConfig(env);
  const token = await exchangeEtsyToken(env, {
    grant_type: "refresh_token",
    client_id: config.clientId,
    refresh_token: refreshToken,
  });
  await saveEtsyTokens(env, tenantId, token);
  return token.access_token;
}

function cleanText(value, maxLength) {
  return String(value ?? "").trim().slice(0, maxLength);
}

function stripeSetupSummary(account) {
  const capabilities = account?.configuration?.merchant?.capabilities || {};
  const cardPayments = capabilities?.card_payments?.status || "inactive";
  const payouts = capabilities?.stripe_balance?.payouts?.status || "inactive";
  const requirements = account?.requirements || {};
  const futureRequirements = account?.future_requirements || {};
  return {
    accountId: account?.id || null,
    cardPayments,
    payouts,
    ready: cardPayments === "active" && payouts === "active",
    requirementsStatus: requirements?.summary?.minimum_deadline?.status || null,
    futureRequirementsStatus: futureRequirements?.summary?.minimum_deadline?.status || null,
  };
}

async function vendorStripeSummary(env, tenant) {
  const accountId = tenant?.stripe_account_id;
  if (!accountId || /REPLACE_WITH/.test(accountId)) {
    return {
      accountId: null,
      cardPayments: "not_started",
      payouts: "not_started",
      ready: false,
      requirementsStatus: null,
      futureRequirementsStatus: null,
    };
  }
  const account = await retrieveConnectedAccount(env.STRIPE_SECRET_KEY, accountId);
  return stripeSetupSummary(account);
}

async function etsyEnabledForTenant(env, tenantId) {
  const row = await env.DB.prepare("SELECT etsy_enabled FROM tenants WHERE id=?")
    .bind(tenantId)
    .first();
  return !!row?.etsy_enabled;
}

function validateVendorInventory(body) {
  if (!Array.isArray(body.products)) return { error: "Products must be an array." };
  if (body.products.length > 500) return { error: "Inventory is limited to 500 products." };
  const ids = new Set();
  const products = [];
  for (const raw of body.products) {
    const name = cleanText(raw?.name, 160);
    const id = cleanText(raw?.id || slugify(name), 80);
    const price = Number(raw?.price);
    const image = cleanText(raw?.image, 2000);
    if (!name) return { error: "Every product needs a name." };
    if (!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(id)) return { error: `Invalid product id: ${id}` };
    if (ids.has(id)) return { error: `Duplicate product id: ${id}` };
    if (!Number.isFinite(price) || price < 0 || price > 999999.99) {
      return { error: `Invalid price for ${name}.` };
    }
    if (image) {
      try {
        const imageUrl = new URL(image);
        if (!['http:', 'https:'].includes(imageUrl.protocol)) throw new Error();
      } catch (_error) {
        return { error: `Invalid image URL for ${name}.` };
      }
    }
    const etsyListingId = raw?.etsyListingId == null ? null : Number(raw.etsyListingId);
    if (etsyListingId != null && (!Number.isSafeInteger(etsyListingId) || etsyListingId <= 0)) {
      return { error: `Invalid Etsy listing id for ${name}.` };
    }
    ids.add(id);
    products.push({
      id,
      name,
      price: Math.round(price * 100) / 100,
      unit: cleanText(raw?.unit, 120),
      image,
      description: cleanText(raw?.description, 4000),
      soldOut: !!raw?.soldOut,
      etsyListingId,
    });
  }
  const tagline = cleanText(body.tagline, 240);
  const accent = cleanText(body.accent, 20);
  if (accent && !/^#[0-9a-f]{6}$/i.test(accent)) {
    return { error: "Accent must be a six-digit hex color." };
  }
  return { products, tagline, accent: accent || null };
}

function etsyMoney(value) {
  if (value && typeof value === "object" && Number(value.divisor)) {
    return Number(value.amount || 0) / Number(value.divisor);
  }
  return Number(value) || 0;
}

function etsyProduct(listing, existingId, position) {
  const listingId = Number(listing.listing_id);
  const images = Array.isArray(listing.images) ? listing.images : [];
  const firstImage = images[0] || {};
  const quantity = Math.max(0, Number(listing.quantity) || 0);
  return {
    id: existingId || `etsy-${listingId}`,
    listingId,
    name: cleanText(listing.title, 160) || `Etsy listing ${listingId}`,
    price: Math.round(etsyMoney(listing.price) * 100) / 100,
    unit: quantity ? `${quantity} available` : "",
    image: cleanText(firstImage.url_fullxfull || firstImage.url_570xN, 2000),
    description: cleanText(listing.description, 4000),
    soldOut: listing.state !== "active" || quantity <= 0,
    position,
  };
}

// Build the catalog object shaped exactly like the app's products.json.
// When includeSecret is false, stripeAccountId is omitted from tenants.
async function buildCatalog(env, tenantId /* optional */, includeSecret /* bool */) {
  // Platform row (id = 1).
  const platform =
    (await env.DB.prepare("SELECT * FROM platform WHERE id=1").first()) || {};

  // Tenants (all, or a single one when tenantId is given).
  let tenantRows;
  if (tenantId) {
    tenantRows = (
      await env.DB.prepare("SELECT * FROM tenants WHERE id=?").bind(tenantId).all()
    ).results;
  } else {
    tenantRows = (await env.DB.prepare("SELECT * FROM tenants").all()).results;
  }
  tenantRows = tenantRows || [];

  const tenants = [];
  for (const t of tenantRows) {
    const products = (
      await env.DB.prepare(
        "SELECT * FROM products WHERE tenant_id=? ORDER BY position, rowid"
      )
        .bind(t.id)
        .all()
    ).results || [];

    const tenantObj = {
      id: t.id,
      name: t.name,
      tagline: t.tagline,
      accent: t.accent,
      products: products.map((p) => ({
        id: p.id,
        name: p.name,
        price: p.price,
        unit: p.unit,
        image: p.image,
        description: p.description,
        soldOut: !!p.sold_out,
        etsyListingId: p.etsy_listing_id,
      })),
    };

    // Only expose the connected Stripe account id to trusted (admin) callers.
    if (includeSecret) {
      tenantObj.stripeAccountId = t.stripe_account_id;
      tenantObj.contactEmail = t.contact_email || null;
      tenantObj.etsyEnabled = !!t.etsy_enabled;
    }

    tenants.push(tenantObj);
  }

  return {
    platform: {
      name: platform.name,
      applicationFeePercent: platform.application_fee_percent,
      currency: platform.currency,
      baseDomain: platform.base_domain,
      collectShipping: !!platform.collect_shipping,
    },
    tenants,
  };
}

// Admin gate. Returns {ok:true} or {ok:false, res}.
function requireAdmin(request, env) {
  if (!env.ADMIN_TOKEN) {
    return {
      ok: false,
      res: json({ error: "Set ADMIN_TOKEN to enable the console." }, 401),
    };
  }
  if (request.headers.get("x-admin-token") !== env.ADMIN_TOKEN) {
    return { ok: false, res: json({ error: "Bad admin token." }, 401) };
  }
  return { ok: true };
}

// SHA-256 hex of a string (Web Crypto).
async function sha256hex(input) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Per-vendor console gate. The caller must present a vendor console token
// (Bearer or x-vendor-token) that maps to exactly one tenant. Platform-admin
// credentials deliberately cannot impersonate a vendor console.
async function requireVendor(request, env, bodyTenant) {
  const auth = request.headers.get("authorization") || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  const raw = (m ? m[1] : request.headers.get("x-vendor-token") || "").trim();
  if (raw) {
    const hash = await sha256hex(raw);
    const row = await env.DB.prepare(
      "SELECT tenant_id FROM vendor_consoles WHERE token_hash=?"
    )
      .bind(hash)
      .first();
    if (!row) return { ok: false, res: json({ error: "Unauthorized console." }, 401) };

    try {
      await env.DB.prepare("UPDATE vendor_consoles SET last_seen=? WHERE tenant_id=?")
        .bind(new Date().toISOString(), row.tenant_id)
        .run();
    } catch (_e) {}

    return { ok: true, tenantId: row.tenant_id, authMode: "legacy" };
  }

  try {
    const session = await createAuth(env).api.getSession({ headers: request.headers });
    if (session?.user?.id) {
      const membership = await env.DB.prepare(
        `SELECT tenant_id, role FROM tenant_memberships
         WHERE user_id=? ORDER BY created_at LIMIT 1`
      )
        .bind(session.user.id)
        .first();
      if (membership) {
        return {
          ok: true,
          tenantId: membership.tenant_id,
          userId: session.user.id,
          role: membership.role,
          authMode: "session",
        };
      }
    }
  } catch (_error) {
    // The legacy token path remains usable during the staged auth migration.
  }

  return { ok: false, res: json({ error: "Sign in to access this vendor console." }, 401) };
}

async function availableTenantId(env, name) {
  const base = (slugify(name) || "shop").slice(0, 32);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const suffix = attempt === 0 ? "" : `-${randomBase64Url(4).toLowerCase().replace(/_/g, "x")}`;
    const candidate = `${base.slice(0, 40 - suffix.length)}${suffix}`;
    const exists = await env.DB.prepare("SELECT id FROM tenants WHERE id=?")
      .bind(candidate)
      .first();
    if (!exists) return candidate;
  }
  throw new Error("A unique shop address could not be created.");
}

/* ------------------------------------------------------------------ */
/* Worker                                                              */
/* ------------------------------------------------------------------ */

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method;

    /* --- Social authentication: Google via Better Auth ---------- */
    if (pathname.startsWith("/api/auth/")) {
      if (!env.BETTER_AUTH_SECRET || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
        return json({ error: "Social sign-in is not configured." }, 503);
      }
      return createAuth(env).handler(request);
    }

    if (method === "POST" && pathname === "/api/signup/draft") {
      if (!requestIsSameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
      const body = await request.json().catch(() => ({}));
      const shopName = cleanText(body.shopName, 160);
      const contactName = cleanText(body.contactName, 160);
      const businessEmail = cleanText(body.businessEmail, 254).toLowerCase();
      const phone = cleanText(body.phone, 40) || null;
      const accent = cleanText(body.accent || "#16735b", 20);
      if (!shopName || !contactName) {
        return json({ error: "Shop name and contact name are required." }, 400);
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail)) {
        return json({ error: "Enter a valid business email." }, 400);
      }
      if (!/^#[0-9a-f]{6}$/i.test(accent)) {
        return json({ error: "Accent must be a six-digit hex color." }, 400);
      }
      if (body.acceptedTerms !== true) {
        return json({ error: "Accept the Terms of Service to continue." }, 400);
      }

      const token = randomBase64Url(32);
      const tokenHash = await sha256hex(token);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 15 * 60 * 1000);
      await env.DB.batch([
        env.DB.prepare("DELETE FROM signup_drafts WHERE expires_at < ? AND consumed_at IS NULL")
          .bind(now.toISOString()),
        env.DB.prepare(
          `INSERT INTO signup_drafts
             (token_hash, shop_name, contact_name, business_email, phone, accent,
              etsy_enabled, tos_version, tos_accepted_at, created_at, expires_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          tokenHash,
          shopName,
          contactName,
          businessEmail,
          phone,
          accent,
          body.etsyEnabled ? 1 : 0,
          TOS_VERSION,
          now.toISOString(),
          now.toISOString(),
          expiresAt.toISOString()
        ),
      ]);
      return json(
        { ok: true, expiresAt: expiresAt.toISOString() },
        201,
        { "Set-Cookie": signupDraftCookie(token, 15 * 60) }
      );
    }

    if (method === "POST" && pathname === "/api/signup/complete") {
      if (!requestIsSameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
      const auth = createAuth(env);
      const session = await auth.api.getSession({ headers: request.headers });
      if (!session?.user?.id) return json({ error: "Complete Google sign-in first." }, 401);

      const existingMembership = await env.DB.prepare(
        "SELECT tenant_id FROM tenant_memberships WHERE user_id=? LIMIT 1"
      ).bind(session.user.id).first();
      if (existingMembership) {
        return json(
          { error: "This Google account already has an EdgeForge Works shop.", code: "ACCOUNT_EXISTS" },
          409,
          { "Set-Cookie": signupDraftCookie("", 0) }
        );
      }

      const token = cookieValue(request, "ew_signup_draft");
      if (!token) return json({ error: "Your signup session expired. Start again." }, 409);
      const tokenHash = await sha256hex(token);
      const draft = await env.DB.prepare(
        "SELECT * FROM signup_drafts WHERE token_hash=?"
      ).bind(tokenHash).first();
      if (!draft || Date.parse(draft.expires_at) <= Date.now() || draft.consumed_at) {
        return json(
          { error: "Your signup session expired. Start again." },
          409,
          { "Set-Cookie": signupDraftCookie("", 0) }
        );
      }

      const tenantId = await availableTenantId(env, draft.shop_name);
      const now = new Date().toISOString();
      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO tenants
             (id, name, tagline, accent, stripe_account_id, contact_email, etsy_enabled)
           VALUES (?, ?, NULL, ?, NULL, ?, ?)`
        ).bind(
          tenantId,
          draft.shop_name,
          draft.accent || "#16735b",
          draft.business_email,
          draft.etsy_enabled ? 1 : 0
        ),
        env.DB.prepare(
          `INSERT INTO vendor_profiles (user_id, contact_name, phone, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?)`
        ).bind(session.user.id, draft.contact_name, draft.phone || null, now, now),
        env.DB.prepare(
          `INSERT INTO tenant_memberships (user_id, tenant_id, role, created_at)
           VALUES (?, ?, 'owner', ?)`
        ).bind(session.user.id, tenantId, now),
        env.DB.prepare(
          `UPDATE signup_drafts
           SET consumed_at=?, provisioned_user_id=?, provisioned_tenant_id=?
           WHERE token_hash=? AND consumed_at IS NULL`
        ).bind(now, session.user.id, tenantId, tokenHash),
        env.DB.prepare(
          `INSERT INTO tos_acceptances
             (accepted_at, tos_version, tenant_id, device_id, device_label)
           VALUES (?, ?, ?, ?, ?)`
        ).bind(now, draft.tos_version, tenantId, `user:${session.user.id}`, "Google signup"),
      ]);
      return json(
        { ok: true, tenantId },
        201,
        { "Set-Cookie": signupDraftCookie("", 0) }
      );
    }

    if (method === "GET" && pathname === "/api/me") {
      const session = await createAuth(env).api.getSession({ headers: request.headers });
      if (!session?.user?.id) return json({ user: null, tenant: null });
      const membership = await env.DB.prepare(
        `SELECT m.tenant_id, m.role, t.name, t.contact_email, t.etsy_enabled
         FROM tenant_memberships m JOIN tenants t ON t.id=m.tenant_id
         WHERE m.user_id=? ORDER BY m.created_at LIMIT 1`
      ).bind(session.user.id).first();
      return json({
        user: {
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          image: session.user.image || null,
        },
        tenant: membership ? {
          id: membership.tenant_id,
          name: membership.name,
          contactEmail: membership.contact_email || "",
          etsyEnabled: !!membership.etsy_enabled,
          role: membership.role,
        } : null,
      });
    }

    /* --- 1) Stripe webhook: register / capture PII ---------------- */
    if (method === "POST" && pathname === "/api/webhook") {
      const rawBody = await request.text();
      const sig = request.headers.get("stripe-signature");

      let event;
      if (env.STRIPE_WEBHOOK_SECRET) {
        try {
          event = await verifyWebhook(rawBody, sig, env.STRIPE_WEBHOOK_SECRET);
        } catch (err) {
          return new Response("bad sig", { status: 400 });
        }
      } else {
        // Dev mode: trust the body.
        event = JSON.parse(rawBody);
      }

      if (event && event.type === "checkout.session.completed") {
        const s = event.data.object;
        const cd = s.customer_details || {};

        await env.DB.prepare(
          `INSERT OR IGNORE INTO customers
             (captured_at, vendor_account, tenant_id, session_id, amount_total,
              currency, name, email, phone, address_json, marketing_consent, stripe_customer)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            new Date().toISOString(),
            event.account || null,
            (s.metadata && s.metadata.tenant_id) || null,
            s.id,
            (s.amount_total || 0) / 100,
            s.currency,
            cd.name || null,
            cd.email || null,
            cd.phone || null,
            JSON.stringify(cd.address || null),
            s.consent && s.consent.promotions === "opt_in" ? 1 : 0,
            s.customer || null
          )
          .run();
      }

      return json({ received: true });
    }

    /* --- 2) Create a Stripe Checkout session ---------------------- */
    if (method === "POST" && pathname === "/api/checkout") {
      const body = await request.json();

      const platform =
        (await env.DB.prepare("SELECT * FROM platform WHERE id=1").first()) || {};
      const tenant = await env.DB.prepare("SELECT * FROM tenants WHERE id=?")
        .bind(body.tenant)
        .first();

      if (!tenant) return json({ error: "Unknown vendor." }, 404);

      const acct = tenant.stripe_account_id;
      if (!acct || /REPLACE_WITH/.test(acct)) {
        return json(
          { error: "Vendor has no connected Stripe account yet." },
          400
        );
      }

      const currency = (platform.currency || "USD").toLowerCase();
      // Platform's cut only (e.g. 2.1%). Stripe's 2.9% + $0.30 is billed to the
      // vendor's connected account automatically; do NOT add it here.
      const feePercent = platform.application_fee_percent || 0;

      // Normalize request into a cart array.
      const cart = Array.isArray(body.items)
        ? body.items
        : [{ productId: body.productId, quantity: body.quantity }];

      const line_items = [];
      let cartTotalCents = 0;

      for (const entry of cart) {
        const product = await env.DB.prepare(
          "SELECT * FROM products WHERE tenant_id=? AND id=?"
        )
          .bind(tenant.id, entry.productId)
          .first();

        if (!product) {
          return json({ error: `Unknown product: ${entry.productId}` }, 404);
        }
        if (product.sold_out) {
          return json({ error: `${product.name} is sold out.` }, 409);
        }

        // Clamp quantity to 1..99.
        let qty = parseInt(entry.quantity, 10);
        if (!Number.isFinite(qty)) qty = 1;
        qty = Math.max(1, Math.min(99, qty));

        const unitAmount = Math.round(product.price * 100);
        cartTotalCents += unitAmount * qty;

        line_items.push({
          quantity: qty,
          price_data: {
            currency,
            unit_amount: unitAmount,
            product_data: {
              name: product.name,
              description: product.unit || undefined,
              images: product.image ? [product.image] : undefined,
            },
          },
        });
      }

      const applicationFee = Math.round((cartTotalCents * feePercent) / 100);

      const origin = env.PUBLIC_URL
        ? env.PUBLIC_URL.replace(/\/$/, "")
        : new URL(request.url).origin;
      const firstId = cart[0].productId;

      const params = {
        mode: "payment",
        line_items,
        phone_number_collection: { enabled: true },
        // Email and name are native Checkout fields; require phone and billing
        // address so the completed-session webhook can store a useful customer
        // record for the platform and vendor relationship.
        billing_address_collection: "required",
        customer_creation: "always",
        consent_collection: { promotions: "auto" },
        ...(platform.collect_shipping
          ? { shipping_address_collection: { allowed_countries: ["US"] } }
          : {}),
        metadata: { tenant_id: tenant.id },
        payment_intent_data:
          applicationFee > 0
            ? {
                application_fee_amount: applicationFee,
                metadata: { tenant_id: tenant.id },
              }
            : { metadata: { tenant_id: tenant.id } },
        success_url: `${origin}/product.html?t=${encodeURIComponent(
          tenant.id
        )}&id=${encodeURIComponent(firstId)}&paid=1&s={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/product.html?t=${encodeURIComponent(
          tenant.id
        )}&id=${encodeURIComponent(firstId)}`,
      };

      try {
        const session = await createCheckoutSession(
          env.STRIPE_SECRET_KEY,
          acct,
          params
        );
        return json({
          id: session.id,
          url: session.url,
          amountTotal: cartTotalCents,
          expiresAt: session.expires_at
            ? new Date(session.expires_at * 1000).toISOString()
            : null,
        });
      } catch (err) {
        return json({ error: err.message }, 500);
      }
    }

    /* --- 3) Admin: full catalog (with secrets) -------------------- */
    if (method === "GET" && pathname === "/api/admin/data") {
      const gate = requireAdmin(request, env);
      if (!gate.ok) return gate.res;
      return json(await buildCatalog(env, null, /* includeSecret */ true));
    }

    /* --- Admin: targeted platform configuration ------------------ */
    if (method === "PATCH" && pathname === "/api/admin/platform") {
      const gate = requireAdmin(request, env);
      if (!gate.ok) return gate.res;
      const body = await request.json().catch(() => ({}));
      const name = cleanText(body.name, 120);
      const currency = cleanText(body.currency, 3).toUpperCase();
      const fee = Number(body.applicationFeePercent);
      const baseDomain = cleanText(body.baseDomain, 255).toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");
      if (!name) return json({ error: "Platform name is required." }, 400);
      if (!/^[A-Z]{3}$/.test(currency)) return json({ error: "Currency must be a three-letter code." }, 400);
      if (!Number.isFinite(fee) || fee < 0 || fee > 25) return json({ error: "Application fee must be between 0 and 25 percent." }, 400);
      if (baseDomain && !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(baseDomain)) {
        return json({ error: "Base domain is invalid." }, 400);
      }
      await env.DB.prepare(
        `INSERT INTO platform (id, name, currency, application_fee_percent, base_domain, collect_shipping)
         VALUES (1, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name=excluded.name, currency=excluded.currency,
           application_fee_percent=excluded.application_fee_percent,
           base_domain=excluded.base_domain, collect_shipping=excluded.collect_shipping`
      ).bind(name, currency, Math.round(fee * 100) / 100, baseDomain, body.collectShipping ? 1 : 0).run();
      return json({ ok: true });
    }

    /* --- Admin: targeted vendor creation/update ------------------ */
    if (method === "POST" && pathname === "/api/admin/vendors") {
      const gate = requireAdmin(request, env);
      if (!gate.ok) return gate.res;
      const body = await request.json().catch(() => ({}));
      const id = cleanText(body.id, 80).toLowerCase();
      const name = cleanText(body.name, 160);
      const accent = cleanText(body.accent, 20) || "#16735b";
      const stripeAccountId = cleanText(body.stripeAccountId, 255) || null;
      if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)) return json({ error: "Vendor ID must be a lowercase URL slug." }, 400);
      if (!name) return json({ error: "Vendor name is required." }, 400);
      if (!/^#[0-9a-f]{6}$/i.test(accent)) return json({ error: "Accent must be a six-digit hex color." }, 400);
      if (stripeAccountId && !/^acct_[A-Za-z0-9]+$/.test(stripeAccountId)) return json({ error: "Stripe account ID is invalid." }, 400);
      try {
        await env.DB.prepare(
          "INSERT INTO tenants (id, name, tagline, accent, stripe_account_id) VALUES (?, ?, ?, ?, ?)"
        ).bind(id, name, cleanText(body.tagline, 240) || null, accent, stripeAccountId).run();
        return json({ ok: true, id }, 201);
      } catch (error) {
        return json({ error: String(error.message || "").includes("UNIQUE") ? "That vendor ID already exists." : "Vendor could not be created." }, 409);
      }
    }

    const adminVendorMatch = pathname.match(/^\/api\/admin\/vendors\/([a-z0-9][a-z0-9-]{0,79})$/);
    if (method === "PATCH" && adminVendorMatch) {
      const gate = requireAdmin(request, env);
      if (!gate.ok) return gate.res;
      const body = await request.json().catch(() => ({}));
      const id = adminVendorMatch[1];
      const current = await env.DB.prepare("SELECT * FROM tenants WHERE id=?").bind(id).first();
      if (!current) return json({ error: "Unknown vendor." }, 404);
      const name = body.name == null ? current.name : cleanText(body.name, 160);
      const tagline = body.tagline == null ? current.tagline : cleanText(body.tagline, 240);
      const accent = body.accent == null ? current.accent : cleanText(body.accent, 20);
      const stripeAccountId = body.stripeAccountId == null ? current.stripe_account_id : (cleanText(body.stripeAccountId, 255) || null);
      if (!name) return json({ error: "Vendor name is required." }, 400);
      if (accent && !/^#[0-9a-f]{6}$/i.test(accent)) return json({ error: "Accent must be a six-digit hex color." }, 400);
      if (stripeAccountId && !/^acct_[A-Za-z0-9]+$/.test(stripeAccountId)) return json({ error: "Stripe account ID is invalid." }, 400);
      await env.DB.prepare(
        "UPDATE tenants SET name=?, tagline=?, accent=?, stripe_account_id=? WHERE id=?"
      ).bind(name, tagline || null, accent || null, stripeAccountId, id).run();
      return json({ ok: true, id });
    }

    /* --- Legacy destructive catalog replacement is retired ------- */
    if (method === "POST" && pathname === "/api/admin/save") {
      const gate = requireAdmin(request, env);
      if (!gate.ok) return gate.res;
      return json({ error: "Legacy full-catalog replacement is disabled. Use targeted platform and vendor routes." }, 410);
    }

    /* --- 6) Admin: captured customers ----------------------------- */
    if (method === "GET" && pathname === "/api/admin/customers") {
      const gate = requireAdmin(request, env);
      if (!gate.ok) return gate.res;

      const rows =
        (await env.DB.prepare(
          "SELECT * FROM customers ORDER BY id DESC LIMIT 500"
        ).all()).results || [];
      return json({ customers: rows });
    }

    /* --- 7) Public catalog (products.json) ------------------------ */
    if (method === "GET" && pathname === "/products.json") {
      const tenantId = tenantFromHost(url.hostname);
      const catalog = await buildCatalog(env, tenantId, /* includeSecret */ false);
      return new Response(JSON.stringify(catalog), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      });
    }

    /* --- Public product projection for embeds ------------------- */
    if (method === "GET" && pathname === "/api/public/product") {
      const tenantId = cleanText(url.searchParams.get("tenant"), 80);
      const productId = cleanText(url.searchParams.get("product"), 80);
      const validId = /^[a-z0-9][a-z0-9_-]{0,79}$/;
      if (!validId.test(tenantId) || !validId.test(productId)) {
        return json({ error: "Invalid product link." }, 400, {
          "Cache-Control": "no-store",
        });
      }

      const row = await env.DB.prepare(
        `SELECT t.id AS tenant_id, t.name AS tenant_name, t.tagline, t.accent,
                p.id AS product_id, p.name, p.price, p.unit, p.image,
                p.description, p.sold_out
         FROM products p
         JOIN tenants t ON t.id=p.tenant_id
         WHERE p.tenant_id=? AND p.id=?`
      )
        .bind(tenantId, productId)
        .first();

      if (!row) {
        return json({ error: "This product is no longer available." }, 404, {
          "Cache-Control": "no-store",
        });
      }

      const platform =
        (await env.DB.prepare("SELECT currency FROM platform WHERE id=1").first()) || {};
      return json(
        {
          tenant: {
            id: row.tenant_id,
            name: row.tenant_name,
            tagline: row.tagline || "",
            accent: /^#[0-9a-f]{6}$/i.test(row.accent || "")
              ? row.accent
              : "#16735b",
          },
          product: {
            id: row.product_id,
            name: row.name,
            price: Number(row.price) || 0,
            unit: row.unit || "",
            image: row.image || "",
            description: row.description || "",
            soldOut: !!row.sold_out,
          },
          currency: platform.currency || "USD",
        },
        200,
        { "Cache-Control": "public, max-age=30, stale-while-revalidate=60" }
      );
    }

    /* --- Vendor console: read own catalog (scoped) --------------- */
    if (method === "GET" && pathname === "/api/vendor/data") {
      const gate = await requireVendor(request, env, null);
      if (!gate.ok) return gate.res;
      // Vendor inventory credentials must never grant control of payment routing.
      const data = await buildCatalog(env, gate.tenantId, /* includeSecret */ false);
      const tenant = (data.tenants || [])[0] || null;
      if (tenant) {
        const privateConfig = await env.DB.prepare(
          "SELECT etsy_enabled FROM tenants WHERE id=?"
        ).bind(gate.tenantId).first();
        tenant.etsyEnabled = !!privateConfig?.etsy_enabled;
      }
      return json({ platform: data.platform, tenant });
    }

    /* --- Vendor setup: site-owned shop and integration preferences */
    if (method === "GET" && pathname === "/api/vendor/setup") {
      const gate = await requireVendor(request, env, null);
      if (!gate.ok) return gate.res;
      const tenant = await env.DB.prepare("SELECT * FROM tenants WHERE id=?")
        .bind(gate.tenantId)
        .first();
      if (!tenant) return json({ error: "Unknown vendor." }, 404);
      let stripe;
      let stripeError = null;
      try {
        stripe = await vendorStripeSummary(env, tenant);
      } catch (error) {
        stripe = {
          accountId: tenant.stripe_account_id || null,
          cardPayments: "unknown",
          payouts: "unknown",
          ready: false,
          requirementsStatus: null,
          futureRequirementsStatus: null,
        };
        stripeError = cleanText(error?.message || "Stripe status is unavailable.", 240);
      }
      return json({
        tenant: {
          id: tenant.id,
          name: tenant.name,
          tagline: tenant.tagline || "",
          accent: tenant.accent || "#16735b",
          contactEmail: tenant.contact_email || "",
          etsyEnabled: !!tenant.etsy_enabled,
        },
        stripe,
        stripeError,
        publishableKey: String(env.STRIPE_PUBLISHABLE_KEY || ""),
      });
    }

    if (method === "PATCH" && pathname === "/api/vendor/setup") {
      const body = await request.json().catch(() => ({}));
      const gate = await requireVendor(request, env, body.tenant);
      if (!gate.ok) return gate.res;
      const current = await env.DB.prepare("SELECT * FROM tenants WHERE id=?")
        .bind(gate.tenantId)
        .first();
      if (!current) return json({ error: "Unknown vendor." }, 404);
      const name = body.name == null ? current.name : cleanText(body.name, 160);
      const contactEmail = body.contactEmail == null
        ? (current.contact_email || "")
        : cleanText(body.contactEmail, 254).toLowerCase();
      const accent = body.accent == null ? current.accent : cleanText(body.accent, 20);
      const etsyEnabled = body.etsyEnabled == null
        ? !!current.etsy_enabled
        : !!body.etsyEnabled;
      if (!name) return json({ error: "Shop name is required." }, 400);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
        return json({ error: "A valid business email is required." }, 400);
      }
      if (accent && !/^#[0-9a-f]{6}$/i.test(accent)) {
        return json({ error: "Accent must be a six-digit hex color." }, 400);
      }
      const updates = [env.DB.prepare(
        "UPDATE tenants SET name=?, contact_email=?, accent=?, etsy_enabled=? WHERE id=?"
      ).bind(name, contactEmail, accent || "#16735b", etsyEnabled ? 1 : 0, gate.tenantId)];
      // Turning the integration off is also a disconnect. Imported products
      // remain in inventory, while Etsy credentials and private cached data go.
      if (current.etsy_enabled && !etsyEnabled) {
        updates.push(
          env.DB.prepare("DELETE FROM etsy_oauth_states WHERE tenant_id=?").bind(gate.tenantId),
          env.DB.prepare("DELETE FROM etsy_connections WHERE tenant_id=?").bind(gate.tenantId),
          env.DB.prepare("DELETE FROM etsy_listing_data WHERE tenant_id=?").bind(gate.tenantId)
        );
      }
      await env.DB.batch(updates);
      return json({ ok: true, etsyEnabled });
    }

    /* --- Vendor Stripe Connect: account + embedded onboarding ---- */
    if (method === "POST" && pathname === "/api/vendor/stripe/account") {
      const body = await request.json().catch(() => ({}));
      const gate = await requireVendor(request, env, body.tenant);
      if (!gate.ok) return gate.res;
      const tenant = await env.DB.prepare("SELECT * FROM tenants WHERE id=?")
        .bind(gate.tenantId)
        .first();
      if (!tenant) return json({ error: "Unknown vendor." }, 404);
      if (!env.STRIPE_SECRET_KEY) return json({ error: "Stripe is not configured." }, 503);
      if (tenant.stripe_account_id && !/REPLACE_WITH/.test(tenant.stripe_account_id)) {
        try {
          return json({ ok: true, stripe: await vendorStripeSummary(env, tenant) });
        } catch (error) {
          return json({ error: cleanText(error?.message || "Stripe account is unavailable.", 240) }, 502);
        }
      }
      const contactEmail = cleanText(tenant.contact_email, 254).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
        return json({ error: "Save a valid business email before connecting Stripe." }, 409);
      }
      try {
        const account = await createConnectedAccount(env.STRIPE_SECRET_KEY, {
          displayName: tenant.name,
          contactEmail,
          idempotencyKey: `remote-pos-vendor-${gate.tenantId}`,
        });
        await env.DB.prepare("UPDATE tenants SET stripe_account_id=? WHERE id=?")
          .bind(account.id, gate.tenantId)
          .run();
        return json({ ok: true, stripe: stripeSetupSummary(account) }, 201);
      } catch (error) {
        return json({ error: cleanText(error?.message || "Stripe account could not be created.", 240) }, 502);
      }
    }

    if (method === "POST" && pathname === "/api/vendor/stripe/account-session") {
      const body = await request.json().catch(() => ({}));
      const gate = await requireVendor(request, env, body.tenant);
      if (!gate.ok) return gate.res;
      const tenant = await env.DB.prepare("SELECT stripe_account_id FROM tenants WHERE id=?")
        .bind(gate.tenantId)
        .first();
      const accountId = tenant?.stripe_account_id;
      if (!accountId || /REPLACE_WITH/.test(accountId)) {
        return json({ error: "Create the connected Stripe account first." }, 409);
      }
      if (!env.STRIPE_PUBLISHABLE_KEY) {
        return json({ error: "Stripe embedded onboarding is not configured." }, 503);
      }
      try {
        const session = await createConnectAccountSession(env.STRIPE_SECRET_KEY, accountId);
        return json({ client_secret: session.client_secret });
      } catch (error) {
        return json({ error: cleanText(error?.message || "Stripe onboarding is unavailable.", 240) }, 502);
      }
    }

    /* --- Vendor console: save own inventory (scoped) ------------- */
    if (method === "POST" && pathname === "/api/vendor/save") {
      const body = await request.json().catch(() => ({}));
      const gate = await requireVendor(request, env, body.tenant);
      if (!gate.ok) return gate.res;
      const tid = gate.tenantId; // authoritative — never trust body for scope

      const exists = await env.DB.prepare("SELECT id FROM tenants WHERE id=?").bind(tid).first();
      if (!exists) return json({ error: "Unknown vendor." }, 404);

      const validated = validateVendorInventory(body);
      if (validated.error) return json({ error: validated.error }, 400);

      try {
        const statements = [];
        // Vendors may edit display settings, but never Stripe account routing.
        statements.push(
          env.DB.prepare(
            "UPDATE tenants SET tagline=?, accent=? WHERE id=?"
          ).bind(
            validated.tagline || null,
            validated.accent,
            tid
          )
        );
        // Replace ONLY this tenant's products.
        statements.push(env.DB.prepare("DELETE FROM products WHERE tenant_id=?").bind(tid));
        const products = validated.products;
        products.forEach((pr, position) => {
          statements.push(
            env.DB.prepare(
              `INSERT INTO products
                 (tenant_id, id, name, price, unit, image, description, sold_out, etsy_listing_id, position)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).bind(
              tid,
              pr.id,
              pr.name,
              pr.price,
              pr.unit || null,
              pr.image || null,
              pr.description || null,
              pr.soldOut ? 1 : 0,
              pr.etsyListingId,
              position
            )
          );
        });
        await env.DB.batch(statements);
        return json({ ok: true });
      } catch (err) {
        return json({ error: err.message }, 500);
      }
    }

    /* --- Vendor Etsy OAuth: begin Authorization Code + PKCE ------ */
    if (method === "POST" && pathname === "/api/vendor/etsy/auth/start") {
      const body = await request.json().catch(() => ({}));
      const gate = await requireVendor(request, env, body.tenant);
      if (!gate.ok) return gate.res;
      if (!(await etsyEnabledForTenant(env, gate.tenantId))) {
        return json({ error: "Enable Etsy import in account setup first." }, 403);
      }
      let config;
      try {
        config = requireEtsyConfig(env);
        // Fail before creating state if the encryption key is malformed.
        await etsyEncryptionKey(env);
      } catch (error) {
        return json({ error: error.message }, 503);
      }

      const state = randomBase64Url(32);
      const stateHash = await sha256hex(state);
      const verifier = randomBase64Url(48);
      const challenge = await sha256Base64Url(verifier);
      const verifierCipher = await encryptEtsySecret(
        env,
        verifier,
        `oauth-state:${stateHash}`
      );
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
      const returnUri = new URL("/vendor.html", url.origin).toString();
      await env.DB.batch([
        env.DB.prepare("DELETE FROM etsy_oauth_states WHERE expires_at < ?").bind(
          now.toISOString()
        ),
        env.DB.prepare(
          `INSERT INTO etsy_oauth_states
             (state_hash, tenant_id, verifier_cipher, redirect_uri, return_uri,
              created_at, expires_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          stateHash,
          gate.tenantId,
          verifierCipher,
          config.redirectUri,
          returnUri,
          now.toISOString(),
          expiresAt
        ),
      ]);

      const authorize = new URL(ETSY_AUTHORIZE_URL);
      authorize.search = new URLSearchParams({
        response_type: "code",
        client_id: config.clientId,
        redirect_uri: config.redirectUri,
        scope: ETSY_SCOPES,
        state,
        code_challenge: challenge,
        code_challenge_method: "S256",
      }).toString();
      return json({ authorizeUrl: authorize.toString(), expiresAt });
    }

    /* --- Etsy OAuth callback: state is the authentication boundary */
    if (method === "GET" && pathname === "/api/vendor/etsy/oauth/callback") {
      const state = url.searchParams.get("state") || "";
      const code = url.searchParams.get("code") || "";
      const oauthError = url.searchParams.get("error");
      const stateHash = state ? await sha256hex(state) : "";
      const row = stateHash
        ? await env.DB.prepare("SELECT * FROM etsy_oauth_states WHERE state_hash=?")
            .bind(stateHash)
            .first()
        : null;
      // Delete first: a callback state is single-use even when exchange fails.
      if (row) {
        await env.DB.prepare("DELETE FROM etsy_oauth_states WHERE state_hash=?")
          .bind(stateHash)
          .run();
      }
      const consoleUrl = new URL(row?.return_uri || "/vendor.html", url.origin);
      if (!row || Date.parse(row.expires_at) <= Date.now() || oauthError || !code) {
        consoleUrl.searchParams.set("etsy", "error");
        return Response.redirect(consoleUrl.toString(), 302);
      }
      if (!(await etsyEnabledForTenant(env, row.tenant_id))) {
        consoleUrl.searchParams.set("etsy", "disabled");
        return Response.redirect(consoleUrl.toString(), 302);
      }

      try {
        const config = requireEtsyConfig(env);
        if (row.redirect_uri !== config.redirectUri) throw new Error("OAuth redirect mismatch.");
        const verifier = await decryptEtsySecret(
          env,
          row.verifier_cipher,
          `oauth-state:${stateHash}`
        );
        const token = await exchangeEtsyToken(env, {
          grant_type: "authorization_code",
          client_id: config.clientId,
          redirect_uri: config.redirectUri,
          code,
          code_verifier: verifier,
        });
        const userId = Number(String(token.access_token).split(".")[0]);
        if (!Number.isSafeInteger(userId) || userId <= 0) {
          throw new Error("Etsy token did not identify a user.");
        }
        const shop = await etsyJson(
          env,
          `/v3/application/users/${userId}/shops`,
          token.access_token
        );
        if (!Number.isSafeInteger(Number(shop.shop_id)) || Number(shop.shop_id) <= 0) {
          throw new Error("The Etsy account does not own a shop.");
        }
        await saveEtsyTokens(env, row.tenant_id, token, {
          userId,
          shopId: Number(shop.shop_id),
          shopName: cleanText(shop.shop_name, 160),
          shop,
        });
        consoleUrl.searchParams.set("etsy", "connected");
      } catch (_error) {
        consoleUrl.searchParams.set("etsy", "error");
      }
      return Response.redirect(consoleUrl.toString(), 302);
    }

    /* --- Vendor Etsy OAuth: connection status ------------------- */
    if (method === "GET" && pathname === "/api/vendor/etsy/status") {
      const gate = await requireVendor(request, env, null);
      if (!gate.ok) return gate.res;
      if (!(await etsyEnabledForTenant(env, gate.tenantId))) {
        return json({ enabled: false, connected: false });
      }
      const connection = await env.DB.prepare(
        `SELECT shop_id, shop_name, scopes, connected_at, updated_at,
                expires_at, last_sync_at, last_sync_error
         FROM etsy_connections WHERE tenant_id=?`
      )
        .bind(gate.tenantId)
        .first();
      return json({ connected: !!connection, connection: connection || null });
    }

    /* --- Vendor Etsy OAuth: disconnect without deleting inventory */
    if (method === "POST" && pathname === "/api/vendor/etsy/disconnect") {
      const body = await request.json().catch(() => ({}));
      const gate = await requireVendor(request, env, body.tenant);
      if (!gate.ok) return gate.res;
      if (!(await etsyEnabledForTenant(env, gate.tenantId))) {
        return json({ error: "Etsy import is not enabled for this vendor." }, 403);
      }
      await env.DB.batch([
        env.DB.prepare("DELETE FROM etsy_connections WHERE tenant_id=?").bind(gate.tenantId),
        env.DB.prepare("DELETE FROM etsy_oauth_states WHERE tenant_id=?").bind(gate.tenantId),
        // Purge private draft/inventory payloads; normalized POS products stay.
        env.DB.prepare("DELETE FROM etsy_listing_data WHERE tenant_id=?").bind(gate.tenantId),
      ]);
      return json({ ok: true });
    }

    /* --- Vendor Etsy: paginated, tenant-scoped catalog sync ----- */
    if (method === "POST" && pathname === "/api/vendor/etsy/sync") {
      const body = await request.json().catch(() => ({}));
      const gate = await requireVendor(request, env, body.tenant);
      if (!gate.ok) return gate.res;
      if (!(await etsyEnabledForTenant(env, gate.tenantId))) {
        return json({ error: "Etsy import is not enabled for this vendor." }, 403);
      }
      const connection = await env.DB.prepare("SELECT * FROM etsy_connections WHERE tenant_id=?")
        .bind(gate.tenantId)
        .first();
      if (!connection) return json({ error: "Connect this vendor to Etsy first." }, 409);

      const requestedStates = Array.isArray(body.states) ? body.states : [...ETSY_LISTING_STATES];
      const states = [...new Set(requestedStates.map(String))];
      if (!states.length || states.some((state) => !ETSY_LISTING_STATES.has(state))) {
        return json({ error: "Invalid Etsy listing state." }, 400);
      }
      const maxListings = Math.max(
        1,
        Math.min(1000, Math.floor(Number(body.maxListings) || 1000))
      );
      const tenantId = gate.tenantId;
      const now = new Date().toISOString();

      try {
        const accessToken = await etsyAccessToken(env, connection);
        const existingRows =
          (await env.DB.prepare(
            "SELECT id, etsy_listing_id, position FROM products WHERE tenant_id=?"
          )
            .bind(tenantId)
            .all()).results || [];
        const byListing = new Map(
          existingRows
            .filter((row) => row.etsy_listing_id != null)
            .map((row) => [Number(row.etsy_listing_id), row])
        );
        let nextPosition = existingRows.reduce(
          (max, row) => Math.max(max, Number(row.position) || 0),
          -1
        ) + 1;
        let imported = 0;
        let created = 0;
        let updated = 0;

        for (const state of states) {
          let offset = 0;
          while (imported < maxListings) {
            const pageSize = Math.min(100, maxListings - imported);
            const query = new URLSearchParams({
              state,
              limit: String(pageSize),
              offset: String(offset),
              legacy: "false",
            });
            for (const include of [
              "Shipping",
              "Images",
              "Shop",
              "User",
              "Translations",
              "Inventory",
              "Videos",
              "Personalization",
              "BuyerPrice",
            ]) {
              query.append("includes", include);
            }
            const page = await etsyJson(
              env,
              `/v3/application/shops/${Number(connection.shop_id)}/listings?${query}`,
              accessToken
            );
            const listings = Array.isArray(page.results) ? page.results : [];
            if (!listings.length) break;

            const statements = [];
            for (const listing of listings) {
              const listingId = Number(listing.listing_id);
              if (!Number.isSafeInteger(listingId) || listingId <= 0) continue;
              const existing = byListing.get(listingId);
              // Store every private/public Etsy state, but project only active
              // listings (or previously public products that became inactive)
              // into the public POS catalog.
              const shouldProject = listing.state === "active" || !!existing;
              let product = null;
              if (shouldProject) {
                const position = existing ? Number(existing.position) || 0 : nextPosition++;
                product = etsyProduct(listing, existing?.id, position);
                statements.push(env.DB.prepare(
                  `INSERT INTO products
                     (tenant_id, id, name, price, unit, image, description,
                      sold_out, etsy_listing_id, position)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                   ON CONFLICT(tenant_id, id) DO UPDATE SET
                     name=excluded.name, price=excluded.price, unit=excluded.unit,
                     image=excluded.image, description=excluded.description,
                     sold_out=excluded.sold_out, etsy_listing_id=excluded.etsy_listing_id`
                ).bind(
                  tenantId,
                  product.id,
                  product.name,
                  product.price,
                  product.unit || null,
                  product.image || null,
                  product.description || null,
                  product.soldOut ? 1 : 0,
                  listingId,
                  position
                ));
                if (existing) updated += 1;
                else {
                  created += 1;
                  byListing.set(listingId, { id: product.id, position });
                }
              }
              statements.push(
                env.DB.prepare(
                  `INSERT INTO etsy_listing_data
                     (tenant_id, listing_id, product_id, state, listing_json,
                      inventory_json, images_json, synced_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                   ON CONFLICT(tenant_id, listing_id) DO UPDATE SET
                     product_id=excluded.product_id, state=excluded.state,
                     listing_json=excluded.listing_json,
                     inventory_json=excluded.inventory_json,
                     images_json=excluded.images_json, synced_at=excluded.synced_at`
                ).bind(
                  tenantId,
                  listingId,
                  product?.id || existing?.id || null,
                  cleanText(listing.state, 32),
                  JSON.stringify(listing),
                  listing.inventory == null ? null : JSON.stringify(listing.inventory),
                  Array.isArray(listing.images) ? JSON.stringify(listing.images) : null,
                  now
                )
              );
              imported += 1;
            }
            // Keep each D1 batch modest even when Etsy returns a full page.
            for (let i = 0; i < statements.length; i += 40) {
              await env.DB.batch(statements.slice(i, i + 40));
            }
            offset += listings.length;
            if (listings.length < pageSize || imported >= maxListings) break;
          }
          if (imported >= maxListings) break;
        }

        await env.DB.prepare(
          "UPDATE etsy_connections SET last_sync_at=?, last_sync_error=NULL, updated_at=? WHERE tenant_id=?"
        )
          .bind(now, now, tenantId)
          .run();
        return json({ ok: true, imported, created, updated, states, truncated: imported >= maxListings });
      } catch (error) {
        const safeError = error instanceof EtsyApiError ? error.message : "Etsy sync failed.";
        await env.DB.prepare(
          "UPDATE etsy_connections SET last_sync_error=?, updated_at=? WHERE tenant_id=?"
        )
          .bind(safeError, now, tenantId)
          .run();
        return json({ error: safeError }, error instanceof EtsyApiError ? 502 : 500);
      }
    }

    /* --- Admin: provision a vendor console token ----------------- */
    if (method === "POST" && pathname === "/api/admin/vendor-console") {
      const gate = requireAdmin(request, env);
      if (!gate.ok) return gate.res;
      const body = await request.json().catch(() => ({}));
      if (!body.tenant) return json({ error: "Missing tenant." }, 400);
      const exists = await env.DB.prepare("SELECT id FROM tenants WHERE id=?").bind(body.tenant).first();
      if (!exists) return json({ error: "Unknown vendor." }, 404);

      const rand = crypto.getRandomValues(new Uint8Array(24));
      const token =
        "ven_" + Array.from(rand).map((b) => b.toString(16).padStart(2, "0")).join("");
      const hash = await sha256hex(token);
      try {
        await env.DB.prepare(
          `INSERT INTO vendor_consoles (tenant_id, token_hash, created_at)
           VALUES (?, ?, ?)
           ON CONFLICT(tenant_id) DO UPDATE SET token_hash=excluded.token_hash, created_at=excluded.created_at`
        )
          .bind(body.tenant, hash, new Date().toISOString())
          .run();
      } catch (err) {
        return json({ error: err.message }, 500);
      }
      // token shown once; regenerating replaces the previous one.
      return json({ tenant: body.tenant, token });
    }

    /* --- Admin: list vendor consoles (no tokens) ----------------- */
    if (method === "GET" && pathname === "/api/admin/vendor-consoles") {
      const gate = requireAdmin(request, env);
      if (!gate.ok) return gate.res;
      const rows =
        (await env.DB.prepare(
          "SELECT tenant_id, created_at, last_seen FROM vendor_consoles ORDER BY created_at DESC"
        ).all()).results || [];
      return json({ consoles: rows });
    }

    /* --- TOS: current version (public) --------------------------- */
    if (method === "GET" && pathname === "/api/tos/version") {
      return json({ version: TOS_VERSION });
    }

    /* --- TOS: record an acceptance (vendor-console authenticated) */
    if (method === "POST" && pathname === "/api/tos/accept") {
      const body = await request.json().catch(() => ({}));
      const gate = await requireVendor(request, env, body.tenant);
      if (!gate.ok) return gate.res;
      const version = body.version || TOS_VERSION;
      try {
        await env.DB.prepare(
          `INSERT INTO tos_acceptances (accepted_at, tos_version, tenant_id, device_id, device_label)
           VALUES (?, ?, ?, ?, ?)`
        )
          .bind(
            new Date().toISOString(),
            version,
            gate.tenantId,
            null,
            "Vendor console"
          )
          .run();
      } catch (err) {
        return json({ error: err.message }, 500);
      }
      return json({ ok: true, version });
    }

    /* --- Admin: list TOS acceptances ----------------------------- */
    if (method === "GET" && pathname === "/api/admin/tos") {
      const gate = requireAdmin(request, env);
      if (!gate.ok) return gate.res;
      const rows =
        (await env.DB.prepare(
          "SELECT * FROM tos_acceptances ORDER BY id DESC LIMIT 500"
        ).all()).results || [];
      return json({ currentVersion: TOS_VERSION, acceptances: rows });
    }

    /* --- 8) Health check ------------------------------------------ */
    if (method === "GET" && pathname === "/health") {
      return json({ ok: true });
    }

    /* --- 9) Default: static assets -------------------------------- */
    return env.ASSETS.fetch(request);
  },
};
