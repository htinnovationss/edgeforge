# EdgeForge Works Landing Page — Detailed Design Continuation

Last reconciled: August 9, 2026.

This is the visual and interaction-level companion to `HANDOFF.md`. Read both before editing the marketing site. `HANDOFF.md` controls product, architecture, domain, authentication, and deployment decisions. This file controls the unfinished desktop landing-page composition and preserves the small decisions that are easy to lose in a conversation summary.

## The two HTML files are not interchangeable

### Desktop visual prototype

Source currently outside the project:

```text
/Users/bluegecko/Downloads/edgeforge-landingv8.html
```

This is the product owner's preferred and most current visual direction. It supersedes version 6 and `/Users/bluegecko/Downloads/qwenedgeforge.html` and currently has three designed panels:

1. hero;
2. payoff/payment-received reveal.
3. three-step product-to-payment workflow.

It is a desktop design study, not the deployed homepage and not yet a complete page. The next website section is section 4, the live-product embed differentiator. Copy version 8 into the project before editing it further and retain the supplied Downloads copy unchanged.

### Current production implementation

```text
/Users/bluegecko/Desktop/POS VENDORS/worker/public/index.html
```

This contains the fuller information architecture and the new functional marketing content:

- freemium header and accurate signup links;
- current two-sided market workflow;
- an existing Etsy explanation that must be repositioned when the prototype and production content are reconciled;
- product-embed section;
- sourced Shopify comparison;
- free-tier/fee section;
- setup sequence;
- Google-data explanation;
- final CTA/footer.

Its content is useful, but its simpler editorial layout is not permission to discard the stronger visual prototype. The job is to continue the prototype and then reconcile the approved design with the production content/functionality.

## What the first three panels are doing

The page deliberately puts the result before the explanation.

### Panel 1: Hero

The hero should immediately communicate an actual market transaction, not an abstract software dashboard.

Left side:

- white bordered CTA card over a softened market-video background;
- headline: **“Turn every product into a checkout.”**;
- support copy: shoppers scan and pay on their phone while the vendor keeps working the crowd;
- primary CTA must be **Start selling** or **Start free**, linked to `/signup`;
- supporting promise must include **No credit card required**;
- “No hardware required” and “Live in minutes” can remain supporting phrases if accurate.

Right side:

- realistic phone shell, not a loose browser screenshot;
- animated state sequence: scan → cart → pay → paid;
- two sample products establish a believable small maker sale:
  - Stoneware Mug — `$18.00`;
  - Soy Candle — Fig — `$6.50`;
  - combined total — `$24.50`;
- Apple Pay and Google Pay are depicted inside the conceptual checkout, but the actual product continues to use Stripe-hosted Checkout. Do not imply EdgeForge built its own wallet processing surface;
- concentric restrained orbit/ring graphics support the phone without becoming the primary image;
- the item QR price tag must sit **beside the phone**, visibly proving the physical-price-tag use case.

The background video currently uses Pexels sources and a preview poster. Treat those URLs as prototype assets, not guaranteed production licensing/performance decisions. Before production, confirm license/attribution requirements, download/optimize the chosen asset if permitted, and supply a local poster/static fallback.

### Panel 2: Payoff

The payoff panel is fixed behind the hero and is revealed as the hero lifts away during scroll. Its job is emotional confirmation, not a second feature list.

Left side:

- eyebrow: **The moment it lands**;
- headline: **“Sold while you’re still talking.”**;
- copy explains that the vendor sees one clear payment confirmation and never stops mid-conversation;
- CTA goes to `/signup`, never `/setup`.

Right side:

- payment-received phone;
- green completion check;
- `$24.50` amount;
- `2 items · Booth 12`;
- payment metadata and a quiet “Sale complete” chip.

The current visual mechanism is intentional:

- `.payoff` is `position: fixed`, full viewport, z-index 1;
- `.lift-runway` is approximately `210svh`, z-index 2;
- `.hero` occupies the top of that runway;
- scrolling moves/reveals the fixed payoff instead of simply stacking two ordinary sections;
- on desktop the payoff phone begins offset to the right and eases into place;
- on narrow screens and reduced motion, the transform is removed.

Do not casually convert this into a normal fade between two stacked cards. If the mechanism causes a genuine accessibility or performance problem, preserve the “hero lifts to reveal the payoff” idea with a simpler implementation.

## QR price-tag state in version 8

The prototype CSS already defines the intended `.qr-tag` internals:

- `.tag-hole`;
- `.tag-title`;
- `.tag-price`;
- `.qr`;
- small item-QR label.

Version 8 retains the corrected tag hole, **Soy Candle — Fig**, **$6.50**, the QR, and **SCAN TO BUY**. Preserve this structure and placement beside the phone.

The restored structure is:

