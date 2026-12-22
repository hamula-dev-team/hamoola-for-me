---
trigger: glob
globs: "Hamoola-Backend/**/*.cs, Hamoola-Backend/**/*.csproj"
---

# SYSTEM RULES: Hamoola-Backend Architecture Standard

Enforce an **In-Process Modular Monolith** built on **Clean Architecture**, **DDD**, **Schema-per-Module isolation**, and **Proportional Simplicity** (see [BACKEND_DESIGN_GUIDELINES.md](../../BACKEND_DESIGN_GUIDELINES.md)), aligned with the workspace-wide **Hybrid PostgreSQL 18 + EF Core 10 Governance** (`10-hybrid-postgresql-efcore-governance.md`) and Git branch gate (`00-main-branch-gate.md`).

1. **Unified Project Topology:**
   - `Hamoola.API`: Composition Root only (`AddBuildingBlocks`, `AddHamoolaJwtAuthentication`, `Add<Module>Module`, `Map<Module>ModuleEndpoints`, `AddProblemDetails`, `AddExceptionHandler<GlobalExceptionHandler>`, `UseExceptionHandler`, `UseRequestLocalization("en", "ar")`, `AddSwaggerGen` with XML Docs & `Accept-Language` filter). Never import `Modules.*.Infrastructure` or `DbContext` in `Program.cs`.
   - `launchSettings.json`: Keep `"launchBrowser": true` and `"launchUrl": "swagger"` in `Development` profiles.
   - `Hamoola.BuildingBlocks`: Domain-agnostic primitives only (`ApiResponse<T>`, `DomainError`/`ErrorKind`, `Result`/`Result<T>`, `EndpointResultMapper`, `SharedResource`, `ICurrentActorContext`, `HamoolaActorRoles`, narrow cross-module `Contracts/`, `Options/`, `TimeProvider`). Zero EF Core, Npgsql, Dapper, or `Hamoola.Modules.*` dependencies.
   - Isolated Modules (`Identity`, `Staff`, `Profiles`, `Verification`, `Administration`, plus `TransportRequests`, `Marketplace`, `Execution`, `Finance`): Autonomous Bounded Contexts.

2. **Inward Layer Dependencies (`APIs` -> `Application` <- `Infrastructure`, both -> `Domain`):**
   - `Domain/<SubArea>/`: Pure C# entities (`private set`, `Create(...)`, `Guid.CreateVersion7()`), value objects, enums, guards. Zero dependencies on EF Core, Npgsql, Dapper, ASP.NET Core, `HttpContext`, or outer layers.
   - `Application/`: `Abstractions/`, `Contracts/` (`I*Reader`, `I*Gate`, `I*Coordinator`), and `Features/<Area>/<Slice>/` (`CQRS-Lite` Handlers/Services). Zero references to `Infrastructure`, `APIs`, `HttpContext`, or `IFormFile`, and zero hardcoded user-facing strings.
   - `Infrastructure/Persistence/`: `<Module>DbContext`, `Configurations/`, `ReadModels/`, `Migrations/`, and `internal sealed` repositories/ACL clients.
   - `APIs/`: Thin Minimal API `*Endpoints` using `EndpointResultMapper`, `*Request` records, and `ICurrentActorContext`. Never inject `DbContext` or return `Domain` entities directly.

