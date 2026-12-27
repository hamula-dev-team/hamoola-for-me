# Hamoola Session Progress & Handoff (`PROGRESS.md`)

**Last Updated:** 2026-12-28
**Historical Archive:** [docs/PROGRESS_ARCHIVE.md](./docs/PROGRESS_ARCHIVE.md)
**Integration Blueprint:** [docs/INTEGRATION_MERGE_BLUEPRINT.md](./docs/INTEGRATION_MERGE_BLUEPRINT.md)
**Upstream Decision Register:** `Hamoula-Load-Lifecycle/01-كتاب-دورة-حياة-الحمولة/سجل-القرارات-الوظيفية-والمعمارية.md` (`docs/marketplace-architecture-alignment`)
**Product Terminology Glossary:** `Hamoula-Load-Lifecycle/03-تحليل-المنصة/قاموس-المصطلحات-الوظيفية-وتجربة-المستخدم.md`

---

## 1. Active Branches, Verified SHAs & Runtime Daemons
* `hamoola-for-me`:
  * Active branch: **`track/mustafa`** @ **`b493a6302c547669df135831c07e84567b9dbf3c`** (Phases 1–5 implemented, verified, committed, and pushed; `?? AGENTS.md` untracked and intentionally untouched).
  * `origin/dev`: **`af26702f8920d9587f4bc107c21f0ca67d5b3da0`**.
  * `origin/track/shehab`: **`565177720216b894a58922a638bfa7f474f752c3`** (read-only verified after `git fetch origin` — baseline SQL defines 8 schemas: `audit`, `documents`, `identity`, `profiles`, `rbac`, `settings`, `staff`, `verification`; no `fleet` or `transport_resources` schema exists **in this inspected ref only** — does not assume absence of work elsewhere).
* `Hamoula-Load-Lifecycle`:
  * Active docs branch: **`docs/marketplace-architecture-alignment`** branched cleanly from **`origin/main @ 8dacc0e5b516f06ecc37ff201d1579ccebfefdf9`** (`docs/ph01-baseline-and-shipper-ui @ 0474ff05` preserved untouched; local changes uncommitted pending Product Owner review).
* Always-on dev daemons: `Hamoola.API (:5232)`, `AdminWeb (:5173)`, `ShipperWeb (:5174)`, `PartnerWeb (:5175)`.

## 2. Separation of Truth: Implemented vs Approved Docs vs Not Implemented
* **Implemented in Code (`track/mustafa @ b493a630`):**
  * **`Administration` (`administration`):** Geography/Boundaries/Hubs/AccessPoints/TimeZones, Cargo & ItemTypes, Vehicles/Body/Trailer/HandlingRequirements, Currencies, Governance Policies & `SystemSettings` (`AdminWeb`).
  * **`TransportRequests` (`transport_requests`):** Drafts, Locations (`ExactPin` nullable admin refs), Items (incl. `LengthCm`/`WidthCm`/`HeightCm`/`UnitVolumeCbm`), Attachments (`LocalLoadAttachmentStorage` without RefCount), Publishing, `Outbox`, `readinessIssues` (`ShipperWeb`).
  * **`Marketplace` (`marketplace`):** Cycles, Snapshots, Bidding (`vehicleId: null` enforced for `TransportPartner`), Revisions, Moderation, `LoadAwards`, `LoadReversalRequests`, `LoadDisputes`, `DisclosurePolicyEvaluator`, `CycleVersion`/`EstimatedDistanceKm` (`PartnerWeb` / `ShipperWeb` / `AdminWeb`).
  * **`Finance` (`finance`):** Double-Entry Ledger, Wallets, `EscrowOperation` (stage constants include `PublishPreHold`/`PreHoldReleased`, `ActiveEscrowHeld`), `EscrowDispositionOperation`, `CompensationSaga`, `EscrowLedgerCompensator`, `SecurityDepositPolicy`/`UserOverride`/`Case`/`EligibilityReader`.
