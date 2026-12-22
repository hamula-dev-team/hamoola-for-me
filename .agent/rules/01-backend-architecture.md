---
trigger: glob
globs: "**/Hamoola-Backend/**/*.cs, **/Hamoola-Backend/**/*.csproj, **/Hamoola-Backend/**/*.resx"
---

# SYSTEM RULES: Hamoola-Backend Architecture & Security Standard

Enforce an **In-Process Modular Monolith** governed by [`BACKEND_DESIGN_GUIDELINES.md`](../../BACKEND_DESIGN_GUIDELINES.md) and [`10-hybrid-postgresql-efcore-governance.md`](./10-hybrid-postgresql-efcore-governance.md) built on **Clean Architecture**, **SOLID**, **Schema-per-Module isolation**, and **Proportional Simplicity**:

1. **Topology & Composition Root:**
   - `Hamoola.API`: Host setup only (`UseRequestLocalization`, `UseExceptionHandler`, `UseSwagger`/`UseSwaggerUI` in Development, `Add<Module>Module`, `Map<Module>ModuleEndpoints`). Never reference `Modules.*.Infrastructure` or `DbContext` in `Program.cs`. Enable XML docs & `launchBrowser: true` (`launchUrl: "swagger"`).
   - `Hamoola.BuildingBlocks`: Domain-agnostic technical primitives only (`ApiResponse<T>`, `Result`/`DomainError`, `EndpointResultMapper`, `SharedResource.*.resx`, `ICurrentActorContext`). Zero entities, business rules, or EF Core/Npgsql dependencies.
   - `Hamoola.Modules.<ModuleName>`: Autonomous Bounded Contexts (`Administration` [shared strictly by slice: Catalogs/Policies vs Accounts/Employees/Permissions], `Identity`, `UserManagement`, `TransportRequests`, `Marketplace`, `Execution`, `Finance`, `Notifications`).
2. **Inward Layer Dependencies (`APIs` -> `Application` <- `Infrastructure`, both -> `Domain`):**
   - `Domain`: Pure C# entities, aggregates, value objects, enums, factories, invariants. Zero dependencies on EF Core, Npgsql, ASP.NET Core, `HttpContext`, or outer layers.
   - `Application`: Feature-sliced use cases (`Application/Features/<Area>/<Slice>/`), typed `Request`/`Dto` contracts, and abstractions (`I*DbContext`, `I*Reader`, `I*Coordinator`). Zero references to `Infrastructure`, `APIs`, `HttpContext`, or `IFormFile`, and **zero hardcoded user-facing error strings**.
   - `Infrastructure`: `<ModuleName>DbContext`, EF `IEntityTypeConfiguration<T>`, `Persistence/Migrations/`, and `internal sealed` implementations of `Application` interfaces (Dapper/SQL readers, Outbox).
   - `APIs`: Thin endpoints mapping HTTP requests via `EndpointResultMapper` + `IStringLocalizer` and `Resources/`. Never inject `DbContext` or return `Domain` entities directly.
3. **Proportional Divide & Conquer & DRY:**
   - Keep feature services/handlers focused (`<= 150–200` lines per class); split when spanning multiple entities/responsibilities without pointless single-line boilerplate files for simple CRUD.
   - Extract shared mechanics (`rowVersion`/`xmin` checks, `CatalogVersions` bumping, `AdminAuditLog`, unique-constraint translation) into cohesive helpers.
   - Require `/// <summary>` XML docs on endpoints, DTOs/Requests, `BuildingBlocks` contracts, inter-module `Contracts`, and non-trivial `Domain` rules; comment *why*, not *what*.
4. **Module Isolation, Queries & Scalability:**
   - Dedicated `DbContext`, PostgreSQL `Schema`, and `Migrations/` per module (`ADR-DB-001` allows `Cross-Schema FK` `ON DELETE RESTRICT` only toward approved static `administration.*` catalogs; dynamic settings snapshot via `SettingsVersionSnapshot`).
   - Inter-module calls occur in-process strictly via narrow `Application/Contracts` (`I*Reader`, `I*Gate`, `I*Coordinator`) with zero circular dependencies, or asynchronously via module-owned **Transactional Outbox** (`<Subject>V1`) with idempotent consumers.
   - Enforce `.AsNoTracking()` + `.Select(...)` DTO projection, no `N+1` loops, no `.Result`/`.Wait()`, mandatory `CancellationToken ct` on I/O, server-side pagination (`page`, `pageSize <= 100`, `ApiResponse.meta`), PostgreSQL-side filtering (`ILike`, `pg_trgm`, `PostGIS`), and exclusion of heavy `boundary_geom` from list/sync DTOs.
5. **Security, Uploads, Secrets & Test Isolation:**
   - Enforce `GlobalExceptionHandler` (`IExceptionHandler`) returning unified `500 ApiResponse` (`Common.UnexpectedError` + `traceId`).
   - Never log secrets, JWTs, OTPs, connection strings, or raw PII. Validate `IOptions<T>` on startup, enforce explicit CORS allowlists, apply rate-limiting on auth/OTP/public endpoints, and validate uploaded files (`KYC`, `ePOD`, `GeoJSON`, media) for size limits, allowed MIME/magic-bytes, and sanitized filenames outside `Application`.
   - Tests live under `Hamoola-Backend/tests/` (`Hamoola.UnitTests`, `Hamoola.IntegrationTests`, `Hamoola.ArchitectureTests`) named `<MethodOrFeature>_<Scenario>_<ExpectedOutcome>`. Integration tests must run inside isolated/test databases or rolled-back transactions—never leaving synthetic test rows in the developer's active dev DB.
6. **Workflow, Alignment & Handoff:**
   - Inspect existing `Domain` / `Application` / `APIs` / `Resources` first, verify undocumented cross-team contracts (`00-workspace-boundaries.md` §3), implement slice-by-slice with `.resx`/`.ar.resx` keys, verify via `dotnet build` (`0` errors / `0` new warnings) + `Hamoola.UnitTests` + `Hamoola.ArchitectureTests` (+ live DB/API checks when touching persistence/endpoints), and include a complete **Endpoint Summary** + file manifest on handoff.
