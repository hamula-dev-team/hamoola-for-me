# Hamoola UI/UX & Modern SaaS Design Guidelines

Reference guide combining **Hamoola's established multi-portal design system**, the installed **`ui-ux-pro-max`** design intelligence skill, and synthesized patterns from **`antigravityskills.com`**, **`mobbin.com`** (`7shifts`, `Google Workspace Admin`), and **`dribbble.com`** (`Finexy`, `User Management Dashboard`, `Enterprise Analytics`).

---

## 1. Authority & Precedence Rules (Zero-Conflict Hierarchy)

When building or reviewing screens across `AdminWeb`, `ShipperWeb`, `PartnerWeb`, `MainWeb`, `ShipperApp`, and `DriverApp`, follow this strict priority order:

1. **Highest Priority — Hamoola Project Standards (Mandatory):**
   - [`.agent/rules/05-localization-and-rtl.md`](./.agent/rules/05-localization-and-rtl.md) (`AR` default `RTL` + `EN` `LTR`, zero hardcoded text, logical CSS/Flutter spacing).
   - [`.agent/rules/08-icons-and-responsive-ui.md`](./.agent/rules/08-icons-and-responsive-ui.md) (custom local `AppIcon` SVGs only, strict ban on third-party UI icon packages).
   - [`.agent/rules/09-sequential-validation-and-feedback.md`](./.agent/rules/09-sequential-validation-and-feedback.md) (sequential single-error validation on submit, immediate dismissal on focus).
   - [`.agent/skills/hamoola-ui-design-system/SKILL.md`](./.agent/skills/hamoola-ui-design-system/SKILL.md) (per-portal tokens, MapLibre telemetry, `tabular-nums`, role isolation).
   - Established theme constants:
     - `AdminWeb` (`AdminWeb/src/shared/theme/tokens.ts`): Primary `#4338CA`, Navy `#0F172A`, Accent `#EF7800`, Canvas `#F1F5F9`, Surface `#FFFFFF`, Borders `#CBD5E1` / `#E2E8F0`, Font `'Cairo'`.
     - `ShipperApp` (`ShipperApp/lib/core/theme/shipper_theme.dart`): Primary `#0F4C81`, Secondary `#F59E0B`, Canvas `#F8FAFC`, Surface `#FFFFFF`, Text `#0F172A` / `#64748B`, Font `'Cairo'`, touch targets `>= 52px`.
2. **Second Priority — `ui-ux-pro-max` Skill Intelligence:**
   - Use its `styles`, `ux-guidelines`, `charts`, `web-interface`, and `stacks` (`flutter`, `react`, `nextjs`, `shadcn`, `html-tailwind`) for structural patterns, UX ergonomics, and accessibility audits.
   - **Important Overrides:** Do **not** let `ui-ux-pro-max` generic output replace Hamoola's `'Cairo'` typography, Hamoola's per-app colors, or Hamoola's local `AppIcon` SVG policy (ignore generic `Heroicons` / `Lucide` suggestions).
3. **Third Priority — SaaS Reference Platform Patterns (`antigravityskills`, `Mobbin`, `Dribbble`):**
   - Apply the 5 modern layout, hierarchy, and interaction rules below on top of Hamoola tokens.

---

## 2. Five Concrete Modern SaaS UI/UX Design Rules

### Rule 1: Tinted Neutral Canvas + High-Contrast Ink + Focused Accent
- Use a calm light-neutral canvas (`#F1F5F9` / `#F8FAFC`) behind crisp `#FFFFFF` elevated surfaces separated by `0.8px–1px` hairline borders (`#CBD5E1` / `#E2E8F0` / `rgba(15, 23, 42, 0.08)`) with **no heavy default drop-shadows** on resting cards.
- Maintain `>= 4.5:1` text contrast (`#0F172A` primary ink, `#475569`–`#64748B` muted metadata).
- Reserve saturated brand colors for **one** primary CTA per view or **one** hero summary card, and use consistent semantic green (`#16A34A`) vs red/amber (`#DC2626` / `#D97706`) badges for trends and statuses.

### Rule 2: Clean Sans Typography + Tabular Numerical Discipline
- Keep `'Cairo'` as the unified geometric/neo-grotesque typeface across Arabic (`RTL`) and English (`LTR`) UI, avoiding negative letter-spacing on Arabic script.
- Establish clear scale separation: page/greeting titles (`24px–32px` bold on dashboards, larger on marketing pages), tabular KPI figures (`24px–32px`), compact metadata (`12px–13px`), and uppercase/muted section labels (`11px–12px`) inside navigation groups.
- Render **all** prices, wallet balances, weights, percentages, coordinates, and timestamps using `font-variant-numeric: tabular-nums` inside `dir="ltr"` inline slots so figures align vertically and never reverse in `RTL`.

### Rule 3: 4-KPI Top Strip & Asymmetric Bento Grids (`16px` Radii, `16px–24px` Gutters)
- Anchor operational dashboards with either a **4-column KPI summary row** or an asymmetric **Hero Summary + 2x2 Sub-Metrics + Primary Chart** top section.
- Place analytical comparison cards in a 2-column middle row (chart + regional/status breakdown) and actionable data tables below.
- Maintain uniform `16px` card radii, `12px` input/button radii, and generous `16px–24px` internal/grid gutters so dense enterprise tables remain breathable.

