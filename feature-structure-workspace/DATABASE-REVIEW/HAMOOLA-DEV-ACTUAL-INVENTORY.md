# HAMOOLA-DEV-ACTUAL-INVENTORY — الجرد الفعلي الشامل لقاعدة البيانات `hamoola_dev`

> [!NOTE]
> **طبيعة التقرير:** جرد وصفي صرف مستخرج باستعلامات قراءة فقط (`default_transaction_read_only = on`) من خادم PostgreSQL الفعلي بتاريخ **`2026-12-11T12:53:28Z`** (`UTC`). لا يمثل هذا التقرير اعتماداً لتصميم قاعدة البيانات الجديدة أو تفويضاً لإنشاء `Migrations` أو تعديل الجداول.

---

## 1. بيانات الفحص وتاريخه

| البند | القيمة المثبتة من الفحص الفعلي |
|---|---|
| **المستودع والفرع** | `hamula-dev-team/hamoola-for-me` · `planning/feature-cycle-cand001-cand002-adm001-20261210` |
| **وقت الفحص بتوقيت UTC** | `2026-12-11T12:53:28Z` (`clock_timestamp() AT TIME ZONE 'UTC'`) |
| **حالة الإتاحة والاتصال** | متاحة للفحص — اتصال `psql` بصلاحية قراءة فقط (`transaction_read_only = on`) |
| **Docker Container** | `hamoola-dev-postgres-1` (`postgres:18-alpine` — الحالة `Up (healthy)`) |
| **المنفذ المستخدم** | `0.0.0.0:5434->5432/tcp` (المحلي `5434` ← حاوية `5432`) |
| **Docker Volume** | `hamoola-backend_hamoola_pgdata` (`/var/lib/docker/volumes/hamoola-backend_hamoola_pgdata/_data -> /var/lib/postgresql`) |
| **اسم قاعدة البيانات** | `hamoola_dev` |
| **إصدار PostgreSQL الفعلي** | `PostgreSQL 18.7 on x86_64-pc-linux-musl, compiled by gcc (Alpine 15.2.0) 15.2.0, 64-bit` |
| **اتصال التطبيق بها (دون أسرار)** | `Hamoola.API` عبر مخزن الأسرار (`dotnet user-secrets`) للمفتاح `ConnectionStrings:DefaultConnection` يشير إلى `Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=***REDACTED***`؛ بينما ملفات `appsettings.json` و`appsettings.Development.json` و`compose.yaml` لا تحتوي نص الاتصال حالياً. توجد أيضاً سلسلة اتصال خارجية منفصلة في user-secrets باسم `ConnectionStrings:HamoolaDatabase`. |

## 2. ملخص قاعدة البيانات (`Database Overview`)

| المؤشر | القيمة الفعلية في `hamoola_dev` |
|---|---|
| **حجم القاعدة الفعلي** | `12,859,071` بايت (`~12.26 MB`) |
| **الترميز / Collate / Ctype** | `UTF8` / `en_US.utf8` / `en_US.utf8` |
| **عدد Schemas** | `8` إجمالاً (`5` تطبيقية + `3` للنظام) |
| **إجمالي الجداول** | **`77` جدولاً** |
| **إجمالي الأعمدة** | **`969` عموداً** |
| **إجمالي القيود** | **`819` قيداً** (`77` PK · `73` FK · `2` UNIQUE · `65` CHECK · `1` EXCLUSION · `601` NOT NULL) |
| **إجمالي الفهارس** | **`234` فهرساً** |
| **Extensions المثبتة** | `2`: `btree_gist` (`1.8` في `public`)، `plpgsql` (`1.0` في `pg_catalog`) |
| **الأنواع المخصصة وEnums** | `0` (لا توجد أنواع `ENUM` أو `DOMAIN` أو `COMPOSITE` مخصصة في المخططات التطبيقية) |
| **Sequences** | `2` (`identity."AspNetRoleClaims_Id_seq"`, `identity."AspNetUserClaims_Id_seq"`) |
| **Views وMaterialized Views** | `0` (`0` Views و`0` Materialized Views) |
| **Functions / Triggers** | **`225` دالة** (`212` دالة `C` تابعة لامتداد `btree_gist` في `public` + **`13` دالة `plpgsql/sql`** مخصصة) · **`6` Triggers غير داخلية** |

### توزيع الـ Schemas وعدد الجداول

| Schema | التصنيف | المالك | عدد الجداول |
|---|---|---|---:|
| `administration` | `application` | `postgres` | 11 |
| `identity` | `application` | `postgres` | 25 |
| `public` | `application` | `pg_database_owner` | 0 |
| `transport_resources` | `application` | `postgres` | 8 |
| `user_management` | `application` | `postgres` | 33 |
| `information_schema` | `system` | `postgres` | 0 |
| `pg_catalog` | `system` | `postgres` | 0 |
| `pg_toast` | `system` | `postgres` | 0 |

### Extensions والـ Sequences

- Extension `btree_gist` (`v1.8`, Schema `public`): support for indexing common datatypes in GiST
- Extension `plpgsql` (`v1.0`, Schema `pg_catalog`): PL/pgSQL procedural language
- Sequence `identity.AspNetRoleClaims_Id_seq`: `integer`, `start=1`, `min=1`, `max=2147483647`, `inc=1`, `cycle=False`, `last_value=None`
- Sequence `identity.AspNetUserClaims_Id_seq`: `integer`, `start=1`, `min=1`, `max=2147483647`, `inc=1`, `cycle=False`, `last_value=None`

---

## 3. الجداول والأعمدة (`77` جدولاً، `969` عموداً)

> **ملاحظة:** الفحص المباشر لـ `pg_description` أثبت عدم وجود أي تعليقات (`COMMENT ON TABLE` / `COMMENT ON COLUMN` = `0`) على جميع الجداول والأعمدة، كما لا توجد أعمدة مولدة (`attgenerated` = `0`)، ويوجد عمودا هوية (`IDENTITY BY DEFAULT`) فقط في `AspNetRoleClaims.Id` و`AspNetUserClaims.Id`.

### `administration.__EFMigrationsHistory` (`owner=postgres`, `rows=9`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `MigrationId` | `character varying(150) (len=150)` | `NOT NULL` | — | `—` | — |
| 2 | `ProductVersion` | `character varying(32) (len=32)` | `NOT NULL` | — | `—` | — |

### `administration.admin_audit_logs` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `performed_by_user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `performed_by_role` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 4 | `action` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 5 | `target_type` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 6 | `target_id` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 7 | `details` | `character varying(2000) (len=2000)` | `YES` | — | `—` | — |
| 8 | `metadata_json` | `text` | `YES` | — | `—` | — |
| 9 | `ip_address` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 10 | `severity` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 11 | `timestamp_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `administration.admin_employees` (`owner=adm001_schema_owner`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `admin_account_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `is_active` | `boolean` | `NOT NULL` | `true` | `—` | — |
| 3 | `role_name` | `character varying(40) (len=40)` | `NOT NULL` | — | `—` | — |
| 4 | `reviewer_specialization` | `character varying(60) (len=60)` | `YES` | — | `—` | — |
| 5 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 6 | `created_by_admin_account_id` | `uuid` | `YES` | — | `—` | — |
| 7 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 8 | `updated_by_admin_account_id` | `uuid` | `YES` | — | `—` | — |
| 9 | `deactivated_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 10 | `deactivated_by_admin_account_id` | `uuid` | `YES` | — | `—` | — |
| 11 | `deactivation_reason` | `text` | `YES` | — | `—` | — |

### `administration.admin_override_operations` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `case_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `super_admin_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `super_admin_name` | `character varying(200) (len=200)` | `NOT NULL` | — | `—` | — |
| 5 | `operation_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 6 | `justification` | `character varying(1000) (len=1000)` | `NOT NULL` | — | `—` | — |
| 7 | `details_payload` | `text` | `YES` | — | `—` | — |
| 8 | `executed_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `administration.document_audit_records` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `case_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `document_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `reviewer_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 5 | `status` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 6 | `reason_code` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 7 | `reviewer_notes` | `character varying(1000) (len=1000)` | `YES` | — | `—` | — |
| 8 | `audited_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `administration.rejection_reason_items` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `decision_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `target_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 4 | `target_identifier` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 5 | `reason_code` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 6 | `description` | `character varying(1000) (len=1000)` | `NOT NULL` | — | `—` | — |
| 7 | `requires_replacement` | `boolean` | `NOT NULL` | — | `—` | — |

### `administration.system_settings` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `key` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 2 | `value` | `character varying(2000) (len=2000)` | `NOT NULL` | — | `—` | — |
| 3 | `description` | `character varying(500) (len=500)` | `NOT NULL` | — | `—` | — |
| 4 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 5 | `updated_by_user_id` | `uuid` | `NOT NULL` | — | `—` | — |

### `administration.vehicle_combination_compatibility_reviews` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `vehicle_combination_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `tractor_case_id` | `uuid` | `YES` | — | `—` | — |
| 4 | `trailer_case_id` | `uuid` | `YES` | — | `—` | — |
| 5 | `is_compatible` | `boolean` | `NOT NULL` | — | `—` | — |
| 6 | `reviewed_by_admin_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 7 | `reviewed_by_admin_name` | `character varying(200) (len=200)` | `NOT NULL` | — | `—` | — |
| 8 | `reviewed_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 9 | `notes` | `character varying(1000) (len=1000)` | `YES` | — | `—` | — |
| 10 | `attempt_number` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |

### `administration.verification_cases` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `verification_request_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 5 | `snapshot_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 6 | `account_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 7 | `submission_number` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 8 | `full_name` | `character varying(200) (len=200)` | `NOT NULL` | — | `—` | — |
| 9 | `phone_number` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 10 | `status` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 11 | `active_claim_id` | `uuid` | `YES` | — | `—` | — |
| 12 | `submitted_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 13 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 14 | `completed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 15 | `last_reopened_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 16 | `reopen_count` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 17 | `concurrency_version` | `bigint (prec=64,scale=0)` | `NOT NULL` | — | `—` | — |
| 18 | `draft_subject_type` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 19 | `vehicle_combination_id` | `uuid` | `YES` | — | `—` | — |

### `administration.verification_claims` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `case_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `reviewer_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `reviewer_name` | `character varying(200) (len=200)` | `NOT NULL` | — | `—` | — |
| 5 | `claimed_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 6 | `expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 7 | `released_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 8 | `status` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 9 | `extension_count` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 10 | `release_reason` | `character varying(500) (len=500)` | `YES` | — | `—` | — |
| 11 | `concurrency_version` | `bigint (prec=64,scale=0)` | `NOT NULL` | — | `—` | — |

### `administration.verification_decisions` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `case_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `reviewer_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `reviewer_name` | `character varying(200) (len=200)` | `NOT NULL` | — | `—` | — |
| 5 | `decision_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 6 | `processing_status` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 7 | `review_notes` | `character varying(2000) (len=2000)` | `YES` | — | `—` | — |
| 8 | `decided_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 9 | `completed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 10 | `retry_count` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 11 | `last_failure_error` | `character varying(2000) (len=2000)` | `YES` | — | `—` | — |
| 12 | `next_retry_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 13 | `is_exhausted` | `boolean` | `NOT NULL` | — | `—` | — |
| 14 | `last_attempt_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 15 | `lease_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 16 | `lease_owner` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 17 | `lease_token` | `uuid` | `YES` | — | `—` | — |
| 18 | `target_activity_kind` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 19 | `target_draft_id` | `uuid` | `YES` | — | `—` | — |

### `identity.AspNetRoleClaims` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `Id` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `IDENTITY BY DEFAULT` | — |
| 2 | `RoleId` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `ClaimType` | `text` | `YES` | — | `—` | — |
| 4 | `ClaimValue` | `text` | `YES` | — | `—` | — |

### `identity.AspNetRoles` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `Id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `Name` | `character varying(256) (len=256)` | `YES` | — | `—` | — |
| 3 | `NormalizedName` | `character varying(256) (len=256)` | `YES` | — | `—` | — |
| 4 | `ConcurrencyStamp` | `text` | `YES` | — | `—` | — |

### `identity.AspNetUserClaims` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `Id` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `IDENTITY BY DEFAULT` | — |
| 2 | `UserId` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `ClaimType` | `text` | `YES` | — | `—` | — |
| 4 | `ClaimValue` | `text` | `YES` | — | `—` | — |

### `identity.AspNetUserLogins` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `LoginProvider` | `text` | `NOT NULL` | — | `—` | — |
| 2 | `ProviderKey` | `text` | `NOT NULL` | — | `—` | — |
| 3 | `ProviderDisplayName` | `text` | `YES` | — | `—` | — |
| 4 | `UserId` | `uuid` | `NOT NULL` | — | `—` | — |

### `identity.AspNetUserRoles` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `UserId` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `RoleId` | `uuid` | `NOT NULL` | — | `—` | — |

### `identity.AspNetUserTokens` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `UserId` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `LoginProvider` | `text` | `NOT NULL` | — | `—` | — |
| 3 | `Name` | `text` | `NOT NULL` | — | `—` | — |
| 4 | `Value` | `text` | `YES` | — | `—` | — |

### `identity.AspNetUsers` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `Id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `CreatedAt` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 3 | `UserName` | `character varying(256) (len=256)` | `YES` | — | `—` | — |
| 4 | `NormalizedUserName` | `character varying(256) (len=256)` | `YES` | — | `—` | — |
| 5 | `Email` | `character varying(256) (len=256)` | `YES` | — | `—` | — |
| 6 | `NormalizedEmail` | `character varying(256) (len=256)` | `YES` | — | `—` | — |
| 7 | `EmailConfirmed` | `boolean` | `NOT NULL` | — | `—` | — |
| 8 | `PasswordHash` | `text` | `YES` | — | `—` | — |
| 9 | `SecurityStamp` | `text` | `YES` | — | `—` | — |
| 10 | `ConcurrencyStamp` | `text` | `YES` | — | `—` | — |
| 11 | `PhoneNumber` | `text` | `YES` | — | `—` | — |
| 12 | `PhoneNumberConfirmed` | `boolean` | `NOT NULL` | — | `—` | — |
| 13 | `TwoFactorEnabled` | `boolean` | `NOT NULL` | — | `—` | — |
| 14 | `LockoutEnd` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 15 | `LockoutEnabled` | `boolean` | `NOT NULL` | — | `—` | — |
| 16 | `AccessFailedCount` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 17 | `IsEnabled` | `boolean` | `NOT NULL` | `true` | `—` | — |
| 18 | `account_status` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |

### `identity.__EFMigrationsHistory` (`owner=postgres`, `rows=11`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `MigrationId` | `character varying(150) (len=150)` | `NOT NULL` | — | `—` | — |
| 2 | `ProductVersion` | `character varying(32) (len=32)` | `NOT NULL` | — | `—` | — |

