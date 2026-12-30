# Hamoola Session Progress & Handoff (`PROGRESS.md`)

**Last Updated:** 2026-12-30
**Historical Archive:** [docs/PROGRESS_ARCHIVE.md](./docs/PROGRESS_ARCHIVE.md)
**Integration Blueprint:** [docs/INTEGRATION_MERGE_BLUEPRINT.md](./docs/INTEGRATION_MERGE_BLUEPRINT.md)
**Upstream Decision Register:** `Hamoula-Load-Lifecycle/01-كتاب-دورة-حياة-الحمولة/سجل-القرارات-الوظيفية-والمعمارية.md` (`docs/marketplace-architecture-alignment`)
**Product Terminology Glossary:** `Hamoula-Load-Lifecycle/03-تحليل-المنصة/قاموس-المصطلحات-الوظيفية-وتجربة-المستخدم.md`

---

## 1. Active Branches, Verified SHAs & Runtime Daemons
* `hamoola-for-me`:
  * Active branch: **`track/mustafa`** — **Wave 2A (Loads, Bids & Awards End-to-End Hardening) COMPLETE & VERIFIED (`L1–L4`)**:
    * **Backend (`Marketplace` + `TransportRequests`):** Enriched `LoadAwardDto` (`ListMyAwardsAsync` & `GetActiveAwardByLoadAsync`) with load identity (`PublicLoadNumber`), bilingual route (`OriginDisplay{Ar,En}`, `DestinationDisplay{Ar,En}`), cargo/weight/pickup metadata, winning carrier & owner display names, live active reversal metadata (`ActiveReversalRequestId/Status/RequestedByRole/ReasonDetails/Version/ResponseDeadlineUtc`), and live active dispute metadata (`ActiveDisputeId/Code/Status`); added `batchId` filter to `GET /api/v1/transport-requests/loads`; added `Wave2AAwardEnrichmentTests.cs` (`16/16` unit tests + `27/27` architecture tests PASS).
    * **`PartnerWeb` (`P0-1`, `P0-4`, `P1-1`, `P1-2`, `P2` + `Vitest`):** Added `Single-Flight Bootstrap Refresh` deduplication in `identityAuthApi.ts` (eliminates React 19 StrictMode `F5` logout race — verified 1 `POST /refresh [200]`); built `AwardExecutionModal.tsx` (`CenteredModal` revealing operational stops/contacts, unlocked supporting docs via Lightbox, active disputes, and bidirectional shipper reversal Approve/Reject); upgraded `MyBidsPage.tsx` (`?tab=awards` + rich award cards); added 5-min session-cached `fetchPartnerCatalogBundle` (0 repeat/aborted syncs on route navigation); fixed `Pickup #1` -> `تحميل`, Compare modal `ميزانية استرشادية`, formatted Review Bid amount, `ReviseBidModal` live commission preview, `PALLET`/`BUNDLE` localization, `متابعة عرضك`, Dashboard link to `/marketplace/my-bids?tab=awards`; installed approved `vitest` baseline (`3/3` PASS).
    * **`ShipperWeb` (`P0-2`, `P0-3`, `P1-2`, `P2`):** Upgraded `ActiveLoadsPage.tsx` to full non-draft lifecycle (`Published,Suspended,EscrowFunded,InTransit,Disputed,Completed,Cancelled`) with `?status=` filter chips, search, pagination, batch pills, and formatted prices; fixed `DashboardPage.tsx` status badges, `طن` unit, and clickable `متنازع عليها` KPI; upgraded `ActiveLoadMarketplacePage.tsx` (localized statuses, winning carrier name, carrier reversal Approve/Reject UI, hidden empty bids box after InstantBook, released supporting docs badge, zero `404` `/award` calls on non-awarded loads); added 5-min session cache in `publicCatalogsApi.ts`; added truck max payload warning & batch PreHold total in `BulkLoadCreationPage.tsx` and batch filter dropdown in `DraftsListPage.tsx` (`30/30` vitest PASS).
    * **`AdminWeb` (`P1-3`, `P2`):** Scoped `Verification` SSE stream cleanly to `/verification-queue` + visible tab (eliminating multi-tab HTTP/1.1 deadlock without editing Shehab's backend); reset search on tab switch + added Reversals & Disputes CSV exports; clarified Dashboard label `دورات نشر سارية`; fixed `LTR`/`RTL` arrows, price cell duplicate `مزايدة مفتوحة`, CLDR Arabic plurals (`صورة واحدة`), `ReversalDetailPage` `max={escrowTotalAmount}` & `FullRefundToOwner` input lock, and disabled quarantine on `LegalHold` attachments (`67/67` vitest PASS).
  * **Wave 1 Vertical Slice (`2152faf`):**
    * **P0-2 Financial & Reliability Closure:** Full double-entry `PublishPreHold` (`CreatePublishPreHoldAsync` / `ReleasePublishPreHoldAsync` / `PromotePreHoldToActiveAward`), transactional `Marketplace Outbox` (`marketplace.outbox_messages` + `MarketplaceOutboxDispatcher` background worker with exponential backoff & dead-letter), per-load `DisputeLocked` (`finance.escrow_operations.is_dispute_locked`, never freezing whole wallet), and `LegalHold` on `transport_requests.load_attachments` (blocks deletion while disputed).
    * **PH01 Bulk Load Creation (`1..30` independent drafts):** `transport_requests.load_creation_batches` (`IdempotencyKey` + SHA-256 `PayloadHash` -> `409` on mismatch), `creation_batch_id` + `batch_sequence_number`, configurable `max_bulk_loads_per_batch` (default `30`), atomic `All-or-Nothing` creation + physical attachment copying + orphan cleanup, `ShipperWeb` 4-step `/loads/bulk-create` wizard, and `AdminWeb` batch filter (hidden from `PartnerWeb`).
    * **Live Operational Dashboards across all 3 Portals:** `AdminWeb` `DashboardOperationsCommandStrip` (alongside Shehab's `DashboardIdentityCommandHub`), `ShipperWeb` live Operational Command Hub (`GET /api/v1/transport-requests/loads/dashboard-summary`), and `PartnerWeb` live Marketplace & Bids Pulse (`GET /api/v1/marketplace/partner-dashboard-summary`).
    * **P0-1C Remaining Parity:** `AdminWeb` 3-state `MaxPendingBidsMode` (`InheritDefault` / `CustomLimit` / `Unlimited`) + `maxPendingBidsPerTransportPartner` (`50`) + `maxBulkLoadsPerBatch` (`30`); `PartnerWeb` `Pre-Hold Funded` trust badges, approximate straight-line distance wording, and transparent off-map private-location chip.
    * **Admin Catalogs & Authentic Yemen Demo Assets:** Migration `18` (`outbox`, `legal_hold`, `bulk_batches`, `max_bulk_loads_per_batch`), Migration `19` (WCO HS-2022 `71` item types including `CHEMICALS`, UNECE Rec-21 `14` units, `14` doc types incl. `eCMR`/`ePOD`/`SDS`, `18` verified Yemeni hubs, `6` port/border gate access points), Finance EF migration `AddEscrowDisputeLock`, locally generated Hamoola Yemen logistics PDFs (`dev-generate-hamoola-logistics-pdfs.ps1`) + Wikimedia CC0 photos, and idempotent Wave 1 demo seeder (`dev-seed-wave1-rich-scenarios.sql`: `HML-BATCH-001..004`, `HML-PREHOLD-001` YER 280,000, `HML-DEMO-024` `LegalHold`).
  * **Next Exact Step (`Wave 2B`):** Implement **`PH06–PH09` Execution, `ePOD` + `OTP`, Single-Payout Escrow Release & `PostClosureClaim`** (`25-migrate-execution-ph06-ph09.sql`, `IFleetResourceReader` BuildingBlocks bridge + `DefaultFleetResourceReader`, `Hamoola.Modules.Execution`, and PartnerWeb/ShipperWeb/AdminWeb execution flows), followed by **`Wave 2C` (`InApp Notifications`, `26-migrate-notifications-r1.sql`)**.
  * `origin/dev`: **`af26702f8920d9587f4bc107c21f0ca67d5b3da0`**.
  * `origin/track/shehab`: **`9cff7464`** (read-only verified `2026-12-30` — hardened `Identity`, `Profiles`, `Verification`, `Staff`, `DriverApp` notifications, `AdminWeb` Identity Hub; `transport_resources.*` still absent -> `PH06` full `C-Lite` queued for Wave 3 after Shehab sync).
* `Hamoula-Load-Lifecycle`:
  * Active docs branch: **`docs/marketplace-architecture-alignment`** @ **`caabb569502a12af95b1bed2e942bc36cb2ba950`** (`docs/ph01-baseline-and-shipper-ui @ 0474ff05` preserved untouched).
* Always-on dev daemons: `Hamoola.API (:5232)`, `AdminWeb (:5173)`, `ShipperWeb (:5174)`, `PartnerWeb (:5175)`.
* **Permanent Git Cadence:** Every completed, verified task is committed and pushed cleanly to `origin/track/mustafa` (never touching `main`, Shehab's modules, or frozen mobile apps).

## 2. Separation of Truth: Implemented vs Approved Docs vs Not Implemented
* **Implemented & Pushed (`track/mustafa @ dad7235` + Wave A `P0`):**
  * Phases 1–5 across `Administration`, `TransportRequests`, `Marketplace`, and `Finance`.
  * **`P0-1A` (`94fc744` / docs `caabb56`):** `Automatic Progressive Location Disclosure`, `marketplace.load_public_search_index` (`16-migrate-marketplace-p0-1a-privacy-and-search.sql`).
  * **`P0-1B` + Security Deposit Option C (`T0–T6`) + `Design System v2.1` + Demo Seeder (`dad7235`):**
    * `17-migrate-administration-p0-1b-policies.sql` + 3 EF Core Finance migrations (`AddTreasurySnapshotCurrencyForeignKey`, `AddSecurityDepositReplenishmentWindowAndUncoveredReview`, `AddSecurityDepositUncoveredReviewShortfallCheck`).
    * Fixed `GET /api/v1/admin/finance/wallets/summary` `500` EF Core LINQ error via single SQL `GROUP BY` (`SUM(CASE WHEN ...)`).
    * Added idempotent `Hamoola-Backend/database/dev-seed-marketplace-demo.sql` (`12` policies, `6` balanced double-entry wallets, `16` Yemeni loads `HML-DEMO-001..016`, `2` holds, `8` bids across all statuses, `1` revision row) + `dev-refresh-marketplace-demo-dates.sql` + `-SeedDemoMarketplace` in `bootstrap-db.ps1`.
    * Reverted temporary `.theme-v3-crimson-pilot`; `AdminWeb`/`PartnerWeb`/`ShipperWeb` aligned to `DESIGN_GUIDELINES.md v2.1`.
    * **Wave A `P0` Fix (`e5dae23`):** `PostgresFinanceTransactionRunner.ExecuteAsync<T>` now explicitly rolls back & clears `ChangeTracker` whenever `action(ct)` returns `Result { IsFailure: true }` without throwing (`ExecuteAsync_WhenActionReturnsFailureWithoutThrowing_RollsBackWritesAndClearsTracker`).
    * **Wave B (`P1`) + Rich Demo Extras (`f5ed94b`):**
      * Enriched `GET /api/v1/marketplace/my-bids` (`BidDto`) with catalog-only `publicLoadNumber`, `originDisplay{Ar,En}`, `destinationDisplay{Ar,En}`, `biddingDeadlineUtc`, `cycleStatus`, and `pricingMode` (zero private coordinates).
      * Removed client-supplied `nearLatitude`/`nearLongitude` & raw GPS button from `MarketplaceEndpoints`, `MarketplaceSearchService` (`400 Marketplace.Search.RawCoordinatesDisabled`), and `PartnerWeb/MarketplaceFilterBar.tsx` (strict `radiusCityId` + `radiusKm` only).
      * Added `cargoCategoryId`, `publicLoadNumber`, and `eitherEndCityId` search filters (Backend + `PartnerWeb` + `publicCatalogsApi` cargo sync).
      * Added owner-facing `POST /api/v1/marketplace/cycles/{publishingCycleId}/bids/{bidId}/reject` + `RejectBid` button & `ConfirmDialog` in `ShipperWeb/ActiveLoadMarketplacePage.tsx` (preserving `CONF-02` masking of `BidRevisionHistory` and fixing escrow copy to `أجرة النقل المحجوزة`).
      * Polished `PartnerWeb/BidCard.tsx`: route summary, load link, localized revision fields (no raw `offeredAmount`), RTL arrow fix, `aria-expanded`, and removed `font-mono` from Arabic version label.
      * Added idempotent `dev-seed-marketplace-rich-extras.sql` (`HML-DEMO-017` refrigerated dairy + 2 photos, `HML-DEMO-018` restricted/hazmat disclosure test, `HML-DEMO-019` multi-item InstantBook + ExactPin, plus `HML-DRAFT-001` simple & `HML-DRAFT-002` rich drafts) and `dev-seed-demo-attachments.ps1` (14 magic-byte valid PNG/PDF files in `App_Data/load-attachments`, `INSERT 0 0` on Run 2).
    * **Wave C (Batches 1 & 2):**
      * Fixed `ShipperWeb/SearchableSelect.tsx`: upgraded to `createPortal(document.body)` + `fixed z-[1000]` + viewport-aware upward `flip` + recursive `textContent()` (fixes `117px` bottom clipping & blank `(HS ...)` labels; verified live `L4` `PASS`).
      * Fixed `PartnerWeb/MarketplaceMapView.tsx` + `partnerMapStyleService.ts`: isolated `.maplibregl-map` from Tailwind v4 `@layer utilities` `absolute` collapse (`0px` height bug), added `text-font: ['Noto Sans Bold']` (fixes `404` `Open Sans Regular`), handled `styleimagemissing` (`circle-11`), separated init from `setData`/`fitBounds`, differentiated origin (`primary`) vs destination (`copper`) pins, and added 2.5s `OSM Raster` fallback (`0` warnings/errors in `oxlint`).
      * Bumped `--partner-text-muted` & `--shipper-text-muted` from `#64748B` to `#475569` (`> 7:1` WCAG AA contrast); added CLDR Arabic plurals (`صورة واحدة` / `صورتان` / `محطتان` / `شرطا مناولة`) and unified Western numerals (`-u-nu-latn`); added `role="dialog"` + `aria-modal="true"` on `PartnerShell` mobile drawer.
      * Added server-side pagination & filters (`status`, `search`, `currency`, `page`, `pageSize`) on `GET /api/v1/admin/operations/loads-marketplace/loads` (`ITransportLoadOperationsGateway.ListOperationalLoadsPagedAsync` + `WaveCAdminPaginationTests.cs` + `AdminWeb` API client).
      * Added `POST /api/v1/transport-requests/loads/{loadId}/duplicate` (`DuplicateDraftAsync` wrapped in atomic `ExecuteInTransactionAsync` saving load+locations before items, physical attachment copy + orphan cleanup on failure) + `نسخ` button in `ShipperWeb/DraftsListPage.tsx` (verified live `201` + `200` attachment download + cleanup).
* **Next Planned Waves (from `wave_c_fixes_map_scroll_and_multitruck_plan.md`):**
  * **Wave C Batch 3 (`R1`):** `Bulk Load Creation` / `عدد النقلات` (default `1`, max `30` configurable, `CreationBatchId` + `BatchSequenceNumber`, `All-or-Nothing` + `IdempotencyKey` + `PayloadHash` + physical copy attachments); wire `AdminWeb` UI pagination toolbar controls; verify live `PartnerWeb` map tiles once user logs in; `PartnerWeb` `vitest` setup (`Rule 07` approval required).
  * **Notifications R1 (`InApp` Inbox + Bell + Outbox):** Architecture proposed (`Hamoola.Modules.Notifications`, schema `notifications.*`); awaiting Shehab ownership alignment before creating schema.
* **Open Shehab Sync Items (`origin/track/shehab @ 56517772`):**
  * `LoginHandler.cs:62-84`: return active OTP challenge metadata instead of `Identity.Otp.Resend.CooldownActive` on repeat login without `DeviceId` during 60s cooldown.
  * Separate `RefreshToken` cookie name per portal (`hamoola_shipper_rt` vs `hamoola_partner_rt`) so `:5174` and `:5175` do not overwrite each other on `localhost`.
  * `P0` RBAC separation between `PartnerDispatcher` and company owner on financial balances/actions.
  * `transport_resources.*` read contracts (`I*Reader`) for `PH06` fleet/driver assignment.
* **Not Implemented Yet (`track/mustafa` — NEXT):**
  * **`P0-1C` (next after `P0-1B` approval):** `PartnerWeb` fixes (`onSubmitted` `triggerReload()`, raw GPS chip, `PrivateOnly` section + clear distinction between `unmappedOnCurrentPageCount` and `privateLocationMatchesCount`, map pickup vs dropoff distinction, **remove prohibited district dropdowns**, **clearly label straight-line approximate distance vs road/actual distance**, **distinguish approximate catalog markers vs exact pins**, **clear pre-publish disclosure notice**), `AdminWeb` 3-state `MaxPendingBids` UI + `50` default (`maxPendingBidsMode` + `maxPendingBidsPerTransportPartner`), and approved Arabic Glossary copy.
  * **`PublishPreHold` gateway pipeline (`P0-2B`):** `IFinanceEscrowGateway` lacks `CreatePublishPreHoldAsync` & `ReleasePreHoldAsync`; `RequirePreHoldOnInstantBookPublish` currently blocked.
  * **`AwardingWorkflow` (`P0-2A` — final completion requires `C-Lite` integration with Shehab)** & **`Marketplace` `Outbox`** for `LoadStatus` sync after award (currently single in-memory retry in `AwardingService.cs:396-459`).
  * **Per-load `DisputeLocked` on `EscrowOperation` + `P0` `Append-Only` Audit + `Legal Hold` (`P0-2C`)** (plus minimum operational/admin process to receive post-closure claims & preserve evidence before real money, even if advanced UI stays `P1`).
  * **`Execution` (`PH06–PH09`):** `capacity_commitments` (`C-Lite`), `Assignments`, `BR-152` readiness checks, `BR-154` `FleetDriver` progressive reveal, `ePOD`/`OTP`, single-payout `Escrow Release`, `SettlementPending`/`Closed`/`Archived`, `PostClosureClaim`, Reliability Metrics (`R1`), and `P0` Financial/Operational `Append-Only` Audit + `Legal Hold`.
  * **`Bulk Load Creation` (`PH01`):** `CreationBatchId` / `BatchSequenceNumber`, default cap `30`, `Idempotency` + payload hash, `Physical Copy` attachments + orphan cleanup.
  * **`DriverApp` & `ShipperApp`:** Remain frozen on Mustafa's track (`Pending Integration Alignment with Shehab` for `DriverApp` role separation).

## 3. Revised Release Priorities (`P0`–`P3`) & Gates
* **`Closed Pilot` Gate (`OpenBidding` ONLY if `PublishPreHold` is delayed — `DEC-PROD-003`):**
  * Disable `FixedPriceInstantBook` in **both Backend & UI**.
  * Close `ExactPin` leaks (`ST_DWithin` on public refs only, hide `EstimatedDistanceKm`).
  * Add `ISecurityDepositEligibilityReader` to `AcceptBidAsync` + honor `ReplenishGraceHours` + allow `HasOpenLock` when `Shortfall == 0`.
  * Fix `PartnerWeb` bugs (`onSubmitted`, GPS chip, `pickupDate` `Region-only`, sort tie-breaker, list/map sync).
  * Add `Marketplace` `Outbox` for award status sync + per-load `DisputeLocked` on `EscrowOperation`.
  * Minimum `PH06–PH09`: assignment, `ePOD`/`OTP`, single-payout `Escrow Release`, `SettlementPending`/`Closed`, and **`P0` Append-Only financial/admin audit + `Legal Hold`** (`DEC-PROD-014`).
* **`P0` — Real-Money `Go-Live` Blockers:**
  * Everything in `Closed Pilot` **plus** full `PublishPreHold` (`Create`/`Promote`/`Release`/recovery), `AwardingWorkflow` (`DEC-PROD-009`), and automated `C-Lite` capacity guard (`DEC-PROD-008`, pending Shehab contracts).
* **`P1` — `R1` Complete:**
  * `Bulk Load Creation` (cap `30` configurable, `All-or-Nothing`, `Physical Copy` + orphan cleanup, fast individual publish), `Table View` + `بانتظار التعيين` + `/fleet` + `/outbound-loads` in `PartnerWeb`, `MaxPendingBids` 3-state mode (`50` default for `TransportPartner`), Reliability Metrics (initial `5`-settled-trip sample threshold), `PostClosureClaim` (manual/collateral only — no `AccountReceivable`), and `Archived` read-only.
* **`P2` — Post-Pilot:**
  * `Visual Grouping` in Marketplace, `Multi-Select Publish`, `Double-blind Reveal` ratings, `Corridor Distance Reference`, `CSV` bulk import, bid-existence badge, `Split View 40/60`, `Bounding Box Search`, live fleet map, automated `Retention`/`Anonymization`, advanced audit UI.
* **`P3` — Future Expansion:**
  * `Single Fleet Contract`, `All-or-None Fulfillment`, `Parent Transport Request + Child Loads`, `Weighbridge` reconciliation, specialized multi-vehicle lifts, `H3`/`SquareGrid`, `Valhalla`/`GraphHopper`, `Traccar`.

## 4. Pending Dependencies & Deferred Policies
* **`Pending Integration Alignment with Shehab`:**
  * `Fleet/TransportResources` schemas/contracts (absent in `origin/track/shehab @ 56517772`), active vehicle/driver compatibility & qualifications, `BR-151` independent driver vehicle ownership check, concurrency/events on resource status change, `PartnerDispatcher` claims, `DriverApp` `FleetDriver` vs `IndependentDriver` separation, and final `C-Lite` capacity algorithm (`Interval Continuity`).
* **`Deferred Financial/Legal Policy`:**
  * `AccountReceivable`, negative wallet balance, automatic debit from future earnings, holding future payouts for post-closure claims, and legal `AuditLogs` retention durations.

## 5. Locked Boundaries & Shehab Plug-in Contracts
* **Scope Locks:** `DriverApp` & `ShipperApp` remain frozen on Mustafa's track; never modify Shehab's modules or schemas directly.
* **Canonical Arabic Roles:** `الشاحن العادي`, `الشاحن التجاري` (never «تاجر»), `شريك النقل`, `سائق مستقل`, `سائق أسطول`.
* **Existing DI Interfaces (`Hamoola.BuildingBlocks`):** `ICurrentActorContext`, `IShipperVerificationGate`, `IAccountDisplayReader`, `IProviderEligibilityGate`, `INetworkMembershipReader` (fail-closed), `IFinanceEscrowGateway`, `ISecurityDepositEligibilityReader`.
* **Canonical `account_type`:** `SHIPPER_INDIVIDUAL`, `SHIPPER_BUSINESS`, `TRANSPORT_PARTNER`, `DRIVER_INDEPENDENT`, `DRIVER_FLEET`.
* **Exact Next Step:** Coordinate Shehab sync prompt (`transport_resources.*` read contracts, `PartnerDispatcher` financial RBAC, per-portal cookie isolation, `Notifications` schema ownership), then begin **Wave 2 (`Execution PH06–PH09` + `ePOD`/`OTP` + Single-Payout Escrow Release + `InApp Notifications`)** or **PartnerWeb `vitest` baseline**.
