# Hamoola Backend Design System & Engineering Guidelines (`Source of Truth`)

> **Version:** `1.0 — Proportional Modular Monolith (.NET 10 + PostgreSQL 18)`  
> **Scope:** `Hamoola-Backend` (`Hamoola.API`, `Hamoola.BuildingBlocks`, all `Hamoola.Modules.*`, and `tests/*`)

---

## 1. Authority & Rule Integration

This guide is a **project-wide standard shared identically by Hamoola's engineering team (`Mustafa` & `Shehab`)**—including modules where both collaborate within separate functional boundaries (such as `Administration`)—so all modules integrate into one cohesive `Hamoola-Backend` Modular Monolith with zero merge conflicts. It operationalizes:
1. **Architecture & Clean Code:** [`.agent/rules/01-backend-architecture.md`](./.agent/rules/01-backend-architecture.md)
2. **PostgreSQL 18 + EF Core 10 Hybrid Persistence:** [`.agent/rules/10-hybrid-postgresql-efcore-governance.md`](./.agent/rules/10-hybrid-postgresql-efcore-governance.md)
3. **Zero-Hardcoded Copy & Bilingual Localization (`en`/`ar`):** [`.agent/rules/05-localization-and-rtl.md`](./.agent/rules/05-localization-and-rtl.md)
4. **Two-Track Boundaries, Cross-Team Alignment & Package Gate:** [`.agent/rules/00-workspace-boundaries.md`](./.agent/rules/00-workspace-boundaries.md) and [`.agent/rules/07-dependency-and-installation-gate.md`](./.agent/rules/07-dependency-and-installation-gate.md)

---

## 2. Core Engineering Philosophy: Proportional Simplicity («فرّق تسد» بدون تعقيد مصطنع)

Hamoola is a pioneering freight & escrow platform that must scale cleanly **without enterprise bloat**:
- **Never write God Classes:** A single service or handler must not exceed ~`150–200` lines or mix unrelated entities/responsibilities (split cleanly by entity or use-case slice).
- **Never create ceremonial boilerplate:** Do **not** split a simple CRUD endpoint into 6 single-line files (`Command` + `Handler` + `Validator` + `Mapper` + `Interface` + `Adapter`) when cohesive, focused services/handlers (e.g., `CountriesService`, `RegionsService`, `CatalogMutationSupport`) are clearer, easier to trace, and strictly typed.
- **Extract shared mechanics immediately:** Repeated logic (`rowVersion`/`xmin` optimistic concurrency checks, `CatalogVersions` bumping, `AdminAuditLog` recording, `DbUpdateException` translation, `Result` HTTP mapping) belongs in a single reusable helper—never copy-pasted across features.
- **Escalate patterns only when complexity demands them:**
  - Simple/medium features: Direct typed `Handler` / focused `FeatureService` injected into Minimal API endpoints (`CQRS-Lite` without MediatR).
  - Contention/Financial hot spots (bidding, load awarding, escrow holds, ledger postings): Dedicated Command Handler + short explicit DB transaction (`SELECT ... FOR UPDATE` / `Idempotency-Key` / `Transactional Outbox`).

---

## 3. Clean Code, SOLID & Pragmatic Design Patterns

- **Single Responsibility (`S`):** One cohesive feature/aggregate capability per service/handler class.
- **Open/Closed (`O`):** Parameterize behavior through dictionaries, strategy maps, and configuration rather than sprawling `if/else` chains.
- **Interface Segregation & Dependency Inversion (`I`/`D`):** Inter-module communication uses narrow contracts (`I*Reader`, `I*Gate`, `I*Coordinator`). Modules depend on `Abstractions` (`IAdministrationDbContext`), implemented as `internal sealed` in `Infrastructure`.
- **Selected Patterns:**
  - **Result Pattern (`Result` / `Result<T>` + `DomainError`):** Expected business/validation failures return structured errors cleanly (`400/401/403/404/409/422`); unhandled faults throw and are caught centrally by `GlobalExceptionHandler` (`500` with `traceId`).
  - **Encapsulated Domain Models:** Use `private set`, domain factory methods (`Create(...)`, `Update(...)`), deterministic `Guid.CreateVersion7()`, and domain guards. Never expose EF entities directly from HTTP endpoints.
  - **Adapter / Anti-Corruption Layer (`ACL`):** Wrap external providers (SMS, maps, payment gateways) behind application interfaces in `Infrastructure`.

---

## 4. Commenting & XML Documentation Standard

- **Mandatory XML Docs (`/// <summary>`):**
  - Every `Endpoint` extension / route group summary, public `Request` and `Response/DTO` record, `BuildingBlocks` contract, inter-module `Application/Contracts/*` interface, and non-trivial `Domain` invariant method.
  - XML doc files are included in Swagger/OpenAPI so API documentation stays self-updating.
