# Hamoola Session Progress & Handoff (`PROGRESS.md`)

**Last Updated:** 2026-12-23
**Historical Archive:** [docs/PROGRESS_ARCHIVE.md](./docs/PROGRESS_ARCHIVE.md)
**Integration Blueprint:** [docs/INTEGRATION_MERGE_BLUEPRINT.md](./docs/INTEGRATION_MERGE_BLUEPRINT.md)

---

## 1. Active Branches & Runtime Daemons
* `hamoola-for-me` -> **`track/mustafa`** (latest Backend/DB alignment commit `01a2ccd`, followed by Frontend Auth Bridge & blueprint commit; Shehab's **`origin/track/shehab`** at `ee3db4b` verified read-only via GitHub MCP).
* `Hamoula-Load-Lifecycle` -> **`docs/ph01-baseline-and-shipper-ui`** (upstream specs + SQL-First migrations `01`..`09` mirrored into `hamoola-for-me/Hamoola-Backend/database/sql/`).
* Always-on dev daemons: `Hamoola.API (:5232)` (`/health` verified `200 Healthy`), `AdminWeb (:5173)`, `ShipperWeb (:5174)`, `PartnerWeb (:5175)`.
* PostgreSQL 18 + PostGIS (`hamoola_db_test`): schemas `administration`, `transport_requests`, `marketplace`, `finance`. `identity`, `staff`, `rbac`, `settings`, `audit`, `profiles`, `verification`, `documents` belong to teammate Shehab.

## 2. Module Status (`M-DoD`)
* **`Administration` (`administration`, Mustafa):** `v1 Core Closed` — Geography/Boundaries/TimeZones, Cargo, Vehicles, Currencies, Governance (`AdminWeb`). Pending later: Append-Only Audit UI & licensed dev seeders (`P5`).
* **`TransportRequests` (`transport_requests`, Mustafa):** `v1 Core Closed (PH01–PH02)` — Drafts, Locations, Items, Attachments, Publishing, `Outbox` (`ShipperWeb`). Minor `v1.1` items in §5.
* **`Marketplace` (`marketplace`, Mustafa):** `PH03 Core + P1 Privacy Closed / PH04 Pending` — Cycles, Snapshots, Holds, Bidding, Revisions, Moderation, 3-portal UI, and fail-closed `INetworkMembershipReader` (`PrivateNetwork` search & bidding protection) complete. Next: 3 deferred E2E specs (pre-merge) and `PH04` `LoadAwards` & `LoadReversalRequests`.
* **`Finance` (`finance`, Mustafa):** `Wallets & Double-Entry Ledger Implemented / PH05 Escrow Pending` — `DoubleEntryLedgerService`, `WalletsAndLedgerService`, `FinanceWalletReader`, wallet/admin-ledger endpoints, and `IFinanceEscrowGateway` contract exist; `EscrowOperations` & `Saga/Outbox` start in `PH05`.
* **`Execution` (`execution`, Mustafa):** `Not Started (PH06–PH09)` — Driver/vehicle assignment, milestones, `ePOD`, tracking, disputes, closure/archival.
* **`Identity`, `Staff`, `Profiles`, `Verification` (Shehab):** `Isolated (Shehab Track)` — Plug-and-play via `Hamoola-Backend/BuildingBlocks/Hamoola.BuildingBlocks/` contracts.

## 3. Active Priority Queue
* **Completed (`dev` Merge Readiness):**
  * **Slice 1 (`01a2ccd`):** Moved `Hamoola.BuildingBlocks` under `Hamoola-Backend/BuildingBlocks/Hamoola.BuildingBlocks/`, unified `ApiResponse`/`DomainError`/`Result`/`EndpointResultMapper`/`ICurrentActorContext`, cleaned `Hamoola.API` (CORS, `/health`, `AddAuthorization`, Bearer Swagger, removed `WeatherForecast*`), unified `"__EFMigrationsHistory"`, and added self-contained `Hamoola-Backend/database/sql/` (`01`..`09`) + `bootstrap-db.ps1`.
  * **Slice 2 (Web Prep & Blueprint):** Dual Dark Mode sync (`data-theme="dark"` + `.dark`) in `ThemeProvider` across `AdminWeb`/`ShipperWeb`/`PartnerWeb`, `localStorage` + `languageChanged` sync in `i18n`, Auth Bridge (`credentials: 'include'`, Bearer priority over `X-Dev-*`, single `401` refresh + `FormData` clone) with unit tests in `AdminWeb`/`ShipperWeb`, and [docs/INTEGRATION_MERGE_BLUEPRINT.md](./docs/INTEGRATION_MERGE_BLUEPRINT.md).
  * **Slice 3 (`fd1f158` — Governance & Full 7-Project Audit):** Removed personal path from `DESIGN_GUIDELINES.md`, reserved Rule `13` for Shehab's `13-session-connectivity-and-nonblocking-ui.md` and renumbered Web shortcuts to `16-keyboard-shortcuts.md`, updated `GEMINI.md` and `hamoola-ui-design-system/SKILL.md`, and documented `MainWeb`/`ShipperApp`/`DriverApp`/rules convergence in `docs/INTEGRATION_MERGE_BLUEPRINT.md`.
  * **Slice 4 (Unified Versioning, CPM & `xUnit v3` Alignment):** Added `Hamoola-Backend/global.json` + `Hamoola-Backend/Directory.Packages.props` (`ManagePackageVersionsCentrally=true`), upgraded `Hamoola.UnitTests` & `Hamoola.ArchitectureTests` to `xunit.v3 4.0.4` + `Microsoft.NET.Test.Sdk 18.13.0` (`Microsoft.Testing.Platform`), removed unused `lucide-react` from all 4 Web `package.json` manifests, and expanded `.agent/rules/07-dependency-and-installation-gate.md` + `docs/INTEGRATION_MERGE_BLUEPRINT.md` (§6) with the 7-project Canonical Stack & Package Matrix.
* **Next Immediate Step:** Await Shehab's 6-axis architectural review reply so both tracks converge cleanly into `dev` (per blueprint), then execute pre-merge L4 E2E alignment.
* **P2:** Reconcile `PH04–PH05` spec conflicts (`DB-PH03-004`, `DB-PH04-001`, `DB-PH05-001`, current SQL) before any schema/EF work.
* **P3–P4:** Implement `PH04` (`LoadAwards` & `LoadReversalRequests`) and `PH05` (`Finance Escrow` & `Saga/Outbox`) via Atomic 3-Phase Split.
* **P5–P7:** `Administration` Append-Only Audit + licensed dev Seeders -> `PH06` `Execution` backend contracts -> Driver UI (`DriverApp` vs `DriverWeb` decision at `PH06–PH07`).

## 4. Locked Boundaries & Shehab Plug-in Contracts
* **Scope Locks:** `DriverApp` & `ShipperApp` remain frozen on Mustafa's track; never modify Shehab's modules or schemas directly.
* **Canonical `PH03` Naming:** Keep `CycleStatus`, `CycleVersion`, `BiddingDeadlineUtc`, `ClosedByAdmin`.
* **DI Interfaces (`Hamoola-Backend/BuildingBlocks/Hamoola.BuildingBlocks/Identity/`):**
  * `ICurrentActorContext` (`string? ActorRole`, `IsInAnyRole` + default `IsInRole`, `VerificationStatus`, `TokenPurpose`, `AccountType`).
  * `IShipperVerificationGate`, `IAccountDisplayReader`, `IProviderEligibilityGate`.
  * `INetworkMembershipReader` — default **fail-closed** (`FailClosedNetworkMembershipReader`).
* **Roles (`HamoolaActorRoles`):** `SuperAdmin`, `Admin`, `FinanceAdmin`, `ShipperOwner`, `PartnerDispatcher`, `IndependentDriver`, `FleetDriver`.
* **Canonical `account_type`:** `SHIPPER_INDIVIDUAL`, `SHIPPER_BUSINESS`, `TRANSPORT_PARTNER`, `DRIVER_INDEPENDENT`, `DRIVER_FLEET`.
* **Web Auth Bridge:** `configureAdminAuthBridge`, `configureShipperAuthBridge`, `configurePartnerAuthBridge` ready to plug straight into Shehab's `sessionManager` at `dev` merge.

## 5. Active Deferred Backlog
* **Pre-Merge L4 E2E Alignment:** `ShipperWeb/e2e/shipper-drafts.spec.ts:208` (`"دبوس دقيق"`), `AdminWeb/e2e/admin-stage1-2.spec.ts:78`, `AdminWeb/e2e/keyboard-shortcuts.spec.ts:96`. Optional `PartnerWeb` test tooling (`vitest`/`@testing-library/react`/`@playwright/test`) via `07-dependency-and-installation-gate.md`.
* **`PH01–PH02` v1.1:** `load_handling_requirements` EF+UI in `VehicleHandlingStep.tsx`, `DeclaredCargoValue` / `DeclaredCargoCurrencyCode` UI inputs, `ShipperReferenceNumber` for `Individual` in `CargoWeightStep.tsx`, `PH02-F01` `publication-readiness` endpoint + `biddingDeadlineUtc` picker, `PH02-F04` (`Compliance_CR`) once Shehab integrates, and `Publish -> Outbox -> CustomLocationSuggestions` integration test.