### `identity.admin_accounts` (`owner=adm001_schema_owner`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `email` | `character varying(256) (len=256)` | `NOT NULL` | — | `—` | — |
| 3 | `normalized_email` | `character varying(256) (len=256)` | `NOT NULL` | — | `—` | — |
| 4 | `password_hash` | `text` | `NOT NULL` | — | `—` | — |
| 5 | `security_stamp` | `character varying(64) (len=64)` | `NOT NULL` | — | `—` | — |
| 6 | `concurrency_stamp` | `character varying(64) (len=64)` | `NOT NULL` | — | `—` | — |
| 7 | `is_enabled` | `boolean` | `NOT NULL` | `true` | `—` | — |
| 8 | `failed_login_count` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 9 | `lockout_end_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 10 | `password_updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 11 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 12 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `identity.admin_bootstrap_state` (`owner=adm001_schema_owner`, `rows=1`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `smallint (prec=16,scale=0)` | `NOT NULL` | — | `—` | — |
| 2 | `is_completed` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 3 | `bootstrap_admin_account_id` | `uuid` | `YES` | — | `—` | — |
| 4 | `completed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |

### `identity.admin_refresh_tokens` (`owner=adm001_schema_owner`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `session_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `token_hash` | `bytea` | `NOT NULL` | — | `—` | — |
| 4 | `token_family_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 5 | `parent_token_id` | `uuid` | `YES` | — | `—` | — |
| 6 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 7 | `expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 8 | `used_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 9 | `revoked_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |

### `identity.admin_sessions` (`owner=adm001_schema_owner`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `admin_account_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `session_token_hash` | `bytea` | `YES` | — | `—` | — |
| 4 | `is_active` | `boolean` | `NOT NULL` | — | `—` | — |
| 5 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 6 | `last_activity_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 7 | `idle_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 8 | `absolute_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 9 | `ended_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 10 | `end_reason_code` | `character varying(40) (len=40)` | `YES` | — | `—` | — |

### `identity.device_otp_send_logs` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `challenge_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `phone_number_e164` | `character varying(20) (len=20)` | `NOT NULL` | — | `—` | — |
| 5 | `purpose` | `character varying(40) (len=40)` | `NOT NULL` | — | `—` | — |
| 6 | `status` | `character varying(20) (len=20)` | `NOT NULL` | — | `—` | — |
| 7 | `sent_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 8 | `reservation_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 9 | `completed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |

### `identity.device_verification_challenges` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `login_attempt_id` | `uuid` | `YES` | — | `—` | — |
| 4 | `trusted_device_id` | `uuid` | `YES` | — | `—` | — |
| 5 | `device_uuid` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 6 | `device_name` | `character varying(150) (len=150)` | `YES` | — | `—` | — |
| 7 | `platform` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 8 | `client_channel` | `character varying(30) (len=30)` | `NOT NULL` | — | `—` | — |
| 9 | `application_scope` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 10 | `purpose` | `character varying(40) (len=40)` | `NOT NULL` | — | `—` | — |
| 11 | `phone_number_e164` | `character varying(20) (len=20)` | `NOT NULL` | — | `—` | — |
| 12 | `otp_digest` | `bytea` | `NOT NULL` | — | `—` | — |
| 13 | `hmac_key_version` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 14 | `can_verify_otp` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 15 | `failed_attempts` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 16 | `resend_count` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 17 | `last_sent_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 18 | `resend_available_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 19 | `expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 20 | `is_consumed` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 21 | `consumed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 22 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 23 | `user_session_id` | `uuid` | `YES` | — | `—` | — |

### `identity.otp_challenges` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `registration_binding_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `phone_number` | `character varying(20) (len=20)` | `NOT NULL` | — | `—` | — |
| 4 | `code_hash` | `character varying(256) (len=256)` | `NOT NULL` | — | `—` | — |
| 5 | `hmac_key_version` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 6 | `expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 7 | `resend_available_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 8 | `attempt_count` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 9 | `resend_count` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 10 | `state` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 11 | `is_consumed` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 12 | `consumed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 13 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `identity.otp_send_logs` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `phone_number` | `character varying(20) (len=20)` | `NOT NULL` | — | `—` | — |
| 3 | `sent_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 4 | `reservation_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 5 | `status` | `character varying(20) (len=20)` | `NOT NULL` | — | `—` | — |

### `identity.password_recoveries` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_id` | `uuid` | `YES` | — | `—` | — |
| 3 | `phone_number` | `character varying(20) (len=20)` | `NOT NULL` | — | `—` | — |
| 4 | `otp_hash` | `bytea` | `YES` | — | `—` | — |
| 5 | `recovery_token_hash` | `bytea` | `YES` | — | `—` | — |
| 6 | `can_verify_otp` | `boolean` | `NOT NULL` | `true` | `—` | — |
| 7 | `failed_attempts` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 8 | `is_completed` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 9 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 10 | `expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 11 | `resend_available_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 12 | `recovery_token_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |

### `identity.password_recovery_send_logs` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `phone_number` | `character varying(20) (len=20)` | `NOT NULL` | — | `—` | — |
| 3 | `sent_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `identity.phone_lockouts` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `phone_number` | `character varying(20) (len=20)` | `NOT NULL` | — | `—` | — |
| 2 | `lockout_level` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 3 | `locked_until_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 4 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 5 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `identity.provisioning_requests` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `provisioning_request_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `registration_binding_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `identity_user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `request_fingerprint` | `bytea` | `NOT NULL` | — | `—` | — |
| 5 | `phone_number_e164` | `character varying(20) (len=20)` | `NOT NULL` | — | `—` | — |
| 6 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 7 | `client_channel` | `character varying(40) (len=40)` | `NOT NULL` | `''::character varying` | `—` | — |
| 8 | `device_id` | `character varying(100) (len=100)` | `NOT NULL` | `''::character varying` | `—` | — |
| 9 | `encrypted_initial_device_secret` | `bytea` | `YES` | — | `—` | — |
| 10 | `initial_device_secret_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 11 | `initial_device_secret_key_version` | `character varying(64) (len=64)` | `YES` | — | `—` | — |

### `identity.refresh_tokens` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `session_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `token_hash` | `bytea` | `NOT NULL` | — | `—` | — |
| 4 | `token_family_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 5 | `replaced_by_token_id` | `uuid` | `YES` | — | `—` | — |
| 6 | `rotated_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 7 | `is_revoked` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 8 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 9 | `expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 10 | `revoked_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 11 | `encrypted_refresh_result` | `bytea` | `YES` | — | `—` | — |
| 12 | `refresh_operation_id` | `uuid` | `YES` | — | `—` | — |
| 13 | `refresh_request_fingerprint` | `bytea` | `YES` | — | `—` | — |
| 14 | `refresh_result_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 15 | `refresh_result_key_version` | `character varying(64) (len=64)` | `YES` | — | `—` | — |

### `identity.restricted_access_records` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `issuance_attempt_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `login_attempt_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 5 | `trusted_device_id` | `uuid` | `YES` | — | `—` | — |
| 6 | `device_uuid` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 7 | `device_name` | `character varying(150) (len=150)` | `YES` | — | `—` | — |
| 8 | `client_channel` | `character varying(30) (len=30)` | `NOT NULL` | — | `—` | — |
| 9 | `application_scope` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 10 | `credential_hash` | `bytea` | `YES` | — | `—` | — |
| 11 | `credential_key_version` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 12 | `issuance_status` | `character varying(30) (len=30)` | `NOT NULL` | — | `—` | — |
| 13 | `support_review_status` | `character varying(30) (len=30)` | `NOT NULL` | `'NotRequired'::character varying` | `—` | — |
| 14 | `issuance_started_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 15 | `issued_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 16 | `expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 17 | `last_status_checked_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 18 | `support_review_required_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 19 | `replaces_record_id` | `uuid` | `YES` | — | `—` | — |
| 20 | `replaced_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 21 | `revoked_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 22 | `revoke_reason_code` | `character varying(64) (len=64)` | `YES` | — | `—` | — |
| 23 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 24 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `identity.trusted_devices` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `device_uuid` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 4 | `device_secret_token_hash` | `bytea` | `NOT NULL` | — | `—` | — |
| 5 | `previous_device_secret_token_hash` | `bytea` | `YES` | — | `—` | — |
| 6 | `previous_secret_grace_until_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 7 | `secret_key_version` | `character varying(50) (len=50)` | `NOT NULL` | `'v1'::character varying` | `—` | — |
| 8 | `device_name` | `character varying(150) (len=150)` | `NOT NULL` | — | `—` | — |
| 9 | `platform` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 10 | `client_channel` | `character varying(30) (len=30)` | `NOT NULL` | — | `—` | — |
| 11 | `is_primary` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 12 | `trusted_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 13 | `trust_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 14 | `last_active_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 15 | `is_revoked` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 16 | `revoked_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 17 | `revoke_reason` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 18 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 19 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `identity.user_sessions` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `device_id` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 4 | `device_name` | `character varying(150) (len=150)` | `YES` | — | `—` | — |
| 5 | `ip_address` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 6 | `user_agent` | `character varying(500) (len=500)` | `YES` | — | `—` | — |
| 7 | `is_active` | `boolean` | `NOT NULL` | `true` | `—` | — |
| 8 | `is_administrative_session` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 9 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 10 | `last_activity_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 11 | `expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 12 | `refresh_token_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 13 | `revoked_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 14 | `revoke_reason` | `character varying(250) (len=250)` | `YES` | — | `—` | — |
| 15 | `application_scope` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 16 | `client_channel` | `character varying(30) (len=30)` | `NOT NULL` | — | `—` | — |
| 17 | `max_session_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 18 | `replaced_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 19 | `replaced_by_device_name` | `character varying(150) (len=150)` | `YES` | — | `—` | — |
| 20 | `revoke_reason_code` | `character varying(64) (len=64)` | `YES` | — | `—` | — |
| 21 | `trusted_device_id` | `uuid` | `YES` | — | `—` | — |
| 22 | `encrypted_login_result` | `bytea` | `YES` | — | `—` | — |
| 23 | `login_operation_id` | `uuid` | `YES` | — | `—` | — |
| 24 | `login_request_fingerprint` | `bytea` | `YES` | — | `—` | — |
| 25 | `login_result_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 26 | `login_result_key_version` | `character varying(64) (len=64)` | `YES` | — | `—` | — |

### `identity.verification_proofs` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `registration_binding_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `phone_number_e164` | `character varying(20) (len=20)` | `NOT NULL` | — | `—` | — |
| 4 | `encrypted_proof` | `bytea` | `YES` | — | `—` | — |
| 5 | `proof_digest` | `character varying(128) (len=128)` | `NOT NULL` | — | `—` | — |
| 6 | `key_version` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 7 | `encryption_key_version` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 8 | `is_consumed` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 9 | `expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 10 | `consumed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 11 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `transport_resources.__EFMigrationsHistory` (`owner=postgres`, `rows=1`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `MigrationId` | `character varying(150) (len=150)` | `NOT NULL` | — | `—` | — |
| 2 | `ProductVersion` | `character varying(32) (len=32)` | `NOT NULL` | — | `—` | — |

### `transport_resources.vehicle_combinations` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `owner_user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `tractor_vehicle_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `trailer_vehicle_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 5 | `compatibility_status` | `character varying(30) (len=30)` | `NOT NULL` | — | `—` | — |
| 6 | `compatibility_reviewed_by_admin_id` | `uuid` | `YES` | — | `—` | — |
| 7 | `compatibility_reviewed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 8 | `compatibility_notes` | `character varying(1000) (len=1000)` | `YES` | — | `—` | — |
| 9 | `is_active` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 10 | `official_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 11 | `replaced_combination_id` | `uuid` | `YES` | — | `—` | — |
| 12 | `replaced_by_combination_id` | `uuid` | `YES` | — | `—` | — |
| 13 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 14 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `transport_resources.vehicle_documents` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `vehicle_draft_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `owner_user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `document_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 5 | `file_name` | `character varying(255) (len=255)` | `NOT NULL` | — | `—` | — |
| 6 | `mime_type` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 7 | `file_size_bytes` | `bigint (prec=64,scale=0)` | `NOT NULL` | — | `—` | — |
| 8 | `storage_path` | `character varying(500) (len=500)` | `NOT NULL` | — | `—` | — |
| 9 | `sha256_hash` | `character varying(64) (len=64)` | `NOT NULL` | — | `—` | — |
| 10 | `document_status` | `character varying(50) (len=50)` | `NOT NULL` | `'Uploaded'::character varying` | `—` | — |
| 11 | `rejection_reason` | `character varying(500) (len=500)` | `YES` | — | `—` | — |
| 12 | `replaced_by_document_id` | `uuid` | `YES` | — | `—` | — |
| 13 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 14 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `transport_resources.vehicle_drafts` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `owner_user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `owner_user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `draft_subject_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 5 | `target_vehicle_id` | `uuid` | `YES` | — | `—` | — |
| 6 | `target_combination_id` | `uuid` | `YES` | — | `—` | — |
| 7 | `draft_status` | `character varying(50) (len=50)` | `NOT NULL` | `'Draft'::character varying` | `—` | — |
| 8 | `payload_json` | `jsonb` | `YES` | — | `—` | — |
| 9 | `edit_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 10 | `last_activity_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 11 | `frozen_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 12 | `resumed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 13 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 14 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 15 | `concurrency_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |

### `transport_resources.vehicle_snapshot_documents` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `snapshot_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `document_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `document_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 5 | `file_name` | `character varying(255) (len=255)` | `NOT NULL` | — | `—` | — |
| 6 | `mime_type` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 7 | `file_size_bytes` | `bigint (prec=64,scale=0)` | `NOT NULL` | — | `—` | — |
| 8 | `storage_path` | `character varying(500) (len=500)` | `NOT NULL` | — | `—` | — |
| 9 | `sha256_hash` | `character varying(64) (len=64)` | `NOT NULL` | — | `—` | — |
| 10 | `captured_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `transport_resources.vehicle_verification_requests` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `vehicle_draft_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `owner_user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `snapshot_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 5 | `vehicle_combination_id` | `uuid` | `YES` | — | `—` | — |
| 6 | `submission_number` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 7 | `draft_subject_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 8 | `request_status` | `character varying(50) (len=50)` | `NOT NULL` | `'Submitted'::character varying` | `—` | — |
| 9 | `reviewer_admin_id` | `uuid` | `YES` | — | `—` | — |
| 10 | `decided_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 11 | `rejection_reason_summary` | `character varying(1000) (len=1000)` | `YES` | — | `—` | — |
| 12 | `ingestion_status` | `character varying(50) (len=50)` | `NOT NULL` | `'NotAttempted'::character varying` | `—` | — |
| 13 | `ingestion_case_id` | `uuid` | `YES` | — | `—` | — |
| 14 | `ingestion_attempt_count` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 15 | `last_ingestion_error` | `character varying(2000) (len=2000)` | `YES` | — | `—` | — |
| 16 | `submitted_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 17 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 18 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `transport_resources.vehicle_verification_snapshots` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `vehicle_draft_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `owner_user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `target_vehicle_id` | `uuid` | `YES` | — | `—` | — |
| 5 | `vehicle_combination_id` | `uuid` | `YES` | — | `—` | — |
| 6 | `submission_number` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 7 | `draft_subject_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 8 | `snapshot_data_payload` | `jsonb` | `NOT NULL` | — | `—` | — |
| 9 | `snapshot_sha256` | `character varying(64) (len=64)` | `NOT NULL` | — | `—` | — |
| 10 | `captured_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `transport_resources.vehicles` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `owner_user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `owner_user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `unit_role` | `character varying(30) (len=30)` | `NOT NULL` | — | `—` | — |
| 5 | `vehicle_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 6 | `make` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 7 | `model` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 8 | `manufacture_year` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 9 | `plate_number` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 10 | `chassis_number` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 11 | `color` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 12 | `trailer_type` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 13 | `body_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 14 | `max_payload_kg` | `numeric(12,2) (prec=12,scale=2)` | `NOT NULL` | — | `—` | — |
| 15 | `input_payload_unit` | `character varying(20) (len=20)` | `NOT NULL` | — | `—` | — |
| 16 | `volume_capacity_cubic_meters` | `numeric(10,2) (prec=10,scale=2)` | `NOT NULL` | — | `—` | — |
| 17 | `registration_card_number` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 18 | `registration_issuing_authority` | `character varying(150) (len=150)` | `YES` | — | `—` | — |
| 19 | `registration_issue_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 20 | `registration_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 21 | `ownership_proof_type` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 22 | `is_approved` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 23 | `is_active` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 24 | `official_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 25 | `approved_snapshot_id` | `uuid` | `YES` | — | `—` | — |
| 26 | `replaced_by_vehicle_id` | `uuid` | `YES` | — | `—` | — |
| 27 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 28 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.__EFMigrationsHistory` (`owner=postgres`, `rows=15`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `MigrationId` | `character varying(150) (len=150)` | `NOT NULL` | — | `—` | — |
| 2 | `ProductVersion` | `character varying(32) (len=32)` | `NOT NULL` | — | `—` | — |

### `user_management.authorized_representatives` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `company_merchant_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `full_name` | `character varying(200) (len=200)` | `NOT NULL` | — | `—` | — |
| 4 | `identity_document_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 5 | `identity_document_number` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 6 | `representative_capacity` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 7 | `authorization_document_id` | `uuid` | `YES` | — | `—` | — |
| 8 | `authorization_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 9 | `is_identity_approved` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 10 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 11 | `approved_identity_snapshot_id` | `uuid` | `YES` | — | `—` | — |
| 12 | `approved_identity_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 13 | `document_number` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 14 | `issue_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 15 | `issuing_authority` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 16 | `representation_basis` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 17 | `representative_status` | `character varying(30) (len=30)` | `NOT NULL` | `'Pending'::character varying` | `—` | — |
| 18 | `scope_of_powers` | `character varying(1000) (len=1000)` | `YES` | — | `—` | — |
| 19 | `suspended_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 20 | `suspended_by_admin_id` | `uuid` | `YES` | — | `—` | — |
| 21 | `suspension_reason` | `character varying(1000) (len=1000)` | `YES` | — | `—` | — |
| 22 | `validity_start_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |

### `user_management.commercial_activity_catalog` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `code` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 3 | `name_ar` | `character varying(200) (len=200)` | `NOT NULL` | — | `—` | — |
| 4 | `name_en` | `character varying(200) (len=200)` | `NOT NULL` | — | `—` | — |
| 5 | `category` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 6 | `is_eligible_for_merchant` | `boolean` | `NOT NULL` | `true` | `—` | — |
| 7 | `is_active` | `boolean` | `NOT NULL` | `true` | `—` | — |
| 8 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 9 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.company_legal_form_catalog` (`owner=postgres`, `rows=6`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `code` | `character varying(60) (len=60)` | `NOT NULL` | — | `—` | — |
| 3 | `name_ar` | `character varying(150) (len=150)` | `NOT NULL` | — | `—` | — |
| 4 | `name_en` | `character varying(150) (len=150)` | `NOT NULL` | — | `—` | — |
| 5 | `required_document_types_json` | `jsonb` | `NOT NULL` | — | `—` | — |
| 6 | `optional_document_types_json` | `jsonb` | `NOT NULL` | — | `—` | — |
| 7 | `allows_combined_formation_document` | `boolean` | `NOT NULL` | `true` | `—` | — |
| 8 | `requires_custom_name_input` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 9 | `requires_manual_admin_review` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 10 | `is_active` | `boolean` | `NOT NULL` | `true` | `—` | — |
| 11 | `display_order` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 12 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 13 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.company_merchant_profiles` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `company_legal_name` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 3 | `trade_name` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 4 | `legal_form` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 5 | `commercial_registration_number` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 6 | `tax_number` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 7 | `primary_activity_code` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 8 | `secondary_activity_summary` | `character varying(500) (len=500)` | `YES` | — | `—` | — |
| 9 | `issuing_office` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 10 | `registration_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 11 | `renewal_or_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 12 | `governorate` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 13 | `registered_address` | `character varying(300) (len=300)` | `YES` | — | `—` | — |
| 14 | `official_email` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 15 | `official_phone` | `character varying(30) (len=30)` | `YES` | — | `—` | — |
| 16 | `business_description` | `character varying(1000) (len=1000)` | `YES` | — | `—` | — |
| 17 | `is_commercial_approved` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 18 | `approved_commercial_snapshot_id` | `uuid` | `YES` | — | `—` | — |
| 19 | `approved_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 20 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 21 | `company_purpose` | `character varying(1000) (len=1000)` | `YES` | — | `—` | — |
| 22 | `district` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 23 | `legal_form_code` | `character varying(60) (len=60)` | `YES` | — | `—` | — |
| 24 | `other_legal_form_name` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 25 | `registered_activities_text` | `character varying(2000) (len=2000)` | `YES` | — | `—` | — |
| 26 | `registered_capital` | `numeric(18,2) (prec=18,scale=2)` | `YES` | — | `—` | — |

### `user_management.document_upload_operations` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `draft_id` | `uuid` | `YES` | — | `—` | — |
| 5 | `operation_kind` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 6 | `document_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 7 | `account_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 8 | `target_document_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 9 | `replaced_document_id` | `uuid` | `YES` | — | `—` | — |
| 10 | `replaced_storage_path` | `character varying(500) (len=500)` | `YES` | — | `—` | — |
| 11 | `original_file_name` | `character varying(255) (len=255)` | `NOT NULL` | — | `—` | — |
| 12 | `declared_content_type` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 13 | `verified_mime_type` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 14 | `verified_extension` | `character varying(20) (len=20)` | `YES` | — | `—` | — |
| 15 | `file_size_bytes` | `bigint (prec=64,scale=0)` | `NOT NULL` | — | `—` | — |
| 16 | `sha256_hash` | `character varying(64) (len=64)` | `YES` | — | `—` | — |
| 17 | `temp_relative_path` | `character varying(500) (len=500)` | `YES` | — | `—` | — |
| 18 | `permanent_relative_path` | `character varying(500) (len=500)` | `YES` | — | `—` | — |
| 19 | `expected_edit_version` | `integer (prec=32,scale=0)` | `YES` | — | `—` | — |
| 20 | `status` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 21 | `failure_reason` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 22 | `error_details` | `character varying(2000) (len=2000)` | `YES` | — | `—` | — |
| 23 | `is_permanent_failure` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 24 | `is_exhausted` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 25 | `retry_count` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 26 | `next_retry_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 27 | `lease_owner` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 28 | `lease_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 29 | `concurrency_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 30 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 31 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 32 | `completed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 33 | `compensated_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 34 | `replaced_document_previous_status` | `character varying(50) (len=50)` | `YES` | — | `—` | — |

### `user_management.driver_license_drafts` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `draft_status` | `character varying(50) (len=50)` | `NOT NULL` | `'Draft'::character varying` | `—` | — |
| 4 | `license_number` | `character varying(64) (len=64)` | `YES` | — | `—` | — |
| 5 | `license_type` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 6 | `issue_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 7 | `expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 8 | `issuing_authority` | `character varying(150) (len=150)` | `YES` | — | `—` | — |
| 9 | `edit_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 10 | `last_activity_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 11 | `frozen_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 12 | `resumed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 13 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 14 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 15 | `concurrency_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |

### `user_management.driver_profiles` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `driver_license_number` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 3 | `license_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 4 | `license_type` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 5 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 6 | `approved_license_snapshot_id` | `uuid` | `YES` | — | `—` | — |
| 7 | `is_driver_license_approved` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 8 | `license_issue_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 9 | `license_issuing_authority` | `character varying(150) (len=150)` | `YES` | — | `—` | — |
| 10 | `official_license_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |

### `user_management.individual_merchant_profiles` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `business_name` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 3 | `commercial_registration_number` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 4 | `primary_activity_code` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 5 | `business_activity_name` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 6 | `issuing_office` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 7 | `registration_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 8 | `renewal_or_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 9 | `registered_address` | `character varying(300) (len=300)` | `YES` | — | `—` | — |
| 10 | `city` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 11 | `business_description` | `character varying(1000) (len=1000)` | `YES` | — | `—` | — |
| 12 | `tax_number` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 13 | `is_commercial_approved` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 14 | `approved_commercial_snapshot_id` | `uuid` | `YES` | — | `—` | — |
| 15 | `approved_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 16 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.individual_profiles` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `national_id_number` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 3 | `birth_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 4 | `nationality` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 5 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.merchant_selected_activities` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `activity_catalog_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.profile_documents` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `document_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 4 | `file_name` | `character varying(255) (len=255)` | `NOT NULL` | — | `—` | — |
| 5 | `mime_type` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 6 | `file_size_bytes` | `bigint (prec=64,scale=0)` | `NOT NULL` | — | `—` | — |
| 7 | `storage_path` | `character varying(500) (len=500)` | `NOT NULL` | — | `—` | — |
| 8 | `sha256_hash` | `character varying(64) (len=64)` | `NOT NULL` | — | `—` | — |
| 9 | `document_number` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 10 | `issue_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 11 | `expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 12 | `document_status` | `character varying(50) (len=50)` | `NOT NULL` | `'Uploaded'::character varying` | `—` | — |
| 13 | `rejection_reason` | `character varying(500) (len=500)` | `YES` | — | `—` | — |
| 14 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 15 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.registration_operations` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `idempotency_key` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `request_fingerprint` | `character varying(128) (len=128)` | `NOT NULL` | — | `—` | — |
| 3 | `fingerprint_key_version` | `character varying(64) (len=64)` | `NOT NULL` | — | `—` | — |
| 4 | `registration_binding_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 5 | `registration_access_token_hash` | `bytea` | `NOT NULL` | — | `—` | — |
| 6 | `encrypted_registration_access_token` | `bytea` | `YES` | — | `—` | — |
| 7 | `token_encryption_key_version` | `character varying(64) (len=64)` | `NOT NULL` | — | `—` | — |
| 8 | `encrypted_verification_proof` | `bytea` | `YES` | — | `—` | — |
| 9 | `proof_encryption_key_version` | `character varying(64) (len=64)` | `YES` | — | `—` | — |
| 10 | `verification_proof_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 11 | `registration_access_token_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 12 | `idempotency_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 13 | `masked_phone_number` | `character varying(30) (len=30)` | `NOT NULL` | — | `—` | — |
| 14 | `otp_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 15 | `resend_available_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 16 | `otp_dispatch_succeeded` | `boolean` | `NOT NULL` | — | `—` | — |
| 17 | `encrypted_initial_device_secret` | `bytea` | `YES` | — | `—` | — |
| 18 | `initial_device_secret_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 19 | `initial_device_secret_key_version` | `character varying(64) (len=64)` | `YES` | — | `—` | — |

### `user_management.registration_processes` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `registration_binding_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `provisioning_request_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `identity_user_id` | `uuid` | `YES` | — | `—` | — |
| 4 | `account_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 6 | `full_name` | `character varying(200) (len=200)` | `NOT NULL` | — | `—` | — |
| 7 | `phone_number_e164` | `character varying(20) (len=20)` | `YES` | — | `—` | — |
| 8 | `status` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 9 | `terms_accepted` | `boolean` | `NOT NULL` | — | `—` | — |
| 10 | `terms_version` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 11 | `terms_accepted_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 12 | `retry_count` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 13 | `last_error` | `character varying(2000) (len=2000)` | `YES` | — | `—` | — |
| 14 | `next_retry_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 15 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 16 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 17 | `registration_channel` | `character varying(40) (len=40)` | `YES` | — | `—` | — |
| 18 | `device_id` | `character varying(100) (len=100)` | `NOT NULL` | `''::character varying` | `—` | — |

### `user_management.transport_company_foundation_drafts` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `transport_company_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `cycle_number` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 4 | `edit_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 5 | `draft_status` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 6 | `company_name_ar` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 7 | `company_name_en` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 8 | `legal_form_id` | `uuid` | `YES` | — | `—` | — |
| 9 | `commercial_registration_number` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 10 | `commercial_registration_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 11 | `tax_number` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 12 | `commercial_registration_document_id` | `uuid` | `YES` | — | `—` | — |
| 13 | `rejection_reason` | `text` | `YES` | — | `—` | — |
| 14 | `action_required_notes` | `text` | `YES` | — | `—` | — |
| 15 | `submitted_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 16 | `reviewed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 17 | `reviewed_by_admin_id` | `uuid` | `YES` | — | `—` | — |
| 18 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 19 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.transport_company_license_draft_documents` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `license_draft_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `document_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `document_role` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 5 | `superseded_document_id` | `uuid` | `YES` | — | `—` | — |
| 6 | `replacement_reason` | `text` | `YES` | — | `—` | — |
| 7 | `is_current_certificate` | `boolean` | `NOT NULL` | `true` | `—` | — |
| 8 | `uploaded_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.transport_company_license_drafts` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `transport_company_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `activity_kind` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 4 | `cycle_number` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 5 | `edit_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 6 | `draft_status` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 7 | `effective_from` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 8 | `effective_to` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 9 | `is_indefinite` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 10 | `official_document_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 11 | `transport_license_number` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 12 | `geographic_scope_type` | `integer (prec=32,scale=0)` | `YES` | — | `—` | — |
| 13 | `authorized_governorates` | `text[]` | `YES` | — | `—` | — |
| 14 | `transport_license_document_id` | `uuid` | `YES` | — | `—` | — |
| 15 | `rejection_reason` | `text` | `YES` | — | `—` | — |
| 16 | `action_required_notes` | `text` | `YES` | — | `—` | — |
| 17 | `submitted_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 18 | `reviewed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 19 | `reviewed_by_admin_id` | `uuid` | `YES` | — | `—` | — |
| 20 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 21 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.transport_company_license_version_documents` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `license_version_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `document_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `document_role` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 5 | `frozen_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.transport_company_license_versions` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `transport_company_license_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `transport_company_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `activity_kind` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 5 | `is_current` | `boolean` | `NOT NULL` | `true` | `—` | — |
| 6 | `version_number` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 7 | `effective_from` | `date (dt_prec=0)` | `NOT NULL` | — | `—` | — |
| 8 | `effective_to` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 9 | `is_indefinite` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 10 | `official_document_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 11 | `transport_license_number` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 12 | `geographic_scope_type` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 13 | `authorized_governorates` | `text[]` | `NOT NULL` | — | `—` | — |
| 14 | `approved_license_document_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 15 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 16 | `is_legacy_record` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 17 | `source_draft_id` | `uuid` | `YES` | — | `—` | — |
| 18 | `source_verification_request_id` | `uuid` | `YES` | — | `—` | — |

### `user_management.transport_company_licenses` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `transport_company_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `activity_kind` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 4 | `authorization_status` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 5 | `is_current` | `boolean` | `NOT NULL` | `true` | `—` | — |
| 6 | `active_effective_version_id` | `uuid` | `YES` | — | `—` | — |
| 7 | `latest_approved_version_id` | `uuid` | `YES` | — | `—` | — |
| 8 | `suspended_reason` | `text` | `YES` | — | `—` | — |
| 9 | `revoked_reason` | `text` | `YES` | — | `—` | — |
| 10 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 11 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.transport_company_profiles` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `commercial_registration_number` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 3 | `tax_number` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 4 | `fleet_operator_license_number` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 5 | `fleet_operator_license_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 6 | `authorized_manager_name` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 7 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 8 | `account_verification_status` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 9 | `company_name_ar` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 10 | `company_name_en` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 11 | `foundation_document_id` | `uuid` | `YES` | — | `—` | — |
| 12 | `is_foundation_approved` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 13 | `legal_form_id` | `uuid` | `YES` | — | `—` | — |
| 14 | `selected_activity_kinds` | `integer[]` | `NOT NULL` | `ARRAY[]::integer[]` | `—` | — |

### `user_management.transport_license_authority_audit_logs` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `issuing_authority_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `action_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 4 | `admin_user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 5 | `legal_reason` | `character varying(500) (len=500)` | `NOT NULL` | — | `—` | — |
| 6 | `before_state_json` | `jsonb` | `YES` | — | `—` | — |
| 7 | `after_state_json` | `jsonb` | `NOT NULL` | — | `—` | — |
| 8 | `occurred_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.transport_license_issuing_authority_catalog` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `code` | `character varying(60) (len=60)` | `NOT NULL` | — | `—` | — |
| 3 | `authority_name_ar` | `character varying(200) (len=200)` | `NOT NULL` | — | `—` | — |
| 4 | `authority_name_en` | `character varying(200) (len=200)` | `NOT NULL` | — | `—` | — |
| 5 | `authority_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 6 | `branch_name` | `character varying(150) (len=150)` | `YES` | — | `—` | — |
| 7 | `governorate_code` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 8 | `geographic_scope` | `character varying(30) (len=30)` | `NOT NULL` | — | `—` | — |
| 9 | `allowed_governorates_json` | `jsonb` | `NOT NULL` | — | `—` | — |
| 10 | `allowed_activity_kinds_json` | `jsonb` | `NOT NULL` | — | `—` | — |
| 11 | `legal_basis_reference` | `character varying(500) (len=500)` | `NOT NULL` | — | `—` | — |
| 12 | `status` | `character varying(30) (len=30)` | `NOT NULL` | — | `—` | — |
| 13 | `requires_extra_verification` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 14 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 15 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.transport_office_activity_authorizations` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `transport_office_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `activity_kind` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 4 | `authorization_status` | `character varying(30) (len=30)` | `NOT NULL` | `'NotApproved'::character varying` | `—` | — |
| 5 | `current_approved_version_id` | `uuid` | `YES` | — | `—` | — |
| 6 | `current_version_number` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 7 | `approved_license_document_id` | `uuid` | `YES` | — | `—` | — |
| 8 | `license_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 9 | `last_reviewed_foundation_snapshot_id` | `uuid` | `YES` | — | `—` | — |
| 10 | `last_reviewed_foundation_version` | `integer (prec=32,scale=0)` | `YES` | — | `—` | — |
| 11 | `foundation_change_review_recommended` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 12 | `governance_reason` | `character varying(1000) (len=1000)` | `YES` | — | `—` | — |
| 13 | `governance_admin_id` | `uuid` | `YES` | — | `—` | — |
| 14 | `governance_updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 15 | `concurrency_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 16 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 17 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.transport_office_activity_license_versions` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `activity_authorization_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `version_number` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 4 | `license_snapshot_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 5 | `verification_request_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 6 | `approved_license_document_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 7 | `transport_license_number` | `character varying(80) (len=80)` | `NOT NULL` | — | `—` | — |
| 8 | `issuing_authority_id` | `uuid` | `YES` | — | `—` | — |
| 9 | `custom_issuing_authority_name` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 10 | `license_governorate_code` | `character varying(60) (len=60)` | `NOT NULL` | — | `—` | — |
| 11 | `license_branch_name` | `character varying(150) (len=150)` | `YES` | — | `—` | — |
| 12 | `licensed_entity_name` | `character varying(250) (len=250)` | `NOT NULL` | — | `—` | — |
| 13 | `licensed_activity_text` | `character varying(300) (len=300)` | `NOT NULL` | — | `—` | — |
| 14 | `transport_category` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 15 | `license_issue_date` | `date (dt_prec=0)` | `NOT NULL` | — | `—` | — |
| 16 | `license_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 17 | `submitted_against_foundation_snapshot_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 18 | `submitted_against_foundation_version` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 19 | `last_reviewed_foundation_snapshot_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 20 | `last_reviewed_foundation_version` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 21 | `approved_by_admin_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 22 | `approved_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.transport_office_license_drafts` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `activity_kind` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 4 | `draft_status` | `character varying(50) (len=50)` | `NOT NULL` | `'Draft'::character varying` | `—` | — |
| 5 | `edit_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 6 | `submission_cycle_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 7 | `license_payload` | `jsonb` | `YES` | — | `—` | — |
| 8 | `last_activity_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 9 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 10 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.transport_office_profiles` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `commercial_registration_number` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 3 | `broker_license_number` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 4 | `broker_license_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 5 | `office_manager_name` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 6 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 7 | `approved_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 8 | `approved_authorization_document_id` | `uuid` | `YES` | — | `—` | — |
| 9 | `approved_chamber_card_document_id` | `uuid` | `YES` | — | `—` | — |
| 10 | `approved_commercial_registry_document_id` | `uuid` | `YES` | — | `—` | — |
| 11 | `approved_formation_document_id` | `uuid` | `YES` | — | `—` | — |
| 12 | `approved_foundation_snapshot_id` | `uuid` | `YES` | — | `—` | — |
| 13 | `authorization_document_number` | `character varying(80) (len=80)` | `YES` | — | `—` | — |
| 14 | `authorization_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 15 | `authorization_issue_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 16 | `authorization_issuing_authority` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 17 | `chamber_card_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 18 | `chamber_issuing_authority` | `character varying(150) (len=150)` | `YES` | — | `—` | — |
| 19 | `chamber_membership_number` | `character varying(80) (len=80)` | `YES` | — | `—` | — |
| 20 | `commercial_issuing_office` | `character varying(150) (len=150)` | `YES` | — | `—` | — |
| 21 | `commercial_registration_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 22 | `commercial_renewal_or_expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 23 | `entity_legal_nature` | `character varying(40) (len=40)` | `YES` | — | `—` | — |
| 24 | `formation_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 25 | `formation_document_number` | `character varying(80) (len=80)` | `YES` | — | `—` | — |
| 26 | `foundation_verified_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 27 | `is_foundation_approved` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 28 | `legal_entity_name` | `character varying(250) (len=250)` | `YES` | — | `—` | — |
| 29 | `legal_form_code` | `character varying(60) (len=60)` | `YES` | — | `—` | — |
| 30 | `other_legal_form_name` | `character varying(200) (len=200)` | `YES` | — | `—` | — |
| 31 | `registered_commercial_activities_text` | `character varying(500) (len=500)` | `YES` | — | `—` | — |
| 32 | `representation_basis` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 33 | `representative_capacity` | `character varying(150) (len=150)` | `YES` | — | `—` | — |

### `user_management.user_profile_drafts` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `full_name` | `character varying(200) (len=200)` | `NOT NULL` | — | `—` | — |
| 4 | `draft_status` | `character varying(50) (len=50)` | `NOT NULL` | `'Draft'::character varying` | `—` | — |
| 5 | `common_identity_payload` | `jsonb` | `YES` | — | `—` | — |
| 6 | `specialized_payload` | `jsonb` | `YES` | — | `—` | — |
| 7 | `edit_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 8 | `last_activity_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 9 | `frozen_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 10 | `resumed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 11 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 12 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 13 | `commercial_draft_status` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 14 | `commercial_edit_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 15 | `commercial_last_activity_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 16 | `commercial_payload` | `jsonb` | `YES` | — | `—` | — |
| 17 | `commercial_updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 18 | `office_foundation_draft_status` | `character varying(50) (len=50)` | `YES` | — | `—` | — |
| 19 | `office_foundation_edit_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 20 | `office_foundation_last_activity_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 21 | `office_foundation_payload` | `jsonb` | `YES` | — | `—` | — |
| 22 | `office_foundation_submission_cycle_id` | `uuid` | `YES` | — | `—` | — |
| 23 | `office_foundation_updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |

### `user_management.user_profiles` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `full_name` | `character varying(200) (len=200)` | `NOT NULL` | — | `—` | — |
| 4 | `account_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 7 | `verification_status` | `character varying(50) (len=50)` | `NOT NULL` | `'Unverified'::character varying` | `—` | — |
| 8 | `verified_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 9 | `approved_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 10 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 11 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 12 | `approved_identity_snapshot_id` | `uuid` | `YES` | — | `—` | — |
| 13 | `is_identity_approved` | `boolean` | `NOT NULL` | `false` | `—` | — |
| 14 | `official_identity_payload` | `jsonb` | `YES` | — | `—` | — |
| 15 | `official_identity_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |

### `user_management.verification_documents` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `owner_user_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `storage_path` | `character varying(500) (len=500)` | `NOT NULL` | — | `—` | — |
| 4 | `original_file_name` | `character varying(255) (len=255)` | `NOT NULL` | — | `—` | — |
| 5 | `content_type` | `character varying(100) (len=100)` | `NOT NULL` | — | `—` | — |
| 6 | `file_size_bytes` | `bigint (prec=64,scale=0)` | `NOT NULL` | — | `—` | — |
| 7 | `sha256_checksum` | `character varying(64) (len=64)` | `NOT NULL` | — | `—` | — |
| 8 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |

### `user_management.verification_requests` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `snapshot_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `submission_number` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 5 | `request_status` | `character varying(50) (len=50)` | `NOT NULL` | `'Pending'::character varying` | `—` | — |
| 6 | `reviewer_admin_id` | `uuid` | `YES` | — | `—` | — |
| 7 | `submitted_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 8 | `claimed_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 9 | `decided_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 10 | `rejection_reason_summary` | `character varying(1000) (len=1000)` | `YES` | — | `—` | — |
| 11 | `created_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 12 | `updated_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 13 | `concurrency_version` | `integer (prec=32,scale=0)` | `NOT NULL` | `1` | `—` | — |
| 14 | `ingestion_attempt_count` | `integer (prec=32,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 15 | `ingestion_case_id` | `uuid` | `YES` | — | `—` | — |
| 16 | `ingestion_delivered_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 17 | `ingestion_lease_expires_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 18 | `ingestion_lease_owner` | `character varying(100) (len=100)` | `YES` | — | `—` | — |
| 19 | `ingestion_status` | `character varying(50) (len=50)` | `NOT NULL` | `'NotAttempted'::character varying` | `—` | — |
| 20 | `last_ingestion_attempt_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 21 | `last_ingestion_error` | `character varying(2000) (len=2000)` | `YES` | — | `—` | — |
| 22 | `next_ingestion_retry_at_utc` | `timestamp with time zone (dt_prec=6)` | `YES` | — | `—` | — |
| 23 | `draft_subject_type` | `character varying(50) (len=50)` | `YES` | — | `—` | — |

### `user_management.verification_snapshot_documents` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `snapshot_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `document_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 4 | `document_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 5 | `storage_path` | `character varying(500) (len=500)` | `NOT NULL` | — | `—` | — |
| 6 | `sha256_hash` | `character varying(64) (len=64)` | `NOT NULL` | — | `—` | — |
| 7 | `expiry_date` | `date (dt_prec=0)` | `YES` | — | `—` | — |
| 8 | `captured_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 9 | `file_name` | `character varying(255) (len=255)` | `NOT NULL` | `''::character varying` | `—` | — |
| 10 | `file_size_bytes` | `bigint (prec=64,scale=0)` | `NOT NULL` | `0` | `—` | — |
| 11 | `mime_type` | `character varying(100) (len=100)` | `NOT NULL` | `'application/octet-stream'::character varying` | `—` | — |

### `user_management.verification_snapshots` (`owner=postgres`, `rows=0`)

| # | العمود | النوع والطول/الدقة | Nullable | Default | Identity / Generated | Comment |
|---:|---|---|---|---|---|---|
| 1 | `id` | `uuid` | `NOT NULL` | — | `—` | — |
| 2 | `user_profile_id` | `uuid` | `NOT NULL` | — | `—` | — |
| 3 | `submission_number` | `integer (prec=32,scale=0)` | `NOT NULL` | — | `—` | — |
| 4 | `account_type` | `character varying(50) (len=50)` | `NOT NULL` | — | `—` | — |
| 5 | `snapshot_data_payload` | `jsonb` | `NOT NULL` | — | `—` | — |
| 6 | `snapshot_sha256` | `character varying(64) (len=64)` | `NOT NULL` | — | `—` | — |
| 7 | `captured_at_utc` | `timestamp with time zone (dt_prec=6)` | `NOT NULL` | — | `—` | — |
| 8 | `draft_subject_type` | `character varying(50) (len=50)` | `YES` | — | `—` | — |

---

## 4. العلاقات والقيود (`819` قيداً)

- **ملخص العلاقات:** جميع المفاتيح الأجنبية (`73`) داخل المخطط المالك نفسه، وعدد العلاقات العابرة للمخططات (**`Cross-Schema FKs`**) هو **`0` (`0`)**.
- **الجداول التي لا تملك أي علاقة أجنبية (`0` FK صادر و`0` FK وارد — عددها `17`):** `administration.__EFMigrationsHistory`، `administration.admin_audit_logs`، `administration.system_settings`، `administration.vehicle_combination_compatibility_reviews`، `identity.__EFMigrationsHistory`، `identity.otp_challenges`، `identity.otp_send_logs`، `identity.password_recovery_send_logs`، `identity.phone_lockouts`، `identity.verification_proofs`، `transport_resources.__EFMigrationsHistory`، `transport_resources.vehicle_combinations`، `transport_resources.vehicle_documents`، `transport_resources.vehicle_drafts`، `transport_resources.vehicles`، `user_management.__EFMigrationsHistory`، `user_management.document_upload_operations`.

### 4.1 المفاتيح الأساسية (`PRIMARY KEY` — `77`)

| الجدول (`Schema.Table`) | اسم القيد | الأعمدة / التعريف |
|---|---|---|
| `administration.__EFMigrationsHistory` | `PK___EFMigrationsHistory` | `PRIMARY KEY ("MigrationId")` |
| `administration.admin_audit_logs` | `PK_admin_audit_logs` | `PRIMARY KEY (id)` |
| `administration.admin_employees` | `pk_admin_employees` | `PRIMARY KEY (admin_account_id)` |
| `administration.admin_override_operations` | `PK_admin_override_operations` | `PRIMARY KEY (id)` |
| `administration.document_audit_records` | `PK_document_audit_records` | `PRIMARY KEY (id)` |
| `administration.rejection_reason_items` | `PK_rejection_reason_items` | `PRIMARY KEY (id)` |
| `administration.system_settings` | `PK_system_settings` | `PRIMARY KEY (key)` |
| `administration.vehicle_combination_compatibility_reviews` | `PK_vehicle_combination_compatibility_reviews` | `PRIMARY KEY (id)` |
| `administration.verification_cases` | `PK_verification_cases` | `PRIMARY KEY (id)` |
| `administration.verification_claims` | `PK_verification_claims` | `PRIMARY KEY (id)` |
| `administration.verification_decisions` | `PK_verification_decisions` | `PRIMARY KEY (id)` |
| `identity.AspNetRoleClaims` | `PK_AspNetRoleClaims` | `PRIMARY KEY ("Id")` |
| `identity.AspNetRoles` | `PK_AspNetRoles` | `PRIMARY KEY ("Id")` |
| `identity.AspNetUserClaims` | `PK_AspNetUserClaims` | `PRIMARY KEY ("Id")` |
| `identity.AspNetUserLogins` | `PK_AspNetUserLogins` | `PRIMARY KEY ("LoginProvider", "ProviderKey")` |
| `identity.AspNetUserRoles` | `PK_AspNetUserRoles` | `PRIMARY KEY ("UserId", "RoleId")` |
| `identity.AspNetUserTokens` | `PK_AspNetUserTokens` | `PRIMARY KEY ("UserId", "LoginProvider", "Name")` |
| `identity.AspNetUsers` | `PK_AspNetUsers` | `PRIMARY KEY ("Id")` |
| `identity.__EFMigrationsHistory` | `PK___EFMigrationsHistory` | `PRIMARY KEY ("MigrationId")` |
| `identity.admin_accounts` | `pk_admin_accounts` | `PRIMARY KEY (id)` |
| `identity.admin_bootstrap_state` | `pk_admin_bootstrap_state` | `PRIMARY KEY (id)` |
| `identity.admin_refresh_tokens` | `pk_admin_refresh_tokens` | `PRIMARY KEY (id)` |
| `identity.admin_sessions` | `pk_admin_sessions` | `PRIMARY KEY (id)` |
| `identity.device_otp_send_logs` | `PK_device_otp_send_logs` | `PRIMARY KEY (id)` |
| `identity.device_verification_challenges` | `PK_device_verification_challenges` | `PRIMARY KEY (id)` |
| `identity.otp_challenges` | `PK_otp_challenges` | `PRIMARY KEY (id)` |
| `identity.otp_send_logs` | `PK_otp_send_logs` | `PRIMARY KEY (id)` |
| `identity.password_recoveries` | `PK_password_recoveries` | `PRIMARY KEY (id)` |
| `identity.password_recovery_send_logs` | `PK_password_recovery_send_logs` | `PRIMARY KEY (id)` |
| `identity.phone_lockouts` | `PK_phone_lockouts` | `PRIMARY KEY (phone_number)` |
| `identity.provisioning_requests` | `PK_provisioning_requests` | `PRIMARY KEY (provisioning_request_id)` |
| `identity.refresh_tokens` | `PK_refresh_tokens` | `PRIMARY KEY (id)` |
| `identity.restricted_access_records` | `PK_restricted_access_records` | `PRIMARY KEY (id)` |
| `identity.trusted_devices` | `PK_trusted_devices` | `PRIMARY KEY (id)` |
| `identity.user_sessions` | `PK_user_sessions` | `PRIMARY KEY (id)` |
| `identity.verification_proofs` | `PK_verification_proofs` | `PRIMARY KEY (id)` |
| `transport_resources.__EFMigrationsHistory` | `PK___EFMigrationsHistory` | `PRIMARY KEY ("MigrationId")` |
| `transport_resources.vehicle_combinations` | `PK_vehicle_combinations` | `PRIMARY KEY (id)` |
| `transport_resources.vehicle_documents` | `PK_vehicle_documents` | `PRIMARY KEY (id)` |
| `transport_resources.vehicle_drafts` | `PK_vehicle_drafts` | `PRIMARY KEY (id)` |
| `transport_resources.vehicle_snapshot_documents` | `PK_vehicle_snapshot_documents` | `PRIMARY KEY (id)` |
| `transport_resources.vehicle_verification_requests` | `PK_vehicle_verification_requests` | `PRIMARY KEY (id)` |
| `transport_resources.vehicle_verification_snapshots` | `PK_vehicle_verification_snapshots` | `PRIMARY KEY (id)` |
| `transport_resources.vehicles` | `PK_vehicles` | `PRIMARY KEY (id)` |
| `user_management.__EFMigrationsHistory` | `PK___EFMigrationsHistory` | `PRIMARY KEY ("MigrationId")` |
| `user_management.authorized_representatives` | `PK_authorized_representatives` | `PRIMARY KEY (id)` |
| `user_management.commercial_activity_catalog` | `PK_commercial_activity_catalog` | `PRIMARY KEY (id)` |
| `user_management.company_legal_form_catalog` | `PK_company_legal_form_catalog` | `PRIMARY KEY (id)` |
| `user_management.company_merchant_profiles` | `PK_company_merchant_profiles` | `PRIMARY KEY (user_profile_id)` |
| `user_management.document_upload_operations` | `PK_document_upload_operations` | `PRIMARY KEY (id)` |
| `user_management.driver_license_drafts` | `PK_driver_license_drafts` | `PRIMARY KEY (id)` |
| `user_management.driver_profiles` | `PK_driver_profiles` | `PRIMARY KEY (user_profile_id)` |
| `user_management.individual_merchant_profiles` | `PK_individual_merchant_profiles` | `PRIMARY KEY (user_profile_id)` |
| `user_management.individual_profiles` | `PK_individual_profiles` | `PRIMARY KEY (user_profile_id)` |
| `user_management.merchant_selected_activities` | `PK_merchant_selected_activities` | `PRIMARY KEY (id)` |
| `user_management.profile_documents` | `PK_profile_documents` | `PRIMARY KEY (id)` |
| `user_management.registration_operations` | `PK_registration_operations` | `PRIMARY KEY (idempotency_key)` |
| `user_management.registration_processes` | `PK_registration_processes` | `PRIMARY KEY (registration_binding_id)` |
| `user_management.transport_company_foundation_drafts` | `PK_transport_company_foundation_drafts` | `PRIMARY KEY (id)` |
| `user_management.transport_company_license_draft_documents` | `PK_transport_company_license_draft_documents` | `PRIMARY KEY (id)` |
| `user_management.transport_company_license_drafts` | `PK_transport_company_license_drafts` | `PRIMARY KEY (id)` |
| `user_management.transport_company_license_version_documents` | `PK_transport_company_license_version_documents` | `PRIMARY KEY (id)` |
| `user_management.transport_company_license_versions` | `PK_transport_company_license_versions` | `PRIMARY KEY (id)` |
| `user_management.transport_company_licenses` | `PK_transport_company_licenses` | `PRIMARY KEY (id)` |
| `user_management.transport_company_profiles` | `PK_transport_company_profiles` | `PRIMARY KEY (user_profile_id)` |
| `user_management.transport_license_authority_audit_logs` | `PK_transport_license_authority_audit_logs` | `PRIMARY KEY (id)` |
| `user_management.transport_license_issuing_authority_catalog` | `PK_transport_license_issuing_authority_catalog` | `PRIMARY KEY (id)` |
| `user_management.transport_office_activity_authorizations` | `PK_transport_office_activity_authorizations` | `PRIMARY KEY (id)` |
| `user_management.transport_office_activity_license_versions` | `PK_transport_office_activity_license_versions` | `PRIMARY KEY (id)` |
| `user_management.transport_office_license_drafts` | `PK_transport_office_license_drafts` | `PRIMARY KEY (id)` |
| `user_management.transport_office_profiles` | `PK_transport_office_profiles` | `PRIMARY KEY (user_profile_id)` |
| `user_management.user_profile_drafts` | `PK_user_profile_drafts` | `PRIMARY KEY (id)` |
| `user_management.user_profiles` | `PK_user_profiles` | `PRIMARY KEY (id)` |
| `user_management.verification_documents` | `PK_verification_documents` | `PRIMARY KEY (id)` |
| `user_management.verification_requests` | `PK_verification_requests` | `PRIMARY KEY (id)` |
| `user_management.verification_snapshot_documents` | `PK_verification_snapshot_documents` | `PRIMARY KEY (id)` |
| `user_management.verification_snapshots` | `PK_verification_snapshots` | `PRIMARY KEY (id)` |

### 4.2 المفاتيح الأجنبية (`FOREIGN KEY` — `73`)

| Schema | الجدول | اسم القيد | الجدول الهدف (`Schema.Table`) | ON DELETE | ON UPDATE | التعريف الكامل |
|---|---|---|---|---|---|---|
| `administration` | `admin_employees` | `fk_admin_employees_created_by` | `administration.admin_employees` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (created_by_admin_account_id) REFERENCES administration.admin_employees(admin_account_id) ON DELETE RESTRICT` |
| `administration` | `admin_employees` | `fk_admin_employees_deactivated_by` | `administration.admin_employees` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (deactivated_by_admin_account_id) REFERENCES administration.admin_employees(admin_account_id) ON DELETE RESTRICT` |
| `administration` | `admin_employees` | `fk_admin_employees_updated_by` | `administration.admin_employees` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (updated_by_admin_account_id) REFERENCES administration.admin_employees(admin_account_id) ON DELETE RESTRICT` |
| `administration` | `admin_override_operations` | `FK_admin_override_operations_verification_cases_case_id` | `administration.verification_cases` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (case_id) REFERENCES administration.verification_cases(id) ON DELETE CASCADE` |
| `administration` | `document_audit_records` | `FK_document_audit_records_verification_cases_case_id` | `administration.verification_cases` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (case_id) REFERENCES administration.verification_cases(id) ON DELETE CASCADE` |
| `administration` | `rejection_reason_items` | `FK_rejection_reason_items_verification_decisions_decision_id` | `administration.verification_decisions` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (decision_id) REFERENCES administration.verification_decisions(id) ON DELETE CASCADE` |
| `administration` | `verification_claims` | `FK_verification_claims_verification_cases_case_id` | `administration.verification_cases` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (case_id) REFERENCES administration.verification_cases(id) ON DELETE CASCADE` |
| `administration` | `verification_decisions` | `FK_verification_decisions_verification_cases_case_id` | `administration.verification_cases` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (case_id) REFERENCES administration.verification_cases(id) ON DELETE CASCADE` |
| `identity` | `AspNetRoleClaims` | `FK_AspNetRoleClaims_AspNetRoles_RoleId` | `identity.AspNetRoles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY ("RoleId") REFERENCES identity."AspNetRoles"("Id") ON DELETE CASCADE` |
| `identity` | `AspNetUserClaims` | `FK_AspNetUserClaims_AspNetUsers_UserId` | `identity.AspNetUsers` | `CASCADE` | `NO ACTION` | `FOREIGN KEY ("UserId") REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE` |
| `identity` | `AspNetUserLogins` | `FK_AspNetUserLogins_AspNetUsers_UserId` | `identity.AspNetUsers` | `CASCADE` | `NO ACTION` | `FOREIGN KEY ("UserId") REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE` |
| `identity` | `AspNetUserRoles` | `FK_AspNetUserRoles_AspNetRoles_RoleId` | `identity.AspNetRoles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY ("RoleId") REFERENCES identity."AspNetRoles"("Id") ON DELETE CASCADE` |
| `identity` | `AspNetUserRoles` | `FK_AspNetUserRoles_AspNetUsers_UserId` | `identity.AspNetUsers` | `CASCADE` | `NO ACTION` | `FOREIGN KEY ("UserId") REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE` |
| `identity` | `AspNetUserTokens` | `FK_AspNetUserTokens_AspNetUsers_UserId` | `identity.AspNetUsers` | `CASCADE` | `NO ACTION` | `FOREIGN KEY ("UserId") REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE` |
| `identity` | `admin_bootstrap_state` | `fk_admin_bootstrap_state_admin_account` | `identity.admin_accounts` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (bootstrap_admin_account_id) REFERENCES identity.admin_accounts(id) ON DELETE RESTRICT` |
| `identity` | `admin_refresh_tokens` | `fk_admin_refresh_tokens_parent` | `identity.admin_refresh_tokens` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (parent_token_id) REFERENCES identity.admin_refresh_tokens(id) ON DELETE RESTRICT` |
| `identity` | `admin_refresh_tokens` | `fk_admin_refresh_tokens_session` | `identity.admin_sessions` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (session_id) REFERENCES identity.admin_sessions(id) ON DELETE RESTRICT` |
| `identity` | `admin_sessions` | `fk_admin_sessions_admin_account` | `identity.admin_accounts` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (admin_account_id) REFERENCES identity.admin_accounts(id) ON DELETE RESTRICT` |
| `identity` | `device_otp_send_logs` | `FK_device_otp_send_logs_device_verification_challenges_challen~` | `identity.device_verification_challenges` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (challenge_id) REFERENCES identity.device_verification_challenges(id) ON DELETE RESTRICT` |
| `identity` | `device_verification_challenges` | `FK_device_verification_challenges_AspNetUsers_user_id` | `identity.AspNetUsers` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_id) REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE` |
| `identity` | `device_verification_challenges` | `FK_device_verification_challenges_trusted_devices_trusted_devi~` | `identity.trusted_devices` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (trusted_device_id) REFERENCES identity.trusted_devices(id) ON DELETE RESTRICT` |
| `identity` | `device_verification_challenges` | `FK_device_verification_challenges_user_sessions_user_session_id` | `identity.user_sessions` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (user_session_id) REFERENCES identity.user_sessions(id) ON DELETE RESTRICT` |
| `identity` | `password_recoveries` | `FK_password_recoveries_AspNetUsers_user_id` | `identity.AspNetUsers` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_id) REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE` |
| `identity` | `provisioning_requests` | `FK_provisioning_requests_AspNetUsers_identity_user_id` | `identity.AspNetUsers` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (identity_user_id) REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE` |
| `identity` | `refresh_tokens` | `FK_refresh_tokens_refresh_tokens_replaced_by_token_id` | `identity.refresh_tokens` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (replaced_by_token_id) REFERENCES identity.refresh_tokens(id) ON DELETE RESTRICT` |
| `identity` | `refresh_tokens` | `FK_refresh_tokens_user_sessions_session_id` | `identity.user_sessions` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (session_id) REFERENCES identity.user_sessions(id) ON DELETE CASCADE` |
| `identity` | `restricted_access_records` | `FK_restricted_access_records_AspNetUsers_user_id` | `identity.AspNetUsers` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (user_id) REFERENCES identity."AspNetUsers"("Id") ON DELETE RESTRICT` |
| `identity` | `restricted_access_records` | `FK_restricted_access_records_restricted_access_records_replace~` | `identity.restricted_access_records` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (replaces_record_id) REFERENCES identity.restricted_access_records(id) ON DELETE RESTRICT` |
| `identity` | `restricted_access_records` | `FK_restricted_access_records_trusted_devices_trusted_device_id` | `identity.trusted_devices` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (trusted_device_id) REFERENCES identity.trusted_devices(id) ON DELETE RESTRICT` |
| `identity` | `trusted_devices` | `FK_trusted_devices_AspNetUsers_user_id` | `identity.AspNetUsers` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_id) REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE` |
| `identity` | `user_sessions` | `FK_user_sessions_AspNetUsers_user_id` | `identity.AspNetUsers` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_id) REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE` |
| `identity` | `user_sessions` | `FK_user_sessions_trusted_devices_trusted_device_id` | `identity.trusted_devices` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (trusted_device_id) REFERENCES identity.trusted_devices(id) ON DELETE RESTRICT` |
| `transport_resources` | `vehicle_snapshot_documents` | `FK_vehicle_snapshot_documents_vehicle_verification_snapshots_s~` | `transport_resources.vehicle_verification_snapshots` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (snapshot_id) REFERENCES transport_resources.vehicle_verification_snapshots(id) ON DELETE CASCADE` |
| `transport_resources` | `vehicle_verification_requests` | `FK_vehicle_verification_requests_vehicle_verification_snapshot~` | `transport_resources.vehicle_verification_snapshots` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (snapshot_id) REFERENCES transport_resources.vehicle_verification_snapshots(id) ON DELETE CASCADE` |
| `user_management` | `authorized_representatives` | `FK_authorized_representatives_company_merchant_profiles_compan~` | `user_management.company_merchant_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (company_merchant_profile_id) REFERENCES user_management.company_merchant_profiles(user_profile_id) ON DELETE CASCADE` |
| `user_management` | `company_merchant_profiles` | `FK_company_merchant_profiles_user_profiles_user_profile_id` | `user_management.user_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE` |
| `user_management` | `driver_license_drafts` | `FK_driver_license_drafts_user_profiles_user_profile_id` | `user_management.user_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE` |
| `user_management` | `driver_profiles` | `FK_driver_profiles_user_profiles_user_profile_id` | `user_management.user_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE` |
| `user_management` | `individual_merchant_profiles` | `FK_individual_merchant_profiles_user_profiles_user_profile_id` | `user_management.user_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE` |
| `user_management` | `individual_profiles` | `FK_individual_profiles_user_profiles_user_profile_id` | `user_management.user_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE` |
| `user_management` | `merchant_selected_activities` | `FK_merchant_selected_activities_commercial_activity_catalog_ac~` | `user_management.commercial_activity_catalog` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (activity_catalog_id) REFERENCES user_management.commercial_activity_catalog(id) ON DELETE RESTRICT` |
| `user_management` | `merchant_selected_activities` | `FK_merchant_selected_activities_user_profiles_user_profile_id` | `user_management.user_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE` |
| `user_management` | `profile_documents` | `FK_profile_documents_user_profiles_user_profile_id` | `user_management.user_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE` |
| `user_management` | `registration_operations` | `FK_registration_operations_registration_processes_registration~` | `user_management.registration_processes` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (registration_binding_id) REFERENCES user_management.registration_processes(registration_binding_id) ON DELETE CASCADE` |
| `user_management` | `transport_company_foundation_drafts` | `FK_transport_company_foundation_drafts_company_legal_form_cata~` | `user_management.company_legal_form_catalog` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (legal_form_id) REFERENCES user_management.company_legal_form_catalog(id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_foundation_drafts` | `FK_transport_company_foundation_drafts_transport_company_profi~` | `user_management.transport_company_profiles` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (transport_company_profile_id) REFERENCES user_management.transport_company_profiles(user_profile_id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_foundation_drafts` | `FK_transport_company_foundation_drafts_verification_documents_~` | `user_management.verification_documents` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (commercial_registration_document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_license_draft_documents` | `FK_transport_company_license_draft_documents_transport_company~` | `user_management.transport_company_license_drafts` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (license_draft_id) REFERENCES user_management.transport_company_license_drafts(id) ON DELETE CASCADE` |
| `user_management` | `transport_company_license_draft_documents` | `FK_transport_company_license_draft_documents_verification_docu~` | `user_management.verification_documents` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_license_draft_documents` | `FK_transport_company_license_draft_documents_verification_doc~1` | `user_management.verification_documents` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (superseded_document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_license_drafts` | `FK_transport_company_license_drafts_transport_company_profiles~` | `user_management.transport_company_profiles` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (transport_company_profile_id) REFERENCES user_management.transport_company_profiles(user_profile_id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_license_drafts` | `FK_transport_company_license_drafts_verification_documents_tra~` | `user_management.verification_documents` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (transport_license_document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_license_version_documents` | `FK_transport_company_license_version_documents_transport_compa~` | `user_management.transport_company_license_versions` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (license_version_id) REFERENCES user_management.transport_company_license_versions(id) ON DELETE CASCADE` |
| `user_management` | `transport_company_license_version_documents` | `FK_transport_company_license_version_documents_verification_do~` | `user_management.verification_documents` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_license_versions` | `FK_transport_company_license_versions_transport_company_licens~` | `user_management.transport_company_licenses` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (transport_company_license_id) REFERENCES user_management.transport_company_licenses(id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_license_versions` | `FK_transport_company_license_versions_transport_company_profil~` | `user_management.transport_company_profiles` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (transport_company_profile_id) REFERENCES user_management.transport_company_profiles(user_profile_id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_license_versions` | `FK_transport_company_license_versions_verification_documents_a~` | `user_management.verification_documents` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (approved_license_document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_licenses` | `FK_transport_company_licenses_transport_company_license_versio~` | `user_management.transport_company_license_versions` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (active_effective_version_id) REFERENCES user_management.transport_company_license_versions(id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_licenses` | `FK_transport_company_licenses_transport_company_license_versi~1` | `user_management.transport_company_license_versions` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (latest_approved_version_id) REFERENCES user_management.transport_company_license_versions(id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_licenses` | `FK_transport_company_licenses_transport_company_profiles_trans~` | `user_management.transport_company_profiles` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (transport_company_profile_id) REFERENCES user_management.transport_company_profiles(user_profile_id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_profiles` | `FK_transport_company_profiles_company_legal_form_catalog_legal~` | `user_management.company_legal_form_catalog` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (legal_form_id) REFERENCES user_management.company_legal_form_catalog(id) ON DELETE RESTRICT` |
| `user_management` | `transport_company_profiles` | `FK_transport_company_profiles_user_profiles_user_profile_id` | `user_management.user_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE` |
| `user_management` | `transport_company_profiles` | `FK_transport_company_profiles_verification_documents_foundatio~` | `user_management.verification_documents` | `RESTRICT` | `NO ACTION` | `FOREIGN KEY (foundation_document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT` |
| `user_management` | `transport_license_authority_audit_logs` | `FK_transport_license_authority_audit_logs_transport_license_is~` | `user_management.transport_license_issuing_authority_catalog` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (issuing_authority_id) REFERENCES user_management.transport_license_issuing_authority_catalog(id) ON DELETE CASCADE` |
| `user_management` | `transport_office_activity_authorizations` | `FK_transport_office_activity_authorizations_transport_office_p~` | `user_management.transport_office_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (transport_office_profile_id) REFERENCES user_management.transport_office_profiles(user_profile_id) ON DELETE CASCADE` |
| `user_management` | `transport_office_activity_license_versions` | `FK_transport_office_activity_license_versions_transport_office~` | `user_management.transport_office_activity_authorizations` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (activity_authorization_id) REFERENCES user_management.transport_office_activity_authorizations(id) ON DELETE CASCADE` |
| `user_management` | `transport_office_license_drafts` | `FK_transport_office_license_drafts_user_profiles_user_profile_~` | `user_management.user_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE` |
| `user_management` | `transport_office_profiles` | `FK_transport_office_profiles_user_profiles_user_profile_id` | `user_management.user_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE` |
| `user_management` | `user_profile_drafts` | `FK_user_profile_drafts_user_profiles_user_profile_id` | `user_management.user_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE` |
| `user_management` | `verification_requests` | `FK_verification_requests_user_profiles_user_profile_id` | `user_management.user_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE` |
| `user_management` | `verification_requests` | `FK_verification_requests_verification_snapshots_snapshot_id` | `user_management.verification_snapshots` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (snapshot_id) REFERENCES user_management.verification_snapshots(id) ON DELETE CASCADE` |
| `user_management` | `verification_snapshot_documents` | `FK_verification_snapshot_documents_verification_snapshots_snap~` | `user_management.verification_snapshots` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (snapshot_id) REFERENCES user_management.verification_snapshots(id) ON DELETE CASCADE` |
| `user_management` | `verification_snapshots` | `FK_verification_snapshots_user_profiles_user_profile_id` | `user_management.user_profiles` | `CASCADE` | `NO ACTION` | `FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE` |

### 4.3 قيود التفرد والتحقق والاستبعاد (`UNIQUE`, `CHECK`, `EXCLUSION`)

| النوع | الجدول | اسم القيد | التعريف | Validated |
|---|---|---|---|---|
| `CHECK` | `administration.admin_employees` | `ck_admin_employees_deactivation_consistency` | `CHECK (is_active = true AND deactivated_at_utc IS NULL AND deactivated_by_admin_account_id IS NULL AND deactivation_reason IS NULL OR is_active = false AND deactivated_at_utc IS NOT NULL AND deactivated_by_admin_account_id IS NOT NULL AND deactivation_reason IS NOT NULL AND char_length(btrim(deactivation_reason)) > 0)` | `True` |
| `CHECK` | `administration.admin_employees` | `ck_admin_employees_reviewer_specialization` | `CHECK (role_name::text = 'VerificationReviewer'::text AND reviewer_specialization IS NOT NULL AND (reviewer_specialization::text = ANY (ARRAY['Shipper'::character varying, 'CommercialShipper'::character varying, 'TransportPartner'::character varying, 'Driver'::character varying]::text[])) OR role_name::text <> 'VerificationReviewer'::text AND reviewer_specialization IS NULL)` | `True` |
| `CHECK` | `administration.admin_employees` | `ck_admin_employees_role_name` | `CHECK (role_name::text = ANY (ARRAY['SuperAdmin'::character varying, 'VerificationReviewer'::character varying, 'Admin'::character varying, 'Support'::character varying, 'FinanceAdmin'::character varying]::text[]))` | `True` |
| `CHECK` | `administration.verification_cases` | `ck_verification_cases_valid_account_type` | `CHECK (account_type::text = ANY (ARRAY['Customer'::character varying, 'IndividualMerchant'::character varying, 'CompanyMerchant'::character varying, 'Driver'::character varying, 'TransportOffice'::character varying, 'TransportCompany'::character varying]::text[]))` | `True` |
| `CHECK` | `administration.verification_cases` | `ck_verification_cases_valid_draft_subject_type` | `CHECK (draft_subject_type IS NULL OR (draft_subject_type::text = ANY (ARRAY['PersonalIdentity'::character varying, 'DriverLicense'::character varying, 'VehicleIntegrated'::character varying, 'VehicleTractor'::character varying, 'VehicleTrailer'::character varying, 'IndividualMerchantCommercial'::character varying, 'CompanyMerchantCommercial'::character varying, 'TransportOfficeFoundation'::character varying, 'TransportOfficeCargoOfficeLicense'::character varying, 'TransportOfficeCargoAgencyLicense'::character varying, 'TransportCompanyFoundation'::character varying, 'TransportCompanyLicense'::character varying]::text[])))` | `True` |
| `CHECK` | `identity.AspNetUsers` | `chk_aspnetusers_account_status_is_enabled_sync` | `CHECK (account_status = 3 AND "IsEnabled" = false OR (account_status = ANY (ARRAY[1, 2])) AND "IsEnabled" = true)` | `True` |
| `CHECK` | `identity.admin_accounts` | `ck_admin_accounts_concurrency_stamp_nonempty` | `CHECK (char_length(btrim(concurrency_stamp::text)) > 0)` | `True` |
| `CHECK` | `identity.admin_accounts` | `ck_admin_accounts_email_nonempty` | `CHECK (char_length(btrim(email::text)) > 0)` | `True` |
| `CHECK` | `identity.admin_accounts` | `ck_admin_accounts_failed_login_count` | `CHECK (failed_login_count >= 0)` | `True` |
| `CHECK` | `identity.admin_accounts` | `ck_admin_accounts_normalized_email_nonempty` | `CHECK (char_length(btrim(normalized_email::text)) > 0)` | `True` |
| `CHECK` | `identity.admin_accounts` | `ck_admin_accounts_password_hash_nonempty` | `CHECK (char_length(btrim(password_hash)) > 0)` | `True` |
| `CHECK` | `identity.admin_accounts` | `ck_admin_accounts_security_stamp_nonempty` | `CHECK (char_length(btrim(security_stamp::text)) > 0)` | `True` |
| `UNIQUE` | `identity.admin_accounts` | `uq_admin_accounts_normalized_email` | `UNIQUE (normalized_email)` | `True` |
| `CHECK` | `identity.admin_bootstrap_state` | `ck_admin_bootstrap_state_completion_consistency` | `CHECK (is_completed = false AND bootstrap_admin_account_id IS NULL AND completed_at_utc IS NULL OR is_completed = true AND bootstrap_admin_account_id IS NOT NULL AND completed_at_utc IS NOT NULL)` | `True` |
| `CHECK` | `identity.admin_bootstrap_state` | `ck_admin_bootstrap_state_singleton` | `CHECK (id = 1)` | `True` |
| `CHECK` | `identity.admin_refresh_tokens` | `ck_admin_refresh_tokens_expiry_after_creation` | `CHECK (expires_at_utc > created_at_utc)` | `True` |
| `CHECK` | `identity.admin_refresh_tokens` | `ck_admin_refresh_tokens_hash_length` | `CHECK (octet_length(token_hash) = 32)` | `True` |
| `CHECK` | `identity.admin_refresh_tokens` | `ck_admin_refresh_tokens_revoked_after_creation` | `CHECK (revoked_at_utc IS NULL OR revoked_at_utc >= created_at_utc)` | `True` |
| `CHECK` | `identity.admin_refresh_tokens` | `ck_admin_refresh_tokens_used_after_creation` | `CHECK (used_at_utc IS NULL OR used_at_utc >= created_at_utc)` | `True` |
| `UNIQUE` | `identity.admin_refresh_tokens` | `uq_admin_refresh_tokens_token_hash` | `UNIQUE (token_hash)` | `True` |
| `CHECK` | `identity.admin_sessions` | `ck_admin_sessions_absolute_expiry` | `CHECK (absolute_expires_at_utc = (created_at_utc + '08:00:00'::interval))` | `True` |
| `CHECK` | `identity.admin_sessions` | `ck_admin_sessions_active_credential_consistency` | `CHECK (is_active = true AND session_token_hash IS NOT NULL AND ended_at_utc IS NULL AND end_reason_code IS NULL OR is_active = false AND session_token_hash IS NULL AND ended_at_utc IS NOT NULL AND end_reason_code IS NOT NULL AND (end_reason_code::text = ANY (ARRAY['IdleTimeout'::character varying, 'AbsoluteMaxCapReached'::character varying, 'ReplacedByNewLogin'::character varying, 'UserLogout'::character varying, 'AdminRevoked'::character varying]::text[])))` | `True` |
| `CHECK` | `identity.admin_sessions` | `ck_admin_sessions_activity_after_creation` | `CHECK (last_activity_at_utc >= created_at_utc)` | `True` |
| `CHECK` | `identity.admin_sessions` | `ck_admin_sessions_end_after_creation` | `CHECK (ended_at_utc IS NULL OR ended_at_utc >= created_at_utc)` | `True` |
| `CHECK` | `identity.admin_sessions` | `ck_admin_sessions_idle_expiry` | `CHECK (idle_expires_at_utc = LEAST(last_activity_at_utc + '00:30:00'::interval, absolute_expires_at_utc))` | `True` |
| `CHECK` | `identity.admin_sessions` | `ck_admin_sessions_token_hash_length` | `CHECK (session_token_hash IS NULL OR octet_length(session_token_hash) = 32)` | `True` |
| `CHECK` | `identity.device_otp_send_logs` | `chk_device_otp_send_logs_status` | `CHECK (status::text = ANY (ARRAY['Reserved'::character varying, 'Succeeded'::character varying, 'FailedReleased'::character varying]::text[]))` | `True` |
| `CHECK` | `identity.device_otp_send_logs` | `chk_device_otp_send_logs_status_timestamps` | `CHECK (status::text = 'Reserved'::text AND reservation_expires_at_utc IS NOT NULL AND completed_at_utc IS NULL OR (status::text = ANY (ARRAY['Succeeded'::character varying, 'FailedReleased'::character varying]::text[])) AND reservation_expires_at_utc IS NULL AND completed_at_utc IS NOT NULL)` | `True` |
| `CHECK` | `identity.device_verification_challenges` | `chk_device_verification_challenges_consumed_sync` | `CHECK (is_consumed = false AND consumed_at_utc IS NULL OR is_consumed = true AND consumed_at_utc IS NOT NULL)` | `True` |
| `CHECK` | `identity.device_verification_challenges` | `chk_device_verification_challenges_context_consistency` | `CHECK (NOT (login_attempt_id IS NOT NULL AND user_session_id IS NOT NULL) AND (purpose::text = 'NewDeviceLogin'::text AND login_attempt_id IS NOT NULL AND user_session_id IS NULL OR purpose::text = 'TrustExpiredRelogin'::text AND login_attempt_id IS NOT NULL AND trusted_device_id IS NOT NULL AND user_session_id IS NULL OR purpose::text = 'AccountRecoveryKeepPhone'::text AND login_attempt_id IS NULL AND user_session_id IS NULL OR purpose::text = 'ChangePasswordVerification'::text AND login_attempt_id IS NULL AND user_session_id IS NOT NULL))` | `True` |
| `CHECK` | `identity.device_verification_challenges` | `chk_device_verification_challenges_counters` | `CHECK (failed_attempts >= 0 AND resend_count >= 0)` | `True` |
| `CHECK` | `identity.device_verification_challenges` | `chk_device_verification_challenges_purpose` | `CHECK (purpose::text = ANY (ARRAY['NewDeviceLogin'::character varying, 'TrustExpiredRelogin'::character varying, 'AccountRecoveryKeepPhone'::character varying, 'ChangePasswordVerification'::character varying]::text[]))` | `True` |
| `CHECK` | `identity.device_verification_challenges` | `chk_device_verification_challenges_send_timestamps_sync` | `CHECK (last_sent_at_utc IS NULL AND resend_available_at_utc IS NULL AND expires_at_utc IS NULL OR last_sent_at_utc IS NOT NULL AND resend_available_at_utc IS NOT NULL AND expires_at_utc IS NOT NULL)` | `True` |
| `CHECK` | `identity.otp_send_logs` | `ck_otp_send_logs_reservation_consistency` | `CHECK (status::text = 'Reserved'::text AND reservation_expires_at_utc IS NOT NULL OR (status::text = ANY (ARRAY['Succeeded'::character varying, 'FailedReleased'::character varying]::text[])) AND reservation_expires_at_utc IS NULL)` | `True` |
| `CHECK` | `identity.otp_send_logs` | `ck_otp_send_logs_valid_status` | `CHECK (status::text = ANY (ARRAY['Reserved'::character varying, 'Succeeded'::character varying, 'FailedReleased'::character varying]::text[]))` | `True` |
| `CHECK` | `identity.refresh_tokens` | `ck_refresh_tokens_expiry_after_creation` | `CHECK (expires_at_utc > created_at_utc)` | `True` |
| `CHECK` | `identity.refresh_tokens` | `ck_refresh_tokens_fingerprint_length` | `CHECK (refresh_operation_id IS NULL AND refresh_request_fingerprint IS NULL OR refresh_operation_id IS NOT NULL AND refresh_request_fingerprint IS NOT NULL AND octet_length(refresh_request_fingerprint) = 32)` | `True` |
| `CHECK` | `identity.refresh_tokens` | `ck_refresh_tokens_recovery_result_consistency` | `CHECK (encrypted_refresh_result IS NULL AND refresh_result_key_version IS NULL AND refresh_result_expires_at_utc IS NULL OR encrypted_refresh_result IS NOT NULL AND octet_length(encrypted_refresh_result) > 0 AND refresh_result_key_version IS NOT NULL AND refresh_result_expires_at_utc IS NOT NULL AND refresh_operation_id IS NOT NULL AND refresh_request_fingerprint IS NOT NULL AND rotated_at_utc IS NOT NULL AND refresh_result_expires_at_utc >= rotated_at_utc AND refresh_result_expires_at_utc <= (rotated_at_utc + '00:02:00'::interval))` | `True` |
| `CHECK` | `identity.refresh_tokens` | `ck_refresh_tokens_revocation_consistency` | `CHECK (is_revoked = (revoked_at_utc IS NOT NULL))` | `True` |
| `CHECK` | `identity.refresh_tokens` | `ck_refresh_tokens_rotation_consistency` | `CHECK (rotated_at_utc IS NULL AND replaced_by_token_id IS NULL OR rotated_at_utc IS NOT NULL AND replaced_by_token_id IS NOT NULL)` | `True` |
| `CHECK` | `identity.refresh_tokens` | `ck_refresh_tokens_token_hash_length` | `CHECK (octet_length(token_hash) = 32)` | `True` |
| `CHECK` | `identity.restricted_access_records` | `chk_restricted_access_records_client_channel` | `CHECK (client_channel::text = ANY (ARRAY['Mobile'::character varying, 'WebPlatform'::character varying, 'PartnerWeb'::character varying]::text[]))` | `True` |
| `CHECK` | `identity.restricted_access_records` | `chk_restricted_access_records_issuance_consistency` | `CHECK ((issuance_status::text = ANY (ARRAY['Pending'::character varying, 'Failed'::character varying]::text[])) AND issued_at_utc IS NULL AND expires_at_utc IS NULL AND credential_hash IS NULL OR (issuance_status::text = ANY (ARRAY['Active'::character varying, 'Revoked'::character varying, 'Expired'::character varying]::text[])) AND issued_at_utc IS NOT NULL AND expires_at_utc IS NOT NULL AND credential_hash IS NOT NULL AND expires_at_utc > issued_at_utc)` | `True` |
| `CHECK` | `identity.restricted_access_records` | `chk_restricted_access_records_issuance_status` | `CHECK (issuance_status::text = ANY (ARRAY['Pending'::character varying, 'Active'::character varying, 'Failed'::character varying, 'Revoked'::character varying, 'Expired'::character varying]::text[]))` | `True` |
| `CHECK` | `identity.restricted_access_records` | `chk_restricted_access_records_support_review_consistency` | `CHECK (support_review_status::text = 'NotRequired'::text AND support_review_required_at_utc IS NULL OR (support_review_status::text = ANY (ARRAY['RequiresSupportReview'::character varying, 'Resolved'::character varying]::text[])) AND support_review_required_at_utc IS NOT NULL)` | `True` |
| `CHECK` | `identity.restricted_access_records` | `chk_restricted_access_records_support_review_status` | `CHECK (support_review_status::text = ANY (ARRAY['NotRequired'::character varying, 'RequiresSupportReview'::character varying, 'Resolved'::character varying]::text[]))` | `True` |
| `CHECK` | `identity.trusted_devices` | `chk_trusted_devices_client_channel` | `CHECK (client_channel::text = ANY (ARRAY['Mobile'::character varying, 'WebPlatform'::character varying, 'PartnerWeb'::character varying]::text[]))` | `True` |
| `CHECK` | `identity.trusted_devices` | `chk_trusted_devices_primary_not_revoked` | `CHECK (NOT (is_primary = true AND is_revoked = true))` | `True` |
| `CHECK` | `identity.trusted_devices` | `chk_trusted_devices_revocation_consistency` | `CHECK (is_revoked = false AND revoked_at_utc IS NULL OR is_revoked = true AND revoked_at_utc IS NOT NULL)` | `True` |
| `CHECK` | `identity.trusted_devices` | `chk_trusted_devices_trust_window` | `CHECK (trust_expires_at_utc > trusted_at_utc)` | `True` |
| `CHECK` | `identity.user_sessions` | `chk_user_sessions_active_revoked_sync` | `CHECK (is_active = false OR revoked_at_utc IS NULL)` | `True` |
| `CHECK` | `identity.user_sessions` | `chk_user_sessions_device_binding` | `CHECK (is_administrative_session = true AND trusted_device_id IS NULL OR is_administrative_session = false AND (is_active = false OR trusted_device_id IS NOT NULL))` | `True` |
| `CHECK` | `identity.user_sessions` | `chk_user_sessions_max_cap` | `CHECK (is_administrative_session = true OR max_session_expires_at_utc IS NOT NULL AND max_session_expires_at_utc = (created_at_utc + '30 days'::interval) AND refresh_token_expires_at_utc <= max_session_expires_at_utc)` | `True` |
| `CHECK` | `identity.user_sessions` | `chk_user_sessions_replacement_consistency` | `CHECK (replaced_by_device_name IS NULL AND replaced_at_utc IS NULL OR replaced_by_device_name IS NOT NULL AND replaced_at_utc IS NOT NULL)` | `True` |
| `CHECK` | `identity.user_sessions` | `ck_user_sessions_login_fingerprint_length` | `CHECK (login_operation_id IS NULL AND login_request_fingerprint IS NULL OR login_operation_id IS NOT NULL AND login_request_fingerprint IS NOT NULL AND octet_length(login_request_fingerprint) = 32)` | `True` |
| `CHECK` | `identity.user_sessions` | `ck_user_sessions_login_result_consistency` | `CHECK (encrypted_login_result IS NULL AND login_result_key_version IS NULL AND login_result_expires_at_utc IS NULL OR encrypted_login_result IS NOT NULL AND octet_length(encrypted_login_result) > 0 AND login_result_key_version IS NOT NULL AND login_result_expires_at_utc IS NOT NULL AND login_operation_id IS NOT NULL AND login_request_fingerprint IS NOT NULL AND login_result_expires_at_utc >= created_at_utc AND login_result_expires_at_utc <= (created_at_utc + '00:02:00'::interval))` | `True` |
| `CHECK` | `identity.user_sessions` | `ck_user_sessions_revoke_reason_consistency` | `CHECK (revoke_reason_code IS NULL OR is_active = false AND revoked_at_utc IS NOT NULL)` | `True` |
| `CHECK` | `user_management.driver_license_drafts` | `ck_driver_license_drafts_valid_license_type` | `CHECK (license_type IS NULL OR (license_type::text = ANY (ARRAY['HeavyTransport'::character varying, 'PublicWorksVehicles'::character varying, 'LightTransport'::character varying]::text[])))` | `True` |
| `CHECK` | `user_management.registration_processes` | `ck_registration_processes_valid_account_type` | `CHECK (account_type::text = ANY (ARRAY['Shipper'::character varying, 'Driver'::character varying, 'TransportPartner'::character varying]::text[]))` | `True` |
| `CHECK` | `user_management.registration_processes` | `ck_registration_processes_valid_status` | `CHECK (status::text = ANY (ARRAY['PendingVerification'::character varying, 'Verified'::character varying, 'PendingIdentityCreation'::character varying, 'IdentityCreated'::character varying, 'PendingProfileCreation'::character varying, 'RetryPending'::character varying, 'Completed'::character varying, 'Failed'::character varying, 'Cancelled'::character varying, 'Expired'::character varying]::text[]))` | `True` |
| `CHECK` | `user_management.transport_company_foundation_drafts` | `chk_company_foundation_draft_validity_consistency` | `CHECK ((draft_status = ANY (ARRAY[1, 3])) OR (draft_status = ANY (ARRAY[2, 4, 5])) AND company_name_ar IS NOT NULL AND btrim(company_name_ar::text) <> ''::text AND legal_form_id IS NOT NULL AND commercial_registration_number IS NOT NULL AND btrim(commercial_registration_number::text) <> ''::text AND commercial_registration_expiry_date IS NOT NULL AND tax_number IS NOT NULL AND btrim(tax_number::text) <> ''::text AND commercial_registration_document_id IS NOT NULL)` | `True` |
| `CHECK` | `user_management.transport_company_license_drafts` | `chk_company_license_draft_validity_consistency` | `CHECK ((draft_status = ANY (ARRAY[1, 3])) OR (draft_status = ANY (ARRAY[2, 4, 5])) AND transport_license_number IS NOT NULL AND btrim(transport_license_number::text) <> ''::text AND effective_from IS NOT NULL AND transport_license_document_id IS NOT NULL AND (is_indefinite = false AND effective_to IS NOT NULL AND official_document_expiry_date IS NOT NULL AND effective_from <= effective_to AND effective_to <= official_document_expiry_date OR is_indefinite = true AND effective_to IS NULL AND official_document_expiry_date IS NULL))` | `True` |
| `CHECK` | `user_management.transport_company_license_versions` | `chk_company_license_version_legacy_guard` | `CHECK (is_legacy_record = false OR is_indefinite = false AND official_document_expiry_date IS NULL)` | `True` |
| `CHECK` | `user_management.transport_company_license_versions` | `chk_company_license_version_validity_consistency` | `CHECK (effective_from IS NOT NULL AND (is_indefinite = false AND effective_to IS NOT NULL AND effective_to >= effective_from AND (is_legacy_record = true OR official_document_expiry_date IS NOT NULL AND effective_to <= official_document_expiry_date) OR is_indefinite = true AND is_legacy_record = false AND effective_to IS NULL AND official_document_expiry_date IS NULL))` | `True` |
| `EXCLUSION` | `user_management.transport_company_license_versions` | `uq_no_overlapping_company_activity_effective_versions` | `EXCLUDE USING gist (transport_company_profile_id WITH =, activity_kind WITH =, daterange(effective_from, COALESCE(effective_to, 'infinity'::date), '[]'::text) WITH &&) WHERE (is_current = true)` | `True` |
| `CHECK` | `user_management.user_profiles` | `ck_user_profiles_valid_account_type` | `CHECK (account_type::text = ANY (ARRAY['Shipper'::character varying, 'Driver'::character varying, 'TransportPartner'::character varying]::text[]))` | `True` |
| `CHECK` | `user_management.verification_requests` | `ck_verification_requests_valid_draft_subject_type` | `CHECK (draft_subject_type IS NULL OR (draft_subject_type::text = ANY (ARRAY['PersonalIdentity'::character varying, 'DriverLicense'::character varying, 'VehicleIntegrated'::character varying, 'VehicleTractor'::character varying, 'VehicleTrailer'::character varying, 'IndividualMerchantCommercial'::character varying, 'CompanyMerchantCommercial'::character varying, 'TransportOfficeFoundation'::character varying, 'TransportOfficeCargoOfficeLicense'::character varying, 'TransportOfficeCargoAgencyLicense'::character varying, 'TransportCompanyFoundation'::character varying, 'TransportCompanyLicense'::character varying]::text[])))` | `True` |
| `CHECK` | `user_management.verification_snapshots` | `ck_verification_snapshots_valid_draft_subject_type` | `CHECK (draft_subject_type IS NULL OR (draft_subject_type::text = ANY (ARRAY['PersonalIdentity'::character varying, 'DriverLicense'::character varying, 'VehicleIntegrated'::character varying, 'VehicleTractor'::character varying, 'VehicleTrailer'::character varying, 'IndividualMerchantCommercial'::character varying, 'CompanyMerchantCommercial'::character varying, 'TransportOfficeFoundation'::character varying, 'TransportOfficeCargoOfficeLicense'::character varying, 'TransportOfficeCargoAgencyLicense'::character varying, 'TransportCompanyFoundation'::character varying, 'TransportCompanyLicense'::character varying]::text[])))` | `True` |

> *ملاحظة:* جميع قيود `NOT NULL` الـ `601` موثقة عموداً بعمود في القسم `3` ضمن عمود `Nullable`.

### 4.4 أبرز قيود دورة الحياة والتفرد المرصودة فعلياً في القاعدة

- `user_management.registration_processes`: `ck_registration_processes_valid_account_type` (`Shipper`, `Driver`, `TransportPartner`)، و`ck_registration_processes_valid_status` (الحالات العشر)، ومحفز منع تغيير `account_type`.
- `user_management.user_profiles`: `ix_user_profiles_user_id` (`UNIQUE`)، و`ck_user_profiles_valid_account_type`، ومحفز منع تغيير `account_type`.
- `identity.otp_send_logs`: `ck_otp_send_logs_valid_status` (`Reserved`, `Succeeded`, `FailedReleased`) و`ck_otp_send_logs_reservation_consistency`.
- `identity.verification_proofs` و`identity.provisioning_requests`: كل منهما يملك `UNIQUE` على `registration_binding_id`.
- `identity.user_sessions`, `identity.trusted_devices`, `identity.restricted_access_records`, `identity.refresh_tokens`: قيود اتساق النطاق والحالات والانقضاء والحد الأقصى (`30 days`) والفهارس الفريدة الجزئية للجهاز الرئيسي والجلسة النشطة الواحدة لكل `ApplicationScope`، ومحفز سقف `refresh_tokens`.
- `identity.admin_bootstrap_state`, `admin_sessions`, `admin_refresh_tokens`, `administration.admin_employees`: قيود التفرد الأحادي لـ Bootstrap وأقصى عدد لـ `SuperAdmin` الفعّال (`1`) واتساق الجلسة النشطة ذات `30` دقيقة خمول و`8` ساعات كحد مطلق ورموز الإغلاق الخمسة.

---

## 5. الفهارس (`234` فهرساً)

| الجدول (`Schema.Table`) | اسم الفهرس | النوع | الأعمدة المرتبة | Unique | مرتبط بقيد أم مستقل | Partial Predicate |
|---|---|---|---|---|---|---|
| `administration.__EFMigrationsHistory` | `PK___EFMigrationsHistory` | `btree` | `MigrationId ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK___EFMigrationsHistory`) | — |
| `administration.admin_audit_logs` | `PK_admin_audit_logs` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_admin_audit_logs`) | — |
| `administration.admin_audit_logs` | `ix_admin_audit_logs_action` | `btree` | `action ASC` | `False` | فهرس مستقل | — |
| `administration.admin_audit_logs` | `ix_admin_audit_logs_performed_by_user_id` | `btree` | `performed_by_user_id ASC` | `False` | فهرس مستقل | — |
| `administration.admin_audit_logs` | `ix_admin_audit_logs_timestamp_utc` | `btree` | `timestamp_utc ASC` | `False` | فهرس مستقل | — |
| `administration.admin_employees` | `pk_admin_employees` | `btree` | `admin_account_id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`pk_admin_employees`) | — |
| `administration.admin_employees` | `ux_admin_employees_single_active_superadmin` | `btree` | `role_name ASC` | `True` | فهرس مستقل | `((is_active = true) AND ((role_name)::text = 'SuperAdmin'::text))` |
| `administration.admin_override_operations` | `PK_admin_override_operations` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_admin_override_operations`) | — |
| `administration.admin_override_operations` | `ix_admin_override_operations_case_id` | `btree` | `case_id ASC` | `False` | فهرس مستقل | — |
| `administration.admin_override_operations` | `ix_admin_override_operations_super_admin_id` | `btree` | `super_admin_id ASC` | `False` | فهرس مستقل | — |
| `administration.document_audit_records` | `PK_document_audit_records` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_document_audit_records`) | — |
| `administration.document_audit_records` | `ix_document_audit_records_case_id` | `btree` | `case_id ASC` | `False` | فهرس مستقل | — |
| `administration.document_audit_records` | `ix_document_audit_records_case_id_document_id` | `btree` | `case_id ASC, document_id ASC` | `True` | فهرس مستقل | — |
| `administration.document_audit_records` | `ix_document_audit_records_document_id` | `btree` | `document_id ASC` | `False` | فهرس مستقل | — |
| `administration.document_audit_records` | `ix_document_audit_records_reviewer_id` | `btree` | `reviewer_id ASC` | `False` | فهرس مستقل | — |
| `administration.rejection_reason_items` | `PK_rejection_reason_items` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_rejection_reason_items`) | — |
| `administration.rejection_reason_items` | `ix_rejection_reason_items_decision_id` | `btree` | `decision_id ASC` | `False` | فهرس مستقل | — |
| `administration.system_settings` | `PK_system_settings` | `btree` | `key ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_system_settings`) | — |
| `administration.vehicle_combination_compatibility_reviews` | `PK_vehicle_combination_compatibility_reviews` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_vehicle_combination_compatibility_reviews`) | — |
| `administration.vehicle_combination_compatibility_reviews` | `ix_vc_compat_reviews_combination_id` | `btree` | `vehicle_combination_id ASC` | `False` | فهرس مستقل | — |
| `administration.verification_cases` | `PK_verification_cases` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_verification_cases`) | — |
| `administration.verification_cases` | `ix_verification_cases_account_type` | `btree` | `account_type ASC` | `False` | فهرس مستقل | — |
| `administration.verification_cases` | `ix_verification_cases_draft_subject_type` | `btree` | `draft_subject_type ASC` | `False` | فهرس مستقل | — |
| `administration.verification_cases` | `ix_verification_cases_snapshot_id` | `btree` | `snapshot_id ASC` | `False` | فهرس مستقل | — |
| `administration.verification_cases` | `ix_verification_cases_status` | `btree` | `status ASC` | `False` | فهرس مستقل | — |
| `administration.verification_cases` | `ix_verification_cases_user_id` | `btree` | `user_id ASC` | `False` | فهرس مستقل | — |
| `administration.verification_cases` | `ix_verification_cases_user_profile_id` | `btree` | `user_profile_id ASC` | `False` | فهرس مستقل | — |
| `administration.verification_cases` | `ix_verification_cases_vehicle_combination_id` | `btree` | `vehicle_combination_id ASC` | `False` | فهرس مستقل | — |
| `administration.verification_cases` | `ix_verification_cases_verification_request_id` | `btree` | `verification_request_id ASC` | `True` | فهرس مستقل | — |
| `administration.verification_claims` | `PK_verification_claims` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_verification_claims`) | — |
| `administration.verification_claims` | `ix_verification_claims_case_id` | `btree` | `case_id ASC` | `False` | فهرس مستقل | — |
| `administration.verification_claims` | `ix_verification_claims_expires_at_utc` | `btree` | `expires_at_utc ASC` | `False` | فهرس مستقل | — |
| `administration.verification_claims` | `ix_verification_claims_reviewer_id` | `btree` | `reviewer_id ASC` | `False` | فهرس مستقل | — |
| `administration.verification_claims` | `ix_verification_claims_status` | `btree` | `status ASC` | `False` | فهرس مستقل | — |
| `administration.verification_decisions` | `PK_verification_decisions` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_verification_decisions`) | — |
| `administration.verification_decisions` | `ix_verification_decisions_case_id` | `btree` | `case_id ASC` | `False` | فهرس مستقل | — |
| `administration.verification_decisions` | `ix_verification_decisions_next_retry_at_utc` | `btree` | `next_retry_at_utc ASC` | `False` | فهرس مستقل | — |
| `administration.verification_decisions` | `ix_verification_decisions_processing_status` | `btree` | `processing_status ASC` | `False` | فهرس مستقل | — |
| `administration.verification_decisions` | `ix_verification_decisions_retry_queue` | `btree` | `processing_status ASC, is_exhausted ASC, next_retry_at_utc ASC, lease_expires_at_utc ASC` | `False` | فهرس مستقل | — |
| `administration.verification_decisions` | `ix_verification_decisions_reviewer_id` | `btree` | `reviewer_id ASC` | `False` | فهرس مستقل | — |
| `administration.verification_decisions` | `uq_verification_decisions_active_case` | `btree` | `case_id ASC` | `True` | فهرس مستقل | `((processing_status)::text = ANY ((ARRAY['PendingPromotion'::character varying, 'PromotionFailed'::character varying, 'PendingDraftReopen'::character varying, 'DraftReopenFailed'::character varying, 'RetryingUnderAdminOverride'::character varying])::text[]))` |
| `identity.AspNetRoleClaims` | `IX_AspNetRoleClaims_RoleId` | `btree` | `RoleId ASC` | `False` | فهرس مستقل | — |
| `identity.AspNetRoleClaims` | `PK_AspNetRoleClaims` | `btree` | `Id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_AspNetRoleClaims`) | — |
| `identity.AspNetRoles` | `PK_AspNetRoles` | `btree` | `Id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_AspNetRoles`) | — |
| `identity.AspNetRoles` | `RoleNameIndex` | `btree` | `NormalizedName ASC` | `True` | فهرس مستقل | — |
| `identity.AspNetUserClaims` | `IX_AspNetUserClaims_UserId` | `btree` | `UserId ASC` | `False` | فهرس مستقل | — |
| `identity.AspNetUserClaims` | `PK_AspNetUserClaims` | `btree` | `Id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_AspNetUserClaims`) | — |
| `identity.AspNetUserLogins` | `IX_AspNetUserLogins_UserId` | `btree` | `UserId ASC` | `False` | فهرس مستقل | — |
| `identity.AspNetUserLogins` | `PK_AspNetUserLogins` | `btree` | `LoginProvider ASC, ProviderKey ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_AspNetUserLogins`) | — |
| `identity.AspNetUserRoles` | `IX_AspNetUserRoles_RoleId` | `btree` | `RoleId ASC` | `False` | فهرس مستقل | — |
| `identity.AspNetUserRoles` | `PK_AspNetUserRoles` | `btree` | `UserId ASC, RoleId ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_AspNetUserRoles`) | — |
| `identity.AspNetUserTokens` | `PK_AspNetUserTokens` | `btree` | `UserId ASC, LoginProvider ASC, Name ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_AspNetUserTokens`) | — |
| `identity.AspNetUsers` | `EmailIndex` | `btree` | `NormalizedEmail ASC` | `False` | فهرس مستقل | — |
| `identity.AspNetUsers` | `PK_AspNetUsers` | `btree` | `Id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_AspNetUsers`) | — |
| `identity.AspNetUsers` | `UserNameIndex` | `btree` | `NormalizedUserName ASC` | `True` | فهرس مستقل | — |
| `identity.AspNetUsers` | `ix_aspnetusers_account_status` | `btree` | `account_status ASC` | `False` | فهرس مستقل | — |
| `identity.__EFMigrationsHistory` | `PK___EFMigrationsHistory` | `btree` | `MigrationId ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK___EFMigrationsHistory`) | — |
| `identity.admin_accounts` | `pk_admin_accounts` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`pk_admin_accounts`) | — |
| `identity.admin_accounts` | `uq_admin_accounts_normalized_email` | `btree` | `normalized_email ASC` | `True` | مرتبط بقيد `UNIQUE` (`uq_admin_accounts_normalized_email`) | — |
| `identity.admin_bootstrap_state` | `pk_admin_bootstrap_state` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`pk_admin_bootstrap_state`) | — |
| `identity.admin_refresh_tokens` | `ix_admin_refresh_tokens_expires_at_utc` | `btree` | `expires_at_utc ASC` | `False` | فهرس مستقل | — |
| `identity.admin_refresh_tokens` | `ix_admin_refresh_tokens_session_id` | `btree` | `session_id ASC` | `False` | فهرس مستقل | — |
| `identity.admin_refresh_tokens` | `ix_admin_refresh_tokens_token_family_id` | `btree` | `token_family_id ASC` | `False` | فهرس مستقل | — |
| `identity.admin_refresh_tokens` | `pk_admin_refresh_tokens` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`pk_admin_refresh_tokens`) | — |
| `identity.admin_refresh_tokens` | `uq_admin_refresh_tokens_token_hash` | `btree` | `token_hash ASC` | `True` | مرتبط بقيد `UNIQUE` (`uq_admin_refresh_tokens_token_hash`) | — |
| `identity.admin_refresh_tokens` | `ux_admin_refresh_tokens_parent_token_id` | `btree` | `parent_token_id ASC` | `True` | فهرس مستقل | `(parent_token_id IS NOT NULL)` |
| `identity.admin_sessions` | `ix_admin_sessions_absolute_expires_at_utc` | `btree` | `absolute_expires_at_utc ASC` | `False` | فهرس مستقل | — |
| `identity.admin_sessions` | `ix_admin_sessions_admin_account_id` | `btree` | `admin_account_id ASC` | `False` | فهرس مستقل | — |
| `identity.admin_sessions` | `ix_admin_sessions_idle_expires_at_utc` | `btree` | `idle_expires_at_utc ASC` | `False` | فهرس مستقل | — |
| `identity.admin_sessions` | `pk_admin_sessions` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`pk_admin_sessions`) | — |
| `identity.admin_sessions` | `ux_admin_sessions_account_single_active` | `btree` | `admin_account_id ASC` | `True` | فهرس مستقل | `(is_active = true)` |
| `identity.admin_sessions` | `ux_admin_sessions_session_token_hash` | `btree` | `session_token_hash ASC` | `True` | فهرس مستقل | `(session_token_hash IS NOT NULL)` |
| `identity.device_otp_send_logs` | `PK_device_otp_send_logs` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_device_otp_send_logs`) | — |
| `identity.device_otp_send_logs` | `ix_device_otp_send_logs_challenge_sent` | `btree` | `challenge_id ASC, sent_at_utc ASC` | `False` | فهرس مستقل | — |
| `identity.device_otp_send_logs` | `ix_device_otp_send_logs_phone_purpose_sent` | `btree` | `phone_number_e164 ASC, purpose ASC, sent_at_utc ASC` | `False` | فهرس مستقل | — |
| `identity.device_otp_send_logs` | `ix_device_otp_send_logs_reserved_expiry` | `btree` | `phone_number_e164 ASC, purpose ASC, reservation_expires_at_utc ASC` | `False` | فهرس مستقل | `((status)::text = 'Reserved'::text)` |
| `identity.device_verification_challenges` | `PK_device_verification_challenges` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_device_verification_challenges`) | — |
| `identity.device_verification_challenges` | `ix_device_verification_challenges_expires_at_utc` | `btree` | `expires_at_utc ASC` | `False` | فهرس مستقل | — |
| `identity.device_verification_challenges` | `ix_device_verification_challenges_login_attempt_id` | `btree` | `login_attempt_id ASC` | `False` | فهرس مستقل | `(login_attempt_id IS NOT NULL)` |
| `identity.device_verification_challenges` | `ix_device_verification_challenges_trusted_device_id` | `btree` | `trusted_device_id ASC` | `False` | فهرس مستقل | `(trusted_device_id IS NOT NULL)` |
| `identity.device_verification_challenges` | `ix_device_verification_challenges_user_created` | `btree` | `user_id ASC, created_at_utc ASC` | `False` | فهرس مستقل | — |
| `identity.device_verification_challenges` | `ix_device_verification_challenges_user_session_id` | `btree` | `user_session_id ASC` | `False` | فهرس مستقل | `(user_session_id IS NOT NULL)` |
| `identity.device_verification_challenges` | `ux_device_verification_challenges_active_context` | `btree` | `user_id ASC, purpose ASC, application_scope ASC, device_uuid ASC` | `True` | فهرس مستقل | `((can_verify_otp = true) AND (is_consumed = false))` |
| `identity.otp_challenges` | `PK_otp_challenges` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_otp_challenges`) | — |
| `identity.otp_challenges` | `ix_otp_challenges_phone_number_expires_at` | `btree` | `phone_number ASC, expires_at_utc ASC` | `False` | فهرس مستقل | — |
| `identity.otp_challenges` | `ix_otp_challenges_registration_binding_id` | `btree` | `registration_binding_id ASC` | `False` | فهرس مستقل | — |
| `identity.otp_send_logs` | `PK_otp_send_logs` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_otp_send_logs`) | — |
| `identity.otp_send_logs` | `ix_otp_send_logs_phone_number_sent_at_utc` | `btree` | `phone_number ASC, sent_at_utc ASC` | `False` | فهرس مستقل | — |
| `identity.otp_send_logs` | `ix_otp_send_logs_phone_number_status_sent_at_utc` | `btree` | `phone_number ASC, status ASC, sent_at_utc ASC` | `False` | فهرس مستقل | — |
| `identity.password_recoveries` | `IX_password_recoveries_user_id` | `btree` | `user_id ASC` | `False` | فهرس مستقل | — |
| `identity.password_recoveries` | `PK_password_recoveries` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_password_recoveries`) | — |
| `identity.password_recoveries` | `ix_password_recoveries_phone_expires` | `btree` | `phone_number ASC, expires_at_utc ASC` | `False` | فهرس مستقل | — |
| `identity.password_recoveries` | `ix_password_recoveries_recovery_token_hash` | `btree` | `recovery_token_hash ASC` | `True` | فهرس مستقل | `(recovery_token_hash IS NOT NULL)` |
| `identity.password_recovery_send_logs` | `PK_password_recovery_send_logs` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_password_recovery_send_logs`) | — |
| `identity.password_recovery_send_logs` | `ix_password_recovery_send_logs_phone_sent_at` | `btree` | `phone_number ASC, sent_at_utc ASC` | `False` | فهرس مستقل | — |
| `identity.phone_lockouts` | `PK_phone_lockouts` | `btree` | `phone_number ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_phone_lockouts`) | — |
| `identity.provisioning_requests` | `PK_provisioning_requests` | `btree` | `provisioning_request_id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_provisioning_requests`) | — |
| `identity.provisioning_requests` | `ix_provisioning_requests_identity_user_id` | `btree` | `identity_user_id ASC` | `False` | فهرس مستقل | — |
| `identity.provisioning_requests` | `ix_provisioning_requests_registration_binding_id` | `btree` | `registration_binding_id ASC` | `True` | فهرس مستقل | — |
| `identity.refresh_tokens` | `IX_refresh_tokens_replaced_by_token_id` | `btree` | `replaced_by_token_id ASC` | `False` | فهرس مستقل | — |
| `identity.refresh_tokens` | `PK_refresh_tokens` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_refresh_tokens`) | — |
| `identity.refresh_tokens` | `ix_refresh_tokens_session_id` | `btree` | `session_id ASC` | `False` | فهرس مستقل | — |
| `identity.refresh_tokens` | `ix_refresh_tokens_token_family_id` | `btree` | `token_family_id ASC` | `False` | فهرس مستقل | — |
| `identity.refresh_tokens` | `ix_refresh_tokens_token_hash` | `btree` | `token_hash ASC` | `True` | فهرس مستقل | — |
| `identity.refresh_tokens` | `ux_refresh_tokens_refresh_operation_id` | `btree` | `refresh_operation_id ASC` | `True` | فهرس مستقل | `(refresh_operation_id IS NOT NULL)` |
| `identity.restricted_access_records` | `PK_restricted_access_records` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_restricted_access_records`) | — |
| `identity.restricted_access_records` | `ix_restricted_access_records_expires_at_utc` | `btree` | `expires_at_utc ASC` | `False` | فهرس مستقل | `(expires_at_utc IS NOT NULL)` |
| `identity.restricted_access_records` | `ix_restricted_access_records_issuance_attempt_id` | `btree` | `issuance_attempt_id ASC` | `False` | فهرس مستقل | — |
| `identity.restricted_access_records` | `ix_restricted_access_records_replaces_record_id` | `btree` | `replaces_record_id ASC` | `False` | فهرس مستقل | `(replaces_record_id IS NOT NULL)` |
| `identity.restricted_access_records` | `ix_restricted_access_records_trusted_device_id` | `btree` | `trusted_device_id ASC` | `False` | فهرس مستقل | `(trusted_device_id IS NOT NULL)` |
| `identity.restricted_access_records` | `ix_restricted_access_records_user_scope_status` | `btree` | `user_id ASC, application_scope ASC, issuance_status ASC` | `False` | فهرس مستقل | — |
| `identity.restricted_access_records` | `ux_restricted_access_records_user_application_scope_active` | `btree` | `user_id ASC, application_scope ASC` | `True` | فهرس مستقل | `((issuance_status)::text = ANY ((ARRAY['Pending'::character varying, 'Active'::character varying])::text[]))` |
| `identity.trusted_devices` | `PK_trusted_devices` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_trusted_devices`) | — |
| `identity.trusted_devices` | `ix_trusted_devices_user_id` | `btree` | `user_id ASC` | `False` | فهرس مستقل | — |
| `identity.trusted_devices` | `ux_trusted_devices_user_device_uuid_active` | `btree` | `user_id ASC, device_uuid ASC` | `True` | فهرس مستقل | `(is_revoked = false)` |
| `identity.trusted_devices` | `ux_trusted_devices_user_single_primary` | `btree` | `user_id ASC` | `True` | فهرس مستقل | `((is_primary = true) AND (is_revoked = false))` |
| `identity.user_sessions` | `PK_user_sessions` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_user_sessions`) | — |
| `identity.user_sessions` | `ix_user_sessions_trusted_device_id` | `btree` | `trusted_device_id ASC` | `False` | فهرس مستقل | `(trusted_device_id IS NOT NULL)` |
| `identity.user_sessions` | `ux_user_sessions_login_operation_id` | `btree` | `login_operation_id ASC` | `True` | فهرس مستقل | `(login_operation_id IS NOT NULL)` |
| `identity.user_sessions` | `ux_user_sessions_user_application_scope_single_active_external` | `btree` | `user_id ASC, application_scope ASC` | `True` | فهرس مستقل | `((is_active = true) AND (is_administrative_session = false))` |
| `identity.verification_proofs` | `PK_verification_proofs` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_verification_proofs`) | — |
| `identity.verification_proofs` | `ix_verification_proofs_phone_number_e164` | `btree` | `phone_number_e164 ASC` | `False` | فهرس مستقل | — |
| `identity.verification_proofs` | `ix_verification_proofs_registration_binding_id` | `btree` | `registration_binding_id ASC` | `True` | فهرس مستقل | — |
| `transport_resources.__EFMigrationsHistory` | `PK___EFMigrationsHistory` | `btree` | `MigrationId ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK___EFMigrationsHistory`) | — |
| `transport_resources.vehicle_combinations` | `PK_vehicle_combinations` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_vehicle_combinations`) | — |
| `transport_resources.vehicle_combinations` | `ix_vehicle_combinations_owner_user_profile_id` | `btree` | `owner_user_profile_id ASC` | `False` | فهرس مستقل | — |
| `transport_resources.vehicle_documents` | `PK_vehicle_documents` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_vehicle_documents`) | — |
| `transport_resources.vehicle_documents` | `ix_vehicle_documents_draft_id_type_active` | `btree` | `vehicle_draft_id ASC, document_type ASC` | `True` | فهرس مستقل | `((document_status)::text <> 'Superseded'::text)` |
| `transport_resources.vehicle_drafts` | `PK_vehicle_drafts` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_vehicle_drafts`) | — |
| `transport_resources.vehicle_drafts` | `ix_vehicle_drafts_owner_user_profile_id` | `btree` | `owner_user_profile_id ASC` | `False` | فهرس مستقل | — |
| `transport_resources.vehicle_snapshot_documents` | `IX_vehicle_snapshot_documents_snapshot_id` | `btree` | `snapshot_id ASC` | `False` | فهرس مستقل | — |
| `transport_resources.vehicle_snapshot_documents` | `PK_vehicle_snapshot_documents` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_vehicle_snapshot_documents`) | — |
| `transport_resources.vehicle_verification_requests` | `IX_vehicle_verification_requests_snapshot_id` | `btree` | `snapshot_id ASC` | `False` | فهرس مستقل | — |
| `transport_resources.vehicle_verification_requests` | `PK_vehicle_verification_requests` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_vehicle_verification_requests`) | — |
| `transport_resources.vehicle_verification_requests` | `ix_vehicle_verification_requests_combination_id` | `btree` | `vehicle_combination_id ASC` | `False` | فهرس مستقل | — |
| `transport_resources.vehicle_verification_requests` | `ix_vehicle_verification_requests_ingestion_status` | `btree` | `ingestion_status ASC` | `False` | فهرس مستقل | — |
| `transport_resources.vehicle_verification_snapshots` | `PK_vehicle_verification_snapshots` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_vehicle_verification_snapshots`) | — |
| `transport_resources.vehicles` | `PK_vehicles` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_vehicles`) | — |
| `transport_resources.vehicles` | `ix_vehicles_owner_user_profile_id` | `btree` | `owner_user_profile_id ASC` | `False` | فهرس مستقل | — |
| `user_management.__EFMigrationsHistory` | `PK___EFMigrationsHistory` | `btree` | `MigrationId ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK___EFMigrationsHistory`) | — |
| `user_management.authorized_representatives` | `PK_authorized_representatives` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_authorized_representatives`) | — |
| `user_management.authorized_representatives` | `ix_authorized_representatives_company_id` | `btree` | `company_merchant_profile_id ASC` | `True` | فهرس مستقل | — |
| `user_management.commercial_activity_catalog` | `PK_commercial_activity_catalog` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_commercial_activity_catalog`) | — |
| `user_management.commercial_activity_catalog` | `ix_commercial_activity_catalog_code` | `btree` | `code ASC` | `True` | فهرس مستقل | — |
| `user_management.company_legal_form_catalog` | `PK_company_legal_form_catalog` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_company_legal_form_catalog`) | — |
| `user_management.company_legal_form_catalog` | `ix_company_legal_form_catalog_code` | `btree` | `code ASC` | `True` | فهرس مستقل | — |
| `user_management.company_merchant_profiles` | `PK_company_merchant_profiles` | `btree` | `user_profile_id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_company_merchant_profiles`) | — |
| `user_management.company_merchant_profiles` | `ix_company_merchant_profiles_cr_number` | `btree` | `commercial_registration_number ASC` | `False` | فهرس مستقل | — |
| `user_management.document_upload_operations` | `PK_document_upload_operations` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_document_upload_operations`) | — |
| `user_management.document_upload_operations` | `ix_document_upload_operations_lease_expires_at_utc` | `btree` | `lease_expires_at_utc ASC` | `False` | فهرس مستقل | — |
| `user_management.document_upload_operations` | `ix_document_upload_operations_next_retry_at_utc` | `btree` | `next_retry_at_utc ASC` | `False` | فهرس مستقل | — |
| `user_management.document_upload_operations` | `ix_document_upload_operations_status` | `btree` | `status ASC` | `False` | فهرس مستقل | — |
| `user_management.document_upload_operations` | `ix_document_upload_operations_target_document_id` | `btree` | `target_document_id ASC` | `False` | فهرس مستقل | — |
| `user_management.document_upload_operations` | `ix_document_upload_operations_user_id` | `btree` | `user_id ASC` | `False` | فهرس مستقل | — |
| `user_management.document_upload_operations` | `ix_document_upload_operations_user_profile_id` | `btree` | `user_profile_id ASC` | `False` | فهرس مستقل | — |
| `user_management.driver_license_drafts` | `PK_driver_license_drafts` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_driver_license_drafts`) | — |
| `user_management.driver_license_drafts` | `ix_driver_license_drafts_user_profile_id` | `btree` | `user_profile_id ASC` | `True` | فهرس مستقل | — |
| `user_management.driver_profiles` | `PK_driver_profiles` | `btree` | `user_profile_id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_driver_profiles`) | — |
| `user_management.individual_merchant_profiles` | `PK_individual_merchant_profiles` | `btree` | `user_profile_id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_individual_merchant_profiles`) | — |
| `user_management.individual_merchant_profiles` | `ix_individual_merchant_profiles_cr_number` | `btree` | `commercial_registration_number ASC` | `False` | فهرس مستقل | — |
| `user_management.individual_profiles` | `PK_individual_profiles` | `btree` | `user_profile_id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_individual_profiles`) | — |
| `user_management.merchant_selected_activities` | `IX_merchant_selected_activities_activity_catalog_id` | `btree` | `activity_catalog_id ASC` | `False` | فهرس مستقل | — |
| `user_management.merchant_selected_activities` | `PK_merchant_selected_activities` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_merchant_selected_activities`) | — |
| `user_management.merchant_selected_activities` | `ix_merchant_selected_activities_profile_activity` | `btree` | `user_profile_id ASC, activity_catalog_id ASC` | `True` | فهرس مستقل | — |
| `user_management.profile_documents` | `PK_profile_documents` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_profile_documents`) | — |
| `user_management.profile_documents` | `ix_profile_documents_user_profile_id` | `btree` | `user_profile_id ASC` | `False` | فهرس مستقل | — |
| `user_management.profile_documents` | `ix_profile_documents_user_profile_id_document_type_active` | `btree` | `user_profile_id ASC, document_type ASC` | `True` | فهرس مستقل | `((document_status)::text <> 'Superseded'::text)` |
| `user_management.registration_operations` | `PK_registration_operations` | `btree` | `idempotency_key ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_registration_operations`) | — |
| `user_management.registration_operations` | `ix_registration_operations_registration_binding_id` | `btree` | `registration_binding_id ASC` | `False` | فهرس مستقل | — |
| `user_management.registration_processes` | `PK_registration_processes` | `btree` | `registration_binding_id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_registration_processes`) | — |
| `user_management.registration_processes` | `ix_registration_processes_identity_user_id` | `btree` | `identity_user_id ASC` | `False` | فهرس مستقل | — |
| `user_management.registration_processes` | `ix_registration_processes_next_retry_at_utc` | `btree` | `next_retry_at_utc ASC` | `False` | فهرس مستقل | — |
| `user_management.registration_processes` | `ix_registration_processes_phone_number_e164` | `btree` | `phone_number_e164 ASC` | `False` | فهرس مستقل | — |
| `user_management.registration_processes` | `ix_registration_processes_provisioning_request_id` | `btree` | `provisioning_request_id ASC` | `False` | فهرس مستقل | — |
| `user_management.registration_processes` | `ix_registration_processes_status` | `btree` | `status ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_foundation_drafts` | `IX_transport_company_foundation_drafts_commercial_registration~` | `btree` | `commercial_registration_document_id ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_foundation_drafts` | `IX_transport_company_foundation_drafts_legal_form_id` | `btree` | `legal_form_id ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_foundation_drafts` | `PK_transport_company_foundation_drafts` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_transport_company_foundation_drafts`) | — |
| `user_management.transport_company_foundation_drafts` | `ix_company_foundation_drafts_status` | `btree` | `draft_status ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_foundation_drafts` | `uq_single_open_company_foundation_draft` | `btree` | `transport_company_profile_id ASC` | `True` | فهرس مستقل | `(draft_status = ANY (ARRAY[1, 2, 3]))` |
| `user_management.transport_company_license_draft_documents` | `IX_transport_company_license_draft_documents_document_id` | `btree` | `document_id ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_license_draft_documents` | `IX_transport_company_license_draft_documents_superseded_docume~` | `btree` | `superseded_document_id ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_license_draft_documents` | `PK_transport_company_license_draft_documents` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_transport_company_license_draft_documents`) | — |
| `user_management.transport_company_license_draft_documents` | `uq_single_current_primary_certificate_per_draft` | `btree` | `license_draft_id ASC` | `True` | فهرس مستقل | `((document_role = 1) AND (is_current_certificate = true))` |
| `user_management.transport_company_license_drafts` | `IX_transport_company_license_drafts_transport_license_document~` | `btree` | `transport_license_document_id ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_license_drafts` | `PK_transport_company_license_drafts` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_transport_company_license_drafts`) | — |
| `user_management.transport_company_license_drafts` | `ix_company_license_drafts_status` | `btree` | `draft_status ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_license_drafts` | `uq_single_open_company_license_draft` | `btree` | `transport_company_profile_id ASC, activity_kind ASC` | `True` | فهرس مستقل | `(draft_status = ANY (ARRAY[1, 2, 3]))` |
| `user_management.transport_company_license_version_documents` | `IX_transport_company_license_version_documents_document_id` | `btree` | `document_id ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_license_version_documents` | `PK_transport_company_license_version_documents` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_transport_company_license_version_documents`) | — |
| `user_management.transport_company_license_version_documents` | `uq_company_license_version_document` | `btree` | `license_version_id ASC, document_id ASC` | `True` | فهرس مستقل | — |
| `user_management.transport_company_license_versions` | `IX_transport_company_license_versions_approved_license_documen~` | `btree` | `approved_license_document_id ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_license_versions` | `IX_transport_company_license_versions_transport_company_profil~` | `btree` | `transport_company_profile_id ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_license_versions` | `PK_transport_company_license_versions` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_transport_company_license_versions`) | — |
| `user_management.transport_company_license_versions` | `ix_company_license_versions_license_version` | `btree` | `transport_company_license_id ASC, version_number ASC` | `True` | فهرس مستقل | — |
| `user_management.transport_company_license_versions` | `uq_company_license_version_source_draft` | `btree` | `source_draft_id ASC` | `True` | فهرس مستقل | `(source_draft_id IS NOT NULL)` |
| `user_management.transport_company_license_versions` | `uq_company_license_version_source_request` | `btree` | `source_verification_request_id ASC` | `True` | فهرس مستقل | `(source_verification_request_id IS NOT NULL)` |
| `user_management.transport_company_license_versions` | `uq_no_overlapping_company_activity_effective_versions` | `gist` | `transport_company_profile_id ASC, activity_kind ASC, daterange(effective_from, COALESCE(effective_to, 'infinity'::da ASC` | `False` | مرتبط بقيد `EXCLUSION` (`uq_no_overlapping_company_activity_effective_versions`) | `(is_current = true)` |
| `user_management.transport_company_licenses` | `IX_transport_company_licenses_active_effective_version_id` | `btree` | `active_effective_version_id ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_licenses` | `IX_transport_company_licenses_latest_approved_version_id` | `btree` | `latest_approved_version_id ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_licenses` | `PK_transport_company_licenses` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_transport_company_licenses`) | — |
| `user_management.transport_company_licenses` | `ix_transport_company_licenses_status` | `btree` | `authorization_status ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_licenses` | `uq_single_current_activity_license` | `btree` | `transport_company_profile_id ASC, activity_kind ASC` | `True` | فهرس مستقل | `(is_current = true)` |
| `user_management.transport_company_profiles` | `IX_transport_company_profiles_foundation_document_id` | `btree` | `foundation_document_id ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_profiles` | `IX_transport_company_profiles_legal_form_id` | `btree` | `legal_form_id ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_company_profiles` | `PK_transport_company_profiles` | `btree` | `user_profile_id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_transport_company_profiles`) | — |
| `user_management.transport_license_authority_audit_logs` | `PK_transport_license_authority_audit_logs` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_transport_license_authority_audit_logs`) | — |
| `user_management.transport_license_authority_audit_logs` | `ix_transport_license_authority_audit_logs_authority_id` | `btree` | `issuing_authority_id ASC` | `False` | فهرس مستقل | — |
| `user_management.transport_license_issuing_authority_catalog` | `PK_transport_license_issuing_authority_catalog` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_transport_license_issuing_authority_catalog`) | — |
| `user_management.transport_license_issuing_authority_catalog` | `ix_transport_license_authorities_code` | `btree` | `code ASC` | `True` | فهرس مستقل | — |
| `user_management.transport_office_activity_authorizations` | `PK_transport_office_activity_authorizations` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_transport_office_activity_authorizations`) | — |
| `user_management.transport_office_activity_authorizations` | `ix_transport_office_activity_auth_profile_activity` | `btree` | `transport_office_profile_id ASC, activity_kind ASC` | `True` | فهرس مستقل | — |
| `user_management.transport_office_activity_license_versions` | `PK_transport_office_activity_license_versions` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_transport_office_activity_license_versions`) | — |
| `user_management.transport_office_activity_license_versions` | `ix_transport_office_license_versions_auth_version` | `btree` | `activity_authorization_id ASC, version_number ASC` | `True` | فهرس مستقل | — |
| `user_management.transport_office_license_drafts` | `PK_transport_office_license_drafts` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_transport_office_license_drafts`) | — |
| `user_management.transport_office_license_drafts` | `ix_transport_office_license_drafts_profile_activity` | `btree` | `user_profile_id ASC, activity_kind ASC` | `True` | فهرس مستقل | — |
| `user_management.transport_office_profiles` | `PK_transport_office_profiles` | `btree` | `user_profile_id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_transport_office_profiles`) | — |
| `user_management.user_profile_drafts` | `PK_user_profile_drafts` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_user_profile_drafts`) | — |
| `user_management.user_profile_drafts` | `ix_user_profile_drafts_user_profile_id` | `btree` | `user_profile_id ASC` | `True` | فهرس مستقل | — |
| `user_management.user_profiles` | `PK_user_profiles` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_user_profiles`) | — |
| `user_management.user_profiles` | `ix_user_profiles_user_id` | `btree` | `user_id ASC` | `True` | فهرس مستقل | — |
| `user_management.verification_documents` | `PK_verification_documents` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_verification_documents`) | — |
| `user_management.verification_documents` | `ix_verification_documents_owner_user_id` | `btree` | `owner_user_id ASC` | `False` | فهرس مستقل | — |
| `user_management.verification_documents` | `ix_verification_documents_sha256` | `btree` | `sha256_checksum ASC` | `False` | فهرس مستقل | — |
| `user_management.verification_requests` | `PK_verification_requests` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_verification_requests`) | — |
| `user_management.verification_requests` | `ix_verification_requests_ingestion_lease_expires_at_utc` | `btree` | `ingestion_lease_expires_at_utc ASC` | `False` | فهرس مستقل | — |
| `user_management.verification_requests` | `ix_verification_requests_ingestion_status` | `btree` | `ingestion_status ASC` | `False` | فهرس مستقل | — |
| `user_management.verification_requests` | `ix_verification_requests_next_ingestion_retry_at_utc` | `btree` | `next_ingestion_retry_at_utc ASC` | `False` | فهرس مستقل | — |
| `user_management.verification_requests` | `ix_verification_requests_snapshot_id` | `btree` | `snapshot_id ASC` | `True` | فهرس مستقل | — |
| `user_management.verification_requests` | `ix_verification_requests_user_profile_id` | `btree` | `user_profile_id ASC` | `False` | فهرس مستقل | — |
| `user_management.verification_snapshot_documents` | `PK_verification_snapshot_documents` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_verification_snapshot_documents`) | — |
| `user_management.verification_snapshot_documents` | `ix_verification_snapshot_documents_snapshot_id` | `btree` | `snapshot_id ASC` | `False` | فهرس مستقل | — |
| `user_management.verification_snapshots` | `PK_verification_snapshots` | `btree` | `id ASC` | `True` | مرتبط بقيد `PRIMARY KEY` (`PK_verification_snapshots`) | — |
| `user_management.verification_snapshots` | `ix_verification_snapshots_user_profile_id` | `btree` | `user_profile_id ASC` | `False` | فهرس مستقل | — |

