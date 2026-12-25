---
name: hamoola-ui-design-system
description: >-
  Implementation playbook for Hamoola's Sovereign Industrial Freight Design
  System across all 6 portals (AdminWeb, ShipperWeb, PartnerWeb, MainWeb,
  ShipperApp, DriverApp): CSS @theme tokens, Flutter ThemeExtension, Cairo
  bilingual RTL, 3-tier local AppIcon vectors, PH01-PH09 steppers, MapLibre GIS
  telemetry, and strict role isolation.
---

# Hamoola UI/UX Implementation Playbook (`All 6 Portals`)

Use this skill when implementing UI screens, components, themes, maps, or localizations across **`AdminWeb`**, **`ShipperWeb`**, **`PartnerWeb`**, **`MainWeb`**, **`ShipperApp`**, and **`DriverApp`**. All exact color hexes, typography, and brand specs live in [`DESIGN_GUIDELINES.md`](../../../DESIGN_GUIDELINES.md), and behavioral gates live in [`11-ui-design-standards.md`](../../rules/11-ui-design-standards.md).

---

## 1. Per-Platform Token Architecture (Zero Hardcoded Colors)

### A. React Web Portals (`AdminWeb`, `ShipperWeb`, `PartnerWeb`, `MainWeb` — Tailwind v4)
1. **CSS Variable + `@theme inline` Engine (`src/index.css`):**
   * Define `:root` (Light Default) and `:root[data-theme="dark"]` portal variables (`--<portal>-canvas`, `--<portal>-surface`, `--<portal>-primary`, `--<portal>-copper`, status tones, `--motion-fast`, `--motion-standard`, `--motion-emphasis`).
   * Portal Primary Accents (`DESIGN_GUIDELINES.md` §2): `AdminWeb`/`MainWeb` use Sovereign Indigo-Plum (`#3B2878` / `#8B7CF6`); `ShipperWeb` and `PartnerWeb` use Deep Industrial Teal (`#0F5C6E` / `#14B8A6`) over the identical neutral canvas & Copper accents.
   * Map portal variables in `@theme inline` to the unified utility tokens (`bg-canvas`, `bg-surface`, `bg-surface-subtle`, `text-ink`, `text-primary-text`, `border-line-subtle`, `bg-copper-soft`, `bg-success-soft`, `border-success-border`, `text-success-strong`, `bg-danger-soft`, `border-danger-border`, `text-danger-strong`, etc.).
2. **Central `ThemeProvider` (`src/shared/theme/`):**
   * Default to `'light'` when `localStorage` has no preference; toggle via `<ThemeSwitcherPill />` updating `document.documentElement.dataset.theme` and `style.colorScheme`.
