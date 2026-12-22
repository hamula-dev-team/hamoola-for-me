# Hamoola Session Progress & Handoff (`PROGRESS.md`)

**Last Updated:** 2026-12-22
**Historical Archive:** [docs/PROGRESS_ARCHIVE.md](./docs/PROGRESS_ARCHIVE.md)

---

## 1. Active Branches & Runtime Daemons
* `hamoola-for-me` -> **`track/mustafa`** (synced with `origin/track/mustafa` at `dd26023`; Shehab's **`origin/track/shehab`** at `ee3db4b` verified read-only via GitHub MCP).
* `Hamoula-Load-Lifecycle` -> **`docs/ph01-baseline-and-shipper-ui`** (holds SQL-First migrations `01`..`09` under `database-design/sql/`; untracked `01-إنشاء-الحمولة-والمسودات.zip` untouched).
* Always-on dev daemons: `Hamoola.API (:5232)`, `AdminWeb (:5173)`, `ShipperWeb (:5174)`, `PartnerWeb (:5175)` (stop `Hamoola.API` only during `dotnet build` / `dotnet test`, then restart).
* PostgreSQL 18 + PostGIS (`hamoola_db_test`): schemas `administration`, `transport_requests`, `marketplace` (8 tables), `finance` (16 tables). `identity` & `transport_resources` belong to teammate Shehab (not yet deployed).

## 2. Module Status (`M-DoD`)
* **`Administration` (`administration`, Mustafa):** `v1 Core Closed` — Geography/Boundaries/TimeZones, Cargo, Vehicles, Currencies, Governance (`AdminWeb`). Pending later: Append-Only Audit UI & licensed dev seeders (`P5`).
* **`TransportRequests` (`transport_requests`, Mustafa):** `v1 Core Closed (PH01–PH02)` — Drafts, Locations, Items, Attachments, Publishing, `Outbox` (`ShipperWeb`). Minor `v1.1` items in §5.
* **`Marketplace` (`marketplace`, Mustafa):** `PH03 Core + P1 Privacy Closed / PH04 Pending` — Cycles, Snapshots, Holds, Bidding, Revisions, Moderation, 3-portal UI, and fail-closed `INetworkMembershipReader` (`PrivateNetwork` search & bidding protection) complete. Next: 3 deferred E2E specs (pre-merge) and `PH04` `LoadAwards` & `LoadReversalRequests`.
* **`Finance` (`finance`, Mustafa):** `Wallets & Double-Entry Ledger Implemented (WIP on dev) / PH05 Escrow Pending` — `DoubleEntryLedgerService`, `WalletsAndLedgerService`, `FinanceWalletReader`, wallet/admin-ledger endpoints, and `IFinanceEscrowGateway` contract exist; `EscrowOperations` & `Saga/Outbox` start in `PH05`.
* **`Execution` (`execution`, Mustafa):** `Not Started (PH06–PH09)` — Driver/vehicle assignment, milestones, `ePOD`, tracking, disputes, closure/archival.
* **`Identity` & `TransportResources` (Shehab):** `Isolated (Shehab Track)` — Plug-and-play via `Hamoola.BuildingBlocks/Identity/` DI interfaces (§4).

## 3. Active Priority Queue
* **P1 (Backend Done / E2E Pending):** `INetworkMembershipReader` fail-closed + `PrivateNetwork` search & bidding privacy hardening completed on `dev`. Remaining pre-merge: align 3 deferred E2E specs.
* **P2:** Reconcile `PH04–PH05` spec conflicts (`DB-PH03-004`, `DB-PH04-001`, `DB-PH05-001`, current SQL) before any schema/EF work.
* **P3–P4:** Implement `PH04` (`LoadAwards` & `LoadReversalRequests`) and `PH05` (`Finance Escrow` & `Saga/Outbox`) via Atomic 3-Phase Split.
* **P5–P7:** `Administration` Append-Only Audit + licensed dev Seeders -> `PH06` `Execution` backend contracts -> Driver UI (`DriverApp` vs `DriverWeb` decision at `PH06–PH07`).

## 4. Locked Boundaries & Shehab Plug-in Contracts
* **Scope Locks:** `DriverApp` & `ShipperApp` remain frozen; never modify Shehab's modules or schemas directly.
* **Canonical `PH03` Naming:** Keep `CycleStatus`, `CycleVersion`, `BiddingDeadlineUtc`, `ClosedByAdmin`.
* **DI Interfaces (`Hamoola.BuildingBlocks/Identity/`, overridden when `AddIdentityModule` registers first; canonical path agreed for `dev` merge: `Hamoola-Backend/BuildingBlocks/Hamoola.BuildingBlocks/`):**
  * `ICurrentActorContext` (dual-compatible: `IsInAnyRole` + default `IsInRole`, `VerificationStatus`, `TokenPurpose`; JWT in all envs, dev-header fallback strictly in `Development`).
  * `IShipperVerificationGate` (`EnsureCanPublishLoadAsync`) — dev default: `PermissiveVerificationGate`.
  * `IAccountDisplayReader` (`GetAccountSummariesAsync`) — dev default: fallback readers.
  * `IProviderEligibilityGate` (`EnsureCanSubmitBidAsync`) — dev default: `PermissiveProviderEligibilityGate`.
  * `INetworkMembershipReader` (`GetMemberNetworkOwnerIdsAsync`, `IsNetworkMemberAsync`) — default: **fail-closed** `FailClosedNetworkMembershipReader` (`[]` / `false`).
* **Roles (`HamoolaActorRoles`):** `SuperAdmin`, `Admin`, `FinanceAdmin`, `ShipperOwner`, `PartnerDispatcher`, `IndependentDriver`, `FleetDriver`.
* **Canonical `account_type` (Shehab `JwtAccessTokenIssuer` / `IdentityEnumCodec`):** `SHIPPER_INDIVIDUAL`, `SHIPPER_BUSINESS`, `TRANSPORT_PARTNER`, `DRIVER_INDEPENDENT`, `DRIVER_FLEET` (aligned in `GovernancePolicyEnforcement.cs`, `ShipperWeb`, and `PartnerWeb`).
* **Claims / Dev Headers:** `sub` (`X-Dev-Actor-Id`), `account_id`/`portal_account_id` (`X-Dev-Account-Id`), `account_type` (`X-Dev-Account-Type`), `role` (`X-Dev-Actor-Role`), `verification_status` (`X-Dev-Verification-Status`), `token_purpose` (`X-Dev-Token-Purpose`).
* **Shehab Web Auth Strategy (for `dev` merge):** In-memory `Authorization: Bearer <accessToken>` + `HttpOnly; SameSite=Lax` refresh cookies (`hamoola_staff_rt` / `hamoola_identity_rt`, `credentials: 'include'`) via `/api/v1/identity/auth/{login,refresh,logout}` and `/api/v1/staff/auth/{login,refresh,logout}`.
* **Migrations Note:** Mustafa's 9 SQL-First scripts (`01`..`09`) live in `Hamoula-Load-Lifecycle/database-design/sql/`; Shehab uses EF Core `Migrations/` inside `Modules/Identity/`. Plan to unify bootstrap migrations inside `hamoola-for-me` at `dev` Integration Checkpoint 1.

## 5. Active Deferred Backlog
* **Pre-Merge L4 E2E Alignment:** `ShipperWeb/e2e/shipper-drafts.spec.ts:208` (`"دبوس دقيق"`), `AdminWeb/e2e/admin-stage1-2.spec.ts:78`, `AdminWeb/e2e/keyboard-shortcuts.spec.ts:96`. Optional `PartnerWeb` test tooling (`vitest`/`@testing-library/react`/`@playwright/test`) via `07-dependency-and-installation-gate.md`.
* **`PH01–PH02` v1.1:** `load_handling_requirements` EF+UI in `VehicleHandlingStep.tsx`, `DeclaredCargoValue` / `DeclaredCargoCurrencyCode` UI inputs, `ShipperReferenceNumber` for `Individual` in `CargoWeightStep.tsx`, `PH02-F01` `publication-readiness` endpoint + `biddingDeadlineUtc` picker, `PH02-F04` (`Compliance_CR`) once Shehab integrates, and `Publish -> Outbox -> CustomLocationSuggestions` integration test.