### Rule 4: Dual-Layer Navigation, `⌘K` Quick Search & Inline View/Filter Controls
- Pair a slim/collapsible start-side navigation rail (workspace/portal switcher + quick-action search trigger `⌘K` + sectioned links with count pills) with a structured page header:
  - `Breadcrumb` -> `Page Title + Total Count Pill` -> `View Switcher` (`Table | Board | List` or `Week | Month`) -> `Inline Faceted Filter Pills` (`+ Add filter`).
- Use underline tabs cleanly for intra-page analytical views (e.g., `7shifts`-style workspace sub-views) and move secondary task queues or audit feeds into compact popovers/drawers instead of cluttering the primary canvas.

### Rule 5: Accessible Micro-Details & Explicit State Feedback
- Enforce minimum hit targets: `>= 44×44px` on Web controls and `>= 52px` on Mobile (`ShipperApp` / `DriverApp`).
- Always provide visible keyboard focus rings (`2px` cutout + `2px` high-contrast ring), explicit `<label>` associations / Flutter `Semantics` widgets, and `cursor-pointer` on clickable web elements.
- Use inline status pills with static dots for terminal states and subtly pulsing dots **only** for active in-flight transitions; provide dismissible setup/onboarding banners, skeleton loaders during async fetches, disabled submit buttons with spinner states during mutations, and helpful `<EmptyState>` blocks with a clear action instead of blank whitespace.

---

## 3. Using the Installed `ui-ux-pro-max` Skill

Installed globally at: `C:\Users\Mostafa Tonin\.agents\skills\ui-ux-pro-max\`

Contains **11** core reference CSVs (`charts.csv`, `colors.csv`, `icons.csv`, `landing.csv`, `products.csv`, `react-performance.csv`, `styles.csv`, `typography.csv`, `ui-reasoning.csv`, `ux-guidelines.csv`, `web-interface.csv`) and **13** stack guides (`flutter.csv`, `react.csv`, `nextjs.csv`, `shadcn.csv`, `html-tailwind.csv`, `vue.csv`, `nuxtjs.csv`, `nuxt-ui.csv`, `svelte.csv`, `astro.csv`, `react-native.csv`, `swiftui.csv`, `jetpack-compose.csv`).

Run targeted design-intelligence lookups with Python before designing or auditing new views:

```powershell
# Pattern & UX reasoning for logistics/admin dashboards
python "C:\Users\Mostafa Tonin\.agents\skills\ui-ux-pro-max\scripts\search.py" "logistics fleet saas dashboard" --design-system -p "Hamoola"

# Stack-specific guidance (Flutter mobile apps)
python "C:\Users\Mostafa Tonin\.agents\skills\ui-ux-pro-max\scripts\search.py" "accessibility responsive layout" --stack flutter

# Stack-specific guidance (React / Tailwind web portals)
python "C:\Users\Mostafa Tonin\.agents\skills\ui-ux-pro-max\scripts\search.py" "table filter form modal" --stack react
python "C:\Users\Mostafa Tonin\.agents\skills\ui-ux-pro-max\scripts\search.py" "layout responsive form" --stack html-tailwind

# Domain-specific UX, chart, or web-a11y checks
python "C:\Users\Mostafa Tonin\.agents\skills\ui-ux-pro-max\scripts\search.py" "accessibility loading empty" --domain ux
python "C:\Users\Mostafa Tonin\.agents\skills\ui-ux-pro-max\scripts\search.py" "real-time comparison" --domain chart
python "C:\Users\Mostafa Tonin\.agents\skills\ui-ux-pro-max\scripts\search.py" "aria keyboard focus" --domain web
```

---

## 4. Pre-Delivery Verification Checklist

- [ ] **Contrast & Focus:** Light-mode text contrast `>= 4.5:1`; visible keyboard focus states on all interactive controls; `prefers-reduced-motion` respected.
- [ ] **Touch & Pointer:** Web controls `>= 44×44px` with `cursor-pointer`; Mobile controls `>= 52px`; icon-only buttons carry `aria-label` / Flutter `Semantics`.
- [ ] **RTL/LTR & Typography:** Zero hardcoded copy (`AR`/`EN`); logical directional padding/margins (`ms-/me-`, `EdgeInsetsDirectional`); numeric/financial values rendered as `tabular-nums` inside `dir="ltr"`.
- [ ] **Local Vectors Only:** Zero emojis as UI icons; zero third-party icon packages; all icons rendered via local `AppIcon` SVGs.
- [ ] **Responsive & States:** Verified at `375px`, `768px`, `1024px`, `1440px` (Web) and via `LayoutBuilder` (Flutter) with zero horizontal overflow; skeleton loading, sequential single-error validation, and real DTO data (zero mock/placeholder records).
- [ ] **Role Isolation:** Strict separation across `SuperAdmin`, Operations `Admin`, `FinanceAdmin`, `Individual`/`Commercial` Shipper, `TransportPartner`, `IndependentDriver`, and `FleetDriver`.
