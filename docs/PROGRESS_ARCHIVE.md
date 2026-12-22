# Hamoola Progress Archive (`docs/PROGRESS_ARCHIVE.md`)

**Archived On:** 2026-12-22
**Purpose:** Historical record of closed phases, completed redesigns, and governance cleanup removed from live `PROGRESS.md` to keep daily context lean.

---

## 1. Closed `PH01–PH02` (Drafts, Locations, Items, Attachments & Publishing)
* Complete across PostgreSQL (`transport_requests`), `Hamoola-Backend`, and `ShipperWeb`.
* Implemented `LoadStatusHistory` audit trail, `Audience` / `DistributionPhase` / `BiddingDeadlineUtc` search filtering, and `Published` + `Suspended` visibility.
* Added explicit dev-header authentication fallback strictly in `Development` mode via `HttpCurrentActorContext`.
* Wired `Outbox` message persistence and `TransportRequestsOutboxDispatcher`.

## 2. Closed `PH03` Core (Marketplace Competition, Holds, Bidding & `PartnerWeb` Redesign)
* **`Hamoola-Backend`, `AdminWeb` (`/operations/loads-marketplace`), and `ShipperWeb` (`/loads/active/:loadId`):**
  * Multi-hold moderation (`Operational` / `Financial` holds).
  * `Bid` and append-only `BidRevisionHistory` (`IProviderEligibilityGate`, `Anti-Sniping`, `Disqualify`).
  * `Attachment Quarantine` returning `403` on quarantined files.
  * Owner-masked `marketplace-overview` (strictly hiding `BidRevisionHistory` from shippers, exposing only `IsEdited` and `LastRevisedAtUtc`).
  * Manual `close-bidding` and hold-gated `republish` workflows.
* **`PartnerWeb` (`:5175`, PH03 Carrier Track) & Redesign:**
  * `/marketplace/loads`: route-first search with regional/city/district/hub/truck/currency/proximity filtering, KPI cards, applied-filter chips, and URL filter preservation for browser back/direct-return navigation.
  * Local pickup-date filtering, city-centered proximity presets (`25/50/100/250/500 km`, no default), and list/map switch using approximate safe catalog coordinates.
  * `/marketplace/loads/:publishingCycleId`: dedicated, reloadable full-specification page backed by a role-checked safe marketplace projection.
  * `/marketplace/my-bids`: `BidCard` with revision history and optimistic-concurrency revise/withdraw actions (`BidVersion`).
  * Bidding flow includes a review-confirm step and `Idempotency-Key` support.
  * Brand palette aligned to Deep Industrial Teal (`#0F5C6E` / `#14B8A6`) matching `ShipperWeb` (synced in `DESIGN_GUIDELINES.md` and `hamoola-ui-design-system`).
  * Preserves role/audience/deadline filtering. Cargo/public-number suggestion search and live route/viewport mapping remain deferred.

## 3. Managed IANA Time Zones & `AdminWeb` Geography Source Review
* Added nullable IANA `time_zone_id` for cities and logistics hubs, exposed in `AdminWeb`, and validated in API and geography sync.
* Applied migration `Hamoula-Load-Lifecycle/database-design/sql/09-migrate-geography-time-zones.sql` to `hamoola_db_test` (no existing rows backfilled).
* Pickup-date filtering resolves hub time zone then city time zone; loads with unknown zones are excluded.
* Accepted future search/storage policy: pickup date matches when the load's pickup window overlaps that local calendar day at origin; delivery times use destination zone; reject nonexistent DST local times and require explicit first/second occurrence for ambiguous times. Do not derive zones from fixed UTC offsets or live third-party geocoders for private coordinates. `timezone-boundary-builder` requires license review before adoption.
* `AdminWeb` country selection previews attributed GeoBoundaries geometry as unapproved. Saving a country stages a server-fetched boundary draft under the registered commercial source via `POST /api/v1/admin/catalogs/geography/boundaries/fetch-country-draft`, recording provider license and attribution. Drafts remain inactive until administrator approval in Maps & Boundaries; missing/restricted sources leave the country saved and report the review limitation.

## 4. Governance Cleanup History
* Merged `.agent/rules/10-postgres-efcore-governance.md` into canonical `.agent/rules/10-hybrid-postgresql-efcore-governance.md`.
* Fixed reference in `.agent/rules/00-workspace-boundaries.md §2` and removed the superseded duplicate rule file.