---

## 6. الدوال والمشغلات (`Functions, Procedures & Triggers`)

- **دوال امتدادات النظام (`public` C functions):** `212` دالة قياسية لامتداد `btree_gist` (غير تطبيقية، ومرتبطة بدعم GiST على `daterange` مثل قيد الاستبعاد في `transport_company_license_versions`).
- **الدوال التطبيقية المخصصة (`13` دالة `plpgsql` / `sql`، دون إجراءات `prokind = 'p'`):**

| Schema | اسم الدالة | اللغة | Security Definer | المعاملات ونوع الإرجاع | الوظيفة المثبتة من تعريف الدالة |
|---|---|---|---|---|---|
| `identity` | `adm001_bootstrap` | `plpgsql` | `True` | `(p_email character varying, p_normalized_email character varying, p_password_hash text) -> uuid` | تهيئة أول حساب `SuperAdmin` لمرة واحدة فقط بعد أخذ `pg_advisory_xact_lock(1279342897, 1)` والتحقق من خلو الجداول وإكمال `admin_bootstrap_state` عبر إدراج في `identity.admin_accounts` و`administration.admin_employees` وتحديث حالة Bootstrap. |
| `identity` | `adm001_complete_login` | `plpgsql` | `True` | `(p_admin_account_id uuid, p_expected_concurrency_stamp character varying, p_password_verified boolean, p_session_id uuid, p_session_token_hash bytea, p_refresh_token_id uuid, p_refresh_token_hash bytea, p_token_family_id uuid, p_existing_session_id uuid, p_existing_session_token_hash bytea) -> TABLE(result_code text, result_session_id uuid)` | إكمال تسجيل الدخول الإداري ذرياً: التحقق من القفل المؤقت والعدّاد وكلمة المرور وتطابق `admin_employees` النشط، وإنهاء أي جلسة إدارية نشطة سابقة (أو الإرجاع إن كانت نفسها `already_authenticated`) ثم إنشاء `admin_sessions` و`admin_refresh_tokens`. |
| `identity` | `adm001_create_employee` | `plpgsql` | `True` | `(p_actor_admin_account_id uuid, p_email character varying, p_normalized_email character varying, p_password_hash text, p_role_name character varying, p_reviewer_specialization character varying, p_ip_address character varying) -> uuid` | إنشاء حساب موظف إداري جديد بواسطة `SuperAdmin` نشط فقط (مع منع إنشاء `SuperAdmin` ثانٍ وبعد اكتمال Bootstrap): إدراج في `identity.admin_accounts` و`administration.admin_employees` وتوثيق العملية في `administration.admin_audit_logs`. |
| `identity` | `adm001_credential_lookup` | `sql` | `True` | `(p_normalized_email character varying) -> TABLE(admin_account_id uuid, password_hash text, security_stamp character varying, concurrency_stamp character varying, is_enabled boolean, failed_login_count integer, lockout_end_utc timestamp with time zone, employee_exists boolean, employee_is_active boolean, role_name character varying, reviewer_specialization character varying)` | استعلام `SQL` للقراءة (`SECURITY DEFINER`) يقرأ بيانات اعتماد الحساب الإداري وحالة قفله وتفعيله مع ربطه بسجل الموظف في `administration.admin_employees` بالبريد المطبع. |
| `identity` | `adm001_record_qualified_activity` | `plpgsql` | `True` | `(p_session_id uuid, p_session_token_hash bytea, p_is_qualified_interactive_activity boolean) -> boolean` | تحديث `last_activity_at_utc` و`idle_expires_at_utc` في `identity.admin_sessions` فقط عند صلاحية الجلسة وتمرير نشاط تفاعلي مؤهل (`p_is_qualified_interactive_activity = true`). |
| `identity` | `adm001_revoke_sessions` | `plpgsql` | `True` | `(p_actor_admin_account_id uuid, p_target_admin_account_id uuid, p_session_id uuid, p_end_reason_code character varying) -> integer` | إبطال الجلسات الإدارية ورموز التحديث المرتبطة بها في `admin_sessions` و`admin_refresh_tokens` تحت قفل استشاري، مع تقييد `UserLogout` بالجلسة الحالية فقط وقصر الإبطال الإداري على `SuperAdmin` نشط. |
| `identity` | `adm001_rotate_refresh_token` | `plpgsql` | `True` | `(p_refresh_token_hash bytea, p_session_token_hash bytea, p_new_token_id uuid, p_new_token_hash bytea, p_token_family_id uuid) -> text` | تدوير رمز تحديث إداري أحادي الاستخدام (`admin_refresh_tokens`): التحقق من نشاط الموظف والحساب والجلسة، ومنع إعادة استخدام رمز مستخدم/ملغى بإبطال العائلة والجلسة كاملة (`AdminRevoked`) عند اكتشاف إعادة الاستخدام. |
| `identity` | `adm001_update_employee` | `plpgsql` | `True` | `(p_actor_admin_account_id uuid, p_target_admin_account_id uuid, p_expected_concurrency_stamp character varying, p_is_active boolean, p_role_name character varying, p_reviewer_specialization character varying, p_deactivation_reason text, p_new_password_hash text, p_ip_address character varying) -> text` | تحديث دور الموظف أو تخصصه أو تفعيله/تعطيله أو كلمة مروره من قِبل `SuperAdmin` نشط تحت القفل الاستشاري، مع فرض سبب التعطيل وإلغاء الجلسات المتأثرة وتسجيل التدقيق في `administration.admin_audit_logs`. |
| `identity` | `adm001_validate_session` | `plpgsql` | `True` | `(p_session_id uuid, p_session_token_hash bytea) -> TABLE(result_valid boolean, admin_account_id uuid, role_name character varying)` | التحقق الذري من جلسة Admin الحالية (`admin_sessions`, `admin_accounts`, `admin_employees`)؛ وفي حال تجاوز مهلة الخمول أو الحد المطلق تبطل الجلسة ورموز التحديث تلقائياً وتعيد `result_valid = false`. |
| `identity` | `enforce_external_refresh_token_session_cap` | `plpgsql` | `False` | `(—) -> trigger` | دالة محفز (`Trigger Function`) تمنع إدراج أو تحديث `identity.refresh_tokens` إذا تجاوز `expires_at_utc` الحد المطلق `max_session_expires_at_utc` للجلسات الخارجية غير الإدارية (`ck_refresh_tokens_session_max_cap`). |
| `user_management` | `prevent_account_type_mutation` | `plpgsql` | `False` | `(—) -> trigger` | دالة محفز (`Trigger Function`) تمنع تعديل قيمة `account_type` بعد الإنشاء في `registration_processes` و`user_profiles` وترفع استثناء `check_violation` عند محاولة تغييرها. |
| `user_management` | `trg_prevent_new_legacy_license_version` | `plpgsql` | `False` | `(—) -> trigger` | دالة محفز (`Trigger Function`) على `transport_company_license_versions` تمنع إدراج صفوف جديدة بعلامة `is_legacy_record = true` أو تحويل حالة السجلات التاريخية بين القديم والحديث. |
| `user_management` | `trg_prevent_terminal_draft_mutation` | `plpgsql` | `False` | `(—) -> trigger` | دالة محفز (`Trigger Function`) على مسودات تأسيس وتراخيص شركات النقل تمنع تحديث أو حذف المسودات التي وصلت لحالات نهائية (`draft_status IN (4, 5)`). |