```html
<div class="qr-tag" aria-label="Example product price tag for Soy Candle — Fig, $6.50">
  <span class="tag-hole" aria-hidden="true"></span>
  <span class="tag-title">Soy Candle — Fig</span>
  <strong class="tag-price">$6.50</strong>
  <svg class="qr" id="tagQR" aria-hidden="true"></svg>
  <small>SCAN TO BUY</small>
</div>
```

Placement requirements:

- position it laterally beside the phone within `.stage-col` or a dedicated phone/tag row;
- it must not sit underneath the phone;
- preserve a small paper-tag rotation and restrained floating motion;
- keep all text readable at the intended desktop viewport;
- the tag can overlap the phone's visual field slightly, but not its checkout content;
- the QR is illustrative in marketing, not a real checkout code.

## Exact prototype visual language

Current core tokens:

```css
--ink: #141414;
--paper: #ffffff;
--ground: #f6f5f2;
--soft: #6b6660;
--hair: #d8d3c8;
--accent: #16735b;
--accent-dk: #115c49;
--brand-orange: #f05a3c;
--fig: #7c5f8e;
--terracotta: #c96f4a;
--honey: #d99a2b;
--mint: #5ecfa1;
```

Typography:

- display: Fraunces 500/600;
- interface/body: Inter 400–700;
- use Fraunces for the large emotional/result statements and monetary moments;
- do not turn every label into serif display text.

Geometry:

- controls around 10–12px radius;
- content panels around 14–20px;
- phone is naturally much rounder;
- avoid converting every section into a floating rounded rectangle;
- page background is warm paper, not pure white everywhere.

Texture and motion:

- a very light fixed grain is part of the maker/editorial feeling;
- motion should explain scan, cart, payment, and result;
- decorative orbit motion should remain slow and low contrast;
- hover movement is one or two pixels, not bouncing UI;
- `prefers-reduced-motion` must disable the runway effects, beam, video, and looping transitions cleanly.

## Current hero animation timings

The prototype loops through these phone states:

```text
scan  1700ms
cart  1250ms
pay   1350ms
paid  2100ms
```

The payoff confirmation replays about every `4600ms`. Reveal elements use an IntersectionObserver around a `.12` threshold. The hero video pauses after the visitor scrolls roughly `0.6` viewport heights. The scroll hint disappears after about 40px.

These values are current behavior, not sacred constants. Preserve the readable cadence: the visitor must have time to understand each state, especially the cart and paid result. Avoid speeding the loop up merely to show more motion.

## Navigation minutiae

Current prototype navigation:

- fixed 64px paper-colored bar;
- inline EdgeForge mark and wordmark;
- small quiet text links;
- existing-vendor login at right;
- login uses a minimal text-arrow treatment instead of competing with signup.

Update its anchors as sections are added:

- How it works;
- Embed a product;
- Compare;
- Free;
- existing Vendor login.

Do not place vendor login and new-vendor signup in equal-weight adjacent buttons. Signup belongs in the hero/final CTA; login remains a quieter existing-user path.

## Panel 3: three-step workflow

Version 8 implements this panel after the payoff and adds a centered **How it works** eyebrow above the card sequence. It establishes ease before fees or comparison.

Suggested copy hierarchy:

- eyebrow: **How it works**;
- headline direction: **“From product to paid in three steps.”**;
- short sentence: one catalog powers item QR codes, customer self-checkout, vendor-scanned carts, and embedded products.

The three steps:

### 01 — Add the product

- enter it directly;
- or import existing inventory;
- do not name Etsy in this section because the integration has not been introduced yet.

### 02 — EdgeForge creates the QR

- the QR is generated on every product entry;
- the vendor does not manually create or upload QR codes;
- codes can be printed on sheets or later ordered as physical displays/cards.

### 03 — Scan, cart, and pay

- customer scans an item and chooses Pay now or Add to cart;
- customer can choose Scan another item without leaving the web session;
- alternatively, vendor scans items into a cart;
- vendor hands the phone over for approval or shows a ready-cart QR/link for checkout on the customer's phone.

The current implementation uses three large connected editorial cards that animate from a stack into a dealt horizontal sequence. Card 1 depicts product entry, card 2 depicts the generated QR, and card 3 depicts the paid multi-item cart. A single arrow advances beside each step during the fan-out; it is a moving transition cue, not a pair of permanent connectors. Preserve the sequence and its visual continuity unless the owner requests a redesign.

Current version-8 copy details:

- card 1: **Add the product** — direct entry or import existing inventory;
- card 2: **QR code created** — automatic creation, printing, or sharing a link; the earlier public “order displays” reference was removed;
- card 3: **Scan, cart, pay** — customer self-checkout or vendor-built handoff;
- closing note: one catalog updates the QR, cart, and embed.

Items to review only when coding resumes:

- the closing note currently forces `white-space: nowrap` inline and may overflow narrower desktop widths;
- version 8 removes the earlier `750ms` terminal scroll gate and deals the cards from the visibility trigger alone. The owner previously explained that the gate existed because panel 3 was the end of the prototype; confirm whether its removal in version 8 was intentional before treating this behavior as final;
- the step cards re-stack whenever the panel leaves the observer threshold, which may cause repeated animation when scrolling back and forth.

