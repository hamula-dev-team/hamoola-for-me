---
trigger: glob
globs: "**/AdminWeb/**/*, **/MainWeb/**/*, **/PartnerWeb/**/*, **/ShipperWeb/**/*"
---

# SYSTEM RULES: Web Floating Toast Notifications & Direction-Aware Feedback (`Rule 12`)

All transient action and system feedback messages in Hamoola web portals (`AdminWeb`, `MainWeb`, `PartnerWeb`, `ShipperWeb`)—such as save confirmations, publish confirmations, copy/export feedback, concurrency conflicts (`409`), and unexpected transport/server failures—**MUST** render as **floating, auto-dismissing toast notifications**. Avoid static full-width banners, intrusive modal alerts, or layout-shifting inline boxes for transient feedback.

> **Boundary with Rule 09 & EmptyState (`09-sequential-validation-and-feedback.md`, `11-ui-design-standards.md`):**
> - Client-side form validation errors **MUST NOT** be moved into auto-dismissing toasts; they stay governed strictly by **Rule 09** (one inline form alert evaluated sequentially on submit and dismissed on field focus/interaction).
> - Never duplicate the same transient error inside both a toast notification and a static banner or `<EmptyState>` that already renders the same error.
> - *(For Mobile `DriverApp`/`ShipperApp` transient feedback, see `03-mobile-architecture.md` §4.)*

---

## 1. Direction-Aware Positioning (`end-6` Safe Zone) & Stacking
Anchor and animate toasts strictly according to active document direction (`dir`) using CSS logical properties (`inset-inline-end`) so layout flips cleanly between Arabic and English while staying clear of the `start-0` navigation rail (`72px–260px`):
- **Arabic / RTL (`dir="rtl"`):** Anchor to **bottom-end (left)** (`bottom-6 end-6` on desktop/tablet; `inset-x-4 bottom-4` on compact viewports).
- **English / LTR (`dir="ltr"`):** Anchor to **bottom-end (right)** (`bottom-6 end-6` on desktop/tablet; `inset-x-4 bottom-4` on compact viewports).
- Render inside a fixed viewport overlay (`z-50`), stack vertically (`gap-3`), cap visible items at **3 simultaneous toasts**, and constrain desktop widths (`min-width: 280px; max-width: 380px`).

## 2. Direction-Aware Motion & Lifecycle
- **Enter:** Slide in from the anchored `end` edge with subtle fade (`--motion-standard`, `220ms`, `cubic-bezier(0.16, 1, 0.3, 1)`).
- **Exit:** Slide out toward the originating `end` edge (`--motion-fast`, `150ms`).
- Respect `@media (prefers-reduced-motion: reduce)` with opacity-only transitions (`<= 50ms`).

## 3. Display Duration, Countdown Progress & Controls
- Render a slim bottom countdown bar (`h-[3px]`) anchored from `start-0` matching active reading direction.
- Default auto-dismiss durations: `error` (`5500ms`), `warning` (`4500ms`), `success`/`info` (`3500ms`).
- **Pause on Hover or Focus:** Pause timer and progress bar on pointer hover or keyboard focus, and resume on leave.
- Provide a keyboard-accessible dismiss button using Tier-1 `<AppIcon name="close" size="xs" />` (never literal `×`) with localized `aria-label` (`common:actions.close`).

## 4. Semantic `@theme inline` Tokens & Anatomy (`DESIGN_GUIDELINES.md`)
- Follow `Cairo` typography, `rounded-[14px]` card radius, `1px` border, and subtle elevation (`shadow-lg`) across Light & Dark modes using canonical `@theme inline` tokens:
  - Surface & Text: `bg-surface`, `text-ink`, `text-ink-muted`
  - `success`: `border-success-border`, `bg-success-soft`, `text-success` / `text-success-strong`
  - `warning`: `border-warning-border`, `bg-warning-soft`, `text-warning` / `text-warning-strong`
  - `error`: `border-danger-border`, `bg-danger-soft`, `text-danger` / `text-danger-strong`
  - `info`: `border-primary-border`, `bg-primary-soft`, `text-primary` / `text-primary-text`
- Pair every tone with its Tier-1 `<AppIcon>` (`check`, `shieldWarning`, `alertTriangle`, `info`) per `Rule 08`.
- Anatomy: leading icon badge (`inline-start`) -> concise single-language copy (**1–2 short lines max**, `text-start`, no stack traces/paths/raw codes) -> trailing `<AppIcon name="close" />` (`inline-end`).

## 5. Accessibility & Live Regions
- Assign `role="alert"` (`aria-live="assertive"`) to **`error`** toasts and `role="status"` (`aria-live="polite"`) to **`warning`**, **`success`**, and **`info`** toasts.