### المشغلات (`Triggers` — `6` مشغلات)

| الجدول | اسم المشغل | الدالة المنفذة | التعريف والوظيفة المثبتة |
|---|---|---|---|
| `identity.refresh_tokens` | `trg_refresh_tokens_session_max_cap` | `identity.enforce_external_refresh_token_session_cap()` | `CREATE TRIGGER trg_refresh_tokens_session_max_cap BEFORE INSERT OR UPDATE OF session_id, expires_at_utc ON identity.refresh_tokens FOR EACH ROW EXECUTE FUNCTION identity.enforce_external_refresh_token_session_cap()` |
| `user_management.registration_processes` | `trg_registration_processes_immutable_account_type` | `user_management.prevent_account_type_mutation()` | `CREATE TRIGGER trg_registration_processes_immutable_account_type BEFORE UPDATE ON user_management.registration_processes FOR EACH ROW EXECUTE FUNCTION user_management.prevent_account_type_mutation()` |
| `user_management.transport_company_foundation_drafts` | `trg_company_foundation_draft_immutability` | `user_management.trg_prevent_terminal_draft_mutation()` | `CREATE TRIGGER trg_company_foundation_draft_immutability BEFORE DELETE OR UPDATE ON user_management.transport_company_foundation_drafts FOR EACH ROW EXECUTE FUNCTION user_management.trg_prevent_terminal_draft_mutation()` |
| `user_management.transport_company_license_drafts` | `trg_company_license_draft_immutability` | `user_management.trg_prevent_terminal_draft_mutation()` | `CREATE TRIGGER trg_company_license_draft_immutability BEFORE DELETE OR UPDATE ON user_management.transport_company_license_drafts FOR EACH ROW EXECUTE FUNCTION user_management.trg_prevent_terminal_draft_mutation()` |
| `user_management.transport_company_license_versions` | `trg_company_license_version_legacy_guard` | `user_management.trg_prevent_new_legacy_license_version()` | `CREATE TRIGGER trg_company_license_version_legacy_guard BEFORE INSERT OR UPDATE ON user_management.transport_company_license_versions FOR EACH ROW EXECUTE FUNCTION user_management.trg_prevent_new_legacy_license_version()` |
| `user_management.user_profiles` | `trg_user_profiles_immutable_account_type` | `user_management.prevent_account_type_mutation()` | `CREATE TRIGGER trg_user_profiles_immutable_account_type BEFORE UPDATE ON user_management.user_profiles FOR EACH ROW EXECUTE FUNCTION user_management.prevent_account_type_mutation()` |

