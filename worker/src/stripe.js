// Stripe helpers for Cloudflare Workers.
// Uses only Web-standard APIs (fetch, URLSearchParams, TextEncoder, crypto.subtle).
// Talks to the Stripe REST API directly — no npm 'stripe' package, no Node.js APIs.

const STRIPE_API_VERSION = "2026-07-29.dahlia";

async function stripeResponse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.error?.message || data?.error?.code || `Stripe error ${res.status}`;
    const error = new Error(message);
    error.code = data?.error?.code || null;
    error.status = res.status;
    throw error;
  }
  return data;
}

/**
 * Recursively encodes a nested JS object into Stripe's bracket-notation
 * form-encoding, returning a URLSearchParams.
 *
 * @param {Object} obj    The object to encode.
 * @param {URLSearchParams} form  Accumulator (created automatically at the top level).
 * @param {string} prefix The current key prefix used for nested recursion.
 * @returns {URLSearchParams}
 */
export function toForm(obj, form = new URLSearchParams(), prefix = "") {
  for (const k in obj) {
    const value = obj[k];

    // Skip undefined / null values entirely.
    if (value === undefined || value === null) continue;

    // Build the bracketed key: top-level keys stay plain, nested keys nest.
    const key = prefix ? `${prefix}[${k}]` : k;

    if (Array.isArray(value)) {
      // Arrays become key[0], key[1], ... entries.
      value.forEach((item, i) => {
        if (item !== null && typeof item === "object") {
          // Non-null objects (incl. arrays) inside the array recurse.
          toForm(item, form, `${key}[${i}]`);
        } else {
          form.append(`${key}[${i}]`, String(item));
        }
      });
    } else if (typeof value === "object") {
      // Plain nested object — recurse using this key as the new prefix.
      toForm(value, form, key);
    } else {
      // Scalar leaf value.
      form.append(key, String(value));
    }
  }

  return form;
}

/**
 * Create a Stripe Checkout Session on a connected account (direct charge).
 *
 * @param {string} secretKey          Platform secret key (Bearer token).
 * @param {string} connectedAccountId Vendor's connected account id (acct_...).
 * @param {Object} params             Nested params for the checkout session.
 * @returns {Promise<Object>}         The created session object (includes .url and .id).
 */
export async function createCheckoutSession(secretKey, connectedAccountId, params) {
  // Encode nested params into Stripe's form format.
  const body = toForm(params).toString();

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
      // Stripe-Account routes the charge to the vendor's connected account (direct charge).
      "Stripe-Account": connectedAccountId,
    },
    body,
  });

  return stripeResponse(res);
}

/**
 * Create a merchant Account v2 for an authenticated vendor. The connected
 * account is the merchant of record for direct charges; Stripe collects its
 * processing fees, negative-balance losses, and KYC requirements.
 */
export async function createConnectedAccount(
  secretKey,
  { displayName, contactEmail, idempotencyKey }
) {
  const res = await fetch("https://api.stripe.com/v2/core/accounts", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${secretKey}`,
      "Content-Type": "application/json",
      "Stripe-Version": STRIPE_API_VERSION,
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: JSON.stringify({
      contact_email: contactEmail,
      display_name: displayName,
      dashboard: "none",
      configuration: {
        merchant: {
          capabilities: {
            card_payments: { requested: true },
          },
        },
      },
      defaults: {
        responsibilities: {
          fees_collector: "stripe",
          losses_collector: "stripe",
        },
      },
      include: [
        "configuration.merchant",
        "defaults",
        "requirements",
        "future_requirements",
      ],
    }),
  });
  return stripeResponse(res);
}

/** Retrieve the connected account fields needed for the setup progress UI. */
export async function retrieveConnectedAccount(secretKey, accountId) {
  const query = new URLSearchParams();
  [
    "configuration.merchant",
    "defaults",
    "requirements",
    "future_requirements",
  ].forEach((value, index) => query.append(`include[${index}]`, value));
  const res = await fetch(
    `https://api.stripe.com/v2/core/accounts/${encodeURIComponent(accountId)}?${query}`,
    {
      headers: {
        "Authorization": `Bearer ${secretKey}`,
        "Stripe-Version": STRIPE_API_VERSION,
      },
    }
  );
  return stripeResponse(res);
}

/** Create the short-lived session used by Stripe Connect embedded onboarding. */
export async function createConnectAccountSession(secretKey, accountId) {
  const body = toForm({
    account: accountId,
    components: {
      account_onboarding: {
        enabled: true,
        features: { external_account_collection: true },
      },
    },
  }).toString();
  const res = await fetch("https://api.stripe.com/v1/account_sessions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Stripe-Version": STRIPE_API_VERSION,
    },
    body,
  });
  return stripeResponse(res);
}

/**
 * Verify a Stripe webhook signature and return the parsed event.
 *
 * @param {string} rawBody      Exact raw request body string.
 * @param {string} sigHeader    Value of the "Stripe-Signature" header.
 * @param {string} secret       Webhook signing secret.
 * @param {number} toleranceSec Max allowed age of the timestamp in seconds (0 to skip).
 * @returns {Promise<Object>}   The parsed event object.
 */
export async function verifyWebhook(rawBody, sigHeader, secret, toleranceSec = 300) {
  // Parse the header: "t=timestamp,v1=sig,v1=sig,..."
  let t = null;
  const v1s = [];
  for (const part of String(sigHeader || "").split(",")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const scheme = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (scheme === "t") t = val;
    else if (scheme === "v1") v1s.push(val);
  }

  if (t === null || v1s.length === 0) {
    throw new Error("Invalid webhook signature");
  }

  // The signed payload is the timestamp and the raw body joined by a period.
  const signedPayload = `${t}.${rawBody}`;

  // Compute HMAC-SHA256 over the signed payload using the secret as the key.
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuffer = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(signedPayload));

  // Convert the signature to lowercase hex.
  const computed = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  // Accept if any provided v1 signature matches (constant-time compare).
  const matched = v1s.some((v1) => timingSafeEqual(computed, v1));
  if (!matched) {
    throw new Error("Invalid webhook signature");
  }

  // Optionally guard against replayed / stale timestamps.
  if (toleranceSec > 0) {
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSeconds - Number(t)) > toleranceSec) {
      throw new Error("Webhook timestamp outside tolerance");
    }
  }

  return JSON.parse(rawBody);
}

/**
 * Constant-time string comparison to avoid leaking timing information.
 *
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}