* **Aligned in Official Docs Only (`docs/marketplace-architecture-alignment` — NOT implemented yet!):**
  * Unified Decision Register (`DEC-PROD-001..016`), Product Terminology & UX Writing Glossary, `PH01` `Bulk Load Creation` spec, `PH02-F03` alignment (`DEC-PROD-001`, `DEC-PROD-002`, `F03-OPEN-10` closed, `F03-BR-030` fixed), `كتاب-دورة-حياة-الحمولة.md` (`CONF-03` & `§6.5` aligned to `2026-12-15`), `GAP-002..016`, Geography docs, and `PH06–PH09` README principles.
  * **NOT committed yet — `P0-1A` final closure implemented & verified locally on `track/mustafa` (awaiting PO final approval before commit/push):**
    * Policy adopted: **`Automatic Progressive Location Disclosure` (Alternative A)** — no `PublicAnchorMode` column and no changes to `TransportRequests`.
    * SQL migration `16-migrate-marketplace-p0-1a-privacy-and-search.sql` (local temporary number pending coordination with Shehab) creating physically separated 1:1 `marketplace.load_public_search_index` — **`trg_load_publishing_snapshots_immutable` is NEVER disabled and zero snapshot rows are mutated.**
    * Live read-only PostgreSQL catalog validity gate (`ADR-DB-001`) in `PostGisMarketplaceSearchQuery` across radius, admin city/hub filters, list, details, `PublicOnly`/`PrivateOnly`, counts, and public distance — checks `hub_kind IN ('Port','BorderCrossing','IndustrialZone')` / non-Other `city` + active/verified parent `region` & `country`; safely falls back from a revoked hub to its valid declared city centroid (never private coordinates!).
    * `originDistrictId` / `destinationDistrictId` blocked unconditionally on `/api/v1/marketplace/loads` for ALL roles (incl. `Admin`/`FinanceAdmin`) with localized `Marketplace.Search.DistrictFilterDisabled` (`400`) + defense-in-depth removal from `PostGisMarketplaceSearchQuery`.
    * `MarketplaceSearchOptions` enforces IANA-only timezone IDs (`Asia/Aden` fallback, rejects Windows-only IDs like `Arab Standard Time`), `EnableRadiusSearch = true` kill-switch (`503`), zero-width `00:00` `pickupDate` boundary fix, deterministic `PublishingCycleId` tie-breaker, and spatial-independent `PrivateOnly` & `PrivateLocationMatchesCount` vs `UnmappedOnCurrentPageCount`.
    * `Hamoula-Load-Lifecycle` (`docs/marketplace-architecture-alignment`): aligned `DEC-PROD-001`, `PH02-F03` (`F03-BR-021`), `01-LoadPublishingCycles-and-Snapshots.md` (`§9 LoadPublicSearchIndex`), and `سجل-الكيانات-المركزي-لدورة-حياة-الحمولة.md` (`ENT-074` + 2 fixed legacy links).
    * Verified: `dotnet build Hamoola.slnx --no-restore` (`0` errors, `313` warnings — `0` new warnings), `Hamoola.ArchitectureTests` **`27/27`**, `Hamoola.UnitTests` **`283/283`** (incl. live PostgreSQL 18 `hamoola_db_test` rollback checks: hub revocation fallback to declared city, dest revocation, parent region/country deactivation, district filter blocked for all roles, `ExactPin` hub accepted, republish parity, trigger `O`, migration `16` idempotency `INSERT 0 0`).
* **Not Implemented Yet (`track/mustafa` — NEXT):**
  * **`P0-1B` (next after `P0-1A` final approval):** `ISecurityDepositEligibilityReader` required/fail-closed + `ReplenishDueAtUtc` (`Shortfall > 0` with `ReplenishDueAtUtc == NULL` = **Fail-Closed**) + `AcceptBidAsync` check with neutral non-leaking shipper error + unified `SecurityDepositEligibilityPolicy` + `MaxPendingBids` 3-state mode (`InheritDefault` / `CustomLimit` / `Unlimited`, `TransportPartner` default `50`, migration must NEVER reset existing policies or auto-convert any account to `Unlimited`, `pg_advisory_xact_lock` concurrency guard across all bid-creating paths, never use `Unlimited` as an un-audited override on error).
  * **`P0-1C` (after `P0-1B`):** `PartnerWeb` fixes (`onSubmitted` `triggerReload()`, raw GPS chip, `PrivateOnly` section + clear distinction between `unmappedOnCurrentPageCount` and `privateLocationMatchesCount`, map pickup vs dropoff distinction, **remove prohibited district dropdowns**, **clearly label straight-line approximate distance vs road/actual distance**, **distinguish approximate catalog markers vs exact pins**, **clear pre-publish disclosure notice**), `AdminWeb` 3-state `MaxPendingBids` UI + `50` default, and approved Arabic Glossary copy.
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
* **Exact Next Step:** Present **`P0-1A`** closure report for independent PO review. Do **NOT** start `P0-1B` or commit/push until explicitly approved.