---

## 7. البيانات المرجعية وغير الحساسة (`Reference & Seed Data`)

- **حالة التهيئة الإدارية (`identity.admin_bootstrap_state`):**
  - صف مفرد `id = 1` · `is_completed = False` · `has_admin_account_id = False` · `has_completed_at = False`.
- **كتالوج الأشكال القانونية (`user_management.company_legal_form_catalog` — `6` صفوف):**

| `code` | `name_ar` | `name_en` | `allows_combined_formation_document` | `requires_custom_name_input` | `requires_manual_admin_review` | `is_active` | `display_order` |
|---|---|---|---:|---:|---:|---:|---:|
| `LimitedLiabilityCompany` | شركة ذات مسؤولية محدودة | Limited Liability Company | `True` | `False` | `False` | `True` | 1 |
| `JointStockCompany` | شركة مساهمة | Joint Stock Company | `True` | `False` | `False` | `True` | 2 |
| `GeneralPartnership` | شركة تضامن | General Partnership | `True` | `False` | `False` | `True` | 3 |
| `LimitedPartnership` | شركة توصية بسيطة | Limited Partnership | `True` | `False` | `False` | `True` | 4 |
| `PartnershipLimitedByShares` | شركة توصية بالأسهم | Partnership Limited by Shares | `True` | `False` | `False` | `True` | 5 |
| `OtherRegisteredLegalForm` | شكل قانوني آخر مثبت في السجل التجاري | Other Registered Legal Form | `True` | `True` | `True` | `True` | 6 |

