---
trigger: always_on
---

# SYSTEM RULES: Hamoola Hybrid PostgreSQL 18 + EF Core Governance

This workspace-wide rule governs **all database, PostgreSQL 18, and EF Core work** across **every Hamoola module and developer** (including `Identity`, `UserManagement`, `Administration` , and future bounded contexts).

It is strictly neutral across teams and applies **without restriction to any database or EF Core topic**—including schemas, tables, columns, constraints, indexes, transactions, concurrency & locking, query tuning, `Dapper`/SQL hot paths, `Triggers`, `Functions`, `Stored Procedures`, `Views`, `Materialized Views`, `Partitioning`, `EF Core` mappings, `Migrations`, `Seeding`, and `Domain Events / Outbox`.

---

## 1. Core Architectural Baseline: The Hybrid (Homogeneous) Standard

Every persistence decision balances **raw database speed/safety**, **clean C# maintainability**, **module isolation**, and **long-term scalability**:

1. **Application Domain & Business Rules (`85–90%` — C# / EF Core):**
   - Business rules, approval/rejection workflows, state machines, cross-module contracts (`I*Reader`, `I*Gate`, `I*Coordinator`), localized Arabic/English validation errors (`Result` / `DomainError`), and post-commit domain/integration events live in C# (`Domain` & `Application`).
   - Use `.AsNoTracking()`, selective `DTO` projections (`.Select(...)`), and split queries where appropriate to prevent `ChangeTracker` and Cartesian bloat.
2. **Hot Read Paths & Analytical Models (`Dapper / Tuned SQL / Views / Materialized Views`):**
   - Latency-critical or high-volume read screens (e.g., session/token validation, KYC review queues, fleet matching, geospatial radar, KPI dashboards) may use tuned parameterized SQL or read-only PostgreSQL `Views`/`Materialized Views` mapped in EF Core via `.HasNoKey().ToView(...)`.
   - Read models must honor module boundaries (`ADR-DB-001`) and never introduce cross-module write coupling.
3. **High-Concurrency Atomic Hot Spots (`Short Transactions / Row Locks / Targeted Atomic Operations`):**
   - Keep database locks short (`milliseconds`). Protect race-prone flows (e.g., token rotation & session revocation, concurrent account approval/rejection, atomic awarding, wallet holds & double-entry ledger commits) with short explicit transactions, deterministic `SELECT ... FOR UPDATE`, `Idempotency-Key`, and EF Core `.IsConcurrencyToken()` optimistic concurrency.
   - Atomic DB functions/single-round-trip SQL batches are appropriate on proven contention hot paths when they safely minimize round-trip lock time without hiding business rules inside DB scripts.
4. **PostgreSQL 18 Primitives Policy (Evidence-Based Selection):**
   - **Primary Keys (`UUIDv7`):** Prefer sequential `uuidv7()` (native in PostgreSQL 18) or `Guid.CreateVersion7()` in .NET for B-Tree insert locality.
   - **Constraints & Indexes:** Always enforce invariants at the DB layer (`PK`, `FK`, `CHECK`, `Partial UNIQUE`, `B-Tree`, `GIN pg_trgm`, `GIST PostGIS`, `BRIN`).
   - **Triggers & Stored Procedures/Functions:** Never dump general business workflows, external API calls, or notifications into PL/pgSQL. Reserve Triggers for mechanical infrastructure (`Append-Only` audit/history/ledger protection, `PostGIS` geometry sync, immutable snapshots), and reserve Functions/Procedures for heavy set-based operations or approved atomic hot paths.
   - **Partitioning:** Apply time/range partitioning only when table volume and retention needs genuinely justify it—never prematurely on small/medium tables.
5. **Divide & Conquer (`فرّق تسد`) + Pioneers Benchmarking:**
   - Never redesign entire schemas or all tables in one giant risky leap. Decompose complex database/EF Core tasks into small, independent, verifiable vertical slices (dependency order: Schema/Catalogs -> Core Aggregate -> Child Tables -> Indexes/Views -> Migrations -> Application/Events -> Tests).
   - Actively evaluate and recommend the best solution based on **Hamoola's pioneering scale requirements**, **comparable enterprise freight/FinTech/identity platforms**, and **industry best practices**—proposing concrete options with trade-offs rather than accepting suboptimal patterns silently.
6. **Security & Isolation:**
   - Never expose, log, or commit connection strings, credentials, passwords, OTPs, tokens, or sensitive PII.
   - Enforce `DbContext`-per-module and `Schema`-per-module isolation (`ADR-DB-001` allows Cross-Schema FKs only toward approved static `administration.*` catalogs).

---

## 2. Mandatory Agent Workflow for ANY Database or EF Core Task

Whenever **any Hamoola developer** works with Antigravity on **anything related to PostgreSQL or EF Core** (new tables, schema edits, EF configurations, queries, indexes, constraints, triggers, functions, procedures, views, partitioning, migrations, performance tuning, or persistence events), follow these 5 steps:

### Step 1: Inspect the Live Database & Codebase First (Zero Assumptions)

1. **Branch Gate:** Check `.agent/rules/00-main-branch-gate.md` before creating, modifying, or deleting any file.
2. **Inspect Target PostgreSQL Database:** Discover the developer's active database from project configuration/environment (e.g., `hamoola` or their active local/test DB—never assume another developer's DB name or leak secrets) and inspect existing schemas, tables, columns, constraints, indexes, triggers, functions, views, and PostgreSQL capabilities.
3. **Inspect Module Code & Canonical Docs:** Read the owning module's `Domain` entities, `<Module>DbContext`, `IEntityTypeConfiguration<T>`, `Migrations/`, `Application` handlers/events, and canonical `database-design/` docs.