- **Inline Comments (`// Why, not What`):**
  - Explain **why** a constraint, double-check, lock, or optimization exists (e.g., why unique conflicts are checked both before and on `SaveChangesAsync`, or why `AsNoTracking` + subquery projection is used). Never narrate obvious code syntax.

---

## 5. Module Folder Topology & Naming Standards

```text
Modules/<ModuleName>/Hamoola.Modules.<ModuleName>/
  Domain/
    <SubArea>/              # Entities, ValueObjects, Enums, Normalizers
  Application/
    Abstractions/           # I<Module>DbContext, internal module support interfaces
    Contracts/              # Narrow public interfaces shared across modules
    Features/<Area>/<Slice>/
      <Slice>Dtos.cs        # Typed Request & Response DTOs (with XML docs)
      <Entity>Service.cs    # Or <Action>Handler.cs for heavy flows (<= 200 lines)
      <Slice>Support.cs     # Cohesive validation / guard helpers when non-trivial
  Infrastructure/
    Persistence/
      <Module>DbContext.cs
      Configurations/       # Fluent API IEntityTypeConfiguration<T>
      ReadModels/           # .HasNoKey().ToView(...) read models
      Migrations/           # Module-scoped EF migrations
      Services/             # Cross-module contract implementations & Dapper/SQL readers
  APIs/
    <Feature>Endpoints.cs   # Thin Minimal API route bindings + EndpointResultMapper
  Resources/
    <Module>Resource.cs     # Marker class for IStringLocalizer<T>
    <Module>Resource.resx   # English (Default / Fallback)
    <Module>Resource.ar.resx# Arabic translations
```

### Naming Conventions
- **Files & C# Types (`PascalCase`):** Filename always matches primary type name. Use consistent suffixes: `*Request`, `*Dto`, `*Command`, `*Query`, `*Handler`, `*Service`, `*Endpoints`, `*Configuration`, `*ReadModel`, `*Resource`.
- **Methods & Async (`PascalCase` + `Async`):** Verb-first clear names (`CreateCountryAsync`, `ToggleActiveAsync`) with `CancellationToken ct` as final parameter on all async I/O.
- **Variables & Parameters (`camelCase`):** Descriptive names, zero cryptic abbreviations (`countryId`, `expectedRowVersion`, `normalizedSearch`).
- **Database (`PostgreSQL snake_case`):** Handled automatically by `UseSnakeCaseNamingConvention()`. Date/times end in `*_utc` (`timestamptz`); optimistic concurrency maps `RowVersion` (`uint`) to PostgreSQL `xmin`.

---

## 6. Unified API Contract: Routing, Requests, Responses & Errors

### RESTful Endpoint Routing (`/api/v{version}/{scope}/{area}/{resource}`)
- Always **plural**, **lowercase `kebab-case`**:
  - Admin catalogs: `/api/v1/admin/catalogs/geography/countries`, `/regions`, `/cities`, `/districts`
  - Public/Mobile catalog sync: `/api/v1/public/catalogs/geography/sync`
  - Load lifecycle & market: `/api/v1/shipper/loads`, `/api/v1/transporter/bids`, `/api/v1/wallet/transactions`
- Standard verbs: `GET` (query/list), `POST` (create or state transition e.g. `/publish`), `PUT` (full update with `rowVersion`), `PATCH` (partial mutation e.g. `/active`, `/reorder`).

