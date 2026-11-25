# تقرير تنفيذ Phase 1 وبوابة Gate 1 — مسودة الهوية الشخصية (`Personal Identity Draft — Phase 1 Report`)

**تاريخ التقرير:** 2026-11-25  
**حالة بوابة Gate 1:** **`GATE 1 PASSED`** — اكتملت جميع اختبارات البناء والمعمارية ونموذج EF واختبارات PostgreSQL والاختبارات التكاملية وتطبيق هجرتي Phase 1 على `hamoola_test` المجهزة بالحالات التاريخية الست دون مساس بـ `hamoola_dev`.

---

## 1. ملخص ما نُفّذ
تم تنفيذ نطاق `Phase 1` فقط وفق خطة التنفيذ المعتمدة [personal-identity-draft-implementation-plan.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-implementation-plan.md):
- إضافة نموذج النطاق (`PersonalIdentityPayload`, `NationalityCode`, تحديث `IdentityDocumentType`, وإضافة `DraftSubjectType` المشترك).
- إنشاء وتحديث عقود `BuildingBlocks` (`DraftSubjectType`, `IFinalDriverVerificationCoordinator`, `IDriverVehicleVerificationStatusReader`, وتوسيع `VerificationCaseIngestionRequest`).
- تحديث الكيانات وتكوينات EF Core الخمسة (`UserProfile`, `DocumentUploadOperation`, `VerificationSnapshot`, `VerificationRequest`, `VerificationCase`).
- توليد هجرتي EF Core غير إتلافيتين لـ `UserManagementDbContext` و`AdministrationDbContext` دون المساس بـ `FullName` أو اللقطات التاريخية ودون إضافة `IdentitySchemaVersion` أو `LegacyCombinedProfile`.
- إضافة اختبارات نموذج EF وفحص التبعيات المعمارية لـ Phase 1.


---

## 2. الملفات الجديدة والمعدلة بمساراتها

### ملفات جديدة
- [DraftSubjectType.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/DraftSubjectType.cs)
- [IFinalDriverVerificationCoordinator.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/IFinalDriverVerificationCoordinator.cs)
- [IDriverVehicleVerificationStatusReader.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/IDriverVehicleVerificationStatusReader.cs)
- [PersonalIdentityPayload.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/PersonalIdentityPayload.cs)
- [20261125133355_Phase1PersonalIdentityDraftSchema.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Migrations/20261125133355_Phase1PersonalIdentityDraftSchema.cs) (+ `.Designer.cs`)
- [20261125133359_Phase1PersonalIdentityDraftSubjectType.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Migrations/20261125133359_Phase1PersonalIdentityDraftSubjectType.cs) (+ `.Designer.cs`)
- [Phase1PersonalIdentityModelTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Phase1/Phase1PersonalIdentityModelTests.cs)
- [Phase1VerificationCaseModelTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Administration.Tests/Unit/Phase1/Phase1VerificationCaseModelTests.cs)

### ملفات معدلة
- [IVerificationCaseIngestionService.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/IVerificationCaseIngestionService.cs)
- [ProfileVerification.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/ProfileVerification.cs)
- [UserProfile.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/UserProfile.cs)
- [DocumentUploadOperation.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/DocumentUploadOperation.cs)
- [VerificationSnapshot.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/VerificationSnapshot.cs)
- [VerificationRequest.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/VerificationRequest.cs)
- [VerificationCase.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Domain/Entities/VerificationCase.cs)
- [UserProfileConfiguration.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Configurations/UserProfileConfiguration.cs)
- [DocumentUploadOperationConfiguration.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Configurations/DocumentUploadOperationConfiguration.cs)
- [VerificationSnapshotConfiguration.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Configurations/VerificationSnapshotConfiguration.cs)
- [VerificationRequestConfiguration.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Configurations/VerificationRequestConfiguration.cs)
- [VerificationCaseConfiguration.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Configurations/VerificationCaseConfiguration.cs)
- تحديث `UserManagementDbContextModelSnapshot.cs` و`AdministrationDbContextModelSnapshot.cs` تلقائياً عبر `dotnet ef migrations add`.

---

## 3. تفاصيل Entities وContracts وConfigurations

- **Domain Model:**
  - `PersonalIdentityPayload`: يضم الحقول الـ 12 المعتمدة فقط (`FirstName`, `FatherName`, `GrandfatherName`, `FamilyName`, `IdentityType`, `Nationality`, `NationalId`, `IssuingAuthority`, `IssueDate`, `ExpiryDate`, `PlaceOfBirth`, `DateOfBirth`) دون `Gender` أو `Email` أو `AdditionalFields`.
  - `IdentityDocumentType`: أُضيفت `NationalIdCard` مع الإبقاء المؤقت على `NationalId` و`Passport` لعدم كسر مسارات Phase 3/7/8 قبل حلول Phase 3.
  - `NationalityCode`: `Yemeni`.
  - `DraftSubjectType` (في `Hamoola.BuildingBlocks.Contracts.Verification`): القيم الخمس المعتمدة فقط (`PersonalIdentity`, `DriverLicense`, `VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer`).
