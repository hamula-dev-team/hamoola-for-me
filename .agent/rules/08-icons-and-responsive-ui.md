---
trigger: always_on
---

# SYSTEM RULES: Hamoola Local Vector Icons & Platform-Adaptive Responsive UI

This rule applies workspace-wide (`always_on`) across all Web (`AdminWeb`, `MainWeb`, `PartnerWeb`, `ShipperWeb`) and Mobile (`DriverApp`, `ShipperApp`) applications in **Hamoola (`hamoola-for-me`)**.

---

## 1. Rule A — Local Custom Vector Icons Only (Per-App Isolated Resources)
- All UI icons across all Web and Mobile applications **MUST** be locally authored vector assets (`CustomPainter` / vector `Path` widgets in Flutter, or local SVG components in React) stored exclusively inside each application's own local resources/assets directory (100% standalone per app; **no** shared cross-project icon folders, complying with `00-workspace-boundaries.md`).
- Third-party icon font or icon-pack libraries (e.g., `lucide-react`, `react-icons`, `font_awesome_flutter`, or generic icon-font packs) **MUST NOT** be used for app UI icons.

## 2. Rule B — Dynamic Design-System Coloring
- Every UI icon must accept dynamic color injection (`color` parameter in Flutter / `currentColor` or `color` prop in React / Design System theme tokens) so it adapts automatically to the target platform's color palette, interactive states (default, active, disabled, error), and light/dark surfaces.
- Hardcoded icon colors inside icon paths are strictly prohibited, **except** for multi-color official brand marks or national flags where exact multi-tone fidelity is explicitly required.

## 3. Rule C — Semantic Naming & Multi-Size Registry
- Every icon must be registered under a clear, typed semantic name (e.g., `AppIconName` enum in Flutter / typed named icon registry in React) and rendered through a unified icon component (`AppIcon`).
- `AppIcon` must support standardized size tokens cleanly without distortion:
  - `xs`: `14`
  - `sm`: `16`
  - `md`: `20`
  - `lg`: `24`
  - `xl`: `32`
  - `2xl`: `48`
  - Plus an optional custom explicit size override (`customSize`).

## 4. Rule D — Platform-Adaptive & Flexible Responsive Layouts
- Every screen must adapt fluidly to its target platform (Mobile Android/iOS vs. Web Desktop/Tablet/Mobile) and across all device screen sizes, aspect ratios, text scale factors, and orientations.
- Mobile and Web screens must use:
  - `SafeArea` and keyboard-aware scrollable viewports (`SingleChildScrollView` / `CustomScrollView` respecting `MediaQuery.viewInsets` on mobile).
  - `LayoutBuilder` / responsive breakpoints and max-width content constraints on tablets and desktop viewports.
  - Flexible layout primitives (`Expanded`, `Flexible`, `Wrap`, CSS Grid/Flexbox with logical properties) rather than rigid fixed pixel heights or unguarded `Row`/`Column` widths, ensuring `RenderFlex` overflows, text clipping, or layout breakage never occur on any device (down to `320px` compact viewports).
