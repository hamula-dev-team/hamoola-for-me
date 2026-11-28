# Hamoola Backend — Development Environment & Docker Standardization Guide

**Status:** Approved / Implemented on `Hamoola/Backend`  
**Target Framework:** `.NET 10` (`net10.0`) Modular Monolith (`Hamoola.slnx`)  
**Database Engine:** PostgreSQL 18 (`postgres:18-alpine`)

---

## 1. Executive Summary & Root-Cause Audit

Prior to this standardization, onboarding a new developer on `Hamoola-Backend` frequently failed at startup or during tests because runtime configuration depended on developer-specific local state rather than repository-managed templates and containers:

| Issue Identified in Audit | Root Cause | Standardized Fix |
| :--- | :--- | :--- |
| `UnauthorizedAccessException` (`C:\Users\shiha\Desktop\HamoolaStorage\identity-documents`) | Personal Windows desktop path hardcoded in `PhysicalStorageOptions.cs` and `Phase7ConcurrencyAndRestartIntegrationTests.cs` | Replaced with a cross-platform neutral default (`%LOCALAPPDATA%\Hamoola\storage\identity-documents` or `/app/storage/identity-documents` in Docker) plus empty-value guard |
| `InvalidOperationException: Missing required cryptographic key 'IdentitySecurity:OtpHmacKey'` | `ConfiguredKeyLoader.ResolveRequiredKey` intentionally fails closed when 5 required 256-bit keys are absent, and no generator script or `.env.example` existed | Added comprehensive `.env.example` and idempotent `scripts/setup-dev-secrets.{ps1,sh}` to generate random 256-bit Base64 keys into `.env` and `dotnet user-secrets` |
| Port `5432` vs `5434` ambiguity | Root monorepo `docker-compose.yml` used `5432` (`postgres:17`), whereas `Hamoola-Backend/CONTRIBUTING.md`, runtime modules, and all test suites standardized on **`5434`** (`postgres:18`) to avoid colliding with native local PostgreSQL | Standardized `Hamoola-Backend/docker-compose.yml` on **`postgres:18-alpine` (`5434:5432`)**, pre-creating `hamoola_dev`, `hamoola_test`, and `hamoola_unit_tests` |
| `TransportResourcesDbContextFactory` targeted `hamoola_test` | Design-time factory defaulted to the integration-test database instead of `hamoola_dev` | Updated all 4 module `IDesignTimeDbContextFactory` implementations to read `ConnectionStrings__DefaultConnection` / `HAMOOLA_MIGRATION_CONNECTION` and default to `hamoola_dev` on `5434` |
| Silent `5434` DB fallback in non-Dev environments | Module registrations fell back to a hardcoded dev connection string regardless of environment | Restricted the `localhost:5434` convenience fallback strictly to `Development` and `Testing`; Staging/Production now fail closed if `ConnectionStrings:DefaultConnection` is missing |
| Missing Backend Dockerization & `/health` endpoint | `Hamoola-Backend` had no `Dockerfile`, `.dockerignore`, `docker-compose.yml`, or unauthenticated `/health` probe | Added multi-stage `.NET 10` non-root `Dockerfile`, `.dockerignore`, full-stack `docker-compose.yml`, and `GET /health` endpoint |

---

## 2. Architecture & Configuration Precedence

Configuration follows standard ASP.NET Core 12-Factor precedence so both Docker containers and Visual Studio `F5` work side by side without modifying committed files:

1. **Process Environment Variables** (`docker-compose.yml` + `.env` using `__` hierarchy separators, e.g., `ConnectionStrings__DefaultConnection`, `IdentitySecurity__OtpHmacKey`) — highest precedence.
2. **`.NET User Secrets`** (`UserSecretsId: a6415c38-1c65-4733-8399-17949ddaf60a` in `Hamoola.API.csproj`, active in `Development`) — used automatically by Visual Studio `F5` and `dotnet run`.
3. **`appsettings.Development.json` / `appsettings.json`** — shared non-secret defaults.
4. **Neutral Code Defaults** (`PhysicalStorageOptions` local app-data path; `Development`/`Testing` `localhost:5434` fallback).

---

## 3. Inventory of Created & Modified Files

