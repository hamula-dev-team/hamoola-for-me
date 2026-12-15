---
name: hamoola-ui-design-system
description: >-
  Unified sovereign-grade enterprise UI/UX, bilingual AR/EN RTL, local vector
  iconography, motion, MapLibre GIS telemetry, and strict role-isolation design
  system for ALL 5 Hamoola portals and apps (AdminWeb, ShipperWeb, PartnerWeb,
  ShipperApp, DriverApp). Preserves each project's existing base theme tokens
  while enforcing global logistics and government-grade craft.
---

# Hamoola Unified Enterprise UI/UX Design System (`All 5 Portals`)

Use this skill whenever designing, reviewing, or implementing UI screens, components, icons, maps, or localization across **`AdminWeb`**, **`ShipperWeb`**, **`PartnerWeb`**, **`ShipperApp`**, and **`DriverApp`** in `hamoola-for-me`.

> **Core Mandate:** Combine **sovereign/government-grade clarity and trust** (`UAE Digital Design System` RTL discipline), **ultra-clean enterprise surface craft** (`Vercel Geist`), and **world-class logistics telemetry & GIS motion** (`Flexport`, `Samsara`, `MapLibre GL JS`) — while **strictly preserving** each project's existing base color/font tokens and **zero cross-role data leakage**.

---

## 1. Preserve Per-Project Base Design Tokens (Never Overwrite Established Brand Foundations)

Maintain each application's existing base theme constants and palette as its foundation, extending them with the semantic, surface, motion, and GIS standards below:

* **`AdminWeb` (`AdminWeb/src/shared/theme/tokens.ts` — `ADMIN_THEME`):**
  * Primary `#4338CA` (Indigo), Navy `#0F172A`, Accent `brandOrange: #EF7800`, Canvas `#F1F5F9`, Surface `#FFFFFF`, Borders `#CBD5E1` / `#E2E8F0`, Status (`#16A34A` approved, `#D97706` underReview, `#DC2626` error), Font `'Cairo', system-ui, sans-serif`, Radii `12px` input/button, `16px` card.
* **`ShipperApp` (`ShipperApp/lib/core/theme/shipper_theme.dart` — `ShipperColors` / `ShipperTheme`):**
  * Primary `#0F4C81`, Secondary `#F59E0B`, Canvas `#F8FAFC`, Surface `#FFFFFF`, Borders `#CBD5E1` / `#E2E8F0`, Text `#0F172A` / `#64748B`, Font `'Cairo'`, Touch targets `>= 52px`.
* **`DriverApp` (`DriverApp/lib/core/theme/driver_theme.dart`):**
  * Keep existing `DriverTheme` palette & `'Cairo'` typography.
* **`ShipperWeb` & `PartnerWeb`:**
  * Follow Hamoola's established Navy/Blue + Slate/White enterprise system (`'Cairo'` font, `12px`/`16px` crisp radii, clean light/dark support where applicable).
* **Languages & Direction (`Rule 05`):**
  * Arabic (`ar` / `RTL`) default + English (`en` / `LTR`), zero hardcoded UI text, mandatory logical directional utilities (`ms-/me-/ps-/pe-/start-/end-` on Web; `EdgeInsetsDirectional` / `AlignmentDirectional` / `PositionedDirectional` on Flutter).

---

## 2. Sovereign Authority & Enterprise Surface Craft (`UAE DDS` + `Vercel Geist`)

1. **Hairline Border & Zero-Clutter Surface Discipline:**
   * Place elevated white cards (`#FFFFFF`) over calm neutral canvases (`#F1F5F9` / `#F8FAFC`).
   * Use crisp `0.8px–1px` borders (`#CBD5E1` / `#E2E8F0` or hairline shadow borders `0 0 0 1px rgba(0,0,0,0.08)`) with **zero default drop-shadow** (`box-shadow: none` on resting cards). Reserve elevation shadows strictly for modals, drawers, dropdowns, and floating Sticky Save Bars.
   * For Dark Mode control rooms (`AdminWeb` / GIS Monitoring), pair `#0B0F19` / `#0A0A0A` canvas with `#1E293B` / `#141414` elevated surfaces and `#FFFFFF24` hairline borders.
2. **Accessible Focus Rings:**
   * Every interactive control uses a clean dual cutout focus ring (`2px` background cutout + `2px` high-contrast focus ring).
3. **Typography Rhythm & Tabular Numerals:**
   * **Arabic (`RTL`):** `'Cairo'` (`line-height: 1.45–1.7` body, `1.3` headings; **never** use negative letter-spacing on Arabic script).
   * **English (`LTR`):** Crisp sans headings/body paired with `tabular-nums`.
   * **Mandatory `tabular-nums` + `dir="ltr"` slots:** All prices, commissions (`0%`), weights, distances, coordinates, dates/times, and wallet balances **MUST** render with `font-variant-numeric: tabular-nums` inside `dir="ltr"` inline slots so figures align vertically in tables and never reverse in RTL.