3. **Module, Data & Hybrid EF Core 10 + PostgreSQL 18 Governance:**
   - **Baseline Balance (85–90% EF Core 10):** Keep domain rules, workflows, state machines, cross-module contracts, `DbContext`-per-module, `Schema`-per-module isolation, `UseSnakeCaseNamingConvention()`, `Guid.CreateVersion7()` / `uuidv7()`, `.AsNoTracking()`, selective DTO projections, and `IEntityTypeConfiguration<T>` aligned.
   - **Timestamps & Schema Ownership:** Enforce `timestamptz` (`*_utc` on new tables and migrations only; preserve stable `created_at`/`updated_at` on the 37 pre-alignment tables unless explicitly migrated). Zero cross-schema FKs (except explicitly approved intra-team FKs inside `administration.*` catalogs).
   - **Hot Read Paths & Stored-Object Ceiling:** Inter-module calls occur in-process via narrow `Contracts` (`I*Reader`, `I*Gate`, `I*Coordinator`) or approved read-only `Views` / `Materialized Views` (`.HasNoKey().ToView(...)`) with zero circular dependencies. Restrict `Dapper`/SQL to latency-critical reads and short explicit `SELECT ... FOR UPDATE` hot spots; never dump general business workflows, external API calls, or notifications into PL/pgSQL.
   - **Events & Outbox:** Dispatch domain/integration events only after commit or via Transactional Outbox—never from triggers or pre-commit paths.

4. **SOLID, Documentation & Testing Hygiene:**
   - **Proportional SOLID (No Over-Fragmentation):** Apply SRP, OCP, LSP, ISP, and DIP according to each role's actual responsibility rather than forcing a uniform line cap across every file type:
     - _Application Handlers / Use Cases & Domain Services:_ Keep cohesive and focused (`<= 150–200` lines as a soft guide, not a rigid split trigger if extracting helpers only adds pass-through boilerplate).
     - _DTOs, Requests, Contracts, EF Core `Configurations/`, & Read/Write Repositories:_ May exceed 200 lines when naturally housing schemas, mappings, queries, or atomic data operations; split them only by distinct bounded capability or when a single method becomes hard to read/test (e.g., mixed auth + SQL + mapping in one block).
   - **Explicit Contracts & Anti-Bloat:** No generic `IRepository<T>` wrappers, no God classes mixing orchestration with transport/UI state, and no fat interfaces forcing no-op or `NotSupportedException` fakes.
   - **Concurrency, Async & Hygiene:** No `.Result`/`.Wait()`, mandatory `CancellationToken` on I/O, `.AsNoTracking()` on read queries, `DomainError` + `Result` for expected failures (`400/401/403/404/409/422/429/503`), `rowVersion` (`uint` <-> PostgreSQL `xmin` via `UseXminAsConcurrencyToken()`) on mutable APIs (`409 Conflict` on mismatch), `IOptions<T>` with `.ValidateDataAnnotations().ValidateOnStart()`, and zero PII/secrets/OTPs in logs.
   - **Documentation & Tests:** Mandatory XML Docs (`/// <summary>`) on all `Endpoints`, `*Request`, `*Dto`, public contracts in `BuildingBlocks`/`Contracts/`, and non-obvious domain rules (`<GenerateDocumentationFile>true</GenerateDocumentationFile>`); inline `//` comments explain _Why_ only. Tests live under `Hamoola-Backend/tests/` (`Hamoola.UnitTests`, `Hamoola.IntegrationTests`, `Hamoola.ArchitectureTests` including `.resx` parity checks) named `<MethodOrFeature>_<Scenario>_<ExpectedOutcome>`.

5. **Mandatory Endpoint Summary on Delivery:**
   - After every backend endpoint/feature implementation or update, ALWAYS provide a concise **Endpoint Summary** listing for each endpoint: `Method + Route` (`kebab-case`), `Auth / Roles / Permissions`, `Request / Query / rowVersion`, `Response DTO & Status/Error Codes`, and `DB / Concurrency / Audit` note

---

trigger: glob
globs: "Hamoola-Backend/**/\*.cs, Hamoola-Backend/**/\*.csproj"

---

# SYSTEM RULES: Hamoola-Backend Architecture Standard

Enforce an **In-Process Modular Monolith** built on **Clean Architecture**, **DDD**, **Schema-per-Module isolation**, and **Proportional Simplicity** (see [BACKEND_DESIGN_GUIDELINES.md](../../BACKEND_DESIGN_GUIDELINES.md)), aligned with the workspace-wide **Hybrid PostgreSQL 18 + EF Core 10 Governance** (`10-hybrid-postgresql-efcore-governance.md`) and Git branch gate (`00-main-branch-gate.md`).

