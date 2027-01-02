# Hamoola Design System & Brand Guidelines (`Source of Truth`)

> **Version:** `2.1 — Sovereign Industrial Freight (Semantic Color Hierarchy & Tactile Craft)`  
> **Scope:** All 6 Hamoola Web & Mobile platforms (`AdminWeb`, `ShipperWeb`, `PartnerWeb`, `MainWeb`, `ShipperApp`, `DriverApp`)

---

## 1. Authority & Reference Hierarchy

1. **Governance & Quality Enforcement:** [`.agent/rules/11-ui-design-standards.md`](./.agent/rules/11-ui-design-standards.md), [`.agent/rules/05-localization-and-rtl.md`](./.agent/rules/05-localization-and-rtl.md), [`.agent/rules/08-icons-and-responsive-ui.md`](./.agent/rules/08-icons-and-responsive-ui.md), and [`.agent/rules/09-sequential-validation-and-feedback.md`](./.agent/rules/09-sequential-validation-and-feedback.md).
2. **Canonical Brand & Token Spec (`This Document`):** Single source of truth for palette, typography, logo, surfaces, motion, media boundaries, and `PH01–PH09` state semantics.
3. **Portal Implementation Playbook:** [`.agent/skills/hamoola-ui-design-system/SKILL.md`](./.agent/skills/hamoola-ui-design-system/SKILL.md) (Tailwind v4 `@theme inline`, Flutter `ThemeExtension`, MapLibre telemetry, role isolation).
4. **Advisory Pattern Lookup (`ui-ux-pro-max`):** Use `~/.agents/skills/ui-ux-pro-max/scripts/search.py` strictly as an **advisory lookup** for layout density, chart choice, and accessibility ergonomics. **Never** run `--persist` to create a competing `MASTER.md`, and **never** override Hamoola tokens, `Cairo` font, RTL rules, or local `AppIcon` assets.

```powershell
python "~/.agents/skills/ui-ux-pro-max/scripts/search.py" "accessibility loading empty" --domain ux
python "~/.agents/skills/ui-ux-pro-max/scripts/search.py" "real-time comparison" --domain chart
python "~/.agents/skills/ui-ux-pro-max/scripts/search.py" "table filter form modal" --stack react
```

---

## 2. Brand Personality, Logo & Portal Role Calibration

* **Personality ("Sovereign Industrial Freight"):** Engineered precision, financial escrow trust, heavy-haul authority, and calm bilingual clarity—distinct from generic blue SaaS templates.
* **Geometric Brand Mark (`Hexagonal Corridor-Arrow "ح"`):** An architectural hexagonal cargo container framing dual forward route corridors shaped into a stylized Arabic **"ح"** and directional arrow:
  * **Light Surface Mark:** Deep Sovereign Indigo-Plum (`#3B2878`) outer shell + Burnished Freight Copper (`#EF7800` / `#C2610C`) route arrow core.
  * **Dark Surface Mark:** High-contrast Porcelain/Light Indigo (`#8B7CF6` / `#F8FAFC`) outer shell + luminous Freight Copper (`#EF7800`) core.
  * Must stay crisp at `16px` favicon, `40px` sidebar lockup, and `48px` mobile app icon (`ShipperApp` on `#3B2878`; `DriverApp` on `#11172D` midnight navy with `#EF7800` high-visibility core).
* **Unified Role-Calibrated Accents (One Family, Role-Adapted Execution):**
  * `AdminWeb`, `MainWeb`, and `ShipperApp`: Primary **Sovereign Indigo-Plum** (`#3B2878` Light / `#8B7CF6` Dark) + **Freight Copper** (`#C2610C` / `#EF7800`) highlights.
  * `ShipperWeb` and `PartnerWeb`: Primary **Deep Industrial Teal** (`#0F5C6E` Light / `#14B8A6` Dark) + **Freight Copper** highlights over the identical `#F4F4F7` / `#FFFFFF` neutral canvas system, preventing visual role confusion when `AdminWeb` and `ShipperWeb`/`PartnerWeb` are open side-by-side.
  * `DriverApp`: High-visibility **Freight Copper/Orange** (`#EF7800`) primary CTAs anchored on **Midnight Obsidian Navy** (`#11172D`) for instant sunlight cab readability and safe thumb reach.

---

## 3. Dual-Theme Color Token Specification (Light Default + Dark Mode)

> **Light Mode is strictly the default initial theme across all 6 portals.** Dark Mode is a first-class user-selectable theme backed by centralized semantic tokens (`>= 4.5:1` text contrast in both modes). Never hardcode hex values inside UI components.