4. **Tables, Empty Cells & State Badges:**
   * Dense enterprise tables: `14px` text, muted `font-weight: 500` headers, render `—` (em-dash) for empty/unavailable cells, and place a clean `<EmptyState>` (with icon + brief action) outside empty tables.
   * **Two-Tier Status Badges:**
     * *`soft` badge* (tinted pastel bg + dark high-contrast text, no border) for table rows and list cards.
     * *`solid` badge* (filled semantic color + white text) strictly for critical alerts or unread counters.
   * **State Dots:** Animate (subtle pulse) **only** during active in-flight transitions (`InTransit`, `Publishing`, `PendingSync`); stay **static** on terminal states (`Completed`, `Approved`, `Cancelled`, `Rejected`). Never stack a pulsing dot beside a spinner.
5. **Chronological Steppers & Timelines:**
   * Load/Trip/Top-Up timelines use `role="list"`, numbered/semantic step nodes, **solid** connector lines for completed phases, and **dashed** connectors for pending steps.

---

## 3. International Functional Bilingual Microcopy (Zero Slang, Zero Text Walls, Zero Fake Data)

1. **Clarity for Every Proficiency Level:**
   * Write concise **Modern Standard Arabic (`فصحى تقنية لوجستية مباشرة`)** and plain **International English**—never regional slang, never vague metaphors, and never multi-sentence textbook paragraphs inside cards or forms.
   * Keep control titles **2–4 words** and optional inline helpers **one short line (`<= 10 words`)**.
   * Pair key labels/selectors with semantic icons (`AppIcon`) so users immediately recognize countries, currencies, truck types, payment methods, and statuses even across language barriers.
2. **Zero Placeholder / Fake Data Policy:**
   * **NEVER** render dummy numbers, placeholder addresses, fake trips, or sample company names in UI components—always bind to real backend/SQLite DTOs or explicit empty states.
3. **Sequential Single-Error Validation (`Rule 09`):**
   * Evaluate inputs only upon explicit primary action submission; show **at most 1 validation alert** in strict screen order; dismiss immediately on field focus/interaction.

---

## 4. Local Custom Vector Iconography & Brand Marks (`Rule 08` Strict Compliance)

* **Banned:** Third-party UI icon font/SVG packs (`lucide-react`, `react-icons`, `font_awesome_flutter`, generic Material/Cupertino defaults where custom brand marks apply). *(If an existing `package.json` contains a third-party icon library like `lucide-react`, migrate icons to local `AppIcon` SVGs rather than importing from it).*
* **Required Local Vector Families per App (`AppIcon` — `xs: 14`, `sm: 16`, `md: 20`, `lg: 24`, `xl: 32`, `2xl: 48`):**
  1. **Country Flags (`YE`, `SA`, `AE`)** — multi-tone official vector flags.
  2. **Currency Marks (`YER`, `SAR`, `USD`, `AED`)** — clean badge/symbol vectors.
  3. **Heavy-Haul Fleet Silhouettes & Map Markers** — recognizable side-profile SVGs (`Dyna`, `Lorry`, `SixWheeler`, `TractorHead`, `Flatbed`, `DryBox`, `Reefer`, `Dropside`, `Tipper`, `Tanker`, `Lowbed`, `ContainerChassis`) PLUS top-down rotatable map markers.
  4. **Marketplace Policy & Financial Rails Icons** — `InstantBook`, `OpenBidding`, `AllProviders`, `IndependentDrivers`, `TransportPartners`, `PrivateNetwork`, `BankTransfer`, `EWallet`, `EscrowShield`, `VerifiedCheck`.
* Dynamic `currentColor` / `color` theming on all UI icons; reserve fixed multi-color paths strictly for national flags and official provider marks.

---

## 5. Interactive GIS, MapLibre Route Simulation & Control Tower Telemetry

1. **Desaturated Basemap Hierarchy:** Keep map land, roads, and labels desaturated/low-contrast (`#F4F6F9`/`#E2E8F0` light, `#131B2E` dark) so routes, geofence circles, clusters, and vehicle icons pop immediately.
2. **Smooth Simulation & Bearing Interpolation:**
   * Never jump truck markers abruptly between raw updates. Pre-sample polyline segments (`turf.length` + `turf.along`) and animate smoothly via `requestAnimationFrame` with real-time heading rotation (`turf.bearing` -> `icon-rotate` + `icon-rotation-alignment: 'map'`).
   * Build a clean **Route & Telemetry Preview/Simulator** component for route validation (`LoadLocations` estimated polyline + ETA/distance) and live trip replay (`AdminWeb` Control Tower & `ShipperWeb`).
