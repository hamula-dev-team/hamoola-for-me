hgjhg# Hamoola Frontend & Mobile Engineering Guidelines (`Source of Truth`)

> **Version:** `1.0 — Clean Modular Web & Flutter Architecture`  
> **Scope:** Web Portals (`AdminWeb`, `PartnerWeb`, `ShipperWeb`, `MainWeb`) & Mobile Apps (`ShipperApp`, `DriverApp`)  
> *(For visual palette, typography, themes, icons, and RTL design tokens, see [`DESIGN_GUIDELINES.md`](./DESIGN_GUIDELINES.md).)*

---

## 1. Authority & Rule Integration

This guide is a **project-wide engineering standard shared identically across Hamoola's Web and Mobile tracks (`Mustafa` & `Shehab`)** so every screen remains fast, clean, reusable, and easy to evolve without framework bloat:
1. **Web Modular Architecture:** [`.agent/rules/02-web-architecture.md`](./.agent/rules/02-web-architecture.md) (and [`06-mainweb-architecture.md`](./.agent/rules/06-mainweb-architecture.md) for `MainWeb`)
2. **Mobile Layered Architecture:** [`.agent/rules/03-mobile-architecture.md`](./.agent/rules/03-mobile-architecture.md)
3. **Cross-System Naming & Isolation:** [`.agent/rules/00-workspace-boundaries.md`](./.agent/rules/00-workspace-boundaries.md)
4. **Localization, Icons & Validation:** [`05-localization-and-rtl.md`](./.agent/rules/05-localization-and-rtl.md), [`08-icons-and-responsive-ui.md`](./.agent/rules/08-icons-and-responsive-ui.md), [`09-sequential-validation-and-feedback.md`](./.agent/rules/09-sequential-validation-and-feedback.md), and [`11-ui-design-standards.md`](./.agent/rules/11-ui-design-standards.md)

---

## 2. Clean Code & «فرّق تسد» (Proportional Divide & Conquer)

- **Anti-God-Component / Screen Size Budget:**
  - Keep page/screen orchestrators (`*Page.tsx`, `*_screen.dart`) focused on layout composition (~`<= 180–220` lines target).
  - Keep individual UI components, cards, tables, drawers, and hooks/controllers cohesive (~`<= 150–200` lines target). When a screen grows past ~`250` lines with state + handlers + dialogs + tables mixed together, split state orchestration into a dedicated `use<Feature>.ts` hook (`hooks/`) or `<feature>_controller.dart`, and extract focused sub-components/modals.
  - **Zero Ceremonial Over-Engineering:** Never split a simple 15-line button or static view into unnecessary tiny files unless genuinely reused or stateful.
- **Clarity & Shallow Control Flow:** Use descriptive names, prefer **early returns** over deep nested `if/else` blocks, comment the non-obvious *why* (never narrate obvious JSX/Dart lines), and maintain explicit TypeScript / strict Dart types (`no any`).

---

## 3. SOLID Principles & Pragmatic Design Patterns

- **Single Responsibility (`S`) & Container / Presentational Split:**
  - UI components and Flutter widgets render props/state only—never call raw `fetch`/`http`, parse unmapped DTOs inside JSX/widgets, or touch `SQLite` directly. Keep API/storage parsing cleanly inside `api/` (`services/`) on Web and `data/` on Mobile.
- **Open/Closed (`O`) & Strategy / Lookup Maps:**
  - Replace repeated `if/else` or multi-branch `switch` chains for status tones, entity types, icon selection, or level labels with declarative `Record<Key, Config>` maps (Web) or exhaustive `enum`/`sealed class` mappings (Dart).
- **Liskov & Interface Segregation (`L`/`I`) — Narrow Component Props:**
  - Pass only the explicit props, IDs, and callbacks a child component needs; avoid giant catch-all `props` bags that couple sub-components to unrelated page state.
- **Dependency Inversion (`D`) & `Adapter` Pattern:**
  - Wrap external SDKs (`maplibre-gl` / `maplibre_gl`, `Nominatim`/`Photon`, `geolocator`, `sqflite`) behind thin local service/repository adapters (`services/*Service.ts`, `data/*_repository.dart`) so screens never depend directly on provider-specific payloads or browser/device APIs.
- **Composition & `Facade` Hooks/Controllers:**
  - Expose simple, cohesive state + actions from feature hooks (`useGeographyHierarchy`) and Flutter controllers (`CreateShipmentController`) while hiding request cancellation, concurrency tokens (`rowVersion`), and error normalization internally.

---

## 4. Reusability Governance (`Shared-First` Within Each App)

- **Inspect Local `shared/` & `core/` Before Creating New Primitives:**
  - Before creating a new KPI card, table wrapper, drawer/modal shell, status badge, filter chips bar, confirm dialog, toast, format helper, or HTTP wrapper inside `features/<name>/`, check `src/shared/` (Web) or `lib/shared/` + `lib/core/` (Flutter) and reuse or extend the existing primitive.
  - When the same helper, form shell, or UI pattern is needed by two or more features in the same app, promote it to that app's local `shared/` directory (`DRY`)—while strictly respecting **zero cross-app code sharing** (`00-workspace-boundaries.md`).

---

## 5. Performance, Speed & Responsive Execution Standards