| Semantic Token Role | Light Mode (Default) | Dark Mode (`[data-theme="dark"]` / `.dark()`) | Usage Rule |
|---|---|---|---|
| `canvas` | `#F4F4F7` | `#090B12` | Page background canvas (`75–80%` calm neutral) |
| `surface` | `#FFFFFF` | `#131722` | Elevated cards, data tables, sidebars, drawers |
| `surfaceSubtle` | `#F8F8FA` | `#0E121B` | Table headers, inset cards, read-only panels |
| `surfaceHover` | `#F1F1F5` | `#1B2130` | Row/button subtle hover elevation |
| `borderDefault` | `#CBD5E1` | `#2D364C` | Inputs, interactive controls, key dividers |
| `borderCard` | `#D5D9E4` | `rgba(255, 255, 255, 0.10)` | Crisp `1px` surface card perimeter separating cards from `canvas` |
| `borderSubtle` | `#E2E2E8` | `rgba(255, 255, 255, 0.09)` | Card hairlines & table row separators (`1px`) |
| `primary` | `#3B2878` | `#8B7CF6` | Primary CTAs, active tabs, selected borders |
| `primaryHover` | `#2A1B59` | `#7C6BF2` | Hover state for primary actions |
| `primarySoft` / `primaryText` | `#F2EFFB` / `#3B2878` | `rgba(139, 124, 246, 0.16)` / `#C4B5FD` | Soft active pills, active sidebar tint |
| `copper` / `copperSoft` | `#C2610C` (`#EF7800`) / `#FFF7ED` | `#FB923C` (`#EF7800`) / `rgba(239, 120, 0, 0.16)` | Brand cargo/route highlights only (**never** small body text) |
| `copperStrong` | `#9A4A07` | `#FDBA74` | High-contrast icon/label text inside `copperSoft` chips (`>= 5.8:1`) |
| `gold` / `goldSoft` / `goldStrong` | `#9A6700` / `#FEF8E6` / `#7D5300` | `#F5C542` / `rgba(234, 179, 8, 0.16)` / `#FDE047` | Value, featured items, ratings, priority badges, premium actions |
| `bronze` / `bronzeSoft` / `bronzeStrong` | `#7C4A21` / `#FBF3EC` / `#5E3617` | `#E0A370` / `rgba(196, 130, 74, 0.18)` / `#F2C199` | Warm earthy freight tone: cargo, vehicles, stops, logistics documents |
| `obsidian` / `obsidianSoft` / `obsidianOn` | `#181C28` / `#EEF0F5` / `#FFFFFF` | `#E2E8F0` / `rgba(226, 232, 240, 0.12)` / `#0B0E16` | Authority controls (PDF/export/print), protected system locks, strong neutral actions |
| `textPrimary` | `#11131C` | `#F8FAFC` | Headings, primary data, input values |
| `textBody` / `textSecondary` | `#334155` / `#475569` | `#E2E8F0` / `#CBD5E1` | Body labels, table text |
| `textMuted` / `textFaint` | `#64748B` / `#94A3B8` | `#94A3B8` / `#64748B` | Captions, placeholders, secondary metadata |
| `success` / `successBg` | `#15803D` / `#DCFCE7` | `#4ADE80` / `rgba(22, 163, 74, 0.18)` | Escrow Funded (`PH04`), Delivered (`PH07`), Active |
| `warning` / `warningBg` | `#92400E` / `#FEF3C7` | `#FCD34D` / `rgba(217, 119, 6, 0.18)` | Pending review, No-Show caution (always pair with icon) |
| `danger` / `dangerBg` | `#B91C1C` / `#FEE2E2` | `#FCA5A5` / `rgba(220, 38, 38, 0.20)` | Validation alerts, disputes, cancellations |
| `info` / `infoBg` | `#1E40AF` / `#EFF6FF` | `#93C5FD` / `rgba(59, 130, 246, 0.16)` | Protected system rows, read-only hints |

> **Canonical Web `@theme inline` Utility Mapping (Tailwind v4):**
> Map portal-scoped CSS variables (`--<portal>-*`, e.g., `--admin-*` or `--shipper-*`) in `src/index.css` to unified Tailwind utility tokens so all components and rules (`Rule 11`, `Rule 12`) share exact class names:
> - Surfaces & Ink: `bg-canvas`, `bg-surface`, `bg-surface-subtle`, `bg-surface-muted`, `bg-surface-hover`, `text-ink`, `text-ink-body`, `text-ink-secondary`, `text-ink-muted`, `text-on-accent`, `border-line`, `border-line-card`, `border-line-subtle`.
> - Brand & Semantic Tones: `bg-primary`, `bg-primary-soft`, `border-primary-border`, `text-primary`, `text-primary-text`, `bg-copper-soft`, `border-copper-border`, `text-copper`, `text-copper-strong`, `bg-gold`, `bg-gold-soft`, `border-gold-border`, `text-gold`, `text-gold-strong`, `bg-bronze`, `bg-bronze-soft`, `border-bronze-border`, `text-bronze`, `text-bronze-strong`, `bg-obsidian`, `bg-obsidian-soft`, `border-obsidian-border`, `text-obsidian`, `text-obsidian-on`, and for each status (`success`, `warning`, `danger`, `info`): `bg-<tone>-soft`, `border-<tone>-border`, `text-<tone>`, `text-<tone>-strong`.

---

## 4. Typography, Surfaces, Interaction States & Motion

