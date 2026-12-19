# Hamoola Session Progress & Handoff (`PROGRESS.md`)

**Last Updated:** 2026-12-19  
**Repositories & Active Branches:**
- `d:\HamoolaProject\hamoola-for-me` -> **`dev`** (includes the AdminWeb geography workspace and country-boundary review flow)
- `d:\HamoolaProject\Hamoula-Load-Lifecycle` -> **`docs/ph01-baseline-and-shipper-ui`** (commit `3624b3c`; untracked `01-إنشاء-الحمولة-والمسودات.zip` untouched)

---

## 1. Current Baseline (`PH01–PH03` Complete Across All 3 Web Portals)
- **`PH01–PH02` (Drafts, Locations, Items, Attachments & Publishing):** Complete across PostgreSQL, `Hamoola-Backend`, and `ShipperWeb` (`LoadStatusHistory` audit, `Audience`/`DistributionPhase`/`BiddingDeadlineUtc` search filtering, `Published`+`Suspended` visibility, explicit dev-header auth).
- **`PH03` (Marketplace Competition, Holds, Bidding & Monitoring):**
  - **`Hamoola-Backend` & `AdminWeb` (`/operations/loads-marketplace`) & `ShipperWeb` (`/loads/active/:loadId`):** multi-hold moderation (`Operational`/`Financial`), `Bid` & append-only `BidRevisionHistory` (`IProviderEligibilityGate`, `Anti-Sniping`, `Disqualify`), `Attachment Quarantine` (`403`), owner-masked `marketplace-overview`, manual `close-bidding`, and hold-gated `republish`.
  - **`PartnerWeb` (`:5175`, PH03 Carrier Track):** Complete across `/marketplace/loads` (regional/city/hub/truck/currency/geo-radius search, KPI cards, `LoadInspectDrawer` reading `SnapshotPayloadJson` with Post-Escrow Privacy Mask, `SubmitBidModal` with idempotency key) and `/marketplace/my-bids` (`MyBidsPage`, `BidCard` with `BidRevisionHistory` timeline, `ReviseBidModal` & `WithdrawBidModal` with `BidVersion` optimistic concurrency). Uses Deep Industrial Teal (`#0F5C6E` / `#14B8A6`) matching `ShipperWeb` (synced in `DESIGN_GUIDELINES.md` & `hamoola-ui-design-system`).
- **Governance Cleanup Complete:** Merged `.agent/rules/10-postgres-efcore-governance.md` into canonical `.agent/rules/10-hybrid-postgresql-efcore-governance.md` (with `00-workspace-boundaries.md §2` reference fix) and removed the superseded duplicate.
- **Database (`PostgreSQL 18 + PostGIS` -> `hamoola_db_test`):** Contains `administration`, `transport_requests`, `marketplace` (8 tables), `finance` (16 tables). `identity` & `transport_resources` belong to teammate Shehab (not yet deployed).
- **Always-On Dev Daemons:** Keep `Hamoola.API (:5232)`, `AdminWeb (:5173)`, `ShipperWeb (:5174)`, and `PartnerWeb (:5175)` live (stop `Hamoola.API` only during `dotnet build` / `dotnet test`, then restart).

---

## 2. Next Stage & Deferred Hygiene
0. **AdminWeb Geography Source Review:** Country selection previews attributed GeoBoundaries geometry as unapproved. Saving a country stages a server-fetched country boundary draft under the registered commercial source, without requiring a pre-existing country coverage rule. `POST /api/v1/admin/catalogs/geography/boundaries/fetch-country-draft` records the provider license and attribution. The draft stays inactive until an administrator approves it in Maps & Boundaries. A missing or restricted source leaves the country saved and reports the review limitation.
1. **Primary Next Stage — `PH04` Awarding & Escrow Hold Foundation (Atomic 3-Phase Split):**
   - Audit `Hamoula-Load-Lifecycle/` specs (`03-LoadAwards-and-Reversals.md`, `04-Finance-Escrow/*`, `DB-PH04-*`) vs `marketplace.load_awards` + `finance.escrow_operations` and present the `PH04` Slice 1 DB/API plan first.
