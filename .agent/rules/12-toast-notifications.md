# Rule 12: Web Floating Toast Notifications & Direction-Aware Feedback

All transient system messages in web interfaces—including errors, warnings, success confirmations, and informational notices—must be rendered as **floating, auto-dismissing toast notifications**. Avoid static full-width banners, intrusive modal alerts, or inline message boxes that shift page layout for transient feedback.

## 1. Direction-Aware Positioning & Stacking
Anchor and animate toasts strictly according to the active interface language and document direction (`dir`), using CSS logical properties (`inset-inline-start`) so layout flips automatically:
- **Arabic / RTL (`dir="rtl"`):** Anchor the overlay container to the **right edge** (typically bottom-right with safe viewport padding, e.g., `24px`).
- **English / LTR (`dir="ltr"`):** Anchor the overlay container to the **left edge** (typically bottom-left with safe viewport padding, e.g., `24px`).
- Use a fixed overlay with a high `z-index` so messages never push or reflow page content.
- Stack notifications vertically with consistent spacing (e.g., `12px` gap) and cap visible toasts at **3 simultaneous items** (newest slides in and shifts older items cleanly, or excess items queue).
- Use responsive width bounds (e.g., `min-width: 280px; max-width: 380px`, collapsing cleanly on narrow viewports without horizontal overflow).

## 2. Direction-Aware Motion & Lifecycle
- **Enter:** Slide smoothly in from the anchored viewport edge paired with a subtle fade-in (`~200ms–250ms`, ease-out easing):
  - **Arabic / RTL:** Slide in from outside the **right edge** (positive horizontal offset → `0`).
  - **English / LTR:** Slide in from outside the **left edge** (negative horizontal offset → `0`).
- **Exit:** Slide back out toward the same originating edge with a quick fade-out (`~150ms–200ms`) when the timer expires or when manually dismissed.
- Respect `prefers-reduced-motion` by swapping horizontal slides for quick opacity fades.

## 3. Display Duration & Timer Bar
- Include a slim horizontal countdown progress bar along the inside bottom edge of each toast to indicate remaining display time, aligned to the active reading direction (`inset-inline-start` / `transform-origin` flipped between RTL and LTR).
- Default auto-dismiss durations:
  - **Error:** `5000ms–6000ms`
  - **Warning:** `4500ms`
  - **Success / Info:** `3500ms`
- Pause the countdown timer and progress indicator while hovered or keyboard-focused, and resume when pointer/focus leaves.
- Provide a subtle, clickable dismiss control (`×`) to close the toast immediately.

## 4. Design System Compliance & Light/Dark Mode Support
- **Follow each project's existing design system strictly:** Reuse the project's established typography, border radius, border weights, spacing scale, iconography style, and elevation/shadow rules.
- **No hardcoded palettes:** Never introduce fixed or arbitrary colors. Always map toast surfaces, borders, text, icons, and countdown indicators to the project's existing **semantic tokens** (`error`/`destructive`, `warning`, `success`, `info`, `surface`, `foreground`, `muted`, `border`).
- **Dual-theme compatibility (Light & Dark Mode):** Ensure every toast state renders cleanly with strong readability, accessible contrast ratios, and clear boundary separation against the underlying page in **both light mode and dark mode** via theme-aware CSS variables or design tokens.

## 5. Internal Layout & Content Discipline
- Mirror internal toast anatomy via document direction: leading semantic status icon (`inline-start`: right in Arabic, left in English) → concise message copy (**1–2 short lines max**, aligned to `start`) → trailing dismiss button (`inline-end`: left in Arabic, right in English).
- Keep messages clear, human-readable, and direct. Never dump raw stack traces, long technical paragraphs, or crowded multi-button controls inside a toast.

## 6. Accessibility & Constraints
- Assign `role="alert"` (`aria-live="assertive"`) to error toasts and `role="status"` (`aria-live="polite"`) to warning, success, and info toasts.
- Ensure the dismiss control has an accessible label and full keyboard support.
- Do not duplicate the same transient error inside both a toast notification and a static page banner.