* **Unified Bilingual Font (`Cairo`):** Use **`Cairo`** for **both Arabic (`RTL`) and English (`LTR`)** across all 6 portals for seamless bilingual line alignment and lean asset weight. Never apply negative letter-spacing to Arabic script.
* **Tabular Numerical Discipline:** Render all prices, weights, commissions, coordinates, countdowns, and timestamps with `font-variant-numeric: tabular-nums` inside `dir="ltr"` inline slots; use monospace (`ui-monospace`) only for raw ISO/code tags and ledger UUID prefixes.
* **3-Tier Surface & Radius System:** `Canvas` -> `Surface` (`1px` border `borderSubtle`, zero resting drop-shadow) -> `Overlay/Drawer/Modal` (`1px` border + crisp floating shadow). Radii: `8px` chips, `12px` inputs/buttons, `16px` cards/drawers, `20px` modals.
* **Touch & Interaction Precision:**
  * Minimum hit targets: `>= 44×44px` on Web (`cursor-pointer`), `>= 52px` on Mobile (`ShipperApp`, `DriverApp`).
  * Button tactile press (`scale(0.98)`), subtle card border illumination on hover, dual-cutout keyboard focus rings (`2px` gap + `2px` primary ring), and loading spinner inside disabled buttons (`opacity: 0.6`).
* **Purposeful Motion (`150–280ms` + Reduced Motion):**
  * `fast` (`150ms cubic-bezier(0.4, 0, 0.2, 1)`): toggles, buttons, table row hover, focus rings.
  * `standard` (`220ms cubic-bezier(0.16, 1, 0.3, 1)`): drawers, tabs, sticky publish bars, stepper transitions.
  * `emphasis` (`280ms cubic-bezier(0.16, 1, 0.3, 1)`): confirmation modals, MapLibre camera transitions.
  * **Mandatory Accessibility:** Wrap translations/scales in `@media (prefers-reduced-motion: reduce)` (`0ms–50ms` opacity fallback) and avoid bouncy/springy gimmicks in operational portals.
* **Dashboard Welcome Header:** Start authenticated portal dashboards with a localized greeting, a decorative waving-hand emoji (`aria-hidden="true"`) and the person's first name only. Put the account identity directly underneath: the registered business name for a business account when available, otherwise the localized account type or portal name. Keep this header compact, responsive, and token-based; do not repeat a full personal name or use the emoji as a functional icon.
* **Authenticated Sidebar Identity:** In ShipperWeb and PartnerWeb, show only the user's first name and a localized account type in the compact sidebar identity card. Do not expose phone numbers or customer/account codes in that compact card or its accessible name. AdminWeb has no corresponding user identity card in its sidebar.
* **Web Sign-Out Confirmation:** In AdminWeb, ShipperWeb, and PartnerWeb, sign-out starts with a localized, keyboard-dismissible confirmation dialog. Keep the current session active when the user cancels; only the explicit confirm action signs out and navigates to login. This rule applies to web portals only; mobile app flows are out of scope.

---

## 5. Three-Tier Visual Assets & Background Media Boundaries

* **Tier 1 (`AppIcon` UI Controls & Map Markers):** Unified `1.75px` rounded monoline local SVGs (`CustomPainter` on Flutter, inline React SVG on Web) inheriting semantic theme color. **Zero** external icon packs (`lucide-react`, `react-icons`, `font_awesome_flutter`).
* **Tier 2 (`Official Brand Marks & Flags`):** Authentic full-color SVGs/WebPs for country flags (`YE`, `SA`, `AE`) and Yemeni/regional banks & wallets (Kuraimi, Jawali, OneCash, Jaib, Floosak, CAC Bank, etc.).
* **Tier 3 (`Fleet Showcase & Minimalist Spot Illustrations`):** Studio transparent `WebP` vehicle renders (`< 40KB`, `media_url` + local `AppIcon` fallback) PLUS semantic-tokenized geometric SVG spot illustrations (`primary` + `copper` + `borderDefault`) for Empty, Offline, and Escrow-Locked states.
* **Strict Background Media Policy:**
  * **Operational Portals (`AdminWeb`, `PartnerWeb`, `ShipperWeb`, `ShipperApp`, `DriverApp` workspaces):** **NO photographic/video backgrounds** behind tables, maps, forms, or driving views—preserve `>= 4.5:1` clarity and low battery/data draw. Subtle architectural vector grid allowed only inside map canvases and auth brand panels.
  * **Allowed Only In:** (1) `MainWeb` marketing hero video (`compressed silent loop + static poster + #090B12/70 scrim`) and (2) an isolated **Split-Screen Brand Visual Panel** on desktop login screens (`>= 1024px`) kept strictly separate from the solid `bg-surface` form card.

---

## 6. Nine-Phase Load Lifecycle (`PH01–PH09`) Visual Grammar

