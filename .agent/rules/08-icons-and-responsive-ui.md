---
trigger: glob
globs: "**/AdminWeb/**/*, **/MainWeb/**/*, **/PartnerWeb/**/*, **/ShipperWeb/**/*, **/DriverApp/**/*.dart, **/ShipperApp/**/*.dart"
---

# SYSTEM RULES: Hamoola Local Vector Icons & Platform-Adaptive Responsive UI

This rule applies across all Web (`AdminWeb`, `MainWeb`, `PartnerWeb`, `ShipperWeb`) and Mobile (`DriverApp`, `ShipperApp`) applications in **Hamoola (`hamoola-for-me`)**.

---

## 1. Three-Tier Hybrid Visual Assets & Local Custom Vector Icons (Per-App Isolated)
- **Tier 1 — UI Controls & Live Map Markers (Local `AppIcon` Only):** All functional UI icons (navigation, search, filters, actions, validation, state indicators) and live `MapLibre` top-down vehicle markers **MUST** be locally authored vector assets (`CustomPainter` / vector `Path` in Flutter; local SVG components in React) inside each app's own local resources/assets directory (zero cross-app sharing per `00-workspace-boundaries.md`).
- **Tier 2 — Official Brand Marks & National Flags (Full-Color Fidelity):** Yemeni/regional bank & e-wallet logos (e.g., Kuraimi, Jawali, OneCash, Jeeb, Floosak), partner emblems, and national flags (`YE`, `SA`, `AE`) **MUST** render with authentic multi-color fidelity (clean `SVG` or high-DPI transparent `WebP/PNG` assets, never monochrome-tinted).
- **Tier 3 — Vehicle & Cargo Showcase Renders (`WebP` + Local Fallback):** Fleet showcase cards (`VehiclePresets`, `TruckTypes`, `BodyTypes`, `TrailerTypes`) and highlighted cargo cards in `ShipperApp`, `ShipperWeb`, and `AdminWeb` inspector previews may use unified studio side-profile transparent `WebP` renders (`< 40KB`), paired with dynamic `media_url` and a mandatory local `AppIcon` fallback (`fallback_icon_key`) for compact `16px–24px` table rows or offline resilience.
- **Forbidden:** Third-party UI icon-pack libraries (`lucide-react`, `react-icons`, `font_awesome_flutter`, generic icon fonts) MUST NOT be used for app UI icons.

## 2. Dynamic Design-System Coloring
- Every Tier 1 UI icon must accept dynamic color injection (`color` in Flutter / `currentColor` or `color` prop in React) so it adapts to active theme tokens, interactive states, and Light/Dark modes.
- Hardcoded icon colors inside Tier 1 paths are prohibited; reserve fixed multi-color fidelity strictly for Tier 2 brand marks/flags and Tier 3 studio renders.

## 3. Semantic Registry & Standardized `AppIcon` Sizes
- Register every icon under a typed semantic name (`AppIconName` enum in Flutter / typed icon registry in React) and render exclusively via `<AppIcon>` / `AppIcon` supporting:
  - `xs`: `14` | `sm`: `16` | `md`: `20` | `lg`: `24` | `xl`: `32` | `2xl`: `48` (+ optional `customSize` override).

## 4. Platform-Adaptive & Responsive Layouts
- Adapt fluidly across Mobile (`Android`/`iOS`) and Web (`Desktop`/`Tablet`/`Mobile`) viewports, orientations, and text scales:
  - **Mobile:** `SafeArea`, keyboard-aware scrollables (`SingleChildScrollView` / `CustomScrollView` with `MediaQuery.viewInsets`), `LayoutBuilder`, `Expanded`/`Flexible`/`Wrap`—zero `RenderFlex` overflows down to `320px` compact widths.
  - **Web:** Responsive CSS Grid/Flexbox with logical properties (`05-localization-and-rtl.md`) and zero horizontal overflow at `1440px` and `390px`.