1. **Unified Project Topology:**
   - `Hamoola.API`: Composition Root only (`AddBuildingBlocks`, `AddHamoolaJwtAuthentication`, `Add<Module>Module`, `Map<Module>ModuleEndpoints`, `AddProblemDetails`, `AddExceptionHandler<GlobalExceptionHandler>`, `UseExceptionHandler`, `UseRequestLocalization("en", "ar")`, `AddSwaggerGen` with XML Docs & `Accept-Language` filter). Never import `Modules.*.Infrastructure` or `DbContext` in `Program.cs`.
   - `launchSettings.json`: Keep `"launchBrowser": true` and `"launchUrl": "swagger"` in `Development` profiles.
   - `Hamoola.BuildingBlocks`: Domain-agnostic primitives only (`ApiResponse<T>`, `DomainError`/`ErrorKind`, `Result`/`Result<T>`, `EndpointResultMapper`, `SharedResource`, `ICurrentActorContext`, `HamoolaActorRoles`, narrow cross-module `Contracts/`, `Options/`, `TimeProvider`). Zero EF Core, Npgsql, Dapper, or `Hamoola.Modules.*` dependencies.
   - Isolated Modules (`Identity`, `Staff`, `Profiles`, `Verification`, `Administration`, plus `TransportRequests`, `Marketplace`, `Execution`, `Finance`): Autonomous Bounded Contexts.

2. **Inward Layer Dependencies (`APIs` -> `Application` <- `Infrastructure`, both -> `Domain`):**
   - `Domain/<SubArea>/`: Pure C# entities (`private set`, `Create(...)`, `Guid.CreateVersion7()`), value objects, enums, guards. Zero dependencies on EF Core, Npgsql, Dapper, ASP.NET Core, `HttpContext`, or outer layers.
   - `Application/`: `Abstractions/`, `Contracts/` (`I*Reader`, `I*Gate`, `I*Coordinator`), and `Features/<Area>/<Slice>/` (`CQRS-Lite` Handlers/Services). Zero references to `Infrastructure`, `APIs`, `HttpContext`, or `IFormFile`, and zero hardcoded user-facing strings.
   - `Infrastructure/Persistence/`: `<Module>DbContext`, `Configurations/`, `ReadModels/`, `Migrations/`, and `internal sealed` repositories/ACL clients.
   - `APIs/`: Thin Minimal API `*Endpoints` using `EndpointResultMapper`, `*Request` records, and `ICurrentActorContext`. Never inject `DbContext` or return `Domain` entities directly.

3. **Module, Data & Hybrid EF Core 10 + PostgreSQL 18 Governance:**
   - **Baseline Balance (85–90% EF Core 10):** Keep domain rules, workflows, state machines, cross-module contracts, `DbContext`-per-module, `Schema`-per-module isolation, `UseSnakeCaseNamingConvention()`, `Guid.CreateVersion7()` / `uuidv7()`, `.AsNoTracking()`, selective DTO projections, and `IEntityTypeConfiguration<T>` aligned.
   - **Timestamps & Schema Ownership:** Enforce `timestamptz` (`*_utc` on new tables and migrations only; preserve stable `created_at`/`updated_at` on the 37 pre-alignment tables unless explicitly migrated). Zero cross-schema FKs (except explicitly approved intra-team FKs inside `administration.*` catalogs).
   - **Hot Read Paths & Stored-Object Ceiling:** Inter-module calls occur in-process via narrow `Contracts` (`I*Reader`, `I*Gate`, `I*Coordinator`) or approved read-only `Views` / `Materialized Views` (`.HasNoKey().ToView(...)`) with zero circular dependencies. Restrict `Dapper`/SQL to latency-critical reads and short explicit `SELECT ... FOR UPDATE` hot spots; never dump general business workflows, external API calls, or notifications into PL/pgSQL.
   - **Events & Outbox:** Dispatch domain/integration events only after commit or via Transactional Outbox—never from triggers or pre-commit paths.

