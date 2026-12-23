---
name: hamoola-db-spec
description: >-
  Use when designing, reviewing, or documenting Hamoola PostgreSQL 18 / EF Core
  tables using the Database-First 8-section blueprint, 5-platform visibility
  matrix, and heavy-haul scalability benchmarks.
---

# Hamoola Database-First Table Specification Skill

Use alongside [`10-hybrid-postgresql-efcore-governance.md`](../../rules/10-hybrid-postgresql-efcore-governance.md) when designing or reviewing schemas in `Hamoula-Load-Lifecycle/database-design/` or `Hamoola-Backend/Modules/*/Infrastructure/Persistence/`.

## Mandatory 8-Section Blueprint per Table
1. **Identity & Ownership**: Physical `snake_case` name, PostgreSQL schema, owning module, table class (`Transactional` / `Catalog` / `Append-Only` / `Outbox`), and Aggregate Root status.
2. **Decomposed Column Dictionary**: One row per column (never merge columns); PostgreSQL type (`uuidv7()`, `timestamptz` `*_utc`, `text`), C# type, nullability, default, generator (`DB`/`Backend`), mutability (`Immutable`/`DraftOnly`/`Mutable`), and privacy/masking tier.
3. **Physical Constraints**: `PK`, `FK` (with `ON DELETE` policy and logical cross-module refs per `ADR-DB-001`), `UNIQUE` / partial unique indexes, and `CHECK` constraints.
4. **Relationships & Aggregate Boundaries**: Cardinality and EF Core navigation/ownership rules.
5. **Indexes & Query Patterns**: `B-Tree` / `GIN (pg_trgm)` / `GIST (PostGIS)` / partial indexes mapped to real queries.
6. **PostgreSQL vs .NET / EF Core Responsibility Split**: Atomic invariants & optimistic concurrency (`rowVersion` <-> `xmin` or `DraftVersion`) in DB; cross-table validation, projections/masking, snapshots, and `Transactional Outbox` in Backend.
7. **Phase & 5-Platform Matrix**: `PH01–PH09` read/write/masking rules across `Shipper App`, `Shipper Web`, `Partner Web`, `Driver App`, and `Admin Web`.
8. **Reference PostgreSQL DDL**: Ready-to-review `CREATE TABLE` script.

## Collaboration & Benchmarking Standards
- Preserve existing approved schema decisions; surface only unresolved gaps, scalability risks, and cross-table conflicts.
- Benchmark open design decisions against leading digital freight / heavy-haul platforms (e.g., TruKKer, Uber Freight, Sennder) and scalable PostgreSQL 18 practices.
- Explain non-obvious architectural trade-offs with concrete **User + Developer scenarios**, provide both English and Arabic versions when proposing technical rules/texts, and resolve one decision at a time.
