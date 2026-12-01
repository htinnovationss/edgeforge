# EdgeForge Landing v6 — Desktop Design Audit

Audit date: August 9, 2026  
Source: `/Users/bluegecko/Downloads/edgeforge-landingv6.html`  
Scope: desktop hero, payoff reveal, and three-step workflow. No source changes were made.

## Overall verdict

Strong design direction. The hero and payoff form a memorable, coherent story, the QR price tag now communicates the product immediately, and the completed workflow cards are clear and polished. The highest-impact issues are the workflow entrance looking temporarily broken, missing section-level framing for the workflow, one missing directional connector, and controls/motion that need accessibility correction before production.

## Step 1 — Hero

Health: strong.

- The product promise, maker-market context, phone demo, and physical QR tag are understandable in one viewport.
- The restored “Soy Candle — Fig · $6.50” tag is legible and correctly positioned beside the phone.
- The primary CTA and no-credit-card promise have appropriate prominence.
- The muted market background supports the content without competing with it.
- The small footer line under the CTA is close to the lower limit for size/contrast.
- The Apple Pay and Google Pay elements are real focusable buttons but do not perform a user action; make the demo truly interactive or render them as non-interactive presentation.

Evidence: `01-hero.png`.

## Step 2 — Payoff

Health: excellent.

- This is the strongest panel. It explains the emotional payoff in a way a conventional feature section would not.
- Copy, color, spacing, and phone confirmation all reinforce one result.
- Repeating Start free here is appropriate because the visitor has just seen the benefit.
- The fixed reveal should be retained, but verified at browser zoom and with reduced motion.

Evidence: `02-payoff.png`.

## Step 3 — Three-step workflow

Health: good after animation; weak during entrance.

- The finished three-card composition is attractive, balanced, and immediately readable.
- Each illustration uses the same products and total as the hero, which makes the story feel continuous.
- Before the cards finish dealing, only card 1 appears at the far left with a large empty field. This looks like missing content rather than purposeful suspense.
- The `750ms` scroll gate is intentional in the current three-panel prototype: panel 3 is the end of the document, so the gate holds the viewport while the final cards fan out instead of allowing the visitor to scroll into empty space. Preserve it for this version and reassess its necessity once section 4 provides real content below.
- There is no section heading or one-line setup above the cards, so the visitor must infer that this is “How it works.”
- The arrow is an animated transition cue that advances beside each step as the cards fan out. A still screenshot captures only one position; this is intentional and should not be treated as a missing connector.
- “Order displays” promotes the future paid physical QR merchandise on the public marketing page, contrary to the current product decision to keep it contextual inside Vendor Admin.
- “Import existing inventory” is correctly provider-neutral here. Etsy has not yet been introduced and should first appear in the later Shopify comparison.
- The closing synchronization sentence is effective, but forced no-wrap behavior may overflow at narrower desktop sizes.

Evidence: `03-workflow.png` shows the incomplete dealt state; `04-workflow-complete.png` shows the finished composition.

## Highest-impact recommendations

1. Preserve the terminal scroll gate while panel 3 is the end of the prototype; reassess or retire it when section 4 is added so it does not create an unnecessary interruption in the continuous page.
2. Preserve the intended dealt-card sequence, but verify the first-card hold and fan-out timing with the owner in motion rather than judging it from a still frame.
3. Add a compact “How it works / From product to paid in three steps” introduction without turning it into another full hero.
4. Preserve the moving arrow behavior and verify its timing remains legible with the card-deal sequence.
5. Preserve the provider-neutral “import existing inventory” language until Etsy is introduced in the Shopify comparison.
6. Remove “order displays” from the marketing card; keep that offer contextual in Vendor Admin.
7. Resolve the fake wallet-button semantics and test keyboard, reduced-motion, zoom, and narrower desktop widths.

## Evidence limits

This audit covers the supplied desktop state at the captured viewport. It does not establish WCAG compliance, mobile quality, production video performance, external asset licensing, or behavior with real checkout data. Those require dedicated testing after the desktop design is approved.
