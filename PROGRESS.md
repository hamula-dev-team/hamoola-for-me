# Hamoola Session Progress & Handoff (`PROGRESS.md`)

**Last Updated:** 2026-12-19  
**Repositories & Active Branches:**
- `d:\HamoolaProject\hamoola-for-me` -> **`dev`** (latest verified baseline commit: `1a7e501`; pending `.agent/` governance updates ready to commit)
- `d:\HamoolaProject\Hamoula-Load-Lifecycle` -> **`docs/ph01-baseline-and-shipper-ui`** (latest commit: `3624b3c`; untracked leftover `01-إنشاء-الحمولة-والمسودات.zip` left untouched)

---

## 1. Completed & Verified (`PH01–PH02` + Environment Optimization)
- **Step 1 & 2 (Governance, SystemSettings & Web Hygiene):** Committed cleanly on `dev`.
- **Step 3A (`PH01-F03`: `LoadItems` + `PackagingUnits`):** Backend entities/processor/endpoints + `MarketplacePublishingCoordinator` snapshot + `ShipperWeb` `LoadItemsEditor` + self-healing IndexedDB catalog cache.
- **Step 3B (`PH01-F06`: `LoadAttachments` + `IsPhotoRequired`):** Local vault (`App_Data/`), magic-byte validation, SHA-256 deduplication, pre-escrow `403` doc masking, `Upload/Patch/Delete` concurrency token sync (`LoadRowVersion` / `LoadDraftVersion`), and draft delete storage cleanup.
- **Stage 1–2 Browser Audit & `Rule 09/11/12/13` Fixes:**
  - Edit mode preserved seamlessly when auto-saving `/loads/new` during attachment upload.
  - Publish success toast routed cleanly to `ActiveLoadsPage`, plus corrected active table column headers (`activeLoadNumber` / `status`).
  - Fixed `Rule 09` `scrollIntoView` + focus without `onFocusCapture` prematurely dismissing validation alerts.
  - Cleaned Arabic UI `Rule 11` leaks in `AdminWeb` (`| SuperAdmin`, `(Outbound)`, raw table codes) and fixed pre-existing `AdminWeb` `tsc -b` bugs (`currenciesApi.ts` `requestApiJson`, `BoundaryCompareMap.tsx`, tests).
  - Verified all gates (`Hamoola-Backend` 6/6 Arch + 61/61 Unit, `AdminWeb` 13/13 Vitest + 3/3 Playwright, `ShipperWeb` 9/9 Vitest + `shipper-ph01-ph02.spec.ts`).
- **PH01–PH02 Critical Gap Closure (Batch 1):**
  - Cleaned 7 orphan rows in `marketplace.load_publishing_cycles` / `load_publishing_snapshots` inside `hamoola_db_test`.
  - Added `LoadStatusHistory` (`transport_requests.load_status_history`) entity, EF Core configuration, and atomic transition logging on `CreateDraft` and `PublishLoad`.
  - Enforced `Audience` (`AllProviders` / `IndependentDriversOnly` / `TransportPartnersOnly`), `FleetDriver` (`403`), `CurrentDistributionPhase` / `NetworkPhaseDeadlineUtc`, and `BiddingDeadlineUtc` filtering in `MarketplaceSearchService` & `PostGisMarketplaceSearchQuery`.
  - Updated `LoadDraftsService.ListAsync` (comma-separated status filter) and `ShipperWeb` `ActiveLoadsPage.tsx` to display `Suspended` loads alongside `Published` loads with a distinct warning badge.
  - Hardened `HttpCurrentActorContext.cs` (removed implicit `SuperAdmin` default when `X-Dev-Actor-Role` header is missing; requires explicit dev headers in `Development`), updated `SwaggerHeaderParametersOperationFilter.cs`, and aligned `AdminWeb/src/shared/api/httpClient.ts` fallback to least-privilege `Admin`.
