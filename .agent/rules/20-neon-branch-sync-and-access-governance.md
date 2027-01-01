---
trigger: always_on
---

# SYSTEM RULES: Neon Branch Sync, Incremental Additive Pull & Access Governance (`Rule 20`)

This rule complements `Rule 00`, `Rule 10`, `Rule 15`, and `Rule 18`. It governs how every AI agent and developer on **Hamoola** (`hamoola-for-me`) interacts with **Neon PostgreSQL** branches when inspecting, pulling, or promoting database changes across teammate tracks without wiping data, leaking credentials, or causing schema drift.

---

## 1. Neon Branch Topology & Strict Access Isolation
1. **Canonical Branch Hierarchy:**
   * `production` (Default): Live production baseline. Strictly protected; **NEVER** target `production` for daily development, ad-hoc testing, or unapproved DDL/DML.
   * `dev`: Shared team integration branch (branched from `production`).
   * `track/shehab`, `track/mustafa`, `track/mohammed`: Isolated developer branches (branched from `dev`).
2. **Role & Credential Separation (`neondb_owner` vs `team_reader`):**
   * Each developer holds `Read-Write` (`neondb_owner`) access **exclusively** for their own `track/<name>` branch.
   * Cross-branch inspection and pulling (`dev` or another colleague's `track/*`) MUST use the dedicated read-only PostgreSQL role **`team_reader`**, which has `USAGE` + `SELECT` on schemas, tables, sequences, and views (`information_schema`, `pg_catalog`, and approved catalog tables) and **zero** `INSERT`/`UPDATE`/`DELETE`/`CREATE`/`ALTER`/`DROP`/`TRUNCATE` privileges.
   * Sensitive auth/PII tables (`staff.employees`, `staff.refresh_tokens`, `identity.users`, `identity.refresh_tokens`, `identity.trusted_devices`, `identity.otp_challenges`, `identity.password_reset_tokens`) MUST remain **revoked** from `team_reader`.
   * **Zero Secrets in Git:** NEVER commit, log, or hardcode any Neon `Connection String`, `neondb_owner` credential, or `team_reader` password in repository files or documentation. Store connection strings locally in `.NET User Secrets` or gitignored `.env` files only.
   * Keep `team_reader` credentials on `track/mustafa` and `track/mohammed` isolated from `production` and `track/shehab` owner credentials; never copy `production` or `track/shehab` Super Admin credentials into `track/mustafa` or `track/mohammed`.

---

## 2. Incremental Additive Pull Protocol (`dev` or `track/<other>` -> `track/<self>`)
1. **Ban Destructive Branch Resets:**
   * **NEVER** run `Neon Reset from parent` on `track/shehab`, `track/mustafa`, or `track/mohammed` during normal sync — resetting overwrites developer test data and re-introduces wiped/different credentials from `dev`.
2. **Additive Schema (`DDL`) Sync Scope:**
   * Compare the source branch (read via `team_reader`) against the target `track/<self>` branch (using `Neon Schema Diff` or `information_schema` / `pg_catalog` introspection).
   * Extract and apply **new or updated schema definitions only**:
     * New schemas, custom `ENUM` types, tables, and columns (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`).
     * New or modified constraints (`CHECK`, `UNIQUE`, `PRIMARY KEY`, `FOREIGN KEY`): **DO NOT** rely solely on `IF NOT EXISTS` for existing constraints. Compare `pg_get_constraintdef(...)`; if an existing `CHECK` or `UNIQUE` constraint changed on the source branch, update it safely (`DROP CONSTRAINT IF EXISTS ...; ADD CONSTRAINT ...`).
     * New or updated `Indexes`, `Views`, `Materialized Views`, `Functions` (`CREATE OR REPLACE FUNCTION`), and `Triggers`.
3. **Additive Reference / Catalog Data (`INSERT ... ON CONFLICT DO NOTHING`) Scope:**
   * `Schema Diff` alone does **not** transfer lookup rows. The agent MUST also inspect approved reference/catalog tables on the source branch and generate idempotent `INSERT ... ON CONFLICT (...) DO NOTHING` statements for **missing rows only**:
     * `administration.*` static catalogs (countries, governorates, cities, districts, hubs, currencies, cargo types, vehicle types, rejection reasons, etc.).
     * `staff.roles`, `staff.permissions`, `staff.role_permissions`.
     * `settings.entries` (non-secret system configuration keys).
   * **Strictly Excluded Tables (NEVER Pull Rows From):** `staff.employees`, `staff.refresh_tokens`, `identity.*`, `transport_requests.*`, `marketplace.*`, `execution.*`, `finance.*`, `notifications.*`, and any operational/PII/session tables.
4. **5 Mandatory Pre-Execution & Post-Execution Safety Gates:**
   * **Gate 1 — Conflict Detection:** Before executing, detect any same-name column type mismatch, conflicting constraint definition, or `PK`/`UNIQUE` key collision in catalog rows between source and target. **STOP** and present the exact conflict to the developer for a decision rather than silently skipping or overwriting.
   * **Gate 2 — `NOT NULL` Without `DEFAULT` Guard:** If the source branch adds a `NOT NULL` column without a `DEFAULT` to a table that already contains rows in the target branch, **STOP** and ask the developer for the safe backfill/default value before applying.
   * **Gate 3 — Destructive / Existing-Row Mutation Approval:** **NEVER** execute `DROP`, `TRUNCATE`, `DELETE`, or `UPDATE` on existing catalog rows silently. Pause, explain the exact impact, and wait for explicit developer approval.
   * **Gate 4 — Deterministic Hierarchical Execution Inside One Transaction:** Apply all pulled changes inside a single `BEGIN ... COMMIT` block in strict dependency order so `ROLLBACK` is atomic on any failure:
     1. `Schemas` & `Types / Enums`
     2. `Tables` & `Columns` (without `FK` constraints first)
     3. Reference / Catalog `INSERT ... ON CONFLICT DO NOTHING` (parent tables before child tables)
     4. `Primary Keys`, `Unique`, `Check`, `Foreign Keys`, and `Indexes`
     5. `Functions`, `Triggers`, and `Views`
   * **Gate 5 — Post-Sync Schema Parity Check:** Immediately after `COMMIT`, query `information_schema.tables`, `information_schema.columns`, and `pg_constraint` on both source and target branches to verify `0` missing tables, columns, or constraints, and report the exact sync summary.

---

## 3. Upward Promotion Protocol (`track/<name>` -> `dev` -> `production`)
1. **`track/<name>` -> `dev`:**
   * Promote database changes from `track/<name>` to `dev` **only** when the corresponding code changes are merged (or ready to merge) into the Git `dev` branch, respecting teammate module ownership (`Rule 00`).
   * Use the exact same **Incremental Additive Protocol** (`DDL` + approved `Catalog INSERTs` inside `BEGIN ... COMMIT` + `Parity Check`). **NEVER** promote developer test rows, `staff.employees`, or `identity.*` rows from `track/*` into `dev`.
   * After `dev` is updated, notify teammates so each developer can pull the new `dev` changes into their own `track/<name>` branch.
2. **`dev` -> `production`:**
   * Requires **explicit owner approval** and release readiness.
   * Create a **Neon Snapshot / Restore Point** immediately before applying changes to `production`.
   * Execute additive `DDL` + approved `Catalog` updates inside `BEGIN ... COMMIT`, then verify 100% **EF Core <-> PostgreSQL Schema Parity** (`0` missing tables or columns) before completing deployment.

---

## 4. Relationship to `Rule 18` (`migrations/` & Local PostgreSQL)
* When changes are also tracked for local developer databases (`localhost` / `hamoola_db_test`) or CI/CD, mirror finalized `DDL` and catalog updates into `Hamoola-Backend/database/sql/migrations/` (`YYYYMMDD_HHMM_<owner>_<slug>.sql`) per `Rule 18` so local `migrate-db.ps1` and Neon remain 100% aligned.
