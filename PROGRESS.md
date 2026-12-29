# Hamoola Session Progress & Handoff (`PROGRESS.md`)

**Last Updated:** 2026-12-28
**Historical Archive:** [docs/PROGRESS_ARCHIVE.md](./docs/PROGRESS_ARCHIVE.md)
**Integration Blueprint:** [docs/INTEGRATION_MERGE_BLUEPRINT.md](./docs/INTEGRATION_MERGE_BLUEPRINT.md)
**Upstream Decision Register:** `Hamoula-Load-Lifecycle/01-كتاب-دورة-حياة-الحمولة/سجل-القرارات-الوظيفية-والمعمارية.md` (`docs/marketplace-architecture-alignment`)
**Product Terminology Glossary:** `Hamoula-Load-Lifecycle/03-تحليل-المنصة/قاموس-المصطلحات-الوظيفية-وتجربة-المستخدم.md`

---

## 1. Active Branches, Verified SHAs & Runtime Daemons
* `hamoola-for-me`:
  * Active branch: **`track/mustafa`** @ **`94fc7449bbd23ceb595835dfe82d514b9e6d37d2`** (Phases 1–5 + **`P0-1A`** committed and pushed; **`P0-1B`** implemented & verified locally, uncommitted pending PO final review; `?? AGENTS.md` untracked and intentionally untouched).
  * `origin/dev`: **`af26702f8920d9587f4bc107c21f0ca67d5b3da0`**.
  * `origin/track/shehab`: **`565177720216b894a58922a638bfa7f474f752c3`** (read-only verified — baseline SQL defines 8 schemas: `audit`, `documents`, `identity`, `profiles`, `rbac`, `settings`, `staff`, `verification`; no `fleet` or `transport_resources` schema exists **in this inspected ref only** — does not assume absence of work elsewhere).
* `Hamoula-Load-Lifecycle`:
  * Active docs branch: **`docs/marketplace-architecture-alignment`** @ **`caabb569502a12af95b1bed2e942bc36cb2ba950`** (`P0-1A` docs committed and pushed; `P0-1B` doc alignments local uncommitted pending PO review; `docs/ph01-baseline-and-shipper-ui @ 0474ff05` preserved untouched).
* Always-on dev daemons: `Hamoola.API (:5232)`, `AdminWeb (:5173)`, `ShipperWeb (:5174)`, `PartnerWeb (:5175)`.

## 2. Separation of Truth: Implemented vs Approved Docs vs Not Implemented
* **Implemented & Pushed (`track/mustafa @ 94fc744`):**
  * Phases 1–5 across `Administration`, `TransportRequests`, `Marketplace`, and `Finance`.
  * **`P0-1A` (committed & pushed `94fc744` / docs `caabb56`):** `Automatic Progressive Location Disclosure` (Alternative A), `marketplace.load_public_search_index` (`16-migrate-marketplace-p0-1a-privacy-and-search.sql`, local temp number pending Shehab), live PostgreSQL catalog validity gate, unconditional `originDistrictId`/`destinationDistrictId` block for all roles, IANA `Asia/Aden` fallback, kill-switch, and deterministic sorting.
