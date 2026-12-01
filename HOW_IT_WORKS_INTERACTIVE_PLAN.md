# How It Works — Interactive Component Plan

## Overview
Transform the "How it Works" section into a guided, interactive walkthrough that demonstrates the full vendor → admin → customer journey using a single product example. Users follow a "Click Me" indicator through three sequential steps, each revealing a different perspective of the EdgeForge platform.

## User Flow

```
Step 1: Add Product
    ↓ (auto-close after animation)
"Click Me" moves to Step 2
    ↓
Step 2: Inventory Created
    ↓ (auto-close after 3 seconds)
"Click Me" moves to Step 3
    ↓
Step 3: Customer Demo
    ↓ (requires X to close)
```

---

## Step 1: "Add the Product"

### Trigger
- **Click target**: Step 1 card in "How it Works" section
- **Visual indicator**: "Click Me" label with downward arrow, subtle bounce animation (similar to scroll hints)

### Modal Behavior
- **Content**: Product entry form showing:
  - Product name field
  - Price field
  - Description field
  - Image upload/display area
  - Category dropdown
  - "Has variants" toggle (if checked, variant fields appear)
  - "Save product" button

### Animation
- Modal opens
- Form fields auto-fill with example data:
  - Name: "Laser Engraved Hardwood Plaque"
  - Price: "$49.99"
  - Description: "Precision laser-engraved on sustainably harvested natural hardwood. Hand-finished with organic beeswax."
  - Image: `https://edgeforge.works/demo/demo-product.png`
  - Category: "Home & Decor"
  - Variants: Empty (not checked)
- Fields populate sequentially with typing animation (no manual input)
- No button interaction required

### Auto-Close
- Modal closes automatically after animation completes
- "Click Me" indicator moves to Step 2

### Assets Used
- All from `/demo` folder (local + live deployed)
- Same product used in Steps 2 and 3

---

## Step 2: "QR Code Created"

### Trigger
- **Click target**: Step 2 card
- **Visual indicator**: "Click Me" label with arrow, bounce animation

### Modal Behavior
- **Content**: Admin inventory panel showing:
  - Grid/table view of products (nicely formatted, Excel-style but designed)
  - Product row from Step 1 highlighted/emphasized
  - Columns: Product Name, Price, Category, QR Status, Actions
  - Product data reuses Step 1 example

### Display Duration
- Modal opens
- Shows inventory row for ~3 seconds (timing subject to refinement)
- Auto-closes after duration expires
- No interaction required from user

### Responsive Design
- **Mobile view**: Single column, stacked layout
- **Desktop view**: Full grid/table format
- Adapts to any screen size

### Auto-Close
- Modal closes automatically after ~3 seconds
- "Click Me" indicator moves to Step 3

### Assets Used
- Reuses product from Step 1 (same name, price, category)
- No new assets needed

---

## Step 3: "Scan to Cart to Pay"

### Trigger
- **Click target**: Step 3 card OR customer product preview
- **Visual indicator**: "Try it live on your phone" message with arrow, bounce animation

### Initial Display
- Shows a preview of the actual customer-facing product card
- Displays: Product image, name, price, description
- Visual representation of what Step 1 + 2 created
- Invites scanning with phone

### Modal Behavior
- **Content**: Embedded iframe of `https://edgeforge.works/demo/`
- Displays the retail-tag.html mockup (physical price tag)
- User can scan QR code with their phone
- Opens demo-product.html checkout flow

### Close Behavior
- **Explicit close required**: X button in top-right corner
- Does NOT auto-close
- User controls when to dismiss after interacting with demo

### No "Click Me" Move
- Step 3 is the final interactive demo
- No further progression after this

---

## Technical Implementation

### Files to Create/Modify

1. **landing-v1.html**
   - Make Step 1, 2, 3 cards clickable
   - Add "Click Me" indicator element (similar to existing `.scroll-hint`)
   - Add click handlers for each card
   - Add JavaScript for modal open/close + indicator movement
   - Responsive design (mobile/desktop)

