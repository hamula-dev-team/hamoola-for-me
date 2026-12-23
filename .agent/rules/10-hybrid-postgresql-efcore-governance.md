---
trigger: glob
globs: "**/Hamoola-Backend/**/*.cs, **/Hamoola-Backend/**/*.csproj, **/database-design/**/*.md, **/*.sql"
---

# SYSTEM RULES: Hamoola Hybrid PostgreSQL 18 + EF Core Governance

This rule governs **all PostgreSQL 18 and EF Core work** across **every Hamoola module and track** (`Administration`, `Identity`, `UserManagement`, `TransportRequests`, `Marketplace`, `Execution`, `Finance`, `Notifications`, and future bounded contexts)—covering schemas, tables, columns, constraints, indexes, transactions, concurrency/locking, `Dapper`/SQL hot paths, `Triggers`, `Functions`, `Views`, `Materialized Views`, `Partitioning`, `EF Core` mappings, `Migrations`, `Seeding`, and `Outbox` events.

---

## 1. Core Architectural Baseline: The Hybrid Standard

1. **Application Domain & Business Rules (`85–90%` — C# / EF Core):**
   - Business rules, approval/rejection workflows, state machines, cross-module contracts (`I*Reader`, `I*Gate`, `I*Coordinator`), localized validation (`Result` / `DomainError`), and post-commit events live in `Domain` & `Application`.
   - Use `.AsNoTracking()`, selective DTO projections (`.Select(...)`), and split queries where appropriate to prevent `ChangeTracker` and Cartesian bloat.
2. **Hot Read Paths & Analytical Models (`Dapper / Tuned SQL / Views / Materialized Views`):**
   - High-volume or latency-critical reads (session validation, KYC review queues, fleet matching, geospatial radar, KPI dashboards) may use tuned parameterized SQL or read-only PostgreSQL `Views`/`Materialized Views` mapped via `.HasNoKey().ToView(...)` without cross-module write coupling.
3. **High-Concurrency Atomic Hot Spots (`Short Transactions / Row Locks / Targeted Atomic Operations`):**
   - Keep locks short (`milliseconds`). Protect race-prone flows (token rotation & session revocation, concurrent account approvals, atomic load awarding, escrow holds, double-entry ledger commits) with short explicit transactions, deterministic `SELECT ... FOR UPDATE`, `Idempotency-Key`, and EF Core `.IsConcurrencyToken()` (`xmin` mapped to API `rowVersion`).
   - Atomic DB functions or single-round-trip SQL batches are appropriate on proven contention hot paths when they safely minimize round-trip lock time without hiding business rules inside DB scripts.
4. **PostgreSQL 18 Primitives Policy (Evidence-Based Selection):**
   - **Primary Keys (`UUIDv7`):** Prefer native PostgreSQL 18 `uuidv7()` or `Guid.CreateVersion7()` in .NET for B-Tree insert locality.
   - **Constraints & Indexes:** Enforce invariants at the DB layer (`PK`, `FK`, `CHECK`, partial `UNIQUE`, `B-Tree`, `GIN pg_trgm`, `GIST PostGIS`, `BRIN`).
   - **Triggers & Functions:** Never bury business workflows, external API calls, or notifications in PL/pgSQL. Reserve triggers for mechanical infrastructure (`Append-Only` audit/ledger protection, `PostGIS` geometry sync, immutable snapshots), and functions for proven heavy set-based or atomic hot paths.
   - **Partitioning:** Apply time/range partitioning only when table volume and retention genuinely justify it—never prematurely on small/medium tables.
5. **Divide & Conquer (`فرّق تسد`) + Pioneers Benchmarking:**
   - Decompose schema/EF tasks into small, verifiable vertical slices (Schema/Catalogs -> Core Aggregate -> Child Tables -> Indexes/Views -> Migrations -> Application/Events -> Tests) and benchmark options with trade-offs against enterprise freight/FinTech best practices.
6. **Security, Module & Test DB Isolation:**
   - Never expose, log, or commit connection strings, credentials, OTPs, tokens, or sensitive PII.
   - Enforce `DbContext`-per-module and `Schema`-per-module isolation (`ADR-DB-001` allows cross-schema FKs `ON DELETE RESTRICT` only toward approved static `administration.*` catalogs).
   - Never run destructive test seeds or leave synthetic test rows in the developer's active dev database—use isolated test databases or rolled-back transactions for automated test suites.

---

## 2. Mandatory 5-Step Workflow for ANY Database or EF Core Task

1. **Step 1 — Inspect Live DB, Code & Docs First:**
   - Check `.agent/rules/00-main-branch-gate.md` before any file mutation.
   - Discover the developer's configured PostgreSQL database (never assume another developer's DB name) and inspect existing schemas, tables, columns, constraints, indexes, triggers, functions, and views, along with the owning module's `Domain`/`Infrastructure`/`Migrations/` and canonical `Hamoula-Load-Lifecycle/database-design/` docs.
2. **Step 2 — Analyze, Benchmark & Request Approval (Before DDL/Migrations):**
   - Present concise **Observed Findings**, **Recommended Hybrid Approach & Trade-offs** (including why rejected alternatives are inferior), and an ordered **Slice Plan** across PostgreSQL + EF Core.
   - Ask explicit developer approval **before** altering the database schema, migrations, or DB objects (and confirm undocumented cross-team DB boundaries per `00-workspace-boundaries.md` §2).
3. **Step 3 — Execute Incrementally & Mirror 100% Across PostgreSQL and EF Core:**
   - Keep `snake_case` (`UseSnakeCaseNamingConvention()`), `timestamptz` (`*_utc`), `text + CHECK` enums, `uuidv7()`, `IEntityTypeConfiguration<T>`, `.IsConcurrencyToken()`, and `Domain` immutability (`Append-Only` tables) synchronized.
   - Encapsulate tuned SQL/Dapper/atomic calls inside `Infrastructure` implementations behind `Application` interfaces; dispatch domain/integration events **only after transaction commit** or via **Transactional Outbox**—never from triggers or pre-commit paths.
4. **Step 4 — Live Verification & Testing:**
   - Apply migrations cleanly (`ON_ERROR_STOP=1` / `dotnet ef database update`), verify constraints/indexes/concurrency/triggers via non-destructive rolled-back SQL checks or `IntegrationTests`, and run `dotnet build` + `dotnet test`.
5. **Step 5 — Mandatory Change & Verification Manifest:**
   - Conclude with: (1) Target DB & exact DB objects added/modified, (2) Complete clickable file manifest grouped by layer (`Docs / SQL`, `Domain`, `Application`, `Infrastructure`, `Migrations`, `Tests`), and (3) Exact observed build/test/SQL results.

---

## 3. Universal Developer Checklist
- [ ] Active PostgreSQL DB, module EF mappings, and canonical `database-design/` docs inspected before proposing changes.
- [ ] Task decomposed cleanly (`Divide & Conquer`) with benchmarked Hybrid PostgreSQL 18 + EF Core rationale.
- [ ] Explicit developer approval obtained before schema/DB/migration execution (and cross-team contracts confirmed).
- [ ] PostgreSQL changes mirrored 100% in `Domain`, `IEntityTypeConfiguration<T>`, queries, and post-commit/Outbox events.
- [ ] Test DB isolation preserved and final handoff includes complete file manifest + real verified outputs.