* **Implemented & Verified Locally — Uncommitted (`P0-1B` Final, awaiting PO final approval before commit/push):**
  * **Migration `17-migrate-administration-p0-1b-policies.sql`** (local temp number pending Shehab coordination): adds `administration.system_settings.max_pending_bids_per_transport_partner integer NOT NULL DEFAULT 50 CHECK (>= 1)`, adds `administration.actor_operation_policies.max_pending_bids_mode text NOT NULL DEFAULT 'InheritDefault'` with conservative backfill (`NULL -> InheritDefault`, untouched baseline `IndependentDriver` seed `5` with `updated_by_admin_user_id IS NULL -> InheritDefault/NULL` so it tracks `system_settings`, any explicit admin override `-> CustomLimit`, `0` auto-converted to `Unlimited`, idempotent re-run never resets `Unlimited`), adds coupling `CHECK` constraints, and adds partial index `ix_bids_bidder_pending`.
  * **Unified Fail-Closed Deposit Eligibility + Shortfall Replenishment Fix:** `SecurityDepositStandingDto` exposes `ReplenishDueAtUtc`, `IsInGracePeriodAt(nowUtc)`, and `IsBlockedByShortfallAt(nowUtc)` (`Shortfall > 0 && (due == null || due <= nowUtc)`); `SecurityDepositEligibilityReader` returns earliest linked `Settled` shortfall case deadline (or `null` = Fail-Closed if missing/unlinked; `HasOpenDisputeLock` with `Shortfall == 0` stays allowed); shared `SecurityDepositEligibilityGuard` enforces Fail-Closed across `BiddingService` (`SubmitBidAsync`, `ReviseBidAsync` — all current fields are competitive/material) and `AwardingService` (`InstantBookAsync`, `AcceptBidAsync` with neutral non-leaking `Marketplace.Awards.ProviderTemporarilyUnavailable` to shipper); `ISecurityDepositEligibilityReader` is **required (non-nullable)** in both services; `WithdrawBidAsync` and existing `ActiveEscrowFunded` awards remain unaffected. **`SecurityDepositService.DepositSelfCoreAsync` fixed** to lock wallet first, verify idempotency via `effectiveOpId` (fixing replay payload-hash mismatch & preventing double reduction), and invoke existing `Wallet.ReduceSecurityDepositShortfall` so partial/full self-deposits restore eligibility cleanly without changing double-entry accounting.
  * **3-State `MaxPendingBids` + Concurrency Guard:** `MaxPendingBidsModes` (`InheritDefault` | `CustomLimit` | `Unlimited`) enforced for both `TransportPartner` (DB default `50`, zero hardcoded `50` in Marketplace) and `IndependentDriver` (existing `5` setting preserved), counting `Pending` bids only, preserving existing bids when cap is lowered, keeping `ReviseBidAsync`/`WithdrawBidAsync` allowed under cap; `MarketplaceDbContext.ExecuteWithAdvisoryLockAsync` acquires `pg_advisory_xact_lock(hashtextextended('marketplace:bid-cap:' || bidderAccountId, 0))` in `SubmitBidAsync` inside a `ReadCommitted` transaction with clean rollback & tracker clear on rejection.
  * **Legacy-Client-Safe Admin API & Bilingual Resources:** `GovernancePoliciesService.UpdateActorAsync` validates mode/override coupling, requires `AuditReason` (>= 5 chars) when enabling or disabling `Unlimited`, and preserves `Unlimited` if a pre-`P0-1C` client sends `(mode: null, override: null)`; updated `ar`/`en` `.resx` copy without technical jargon.
  * **`P0-1A` Test Hardening:** `MarketplacePublicProjection_StripsDistanceAndDurationWhenEitherEndpointIsPrivate` updated to assert `JsonValueKind.Null` structurally on `estimatedDistanceKm` and `estimatedDurationMinutes` (eliminating random GUID substring flake `"240"`).
  * **Aligned Docs (`Hamoula-Load-Lifecycle` local):** `DEC-PROD-010`, `DEC-PROD-011`, and `database-design/01-Administration/05-SystemSettings-and-ActorPolicies.md`.
  * **Verified:** `dotnet build Hamoola.slnx --no-restore` (`0` errors, **`313` warnings** — **`0` new warnings**); `Hamoola.ArchitectureTests` **`27/27`**; `Hamoola.UnitTests` **`290/290`** (`0` failed, `0` skipped — incl. replenishment partial/replay/mismatch/full/reconcile, `IndependentDriver` `InheritDefault`, `Unlimited` audit & legacy preservation, real multi-connection `pg_advisory_xact_lock` race `2/10` + independent provider + rollback/retry); `Hamoola.IntegrationTests` `17/31` (`14` pre-existing Shehab-owned `Staff`/`Identity`/`Verification` `403 AdminStaffRequirement` fixture failures, `0` failures in Mustafa's modules).
  * **Clean-DB Bootstrap Finding (PILOT/GO-LIVE BLOCKER — separate task):** official `bootstrap-db.ps1 -ApplyEfMigrations` fails on a fresh DB at `Finance`'s `20261225174601_AddTreasuryReconciliationAndOperations` with **`42P07: relation "treasury_reconciliation_snapshots" already exists`** (already created by `04-init-finance.sql`), while SQL `00..17` alone omits `finance.security_deposit_cases` & `wallets.security_deposit_*`.
  * **Remaining Multi-Case Note:** once `wallet.SecurityDepositShortfallAmount == 0`, eligibility is fully restored; if a *new* shortfall case occurs later, old repaid cases still retain historical `shortfall_amount`/`replenish_due_at_utc` (conservatively strict until Finance tracks per-case repayment/clearance).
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
* **Exact Next Step:** Present **`P0-1B`** final closure report and `p0_1b_final_review_package.md` for final PO approval. Do **NOT** start `P0-1C` or commit/push until explicitly approved.
