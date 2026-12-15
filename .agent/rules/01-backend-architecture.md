---
trigger: glob
globs: "Hamoola-Backend/**/*.cs, Hamoola-Backend/**/*.csproj"
---

# SYSTEM RULES: Hamoola-Backend Architecture Standard

Enforce an **In-Process Modular Monolith** built on **Clean Architecture**, **DDD**, **Schema-per-Module isolation**, and **Proportional Complexity**:

1. **5-Project Topology:**
   - `Hamoola.API` (Composition Root only: host setup + `Add<Module>Module` & `Map<Module>ModuleEndpoints`; never import `Modules.*.Infrastructure` or `DbContext` in `Program.cs`).
   - `Hamoola.BuildingBlocks` (Domain-agnostic technical primitives only: `ApiResponse<T>`, `Result`/`Error`, `SharedResource`, `TimeProvider`; zero entities, business rules, or EF Core/Npgsql dependencies).
   - `Hamoola.<ModuleName>` (`UserManagement`, `Identity`, `Administration`, and future modules: autonomous Bounded Contexts).
2. **Inward Layer Dependencies (`APIs` -> `Application` <- `Infrastructure`, both -> `Domain`):**
   - `Domain`: Pure C# entities, aggregates, value objects, enums, guards, invariants. Zero dependencies on EF Core, Npgsql, ASP.NET Core, `HttpContext`, or outer layers.
   - `Application`: Feature-sliced use cases (`Application/Features/<Feature>/`), DTOs, and abstractions (`I*DbContext`, `I*Reader`, `I*Coordinator`). Zero references to `Infrastructure`, `APIs`, `HttpContext`, or `IFormFile`.
   - `Infrastructure`: `<ModuleName>DbContext`, EF configurations, `Persistence/Migrations/`, and `internal sealed` implementations of `Application` interfaces.
   - `APIs`: Thin endpoints/controllers mapping HTTP requests to `Application` DTOs. Never inject `DbContext` or return `Domain` entities directly.
3. **Module & Data Isolation:**
   - Dedicated `DbContext`, PostgreSQL `Schema`, and `Migrations/` per module. No cross-schema `JOIN`s or cross-schema Foreign Keys (unless authorized by an approved ADR).
   - Inter-module calls occur in-process strictly via narrow `Contracts` (`I*Reader`, `I*Gate`, `I*Coordinator`) with zero circular dependencies.
4. **SOLID & .NET Hygiene:**
   - No generic repositories (`IRepository<T>`), no empty placeholder directories, no `.Result`/`.Wait()`, mandatory `CancellationToken` on I/O, `.AsNoTracking()` on read queries, `Result`/`DomainError` for expected business errors (`400/404/409/422`), `IOptions<T>` with `.ValidateDataAnnotations().ValidateOnStart()`, and zero PII/secrets/OTPs in logs.
   - Tests live under `Hamoola-Backend/tests/` (`UnitTests`, `IntegrationTests`, `ArchitectureTests`) named `<MethodOrFeature>_<Scenario>_<ExpectedOutcome>`.
