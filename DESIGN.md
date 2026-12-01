---
name: Remote POS
description: A quiet market-workbench interface for QR-led vendor commerce.
colors:
  ink: "#141414"
  paper: "#ffffff"
  market-ground: "#f6f5f2"
  soft-ink: "#6b6660"
  hairline: "#e4e0d8"
  vendor-accent: "#16735b"
  focus: "#005fcc"
  success: "#1c6b3f"
  warning: "#8a5a0a"
  danger: "#9b3c30"
typography:
  display:
    fontFamily: "Fraunces, Georgia, serif"
    fontSize: "clamp(1.8rem, 5vw, 2.625rem)"
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  control: "10px"
  panel: "14px"
  feature: "16px"
  product: "26px"
spacing:
  compact: "8px"
  control: "12px"
  section: "24px"
  page: "56px"
components:
  button-primary:
    backgroundColor: "{colors.vendor-accent}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
  panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "16px"
---

# Design System: Remote POS

## Overview

**Creative North Star: "The Market Workbench"**

Remote POS should feel like a well-kept tool used at a real booth: calm in bright ambient light, compact enough for quick operations, and never confused with a marketing site. Warm off-white ground, white working surfaces, dark ink, quiet hairlines, and restrained depth keep product imagery and operational state in charge.

Brand expression comes from precise typography and each vendor's accent. Platform authority stays deliberately neutral; Vendor Admin may inherit a tenant accent, but the interface derives a readable foreground and keeps focus treatment independent of that color.

**Key Characteristics:**

- Bright, paper-like working surfaces for outdoor and market use.
- Tight control groups separated by generous section spacing.
- Product photography leads customer pages; controls recede until needed.
- State is explicit: locked, loading, empty, error, scanning, handoff, and paid.

## Colors

The palette is warm-neutral and task-led. Ink carries hierarchy; the vendor accent is reserved for active navigation and primary action.

**The Readable Accent Rule.** Tenant accents never assume white text. Compute black or white foreground from contrast, and use the fixed blue focus ring independently.

**The Platform Neutrality Rule.** Master Admin uses dark ink as its primary action color; vendor color does not leak into platform-wide authority.

## Typography

**Display Font:** Fraunces (Georgia fallback)  
**Body Font:** Inter (system sans-serif fallback)

Fraunces gives product names and workspace headings a human market character. Inter keeps dense controls, tables, prices, and status copy immediately legible.

- **Display** (500, responsive up to 42px, 1.05): page and product titles.
- **Title** (500, 19–28px): panel and checkout-handoff headings.
- **Body** (400–500, 14–16px, 1.55): instructions and descriptions.
- **Label** (600, 11–13px): controls, statuses, and compact metadata.

## Layout

Admin uses a centered 1040px control plane; Vendor Admin uses a centered 1120px workspace; the customer product surface is a focused 460px mobile column. Desktop vendor selling is a scanner-and-cart split. Below the mobile breakpoint it becomes a single column, keeps primary actions within thumb reach, and constrains the camera field to the available viewport.

Use compact 8–14px spacing inside control groups, 22–26px between sections, and 48–56px at page endings. Sticky navigation and checkout regions may preserve context, but they must not obscure content or dialog focus.

## Elevation & Depth

The system is flat by default. Hairlines separate most surfaces; a wide, soft, downward shadow is reserved for product imagery, the active checkout handoff, and floating feedback. Never pair a heavy border with a heavy shadow.

**The Work Surface Rule.** Panels remain quiet at rest. Elevation signals an object the user is actively holding, reviewing, or handing off.

## Shapes

Controls use gently rounded 10px corners. Panels use 14–16px. Product photography and customer purchase controls may use the larger 18–26px family. Pills are limited to compact statuses, tabs, counts, and chips.

## Components

### Buttons

Primary buttons use the active surface's authority color with a contrast-derived foreground, 10–14px radius, and 9–17px vertical padding depending on context. Ghost buttons are white with a quiet hairline. Every interactive control uses the offset blue focus ring.

### Cards / Containers

Panels are white with one hairline and 14–16px corners. Avoid nested cards; use rows, dividers, and spacing inside a single task surface.

### Inputs / Fields

Inputs are white, hairline-bordered, and 10–12px rounded. Labels remain visible; placeholders never replace labels. Errors identify both the problem and recovery.

### Navigation

Admin and Vendor navigation use scrollable pill tabs with complete tab semantics, roving tabindex, and Arrow/Home/End support. Active tabs use the authority color; inactive tabs remain white.

### Scanner and Handoff

The camera field is a dark, bounded working region with a clear reticle and live status. Camera failure always exposes manual selection. A checkout handoff stops scanning and becomes a stable white surface with total, QR, Open, Copy, and Share actions.

## Do's and Don'ts

### Do:

- **Do** keep Master Admin, Vendor Admin, and customer product tasks visibly distinct.
- **Do** keep prices and checkout totals server-authoritative.
- **Do** provide manual recovery for camera and clipboard/share failures.
- **Do** preserve keyboard focus through tabs, carts, and scanner dialogs.

### Don't:

- **Don't** put selling, inventory editing, or tenant presentation controls in Master Admin.
- **Don't** expose Stripe routing, Etsy credentials, or private listing payloads to Vendor Admin JavaScript.
- **Don't** use the customer product page as an unauthenticated seller console.
- **Don't** reintroduce Tap to Pay, Stripe Terminal, or device-token UI into the active web product.