- **جداول مرجعية/أدوار فارغة حالياً (`0` صفوف):**
  - `identity."AspNetRoles"`: `0` صفوف
  - `administration.system_settings`: `0` صفوف
  - `user_management.commercial_activity_catalog`: `0` صفوف
  - `user_management.transport_license_issuing_authority_catalog`: `0` صفوف
- **الأدوار الموجودة على مستوى الخادم (`pg_roles` غير النظامية):** `adm001_coordinator` (`login=True`, `super=False`)، `adm001_migrator` (`login=True`, `super=False`)، `adm001_routine_owner` (`login=False`, `super=False`)، `adm001_schema_owner` (`login=False`, `super=False`)، `app_runtime` (`login=True`, `super=False`)، `cand002_app_runtime` (`login=True`, `super=False`)، `cand002_migrator` (`login=True`, `super=False`)، `postgres` (`login=True`, `super=True`).

---

## 8. حالة `DbContexts` وسجل الترحيلات (`EF Core & Migration History`)

### 8.1 حالة الكود البرمجي الحالية في `Hamoola-Backend/Backend/`

- بالفحص المباشر لشجرة `Hamoola-Backend/Backend/` حالياً، يوجد **`5`** مشاريع (`Hamoola.API`, `Hamoola.BuildingBlocks`, `Hamoola.Identity`, `Hamoola.UserManagement`, `Hamoola.Administration`).
- بعد مهام إعادة الهيكلة وتصفير التنفيذ السابقة (`BACKEND-REBUILD-04/05`)، **لا توجد حالياً في الكود أي ملفات `DbContext` أو `IEntityTypeConfiguration` أو مجلدات `Migrations/` أو ملفات `*ModelSnapshot.cs`** في أي من المشاريع المتبقية.
- ولذلك، فإن مقارنة `ModelSnapshot` في الكود بالبنية الحية في `hamoola_dev` **غير متاحة من الكود الحالي** حتى يُعاد بناء طبقة Persistence بقرار لاحق.