### Step 2: Analyze, Benchmark & Recommend Step-by-Step (Divide & Conquer + Developer Gate)

Before executing DDL, migrations, or persistence edits, present a concise **Findings & Architectural Recommendation**:

1. **What Was Observed:** Exact summary of existing DB structures, EF Core mappings, and any gaps, bottlenecks, or conflicts found.
2. **Optimal Choice & Industry Rationale:** Proactively select and recommend the best hybrid PostgreSQL + EF Core design for this specific slice based on **Hamoola's needs**, **similar pioneering systems**, and **PostgreSQL 18 / EF Core best practices** (covering whichever topics apply—tables, indexes, concurrency, queries, triggers, functions, views, partitioning, or events—and briefly explaining why rejected alternatives are inferior).
3. **Step-by-Step Slice Plan (`Divide & Conquer`) + EF Core Reflection:** Break implementation into clear ordered steps across PostgreSQL and EF Core (`Entities`, `IEntityTypeConfiguration<T>`, `Migrations`, `Application` queries/commands, `Outbox`/events).
4. **Explicit Developer Approval:** Ask the developer whether they agree before modifying the database schema, migrations, or introducing/altering DB objects.

### Step 3: Execute Incrementally & Mirror 100% Across PostgreSQL and EF Core

Once approved, execute one slice at a time while keeping PostgreSQL and `.NET / EF Core` cleanly synchronized:

1. **PostgreSQL / Migration Sync:** Maintain `snake_case` naming (`UseSnakeCaseNamingConvention()`), `timestamptz` (`*_utc`), `text + CHECK` enums, `uuidv7()`, and `ADR-DB-001` boundaries.
2. **EF Core Alignment (`Infrastructure`):**
   - Keep `Domain` entities (`PascalCase`) and `IEntityTypeConfiguration<T>` aligned with every column, nullability, default, `.HasConversion<string>()`, `.IsConcurrencyToken()`, index, constraint, or `.HasNoKey().ToView(...)`.
   - Enforce immutability in domain design for `Append-Only` tables.
3. **Application Queries, Atomic Operations & Events (`Application`):**
   - Encapsulate tuned SQL/Dapper/atomic calls inside narrow `Infrastructure` implementations behind `Application` interfaces.
   - Dispatch domain/integration events **only after transaction commit** or via **Transactional Outbox**—never from triggers or pre-commit paths.

### Step 4: Live Verification & Testing

1. Apply SQL/EF Core Migrations cleanly (`ON_ERROR_STOP=1` / `dotnet ef database update`) on the verified target/test database.
2. Verify constraints, concurrency tokens, query plans/indexes, triggers, views, or functions via non-destructive rolled-back SQL checks or automated integration tests.
3. Run `dotnet build` and relevant `dotnet test` suites (unit, integration, architecture tests) when backend code is present or changed, reporting exact observed results.

### Step 5: Mandatory Change & Verification Manifest on Handoff

Every final response for a database or EF Core task **MUST** conclude with:

1. **Database & Objects Summary:** Target database inspected/updated, schemas touched, and exact DB objects added or modified.
2. **Complete File Manifest:** Clickable links to every file **created, modified, or deleted** grouped cleanly (`Docs / SQL`, `Domain`, `Application`, `Infrastructure`, `Migrations`, `Tests`) with a concise note on each change.
3. **Observed Verification Results:** Exact test/build/SQL verification outputs and any open prerequisites or next slices.

---

## 3. Universal Developer Checklist

- [ ] Was the developer's active PostgreSQL database (e.g., `hamoola` or configured DB) inspected before proposing changes?
- [ ] Were findings reported clearly, and was the task decomposed cleanly (`Divide & Conquer`)?
- [ ] Did the agent proactively evaluate & recommend the best Hybrid PostgreSQL 18 + EF Core approach based on best practices and similar pioneering platforms?
- [ ] Did the developer approve the proposal before schema/DB/migration execution?
- [ ] Are PostgreSQL changes mirrored 100% in EF Core configurations, migrations, queries, and post-commit events/Outbox?
- [ ] Does the final response list every created/modified/deleted file and real verified outputs?
