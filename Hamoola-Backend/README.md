# Hamoola Backend (`Hamoola-Backend`)

Hamoola is a logistics and transportation platform. This directory is the `.NET 10` (`net10.0`) modular monolith backend developed inside `HamoolaProject` (on isolated branch `Hamoola/Backend` and aggregated into `main`) alongside the three sibling client workspaces:

- **Mobile:** Flutter and Dart at `../Mobile/hamoola-mobile`
- **Transport Office Web:** React, TypeScript, and Vite at `../OfficeWeb/hamoola-office-web`
- **Administration Web:** React, TypeScript, and Vite at `../AdminWeb/hamoola-admin-web`

---

## Architecture & Solution Layout (`Hamoola.slnx` — 16 Projects)

- **Host API:** `Backend/Hamoola.API/Hamoola.API.csproj` (`Program.cs`, Swagger JWT Bearer, rate limiting, bilingual localization `en`/`ar`, MVC controllers + Minimal API endpoints)
- **Shared Technical Kernel:** `Backend/BuildingBlocks/Hamoola.BuildingBlocks.csproj` (cross-module contracts, `ApiResponse<T>`, `ConfiguredKeyLoader`, `SharedResource` localization, `PhysicalStorageEngine`)
- **4 Implemented Modules** (PostgreSQL via EF Core, isolated schema & `DbContext` per module, **56 tables** and **17 migrations** across `identity`, `user_management`, `administration`, `transport_resources`):
  1. `Identity` (`identity` schema, 3 migrations) — see [Identity Module Reference](../docs/architecture/identity/identity-module-reference.md)
  2. `UserManagement` (`user_management` schema, 8 migrations)
  3. `Administration` (`administration` schema, 5 migrations)
  4. `TransportResources` (`transport_resources` schema, 1 migration)
- **6 Skeleton Modules** (not yet implemented):
  - `Support`: referenced by `Hamoola.API`, contains `ModuleRegistration.cs` with `// TODO:` stubs only.
  - `Communication`, `Finance`, `OffersAgreements`, `TransportRequests`, `Trips`: empty `Class1.cs` placeholders in `Hamoola.slnx`, not referenced by `Hamoola.API`.
- **4 Test Projects:**
  - `Backend/tests/Hamoola.Identity.Tests/Hamoola.Identity.Tests.csproj` (includes `IdentityArchitectureTests`)
  - `Backend/tests/Hamoola.UserManagement.Tests/Hamoola.UserManagement.Tests.csproj` (includes `UserManagementArchitectureTests`)
  - `Backend/tests/Hamoola.Administration.Tests/Hamoola.Administration.Tests.csproj` (includes `AdministrationArchitectureTests`)
  - `Backend/tests/Hamoola.Api.IntegrationTests/Hamoola.Api.IntegrationTests.csproj`

---

## Build, Run & Test

From the `Hamoola-Backend/` directory (or adjust solution/project paths when running from the parent repo root):

```powershell
dotnet build Hamoola.slnx
dotnet test Hamoola.slnx --no-build
dotnet run --project Backend/Hamoola.API/Hamoola.API.csproj
```

For local PostgreSQL development/test database isolation (`hamoola_dev`, `hamoola_test`, `hamoola_unit_tests`) and required `dotnet user-secrets` keys, see [CONTRIBUTING.md](./CONTRIBUTING.md).

---

## Documentation

- **Backend Guides:** [AGENTS.md](./AGENTS.md) | [CONTRIBUTING.md](./CONTRIBUTING.md) | [Docker & Dev Environment Standardization](docs/DEVELOPMENT_ENVIRONMENT_AND_DOCKER_STANDARDIZATION.md)
- **Backend Workflow & Git Process:**
  - [Backend Feature Workflow](docs/agile-scrum/backend-feature-workflow.md)
  - [Backend Agent Guide](docs/ai/backend-agent-guide.md)
  - [Unified Branching Strategy](../docs/git/branching-strategy.md)
  - [Daily Git & Worktree Workflow](../docs/git/development-workflow.md)
  - [Issues & Pull Requests](docs/github/issues-and-pull-requests.md)
- **Canonical Backend Architecture (Parent Repo `docs/`):**
  - [Module Boundaries](../docs/architecture/module-boundaries.md)
  - [Module Folder Structure Standard](../docs/architecture/module-folder-structure-standard.md)
  - [Identity Module Reference](../docs/architecture/identity/identity-module-reference.md)