| Phase Range | Operational Meaning | Semantic Accent | Indicator Behavior |
|---|---|---|---|
| `PH01` Draft / Saved | Unpublished draft | `textMuted` (`#64748B`) | Static neutral dot |
| `PH02–PH03` Published / Bidding / Awarding | Active marketplace & awarding | `primary` (`#3B2878` / `#8B7CF6`) | Static/subtle indigo badge |
| `PH04` Escrow Funded | Locked financial guarantee | `success` (`#15803D` / `#4ADE80`) | Shield check + solid emerald node |
| `PH05–PH06` Dispatched / In-Transit | Active route & telemetry | `teal/emerald` (`#0D9488` / `#10B981`) | Subtly pulsing live dot (`only` while in-flight) |
| `PH07–PH08` Delivered / Settled | `ePOD` confirmed & settled | `success` (`#15803D` / `#4ADE80`) | Completed solid connector line |
| `PH09` Reversed / Disputed / Hold | Reversal or exception escalation | `danger` / `warning` | Alert icon + crisp banner; radar pulse on critical map anomaly |

---

## 7. Maps, Arabic-First Geospatial Localization & Heavy-Truck Standard

*Status: **Approved Direction** (Current `AdminWeb` catalog inspector runs key-free `MapLibre` Raster layers cleanly; full `Vector Tiles` styling, `Cairo` glyphs, mobile `maplibre_gl` migration, and truck routing execute in the dedicated **Navigation & Mobile** milestone).*

1. **Single-Record Multilingual Data & Honest Fallback (No Machine Translation):**
   * Store unified multilingual records (`NameAr`, `NameEn`) in PostgreSQL/PostGIS and vector feature tags without duplicating geographic datasets per language.
   * **Display & Geocoding Fallback:** Arabic (`ar`, default across Hamoola) resolves `name:ar -> name` (and `NameAr -> NameEn` in Hamoola catalogs); English (`en`) resolves `name:en -> name`. Never auto-translate street, village, or corridor names.
   * Prioritize **Hamoola's curated PostgreSQL/PostGIS catalog** (cities, districts, ports, customs, truck hubs) before external Nominatim/Photon lookups.
2. **Custom Map Design & `Cairo` Typography (`Vector Tiles` Upgrade Path):**
   * While pre-rendered `Raster` tiles (OpenStreetMap/Esri) cannot dynamically restyle roads or swap map fonts, migrating to **`MapLibre Vector Tiles`** (OpenMapTiles / Protomaps) enables full Light/Dark Hamoola style control and custom typography (`Cairo` converted to **PBF SDF Glyphs**).
   * Always pair Arabic vector labels with **`maplibre-gl-rtl-text`** (`setRTLTextPlugin`) so Arabic script shapes and connects properly inside WebGL/native canvases.
   * Unify mobile maps on **`maplibre_gl`** (replacing `flutter_map` during the mobile navigation phase) so Web and Mobile share one style specification.
3. **Yemen Data Quality & Heavy-Truck Routing Intelligence:**
   * Do not rely solely on generic OSM data for freight routes; maintain a curated **PostGIS Spatial Operations Layer** in Hamoola for Yemeni ports, border crossings, weighbridges, steep mountain passes, height/weight limits, and road closures, paired later with an HGV-capable self-hosted routing engine (**Valhalla** or **GraphHopper**).

## 8. Form Selection, Dialog Actions and Load References

### Approved interaction direction

- Selection dropdowns must support searching/filtering their options. Show a localized, field-specific prompt when no value is selected, such as `ابحث عن المديرية` / `Search districts`. Keep the selected value visible after selection. Do not use a dash as the empty option. Search must be usable by keyboard and assistive technology, with a localized no-results state and a way to clear the selection when optional.
- Apply this behavior consistently across portals as screens are migrated. For large or remotely loaded catalogs, use bounded search and cancellation. Keep existing role and catalog restrictions intact. Use an appropriate control for binary choices or a small fixed set when the interface does not use a dropdown.
- Center dialog action groups horizontally in both Arabic and English. Allow wrapping or stacking on narrow screens. Keep the primary action and any destructive action clearly identifiable, and preserve keyboard focus behavior.
- Describe the actual effect of each dialog action. For local draft recovery, use `استكمال` / `Resume` for the local draft and `استخدام النسخة المحفوظة` / `Use saved version` for the server version. Explain that using the saved version discards the local changes before the user chooses it.
- Add all user-facing copy to both Arabic and English localization resources. Follow the portal's existing tokens, icons, and RTL/LTR conventions.

### Load reference presentation — pending product decision

The public load number is a unique, immutable reference used by marketplace, support, and other integrations. Keep the full reference available for lookup and copying. A quieter visual hierarchy and a separately displayed shipper reference can be evaluated without changing its meaning. Account-specific numbering, reset rules, and user preferences require a separate decision before implementation.

### Planned rollout

1. Completed for ShipperWeb recovery dialog copy and action alignment.
2. Implemented searchable selection controls in ShipperWeb, PartnerWeb and AdminWeb. MainWeb and mobile are outside this rollout.
3. Review load reference presentation with the owner. Decide whether a stable account-specific number is needed before changing data semantics.
4. Consider personal display preferences after the default experience is validated and user preference storage is designed. No preference or numbering changes are scheduled in the first batch.

## 9. Form Presentation and Localized Copy

Apply this standard across the web portals and mobile apps wherever the role supports creating, editing or viewing specifications.