4. **SOLID, Documentation & Testing Hygiene:**
   - **Proportional SOLID (No Over-Fragmentation):** Apply SRP, OCP, LSP, ISP, and DIP according to each role's actual responsibility rather than forcing a uniform line cap across every file type:
     - _Application Handlers / Use Cases & Domain Services:_ Keep cohesive and focused (`<= 150–200` lines as a soft guide, not a rigid split trigger if extracting helpers only adds pass-through boilerplate).
     - _DTOs, Requests, Contracts, EF Core `Configurations/`, & Read/Write Repositories:_ May exceed 200 lines when naturally housing schemas, mappings, queries, or atomic data operations; split them only by distinct bounded capability or when a single method becomes hard to read/test (e.g., mixed auth + SQL + mapping in one block).
   - **Explicit Contracts & Anti-Bloat:** No generic `IRepository<T>` wrappers, no God classes mixing orchestration with transport/UI state, and no fat interfaces forcing no-op or `NotSupportedException` fakes.
   - **Concurrency, Async & Hygiene:** No `.Result`/`.Wait()`, mandatory `CancellationToken` on I/O, `.AsNoTracking()` on read queries, `DomainError` + `Result` for expected failures (`400/401/403/404/409/422/429/503`), `rowVersion` (`uint` <-> PostgreSQL `xmin` via `UseXminAsConcurrencyToken()`) on mutable APIs (`409 Conflict` on mismatch), `IOptions<T>` with `.ValidateDataAnnotations().ValidateOnStart()`, and zero PII/secrets/OTPs in logs.
   - **Documentation & Tests:** Mandatory XML Docs (`/// <summary>`) on all `Endpoints`, `*Request`, `*Dto`, public contracts in `BuildingBlocks`/`Contracts/`, and non-obvious domain rules (`<GenerateDocumentationFile>true</GenerateDocumentationFile>`); inline `//` comments explain _Why_ only. Tests live under `Hamoola-Backend/tests/` (`Hamoola.UnitTests`, `Hamoola.IntegrationTests`, `Hamoola.ArchitectureTests` including `.resx` parity checks) named `<MethodOrFeature>_<Scenario>_<ExpectedOutcome>`.

5. **Mandatory Endpoint Summary on Delivery:**
   - After every backend endpoint/feature implementation or update, ALWAYS provide a concise **Endpoint Summary** listing for each endpoint: `Method + Route` (`kebab-case`), `Auth / Roles / Permissions`, `Request / Query / rowVersion`, `Response DTO & Status/Error Codes`, and `DB / Concurrency / Audit` note

---

trigger: glob
globs: "Hamoola-Backend/**/\*.cs, Hamoola-Backend/**/\*.csproj"

---

# SYSTEM RULES: Hamoola-Backend Architecture Standard

Enforce an **In-Process Modular Monolith** built on **Clean Architecture**, **DDD**, **Schema-per-Module isolation**, and **Proportional Simplicity** (see [BACKEND_DESIGN_GUIDELINES.md](../../BACKEND_DESIGN_GUIDELINES.md)):

