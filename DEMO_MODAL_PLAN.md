# Demo Modal Implementation Plan

## Overview
Add interactive demo modals to the landing page that show vendors the EdgeForge experience without leaving the site.

## Components
1. **Price Tag Demo Modal** (retail-tag.html in iframe)
   - Shows the red price tag with QR code
   - Triggers when vendor clicks "See it in action" or similar CTA
   
2. **Product Checkout Demo Modal** (product-demo.html in iframe or new tab)
   - Shows the full customer checkout experience
   - Triggered by scanning QR from price tag demo

## Cross-Device Close Behavior
**Goal**: When product-demo.html opens on phone, the price tag modal automatically closes on desktop

**Setup**:
1. Generate unique token when modal opens on desktop
2. Pass token in QR code URL (as parameter)
3. When product-demo.html loads on phone, it detects the token
4. Phone makes API call to signal completion
5. Desktop listens for the signal (polling or WebSocket)
6. When signal received, desktop iframe closes automatically

**Status**: Not yet implemented - waiting for modal to be added to landing page first

## Next Steps
1. Add modal structure to landing.html
2. Load retail-tag.html in iframe within modal
3. Implement cross-device close mechanism
4. Test flow: desktop → scan → phone opens → modal closes

## Files Involved
- landing.html (add modal)
- retail-tag.html (existing price tag)
- product-demo.html (existing checkout demo)
- Backend API endpoint (new - to handle close signal)
