---
trigger: glob
globs: "AdminWeb/**/*, MainWeb/**/*, PartnerWeb/**/*, ShipperWeb/**/*"
---

# SYSTEM RULES: Hamoola Web Portals Architecture (Feature-Based Modular)

Apply **Feature-Based Modular Architecture** across `AdminWeb`, `MainWeb`, `PartnerWeb`, and `ShipperWeb`:

> **MainWeb Deferral:** `MainWeb` is a public corporate website and web portal gateway with no authentication, sessions, or authenticated backend API calls. For all `MainWeb`-specific architecture, routing, environment URL, and prohibition rules, defer directly to `06-mainweb-architecture.md`.

1. **App-Local Directory Structure (`src/`):**
   - `src/app/`: App bootstrap, router configuration, global providers (Theme, i18n, and—for authenticated portals excluding `MainWeb`—QueryClient/Auth), and layout shells.
   - `src/features/<feature-name>/`: Self-contained vertical feature slices (`components/`, `hooks/`, `types/`, `schemas/`, and `api/` for authenticated portals). Features must not import internals from other features except through an explicit feature `index.ts`.
   - `src/shared/`: Reusable UI components, formatting utilities, localization dictionaries, and (for authenticated portals excluding `MainWeb`) typed HTTP client wrapper and auth token interceptors — strictly local to the current web project.
2. **State & Data Fetching Discipline (Authenticated Portals; `MainWeb` defers to `06-mainweb-architecture.md`):**
   - Separate **Server State** (API caching, background refetching, mutations, optimistic updates) from **Client UI State** (modals, filters, form inputs). Never duplicate backend database tables inside global client stores.
   - Isolate API DTOs inside `features/<feature>/api/` and map/validate inputs at the boundary before rendering.
3. **TypeScript, Security & UX Standards:**
   - Strict TypeScript typing (`no any` unless justified at raw boundary parsing).
   - For authenticated portals (`AdminWeb`, `PartnerWeb`, `ShipperWeb`), handle `ApiResponse<T>` envelopes, validation errors (`400/422`), and concurrency conflicts (`409`) gracefully with localized user feedback, and enforce route guards per portal role. (`MainWeb` has no auth or backend API calls per `06-mainweb-architecture.md`.)
   - Never store sensitive secrets in client-side source code.
   - Do not create empty placeholder directories; create folders only when adding actual files.