3. **Unified `'Cairo'` Bilingual RTL (`Rule 05`):**
   * Load `'Cairo'` (`400..800`) for both `ar` (`RTL`) and `en` (`LTR`); use CSS logical utilities (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`) and `tabular-nums` + `dir="ltr"` for numeric/financial/time values.

### B. Flutter Mobile Apps (`ShipperApp`, `DriverApp` — `material_ui ^1.1.0`)
1. **Semantic `ThemeExtension` (`.light()` Default + `.dark()`):**
   * `ShipperApp` uses `HamoulaSemanticTheme` (`#3B2878` Indigo-Plum primary + `#EF7800` Copper).
   * `DriverApp` uses `HamoulaDriverSemanticTheme` (`#EF7800` Freight Copper primary + `#11172D` Midnight Obsidian + `#3B2878` authority indigo) for high-visibility cab legibility.
   * Never reference hardcoded `Colors.white` or raw hexes in widgets—read `Theme.of(context).extension<HamoulaSemanticTheme>()!` or `HamoulaDriverSemanticTheme`!.
   * Preserve `>= 52px` touch targets and `EdgeInsetsDirectional` / `AlignmentDirectional`.

---

## 2. Core Component Primitives & Interaction Craft

1. **Surface Hierarchy & Shell Craft:**
   * **Command Rail (`AdminShell` / Portal Rails):** Active sidebar item renders as a filled primary pill (`bg-primary text-on-accent shadow-xs`) with a subtle **Freight Copper** dot (`bg-copper-accent`) on the trailing edge.
   * **Cards & Operational Tables:** Wrap tables and KPI cards in `.admin-surface-card` (`rounded-[16px] border border-line-subtle bg-surface`); pair `KpiCard` tones (`default` | `indigo` | `copper` | `amber` | `emerald`) with active filter rings and copper selection dots.
   * **Unified Enterprise Data Tables (`DESIGN_GUIDELINES.md` §12):** Never write ad-hoc unbordered `<table>` markup in `AdminWeb`. Always wrap tables in `<div className="admin-table-shell">` with `<table className="admin-data-table">` (logical `1px` vertical hairline dividers `border-inline-end`, smart centering `text-center align-middle` with `.col-start` for wide text/name+icon columns, sticky header, subtle zebra/hover, `.col-sticky-end` action column, and global `compact` / `normal` / `spacious` density via `html[data-table-density]`). For all primary financial/operational/catalog tables, pair `useTablePreferences(tableId)` + `<TableToolbar />` + `<ResizableSortableTh />` (sorting, column visibility picker, RTL-safe drag-resize widths).
   * **Overlays & Tactile Motion:** Apply `.admin-backdrop-in` + `.admin-modal-panel` (`220–280ms`, `prefers-reduced-motion` safe) and `.admin-btn-press` (`active:scale(0.98)`). Use centered dialogs for short forms and brief specifications, and dedicated pages for complex tasks. Reserve side panels for supplementary context. Follow `DESIGN_GUIDELINES.md` section 9 for viewport sizing, focus and unsaved changes. Always use `text-on-accent`/`bg-on-accent` instead of `text-white`/`bg-white`.
   * **Auth Panels:** Keep operational canvases photo/video-free; enhance desktop login brand panels only with subtle tokenized SVG geometric grid + primary/copper radial depth (`<= 7%` opacity).
2. **Tables, Forms, Copy & `PH01–PH09` Steppers:**
   * Empty cells render `—`; empty/offline states render a single crisp `<EmptyState>` with plain user-friendly copy (`تعذّر تحميل البيانات`) without duplicating a warning banner above it.
   * Follow `Rule 11` copy discipline (short `<= 2`-word sidebar labels, concise functional labels in the active language, no appended translations or raw code suffixes in dropdowns/tables). Keep required bilingual data-entry and technical code fields explicit. Follow `Rule 09` sequential inline validation, `Rule 12` Web floating toasts (or mobile `SnackBar` helper), and `Rule 16` keyboard shortcuts / LIFO `Escape` stack.
   * Two-tier `<StatusBadge>` (`soft` for rows/lists, `solid` strictly for critical alerts/counters) + `<PhaseStepperTimeline>` (`role="list"`, solid completed connectors, pulsing dot **only** on active in-flight steps `PH05–PH06`, dashed connectors on pending phases).
   * Settings/policy views use a `~254px` start rail + `672px` form pane + tokenized **Sticky Save Bar** with mandatory `changeReason` modal (`Old -> New`).

---

## 3. Local `AppIcon` Vectors & Media (`Rule 08`)
* **Forbidden:** External UI icon packs (`lucide-react`, `react-icons`, `font_awesome_flutter`).
* **Local `AppIcon` Registry (`xs: 14`, `sm: 16`, `md: 20`, `lg: 24`, `xl: 32`, `2xl: 48`):**
  * **Brand Mark (`hamoulaLogo`):** Geometric hexagonal corridor-arrow "ح" emblem (`#3B2878` + `#EF7800` core, synced with `public/favicon.svg`).
  * **Tier 1:** Monochrome `1.75px` rounded UI controls & rotatable map markers inheriting `currentColor`.
  * **Tier 2:** Full-color national flags (`YE`, `SA`, `AE`) and authentic Yemeni/regional bank & e-wallet marks (`PaymentBrandIcon` / `ProviderBrandBadge`). **Mandatory everywhere a financial provider or account appears**—cards, table rows, centered dialogs, **and both open list rows & closed selected triggers of dropdowns** (via `SearchableSelect` `items` with `leading`, inside a `bg-logo-plate` rounded frame: `24px` in selects, `32–40px` in cards/dialogs; see `DESIGN_GUIDELINES.md` §10).
  * **Tier 3:** Studio transparent `WebP` vehicle/cargo renders (`media_url` + local `AppIcon` fallback) + tokenized geometric spot illustrations.

---

## 4. Interactive GIS, MapLibre Telemetry & Privacy
1. **Tokenized Basemap:** Desaturated neutral land/roads (`#ECEEF2` Light, `#111622` Dark) so primary corridor polylines, **Emerald** live trucks, and **Copper** fleet badges remain prominent.
2. **Smooth Simulation:** Pre-sample segments (`turf.length` + `turf.along`), interpolate via `requestAnimationFrame`, rotate heading (`turf.bearing`), and use tokenized HUD pills (`bg-surface border-line-subtle`).
3. **Post-Escrow Privacy Mask:** Show only generalized `OriginSearchPoint` and route polyline before `100%` Escrow lock; reserve radar pulse rings strictly for live critical exceptions (`RouteDeviation`, `TempAlert`, `AdminHold`, `NoShow`).

---

## 5. Strict 6-Portal Role & Data Isolation (`Zero Leakage`)
* **`MainWeb`:** Corporate overview, corridors, public links to `ShipperWeb` and `PartnerWeb` only (`06-mainweb-architecture.md`).
* **`AdminWeb`:** `SuperAdmin` (full governance/settings/policies/reversals/roles), `Admin` (catalogs, KYC queue, operational `LoadHolds` — zero finance/ledger), `FinanceAdmin` (currencies, financial providers, top-up/payout verification, sagas, ledger — zero non-financial catalogs).
* **`ShipperApp` & `ShipperWeb`:** *Individual* (preset cards, 2 stops, `AllProviders`, simple wallet — hide trailers, CBM, customs docs, multi-stop, private networks); *Commercial* (full truck/trailer specs, Multi-Stop, `CBM`/`Liter`, customs docs, audience targeting, bulk analytics/exports on `ShipperWeb` — never expose `PrivateNetworkOnly` or `NetworkThenMarketplace`).
* **`PartnerWeb`:** *Inbound* (bid/instant-book, assign fleet driver/truck; no republishing); *Outbound* (external client loads hiding `ExternalClientName/Reference` from market/drivers; exclusive `PrivateNetworkOnly`/`NetworkThenMarketplace`).
* **`DriverApp`:** *IndependentDriver* (browse public/network loads masked until escrow, bid/instant-book, personal wallet/payouts — cannot publish loads); *FleetDriver* (assigned trip summary + contacts only after task acceptance, milestones & `ePOD` — **zero** price, commission, wallet, bank, or payout visibility).
