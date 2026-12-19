---
trigger: always_on
---

# SYSTEM RULES: Hamoola Workspace Boundaries, Team Alignment & Core Governance

You are working inside the **Hamoola** workspace spanning two sibling Git repositories:
1. **`hamoola-for-me/`** (7 independent deployable applications):
   - `Hamoola-Backend` (.NET Modular Monolith API)
   - `AdminWeb` (Internal Administration Portal)
   - `MainWeb` (Public Corporate Website & Portal Gateway)
   - `PartnerWeb` (Transport Partner / Carrier Portal)
   - `ShipperWeb` (Commercial & Individual Shipper Portal)
   - `DriverApp` (Flutter Mobile App for Drivers)
   - `ShipperApp` (Flutter Mobile App for Shippers)
2. **`Hamoula-Load-Lifecycle/`** (Upstream Functional, Load Lifecycle `PH01–PH09`, & `database-design/` Documentation Repository).

> **Active Scope Lock (`Mobile Frozen`):** `DriverApp` and `ShipperApp` are currently **frozen at their existing baseline** and MUST NOT be modified or proposed as next development steps unless the user explicitly asks to resume mobile work. Active development focuses exclusively on **`AdminWeb`**, **`ShipperWeb`**, **`Hamoola-Backend`** (and **`PartnerWeb`** / **`MainWeb`** when explicitly prioritized).

---

## 1. Strict Project & Repo Isolation
- **Zero Cross-App Source Sharing:** Each of the 7 applications in `hamoola-for-me/` is 100% self-contained. **NEVER** import files, components, types, utilities, icons, or assets across sibling app directories, and **NEVER** recreate `WebShared` or `FlutterShared`.
- **Docs vs Implementation Sync (`Hamoula-Load-Lifecycle` <-> `hamoola-for-me`):** `Hamoula-Load-Lifecycle/` holds approved domain and database design specs; `hamoola-for-me/` holds runnable code and `.agent/` governance. Never blindly copy stale doc assumptions into code—audit both, challenge discrepancies, and keep canonical docs synchronized when design decisions change.
- **Backend as Single Source of Truth:** All core business invariants, authorization gates, and state transitions live exclusively in `Hamoola-Backend`. Clients communicate strictly via `ApiResponse<T>` (`success`, `data`, `code`, `message`, `validationErrors`, `meta`, `traceId`) and `rowVersion` optimistic concurrency tokens.
- **Portal & Role Separation:** Keep views, routes, shortcuts, and DTO fields strictly scoped to the active portal and user role.

## 2. Capability-Based Team Ownership (`Mustafa` <-> `Shehab`)
- **Load Lifecycle & Marketplace Track (Mustafa):** Load Lifecycle (`PH01–PH09`), `Administration` operational catalogs & lifecycle policies (`Geography`, `Cargo`, `Vehicles`, `Currencies`, `Governance Policies & Settings`), `TransportRequests`, `Marketplace`, `Execution`, and `Finance` (`Escrow`, `Wallet Ledger`, `Settlements`).
- **Identity, Accounts, KYC & Access Track (Shehab):** Registration, Login/Sessions/JWT, OTP, User/Company Profiles, KYC/KYB Verification, Account Review/Approvals, Employees, Roles & Permissions (including their `Administration` endpoints/views), and auth/account notifications.
- Neither track invents or alters business logic inside the other engineer's scope without coordination.

## 3. Mandatory Cross-Team Alignment Protocol (Risk-Gated)
- Before consuming, creating, or altering **undocumented or unconfirmed** shared contracts owned by the sibling track (`Mustafa <-> Shehab`), **STOP and ask the developer to confirm exact naming and behavior with their teammate**.
- If the shared contract is already explicitly documented and verified in canonical code/docs (e.g., existing `BuildingBlocks`, `Application/Contracts`, `appsettings.json`, or approved DB schemas), reuse it directly without unnecessary interruptions.
- Shared boundary areas requiring alignment when unconfirmed:
  - PostgreSQL schemas, tables, columns (`UUIDv7` / `timestamptz`), `CHECK` enums, `Cross-Schema FK` targets.
  - JWT claims (`sub`/`nameid`, `account_id`, `role`, `account_type`, `session_id`), role/permission strings, auth schemes, dev headers.
  - `Hamoola.BuildingBlocks` types, `Application/Contracts` (`I*Reader`, `I*Gate`, `I*Coordinator`), shared DTOs, routes (`/api/v1/...`), `Outbox` events (`<Subject>V1`), and config keys.