## Next desktop section: product embeds (website section 4)

The next design task is no longer the workflow. Add the live-product embed differentiator after panel 3 while maintaining the continuous single-page rhythm. It should demonstrate Generate → Paste → Update once and visually place the Fig Soy Candle card inside a maker's existing website.

## Where the remaining sections fit

After the three-step workflow:

1. live product embed differentiator — website section 4;
2. EdgeForge Works versus Shopify Starter comparison;
3. freemium/transaction-fee explanation;
4. account setup and optional Etsy choice;
5. Google sign-in data explanation if still required for OAuth verification transparency;
6. final CTA and footer.

Do not put pricing/fees directly after the payoff. Ease and comprehension come first.

### Demo treatment inside website section 3

A demo video is useful but not mandatory in the hero because the phone animation already demonstrates the core moment. If added, make it the visual demonstration within the three-step workflow section—not a separate numbered section. It should show:

1. product entry/import;
2. automatic QR creation;
3. customer or vendor scan;
4. multi-item cart;
5. ready-cart handoff/payment.

Provide a labeled poster, captions/transcript, explicit play control, and no forced audio. Do not autoplay a second instructional video while the decorative hero video also runs.

### Embed section

Preserve the production copy idea: **“Your products don’t need another website.”**

Show the embedded Fig Soy Candle product card inside the visual frame of a maker's existing site. The three verbs are useful:

- Generate;
- Paste;
- Update once.

The real implementation exists in `worker/public/widget.js`, `worker/public/embed.html`, and Vendor Admin. Do not design a fictional workflow that differs from the actual one-line snippet generator.

### Shopify comparison

The comparison belongs after product value is established. Reuse the sourced content in production, but it does not need to remain a plain spreadsheet-like table if a clearer editorial grid can preserve accessibility and precise row-by-row comparison.

Mandatory honesty:

- Shopify Starter is `$5/month`;
- Shopify Buy Button exists and must be acknowledged;
- Shopify Basic is currently `$39/month` paid monthly or `$29/month` paid yearly as of the recorded research date;
- claims must remain linked to official Shopify sources;
- keep the trademark/non-affiliation note;
- do not write “Shopify killer” on the public page.

This comparison is the first place the marketing narrative should name Etsy. Introduce the optional free Etsy import here as an EdgeForge differentiator, then reinforce it later in freemium/setup copy. Do not backfill Etsy language into the three-step workflow.

### Freemium section

The visual hierarchy should make these facts unmistakable:

- `$0` monthly platform fee to start;
- no credit card required to create the account/start the free tier;
- `5% + $0.30` applies only to a successful card payment;
- do not disclose the internal `2.1%` platform split.

Do not call this a limited-time trial. Etsy remains free and optional.

## Desktop first, mobile second

The owner explicitly said the current work is desktop design and mobile will have its own stylesheet. For the current continuation:

- resolve desktop composition and section rhythm first;
- avoid injecting dozens of emergency mobile overrides into the prototype during desktop review;
- keep the markup semantic enough that a clean mobile stylesheet can later recompose it;
- after desktop approval, design mobile intentionally: simpler scroll behavior, no fixed full-screen panel trap, readable QR tag, touch targets, static/reduced media, and no horizontal overflow.

This does not mean shipping an unusable desktop-only production page. It means approval happens in two deliberate design passes.

## Rejected or superseded directions

Do not reintroduce these:

- blurry, stretched, regenerated, or placeholder EdgeForge logos;
- a tiny QR square without the product name and `$6.50` price;
- moving the price tag beneath the phone;
- linking Start free to `/setup`;
- showing login on the same surface with equal prominence as signup;
- Apple signup;
- Tap to Pay/Stripe Terminal/native-payment claims;
- Etsy as a paid upgrade or mandatory dependency;
- separate tenant subdomains/filesets as the default architecture;
- a claim that Shopify lacks Buy Button;
- pricing immediately after the emotional payoff;
- multiple public pages for what should become one continuous marketing flow.

## Production reconciliation checklist

Before replacing `worker/public/index.html`:

1. Show the desktop prototype continuation to the owner for visual approval.
2. Preserve all accurate production disclosures and links.
3. Confirm every new-vendor CTA uses `/signup` and existing-vendor login uses `/login`.
4. Keep the public privacy link visible without authentication.
5. Keep the Google-data explanation visible if it is still required for OAuth verification.
6. Use the real full-size logo asset at `/assets/edgeforge-works-logo-v2.png`; never stretch a small thumbnail.
7. Localize/optimize licensed video and image assets before production.
8. Test the product-widget demo against the real public product endpoint.
9. Test desktop first, obtain approval, then complete the dedicated mobile design pass.
10. Run syntax/build validation, browser console checks, reduced-motion checks, keyboard checks, and live canonical-domain verification before marking it deployed.
