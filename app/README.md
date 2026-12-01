# Remote POS native Tap to Pay app

This Expo/React Native app uses Stripe Terminal to accept contactless card payments on a vendor's physical phone. It is a **custom native app**: it will not run in Expo Go because Stripe Terminal requires native modules and Tap to Pay entitlements.

## Prerequisites

- Node.js and the EAS CLI (`npm install -g eas-cli` or use `npx eas-cli`).
- An Expo account linked to the Apple Developer and/or Google Play account that will sign the app.
- A supported **physical** device. The iOS simulator and Android emulator cannot accept real Tap to Pay transactions. For iOS, use an iPhone XS or newer on a Stripe-supported iOS version and region. For Android, use a recent NFC-capable device that meets Stripe's Tap to Pay requirements.
- A Stripe connected account for every vendor, with the `card_payments` capability active.
- A Stripe **Terminal Location** created in each connected account. Save that account's `tml_...` Location ID with the vendor in the app/catalog configuration. Locations are account-scoped and cannot be shared across connected accounts.
- Each connected account must accept Apple's Tap to Pay on iPhone terms before its first live connection. Complete that vendor-specific acceptance flow in Stripe onboarding or when prompted on the first connection.

## Configure the API

Create `.env.local` in this directory (do not commit production secrets):

```dotenv
EXPO_PUBLIC_API_BASE_URL=https://your-pos-worker.example.com
EXPO_PUBLIC_STRIPE_SIMULATED_READER=false
```

`EXPO_PUBLIC_API_BASE_URL` must be the HTTPS origin hosting these Worker endpoints:

- `POST /api/connection_token`
- `POST /api/terminal/intent`
- `GET /products.json`

Values prefixed with `EXPO_PUBLIC_` are bundled into the client and are **not secrets**. Never put a Stripe secret key or admin token in the app.

## Device authorization

The Terminal endpoints (`/api/connection_token`, `/api/terminal/intent`) require a **per-device POS token** — vendor selection alone is not sufficient control.

1. In the Admin console (or `POST /api/admin/devices` with the admin token), provision a device: `{ "label": "Booth iPhone 1", "tenant": "bluegecko" }`. Omit `tenant` to allow the device for any vendor. The response returns the plaintext token **once** (`pos_…`); only its SHA-256 hash is stored server-side.
2. On the device, open the app and paste the token into **Device → Device POS token**, then Save. It is kept on-device and sent as `Authorization: Bearer <token>` on the Terminal calls. The app blocks entering a vendor until a token is set.
3. Revoke a lost/retired device anytime with `POST /api/admin/devices/revoke { "id": … }`; that device is refused immediately.

The token grants Terminal access, so treat it as a credential. It is stored in AsyncStorage today to keep the validated build stable; for production swap `src/deviceAuth.ts` to `expo-secure-store` (encrypted at rest) — the rest of the app reads the token only through that module.

## Install and build a development client

From this `app/` directory:

```bash
npm install
npx eas-cli login
npx eas-cli build:configure
npx eas-cli build --profile development --platform ios
# or
npx eas-cli build --profile development --platform android
```

Install the resulting build on the physical device. Then start Metro for that custom development client:

```bash
npx expo start --dev-client
```

When native dependencies, config plugins, entitlements, iOS capabilities, or Android permissions change, make a new EAS build. A Metro reload is not enough.

For internal or store builds:

```bash
npx eas-cli build --profile preview --platform all
npx eas-cli build --profile production --platform all
```

Review `eas.json`, bundle/package identifiers, signing credentials, and store metadata before using those commands in a release pipeline.

## iOS Tap to Pay setup

The native target must contain the entitlement:

```text
com.apple.developer.proximity-reader.payment.acceptance
```

The Stripe Terminal Expo config plugin in `app.json` supplies the native configuration, but the signed App ID and provisioning profile must also have Apple's Tap to Pay capability. Apple approval and capability provisioning can take time; confirm the entitlement is present in the signed EAS artifact before field testing. Users may also see Apple's vendor-specific terms acceptance prompt during connection.

## Testing

Set `EXPO_PUBLIC_STRIPE_SIMULATED_READER=true` only for Stripe test-mode development where the SDK supports simulation. Use `false` on a physical device for end-to-end Tap to Pay testing. Test each connected account separately because its connection token, Terminal Location, reader registration, PaymentIntent, and application fee all belong to that account's payment flow.

Before a live event, verify:

1. The device can sign in to the correct vendor and fetch its catalog.
2. Its `tml_...` Location ID belongs to the same connected account.
3. Reader discovery and connection complete on the physical device.
4. A test payment reaches the vendor as a direct charge and the configured application fee reaches the platform.
5. The app recovers safely after a declined card, cancelled tap, force-close, and network loss.

## Offline payments and operational risk

When the Worker cannot be reached because the network is unavailable, checkout can create a Stripe Terminal PaymentIntent from the cached cart, currency, and platform fee. The SDK encrypts an accepted offline payment on the device and forwards it automatically after connectivity returns. Prepare each device by signing in, refreshing the catalog, initializing Terminal, and completing a reader connection while online before the event; a fresh install cannot bootstrap its Terminal session without reaching the token endpoint.

Offline acceptance is not a guaranteed approval. The card can later be declined, and the merchant bears the resulting risk. Set appropriate Stripe offline limits and operating rules. Keep catalog prices and the platform fee freshly cached before an event; the app refuses offline creation when required platform fields are absent.

While payments are queued:

- Keep the app installed and keep its local data intact.
- Do not sign out, switch the app to another vendor, factory-reset, or replace the device.
- Reconnect promptly, open the app, and use **Check offline queue** until forwarding completes.
- Reconcile forwarded PaymentIntents and webhook records after the event.
- Never retry a sale just because it has not appeared in the Dashboard yet; first check the device queue to avoid charging the customer twice.

The app never stores card numbers. Card collection and offline encryption remain inside the Stripe Terminal SDK.
