# Hamoola Session Progress & Handoff (`PROGRESS.md`)

**Last Updated:** 2026-12-23
**Historical Archive:** [docs/PROGRESS_ARCHIVE.md](./docs/PROGRESS_ARCHIVE.md)
**Integration Blueprint:** [docs/INTEGRATION_MERGE_BLUEPRINT.md](./docs/INTEGRATION_MERGE_BLUEPRINT.md)

---

## 1. Active Branches & Runtime Daemons
* `hamoola-for-me` -> **`integration/shehab-mustafa`** (full-repository enterprise merge of **`origin/track/mustafa @ 20aa8d5`** + **`origin/track/shehab @ 56517772`** across all 7 Hamoola apps, all 12 PostgreSQL 18 schemas, `.agent/rules/` `00`–`16`, `.agent/skills/`, and root `v2.0` design guidelines; `main`, `dev`, `track/mustafa`, and `track/shehab` untouched).
* `Hamoula-Load-Lifecycle` -> **`docs/ph01-baseline-and-shipper-ui`** (upstream specs + SQL-First migrations `01`..`09` mirrored into `hamoola-for-me/Hamoola-Backend/database/sql/`).
* Always-on dev daemons: `Hamoola.API (:5232)` (unified 8-module runtime, `/health` verified **`200 Healthy`**), `AdminWeb (:5173)`, `ShipperWeb (:5174)`, `PartnerWeb (:5175)`.
* PostgreSQL 18 + PostGIS (`hamoola_db_test` + clean-slate `bootstrap-db.ps1` verified): **all 12 module schemas initialized live** (`administration`, `audit`, `documents`, `finance`, `identity`, `marketplace`, `profiles`, `rbac`, `settings`, `staff`, `transport_requests`, `verification`) via `00_shehab_identity_baseline.sql` + `01`..`09.sql` (including 8 `identity` + 14 `staff` `__EFMigrationsHistory` baseline rows; `IdentityDbContext_LiveDatabase_HasZeroPendingMigrations` passed).

## 2. Module Status (`M-DoD`)
* **`Administration` (`administration`, Mustafa):** `v1 Core Closed` — Geography/Boundaries/TimeZones, Cargo, Vehicles, Currencies, Governance (`AdminWeb`). Pending later: Append-Only Audit UI & licensed dev seeders (`P5`).
* **`TransportRequests` (`transport_requests`, Mustafa):** `v1 Core Closed (PH01–PH02)` — Drafts, Locations, Items, Attachments, Publishing, `Outbox` (`ShipperWeb`). Minor `v1.1` items in §5.
* **`Marketplace` (`marketplace`, Mustafa):** `PH03 Core + P1 Privacy Closed / PH04 Pending` — Cycles, Snapshots, Holds, Bidding, Revisions, Moderation, 3-portal UI, and fail-closed `INetworkMembershipReader` (`PrivateNetwork` search & bidding protection) complete. Next: 3 deferred E2E specs (pre-merge) and `PH04` `LoadAwards` & `LoadReversalRequests`.
* **`Finance` (`finance`, Mustafa):** `Wallets & Double-Entry Ledger Implemented / PH05 Escrow Pending` — `DoubleEntryLedgerService`, `WalletsAndLedgerService`, `FinanceWalletReader`, wallet/admin-ledger endpoints, and `IFinanceEscrowGateway` contract exist; `EscrowOperations` & `Saga/Outbox` start in `PH05`.
* **`Execution` (`execution`, Mustafa):** `Not Started (PH06–PH09)` — Driver/vehicle assignment, milestones, `ePOD`, tracking, disputes, closure/archival.
* **`Identity`, `Staff`, `Profiles`, `Verification` (Shehab):** `Merged into integration/shehab-mustafa` — Plugged into `Hamoola.API` via live cross-team adapters (`PortalAccountShipperVerificationGate`, `PortalAccountProviderEligibilityGate`, `PortalAccountDisplayReader`) over `Hamoola.BuildingBlocks` contracts without altering Shehab's module internals.

## 3. Active Priority Queue
* **Completed (`integration/shehab-mustafa` Full-Stack Convergence):**
  * **Slices 1–4 (`track/mustafa @ 20aa8d5`):** Unified `BuildingBlocks/Hamoola.BuildingBlocks/`, added `global.json` + `Directory.Packages.props` (`ManagePackageVersionsCentrally=true`) + `xunit.v3 4.0.4`, self-contained `Hamoola-Backend/database/sql/01..09.sql` + `bootstrap-db.ps1`, Web Auth Bridges + dual Dark Mode sync, `Rule 13` reservation + `Rule 16` renumbering, and `docs/INTEGRATION_MERGE_BLUEPRINT.md`.
  * **Slice 5 (`integration/shehab-mustafa` — Full 7-App Merge of `20aa8d5` + `c402412`):**
    * Resolved all 88 cross-track conflicts across `.agent/`, `Hamoola-Backend` (`13` projects, `0` build errors, `27/27` ArchitectureTests, `215/215` UnitTests), `AdminWeb` (`L3` green, `33/33` unit tests), `ShipperWeb` (`L3` green, `19/19` unit tests), `PartnerWeb` (`L3` green), `MainWeb`, `DriverApp` (`flutter analyze` + `flutter test` green), and `ShipperApp` (`connectivity_plus: 7.3.1` + 3-state auth router + `/shipments/*`).
    * Wired live cross-team adapters in `Hamoola.API/Integration/` (`IShipperVerificationGate`, `IProviderEligibilityGate`, `IAccountDisplayReader`) + `DevFallbackCurrentActorContext` gated behind `DevAuthFallback:Enabled`.
    * Connected `configureAdminAuthBridge`, `configureShipperAuthBridge`, and `configurePartnerAuthBridge` directly to Shehab's live `sessionManager` token & Single-Flight refresh pipeline across all 3 authenticated web portals.
  * **Slice 6 (`integration/shehab-mustafa` — Full 12-Schema PostgreSQL 18 Convergence + Shehab `60bb116c` & `56517772`):**
    * Merged Shehab's `AdminWeb` command hub + `Staff` RBAC hardening (`60bb116c`) and clean PostgreSQL 18 baseline `00_shehab_identity_baseline.sql` (`56517772`).
    * Upgraded `bootstrap-db.ps1` with Windows PostgreSQL auto-discovery, guarded `07-allow-pin-region-load-stops-and-seed-yemen-capitals.sql` for empty DBs, and added the 22 `identity`/`staff` `__EFMigrationsHistory` baseline rows (`IdentityDbContext_LiveDatabase_HasZeroPendingMigrations` green).
    * Verified full clean-slate 12-schema bootstrap (`hamoola_full_verify`), updated `hamoola_db_test`, confirmed `AdminWeb` (`33/33` + `vite build`), `Hamoola-Backend` (`27/27` Architecture + `215/215` Unit), and live `GET http://localhost:5232/health` -> **`200 Healthy`**.
* **Next Immediate Step:** Promote `integration/shehab-mustafa` -> `dev` upon joint sign-off with Shehab (and note that the 16 `Hamoola.IntegrationTests` requiring a seeded `staff.employees` SuperAdmin row pass once a local dev SuperAdmin is seeded).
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
