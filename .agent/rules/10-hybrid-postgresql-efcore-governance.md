---
trigger: glob
globs: "**/Hamoola-Backend/**/*.cs, **/Hamoola-Backend/**/*.csproj, **/database-design/**/*.md, **/*.sql"
---

# SYSTEM RULES: Hamoola Hybrid PostgreSQL 18 + EF Core Governance

This rule governs **all PostgreSQL 18 and EF Core work** across **every Hamoola module and track** (`Administration`, `Identity`, `UserManagement`, `TransportRequests`, `Marketplace`, `Execution`, `Finance`, `Notifications`, and future bounded contexts)—covering schemas, tables, columns, constraints, indexes, transactions, concurrency/locking, `Dapper`/SQL hot paths, `Triggers`, `Functions`, `Views`, `Materialized Views`, `Partitioning`, `EF Core` mappings, `Migrations`, `Seeding`, and `Outbox` events.

---

## 1. Core Architectural Baseline: The Hybrid Standard

1. **Application Domain & Business Rules (`85–90%` — C# / EF Core):**
   - Business rules, state machines, cross-module contracts (`I*Reader`, `I*Gate`, `I*Coordinator`), localized validation (`Result` / `DomainError`), and post-commit events live in `Domain` & `Application`.
   - Use `.AsNoTracking()`, selective DTO projections (`.Select(...)`), and split queries where needed.
2. **Hot Read Paths & Analytical Models (`Dapper / Tuned SQL / Views / Materialized Views`):**
   - High-volume or latency-critical reads (session validation, KYC review queues, fleet matching, geospatial radar, KPI dashboards) may use tuned parameterized SQL or read-only PostgreSQL `Views`/`Materialized Views` mapped via `.HasNoKey().ToView(...)` without cross-module write coupling.
3. **High-Concurrency Atomic Hot Spots (`Short Transactions / Row Locks`):**
   - Keep locks short (`milliseconds`). Protect race-prone flows (token rotation, concurrent account approvals, atomic load awarding, escrow holds, double-entry ledger commits) with short explicit transactions, deterministic `SELECT ... FOR UPDATE`, `Idempotency-Key`, and EF Core `.IsConcurrencyToken()` (`xmin` mapped to API `rowVersion`).
4. **PostgreSQL 18 Primitives Policy (Evidence-Based Selection):**
   - **Primary Keys (`UUIDv7`):** Prefer native PostgreSQL 18 `uuidv7()` or `Guid.CreateVersion7()` in .NET.
   - **Constraints & Indexes:** Enforce invariants in DB (`PK`, `FK`, `CHECK`, partial `UNIQUE`, `B-Tree`, `GIN pg_trgm`, `GIST PostGIS`, `BRIN`).
   - **Triggers & Functions:** Never bury business workflows, external calls, or notifications in PL/pgSQL. Reserve triggers for mechanical invariants (`Append-Only` audit/ledger protection, `PostGIS` geometry sync, immutable snapshots), and functions for proven heavy set-based or atomic hot paths.
   - **Partitioning:** Apply only when genuine table volume and retention justify it—never prematurely.
5. **Divide & Conquer (`فرّق تسد`) + Pioneers Benchmarking:**
   - Decompose schema/EF tasks into small ordered vertical slices (Schema/Catalogs -> Core Aggregate -> Child Tables -> Indexes/Views -> Migrations -> Application/Events -> Tests) and benchmark against enterprise freight/FinTech best practices.
6. **Security & Test DB Isolation:**
   - Never expose/log/commit connection strings, credentials, or sensitive PII.
   - Enforce `DbContext`-per-module and `Schema`-per-module isolation (`ADR-DB-001`).
   - Never run destructive test seeds or leave synthetic test rows in the developer's active dev database—use isolated test databases or rolled-back transactions for automated test suites.

---

## 2. Mandatory 5-Step Workflow for ANY Database or EF Core Task

1. **Step 1 — Inspect Live DB, Code & Docs First:**
   - Check `00-main-branch-gate.md` before any file mutation.
   - Inspect the developer's configured PostgreSQL database (schemas, tables, constraints, indexes, triggers, views), the owning module's `Domain`/`Infrastructure`/`Migrations/`, and canonical `Hamoula-Load-Lifecycle/database-design/` docs.
2. **Step 2 — Analyze, Benchmark & Request Approval (Before DDL/Migrations):**
   - Present concise **Observed Findings**, **Recommended Hybrid Approach & Trade-offs**, and an ordered **Slice Plan** across PostgreSQL + EF Core.
   - Ask explicit developer approval **before** altering the database schema, migrations, or DB objects (and confirm undocumented cross-team DB boundaries per `00-workspace-boundaries.md` §3).
3. **Step 3 — Execute Incrementally & Mirror 100% Across PostgreSQL and EF Core:**
   - Keep `snake_case` (`UseSnakeCaseNamingConvention()`), `timestamptz` (`*_utc`), `text + CHECK` enums, `uuidv7()`, `IEntityTypeConfiguration<T>`, `.IsConcurrencyToken()`, and post-commit `Transactional Outbox` synchronized.
4. **Step 4 — Live Verification & Testing:**
   - Apply migrations cleanly (`ON_ERROR_STOP=1` / `dotnet ef database update`), verify constraints/indexes/concurrency/triggers via non-destructive rolled-back SQL checks or `IntegrationTests`, and run `dotnet build` + `dotnet test`.
5. **Step 5 — Mandatory Change & Verification Manifest:**
   - Conclude with: (1) Target DB & exact DB objects added/modified, (2) Complete file manifest grouped by layer (`Docs / SQL`, `Domain`, `Application`, `Infrastructure`, `Migrations`, `Tests`), and (3) Exact observed build/test/SQL results.