### A. Web (`React + Vite + TypeScript`)
1. **Route & Heavy-Module Code Splitting:** Load portal feature routes and heavy client bundles (e.g., `MapLibre` studios, chart/editor tools) lazily via `React.lazy` + `<Suspense>` with clean `manualChunks` in Vite so the initial app shell loads fast.
2. **Async Cancellation & Debouncing:** Pass `AbortSignal`/`AbortController` and `250–350ms` debounce on search, geocoding, and live spatial preview calls so superseded requests never cause stale UI overwrites or wasted bandwidth.
3. **Render & Effect Hygiene:** Never call `setState` synchronously inside `useEffect` (derive state during render or update from event handlers). Reset edit/create drawer state cleanly via `key` instead of complex synchronization effects. Memoize heavy list/map derivations only where profiling or child stability requires it.

### B. Mobile (`Flutter — ShipperApp & DriverApp`)
1. **Widget Build Budget:** Keep `build()` methods pure and fast—never launch `Future`/HTTP/`SQLite` calls or heavy sorting inside `build()`. Use `const` constructors wherever immutable, and render dynamic lists (`>= 15` rows such as governorates/cities/shipments) via `ListView.builder` / `SliverList`.
2. **Map & Controller Lifecycle:** Isolate interactive map canvases (`RepaintBoundary` where needed) so form edits do not trigger redundant map repaints, debounce geolocation/search triggers, and always dispose every `TextEditingController`, `FocusNode`, `ScrollController`, and `StreamSubscription`.

---

## 6. Cross-System Naming Parity & File Conventions

- **API Payload Parity:** Consume backend `camelCase` DTO keys directly (`countryId`, `parentRegionId`, `logisticsHubId`, `verificationStatus`, `rowVersion`) without inventing conflicting aliases per screen. Follow canonical glossary terms per [`00-workspace-boundaries.md`](./.agent/rules/00-workspace-boundaries.md) §5.
- **Web File Naming:** Feature folders `kebab-case` (`geography-catalog/`); components/pages `PascalCase.tsx`; hooks `use*.ts`; API clients `*Api.ts`; adapters/helpers `*Service.ts`; schemas `*Validation.ts`; types `*.types.ts`.
- **Flutter File Naming:** `snake_case.dart` everywhere (`*_screen.dart`, `*_view.dart` / `*_card.dart`, `*_controller.dart`, `*_repository.dart`, `*_service.dart`, `*_models.dart`) with matching `PascalCase` class names.

---

## 7. Pre-Completion Verification Gates (Risk-Based Tiered)

- **Web (Always Required):** Zero hardcoded UI colors, `0` `oxlint` warnings/errors, `tsc --noEmit` passes, `vite build` passes cleanly, and **`Vitest` unit/hook tests** pass for touched logic/schemas/hooks.
- **Web (Required on Feature Closure, New Screens, or Shared Layout/Route Changes):** **`Playwright E2E` + live Chrome verification** across happy paths, `422`/`409` errors, Arabic `RTL` / English `LTR`, Light/Dark modes, Desktop (`1440px`) / Mobile (`390px`), and role isolation (cleaning up synthetic E2E test records afterward).
- **Mobile (`ChangeNotifier` + `go_router` + `http` + `sqflite`):** `flutter analyze` (`0` issues), `flutter test` unit/controller/widget/`sqflite` suites pass after final edits, and zero hardcoded strings, insecure token storage, or broken RTL layouts remain.

---

## 8. Financial Provider & Account Dropdowns (`Rich Icon Standard`)

- Never render plain text-only `<option>` elements inside `SearchableSelect` for banks, e-wallets, remittance networks, or saved user/platform financial accounts.
- Pass structured `items: SearchableSelectItem[]` with `leading: <PaymentBrandIcon ... />` (inside a `bg-logo-plate` rounded frame) so the icon renders consistently in **both** the closed selected control and every row of the open dropdown menu across `AdminWeb`, `ShipperWeb`, and `PartnerWeb`.
- Keep each portal's `SearchableSelect.tsx` strictly local and backward-compatible with existing `<option>` callers (`00-workspace-boundaries.md`).

---

## 9. Unified Enterprise Data Tables Standard (`AdminWeb`)

- **Never build ad-hoc raw `<table>` styling** (`divide-y`, manual cell padding, or unbordered `text-start` cells): every table in `AdminWeb` MUST sit inside `<div className="admin-table-shell">` with `<table className="admin-data-table">`.
- **Logical Hairline Dividers & Smart Centering:** Columns separate cleanly with `border-inline-end: 1px solid var(--admin-border-subtle)` (auto-mirrored in `RTL`/`LTR`, omitted on `:last-child`). Headers, codes, dates, amounts (`dir="ltr"` + `tabular-nums`), status badges, counters, and actions center automatically (`text-center align-middle`); wide descriptive or name+brand columns opt into `.col-start`.
- **Sticky Header, Sticky End Actions & Zebra/Hover:** Keep `thead th` sticky at the top and apply `.col-sticky-end` to action columns so controls stay visible during horizontal scroll.
- **Interactive Primary Tables:** Primary operational, financial, and catalog tables MUST wire `useTablePreferences(tableId)` + `<TableToolbar />` + `<ResizableSortableTh />` for:
  - Global density switching (`compact` / `normal` default / `spacious` via `html[data-table-density]`),
  - Deterministic client sorting (`sortTableRows` supporting numbers, dates, booleans, and Arabic/Latin strings),
  - Column visibility toggling (`الأعمدة`),
  - RTL-safe drag-to-resize column widths (`localStorage` persisted per `tableId`).