- **BuildingBlocks Contracts:**
  - `IFinalDriverVerificationCoordinator` + `FinalDriverVerificationRequest` + `FinalDriverVerificationResult`.
  - `IDriverVehicleVerificationStatusReader` + `DriverVehicleVerificationStatusResult` (`IsAvailable`, `IsVehicleApproved`, `ErrorMessage`).
  - `VerificationCaseIngestionRequest`: إضافة معامل اختياري `DraftSubjectType? DraftSubjectType = null` في نهاية الـ record للحفاظ على التوافق مع الاستدعاءات القائمة حتى Phase 3/5.
- **Entities & EF Configurations:**
  - `UserProfile`: `OfficialIdentityPayload` (`jsonb`, nullable), `OfficialIdentityVersion` (`integer`, default `0`), `IsIdentityApproved` (`boolean`, default `false`), `ApprovedIdentitySnapshotId` (`uuid`, nullable).
  - `DocumentUploadOperation`: `ReplacedDocumentPreviousStatus` (`varchar(50)`, nullable).
  - `VerificationSnapshot`, `VerificationRequest`, `VerificationCase`: `DraftSubjectType` (`varchar(50)`, nullable, بدون `DEFAULT 'PersonalIdentity'`).

---

## 4. تفاصيل Migrations وأعمدتها وقيودها وفهارسها

1. **`UserManagementDbContext` — `20261125133355_Phase1PersonalIdentityDraftSchema`:**
   - `user_management.user_profiles`: إضافة `official_identity_payload` (`jsonb`, nullable)، `official_identity_version` (`integer`, `NOT NULL DEFAULT 0`)، `is_identity_approved` (`boolean`, `NOT NULL DEFAULT false`)، `approved_identity_snapshot_id` (`uuid`, nullable).
   - `user_management.document_upload_operations`: إضافة `replaced_document_previous_status` (`character varying(50)`, nullable).
   - `user_management.verification_snapshots`: إضافة `draft_subject_type` (`character varying(50)`, nullable) + قيد `ck_verification_snapshots_valid_draft_subject_type` (`draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer')`).
   - `user_management.verification_requests`: إضافة `draft_subject_type` (`character varying(50)`, nullable) + قيد `ck_verification_requests_valid_draft_subject_type` بنفس القيم.

2. **`AdministrationDbContext` — `20261125133359_Phase1PersonalIdentityDraftSubjectType`:**
   - `administration.verification_cases`: إضافة `draft_subject_type` (`character varying(50)`, nullable) + فهرس `ix_verification_cases_draft_subject_type` + قيد `ck_verification_cases_valid_draft_subject_type` بنفس القيم.

---

## 5. نتائج Build وArchitecture Tests وEF Model Tests وMigration Tests

| الفحص | النتيجة | التفاصيل |
|---|---|---|
| **Solution Build (`Hamoola.slnx`)** | **نجح (`0 Errors`)** | `9` تحذيرات (`NU1900` تعذر الوصول لمؤشر NuGet بدون إنترنت + `CS9113` سابقة في `PostgreSqlHamoolaWebApplicationFactory.cs`). |
| **`Hamoola.UserManagement.Tests` (Architecture + Phase 1 Model)** | **7/7 نجحت** | تغطي طبقات Domain/Application، عقود الهوية، عدم وجود `IdentitySchemaVersion` أو `LegacyCombinedProfile`، وعدم وجود مراجع دائرية مع `Administration` أو `TransportResources`. |
| **`Hamoola.Administration.Tests` (Architecture + Phase 1 Model)** | **4/4 نجحت** | تغطي طبقات Domain/Application، تكوين `verification_cases.draft_subject_type` والفهرس والقيد، وعدم وجود مراجع دائرية. |
| **`Hamoola.Identity.Tests`** | **83/83 نجحت** | جميع اختبارات الوحدة والمعمارية سليمة. |
| **`Hamoola.UserManagement.Tests` الكامل (117 اختباراً)** | **117/117 نجحت** | بعد تطبيق الهجرة على `hamoola_unit_tests` (`Port=5434`) نجحت جميع الاختبارات (0 فشل، 0 تخطي). |
| **`Hamoola.Administration.Tests` الكامل (36 اختباراً)** | **36/36 نجحت** | جميع اختبارات المعمارية والوحدات ونموذج EF للـ Phase 1. |
| **`Hamoola.Api.IntegrationTests` الكامل (135 اختباراً)** | **135/135 نجحت** | تشغيل كامل على `hamoola_test` (`Port=5434`) مع حارس المنع ضد `hamoola_dev`. |
| **Migration Tests على `hamoola_test` بالبيانات التاريخية الست** | **نجحت 100%** | زُرعت 6 حالات تاريخية اصطناعية (`Draft`, `Submitted`, `ActionRequired`, `Approved`, `Frozen`, `Snapshot/UploadOp`) وطُبقت هجرتا `UserManagement` و`Administration` بنجاح. |