### Created Files (`Hamoola-Backend/`)
- `Dockerfile` — Multi-stage `.NET 10` build/publish (`sdk:10.0` -> `aspnet:10.0`), runs as non-root `$APP_UID`, prepares `/app/storage/identity-documents/temp`, exposes `8080`.
- `.dockerignore` — Excludes `bin/`, `obj/`, `.vs/`, `.git/`, `.env`, local storage folders, and logs from Docker build context.
- `docker-compose.yml` — Orchestrates `postgres` (`postgres:18-alpine`, container `hamoola-dev-pg`, port `5434:5432`, healthcheck, persistent volume `hamoola_pgdata`) and `api` (`hamoola-api-dev`, port `5223:8080`, persistent volume `hamoola_storage`).
- `docker/postgres/init-databases.sql` — Initializes `hamoola_test` and `hamoola_unit_tests` alongside primary `hamoola_dev` on first container volume initialization.
- `scripts/setup-dev-secrets.ps1` & `scripts/setup-dev-secrets.sh` — Cross-platform, idempotent setup scripts that create `.env` from `.env.example`, generate cryptographic 256-bit Base64 keys without echoing secrets to stdout, and sync secrets to `Hamoola.API` `dotnet user-secrets`.
- `scripts/apply-migrations.ps1` & `scripts/apply-migrations.sh` — Ordered EF Core migration runner across all 4 DbContexts (`ApplicationIdentityDbContext`, `UserManagementDbContext`, `AdministrationDbContext`, `TransportResourcesDbContext`).
- `.env.example` — Complete documented environment template with zero real secrets.
- `docs/DEVELOPMENT_ENVIRONMENT_AND_DOCKER_STANDARDIZATION.md` — This guide.

### Modified Files (`Hamoola-Backend/`)
- `.gitignore` — Added `storage/`, `**/storage/`, `HamoolaStorage/`, `*.db`, `*.sqlite*` (`.env` was already ignored).
- `Backend/BuildingBlocks/Storage/PhysicalStorageOptions.cs` — Replaced personal path with cross-platform `ResolveDefaultStorageRootPath()` and guarded `RootPath` setter against null/whitespace overrides.
- `Backend/Hamoola.API/Program.cs` — Added `app.MapGet("/health", () => Results.Ok(new { status = "Healthy" })).AllowAnonymous();`.
- `Backend/Modules/Identity/Infrastructure/IdentityModuleExtensions.cs` & `ApplicationIdentityDbContextFactory.cs`
- `Backend/Modules/UserManagement/Infrastructure/UserManagementModuleExtensions.cs` & `UserManagementDbContextFactory.cs`
- `Backend/Modules/Administration/Infrastructure/AdministrationModuleExtensions.cs` & `AdministrationDbContextFactory.cs`
- `Backend/Modules/TransportResources/ModuleRegistration.cs` & `Infrastructure/TransportResourcesDbContextFactory.cs`
- `Backend/tests/Hamoola.Api.IntegrationTests/Phase7/Phase7ConcurrencyAndRestartIntegrationTests.cs` — Removed unused hardcoded `C:\Users\shiha\...` constant.

---

## 4. Connection Strings & Port Standardization (`5434` vs `5432`)

| Context | Host | Port | Database |
| :--- | :--- | :--- | :--- |
| **API inside Docker Compose** (`api` -> `postgres`) | `postgres` | `5432` | `hamoola_dev` |
| **Visual Studio `F5` / `dotnet run` -> Docker Postgres** | `localhost` | `5434` | `hamoola_dev` |
| **EF Core CLI Migrations (`apply-migrations.{ps1,sh}`)** | `localhost` | `5434` | `hamoola_dev` (configurable) |
| **Integration Tests (`Hamoola.Api.IntegrationTests`)** | `localhost` | `5434` | `hamoola_test` (`hamoola_dev` explicitly blocked by safety guards) |
| **DB-Backed Unit Tests (`*.Tests`)** | `localhost` | `5434` | `hamoola_unit_tests` (`hamoola_dev` explicitly blocked by safety guards) |
| **Optional Native Windows PostgreSQL** | `localhost` | `5432` | Custom via `dotnet user-secrets` / `-Port 5432` |

Docker internal container networking uses `Host=postgres;Port=5432` because both containers share the Compose bridge network; host processes (Visual Studio `F5`, EF CLI, `dotnet test`) connect through the published host port **`5434`** so a native local PostgreSQL server on `5432` never conflicts.

