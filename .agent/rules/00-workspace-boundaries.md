---
trigger: always_on
---

# SYSTEM RULES: Hamoola Workspace Boundaries & Core Governance

Workspace spans two sibling Git repos:
1. **`hamoola-for-me/`** (7 self-contained apps: `Hamoola-Backend`, `AdminWeb`, `MainWeb`, `PartnerWeb`, `ShipperWeb`, `DriverApp`, `ShipperApp`).
2. **`Hamoula-Load-Lifecycle/`** (Upstream Functional specs `PH01–PH09` & `database-design/`).

> **Scope Lock (`Mobile Frozen`):** `DriverApp` and `ShipperApp` are frozen at baseline—never modify or propose mobile work unless explicitly requested. Focus on `AdminWeb`, `ShipperWeb`, and `Hamoola-Backend` (plus `PartnerWeb`/`MainWeb` when prioritized).

## 1. Strict Project & Repo Isolation
- **Zero Cross-App Sharing:** All 7 apps are 100% isolated. Never import across app folders or recreate `WebShared`/`FlutterShared`.
- **Docs vs Code Sync:** Audit `Hamoula-Load-Lifecycle/` vs `hamoola-for-me/`, challenge discrepancies, and keep canonical docs synchronized.
- **Backend Single Source of Truth:** Business invariants, auth gates, and state transitions live in `Hamoola-Backend` (`ApiResponse<T>` + `rowVersion`). Scope views, routes, shortcuts, and DTOs strictly per active portal and role.

## 2. Team Ownership (`Mustafa` <-> `Shehab`) & Alignment Gate
- **Mustafa:** Load Lifecycle (`PH01–PH09`), `Administration` operational catalogs & lifecycle policies (`Geography`, `Cargo`, `Vehicles`, `Currencies`, `Governance Policies & Settings`), `TransportRequests`, `Marketplace`, `Execution`, `Finance` (`Escrow`, `Wallet Ledger`, `Settlements`).
- **Shehab:** Auth/Login/Sessions/JWT, OTP, User/Company Profiles, KYC/KYB, Account Approvals, Employees, Roles & Permissions, and account notifications.
- **Risk-Gated Alignment:** Reuse verified `BuildingBlocks`/`Application/Contracts` directly. Before creating, altering, or consuming **unconfirmed** cross-track contracts (PostgreSQL schemas/tables/columns/`CHECK`/FK targets, JWT claims/roles/dev headers, `BuildingBlocks`/`I*Gate`/`I*Reader`/`I*Coordinator`, routes, `Outbox` `<Subject>V1`, config keys), **STOP and confirm exact naming/behavior with teammate**.

## 3. Critical Challenge, Simplicity & Naming Parity
- Challenge flawed specs/code instead of blindly agreeing; keep architecture `SOLID`, `DRY`, and proportional without ceremonial boilerplate. Propose `.agent/rules/` updates in handoff for explicit user approval.
- **Naming Parity:** PostgreSQL `snake_case` plural tables & `*_id`/`*_utc`; Backend `PascalCase` -> `camelCase` JSON; Web `PascalCase.tsx`/`use*.ts`/`*.types.ts`/`*Api.ts`/`*Service.ts`/`*Validation.ts`; Mobile `snake_case.dart` & `cached_*`/`local_*` SQLite tables.
- **Canonical Arabic Terms:** `الشاحن العادي` (`Individual`), `الشاحن التجاري` (`Business`), `شريك النقل` (`TransportPartner`), `سائق مستقل` (`IndependentDriver`), `سائق أسطول` (`FleetDriver`) — never «التاجر»; `المدن والقرى`, `الأحياء والمناطق الفرعية`, `المرافق اللوجستية الكبرى`, `خريطة الموقع والنطاق`.

## 4. Hamoola Verification Pyramid & Always-On Dev Runtime (`:5232`, `:5173`, `:5174`)
- Verify boundaries, modularity, zero hardcoded secrets/colors/user strings, bounded queries, `AbortController`, and naming parity. Apply the **Change-Based Testing Pyramid** after final edits:
  - **L1 (UI / Utils / Logic):** Web: `.\node_modules\.bin\oxlint` + `.\node_modules\.bin\tsc -b` + `.\node_modules\.bin\vitest run --pool=threads` | Backend: `dotnet build Hamoola.slnx --no-restore` + targeted unit tests (`dotnet test --filter ...`).
  - **L2 (APIs / PostgreSQL / EF Core):** Backend: `dotnet test Hamoola.slnx --no-build` (+ `psql -v ON_ERROR_STOP=1` / EF check on `hamoola_db_test`) | Web: `.\node_modules\.bin\tsc -b` for contract parity.
  - **L3 (Deps / Routing / Vite Config):** Add `.\node_modules\.bin\vite build`.
  - **L4 (Playwright E2E):** Run `.\node_modules\.bin\playwright test` **only** at feature/phase closure, pre-merge, or critical full-flow edits (Auth, full Load Lifecycle)—never during partial WIP edits.
- Keep `Hamoola.API (:5232)`, `AdminWeb (:5173)`, and `ShipperWeb (:5174)` running as continuous daemons; stop `Hamoola.API` only right before `dotnet build`/`dotnet test` and restart immediately afterward. Clean up synthetic `App_Data` or transient test drafts.
