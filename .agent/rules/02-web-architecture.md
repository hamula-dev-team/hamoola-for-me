---
trigger: glob
globs: "**/AdminWeb/**/*, **/MainWeb/**/*, **/PartnerWeb/**/*, **/ShipperWeb/**/*"
---

# SYSTEM RULES: Hamoola Web Portals Architecture (Feature-Based Modular)

Apply **Feature-Based Modular Architecture** and **Clean Modular Engineering** ([`FRONTEND_DESIGN_GUIDELINES.md`](../../FRONTEND_DESIGN_GUIDELINES.md)) across `AdminWeb`, `MainWeb`, `PartnerWeb`, and `ShipperWeb`:

> **MainWeb Deferral:** `MainWeb` is a public corporate website and portal gateway with zero authentication, sessions, or authenticated API calls; defer `MainWeb`-specific rules to [`06-mainweb-architecture.md`](./06-mainweb-architecture.md).

1. **App-Local Directory Structure (`src/`) & File Naming:**
   - `src/app/`: App bootstrap, lazy-loaded router configuration, global providers (`ThemeProvider`, i18n, and—for authenticated portals—QueryClient/Auth), and layout shells.
   - `src/features/<kebab-case-feature>/`: Self-contained vertical feature slices (`components/` `PascalCase.tsx`, `hooks/` `use*.ts`, `services/` `*Service.ts`, `types/` `*.types.ts`, `schemas/` `*Validation.ts`, and `api/` `*Api.ts` for authenticated portals). Cross-feature imports must pass strictly through the target feature's `index.ts`.
   - `src/shared/`: Portal-local UI primitives, formatting helpers, i18n dictionaries, and typed HTTP/auth client wrappers. **Check `src/shared/` first** before creating duplicate components (`DRY`). Never share source across sibling apps.
2. **Divide & Conquer, SOLID & State Separation:**
   - Keep pages focused on composition (`<= 220` lines target) and hooks/components cohesive (`<= 200` lines target) without over-splitting trivial static components.
   - Separate **Server State** from **Client UI State**; keep raw `fetch` and DTO mapping inside `api/` or `services/` (`Adapter` wrapping `MapLibre`, geocoding, etc.); replace repetitive `if/else` chains with `Record` maps; keep component props narrow and strictly typed (`no any` unless justified at raw external boundary parsing).
3. **Performance, Security & API Parity:**
   - Enforce route/heavy-module code splitting (`React.lazy` + `Suspense`), `AbortController` + debounce (`250–350ms`) on live search/spatial calls, and zero synchronous `setState` inside `useEffect`.
   - Consume exact backend `camelCase` DTO property names (`rowVersion`, `logisticsHubId`, `changeReason`, etc.) and canonical glossary labels (`00-workspace-boundaries.md` §5).
   - For authenticated portals (`AdminWeb`, `PartnerWeb`, `ShipperWeb`), handle `ApiResponse<T>` envelopes, `400/422` validation errors, and `409` concurrency conflicts cleanly, enforce portal role route guards, and **never** store secrets in client code, inject unsanitized HTML (`dangerouslySetInnerHTML` without sanitization), or persist unguarded sensitive tokens in plain `localStorage` when `httpOnly` cookie/memory session flows are used.
4. **Tiered Verification & Test Gates (Risk-Based):**
   - **Always Required on Web Changes:**
     1. Static & Build: `oxlint` (`0` warnings/errors), `tsc --noEmit` (`0` errors), and `vite build` (`0` errors).
     2. Unit & Hook Tests (`Vitest` + `@testing-library/react`): cover modified validation schemas, filters, permission helpers, formatting, and feature hooks (`hooks/`).
   - **Required on Feature Closure, New Screens, or Shared Layout/Navigation Changes:**
     3. End-to-End Browser Tests (`Playwright E2E`): verify happy path, `422` validation errors, `409` concurrency conflicts, bilingual Arabic `RTL` / English `LTR`, Light / Dark themes, Desktop `1440px` / Mobile `390px` (`0` horizontal overflow, `0` console errors, `0` unexpected failed HTTP requests), cleaning up synthetic test records afterward.
     4. Live Interactive Verification: inspect rendered screenshots/recordings in Chrome when UI layout, responsive density, or map interactions change.
