# جرد قاعدة بيانات Hamoola كما هي فعلياً (`As-Is Database Schema Inventory` — Live Verified)

> [!NOTE]
> **مصدر الجرد:** تم تنفيذ هذا الجرد **مباشرةً من قاعدة البيانات الحية `hamoola_dev`** داخل الحاوية `hamoola-dev-postgres-1` (`localhost:5434`) في جلسة **`READ ONLY`** (`default_transaction_read_only = on`)، ومطابقته مع ملفات `Migrations` و`ModelSnapshot.cs` و`DbContexts` في الكود.

## 1. الجزء الأول: معلومات قاعدة البيانات

| الخاصية | القيمة |
|---|---|
| اسم قاعدة البيانات | `hamoola_dev` |
| نوع محرك قاعدة البيانات | PostgreSQL |
| إصدار PostgreSQL | `PostgreSQL 18.7 on x86_64-pc-linux-musl, compiled by gcc (Alpine 15.2.0) 15.2.0, 64-bit` |
| تاريخ ووقت الجرد | 2026-12-02 23:45 (+03:00) |
| بيئة قاعدة البيانات المفحوصة | Live Development Container (`hamoola-dev-postgres-1`, `localhost:5434`, Read-Only) |
| أسماء جميع Schemas | `administration`, `identity`, `public`, `transport_resources`, `user_management` |
| إجمالي عدد الجداول (Tables) | `68` (`64` جدول نموذج EF + `4` جداول `__EFMigrationsHistory`) |
| عدد Views وMaterialized Views | `0` |
| عدد Sequences | `2` |
| عدد Functions وProcedures | `3` |
| عدد Triggers | `5` |
| عدد أنواع البيانات المخصصة (Enums/Domains/Composite) | `0` |
| عدد Constraints (PK / FK / Unique / Check / Exclusion) | `68` PK + `56` FK + `0` Unique + `13` Check + `1` Exclusion (`138` غير `NOT NULL`) |
| عدد Indexes | `190` (`68` PK + `122` Secondary/Unique) |

### ملخص المخططات (Schemas Summary)

| Schema | Tables | Views | Materialized Views | Sequences | Functions | Triggers | FKs | Indexes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `administration` | 10 | 0 | 0 | 0 | 0 | 0 | 5 | 39 |
| `identity` | 17 | 0 | 0 | 2 | 0 | 0 | 10 | 40 |
| `public` | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `transport_resources` | 8 | 0 | 0 | 0 | 0 | 0 | 2 | 16 |
| `user_management` | 33 | 0 | 0 | 0 | 3 | 5 | 39 | 95 |

## 2. الجزء الثاني والثالث: الجرد الكامل لجميع الجداول والأعمدة والمفاتيح والقيود

### Schema: `administration`

#### الجدول: `administration.__EFMigrationsHistory`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `administration` |
| Table Name | `__EFMigrationsHistory` |
| Full Name | `administration.__EFMigrationsHistory` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `8` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `MigrationId` | `character varying(150)` | 150 | — | — | NO | — | NO | NO | — | — |
| 2 | `ProductVersion` | `character varying(32)` | 32 | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK___EFMigrationsHistory` | `MigrationId` | `1:MigrationId` | NO | `PRIMARY KEY ("MigrationId")` |

#### الجدول: `administration.admin_audit_logs`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `administration` |
| Table Name | `admin_audit_logs` |
| Full Name | `administration.admin_audit_logs` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `80 kB` (`81920` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `performed_by_user_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `performed_by_role` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 4 | `action` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 5 | `target_type` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 6 | `target_id` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 7 | `details` | `character varying(2000)` | 2000 | — | — | YES | — | NO | NO | — | — |
| 8 | `metadata_json` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `ip_address` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 10 | `severity` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 11 | `timestamp_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_admin_audit_logs` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

