# EdgeForge Works — Project Guidance

## Current State

**Landing page**: `LANDING PAGE, FAQ, CLAUDE.MD SUPPORT JS.MD/landing.html` replaces the old `edgeforge-landingv12.html` and `edgeforge-desktop-prototype.html`. This is the current canonical version.

**FAQ**: `LANDING PAGE, FAQ, CLAUDE.MD SUPPORT JS.MD/FAQ.dc.html` — bilingual (EN/ES) with client-side toggle and `navigator.language` detection.

**Terms of Service**: `LANDING PAGE, FAQ, CLAUDE.MD SUPPORT JS.MD/tos.html` — includes new Section 10 (dispute resolution/arbitration) with two bracketed placeholders requiring legal counsel:
- Arbitration organization (e.g., AAA, JAMS)
- Governing law jurisdiction

**Support**: `LANDING PAGE, FAQ, CLAUDE.MD SUPPORT JS.MD/support.js` — support widget/helpers.

## Next: Tailwind + TypeScript Port

The static landing HTML needs to move to a modern stack:

1. **Target**: Next.js + Tailwind CSS + TypeScript (likely in `nextjs-checkout/` or a new `landing/` folder)
2. **Scope**: Full landing page + FAQ + Terms structure
3. **Preserve**: All animations (Intersection Observer, scroll RAF), phone mockups, demo cycles
4. **Decisions pending**:
   - Framework: Next.js or vanilla React?
   - Structure: Monolithic page component or per-section components?
   - Deploy: Worker-static or Next.js server?

## Bilingual Support

- Static UI (FAQ, landing copy) can be pre-translated and toggled client-side (see `FAQ.dc.html` pattern)
- Vendor-entered content (product names/descriptions) requires backend translation: on entry, on read, or machine-translated + flagged for review
- `navigator.language` auto-detection with `localStorage` override for manual switch

## Important Notes

- The new `landing.html` is the source of truth; old `edgeforge-landingv12.html`, `qwenedgeforge.html`, `edgeforge-desktop-prototype.html`, and similar files should not be deployed
- ToS update needs legal review before going live
- Demo animations should remain smooth and performant in the React/Tailwind version; Intersection Observer and RAF patterns are efficient and should be preserved
- Product detail page mockup (Sell Anywhere section) uses inline styles in the current HTML; extract to Tailwind utility classes during port

## Files to Sunset

- `edgeforge-landingv12.html`
- `qwenedgeforge.html`
- `edgeforge-desktop-prototype.html`
- Any other old landing variants

Use `landing.html` as the canonical reference for the port.