- **`PH03` Slice 1 — Admin Operations & Multi-Hold Moderation (Batch 2):**
  - Added `ITransportLoadOperationsGateway` (`Hamoola.BuildingBlocks`), `ICatalogDisplayReader` (`Administration`), and pluggable `IAccountDisplayReader` (`TryAddScoped` fallback `FallbackAccountDisplayReader` in `Marketplace`).
  - Added `LoadHold` (`marketplace.load_holds`) entity/config and updated `LoadPublishingCycle` with `CycleVersion`-guarded `Suspend`, `Resume`, and `CloseByAdmin` transitions + atomic `LoadStatusHistory` recording.
  - Implemented `/api/v1/admin/operations/loads-marketplace/*` endpoints (`GET /loads`, `GET /loads/{loadId}`, `POST /loads/{loadId}/holds`, `POST /loads/{loadId}/holds/{holdId}/lift`, `POST /loads/{loadId}/cycles/{publishingCycleId}/close`) with strict `Operational` (`Admin`/`SuperAdmin`) vs `Financial` (`FinanceAdmin`/`SuperAdmin`) role gating and multi-hold `Suspended` retention.
- **`PH03` Slice 2 — `Bid`, `BidRevisionHistory` & Admin Disqualification (Batch 3):**
  - Added `IProviderEligibilityGate` (`Hamoola.BuildingBlocks`, dev `TryAddScoped` `PermissiveProviderEligibilityGate`) and extended `GovernanceSystemSettingsDto` with the 6 bidding/anti-sniping parameters.
  - Added `Bid` (`marketplace.bids`) & `BidRevisionHistory` (`marketplace.bid_revision_history` `Append-Only`) entities/configs respecting vehicle rules (`IndependentDriver` requires `ProposedVehicleId`, `TransportPartner` forbids it), `uq_bids_active_pending_per_bidder`, and `BidVersion` optimistic concurrency.
  - Implemented `BiddingService` + carrier endpoints (`POST /api/v1/marketplace/cycles/{publishingCycleId}/bids`, `PATCH /api/v1/marketplace/bids/{bidId}`, `POST /api/v1/marketplace/bids/{bidId}/withdraw`, `GET /api/v1/marketplace/my-bids`) with `FleetDriver` `403` block, `Lazy Expiration`, and `Anti-Sniping`.
  - Wired `POST /api/v1/admin/operations/loads-marketplace/loads/{loadId}/bids/{bidId}/disqualify` and `Bids` + `Revisions` projections (`FinanceAdmin` revisions masked) matching `AdminWeb` `loadsMarketplace.types.ts`.
- **`PH03` Backend Completion — Quarantine, Masked Overview, Close Bidding & Republish (Batch 4):**
  - Added `QuarantineAttachmentAsync` on `ITransportLoadOperationsGateway` + `LoadAttachment.Quarantine` and wired `POST /api/v1/admin/operations/loads-marketplace/loads/{loadId}/attachments/{attachmentId}/quarantine` (blocks non-admin attachment download with `403` in `LoadAttachmentsService`).
  - Wired read-only `GET /api/v1/admin/operations/loads-marketplace/reversals` and `GET /api/v1/admin/operations/loads-marketplace/disputes` returning empty lists (preventing `404` while keeping `PH04`/`PH05` out of scope).
  - Added `IMarketplaceCycleManagementGateway` (`Hamoola.BuildingBlocks`) + `MarketplaceCycleManagementGateway` and implemented Shipper endpoints on `/api/v1/transport-requests/loads/{loadId}`: `GET /marketplace-overview` (owner-verified, strictly masks `BidRevisionHistory` leaving only `IsEdited` and `LastRevisedAtUtc`), `POST /close-bidding` (`BiddingClosed` with `CycleVersion` `409` guard + pending bid expiration + `BIDDING_CLOSED_BY_OWNER`), and `POST /republish` (explicitly allowed only from `BiddingExpired`/`BiddingClosed`/`ClosedByAdmin`, blocked on active `LoadHold`, and appends `LOAD_REPUBLISHED` to `transport_requests.load_status_history`).
  - Added bilingual (`EN`/`AR`) resource keys across `MarketplaceResource` and `TransportRequestsResource`, plus L2 PostgreSQL rollback integration test (`CycleLifecycleAndQuarantineTests`).
