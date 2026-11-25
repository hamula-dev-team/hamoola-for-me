# تقرير الجودة الشاملة والتحقق من Migrations وسلامة البيانات التاريخية — Phase 6-A (`Personal Identity Draft — Phase 6-A QA Report`)

**تاريخ التقرير:** 2026-11-25  
**النطاق:** `Phases 1–5` + `Phase 5 NULL Ingestion Audit`  
**التوصية النهائية:** **`PASS`** (جاهز للمراجعة والاعتماد في `Gate 3` — **ممنوع البدء في `Phase 6-B` أو الاتصال بـ `hamoola_dev` قبل الموافقة الصريحة**).

---

## 1. ملخص البيئة المستخدمة وأدلة عزلها

- **خادم الاختبار المعتمد:** PostgreSQL `hamoola-dev-pg` على `localhost:5434`.
- **قواعد البيانات المستخدمة:**
  - `hamoola_test`: لجميع اختبارات التكامل والـ API والـ Persistence والـ Phase 1/4/5/7/8.
  - `hamoola_unit_tests`: لاختبارات `UserManagement` المعتمدة على `TestDbContextHelper`.
  - `hamoola_migration_qa` (قاعدة اختبار معزولة مؤقتة): أُنشئت على `localhost:5434` لاختبار الترقية من النسخة السابقة مع بيانات تاريخية تمثل الحالات الست ثم حُذفت بعد التحقق.
