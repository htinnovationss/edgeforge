import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Per-device POS token.
 *
 * The platform issues one token per device (Admin console → provision device).
 * The operator enters it once on this device; the app sends it as
 * `Authorization: Bearer <token>` on the Terminal endpoints so the Worker can
 * authorize a trusted device before minting a connection token or PaymentIntent.
 *
 * NOTE: this token grants Terminal access, so it is a credential. It is kept in
 * AsyncStorage today to avoid adding a native module to the validated build.
 * For production, swap the two storage calls below for `expo-secure-store`
 * (encrypted at rest) — the rest of the app reads only through this module.
 */

const DEVICE_TOKEN_KEY = '@remote-pos/device-token-v1';

let cached: string | null = null;
let loaded = false;

/** Load the stored token into the in-memory cache (call once at startup). */
export async function loadDeviceToken(): Promise<string | null> {
  if (loaded) return cached;
  try {
    cached = await AsyncStorage.getItem(DEVICE_TOKEN_KEY);
  } catch {
    cached = null;
  }
  loaded = true;
  return cached;
}

/** Persist a new token (or clear it when passed an empty string). */
export async function setDeviceToken(token: string): Promise<void> {
  const trimmed = token.trim();
  cached = trimmed || null;
  loaded = true;
  if (trimmed) {
    await AsyncStorage.setItem(DEVICE_TOKEN_KEY, trimmed);
  } else {
    await AsyncStorage.removeItem(DEVICE_TOKEN_KEY);
  }
}

/** Synchronous read used by the API layer when building request headers. */
export function getDeviceTokenSync(): string | null {
  return cached;
}

/** Whether a device token is currently set. */
export function hasDeviceToken(): boolean {
  return !!cached;
}
