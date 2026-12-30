# Web Portals Reference (`AdminWeb`, `ShipperWeb`, `PartnerWeb`, `MainWeb`)

Read alongside [`DESIGN_GUIDELINES.md`](../../../../DESIGN_GUIDELINES.md) (tokens/accents/media) and [`FRONTEND_DESIGN_GUIDELINES.md`](../../../../FRONTEND_DESIGN_GUIDELINES.md) (architecture/performance).

## 1. Portal Calibration & Strict Role Isolation
* **`AdminWeb`:** Operational control plane (`SuperAdmin`, `Admin`, `FinanceAdmin`). Unified tables (`.admin-table-shell` + `.admin-data-table` + `TableToolbar` + `ResizableSortableTh`). Settings use start-side rail + constrained single-column pane + Sticky Save Bar with mandatory `changeReason`.
* **`ShipperWeb`:** *Individual* (simple 2-stop loads, quiet exempt security deposit strip when applicable, prominent available wallet) vs *Commercial* (multi-stop, customs/units, organizational policies & compensations). Zero carrier-internal leakage when accepting/awarding bids.
* **`PartnerWeb`:** *Inbound* (browse/bid/instant-book, deposit eligibility & fleet assignment) vs *Outbound* (external client loads keeping client names hidden from market/drivers).
* **`MainWeb`:** Public marketing & portal gateway only — zero auth, zero workspace hotkeys (`Rule 06`, `Rule 16`).

## 2. Layout, Dialogs, Cards & Controls
* **Centered Dialogs vs Dedicated Pages:** Short focused forms/confirmations/brief specs use `CenteredModal` (centered action group, responsive wrapping, LIFO `Escape` via `useEscapeLayer`, focus restoration). Complex multi-step editors, large maps, or multi-card profiles use dedicated routes (`/:id`). Avoid side drawers as primary create/edit views.
* **Dashboard & Card Discipline:** Hero KPI earns top weight (e.g., Available Balance). Don't give every minor metric a separate bordered box; collapse secondary metrics into concise summaries, tabs, or expandable `<details>` / toggle rows.
* **Tables vs Cards:** Use tables for multi-attribute comparison & ledgers; use cards for actionable summaries. Keep clean uniform 4-sided `1px` borders in Light & Dark Mode (`bg-surface border-line-card` via `.admin-surface-card` / `.partner-surface-card` / `.shipper-surface-card` inside `@layer components`) so cards never wash into `bg-canvas` — **never add one-sided colored stripes (`border-inline-start` / `.card-stripe-*`) to cards**. Pair actionable cards with `.surface-card-interactive`, header/KPI icons with `.icon-chip .icon-chip--<tone>`, and controls with standardized `.btn-*` variants (`DESIGN_GUIDELINES.md` §14).
* **Rich Financial Selects (`DESIGN_GUIDELINES.md` §10):** Render `PaymentBrandIcon` inside `bg-logo-plate` in both closed triggers and open rows via `SearchableSelect` `items`. Never render plain text `<option>` rows for banks/wallets/remittance accounts.
* **Rule 09 / Rule 12 / Rule 16:** Client validation stays inline (max 1 error on submit, cleared on focus); transient results use floating end-anchored toasts (max 3 stacked, `aria-live`, never duplicating an `<EmptyState>`); shortcuts match `KeyboardEvent.code`, ignore IME/inputs, and never bind `Ctrl/Cmd+S` to irreversible actions.
* **Responsive Breakpoints:** Verify Desktop (`1440px`), Tablet/Split (`768px–1024px`), Mobile (`390px`), and Compact Mobile (`320px`) with zero horizontal overflow (`scrollWidth <= clientWidth`).