- Use a centered dialog for short, focused forms or read-only details that fit comfortably. Use a dedicated page for complex forms, multi-step work, extensive specifications or tasks that need sustained attention. Avoid side drawers as the primary create, edit or specification view. Contextual navigation and supplementary panels may still use side rails.
- Size dialogs to the available viewport and use a responsive single-column layout on narrow screens. Keep the title and actions visible where practical. Avoid unnecessary scrolling and nested scroll areas, but allow content to scroll when it cannot fit at the user's screen size or zoom. Preserve focus, keyboard navigation, dismissal and unsaved-change protection.
- Use short, meaningful labels that describe the task. Remove repeated headings and filler help. Show option labels in the active language only, without translations in parentheses or internal codes. Keep explicitly requested bilingual data-entry fields and technical code fields available to administrators. Use localized resources for interface copy and respect RTL/LTR.

## 10. Financial Provider & Account Icon Mandate (`Permanent Standard`)

Wherever a financial provider or financial account (`Bank`, `MobileEWallet`, `RemittanceNetwork`) appears across any Hamoola web portal or mobile app, render its official local brand icon (`PaymentBrandIcon` powered by Codava marks or verified uploaded logo, with clean `AppIcon` fallback):

- **Mandatory Locations:** Every **Card**, **Table Row**, **Centered Dialog / Modal**, **Detail Summary**, **AND every Select / Dropdown** (both inside each option row of the open list **and** inside the closed selected trigger value). Text-only `<option>` rows for banks, e-wallets, remittance networks, or user/platform financial accounts are prohibited.
- **Visual Plate & Sizing:** Place icons inside a rounded neutral safe plate (`bg-logo-plate`, `1px` `border-line-subtle`) so both dark and light brand marks remain high-contrast in Light and Dark themes and across RTL/LTR: `24px` (`h-6 w-6`) inside dropdown options/triggers, `32px–40px` inside cards, dialogs, and summary headers.
- **Localized Display:** Show provider/account name in the active language alongside the currency code (`YER`, `SAR`, `USD`) and masked identifier where applicable (`en-US`, `tabular-nums`).

## 11. Light Mode Card Elevation, Clean Role Labels & Dedicated Profile Pages

