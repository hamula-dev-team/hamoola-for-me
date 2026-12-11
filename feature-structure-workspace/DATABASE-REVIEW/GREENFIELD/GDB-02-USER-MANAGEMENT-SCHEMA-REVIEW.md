# GDB-02-USER-MANAGEMENT-SCHEMA-REVIEW — المراجعة الشاملة لمخطط `user_management` وحدود `CommercialShipper` في `Greenfield`

| الحقل | القيمة |
|---|---|
| **المرحلة** | `GDB-02` — مراجعة مخطط `user_management` وحدود `CommercialShipper` *(بعد اعتماد `GDB-01` في Commit `86f5f7b3f200876f34c2e00e5ca21db9b000a680`)* |
| **الموديول المالك المستهدف** | `Hamoola.UserManagement` (`BACKEND-REBUILD-03`) |
| **خط الأساس المفحوص (`As-Is`)** | [`HAMOOLA-DEV-ACTUAL-INVENTORY.md`](../HAMOOLA-DEV-ACTUAL-INVENTORY.md) + فحص مباشر بالقراءة فقط في `hamoola_dev` لـ ACLs والدوال والـ Migrations وصفوف الكتالوج |
| **حالة الوثيقة** | **`Completed — Awaiting Product Owner Review`** *(مراجعة وتحليل وتصميم مفاهيمي فقط؛ لا تنفيذ DDL أو EF Entities أو Migrations أو تعديل قاعدة البيانات في هذه المرحلة)* |
| **التاريخ** | `2026-12-11` |

---

## 1. الملخص التنفيذي

شمل الفحص بالقراءة فقط كامل مخطط `user_management` في قاعدة `hamoola_dev` (**`33` جدولاً، `494` عموداً، `361` قيداً، `95` فهرساً، `5` محفزات (`Triggers`)، `3` دوال `PL/pgSQL`، و`15` سجل Migration تاريخياً**).

### أبرز نتائج المراجعة
1. **حجم المخطط التاريخي مقابل نطاق دورة العمل الحالية (`CAND-001 / CAND-002 / FEAT-ADM-001`):**
   - يحتوي `user_management` في `hamoola_dev` على **`3` جداول فقط** تخدم تسجيل `CAND-001` الفعلي مباشرة (`registration_processes`, `registration_operations`, `user_profiles`) + `__EFMigrationsHistory`؛ بينما تشغل **`30` جدولاً إضافياً** مسارات `KYC` (`CAND-005`)، والانقسام التجاري التاريخي (`IndividualMerchant` / `CompanyMerchant`)، والسائقين (`Driver` الذي أُزيل مشروعه في `BACKEND-REBUILD-03`)، والانقسام المزدوج لشريك النقل (`TransportCompany` في `7` جداول مقابل `TransportOffice` في `4` جداول)، وكتالوجات ومخازن وثائق مزدوجة.