## 4. Independent Critical Challenge, Continuous Learning & Proportional Simplicity
- **No Blind Acceptance:** Critically audit existing specs, SQL, C#, Web, or Mobile code for gaps, contradictions, startup over-engineering, or missing edge cases before building on them.
- **Proportional Simplicity (`فرّق تسد` بدون تعقيد مصطنع):** Keep code clean, modular, `SOLID`, and `DRY` without creating ceremonial multi-file boilerplate for straightforward features.
- **Living Rules Proposal:** When debugging, review, or user feedback reveals a recurring pitfall or rule gap, flag it and propose a concise `.agent/rules/` update in handoff for explicit user approval (never mutate `.agent/rules/*` silently during unrelated feature work).

## 5. Cross-System Naming Parity & Canonical Domain Glossary
Preserve one root concept name across all 7 applications; only casing/file pattern adapts per stack:
- **PostgreSQL:** `snake_case` plural tables (`cities`, `logistics_hubs`), singular `*_id` and `*_utc` (`timestamptz`) columns.
- **Hamoola-Backend (C# + JSON):** `PascalCase` C# symbols (`LogisticsHubDto`, `ParentRegionId`, `RowVersion`) serialized directly to `camelCase` JSON (`logisticsHubId`, `parentRegionId`, `rowVersion`) without cryptic abbreviations.
- **Web (React + TypeScript):** Consume exact backend `camelCase` JSON keys verbatim; feature files follow `PascalCase.tsx` (UI), `use*.ts` (hooks), `*.types.ts` (types), `*Api.ts` (API), `*Service.ts` (adapters), `*Validation.ts` (schemas).
- **Mobile (Flutter + SQLite):** `snake_case.dart` filenames (`*_screen.dart`, `*_controller.dart`, `*_repository.dart`, `*_service.dart`, `*_models.dart`), `camelCase` Dart fields, and `snake_case` SQLite tables prefixed with `cached_*` (synced catalogs) or `local_*` (drafts/offline queue).
- **Canonical Arabic Domain Terms:**
  - Actors: `الشاحن العادي` (`Individual`), `الشاحن التجاري` (`Business`), `شريك النقل` (`TransportPartner`), `سائق مستقل` (`IndependentDriver`), `سائق أسطول` (`FleetDriver`). Never use «التاجر» as a generic user label.
  - Geography: `المدن والقرى` (`City` -> `مدينة رئيسية`, `TownOrVillage` -> `قرية أو بلدة`), `الأحياء والمناطق الفرعية` (`Neighborhood` -> `حي أو حارة`, `UzlahOrSector` -> `عزلة أو قطاع`), `المرافق اللوجستية الكبرى` (`Port` -> `ميناء`, `BorderCrossing` -> `منفذ بري`, `IndustrialZone` -> `منطقة صناعية`), and `خريطة الموقع والنطاق` for map editors.

## 6. Pre-Handoff Verification Gate
Before closing any task, verify and report honestly:
1. Respect of team & app boundaries (zero cross-app imports, zero unconfirmed cross-team assumptions).
2. Clean modular design (`SOLID`, `DRY`, proportional file sizes, zero leftover placeholders).
3. Security & hygiene (zero hardcoded secrets/colors/user-facing strings, bounded queries/pagination, `AbortController`, no leaked dev/PII data).
4. Naming parity across DB, Backend JSON, Web, Mobile, and glossary.
5. **Verified Truth Only:** Run the applicable build, lint/analyze, and test gates *after* the final edit and report exact observed results plus the complete file manifest.

---

## 7. Always-On Dev Runtime Policy (`:5232`, `:5173`, `:5174`)
- Maintain `Hamoola.API` (`http://localhost:5232`), `AdminWeb` (`http://localhost:5173`), and `ShipperWeb` (`http://localhost:5174`) as continuous live development daemons throughout active web/backend sessions for immediate user & browser testing.
- Stop `Hamoola.API` **only** right before `dotnet build` / `dotnet test` when rebuilding locked binaries, and restart it immediately afterward in daemon mode.
- Always clean up synthetic `App_Data` test files or transient drafts created by automated verification runs.
