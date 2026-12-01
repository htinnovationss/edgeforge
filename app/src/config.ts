const configuredBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();

/**
 * Public origin of the deployed Worker, without a trailing slash.
 * Set EXPO_PUBLIC_API_BASE_URL for every EAS build profile.
 */
export const API_BASE_URL = (
  configuredBaseUrl || "https://REPLACE_WITH_YOUR_WORKER_DOMAIN"
).replace(/\/+$/, "");

/**
 * Current Terms of Service version. Must match tos.html (data-tos-version) and
 * the Worker's TOS_VERSION. Bump it when new Terms are published to force
 * re-acceptance before use.
 */
export const TOS_VERSION = "2026-08-08";

/** Public URL of the hosted Terms of Service page. */
export const TOS_URL = `${API_BASE_URL}/tos.html`;