### 8.2 سجلات `__EFMigrationsHistory` المخزنة فعلياً في `hamoola_dev` (`36` ترحيلاً مطبقاً)

| Schema | عدد الترحيلات المطبقة | آخر ترحيل مسجل | ProductVersion |
|---|---:|---|---|
| `administration` | `9` | `20261210113100_Feat_Adm001_AdminEmployees` | `10.0.0` |
| `identity` | `11` | `20261210200946_Cand002InitialDeviceSecretRecovery` | `10.0.0` |
| `transport_resources` | `1` | `20261125191615_InitialTransportResourcesVehicleSchema` | `10.0.0` |
| `user_management` | `15` | `20261210200934_Cand002RegistrationDeviceBindingAndSecretRecovery` | `10.0.0` |

#### `administration.__EFMigrationsHistory` (9 سجلات)

| # | `MigrationId` | `ProductVersion` |
|---:|---|---|
| 1 | `20261124153448_AddAdministrationSchemaAndVerificationEntities` | `10.0.0` |
| 2 | `20261124222648_NormalizeVerificationCaseAccountTypes` | `10.0.0` |
| 3 | `20261125133359_Phase1PersonalIdentityDraftSubjectType` | `10.0.0` |
| 4 | `20261125192635_PhaseDVehicleCombinationCompatibilitySchema` | `10.0.0` |
| 5 | `20261125211957_PhaseC1SixAccountTypesAndCommercialSubjectTypes` | `10.0.0` |
| 6 | `20261126201308_PhaseD1TransportOfficeVerificationSubjectTypes` | `10.0.0` |
| 7 | `20261127172847_PhaseETransportCompanyVerificationSubjectTypes` | `10.0.0` |
| 8 | `20261127225004_Phase4VerificationDecisionLeaseAndPartialIndex` | `10.0.0` |
| 9 | `20261210113100_Feat_Adm001_AdminEmployees` | `10.0.0` |

#### `identity.__EFMigrationsHistory` (11 سجلات)

| # | `MigrationId` | `ProductVersion` |
|---:|---|---|
| 1 | `20261118014331_InitialIdentity` | `10.0.0` |
| 2 | `20261123212439_RealignedIdentitySchema` | `10.0.0` |
| 3 | `20261125214637_AddApplicationUserIsEnabled` | `10.0.0` |
| 4 | `20261127173139_PhaseETransportCompanyAccountStatus` | `10.0.0` |
| 5 | `20261209183151_Feat_Cand002_TrustedDevicesAndSessions` | `10.0.0` |
| 6 | `20261209201546_Feat_Cand001_OtpSendLogReservationLifecycle` | `10.0.0` |
| 7 | `20261210113000_Feat_Adm001_AdminAccountsAndSessions` | `10.0.0` |
| 8 | `20261210172710_Feat_Cand001_OtpSendLogConsistency` | `10.0.0` |
| 9 | `20261210172801_Feat_Cand002_SessionRefreshRecoveryConstraints` | `10.0.0` |
| 10 | `20261210191205_Feat_Cand002_ExternalSessionThirtyDayCap` | `10.0.0` |
| 11 | `20261210200946_Cand002InitialDeviceSecretRecovery` | `10.0.0` |

#### `transport_resources.__EFMigrationsHistory` (1 سجلات)

| # | `MigrationId` | `ProductVersion` |
|---:|---|---|
| 1 | `20261125191615_InitialTransportResourcesVehicleSchema` | `10.0.0` |

#### `user_management.__EFMigrationsHistory` (15 سجلات)

| # | `MigrationId` | `ProductVersion` |
|---:|---|---|
| 1 | `20261123220230_InitialUserManagementSchema` | `10.0.0` |
| 2 | `20261124014007_Phase3DraftManagementSchema` | `10.0.0` |
| 3 | `20261124205148_AccountTypeSingleSourceOfTruth` | `10.0.0` |
| 4 | `20261125002714_AddDurableUploadAndCaseIngestionLifecycle` | `10.0.0` |
| 5 | `20261125133355_Phase1PersonalIdentityDraftSchema` | `10.0.0` |
| 6 | `20261125184542_PhaseBDriverLicenseDraftSchema` | `10.0.0` |
| 7 | `20261125210002_PhaseC1SixAccountTypesAndCommercialProfiles` | `10.0.0` |
| 8 | `20261125234230_PhaseC2CompanyMerchantVerificationSchema` | `10.0.0` |
| 9 | `20261126201321_PhaseD1TransportOfficeVerificationSchema` | `10.0.0` |
| 10 | `20261127172914_PhaseETransportCompanyVerificationSchema` | `10.0.0` |
| 11 | `20261127200136_PhaseE1FixDraftImmutabilityTrigger` | `10.0.0` |
| 12 | `20261127215652_PhaseE2LegacyRecordAndValidityConstraints` | `10.0.0` |
| 13 | `20261127224901_Phase4LicenseVersionSourceIdempotency` | `10.0.0` |
| 14 | `20261209201704_Feat_Cand001_PrimaryIntentAndDropProfileType` | `10.0.0` |
| 15 | `20261210200934_Cand002RegistrationDeviceBindingAndSecretRecovery` | `10.0.0` |

---

## 9. توزيع البيانات الوصفي (`Metadata Only` — دون أي محتوى شخصي)

> أعداد الصفوف التالية هي أعداد **دقيقة (`Exact COUNT(*)`)** نفذت داخل معاملات قراءة فقط؛ نظراً لصغر الحجم الكلي للقاعدة (`12.86 MB`) تم استخراجها بسرعة وأمان دون مسح مكلف.

