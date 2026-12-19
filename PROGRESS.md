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
1. **Git Safety:** Commit pending `.agent/` rule/agent updates + `PROGRESS.md` on `hamoola-for-me` (`dev`) if clean, before coding `PH03`.
2. **Increment 1 (`DB / Specs + BuildingBlocks + Marketplace Entities`):** Add `PH03-F01..F04` docs in `Hamoula-Load-Lifecycle`, `IProviderEligibilityGate` + `LoadStatus` lifecycle sync contract in `BuildingBlocks`, and EF Core entities/configs (`LoadHold`, `Bid`, `BidRevisionHistory`, `LoadPublishingCycle` transitions).
3. **Increment 2 (`Admin Operations APIs + AdminWeb`):** Build `/api/v1/admin/operations/loads-marketplace/*` (`loads`, `holds`, `lift`, `cycles/close`, `bids/disqualify`, `attachments/quarantine`, read-only `reversals`/`disputes`) and verify `AdminWeb` live (`/operations/loads-marketplace`).
4. **Increment 3 (`Bidding Competition, Close/Republish + ShipperWeb`):** Implement `BiddingService` (`Anti-Sniping`, `Append-Only` revisions, `Lazy Expiration`), shipper masked bids view + manual close + republish, and `ShipperWeb` `/loads/active/:loadId` UI.
5. **Increment 4 (`L4 Verification Gate`):** Full `dotnet test`, `oxlint`, `tsc -b`, `vite build`, `Vitest`, and `Playwright E2E` + cleanup + `CHANGELOG.md` & `PROGRESS.md` update.