2. **معالجة العيوب الحرجة في جداول `CAND-001` (`DEF-002`, `DEF-003`, `DEF-007`, `DEF-017`, `DEF-018`):**
   - **تطبيق قرار المالك المعتَمد في `GDB-01` (#3):** إسقاط الأعمدة الثلاثة المكررة لسر الجهاز الأولي (`encrypted_initial_device_secret`, `initial_device_secret_expires_at_utc`, `initial_device_secret_key_version`) من `user_management.registration_operations` لأن استرداد السر الأولي (`2m`) مملوك حصراً لـ `Identity` (`identity.provisioning_requests`).
   - **إصلاح `registration_processes` (`DEF-002` + ثغرات مكتشفة):** إلزام `NOT NULL` + `CHECK` على `phone_number_e164` و`registration_channel` مع قيد التوافق العابر `(account_type, registration_channel)`، إضافة `last_activity_at_utc` (`WebRegistrationIdleTimeout`) و`registration_process_expires_at_utc` (`30m`)، تحويل الفهارس غير الفريدة على `provisioning_request_id` و`identity_user_id` إلى فريدة، وإزالة `device_id DEFAULT ''` وفرض `NOT NULL CHECK (btrim(device_id) <> '')`، مع الالتزام بقرار `CAND-001/G3-04` بعدم إضافة `previous_registration_binding_id`.
   - **إصلاح `registration_operations` (`DEF-003`):** رفع تعارض `NOT NULL` عن حقول `registration_access_token_*` (للسماح بمسح بيانات الوصول عند الحالات النهائية والاستبدال) وعن `idempotency_expires_at_utc` (حتى لا تنتهي صلاحية عملية `RetryPending` غير النهائية)، اعتماد `idempotency_key UUIDv4` في عقد جميع العملاء وتخزينه كنوع PostgreSQL `uuid`.
   - **تطهير `user_profiles` (`DEF-018`, `DEC-EVO-02.4`):** إبقاء `profile_type` محذوفاً (`DEC-EVO-01.1`)، إسقاط الأعمدة الإرثية غير الموثوقة (`verification_status`, `verified_version`, `approved_at_utc`)، وعزل أعمدة الـ `KYC` (`official_identity_*`, `approved_identity_snapshot_id`, `is_identity_approved`) عن نواة `V1`.
3. **التصميم الموحد لـ `CommercialShipper` وحماية حدود `Driver` و`TransportPartner`:**
   - تصميم نموذج `CommercialShipper` موحد يحفظ بيانات صاحب الحساب والمنشأة القانونية، مع كون صاحب الحساب نفسه الممثل القانوني الوحيد دون إنشاء `IndividualCommercialProfile` أو `OrganizationProfile` تجاري منفصل، ومع إبقاء `UserProfile` المالك المالي الوحيد (`AD-046`).
   - رصد مخالفات صريحة في الجداول التاريخية لـ `Driver` (`DEC-EVO-03.5` بحفظ بيانات الرخصة المنظمة)، و`DocumentUploadOperations` / `VerificationRequests` (`UM-REVIEW-16` بوضع `LeaseOwner`/`LeaseExpiresAtUtc`)، و`VerificationRequests`/`Snapshots` (`AD-051` بفرض القيم الـ `12` القديمة بما يشابه `DEF-012`), وازدواجية `profile_documents` مقابل `verification_documents` (`UM-REVIEW-13`).

### ملخص التصنيف النهائي للجداول الـ `33`

| التصنيف في `Greenfield` | عدد الجداول | ملخص التكوين |
|---|---:|---|
| **`Keep / Correct`** | **`3`** | `registration_processes`, `registration_operations`, `__EFMigrationsHistory` *(نواة التهيئة والتسجيل في `V1` مع تصحيح القيود وحذف سر الجهاز المكرر)* |
| **`Refactor / Consolidate`** | **`2`** | `user_profiles` *(نواة `V1` منقاة)* + `company_merchant_profiles` فقط *(الأصل المفاهيمي لـ `commercial_shipper_profiles`؛ ويُسقط `authorized_representatives` وفق `DEC-COM-001`)* |
| **`Defer Post-V1`** | **`18`** | `user_profile_drafts`, `individual_profiles`, `driver_profiles`, `transport_company_*` (`7` جداول تندمج في `TransportPartner` الموحد), `profile_documents`, `document_upload_operations`, `verification_snapshots`, `verification_snapshot_documents`, `verification_requests`, `company_legal_form_catalog`, `transport_license_issuing_authority_catalog`, `transport_license_authority_audit_logs` |
| **`Drop from Greenfield`** | **`10`** | `individual_merchant_profiles`, `authorized_representatives`, `commercial_activity_catalog`, `merchant_selected_activities`, `driver_license_drafts`, `verification_documents`, ومجموعة `transport_office_*` (`4` جداول) |
| **المجموع الكلي** | **`33`** | **`3 + 2 + 18 + 10 = 33` جدولاً** |

---

## 2. مصادر الحقيقة المعتمدة وترتيب أولويتها

اعتُمدت المصادر وفق تسلسل الأولوية المحدد في [`GREENFIELD-DATABASE-IMPLEMENTATION-PLAN.md`](../../GREENFIELD-DATABASE-IMPLEMENTATION-PLAN.md):

1. **المستوى الأول — قرارات مالك المنتج والمعمارية العليا:**
   - [`DESIGN-CLOSURE-01-APPROVED.md`](../../DESIGN-CLOSURE-01-APPROVED.md) (`DCL-C1-01..02`, `DCL-C2-03..10`)
   - [`identity-user-management-administration-architecture.md`](../../../docs/architecture/decisions/identity-user-management-administration-architecture.md) (`IDENTITY-TAXONOMY-01 — 2026-12-11`، `AD-044..047`, `AD-051..054`)
   - [`BACKEND-MODULE-BOUNDARIES-AND-OWNERSHIP.md`](../../../docs/architecture/BACKEND-MODULE-BOUNDARIES-AND-OWNERSHIP.md) (`BACKEND-REBUILD-03`)
   - [`GDB-01-IDENTITY-SCHEMA-REVIEW.md`](GDB-01-IDENTITY-SCHEMA-REVIEW.md) (`§8` القرارات الخمسة المعتمدة من مالك المنتج بتاريخ `2026-12-11`)
   - [`architecture-decision-records.md`](../../../docs/architecture/decisions/architecture-decision-records.md) (`AD-033..036`, `AD-044..055`)
   - [`database-evolution-decision-log.md`](../../../docs/architecture/database/database-evolution-decision-log.md) (`DEC-EVO-01.1..01.6`, `DEC-EVO-02.*`, `DEC-EVO-03.5`)
2. **المستوى الثاني — مواصفات الميزة والسجل الوظيفي المعتمد:**
   - [`feature-structure-workspace/CAND-001/الميزة.md`](../../CAND-001/الميزة.md) (`Q1.1–Q8.3`, `G2-01–G2-10`)
   - [`FEATURE-CYCLE-IMPLEMENTATION-AND-FINAL-TESTS.md`](../../FEATURE-CYCLE-IMPLEMENTATION-AND-FINAL-TESTS.md)
3. **المستوى الثالث — الوثائق التخصصية ومعايير المعمارية:**
   - [`user-management-module-technical-specification.md`](../../../docs/architecture/decisions/user-management-module-technical-specification.md) (`UM-REVIEW-01..17`, `CONF-01..08`, `INT-CONF-01..04`)
   - [`merchant-lifecycle-decisions.md`](../../../docs/architecture/decisions/merchant-lifecycle-decisions.md) (`DEC-CUST-001`, `MERCHANT-LIFECYCLE-01..15` — مقروءة مع استبدال تقسيم التاجر الفردي/الشركة بـ `IDENTITY-TAXONOMY-01`)
   - [`identity-profile-and-document-decisions.md`](../../../docs/architecture/decisions/identity-profile-and-document-decisions.md) (`DEC-USER-001.1..4`, `DEC-DOC-001`)
   - [`driver-lifecycle-decisions.md`](../../../docs/architecture/decisions/driver-lifecycle-decisions.md) (`DRIVER-LIFECYCLE-01..34`, `COMPANY-DRIVER-JOIN-01..07`)
   - [`transport-partner-decisions.md`](../../../docs/architecture/decisions/transport-partner-decisions.md) (`DEC-PRT-001` #1–17)
   - [`backend-architecture-standard.md`](../../../docs/architecture/backend-architecture-standard.md)
4. **المستوى الرابع — مخرجات المراحل السابقة وخط الأساس الوصفي:**
   - [`GDB-00-MASTER-REVIEW-REGISTER.md`](GDB-00-MASTER-REVIEW-REGISTER.md)، [`GDB-00-SOURCE-TRACEABILITY-MATRIX.md`](GDB-00-SOURCE-TRACEABILITY-MATRIX.md)، [`GDB-00-INITIAL-DEFECT-REGISTER.md`](GDB-00-INITIAL-DEFECT-REGISTER.md)
   - [`HAMOOLA-DEV-ACTUAL-INVENTORY.md`](../HAMOOLA-DEV-ACTUAL-INVENTORY.md) + [`CAND-001/DATABASE-DESIGN.md`](../../CAND-001/DATABASE-DESIGN.md) (`0.5.5` — مرجع سياق يبين الحالة التاريخية قبل تحديثات `2026-12-09/10` و`IDENTITY-TAXONOMY-01`).

> **حالة التتبع:** حُدّث [`HAMOOLA-DEV-ACTUAL-INVENTORY.md`](../HAMOOLA-DEV-ACTUAL-INVENTORY.md) والمقارنة الحية بتاريخ `2026-12-11`؛ ولا يُعتبر أي جدول أو عمود قائم في `hamoola_dev` معتمداً تلقائياً ما لم يُسنده قرار وظيفي أو معماري نافذ.

---

## 3. إحصائيات الجرد الفعلي لمخطط `user_management` في `hamoola_dev`

أُثبتت الأرقام التالية باستعلام مباشر بالقراءة فقط على `hamoola_dev` (`PostgreSQL 18.7`, حاوية `hamoola-dev-postgres-1`, منفذ `5434`):

| الفئة | العدد الفعلي | التفصيل الدقيق |
|---|---:|---|
| **الجداول** | `33` | `32` جدول نطاق/تقنية + `__EFMigrationsHistory`؛ البيانات الفعلية: `0` صفوف في `31` جدولاً، **`6` صفوف** في `company_legal_form_catalog`، **`15` صفاً** في `__EFMigrationsHistory` |
| **الأعمدة** | `494` | مجموع أعمدة الجداول الـ `33` |
| **القيود (`Constraints`)** | `361` | `33 PK` (`p`) + `39 FK` (`f`: منها `22 ON DELETE CASCADE` و`17 ON DELETE RESTRICT`؛ و`13 FK` تشير إلى `user_profiles(id)` كلها `CASCADE`) + `10 CHECK` (`c`) + `1 EXCLUDE USING gist` (`x`) + `278 NOT NULL` (`n`) + `0` قيد `UNIQUE` جدولي (`u`) |
| **الفهارس (`Indexes`)** | `95` | `94 btree` + `1 gist`؛ منها `54` فهرساً فريداً (`unique = true`) و`8` فهارس جزئية (`partial`) |
| **المحفزات (`Triggers`)** | `5` | `trg_registration_processes_immutable_account_type`, `trg_user_profiles_immutable_account_type`, `trg_company_foundation_draft_immutability`, `trg_company_license_draft_immutability`, `trg_company_license_version_legacy_guard` |
| **الدوال (`Functions`)** | `3` | `prevent_account_type_mutation()`, `trg_prevent_terminal_draft_mutation()`, `trg_prevent_new_legacy_license_version()` — جميعها `SECURITY INVOKER`، مملوكة لـ `postgres`، **ودون `SET search_path = pg_catalog`** |
| **الملكية والصلاحيات (`ACLs`)** | `postgres` | `nspacl = <NULL>` و`relacl = <NULL>` لجميع الجداول الـ `33`؛ **لا توجد أي صلاحيات `USAGE`/`DML` ممنوحة لدور `app_runtime` غير الإداري** (تماثل فجوة `DEF-021`) |
| **تاريخ الترحيلات (`Migrations`)** | `15` | من `20261123220230_InitialUserManagementSchema` حتى `20261209201704_Feat_Cand001_PrimaryIntentAndDropProfileType` و`20261210200934_Cand002RegistrationDeviceBindingAndSecretRecovery` |

---

## 4. قائمة التحقق الكاملة من الجداول الـ `33` وحالة الفحص

| # | الجدول (`user_management.*`) | المجموعة | الصفوف | الأعمدة | القيود | الفهارس | المحفزات | حالة الفحص |
|---:|---|---|---:|---:|---:|---:|---:|---|
| 1 | `registration_processes` | A — التسجيل | `0` | `17` | `15` | `6` | `1` | `Inspected (Schema + Constraints + Trigger + ACL)` |
| 2 | `registration_operations` | A — التسجيل | `0` | `19` | `14` | `2` | `0` | `Inspected (Schema + FK + ACL)` |
| 3 | `__EFMigrationsHistory` | A — البنية | `15` | `2` | `3` | `1` | `0` | `Inspected (15 Migrations verified)` |
| 4 | `user_profiles` | B — الملف الأساسي | `0` | `13` | `12` | `2` | `1` | `Inspected (13 Inbound FKs + Trigger + ACL)` |
| 5 | `user_profile_drafts` | B — المسودات | `0` | `23` | `12` | `2` | `0` | `Inspected` |
| 6 | `individual_profiles` | B — الملف الشخصي | `0` | `5` | `4` | `1` | `0` | `Inspected` |
| 7 | `individual_merchant_profiles` | C — `CommercialShipper` | `0` | `16` | `5` | `2` | `0` | `Inspected` |
| 8 | `company_merchant_profiles` | C — `CommercialShipper` | `0` | `26` | `5` | `2` | `0` | `Inspected` |
| 9 | `authorized_representatives` | C — `CommercialShipper` | `0` | `22` | `12` | `2` | `0` | `Inspected` |
| 10 | `commercial_activity_catalog` | C — `CommercialShipper` | `0` | `9` | `10` | `2` | `0` | `Inspected` |
| 11 | `merchant_selected_activities` | C — `CommercialShipper` | `0` | `4` | `7` | `3` | `0` | `Inspected` |
| 12 | `driver_profiles` | D — السائق | `0` | `10` | `6` | `1` | `0` | `Inspected` |
| 13 | `driver_license_drafts` | D — السائق | `0` | `15` | `11` | `2` | `0` | `Inspected` |
| 14 | `transport_company_profiles` | E — شريك النقل (شركات) | `0` | `14` | `9` | `3` | `0` | `Inspected` |
| 15 | `transport_company_foundation_drafts` | E — شريك النقل (شركات) | `0` | `19` | `12` | `5` | `1` | `Inspected` |
| 16 | `transport_company_licenses` | E — شريك النقل (شركات) | `0` | `11` | `11` | `5` | `0` | `Inspected` |
| 17 | `transport_company_license_versions` | E — شريك النقل (شركات) | `0` | `18` | `21` | `7` | `1` | `Inspected` |
| 18 | `transport_company_license_version_documents` | E — شريك النقل (شركات) | `0` | `5` | `8` | `3` | `0` | `Inspected` |
| 19 | `transport_company_license_drafts` | E — شريك النقل (شركات) | `0` | `21` | `13` | `4` | `1` | `Inspected` |
| 20 | `transport_company_license_draft_documents` | E — شريك النقل (شركات) | `0` | `8` | `10` | `4` | `0` | `Inspected` |
| 21 | `transport_office_profiles` | E — شريك النقل (مكاتب) | `0` | `33` | `6` | `1` | `0` | `Inspected` |
| 22 | `transport_office_activity_authorizations` | E — شريك النقل (مكاتب) | `0` | `17` | `11` | `2` | `0` | `Inspected` |
| 23 | `transport_office_activity_license_versions` | E — شريك النقل (مكاتب) | `0` | `22` | `19` | `2` | `0` | `Inspected` |
| 24 | `transport_office_license_drafts` | E — شريك النقل (مكاتب) | `0` | `10` | `10` | `2` | `0` | `Inspected` |
| 25 | `profile_documents` | F — الوثائق والتحقق | `0` | `15` | `13` | `3` | `0` | `Inspected` |
| 26 | `verification_documents` | F — الوثائق والتحقق | `0` | `8` | `9` | `3` | `0` | `Inspected` |
| 27 | `document_upload_operations` | F — الوثائق والتحقق | `0` | `34` | `18` | `7` | `0` | `Inspected` |
| 28 | `verification_snapshots` | F — الوثائق والتحقق | `0` | `8` | `10` | `2` | `0` | `Inspected` |
| 29 | `verification_snapshot_documents` | F — الوثائق والتحقق | `0` | `11` | `12` | `2` | `0` | `Inspected` |
| 30 | `verification_requests` | F — الوثائق والتحقق | `0` | `23` | `15` | `6` | `0` | `Inspected` |
| 31 | `company_legal_form_catalog` | G — الكتالوجات | `6` | `13` | `14` | `2` | `0` | `Inspected (6 live rows verified)` |
| 32 | `transport_license_issuing_authority_catalog` | G — الكتالوجات | `0` | `15` | `15` | `2` | `0` | `Inspected` |
| 33 | `transport_license_authority_audit_logs` | G — الكتالوجات | `0` | `8` | `9` | `2` | `0` | `Inspected` |

---

## 5. المراجعة التفصيلية لكل جدول من الجداول الـ `33`

### المجموعة A — التسجيل والتهيئة الأساسية (`3` جداول)

#### 5.1 `user_management.registration_processes` ← **`Keep / Correct`**
- **الغرض والمسؤولية:** جذر دورة حياة التسجيل (`RegistrationProcess`)؛ يحفظ التوجه الأساسي (`PrimaryIntent`), الاسم الأولي, رقم الهاتف, موافقة الشروط, قناة التسجيل, معرف الجهاز, حالات التسجيل العشر, ومعرفات الربط المنطقية مع `Identity` (`provisioning_request_id`, `identity_user_id`).
- **الموديول المالك:** `Hamoola.UserManagement`.
- **المرجع الوظيفي:** `CAND-001 Q1.1–Q7.2`, `AD-051`, `DEC-EVO-01.3..01.5`, `DEF-002`.
- **الأعمدة الفعلية (`17`) وتدقيقها:** `registration_binding_id (uuid PK)`, `provisioning_request_id (uuid NOT NULL)`, `identity_user_id (uuid NULL)`, `account_type (varchar(50) NOT NULL)`, `full_name (varchar(200) NOT NULL)`, `phone_number_e164 (varchar(20) NULL)`, `status (varchar(50) NOT NULL)`, `terms_accepted (bool NOT NULL)`, `terms_version (varchar(50) NOT NULL)`, `terms_accepted_at_utc (timestamptz NOT NULL)`, `retry_count (int NOT NULL)`, `last_error (varchar(2000) NULL)`, `next_retry_at_utc (timestamptz NULL)`, `created_at_utc (timestamptz NOT NULL)`, `updated_at_utc (timestamptz NOT NULL)`, `registration_channel (varchar(40) NULL)`, `device_id (varchar(100) NOT NULL DEFAULT '')`. *(ملاحظة: الفجوة في رقم الترتيب `attnum=5` ناتجة عن إسقاط عمود `profile_type` في ترحيل `20261209201704`).*
- **العيوب والفجوات المؤكدة (`DEF-002`, `DEF-028`):**
  1. `phone_number_e164` و`registration_channel` قابلان لـ `NULL` بلا مبرر، مع غياب قيد `CHECK` على `registration_channel` وغياب قيد التوافق العابر `(account_type, registration_channel)` (`Q2.1`).
  2. غياب `last_activity_at_utc` اللازم لـ `WebRegistrationIdleTimeout` (`Q5.3 §6`: إشارة Heartbeat كل `20s`، استبدال بعد `60s`، انتهاء تلقائي بعد `180s` في `ShipperWeb`/`PartnerWeb`) وغياب `registration_process_expires_at_utc` (`30m` قبل إنشاء `ApplicationUser`).
  3. لا يُضاف `previous_registration_binding_id` في `V1`؛ القرار محسوم مسبقاً في `CAND-001/DATABASE-DESIGN.md` (`G3-04` وقرار عدم إضافة العمود): يُدرج `PreviousRegistrationBindingId` برمجياً في بصمة `Idempotency-Key`، وتُغلق العملية السابقة كـ `Cancelled` مع توثيق السبب في `last_error`.
  4. فهرسا `ix_registration_processes_provisioning_request_id` و`ix_registration_processes_identity_user_id` غير فريدين (`unique = false`), ما يسمح بربط عمليتي تسجيل بـ `ProvisioningRequest` أو `IdentityUserId` واحد.
  5. `device_id` يملك `DEFAULT ''` ما يسمح بتخزين نص فارغ، وقد حُسمت إزالته وفرض `NOT NULL CHECK (btrim(device_id) <> '')`؛ و`retry_count` و`terms_accepted` يفتقران لقيود `CHECK`؛ ودالة `prevent_account_type_mutation()` بلا `SET search_path = pg_catalog`.
- **الحالات والتزامن والاحتفاظ:** الحالات العشر (`PendingVerification`, `Verified`, `PendingIdentityCreation`, `IdentityCreated`, `PendingProfileCreation`, `RetryPending`, `Completed`, `Failed`, `Cancelled`, `Expired`) مضبوطة بـ `ck_registration_processes_valid_status`، مع ثبات `account_type` عبر Trigger `BEFORE UPDATE`. القفل الموزع `UM:BINDING` + فهارس `status` و`next_retry_at_utc`.
- **الاختبارات المطلوبة:** ثبات `account_type`, منع قنوات/توجهات متعارضة, انتهاء `30m` و`WebRegistrationIdleTimeout (60s/180s)`, استمرار `RetryPending` دون حذف، ومنع ازدواج `identity_user_id`.

#### 5.2 `user_management.registration_operations` ← **`Keep / Correct`**
- **الغرض والمسؤولية:** ضمان `Idempotency-Key` في `POST /api/user-management/registrations`، حفظ بصمة الطلب، تخزين `RegistrationAccessToken` مؤقتاً، وتخزين `encrypted_verification_proof` مؤقتاً كوسيط تقني بين `VerifyOtpAsync` و`CompleteAsync` (`Q5.2`, `Q5.3`, `Q6.1`).
- **الموديول المالك:** `Hamoola.UserManagement`.
- **المرجع الوظيفي:** `CAND-001 Q5.2, Q5.3, Q6.1, Q7.2`, `GDB-01 #3`, `DEF-003`, `DEF-007`.
- **الأعمدة الفعلية (`19`) وتدقيقها:** `idempotency_key (uuid PK)`, `request_fingerprint (varchar(128))`, `fingerprint_key_version (varchar(64))`, `registration_binding_id (uuid FK)`, `registration_access_token_hash (bytea NOT NULL)`, `encrypted_registration_access_token (bytea NULL)`, `token_encryption_key_version (varchar(64) NOT NULL)`, `encrypted_verification_proof (bytea NULL)`, `proof_encryption_key_version (varchar(64) NULL)`, `verification_proof_expires_at_utc (timestamptz NULL)`, `registration_access_token_expires_at_utc (timestamptz NOT NULL)`, `idempotency_expires_at_utc (timestamptz NOT NULL)`, `masked_phone_number (varchar(30) NOT NULL)`, `otp_expires_at_utc (timestamptz NOT NULL)`, `resend_available_at_utc (timestamptz NOT NULL)`, `otp_dispatch_succeeded (bool NOT NULL)`, و`3` أعمدة للسر الأولي (`encrypted_initial_device_secret`, `initial_device_secret_expires_at_utc`, `initial_device_secret_key_version`).
- **التعديلات الإلزامية في `Greenfield`:**
  1. **إسقاط أعمدة السر الأولي الثلاثة** تطبيقاً لقرار مالك المنتج المعتمد في **`GDB-01` (#3)** (حصر الاسترداد بـ `identity.provisioning_requests`).
  2. **إصلاح `DEF-003`:** جعل `registration_access_token_hash`, `token_encryption_key_version`, `registration_access_token_expires_at_utc`, و`idempotency_expires_at_utc` قابلة لـ `NULL` مع قيود تناسق (`CHECK`) تسمح بتصفير بيانات الوصول عند الوصول لحالة نهائية/إلغاء وتترك `idempotency_expires_at_utc = NULL` أثناء الحالات غير النهائية (`RetryPending`).
  3. **إصلاح `ON DELETE CASCADE` ← `ON DELETE RESTRICT`** على `registration_binding_id`, واعتماد `idempotency_key UUIDv4` في العقد ونوع PostgreSQL `uuid` وفق `PO-GDB02-03`.

#### 5.3 `user_management."__EFMigrationsHistory"` ← **`Keep / Correct`**
- **الغرض:** سجل ترحيلات `UserManagementDbContext` فقط (`15` سجل ترحيل قديم في `hamoola_dev`). يبدأ فارغاً نظيفاً في `Greenfield` مع سلسلة ترحيلات `CAND-001` النظيفة (`FEATURE-CYCLE-IMPLEMENTATION-AND-FINAL-TESTS.md §0.1 #4`).

---

### المجموعة B — الملف البشري الأساسي والمسودات (`3` جداول)

#### 5.4 `user_management.user_profiles` ← **`Refactor / Consolidate`**
- **الغرض والمسؤولية:** الملف البشري الأساسي الواحد لصاحب الحساب (`AD-047`, `CAND-001 Q6.1–Q6.2`) والمالك المالي الوحيد في المنصة (`AD-046`).
- **المرجع الوظيفي:** `CAND-001 Q6.1, Q6.2, Q6.4`, `AD-046`, `AD-047`, `AD-051`, `DEC-EVO-01.1`, `DEC-EVO-02.4.C1..C3`, `CONF-08`, `DEF-018`.
- **الأعمدة الفعلية (`13`) والعيوب:**
  - `V1` الأساسي الصالح: `id (uuid PK)`, `user_id (uuid NOT NULL + UNIQUE ix_user_profiles_user_id)`, `full_name (varchar(200) NOT NULL)`, `account_type (varchar(50) NOT NULL CHECK IN ('Shipper', 'Driver', 'TransportPartner'))` + Trigger ثبات `account_type`, `created_at_utc`, `updated_at_utc`. *(أُزيل `profile_type` وقيد التطابق فعلاً في `20261209201704` ويظل محذوفاً أبداً.)*
  - **أعمدة Legacy واجب إسقاطها:** `verification_status`, `verified_version`, `approved_at_utc` (مصنفة رسمياً غير موثوقة في `DEC-EVO-02.4.C1..C3` و`CONF-08`).
  - **بيانات الهوية الرسمية (`KYC`):** `official_identity_payload (jsonb)` و`official_identity_version` تُعزل عن `user_profiles` إلى كيان الهوية الشخصية عند تصميم/تفعيل مسار KYC. أما `is_identity_approved` فيبقى في `user_profiles` بوصفه مصدر الحقيقة الوحيد لحالة اعتماد الهوية وفق `DEC-EVO-02.2`؛ ولا يُنشأ بديل مكرر. يرتبط `approved_identity_snapshot_id` بلقطة الهوية المعتمدة، ويُحدد موضعه وعلاقته الفيزيائية في GDB-08/09.
  - **العلاقات الواردة:** هدف لـ `13` مفتاح `FK` كلها بوضع `ON DELETE CASCADE` (`DEF-028`)؛ يجب تحويلها في `Greenfield` إلى `ON DELETE RESTRICT` وحظر الحذف الفيزيائي للملف البشري.

#### 5.5 `user_management.user_profile_drafts` ← **`Defer Post-V1`** *(مع إعادة هيكلة إلزامية قبل التفعيل)*
- **الغرض الفعلي في `hamoola_dev`:** جدول مسودات مجمّع (`23` عموداً، `0` صفوف) يجمع مسودة الهوية الشخصية (`common_identity_payload`), `specialized_payload`, مسودة التاجر المدمجة (`commercial_draft_status`, `commercial_edit_version`, `commercial_last_activity_at_utc`, `commercial_payload`, `commercial_updated_at_utc`), ومسودة تأسيس مكتب النقل (`office_foundation_draft_status`, `office_foundation_edit_version`, `office_foundation_last_activity_at_utc`, `office_foundation_payload`, `office_foundation_submission_cycle_id`, `office_foundation_updated_at_utc`).
- **المشاكل (`DEF-024`):**
  1. خلط أربعة نطاقات أعمال في صف واحد وتعارضه مع وجود `transport_company_foundation_drafts` المستقل لتأسيس الشركة.
  2. تضارب سياسة التجميد بعد `90` يوماً (`UM-REVIEW-16 §6.4 #6` يمنع التجميد التلقائي لمسودات التجاري والتراخيص بينما يحصره في مسودة الهوية).
  3. خارج نطاق `CAND-001 V1` (`DEC-EVO-01.3` يمنع إنشاء مسودات أو ملفات تخصصية أثناء التسجيل).
- **القرار في `Greenfield`:** تأجيل التنفيذ لما بعد `V1` (`CAND-005` / `CommercialShipper` / `TransportPartner`) وتفكيكه إلى جداول مسودات منفصلة حسب النطاق.

#### 5.6 `user_management.individual_profiles` ← **`Defer Post-V1`** *(مع مراجعة التكرار)*
- **الأعمدة (`5`):** `user_profile_id (uuid PK/FK CASCADE)`, `national_id_number`, `birth_date`, `nationality`, `updated_at_utc`.
- **الملاحظات:** يحتوي بيانات هوية طبيعية بعد الـ `KYC` (`0` صفوف) تكرر جزءاً من `user_profiles.official_identity_payload` دون تتبع `snapshot_id` أو `version`؛ وخارج نطاق `CAND-001` (`DEC-EVO-01.3`). يُؤجل لمرحلة `KYC` مع إزالة الازدواجية مع `official_identity_payload`.

---

### المجموعة C — قطاع الشاحن التجاري الموحد `CommercialShipper` (`5` جداول)

#### 5.7 `user_management.individual_merchant_profiles` ← **`Drop from Greenfield`**
- **الأعمدة (`16`):** `user_profile_id (PK/FK CASCADE)`, `business_name`, `commercial_registration_number`, `primary_activity_code`, `business_activity_name`, `issuing_office`, `registration_date`, `renewal_or_expiry_date`, `registered_address`, `city`, `business_description`, `tax_number`, `is_commercial_approved`, `approved_commercial_snapshot_id`, `approved_at_utc`, `updated_at_utc` + فهرس غير فريد على `commercial_registration_number`.
- **السبب:** يُلغى جدولاً مستقلاً تنفيذاً لـ **`IDENTITY-TAXONOMY-01` (`2026-12-11`)** الذي ألغى التقسيم الثنائي (`IndividualMerchant` مقابل `CompanyMerchant`) وحظر `IndividualCommercialProfile` لصالح ملف تجاري موحد واحد هو **`CommercialShipper`** (انظر التصميم في `§8`).

#### 5.8 `user_management.company_merchant_profiles` ← **`Refactor / Consolidate`** *(الأصل المفاهيمي لـ `commercial_shipper_profiles`)*
- **الأعمدة (`26`):** `user_profile_id (PK/FK CASCADE)`, `company_legal_name`, `trade_name`, `legal_form`, `commercial_registration_number`, `tax_number`, `primary_activity_code`, `secondary_activity_summary`, `issuing_office`, `registration_date`, `renewal_or_expiry_date`, `governorate`, `registered_address`, `official_email`, `official_phone`, `business_description`, `is_commercial_approved`, `approved_commercial_snapshot_id`, `approved_at_utc`, `updated_at_utc`, `company_purpose`, `district`, `legal_form_code`, `other_legal_form_name`, `registered_activities_text`, `registered_capital (numeric(18,2))`.
- **الملاحظات والتصحيح المستهدف:**
  1. إعادة التسمية والبناء إلى **`commercial_shipper_profiles`** بحيث يستوعب التاجر الفردي والمنشأة القانونية تحت `PrimaryIntent = Shipper` (`§8`)، دون إنشاء جدول مستقل للتاجر الفردي ودون استخدام `OrganizationProfile` كملف تجاري منفصل (`IDENTITY-TAXONOMY-01`).
  2. إزالة الازدواج بين `legal_form` و`legal_form_code` (الاعتماد على مرجع `company_legal_form_catalog` أو حقل منظم موحد)، وإزالة اشتراط `primary_activity_code` / `secondary_activity_summary` وفق `AD-033..035` (`UM-REVIEW-06`).
  3. توحيد استخراج بيانات السجل التجاري والرخصة والغرفة التجارية عبر المراجعة الإدارية (`DEC-DOC-001`, `CONF-02`)، وإبقاء `UserProfile` المالك المالي الوحيد (`AD-046`).
  4. **ضابط نطاق `V1`:** لا يُنشأ تلقائياً أثناء تسجيل `CAND-001` (`DEC-EVO-01.3`)؛ وتُعرض مسألة تضمين جدوله الفيزيائي في أساس `Greenfield V1` أم تفعيله في ميزة `CommercialShipper` مباشرة لقرار المالك في `PO-GDB02-01`.

#### 5.9 `user_management.authorized_representatives` ← **`Drop from Greenfield`**
- **الأعمدة (`22`):** `id (PK)`, `company_merchant_profile_id (FK CASCADE + UNIQUE)`, `full_name`, `identity_document_type`, `identity_document_number`, `representative_capacity`, `authorization_document_id`, `authorization_expiry_date`, `is_identity_approved`, `updated_at_utc`, `approved_identity_snapshot_id`, `approved_identity_version`, `document_number`, `issue_date`, `issuing_authority`, `representation_basis`, `representative_status`, `scope_of_powers`, `suspended_at_utc`, `suspended_by_admin_id`, `suspension_reason`, `validity_start_date`.
- **الملاحظات (`DEF-010`, `DEF-029`):**
  1. يفرض فعلاً تمثيلاً واحداً نشطاً (`ix_authorized_representatives_company_id UNIQUE`)، وهو ما يتوافق مع قاعدة الممثل الواحد في `V1` (`AD-045`, `IDENTITY-TAXONOMY-01`, `UM-REVIEW §6.4 #1`) مع وجوب إعادة ربط الـ `FK` بـ `commercial_shipper_profiles` وتحويله إلى `ON DELETE RESTRICT`.
  2. يحتوي تكراراً لأعمدة الوثيقة (`identity_document_number` و`document_number`, `issuing_authority`, `issue_date`) مع جدول `profile_documents` خلافاً لـ `DEC-DOC-001`؛ وتُنظف أدوار الوثائق في التصميم الموحد بحيث يُحفظ مستند التمثيل والهوية في `profile_documents` (`authorization_document_id`), ويُسقط مستند تفويض شخص آخر من متطلبات `CommercialShipper`؛ وتظل هوية صاحب الحساب ووثائق المنشأة/النشاط هي الأدلة ذات الصلة.

#### 5.10 `user_management.commercial_activity_catalog` ← **`Drop from Greenfield`**
- **الأعمدة (`9`, `0` صفوف):** `id`, `code (UNIQUE)`, `name_ar`, `name_en`, `category`, `is_eligible_for_merchant`, `is_active`, `created_at_utc`, `updated_at_utc`.
- **السبب:** ألغى القرار المعتمد **`AD-033..035`** (`UM-REVIEW-06`/`08`/`17`) اشتراط اختيار الأنشطة التجارية للتاجر، كما حظر استخدام هذا الجدول في مسارات `TransportPartner`؛ والجدول فارغ فعلياً في `hamoola_dev` (`0` صفوف). *(ملاحظة تاريخية: أشار `CAND-001 Q6.3` إلى وجود Seeder قديم لهذا الكتالوج، وهو إشارة تاريخية تسبق حذف التنفيذ وإلغاء الحاجة الوظيفية له).*

#### 5.11 `user_management.merchant_selected_activities` ← **`Drop from Greenfield`**
- **الأعمدة (`4`, `0` صفوف):** `id`, `user_profile_id (FK CASCADE)`, `activity_catalog_id (FK RESTRICT)`, `created_at_utc`.
- **السبب:** تابع لـ `commercial_activity_catalog` الملغى بـ `AD-033..035` و`UM-REVIEW-08` (`AC-03`) و`UM-REVIEW-17`.

---

### المجموعة D — قطاع السائق (`Driver` — جدولان)

#### 5.12 `user_management.driver_profiles` ← **`Defer Post-V1`** *(يتطلب إعادة تصميم قبل التفعيل)*
- **الأعمدة (`10`, `0` صفوف):** `user_profile_id (PK/FK CASCADE)`, `driver_license_number`, `license_expiry_date`, `license_type`, `updated_at_utc`, `approved_license_snapshot_id`, `is_driver_license_approved`, `license_issue_date`, `license_issuing_authority`, `official_license_version`.
- **العيوب والسبب (`DEF-011`, `DEF-023`):**
  1. **خارج نطاق `V1`:** أُزيل مشروع `Hamoola.DriverManagement` من الحل (`BACKEND-REBUILD-03`) و`CAND-001` يقتصر على إنشاء `UserProfile(AccountType='Driver')` (`DEC-EVO-01.3`).
  2. **مخالفة `DEC-EVO-03.5`:** يحفظ أعمدة نصية وتواريخ للرخصة (`driver_license_number`, `license_type`, `license_issue_date`, `license_expiry_date`, `license_issuing_authority`), بينما نصّ `DEC-EVO-03.5` على أن التحقق من رخصة القيادة **فحص بصري فقط** من ملف/صورة الوثيقة بدون `OCR` أو حقول رخصة منظمة.
  3. **نقص نمط العمل (`DRIVER-LIFECYCLE`):** يفتقر إلى تمييز `WorkMode` الحصري (`IndependentDriver` مقابل `FleetDriver`) وحالات جاهزية التعيين (`Verified & Ready for Assignment` مقابل `Trip Execution Ready`).

#### 5.13 `user_management.driver_license_drafts` ← **`Drop from Greenfield`**
- **الأعمدة (`15`, `0` صفوف):** `id`, `user_profile_id (FK CASCADE UNIQUE)`, `draft_status`, `license_number`, `license_type` (مع قيد `ck_driver_license_drafts_valid_license_type`), `issue_date`, `expiry_date`, `issuing_authority`, `edit_version`, `last_activity_at_utc`, `frozen_at_utc`, `resumed_at_utc`, `created_at_utc`, `updated_at_utc`, `concurrency_version`.
- **السبب (`DEF-023`):** التصميم الحالي للجدول مبني بالكامل على إدخال حقول رخصة القيادة المنظمة المخالفة لـ **`DEC-EVO-03.5`**, كما أن ميزة/مشروع السائق خارج `V1`؛ وعند فتح مسار السائق لاحقاً يكفي رفع صورة الوثيقة في `profile_documents` ضمن مسودة مستندات/هوية دون جدول حقول رخصة منظمة.

---

### المجموعة E — قطاع شريك النقل الموحد `TransportPartner` (`11` جدولاً)

تُقسّم جداول شريك النقل في `hamoola_dev` إلى مسارين متنافسين (`7` جداول للشركات + `4` جداول للمكاتب) في مخالفة مباشرة للتوحيد المعتمد في **`AD-044`** و**`IDENTITY-TAXONOMY-01`** و**`BACKEND-REBUILD-03`** (حيث أُزيلت مشاريع `TransportPartnerManagement` و`TransportResources` من `V1`):

#### المسار E.1 — جداول الشركات التاريخية (`7` جداول) ← **`Defer Post-V1`** *(وتُعاد هيكلتها إلى `transport_partner_*` الموحدة قبل التفعيل)*
1. **`user_management.transport_company_profiles`** (`14` عموداً): يضم `user_profile_id (PK/FK CASCADE)`, `legal_form_id (FK)`, `foundation_document_id (FK verification_documents)`, `is_foundation_approved`, `selected_activity_kinds (int[])`, `account_verification_status (int)` وحقول قديمة (`fleet_operator_license_*`). **الملاحظات:** يسمح بمؤسسة واحدة فقط لكل `user_profile_id` في حين يجيز `DEC-PRT-001 #4` امتلاك الشخص الطبيعي أكثر من `OrganizationProfile` في `TransportPartner`! كما يعتمد `verification_documents` بدل `profile_documents` (`INT-CONF-01`) ويفتقر لحقول المنشأة اليمنية الموحدة و`foundation_verified_version` (`UM-REVIEW-11`).
2. **`user_management.transport_company_foundation_drafts`** (`19` عموداً + Trigger): يضم `draft_status (int)` مع `uq_single_open_company_foundation_draft` و`trg_prevent_terminal_draft_mutation`. **الملاحظات:** يشترط `tax_number` وتاريخ انتهاء في `CHECK` متناقض أحياناً، ويربط بـ `verification_documents`؛ ورسالة الـ Trigger تستخدم `final-rejected` الممنوعة في `CONF-06` (`UM-REVIEW-09`).
3. **`user_management.transport_company_licenses`** (`11` عموداً): يمثل سجل الأهلية المستقل لكل `(profile, activity_kind)` مع `uq_single_current_activity_license` و`active_effective_version_id` و`latest_approved_version_id`. **الملاحظات:** بنية فصل `Authorization` عن `Version` متوافقة مع `UM-REVIEW-09`, لكنها تستخدم `int` للحالات وتفتقر لأعمدة فترة السماح `14` يوماً والتنبيهات `30d/7d` (`CONF-04`) وأعمدة التتبع مع نسخة التأسيس (`UM-REVIEW-11`).
4. **`user_management.transport_company_license_versions`** (`18` عموداً + `GiST` + Trigger): يفرض عدم تداخل فترات السريان عبر `EXCLUDE USING gist (..., daterange(effective_from, COALESCE(effective_to, 'infinity'::date), '[]')) WHERE (is_current = true)` (`UM-REVIEW-09-AC-02`)، وتفرد `source_draft_id`/`source_verification_request_id`, وحقول النطاق الجغرافي (`geographic_scope_type`, `authorized_governorates[]` — `UM-REVIEW-15`), و`trg_prevent_new_legacy_license_version`. **الملاحظات:** يفتقر لمرجع `issuing_authority_id` (`UM-REVIEW-10`) و`submitted_against_foundation_version` (`UM-REVIEW-11`), ويربط بـ `verification_documents` (`INT-CONF-01`).
5. **`user_management.transport_company_license_version_documents`** (`5` أعمدة): أرشيف وثائق كل إصدار ترخيص معتمد (`ON DELETE RESTRICT` لـ `verification_documents`)؛ يُحوّل في الهدف الموحد ليربط بـ `profile_documents`.
6. **`user_management.transport_company_license_drafts`** (`21` عموداً + Trigger): مسودة طلب/تجديد الترخيص لكل نشاط (`uq_single_open_company_license_draft`)؛ يجب توحيدها مع إزالة فرض الإدخال اليدوي لأرقام وتواريخ الوثائق من المستخدم (`CONF-01` / `DEC-DOC-001`) واستبدال `verification_documents` بـ `profile_documents`.
7. **`user_management.transport_company_license_draft_documents`** (`8` أعمدة): مرفقات مسودة الترخيص مع `uq_single_current_primary_certificate_per_draft`؛ يدمج في النموذج الموحد مع `profile_documents`.

#### المسار E.2 — جداول المكاتب التاريخية المكررة (`4` جداول) ← **`Drop from Greenfield`** *(كمسار مستقل للمكتب؛ تُدمج خصائصها المعتمدة في `TransportPartner` الموحد عند تفعيله `Post-V1`)*
8. **`user_management.transport_office_profiles`** (`33` عموداً): كرر وجود ملف موازٍ للشركة، لكنه احتوى ميزات معتمدة غابت عن جدول الشركة: `entity_legal_nature`, `foundation_verified_version`, والوثائق الخمس المعتمدة لـ `TransportPartner` في اليمن (`DEC-PRT-001 #1` / `CONF-03`: `approved_commercial_registry_document_id`, `approved_chamber_card_document_id`, `approved_formation_document_id`, `approved_authorization_document_id` + البطاقة الضريبية). **التعامل المستهدف:** إسقاط الجدول المستقل ونقل الحقول المعتمدة إلى الكيان الموحد `transport_partner_profiles` (مع احترام تعدد المنشآت للشخص الواحد `DEC-PRT-001 #4` و`DEC-DOC-001`).
9. **`user_management.transport_office_activity_authorizations`** (`17` عموداً): نموذج موازٍ لـ `transport_company_licenses` باستخدام حالات نصية (`NotApproved`/`Approved`/`Suspended`/`Revoked`) وأعمدة `foundation_change_review_recommended`, `last_reviewed_foundation_version`, `governance_admin_id`. **التعامل المستهدف:** إسقاط الجدول المستقل ودمج أعمدة حوكمة تغييرات المنشأة (`UM-REVIEW-11`) في جدول تراخيص `TransportPartner` الموحد.
10. **`user_management.transport_office_activity_license_versions`** (`22` عموداً): نسخة موازية دون `GiST` أو حقول النطاق الجغرافي المتعددة (`authorized_governorates`), لكنها احتفظت بـ `issuing_authority_id` (`UM-REVIEW-10`) و`submitted_against_foundation_version` (`UM-REVIEW-11`). **التعامل المستهدف:** إسقاط الجدول المستقل ونقل `issuing_authority_id` و`submitted_against_foundation_version` إلى جدول إصدارات `TransportPartner` الموحد.
11. **`user_management.transport_office_license_drafts`** (`10` أعمدة): مسودة بنموذج `license_payload (jsonb)` موازية لـ `transport_company_license_drafts`. **التعامل المستهدف:** إسقاط الجدول المكرر والاعتماد على مسودة ترخيص موحدة لـ `TransportPartner` عند تفعيله `Post-V1`.

---

### المجموعة F — الوثائق والرفع والتقاطات التحقق واستلام `Administration` (`6` جداول)

#### 5.25 `user_management.profile_documents` ← **`Defer Post-V1`** *(المرجع الوحيد المعتمد للوثائق عند فتح المسارات؛ يتطلب إصلاحات جوهرية)*
- **الأعمدة (`15`, `0` صفوف):** `id (PK)`, `user_profile_id (FK CASCADE)`, `document_type (varchar(50))`, `file_name`, `mime_type`, `file_size_bytes (bigint)`, `storage_path`, `sha256_hash (varchar(64))`, `document_number`, `issue_date`, `expiry_date`, `document_status (DEFAULT 'Uploaded')`, `rejection_reason`, `created_at_utc`, `updated_at_utc`.
- **العيوب (`DEF-027`):**
  1. فهرس `ix_profile_documents_user_profile_id_document_type_active` (`UNIQUE (user_profile_id, document_type) WHERE document_status <> 'Superseded'`) لا يتضمن `owner_entity_type / owner_entity_id`, مما **يمنع** مالك أكثر من منشأة `TransportPartner` (`DEC-PRT-001 #4`) أو تراخيص متعددة من رفع سجل تجاري ثانٍ!
  2. يفتقر إلى قيد `CHECK (file_size_bytes > 0 AND file_size_bytes <= 15728640)` (`15 MiB` وفق `UM-REVIEW-13`)، وقيود `CHECK` على `document_status` وطول `sha256_hash (= 64)`.
  3. في `CAND-001` (`V1`) لا توجد مرفقات وثائق؛ لذا يُؤجل إنشاؤه التنفيذي لما بعد `V1` بوصفه المخزن الموحد بديلاً عن `verification_documents`.

#### 5.26 `user_management.verification_documents` ← **`Drop from Greenfield`**
- **الأعمدة (`8`, `0` صفوف):** `id (PK)`, `owner_user_id`, `storage_path`, `original_file_name`, `content_type`, `file_size_bytes`, `sha256_checksum`, `created_at_utc`.
- **السبب (`UM-REVIEW-13`, `INT-CONF-01`, `DEF-027`):** جدول إرثي متعارض كان يخدم `TransportCompany` بحد `10 MiB` وبث `HMAC Presigned URL` الملغى؛ نصت المواصفة المعتمدة (`INT-CONF-01`) صراحة على إزالته وتوحيد كل المستندات على `profile_documents` (`15 MiB` + `/stream`).

#### 5.27 `user_management.document_upload_operations` ← **`Defer Post-V1`** *(مع إزالة أعمدة `Lease`)*
- **الأعمدة (`34`, `0` صفوف):** يتتبع عملية رفع الملفات المؤقتة ثم نقلها وتعويضها (`status`, `retry_count`, `next_retry_at_utc`, `lease_owner`, `lease_expires_at_utc`, `concurrency_version`, إلخ).
- **العيوب (`DEF-026`):** يضم `lease_owner` و`lease_expires_at_utc` بالمخالفة لقرار **`UM-REVIEW-16`**, ويحفظ `account_type` دون `CHECK`، كما يتبع مسار رفع الوثائق المؤجل لما بعد `V1`.

#### 5.28 `user_management.verification_snapshots` ← **`Defer Post-V1`** *(مع تصحيح `AD-051`)*
- **الأعمدة (`8`, `0` صفوف):** `id (PK)`, `user_profile_id (FK CASCADE)`, `submission_number`, `account_type`, `snapshot_data_payload (jsonb)`, `snapshot_sha256`, `captured_at_utc`, `draft_subject_type`.
- **العيوب (`DEF-025`):** قيد `ck_verification_snapshots_valid_draft_subject_type` يفرض **`12` قيمة قديمة** تتضمن `IndividualMerchantCommercial`, `CompanyMerchantCommercial`, `TransportOfficeFoundation`, `TransportOfficeCargoOfficeLicense`, `TransportOfficeCargoAgencyLicense`, `TransportCompanyFoundation`, `TransportCompanyLicense` بالمخالفة لـ `AD-051` و`IDENTITY-TAXONOMY-01`؛ كما يغيب `CHECK` عن `account_type` و`UNIQUE (user_profile_id, draft_subject_type, submission_number)`، وبروتوكول التحقق والمراجعة كله خارج نطاق `CAND-001/CAND-002/ADM-001`.

#### 5.29 `user_management.verification_snapshot_documents` ← **`Defer Post-V1`**
- **الأعمدة (`11`, `0` صفوف):** تجميد بيانات المستندات داخل اللقطة (`snapshot_id FK CASCADE`, `document_id`, `document_type`, `storage_path`, `sha256_hash`, `expiry_date`, `captured_at_utc`, `file_name`, `file_size_bytes`, `mime_type`).
- **التصحيح عند التفعيل:** تغيير حذف `snapshot_id` إلى `ON DELETE RESTRICT` وربط `document_id` بـ `profile_documents(id) ON DELETE RESTRICT`.

#### 5.30 `user_management.verification_requests` ← **`Defer Post-V1`** *(مع إصلاح `AD-051` و`UM-REVIEW-16`)*
- **الأعمدة (`23`, `0` صفوف):** طلبات التحقق المرسلة من `UserManagement` إلى `Administration` (`ingestion_status`, `ingestion_case_id`, `ingestion_attempt_count`, `ingestion_lease_owner`, `ingestion_lease_expires_at_utc`, `draft_subject_type`, `concurrency_version`, `snapshot_id`).
- **العيوب (`DEF-025`, `DEF-026`, `DEF-028`):**
  1. `ck_verification_requests_valid_draft_subject_type` يفرض القيم الـ `12` الإرثية ذاتها (التناظر المباشر مع `DEF-012` في `administration.verification_cases`).
  2. يحتوي `ingestion_lease_owner` و`ingestion_lease_expires_at_utc` بالمخالفة لـ `UM-REVIEW-16` (`ADM-07-03`: الاعتماد على `FOR UPDATE SKIP LOCKED` + `IdempotencyKey` فقط دون `Lease`).
  3. علاقة `snapshot_id` (`ON DELETE CASCADE`) يجب أن تكون `ON DELETE RESTRICT`؛ والجدول كله خاص بمسارات التوثيق ما بعد `V1`.

---

### المجموعة G — الكتالوجات وسجل التدقيق (`3` جداول)

#### 5.31 `user_management.company_legal_form_catalog` ← **`Defer Post-V1`** *(مع سد فجوة `UM-REVIEW-14`)*
- **الأعمدة (`13`) والبيانات الحية (`6` صفوف مفحوصة مباشرة في `hamoola_dev`):**
  - `LimitedLiabilityCompany` (`شركة ذات مسؤولية محدودة`, order `1`, `allows_combined=t`, `requires_custom=f`, `requires_manual=f`, `req=["ArticlesOfAssociation","Bylaws"]`)
  - `JointStockCompany` (`شركة مساهمة`, order `2`, `req=["ArticlesOfAssociation","Bylaws"]`)
  - `GeneralPartnership` (`شركة تضامن`, order `3`, `req=["ArticlesOfAssociation"]`, `opt=["Bylaws"]`)
  - `LimitedPartnership` (`شركة توصية بسيطة`, order `4`, `req=["ArticlesOfAssociation","Bylaws"]`)
  - `PartnershipLimitedByShares` (`شركة توصية بالأسهم`, order `5`, `req=["ArticlesOfAssociation","Bylaws"]`)
  - `OtherRegisteredLegalForm` (`شكل قانوني آخر مثبت في السجل التجاري`, order `6`, `allows_combined=t`, **`requires_custom=t`**, **`requires_manual=t`**, `req=["OtherFormationDocument"]`, `opt=["ArticlesOfAssociation","Bylaws"]`)
- **التحليل (`UM-REVIEW-14`, `DEF-030`):** هو الجدول الوحيد ببيانات بذرية حية في `user_management`، لكنه يفتقر حالياً إلى ربط الأهلية بالنشاط (`SoleProprietorship` مقابل الشركات حسب السند القانوني) كما قررت `UM-REVIEW-14`، ويخدم `CommercialShipper` المسجل قانونياً و`TransportPartner` (مؤجلين عن `CAND-001 V1`، أو يُفعل مع `CommercialShipper` حسب `PO-GDB02-01`).

#### 5.32 `user_management.transport_license_issuing_authority_catalog` ← **`Defer Post-V1`**
- **الأعمدة (`15`, `0` صفوف):** `id`, `code (UNIQUE)`, `authority_name_ar`, `authority_name_en`, `authority_type`, `branch_name`, `governorate_code`, `geographic_scope`, `allowed_governorates_json`, `allowed_activity_kinds_json`, `legal_basis_reference`, `status`, `requires_extra_verification`, `created_at_utc`, `updated_at_utc`.
- **الملاحظات (`UM-REVIEW-10`):** يبدأ فارغاً (بلا بذْر مختلق للفروع)، يشترط `legal_basis_reference NOT NULL` (يلزم `CHECK (btrim(legal_basis_reference) <> '')` و`CHECK` لـ `geographic_scope`/`status`)، ويُدار إدارياً لحالات `TransportPartner` المؤجلة لما بعد `V1`.

#### 5.33 `user_management.transport_license_authority_audit_logs` ← **`Defer Post-V1`**
- **الأعمدة (`8`, `0` صفوف):** `id`, `issuing_authority_id (FK CASCADE)`, `action_type`, `admin_user_id`, `legal_reason`, `before_state_json`, `after_state_json`, `occurred_at_utc`.
- **الملاحظات:** يجب تحويل `FK` إلى **`ON DELETE RESTRICT`** لحماية سجل التدقيق التاريخي ومنع حذفه تبعيّاً، وتأجيله مع كتالوج الجهات لمرحلة `TransportPartner`.

---

## 6. المجموعة A — المراجعة العميقة لدورة التسجيل والعمليات (`RegistrationProcesses` & `RegistrationOperations`)

تحقق هذه الفقرة البنود الـ `13` المطلوبة بصورة محددة:

1. **دورة حياة التسجيل وحالاتها وانتقالاتها (`CAND-001 Q5.1`):**
   - الحالات العشر في `ck_registration_processes_valid_status` مطابقة في نصها لـ `Q5.1` (`PendingVerification`, `Verified`, `PendingIdentityCreation`, `IdentityCreated`, `PendingProfileCreation`, `RetryPending`, `Completed`, `Failed`, `Cancelled`, `Expired`).
   - الحالات النهائية الأربع هي `Completed`, `Failed`, `Cancelled`, `Expired`. أما `RetryPending` فحالة استرداد غير نهائية (`DEC-EVO-01.4`) ولا تتحول تلقائياً إلى `Failed` عند استنفاد المحاولات الخمس المجدولة (`1, 5, 15, 30, 60` دقيقة).
   - **فجوة قاعدة البيانات:** لم تُضبط العلاقات الشرطية بين الحالة والأعمدة الأخرى، مثل: `status = 'Completed' => identity_user_id IS NOT NULL` و`status IN ('PendingVerification','Verified','PendingIdentityCreation') => next_retry_at_utc IS NULL`.
2. **ثبات `PrimaryIntent` (`account_type`):**
   - محفوظ في `user_management.registration_processes.account_type` و`user_profiles.account_type` بالقيم الثلاث الحصرية `('Shipper', 'Driver', 'TransportPartner')` ومحمي في القاعدة بالـ Trigger `prevent_account_type_mutation()`.
   - يجب إضافة `SET search_path = pg_catalog` إلى `prevent_account_type_mutation()` في `Greenfield` (`DEF-028`).
3. **قنوات التسجيل المسموحة (`Q2.1`, `Q2.3`, `IDENTITY-TAXONOMY-01`):**
   - القنوات المسموحة هي حصراً: `Mobile`, `WebPlatform`, `PartnerWeb`. (`AdminWeb` مرفوض، والقيم التاريخية `CompanyWeb`/`OfficeWeb`/`TransportCompanyWeb`/`WebPortal` ملغاة).
   - **تصحيح إلزامي في `Greenfield` (`DEF-002`):** تحويل `registration_channel` من `NULL` إلى `NOT NULL` وفرض المصفوفة في قاعدة البيانات:
     - `Shipper` ↔ `('Mobile', 'WebPlatform')`
     - `Driver` ↔ `('Mobile')`
     - `TransportPartner` ↔ `('PartnerWeb')`
4. **تغيير رقم الهاتف دون عمود علاقة سابق (`Q4.2`, `Q7.2`, `DEF-002`):**
   - عند استبدال محاولة `PendingVerification` بسبب تغيير رقم الهاتف، تُغلق العملية السابقة كـ `Cancelled` مع مسح بيانات الوصول وتوثيق السبب في `last_error`، ثم تُنشأ عملية تسجيل جديدة بمعرف `registration_binding_id` مستقل.
   - يُدرج `PreviousRegistrationBindingId` برمجياً ضمن بصمة `Idempotency-Key` وفق `CAND-001/G3-04`؛ ولا يُنشأ عمود `previous_registration_binding_id` أو `Self-FK` أو فهرس له في `V1`.
   - **حالة القرار:** `PO-GDB02-02` حُسم — Owner Approved؛ القرار السابق في `CAND-001` نافذ ولا توجد فجوة تتطلب إضافة علاقة فيزيائية.
5. **`last_activity_at_utc` (`Q5.3 §6`, `DEF-002`):**
   - مفقود تماماً في `registration_processes`. استخدام `updated_at_utc` بدلاً عنه يخلط بين نبضة التصفح (`Heartbeat` كل `20s`) وآخر انتقال رسمي لحالة العملية. لذا يوصى بإضافة `last_activity_at_utc timestamptz NOT NULL` تُهيأ عند الإنشاء بـ `created_at_utc` وتُحدّث فقط بنبضة النشاط أو التفاعل الصريح.
6. **قواعد انتهاء التسجيل وخمول الويب (`WebRegistrationIdleTimeout` — `Q5.3`):**
   - قبل `ApplicationUser`: انتهاء العملية (`30m`) وانتهاء رمز الوصول (`30m`) وانتهاء `VerificationProof` (`10m` في `Verified` / `PendingIdentityCreation`).
   - خمول الويب في `WebPlatform` (`ShipperWeb`) و`PartnerWeb` فقط (دون `Mobile`) وداخل حالتي `PendingVerification` و`Verified` فقط: قابل للاستبدال بطلب صريح بعد `60s` من `last_activity_at_utc`، وإغلاق تلقائي إلى `Expired` مع `last_error = 'WebRegistrationIdleTimeout'` بعد `180s`.
   - **نقص موثق:** يفتقد `registration_processes` عمود `registration_process_expires_at_utc timestamptz NOT NULL` الصريح (`created_at_utc + interval '30 minutes'`)؛ ويجب ألا تُمدد نبضات `Heartbeat` الموعد النهائي للمحاولة (`Q5.3 §6 #4`).
7. **`registration_access_token_hash` والوصول المؤقت:**
   - رمز عشوائي `32` بايت يُمرر في `X-Registration-Access-Token` بصلاحية ثابتة `30` دقيقة دون تجديد (`access/refresh` ملغى في `V1`).
   - يُخزن في `registration_operations` مهشماً بـ `HMACSHA256` (`registration_access_token_hash`) ومشفراً بـ `AES-GCM` (`encrypted_registration_access_token`) لإرجاع نفس النتيجة عند إعادة الطلب المتطابق بـ `Idempotency-Key` قبل الانتهاء/الاكتمال.
8. **حقول انتهاء الصلاحية ومسح بيانات الوصول عند الحالة النهائية (`DEF-003`):**
   - تُلزم `Q5.3` و`Q6.1` و`Q7.2` بمسح بيانات الوصول (`registration_access_token_*`) وإثبات التحقق المشفر (`encrypted_verification_proof`) بمجرد الوصول لحالة نهائية (`Completed`, `Failed`, `Cancelled`, `Expired`) أو استهلاك الإثبات، دون حذف سجل `registration_operations` أو مفتاح `IdempotencyKey`.
   - في `hamoola_dev`، فرض `NOT NULL` على `registration_access_token_hash` و`token_encryption_key_version` و`registration_access_token_expires_at_utc` **يمنع** تفريغها (`= NULL`) عند الإغلاق (`DEF-003`)! التصحيح: جعلها `NULL`able مع قيد اتساق `CHECK` يضمن حضورها معاً ما دامت نشطة وخلوها معاً بعد المسح.
   - كذلك في `hamoola_dev`، فرض `NOT NULL` على `idempotency_expires_at_utc` يتعارض مع بقاء `RetryPending` حيةً إلى ما بعد `24` ساعة؛ والتصحيح جعل `idempotency_expires_at_utc NULL` ما دامت العملية غير نهائية وتعيينه إلى `>= terminal_at + 24h` فقط عند دخول حالة نهائية (`Q5.2`).
9. **`idempotency_key` ونوعه ونطاق تفرده (`Q5.2`, `G2-07`, `G2-08`, `DEF-003`):**
   - يُرسل حصراً في HTTP Header باسم `Idempotency-Key` (ولا يُوضع في Body). وقد حُسم في `PO-GDB02-03` إلزام عقد API بصيغة `UUIDv4` لجميع العملاء، وتخزين المفتاح كـ PostgreSQL `uuid PK`؛ لذلك لا تُقبل مفاتيح نصية عامة. كما يلزم توثيق شامل لبصمة الطلب التي تشمل: `PrimaryIntent`, `FullName` المطبّع, `PhoneNumber (E.164)`, `TermsAccepted`, `TermsVersion`, `ClientChannel`, و`PreviousRegistrationBindingId`، مع `409 IdempotencyConflict` عند اختلافها.
10. **التعامل مع `Retry` و`RetryPending` (`Q5.4`, `DEC-EVO-01.4`):**
    - جدول المحاولات الخمس (`1, 5, 15, 30, 60` دقيقة) عبر `RegistrationProfileRetryService` لا يُنشأ `ApplicationUser` ثانياً إذا كان `identity_user_id IS NOT NULL`، بل يتحقق تحت القفل المشترك من عدم وجود `user_profiles(user_id)` ويكمله بصورة `Idempotent`.
    - إضافة `UNIQUE (identity_user_id) WHERE identity_user_id IS NOT NULL` و`UNIQUE (provisioning_request_id)` على `registration_processes` تُحصّن هذا الضمان في مستوى PostgreSQL نفسه.
11. **منع تكرار التسجيل والعمليات تحت التزامن:**
    - يعتمد التزامن الحقيقي بين نسخ Backend المتعددة على أقفال PostgreSQL الذرية أحادية الاتجاه (`UM:IDEMPOTENCY -> UM:BINDING -> IDN:OTP_PHONE -> IDN:BINDING` — مفاتيح `SHA-256` 64 بت في التطبيق بدل `hashtext()`، وفق `G3-02`), والفريدة `PK_registration_operations (idempotency_key)`, وعدم السماح بإعادة فتح أو تكرار الإنشاء إذا اختلفت البصمة.
12. **علاقات التسجيل مع `Identity`:**
    - صفر `Cross-Schema FKs` (`ADR-DB-06`).
    - الجسور المنطقية الوحيدة عبر عقود `BuildingBlocks/Contracts/Identity` هي: `registration_binding_id`, `provisioning_request_id`, `identity_user_id` (`users.id`), مع وساطة مؤقتة مشفرة لـ `VerificationProof` في `registration_operations` تُمسح فور الاستهلاك/الإبطال.
    - بعد نجاح `OTP` لرقم مسجل مسبقاً (`AccountAlreadyExistsAfterOtp` — `G2-02`)، يغلق `UserManagement` العملية بحالة `Failed` ولا يستدعي `ProvisionAsync`.
13. **أثر قرار `GDB-01` المعتمد بحفظ استرداد `DeviceSecretToken` الأولي في `Identity` فقط (`DEF-007` + قرار المالك #3):**
    - حُسمت الملكية والموضع نهائياً في `GDB-01` (`2026-12-11`): يحتفظ `identity.provisioning_requests` وحده بالنسخة المشفرة للاسترداد خلال دقيقتين (`2m`)، و**يُمنع** الاحتفاظ بنسخة مكررة في `UserManagement`.
    - **الأثر المباشر على `user_management.registration_operations`:** يُحذف من تصميم `Greenfield` الأعمدة الثلاثة التالية من `registration_operations`:
      - `encrypted_initial_device_secret`
      - `initial_device_secret_expires_at_utc`
      - `initial_device_secret_key_version`
    - **العمل التكاملي المفتوح لـ `GDB-06` (وليس خياراً لإعادة نقل الملكية):** التحقق في `GDB-06` من تسلسل إرجاع/استرداد `DeviceSecretToken` عند إعادة طلب `/registrations/{id}/complete` ضمن نافذة الدقيقتين (`2m`) عندما تعيد `IIdentityAccountProvisioning` (أو استعلام `ProvisioningRequest`) القيمة من `Identity` عند تطابق `RegistrationBindingId`, `RegistrationAccessToken` الصالح, و`DeviceId` دون الحاجة إلى عمود تخزين مكرر في `UserManagement`، وكذلك التحقق من صيغة وتطبيع وتمرير معرّف تثبيت المتصفح غير الفارغ لقناتي `WebPlatform` و`PartnerWeb` وتطابقه مع `Identity` عند إنشاء الجهاز الموثوق واسترداد السر الأولي (`GDB-06`).

---

## 7. المجموعة B — مراجعة `UserProfile` وحدود البيانات البشرية والمسودات

1. **مبدأ `AD-047` و`DEC-EVO-01.3` في `user_profiles`:**
   - إنسان واحد = حساب واحد في `identity.users` = صف واحد في `user_management.user_profiles` (محمي بقيد `UNIQUE (user_id)`).
   - عند إتمام `CAND-001` يُنشأ `user_profiles` الأساسي فقط (`id`, `user_id`, `full_name`, `account_type`, `created_at_utc`, `updated_at_utc`)، ويُمنع إنشاء أي صف في الجداول التخصصية (`DEC-EVO-01.3`) أو الإنشاء التلقائي من خدمات رفع الوثائق (`DEC-EVO-01.6`).
2. **فصل التمثيل الأولي عن `KYC` والـ `Legacy`:**
   - الاسم الأولي المدخل في التسجيل (`full_name`) يظل في `user_profiles`؛ بينما الاسم الرباعي المشتق من بطاقة الهوية بعد التوثيق (`DEC-USER-001.1`) وبيانات `official_identity_payload` ومخرجات المراجعة لا تنتمي إلى التسجيل الأولي، كما تُسقط أعمدة `verification_status` / `verified_version` / `approved_at_utc` بوصفها Legacy (`DEC-EVO-02.4.C1..C3`, `CONF-08`).
   - وفق اعتماد المالك `PO-GDB02-04`، يبقى `is_identity_approved` في `user_profiles` وفق `DEC-EVO-02.2`؛ وتُعزل بيانات الهوية الرسمية التفصيلية (`official_identity_payload`, `official_identity_version`) إلى كيان الهوية الشخصية، ويرتبط `approved_identity_snapshot_id` بلقطة الهوية المعتمدة دون تكرار حالة الاعتماد.
   - لذلك يتضمن `user_profiles` في Greenfield V1 الأعمدة الأساسية الستة (`id`, `user_id`, `full_name`, `account_type`, `created_at_utc`, `updated_at_utc`) إضافة إلى `is_identity_approved` وفق عقد مصدر الحقيقة المعتمد؛ ولا يحتوي أعمدة KYC التفصيلية أو أعمدة Legacy.
3. **إلغاء `ProfileType` نهائياً:**
   - تأكيد عدم عودة `ProfileType` أو `ck_user_profiles_profile_type_matches_account` (`DEC-EVO-01.1`).
4. **تفكيك `user_profile_drafts` (`Post-V1`):**
   - منع إعادة بناء "جدول مسودات إلهي (`God Table`)" يخلط مسودة الهوية الشخصية (`90d` تجميد) مع التجاري (`لا تجميد 90d`) ومكتب النقل؛ عند فتح أي مسار مسودة مستقبلاً يأخذ جدوله المستقل الصريح.

---

## 8. المجموعة C — التصميم المستهدف للنموذج التجاري الموحد `CommercialShipper` وحدوده

التزاماً الحرفي بـ **`IDENTITY-TAXONOMY-01` (`2026-12-11`)**، و**`AD-046`**، و**`BACKEND-REBUILD-03`**:

### 8.1 القواعد الحاكمة غير القابلة لإعادة التفاوض
1. **تبعية `PrimaryIntent`:** `CommercialShipper` قدرة/ملف تجاري مرتبط بحساب `UserProfile` ذي **`AccountType = 'Shipper'`** حصراً (محمي في التطبيق ومنطق التكوين بأن لا يُفعّل لـ `Driver` أو `TransportPartner`).
2. **منع الازدواج الممنوع:** يُحظر إنشاء `IndividualCommercialProfile` أو `OrganizationProfile` كملف تجاري مستقل أو إعادة تقسيم `IndividualMerchant` و`CompanyMerchant` أو إضافة نوع رابع إلى `PrimaryIntent`.
3. **تعارض `V1` مع `TransportPartner`:** لا يُفعّل الحساب نفسه قدرات `CommercialShipper` و`TransportPartner` معاً في `V1`.
4. **الملكية المالية الوحيدة (`AD-046`):** المالك المالي هو **`UserProfile` لصاحب الحساب دائماً**، حتى لو كان النشاط التجاري منشأة مسجلة قانونياً؛ لا تملك المنشأة محفظة أو مستحقات منفصلة، وتُحفظ بياناتها القانونية لأغراض التعريف والتحقق والفوترة فقط.
5. **الممثل القانوني الوحيد (`DEC-COM-001`):** صاحب الحساب نفسه هو الممثل القانوني الوحيد لـ `CommercialShipper`. يُمنع منعاً باتاً إضافة أو تسجيل أو دعوة شخص آخر مفوض، ولا يُنشأ جدول ممثلين أو مستند تفويض لشخص آخر.
6. **إزالة قيود النشاط الملغاة (`AD-033..035`):** لا يرتبط `CommercialShipper` بـ `commercial_activity_catalog` أو `merchant_selected_activities`.
7. **جمع الوثائق دون نسخ يدوي (`DEC-CUST-001` #6/#8, `DEC-DOC-001`):** تُرفع وثائق النشاط (مثل السجل التجاري، رخصة مزاولة المهنة، وثيقة الغرفة التجارية، وعقد التأسيس عند انطباقه؛ مع اختيارية الرقم الضريبي عند التقديم)، وتستخرج الإدارة البيانات الرسمية عند الاعتماد.

### 8.2 الكيانات المفاهيمية البديلة الموحدة (`CommercialShipper` Target Model)
بدلاً من الجداول الخمسة القديمة (`individual_merchant_profiles`, `company_merchant_profiles`, `authorized_representatives`, `commercial_activity_catalog`, `merchant_selected_activities`)، يتكون التصميم الموحد من **كيان أساسي واحد + مسودة واحدة عند التفعيل**؛ ولا يوجد كيان ممثل مفوض:

1. **`user_management.commercial_shipper_profiles`** *(بديل موحد لـ `individual_merchant_profiles` + `company_merchant_profiles`)*:
   - **الهوية والربط:** `user_profile_id (uuid PK REFERENCES user_management.user_profiles(id) ON DELETE RESTRICT)` — يضمن علاقة `1:1` مع حساب `Shipper` واحد دون كيان مالي مستقل. *(يُصاحب ذلك بقاء `financial_owner_user_profile_id` مفهوماً ثابتاً مساوياً لصاحب الحساب البشري `user_profile_id` دون محفظة منشأة).*
   - **طبيعة التاجر والبيانات القانونية (فصل التاجر البشري عن الكيان القانوني المسجل داخل النموذج الموحد):**
     - `commercial_registration_mode` *(مثال مفاهيمي: طبيعي بسجل/رخصة فردية مقابل منشأة مسجلة قانونياً — صفة وصفية للتحقق ومطالب الوثائق، **وليست** نوع حساب أو `PrimaryIntent`!)*
     - حقول المنشأة القانونية (عند انطباقها، `Nullable` للتاجر الفردي): `legal_entity_name` (أو `business_name`), `trade_name`, `legal_form_id (FK -> company_legal_form_catalog ON DELETE RESTRICT)` / `other_legal_form_name`, `commercial_registration_number`, `tax_number` *(اختياري عند التقديم)*, `issuing_office`, `registration_date`, `renewal_or_expiry_date`, `registered_capital`, `company_purpose`, `registered_activities_text`.
     - بيانات التواصل والمقر للمنشأة/النشاط: `governorate`, `district`, `registered_address`, `official_email`, `official_phone` (للتعريف والفوترة دون اختلاط برقم دخول المستخدم البشري في `identity.users`).
     - حالة الاعتماد التجاري المفصولة عن حالة الحساب البشري وعن الاعتماد الشخصي (`DEC-CUST-001 #2–3`): `commercial_status` (`NotSubmitted`/`Approved`/`Suspended` أو بوليان+إصدار مرتبط بلقطة `Administration`), `is_commercial_approved (bool NOT NULL DEFAULT false)`, `approved_commercial_snapshot_id (uuid NULL)`, `official_commercial_version (int NOT NULL DEFAULT 0)`, `approved_at_utc`, `created_at_utc`, `updated_at_utc`.
   - **الفهارس والقيود المقترحة:** فهرس غير فريد (أو فريد شرطي موثق بعد التحقق من جواز تعدد سجلات الأفراد/تجددها) على `commercial_registration_number WHERE commercial_registration_number IS NOT NULL`، وعدم فرض قيود تمنع قبول التاجر الفردي بدون `company_purpose`/`registered_capital`/`tax_number`.

2. **`user_management.commercial_shipper_drafts`** *(بديل مستقل لـ `user_profile_drafts.commercial_*`)*:
   - يفصل مسودة النشاط التجاري للشاحن عن مسودة الهوية الشخصية (`90d` تجميد) وعن مسودات `TransportPartner` (`UM-REVIEW-04`, `UM-REVIEW-16 §6.4 #6`).

> **ملاحظة حوكمة `PO-GDB02-01`: اعتمد المالك تأجيل إنشاء `commercial_shipper_profiles` إلى ترحيل ميزة `CommercialShipper` اللاحقة، مع إسقاط جدول الممثلين نهائياً (`DEC-COM-001`).

---

## 9. المجموعة D — مراجعة مسار السائق (`Driver`)

1. **الفصل عن التسجيل (`CAND-001`):** عند تسجيل سائق (`PrimaryIntent = Driver` عبر `Mobile` فقط)، يُنشأ `identity.users` و`user_profiles(account_type='Driver')` فقط؛ ويُمنع إنشاء `driver_profiles` في التسجيل (`DEC-EVO-01.3`).
2. **تصحيح مخالفة `DEC-EVO-03.5` (`DEF-023`):**
   - تُسقط `driver_license_drafts` من `Greenfield` لأن وجود أعمدة منظمة للرخصة (`license_number`, `license_type`, `issue_date`, `expiry_date`, `issuing_authority`) يناقض قرار الفحص البصري الخالي من الـ OCR/الحقول المنظمة (`DEC-EVO-03.5`).
   - عند فتح مسار السائق بعد `V1`, يُعاد بناء `driver_profiles` بدون أعمدة الرخصة النصية/التاريخية؛ وتُحفظ صور الرخصة والوثائق البصرية في `profile_documents` مرتبطة بلقطات المراجعة فقط (`approved_visual_license_snapshot_id` / `is_driver_license_approved`).
3. **نمط العمل ونقل ملكية المركبات (`DRIVER-LIFECYCLE-01..34`, `COMPANY-DRIVER-JOIN-01..07`):**
   - نمطا العمل الحصريان للسائق هما `IndependentDriver` أو `FleetDriver` (`Company Driver` سابقاً)، ولا يجوز الجمع بينهما أو تحويلهما إلى قيمة جديدة في `PrimaryIntent`.
   - `PartnerNetworkMembership` (الانضمام المتاح لشبكة شركاء عند التشغيل) خاص بـ `IndependentDriver` فقط؛ ولا تُنقل ملكية مركبة شركة/شريك نقل إلى السائق في مسار الأسطول.
   - يجب أن يفرق نموذج التفعيل المستقبلي لـ `FleetDriver` بين حالتي الجاهزية: `Verified & Ready for Assignment` و`Trip Execution Ready`.
4. **الحالة في `Greenfield`:** المشروع `Hamoola.DriverManagement` محذوف في `BACKEND-REBUILD-03`؛ لذا تُصنف `driver_profiles` **`Defer Post-V1`** مع التزام إعادة التصميم البصري، وتُسقط `driver_license_drafts` **`Drop from Greenfield`**.

---

## 10. المجموعة E — مراجعة مسار شريك النقل الموحد (`TransportPartner`)

1. **تطبيق `AD-044` و`IDENTITY-TAXONOMY-01`:**
   - شريك النقل كيان موحد يدمج المكاتب والشركات والوكالات (`GeneralCargo`, `RefrigeratedFrozen`, `Containers`, `PetroleumDerivatives`, `HazardousMaterials`, `HeavyExceptionalLoads`, `CargoTransportOffice`, `CargoTransportAgency` — `UM-REVIEW-08`).
   - يُزال الانقسام المزدوج بإسقاط مسار `transport_office_*` المستقل (`4` جداول: **`Drop from Greenfield`**) وبناء تصميم موحد مفاهيمي يُؤجّل تفعيله (`Defer Post-V1`) تحت أسماء `transport_partner_*` (أو إعادة هيكلة عائلة `transport_company_*` السبعة).
2. **الأحكام الوظيفية الواجب دمجها عند تفعيل `TransportPartner` (`Post-V1`):**
   - **تعدد المنشآت (`DEC-PRT-001 #4`):** تغيير العلاقة بين `user_profiles` و`transport_partner_profiles` من `1:1` (`user_profile_id PK`) إلى **`1:N`** (`id uuid PK`, `user_profile_id uuid FK ON DELETE RESTRICT`), حتى يمتلك الشخص الطبيعي أكثر من `OrganizationProfile` ضمن `TransportPartner` مع بقاء `UserProfile` المالك المالي (`AD-046`)، وفصل تعليق ترخيص منشأة عن تعليق الحساب البشري أو منشآت الشخص الأخرى (`DEC-PRT-001 #16`, `UM-REVIEW-01`).
   - **بوابتا الاعتماد (`UM-REVIEW-07`):** جواز إنشاء مسودة المنشأة قبل `Gate 1` (`IsIdentityApproved == true`), ثم فتح تقديم المنشأة وحفظ مسودات التراخيص بعد `Gate 1`, وحظر تقديم طلب الترخيص قبل `Gate 2` (`IsFoundationApproved == true` -> `409 FOUNDATION_APPROVAL_REQUIRED`).
   - **دورة الترخيص والفترة السماحية (`UM-REVIEW-09`, `CONF-04`, `UM-REVIEW-15`):** نقل `GiST` منع التداخل (`EXCLUDE USING gist`), وحفظ `Version` التاريخية غير القابلة للتعديل, وإدراج النطاق الجغرافي (`GeographicScopeType`, `AuthorizedGovernorates[]`), **وإضافة** تنبيهات `30d`/`7d` وفترة السماح `14d` الغائبة عن `transport_company_licenses`, وإزالة تعبير `FinalRejected` من رسالة Trigger التجميد (`CONF-06`), وإضافة `issuing_authority_id` (`UM-REVIEW-10`) و`submitted_against_foundation_version` و`foundation_change_review_recommended` (`UM-REVIEW-11`) القادمة من تجربة `transport_office_*`.
   - **الوثائق الخمس الموحدة (`DEC-PRT-001 #1`, `CONF-03`, `INT-CONF-01`):** ربطها جميعاً بجدول `profile_documents` (`15 MiB` + `/stream`) بدلاً من `verification_documents`.

---

## 11. المجموعة F — مراجعة الوثائق والرفع والتقاطات التحقق واستلام الإدارة

1. **توزيع الملكيات العابرة للموديولات (`BACKEND-REBUILD-03`, `UM-REVIEW-12`):**
   - `Hamoola.UserManagement` يملك: رفع الوثائق الفيزيائية/البيانات الوصفية (`profile_documents`), لقطات التقديم غير القابلة للتعديل (`verification_snapshots` + `verification_snapshot_documents`), وطلبات التقديم (`verification_requests`).
   - `Hamoola.Administration` يملك: `verification_cases`, `verification_cycles` (الممنوع تكرار ترقيمها في `UserManagement` — `UM-REVIEW-12`), وطوابير المراجعين وقراراتهم.
   - يمنع تماماً قيام `PhysicalDocumentStorageService` أو أي خدمة رفع بإنشاء `user_profiles` أو `user_profile_drafts` تلقائياً (`DEC-EVO-01.6` / `CAND-001 Q6.4`).
2. **التوحيد على `profile_documents` (`UM-REVIEW-13`, `INT-CONF-01`, `DEF-027`):**
   - إسقاط `verification_documents` (`Drop from Greenfield`) ومنع أي مسار `HMAC Presigned URL`.
   - عند تفعيل `profile_documents` (`Post-V1`): فرض `CHECK (file_size_bytes > 0 AND file_size_bytes <= 15728640)` (`15 MiB`), وتقييد الفهرس الفريد للوثائق النشطة على `(user_profile_id, owner_entity_type, owner_entity_id, document_type) WHERE document_status <> 'Superseded'` ليسمح بتعدد المنشآت والتراخيص (`DEC-PRT-001 #4`), والالتزام بأن تستخرج الإدارة البيانات الرسمية من الوثائق دون إجبار المستخدم على نسخها يدوياً (`DEC-DOC-001` / `CONF-01`).
3. **تصحيح حزمة استلام الإدارة والتشغيل الخلفي (`DEF-025`, `DEF-026`):**
   - حذف أعمدة `lease_owner` / `lease_expires_at_utc` من `document_upload_operations` و`ingestion_lease_owner` / `ingestion_lease_expires_at_utc` من `verification_requests` التزاماً بـ **`UM-REVIEW-16` (`ADM-07-03`: الاكتفاء بـ `FOR UPDATE SKIP LOCKED` و`IdempotencyKey` دون `Lease`)**.
   - استبدال قوائم `draft_subject_type` الـ `12` القديمة في `verification_snapshots` و`verification_requests` بقيم متوافقة مع `AD-051` (`PersonalIdentity`, `CommercialShipper`, `DriverLicense`, `TransportPartnerFoundation`, `TransportPartnerLicense` إلخ) عند فتح مسارات `KYC`/الكيانات.
   - في `V1` (`CAND-001` / `CAND-002` / `FEAT-ADM-001`): تؤجل هذه الجداول الستة (أو الخمسة بعد إسقاط `verification_documents`) لما بعد `V1`.

---

## 12. المجموعة G — مراجعة الكتالوجات والبيانات المرجعية

| الجدول | الوضع في `hamoola_dev` | القيمة الوظيفية في `V1` vs `Post-V1` | التوصية في `Greenfield` |
|---|---|---|---|
| `company_legal_form_catalog` | `6` صفوف نشطة (`LLC`, `JSC`, `GeneralPartnership`, `LimitedPartnership`, `PartnershipLimitedByShares`, `OtherRegisteredLegalForm`) | يخدم المنشآت القانونية المسجلة (`CommercialShipper` المسجل قانونياً و`TransportPartner`), ولا يُستخدم في التسجيل الأولي `CAND-001` | **`Defer Post-V1`** *(أو يُفعّل إذا أدرج `CommercialShipper` في أساس `V1` حسب `PO-GDB02-01`) مع وجوب إضافة ربط الأهلية بالأنشطة وفق `UM-REVIEW-14` (`SoleProprietorship` حسب السند القانوني)* |
| `commercial_activity_catalog` | `0` صفوف | ملغى بـ `AD-033..035` (`UM-REVIEW-06`/`08`/`17`) | **`Drop from Greenfield`** *(مع حذف `merchant_selected_activities`)* |
| `transport_license_issuing_authority_catalog` | `0` صفوف | يخدم تراخيص `TransportPartner` (`UM-REVIEW-10`), يبدأ فارغاً ويشترط `legal_basis_reference` | **`Defer Post-V1`** *(مع قيد عدم خلو `legal_basis_reference` وصلاحيات إدارية محصورة)* |
| `transport_license_authority_audit_logs` | `0` صفوف | أثر تدقيق تعديلات كتالوج جهات الإصدار | **`Defer Post-V1`** *(مع تغيير `FK` من `CASCADE` إلى `ON DELETE RESTRICT`)* |

*(ملاحظة `DEF-017` — جدول الشروط والأحكام):* لا يوجد جدول `terms_versions` في `hamoola_dev` وتُحفظ `terms_version` كنص داخل `registration_processes` مع استرجاع `"2026.1"` عبر إعدادات الخدمة. **حُسم PO-GDB02-04 بإنشاء `user_management.terms_versions`** كمصدر حقيقة لإصدارات الشروط ونصوصها وحالة تفعيلها؛ ولا يُفعل `2026.1` قبل اعتماد نصه القانوني وفق `DCL-C1-01`. لا يُعد هذا القرار اعتماداً للنص القانوني ولا إذناً بتنفيذ DDL قبل GDB-12.

---

## 13. مصفوفة التصنيف النهائي الكاملة للجداول الـ `33`

| # | الجدول الفعلي في `hamoola_dev` | الموديول المالك | التصنيف في `Greenfield` | المسار / الجدول المستهدف والسبب الموثق |
|---:|---|---|---|---|
| 1 | `registration_processes` | `UserManagement` | **`Keep / Correct`** | يبقى أساس `CAND-001` مع تصحيح `phone_number_e164`/`registration_channel` (`NOT NULL` + مصفوفة التوافق), `last_activity_at_utc`, `registration_process_expires_at_utc`, فهارس `UNIQUE` لـ `provisioning_request_id`/`identity_user_id`, وإزالة `device_id DEFAULT ''` وفرض `CHECK (btrim(device_id) <> '')` |
| 2 | `registration_operations` | `UserManagement` | **`Keep / Correct`** | يبقى أساس `IdempotencyKey` في `CAND-001`؛ **إسقاط الأعمدة الـ 3 للسر الأولي** (`GDB-01 #3`)؛ وتصحيح `NOT NULL` على حقول التوكن و`idempotency_expires_at_utc` (`DEF-003`) + `ON DELETE RESTRICT` |
| 3 | `__EFMigrationsHistory` | `UserManagement` | **`Keep / Correct`** | بداية نظيفة بسلسلة ترحيلات `Greenfield` الخاصة بـ `UserManagementDbContext` فقط |
| 4 | `user_profiles` | `UserManagement` | **`Refactor / Consolidate`** | نواة `V1`: الأعمدة الأساسية الستة مع `is_identity_approved` كمصدر الحقيقة وفق `DEC-EVO-02.2`؛ **إسقاط** أعمدة Legacy (`verification_status`, `verified_version`, `approved_at_utc`) وعزل `official_identity_payload` و`official_identity_version`؛ ربط `approved_identity_snapshot_id` بكيان/لقطة الهوية دون حالة مكررة (`PO-GDB02-04`) |
| 5 | `company_merchant_profiles` | `UserManagement` | **`Refactor / Consolidate`** | يُصمم بديله الموحد **`commercial_shipper_profiles`** الشامل للفردي والمنشأة القانونية (`IDENTITY-TAXONOMY-01`, `AD-046`) دون تقسيم ودون قيود نشاط (`AD-033..035`)؛ توقيت التفعيل في `PO-GDB02-01` |
| 6 | `authorized_representatives` | `UserManagement` | **`Drop from Greenfield`** | لا يُنشأ بديل له؛ صاحب حساب `CommercialShipper` هو الممثل القانوني الوحيد، ويُمنع تفويض شخص آخر (`DEC-COM-001`) |
| 7 | `user_profile_drafts` | `UserManagement` | **`Defer Post-V1`** | مؤجل لما بعد `CAND-001 V1` مع تفكيك إلزامي للمزج الرباعي إلى مسودات متخصصة (`DEF-024`) |
| 8 | `individual_profiles` | `UserManagement` | **`Defer Post-V1`** | خاص بمخرجات `KYC` (`CAND-005`) مع معالجة التكرار مع `official_identity_payload` |
| 9 | `driver_profiles` | `Driver` *(خارج V1)* | **`Defer Post-V1`** | محذوف مشروعه في `BACKEND-REBUILD-03`؛ ويتطلب قبل التفعيل حذف حقول الرخصة النصية/التاريخية لمخالفة `DEC-EVO-03.5` (`DEF-023`) وإضافة `WorkMode` |
| 10 | `transport_company_profiles` | `TransportPartner` *(خارج V1)* | **`Defer Post-V1`** | مؤجل لما بعد `V1` (`BACKEND-REBUILD-03`) ويُعاد بناؤه كـ `transport_partner_profiles` (`1:N` مع `UserProfile`, `profile_documents`, `CONF-03`) |
| 11 | `transport_company_foundation_drafts` | `TransportPartner` *(خارج V1)* | **`Defer Post-V1`** | مؤجل ويُعمم لـ `transport_partner_foundation_drafts` مع إزالة نص `final-rejected` (`CONF-06`) |
| 12 | `transport_company_licenses` | `TransportPartner` *(خارج V1)* | **`Defer Post-V1`** | مؤجل ويُعمم لـ `transport_partner_licenses` مع إضافة `14d` سماح وتنبيهات `30d/7d` وحوكمة تغيير المنشأة (`CONF-04`, `UM-REVIEW-11`) |
| 13 | `transport_company_license_versions` | `TransportPartner` *(خارج V1)* | **`Defer Post-V1`** | مؤجل ويُعمم مع الحفاظ على `GiST` والنطاق الجغرافي وإضافة `issuing_authority_id` (`UM-REVIEW-10`) وربطه بـ `profile_documents` |
| 14 | `transport_company_license_version_documents` | `TransportPartner` *(خارج V1)* | **`Defer Post-V1`** | مؤجل ويُربط بـ `profile_documents` (`INT-CONF-01`) |
| 15 | `transport_company_license_drafts` | `TransportPartner` *(خارج V1)* | **`Defer Post-V1`** | مؤجل ويُزال إلزام النسخ اليدوي للوثائق (`CONF-01` / `DEC-DOC-001`) |
| 16 | `transport_company_license_draft_documents` | `TransportPartner` *(خارج V1)* | **`Defer Post-V1`** | مؤجل ويُربط بـ `profile_documents` (`INT-CONF-01`) |
| 17 | `profile_documents` | `UserManagement` | **`Defer Post-V1`** | المخزن الموحد المستهدف للوثائق (`15 MiB` + `/stream`), مؤجل لأن `CAND-001` لا يرفع وثائق، مع وجوب إصلاح نطاق الفهرس الفريد (`DEF-027`) |
| 18 | `document_upload_operations` | `UserManagement` | **`Defer Post-V1`** | مؤجل مع وجوب حذف `lease_owner`/`lease_expires_at_utc` (`UM-REVIEW-16` / `DEF-026`) |
| 19 | `verification_snapshots` | `UserManagement` | **`Defer Post-V1`** | مؤجل مع استبدال قيد القيم الـ `12` الإرثية بقيم `AD-051` (`DEF-025`) |
| 20 | `verification_snapshot_documents` | `UserManagement` | **`Defer Post-V1`** | مؤجل مع ربطه بـ `profile_documents` وتعديل `CASCADE` إلى `RESTRICT` |
| 21 | `verification_requests` | `UserManagement` | **`Defer Post-V1`** | مؤجل مع إزالة `ingestion_lease_*` (`UM-REVIEW-16`) واستبدال قيد القيم الـ `12` (`AD-051`) |
| 22 | `company_legal_form_catalog` | `UserManagement` | **`Defer Post-V1`** | يحتوي `6` صفوف حية صالحة مبدئياً؛ مؤجل مع مسار المنشآت القانونية (ما لم يُعتمد تفعيل `CommercialShipper` في `V1` عبر `PO-GDB02-01`) مع مصفوفة `UM-REVIEW-14` |
| 23 | `transport_license_issuing_authority_catalog` | `TransportPartner` *(خارج V1)* | **`Defer Post-V1`** | يبدأ فارغاً (`UM-REVIEW-10`), مؤجل لمرحلة `TransportPartner` |
| 24 | `transport_license_authority_audit_logs` | `TransportPartner` *(خارج V1)* | **`Defer Post-V1`** | مؤجل مع تحويل `FK` إلى `ON DELETE RESTRICT` |
| 25 | `individual_merchant_profiles` | `UserManagement` | **`Drop from Greenfield`** | مدمج وملغى بـ `IDENTITY-TAXONOMY-01` لصالح `commercial_shipper_profiles` (`DEF-010`) |
| 26 | `commercial_activity_catalog` | `UserManagement` | **`Drop from Greenfield`** | ملغى بـ `AD-033..035` وممنوع ربطه بـ `TransportPartner` (`UM-REVIEW-08`/`17`, `0` صفوف) |
| 27 | `merchant_selected_activities` | `UserManagement` | **`Drop from Greenfield`** | ملغى بـ `AD-033..035` (`0` صفوف) |
| 28 | `driver_license_drafts` | `Driver` *(خارج V1)* | **`Drop from Greenfield`** | تصميمه الفعلي مبني على حقول رخصة منظمة محظورة بـ `DEC-EVO-03.5` (`DEF-023`) وخارج `V1` |
| 29 | `verification_documents` | `UserManagement` | **`Drop from Greenfield`** | ملغى بصريح `UM-REVIEW-13` / `INT-CONF-01` للتوحيد على `profile_documents` (`15 MiB` + `/stream`) |
| 30 | `transport_office_profiles` | `TransportPartner` *(خارج V1)* | **`Drop from Greenfield`** | مسار الانقسام المكرر الملغى بـ `AD-044`؛ حقوله اليمنية الخمسة و`foundation_verified_version` تُدمج في `transport_partner_profiles` المؤجل |
| 31 | `transport_office_activity_authorizations` | `TransportPartner` *(خارج V1)* | **`Drop from Greenfield`** | مسار الانقسام المكرر الملغى بـ `AD-044`؛ حوكمة التغيير (`UM-REVIEW-11`) تُدمج في `transport_partner_licenses` المؤجل |
| 32 | `transport_office_activity_license_versions` | `TransportPartner` *(خارج V1)* | **`Drop from Greenfield`** | مسار الانقسام المكرر الملغى بـ `AD-044`؛ `issuing_authority_id` و`submitted_against_foundation_version` يُدمجان في `transport_partner_license_versions` |
| 33 | `transport_office_license_drafts` | `TransportPartner` *(خارج V1)* | **`Drop from Greenfield`** | مسار الانقسام المكرر الملغى بـ `AD-044` |

*(تدقيق المجموع بعد اعتماد `DEC-COM-001`: `Keep / Correct = 3` (`#1..#3`), `Refactor / Consolidate = 2` (`#4..#5`), `Defer Post-V1 = 18` (`#7..#24`), `Drop from Greenfield = 10` (يشمل `authorized_representatives` مع الجداول `#25..#33`) ← المجموع **`33` جدولاً**.)*

---

## 14. التصميم المفاهيمي المستهدف لمخطط `user_management` في `Greenfield`

### 14.1 النواة التنفيذية المحددة لدورة `V1` (`CAND-001` — `5` جداول بعد اعتماد `terms_versions`)

```mermaid
erDiagram
    REGISTRATION_PROCESSES ||--o{ REGISTRATION_OPERATIONS : "idempotency_ops (RESTRICT)"
    REGISTRATION_PROCESSES ||--o| REGISTRATION_PROCESSES : "previous_binding_id (optional)"
    USER_PROFILES ||..|| REGISTRATION_PROCESSES : "logical user_id = identity_user_id"
    USERS_IN_IDENTITY ||..|| USER_PROFILES : "logical user_id (NO Cross-Schema FK)"
```

| # | الجدول المستهدف (`user_management.*`) | الأعمدة والضوابط الجوهرية المقترحة *(Proposed / Needs Owner Approval للتفاصيل غير المحسومة)* |
|---:|---|---|
| 1 | `user_management.registration_processes` | `registration_binding_id PK`, `provisioning_request_id UNIQUE`, `identity_user_id UNIQUE WHERE NOT NULL`, `account_type NOT NULL CHECK ('Shipper','Driver','TransportPartner')` + Trigger ثابت, `registration_channel NOT NULL CHECK` + قيد مصفوفة التوافق مع `account_type`, `device_id NOT NULL CHECK (btrim(device_id) <> '')`, `full_name NOT NULL`, `phone_number_e164 NOT NULL CHECK`, `status NOT NULL CHECK (10 statuses)`, `terms_accepted CHECK (=true)`, `terms_version`, `terms_accepted_at_utc`, `registration_process_expires_at_utc NOT NULL`, `last_activity_at_utc NOT NULL`, `retry_count CHECK (>=0)`, `next_retry_at_utc`, `last_error`, `created_at_utc`, `updated_at_utc` |
| 2 | `user_management.registration_operations` | `idempotency_key PK`, `request_fingerprint`, `fingerprint_key_version`, `registration_binding_id FK RESTRICT`, `registration_access_token_hash NULL`, `encrypted_registration_access_token NULL`, `token_encryption_key_version NULL`, `registration_access_token_expires_at_utc NULL`, `encrypted_verification_proof NULL`, `proof_encryption_key_version NULL`, `verification_proof_expires_at_utc NULL`, `idempotency_expires_at_utc NULL`, `masked_phone_number`, `otp_expires_at_utc`, `resend_available_at_utc`, `otp_dispatch_succeeded` *(**دون** أعمدة `initial_device_secret_*` الثلاثة وفق قرار `GDB-01 #3`)* |
| 3 | `user_management.user_profiles` | `id uuid PK`, `user_id uuid NOT NULL UNIQUE`, `full_name varchar(200) NOT NULL`, `account_type varchar(50) NOT NULL CHECK ('Shipper','Driver','TransportPartner')` + Trigger ثبات مع `SET search_path = pg_catalog`, `is_identity_approved boolean NOT NULL DEFAULT false`, `created_at_utc timestamptz NOT NULL`, `updated_at_utc timestamptz NOT NULL` *(دون `profile_type` أو أعمدة Legacy أو بيانات الهوية الرسمية التفصيلية؛ `is_identity_approved` هو مصدر الحقيقة وفق `DEC-EVO-02.2`)* |
| 4 | `user_management.terms_versions` | سجل إصدارات الشروط ونصوصها وحالة تفعيلها واعتمادها؛ لا يُفعل `2026.1` قبل اعتماد نصه قانونياً وفق `DCL-C1-01`. تفاصيل الأعمدة والقيود تُحسم في GDB-09. |
| 5 | `user_management.__EFMigrationsHistory` | سجل ترحيلات `UserManagementDbContext` في `Greenfield` فقط |

### 14.2 ملحق التوسع التجاري الموحد (`CommercialShipper` — جاهز كمخطط معماري معتمد الحدود)
- يضاف فقط عند تفعيل ميزة `CommercialShipper` بترحيل مستقل لاحقاً وفق اعتماد المالك في `PO-GDB02-01`:
  - `user_management.commercial_shipper_profiles` (`user_profile_id PK/FK RESTRICT` — المالك المالي يظل `user_profiles` وفق `AD-046`).
  - **لا يوجد جدول `commercial_shipper_representatives`**؛ صاحب الحساب نفسه هو الممثل القانوني الوحيد وفق `DEC-COM-001`.
  - `user_management.commercial_shipper_drafts` + التكامل مع `profile_documents` و`company_legal_form_catalog` عند وصول مرحلة التوثيق.

---

## 15. ملخص العيوب والمواءمة مع سجل الأخطاء (`DEF-002..DEF-030`)

### أ. العيوب السابقة المخصصة لـ `GDB-02` وحالتها بعد المراجعة
- **`DEF-002` (`registration_processes`):** تم فحصه وتصميم إصلاحه (`phone_number_e164`/`registration_channel` `NOT NULL` + مصفوفة التوافق، `last_activity_at_utc`, `registration_process_expires_at_utc`, وفهارس `UNIQUE` على `provisioning_request_id`/`identity_user_id`) مع تثبيت عدم إضافة `previous_registration_binding_id` وفق `CAND-001/G3-04`، وإزالة `DEFAULT ''` وفرض `NOT NULL CHECK (btrim(device_id) <> '')` وفق `PO-GDB02-03`؛ وتُراجع تفاصيل تكامل معرّف المتصفح مع `Identity` في `GDB-06`.
- **`DEF-003` (`registration_operations`):** تم تصميم إصلاحه برفع `NOT NULL` عن حقول التوكن الممسوحة عند الإغلاق وعن `idempotency_expires_at_utc` أثناء `RetryPending`؛ مع حسم `idempotency_key` كـ `UUIDv4` في العقد ونوع PostgreSQL `uuid` وفق `PO-GDB02-03`.
- **`DEF-007` (السر الأولي وربط الجهاز):** طُبق قرار مالك المنتج من `GDB-01` (#3) بإزالة أعمدة السر الأولي الثلاثة من `registration_operations`. حُسم إلزام `device_id` غير الفارغ ومعرّف تثبيت المتصفح لقناتي الويب في `PO-GDB02-03`؛ وتُحال تفاصيل الصيغة والتطبيع والتكامل مع `Identity` واسترداد السر أثناء `/complete` إلى `GDB-06`.
- **`DEF-010` (`CommercialShipper`):** صُمم البديل الموحد `commercial_shipper_profiles` + `commercial_shipper_representatives` (§8) بدل `individual_merchant_profiles` و`company_merchant_profiles` و`authorized_representatives`.
- **`DEF-011` (`TransportPartner` و`Driver`):** حُصر تصنيف مسار `TransportOffice` (`Drop`) مقابل `TransportCompany` المؤجل والموحد في `TransportPartner` (`Post-V1`), وعُزلت جداول `Driver` خارج `V1`.
- **`DEF-017` (`TermsVersion = "2026.1"`):** وُثق غياب جدول `terms_versions` في `hamoola_dev` وبقاء الشرط الخارجي الخاص باعتماد النص القانوني من المالك.
- **`DEF-018` (`user_profiles` KYC وLegacy):** صُمم إسقاط `verification_status`/`verified_version`/`approved_at_utc` وعزل أعمدة `official_identity_*` لما بعد `V1`.

### ب. العيوب والفجوات الجديدة المرصودة في `GDB-02` (`DEF-023` إلى `DEF-030` — أُضيفت إلى [`GDB-00-INITIAL-DEFECT-REGISTER.md`](GDB-00-INITIAL-DEFECT-REGISTER.md))

| المعرف | الخطورة | العناصر المتأثرة | جوهر الخلل المثبت في `hamoola_dev` |
|---|---|---|---|
| **`DEF-023`** | `High` | `driver_profiles`, `driver_license_drafts` | مخالفة `DEC-EVO-03.5` بحفظ حقول رخصة قيادة منظمة (`driver_license_number`, `license_type`, `issue_date`, `expiry_date`) بدل الفحص البصري، وغياب نمط العمل الحصري `IndependentDriver`/`FleetDriver` |
| **`DEF-024`** | `High` | `user_profile_drafts` | جدول مسودات مجمّع (`23` عموداً) يخلط مسودة الهوية الشخصية (`90d` تجميد) والتجاري (بلا تجميد `90d`) ومكتب النقل ويتعارض مع `transport_company_foundation_drafts` |
| **`DEF-025`** | `Critical` | `verification_requests`, `verification_snapshots` | قيدا `ck_*_valid_draft_subject_type` يفرضان القيم الـ `12` القديمة (`IndividualMerchantCommercial`, `CompanyMerchantCommercial`, `TransportOffice*`, `TransportCompany*`) بالمخالفة لـ `AD-051` و`IDENTITY-TAXONOMY-01` (شقيق `DEF-012`) |
| **`DEF-026`** | `High` | `document_upload_operations`, `verification_requests` | وجود أعمدة `lease_owner`/`lease_expires_at_utc` و`ingestion_lease_owner`/`ingestion_lease_expires_at_utc` بالمخالفة الصريحة لـ `UM-REVIEW-16` (`ADM-07-03`: استخدام `SKIP LOCKED` فقط دون `Lease`) |
| **`DEF-027`** | `High` | `profile_documents`, `verification_documents` | ازدواجية نظامي المستندات (`UM-REVIEW-13` / `INT-CONF-01`), وقصور فهرس `ux_profile_documents_user_profile_id_document_type_active` عن دعم تعدد منشآت `TransportPartner` (`DEC-PRT-001 #4`), وغياب حد `15 MiB` في DB |
| **`DEF-028`** | `Medium` | FKs / فهارس / Triggers / ACLs في `user_management` | `22` FK بوضع `ON DELETE CASCADE` (منها جميع الـ `13` إلى `user_profiles`), غياب `UNIQUE` على `registration_processes(provisioning_request_id)` و`(identity_user_id)`, فراغ `device_id DEFAULT ''`, غياب `SET search_path = pg_catalog` عن `3` دوال Trigger + عبارة `final-rejected` (`CONF-06`), وانعدام صلاحيات `app_runtime` |
| **`DEF-029`** | `Medium` | `commercial_activity_catalog`, `merchant_selected_activities`, `authorized_representatives`, `individual_profiles` | بقاء جدولي الأنشطة التجارية الملغيين بـ `AD-033..035`؛ وجدول `authorized_representatives` التاريخي المسقط وفق `DEC-COM-001`؛ وتكرار `individual_profiles` مع `official_identity_payload` |
| **`DEF-030`** | `Medium` | `company_legal_form_catalog`, `transport_company_licenses`, `transport_company_profiles` | غياب مصفوفة أهلية الشكل القانوني بالنشاط (`UM-REVIEW-14`)، وغياب فترة السماح `14d` وتنبيهات `30d/7d` (`CONF-04`) وحوكمة التغييرات الجوهرية (`UM-REVIEW-11`) عن مسار تراخيص الشركات، واقتصار `transport_company_profiles` على منشأة واحدة (`DEC-PRT-001 #4`) |

---

## 16. القرارات المفتوحة لاعتماد مالك المنتج *(Proposed / Needs Owner Approval)*

> **تحديث حالة PO-GDB02-04:** أُغلق بقرار مالك المنتج بتاريخ `2026-12-11`؛ وتبقى `PO-GDB02-05` وحدها مفتوحة.

> **الالتزام بالمنهجية:** جميع القرارات المحسومة (`PrimaryIntent`, `CommercialShipper`, `AD-046`, `Driver`, `TransportPartner`, `GDB-01 #3`) ثابتة ولا يُعاد فتحها. حُسمت قرارات `PO-GDB02-01` إلى `PO-GDB02-04` بموافقة مالك المنتج؛ وتبقى `PO-GDB02-05` فقط بحاجة إلى حسم صريح.

**`PO-GDB02-02` — Owner Approved / Closed:** لا يُضاف `previous_registration_binding_id` أو `Self-FK` أو فهرس في `V1`. عند تغيير الرقم تُغلق محاولة `PendingVerification` السابقة كـ `Cancelled` مع توثيق السبب في `last_error`، وتُنشأ عملية جديدة بمعرف ربط مستقل؛ ويُدرج `PreviousRegistrationBindingId` برمجياً في بصمة `Idempotency-Key`. هذا تنفيذ للقرار السابق في `CAND-001/G3-04`، وليس قراراً جديداً بتغيير التدفق.

| # | المسألة والأدلة المتصلة | الخيارات الحقيقية والآثار المترتبة | التوصية الهندسية *(معروضة بصورة مستقلة غير ملزمة)* |
|---|---|---|---|
| **`PO-GDB02-01`** | **حُسم — توقيت إنشاء `CommercialShipper` ومنع الممثل المفوض (`DEC-COM-001`):** صاحب الحساب نفسه هو الممثل القانوني الوحيد، ولا يُنشأ جدول ممثلين. | **اعتماد المالك:** تأجيل إنشاء `commercial_shipper_profiles` و`commercial_shipper_drafts` إلى ترحيل ميزة `CommercialShipper` المستقل بعد `V1`؛ وإسقاط `commercial_shipper_representatives` نهائياً، وتصنيف `authorized_representatives` التاريخي ضمن `Drop from Greenfield`. | **`Owner Approved`** — لا يعاد فتح هذا القرار في GDB-02. |

| **`PO-GDB02-03`** | **حُسم — نوع `idempotency_key` (`DEF-003`) وقيمة `device_id` لقناتي الويب (`DEF-007`).** | **اعتماد المالك:** (أ) إلزام جميع عملاء التسجيل الأربعة بتوليد `UUIDv4` وإرساله في ترويسة `Idempotency-Key`، وتخزينه في `registration_operations.idempotency_key` بنوع PostgreSQL `uuid` كمفتاح أساسي فريد؛ مع إبقاء `request_fingerprint` مستقلة. (ب) إزالة `DEFAULT ''` من `registration_processes.device_id`، وإلزام القيمة غير الفارغة لجميع طلبات التسجيل؛ وفي `ShipperWeb` و`PartnerWeb` تكون معرّف تثبيت متصفح ثابتاً عبر دورة التسجيل وإعادات المحاولة، وليس MAC أو بصمة عتاد. | **Owner Approved / Closed.** تفاصيل صيغة `DeviceId` وتطبيعها وتكاملها مع `Identity` والتحقق عند إنشاء الجهاز الموثوق واسترداد السر الأولي تُراجع في `GDB-06` دون إعادة فتح قرار الإلزام أو ملكية السر. |
| **`PO-GDB02-04` — Owner Approved / Closed (2026-12-11):** يبقى `is_identity_approved` في `user_profiles` وفق `DEC-EVO-02.2`؛ تُعزل بيانات الهوية الرسمية التفصيلية (`official_identity_payload`, `official_identity_version`) إلى كيان الهوية الشخصية؛ ويرتبط `approved_identity_snapshot_id` بلقطة الهوية المعتمدة دون حالة مكررة. تُسقط أعمدة Legacy الثلاثة. يُنشأ `user_management.terms_versions` ويكون Backend مصدر الحقيقة، مع منع تفعيل `2026.1` قبل اعتماد النص قانونياً وفق `DCL-C1-01`. التفاصيل الفيزيائية للعلاقة والجدول تُستكمل في GDB-08/09. | **Owner Approved / Closed.** |
| **`PO-GDB02-05`** | **اعتماد قائمة الإسقاط والتأجيل الكاملة لبقية جداول `user_management` (`27` جدولاً):** | الموافقة الصريحة على إسقاط الجداول الـ `10` المكررة/الملغاة (`individual_merchant_profiles`, `authorized_representatives`, `commercial_activity_catalog`, `merchant_selected_activities`, `driver_license_drafts`, `verification_documents`, `transport_office_*` الأربع) وتأجيل الجداول الـ `18` الخاصة بـ `KYC`/`Driver`/`TransportPartner`/الوثائق لما بعد `V1`. | التوصية بالاعتماد لحماية بساطة `Greenfield V1` وعدم تكرار أخطاء الماضي عند فتح كل ميزة تالية. |

---

## 17. الاختبارات المطلوبة لمخطط `user_management` في `Greenfield`

*(تربط بسجل [`FEATURE-CYCLE-IMPLEMENTATION-AND-FINAL-TESTS.md`](../../FEATURE-CYCLE-IMPLEMENTATION-AND-FINAL-TESTS.md) وتُفصل في `GDB-11`، وتُنفذ جميعاً على PostgreSQL حقيقي دون `EF InMemory`):*

1. **سلامة `PrimaryIntent` والقنوات (`registration_processes` & `user_profiles`):**
   - نجاح القيم الثلاث فقط (`Shipper`, `Driver`, `TransportPartner`) ورفض القيم القديمة (`Customer`, `IndividualMerchant`, إلخ) عند مستوى القيد.
   - رفض تعديل `account_type` في الجدولين عبر Trigger `prevent_account_type_mutation()`.
   - فرض مصفوفة التوافق `(account_type, registration_channel)` في قاعدة البيانات (`AdminWeb`, `PartnerWeb`+`Shipper`, `WebPlatform`+`Driver` تُرفض).
2. **دورة الحياة والتزامن و`Idempotency` (`registration_operations`):**
   - إعادة الطلب بـ `Idempotency-Key` وبصمة مطابقة تعيد العملية نفسها دون إنشاء صف ثانٍ أو `OTP` ثانٍ؛ وبصمة مختلفة تعيد `409 IdempotencyConflict` تحت تزامن متعدد المسارات.
   - مسح حقول `registration_access_token_*` و`encrypted_verification_proof` إلى `NULL` عند `Completed`/`Cancelled`/`Expired`/`Failed` دون كسر قيود `registration_operations`.
   - بقاء `RetryPending` غير منتهية الصلاحية بعد مرور `24h` (`idempotency_expires_at_utc IS NULL` حتى الاكتمال)، وعدم إنشاء `user_profiles` ثانٍ عند استئناف `IdentityCreated -> PendingProfileCreation -> RetryPending` عبر قيد `UNIQUE (user_id)`.
   - تحقّق `WebRegistrationIdleTimeout` عبر `last_activity_at_utc` (`60s` استبدال / `180s` انتهاء تلقائي إلى `Expired` مع `last_error = 'WebRegistrationIdleTimeout'`).
3. **حماية الحدود والخصوصية في `V1`:**
   - عدم إنشاء أي صف في `CommercialShipper`, `Driver`, `TransportPartner`, أو مسودات/وثائق عند إكمال تسجيل `CAND-001` (`DEC-EVO-01.3`)، وعدم إنشاء `user_profiles` تلقائياً من مسار رفع الوثائق (`DEC-EVO-01.6`).
   - التحقق من عدم وجود أي عمود لسر الجهاز الأولي في `user_management.registration_operations` (`GDB-01 #3`) والتحقق من التكامل العابر عبر `GDB-06`.
   - التحقق من عمل `app_runtime` بصلاحيات دنيا صريحة ومنع الحذف التبعي (`ON DELETE RESTRICT`).

---

## 18. النتيجة النهائية وتوصية الجاهزية

- **نتيجة `GDB-02`:** اكتملت مراجعة جميع الجداول الـ `33` (`494` عموداً، `361` قيداً، `95` فهرساً، `5` Triggers، `3` دوال، `15` Migration، وACLs) في مخطط `user_management` مع تصميم النموذج الموحد `CommercialShipper` وحصر `DEF-002..003/007/010..011/017..018` + `DEF-023..030`؛ ولم يُعدّل أي كائن في `hamoola_dev` أو كود `Backend`.
- **توصية الجاهزية لبوابة التوقف:** **جاهز لمراجعة مالك المنتج وحسم بنود `PO-GDB02-01`..`05`؛ وتبقى المرحلة التالية `GDB-03` (`administration` schema) متوقفة وفق بوابة التوقف لحين اعتماد `GDB-02`.**

---

## ملحق اعتماد مالك المنتج — دورة قفل المستندات والتحديث بعد اعتماد التوثيق (`DEC-DOC-002`)

**الحالة:** `Owner Approved — Must Be Reflected in Greenfield Design`  
**المرجع الحاكم:** [`DEC-DOC-002`](../../../../docs/architecture/decisions/identity-profile-and-document-decisions.md#dec-doc-002) في `identity-profile-and-document-decisions.md`.  
**تاريخ الاعتماد:** `2026-12-11`.

### القرار الملزم لمراجعة `user_management`

اعتمد مالك المنتج أن نجاح رفع المستندات وإرسالها إلى الإدارة لا يعني اعتماد المستخدم، وأن إرسال الطلب يقفل المستندات والبيانات التوثيقية المرسلة أمام المستخدم حتى تسجل الإدارة قراراً صريحاً:

- قبل الإرسال: يسمح باستكمال البيانات ورفع المستندات.
- بعد الإرسال وأثناء انتظار قرار الإدارة: يمنع إعادة الرفع والاستبدال والحذف والتعديل. عند محاولة المستخدم التحديث تظهر حرفياً: **«تم إرسال طلبك سابقاً، وطلبك قيد المراجعة لدى الإدارة».**
- عند رفض الإدارة: يفتح مسار إعادة تقديم وتصحيح المستندات/البيانات التي شملها الرفض، مع حفظ الطلب المرفوض وقراره وسجله.
- عند قبول الإدارة واعتماد التوثيق: يستطيع المستخدم عرض بياناته النصية ومستنداته وصورها من ملفه، ويستطيع طلب تحديث كل مستند/بيان بصورة مستقلة.
- كل تحديث بعد الاعتماد ينشئ إصداراً وسجلاً جديداً مرتبطاً بالإصدار السابق؛ لا يمحى التاريخ. ويظل الإصدار المعتمد السابق هو المرجع المعتمد حتى تعتمد الإدارة الإصدار الجديد.
- لا يفتح اعتماد غرض توثيقي صلاحية تعديل غرض آخر مستقل، ولا يعني اعتماد الهوية الشخصية اعتماد وثائق المنشأة أو التمثيل أو النشاط أو الترخيص أو المركبة.

### أثر القرار على نتائج GDB-02

1. يجب أن يدعم التصميم المستهدف حفظ نسخ ثابتة من البيانات والملفات المرسلة لكل طلب مراجعة، وربطها بطلب الإدارة وبغرض الإثبات.
2. يجب أن يدعم سجل إصدارات المستندات والبيانات التوثيقية، وحفظ الإصدار المعتمد السابق ونتائج المراجعة والرفض والتحديثات اللاحقة.
3. لا يجوز اعتماد `ActionRequired` أو أي حالة انتظار/استكمال غير نهائية وحدها سبباً لفتح الرفع للمستخدم؛ لا يفتح مسار إعادة الرفع قبل اعتماد المستخدم إلا بعد قرار رفض صريح من الإدارة وفق `DEC-DOC-002`.
4. يجب أن يفرض الخادم القفل، ولا يكفي إخفاء أزرار الواجهة. ويجب تغطية القفل واختبارات `IDOR` و`Idempotency` والتزامن واختبارات سجل الإصدارات.
5. لا يحسم هذا الملحق وحده قرار `PO-GDB02-04-A` المتعلق بموضع أعمدة/كيانات KYC في التصميم الفيزيائي، ولا يغير تصنيف الجداول أو توقيت تفعيل الميزات. لكنه يصبح مرجعاً وظيفياً إلزامياً عند تصميم وثائق الهوية ومسارات المراجعة.
6. يجب مواءمة أي توصية سابقة في هذا التقرير أو في الوثائق المشار إليها معه. عند التعارض، تكون الأولوية لـ `DEC-DOC-002` بوصفه قرار مالك المنتج الأحدث.

**تنبيه الحالة:** هذا الملحق يحدّث أساس التصميم الوظيفي فقط؛ لا يعني إنشاء جداول أو تنفيذ DDL أو EF Entities أو Migrations أو تعديل قاعدة البيانات.



---

## ملحق اعتماد مالك المنتج — `PO-GDB02-01` و`DEC-COM-001`

**الحالة:** `Owner Approved — Must Be Reflected in Greenfield Design`  
**تاريخ الاعتماد:** `2026-12-11`.

### القرار الأول: توقيت إنشاء ملف CommercialShipper

1. لا يُنشأ جدول `commercial_shipper_profiles` ضمن الترحيل الأساسي لـ `Greenfield V1`.
2. يُنشأ عند تفعيل ميزة `CommercialShipper` بترحيل مستقل خاص بها.
3. يبقى التصميم المفاهيمي الموحد مرجعاً للميزة، ولا يعاد فتح قرار عدم إنشاء `IndividualCommercialProfile` أو `OrganizationProfile` تجاري مستقل.
4. هذا التأجيل لا يعني إسقاط ميزة `CommercialShipper`؛ بل يحدد توقيت إنشاء بنيتها الفيزيائية فقط.

### القرار الثاني: الممثل القانوني ومنع التفويض

1. صاحب حساب `CommercialShipper` نفسه هو الممثل القانوني الوحيد للمنشأة/النشاط أمام حمولة.
2. يُمنع منعاً باتاً إضافة أو تسجيل أو دعوة أي شخص آخر بصفة ممثل مفوض.
3. يُسقط `commercial_shipper_representatives` من التصميم المستهدف، ويُصنف الجدول التاريخي `authorized_representatives` ضمن `Drop from Greenfield`.
4. لا تُنشأ واجهات أو APIs أو علاقات أو صلاحيات أو مستندات تفويض لشخص آخر في مسار `CommercialShipper`.
5. تستخدم هوية صاحب الحساب المعتمدة، وتُحفظ وثائق المنشأة والنشاط لإثبات الكيان وارتباطه بصاحب الحساب.
6. يبقى `UserProfile` لصاحب الحساب المالك المالي الوحيد وفق `AD-046`.

### أثر القرار على تصنيف الجداول

- `Refactor / Consolidate = 2`: `user_profiles` و`company_merchant_profiles` كمصدر مفاهيمي لـ `commercial_shipper_profiles`.
- `Drop from Greenfield = 10`: يضاف `authorized_representatives` إلى الجداول المسقطة.
- تبقى الأعداد الأخرى: `Keep / Correct = 3` و`Defer Post-V1 = 18`.
- الإجمالي يظل `33` جدولاً.

**حدود التنفيذ:** اعتماد وظيفي وتصميمي فقط؛ لا يتضمن DDL أو EF Entities أو Migrations أو تعديلاً لقاعدة البيانات أو كود التنفيذ.


## ملحق اعتماد مالك المنتج — `PO-GDB02-04` (2026-12-11)

**الحالة: `Owner Approved / Closed — Design Decision`**

1. إسقاط `verification_status`, `verified_version`, `approved_at_utc` من تصميم Greenfield بوصفها أعمدة Legacy غير موثوقة.
2. إبقاء `is_identity_approved` داخل `user_management.user_profiles` باعتباره مصدر الحقيقة الوحيد لاعتماد الهوية الشخصية وفق `DEC-EVO-02.2`؛ ويسري دون إنشاء حالة مكررة أو خلطه باعتماد الرخصة أو المنشأة أو الأهلية المهنية.
3. عزل `official_identity_payload` و`official_identity_version` عن `user_profiles` إلى كيان الهوية الشخصية عند تصميم/تفعيل KYC.
4. ربط `approved_identity_snapshot_id` بلقطة الهوية المعتمدة؛ يُحسم شكل FK/العلاقة الفيزيائية في GDB-08/09 مع الحفاظ على حدود المخططات وعدم إنشاء حالة اعتماد ثانية.
5. إنشاء `user_management.terms_versions` ليكون Backend مصدر الحقيقة المركزي لإصدارات الشروط ونصوصها وحالة تفعيلها. يحتفظ `registration_processes` ببيانات موافقة المستخدم وإصدارها ووقتها.
6. اعتماد `2026.1` كمعرف الإصدار الأول لا يعني تفعيله؛ لا يُسمح ببدء التسجيل بهذا الإصدار قبل اعتماد نصه القانوني من مالك المنتج وفق `DCL-C1-01`، ولا يجوز توفير نص افتراضي أو غير معتمد.
7. هذا اعتماد تصميمي فقط؛ لا ينفذ DDL أو EF Entities أو Migrations أو أي تغيير في قاعدة البيانات قبل بوابة التنفيذ المعتمدة في GDB-12.

**الأثر على CAND-001:** يجب أن يطابق تصميم `user_profiles` وقراءة الشروط عقد هذا القرار؛ وتُحدّث وثيقة الميزة لتوثيق عدم التعارض.
