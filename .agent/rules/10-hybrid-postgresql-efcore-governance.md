# SYSTEM RULES: Hamoola Hybrid PostgreSQL 18 + EF Core 10 Governance

This workspace-wide rule governs **all database, PostgreSQL 18, and EF Core 10 work** across **every Hamoola module and developer** (`Identity`, `Staff`, `Profiles`, `Verification`, `Catalog`, `Administration`, `TransportRequests`, `Marketplace`, `Execution`, `Finance`, and future bounded contexts).

It is strictly neutral across teams and applies **without restriction to any database or EF Core topic**—including schemas, tables, columns, constraints, indexes, transactions, concurrency & locking, query tuning, `Dapper`/SQL hot paths, `Triggers`, `Functions`, `Stored Procedures`, `Views`, `Materialized Views`, `Partitioning`, `EF Core` mappings, `Migrations`, `Seeding`, and `Transactional Outbox`.

---

## 1. Core Architectural Baseline: The Hybrid (Homogeneous) Standard

1. **Application Domain & Business Rules (`85–90%` — C# / EF Core 10):**
   - Business rules, approval/rejection workflows, state machines, cross-module contracts (`I*Reader`, `I*Gate`, `I*Coordinator`), localized error keys (`DomainError` / `Result`), and post-commit domain/integration events live in C# (`Domain` & `Application`).
   - Use `.AsNoTracking()`, selective `DTO` projections (`.Select(...)`), and split queries where appropriate to prevent `ChangeTracker` and Cartesian bloat.
2. **Hot Read Paths & Analytical Models (`Dapper / Tuned SQL / Views / Materialized Views`):**
   - Latency-critical or high-volume read screens (e.g., session/token validation, KYC review queues, fleet matching, geospatial radar, KPI dashboards) may use tuned parameterized SQL or read-only PostgreSQL `Views`/`Materialized Views` mapped in EF Core via `.HasNoKey().ToView(...)`.
   - Read models must honor module boundaries and never introduce cross-module write coupling.
3. **High-Concurrency Atomic Hot Spots & Optimistic Concurrency (`xmin` / `FOR UPDATE`):**
   - **Optimistic Concurrency Standard:** Every mutable aggregate/request exposes `uint RowVersion` mapped to PostgreSQL's native `xmin` system column (`UseXminAsConcurrencyToken()`), serialized in HTTP `Request`/`Dto` contracts as `rowVersion` (`string?`) and returning `409 Conflict` (`Common.Concurrency.Conflict` / `Common.Concurrency.InvalidToken`) on mismatch.
   - **Pessimistic Atomic Guards:** Keep database locks short (`milliseconds`). Protect race-prone flows (token rotation & revocation, OTP consumption, verification claiming/decisions, awarding, wallet holds & double-entry ledger commits) with short explicit transactions, deterministic `SELECT ... FOR UPDATE`, and `Idempotency-Key`.
4. **PostgreSQL 18 Primitives Policy:**
   - **Primary Keys (`UUIDv7`):** Prefer `Guid.CreateVersion7()` in .NET or native `uuidv7()` in PostgreSQL 18 for B-Tree insert locality.
   - **Timestamps & Naming:** Enforce `snake_case` via `UseSnakeCaseNamingConvention()`. Use `timestamptz` for all timestamps—naming columns `*_utc` in all **new** tables and migrations (while keeping stable `created_at`/`updated_at` on the 37 pre-alignment tables untouched unless explicitly migrated).
   - **Constraints & Indexes:** Enforce invariants at the DB layer (`PK`, `FK`, `CHECK`, `Partial UNIQUE`, `B-Tree`, `GIN pg_trgm`, `GIST PostGIS`, `BRIN`).
   - **Triggers & Stored Procedures/Functions:** Never dump general business workflows, external API calls, or notifications into PL/pgSQL. Reserve Triggers for mechanical infrastructure (`Append-Only` audit/history/ledger immutability, `PostGIS` geometry sync), and reserve Functions for approved atomic hot paths.
   - **Transactional Outbox:** Dispatch domain/integration events **only after transaction commit** or via **Transactional Outbox**—never from triggers or pre-commit paths.
   - **Partitioning:** Apply time/range partitioning only when volume and retention genuinely justify it.
5. **Divide & Conquer (`فرّق تسد`) + Security & Isolation:**
   - Decompose database/EF Core work into small vertical slices (`Schema/Catalogs -> Core Aggregate -> Child Tables -> Indexes/Views -> Migrations -> Application/Outbox -> Tests`).
   - Never expose, log, or commit connection strings, credentials, passwords, OTPs, tokens, or PII.
   - Enforce `DbContext`-per-module and `Schema`-per-module isolation (zero cross-schema FKs except intra-`administration.*` catalog links).

---

## 2. Mandatory Agent Workflow for ANY Database or EF Core Task

1. **Step 1 — Inspect Live Database & Codebase First:** Check `00-main-branch-gate.md`, inspect the live `hamoola` database schemas/constraints/functions, and inspect the owning module's `Domain`, `<Module>DbContext`, `Configurations/`, `Migrations/`, and handlers.
2. **Step 2 — Analyze, Benchmark & Recommend Step-by-Step:** Present findings, hybrid PostgreSQL 18 + EF Core 10 rationale, and ordered slice plan, and obtain developer approval before DDL/migration changes.
3. **Step 3 — Execute Incrementally & Mirror 100% Across PostgreSQL and EF Core:** Sync `snake_case`, `timestamptz` (`*_utc` on new tables), `text + CHECK` enums, `uuidv7()`, `xmin` (`RowVersion`), `IEntityTypeConfiguration<T>`, and narrow `Infrastructure` adapters.
4. **Step 4 — Live Verification & Testing:** Apply migrations (`ON_ERROR_STOP=1` / `dotnet ef database update`), run rolled-back SQL checks, and run `dotnet build` + `dotnet test`.
5. **Step 5 — Mandatory Change & Verification Manifest on Handoff:** Report DB objects updated, complete categorized `file:///` manifest, and exact verified command/test outputs.
