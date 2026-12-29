---
trigger: glob
globs: "**/DriverApp/**/*.dart, **/ShipperApp/**/*.dart"
---

# Rule 17: Mobile Centered Modal Dialogs for Offline, Data-Fetch Failure & System Messages

In all mobile applications, present system-level alerts, offline notices, data-fetch failures, and operational errors as **clean, centered modal dialogs** floating over a dimmed scrim. Do **not** embed system feedback banners, top warning strips, or layout-shifting status boxes inside screen layouts.

## 1. Scope & Separation of Concerns (Critical Boundaries)
Apply this modal pattern selectively to protect clarity and prevent alert fatigue:
- **Use a Centered Modal Dialog for:** Genuine offline blocking events on user actions, initial data-fetch failures when opening profile/document/session screens offline, failed server/network requests affecting the user's current action, session expiration, and critical system warnings that require user awareness.
- **Keep Inline (Exception — Form Validation):** Input validation errors for specific form fields **must remain adjacent to their corresponding input field** (proximity principle). Never move field-level validation into a centered modal dialog. Validate on blur or submit—not aggressively mid-keystroke.
- **Offline Caching First:** When a screen can meaningfully display cached/local data without an active connection, keep showing that cached content smoothly without wiping it.

## 2. Offline vs Data-Fetch Failure Modals (Exact Anatomy & Copy)
Strictly separate user-initiated action offline events from screen-open data-fetch failures:

### A. Action Offline Modal (`"انت غير متصل بالانترنت"`)
- **When to use:** Exclusively when a **user-initiated write/action** requiring live internet fails due to missing connectivity (Login, Register, OTP, Set/Reset/Change Password, Submit/Update Verification, Session revoke, Account deletion).
- **Anatomy (top to bottom):**
  1. **Top Leading Icon:** Minimal, clear offline/no-connection vector icon centered at the top.
  2. **Message Copy:** Exact Arabic text: **`"انت غير متصل بالانترنت"`** *(localized via project keys in non-Arabic locales)*.
  3. **Single Dismiss Button:** One primary button labeled **`"حاول مرة أخرى"`** (`"Try again"` in English).
- **Button Behavior:** Dismisses the modal **only** without firing an automatic network request and without clearing form inputs. It only re-triggers if the user taps the action button again while still offline.

### B. Data-Fetch Failure Modal (`"تعذر جلب البيانات"`)
- **When to use:** Exclusively when **opening a profile, document, verification, or session screen** (`ملف السائق`, `ملف الشاحن`, `تحقق الهوية`, `ترقية الأعمال`, `الجلسات`) and the initial `GET` request fails due to missing internet connectivity.
- **Anatomy (top to bottom):**
  1. **Top Leading Icon:** Minimal, clear offline/no-connection vector icon centered at the top.
  2. **Message Copy:** Exact Arabic text: **`"تعذر جلب البيانات"`** *(localized via project keys in non-Arabic locales)*.
  3. **Single Dismiss Button:** One primary button labeled **`"حاول مرة أخرى"`** (`"Try again"` in English).
- **Button Behavior:** Dismisses the modal **only** without firing a network request or reloading the screen—keeping the screen and any displayed data exactly as they are. It only re-triggers if the user exits and re-enters that profile/document screen **again** while still offline.

Keep both dialogs uncluttered: no raw technical error codes, secondary descriptions, or redundant page banners behind them.

## 3. Triggering, Verification & Anti-Spam Rules
- Verify actual reachability before triggering an offline/data-fetch modal to avoid false positives from brief signal flickers.
- **Deduplication / Debouncing:** Display **at most one** modal dialog at a time. Never stack multiple dialogs or re-open immediately from queued/background retries. After the user taps **`"حاول مرة أخرى"`**, keep the dialog dismissed until the user re-enters the profile/document screen (for `Data-Fetch Failure`) or triggers a new network action (for `Action Offline`).

## 4. Action Hierarchy
- **Offline & Data-Fetch Failure modals (`"انت غير متصل بالانترنت"` / `"تعذر جلب البيانات"`):** Use a **single dismiss button** labeled **`"حاول مرة أخرى"`** (`"Try again"` in English) whose sole action is closing the modal without initiating a network call from inside the dialog.
- **Other general system/informational alerts:** Use a **single primary acknowledgement button** (`"حسنا"` in Arabic / `"OK"` in English).

## 5. Design System Compliance, Dual-Theme & Non-Color Signaling
- **No hardcoded colors:** Strictly reuse each project's existing semantic design tokens (surface, foreground, muted, border, primary, error/destructive, scrim, typography, radius, elevation, and spacing scale).
- **Light & Dark Mode parity:** Ensure dedicated theme-aware surfaces and verify readable contrast ratios in **both Light Mode and Dark Mode** (do not rely on automatic color inversion).
- **WCAG 2.2 Minimum Contrast:**
  - Normal text: at least **`4.5:1`**
  - Large text (`18 pt` regular / `14 pt` bold+) and essential UI icons/borders: at least **`3:1`**
- **Never rely on color alone:** Always communicate error, warning, or offline state using **icon + concise text** alongside semantic color tokens so states remain clear for color-blind users.

## 6. Accessibility, Motion, Direction & Adaptive Layout
- **Directionality (`RTL` / `LTR`):** Respect active document/locale direction (`dir="rtl"` for Arabic, `dir="ltr"` for English) for text alignment, button ordering, and directional icons.
- **Touch Targets:** Ensure every modal button meets minimum platform targets (**`44 × 44 pt`** on iOS, **`48 × 48 dp`** on Android; default to **`48 × 48`** in cross-platform apps such as Flutter/React Native) with comfortable spacing between multiple buttons.
- **Focus, Screen Readers & Back Navigation:** Trap keyboard/accessibility focus inside the modal while open, announce the message to VoiceOver/TalkBack, support Dynamic Type / text scaling without clipping or overflow, and allow logical dismissal via Android's back button / Predictive Back gesture.
- **Reduced Motion:** Use subtle, fast enter/exit transitions (`~150ms–200ms`). When system `reduced motion` is enabled, swap scale/zoom motion for a simple quick opacity fade.
- **Safe Areas & Adaptive Width:** Respect system safe areas (status bar, gesture bar, notches, foldable hinges) and cap dialog width comfortably across `compact` phones through `medium`/`expanded` tablets and foldables.

## 7. State Preservation & Content Discipline
- Opening or dismissing a modal dialog must **never wipe form inputs, scroll position, or cached screen state** behind the scrim.
- Keep all messages human-readable, calm, concise, and blame-free. Never display raw stack traces, HTTP codes, JSON payloads, or lengthy technical paragraphs to end users.