---

## 5. Required Cryptographic Keys

`ConfiguredKeyLoader.ResolveRequiredKey` enforces 32-byte (256-bit) Base64 keys at startup. Running `./scripts/setup-dev-secrets.ps1` (or `.sh`) generates all missing keys automatically without printing them to console logs:

**Required (startup fails if missing):**
- `IdentitySecurity:OtpHmacKey`
- `IdentitySecurity:OtpEncryptionKey`
- `IdentitySecurity:ProvisioningHmacKey`
- `RegistrationSecurity:HmacKey`
- `RegistrationSecurity:EncryptionKey`

**Recommended in Development (prevents token/presigned URL invalidation on restart):**
- `IdentityTokens:SigningKey`
- `DocumentSecurity:PresignedUrlHmacKey`

---

## 6. Daily Developer Workflows

### First-Time Setup (Run Once per Developer Machine)

```powershell
cd Hamoola-Backend

# 1. Generate .env and populate dotnet user-secrets with random 256-bit keys
powershell -ExecutionPolicy Bypass -File ./scripts/setup-dev-secrets.ps1
```

*(Linux/macOS: `bash ./scripts/setup-dev-secrets.sh`)*

### Option A — Full Docker Compose (PostgreSQL + Hamoola.API)

```powershell
cd Hamoola-Backend
docker compose up --build -d
docker compose ps
```

- Start DB -> apply migrations from host:
  ```powershell
  powershell -ExecutionPolicy Bypass -File ./scripts/apply-migrations.ps1
  ```
- API endpoint: `http://localhost:5223`
- Health check: `GET http://localhost:5223/health` -> `200 OK` `{"status":"Healthy"}`
- Stop cleanly without losing data: `docker compose down` (keeps `hamoola_pgdata` and `hamoola_storage` volumes).

### Option B — Visual Studio `F5` with Docker PostgreSQL (Recommended for Debugging)

```powershell
cd Hamoola-Backend

# 1. Start only PostgreSQL on localhost:5434
docker compose up -d postgres

# 2. Ensure dev secrets & connection string (localhost:5434) exist in dotnet user-secrets
powershell -ExecutionPolicy Bypass -File ./scripts/setup-dev-secrets.ps1

# 3. Apply migrations for all 4 modules
powershell -ExecutionPolicy Bypass -File ./scripts/apply-migrations.ps1
```

Then open `Hamoola.slnx` in Visual Studio and press **F5** with `Hamoola.API` as the startup project.

### Option C — Visual Studio `F5` with Existing Native PostgreSQL (`5432`)

Pass custom connection parameters without editing repository files:

```powershell
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=hamoola_dev;Username=hamoola_dev;Password=<YOUR_PASSWORD>;" --project Backend/Hamoola.API/Hamoola.API.csproj
powershell -ExecutionPolicy Bypass -File ./scripts/apply-migrations.ps1 -Database hamoola_dev -Port 5432 -Username hamoola_dev -Password "<YOUR_PASSWORD>"
```

### Option D — Running Full Automated Tests

Tests require the Docker PostgreSQL container (`localhost:5434`) with `hamoola_test` and `hamoola_unit_tests`:

```powershell
cd Hamoola-Backend
docker compose up -d postgres
dotnet test Hamoola.slnx
```

---

## 7. Multi-Module EF Core Migrations Reference

Because `Hamoola` uses schema-isolated DbContexts within a single PostgreSQL database, migrations must target each context explicitly (automated by `scripts/apply-migrations.{ps1,sh}`):

1. `ApplicationIdentityDbContext` (`Backend/Modules/Identity/Hamoola.Identity.csproj`)
2. `UserManagementDbContext` (`Backend/Modules/UserManagement/Hamoola.UserManagement.csproj`)
3. `AdministrationDbContext` (`Backend/Modules/Administration/Hamoola.Administration.csproj`)
4. `TransportResourcesDbContext` (`Backend/Modules/TransportResources/Hamoola.TransportResources.csproj`)

Note: Modules `Communication`, `Finance`, `OffersAgreements`, `Support`, `TransportRequests`, and `Trips` currently have no EF Core DbContext migrations.

