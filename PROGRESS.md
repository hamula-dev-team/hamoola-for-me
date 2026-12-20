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
  - **`PartnerWeb` (`:5175`, PH03 Carrier Track):** `/marketplace/loads` supports regional/city/district/hub/truck/currency/proximity search and KPI cards; `/marketplace/loads/:publishingCycleId` is a dedicated, reloadable full-specification page backed by a role-checked safe marketplace projection; applied filters remain in the URL for browser back and direct-return navigation. `/marketplace/my-bids` includes `BidCard` with revision history and optimistic-concurrency revise/withdraw actions. Bidding uses an idempotency key. Uses Deep Industrial Teal (`#0F5C6E` / `#14B8A6`) matching `ShipperWeb` (synced in `DESIGN_GUIDELINES.md` & `hamoola-ui-design-system`).
  - **Marketplace search refinement (this increment):** Added optional origin/destination district filters (shown after choosing a city), plus the current account's latest bid status and the cycle bidding deadline in search results. Bid status is queried only for the authenticated `ICurrentActorContext.AccountId`, in one bounded query for the current result page. No pickup-date filter was added because the project has no approved location-to-time-zone source or persisted time-zone contract yet.
- **Governance Cleanup Complete:** Merged `.agent/rules/10-postgres-efcore-governance.md` into canonical `.agent/rules/10-hybrid-postgresql-efcore-governance.md` (with `00-workspace-boundaries.md §2` reference fix) and removed the superseded duplicate.
- **Database (`PostgreSQL 18 + PostGIS` -> `hamoola_db_test`):** Contains `administration`, `transport_requests`, `marketplace` (8 tables), `finance` (16 tables). `identity` & `transport_resources` belong to teammate Shehab (not yet deployed).
- **Always-On Dev Daemons:** Keep `Hamoola.API (:5232)`, `AdminWeb (:5173)`, `ShipperWeb (:5174)`, and `PartnerWeb (:5175)` live (stop `Hamoola.API` only during `dotnet build` / `dotnet test`, then restart).

---

## 2. Next Stage & Deferred Hygiene
0. **AdminWeb Geography Source Review:** Country selection previews attributed GeoBoundaries geometry as unapproved. Saving a country stages a server-fetched country boundary draft under the registered commercial source, without requiring a pre-existing country coverage rule. `POST /api/v1/admin/catalogs/geography/boundaries/fetch-country-draft` records the provider license and attribution. The draft stays inactive until an administrator approves it in Maps & Boundaries. A missing or restricted source leaves the country saved and reports the review limitation.
1. **Primary Next Stage — `PH04` Awarding & Escrow Hold Foundation (Atomic 3-Phase Split):**
   - Before PH04 implementation, reconcile `DB-PH03-004`, `DB-PH04-001`, `DB-PH05-001`, the award/reversal narrative, and the current SQL. They disagree on whether selection creates a final award before escrow funding, and on how a temporary funding reservation is represented. Keep schema/EF changes behind the PH09 review gate.
   - Accepted search semantics for a later approved implementation: a selected pickup date matches when the load's pickup window overlaps that local calendar day at origin. Resolve the day using the origin zone; interpret delivery time using the destination zone. Reject nonexistent DST local times and require an explicit first/second occurrence when a local time is ambiguous.
   - Time-zone recommendation for that implementation: persist a canonical IANA zone ID resolved from an approved pickup site/hub (with a governed city fallback); use IANA time-zone rules for local-day overlap and DST validation. Do not derive this from a fixed UTC offset or resolve private coordinates through a live third-party geocoder. The repo currently has no approved location-to-zone mapping, so pickup-date search and local-time persistence remain deferred pending PH09 and a documented mapping/source decision. The open-source `timezone-boundary-builder` dataset needs license review before adoption.
   - Once those gates are cleared, audit `Hamoula-Load-Lifecycle/` specs (`03-LoadAwards-and-Reversals.md`, `04-Finance-Escrow/*`, `DB-PH04-*`) vs `marketplace.load_awards` + `finance.escrow_operations` and present the `PH04` Slice 1 DB/API plan first.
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