### Unified `Request` & Concurrency Standard
- `camelCase` JSON payloads.
- Optimistic concurrency tokens use the consistent property name **`rowVersion`** (`string?`) across API requests/DTOs (`RowVersion` in C#, mapped to `xmin` in PostgreSQL).
- Financial/critical mutations accept `Idempotency-Key` headers per `10-hybrid-postgresql-efcore-governance.md`.

### Unified `ApiResponse<T>` Envelope (`camelCase`)
- **Success (`200 OK` / `201 Created`):**
  ```json
  {
    "success": true,
    "data": { },
    "code": null,
    "message": null,
    "validationErrors": null,
    "meta": null,
    "traceId": "00-..."
  }
  ```
- **Failure (`400 / 401 / 403 / 404 / 409 / 422 / 500`):**
  ```json
  {
    "success": false,
    "data": null,
    "code": "Administration.Geography.Countries.DuplicateIso",
    "message": "Country ISO code (ISO-2 or ISO-3) is already registered.",
    "validationErrors": null,
    "meta": null,
    "traceId": "00-..."
  }
  ```
- Note on validation parity: Backend always enforces full authoritative validation (`400/422`) regardless of client state, while Web/Mobile present sequential single-error alerts per [`.agent/rules/09-sequential-validation-and-feedback.md`](./.agent/rules/09-sequential-validation-and-feedback.md).

---

## 7. `.resx` Bilingual Localization Standard (`en` Default + `ar`)

- **Zero hardcoded Arabic or English messages** inside `Domain` or `Application`.
- `Domain`/`Application` emit deterministic hierarchical codes: `<Module>.<Area>.<Feature>.<Case>` (e.g., `Administration.Geography.Countries.NotFound`, `Common.Concurrency.Conflict`) plus optional formatting arguments (`Args`).
- `UseRequestLocalization` configures **`en` as DefaultRequestCulture** and supports **`en`, `ar`** via `Accept-Language`.
- Endpoint responses resolve localized text through `IStringLocalizer<TResource>` inside `EndpointResultMapper` and `GlobalExceptionHandler`. Generic keys (`Common.*`, `Auth.*`, `Concurrency.*`) live in `Hamoola.BuildingBlocks/Resources/SharedResource.*.resx`.

---

## 8. Swagger & Developer Experience Standard

- Development profile (`Hamoola.API/Properties/launchSettings.json`) sets `"launchBrowser": true` and `"launchUrl": "swagger"` (IDE/developer runs open `/swagger` automatically; automated background daemons may pass `--no-launch-profile` when desired).
- `AddSwaggerGen` loads project XML documentation files and exposes a lightweight `IOperationFilter` for `Accept-Language` (`en` / `ar`) and Development-only `X-Dev-Actor-Role` headers so every slice is interactively testable in seconds.

---

## 9. Hybrid PostgreSQL 18 + EF Core 10, Cross-Team Alignment & Handoff

- Follow the 5-step workflow in [`.agent/rules/10-hybrid-postgresql-efcore-governance.md`](./.agent/rules/10-hybrid-postgresql-efcore-governance.md): inspect live DB -> analyze & decompose -> implement SQL + EF Core + Application -> verify live -> deliver complete handoff manifest.
- **Cross-Team Alignment Before Coding (`Mustafa <-> Shehab`):** Never guess shared schema/table/column names, JWT claim names, role strings, `BuildingBlocks` contracts, `appsettings` keys, or event payloads owned by the sibling track—ask first per `.agent/rules/00-workspace-boundaries.md` §3.
- **Mandatory Post-Slice Endpoint Summary:** Every backend feature handoff must list every endpoint added/updated (`HTTP Method + Route`, `Auth/Roles`, `Request/Query Inputs`, `Response DTO & Status/Error Codes`, and `Concurrency / Audit` behavior).
- Tests belong under `Hamoola-Backend/tests/` (`Hamoola.UnitTests`, `Hamoola.IntegrationTests`, `Hamoola.ArchitectureTests`) following `<FeatureOrMethod>_<Scenario>_<ExpectedOutcome>`, with new NuGet test packages approved via [`.agent/rules/07-dependency-and-installation-gate.md`](./.agent/rules/07-dependency-and-installation-gate.md).

---

## 10. Pagination, Performance, Outbox Scalability & Quality Gates

1. **Unified Pagination, Filtering & Payload Bounds:**
   - Operational and growing list endpoints (loads, bids, wallet transactions, audit logs, dense catalogs) must support server-side pagination (`page`, `pageSize` capped at `100`, or cursor pagination for live feeds) and emit standard pagination metadata inside `ApiResponse.meta` (`totalCount`, `page`, `pageSize`, `hasNextPage`).
   - Execute text search (`pg_trgm` / `ILike`) and geospatial predicates (`ST_Covers`, `ST_DWithin`) inside PostgreSQL—never fetch full tables into C# memory to filter or sort.
2. **Query Discipline & Caching:**
   - Keep `.AsNoTracking()` + direct DTO `.Select(...)` projections on read paths; prevent `N+1` round-trips inside loops; never hydrate heavy geometries (`boundary_geom`) or binary blobs in list or mobile sync endpoints.
   - Slowly changing reference data uses `administration.catalog_versions` delta-version sync (`Public*SyncService`) or short-lived cache (`IMemoryCache`/`HybridCache`) with explicit invalidation upon write.
3. **Outbox Scalability & Idempotency:**
   - Use **Transactional Outbox** (`<module>.outbox_messages`) owned by the producing module for reliable cross-module events (`<Subject>V1`, e.g., `CustomLocationSuggestedV1`). Every consumer must be idempotent against duplicate redeliveries.
4. **Cross-System Naming Parity, Security & Closure Gates:**
   - Maintain single-root naming parity (`PostgreSQL snake_case` <-> `C# PascalCase` <-> `JSON camelCase`) and canonical glossary alignment per [`.agent/rules/00-workspace-boundaries.md`](./.agent/rules/00-workspace-boundaries.md) §5.
   - Validate uploaded files (`KYC`, `ePOD`, `GeoJSON`, media) for size/MIME/filename safety, enforce rate-limiting & explicit CORS policies, and keep `IntegrationTests` isolated from polluting the developer's active dev database (`01-backend-architecture.md` §5, `10-hybrid-postgresql-efcore-governance.md` §1.6).
   - Every slice closes only after passing `dotnet build` (`0` errors, `0` new warnings), `Hamoola.UnitTests`, `Hamoola.ArchitectureTests` (enforcing clean layer dependency direction), and live PostgreSQL + API integration checks.