---

## 6. إثبات سلامة البيانات التاريخية
- **على مستوى النموذج والـ Migrations (متحقق منه):**
  - لا توجد أي عملية `DROP COLUMN` أو تعديل على `user_profiles.full_name` أو `user_profile_drafts.common_identity_payload` أو `verification_snapshots.snapshot_data_payload` / `snapshot_sha256`.
  - عمود `draft_subject_type` في الجداول الثلاثة `nullable: true` بدون `DEFAULT 'PersonalIdentity'` وبدون أي Backfill تخميني.
  - لا يوجد `IdentitySchemaVersion` أو `LegacyCombinedProfile`.
- **على مستوى التشغيل الفعلي على `hamoola_test` بعد تطبيق الهجرتين:**
  - `non_null_snapshots = 0`, `non_null_requests = 0`, `non_null_cases = 0`: جميع السجلات التاريخية احتفظت بـ `draft_subject_type = NULL` دون أي تصنيف تخميني.
  - بقيت قيم `full_name` (`Legacy Draft User`, `Legacy Submitted User`, `Legacy ActionRequired User`, `Legacy Approved User`, `Legacy Frozen User`) كما هي دون تعديل.
  - بقيت قيم `snapshot_data_payload` و`snapshot_sha256` (`sha256-legacy-submitted-0002`, `sha256-legacy-actionreq-0003`, `sha256-legacy-approved-0004`) مطابقة تماماً لما قبل الهجرة.
  - بقيت `is_identity_approved = false` و`official_identity_version = 0` و`official_identity_payload = NULL` و`approved_identity_snapshot_id = NULL` و`replaced_document_previous_status = NULL` على السجلات التاريخية.

---

## 7. الاختبارات الفاشلة وسببها
- **لا توجد أي اختبارات فاشلة** في التشغيل النهائي لجميع حزم الاختبارات (`117/117` + `36/36` + `83/83` + `135/135`).
- *(ملاحظة سابقة أثناء التحضير: فشل اختبار `Phase6_01` مرة أولى بسبب كتابة حالة اصطناعية `'Rejected'`/`'Approved'` في السجل التجريبي بدلاً من قيم `VerificationCaseStatus` المعتمدة `'RejectedWaitingAction'` و`'Completed'`؛ تم تصحيح البيانات الاصطناعية في `hamoola_test` فقط دون أي تعديل في الكود، ثم نجح `Phase6_01` وحزمة `135/135` كاملة).*

---

## 8. الاختلافات بين الخطة والتنفيذ الفعلي
1. وُضعت `DraftSubjectType` في `Hamoola.BuildingBlocks.Contracts.Verification` بدلاً من `Hamoola.UserManagement.Domain.Entities` حتى تتمكن `UserManagement` و`BuildingBlocks` و`Administration` من مشاركة نفس الـ `enum` دون تكرار أو مراجع دائرية.
2. أُضيفت `NationalIdCard` إلى `IdentityDocumentType` الموجود في `ProfileVerification.cs` مع الإبقاء مؤقتاً على `NationalId` و`Passport` حتى لا تنكسر خدمات واختبارات ما قبل Phase 3.

---

## 9. المخاطر والنقاط التي تحتاج قراراً أو تجهيزاً
- **لا توجد معوقات متبقية لـ Gate 1:** تم التحقق من عزل قواعد الاختبار (`hamoola_test` و`hamoola_unit_tests`) عن `hamoola_dev` داخل حاوية `hamoola-dev-pg` (`Port=5434`) مع تفعيل حراس المنع في `TestDbContextHelper` و`PostgreSqlHamoolaWebApplicationFactory`.

---

## 10–12. تأكيدات قواعد البيانات وGit والنتيجة النهائية
- **قواعد البيانات التي تم الاتصال بها:**
  - `hamoola_unit_tests` (`localhost:5434`) لاختبارات `Hamoola.UserManagement.Tests` (`117/117`).
  - `hamoola_test` (`localhost:5434`) لاختبارات Migration والبيانات التاريخية الست و`Hamoola.Api.IntegrationTests` (`135/135`).
- **تأكيد `hamoola_dev`:** لم يتم الاتصال بـ `hamoola_dev` مطلقاً ولم تُطبّق عليها أي Migration.
- **تأكيد Git:** العمل على الفرع `feature/add-transportresources-support-modules` فقط، ولم يُنفّذ أي `commit` أو `push` أو `merge`، ولم تبدأ `Phase 2`.
- **النتيجة النهائية:** **`GATE 1 PASSED`** (بانتظار موافقتك الصريحة للبدء في `Phase 2`).

