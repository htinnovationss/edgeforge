# EdgeForge Landing v8 — Update Verification

Audit date: August 9, 2026  
Source: `/Users/bluegecko/Downloads/edgeforge-landingv8.html`  
Scope: verify the agreed desktop changes. The supplied HTML was not modified.

## Verified updates

1. **Hero — strong and unchanged.** The product QR price tag remains beside the phone and retains Soy Candle — Fig at `$6.50`. Evidence: `01-hero.png`.
2. **Payoff — excellent and unchanged.** The fixed payment result remains visually coherent with the hero. Evidence: `02-payoff.png`.
3. **Workflow — improved.** A centered **How it works** eyebrow now frames the cards. Step 1 retains provider-neutral “import existing inventory” language. Step 2 removes “order displays” and now says “Print it or send a link.” The moving arrow and dealt-card sequence remain. Evidence: `03-workflow.png`.

## Behavior change to confirm

Version 8 removes the earlier `750ms` terminal scroll gate. The cards now fan out from their visibility trigger without the deliberate end-of-page hold. The owner previously clarified that the gate existed because no section followed panel 3. Confirm whether removing it in version 8 was intentional; once section 4 is added, the gate may no longer be necessary anyway.

## Remaining non-blocking checks

- The Apple Pay and Google Pay visuals are still focusable `<button>` elements without a real user action. Make the demo interactive or remove them from keyboard interaction before production.
- The final synchronization sentence still forces `white-space: nowrap`; test narrower desktop widths when the desktop layout is finalized.
- No browser console warnings or errors appeared during this verification.

## Evidence limits

This verifies the supplied desktop prototype at the captured viewport. It does not establish mobile quality, WCAG compliance, production asset licensing/performance, or live checkout behavior.

