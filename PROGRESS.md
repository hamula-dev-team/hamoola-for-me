# Hamoola Session Progress & Handoff (`PROGRESS.md`)

**Last Updated:** 2026-12-23
**Historical Archive:** [docs/PROGRESS_ARCHIVE.md](./docs/PROGRESS_ARCHIVE.md)
**Integration Blueprint:** [docs/INTEGRATION_MERGE_BLUEPRINT.md](./docs/INTEGRATION_MERGE_BLUEPRINT.md)

---

## 1. Active Branches & Runtime Daemons
* `hamoola-for-me` -> **`track/mustafa`** (synced with unified **`origin/dev @ 7e743a7`** containing all 7 Hamoola apps, all 12 PostgreSQL 18 schemas, `.agent/rules/` `00`–`16`, and Shehab's `56517772`; every local commit is pushed immediately to `origin/track/mustafa` after read-only `origin/track/shehab` check via GitHub MCP).
* `Hamoula-Load-Lifecycle` -> **`docs/ph01-baseline-and-shipper-ui`** (upstream specs + SQL-First migrations `01`..`09` mirrored into `hamoola-for-me/Hamoola-Backend/database/sql/`).
* Always-on dev daemons: `Hamoola.API (:5232)` (unified 8-module runtime, `/health` verified **`200 Healthy`**), `AdminWeb (:5173)`, `ShipperWeb (:5174)`, `PartnerWeb (:5175)`.
* PostgreSQL 18 + PostGIS (`hamoola_db_test` + clean-slate `bootstrap-db.ps1` verified): **all 12 module schemas initialized live** (`administration`, `audit`, `documents`, `finance`, `identity`, `marketplace`, `profiles`, `rbac`, `settings`, `staff`, `transport_requests`, `verification`) via `00_shehab_identity_baseline.sql` + `01`..`09.sql`, plus opt-in `-SeedDevAccounts` (`dev-seed-accounts.sql`) for local dev logins.

## 2. Module Status (`M-DoD`)
* **`Administration` (`administration`, Mustafa):** `v1 Core Closed` — Geography/Boundaries/TimeZones, Cargo, Vehicles, Currencies, Governance (`AdminWeb`). Pending later: Append-Only Audit UI & licensed dev seeders (`P5`).
* **`TransportRequests` (`transport_requests`, Mustafa):** `v1 Core Closed (PH01–PH02)` — Drafts, Locations, Items, Attachments, Publishing, `Outbox` (`ShipperWeb`). Minor `v1.1` items in §5.
* **`Marketplace` (`marketplace`, Mustafa):** `PH03 Closed / PH04 Backend Closed (Phase 1)` — Cycles, Snapshots, Holds, Bidding, Revisions, Moderation, fail-closed `INetworkMembershipReader`, plus `PH04` `LoadAwards`, `LoadReversalRequests`, and `LoadDisputes` entities/services/endpoints (`AcceptBid`, `InstantBook`, Reversals, Disputes, Admin triage/recommendation vs SuperAdmin exclusive financial decision). Next: `Phase 2` Frontend (`ShipperWeb`, `PartnerWeb`, `AdminWeb`) & `Phase 3` Automated Tests.
* **`Finance` (`finance`, Mustafa):** `PH05 Backend Closed (Phase 1)` — `DoubleEntryLedgerService`, `WalletsAndLedgerService`, `FinanceWalletReader`, plus `PH05` `EscrowOperation`, `EscrowDispositionOperation`, `CompensationSaga`, `FinanceOutboxMessage`, `FinanceEscrowGateway`, and Admin Escrow/Saga/Outbox endpoints (`/api/v1/admin/finance/escrows|sagas|outbox`). Next: `Phase 2` AdminWeb UI & `Phase 3` Automated Tests.
* **`Execution` (`execution`, Mustafa):** `Not Started (PH06–PH09)` — Driver/vehicle assignment, milestones, `ePOD`, tracking, disputes, closure/archival.
* **`Identity`, `Staff`, `Profiles`, `Verification` (Shehab):** `Merged into dev (7e743a7)` — Plugged into `Hamoola.API` via live cross-team adapters (`PortalAccountShipperVerificationGate`, `PortalAccountProviderEligibilityGate`, `PortalAccountDisplayReader`) over `Hamoola.BuildingBlocks` contracts without altering Shehab's module internals.

## 3. Active Priority Queue
* **Completed (`dev @ 7e743a7` + `track/mustafa` Phases 1–2):**
  * **Full 7-App & 12-Schema Convergence (`dev @ 7e743a7`):** Merged Mustafa (`20aa8d5`) + Shehab (`56517772`) across all 7 apps and 12 PostgreSQL schemas (`96` tables), promoted `integration/shehab-mustafa` -> `origin/dev`, and fast-forwarded `origin/track/mustafa`.
  * **Local Dev Login Seeder (`dev-seed-accounts.sql` + `bootstrap-db.ps1 -SeedDevAccounts`):** Opt-in local dev accounts for `AdminWeb`, `ShipperWeb`, and `PartnerWeb` verified live (`200 OK`) in Chrome.
  * **PH04 + PH05 Phase 1 — Backend (`track/mustafa @ 7a9ceea`):** Implemented `EscrowOperation`, `EscrowDispositionOperation`, `CompensationSaga`, `FinanceOutboxMessage`, `FinanceEscrowGateway`, `AdminFinanceEscrowEndpoints`, `LoadAward`, `LoadReversalRequest`, `LoadDispute`, `AwardingService`, `ReversalsAndDisputesService`, and `MarketplaceAwardingEndpoints` (`dotnet build` `0` errors, `27/27` ArchitectureTests, `215/215` UnitTests).
  * **PH04 + PH05 Phase 2 — Frontend (`track/mustafa`):** Wired `ShipperWeb` (Accept Bid + 100% Escrow Confirm, Active Award panel, Reversal/Dispute modals), `PartnerWeb` (Instant Book + My Awards tab with `EstimatedNetPayoutAmount` + Reversal/Dispute actions), and `AdminWeb` (aligned `loadsMarketplaceApi.ts` & `ledgerSagasApi.ts` to live `PH04 + PH05` endpoints); verified `oxlint` + `tsc -b` + `vitest` (`19/19` ShipperWeb, `33/33` AdminWeb) + `vite build` across all 3 portals.
* **Next Immediate Step — PH04 + PH05 Phase 3 — Automated Tests:** Add `Hamoola.UnitTests` for awarding, 100% escrow hold, idempotency, compensation saga, fail-closed private network, and SuperAdmin financial disposition isolation, then verify, commit, and push to `origin/track/mustafa`.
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