- **Crisp Light Mode Card Separation:** Every operational card (`.admin-surface-card` and portal equivalents) MUST declare an explicit solid surface (`bg-surface`), a crisp visible `1px` border (`#D5D9E4` in Light Mode / subtle translucent white in Dark Mode), `rounded-[16px]`, and layered subtle elevation so cards clearly stand out from the `#F4F4F7` canvas in Light Mode. Never rely on a faint shadow without explicit surface background and border.
- **Zero Raw Role Code Leaks:** Never render backend enum/role codes such as `TRANSPORT_PARTNER`, `SHIPPER_BUSINESS`, `SHIPPER_INDIVIDUAL`, `INDEPENDENT_DRIVER`, or `FLEET_DRIVER` directly in user-facing UI. Always map them through a localized label helper (`شريك نقل`, `شاحن تجاري`, `شاحن عادي`, `سائق مستقل`, `سائق أسطول` in Arabic; readable equivalents in English).
- **Single-Border Search Fields:** Keep search inputs inside filter bars cleanly bordered once with ample start padding (`ps-9`/`ps-10`) so icons never collide with Arabic or English placeholder text.
- **Dedicated Page for Multi-Card Profile Management:** Directories listing users or entities with multiple child records (such as a user's linked financial accounts) MUST navigate to a dedicated route (`/:ownerAccountId`) presenting spacious, organized cards per child record with direct contextual actions (`مراجعة وتوثيق`, `قبول`, `رفض`, `تعطيل`, `إعادة للمراجعة`) rather than crowding nested cards inside a popup modal.
- When migrating an existing screen, review its fields, validation and permissions before changing the container. Verify both languages, light/dark themes, narrow and wide screens, keyboard use and the save/cancel flow. Roll out screen by screen.

The first AdminWeb rollout covers country and cargo-category forms. Both use centered dialogs, with responsive fields and localized option labels. Other forms remain scheduled for individual review.

Cargo packaging, document types and measurement units use centered dialogs. Geographic creation and editing for cities, districts and logistics hubs use a dedicated responsive workspace with an interactive map, catalog fields and unsaved-change protection. The workspace retains AdminWeb's Cairo typography and existing design tokens. Country editing shows a read-only boundary map when stored geometry is available. When a country is selected during creation, show an attributed GeoBoundaries preview marked as unapproved. After the country is saved, fetch the boundary again through the registered server-side source and place it in Maps & Boundaries for review. Only explicit approval may activate it. If the source or coverage is unavailable, retain the country and explain the next step. A small map preview alone does not require a dedicated page.

## 13. PartnerWeb Marketplace Search & Map

> **Status: First marketplace redesign slice implemented.** Search uses approved PH03 visibility and safe projections; this work does not change PH02/PH04 lifecycle behavior.

### PartnerWeb delivery update — existing-contract presentation slice

- Approved for implementation: improve the existing marketplace result and detail presentation using the current safe summary/detail projections, without changing the search or offer API contracts.
- Implemented: make the route the primary card content; show available catalog cargo category and truck type; label an `OpenBidding` amount as an indicative budget; and explain that fixed-price loads are read-only while booking is unavailable.
- Existing-contract presentation slice: route-first cards/details, cargo and truck labels, indicative-budget labeling, and fixed-price read-only notice.
- Implemented in the current slice: origin-local pickup-date overlap filtering using an optional managed IANA timezone on the origin hub (preferred) or city; unknown zones are excluded from date-filtered results. Proximity accepts only `25`, `50`, `100`, `250`, or `500` km around a selected public city center, with no default radius. The PartnerWeb map uses OpenFreeMap through MapLibre and shows approximate city/hub centers for the current result page.
- AdminWeb can manage optional IANA timezone IDs for cities and hubs. Existing geography rows are intentionally left unset pending catalog stewardship.
- Existing advanced search filters and their current API semantics remain in place; this slice does not add cargo-category, public-number, or catalog-radius server filters.

### Scope and confirmed constraints

- This experience is for a `TransportPartner` discovering inbound shipper loads in PartnerWeb. DriverApp, ShipperWeb, fleet management, identity/permissions, and load lifecycle changes are outside this design scope.
- Preserve the backend's actor, audience, distribution-phase, publication, and deadline checks. The UI must not decide bid eligibility on its own.
- Before the load is `Awarded` and 100% escrow is confirmed, show only approved catalog-based geography and safe market fields. Keep exact coordinates, detailed addresses, contact details, and free-text location/item descriptions out of the market response and map. The market continues to use the existing safe public projection.
- Remove manual latitude/longitude from the carrier search. `radiusCityId` resolves proximity from a verified city center in the backend; arbitrary client coordinates are not accepted by the public endpoint.
- Until PH04's booking route exists, fixed-price loads remain discoverable and read-only. Show a clear localized notice that booking is unavailable in this phase. Do not add a booking action or implement PH04 as part of this redesign.
- A selected pickup date matches a load when its UTC pickup window overlaps that origin-local calendar day. The hub's IANA zone takes precedence, with the origin city as fallback. Unknown-zone rows are excluded when the date filter is active.

### Accepted search and result experience

- Use one prominent, catalog-backed search field. While the user types, show grouped suggestions for public load number, approved locations, truck types, and cargo categories. Selecting a location must let the user mark it as origin, destination, or either end of the route. Show each location's kind and administrative context so same-name places remain distinguishable.
- Treat the typed text as a way to find structured suggestions, not as permission to search shipper-written descriptions or addresses. Do not call a public geocoder for autocomplete and do not ask the user to enter coordinates.
- Put the complete supported filter set behind a clearly named `Filters` control with an active-filter count. Organize route locations, equipment/cargo, pricing/currency, and proximity into clear groups. Show applied choices as removable chips and provide a clear-all action. Search must be executed by the server so result counts and pagination describe the full match set, not just the loaded page.
- Preserve the search phrase, structured selections, and filters in the URL when opening a load and returning to results. Retain Arabic/English localization, Cairo typography, theme tokens, keyboard access, and RTL/LTR behavior.
- Provide a list/map switch. Keep the list as the initial view because carriers compare load specifications and bidding context there. On wider screens, map mode may show the list and map together when each remains readable; on narrow screens, use a map view with an obvious return to list.
- The map and list must represent the same server result page. Show only approved public city or logistics-hub centers, cluster overlapping results, and state that the map covers the displayed page. Do not draw precise shipper-site markers or imply a road route, distance, or ETA. Defer “search this map area” until its bounded query, pagination, cost, and privacy semantics are designed.
- Use MapLibre as a map renderer only after the map-tile provider and its terms, availability, attribution, caching, and switching mechanism are chosen. OpenStreetMap data and OSM's community tile service are separate; the public tile service is best-effort and has usage requirements. Do not use the public Nominatim endpoint for client-side autocomplete.

### Existing market behavior and map gaps

- A result card should prioritize the route and pickup window, then weight/volume, cargo category, truck type, and pricing. These latter catalog/scalar values already exist in the summary response, although cargo and truck type are currently missing from the card.
- Label an `OpenBidding` amount as an optional indicative budget, not a fixed freight price. Keep “submit offer” available only for `OpenBidding` and rely on the server for final state validation.
- The search response now contains the authenticated partner's latest bid status and current bidding deadline. The dedicated load-details page uses a role-checked public detail projection. Exact operational details remain available only through the existing PH02 entitlement boundary after Awarded and 100% escrow.
- Fixed-price cards show the localized read-only notice confirmed above. Add an instant-book action only when its approved PH03/PH04/PH05 path is implemented and available to the partner.
- Do not display fleet-fit scores, vehicle availability, or live vehicle positions in the market until PartnerWeb has an approved transport-resources read contract. Keep actual partner vehicle/driver assignment in PH06.

### Cargo photos and supporting documents

- **Current behavior:** ShipperWeb stores and manages cargo photos in the private shipper workspace. Do not show them in PartnerWeb marketplace cards or details until the approved upload safety and serving lifecycle is implemented; a `Clean` status alone is not evidence of malware scanning.
- **Future market presentation:** after that lifecycle gate is met, show one small cover thumbnail from the current publishing cycle's approved market-visible `CargoPhoto` attachments on a marketplace result card. Keep the route, pickup window, cargo summary, and offer context visually dominant. Show a photo count only when more than one market-visible photo exists; do not place a document count or document metadata on the card.
- Show approved cycle cargo photos in an accessible gallery on the dedicated load-details page only after the same safety gate. Use responsive image renditions, lazy loading, a stable cargo-category placeholder when no photo is available, and an explicit close/return path. Do not autoplay a carousel or use uploaded media as a card background.
- Keep `SupportingDocument` files, names, types, counts, and previews out of PartnerWeb market search and pre-escrow details. Apply the existing award and 100% escrow entitlement before the winning partner can access them; any later driver access remains governed by its approved assignment and receipt rules.
- Return only an authorized image rendition for market display. Never expose storage bucket/object keys, permanent public object URLs, original file bytes, or private document metadata in marketplace DTOs. Downloads must re-check current authorization when the lifecycle requires immediate revocation.
- Preserve Hamoola's Cairo typography, teal role accent, semantic surfaces, crisp card borders, and purposeful 150–280ms motion. Respect reduced-motion settings and keep the card usable when a photo is missing, loading, or quarantined.
- **Implementation gate:** the current upload path records files as `Clean` after signature validation and uses local development storage. Signature validation is not malware scanning, and no public image rendition should be enabled until the upload safety and production storage path are reconciled with the approved attachment lifecycle.

### API and privacy decisions still open

- Review exact result-count exposure for proximity searches to reduce location inference.
- Define exact backend semantics for the one-field search: public load number matching, selected cargo matching, multi-selection behavior, and whether a selected place matches an origin, destination, or either. Selected suggestions must map to supported catalog identifiers; never implement this as filtering the current result page in the browser.
- The endpoint supports catalog-based `radiusCityId` and server-owned radii of 25, 50, 100, 250, and 500 km. Cargo-category search/filtering, public-number search, and an “either route end” place filter remain deferred.
- The city-center reference is a public catalog point; the load's exact origin point remains internal to search and is never returned.
- The current public route-stop response has safe display labels but no catalog IDs for intermediate stops. A future map of every route stop needs a safe reference contract; until then, use endpoint city/hub markers and keep intermediate stops textual.
- No instant-book endpoint is currently exposed by Marketplace. Fixed-price loads remain discoverable and read-only in this stage.

### Suggested delivery slices (each ends with its own commit)

1. Implemented: city-centered proximity and pickup-date contracts, timezone catalog fields, PartnerWeb filter controls and safe page map.
2. Deferred: public-number/cargo suggestions, route-end “either” matching, and any broader live-map or routing behavior.
3. Acceptance remains focused on bilingual UI, browser URL/back behavior, pagination truthfulness, audience isolation, and safe approximate markers.

### Research references

- Commercial load-board examples: [Truckstop load search](https://truckstop.com/find-loads/) and [DAT One search filters](https://one.support.dat.com/1-dat-one-mobile-fe2c6d65/search-loads-0ee63fa3/adding-filters-to-your-search-08b778c4).
- UX patterns: [Nielsen Norman Group on progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/) and [Material filter chips](https://m2.material.io/components/chips).
- Open-source comparisons: [FreightIQ](https://github.com/Sharan-0-dot/FreightIQ) is a small freight-marketplace sample, not a production benchmark; [LogisticsX features](https://github.com/suxrobGM/logistics-app/blob/main/docs/features.md) describe load-board integrations and dispatch workflows.
- Map operations: [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/), [OSM tile policy](https://operations.openstreetmap.org/policies/tiles/), and [Nominatim usage policy](https://operations.openstreetmap.org/policies/nominatim/).

## 12. Unified Enterprise Data Tables Standard (`AdminWeb`)

* Every tabular view across `AdminWeb` uses `.admin-table-shell` + `.admin-data-table` from `AdminWeb/src/index.css` (zero external grid dependencies).
* **Logical Hairline Column Dividers:** Every column header and cell separates from the next via `border-inline-end: 1px solid var(--admin-border-subtle)` (omitted on `:last-child`), auto-mirroring between Arabic (`RTL`) and English (`LTR`).
* **Smart Centering:** Headers, dates, codes, amounts (`dir="ltr"` + `tabular-nums`), status badges, counters, and actions default to `text-center align-middle`. Wide descriptive text or name+brand columns opt into start alignment via `.col-start`.
* **Sticky Header & Sticky Actions:** `thead th` stays sticky at the top with opaque `bg-surface-subtle` and `1px` bottom border; action columns carry `.col-sticky-end` so row controls stay accessible during horizontal scroll.
* **Subtle Zebra & Hover:** Odd/even rows alternate gently (`color-mix` with `--admin-surface-subtle`) and highlight cleanly on hover in both Light and Dark themes.
* **Global Density Modes:** Three persisted modes (`compact` / `normal` default / `spacious`) stored under `hamoola.admin.tableDensity` and applied to `html[data-table-density]`, syncing across every table simultaneously.
* **Interactive Primary Table Controls:** Primary operational and financial tables pair `TableToolbar` with `ResizableSortableTh` (`useTablePreferences(tableId)`) for deterministic Arabic/numeric sorting, column visibility toggles, and RTL-safe drag-resize widths persisted per `tableId`.

## 14. Semantic Color Roles, Icon Chips, Button Variants, Card Stripes & Motion Micro-Spec (`v2.1`)

* **Strict Domain-to-Tone Mapping (Visual Clarity Without Rainbow Noise):**
  * **Danger Red (`danger`):** Destructive actions (delete, reject, cancel, freeze), disputes, overdue replenishment deadlines, payment failures, and blocking alerts.
  * **Gold (`gold`):** High-value/featured items, ratings, VIP/priority flags, favorited items, and elevated review badges — visually distinct from Warning Amber.
  * **Warning Amber (`warning`):** Active replenishment grace periods, pending approvals, partial compliance, and non-blocking operational cautions.
  * **Obsidian (`obsidian`):** High-authority neutral actions (export PDF, print, audit trail, archive), protected system rows/locks, and strong contrast badges (`#181C28` Light / `#E2E8F0` Dark).
  * **Bronze & Copper (`bronze` / `copper`):** Heavy-haul freight identity — cargo items, trucks/trailers, routes, stops, bidding windows, and logistics documents.
  * **Success Emerald (`success`):** Available/funded balances, verified escrow, completed deliveries, active/verified accounts, and approvals.
  * **Info Blue (`info`):** Read-only guidance, internal neutral transfers, help references, and system metadata.
  * **Portal Primary (`primary`):** Reserved for the single primary CTA per decision context, active navigation items, selected tabs, and keyboard focus rings.
* **Semantic Icon Chips (`.icon-chip` Standard):**
  * Always place header, KPI, card, and summary icons inside a rounded tinted chip (`rounded-[10px]` / `rounded-[12px]`, sizes `--sm` `28px`, default `36px`, `--lg` `42px`) using `bg-<tone>-soft` + `border: 1px solid border-<tone>-border` + `text-<tone>-strong`.
  * Avoid bare low-contrast gray icons on financial, status, or action-oriented cards; neutral gray icons remain reserved for secondary metadata and utility controls.
* **Unified Button Variant Hierarchy (One Primary Action per Context):**
  * **Primary (`btn-primary`):** Solid portal accent (`primary`) — at most **1** per decision context.
  * **Secondary (`btn-secondary`):** Solid `bg-surface` with crisp `1px` `border-line` and `text-ink`; darkens border smoothly on hover.
  * **Obsidian Authority (`btn-obsidian`):** High-contrast dark charcoal in Light Mode (inverted light in Dark Mode) for heavy neutral actions such as PDF export, print, or lock/protect controls.
  * **Semantic Solid & Soft (`btn-danger`, `btn-success`, `btn-gold`, `btn-warning`, `btn-bronze` and `*-soft` equivalents):** Explicit outcome-driven actions inside modals, tables, and cards (approve in green, reject/delete in red, urgent replenishment/review in gold/amber, freight/route action in bronze).
  * **Ghost (`btn-ghost`):** Low-emphasis utility actions only (reset filters, dismiss, close).
* **Card Borders & Elevation (Uniform 4-Sided Borders — ZERO One-Sided Stripes):**
  * Every web portal `.surface-card` (`admin-surface-card`, `partner-surface-card`, `shipper-surface-card`) MUST live inside `@layer components` with explicit `background-color: var(--<portal>-surface)`, uniform 4-sided `border: 1px solid var(--<portal>-border-card)`, `border-radius: 16px`, and layered subtle elevation so Tailwind utility overrides still work cleanly.
  * Interactive/clickable cards add `.surface-card-interactive` (`translateY(-1px)`, illuminated border, elevated shadow in `180ms`).
  * **Strictly prohibited:** Never apply thick one-sided colored stripes (`border-inline-start: 3px solid ...` / `.card-stripe-*`) to cards. Differentiate card status and urgency cleanly through `.icon-chip--<tone>`, `StatusBadge`, and crisp typography on uniform `1px` card borders.
* **Standardized Interaction States & Purposeful Motion (`150–280ms`, `prefers-reduced-motion` Safe):**
  * Cover all 7 states on every interactive control: `Hover` (border + subtle tint), `Focus-Visible` (double ring using `focus-ring`), `Active/Pressed` (`scale(0.98)`), `Loading` (inline spinner + disabled), `Disabled` (`opacity: 0.58`, `cursor: not-allowed`), `Success`, and `Error` (single `soft-shake` on invalid submit only).
  * Shared portal utility keyframes across `AdminWeb`, `PartnerWeb`, and `ShipperWeb`: `hamoola-fade-in` (panel/tab reveal), `hamoola-pulse-dot` (live/in-transit/urgent active dots **only**), `hamoola-shake` (validation error feedback), and `hamoola-shimmer` (loading skeleton sweep).
  * Every motion utility MUST disable/flatten cleanly inside `@media (prefers-reduced-motion: reduce)`.