- **`PH03` `ShipperWeb` Monitoring, Cycle Actions & Full Closure (Batch 5):**
  - Updated [loads.types.ts](file:///D:/HamoolaProject/hamoola-for-me/ShipperWeb/src/features/loads/types/loads.types.ts) and [shipperLoadsApi.ts](file:///D:/HamoolaProject/hamoola-for-me/ShipperWeb/src/features/loads/api/shipperLoadsApi.ts) (`getMarketplaceOverview`, `closeBidding`, `republish` + `AbortSignal` support).
  - Created [ActiveLoadMarketplacePage.tsx](file:///D:/HamoolaProject/hamoola-for-me/ShipperWeb/src/features/loads/pages/ActiveLoadMarketplacePage.tsx) (`/loads/active/:loadId`), wired in [router.tsx](file:///D:/HamoolaProject/hamoola-for-me/ShipperWeb/src/app/router.tsx), [index.ts](file:///D:/HamoolaProject/hamoola-for-me/ShipperWeb/src/features/loads/index.ts), and [ActiveLoadsPage.tsx](file:///D:/HamoolaProject/hamoola-for-me/ShipperWeb/src/features/loads/pages/ActiveLoadsPage.tsx) with bilingual (`ar`/`en`) `loads.json` catalogs: displays `LoadHold` suspension banner, masked carrier bids (`isEdited` + `lastRevisedAtUtc` only, zero `revisions`), manual `close-bidding` (`CycleVersion`), and `republish` (disabled while any active hold exists).
  - Added `ShipperWeb` unit tests ([shipperLoads.test.ts](file:///D:/HamoolaProject/hamoola-for-me/ShipperWeb/src/features/loads/__tests__/shipperLoads.test.ts)) and live E2E integration test ([shipper-ph03-marketplace.spec.ts](file:///D:/HamoolaProject/hamoola-for-me/ShipperWeb/e2e/shipper-ph03-marketplace.spec.ts)) covering `AdminWeb` `/operations/loads-marketplace` + `ShipperWeb` `/loads/active/:loadId` against live `:5232`, `:5173`, `:5174` with zero `404`/Console errors.
  - **Status:** **`PH01–PH03` Implementation Closed** (verified L1/L2/L3 + `shipper-ph03-marketplace.spec.ts` L4; 3 pre-existing unrelated E2E specs flagged separately in handoff).
- **Workspace Customizations & Rules Cleanup:**
  - Removed duplicate `engineering-partner` copies/backups, moved project agents to `hamoola-for-me/.agent/agents/`, archived frozen Mobile customizations (`DriverApp`/`ShipperApp` remain **frozen**), emptied `mcp_config.json` (with `stitch` backup saved), updated compact global `AGENTS.md`, and enforced the **4-Tier Change-Based Testing Pyramid**.

---

## 2. Live Runtime & Environment State
- **Database (`PostgreSQL 18 + PostGIS` -> `hamoola_db_test`):** Contains all schemas (`administration`, `transport_requests`, `marketplace` [8 tables], `finance` [16 tables]); `identity` & `transport_resources` schemas do not exist yet (teammate Shehab's track).
- **Always-On Dev Daemons:** Maintain `Hamoola.API (:5232)`, `AdminWeb (:5173)`, and `ShipperWeb (:5174)` live throughout sessions (stop `Hamoola.API` only during `dotnet build` / `dotnet test`, restart immediately).

---

## 3. Approved Next Stage: `PH03` — Marketplace Competition & Moderation
**Plan Reference:** [ph03_implementation_plan.md](file:///C:/Users/Mostafa%20Tonin/.gemini/antigravity/brain/e6443f47-fbb3-419a-b5fa-8f105f57a51f/ph03_implementation_plan.md) *(Approved)*

### Locked Architectural Decisions for `PH03`
1. **Isolated Scope:** Execute `PH03` (`AdminWeb /operations/loads-marketplace` + `Marketplace` `Bids`/`BidRevisionHistory`/`LoadHolds` + cycle close/expire/republish + `ShipperWeb` published load & bids monitoring). **Defer** `LoadAwards` (`BidAcceptance` / `InstantBook`) + `Finance Escrow` to `PH04/PH05` because `marketplace.load_awards` requires `escrow_operation_id NOT NULL`. Keep `PartnerWeb` for after `PH03` closes.
2. **Canonical Field Naming:** Keep implemented PostgreSQL / `LoadPublishingCycle.cs` / `AdminWeb` names (`CycleStatus`, `CycleVersion`, `BiddingDeadlineUtc`, `ClosedByAdmin`) rather than theoretical renames in `DB-PH03-004`.
3. **Cross-Team Alignment Before Bidding (`Mustafa <-> Shehab`):** Use pluggable `IProviderEligibilityGate` in `BuildingBlocks/Identity/` (default dev implementation until Shehab's `Identity`/`TransportResources` module confirms `proposed_vehicle_id` / KYC / CR contracts).

### Immediate Ordered Next Steps (New Session)
1. **`PH04` — Awarding & Escrow Hold Foundation (Atomic 3-Phase Split):** Review `PH04` (`marketplace.load_awards`, `finance.escrow_operations`) contracts against `Hamoula-Load-Lifecycle/` specs and `Hamoola-Backend` before any DB/API implementation.
2. **Optional Pre-Existing E2E Spec Alignment (`Out of PH03 Scope`):** Update pre-existing `ShipperWeb/e2e/shipper-drafts.spec.ts:208` (`"دبوس دقيق"`) and `AdminWeb/e2e/admin-stage1-2.spec.ts` / `keyboard-shortcuts.spec.ts` QuickJump selectors if full legacy E2E suite green is desired before `PH04`.

### Identity Integration Contract for Shehab (`Plug-and-Play`)
- **Interfaces to Override in DI (`Hamoola.BuildingBlocks/Identity/`):**
  - `ICurrentActorContext` (implemented by JWT/Claims context replacing dev-header fallback in `HttpCurrentActorContext`).
  - `IShipperVerificationGate` (`EnsureCanPublishLoadAsync`) — currently defaulted via `TryAddScoped<IShipperVerificationGate, PermissiveVerificationGate>()`.
  - `IAccountDisplayReader` (`GetAccountSummariesAsync` returning `DisplayName`, `RoleLabel`, `IsCrValid`) — currently defaulted via `TryAddScoped<IAccountDisplayReader, FallbackAccountDisplayReader>()`.
  - `IProviderEligibilityGate` (`EnsureCanSubmitBidAsync` verifying provider eligibility, `ProposedVehicleId`, and `PrivateNetwork` membership) — currently defaulted via `TryAddScoped<IProviderEligibilityGate, PermissiveProviderEligibilityGate>()`.
- **Expected Roles (`HamoolaActorRoles`):** `SuperAdmin`, `Admin`, `FinanceAdmin`, `ShipperOwner`, `PartnerDispatcher`, `IndependentDriver`, `FleetDriver` (`Operational` holds require `Admin`/`SuperAdmin`; `Financial` holds require `FinanceAdmin`/`SuperAdmin`; cycle close accepts `SuperAdmin`/`Admin`/`FinanceAdmin`).
- **Claims / Dev Headers Mapping:**
  - `ActorUserId` -> `ClaimTypes.NameIdentifier` / `sub` (Dev: `X-Dev-Actor-Id`)
  - `AccountId` -> `account_id` (Dev: `X-Dev-Account-Id`)
  - `AccountType` -> `account_type` (`Individual` | `Commercial`; Dev: `X-Dev-Account-Type`)
  - `ActorRole` -> `ClaimTypes.Role` / `role` (Dev: `X-Dev-Actor-Role`; no implicit role fallback when omitted).

### Deferred `PH01–PH02` Backlog (Tracked Explicitly)
- `transport_requests.load_handling_requirements`: Add EF Core entity/config, `UpsertLoadDraftRequest` support, and multi-select UI in `ShipperWeb` `VehicleHandlingStep.tsx`.
- `DeclaredCargoValue` & `DeclaredCargoCurrencyCode`: Add input fields in `ShipperWeb` (`Load.cs` & backend DTOs already support them).
- `ShipperReferenceNumber` for `Individual` shippers: Enable in `CargoWeightStep.tsx` per `PH01-F05` (currently gated on `isCommercial`).
- `PH02-F01` standalone endpoint (`GET /api/v1/transport-requests/loads/{loadId}/publication-readiness`) and `biddingDeadlineUtc` picker in `SchedulePricingStep.tsx`.
- `PH02-F04` (`Compliance_CR` suspension/resumption) & real `IShipperVerificationGate` once teammate Shehab's `Identity`/`CommercialProfile` track lands.
- End-to-end integration test covering `Publish -> Outbox -> Administration CustomLocationSuggestions -> AdminWeb`.