2. **step-1.html** (NEW)
   - Product entry form mockup
   - Auto-fill animation logic
   - Mobile phone UI frame (like demo-product.html)
   - Auto-close trigger after animation

3. **step-2.html** (NEW)
   - Admin inventory panel mockup
   - Grid/table product listing
   - Mobile/desktop responsive views
   - Auto-close trigger after 3 seconds

4. **step-3.html** (reference only)
   - Already exists as landing.html current Step 3 card preview
   - When clicked, opens retail-tag modal

### Modal Structure
```
Modal Container
├── Header (with X close button, visible on Step 1 & 3, optional on Step 2)
├── Content (iframe or embedded content)
└── Footer (optional for messaging)
```

### "Click Me" Indicator
- **HTML**: Similar to existing `.scroll-hint` element
- **Styling**: 
  - Text: "Click Me" or "Click Here"
  - Arrow pointing down/toward next step
  - Subtle color (e.g., var(--brand-orange) or accent color)
- **Animation**: 
  - Bounce effect (similar to scroll hint's `hintdrop` animation)
  - Continuous loop until card is clicked
  - Smooth transition when moving to next step

### JavaScript Logic Flow
```javascript
// Initialize
showClickIndicator('step-1');

// Step 1 Click Handler
step1Card.onclick = () => {
  openModal('step-1.html');
  // Auto-close after animation (e.g., 3-4 seconds)
  setTimeout(() => {
    closeModal();
    moveClickIndicator('step-2');
  }, 3500);
}

// Step 2 Click Handler
step2Card.onclick = () => {
  openModal('step-2.html');
  // Auto-close after viewing (3 seconds)
  setTimeout(() => {
    closeModal();
    moveClickIndicator('step-3');
  }, 3000);
}

// Step 3 Click Handler
step3Card.onclick = () => {
  openModal('https://edgeforge.works/demo/');
  // Requires manual X close (no auto-close)
}
```

---

## Design Considerations

### Consistency
- All three steps use the same product (Laser Engraved Hardwood Plaque, $49.99)
- Assets shared across `/demo` folder
- Visual styling matches existing landing page

### Pacing
- Step 1: Animation duration (estimate 2-3 seconds)
- Step 2: View duration (3 seconds, adjustable)
- Step 3: User-controlled (no time limit)

### Accessibility
- "Click Me" indicator visible and obvious
- Modal close button always accessible (Step 1 & 3)
- Keyboard navigation support
- Skip option for users who want to jump ahead? (TBD)

### Responsive Behavior
- Mobile: Full-width modals
- Desktop: Centered modals with max-width constraints
- Step 2 grid: Adapts from stacked (mobile) to full table (desktop)

---

## Success Criteria

✓ Click Me indicator appears on Step 1 initially  
✓ Step 1 modal opens, animates, auto-closes  
✓ Click Me moves to Step 2 after Step 1 closes  
✓ Step 2 modal opens, displays for 3 seconds, auto-closes  
✓ Click Me moves to Step 3 after Step 2 closes  
✓ Step 3 shows customer product preview  
✓ Step 3 modal requires X click to close  
✓ Retail-tag demo loads in Step 3 modal (https://edgeforge.works/demo/)  
✓ All responsive on mobile + desktop  
✓ Product data consistent across all steps  

---

## File Locations

- **landing-v1.html**: `/Users/bluegecko/Desktop/POS VENDORS/LANDING PAGE, FAQ, CLAUDE.MD SUPPORT JS.MD/landing-v1.html`
- **step-1.html**: `/demo/` (locally + deployed to https://edgeforge.works/demo/step-1.html)
- **step-2.html**: `/demo/` (locally + deployed to https://edgeforge.works/demo/step-2.html)
- **step-3.html**: Reference (uses existing landing.html preview)

---

## Next Steps

1. Review and approve this plan
2. Build step-1.html (product entry form)
3. Build step-2.html (admin inventory grid)
4. Modify landing-v1.html (add interactivity + indicators)
5. Test flow on mobile + desktop
6. Deploy to Cloudflare `/demo` folder
