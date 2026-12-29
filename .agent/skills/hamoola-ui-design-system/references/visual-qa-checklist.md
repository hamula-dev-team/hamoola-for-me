# Visual QA & Interaction Testing Checklist

Use at feature/phase closure (`L4` per `02-web-architecture.md`) or whenever assembling a UI review ZIP package.

## 1. Honest Separation of Test Layers
Always report these three layers **separately** — never conflate them:
* **Mocked UI Check (Playwright `page.route`):** Verifies visual rendering, states, responsive layouts, RTL/LTR, Dark/Light, copy, and error-code mapping.
* **Real API + Isolated DB Check:** Verifies HTTP contracts, `ApiResponse<T>`, idempotency replay, double-entry ledger reconciliation, and DB constraints against a disposable cloned database (never mutating the dev DB).
* **Full Browser E2E (Real UI -> Real API -> Real DB):** Zero `page.route` mocking for the flow under test; required at `T7` / pre-merge / critical financial & auth flows.

## 2. Verify Actual Theme, Locale & Storage Keys Before Asserting
* **Read the portal's `ThemeProvider` / `themeContext.ts` first** to use the exact `localStorage` key (e.g., `hamoola.shipperweb.theme` with dots, NOT underscores!).
* Assert **`document.documentElement.dataset.theme === 'dark'`** and computed `background-color` differs from Light Mode before saving any Dark screenshot!
* Assert `document.documentElement.dir === 'rtl'` (`ar`) and `'ltr'` (`en`).

## 3. Required Matrix & Assertions
* **Viewports:** Desktop (`1440×900`), Tablet/Split (`1024×768` or `768×1024` when layout shifts), Mobile (`390×844` **full-page** showing header, card, alerts, CTAs, and list/ledger!), and Compact Mobile (`320×640`). Assert `scrollWidth <= clientWidth` (no horizontal overflow).
* **Layout Clearance:** Check `getBoundingClientRect()` between fixed sidebar and main heading/content so RTL/LTR stitching never hides overlap.
* **Critical Visual & Behavioral Assertions (not screenshots alone!):**
  * **Zero legacy/banned terms** (`الكفالة`, `كفالة`, `التاجر`, raw role codes, tech jargon).
  * **Exact row counts** in ledger, deposit ledger, and compensations tabs (zero mirror duplicates).
  * **`403` Full vs Partial:** Assert **both** financial numbers **and** action buttons (`Top Up`, `Withdraw`, `PDF`, `Add/Manage Accounts`) are hidden on full `403`, and zero stale values survive.
  * **`UnknownOutcome` End-to-End Flow:** Trigger `HTTP 408` -> assert key saved without sensitive fields -> `page.reload()` -> assert single clear banner & `متابعة العملية` -> trigger retry -> assert **exact identical `idempotencyKey`, `currencyCode`, and `amount`** sent on the wire -> `200` clears pending state!
  * **Keyboard & Focus:** Test `Tab` order, visible focus ring, `Enter`/modal confirm, `Escape` dismissal (`useEscapeLayer`), and focus restoration to the invoking trigger button.
  * **Zero console errors** & zero unexpected failed requests.

## 4. UI Review Package Standard
* Save outside Git repos (`d:\HamoolaProject\<Phase>_<Portal>_UI_Review*.zip`).
* Include: standalone offline `index.html` with base64-embedded PNGs, original raw `screenshots/*.png`, reusable scripts (zero secrets!), optional interaction recordings/trace/assertions summary, and `README.md`.
* Label every screenshot accurately in Arabic and verify **visually** (via inspection) that Dark really looks Dark, Mobile full-page shows the full flow, and labels match pixels.