- **أدلة العزل (Safety Guards):**
  - [TestDbContextHelper.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Drafts/TestDbContextHelper.cs#L70-L77): يفرض `hamoola_unit_tests` ويرمي `InvalidOperationException` إذا احتوت السلسلة `hamoola_dev`.
  - [PostgreSqlHamoolaWebApplicationFactory.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Infrastructure/PostgreSqlHamoolaWebApplicationFactory.cs#L67-L74): يفرض `hamoola_test` ويرمي `InvalidOperationException` إذا احتوت السلسلة `hamoola_dev`.
  - [HamoolaWebApplicationFactory.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Infrastructure/HamoolaWebApplicationFactory.cs#L73-L76)، و[PostgreSqlPersistenceIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Persistence/PostgreSqlPersistenceIntegrationTests.cs#L26-L40)، و[AdminProvisioningAndAuthorizationIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Administration/AdminProvisioningAndAuthorizationIntegrationTests.cs#L23-L45): جميعها تفرض `hamoola_test` مع Safety Guard صريح.
- **تأكيد `hamoola_dev`:** لم يتم الاتصال بـ `hamoola_dev` مطلقاً ولم تُطبّق عليها أي Migration.

---

## 2. فئات الاختبار العشر المعتمدة (من خطة التنفيذ المعتمدة)

| # | الفئة المعتمدة | الاختبارات المنفذة | البيانات المستخدمة | النتيجة (P / F / S) | القرار المعماري المرتبط |
|---|---|---|---|---|---|
| 1 | **Unit Tests** | `Phase1PersonalIdentityModelTests`, `Phase1VerificationCaseModelTests`, `Phase2DocumentRulesAndCompensationTests`, `Phase3PersonalIdentityDraftTests`, `Phase4PromotionVersionsAndDriverGuardTests`, `Phase5DraftSubjectTypeRoutingTests`, `AdministrationArchitectureTests`, `UserManagementArchitectureTests`, `IdentityArchitectureTests` | كائنات Domain و`IDesignTimeModel` وملفات اختبارية (`JPG`/`JPEG`/`PNG`/`PDF`/GIF) وIn-Memory + `hamoola_unit_tests` | **277 / 0 / 0** (مجموع حزم Unit: `42 + 152 + 83`) | AD-013, AD-016, AD-017, AD-027, AD-028, AD-029, AD-030 |
| 2 | **Integration Tests** | `Phase4DiAndDriverGuardIntegrationTests`, `Phase5AdministrationDraftSubjectTypeIntegrationTests`, `PostgreSqlPersistenceIntegrationTests` | `hamoola_test` + DI Composition Root عبر `PostgreSqlHamoolaWebApplicationFactory` | **100% Pass** (ضمن `144/144` في `Hamoola.Api.IntegrationTests`) | AD-014, AD-015, AD-023, AD-030 |
| 3 | **API Tests** | `DraftApiIntegrationTests`, `DraftPhase5LiveVerificationIntegrationTests`, `UserManagementApiIntegrationTests`, `IdentityApiIntegrationTests`, `Phase5AdministrationDraftSubjectTypeIntegrationTests` | طلبات HTTP حقيقية (`PUT /draft/identity`, `POST /draft/documents`, `POST /draft/submit`, `GET /draft`, `GET /verification-queue`) على `hamoola_test` | **100% Pass** | AD-018, AD-021, AD-027, AD-028 |
| 4 | **Migration Tests** | `dotnet ef migrations has-pending-model-changes` + اختبار ترقية معزول على `hamoola_migration_qa` من النسخة السابقة إلى Phase 1 مع بيانات الحالات الست + فحص `hamoola_test` (`2240` profiles، `1156` snapshots، `1169` cases) | بيانات تاريخية للحالات الست (`Draft`, `Submitted`, `ActionRequired`, `Approved`, `Frozen`, `Snapshots`, `UploadOperations`, `DraftSubjectType = NULL`) | **Pass (`0 Errors`)** | AD-013, AD-028, AD-029 |
| 5 | **Backward Compatibility Tests** | `Phase3PersonalIdentityDraftTests.LegacyDraft_WithFullNameOnly_IsNotAutoSplit_AndEmptyDraftDoesNotFreeze`, `Phase4PromotionVersionsAndDriverGuardTests.LegacySnapshotPromotion_PreservesFullNameWithoutSplitting_AndKeepsOfficialPayloadNullAndVersionZero`, `Phase5AdministrationDraftSubjectTypeIntegrationTests.HistoricalNullCase_PreservesNullOnReIngestion_Queue_AndRetryWorker`, `AdministrationPhase6LiveVerificationIntegrationTests` | مسودات قديمة بـ `FullName` فقط، Snapshots قديمة، وقضايا `DraftSubjectType = NULL` | **100% Pass** | AD-013, AD-026, AD-028 |
| 6 | **Idempotency Tests** | `Phase4PromotionVersionsAndDriverGuardTests.StructuredPromotion_SetsOfficialIdentityAndVersions_AndIsIdempotentOnRetry`, `Phase7CoordinationAndRetryFaultTests.CaseIngestionService_ParallelDuplicateCalls_CreateSingleVerificationCase`, `Phase7CoordinationAndRetryFaultTests.PromotionCoordinator_ParallelConcurrentExecutions_IncrementVerifiedVersionStrictlyOnce`, `Phase5AdministrationDraftSubjectTypeIntegrationTests` | استدعاءات متكررة ومتزامنة لـ `IngestCaseAsync` و`PromoteVerifiedIdentityAsync` و`FinalDriverVerificationCoordinator` | **100% Pass** | AD-022, AD-028, AD-030 |
| 7 | **Crash Recovery Tests** | `Phase71CriticalRecoveryGapsTests`, `Phase72CrashRecoveryAndIsolationTests`, `Phase7ConcurrencyAndRestartIntegrationTests`, `Phase2DocumentRulesAndCompensationTests.Compensation_AfterRestartOrMissingTempFile_*` | محاكاة توقف الخادم بعد `DatabaseCommitted` وانتهاء Lease واستعادة `DocumentUploadRecoveryWorker` بعد Restart على `hamoola_test` | **100% Pass** | AD-018, AD-020, AD-022 |
| 8 | **File Upload & Compensation Tests** | `Phase2DocumentRulesAndCompensationTests`, `DraftApiIntegrationTests.Draft_DocumentLifecycle_*`, `Phase8RejectedDocumentGuardIntegrationTests`, `DocumentReferenceGuardTests`, `RejectedDocumentGuardUnitTests`, `PhysicalDocumentStorageTests`, `DocumentCleanupWorkerTests` | رفع `.jpg`/`.jpeg`/`.png`، رفض `.pdf` وملفات مزيفة لصور الهوية الأربع، قبول `.pdf` للوثائق الأخرى، تعويض `Uploaded`/`Rejected` عبر `ReplacedDocumentPreviousStatus` | **100% Pass** | AD-017, AD-019, AD-020, AD-029 |
| 9 | **Authorization & IDOR Tests** | `Phase7SecurityAndInputValidationIntegrationTests`, `AdministrationPhase6LiveVerificationIntegrationTests.Phase6_08_Security_RBAC_And_NegativeValidation_Enforced`, `AdminProvisioningAndAuthorizationIntegrationTests`, `DraftApiIntegrationTests.Draft_AdminSnapshotDocumentStream_Succeeds_Per_OD_SC10_02` | عزل المستخدمين (Cross-user IDOR)، قصر بث لقطات الإدارة على المراجعين، وحماية أدوار `Reviewer` / `SuperAdmin` | **100% Pass** | AD-014, AD-017, AD-019 |
| 10 | **End-to-End Tests** | `AdministrationPhase6LiveVerificationIntegrationTests.Phase6_04_ApprovalDecision_Across_All_5_AccountTypes_PromotesOfficialProfile` + `Phase4PromotionVersionsAndDriverGuardTests` + `Phase5AdministrationDraftSubjectTypeIntegrationTests.PersonalIdentitySubmission_PropagatesDraftSubjectTypeThroughSnapshotRequestAndCase_AndFiltersQueue` | الأنواع الأربعة غير السائقين (`Individual`, `Commercial`, `TransportOffice`, `TransportCompany`) تصل إلى `Verified`، والسائق (`Driver`) يبقى `Unverified` عند اعتماد الهوية فقط حتى اعتماد الرخصة والمركبة | **100% Pass** | AD-013, AD-015, AD-023, AD-024, AD-027, AD-030 |

---

## 3. مصفوفة القرارات والمتطلبات والاختبارات

| القرار / المتطلب | التحقق الفعلي | الدليل / الاختبار |
|---|---|---|
| **AD-013** (فصل المسودة عن الرسمي) | المسودة في `user_profile_drafts` والملف الرسمي في `user_profiles` (`OfficialIdentityPayload`, `OfficialIdentityVersion`) | `Phase3PersonalIdentityDraftTests`, `Phase4PromotionVersionsAndDriverGuardTests` |
| **AD-014 & AD-030** (حدود الموديولات والتنسيق) | صفر مراجع عابرة بين `UserManagement` و`Administration` و`TransportResources`؛ التكامل عبر `BuildingBlocks` | `Phase1PersonalIdentityModelTests`, `Phase1VerificationCaseModelTests`, `AdministrationArchitectureTests` |
| **AD-015** (عزل المركبات وحراسة السائق) | `FinalDriverVerificationCoordinator` يفرض اعتماد الهوية + الرخصة + المركبة؛ قارئ الرخصة وقارئ المركبة Fail-Closed | `Phase4PromotionVersionsAndDriverGuardTests`, `Phase4DiAndDriverGuardIntegrationTests` |
| **AD-017 & AD-019** (تخزين خارجي وصيغ صور الهوية) | صور الهوية الأربع (`.jpg`, `.jpeg`, `.png` فقط) مع فحص Magic Bytes؛ `.pdf` متاح للوثائق غير الهوية | `Phase2DocumentRulesAndCompensationTests`, `PhysicalDocumentStorageTests` |
| **AD-020 & AD-029** (دورة الرفع والتعويض والاستبدال) | `Initiated -> FilesStaged -> DatabaseCommitted -> FilesPromoted -> Completed / Failed / Compensated` + `ReplacedDocumentPreviousStatus` + صون `EditVersion` واللقطات | `Phase2DocumentRulesAndCompensationTests`, `Phase71CriticalRecoveryGapsTests`, `Phase72CrashRecoveryAndIsolationTests` |
| **AD-025 & AD-026** (التجميد وإعادة التقديم) | المسودة الفارغة لا تُجمد؛ حراسة `REJECTED_DOCUMENTS_NOT_REPLACED` | `Phase3PersonalIdentityDraftTests`, `Phase8RejectedDocumentGuardIntegrationTests` |
| **AD-027** (الأنواع الخمسة الموحدة + `DraftSubjectType`) | 5 قيم معتمدة (`PersonalIdentity`, `DriverLicense`, `VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer`)، رفض `NULL` والـ Enum غير المعرف للطلبات الجديدة، وحفظ `NULL` التاريخية | `Phase1PersonalIdentityModelTests`, `Phase5AdministrationDraftSubjectTypeIntegrationTests` |
| **ملاحظة نطاق Driver License & Vehicle Drafts** | **مؤجلة لمسارات لاحقة:** في `Phases 1–5` تم تنفيذ `PersonalIdentity` Draft بالكامل + قيم `DraftSubjectType` الخمس + قارئي الرخصة والمركبة المؤقتين (`Fail-Closed`) + حراسة `FinalDriverVerificationCoordinator`؛ أما كيانات مسودات رخصة القيادة والمركبات الثمانية/التسعة فلم تدخل نطاق `Phases 1–5` بعد (`TransportResources` يحتوي حالياً `ModuleRegistration` و`DriverVehicleVerificationStatusReader`). | فحص `Hamoola-Backend/Backend/Modules/TransportResources/` |

---

## 4. نتائج Migration Tests والتوافق التاريخي

1. **فحص تغييرات النموذج (`has-pending-model-changes`):**
   - `UserManagementDbContext`: `No changes have been made to the model since the last migration.`
   - `AdministrationDbContext`: `No changes have been made to the model since the last migration.`
2. **اختبار الترقية المعزول على `hamoola_migration_qa`:**
   - طُبّقت Migrations ما قبل Phase 1 (`20261125002714_AddDurableUploadAndCaseIngestionLifecycle` و`20261124222648_NormalizeVerificationCaseAccountTypes`).
   - زُرعت عينات تاريخية تمثل الحالات الست (`Draft`, `Submitted`, `ActionRequired`, `Approved`, `Frozen`) + `VerificationSnapshots` + `VerificationRequests` + `DocumentUploadOperations` + `VerificationCases` (`draft_subject_type = NULL`).
   - طُبّقت `20261125133355_Phase1PersonalIdentityDraftSchema` و`20261125133359_Phase1PersonalIdentityDraftSubjectType` بنجاح (`0 Errors`).
   - **النتيجة بعد الترقية:**
     - صفر فقدان بيانات (5/5 profiles، 5/5 drafts، 2/2 snapshots، 2/2 requests، 1/1 upload op، 2/2 cases).
     - `full_name` التاريخي لم يتغير ولم يُقسّم آلياً.
     - `snapshot_data_payload` و`snapshot_sha256` لم يتغيرا.
     - `draft_subject_type` في اللقطات والطلبات والقضايا التاريخية بقي `NULL` (لا Backfill تخميني).
     - `official_identity_payload` بقي `NULL` و`official_identity_version = 0` للملفات التاريخية.
     - حُذفت `hamoola_migration_qa` بعد انتهاء التحقق.
3. **حالة البيانات التاريخية في `hamoola_test`:**
   - `user_profiles`: `2240` إجمالي، منها `2121` سجل تاريخي (`full_name IS NOT NULL AND official_identity_payload IS NULL`).
   - `verification_snapshots`: `1156` إجمالي، منها `587` سجل تاريخي (`draft_subject_type IS NULL`).
   - `verification_cases`: `1169` إجمالي، منها `975` قضية تاريخية (`draft_subject_type IS NULL`).

---

## 5. ملخص نتائج Upload Lifecycle، Versioning، Driver Guard، وAdministration Routing

- **Upload Lifecycle & Compensation:** تغطية كاملة لمراحل الرفع السبع، الاستعادة بعد Restart عبر Worker، التعويض الدقيق عبر `ReplacedDocumentPreviousStatus` (`Uploaded`/`Rejected`)، عدم حذف الوثائق المشار إليها في Snapshots، حماية الوثيقة النشطة الأحدث، عدم خفض `EditVersion`، وقواعد الامتدادات.
- **Versioning & Concurrency:** `VerifiedVersion` يبدأ `0` ويصبح `1` عند أول اعتماد نهائي ولا يتكرر بالتزامن أو Retry؛ `OfficialIdentityVersion` يبقى `0` للتمثيل التاريخي ويرتفع بـ `+1` عند كل اعتماد مهيكل جديد؛ `EditVersion` لا ينخفض عند التعويض.
- **Final Driver Verification:** لا يُرقى السائق بوجود `DriverLicenseNumber` وحده؛ القارئان المؤقتان (`DriverLicenseVerificationStatusReader` و`DriverVehicleVerificationStatusReader`) يمنعان الترقية (`Fail-Closed`)؛ `IsAvailable = false` أو `Exception` ينتجان `TransientFailure` دون تغيير `VerificationStatus` أو `VerifiedVersion`؛ الأنواع الأربعة غير السائقين تستمر بالترقية الطبيعية.
- **Administration Routing:** التزام تطابق `DraftSubjectType` عبر `Snapshot -> Request -> IngestionRequest -> VerificationCase`؛ قبول الأنواع الخمسة؛ رفض `NULL` والـ Enum غير المعرف للطلبات الجديدة بعد فحص Idempotency؛ صون القضايا التاريخية `NULL` في Queue وDecision وRetryWorker؛ حظر توجيه `DriverLicense` و`Vehicle*` إلى منسقي `PersonalIdentity`.

---

## 6. نتائج حزم الاختبار وBuild النهائية

| الحزمة / التحقق | الناجح | الفاشل | المتخطى | الإجمالي |
|---|---:|---:|---:|---:|
| **Solution Build (`Hamoola.slnx`)** | **نجح (`0 Errors`)** | — | — | — |
| **`Hamoola.UserManagement.Tests`** | **152** | **0** | **0** | **152** |
| **`Hamoola.Administration.Tests`** | **42** | **0** | **0** | **42** |
| **`Hamoola.Identity.Tests`** | **83** | **0** | **0** | **83** |
| **`Hamoola.Api.IntegrationTests`** | **144** | **0** | **0** | **144** |
| **Migration Tests (`hamoola_migration_qa` + `has-pending-model-changes`)** | **نجح** | **0** | **0** | — |

- **إجمالي الاختبارات الآلية الناجحة:** **421 / 421 (`0 Failed`, `0 Skipped`)**.

---

## 7. حالات الفشل والإصلاحات والاختبارات المتخطاة والمخاطر المتبقية

- **حالات الفشل والإصلاحات أثناء QA:** لا توجد أي إخفاقات مفتوحة. (تم رصد وإصلاح فجوة `DraftSubjectType = NULL` في Ingestion قبل Phase 6-A وتحديث اختبارات Phase 7 لتمرير `DraftSubjectType.PersonalIdentity` الصريح).
- **الاختبارات المتخطاة:** **0** (لا توجد أي اختبارات متخطاة).
- **المخاطر المتبقية:**
  1. مسودات رخصة القيادة (`DriverLicense`) والمركبات (`VehicleIntegrated`/`VehicleTractor`/`VehicleTrailer`) لا تزال في مرحلة التخطيط/المؤقت (`Fail-Closed` readers)، لذا يبقى السائقون الجدد في حالة `Unverified` حتى اكتمال مسارات الرخصة والمركبة لاحقاً.
  2. قبل تنفيذ `Phase 6-B` على `hamoola_dev`، يجب اجتياز `Gate 3` (التحقق من أعداد صفوف `hamoola_dev` وأخذ نسخة احتياطية `pg_dump` كاملة أولاً).

---

## 8. تأكيدات نهائية والتوصية

- **تأكيد `hamoola_dev`:** لم يتم الاتصال بـ `hamoola_dev` مطلقاً ولم تُنفذ عليها أي عمليات قراءة أو كتابة أو Migration أو Backup.
- **تأكيد Git:** لم يُنفذ أي `git commit` أو `push` أو `merge`.
- **التوصية:** **`PASS`** — اكتملت متطلبات `Phase 6-A` كافة بنجاح، وبانتظار مراجعتك وموافقتك الصريحة لفتح `Gate 3` / `Phase 6-B`.