| الجدول (`Schema.Table`) | الصفوف (Exact `COUNT(*)`) | `n_live_tup` (الإحصائي) | إجمالي الحجم (Bytes) | حجم الجدول | حجم الفهارس |
|---|---:|---:|---:|---:|---:|
| `administration.__EFMigrationsHistory` | `9` | `0` | `24576` | `8192` | `16384` |
| `administration.admin_audit_logs` | `0` | `0` | `40960` | `8192` | `32768` |
| `administration.admin_employees` | `0` | `0` | `24576` | `8192` | `16384` |
| `administration.admin_override_operations` | `0` | `0` | `32768` | `8192` | `24576` |
| `administration.document_audit_records` | `0` | `0` | `49152` | `8192` | `40960` |
| `administration.rejection_reason_items` | `0` | `0` | `24576` | `8192` | `16384` |
| `administration.system_settings` | `0` | `0` | `16384` | `8192` | `8192` |
| `administration.vehicle_combination_compatibility_reviews` | `0` | `0` | `24576` | `8192` | `16384` |
| `administration.verification_cases` | `0` | `0` | `73728` | `0` | `73728` |
| `administration.verification_claims` | `0` | `0` | `49152` | `8192` | `40960` |
| `administration.verification_decisions` | `0` | `0` | `65536` | `8192` | `57344` |
| `identity.AspNetRoleClaims` | `0` | `0` | `24576` | `8192` | `16384` |
| `identity.AspNetRoles` | `0` | `0` | `24576` | `8192` | `16384` |
| `identity.AspNetUserClaims` | `0` | `0` | `24576` | `8192` | `16384` |
| `identity.AspNetUserLogins` | `0` | `0` | `24576` | `8192` | `16384` |
| `identity.AspNetUserRoles` | `0` | `0` | `16384` | `0` | `16384` |
| `identity.AspNetUserTokens` | `0` | `0` | `16384` | `8192` | `8192` |
| `identity.AspNetUsers` | `0` | `0` | `40960` | `8192` | `32768` |
| `identity.__EFMigrationsHistory` | `11` | `0` | `24576` | `8192` | `16384` |
| `identity.admin_accounts` | `0` | `0` | `24576` | `8192` | `16384` |
| `identity.admin_bootstrap_state` | `1` | `0` | `24576` | `8192` | `16384` |
| `identity.admin_refresh_tokens` | `0` | `0` | `57344` | `8192` | `49152` |
| `identity.admin_sessions` | `0` | `0` | `57344` | `8192` | `49152` |
| `identity.device_otp_send_logs` | `0` | `0` | `32768` | `0` | `32768` |
| `identity.device_verification_challenges` | `0` | `0` | `65536` | `8192` | `57344` |
| `identity.otp_challenges` | `0` | `0` | `24576` | `0` | `24576` |
| `identity.otp_send_logs` | `0` | `0` | `24576` | `0` | `24576` |
| `identity.password_recoveries` | `0` | `0` | `40960` | `8192` | `32768` |
| `identity.password_recovery_send_logs` | `0` | `0` | `16384` | `0` | `16384` |
| `identity.phone_lockouts` | `0` | `0` | `8192` | `0` | `8192` |
| `identity.provisioning_requests` | `0` | `0` | `32768` | `8192` | `24576` |
| `identity.refresh_tokens` | `0` | `0` | `57344` | `8192` | `49152` |
| `identity.restricted_access_records` | `0` | `0` | `65536` | `8192` | `57344` |
| `identity.trusted_devices` | `0` | `0` | `40960` | `8192` | `32768` |
| `identity.user_sessions` | `0` | `0` | `40960` | `8192` | `32768` |
| `identity.verification_proofs` | `0` | `0` | `32768` | `8192` | `24576` |
| `transport_resources.__EFMigrationsHistory` | `1` | `0` | `24576` | `8192` | `16384` |
| `transport_resources.vehicle_combinations` | `0` | `0` | `24576` | `8192` | `16384` |
| `transport_resources.vehicle_documents` | `0` | `0` | `24576` | `8192` | `16384` |
| `transport_resources.vehicle_drafts` | `0` | `0` | `24576` | `8192` | `16384` |
| `transport_resources.vehicle_snapshot_documents` | `0` | `0` | `24576` | `8192` | `16384` |
| `transport_resources.vehicle_verification_requests` | `0` | `0` | `40960` | `8192` | `32768` |
| `transport_resources.vehicle_verification_snapshots` | `0` | `0` | `16384` | `8192` | `8192` |
| `transport_resources.vehicles` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.__EFMigrationsHistory` | `15` | `0` | `24576` | `8192` | `16384` |
| `user_management.authorized_representatives` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.commercial_activity_catalog` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.company_legal_form_catalog` | `6` | `0` | `49152` | `16384` | `32768` |
| `user_management.company_merchant_profiles` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.document_upload_operations` | `0` | `0` | `65536` | `8192` | `57344` |
| `user_management.driver_license_drafts` | `0` | `0` | `16384` | `0` | `16384` |
| `user_management.driver_profiles` | `0` | `0` | `8192` | `0` | `8192` |
| `user_management.individual_merchant_profiles` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.individual_profiles` | `0` | `0` | `8192` | `0` | `8192` |
| `user_management.merchant_selected_activities` | `0` | `0` | `24576` | `0` | `24576` |
| `user_management.profile_documents` | `0` | `0` | `32768` | `8192` | `24576` |
| `user_management.registration_operations` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.registration_processes` | `0` | `0` | `57344` | `8192` | `49152` |
| `user_management.transport_company_foundation_drafts` | `0` | `0` | `49152` | `8192` | `40960` |
| `user_management.transport_company_license_draft_documents` | `0` | `0` | `40960` | `8192` | `32768` |
| `user_management.transport_company_license_drafts` | `0` | `0` | `40960` | `8192` | `32768` |
| `user_management.transport_company_license_version_documents` | `0` | `0` | `24576` | `0` | `24576` |
| `user_management.transport_company_license_versions` | `0` | `0` | `65536` | `8192` | `57344` |
| `user_management.transport_company_licenses` | `0` | `0` | `49152` | `8192` | `40960` |
| `user_management.transport_company_profiles` | `0` | `0` | `32768` | `8192` | `24576` |
| `user_management.transport_license_authority_audit_logs` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.transport_license_issuing_authority_catalog` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.transport_office_activity_authorizations` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.transport_office_activity_license_versions` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.transport_office_license_drafts` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.transport_office_profiles` | `0` | `0` | `16384` | `8192` | `8192` |
| `user_management.user_profile_drafts` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.user_profiles` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.verification_documents` | `0` | `0` | `32768` | `8192` | `24576` |
| `user_management.verification_requests` | `0` | `0` | `57344` | `8192` | `49152` |
| `user_management.verification_snapshot_documents` | `0` | `0` | `24576` | `8192` | `16384` |
| `user_management.verification_snapshots` | `0` | `0` | `24576` | `8192` | `16384` |

---

## 10. العناصر المحتمل ارتباطها بالميزات الثلاث (`CAND-001`, `CAND-002`, `FEAT-ADM-001`)

> [!IMPORTANT]
> هذا القسم **مادة مراجعة تحليلية فقط**؛ وجود الجدول أو العمود في `hamoola_dev` **لا يُعد اعتماداً تلقائياً** لاستخدامه دون قرار تصميم صريح.

### 10.1 عناصر ذات صلة محتملة بـ `CAND-001` (التسجيل والتحقق من الهاتف والملف الأساسي)

| العنصر (`Schema.Name`) | الدور الملاحظ في البنية | المرجع الوثائقي المحتمل | تعارض / تكرار / معلومات غير قابلة للإثبات من الجرد |
|---|---|---|---|
| `user_management.registration_processes` | يخزن دورة التسجيل، `account_type` (`Shipper|Driver|TransportPartner` + Trigger ثبات)، الحالات العشر (`PendingVerification..Expired`)، `registration_channel` (nullable)، و`device_id` (`NOT NULL DEFAULT ''`). | `CAND-001/الميزة.md`، `DB-02`، `DB-03-A`، `G2-3.6.2` | يغيب عمود `previous_registration_binding_id` (`Q4.2`) وعمود `last_activity_at_utc` (`WebRegistrationIdleTimeout`)، ولا يوجد `CHECK` على `registration_channel`. ولا يثبت الجرد كيفية تمرير الاستبدال أو تتبع خمول الويب في وقت التشغيل. |
| `user_management.registration_operations` | `PK: idempotency_key (uuid)`، يربط `registration_binding_id (FK)`، ويحفظ بصمات/تواريخ الوصول والـ `OTP` والإثبات المؤقت وحقل `encrypted_initial_device_secret` (`2026-12-10`). | `Q5.2`, `Q5.3`, `Q6.1`, `20261210200934` | حقول `registration_access_token_hash` و`idempotency_expires_at_utc` و`registration_access_token_expires_at_utc` هي `NOT NULL` رغم طلب مسح بيانات الوصول عند النهائية؛ لا يثبت الجرد صيغة المفتاح أو طريقة إبطال القيمة غير القابلة لـ NULL. |
| `user_management.user_profiles` | الملف الأساسي (`id PK`, `user_id UNIQUE`, `account_type` بالثلاث قيم + Trigger الثبات؛ أُسقط `profile_type`) مع أعمدة `KYC` الافتراضية (`verification_status='Unverified'`, `is_identity_approved=false`). | `AD-047`, `AD-051`, `DEC-EVO-01.1/3/6`, `DB-02` | يملك `13` مفتاحاً أجنبياً وارداً من جداول التخصص و`KYC` داخل `user_management`؛ لا يثبت الجرد أي استعلام تطبيق معطل عنه ما لم تراجع الخدمات عند إعادة البناء. |
| `identity."AspNetUsers"` | جدول مستخدمي `EF Identity`؛ يضيف `IsEnabled` و`account_status` مع قيد مزامنة. | `Q1.2`, `Q6.1`, `CAND-002` | **لا يوجد قيد أو فهرس `UNIQUE` على `"PhoneNumber"`** (التفرد فقط على `"NormalizedUserName"`). لا يمكن إثبات من الجرد وحده ما إذا كان التطبيق يساوي `UserName` بالهاتف أم يفحص برمجياً فقط. |
| `identity.otp_challenges` | يحفظ تحديات `OTP` المرتبطة بـ `registration_binding_id` والهاتف و`code_hash` و`attempt_count` و`state (integer)`. | `Q3.4`, `Q6.1`, `Q7.1` | `state` رقمي (`integer`) بلا `CHECK` يوضح معاني أرقامه في القاعدة، ولا يوجد `UNIQUE` جزئي للتحدي النشط لكل `registration_binding_id`. |
| `identity.otp_send_logs` | يسجل محاولات الإرسال بدورة `Reserved | Succeeded | FailedReleased` و`reservation_expires_at_utc`. | `SMS-OTP-01`, `DCL-C1-02`, `Q6.3` | يفتقر إلى عمود `provider_message_id` أو `registration_binding_id` (المطلوب تقنياً لو استُعلمت البوابة حسب `DCL-C1-02`)، ولا يثبت الجرد آلية المصالحة الخارجية. |
| `identity.phone_lockouts` | جدول قفل صريح على `phone_number (PK)` مع `lockout_level` و`locked_until_utc`. | `DB-02` | لا تظهر في `CAND-001/الميزة.md` مدة قفل هاتف متعددة المستويات؛ وجود الجدول دون صفوف لا يثبت هل هو نشط لـ `CAND-001` أم متبقي قفل عام. |
| `identity.verification_proofs` | يخزن إثبات التحقق الفريد لكل `registration_binding_id (UNIQUE)` مع `is_consumed` و`expires_at_utc`. | `Q6.1`, `Q7.1`, `G2-03` | — |
| `identity.provisioning_requests` | يمنع تكرار `ProvisionAsync` (`registration_binding_id UNIQUE` و`FK` لـ `AspNetUsers`) مع أعمدة ربط `device_id` وسر الجهاز الأولي المشفر (`2026-12-10`). | `Q7.1`, `20261210200946` | يحمل `client_channel` و`device_id` بـ `DEFAULT ''`؛ وحقل الاسترداد المشفر يرتبط بتوضيح `2026-12-10` المتقاطع مع `CAND-002`. |

### 10.2 عناصر ذات صلة محتملة بـ `CAND-002` (الدخول والجلسات والأجهزة الموثوقة والوصول المقيد واستعادة الحساب)

| العنصر (`Schema.Name`) | الدور الملاحظ في البنية | المرجع الوثائقي المحتمل | تعارض / تكرار / معلومات غير قابلة للإثبات |
|---|---|---|---|
| `identity.user_sessions` | جلسات المستخدمين (`application_scope`, `client_channel`, `trusted_device_id`, `max_session_expires_at_utc`, استعادة `login_operation_id` لمدة دقيقتين, `is_administrative_session`, فهارس جزئية للجلسة النشطة الوحيدة لكل Scope خارجي). | `CAND-002`, `AD-052`, `DCL-C2-03`, `DCL-C2-04`, `DCL-C2-05` | عمودا `trusted_device_id` و`max_session_expires_at_utc` قابلان لـ `NULL` عند تعريفهما رغم إلزاميتهما للجلسات الخارجية الجديدة في `DCL-C2-03` (تقيدهما قيود `CHECK` عند `is_administrative_session = false`). |
| `identity.refresh_tokens` | رموز التحديث ودورانها واستردادها المشفر (`encrypted_refresh_result` لمدة دقيقتين) + Trigger `trg_refresh_tokens_session_max_cap` مع دالة `enforce_external_refresh_token_session_cap()`. | `DCL-C2-04 #6`, `DCL-C2-06` | متوافق هيكلياً مع قيود المدة والتدوير. |
| `identity.trusted_devices` | الأجهزة الموثوقة (`device_uuid`, `device_secret_token_hash`, التناوب السابق, `is_primary`, `client_channel CHECK ('Mobile','WebPlatform','PartnerWeb')`) + فهارس فريدة جزئية للجهاز الرئيسي والجهاز غير الملغى. | `DCL-C2-04 #2/#3` | مترابط مع أعمدة `device_id` و`encrypted_initial_device_secret` في جداول تسجيل `CAND-001`. |
| `identity.device_verification_challenges` و`identity.device_otp_send_logs` | تحديات أجهزة `CAND-002` لأربعة أغراض (`NewDeviceLogin`, `TrustExpiredRelogin`, `AccountRecoveryKeepPhone`, `ChangePasswordVerification`) وحجز إرسال `OTP` للأجهزة (`Reserved/Succeeded/FailedReleased`). | `DCL-C2-07`, `DCL-C2-04 #4` | منفصلة بالكامل عن `otp_challenges` و`otp_send_logs` الخاصة بالتسجيل، لكن `device_otp_send_logs` يشتمل هنا على `challenge_id` و`user_id` و`completed_at_utc` بخلاف `otp_send_logs`. |
| `identity.restricted_access_records` | الوصول المقيد وإصداراته (`issuance_attempt_id`, `issuance_status`, `support_review_status`, فهارس جزئية لحالة `Pending/Active` لكل Scope، ومنع تداخل القنوات بإلزام `Mobile/WebPlatform/PartnerWeb`). | `DCL-C2-08`, `DCL-C2-04 #5` | لا يثبت الجرد دعم المزود الخارجي لإلغاء الاعتماد (`DESIGN-CLOSURE-01 §5`). |
| `identity.password_recoveries` و`identity.password_recovery_send_logs` | استعادة كلمة المرور وعداد إرسالها في `identity`. | `CAND-002 WORKING-ANALYSIS`, `DEC-REC-03` | توجد بدون قيود `CHECK` أو حجز ثلاثي المراحل مثل `otp_send_logs` و`device_otp_send_logs`. |

### 10.3 عناصر ذات صلة محتملة بـ `FEAT-ADM-001` (حسابات الموظفين الإداريين والأدوار والتدقيق)

| العنصر (`Schema.Name`) | الدور الملاحظ في البنية | المرجع الوثائقي المحتمل | تعارض / تكرار / معلومات غير قابلة للإثبات |
|---|---|---|---|
| `identity.admin_accounts` | حسابات الدخول الإدارية المستقلة بالبريد وكلمة المرور وعداد الفشل (`failed_login_count`, `lockout_end_utc`). | `FEAT-ADM-001`, `DATABASE-IMPLEMENTATION-PLAN.md` | مملوكة لـ `adm001_schema_owner` وتُدار حصراً عبر دوال `SECURITY DEFINER` (`adm001_*`). |
| `identity.admin_bootstrap_state` | حالة Bootstrap أحادية الصف (`id = 1`, `is_completed = false` حالياً). | `FEAT-ADM-001` | الجاهزية جاهزة للتشغيل لكن التهيئة الأولى لم تُنفذ بعد في `hamoola_dev` (`0` موظفين وحسابات). |
| `identity.admin_sessions` و`identity.admin_refresh_tokens` | جلسات الإدارة (`30` دقيقة خمول، `8` ساعات مطلق، فهرس جلسة نشطة واحدة) ورموز تحديثها أحادية الاستخدام. | `FEAT-ADM-001` (`ADM-001-DEC-24`) | تطابق التوثيق عبر القيود المطبقة على المستوى الفيزيائي. |
| `administration.admin_employees` | سجل الموظفين، الدور (`SuperAdmin`, `VerificationReviewer`, `Admin`, `Support`, `FinanceAdmin`)، تخصص المراجع (`Shipper`, `CommercialShipper`, `TransportPartner`, `Driver`)، و`ux_admin_employees_single_active_super_admin`. | `FEAT-ADM-001`, `DESIGN-CLOSURE-01` | الارتباط مع `identity.admin_accounts` منطقي بدون FK عابر (`ADR-DB-06`). |
| `administration.admin_audit_logs` | سجل التدقيق الإداري؛ يُستعمل عبر `adm001_create_employee` و`adm001_update_employee`. | `FEAT-ADM-001`, `DESIGN-CLOSURE-01` | يُفسّر الممثل عبر الزوج `(performed_by_user_id, performed_by_role)` دون FK (معزول). |
| `identity."AspNetRoles"`, `AspNetUserRoles`, `AspNetRoleClaims`, `AspNetUserClaims`, `AspNetUserLogins`, `AspNetUserTokens` | جداول `ASP.NET Identity` القياسية الفارغة (`0` صفوف). | `InitialIdentity` | تتعايش في `identity` دون صفوف، بينما تستخدم الإدارة جداول `admin_*` المستقلة. يحتاج الحسم في مرحلة `Identity`: هل تُستبقى لـ `EF Identity` أم لا؟ |

### 10.4 عناصر أخرى موجودة في `hamoola_dev` خارج نطاق التنفيذ المرحلي المباشر للفيتشرات الثلاث

- **مخطط `user_management` (`28` جدولاً إضافياً غير جداول التسجيل والملف الأساسي والكتالوج القانوني):** تغطي التوثيق الشخصي (`user_profile_drafts`, `individual_profiles`)، المستندات والرفع (`verification_documents`, `document_upload_operations`, `profile_documents`, `verification_snapshots`, `verification_snapshot_documents`, `verification_requests`)، التاجر الفردي والشركة والممثلين (`individual_merchant_profiles`, `company_merchant_profiles`, `authorized_representatives`, `commercial_activity_catalog`, `merchant_selected_activities`)، وملفات/تراخيص السائقين وشركاء النقل ومكاتب النقل (`driver_*`, `transport_company_*`, `transport_office_*`, `transport_license_*`). **ملاحظة:** قد حُذف مشروعا `DriverManagement` و`TransportPartnerManagement` و`MerchantManagement` من حل Backend في `BACKEND-REBUILD-02/03` رغم بقاء جداولها في `hamoola_dev`.
- **مخطط `administration` (`8` جداول إضافية):** طابور المراجعة وتدقيق الوثائق (`verification_cases`, `verification_claims`, `verification_decisions`, `rejection_reason_items`, `document_audit_records`, `admin_override_operations`, `system_settings`, `vehicle_combination_compatibility_reviews`).
- **مخطط `transport_resources` (`8` جداول):** `vehicles`, `vehicle_combinations`, `vehicle_drafts`, `vehicle_documents`, `vehicle_verification_snapshots`, `vehicle_snapshot_documents`, `vehicle_verification_requests`, `__EFMigrationsHistory` (المشروع المقابل محذوف من الحل في `BACKEND-REBUILD-03`).

---

## 11. التعارضات والملاحظات المرصودة

1. **غياب تفرد رقم الهاتف في `identity."AspNetUsers"`:** حقل `"PhoneNumber"` يقبل `NULL` وبلا أي فهرس `UNIQUE` في `hamoola_dev`، بينما التفرد مضبوط فقط على `"NormalizedUserName"`.
2. **تفاوت طفيف بين `user_management.registration_processes` ووثيقة `CAND-001/الميزة.md`:** وجود `device_id` (`2026-12-10`) مقابل غياب أعمدة `previous_registration_binding_id` (`Q4.2`) و`last_activity_at_utc` (`WebRegistrationIdleTimeout` — `Q5.3`)، وبقاء `registration_channel` و`phone_number_e164` قابلين لـ `NULL` بلا `CHECK`.
3. **عدم قابلية `NULL` في `user_management.registration_operations`:** `registration_access_token_hash` و`registration_access_token_expires_at_utc` و`idempotency_expires_at_utc` لا تقبل `NULL`، كما أن `idempotency_key` من نوع `uuid` حصراً.
4. **تفاوت سجل الإرسال بين التسجيل والأجهزة:** `identity.otp_send_logs` (`5` أعمدة فقط؛ بلا `provider_message_id` أو `registration_binding_id`) مقارنة بـ `identity.device_otp_send_logs` (`9` أعمدة مع `challenge_id`, `user_id`, `completed_at_utc`).
5. **تعارض قيم `account_type` في `administration.verification_cases`:** ما زال قيد `ck_verification_cases_valid_account_type` يفرض القيم الست التاريخية (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`) بخلاف القيم الثلاث المطبقة في `user_management.user_profiles` و`registration_processes`.
6. **استمرار تقسيم التاجر وكيانات النقل تاريخياً في `user_management`:** بقاء جدولي `individual_merchant_profiles` و`company_merchant_profiles` وجداول `transport_office_*` مقابل `transport_company_*` مقارنة بالقرارات المعتمدة لاحقاً (`IDENTITY-TAXONOMY-01` / `AD-044`).
7. **ملكية مختلطة داخل `hamoola_dev`:** خمسة جداول (`admin_accounts`, `admin_bootstrap_state`, `admin_sessions`, `admin_refresh_tokens`, `admin_employees`) مملوكة لـ `adm001_schema_owner` بينما سائر الجداول الـ `72` مملوكة لـ `postgres`؛ كما تظهر أدوار PostgreSQL الخاصة بـ ADM-001 (`adm001_app_readonly`, `adm001_routine_executor`, `adm001_login_app`, `adm001_login_orchestrator`, إلخ).
8. **اختلاف أسماء `PK` في `__EFMigrationsHistory`:** تاريخية EF مسجلة دون وجود ملفات `DbContext` أو `Migrations` أو `ModelSnapshot` حالياً في `Hamoola-Backend/Backend/`.

---

## 12. القيود التي منعت إثبات بعض المعلومات

1. **عدم إمكانية مقارنة `ModelSnapshot` في الكود بالقاعدة الحية:** بسبب إزالة `DbContext` و`Configurations` و`Migrations` و`ModelSnapshot` من `Hamoola-Backend/Backend/` في مهام سابقة، تعذر فحص التطابق البرمجي لـ EF Core من الكود دون إنشائها (الممنوع في هذه المهمة).
2. **غموض معاني القيم العددية (`integer`) المخزنة بلا `CHECK` أو تعليق:** مثل `identity.otp_challenges.state` (`int`)، `identity."AspNetUsers".account_status` (يعرف القيد `1, 2` متزامنة مع `IsEnabled=true` و`3` مع `false` فقط)، وبعض حالات المسودات والتراخيص الرقمية (`1..5`) — لا يثبت الجرد الأسماء البرمجية لكل رقم دون الرجوع للوثائق أو الكود المستعاد.
3. **عدم احتواء الجرد على تفاصيل الأنظمة الخارجية أو السياسات النصية:** مثل نص الشروط والأحكام للإصدار `2026.1` (`DCL-C1-01`) وقدرة بوابة `Android SMS Gateway` أو مزود `Restricted Access` على الاستعلام والإلغاء (`DESIGN-CLOSURE-01 §5`).
4. **العلاقات المنطقية عبر المخططات (`Cross-Schema Logical Links`):** لعدم وجود `FK` عابرة للمخططات، لا يمكن إثبات جميع نقاط التكامل البرمجي أو استعلامات الدمج دون الكود التطبيقي؛ لذا قُصرت العلاقات الموثقة في القسم `4` على القيود الفعلية المثبتة في `pg_constraint` فقط.

---

## 13. النتيجة النهائية

> هذا الملف **`HAMOOLA-DEV-ACTUAL-INVENTORY.md`** يمثل **جرداً وصفياً محايداً ودقيقاً** للحالة الفعلية الحالية لقاعدة **`hamoola_dev`** كما فُحصت في `2026-12-11T12:53:28Z` عبر استعلامات قراءة فقط، **وليس** اعتماداً لتصميم قاعدة البيانات الجديدة أو إقراراً بالإبقاء على جميع الجداول والأعمدة كما هي. تبقى قرارات اعتماد البنية النهائية أو تعديلها رهناً بمراجعة هذا التقرير معنا في جلسة التصميم القادمة.
