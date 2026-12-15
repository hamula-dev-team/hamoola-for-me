---
trigger: glob
globs: "AdminWeb/**/*, MainWeb/**/*, PartnerWeb/**/*, ShipperWeb/**/*, DriverApp/**/*.dart, ShipperApp/**/*.dart, DESIGN_GUIDELINES.md"
---

# SYSTEM RULES: Hamoola UI/UX Design Standards & Skill Integration

This `glob`-triggered rule applies automatically whenever designing, implementing, reviewing, or refactoring UI screens or components across `AdminWeb`, `MainWeb`, `PartnerWeb`, `ShipperWeb`, `DriverApp`, and `ShipperApp`.

---

## 1. Mandatory Design Precedence (Zero Conflict)

Whenever performing UI/UX work in Hamoola, consult and apply references in this exact priority order:

1. **Hamoola Core Rules & Design System (Highest Priority):**
   - Follow [`DESIGN_GUIDELINES.md`](../../DESIGN_GUIDELINES.md) and activate [`.agent/skills/hamoola-ui-design-system/SKILL.md`](../skills/hamoola-ui-design-system/SKILL.md).
   - Enforce `.agent/rules/05-localization-and-rtl.md`, `.agent/rules/08-icons-and-responsive-ui.md`, `.agent/rules/09-sequential-validation-and-feedback.md`, and `.agent/rules/00-workspace-boundaries.md`.
   - **Never overwrite** per-portal base theme tokens (`ADMIN_THEME` in `AdminWeb`, `ShipperColors` in `ShipperApp`, `DriverTheme` in `DriverApp`), the `'Cairo'` font family, or local custom `AppIcon` SVGs.
2. **General Design Intelligence (`ui-ux-pro-max`, when installed on the developer's machine):**
   - Automatically use the global `ui-ux-pro-max` skill (and its `search.py` database for `ux`, `chart`, `web`, and stack guides such as `flutter`, `react`, `shadcn`, `html-tailwind`) for layout grids, accessibility, chart choices, and UX quality audits.
   - Ignore any generic `ui-ux-pro-max` output that conflicts with Hamoola's established colors, `'Cairo'` typography, RTL rules, or local `AppIcon` policy (no `lucide-react` / `Heroicons` / third-party icon packs).

---

## 2. Non-Negotiable UI Craft Standards

1. **Surface, Contrast & Numerals:** Light-neutral canvas (`#F1F5F9`/`#F8FAFC`) with crisp `#FFFFFF` `0.8px–1px`-bordered cards (no heavy default resting drop shadows), `>= 4.5:1` text contrast, and mandatory `tabular-nums` inside `dir="ltr"` inline slots for all prices, balances, weights, percentages, coordinates, and timestamps.
2. **Navigation & Action Ergonomics:** Support dual-layer hierarchy on Web dashboards (collapsible start rail + `⌘K` quick search + breadcrumb + view/filter controls), `>= 44×44px` hit targets on Web (`cursor-pointer`), and `>= 52px` hit targets on Mobile with visible focus rings / Flutter `Semantics`.
3. **States, Data Integrity & Role Isolation:** Implement explicit skeleton/loading, disabled async submit, empty-state action, and sequential single-error validation states; render **only** real DTO data (zero placeholder/fake rows) and enforce strict portal/role visibility boundaries (`SuperAdmin`, Operations `Admin`, `FinanceAdmin`, `Individual`/`Commercial` Shipper, `TransportPartner`, `IndependentDriver`, `FleetDriver`).