1. **Unified Project Topology:**
   - `Hamoola.API`: Composition Root only (`AddBuildingBlocks`, `AddHamoolaJwtAuthentication`, `Add<Module>Module`, `Map<Module>ModuleEndpoints`, `AddProblemDetails`, `AddExceptionHandler<GlobalExceptionHandler>`, `UseExceptionHandler`, `UseRequestLocalization("en", "ar")`, `AddSwaggerGen` with XML Docs & `Accept-Language` filter). Never import `Modules.*.Infrastructure` or `DbContext` in `Program.cs`.
   - `launchSettings.json`: Keep `"launchBrowser": true` and `"launchUrl": "swagger"` in `Development` profiles.
   - `Hamoola.BuildingBlocks`: Domain-agnostic primitives only (`ApiResponse<T>`, `DomainError`/`ErrorKind`, `Result`/`Result<T>`, `EndpointResultMapper`, `SharedResource`, `ICurrentActorContext`, `HamoolaActorRoles`, narrow cross-module `Contracts/`, `Options/`, `TimeProvider`). Zero EF Core, Npgsql, Dapper, or `Hamoola.Modules.*` dependencies.
   - Isolated Modules (`Identity`, `Staff`, `Profiles`, `Verification`, `Administration`, plus `TransportRequests`, `Marketplace`, `Execution`, `Finance`): Autonomous Bounded Contexts.
2. **Inward Layer Dependencies (`APIs` -> `Application` <- `Infrastructure`, both -> `Domain`):**
   - `Domain/<SubArea>/`: Pure C# entities (`private set`, `Create(...)`, `Guid.CreateVersion7()`), value objects, enums, guards. Zero dependencies on EF Core, Npgsql, Dapper, ASP.NET Core, `HttpContext`, or outer layers.
   - `Application/`: `Abstractions/`, `Contracts/` (`I*Reader`, `I*Gate`, `I*Coordinator`), and `Features/<Area>/<Slice>/` (`CQRS-Lite` Handlers/Services `<= 150–200` lines each). Zero references to `Infrastructure`, `APIs`, `HttpContext`, or `IFormFile`, and zero hardcoded user-facing strings.
   - `Infrastructure/Persistence/`: `<Module>DbContext`, `Configurations/`, `ReadModels/`, `Migrations/`, and `internal sealed` repositories/ACL clients.
   - `APIs/`: Thin Minimal API `*Endpoints` using `EndpointResultMapper`, `*Request` records, and `ICurrentActorContext`. Never inject `DbContext` or return `Domain` entities directly.
3. **Module & Data Isolation:**
   - Dedicated `DbContext`, PostgreSQL `Schema`, and `Migrations/` per module. Zero cross-schema `JOIN`s or cross-schema Foreign Keys (except explicitly approved intra-team FKs inside `administration.*` catalogs).
   - Inter-module calls occur in-process strictly via narrow contracts in `Hamoola.BuildingBlocks.Contracts` or `Application/Contracts` with zero circular dependencies.
4. **SOLID, Documentation & Testing Hygiene:**
   - Mandatory XML Docs (`/// <summary>`) on all `Endpoints`, `*Request`, `*Dto`, public contracts in `BuildingBlocks`/`Contracts/`, and non-obvious domain rules (`<GenerateDocumentationFile>true</GenerateDocumentationFile>`). Inline `//` comments explain _Why_ only.
   - No generic repositories (`IRepository<T>`), no God Classes (`> 200` lines), no `.Result`/`.Wait()`, mandatory `CancellationToken` on I/O, `.AsNoTracking()` on read queries, `DomainError` + `Result` for expected failures (`400/401/403/404/409/422/429/503`), `rowVersion` (`uint` <-> PostgreSQL `xmin`) on mutable APIs, `IOptions<T>` with `.ValidateDataAnnotations().ValidateOnStart()`, and zero PII/secrets/OTPs in logs.
   - Tests live under `Hamoola-Backend/tests/` (`Hamoola.UnitTests`, `Hamoola.IntegrationTests`, `Hamoola.ArchitectureTests` including `.resx` parity checks) named `<MethodOrFeature>_<Scenario>_<ExpectedOutcome>`.
5. **Mandatory Endpoint Summary on Delivery:**
   - After every backend endpoint/feature implementation or update, ALWAYS provide a concise **Endpoint Summary** listing for each endpoint: `Method + Route` (`kebab-case`), `Auth / Roles / Permissions`, `Request / Query / rowVersion`, `Response DTO & Status/Error Codes`, and `DB / Concurrency / Audit` notes.
