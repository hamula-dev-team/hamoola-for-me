---
trigger: glob
globs: "**/Hamoola-Backend/**/*.cs, **/Hamoola-Backend/**/*.csproj, **/Hamoola-Backend/database/**/*, **/database-design/**/*.md, **/*.sql"
---

# SYSTEM RULES: Cross-Team Database Migration Sync & Schema Parity (`Rule 18`)

This rule complements `Rule 10` (`10-hybrid-postgresql-efcore-governance.md`), `Rule 00`, and `Rule 04`. Every AI agent working on **Hamoola** MUST follow this workflow so local developer databases, `hamoola_db_test`, teammate environments, and cloud `neondb` stay 100% synchronized without drift or numbering collisions.

---

## 1. Collision-Free Migration Naming & Location
1. **Single Forward-Only Folder:** Place every new database schema, constraint, trigger, backfill, or settings change in `Hamoola-Backend/database/sql/migrations/` using a UTC timestamp prefix:
   * `YYYYMMDD_HHMM_<owner>_<short_slug>.sql` (e.g., `20261230_2200_shehab_trusted_devices_phase1.sql`, `20261230_2215_mustafa_finance_provider_logo.sql`).
2. **Banned Patterns:**
   * **NEVER** add new sequential numbered scripts (`10-*.sql`, `11-*.sql`, ...) directly inside `Hamoola-Backend/database/sql/` — parallel tracks (`track/shehab` and `track/mustafa`) collide on sequence numbers.
   * **NEVER** edit `00..04` baseline/init files alone for an existing table change without adding an **idempotent** forward-only script (`IF NOT EXISTS`, `DO $$ ... $$`, `ON CONFLICT DO NOTHING`, wrapped in `BEGIN ... COMMIT`) in `migrations/`.
   * **NEVER** execute manual `ALTER TABLE` / `CREATE TABLE` / `INSERT` schema changes in pgAdmin or `psql` on a developer or cloud database without committing the exact idempotent script first.

---

## 2. Migration Ledger (`public.hamoola_sql_migrations`) & Unified Runner
1. **Ledger Table:** Every applied script is recorded in `public.hamoola_sql_migrations` (`filename text PRIMARY KEY`, `checksum_sha256 text NOT NULL`, `applied_at timestamptz NOT NULL DEFAULT now()`, `applied_by text`).
2. **Mandatory Execution Path:** Apply pending migrations exclusively through `Hamoola-Backend/database/migrate-db.ps1` (which uses `psql -v ON_ERROR_STOP=1` inside `BEGIN ... COMMIT`, skips already-applied files, and alerts if a previously applied file's SHA-256 checksum changed).
3. **Never Leave Uncommitted DB State:** After creating a migration script, run `migrate-db.ps1` against the local active DB (and `hamoola_db_test` when running integration tests) immediately.

---

## 3. Mandatory Pre-Merge & Pre-Deploy Sync Gate (Agent Action Checklist)
Before any agent recommends, approves, or executes a merge into `dev`/`main` OR deploys `Hamoola-Backend` to cloud hosting (`neondb` / MonsterASP.NET), the agent MUST execute all 4 checks:
1. **Detect New DB Scripts:** Inspect `git diff` across `Hamoola-Backend/database/`, `Domain/`, `Configurations/`, and `Migrations/` for any new or altered tables, columns, constraints, triggers, or `settings.entries`.
2. **Verify Zero Pending Migrations:** Run `migrate-db.ps1 -CheckOnly` (or inspect `public.hamoola_sql_migrations`) on the target DB (`hamoola` locally, `neondb` before cloud deploy). If any migration is pending, apply it cleanly first (following `Rule 07`/`Rule 10` lockstep ordering if dropping columns).
3. **Verify EF Core <-> PostgreSQL Schema Parity:** Confirm every table and column mapped across `Hamoola-Backend` `DbContext` configurations exists in `information_schema.columns` on the target PostgreSQL database (`0` missing tables/columns). Block deployment immediately if any column is missing.
4. **Teammate Isolation (`Rule 15`):** Never modify, rename, or delete a teammate's migration files on their unmerged branch; after merging `dev`, apply their pending migrations locally via `migrate-db.ps1` and report any pending DB steps clearly in handoff.
