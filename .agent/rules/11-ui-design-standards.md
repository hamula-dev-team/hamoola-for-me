---
trigger: glob
globs: "**/AdminWeb/**/*, **/MainWeb/**/*, **/PartnerWeb/**/*, **/ShipperWeb/**/*, **/DriverApp/**/*.dart, **/ShipperApp/**/*.dart, **/DESIGN_GUIDELINES.md, **/FRONTEND_DESIGN_GUIDELINES.md"
---

# SYSTEM RULES: Hamoola UI/UX Governance & Engineering Discipline

This rule enforces non-negotiable UI/UX standards across all 6 Hamoola Web & Mobile applications. Exact color palettes, portal accents, Tailwind `@theme inline` tokens, typography metrics, motion curves, logo specs, and `PH01–PH09` semantics live in [`DESIGN_GUIDELINES.md`](../../DESIGN_GUIDELINES.md) (Single Source of Truth).

---

## 1. Authoritative Reference Order
1. **Core Governance:** `.agent/rules/00-workspace-boundaries.md`, `.agent/rules/05-localization-and-rtl.md`, `.agent/rules/08-icons-and-responsive-ui.md`, `.agent/rules/09-sequential-validation-and-feedback.md`.
2. **Design System Source of Truth:** [`DESIGN_GUIDELINES.md`](../../DESIGN_GUIDELINES.md).
3. **Implementation Playbook:** [`.agent/skills/hamoola-ui-design-system/SKILL.md`](../skills/hamoola-ui-design-system/SKILL.md).
4. **Advisory Pattern Lookup (`ui-ux-pro-max`):** Consult strictly as advisory lookup for chart/ergonomics patterns; never run `--persist` to overwrite Hamoola tokens, `Cairo` font, RTL rules, or local `AppIcon` assets.

---

## 2. Mandatory UI Craft Enforcement Gates

1. **Zero Hardcoded UI Colors & Light-Default Dual Theme:**
   - Support Light (`default`) and Dark modes via centralized theme controllers (`ThemeProvider` + `@theme inline` on Web; `HamoulaSemanticTheme` / `HamoulaDriverSemanticTheme` `.light()` / `.dark()` on Flutter).
   - **NEVER** hardcode static hex/light/neutral colors (`#FFFFFF`, `#F1F5F9`, `#0F172A`, `text-white`, `bg-white`, `text-black`, `bg-black`, `Colors.white`) in JSX or Dart widgets—use semantic tokens (`bg-surface`, `bg-canvas`, `text-ink`, `text-on-accent`, `border-line-subtle`, `bg-danger-soft`, etc.). *(Exception: Tier 2 authentic brand marks/flags and Tier 3 renders.)*
   - Follow the **Sovereign Industrial Freight** surface craft (`rounded-[16px]` `.admin-surface-card` wrappers, `.admin-btn-press`, crisp `1px` borders, directional drawers/modals, and portal-specific accents per `DESIGN_GUIDELINES.md`).
2. **Unified `Cairo` Typography & Tabular Numerals:**
   - Use `'Cairo'` across both Arabic (`RTL`) and English (`LTR`); wrap prices, commissions, weights, distances, coordinates, and timestamps in `tabular-nums` inside `dir="ltr"` inline slots.
3. **Operational Canvas Purity & Purposeful Motion:**
   - **NEVER** render background photos/videos behind operational tables, forms, maps, or driver cab views (reserve media strictly for `MainWeb` heroes and isolated desktop split-screen login panels).
   - Keep operational motion crisp (`150–280ms`), zero bouncy gimmicks, and respect `prefers-reduced-motion`.