2. **Deferred Pre-Merge L4 Hygiene:**
   - Align 3 pre-existing failing E2E specs unrelated to `PH03`: `ShipperWeb/e2e/shipper-drafts.spec.ts:208` (`"دبوس دقيق"`), `AdminWeb/e2e/admin-stage1-2.spec.ts:78`, and `AdminWeb/e2e/keyboard-shortcuts.spec.ts:96`.
   - Optionally add `vitest` / `@testing-library/react` / `@playwright/test` to `PartnerWeb` (via `07-dependency-and-installation-gate.md`) when adding automated `ShipperWeb <-> PartnerWeb <-> AdminWeb` E2E coverage.

---

## 3. Locked Boundaries & Shehab Identity Contract (`Plug-and-Play`)
- **Scope Locks:** `DriverApp` & `ShipperApp` remain **frozen**; `LoadAwards`/`Escrow` stay isolated to `PH04+`.
- **Canonical `PH03` Naming:** Keep `CycleStatus`, `CycleVersion`, `BiddingDeadlineUtc`, `ClosedByAdmin` as implemented in `Hamoola-Backend` & PostgreSQL.
- **Interfaces to Override in DI (`Hamoola.BuildingBlocks/Identity/`):**
  - `ICurrentActorContext` (replaces dev-header fallback in `HttpCurrentActorContext`).
  - `IShipperVerificationGate` (`EnsureCanPublishLoadAsync`) — dev default: `PermissiveVerificationGate`.
  - `IAccountDisplayReader` (`GetAccountSummariesAsync`: `DisplayName`, `RoleLabel`, `IsCrValid`) — dev default: `FallbackAccountDisplayReader`.
  - `IProviderEligibilityGate` (`EnsureCanSubmitBidAsync`: provider eligibility, `ProposedVehicleId`, `PrivateNetwork`) — dev default: `PermissiveProviderEligibilityGate`.
- **Roles (`HamoolaActorRoles`):** `SuperAdmin`, `Admin`, `FinanceAdmin`, `ShipperOwner`, `PartnerDispatcher`, `IndependentDriver`, `FleetDriver` (`Operational` holds: `Admin`/`SuperAdmin`; `Financial` holds: `FinanceAdmin`/`SuperAdmin`; cycle close: all 3 admin roles).
- **Claims / Dev Headers:** `ActorUserId` -> `sub` (`X-Dev-Actor-Id`), `AccountId` -> `account_id` (`X-Dev-Account-Id`), `AccountType` -> `account_type` (`X-Dev-Account-Type`), `ActorRole` -> `role` (`X-Dev-Actor-Role`; no implicit role fallback).

---

## 4. Deferred `PH01–PH02` Backlog
- `transport_requests.load_handling_requirements`: Add EF Core entity/config, `UpsertLoadDraftRequest` support, and multi-select UI in `ShipperWeb` `VehicleHandlingStep.tsx`.
- `DeclaredCargoValue` & `DeclaredCargoCurrencyCode`: Add input fields in `ShipperWeb` (`Load.cs` & backend DTOs already support them).
- `ShipperReferenceNumber` for `Individual` shippers: Enable in `CargoWeightStep.tsx` per `PH01-F05` (currently gated on `isCommercial`).
- `PH02-F01` standalone endpoint (`GET /api/v1/transport-requests/loads/{loadId}/publication-readiness`) and `biddingDeadlineUtc` picker in `SchedulePricingStep.tsx`.
- `PH02-F04` (`Compliance_CR` suspension/resumption) & live `IShipperVerificationGate` once Shehab's `Identity`/`CommercialProfile` module lands.
- End-to-end integration test covering `Publish -> Outbox -> Administration CustomLocationSuggestions -> AdminWeb`.