---

## 8. Verification Results Observed on This Workstation

Verification was performed honestly against the actual state of this workstation after the final edits:

- **Idempotent Secret Script (`setup-dev-secrets.ps1 -SkipUserSecrets`):** Passed — generated 7 keys on first run into gitignored `.env`, generated 0 keys on second run, zero secret values printed to console, `git check-ignore -v Hamoola-Backend/.env` confirmed `.env` is ignored.
- **Compose Schema Validation (`docker compose -f Hamoola-Backend/docker-compose.yml config --quiet`):** Exit code `0`.
- **Solution Build (`dotnet build Hamoola-Backend/Hamoola.slnx -c Release --no-restore -p:NuGetAudit=false`):** **0 Errors** across all 16 projects (offline NuGet vulnerability audit emitted `warning NU1900` because `api.nuget.org` is unreachable from this environment; `Debug` build showed `MSB3027` file lock only when `Hamoola.API` was simultaneously debugging inside Visual Studio).
- **EF Core Migrations (`apply-migrations.ps1` against native PG18 `localhost:5432` `hamoola_dev`):** Exit code `0` across all 4 modules (`Identity`, `UserManagement`, `Administration`, `TransportResources`).
- **Live API Startup & Neutral Storage Smoke Test (`Hamoola.API.dll`, `Development`, `--Storage:RootPath=` empty fallback):** `GET http://127.0.0.1:5231/health` returned **HTTP `200`** with body `{"status":"Healthy"}`, and neutral storage directory `%LOCALAPPDATA%\Hamoola\storage\identity-documents` was created cleanly without errors.
- **Automated Tests (after final C# edit, `-c Release --no-build`):**
  - `Hamoola.Identity.Tests`: **91 passed**, 4 failed (all 4 failed with `Failed to connect to 127.0.0.1:5434`).
  - `Hamoola.UserManagement.Tests`: **124 passed**, 110 failed (all 110 DB-backed tests failed due to `127.0.0.1:5434` unavailable; 17/18 `PhysicalDocumentStorageTests` and 3/3 `ArchitectureTests` passed).
  - `Hamoola.Administration.Tests`: **44 passed**, 11 failed (all 11 failed with `Failed to connect to 127.0.0.1:5434`; 2/2 `ArchitectureTests` passed).
  - `Hamoola.Api.IntegrationTests` (baseline prior to final null-guard line in `PhysicalStorageOptions.cs`): **4 passed**, 206 failed (all 206 failed due to `127.0.0.1:5434` unavailable).
- **Pending Host Verification (Blocked by Local Environment State):** Docker Desktop engine (`dockerDesktopLinuxEngine`) was stopped during this session (`500 Internal Server Error`), and internet access to `api.nuget.org` was unavailable. Once Docker Desktop is started with network access, run `docker compose up --build -d` and `dotnet test Hamoola.slnx` to confirm full container build/boot and 100% Postgres-backed integration tests on port `5434`.

---

## 9. Troubleshooting

| Symptom | Cause | Resolution |
| :--- | :--- | :--- |
| `docker info` / `docker compose up` returns `500 Internal Server Error ... dockerDesktopLinuxEngine` | Docker Desktop daemon is not running | Launch Docker Desktop and wait until Engine status is green |
| `MSB3027: The file is locked by "Microsoft Visual Studio ... Hamoola.API"` during CLI `dotnet build` | `Hamoola.API` is actively running under Visual Studio debugger (`F5`) | Stop debugging (`Shift+F5`) before running Debug CLI builds, or build `-c Release` |
| `Failed to connect to 127.0.0.1:5434` in tests or migrations | `hamoola-dev-pg` container is not running on port `5434` | Run `docker compose up -d postgres` inside `Hamoola-Backend/` |
| `warning NU1900: Unable to load the service index for source https://api.nuget.org/v3/index.json` | Offline environment or firewall blocking NuGet vulnerability metadata | Informational warning when packages are cached locally; pass `-p:NuGetAudit=false` locally if offline |
| `HAMOOLA_TEST_CONNECTION` / `hamoola_dev` `SAFETY GUARD` exception in tests | Attempted to point integration/unit tests at `hamoola_dev` | Always let tests target `hamoola_test` and `hamoola_unit_tests` on `5434` |