#### الجدول: `administration.admin_override_operations`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `administration` |
| Table Name | `admin_override_operations` |
| Full Name | `administration.admin_override_operations` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `32 kB` (`32768` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `case_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `super_admin_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `super_admin_name` | `character varying(200)` | 200 | — | — | NO | — | NO | NO | — | — |
| 5 | `operation_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 6 | `justification` | `character varying(1000)` | 1000 | — | — | NO | — | NO | NO | — | — |
| 7 | `details_payload` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 8 | `executed_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_admin_override_operations` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_admin_override_operations_verification_cases_case_id` | `administration` | `admin_override_operations` | `case_id` | `administration` | `verification_cases` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `administration.document_audit_records`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `administration` |
| Table Name | `document_audit_records` |
| Full Name | `administration.document_audit_records` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `96 kB` (`98304` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `case_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `document_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `reviewer_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 5 | `status` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 6 | `reason_code` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 7 | `reviewer_notes` | `character varying(1000)` | 1000 | — | — | YES | — | NO | NO | — | — |
| 8 | `audited_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_document_audit_records` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_document_audit_records_verification_cases_case_id` | `administration` | `document_audit_records` | `case_id` | `administration` | `verification_cases` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_document_audit_records_case_id_document_id` | `CREATE UNIQUE INDEX ix_document_audit_records_case_id_document_id ON administration.document_audit_records USING btree (case_id, document_id)` | `UNIQUE INDEX` |

#### الجدول: `administration.rejection_reason_items`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `administration` |
| Table Name | `rejection_reason_items` |
| Full Name | `administration.rejection_reason_items` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `48 kB` (`49152` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `decision_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `target_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 4 | `target_identifier` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 5 | `reason_code` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 6 | `description` | `character varying(1000)` | 1000 | — | — | NO | — | NO | NO | — | — |
| 7 | `requires_replacement` | `boolean` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_rejection_reason_items` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_rejection_reason_items_verification_decisions_decision_id` | `administration` | `rejection_reason_items` | `decision_id` | `administration` | `verification_decisions` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `administration.system_settings`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `administration` |
| Table Name | `system_settings` |
| Full Name | `administration.system_settings` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `16 kB` (`16384` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `key` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 2 | `value` | `character varying(2000)` | 2000 | — | — | NO | — | NO | NO | — | — |
| 3 | `description` | `character varying(500)` | 500 | — | — | NO | — | NO | NO | — | — |
| 4 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 5 | `updated_by_user_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_system_settings` | `key` | `1:key` | NO | `PRIMARY KEY (key)` |

#### الجدول: `administration.vehicle_combination_compatibility_reviews`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `administration` |
| Table Name | `vehicle_combination_compatibility_reviews` |
| Full Name | `administration.vehicle_combination_compatibility_reviews` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `vehicle_combination_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `tractor_case_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 4 | `trailer_case_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 5 | `is_compatible` | `boolean` | — | — | — | NO | — | NO | NO | — | — |
| 6 | `reviewed_by_admin_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 7 | `reviewed_by_admin_name` | `character varying(200)` | 200 | — | — | NO | — | NO | NO | — | — |
| 8 | `reviewed_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 9 | `notes` | `character varying(1000)` | 1000 | — | — | YES | — | NO | NO | — | — |
| 10 | `attempt_number` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_vehicle_combination_compatibility_reviews` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

#### الجدول: `administration.verification_cases`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `administration` |
| Table Name | `verification_cases` |
| Full Name | `administration.verification_cases` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `6` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `152 kB` (`155648` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `verification_request_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `user_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 5 | `snapshot_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 6 | `account_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 7 | `submission_number` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 8 | `full_name` | `character varying(200)` | 200 | — | — | NO | — | NO | NO | — | — |
| 9 | `phone_number` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 10 | `status` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 11 | `active_claim_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 12 | `submitted_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 13 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 14 | `completed_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 15 | `last_reopened_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 16 | `reopen_count` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 17 | `concurrency_version` | `bigint` | — | 64 | 0 | NO | — | NO | NO | — | — |
| 18 | `draft_subject_type` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 19 | `vehicle_combination_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_verification_cases` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_verification_cases_verification_request_id` | `CREATE UNIQUE INDEX ix_verification_cases_verification_request_id ON administration.verification_cases USING btree (verification_request_id)` | `UNIQUE INDEX` |

##### 6.4 Check Constraints

| Constraint Name | Definition | Validated |
|---|---|---|
| `ck_verification_cases_valid_account_type` | `CHECK (account_type::text = ANY (ARRAY['Customer'::character varying::text, 'IndividualMerchant'::character varying::text, 'CompanyMerchant'::character varying::text, 'Driver'::character varying::text, 'TransportOffice'::character varying::text, 'TransportCompany'::character varying::text]))` | `YES` |
| `ck_verification_cases_valid_draft_subject_type` | `CHECK (draft_subject_type IS NULL OR (draft_subject_type::text = ANY (ARRAY['PersonalIdentity'::character varying::text, 'DriverLicense'::character varying::text, 'VehicleIntegrated'::character varying::text, 'VehicleTractor'::character varying::text, 'VehicleTrailer'::character varying::text, 'IndividualMerchantCommercial'::character varying::text, 'CompanyMerchantCommercial'::character varying::text, 'TransportOfficeFoundation'::character varying::text, 'TransportOfficeCargoOfficeLicense'::character varying::text, 'TransportOfficeCargoAgencyLicense'::character varying::text, 'TransportCompanyFoundation'::character varying::text, 'TransportCompanyLicense'::character varying::text])))` | `YES` |

#### الجدول: `administration.verification_claims`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `administration` |
| Table Name | `verification_claims` |
| Full Name | `administration.verification_claims` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `96 kB` (`98304` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `case_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `reviewer_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `reviewer_name` | `character varying(200)` | 200 | — | — | NO | — | NO | NO | — | — |
| 5 | `claimed_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 6 | `expires_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 7 | `released_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 8 | `status` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 9 | `extension_count` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 10 | `release_reason` | `character varying(500)` | 500 | — | — | YES | — | NO | NO | — | — |
| 11 | `concurrency_version` | `bigint` | — | 64 | 0 | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_verification_claims` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_verification_claims_verification_cases_case_id` | `administration` | `verification_claims` | `case_id` | `administration` | `verification_cases` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `administration.verification_decisions`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `administration` |
| Table Name | `verification_decisions` |
| Full Name | `administration.verification_decisions` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `128 kB` (`131072` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `case_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `reviewer_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `reviewer_name` | `character varying(200)` | 200 | — | — | NO | — | NO | NO | — | — |
| 5 | `decision_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 6 | `processing_status` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 7 | `review_notes` | `character varying(2000)` | 2000 | — | — | YES | — | NO | NO | — | — |
| 8 | `decided_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 9 | `completed_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 10 | `retry_count` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 11 | `last_failure_error` | `character varying(2000)` | 2000 | — | — | YES | — | NO | NO | — | — |
| 12 | `next_retry_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 13 | `is_exhausted` | `boolean` | — | — | — | NO | — | NO | NO | — | — |
| 14 | `last_attempt_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 15 | `lease_expires_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 16 | `lease_owner` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 17 | `lease_token` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 18 | `target_activity_kind` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 19 | `target_draft_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_verification_decisions` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_verification_decisions_verification_cases_case_id` | `administration` | `verification_decisions` | `case_id` | `administration` | `verification_cases` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `uq_verification_decisions_active_case` | `CREATE UNIQUE INDEX uq_verification_decisions_active_case ON administration.verification_decisions USING btree (case_id) WHERE ((processing_status)::text = ANY (ARRAY[('PendingPromotion'::character varying)::text, ('PromotionFailed'::character varying)::text, ('PendingDraftReopen'::character varying)::text, ('DraftReopenFailed'::character varying)::text, ('RetryingUnderAdminOverride'::character varying)::text]))` | `UNIQUE INDEX` |

### Schema: `identity`

#### الجدول: `identity.AspNetRoleClaims`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `AspNetRoleClaims` |
| Full Name | `identity.AspNetRoleClaims` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `Id` | `integer` | — | 32 | 0 | NO | — | BY DEFAULT | NO | — | — |
| 2 | `RoleId` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `ClaimType` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 4 | `ClaimValue` | `text` | — | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_AspNetRoleClaims` | `Id` | `1:Id` | NO | `PRIMARY KEY ("Id")` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_AspNetRoleClaims_AspNetRoles_RoleId` | `identity` | `AspNetRoleClaims` | `RoleId` | `identity` | `AspNetRoles` | `Id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `identity.AspNetRoles`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `AspNetRoles` |
| Full Name | `identity.AspNetRoles` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `Id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `Name` | `character varying(256)` | 256 | — | — | YES | — | NO | NO | — | — |
| 3 | `NormalizedName` | `character varying(256)` | 256 | — | — | YES | — | NO | NO | — | — |
| 4 | `ConcurrencyStamp` | `text` | — | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_AspNetRoles` | `Id` | `1:Id` | NO | `PRIMARY KEY ("Id")` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `RoleNameIndex` | `CREATE UNIQUE INDEX "RoleNameIndex" ON identity."AspNetRoles" USING btree ("NormalizedName")` | `UNIQUE INDEX` |

#### الجدول: `identity.AspNetUserClaims`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `AspNetUserClaims` |
| Full Name | `identity.AspNetUserClaims` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `Id` | `integer` | — | 32 | 0 | NO | — | BY DEFAULT | NO | — | — |
| 2 | `UserId` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `ClaimType` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 4 | `ClaimValue` | `text` | — | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_AspNetUserClaims` | `Id` | `1:Id` | NO | `PRIMARY KEY ("Id")` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_AspNetUserClaims_AspNetUsers_UserId` | `identity` | `AspNetUserClaims` | `UserId` | `identity` | `AspNetUsers` | `Id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `identity.AspNetUserLogins`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `AspNetUserLogins` |
| Full Name | `identity.AspNetUserLogins` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `LoginProvider` | `text` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `ProviderKey` | `text` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `ProviderDisplayName` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 4 | `UserId` | `uuid` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_AspNetUserLogins` | `LoginProvider, ProviderKey` | `1:LoginProvider, 2:ProviderKey` | YES | `PRIMARY KEY ("LoginProvider", "ProviderKey")` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_AspNetUserLogins_AspNetUsers_UserId` | `identity` | `AspNetUserLogins` | `UserId` | `identity` | `AspNetUsers` | `Id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `identity.AspNetUserRoles`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `AspNetUserRoles` |
| Full Name | `identity.AspNetUserRoles` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `16 kB` (`16384` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `UserId` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `RoleId` | `uuid` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_AspNetUserRoles` | `UserId, RoleId` | `1:UserId, 2:RoleId` | YES | `PRIMARY KEY ("UserId", "RoleId")` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_AspNetUserRoles_AspNetRoles_RoleId` | `identity` | `AspNetUserRoles` | `RoleId` | `identity` | `AspNetRoles` | `Id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |
| `FK_AspNetUserRoles_AspNetUsers_UserId` | `identity` | `AspNetUserRoles` | `UserId` | `identity` | `AspNetUsers` | `Id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `identity.AspNetUserTokens`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `AspNetUserTokens` |
| Full Name | `identity.AspNetUserTokens` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `16 kB` (`16384` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `UserId` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `LoginProvider` | `text` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `Name` | `text` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `Value` | `text` | — | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_AspNetUserTokens` | `UserId, LoginProvider, Name` | `1:UserId, 2:LoginProvider, 3:Name` | YES | `PRIMARY KEY ("UserId", "LoginProvider", "Name")` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_AspNetUserTokens_AspNetUsers_UserId` | `identity` | `AspNetUserTokens` | `UserId` | `identity` | `AspNetUsers` | `Id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `identity.AspNetUsers`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `AspNetUsers` |
| Full Name | `identity.AspNetUsers` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `8` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `80 kB` (`81920` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `Id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `CreatedAt` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `UserName` | `character varying(256)` | 256 | — | — | YES | — | NO | NO | — | — |
| 4 | `NormalizedUserName` | `character varying(256)` | 256 | — | — | YES | — | NO | NO | — | — |
| 5 | `Email` | `character varying(256)` | 256 | — | — | YES | — | NO | NO | — | — |
| 6 | `NormalizedEmail` | `character varying(256)` | 256 | — | — | YES | — | NO | NO | — | — |
| 7 | `EmailConfirmed` | `boolean` | — | — | — | NO | — | NO | NO | — | — |
| 8 | `PasswordHash` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `SecurityStamp` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 10 | `ConcurrencyStamp` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 11 | `PhoneNumber` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 12 | `PhoneNumberConfirmed` | `boolean` | — | — | — | NO | — | NO | NO | — | — |
| 13 | `TwoFactorEnabled` | `boolean` | — | — | — | NO | — | NO | NO | — | — |
| 14 | `LockoutEnd` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 15 | `LockoutEnabled` | `boolean` | — | — | — | NO | — | NO | NO | — | — |
| 16 | `AccessFailedCount` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 17 | `IsEnabled` | `boolean` | — | — | — | NO | `true` | NO | NO | — | — |
| 18 | `account_status` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_AspNetUsers` | `Id` | `1:Id` | NO | `PRIMARY KEY ("Id")` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `UserNameIndex` | `CREATE UNIQUE INDEX "UserNameIndex" ON identity."AspNetUsers" USING btree ("NormalizedUserName")` | `UNIQUE INDEX` |

##### 6.4 Check Constraints

| Constraint Name | Definition | Validated |
|---|---|---|
| `chk_aspnetusers_account_status_is_enabled_sync` | `CHECK (account_status = 3 AND "IsEnabled" = false OR (account_status = ANY (ARRAY[1, 2])) AND "IsEnabled" = true)` | `YES` |

#### الجدول: `identity.__EFMigrationsHistory`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `__EFMigrationsHistory` |
| Full Name | `identity.__EFMigrationsHistory` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `4` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `MigrationId` | `character varying(150)` | 150 | — | — | NO | — | NO | NO | — | — |
| 2 | `ProductVersion` | `character varying(32)` | 32 | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK___EFMigrationsHistory` | `MigrationId` | `1:MigrationId` | NO | `PRIMARY KEY ("MigrationId")` |

#### الجدول: `identity.otp_challenges`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `otp_challenges` |
| Full Name | `identity.otp_challenges` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `5` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `56 kB` (`57344` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `registration_binding_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `phone_number` | `character varying(20)` | 20 | — | — | NO | — | NO | NO | — | — |
| 4 | `code_hash` | `character varying(256)` | 256 | — | — | NO | — | NO | NO | — | — |
| 5 | `hmac_key_version` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 6 | `expires_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 7 | `resend_available_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 8 | `attempt_count` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |
| 9 | `resend_count` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |
| 10 | `state` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |
| 11 | `is_consumed` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 12 | `consumed_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 13 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_otp_challenges` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

#### الجدول: `identity.otp_send_logs`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `otp_send_logs` |
| Full Name | `identity.otp_send_logs` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `40 kB` (`40960` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `phone_number` | `character varying(20)` | 20 | — | — | NO | — | NO | NO | — | — |
| 3 | `sent_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_otp_send_logs` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

#### الجدول: `identity.password_recoveries`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `password_recoveries` |
| Full Name | `identity.password_recoveries` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `40 kB` (`40960` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `user_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 3 | `phone_number` | `character varying(20)` | 20 | — | — | NO | — | NO | NO | — | — |
| 4 | `otp_hash` | `bytea` | — | — | — | YES | — | NO | NO | — | — |
| 5 | `recovery_token_hash` | `bytea` | — | — | — | YES | — | NO | NO | — | — |
| 6 | `can_verify_otp` | `boolean` | — | — | — | NO | `true` | NO | NO | — | — |
| 7 | `failed_attempts` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |
| 8 | `is_completed` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 9 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 10 | `expires_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 11 | `resend_available_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 12 | `recovery_token_expires_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_password_recoveries` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_password_recoveries_AspNetUsers_user_id` | `identity` | `password_recoveries` | `user_id` | `identity` | `AspNetUsers` | `Id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_password_recoveries_recovery_token_hash` | `CREATE UNIQUE INDEX ix_password_recoveries_recovery_token_hash ON identity.password_recoveries USING btree (recovery_token_hash) WHERE (recovery_token_hash IS NOT NULL)` | `UNIQUE INDEX` |

#### الجدول: `identity.password_recovery_send_logs`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `password_recovery_send_logs` |
| Full Name | `identity.password_recovery_send_logs` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `16 kB` (`16384` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `phone_number` | `character varying(20)` | 20 | — | — | NO | — | NO | NO | — | — |
| 3 | `sent_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_password_recovery_send_logs` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

#### الجدول: `identity.phone_lockouts`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `phone_lockouts` |
| Full Name | `identity.phone_lockouts` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `8192 bytes` (`8192` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `phone_number` | `character varying(20)` | 20 | — | — | NO | — | NO | NO | — | — |
| 2 | `lockout_level` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 3 | `locked_until_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 5 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_phone_lockouts` | `phone_number` | `1:phone_number` | NO | `PRIMARY KEY (phone_number)` |

#### الجدول: `identity.provisioning_requests`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `provisioning_requests` |
| Full Name | `identity.provisioning_requests` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `6` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `64 kB` (`65536` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `provisioning_request_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `registration_binding_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `identity_user_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `request_fingerprint` | `bytea` | — | — | — | NO | — | NO | NO | — | — |
| 5 | `phone_number_e164` | `character varying(20)` | 20 | — | — | NO | — | NO | NO | — | — |
| 6 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_provisioning_requests` | `provisioning_request_id` | `1:provisioning_request_id` | NO | `PRIMARY KEY (provisioning_request_id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_provisioning_requests_AspNetUsers_identity_user_id` | `identity` | `provisioning_requests` | `identity_user_id` | `identity` | `AspNetUsers` | `Id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_provisioning_requests_registration_binding_id` | `CREATE UNIQUE INDEX ix_provisioning_requests_registration_binding_id ON identity.provisioning_requests USING btree (registration_binding_id)` | `UNIQUE INDEX` |

#### الجدول: `identity.refresh_tokens`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `refresh_tokens` |
| Full Name | `identity.refresh_tokens` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `67` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `120 kB` (`122880` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `session_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `token_hash` | `bytea` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `token_family_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 5 | `replaced_by_token_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 6 | `rotated_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 7 | `is_revoked` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 8 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 9 | `expires_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 10 | `revoked_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_refresh_tokens` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_refresh_tokens_user_sessions_session_id` | `identity` | `refresh_tokens` | `session_id` | `identity` | `user_sessions` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_refresh_tokens_token_hash` | `CREATE UNIQUE INDEX ix_refresh_tokens_token_hash ON identity.refresh_tokens USING btree (token_hash)` | `UNIQUE INDEX` |

#### الجدول: `identity.user_sessions`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `user_sessions` |
| Full Name | `identity.user_sessions` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `43` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `48 kB` (`49152` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `user_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `device_id` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 4 | `device_name` | `character varying(150)` | 150 | — | — | YES | — | NO | NO | — | — |
| 5 | `ip_address` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 6 | `user_agent` | `character varying(500)` | 500 | — | — | YES | — | NO | NO | — | — |
| 7 | `is_active` | `boolean` | — | — | — | NO | `true` | NO | NO | — | — |
| 8 | `is_administrative_session` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 9 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 10 | `last_activity_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 11 | `expires_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 12 | `refresh_token_expires_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 13 | `revoked_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 14 | `revoke_reason` | `character varying(250)` | 250 | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_user_sessions` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_user_sessions_AspNetUsers_user_id` | `identity` | `user_sessions` | `user_id` | `identity` | `AspNetUsers` | `Id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `identity.verification_proofs`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `identity` |
| Table Name | `verification_proofs` |
| Full Name | `identity.verification_proofs` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `5` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `64 kB` (`65536` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `registration_binding_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `phone_number_e164` | `character varying(20)` | 20 | — | — | NO | — | NO | NO | — | — |
| 4 | `encrypted_proof` | `bytea` | — | — | — | YES | — | NO | NO | — | — |
| 5 | `proof_digest` | `character varying(128)` | 128 | — | — | NO | — | NO | NO | — | — |
| 6 | `key_version` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 7 | `encryption_key_version` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 8 | `is_consumed` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 9 | `expires_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 10 | `consumed_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 11 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_verification_proofs` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_verification_proofs_registration_binding_id` | `CREATE UNIQUE INDEX ix_verification_proofs_registration_binding_id ON identity.verification_proofs USING btree (registration_binding_id)` | `UNIQUE INDEX` |

### Schema: `public`

*لا توجد جداول في هذا المخطط (يستضيف الـ Extensions فقط).* 

### Schema: `transport_resources`

#### الجدول: `transport_resources.__EFMigrationsHistory`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `transport_resources` |
| Table Name | `__EFMigrationsHistory` |
| Full Name | `transport_resources.__EFMigrationsHistory` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `1` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `MigrationId` | `character varying(150)` | 150 | — | — | NO | — | NO | NO | — | — |
| 2 | `ProductVersion` | `character varying(32)` | 32 | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK___EFMigrationsHistory` | `MigrationId` | `1:MigrationId` | NO | `PRIMARY KEY ("MigrationId")` |

#### الجدول: `transport_resources.vehicle_combinations`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `transport_resources` |
| Table Name | `vehicle_combinations` |
| Full Name | `transport_resources.vehicle_combinations` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `1` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `48 kB` (`49152` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `owner_user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `tractor_vehicle_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `trailer_vehicle_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 5 | `compatibility_status` | `character varying(30)` | 30 | — | — | NO | — | NO | NO | — | — |
| 6 | `compatibility_reviewed_by_admin_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 7 | `compatibility_reviewed_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 8 | `compatibility_notes` | `character varying(1000)` | 1000 | — | — | YES | — | NO | NO | — | — |
| 9 | `is_active` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 10 | `official_version` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |
| 11 | `replaced_combination_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 12 | `replaced_by_combination_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 13 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 14 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_vehicle_combinations` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

#### الجدول: `transport_resources.vehicle_documents`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `transport_resources` |
| Table Name | `vehicle_documents` |
| Full Name | `transport_resources.vehicle_documents` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `7` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `48 kB` (`49152` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `vehicle_draft_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `owner_user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `document_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 5 | `file_name` | `character varying(255)` | 255 | — | — | NO | — | NO | NO | — | — |
| 6 | `mime_type` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 7 | `file_size_bytes` | `bigint` | — | 64 | 0 | NO | — | NO | NO | — | — |
| 8 | `storage_path` | `character varying(500)` | 500 | — | — | NO | — | NO | NO | — | — |
| 9 | `sha256_hash` | `character varying(64)` | 64 | — | — | NO | — | NO | NO | — | — |
| 10 | `document_status` | `character varying(50)` | 50 | — | — | NO | `'Uploaded'::character varying` | NO | NO | — | — |
| 11 | `rejection_reason` | `character varying(500)` | 500 | — | — | YES | — | NO | NO | — | — |
| 12 | `replaced_by_document_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 13 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 14 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_vehicle_documents` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_vehicle_documents_draft_id_type_active` | `CREATE UNIQUE INDEX ix_vehicle_documents_draft_id_type_active ON transport_resources.vehicle_documents USING btree (vehicle_draft_id, document_type) WHERE ((document_status)::text <> 'Superseded'::text)` | `UNIQUE INDEX` |

#### الجدول: `transport_resources.vehicle_drafts`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `transport_resources` |
| Table Name | `vehicle_drafts` |
| Full Name | `transport_resources.vehicle_drafts` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `2` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `48 kB` (`49152` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `owner_user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `owner_user_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `draft_subject_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 5 | `target_vehicle_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 6 | `target_combination_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 7 | `draft_status` | `character varying(50)` | 50 | — | — | NO | `'Draft'::character varying` | NO | NO | — | — |
| 8 | `payload_json` | `jsonb` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `edit_version` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 10 | `last_activity_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 11 | `frozen_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 12 | `resumed_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 13 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 14 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 15 | `concurrency_version` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_vehicle_drafts` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

#### الجدول: `transport_resources.vehicle_snapshot_documents`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `transport_resources` |
| Table Name | `vehicle_snapshot_documents` |
| Full Name | `transport_resources.vehicle_snapshot_documents` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `7` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `48 kB` (`49152` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `snapshot_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `document_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `document_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 5 | `file_name` | `character varying(255)` | 255 | — | — | NO | — | NO | NO | — | — |
| 6 | `mime_type` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 7 | `file_size_bytes` | `bigint` | — | 64 | 0 | NO | — | NO | NO | — | — |
| 8 | `storage_path` | `character varying(500)` | 500 | — | — | NO | — | NO | NO | — | — |
| 9 | `sha256_hash` | `character varying(64)` | 64 | — | — | NO | — | NO | NO | — | — |
| 10 | `captured_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_vehicle_snapshot_documents` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_vehicle_snapshot_documents_vehicle_verification_snapshots_s~` | `transport_resources` | `vehicle_snapshot_documents` | `snapshot_id` | `transport_resources` | `vehicle_verification_snapshots` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `transport_resources.vehicle_verification_requests`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `transport_resources` |
| Table Name | `vehicle_verification_requests` |
| Full Name | `transport_resources.vehicle_verification_requests` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `1` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `80 kB` (`81920` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `vehicle_draft_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `owner_user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `snapshot_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 5 | `vehicle_combination_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 6 | `submission_number` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 7 | `draft_subject_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 8 | `request_status` | `character varying(50)` | 50 | — | — | NO | `'Submitted'::character varying` | NO | NO | — | — |
| 9 | `reviewer_admin_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 10 | `decided_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 11 | `rejection_reason_summary` | `character varying(1000)` | 1000 | — | — | YES | — | NO | NO | — | — |
| 12 | `ingestion_status` | `character varying(50)` | 50 | — | — | NO | `'NotAttempted'::character varying` | NO | NO | — | — |
| 13 | `ingestion_case_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 14 | `ingestion_attempt_count` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |
| 15 | `last_ingestion_error` | `character varying(2000)` | 2000 | — | — | YES | — | NO | NO | — | — |
| 16 | `submitted_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 17 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 18 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_vehicle_verification_requests` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_vehicle_verification_requests_vehicle_verification_snapshot~` | `transport_resources` | `vehicle_verification_requests` | `snapshot_id` | `transport_resources` | `vehicle_verification_snapshots` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `transport_resources.vehicle_verification_snapshots`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `transport_resources` |
| Table Name | `vehicle_verification_snapshots` |
| Full Name | `transport_resources.vehicle_verification_snapshots` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `1` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `32 kB` (`32768` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `vehicle_draft_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `owner_user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `target_vehicle_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 5 | `vehicle_combination_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 6 | `submission_number` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 7 | `draft_subject_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 8 | `snapshot_data_payload` | `jsonb` | — | — | — | NO | — | NO | NO | — | — |
| 9 | `snapshot_sha256` | `character varying(64)` | 64 | — | — | NO | — | NO | NO | — | — |
| 10 | `captured_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_vehicle_verification_snapshots` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

#### الجدول: `transport_resources.vehicles`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `transport_resources` |
| Table Name | `vehicles` |
| Full Name | `transport_resources.vehicles` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `owner_user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `owner_user_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `unit_role` | `character varying(30)` | 30 | — | — | NO | — | NO | NO | — | — |
| 5 | `vehicle_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 6 | `make` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 7 | `model` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 8 | `manufacture_year` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 9 | `plate_number` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 10 | `chassis_number` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 11 | `color` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 12 | `trailer_type` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 13 | `body_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 14 | `max_payload_kg` | `numeric(12,2)` | — | 12 | 2 | NO | — | NO | NO | — | — |
| 15 | `input_payload_unit` | `character varying(20)` | 20 | — | — | NO | — | NO | NO | — | — |
| 16 | `volume_capacity_cubic_meters` | `numeric(10,2)` | — | 10 | 2 | NO | — | NO | NO | — | — |
| 17 | `registration_card_number` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 18 | `registration_issuing_authority` | `character varying(150)` | 150 | — | — | YES | — | NO | NO | — | — |
| 19 | `registration_issue_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 20 | `registration_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 21 | `ownership_proof_type` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 22 | `is_approved` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 23 | `is_active` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 24 | `official_version` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |
| 25 | `approved_snapshot_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 26 | `replaced_by_vehicle_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 27 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 28 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_vehicles` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

### Schema: `user_management`

#### الجدول: `user_management.__EFMigrationsHistory`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `__EFMigrationsHistory` |
| Full Name | `user_management.__EFMigrationsHistory` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `13` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `MigrationId` | `character varying(150)` | 150 | — | — | NO | — | NO | NO | — | — |
| 2 | `ProductVersion` | `character varying(32)` | 32 | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK___EFMigrationsHistory` | `MigrationId` | `1:MigrationId` | NO | `PRIMARY KEY ("MigrationId")` |

#### الجدول: `user_management.authorized_representatives`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `authorized_representatives` |
| Full Name | `user_management.authorized_representatives` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `company_merchant_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `full_name` | `character varying(200)` | 200 | — | — | NO | — | NO | NO | — | — |
| 4 | `identity_document_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 5 | `identity_document_number` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 6 | `representative_capacity` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 7 | `authorization_document_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 8 | `authorization_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `is_identity_approved` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 10 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 11 | `approved_identity_snapshot_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 12 | `approved_identity_version` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |
| 13 | `document_number` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 14 | `issue_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 15 | `issuing_authority` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 16 | `representation_basis` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 17 | `representative_status` | `character varying(30)` | 30 | — | — | NO | `'Pending'::character varying` | NO | NO | — | — |
| 18 | `scope_of_powers` | `character varying(1000)` | 1000 | — | — | YES | — | NO | NO | — | — |
| 19 | `suspended_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 20 | `suspended_by_admin_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 21 | `suspension_reason` | `character varying(1000)` | 1000 | — | — | YES | — | NO | NO | — | — |
| 22 | `validity_start_date` | `date` | — | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_authorized_representatives` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_authorized_representatives_company_merchant_profiles_compan~` | `user_management` | `authorized_representatives` | `company_merchant_profile_id` | `user_management` | `company_merchant_profiles` | `user_profile_id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_authorized_representatives_company_id` | `CREATE UNIQUE INDEX ix_authorized_representatives_company_id ON user_management.authorized_representatives USING btree (company_merchant_profile_id)` | `UNIQUE INDEX` |

#### الجدول: `user_management.commercial_activity_catalog`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `commercial_activity_catalog` |
| Full Name | `user_management.commercial_activity_catalog` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `7` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `48 kB` (`49152` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `code` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 3 | `name_ar` | `character varying(200)` | 200 | — | — | NO | — | NO | NO | — | — |
| 4 | `name_en` | `character varying(200)` | 200 | — | — | NO | — | NO | NO | — | — |
| 5 | `category` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 6 | `is_eligible_for_merchant` | `boolean` | — | — | — | NO | `true` | NO | NO | — | — |
| 7 | `is_active` | `boolean` | — | — | — | NO | `true` | NO | NO | — | — |
| 8 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 9 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_commercial_activity_catalog` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_commercial_activity_catalog_code` | `CREATE UNIQUE INDEX ix_commercial_activity_catalog_code ON user_management.commercial_activity_catalog USING btree (code)` | `UNIQUE INDEX` |

#### الجدول: `user_management.company_legal_form_catalog`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `company_legal_form_catalog` |
| Full Name | `user_management.company_legal_form_catalog` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `6` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `48 kB` (`49152` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `code` | `character varying(60)` | 60 | — | — | NO | — | NO | NO | — | — |
| 3 | `name_ar` | `character varying(150)` | 150 | — | — | NO | — | NO | NO | — | — |
| 4 | `name_en` | `character varying(150)` | 150 | — | — | NO | — | NO | NO | — | — |
| 5 | `required_document_types_json` | `jsonb` | — | — | — | NO | — | NO | NO | — | — |
| 6 | `optional_document_types_json` | `jsonb` | — | — | — | NO | — | NO | NO | — | — |
| 7 | `allows_combined_formation_document` | `boolean` | — | — | — | NO | `true` | NO | NO | — | — |
| 8 | `requires_custom_name_input` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 9 | `requires_manual_admin_review` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 10 | `is_active` | `boolean` | — | — | — | NO | `true` | NO | NO | — | — |
| 11 | `display_order` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 12 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 13 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_company_legal_form_catalog` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_company_legal_form_catalog_code` | `CREATE UNIQUE INDEX ix_company_legal_form_catalog_code ON user_management.company_legal_form_catalog USING btree (code)` | `UNIQUE INDEX` |

#### الجدول: `user_management.company_merchant_profiles`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `company_merchant_profiles` |
| Full Name | `user_management.company_merchant_profiles` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `company_legal_name` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 3 | `trade_name` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 4 | `legal_form` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 5 | `commercial_registration_number` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 6 | `tax_number` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 7 | `primary_activity_code` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 8 | `secondary_activity_summary` | `character varying(500)` | 500 | — | — | YES | — | NO | NO | — | — |
| 9 | `issuing_office` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 10 | `registration_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 11 | `renewal_or_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 12 | `governorate` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 13 | `registered_address` | `character varying(300)` | 300 | — | — | YES | — | NO | NO | — | — |
| 14 | `official_email` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 15 | `official_phone` | `character varying(30)` | 30 | — | — | YES | — | NO | NO | — | — |
| 16 | `business_description` | `character varying(1000)` | 1000 | — | — | YES | — | NO | NO | — | — |
| 17 | `is_commercial_approved` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 18 | `approved_commercial_snapshot_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 19 | `approved_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 20 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 21 | `company_purpose` | `character varying(1000)` | 1000 | — | — | YES | — | NO | NO | — | — |
| 22 | `district` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 23 | `legal_form_code` | `character varying(60)` | 60 | — | — | YES | — | NO | NO | — | — |
| 24 | `other_legal_form_name` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 25 | `registered_activities_text` | `character varying(2000)` | 2000 | — | — | YES | — | NO | NO | — | — |
| 26 | `registered_capital` | `numeric(18,2)` | — | 18 | 2 | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_company_merchant_profiles` | `user_profile_id` | `1:user_profile_id` | NO | `PRIMARY KEY (user_profile_id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_company_merchant_profiles_user_profiles_user_profile_id` | `user_management` | `company_merchant_profiles` | `user_profile_id` | `user_management` | `user_profiles` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `user_management.document_upload_operations`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `document_upload_operations` |
| Full Name | `user_management.document_upload_operations` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `42` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `176 kB` (`180224` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `user_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `draft_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 5 | `operation_kind` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 6 | `document_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 7 | `account_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 8 | `target_document_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 9 | `replaced_document_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 10 | `replaced_storage_path` | `character varying(500)` | 500 | — | — | YES | — | NO | NO | — | — |
| 11 | `original_file_name` | `character varying(255)` | 255 | — | — | NO | — | NO | NO | — | — |
| 12 | `declared_content_type` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 13 | `verified_mime_type` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 14 | `verified_extension` | `character varying(20)` | 20 | — | — | YES | — | NO | NO | — | — |
| 15 | `file_size_bytes` | `bigint` | — | 64 | 0 | NO | — | NO | NO | — | — |
| 16 | `sha256_hash` | `character varying(64)` | 64 | — | — | YES | — | NO | NO | — | — |
| 17 | `temp_relative_path` | `character varying(500)` | 500 | — | — | YES | — | NO | NO | — | — |
| 18 | `permanent_relative_path` | `character varying(500)` | 500 | — | — | YES | — | NO | NO | — | — |
| 19 | `expected_edit_version` | `integer` | — | 32 | 0 | YES | — | NO | NO | — | — |
| 20 | `status` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 21 | `failure_reason` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 22 | `error_details` | `character varying(2000)` | 2000 | — | — | YES | — | NO | NO | — | — |
| 23 | `is_permanent_failure` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 24 | `is_exhausted` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 25 | `retry_count` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |
| 26 | `next_retry_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 27 | `lease_owner` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 28 | `lease_expires_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 29 | `concurrency_version` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 30 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 31 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 32 | `completed_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 33 | `compensated_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 34 | `replaced_document_previous_status` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_document_upload_operations` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

#### الجدول: `user_management.driver_license_drafts`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `driver_license_drafts` |
| Full Name | `user_management.driver_license_drafts` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `2` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `40 kB` (`40960` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `draft_status` | `character varying(50)` | 50 | — | — | NO | `'Draft'::character varying` | NO | NO | — | — |
| 4 | `license_number` | `character varying(64)` | 64 | — | — | YES | — | NO | NO | — | — |
| 5 | `license_type` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 6 | `issue_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 7 | `expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 8 | `issuing_authority` | `character varying(150)` | 150 | — | — | YES | — | NO | NO | — | — |
| 9 | `edit_version` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 10 | `last_activity_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 11 | `frozen_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 12 | `resumed_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 13 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 14 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 15 | `concurrency_version` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_driver_license_drafts` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_driver_license_drafts_user_profiles_user_profile_id` | `user_management` | `driver_license_drafts` | `user_profile_id` | `user_management` | `user_profiles` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_driver_license_drafts_user_profile_id` | `CREATE UNIQUE INDEX ix_driver_license_drafts_user_profile_id ON user_management.driver_license_drafts USING btree (user_profile_id)` | `UNIQUE INDEX` |

##### 6.4 Check Constraints

| Constraint Name | Definition | Validated |
|---|---|---|
| `ck_driver_license_drafts_valid_license_type` | `CHECK (license_type IS NULL OR (license_type::text = ANY (ARRAY['HeavyTransport'::character varying::text, 'PublicWorksVehicles'::character varying::text, 'LightTransport'::character varying::text])))` | `YES` |

#### الجدول: `user_management.driver_profiles`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `driver_profiles` |
| Full Name | `user_management.driver_profiles` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `2` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `driver_license_number` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 3 | `license_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 4 | `license_type` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 5 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 6 | `approved_license_snapshot_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 7 | `is_driver_license_approved` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 8 | `license_issue_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `license_issuing_authority` | `character varying(150)` | 150 | — | — | YES | — | NO | NO | — | — |
| 10 | `official_license_version` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_driver_profiles` | `user_profile_id` | `1:user_profile_id` | NO | `PRIMARY KEY (user_profile_id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_driver_profiles_user_profiles_user_profile_id` | `user_management` | `driver_profiles` | `user_profile_id` | `user_management` | `user_profiles` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `user_management.individual_merchant_profiles`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `individual_merchant_profiles` |
| Full Name | `user_management.individual_merchant_profiles` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `1` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `48 kB` (`49152` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `business_name` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 3 | `commercial_registration_number` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 4 | `primary_activity_code` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 5 | `business_activity_name` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 6 | `issuing_office` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 7 | `registration_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 8 | `renewal_or_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `registered_address` | `character varying(300)` | 300 | — | — | YES | — | NO | NO | — | — |
| 10 | `city` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 11 | `business_description` | `character varying(1000)` | 1000 | — | — | YES | — | NO | NO | — | — |
| 12 | `tax_number` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 13 | `is_commercial_approved` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 14 | `approved_commercial_snapshot_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 15 | `approved_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 16 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_individual_merchant_profiles` | `user_profile_id` | `1:user_profile_id` | NO | `PRIMARY KEY (user_profile_id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_individual_merchant_profiles_user_profiles_user_profile_id` | `user_management` | `individual_merchant_profiles` | `user_profile_id` | `user_management` | `user_profiles` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `user_management.individual_profiles`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `individual_profiles` |
| Full Name | `user_management.individual_profiles` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `3` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `national_id_number` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 3 | `birth_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 4 | `nationality` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 5 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_individual_profiles` | `user_profile_id` | `1:user_profile_id` | NO | `PRIMARY KEY (user_profile_id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_individual_profiles_user_profiles_user_profile_id` | `user_management` | `individual_profiles` | `user_profile_id` | `user_management` | `user_profiles` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `user_management.merchant_selected_activities`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `merchant_selected_activities` |
| Full Name | `user_management.merchant_selected_activities` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `activity_catalog_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_merchant_selected_activities` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_merchant_selected_activities_commercial_activity_catalog_ac~` | `user_management` | `merchant_selected_activities` | `activity_catalog_id` | `user_management` | `commercial_activity_catalog` | `id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |
| `FK_merchant_selected_activities_user_profiles_user_profile_id` | `user_management` | `merchant_selected_activities` | `user_profile_id` | `user_management` | `user_profiles` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_merchant_selected_activities_profile_activity` | `CREATE UNIQUE INDEX ix_merchant_selected_activities_profile_activity ON user_management.merchant_selected_activities USING btree (user_profile_id, activity_catalog_id)` | `UNIQUE INDEX` |

#### الجدول: `user_management.profile_documents`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `profile_documents` |
| Full Name | `user_management.profile_documents` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `48` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `96 kB` (`98304` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `document_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 4 | `file_name` | `character varying(255)` | 255 | — | — | NO | — | NO | NO | — | — |
| 5 | `mime_type` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 6 | `file_size_bytes` | `bigint` | — | 64 | 0 | NO | — | NO | NO | — | — |
| 7 | `storage_path` | `character varying(500)` | 500 | — | — | NO | — | NO | NO | — | — |
| 8 | `sha256_hash` | `character varying(64)` | 64 | — | — | NO | — | NO | NO | — | — |
| 9 | `document_number` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 10 | `issue_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 11 | `expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 12 | `document_status` | `character varying(50)` | 50 | — | — | NO | `'Uploaded'::character varying` | NO | NO | — | — |
| 13 | `rejection_reason` | `character varying(500)` | 500 | — | — | YES | — | NO | NO | — | — |
| 14 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 15 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_profile_documents` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_profile_documents_user_profiles_user_profile_id` | `user_management` | `profile_documents` | `user_profile_id` | `user_management` | `user_profiles` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_profile_documents_user_profile_id_document_type_active` | `CREATE UNIQUE INDEX ix_profile_documents_user_profile_id_document_type_active ON user_management.profile_documents USING btree (user_profile_id, document_type) WHERE ((document_status)::text <> 'Superseded'::text)` | `UNIQUE INDEX` |

#### الجدول: `user_management.registration_operations`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `registration_operations` |
| Full Name | `user_management.registration_operations` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `18` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `48 kB` (`49152` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `idempotency_key` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `request_fingerprint` | `character varying(128)` | 128 | — | — | NO | — | NO | NO | — | — |
| 3 | `fingerprint_key_version` | `character varying(64)` | 64 | — | — | NO | — | NO | NO | — | — |
| 4 | `registration_binding_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 5 | `registration_access_token_hash` | `bytea` | — | — | — | NO | — | NO | NO | — | — |
| 6 | `encrypted_registration_access_token` | `bytea` | — | — | — | YES | — | NO | NO | — | — |
| 7 | `token_encryption_key_version` | `character varying(64)` | 64 | — | — | NO | — | NO | NO | — | — |
| 8 | `encrypted_verification_proof` | `bytea` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `proof_encryption_key_version` | `character varying(64)` | 64 | — | — | YES | — | NO | NO | — | — |
| 10 | `verification_proof_expires_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 11 | `registration_access_token_expires_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 12 | `idempotency_expires_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 13 | `masked_phone_number` | `character varying(30)` | 30 | — | — | NO | — | NO | NO | — | — |
| 14 | `otp_expires_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 15 | `resend_available_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 16 | `otp_dispatch_succeeded` | `boolean` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_registration_operations` | `idempotency_key` | `1:idempotency_key` | NO | `PRIMARY KEY (idempotency_key)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_registration_operations_registration_processes_registration~` | `user_management` | `registration_operations` | `registration_binding_id` | `user_management` | `registration_processes` | `registration_binding_id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `user_management.registration_processes`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `registration_processes` |
| Full Name | `user_management.registration_processes` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `21` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `144 kB` (`147456` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `registration_binding_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `provisioning_request_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `identity_user_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 4 | `account_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 5 | `full_name` | `character varying(200)` | 200 | — | — | NO | — | NO | NO | — | — |
| 6 | `phone_number_e164` | `character varying(20)` | 20 | — | — | YES | — | NO | NO | — | — |
| 7 | `status` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 8 | `terms_accepted` | `boolean` | — | — | — | NO | — | NO | NO | — | — |
| 9 | `terms_version` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 10 | `terms_accepted_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 11 | `retry_count` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 12 | `last_error` | `character varying(2000)` | 2000 | — | — | YES | — | NO | NO | — | — |
| 13 | `next_retry_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 14 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 15 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 16 | `registration_channel` | `character varying(40)` | 40 | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_registration_processes` | `registration_binding_id` | `1:registration_binding_id` | NO | `PRIMARY KEY (registration_binding_id)` |

##### 6.4 Check Constraints

| Constraint Name | Definition | Validated |
|---|---|---|
| `ck_registration_processes_valid_account_type` | `CHECK (account_type::text = ANY (ARRAY['Customer'::character varying::text, 'IndividualMerchant'::character varying::text, 'CompanyMerchant'::character varying::text, 'Driver'::character varying::text, 'TransportOffice'::character varying::text, 'TransportCompany'::character varying::text]))` | `YES` |

#### الجدول: `user_management.transport_company_foundation_drafts`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `transport_company_foundation_drafts` |
| Full Name | `user_management.transport_company_foundation_drafts` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `48 kB` (`49152` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `transport_company_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `cycle_number` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 4 | `edit_version` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 5 | `draft_status` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 6 | `company_name_ar` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 7 | `company_name_en` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 8 | `legal_form_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `commercial_registration_number` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 10 | `commercial_registration_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 11 | `tax_number` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 12 | `commercial_registration_document_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 13 | `rejection_reason` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 14 | `action_required_notes` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 15 | `submitted_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 16 | `reviewed_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 17 | `reviewed_by_admin_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 18 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 19 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_transport_company_foundation_drafts` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_transport_company_foundation_drafts_company_legal_form_cata~` | `user_management` | `transport_company_foundation_drafts` | `legal_form_id` | `user_management` | `company_legal_form_catalog` | `id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |
| `FK_transport_company_foundation_drafts_transport_company_profi~` | `user_management` | `transport_company_foundation_drafts` | `transport_company_profile_id` | `user_management` | `transport_company_profiles` | `user_profile_id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |
| `FK_transport_company_foundation_drafts_verification_documents_~` | `user_management` | `transport_company_foundation_drafts` | `commercial_registration_document_id` | `user_management` | `verification_documents` | `id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `uq_single_open_company_foundation_draft` | `CREATE UNIQUE INDEX uq_single_open_company_foundation_draft ON user_management.transport_company_foundation_drafts USING btree (transport_company_profile_id) WHERE (draft_status = ANY (ARRAY[1, 2, 3]))` | `UNIQUE INDEX` |

##### 6.4 Check Constraints

| Constraint Name | Definition | Validated |
|---|---|---|
| `chk_company_foundation_draft_validity_consistency` | `CHECK ((draft_status = ANY (ARRAY[1, 3])) OR (draft_status = ANY (ARRAY[2, 4, 5])) AND company_name_ar IS NOT NULL AND btrim(company_name_ar::text) <> ''::text AND legal_form_id IS NOT NULL AND commercial_registration_number IS NOT NULL AND btrim(commercial_registration_number::text) <> ''::text AND commercial_registration_expiry_date IS NOT NULL AND tax_number IS NOT NULL AND btrim(tax_number::text) <> ''::text AND commercial_registration_document_id IS NOT NULL)` | `YES` |

#### الجدول: `user_management.transport_company_license_draft_documents`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `transport_company_license_draft_documents` |
| Full Name | `user_management.transport_company_license_draft_documents` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `40 kB` (`40960` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `license_draft_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `document_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `document_role` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 5 | `superseded_document_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 6 | `replacement_reason` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 7 | `is_current_certificate` | `boolean` | — | — | — | NO | `true` | NO | NO | — | — |
| 8 | `uploaded_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_transport_company_license_draft_documents` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_transport_company_license_draft_documents_transport_company~` | `user_management` | `transport_company_license_draft_documents` | `license_draft_id` | `user_management` | `transport_company_license_drafts` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |
| `FK_transport_company_license_draft_documents_verification_docu~` | `user_management` | `transport_company_license_draft_documents` | `document_id` | `user_management` | `verification_documents` | `id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |
| `FK_transport_company_license_draft_documents_verification_doc~1` | `user_management` | `transport_company_license_draft_documents` | `superseded_document_id` | `user_management` | `verification_documents` | `id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `uq_single_current_primary_certificate_per_draft` | `CREATE UNIQUE INDEX uq_single_current_primary_certificate_per_draft ON user_management.transport_company_license_draft_documents USING btree (license_draft_id) WHERE ((document_role = 1) AND (is_current_certificate = true))` | `UNIQUE INDEX` |

#### الجدول: `user_management.transport_company_license_drafts`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `transport_company_license_drafts` |
| Full Name | `user_management.transport_company_license_drafts` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `40 kB` (`40960` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `transport_company_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `activity_kind` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 4 | `cycle_number` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 5 | `edit_version` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 6 | `draft_status` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 7 | `effective_from` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 8 | `effective_to` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `is_indefinite` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 10 | `official_document_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 11 | `transport_license_number` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 12 | `geographic_scope_type` | `integer` | — | 32 | 0 | YES | — | NO | NO | — | — |
| 13 | `authorized_governorates` | `text[]` | — | — | — | YES | — | NO | NO | — | — |
| 14 | `transport_license_document_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 15 | `rejection_reason` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 16 | `action_required_notes` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 17 | `submitted_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 18 | `reviewed_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 19 | `reviewed_by_admin_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 20 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 21 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_transport_company_license_drafts` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_transport_company_license_drafts_transport_company_profiles~` | `user_management` | `transport_company_license_drafts` | `transport_company_profile_id` | `user_management` | `transport_company_profiles` | `user_profile_id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |
| `FK_transport_company_license_drafts_verification_documents_tra~` | `user_management` | `transport_company_license_drafts` | `transport_license_document_id` | `user_management` | `verification_documents` | `id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `uq_single_open_company_license_draft` | `CREATE UNIQUE INDEX uq_single_open_company_license_draft ON user_management.transport_company_license_drafts USING btree (transport_company_profile_id, activity_kind) WHERE (draft_status = ANY (ARRAY[1, 2, 3]))` | `UNIQUE INDEX` |

##### 6.4 Check Constraints

| Constraint Name | Definition | Validated |
|---|---|---|
| `chk_company_license_draft_validity_consistency` | `CHECK ((draft_status = ANY (ARRAY[1, 3])) OR (draft_status = ANY (ARRAY[2, 4, 5])) AND transport_license_number IS NOT NULL AND btrim(transport_license_number::text) <> ''::text AND effective_from IS NOT NULL AND transport_license_document_id IS NOT NULL AND (is_indefinite = false AND effective_to IS NOT NULL AND official_document_expiry_date IS NOT NULL AND effective_from <= effective_to AND effective_to <= official_document_expiry_date OR is_indefinite = true AND effective_to IS NULL AND official_document_expiry_date IS NULL))` | `YES` |

#### الجدول: `user_management.transport_company_license_version_documents`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `transport_company_license_version_documents` |
| Full Name | `user_management.transport_company_license_version_documents` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `license_version_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `document_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `document_role` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 5 | `frozen_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_transport_company_license_version_documents` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_transport_company_license_version_documents_transport_compa~` | `user_management` | `transport_company_license_version_documents` | `license_version_id` | `user_management` | `transport_company_license_versions` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |
| `FK_transport_company_license_version_documents_verification_do~` | `user_management` | `transport_company_license_version_documents` | `document_id` | `user_management` | `verification_documents` | `id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `uq_company_license_version_document` | `CREATE UNIQUE INDEX uq_company_license_version_document ON user_management.transport_company_license_version_documents USING btree (license_version_id, document_id)` | `UNIQUE INDEX` |

#### الجدول: `user_management.transport_company_license_versions`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `transport_company_license_versions` |
| Full Name | `user_management.transport_company_license_versions` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `64 kB` (`65536` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `transport_company_license_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `transport_company_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `activity_kind` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 5 | `is_current` | `boolean` | — | — | — | NO | `true` | NO | NO | — | — |
| 6 | `version_number` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 7 | `effective_from` | `date` | — | — | — | NO | — | NO | NO | — | — |
| 8 | `effective_to` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `is_indefinite` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 10 | `official_document_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 11 | `transport_license_number` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 12 | `geographic_scope_type` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 13 | `authorized_governorates` | `text[]` | — | — | — | NO | — | NO | NO | — | — |
| 14 | `approved_license_document_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 15 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 16 | `is_legacy_record` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 17 | `source_draft_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 18 | `source_verification_request_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_transport_company_license_versions` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_transport_company_license_versions_transport_company_licens~` | `user_management` | `transport_company_license_versions` | `transport_company_license_id` | `user_management` | `transport_company_licenses` | `id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |
| `FK_transport_company_license_versions_transport_company_profil~` | `user_management` | `transport_company_license_versions` | `transport_company_profile_id` | `user_management` | `transport_company_profiles` | `user_profile_id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |
| `FK_transport_company_license_versions_verification_documents_a~` | `user_management` | `transport_company_license_versions` | `approved_license_document_id` | `user_management` | `verification_documents` | `id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_company_license_versions_license_version` | `CREATE UNIQUE INDEX ix_company_license_versions_license_version ON user_management.transport_company_license_versions USING btree (transport_company_license_id, version_number)` | `UNIQUE INDEX` |
| `uq_company_license_version_source_draft` | `CREATE UNIQUE INDEX uq_company_license_version_source_draft ON user_management.transport_company_license_versions USING btree (source_draft_id) WHERE (source_draft_id IS NOT NULL)` | `UNIQUE INDEX` |
| `uq_company_license_version_source_request` | `CREATE UNIQUE INDEX uq_company_license_version_source_request ON user_management.transport_company_license_versions USING btree (source_verification_request_id) WHERE (source_verification_request_id IS NOT NULL)` | `UNIQUE INDEX` |

##### 6.4 Check Constraints

| Constraint Name | Definition | Validated |
|---|---|---|
| `chk_company_license_version_legacy_guard` | `CHECK (is_legacy_record = false OR is_indefinite = false AND official_document_expiry_date IS NULL)` | `YES` |
| `chk_company_license_version_validity_consistency` | `CHECK (effective_from IS NOT NULL AND (is_indefinite = false AND effective_to IS NOT NULL AND effective_to >= effective_from AND (is_legacy_record = true OR official_document_expiry_date IS NOT NULL AND effective_to <= official_document_expiry_date) OR is_indefinite = true AND is_legacy_record = false AND effective_to IS NULL AND official_document_expiry_date IS NULL))` | `YES` |

##### 6.5 Exclusion Constraints

- **`uq_no_overlapping_company_activity_effective_versions`:** `EXCLUDE USING gist (transport_company_profile_id WITH =, activity_kind WITH =, daterange(effective_from, COALESCE(effective_to, 'infinity'::date), '[]'::text) WITH &&) WHERE (is_current = true)` (Validated: `YES`)

#### الجدول: `user_management.transport_company_licenses`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `transport_company_licenses` |
| Full Name | `user_management.transport_company_licenses` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `48 kB` (`49152` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `transport_company_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `activity_kind` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 4 | `authorization_status` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 5 | `is_current` | `boolean` | — | — | — | NO | `true` | NO | NO | — | — |
| 6 | `active_effective_version_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 7 | `latest_approved_version_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 8 | `suspended_reason` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `revoked_reason` | `text` | — | — | — | YES | — | NO | NO | — | — |
| 10 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 11 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_transport_company_licenses` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_transport_company_licenses_transport_company_license_versio~` | `user_management` | `transport_company_licenses` | `active_effective_version_id` | `user_management` | `transport_company_license_versions` | `id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |
| `FK_transport_company_licenses_transport_company_license_versi~1` | `user_management` | `transport_company_licenses` | `latest_approved_version_id` | `user_management` | `transport_company_license_versions` | `id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |
| `FK_transport_company_licenses_transport_company_profiles_trans~` | `user_management` | `transport_company_licenses` | `transport_company_profile_id` | `user_management` | `transport_company_profiles` | `user_profile_id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `uq_single_current_activity_license` | `CREATE UNIQUE INDEX uq_single_current_activity_license ON user_management.transport_company_licenses USING btree (transport_company_profile_id, activity_kind) WHERE (is_current = true)` | `UNIQUE INDEX` |

#### الجدول: `user_management.transport_company_profiles`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `transport_company_profiles` |
| Full Name | `user_management.transport_company_profiles` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `32 kB` (`32768` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `commercial_registration_number` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 3 | `tax_number` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 4 | `fleet_operator_license_number` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 5 | `fleet_operator_license_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 6 | `authorized_manager_name` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 7 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 8 | `account_verification_status` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 9 | `company_name_ar` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 10 | `company_name_en` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 11 | `foundation_document_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 12 | `is_foundation_approved` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 13 | `legal_form_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 14 | `selected_activity_kinds` | `integer[]` | — | — | — | NO | `ARRAY[]::integer[]` | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_transport_company_profiles` | `user_profile_id` | `1:user_profile_id` | NO | `PRIMARY KEY (user_profile_id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_transport_company_profiles_company_legal_form_catalog_legal~` | `user_management` | `transport_company_profiles` | `legal_form_id` | `user_management` | `company_legal_form_catalog` | `id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |
| `FK_transport_company_profiles_user_profiles_user_profile_id` | `user_management` | `transport_company_profiles` | `user_profile_id` | `user_management` | `user_profiles` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |
| `FK_transport_company_profiles_verification_documents_foundatio~` | `user_management` | `transport_company_profiles` | `foundation_document_id` | `user_management` | `verification_documents` | `id` | `RESTRICT` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `user_management.transport_license_authority_audit_logs`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `transport_license_authority_audit_logs` |
| Full Name | `user_management.transport_license_authority_audit_logs` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `issuing_authority_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `action_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 4 | `admin_user_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 5 | `legal_reason` | `character varying(500)` | 500 | — | — | NO | — | NO | NO | — | — |
| 6 | `before_state_json` | `jsonb` | — | — | — | YES | — | NO | NO | — | — |
| 7 | `after_state_json` | `jsonb` | — | — | — | NO | — | NO | NO | — | — |
| 8 | `occurred_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_transport_license_authority_audit_logs` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_transport_license_authority_audit_logs_transport_license_is~` | `user_management` | `transport_license_authority_audit_logs` | `issuing_authority_id` | `user_management` | `transport_license_issuing_authority_catalog` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `user_management.transport_license_issuing_authority_catalog`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `transport_license_issuing_authority_catalog` |
| Full Name | `user_management.transport_license_issuing_authority_catalog` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `code` | `character varying(60)` | 60 | — | — | NO | — | NO | NO | — | — |
| 3 | `authority_name_ar` | `character varying(200)` | 200 | — | — | NO | — | NO | NO | — | — |
| 4 | `authority_name_en` | `character varying(200)` | 200 | — | — | NO | — | NO | NO | — | — |
| 5 | `authority_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 6 | `branch_name` | `character varying(150)` | 150 | — | — | YES | — | NO | NO | — | — |
| 7 | `governorate_code` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 8 | `geographic_scope` | `character varying(30)` | 30 | — | — | NO | — | NO | NO | — | — |
| 9 | `allowed_governorates_json` | `jsonb` | — | — | — | NO | — | NO | NO | — | — |
| 10 | `allowed_activity_kinds_json` | `jsonb` | — | — | — | NO | — | NO | NO | — | — |
| 11 | `legal_basis_reference` | `character varying(500)` | 500 | — | — | NO | — | NO | NO | — | — |
| 12 | `status` | `character varying(30)` | 30 | — | — | NO | — | NO | NO | — | — |
| 13 | `requires_extra_verification` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 14 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 15 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_transport_license_issuing_authority_catalog` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_transport_license_authorities_code` | `CREATE UNIQUE INDEX ix_transport_license_authorities_code ON user_management.transport_license_issuing_authority_catalog USING btree (code)` | `UNIQUE INDEX` |

#### الجدول: `user_management.transport_office_activity_authorizations`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `transport_office_activity_authorizations` |
| Full Name | `user_management.transport_office_activity_authorizations` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `transport_office_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `activity_kind` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 4 | `authorization_status` | `character varying(30)` | 30 | — | — | NO | `'NotApproved'::character varying` | NO | NO | — | — |
| 5 | `current_approved_version_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 6 | `current_version_number` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |
| 7 | `approved_license_document_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 8 | `license_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `last_reviewed_foundation_snapshot_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 10 | `last_reviewed_foundation_version` | `integer` | — | 32 | 0 | YES | — | NO | NO | — | — |
| 11 | `foundation_change_review_recommended` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 12 | `governance_reason` | `character varying(1000)` | 1000 | — | — | YES | — | NO | NO | — | — |
| 13 | `governance_admin_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 14 | `governance_updated_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 15 | `concurrency_version` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 16 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 17 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_transport_office_activity_authorizations` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_transport_office_activity_authorizations_transport_office_p~` | `user_management` | `transport_office_activity_authorizations` | `transport_office_profile_id` | `user_management` | `transport_office_profiles` | `user_profile_id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_transport_office_activity_auth_profile_activity` | `CREATE UNIQUE INDEX ix_transport_office_activity_auth_profile_activity ON user_management.transport_office_activity_authorizations USING btree (transport_office_profile_id, activity_kind)` | `UNIQUE INDEX` |

#### الجدول: `user_management.transport_office_activity_license_versions`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `transport_office_activity_license_versions` |
| Full Name | `user_management.transport_office_activity_license_versions` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `activity_authorization_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `version_number` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 4 | `license_snapshot_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 5 | `verification_request_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 6 | `approved_license_document_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 7 | `transport_license_number` | `character varying(80)` | 80 | — | — | NO | — | NO | NO | — | — |
| 8 | `issuing_authority_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `custom_issuing_authority_name` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 10 | `license_governorate_code` | `character varying(60)` | 60 | — | — | NO | — | NO | NO | — | — |
| 11 | `license_branch_name` | `character varying(150)` | 150 | — | — | YES | — | NO | NO | — | — |
| 12 | `licensed_entity_name` | `character varying(250)` | 250 | — | — | NO | — | NO | NO | — | — |
| 13 | `licensed_activity_text` | `character varying(300)` | 300 | — | — | NO | — | NO | NO | — | — |
| 14 | `transport_category` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 15 | `license_issue_date` | `date` | — | — | — | NO | — | NO | NO | — | — |
| 16 | `license_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 17 | `submitted_against_foundation_snapshot_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 18 | `submitted_against_foundation_version` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 19 | `last_reviewed_foundation_snapshot_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 20 | `last_reviewed_foundation_version` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 21 | `approved_by_admin_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 22 | `approved_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_transport_office_activity_license_versions` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_transport_office_activity_license_versions_transport_office~` | `user_management` | `transport_office_activity_license_versions` | `activity_authorization_id` | `user_management` | `transport_office_activity_authorizations` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_transport_office_license_versions_auth_version` | `CREATE UNIQUE INDEX ix_transport_office_license_versions_auth_version ON user_management.transport_office_activity_license_versions USING btree (activity_authorization_id, version_number)` | `UNIQUE INDEX` |

#### الجدول: `user_management.transport_office_license_drafts`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `transport_office_license_drafts` |
| Full Name | `user_management.transport_office_license_drafts` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `24 kB` (`24576` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `activity_kind` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 4 | `draft_status` | `character varying(50)` | 50 | — | — | NO | `'Draft'::character varying` | NO | NO | — | — |
| 5 | `edit_version` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 6 | `submission_cycle_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 7 | `license_payload` | `jsonb` | — | — | — | YES | — | NO | NO | — | — |
| 8 | `last_activity_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 10 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_transport_office_license_drafts` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_transport_office_license_drafts_user_profiles_user_profile_~` | `user_management` | `transport_office_license_drafts` | `user_profile_id` | `user_management` | `user_profiles` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_transport_office_license_drafts_profile_activity` | `CREATE UNIQUE INDEX ix_transport_office_license_drafts_profile_activity ON user_management.transport_office_license_drafts USING btree (user_profile_id, activity_kind)` | `UNIQUE INDEX` |

#### الجدول: `user_management.transport_office_profiles`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `transport_office_profiles` |
| Full Name | `user_management.transport_office_profiles` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `32 kB` (`32768` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `commercial_registration_number` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 3 | `broker_license_number` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 4 | `broker_license_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 5 | `office_manager_name` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 6 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 7 | `approved_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 8 | `approved_authorization_document_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `approved_chamber_card_document_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 10 | `approved_commercial_registry_document_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 11 | `approved_formation_document_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 12 | `approved_foundation_snapshot_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 13 | `authorization_document_number` | `character varying(80)` | 80 | — | — | YES | — | NO | NO | — | — |
| 14 | `authorization_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 15 | `authorization_issue_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 16 | `authorization_issuing_authority` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 17 | `chamber_card_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 18 | `chamber_issuing_authority` | `character varying(150)` | 150 | — | — | YES | — | NO | NO | — | — |
| 19 | `chamber_membership_number` | `character varying(80)` | 80 | — | — | YES | — | NO | NO | — | — |
| 20 | `commercial_issuing_office` | `character varying(150)` | 150 | — | — | YES | — | NO | NO | — | — |
| 21 | `commercial_registration_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 22 | `commercial_renewal_or_expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 23 | `entity_legal_nature` | `character varying(40)` | 40 | — | — | YES | — | NO | NO | — | — |
| 24 | `formation_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 25 | `formation_document_number` | `character varying(80)` | 80 | — | — | YES | — | NO | NO | — | — |
| 26 | `foundation_verified_version` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |
| 27 | `is_foundation_approved` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 28 | `legal_entity_name` | `character varying(250)` | 250 | — | — | YES | — | NO | NO | — | — |
| 29 | `legal_form_code` | `character varying(60)` | 60 | — | — | YES | — | NO | NO | — | — |
| 30 | `other_legal_form_name` | `character varying(200)` | 200 | — | — | YES | — | NO | NO | — | — |
| 31 | `registered_commercial_activities_text` | `character varying(500)` | 500 | — | — | YES | — | NO | NO | — | — |
| 32 | `representation_basis` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 33 | `representative_capacity` | `character varying(150)` | 150 | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_transport_office_profiles` | `user_profile_id` | `1:user_profile_id` | NO | `PRIMARY KEY (user_profile_id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_transport_office_profiles_user_profiles_user_profile_id` | `user_management` | `transport_office_profiles` | `user_profile_id` | `user_management` | `user_profiles` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `user_management.user_profile_drafts`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `user_profile_drafts` |
| Full Name | `user_management.user_profile_drafts` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `17` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `80 kB` (`81920` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `full_name` | `character varying(200)` | 200 | — | — | NO | — | NO | NO | — | — |
| 4 | `draft_status` | `character varying(50)` | 50 | — | — | NO | `'Draft'::character varying` | NO | NO | — | — |
| 5 | `common_identity_payload` | `jsonb` | — | — | — | YES | — | NO | NO | — | — |
| 6 | `specialized_payload` | `jsonb` | — | — | — | YES | — | NO | NO | — | — |
| 7 | `edit_version` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 8 | `last_activity_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 9 | `frozen_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 10 | `resumed_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 11 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 12 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 13 | `commercial_draft_status` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 14 | `commercial_edit_version` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 15 | `commercial_last_activity_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 16 | `commercial_payload` | `jsonb` | — | — | — | YES | — | NO | NO | — | — |
| 17 | `commercial_updated_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 18 | `office_foundation_draft_status` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |
| 19 | `office_foundation_edit_version` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 20 | `office_foundation_last_activity_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 21 | `office_foundation_payload` | `jsonb` | — | — | — | YES | — | NO | NO | — | — |
| 22 | `office_foundation_submission_cycle_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 23 | `office_foundation_updated_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_user_profile_drafts` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_user_profile_drafts_user_profiles_user_profile_id` | `user_management` | `user_profile_drafts` | `user_profile_id` | `user_management` | `user_profiles` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_user_profile_drafts_user_profile_id` | `CREATE UNIQUE INDEX ix_user_profile_drafts_user_profile_id ON user_management.user_profile_drafts USING btree (user_profile_id)` | `UNIQUE INDEX` |

#### الجدول: `user_management.user_profiles`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `user_profiles` |
| Full Name | `user_management.user_profiles` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `6` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `48 kB` (`49152` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `user_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `full_name` | `character varying(200)` | 200 | — | — | NO | — | NO | NO | — | — |
| 4 | `account_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 5 | `profile_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 6 | `verification_status` | `character varying(50)` | 50 | — | — | NO | `'Unverified'::character varying` | NO | NO | — | — |
| 7 | `verified_version` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |
| 8 | `approved_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 10 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 11 | `approved_identity_snapshot_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 12 | `is_identity_approved` | `boolean` | — | — | — | NO | `false` | NO | NO | — | — |
| 13 | `official_identity_payload` | `jsonb` | — | — | — | YES | — | NO | NO | — | — |
| 14 | `official_identity_version` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_user_profiles` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_user_profiles_user_id` | `CREATE UNIQUE INDEX ix_user_profiles_user_id ON user_management.user_profiles USING btree (user_id)` | `UNIQUE INDEX` |

##### 6.4 Check Constraints

| Constraint Name | Definition | Validated |
|---|---|---|
| `ck_user_profiles_profile_type_matches_account` | `CHECK (profile_type::text = account_type::text)` | `YES` |
| `ck_user_profiles_valid_account_type` | `CHECK (account_type::text = ANY (ARRAY['Customer'::character varying::text, 'IndividualMerchant'::character varying::text, 'CompanyMerchant'::character varying::text, 'Driver'::character varying::text, 'TransportOffice'::character varying::text, 'TransportCompany'::character varying::text]))` | `YES` |

#### الجدول: `user_management.verification_documents`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `verification_documents` |
| Full Name | `user_management.verification_documents` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `0` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `32 kB` (`32768` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `owner_user_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `storage_path` | `character varying(500)` | 500 | — | — | NO | — | NO | NO | — | — |
| 4 | `original_file_name` | `character varying(255)` | 255 | — | — | NO | — | NO | NO | — | — |
| 5 | `content_type` | `character varying(100)` | 100 | — | — | NO | — | NO | NO | — | — |
| 6 | `file_size_bytes` | `bigint` | — | 64 | 0 | NO | — | NO | NO | — | — |
| 7 | `sha256_checksum` | `character varying(64)` | 64 | — | — | NO | — | NO | NO | — | — |
| 8 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_verification_documents` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

#### الجدول: `user_management.verification_requests`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `verification_requests` |
| Full Name | `user_management.verification_requests` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `5` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `112 kB` (`114688` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `snapshot_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `submission_number` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 5 | `request_status` | `character varying(50)` | 50 | — | — | NO | `'Pending'::character varying` | NO | NO | — | — |
| 6 | `reviewer_admin_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 7 | `submitted_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 8 | `claimed_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 9 | `decided_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 10 | `rejection_reason_summary` | `character varying(1000)` | 1000 | — | — | YES | — | NO | NO | — | — |
| 11 | `created_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 12 | `updated_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 13 | `concurrency_version` | `integer` | — | 32 | 0 | NO | `1` | NO | NO | — | — |
| 14 | `ingestion_attempt_count` | `integer` | — | 32 | 0 | NO | `0` | NO | NO | — | — |
| 15 | `ingestion_case_id` | `uuid` | — | — | — | YES | — | NO | NO | — | — |
| 16 | `ingestion_delivered_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 17 | `ingestion_lease_expires_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 18 | `ingestion_lease_owner` | `character varying(100)` | 100 | — | — | YES | — | NO | NO | — | — |
| 19 | `ingestion_status` | `character varying(50)` | 50 | — | — | NO | `'NotAttempted'::character varying` | NO | NO | — | — |
| 20 | `last_ingestion_attempt_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 21 | `last_ingestion_error` | `character varying(2000)` | 2000 | — | — | YES | — | NO | NO | — | — |
| 22 | `next_ingestion_retry_at_utc` | `timestamp with time zone` | — | — | — | YES | — | NO | NO | — | — |
| 23 | `draft_subject_type` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_verification_requests` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_verification_requests_user_profiles_user_profile_id` | `user_management` | `verification_requests` | `user_profile_id` | `user_management` | `user_profiles` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |
| `FK_verification_requests_verification_snapshots_snapshot_id` | `user_management` | `verification_requests` | `snapshot_id` | `user_management` | `verification_snapshots` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.3 Unique Constraints & Unique Indexes

| Constraint / Index Name | Columns / Definition | Type |
|---|---|---|
| `ix_verification_requests_snapshot_id` | `CREATE UNIQUE INDEX ix_verification_requests_snapshot_id ON user_management.verification_requests USING btree (snapshot_id)` | `UNIQUE INDEX` |

##### 6.4 Check Constraints

| Constraint Name | Definition | Validated |
|---|---|---|
| `ck_verification_requests_valid_draft_subject_type` | `CHECK (draft_subject_type IS NULL OR (draft_subject_type::text = ANY (ARRAY['PersonalIdentity'::character varying::text, 'DriverLicense'::character varying::text, 'VehicleIntegrated'::character varying::text, 'VehicleTractor'::character varying::text, 'VehicleTrailer'::character varying::text, 'IndividualMerchantCommercial'::character varying::text, 'CompanyMerchantCommercial'::character varying::text, 'TransportOfficeFoundation'::character varying::text, 'TransportOfficeCargoOfficeLicense'::character varying::text, 'TransportOfficeCargoAgencyLicense'::character varying::text, 'TransportCompanyFoundation'::character varying::text, 'TransportCompanyLicense'::character varying::text])))` | `YES` |

#### الجدول: `user_management.verification_snapshot_documents`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `verification_snapshot_documents` |
| Full Name | `user_management.verification_snapshot_documents` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `18` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `88 kB` (`90112` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `snapshot_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `document_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 4 | `document_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 5 | `storage_path` | `character varying(500)` | 500 | — | — | NO | — | NO | NO | — | — |
| 6 | `sha256_hash` | `character varying(64)` | 64 | — | — | NO | — | NO | NO | — | — |
| 7 | `expiry_date` | `date` | — | — | — | YES | — | NO | NO | — | — |
| 8 | `captured_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 9 | `file_name` | `character varying(255)` | 255 | — | — | NO | `''::character varying` | NO | NO | — | — |
| 10 | `file_size_bytes` | `bigint` | — | 64 | 0 | NO | `0` | NO | NO | — | — |
| 11 | `mime_type` | `character varying(100)` | 100 | — | — | NO | `'application/octet-stream'::character varying` | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_verification_snapshot_documents` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_verification_snapshot_documents_verification_snapshots_snap~` | `user_management` | `verification_snapshot_documents` | `snapshot_id` | `user_management` | `verification_snapshots` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

#### الجدول: `user_management.verification_snapshots`

##### 5.1 معلومات الجدول

| الخاصية | القيمة |
|---|---|
| Schema | `user_management` |
| Table Name | `verification_snapshots` |
| Full Name | `user_management.verification_snapshots` |
| Table Type | `BASE TABLE` |
| Description / Comment | — |
| Is Partitioned | `NO` |
| Parent Table | `—` |
| Estimated Rows | `5` *(تقديري من `pg_class.reltuples`)* |
| Total Size | `80 kB` (`81920` bytes) |
| Table Owner | `postgres` |

##### 5.2 جميع أعمدة الجدول (Columns)

| # | Column Name | Data Type | Length | Precision | Scale | Nullable | Default | Identity | Generated | Collation | Comment |
|---:|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 2 | `user_profile_id` | `uuid` | — | — | — | NO | — | NO | NO | — | — |
| 3 | `submission_number` | `integer` | — | 32 | 0 | NO | — | NO | NO | — | — |
| 4 | `account_type` | `character varying(50)` | 50 | — | — | NO | — | NO | NO | — | — |
| 5 | `snapshot_data_payload` | `jsonb` | — | — | — | NO | — | NO | NO | — | — |
| 6 | `snapshot_sha256` | `character varying(64)` | 64 | — | — | NO | — | NO | NO | — | — |
| 7 | `captured_at_utc` | `timestamp with time zone` | — | — | — | NO | — | NO | NO | — | — |
| 8 | `draft_subject_type` | `character varying(50)` | 50 | — | — | YES | — | NO | NO | — | — |

##### 6.1 Primary Keys

| Constraint Name | Column(s) | Column Order | Composite | Definition |
|---|---|---|---|---|
| `PK_verification_snapshots` | `id` | `1:id` | NO | `PRIMARY KEY (id)` |

##### 6.2 Foreign Keys

| Constraint Name | Source Schema | Source Table | Source Column(s) | Referenced Schema | Referenced Table | Referenced Column(s) | On Delete | On Update | Deferrable | Validated |
|---|---|---|---|---|---|---|---|---|---|---|
| `FK_verification_snapshots_user_profiles_user_profile_id` | `user_management` | `verification_snapshots` | `user_profile_id` | `user_management` | `user_profiles` | `id` | `CASCADE` | `NO ACTION` | `NO` | `YES` |

##### 6.4 Check Constraints

| Constraint Name | Definition | Validated |
|---|---|---|
| `ck_verification_snapshots_valid_draft_subject_type` | `CHECK (draft_subject_type IS NULL OR (draft_subject_type::text = ANY (ARRAY['PersonalIdentity'::character varying::text, 'DriverLicense'::character varying::text, 'VehicleIntegrated'::character varying::text, 'VehicleTractor'::character varying::text, 'VehicleTrailer'::character varying::text, 'IndividualMerchantCommercial'::character varying::text, 'CompanyMerchantCommercial'::character varying::text, 'TransportOfficeFoundation'::character varying::text, 'TransportOfficeCargoOfficeLicense'::character varying::text, 'TransportOfficeCargoAgencyLicense'::character varying::text, 'TransportCompanyFoundation'::character varying::text, 'TransportCompanyLicense'::character varying::text])))` | `YES` |

## 3. الجزء الرابع: جميع الفهارس (Indexes)

| Schema | Table | Index Name | Unique | Primary | Method | Key Atts / Total Atts | Predicate | Valid | Definition |
|---|---|---|---|---|---|---|---|---|---|
| `administration` | `__EFMigrationsHistory` | `PK___EFMigrationsHistory` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK___EFMigrationsHistory" ON administration."__EFMigrationsHistory" USING btree ("MigrationId")` |
| `administration` | `admin_audit_logs` | `PK_admin_audit_logs` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_admin_audit_logs" ON administration.admin_audit_logs USING btree (id)` |
| `administration` | `admin_audit_logs` | `ix_admin_audit_logs_action` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_admin_audit_logs_action ON administration.admin_audit_logs USING btree (action)` |
| `administration` | `admin_audit_logs` | `ix_admin_audit_logs_performed_by_user_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_admin_audit_logs_performed_by_user_id ON administration.admin_audit_logs USING btree (performed_by_user_id)` |
| `administration` | `admin_audit_logs` | `ix_admin_audit_logs_timestamp_utc` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_admin_audit_logs_timestamp_utc ON administration.admin_audit_logs USING btree (timestamp_utc)` |
| `administration` | `admin_override_operations` | `PK_admin_override_operations` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_admin_override_operations" ON administration.admin_override_operations USING btree (id)` |
| `administration` | `admin_override_operations` | `ix_admin_override_operations_case_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_admin_override_operations_case_id ON administration.admin_override_operations USING btree (case_id)` |
| `administration` | `admin_override_operations` | `ix_admin_override_operations_super_admin_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_admin_override_operations_super_admin_id ON administration.admin_override_operations USING btree (super_admin_id)` |
| `administration` | `document_audit_records` | `PK_document_audit_records` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_document_audit_records" ON administration.document_audit_records USING btree (id)` |
| `administration` | `document_audit_records` | `ix_document_audit_records_case_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_document_audit_records_case_id ON administration.document_audit_records USING btree (case_id)` |
| `administration` | `document_audit_records` | `ix_document_audit_records_case_id_document_id` | YES | NO | `btree` | `2 / 2` | `—` | `YES` | `CREATE UNIQUE INDEX ix_document_audit_records_case_id_document_id ON administration.document_audit_records USING btree (case_id, document_id)` |
| `administration` | `document_audit_records` | `ix_document_audit_records_document_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_document_audit_records_document_id ON administration.document_audit_records USING btree (document_id)` |
| `administration` | `document_audit_records` | `ix_document_audit_records_reviewer_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_document_audit_records_reviewer_id ON administration.document_audit_records USING btree (reviewer_id)` |
| `administration` | `rejection_reason_items` | `PK_rejection_reason_items` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_rejection_reason_items" ON administration.rejection_reason_items USING btree (id)` |
| `administration` | `rejection_reason_items` | `ix_rejection_reason_items_decision_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_rejection_reason_items_decision_id ON administration.rejection_reason_items USING btree (decision_id)` |
| `administration` | `system_settings` | `PK_system_settings` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_system_settings" ON administration.system_settings USING btree (key)` |
| `administration` | `vehicle_combination_compatibility_reviews` | `PK_vehicle_combination_compatibility_reviews` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_vehicle_combination_compatibility_reviews" ON administration.vehicle_combination_compatibility_reviews USING btree (id)` |
| `administration` | `vehicle_combination_compatibility_reviews` | `ix_vc_compat_reviews_combination_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_vc_compat_reviews_combination_id ON administration.vehicle_combination_compatibility_reviews USING btree (vehicle_combination_id)` |
| `administration` | `verification_cases` | `PK_verification_cases` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_verification_cases" ON administration.verification_cases USING btree (id)` |
| `administration` | `verification_cases` | `ix_verification_cases_account_type` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_cases_account_type ON administration.verification_cases USING btree (account_type)` |
| `administration` | `verification_cases` | `ix_verification_cases_draft_subject_type` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_cases_draft_subject_type ON administration.verification_cases USING btree (draft_subject_type)` |
| `administration` | `verification_cases` | `ix_verification_cases_snapshot_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_cases_snapshot_id ON administration.verification_cases USING btree (snapshot_id)` |
| `administration` | `verification_cases` | `ix_verification_cases_status` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_cases_status ON administration.verification_cases USING btree (status)` |
| `administration` | `verification_cases` | `ix_verification_cases_user_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_cases_user_id ON administration.verification_cases USING btree (user_id)` |
| `administration` | `verification_cases` | `ix_verification_cases_user_profile_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_cases_user_profile_id ON administration.verification_cases USING btree (user_profile_id)` |
| `administration` | `verification_cases` | `ix_verification_cases_vehicle_combination_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_cases_vehicle_combination_id ON administration.verification_cases USING btree (vehicle_combination_id)` |
| `administration` | `verification_cases` | `ix_verification_cases_verification_request_id` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX ix_verification_cases_verification_request_id ON administration.verification_cases USING btree (verification_request_id)` |
| `administration` | `verification_claims` | `PK_verification_claims` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_verification_claims" ON administration.verification_claims USING btree (id)` |
| `administration` | `verification_claims` | `ix_verification_claims_case_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_claims_case_id ON administration.verification_claims USING btree (case_id)` |
| `administration` | `verification_claims` | `ix_verification_claims_expires_at_utc` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_claims_expires_at_utc ON administration.verification_claims USING btree (expires_at_utc)` |
| `administration` | `verification_claims` | `ix_verification_claims_reviewer_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_claims_reviewer_id ON administration.verification_claims USING btree (reviewer_id)` |
| `administration` | `verification_claims` | `ix_verification_claims_status` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_claims_status ON administration.verification_claims USING btree (status)` |
| `administration` | `verification_decisions` | `PK_verification_decisions` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_verification_decisions" ON administration.verification_decisions USING btree (id)` |
| `administration` | `verification_decisions` | `ix_verification_decisions_case_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_decisions_case_id ON administration.verification_decisions USING btree (case_id)` |
| `administration` | `verification_decisions` | `ix_verification_decisions_next_retry_at_utc` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_decisions_next_retry_at_utc ON administration.verification_decisions USING btree (next_retry_at_utc)` |
| `administration` | `verification_decisions` | `ix_verification_decisions_processing_status` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_decisions_processing_status ON administration.verification_decisions USING btree (processing_status)` |
| `administration` | `verification_decisions` | `ix_verification_decisions_retry_queue` | NO | NO | `btree` | `4 / 4` | `—` | `YES` | `CREATE INDEX ix_verification_decisions_retry_queue ON administration.verification_decisions USING btree (processing_status, is_exhausted, next_retry_at_utc, lease_expires_at_utc)` |
| `administration` | `verification_decisions` | `ix_verification_decisions_reviewer_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_decisions_reviewer_id ON administration.verification_decisions USING btree (reviewer_id)` |
| `administration` | `verification_decisions` | `uq_verification_decisions_active_case` | YES | NO | `btree` | `1 / 1` | `((processing_status)::text = ANY (ARRAY[('PendingPromotion'::character varying)::text, ('PromotionFailed'::character varying)::text, ('PendingDraftReopen'::character varying)::text, ('DraftReopenFailed'::character varying)::text, ('RetryingUnderAdminOverride'::character varying)::text]))` | `YES` | `CREATE UNIQUE INDEX uq_verification_decisions_active_case ON administration.verification_decisions USING btree (case_id) WHERE ((processing_status)::text = ANY (ARRAY[('PendingPromotion'::character varying)::text, ('PromotionFailed'::character varying)::text, ('PendingDraftReopen'::character varying)::text, ('DraftReopenFailed'::character varying)::text, ('RetryingUnderAdminOverride'::character varying)::text]))` |
| `identity` | `AspNetRoleClaims` | `IX_AspNetRoleClaims_RoleId` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_AspNetRoleClaims_RoleId" ON identity."AspNetRoleClaims" USING btree ("RoleId")` |
| `identity` | `AspNetRoleClaims` | `PK_AspNetRoleClaims` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_AspNetRoleClaims" ON identity."AspNetRoleClaims" USING btree ("Id")` |
| `identity` | `AspNetRoles` | `PK_AspNetRoles` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_AspNetRoles" ON identity."AspNetRoles" USING btree ("Id")` |
| `identity` | `AspNetRoles` | `RoleNameIndex` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "RoleNameIndex" ON identity."AspNetRoles" USING btree ("NormalizedName")` |
| `identity` | `AspNetUserClaims` | `IX_AspNetUserClaims_UserId` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_AspNetUserClaims_UserId" ON identity."AspNetUserClaims" USING btree ("UserId")` |
| `identity` | `AspNetUserClaims` | `PK_AspNetUserClaims` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_AspNetUserClaims" ON identity."AspNetUserClaims" USING btree ("Id")` |
| `identity` | `AspNetUserLogins` | `IX_AspNetUserLogins_UserId` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_AspNetUserLogins_UserId" ON identity."AspNetUserLogins" USING btree ("UserId")` |
| `identity` | `AspNetUserLogins` | `PK_AspNetUserLogins` | YES | YES | `btree` | `2 / 2` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_AspNetUserLogins" ON identity."AspNetUserLogins" USING btree ("LoginProvider", "ProviderKey")` |
| `identity` | `AspNetUserRoles` | `IX_AspNetUserRoles_RoleId` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_AspNetUserRoles_RoleId" ON identity."AspNetUserRoles" USING btree ("RoleId")` |
| `identity` | `AspNetUserRoles` | `PK_AspNetUserRoles` | YES | YES | `btree` | `2 / 2` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_AspNetUserRoles" ON identity."AspNetUserRoles" USING btree ("UserId", "RoleId")` |
| `identity` | `AspNetUserTokens` | `PK_AspNetUserTokens` | YES | YES | `btree` | `3 / 3` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_AspNetUserTokens" ON identity."AspNetUserTokens" USING btree ("UserId", "LoginProvider", "Name")` |
| `identity` | `AspNetUsers` | `EmailIndex` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "EmailIndex" ON identity."AspNetUsers" USING btree ("NormalizedEmail")` |
| `identity` | `AspNetUsers` | `PK_AspNetUsers` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_AspNetUsers" ON identity."AspNetUsers" USING btree ("Id")` |
| `identity` | `AspNetUsers` | `UserNameIndex` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "UserNameIndex" ON identity."AspNetUsers" USING btree ("NormalizedUserName")` |
| `identity` | `AspNetUsers` | `ix_aspnetusers_account_status` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_aspnetusers_account_status ON identity."AspNetUsers" USING btree (account_status)` |
| `identity` | `__EFMigrationsHistory` | `PK___EFMigrationsHistory` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK___EFMigrationsHistory" ON identity."__EFMigrationsHistory" USING btree ("MigrationId")` |
| `identity` | `otp_challenges` | `PK_otp_challenges` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_otp_challenges" ON identity.otp_challenges USING btree (id)` |
| `identity` | `otp_challenges` | `ix_otp_challenges_phone_number_expires_at` | NO | NO | `btree` | `2 / 2` | `—` | `YES` | `CREATE INDEX ix_otp_challenges_phone_number_expires_at ON identity.otp_challenges USING btree (phone_number, expires_at_utc)` |
| `identity` | `otp_challenges` | `ix_otp_challenges_registration_binding_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_otp_challenges_registration_binding_id ON identity.otp_challenges USING btree (registration_binding_id)` |
| `identity` | `otp_send_logs` | `PK_otp_send_logs` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_otp_send_logs" ON identity.otp_send_logs USING btree (id)` |
| `identity` | `otp_send_logs` | `ix_otp_send_logs_phone_number_sent_at_utc` | NO | NO | `btree` | `2 / 2` | `—` | `YES` | `CREATE INDEX ix_otp_send_logs_phone_number_sent_at_utc ON identity.otp_send_logs USING btree (phone_number, sent_at_utc)` |
| `identity` | `password_recoveries` | `IX_password_recoveries_user_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_password_recoveries_user_id" ON identity.password_recoveries USING btree (user_id)` |
| `identity` | `password_recoveries` | `PK_password_recoveries` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_password_recoveries" ON identity.password_recoveries USING btree (id)` |
| `identity` | `password_recoveries` | `ix_password_recoveries_phone_expires` | NO | NO | `btree` | `2 / 2` | `—` | `YES` | `CREATE INDEX ix_password_recoveries_phone_expires ON identity.password_recoveries USING btree (phone_number, expires_at_utc)` |
| `identity` | `password_recoveries` | `ix_password_recoveries_recovery_token_hash` | YES | NO | `btree` | `1 / 1` | `(recovery_token_hash IS NOT NULL)` | `YES` | `CREATE UNIQUE INDEX ix_password_recoveries_recovery_token_hash ON identity.password_recoveries USING btree (recovery_token_hash) WHERE (recovery_token_hash IS NOT NULL)` |
| `identity` | `password_recovery_send_logs` | `PK_password_recovery_send_logs` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_password_recovery_send_logs" ON identity.password_recovery_send_logs USING btree (id)` |
| `identity` | `password_recovery_send_logs` | `ix_password_recovery_send_logs_phone_sent_at` | NO | NO | `btree` | `2 / 2` | `—` | `YES` | `CREATE INDEX ix_password_recovery_send_logs_phone_sent_at ON identity.password_recovery_send_logs USING btree (phone_number, sent_at_utc)` |
| `identity` | `phone_lockouts` | `PK_phone_lockouts` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_phone_lockouts" ON identity.phone_lockouts USING btree (phone_number)` |
| `identity` | `provisioning_requests` | `PK_provisioning_requests` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_provisioning_requests" ON identity.provisioning_requests USING btree (provisioning_request_id)` |
| `identity` | `provisioning_requests` | `ix_provisioning_requests_identity_user_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_provisioning_requests_identity_user_id ON identity.provisioning_requests USING btree (identity_user_id)` |
| `identity` | `provisioning_requests` | `ix_provisioning_requests_registration_binding_id` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX ix_provisioning_requests_registration_binding_id ON identity.provisioning_requests USING btree (registration_binding_id)` |
| `identity` | `refresh_tokens` | `PK_refresh_tokens` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_refresh_tokens" ON identity.refresh_tokens USING btree (id)` |
| `identity` | `refresh_tokens` | `ix_refresh_tokens_session_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_refresh_tokens_session_id ON identity.refresh_tokens USING btree (session_id)` |
| `identity` | `refresh_tokens` | `ix_refresh_tokens_token_family_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_refresh_tokens_token_family_id ON identity.refresh_tokens USING btree (token_family_id)` |
| `identity` | `refresh_tokens` | `ix_refresh_tokens_token_hash` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX ix_refresh_tokens_token_hash ON identity.refresh_tokens USING btree (token_hash)` |
| `identity` | `user_sessions` | `PK_user_sessions` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_user_sessions" ON identity.user_sessions USING btree (id)` |
| `identity` | `user_sessions` | `ix_user_sessions_user_id_active` | NO | NO | `btree` | `1 / 1` | `(is_active = true)` | `YES` | `CREATE INDEX ix_user_sessions_user_id_active ON identity.user_sessions USING btree (user_id) WHERE (is_active = true)` |
| `identity` | `verification_proofs` | `PK_verification_proofs` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_verification_proofs" ON identity.verification_proofs USING btree (id)` |
| `identity` | `verification_proofs` | `ix_verification_proofs_phone_number_e164` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_proofs_phone_number_e164 ON identity.verification_proofs USING btree (phone_number_e164)` |
| `identity` | `verification_proofs` | `ix_verification_proofs_registration_binding_id` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX ix_verification_proofs_registration_binding_id ON identity.verification_proofs USING btree (registration_binding_id)` |
| `transport_resources` | `__EFMigrationsHistory` | `PK___EFMigrationsHistory` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK___EFMigrationsHistory" ON transport_resources."__EFMigrationsHistory" USING btree ("MigrationId")` |
| `transport_resources` | `vehicle_combinations` | `PK_vehicle_combinations` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_vehicle_combinations" ON transport_resources.vehicle_combinations USING btree (id)` |
| `transport_resources` | `vehicle_combinations` | `ix_vehicle_combinations_owner_user_profile_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_vehicle_combinations_owner_user_profile_id ON transport_resources.vehicle_combinations USING btree (owner_user_profile_id)` |
| `transport_resources` | `vehicle_documents` | `PK_vehicle_documents` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_vehicle_documents" ON transport_resources.vehicle_documents USING btree (id)` |
| `transport_resources` | `vehicle_documents` | `ix_vehicle_documents_draft_id_type_active` | YES | NO | `btree` | `2 / 2` | `((document_status)::text <> 'Superseded'::text)` | `YES` | `CREATE UNIQUE INDEX ix_vehicle_documents_draft_id_type_active ON transport_resources.vehicle_documents USING btree (vehicle_draft_id, document_type) WHERE ((document_status)::text <> 'Superseded'::text)` |
| `transport_resources` | `vehicle_drafts` | `PK_vehicle_drafts` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_vehicle_drafts" ON transport_resources.vehicle_drafts USING btree (id)` |
| `transport_resources` | `vehicle_drafts` | `ix_vehicle_drafts_owner_user_profile_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_vehicle_drafts_owner_user_profile_id ON transport_resources.vehicle_drafts USING btree (owner_user_profile_id)` |
| `transport_resources` | `vehicle_snapshot_documents` | `IX_vehicle_snapshot_documents_snapshot_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_vehicle_snapshot_documents_snapshot_id" ON transport_resources.vehicle_snapshot_documents USING btree (snapshot_id)` |
| `transport_resources` | `vehicle_snapshot_documents` | `PK_vehicle_snapshot_documents` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_vehicle_snapshot_documents" ON transport_resources.vehicle_snapshot_documents USING btree (id)` |
| `transport_resources` | `vehicle_verification_requests` | `IX_vehicle_verification_requests_snapshot_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_vehicle_verification_requests_snapshot_id" ON transport_resources.vehicle_verification_requests USING btree (snapshot_id)` |
| `transport_resources` | `vehicle_verification_requests` | `PK_vehicle_verification_requests` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_vehicle_verification_requests" ON transport_resources.vehicle_verification_requests USING btree (id)` |
| `transport_resources` | `vehicle_verification_requests` | `ix_vehicle_verification_requests_combination_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_vehicle_verification_requests_combination_id ON transport_resources.vehicle_verification_requests USING btree (vehicle_combination_id)` |
| `transport_resources` | `vehicle_verification_requests` | `ix_vehicle_verification_requests_ingestion_status` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_vehicle_verification_requests_ingestion_status ON transport_resources.vehicle_verification_requests USING btree (ingestion_status)` |
| `transport_resources` | `vehicle_verification_snapshots` | `PK_vehicle_verification_snapshots` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_vehicle_verification_snapshots" ON transport_resources.vehicle_verification_snapshots USING btree (id)` |
| `transport_resources` | `vehicles` | `PK_vehicles` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_vehicles" ON transport_resources.vehicles USING btree (id)` |
| `transport_resources` | `vehicles` | `ix_vehicles_owner_user_profile_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_vehicles_owner_user_profile_id ON transport_resources.vehicles USING btree (owner_user_profile_id)` |
| `user_management` | `__EFMigrationsHistory` | `PK___EFMigrationsHistory` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK___EFMigrationsHistory" ON user_management."__EFMigrationsHistory" USING btree ("MigrationId")` |
| `user_management` | `authorized_representatives` | `PK_authorized_representatives` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_authorized_representatives" ON user_management.authorized_representatives USING btree (id)` |
| `user_management` | `authorized_representatives` | `ix_authorized_representatives_company_id` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX ix_authorized_representatives_company_id ON user_management.authorized_representatives USING btree (company_merchant_profile_id)` |
| `user_management` | `commercial_activity_catalog` | `PK_commercial_activity_catalog` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_commercial_activity_catalog" ON user_management.commercial_activity_catalog USING btree (id)` |
| `user_management` | `commercial_activity_catalog` | `ix_commercial_activity_catalog_code` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX ix_commercial_activity_catalog_code ON user_management.commercial_activity_catalog USING btree (code)` |
| `user_management` | `company_legal_form_catalog` | `PK_company_legal_form_catalog` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_company_legal_form_catalog" ON user_management.company_legal_form_catalog USING btree (id)` |
| `user_management` | `company_legal_form_catalog` | `ix_company_legal_form_catalog_code` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX ix_company_legal_form_catalog_code ON user_management.company_legal_form_catalog USING btree (code)` |
| `user_management` | `company_merchant_profiles` | `PK_company_merchant_profiles` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_company_merchant_profiles" ON user_management.company_merchant_profiles USING btree (user_profile_id)` |
| `user_management` | `company_merchant_profiles` | `ix_company_merchant_profiles_cr_number` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_company_merchant_profiles_cr_number ON user_management.company_merchant_profiles USING btree (commercial_registration_number)` |
| `user_management` | `document_upload_operations` | `PK_document_upload_operations` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_document_upload_operations" ON user_management.document_upload_operations USING btree (id)` |
| `user_management` | `document_upload_operations` | `ix_document_upload_operations_lease_expires_at_utc` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_document_upload_operations_lease_expires_at_utc ON user_management.document_upload_operations USING btree (lease_expires_at_utc)` |
| `user_management` | `document_upload_operations` | `ix_document_upload_operations_next_retry_at_utc` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_document_upload_operations_next_retry_at_utc ON user_management.document_upload_operations USING btree (next_retry_at_utc)` |
| `user_management` | `document_upload_operations` | `ix_document_upload_operations_status` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_document_upload_operations_status ON user_management.document_upload_operations USING btree (status)` |
| `user_management` | `document_upload_operations` | `ix_document_upload_operations_target_document_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_document_upload_operations_target_document_id ON user_management.document_upload_operations USING btree (target_document_id)` |
| `user_management` | `document_upload_operations` | `ix_document_upload_operations_user_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_document_upload_operations_user_id ON user_management.document_upload_operations USING btree (user_id)` |
| `user_management` | `document_upload_operations` | `ix_document_upload_operations_user_profile_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_document_upload_operations_user_profile_id ON user_management.document_upload_operations USING btree (user_profile_id)` |
| `user_management` | `driver_license_drafts` | `PK_driver_license_drafts` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_driver_license_drafts" ON user_management.driver_license_drafts USING btree (id)` |
| `user_management` | `driver_license_drafts` | `ix_driver_license_drafts_user_profile_id` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX ix_driver_license_drafts_user_profile_id ON user_management.driver_license_drafts USING btree (user_profile_id)` |
| `user_management` | `driver_profiles` | `PK_driver_profiles` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_driver_profiles" ON user_management.driver_profiles USING btree (user_profile_id)` |
| `user_management` | `individual_merchant_profiles` | `PK_individual_merchant_profiles` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_individual_merchant_profiles" ON user_management.individual_merchant_profiles USING btree (user_profile_id)` |
| `user_management` | `individual_merchant_profiles` | `ix_individual_merchant_profiles_cr_number` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_individual_merchant_profiles_cr_number ON user_management.individual_merchant_profiles USING btree (commercial_registration_number)` |
| `user_management` | `individual_profiles` | `PK_individual_profiles` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_individual_profiles" ON user_management.individual_profiles USING btree (user_profile_id)` |
| `user_management` | `merchant_selected_activities` | `IX_merchant_selected_activities_activity_catalog_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_merchant_selected_activities_activity_catalog_id" ON user_management.merchant_selected_activities USING btree (activity_catalog_id)` |
| `user_management` | `merchant_selected_activities` | `PK_merchant_selected_activities` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_merchant_selected_activities" ON user_management.merchant_selected_activities USING btree (id)` |
| `user_management` | `merchant_selected_activities` | `ix_merchant_selected_activities_profile_activity` | YES | NO | `btree` | `2 / 2` | `—` | `YES` | `CREATE UNIQUE INDEX ix_merchant_selected_activities_profile_activity ON user_management.merchant_selected_activities USING btree (user_profile_id, activity_catalog_id)` |
| `user_management` | `profile_documents` | `PK_profile_documents` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_profile_documents" ON user_management.profile_documents USING btree (id)` |
| `user_management` | `profile_documents` | `ix_profile_documents_user_profile_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_profile_documents_user_profile_id ON user_management.profile_documents USING btree (user_profile_id)` |
| `user_management` | `profile_documents` | `ix_profile_documents_user_profile_id_document_type_active` | YES | NO | `btree` | `2 / 2` | `((document_status)::text <> 'Superseded'::text)` | `YES` | `CREATE UNIQUE INDEX ix_profile_documents_user_profile_id_document_type_active ON user_management.profile_documents USING btree (user_profile_id, document_type) WHERE ((document_status)::text <> 'Superseded'::text)` |
| `user_management` | `registration_operations` | `PK_registration_operations` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_registration_operations" ON user_management.registration_operations USING btree (idempotency_key)` |
| `user_management` | `registration_operations` | `ix_registration_operations_registration_binding_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_registration_operations_registration_binding_id ON user_management.registration_operations USING btree (registration_binding_id)` |
| `user_management` | `registration_processes` | `PK_registration_processes` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_registration_processes" ON user_management.registration_processes USING btree (registration_binding_id)` |
| `user_management` | `registration_processes` | `ix_registration_processes_identity_user_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_registration_processes_identity_user_id ON user_management.registration_processes USING btree (identity_user_id)` |
| `user_management` | `registration_processes` | `ix_registration_processes_next_retry_at_utc` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_registration_processes_next_retry_at_utc ON user_management.registration_processes USING btree (next_retry_at_utc)` |
| `user_management` | `registration_processes` | `ix_registration_processes_phone_number_e164` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_registration_processes_phone_number_e164 ON user_management.registration_processes USING btree (phone_number_e164)` |
| `user_management` | `registration_processes` | `ix_registration_processes_provisioning_request_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_registration_processes_provisioning_request_id ON user_management.registration_processes USING btree (provisioning_request_id)` |
| `user_management` | `registration_processes` | `ix_registration_processes_status` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_registration_processes_status ON user_management.registration_processes USING btree (status)` |
| `user_management` | `transport_company_foundation_drafts` | `IX_transport_company_foundation_drafts_commercial_registration~` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_transport_company_foundation_drafts_commercial_registration~" ON user_management.transport_company_foundation_drafts USING btree (commercial_registration_document_id)` |
| `user_management` | `transport_company_foundation_drafts` | `IX_transport_company_foundation_drafts_legal_form_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_transport_company_foundation_drafts_legal_form_id" ON user_management.transport_company_foundation_drafts USING btree (legal_form_id)` |
| `user_management` | `transport_company_foundation_drafts` | `PK_transport_company_foundation_drafts` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_transport_company_foundation_drafts" ON user_management.transport_company_foundation_drafts USING btree (id)` |
| `user_management` | `transport_company_foundation_drafts` | `ix_company_foundation_drafts_status` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_company_foundation_drafts_status ON user_management.transport_company_foundation_drafts USING btree (draft_status)` |
| `user_management` | `transport_company_foundation_drafts` | `uq_single_open_company_foundation_draft` | YES | NO | `btree` | `1 / 1` | `(draft_status = ANY (ARRAY[1, 2, 3]))` | `YES` | `CREATE UNIQUE INDEX uq_single_open_company_foundation_draft ON user_management.transport_company_foundation_drafts USING btree (transport_company_profile_id) WHERE (draft_status = ANY (ARRAY[1, 2, 3]))` |
| `user_management` | `transport_company_license_draft_documents` | `IX_transport_company_license_draft_documents_document_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_transport_company_license_draft_documents_document_id" ON user_management.transport_company_license_draft_documents USING btree (document_id)` |
| `user_management` | `transport_company_license_draft_documents` | `IX_transport_company_license_draft_documents_superseded_docume~` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_transport_company_license_draft_documents_superseded_docume~" ON user_management.transport_company_license_draft_documents USING btree (superseded_document_id)` |
| `user_management` | `transport_company_license_draft_documents` | `PK_transport_company_license_draft_documents` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_transport_company_license_draft_documents" ON user_management.transport_company_license_draft_documents USING btree (id)` |
| `user_management` | `transport_company_license_draft_documents` | `uq_single_current_primary_certificate_per_draft` | YES | NO | `btree` | `1 / 1` | `((document_role = 1) AND (is_current_certificate = true))` | `YES` | `CREATE UNIQUE INDEX uq_single_current_primary_certificate_per_draft ON user_management.transport_company_license_draft_documents USING btree (license_draft_id) WHERE ((document_role = 1) AND (is_current_certificate = true))` |
| `user_management` | `transport_company_license_drafts` | `IX_transport_company_license_drafts_transport_license_document~` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_transport_company_license_drafts_transport_license_document~" ON user_management.transport_company_license_drafts USING btree (transport_license_document_id)` |
| `user_management` | `transport_company_license_drafts` | `PK_transport_company_license_drafts` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_transport_company_license_drafts" ON user_management.transport_company_license_drafts USING btree (id)` |
| `user_management` | `transport_company_license_drafts` | `ix_company_license_drafts_status` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_company_license_drafts_status ON user_management.transport_company_license_drafts USING btree (draft_status)` |
| `user_management` | `transport_company_license_drafts` | `uq_single_open_company_license_draft` | YES | NO | `btree` | `2 / 2` | `(draft_status = ANY (ARRAY[1, 2, 3]))` | `YES` | `CREATE UNIQUE INDEX uq_single_open_company_license_draft ON user_management.transport_company_license_drafts USING btree (transport_company_profile_id, activity_kind) WHERE (draft_status = ANY (ARRAY[1, 2, 3]))` |
| `user_management` | `transport_company_license_version_documents` | `IX_transport_company_license_version_documents_document_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_transport_company_license_version_documents_document_id" ON user_management.transport_company_license_version_documents USING btree (document_id)` |
| `user_management` | `transport_company_license_version_documents` | `PK_transport_company_license_version_documents` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_transport_company_license_version_documents" ON user_management.transport_company_license_version_documents USING btree (id)` |
| `user_management` | `transport_company_license_version_documents` | `uq_company_license_version_document` | YES | NO | `btree` | `2 / 2` | `—` | `YES` | `CREATE UNIQUE INDEX uq_company_license_version_document ON user_management.transport_company_license_version_documents USING btree (license_version_id, document_id)` |
| `user_management` | `transport_company_license_versions` | `IX_transport_company_license_versions_approved_license_documen~` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_transport_company_license_versions_approved_license_documen~" ON user_management.transport_company_license_versions USING btree (approved_license_document_id)` |
| `user_management` | `transport_company_license_versions` | `IX_transport_company_license_versions_transport_company_profil~` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_transport_company_license_versions_transport_company_profil~" ON user_management.transport_company_license_versions USING btree (transport_company_profile_id)` |
| `user_management` | `transport_company_license_versions` | `PK_transport_company_license_versions` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_transport_company_license_versions" ON user_management.transport_company_license_versions USING btree (id)` |
| `user_management` | `transport_company_license_versions` | `ix_company_license_versions_license_version` | YES | NO | `btree` | `2 / 2` | `—` | `YES` | `CREATE UNIQUE INDEX ix_company_license_versions_license_version ON user_management.transport_company_license_versions USING btree (transport_company_license_id, version_number)` |
| `user_management` | `transport_company_license_versions` | `uq_company_license_version_source_draft` | YES | NO | `btree` | `1 / 1` | `(source_draft_id IS NOT NULL)` | `YES` | `CREATE UNIQUE INDEX uq_company_license_version_source_draft ON user_management.transport_company_license_versions USING btree (source_draft_id) WHERE (source_draft_id IS NOT NULL)` |
| `user_management` | `transport_company_license_versions` | `uq_company_license_version_source_request` | YES | NO | `btree` | `1 / 1` | `(source_verification_request_id IS NOT NULL)` | `YES` | `CREATE UNIQUE INDEX uq_company_license_version_source_request ON user_management.transport_company_license_versions USING btree (source_verification_request_id) WHERE (source_verification_request_id IS NOT NULL)` |
| `user_management` | `transport_company_license_versions` | `uq_no_overlapping_company_activity_effective_versions` | NO | NO | `gist` | `3 / 3` | `(is_current = true)` | `YES` | `CREATE INDEX uq_no_overlapping_company_activity_effective_versions ON user_management.transport_company_license_versions USING gist (transport_company_profile_id, activity_kind, daterange(effective_from, COALESCE(effective_to, 'infinity'::date), '[]'::text)) WHERE (is_current = true)` |
| `user_management` | `transport_company_licenses` | `IX_transport_company_licenses_active_effective_version_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_transport_company_licenses_active_effective_version_id" ON user_management.transport_company_licenses USING btree (active_effective_version_id)` |
| `user_management` | `transport_company_licenses` | `IX_transport_company_licenses_latest_approved_version_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_transport_company_licenses_latest_approved_version_id" ON user_management.transport_company_licenses USING btree (latest_approved_version_id)` |
| `user_management` | `transport_company_licenses` | `PK_transport_company_licenses` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_transport_company_licenses" ON user_management.transport_company_licenses USING btree (id)` |
| `user_management` | `transport_company_licenses` | `ix_transport_company_licenses_status` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_transport_company_licenses_status ON user_management.transport_company_licenses USING btree (authorization_status)` |
| `user_management` | `transport_company_licenses` | `uq_single_current_activity_license` | YES | NO | `btree` | `2 / 2` | `(is_current = true)` | `YES` | `CREATE UNIQUE INDEX uq_single_current_activity_license ON user_management.transport_company_licenses USING btree (transport_company_profile_id, activity_kind) WHERE (is_current = true)` |
| `user_management` | `transport_company_profiles` | `IX_transport_company_profiles_foundation_document_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_transport_company_profiles_foundation_document_id" ON user_management.transport_company_profiles USING btree (foundation_document_id)` |
| `user_management` | `transport_company_profiles` | `IX_transport_company_profiles_legal_form_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX "IX_transport_company_profiles_legal_form_id" ON user_management.transport_company_profiles USING btree (legal_form_id)` |
| `user_management` | `transport_company_profiles` | `PK_transport_company_profiles` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_transport_company_profiles" ON user_management.transport_company_profiles USING btree (user_profile_id)` |
| `user_management` | `transport_license_authority_audit_logs` | `PK_transport_license_authority_audit_logs` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_transport_license_authority_audit_logs" ON user_management.transport_license_authority_audit_logs USING btree (id)` |
| `user_management` | `transport_license_authority_audit_logs` | `ix_transport_license_authority_audit_logs_authority_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_transport_license_authority_audit_logs_authority_id ON user_management.transport_license_authority_audit_logs USING btree (issuing_authority_id)` |
| `user_management` | `transport_license_issuing_authority_catalog` | `PK_transport_license_issuing_authority_catalog` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_transport_license_issuing_authority_catalog" ON user_management.transport_license_issuing_authority_catalog USING btree (id)` |
| `user_management` | `transport_license_issuing_authority_catalog` | `ix_transport_license_authorities_code` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX ix_transport_license_authorities_code ON user_management.transport_license_issuing_authority_catalog USING btree (code)` |
| `user_management` | `transport_office_activity_authorizations` | `PK_transport_office_activity_authorizations` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_transport_office_activity_authorizations" ON user_management.transport_office_activity_authorizations USING btree (id)` |
| `user_management` | `transport_office_activity_authorizations` | `ix_transport_office_activity_auth_profile_activity` | YES | NO | `btree` | `2 / 2` | `—` | `YES` | `CREATE UNIQUE INDEX ix_transport_office_activity_auth_profile_activity ON user_management.transport_office_activity_authorizations USING btree (transport_office_profile_id, activity_kind)` |
| `user_management` | `transport_office_activity_license_versions` | `PK_transport_office_activity_license_versions` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_transport_office_activity_license_versions" ON user_management.transport_office_activity_license_versions USING btree (id)` |
| `user_management` | `transport_office_activity_license_versions` | `ix_transport_office_license_versions_auth_version` | YES | NO | `btree` | `2 / 2` | `—` | `YES` | `CREATE UNIQUE INDEX ix_transport_office_license_versions_auth_version ON user_management.transport_office_activity_license_versions USING btree (activity_authorization_id, version_number)` |
| `user_management` | `transport_office_license_drafts` | `PK_transport_office_license_drafts` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_transport_office_license_drafts" ON user_management.transport_office_license_drafts USING btree (id)` |
| `user_management` | `transport_office_license_drafts` | `ix_transport_office_license_drafts_profile_activity` | YES | NO | `btree` | `2 / 2` | `—` | `YES` | `CREATE UNIQUE INDEX ix_transport_office_license_drafts_profile_activity ON user_management.transport_office_license_drafts USING btree (user_profile_id, activity_kind)` |
| `user_management` | `transport_office_profiles` | `PK_transport_office_profiles` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_transport_office_profiles" ON user_management.transport_office_profiles USING btree (user_profile_id)` |
| `user_management` | `user_profile_drafts` | `PK_user_profile_drafts` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_user_profile_drafts" ON user_management.user_profile_drafts USING btree (id)` |
| `user_management` | `user_profile_drafts` | `ix_user_profile_drafts_user_profile_id` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX ix_user_profile_drafts_user_profile_id ON user_management.user_profile_drafts USING btree (user_profile_id)` |
| `user_management` | `user_profiles` | `PK_user_profiles` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_user_profiles" ON user_management.user_profiles USING btree (id)` |
| `user_management` | `user_profiles` | `ix_user_profiles_user_id` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX ix_user_profiles_user_id ON user_management.user_profiles USING btree (user_id)` |
| `user_management` | `verification_documents` | `PK_verification_documents` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_verification_documents" ON user_management.verification_documents USING btree (id)` |
| `user_management` | `verification_documents` | `ix_verification_documents_owner_user_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_documents_owner_user_id ON user_management.verification_documents USING btree (owner_user_id)` |
| `user_management` | `verification_documents` | `ix_verification_documents_sha256` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_documents_sha256 ON user_management.verification_documents USING btree (sha256_checksum)` |
| `user_management` | `verification_requests` | `PK_verification_requests` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_verification_requests" ON user_management.verification_requests USING btree (id)` |
| `user_management` | `verification_requests` | `ix_verification_requests_ingestion_lease_expires_at_utc` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_requests_ingestion_lease_expires_at_utc ON user_management.verification_requests USING btree (ingestion_lease_expires_at_utc)` |
| `user_management` | `verification_requests` | `ix_verification_requests_ingestion_status` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_requests_ingestion_status ON user_management.verification_requests USING btree (ingestion_status)` |
| `user_management` | `verification_requests` | `ix_verification_requests_next_ingestion_retry_at_utc` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_requests_next_ingestion_retry_at_utc ON user_management.verification_requests USING btree (next_ingestion_retry_at_utc)` |
| `user_management` | `verification_requests` | `ix_verification_requests_snapshot_id` | YES | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX ix_verification_requests_snapshot_id ON user_management.verification_requests USING btree (snapshot_id)` |
| `user_management` | `verification_requests` | `ix_verification_requests_user_profile_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_requests_user_profile_id ON user_management.verification_requests USING btree (user_profile_id)` |
| `user_management` | `verification_snapshot_documents` | `PK_verification_snapshot_documents` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_verification_snapshot_documents" ON user_management.verification_snapshot_documents USING btree (id)` |
| `user_management` | `verification_snapshot_documents` | `ix_verification_snapshot_documents_snapshot_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_snapshot_documents_snapshot_id ON user_management.verification_snapshot_documents USING btree (snapshot_id)` |
| `user_management` | `verification_snapshots` | `PK_verification_snapshots` | YES | YES | `btree` | `1 / 1` | `—` | `YES` | `CREATE UNIQUE INDEX "PK_verification_snapshots" ON user_management.verification_snapshots USING btree (id)` |
| `user_management` | `verification_snapshots` | `ix_verification_snapshots_user_profile_id` | NO | NO | `btree` | `1 / 1` | `—` | `YES` | `CREATE INDEX ix_verification_snapshots_user_profile_id ON user_management.verification_snapshots USING btree (user_profile_id)` |

## 4. الجزء الخامس: Sequences وIdentity

| Schema | Sequence Name | Data Type | Start | Increment | Min Value | Max Value | Cache | Cycle |
|---|---|---|---:|---:|---:|---:|---:|---|
| `identity` | `AspNetRoleClaims_Id_seq` | `integer` | 1 | 1 | 1 | 2147483647 | 1 | `NO` |
| `identity` | `AspNetUserClaims_Id_seq` | `integer` | 1 | 1 | 1 | 2147483647 | 1 | `NO` |

## 5. الجزء السادس: Views وMaterialized Views

- إجمالي Views وMaterialized Views في `hamoola_dev`: **`0`**.

## 6. الجزء السابع: Functions وProcedures

| Schema | Name | Type | Arguments | Return Type | Language | Volatility | Security Definer | Owner |
|---|---|---|---|---|---|---|---|---|
| `user_management` | `prevent_account_type_mutation` | `FUNCTION` | `()` | `trigger` | `plpgsql` | `VOLATILE` | `NO` | `postgres` |
| `user_management` | `trg_prevent_new_legacy_license_version` | `FUNCTION` | `()` | `trigger` | `plpgsql` | `VOLATILE` | `NO` | `postgres` |
| `user_management` | `trg_prevent_terminal_draft_mutation` | `FUNCTION` | `()` | `trigger` | `plpgsql` | `VOLATILE` | `NO` | `postgres` |

### نصوص SQL الفعلية للدوال (`pg_get_functiondef`)

```sql
CREATE OR REPLACE FUNCTION user_management.prevent_account_type_mutation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$

                BEGIN

                    IF NEW.account_type IS DISTINCT FROM OLD.account_type THEN

                        RAISE EXCEPTION 'AccountType is immutable and cannot be changed after account creation (OLD=%, NEW=%).', OLD.account_type, NEW.account_type

                            USING ERRCODE = 'check_violation';

                    END IF;

                    RETURN NEW;

                END;

                $function$

```

```sql
CREATE OR REPLACE FUNCTION user_management.trg_prevent_new_legacy_license_version()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$

                BEGIN

                    IF (TG_OP = 'INSERT') THEN

                        IF (NEW.is_legacy_record = true) THEN

                            RAISE EXCEPTION 'LegacyRecordViolation: New transport_company_license_versions rows cannot be inserted with is_legacy_record = true (id: %).',

                                NEW.id

                            USING ERRCODE = '23514';

                        END IF;

                        RETURN NEW;

                    ELSIF (TG_OP = 'UPDATE') THEN

                        IF (OLD.is_legacy_record = false AND NEW.is_legacy_record = true) THEN

                            RAISE EXCEPTION 'LegacyRecordViolation: Modern transport_company_license_versions row (id: %) cannot be converted to is_legacy_record = true.',

                                NEW.id

                            USING ERRCODE = '23514';

                        END IF;

                        IF (OLD.is_legacy_record = true AND NEW.is_legacy_record = false) THEN

                            RAISE EXCEPTION 'LegacyRecordViolation: Historical transport_company_license_versions row (id: %) cannot be promoted to non-legacy operational status.',

                                NEW.id

                            USING ERRCODE = '23514';

                        END IF;

                        RETURN NEW;

                    END IF;

                    RETURN NULL;

                END;

                $function$

```

```sql
CREATE OR REPLACE FUNCTION user_management.trg_prevent_terminal_draft_mutation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$

                BEGIN

                    IF (TG_OP = 'DELETE') THEN

                        IF (OLD.draft_status IN (4, 5)) THEN

                            RAISE EXCEPTION 'ImmutableDraftException: Cannot delete an approved or final-rejected draft (id: %, status: %).',

                                OLD.id, OLD.draft_status

                            USING ERRCODE = '23514';

                        END IF;

                        RETURN OLD;

                    ELSIF (TG_OP = 'UPDATE') THEN

                        IF (OLD.draft_status IN (4, 5)) THEN

                            RAISE EXCEPTION 'ImmutableDraftException: Cannot update or mutate an approved or final-rejected draft (id: %, status: %).',

                                OLD.id, OLD.draft_status

                            USING ERRCODE = '23514';

                        END IF;

                        RETURN NEW;

                    END IF;

                    RETURN NULL;

                END;

                $function$

```

## 7. الجزء الثامن: Triggers وRules

| Schema | Table | Trigger Name | Enabled | Function | Definition |
|---|---|---|---|---|---|
| `user_management` | `registration_processes` | `trg_registration_processes_immutable_account_type` | `O` | `user_management.prevent_account_type_mutation` | `CREATE TRIGGER trg_registration_processes_immutable_account_type BEFORE UPDATE ON user_management.registration_processes FOR EACH ROW EXECUTE FUNCTION user_management.prevent_account_type_mutation()` |
| `user_management` | `transport_company_foundation_drafts` | `trg_company_foundation_draft_immutability` | `O` | `user_management.trg_prevent_terminal_draft_mutation` | `CREATE TRIGGER trg_company_foundation_draft_immutability BEFORE DELETE OR UPDATE ON user_management.transport_company_foundation_drafts FOR EACH ROW EXECUTE FUNCTION user_management.trg_prevent_terminal_draft_mutation()` |
| `user_management` | `transport_company_license_drafts` | `trg_company_license_draft_immutability` | `O` | `user_management.trg_prevent_terminal_draft_mutation` | `CREATE TRIGGER trg_company_license_draft_immutability BEFORE DELETE OR UPDATE ON user_management.transport_company_license_drafts FOR EACH ROW EXECUTE FUNCTION user_management.trg_prevent_terminal_draft_mutation()` |
| `user_management` | `transport_company_license_versions` | `trg_company_license_version_legacy_guard` | `O` | `user_management.trg_prevent_new_legacy_license_version` | `CREATE TRIGGER trg_company_license_version_legacy_guard BEFORE INSERT OR UPDATE ON user_management.transport_company_license_versions FOR EACH ROW EXECUTE FUNCTION user_management.trg_prevent_new_legacy_license_version()` |
| `user_management` | `user_profiles` | `trg_user_profiles_immutable_account_type` | `O` | `user_management.prevent_account_type_mutation` | `CREATE TRIGGER trg_user_profiles_immutable_account_type BEFORE UPDATE ON user_management.user_profiles FOR EACH ROW EXECUTE FUNCTION user_management.prevent_account_type_mutation()` |

## 8. الجزء التاسع: Types وEnums وDomains

- إجمالي الأنواع المخصصة (`Enum`, `Domain`, `Composite`) في المخططات غير النظامية: **`0`**.

## 9. الجزء العاشر: Partitioning وInheritance

- لا توجد جداول مقسمة (Partitioned) أو موروثة في `hamoola_dev` (`0`).

## 10. الجزء الحادي عشر: Security وPermissions

- **Row Level Security Policies:** `0`.
- **أصحاب الجداول (Table Owners):** جميع الجداول مملوكة لـ `postgres`.
- **إجمالي منح الجداول المسجلة في `information_schema.role_table_grants`:** `476` منحة افتراضية لمالك الكائنات `postgres`.

## 11. الجزء الثاني عشر: Extensions والإعدادات والاعتماديات

| Extension | Version | Schema | Relocatable |
|---|---|---|---|
| `btree_gist` | `1.8` | `public` | `YES` |
| `plpgsql` | `1.0` | `pg_catalog` | `NO` |

## 12. الجزء الثالث عشر: العلاقات والمراجع المنطقية بين الوحدات

### 16.1 العلاقات الفعلية (Foreign Keys)

- إجمالي Foreign Keys الفعلية: **`56`** (جميعها Intra-Schema، و`0` Cross-Schema FKs وفق `ADR-DB-06`).

| Source Schema | Target Schema | Count |
|---|---|---:|
| `administration` | `administration` | 5 |
| `identity` | `identity` | 10 |
| `transport_resources` | `transport_resources` | 2 |
| `user_management` | `user_management` | 39 |

### 16.2 المراجع المنطقية (Logical References — بدون FK فعلي)

| Source Schema | Source Table | Column | Suspected Target | FK Exists? | Evidence |
|---|---|---|---|---|---|
| `administration` | `admin_audit_logs` | `performed_by_user_id` | `identity."AspNetUsers"."Id"` | No | Live column `performed_by_user_id` (`uuid`) without FK in `administration.admin_audit_logs` |
| `administration` | `admin_audit_logs` | `target_id` | `Unknown / Needs Confirmation` | No | Live column `target_id` (`character varying(100)`) without FK in `administration.admin_audit_logs` |
| `administration` | `admin_override_operations` | `super_admin_id` | `Unknown / Needs Confirmation` | No | Live column `super_admin_id` (`uuid`) without FK in `administration.admin_override_operations` |
| `administration` | `document_audit_records` | `document_id` | `user_management.profile_documents / transport_resources.vehicle_documents` | No | Live column `document_id` (`uuid`) without FK in `administration.document_audit_records` |
| `administration` | `document_audit_records` | `reviewer_id` | `Unknown / Needs Confirmation` | No | Live column `reviewer_id` (`uuid`) without FK in `administration.document_audit_records` |
| `administration` | `system_settings` | `updated_by_user_id` | `identity."AspNetUsers"."Id"` | No | Live column `updated_by_user_id` (`uuid`) without FK in `administration.system_settings` |
| `administration` | `vehicle_combination_compatibility_reviews` | `vehicle_combination_id` | `Unknown / Needs Confirmation` | No | Live column `vehicle_combination_id` (`uuid`) without FK in `administration.vehicle_combination_compatibility_reviews` |
| `administration` | `vehicle_combination_compatibility_reviews` | `tractor_case_id` | `administration.verification_cases.id` | No | Live column `tractor_case_id` (`uuid`) without FK in `administration.vehicle_combination_compatibility_reviews` |
| `administration` | `vehicle_combination_compatibility_reviews` | `trailer_case_id` | `administration.verification_cases.id` | No | Live column `trailer_case_id` (`uuid`) without FK in `administration.vehicle_combination_compatibility_reviews` |
| `administration` | `vehicle_combination_compatibility_reviews` | `reviewed_by_admin_id` | `Unknown / Needs Confirmation` | No | Live column `reviewed_by_admin_id` (`uuid`) without FK in `administration.vehicle_combination_compatibility_reviews` |
| `administration` | `verification_cases` | `verification_request_id` | `user_management.verification_requests.id / transport_resources.vehicle_verification_requests.id` | No | Live column `verification_request_id` (`uuid`) without FK in `administration.verification_cases` |
| `administration` | `verification_cases` | `user_id` | `identity."AspNetUsers"."Id"` | No | Live column `user_id` (`uuid`) without FK in `administration.verification_cases` |
| `administration` | `verification_cases` | `user_profile_id` | `user_management.user_profiles.id` | No | Live column `user_profile_id` (`uuid`) without FK in `administration.verification_cases` |
| `administration` | `verification_cases` | `snapshot_id` | `user_management.verification_snapshots.id / transport_resources.vehicle_verification_snapshots.id` | No | Live column `snapshot_id` (`uuid`) without FK in `administration.verification_cases` |
| `administration` | `verification_cases` | `active_claim_id` | `Unknown / Needs Confirmation` | No | Live column `active_claim_id` (`uuid`) without FK in `administration.verification_cases` |
| `administration` | `verification_cases` | `vehicle_combination_id` | `Unknown / Needs Confirmation` | No | Live column `vehicle_combination_id` (`uuid`) without FK in `administration.verification_cases` |
| `administration` | `verification_claims` | `reviewer_id` | `Unknown / Needs Confirmation` | No | Live column `reviewer_id` (`uuid`) without FK in `administration.verification_claims` |
| `administration` | `verification_decisions` | `reviewer_id` | `Unknown / Needs Confirmation` | No | Live column `reviewer_id` (`uuid`) without FK in `administration.verification_decisions` |
| `administration` | `verification_decisions` | `target_draft_id` | `user_management.*_drafts.id / transport_resources.vehicle_drafts.id` | No | Live column `target_draft_id` (`uuid`) without FK in `administration.verification_decisions` |
| `identity` | `provisioning_requests` | `provisioning_request_id` | `user_management.verification_requests.id / transport_resources.vehicle_verification_requests.id` | No | Live column `provisioning_request_id` (`uuid`) without FK in `identity.provisioning_requests` |
| `identity` | `refresh_tokens` | `replaced_by_token_id` | `Unknown / Needs Confirmation` | No | Live column `replaced_by_token_id` (`uuid`) without FK in `identity.refresh_tokens` |
| `transport_resources` | `vehicle_combinations` | `owner_user_profile_id` | `user_management.user_profiles.id` | No | Live column `owner_user_profile_id` (`uuid`) without FK in `transport_resources.vehicle_combinations` |
| `transport_resources` | `vehicle_combinations` | `tractor_vehicle_id` | `transport_resources.vehicles.id / vehicle_combinations.id` | No | Live column `tractor_vehicle_id` (`uuid`) without FK in `transport_resources.vehicle_combinations` |
| `transport_resources` | `vehicle_combinations` | `trailer_vehicle_id` | `transport_resources.vehicles.id / vehicle_combinations.id` | No | Live column `trailer_vehicle_id` (`uuid`) without FK in `transport_resources.vehicle_combinations` |
| `transport_resources` | `vehicle_combinations` | `compatibility_reviewed_by_admin_id` | `Unknown / Needs Confirmation` | No | Live column `compatibility_reviewed_by_admin_id` (`uuid`) without FK in `transport_resources.vehicle_combinations` |
| `transport_resources` | `vehicle_combinations` | `replaced_combination_id` | `Unknown / Needs Confirmation` | No | Live column `replaced_combination_id` (`uuid`) without FK in `transport_resources.vehicle_combinations` |
| `transport_resources` | `vehicle_combinations` | `replaced_by_combination_id` | `Unknown / Needs Confirmation` | No | Live column `replaced_by_combination_id` (`uuid`) without FK in `transport_resources.vehicle_combinations` |
| `transport_resources` | `vehicle_documents` | `vehicle_draft_id` | `user_management.*_drafts.id / transport_resources.vehicle_drafts.id` | No | Live column `vehicle_draft_id` (`uuid`) without FK in `transport_resources.vehicle_documents` |
| `transport_resources` | `vehicle_documents` | `owner_user_profile_id` | `user_management.user_profiles.id` | No | Live column `owner_user_profile_id` (`uuid`) without FK in `transport_resources.vehicle_documents` |
| `transport_resources` | `vehicle_documents` | `replaced_by_document_id` | `user_management.profile_documents / transport_resources.vehicle_documents` | No | Live column `replaced_by_document_id` (`uuid`) without FK in `transport_resources.vehicle_documents` |
| `transport_resources` | `vehicle_drafts` | `owner_user_profile_id` | `user_management.user_profiles.id` | No | Live column `owner_user_profile_id` (`uuid`) without FK in `transport_resources.vehicle_drafts` |
| `transport_resources` | `vehicle_drafts` | `owner_user_id` | `identity."AspNetUsers"."Id"` | No | Live column `owner_user_id` (`uuid`) without FK in `transport_resources.vehicle_drafts` |
| `transport_resources` | `vehicle_drafts` | `target_vehicle_id` | `transport_resources.vehicles.id / vehicle_combinations.id` | No | Live column `target_vehicle_id` (`uuid`) without FK in `transport_resources.vehicle_drafts` |
| `transport_resources` | `vehicle_drafts` | `target_combination_id` | `Unknown / Needs Confirmation` | No | Live column `target_combination_id` (`uuid`) without FK in `transport_resources.vehicle_drafts` |
| `transport_resources` | `vehicle_snapshot_documents` | `document_id` | `user_management.profile_documents / transport_resources.vehicle_documents` | No | Live column `document_id` (`uuid`) without FK in `transport_resources.vehicle_snapshot_documents` |
| `transport_resources` | `vehicle_verification_requests` | `vehicle_draft_id` | `user_management.*_drafts.id / transport_resources.vehicle_drafts.id` | No | Live column `vehicle_draft_id` (`uuid`) without FK in `transport_resources.vehicle_verification_requests` |
| `transport_resources` | `vehicle_verification_requests` | `owner_user_profile_id` | `user_management.user_profiles.id` | No | Live column `owner_user_profile_id` (`uuid`) without FK in `transport_resources.vehicle_verification_requests` |
| `transport_resources` | `vehicle_verification_requests` | `vehicle_combination_id` | `Unknown / Needs Confirmation` | No | Live column `vehicle_combination_id` (`uuid`) without FK in `transport_resources.vehicle_verification_requests` |
| `transport_resources` | `vehicle_verification_requests` | `reviewer_admin_id` | `Unknown / Needs Confirmation` | No | Live column `reviewer_admin_id` (`uuid`) without FK in `transport_resources.vehicle_verification_requests` |
| `transport_resources` | `vehicle_verification_requests` | `ingestion_case_id` | `administration.verification_cases.id` | No | Live column `ingestion_case_id` (`uuid`) without FK in `transport_resources.vehicle_verification_requests` |
| `transport_resources` | `vehicle_verification_snapshots` | `vehicle_draft_id` | `user_management.*_drafts.id / transport_resources.vehicle_drafts.id` | No | Live column `vehicle_draft_id` (`uuid`) without FK in `transport_resources.vehicle_verification_snapshots` |
| `transport_resources` | `vehicle_verification_snapshots` | `owner_user_profile_id` | `user_management.user_profiles.id` | No | Live column `owner_user_profile_id` (`uuid`) without FK in `transport_resources.vehicle_verification_snapshots` |
| `transport_resources` | `vehicle_verification_snapshots` | `target_vehicle_id` | `transport_resources.vehicles.id / vehicle_combinations.id` | No | Live column `target_vehicle_id` (`uuid`) without FK in `transport_resources.vehicle_verification_snapshots` |
| `transport_resources` | `vehicle_verification_snapshots` | `vehicle_combination_id` | `Unknown / Needs Confirmation` | No | Live column `vehicle_combination_id` (`uuid`) without FK in `transport_resources.vehicle_verification_snapshots` |
| `transport_resources` | `vehicles` | `owner_user_profile_id` | `user_management.user_profiles.id` | No | Live column `owner_user_profile_id` (`uuid`) without FK in `transport_resources.vehicles` |
| `transport_resources` | `vehicles` | `owner_user_id` | `identity."AspNetUsers"."Id"` | No | Live column `owner_user_id` (`uuid`) without FK in `transport_resources.vehicles` |
| `transport_resources` | `vehicles` | `approved_snapshot_id` | `user_management.verification_snapshots.id / transport_resources.vehicle_verification_snapshots.id` | No | Live column `approved_snapshot_id` (`uuid`) without FK in `transport_resources.vehicles` |
| `transport_resources` | `vehicles` | `replaced_by_vehicle_id` | `transport_resources.vehicles.id / vehicle_combinations.id` | No | Live column `replaced_by_vehicle_id` (`uuid`) without FK in `transport_resources.vehicles` |
| `user_management` | `authorized_representatives` | `authorization_document_id` | `user_management.profile_documents / transport_resources.vehicle_documents` | No | Live column `authorization_document_id` (`uuid`) without FK in `user_management.authorized_representatives` |
| `user_management` | `authorized_representatives` | `approved_identity_snapshot_id` | `user_management.verification_snapshots.id / transport_resources.vehicle_verification_snapshots.id` | No | Live column `approved_identity_snapshot_id` (`uuid`) without FK in `user_management.authorized_representatives` |
| `user_management` | `authorized_representatives` | `suspended_by_admin_id` | `Unknown / Needs Confirmation` | No | Live column `suspended_by_admin_id` (`uuid`) without FK in `user_management.authorized_representatives` |
| `user_management` | `company_merchant_profiles` | `approved_commercial_snapshot_id` | `user_management.verification_snapshots.id / transport_resources.vehicle_verification_snapshots.id` | No | Live column `approved_commercial_snapshot_id` (`uuid`) without FK in `user_management.company_merchant_profiles` |
| `user_management` | `document_upload_operations` | `user_id` | `identity."AspNetUsers"."Id"` | No | Live column `user_id` (`uuid`) without FK in `user_management.document_upload_operations` |
| `user_management` | `document_upload_operations` | `user_profile_id` | `user_management.user_profiles.id` | No | Live column `user_profile_id` (`uuid`) without FK in `user_management.document_upload_operations` |
| `user_management` | `document_upload_operations` | `draft_id` | `user_management.*_drafts.id / transport_resources.vehicle_drafts.id` | No | Live column `draft_id` (`uuid`) without FK in `user_management.document_upload_operations` |
| `user_management` | `document_upload_operations` | `target_document_id` | `user_management.profile_documents / transport_resources.vehicle_documents` | No | Live column `target_document_id` (`uuid`) without FK in `user_management.document_upload_operations` |
| `user_management` | `document_upload_operations` | `replaced_document_id` | `user_management.profile_documents / transport_resources.vehicle_documents` | No | Live column `replaced_document_id` (`uuid`) without FK in `user_management.document_upload_operations` |
| `user_management` | `driver_profiles` | `approved_license_snapshot_id` | `user_management.verification_snapshots.id / transport_resources.vehicle_verification_snapshots.id` | No | Live column `approved_license_snapshot_id` (`uuid`) without FK in `user_management.driver_profiles` |
| `user_management` | `individual_merchant_profiles` | `approved_commercial_snapshot_id` | `user_management.verification_snapshots.id / transport_resources.vehicle_verification_snapshots.id` | No | Live column `approved_commercial_snapshot_id` (`uuid`) without FK in `user_management.individual_merchant_profiles` |
| `user_management` | `registration_processes` | `provisioning_request_id` | `user_management.verification_requests.id / transport_resources.vehicle_verification_requests.id` | No | Live column `provisioning_request_id` (`uuid`) without FK in `user_management.registration_processes` |
| `user_management` | `registration_processes` | `identity_user_id` | `identity."AspNetUsers"."Id"` | No | Live column `identity_user_id` (`uuid`) without FK in `user_management.registration_processes` |
| `user_management` | `transport_company_foundation_drafts` | `reviewed_by_admin_id` | `Unknown / Needs Confirmation` | No | Live column `reviewed_by_admin_id` (`uuid`) without FK in `user_management.transport_company_foundation_drafts` |
| `user_management` | `transport_company_license_drafts` | `reviewed_by_admin_id` | `Unknown / Needs Confirmation` | No | Live column `reviewed_by_admin_id` (`uuid`) without FK in `user_management.transport_company_license_drafts` |
| `user_management` | `transport_company_license_versions` | `source_draft_id` | `user_management.*_drafts.id / transport_resources.vehicle_drafts.id` | No | Live column `source_draft_id` (`uuid`) without FK in `user_management.transport_company_license_versions` |
| `user_management` | `transport_company_license_versions` | `source_verification_request_id` | `user_management.verification_requests.id / transport_resources.vehicle_verification_requests.id` | No | Live column `source_verification_request_id` (`uuid`) without FK in `user_management.transport_company_license_versions` |
| `user_management` | `transport_license_authority_audit_logs` | `admin_user_id` | `identity."AspNetUsers"."Id"` | No | Live column `admin_user_id` (`uuid`) without FK in `user_management.transport_license_authority_audit_logs` |
| `user_management` | `transport_office_activity_authorizations` | `current_approved_version_id` | `Unknown / Needs Confirmation` | No | Live column `current_approved_version_id` (`uuid`) without FK in `user_management.transport_office_activity_authorizations` |
| `user_management` | `transport_office_activity_authorizations` | `approved_license_document_id` | `user_management.profile_documents / transport_resources.vehicle_documents` | No | Live column `approved_license_document_id` (`uuid`) without FK in `user_management.transport_office_activity_authorizations` |
| `user_management` | `transport_office_activity_authorizations` | `last_reviewed_foundation_snapshot_id` | `user_management.verification_snapshots.id / transport_resources.vehicle_verification_snapshots.id` | No | Live column `last_reviewed_foundation_snapshot_id` (`uuid`) without FK in `user_management.transport_office_activity_authorizations` |
| `user_management` | `transport_office_activity_authorizations` | `governance_admin_id` | `Unknown / Needs Confirmation` | No | Live column `governance_admin_id` (`uuid`) without FK in `user_management.transport_office_activity_authorizations` |
| `user_management` | `transport_office_activity_license_versions` | `license_snapshot_id` | `user_management.verification_snapshots.id / transport_resources.vehicle_verification_snapshots.id` | No | Live column `license_snapshot_id` (`uuid`) without FK in `user_management.transport_office_activity_license_versions` |
| `user_management` | `transport_office_activity_license_versions` | `verification_request_id` | `user_management.verification_requests.id / transport_resources.vehicle_verification_requests.id` | No | Live column `verification_request_id` (`uuid`) without FK in `user_management.transport_office_activity_license_versions` |
| `user_management` | `transport_office_activity_license_versions` | `approved_license_document_id` | `user_management.profile_documents / transport_resources.vehicle_documents` | No | Live column `approved_license_document_id` (`uuid`) without FK in `user_management.transport_office_activity_license_versions` |
| `user_management` | `transport_office_activity_license_versions` | `issuing_authority_id` | `Unknown / Needs Confirmation` | No | Live column `issuing_authority_id` (`uuid`) without FK in `user_management.transport_office_activity_license_versions` |
| `user_management` | `transport_office_activity_license_versions` | `submitted_against_foundation_snapshot_id` | `user_management.verification_snapshots.id / transport_resources.vehicle_verification_snapshots.id` | No | Live column `submitted_against_foundation_snapshot_id` (`uuid`) without FK in `user_management.transport_office_activity_license_versions` |
| `user_management` | `transport_office_activity_license_versions` | `last_reviewed_foundation_snapshot_id` | `user_management.verification_snapshots.id / transport_resources.vehicle_verification_snapshots.id` | No | Live column `last_reviewed_foundation_snapshot_id` (`uuid`) without FK in `user_management.transport_office_activity_license_versions` |
| `user_management` | `transport_office_activity_license_versions` | `approved_by_admin_id` | `Unknown / Needs Confirmation` | No | Live column `approved_by_admin_id` (`uuid`) without FK in `user_management.transport_office_activity_license_versions` |
| `user_management` | `transport_office_license_drafts` | `submission_cycle_id` | `Unknown / Needs Confirmation` | No | Live column `submission_cycle_id` (`uuid`) without FK in `user_management.transport_office_license_drafts` |
| `user_management` | `transport_office_profiles` | `approved_authorization_document_id` | `user_management.profile_documents / transport_resources.vehicle_documents` | No | Live column `approved_authorization_document_id` (`uuid`) without FK in `user_management.transport_office_profiles` |
| `user_management` | `transport_office_profiles` | `approved_chamber_card_document_id` | `user_management.profile_documents / transport_resources.vehicle_documents` | No | Live column `approved_chamber_card_document_id` (`uuid`) without FK in `user_management.transport_office_profiles` |
| `user_management` | `transport_office_profiles` | `approved_commercial_registry_document_id` | `user_management.profile_documents / transport_resources.vehicle_documents` | No | Live column `approved_commercial_registry_document_id` (`uuid`) without FK in `user_management.transport_office_profiles` |
| `user_management` | `transport_office_profiles` | `approved_formation_document_id` | `user_management.profile_documents / transport_resources.vehicle_documents` | No | Live column `approved_formation_document_id` (`uuid`) without FK in `user_management.transport_office_profiles` |
| `user_management` | `transport_office_profiles` | `approved_foundation_snapshot_id` | `user_management.verification_snapshots.id / transport_resources.vehicle_verification_snapshots.id` | No | Live column `approved_foundation_snapshot_id` (`uuid`) without FK in `user_management.transport_office_profiles` |
| `user_management` | `user_profile_drafts` | `office_foundation_submission_cycle_id` | `Unknown / Needs Confirmation` | No | Live column `office_foundation_submission_cycle_id` (`uuid`) without FK in `user_management.user_profile_drafts` |
| `user_management` | `user_profiles` | `user_id` | `identity."AspNetUsers"."Id"` | No | Live column `user_id` (`uuid`) without FK in `user_management.user_profiles` |
| `user_management` | `user_profiles` | `approved_identity_snapshot_id` | `user_management.verification_snapshots.id / transport_resources.vehicle_verification_snapshots.id` | No | Live column `approved_identity_snapshot_id` (`uuid`) without FK in `user_management.user_profiles` |
| `user_management` | `verification_documents` | `owner_user_id` | `identity."AspNetUsers"."Id"` | No | Live column `owner_user_id` (`uuid`) without FK in `user_management.verification_documents` |
| `user_management` | `verification_requests` | `reviewer_admin_id` | `Unknown / Needs Confirmation` | No | Live column `reviewer_admin_id` (`uuid`) without FK in `user_management.verification_requests` |
| `user_management` | `verification_requests` | `ingestion_case_id` | `administration.verification_cases.id` | No | Live column `ingestion_case_id` (`uuid`) without FK in `user_management.verification_requests` |
| `user_management` | `verification_snapshot_documents` | `document_id` | `user_management.profile_documents / transport_resources.vehicle_documents` | No | Live column `document_id` (`uuid`) without FK in `user_management.verification_snapshot_documents` |

## 13. الجزء الرابع عشر: جرد Migrations ومقارنة الوضع الفعلي بالكود

| DbContext | Migration | Exists in Code | Applied in DB | ProductVersion | Status |
|---|---|---|---|---|---|
| `administration` | `20261124153448_AddAdministrationSchemaAndVerificationEntities` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `administration` | `20261124222648_NormalizeVerificationCaseAccountTypes` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `administration` | `20261125133359_Phase1PersonalIdentityDraftSubjectType` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `administration` | `20261125192635_PhaseDVehicleCombinationCompatibilitySchema` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `administration` | `20261125211957_PhaseC1SixAccountTypesAndCommercialSubjectTypes` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `administration` | `20261126201308_PhaseD1TransportOfficeVerificationSubjectTypes` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `administration` | `20261127172847_PhaseETransportCompanyVerificationSubjectTypes` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `administration` | `20261127225004_Phase4VerificationDecisionLeaseAndPartialIndex` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `identity` | `20261118014331_InitialIdentity` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `identity` | `20261123212439_RealignedIdentitySchema` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `identity` | `20261125214637_AddApplicationUserIsEnabled` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `identity` | `20261127173139_PhaseETransportCompanyAccountStatus` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `transport_resources` | `20261125191615_InitialTransportResourcesVehicleSchema` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `user_management` | `20261123220230_InitialUserManagementSchema` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `user_management` | `20261124014007_Phase3DraftManagementSchema` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `user_management` | `20261124205148_AccountTypeSingleSourceOfTruth` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `user_management` | `20261125002714_AddDurableUploadAndCaseIngestionLifecycle` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `user_management` | `20261125133355_Phase1PersonalIdentityDraftSchema` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `user_management` | `20261125184542_PhaseBDriverLicenseDraftSchema` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `user_management` | `20261125210002_PhaseC1SixAccountTypesAndCommercialProfiles` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `user_management` | `20261125234230_PhaseC2CompanyMerchantVerificationSchema` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `user_management` | `20261126201321_PhaseD1TransportOfficeVerificationSchema` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `user_management` | `20261127172914_PhaseETransportCompanyVerificationSchema` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `user_management` | `20261127200136_PhaseE1FixDraftImmutabilityTrigger` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `user_management` | `20261127215652_PhaseE2LegacyRecordAndValidityConstraints` | YES | `YES` | `10.0.0` | `Applied & Synced` |
| `user_management` | `20261127224901_Phase4LicenseVersionSourceIdempotency` | YES | `YES` | `10.0.0` | `Applied & Synced` |

### الفروقات والتباينات المكتشفة بين المصادر

1. **مطابقة Migrations 100%:** جميع ملفات Migrations الـ `26` في الكود مطبقة فعلياً في جداول `__EFMigrationsHistory` الأربعة (`0` غير مطبقة).

2. **جدول `_backup_phase_c2_commercial_drafts`:** يظهر في كود `Down()` لـ Migration `20261125234230_PhaseC2CompanyMerchantVerificationSchema` ولا يوجد في القاعدة الحية `hamoola_dev` (لأن `Up()` لم يحتج إنشاءه أو لم يُنفذ rollback).

3. **تباين `AccountType` الفعلي مع الوثائق المعتمدة (`AD-044`–`AD-047`):** قيود `CHECK` الحية في `user_management` و`administration` (`ck_user_profiles_valid_account_type`, `ck_verification_cases_valid_account_type`, `ck_registration_processes_valid_account_type`) ما زالت تحصر `account_type` في القيم الست القديمة.

4. **الموديولات التشغيلية الفارغة:** لا توجد جداول أو Schemas بعد لـ `transport_requests`, `offers_agreements`, `trips`, `finance`, `communication`, أو `support`.

## 14. الجزء الخامس عشر: الملخص التنفيذي للجرد

| العنصر | العدد الفعلي في `hamoola_dev` |
|---|---:|
| Schemas | `5` |
| Tables (incl. 4 `__EFMigrationsHistory`) | `68` |
| Columns (`attnum > 0`) | `821` |
| Primary Keys | `68` |
| Foreign Keys | `56` |
| Unique Constraints / Unique Indexes | `31` |
| Check Constraints | `13` |
| Exclusion Constraints | `1` |
| Total Indexes (incl. PK) | `190` |
| Sequences | `2` |
| Views / Materialized Views | `0` |
| Functions (PL/pgSQL) | `3` |
| Triggers | `5` |
| Custom Types / Enums / Domains | `0` |
| Migrations Applied / In Code | `26 / 26` (`0` غير مطبق) |
| الفروقات والتباينات المكتشفة | `4` ملاحظات رئيسية |