4. **Real DTO Data, Role Isolation & Clean Operational Copy:**
   - **Zero Fake Data & Mock Maps:** Render real API/SQLite DTOs, real interactive maps (`MapLibre` on Web; `maplibre_gl` target on Mobile), or explicit `<EmptyState>` / `Skeleton` states. Never pre-fill dummy coordinates or sample rows into creation forms. Keep Arabic (`ar`, `name:ar -> name`) as default geospatial display priority without machine-translating place names.
   - **Strict Role Isolation:** Never render controls, routes, or fields outside the active portal role.
   - **Purposeful Space & Full-Width Tables (`Every Element Must Earn Its Space`):** Keep operational catalogs `Full-Width 100% Table` (edit forms and spatial overviews open on demand in wide `CenteredModal` or drawers—never squeeze primary tables with permanent side editor cards); never render misleading `0` KPI cards for unused hierarchy levels; never add wordy filler subtitles under KPI cards/tables.
   - **Concise Operational Copy & Zero Dev Jargon:** Never leak engineering terms (`API`, `/api/v1`, `Zero Fake Data`, `Sequential Validation`, `التحقق التسلسلي`, `مربوطة بعقود`, `خطة التصميم`, `اختبار`) into UI copy. Keep sidebar labels `<= 2` words, use plain phrasing (`تعذّر تحميل البيانات`), and **never duplicate** an error banner above an `<EmptyState>` already explaining the same state.
   - **Single-Language Clean Display (No Code Leaks):** NEVER append internal system codes or raw uppercase enums in parentheses (`دينا (DYNA)`, `(TRACTOR_HEAD)`, `(SAR)`, `(KG)`) inside `<select>` options, dropdowns, filter chips, status badges, KPI cards, or table name cells unless a column is explicitly dedicated to a technical reference identifier. Reserve raw reference codes strictly for explicit code inputs inside create/edit drawers.
5. **AdminWeb System Settings & Policy UI Layout Standard:**
   - Use a vertical start-side category rail (`~254px`) paired with a constrained single-column form pane (`max-width: 672px`) over `bg-canvas` (`#F4F4F7`) with `rounded-[16px]` `bg-surface` `1px`-bordered section cards (`border-line-subtle`).
   - Write concise human microcopy (2–4 word titles + 1-line helper text `< 10` words); embed unit badges (`%`, `دقيقة`, `كم`) inside numeric inputs using `dir="ltr"` and `tabular-nums`.
   - Track dirty state per field/card, render an animated centered bottom Sticky Save Bar (`تغييرات غير محفوظة` + `تجاهل` / `حفظ`) with `beforeunload` guard, and require a warning confirmation modal with mandatory `changeReason` (`camelCase`, `Old -> New`) for commission/financial changes. Source thresholds strictly from `administration.system_settings`, `actor_operation_policies`, and `currencies`.

---

## 3. Tiered Screen Delivery, `Nano Banana` & Execution Order

1. **Sequence & Vertical Slices:** Complete **`PostgreSQL -> Hamoola-Backend -> AdminWeb`** operational catalogs/controls before moving sequentially to **`ShipperWeb` / `ShipperApp`**, then **`DriverApp`**, respecting team boundaries for KYC/account flows.
2. **Risk-Based `Nano Banana` Visual Mockup Gate:**
   - **Required:** Before implementing **new user-facing screens, major multi-panel flows, or full-page layout redesigns** (especially across `ShipperApp`, `DriverApp`, `MainWeb`, `PartnerWeb`, and new `AdminWeb`/`ShipperWeb` studios).
   - **Not Required:** Minor UI fixes, bug fixes, copy/token adjustments, or CRUD drawers/tables strictly extending an already-approved screen pattern.
3. **Mandatory 5 Screen States (`All Operational Views`):**
   - *Default / View State* (`Full-Width 100% Table`; drawers/modals on demand)
   - *Create / Add State* (exact required vs optional fields; wide two-column `CenteredModal` when a live map or GeoJSON dropzone is needed)
   - *Edit / Delete / Toggle States* (`Immutable` keys, `No Hard Delete`, protected system rows)
   - *Filtering, Tabs & Drill-down* (interactive KPIs, unsaved-edits guard, search, sorting/DnD)
   - *Edge & Feedback States* (skeletons, `<EmptyState>`, `Rule 09` sequential alert, `409` handling, `Rule 12` / mobile `SnackBar` feedback)

## Selection and dialog interaction standard

- For selection dropdowns, provide searchable options and a localized, field-specific empty prompt. Never use `—` as the selectable empty prompt. Preserve the selected value, optional clearing, keyboard access, and a localized no-results state. Use bounded requests for large remote catalogs.
- Center dialog action groups in both RTL and LTR layouts, with responsive wrapping or stacking. Use labels that explain each action, especially when discarding local changes.
- Follow the approved interaction direction and phased rollout in `DESIGN_GUIDELINES.md` section 8. Use Arabic and English localization resources for all user-facing copy.