3. **Clustering & Exception-Driven Styling:**
   * Enable GeoJSON clustering (`cluster: true`) with deep-navy halo cluster badges (`point_count` step scaling), emerald active moving assets, navy stationary/idle vehicles, and amber/red route anomaly segments.
   * Reserve pulsing radar/beacon rings strictly for live critical exceptions (`RouteDeviation`, `TempAlert`, `AdminHold`, `NoShow`).
4. **Floating Hairline Map HUD:**
   * Keep zoom (`+`/`-`), `Reset Camera`, `Fullscreen`, and compact telemetry chips (`ETA`, `Distance`, `Speed` in `tabular-nums`) inside `#FFFFFF` (or dark translucent glass) buttons with crisp `0.8px–1px` borders.
5. **Post-Escrow Privacy Boundary on Maps:**
   * Marketplace cards on `DriverApp`/`PartnerWeb` must render **only** `OriginSearchPoint` and generalized `RoutePolyline` before `100% Escrow` lock—never exact pickup/dropoff warehouse pins or contact details.

---

## 6. Functional Motion Choreography (`150–250ms` Enterprise Precision)

* **Timing Curves:**
  * Micro controls, toggles, table hover/focus: `150ms cubic-bezier(0.4, 0, 0.2, 1)`.
  * Drawers, vertical category tabs, bottom Sticky Save Bar: `200–250ms cubic-bezier(0.16, 1, 0.3, 1)`.
  * Confirmation modals & overlays: `200–300ms` fade + subtle scale (`0.96 -> 1.0`).
* **Purposeful Feedback:** Slide up the floating Sticky Save Bar (`#0F172A` / `#1A1A1A`) only on dirty state; trigger a gentle horizontal shake if the admin attempts to switch tabs with unsaved changes; respect `prefers-reduced-motion`.
* **Settings & Policy Screens (`AdminWeb`):** Vertical start-side rail (`~254px`) + constrained form column (`max-width: 672px`), unit suffixes embedded cleanly inside numeric inputs (`%`, `دقيقة`, `كم`), and mandatory warning-toned **Audit Reason Confirmation Modal** (`Old -> New`) for sensitive financial/commission edits.

---

## 7. Strict 5-Portal Role & Data Isolation Guardrails (`Zero Leakage`)

Never render controls, routes, columns, or actions outside the active portal role:

* **`AdminWeb` (`Control Tower & Governance` — strict duty separation):**
  * `SuperAdmin`: Full platform governance, `SystemSettings`, `ActorOperationPolicies`, `Publishing*Policies`, `PricingModePolicies`, final `LoadReversalRequests` decisions, admin role control.
  * `Admin` (Operations): Geography, Cargo, Units, Documents, Trucks/Presets, Handling catalogs, verification KYC queue, operational `LoadHolds`. **NEVER** expose commissions, financial providers, top-up/payout approvals, or ledger tools.
  * `FinanceAdmin`: Currencies (`min_freight_amount`, `min_topup_amount`), `FinancialProviders`, `PlatformFinancialAccounts`, user account verification, `WalletTopUpRequests` review, `PayoutRequests` approval, `CompensationSagas` manual review, `Ledger` audit. **NEVER** expose non-financial geographic/vehicle catalog edits.
* **`ShipperApp` & `ShipperWeb`:**
  * **Individual Shipper:** Simplified preset cards, 2 stops (`Pickup -> Dropoff`), `AllProviders` audience automatically, simplified top-up/wallet. Hide trailers, CBM, customs/port docs, multi-stop, private network scopes, carrier internal rates.
  * **Commercial Shipper:** Full truck/trailer customization, `Multi-Stop`, `CBM`/`Liter`, customs/port docs, audience targeting (`AllProviders`, `IndependentDriversOnly`, `TransportPartnersOnly`), bulk/analytics & CSV exports on `ShipperWeb`. **NEVER** expose `PrivateNetworkOnly` or `NetworkThenMarketplace`.
* **`PartnerWeb` (`TransportPartner`):**
  * `Inbound`: Bid/InstantBook open shipper loads, assign fleet driver/truck. **NEVER** allow republishing an inbound shipper load.
  * `Outbound`: Create external client loads (`ExternalClientName/Reference` strictly hidden from market/drivers!), **exclusively** access `PrivateNetworkOnly` / `NetworkThenMarketplace` (`IndependentDriversOnly`), fund escrow from Partner wallet.
* **`DriverApp`:**
  * `IndependentDriver`: Browse allowed marketplace/private-network loads (`PostEscrow` masked until funded), place bids/instant book with selected truck, manage personal wallet/payouts. **NEVER** allow creating/publishing loads.
  * `FleetDriver`: View assigned trip summary only (reveal exact contacts/pins only after explicit task acceptance), update trip milestones & `ePOD`. **STRICT ZERO VISIBILITY** on marketplace prices, commissions, wallets, bank accounts, or payout requests.
