# تقرير تنفيذ Phase 7.1 — إغلاق الفجوتين الحرجتين للاستعادة والتحقق الشامل
**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**المرحلة:** Phase 7.1 — Close Critical Recovery Gaps + Comprehensive Verification  
**تاريخ التنفيذ:** 25 نوفمبر 2026  
**المستهدف البيئي:** PostgreSQL التطويري المحلي `hamoola_dev` (`hamoola-dev-pg`, Port `5434`) + `C:\Users\shiha\Desktop\HamoolaStorage\identity-documents` (ومجلدات عزل مؤقتة لاختبارات الأعطال)  
**الحالة الهندسية النهائية:** **مكتملة ومغلقة بالكامل (344/344 اختباراً ناجحاً بنسبة 100% — إغلاق فجوتي AD-020 وCaseIngestion وفق AD-030)**

---

## 1. الملخص التنفيذي (Executive Summary)
استكمالاً لنتائج [phase-07-failure-concurrency-recovery-security-report.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-07-failure-concurrency-recovery-security-report.md) والتزاماً الصارم بالقرارات المعمارية المعتمدة (`AD-020` و`AD-030` و`AD-029` و`POL-ADM-01`)، تم في **Phase 7.1** إغلاق الفجوتين البنيويتين الحرجتين دون أي معاملات قاعدة بيانات مشتركة بين الموديولات (`No Shared DB Transaction`) ودون تغيير نمط التنسيق المباشر داخل العملية (`No Outbox Pattern`):

1. **المسار A — استكمال دورة حياة رفع الملفات والاستعادة (`AD-020`):**
   - استحداث كيان وجدول حالة العمليات المستمرة [`DocumentUploadOperation`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/DocumentUploadOperation.cs) (`user_management.document_upload_operations`) بدورة الحياة السباعية المعتمدة: `Initiated` -> `FilesStaged` -> `DatabaseCommitted` -> `FilesPromoted` -> `Completed`، وحالتي الفشل/التعويض `Failed` -> `Compensated`.
   - تنفيذ التنسيق الموحد في [`DocumentUploadCoordinator`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Storage/DocumentUploadCoordinator.cs) بحيث يلتزم السيرفر بقاعدة البيانات المحلية أولاً (`DatabaseCommitted` مع حالة مؤقتة `"PendingPromotion"` للوثيقة الجديدة غير المكشوفة للمسودة أو الجاهزية)، ثم ينقل الملف فيزيائياً بشكل Idempotent، ويتحقق من `SHA-256` قبل إنهاء العملية (`Completed`) وتحويل الوثيقة إلى `"Uploaded"`.
   - تشغيل عامل الاستعادة الخلفي [`DocumentUploadRecoveryWorker`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/DocumentUploadRecoveryWorker.cs) بآلية حجز حصري (`LeaseOwner` / `LeaseExpiresAtUtc` + `ConcurrencyVersion` Token)، وتراجع متدرج 5 خطوات `[5s, 30s, 2m, 5m, 15m]`، وحماية كاملة للوثائق الدائمة ووثائق الـ `VerificationSnapshot` أثناء التنظيف في [`DocumentCleanupWorker`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/DocumentCleanupWorker.cs).
2. **المسار B — آلية الاستعادة الدائمة والتلقائية لاستقبال قضايا الإدارة (`CaseIngestion` وفق `AD-030`):**
   - توسيع [`VerificationRequest`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/VerificationRequest.cs) داخل سكيما `user_management` بحالة التتبع `CaseIngestionStatus` (`NotAttempted`, `InProgress`, `Delivered`, `RetryPending`, `Failed`) وحقول الإعادة والحجز والتشخيص (`IngestionCaseId`, `IngestionAttemptCount`, `LastIngestionAttemptAtUtc`, `NextIngestionRetryAtUtc`, `LastIngestionError`, `IngestionDeliveredAtUtc`, `IngestionLeaseOwner`, `IngestionLeaseExpiresAtUtc`, `ConcurrencyVersion`).
   - الحفاظ على نمط `AD-030`: إتمام حفظ الـ Snapshot و`VerificationRequest` في معاملة PostgreSQL محلية مستقلة، ثم محاولة [`IVerificationCaseIngestionService`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/IVerificationCaseIngestionService.cs) داخل العملية مع تسجيل `Delivered` أو `RetryPending`؛ وتشغيل [`VerificationCaseIngestionRetryWorker`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/VerificationCaseIngestionRetryWorker.cs) لاستعادة حالات التعثر وانتهاء المهلة بتراجع متدرج `[30s, 2m, 5m, 15m, 30m]` مع Replay آمن يمنع تكرار `VerificationCase`.

---

## 2. نتائج فحص الأدلة السابقة ومراجعة AD-020 / AD-030 (Baseline Revalidation)
قبل البدء بأي تعديل أو ترقية قاعدة بيانات:
- تمت مراجعة [architecture-decision-records.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/architecture-decision-records.md) (خاصة `AD-018` و`AD-020` و`AD-029` و`AD-030`) و[verification-retry-and-recovery-policy.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/administration/policies/verification-retry-and-recovery-policy.md) (`POL-ADM-01`) و[SC-09-verification-submission.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/scenarios/phase-03/SC-09-verification-submission.md).
- تبيّن في فحص قاعدة `hamoola_dev` قبل الهجرة وجود `457` صفاً في `user_management.verification_requests` (`118 Approved`, `51 Rejected`, `288 Submitted` منها `31` صفاً قديماً عائداً لاختبارات الوحدة المعزولة `'Test User'` دون هوية `AspNetUsers`). بناءً على ذلك، صُممت Migration بحيث تقوم بتعيين الصفوف السابقة للمرحلة كـ `'Delivered'` داخل جدول `user_management.verification_requests` فقط دون أي استعلام عابر للسكيمات ودون إعادة دفع صفوف الاختبارات القديمة عند الإقلاع.
- خُط الأساس المستلم من Phase 7 كان **326/326** اختباراً ناجحاً (`34 Admin + 108 UserManagement + 83 Identity + 101 Api.IntegrationTests`).

---

## 3. مقارنة الفجوات قبل Phase 7.1 وبعدها (Gap Comparison)

| المحور | الحالة قبل Phase 7.1 (Phase 7) | الحالة بعد Phase 7.1 (الحالية) | الدليل الاختباري المثبت |
|---|---|---|---|
| **تتبع عمليات رفع الملفات (`AD-020`)** | غياب جدول العمليات الدائم؛ نمط متزامن من 3 خطوات (`SaveTemp -> Promote -> DB`) دون تتبع لحالات `Initiated`..`Compensated`. | جدول `user_management.document_upload_operations` بجميع الحالات السبع وفهارس الحالة والمهلة والاستحقاق وقفل `ConcurrencyVersion`. | `TrackA_01`, `TrackA_02`, `TrackA_03` |
| **تعثر النقل الفيزيائي بعد الالتزام (`DatabaseCommitted -> FilesPromoted`)** | غير مدعوم؛ الترقية الفيزيائية كانت تسبق DB Commit. | `CommitDatabaseMetadataAsync` يلتزم أولاً بـ `"PendingPromotion"`، وإذا فشل النقل يُعاد `HTTP 500` ويُحتفظ بملف `.tmp` ليُستكمل عبر `DocumentUploadRecoveryWorker` دون إظهار الوثيقة غير الجاهزة في المسودة أو الجاهزية. | `TrackA_04`, `TrackA_05`, `StorageFault_PromoteTempThrows...` |
| **تنظيف الملفات اليتيمة وصون الـ Snapshots** | تنظيف ملفات `temp/` المنتهية فقط دون ربط بعمليات استعادة نشطة أو مسح للملفات الدائمة اليتيمة المثبتة. | `DocumentCleanupWorker` يصون ملفات `.tmp` المرتبطة بعمليات نشطة، ويمسح في `CleanProvenOrphanPermanentFilesAsync` فقط الملفات الدائمة القديمة التي لا مرجع لها في `profile_documents` أو `verification_snapshot_documents` أو `document_upload_operations`. | `TrackA_08` |
| **استعادة `CaseIngestion` بعد `SubmitDraftAsync` (`AD-030`)** | غياب حقول تتبع الاستقبال وغياب Worker لإعادة المحاولة عند تعطل `IVerificationCaseIngestionService` لحظة التقديم. | `VerificationRequest` يحفظ `IngestionStatus` وبيانات الحجز والخطأ والمهلة، و`VerificationCaseIngestionRetryWorker` يسترد `RetryPending` والمهل المنتهية (`NotAttempted`/`InProgress`) بالتراجع الأسي مع دعم الإعادة اليدوية عبر `RetryRequestIngestionAsync`. | `TrackB_01` .. `TrackB_06` |

---

## 4. تصميم وتنفيذ دورة حياة AD-020 الكاملة
1. **النموذج والكيان (`Domain`):**
   - [`DocumentUploadOperation.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/DocumentUploadOperation.cs): تعريف `DocumentUploadStatus` بالقيم السبع المعتمدة:
     - `Initiated = 1`, `FilesStaged = 2`, `DatabaseCommitted = 3`, `FilesPromoted = 4`, `Completed = 5`, `Failed = 6`, `Compensated = 7`.
2. **محرك التخزين (`BuildingBlocks`):**
   - [`IPhysicalStorageEngine.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Storage/IPhysicalStorageEngine.cs) و[`PhysicalStorageEngine.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Storage/PhysicalStorageEngine.cs):
     - إضافة `PromoteTempFileToPathAsync(tempRelativePath, destinationRelativePath)` بمخرجات حتمية **Idempotent** (إذا وُجد الملف النهائي سلفاً بعد انهيار بين النقل والتحديث يُعاد المسار بأمان دون استثناء فقدان ملف `temp`).
     - إضافة `ListPermanentFilesAsync(olderThan)` لدعم تدقيق اليتائم الآمن مع استثناء مجلد `temp`.
3. **المنسق الموحد (`DocumentUploadCoordinator`):**
   - [`DocumentUploadCoordinator.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Storage/DocumentUploadCoordinator.cs) (ينفذ أيضاً [`IDocumentUploadRecoveryService`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Interfaces/IDocumentUploadRecoveryService.cs)):
     - إنشاء سجل العملية `Initiated` بحجز `LeaseOwner` لمدة دقيقتين في PostgreSQL.
     - حفظ والتحقق من الملف في `temp/` (`SaveTempFileAsync`) -> تحديث الحالة إلى `FilesStaged` مع البصمة `Sha256Hash` والمسار الدائم المستهدف `PermanentRelativePath`. (أي فشل تحقق أمني هنا ينقل إلى `Failed` -> `Compensated` ويرجع `400 BadRequest`).
     - معاملة PostgreSQL محلية (`CommitDatabaseMetadataAsync`): إدراج `ProfileDocument` بحالة `"PendingPromotion"`، تعليم الوثيقة المستبدلة إن وُجدت بـ `"Superseded"`، رفع `Draft.EditVersion++`، وتحديث العملية إلى `DatabaseCommitted`. (أي تعارض تزامن أو قيد فريد هنا يحرر القفل عبر `CompensatePreCommitAsync` -> `Compensated` ويحذف ملف `.tmp` دون إنشاء أي ملف دائم).
     - `PromoteAndFinalizeAsync`: نقل الملف إلى المسار الدائم -> تحديث الحالة إلى `FilesPromoted` -> التحقق الفيزيائي من `SHA-256` -> تفعيل `ProfileDocument.DocumentStatus = "Uploaded"` وحذف الوثيقة القديمة غير المرتبطة بأي Snapshot (`DocumentReferenceGuard`) -> إنهاء العملية `Completed`.
4. **التكامل مع الخدمات الموجودة ومنع انكشاف الوثيقة المعلقة:**
   - تحديث [`UserProfileDraftService`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs) و[`PhysicalDocumentStorageService`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Storage/PhysicalDocumentStorageService.cs) للاعتماد المباشر على `DocumentUploadCoordinator` في مسارات الرفع والاستبدال والرفع المنفصل (`StandaloneUpload`).
   - عزل `"PendingPromotion"` تماماً في `UserProfileDraftService`:
     - لا تُعرض في `BuildDraftViewDtoAsync`.
     - لا تُحتسب في `ValidateReadinessAsync`، وتضاف رسالة خطأ صريحة تمنع التقديم ما دامت أي وثيقة في `"PendingPromotion"` أو أي عملية رفع غير منتهية نشطة.
     - تُستبعد من `SubmitDraftAsync` وتُرفض محاولات الاستبدال/الحذف المتداخلة عليها برمز `409 UPLOAD_IN_PROGRESS`، ولا تُبث عبر `GetDraftDocumentStreamAsync` (`404 NotFound`).

---

## 5. آلية الـ Recovery والـ Cleanup لرفع الملفات
- **الاستعادة الخلفية ([`DocumentUploadRecoveryWorker`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/DocumentUploadRecoveryWorker.cs)):**
  - يعمل دورياً كل `10` ثوانٍ ويستدعي `IDocumentUploadRecoveryService.ProcessPendingOperationsAsync`.
  - يكتسب حجزاً ذرياً حصرياً بتحديث `LeaseOwner`, `LeaseExpiresAtUtc`, و`ConcurrencyVersion`؛ أي تنافس متزامن يواجه `DbUpdateConcurrencyException` وينسحب بصمت دون تكرار تنفيذ.
  - **سلوك الاستعادة حسب المرحلة:**
    - `Initiated` / `FilesStaged` (بعد انتهاء مهلة 2m): تعويض وحذف `.tmp` والانتقال إلى `Compensated`.
    - `DatabaseCommitted`: استكمال `PromoteTempFileToPathAsync` والتحقق من `SHA-256` -> `FilesPromoted` -> `Completed`. وعند الفشل المؤقت يزداد `RetryCount` وتُجدول `NextRetryAtUtc` وفق الجدول `[5s, 30s, 2m, 5m, 15m]` حتى الاستنفاد (`IsExhausted = true`, `Status = Failed`).
    - إذا فُقد ملف `.tmp` بعد `DatabaseCommitted` (`TEMP_FILE_MISSING`) أو فشل `SHA-256` بعد الترقية (`CHECKSUM_MISMATCH`): ينفذ `CompensateCommittedDatabaseAsync` معاملة محلية آمنة تزيل فقط سجل `PendingPromotion` الجديد غير الموثق، وتُعيد الوثيقة المستبدلة (`ReplacedDocumentId`) إلى `"Uploaded"` مع الحفاظ التام على جميع `VerificationSnapshotDocuments`.
    - `FilesPromoted`: يعيد التحقق من `SHA-256` على الملف الدائم ويكمل التحويل إلى `Completed` و`"Uploaded"` دون إعادة محاولة نقل مفقود.
- **التنظيف المحمي ([`DocumentCleanupWorker`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/DocumentCleanupWorker.cs)):**
  - يستثني أي ملف `.tmp` منتهي العمر إذا كان مرتبطاً بعملية غير منتهية (`!= Completed && != Compensated`) في `document_upload_operations`.
  - ينفذ مسح `CleanProvenOrphanPermanentFilesAsync` لحذف الملفات الدائمة المتروكة الأقدم من مدة الاحتفاظ (24 ساعة افتراضياً) **فقط** عند ثبوت عدم وجود أي مرجع لها في `profile_documents` ولا `verification_snapshot_documents` ولا `document_upload_operations (Status != Compensated)`.

---

## 6. تصميم وتنفيذ آلية استعادة CaseIngestion وفق AD-030
- **الحدود واستقلالية التخزين (`AD-030`):**
  - حافظنا بالكامل على فصل قواعد البيانات: `UserManagement` يملك ويكتب فقط في جدوله `user_management.verification_requests`، ولا يقرأ ولا يكتب جداول `administration` مباشرة، كما أن `Administration` لا يقرأ جداول `user_management`. يتم الاتصال حصراً عبر العقد [`IVerificationCaseIngestionService`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/IVerificationCaseIngestionService.cs).
- **التدفق عند التقديم (`UserProfileDraftService.SubmitDraftAsync`):**
  - استخراج رقم الهاتف من جدول `user_management.registration_processes` المملوك لـ `UserManagement`.
  - ضمن معاملة PostgreSQL المحلية للتقديم: يُنشأ `VerificationSnapshot` + `VerificationSnapshotDocuments` + `VerificationRequest` مضبوطاً على `IngestionStatus = InProgress` مع حجز مؤقت `IngestionLeaseOwner` (`2m`) لمنع تسابق العامل الخلفي مع المحاولة المتزامنة الأولى.
  - بعد التزام المعاملة المحلية: يُستدعى `_caseIngestionService.IngestCaseAsync(...)` داخل `try/catch`:
    - عند النجاح: تحديث الحالة إلى `Delivered` مع حفظ `IngestionCaseId` و`IngestionDeliveredAtUtc` وتحرير الحجز، وإرجاعها في `SubmitDraftResponse`.
    - عند التعثر أو انتهاء المهلة: تحديث الحالة إلى `RetryPending` مع زيادة `IngestionAttemptCount`، حفظ `LastIngestionError`، وتحديد `NextIngestionRetryAtUtc = now + 30s`، مع بقاء التقديم المحلي ناجحاً (`200 OK`) وعدم ضياع `VerificationSnapshot`.
- **العامل الخلفي والـ Replay الآمن ([`VerificationCaseIngestionRetryWorker`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/VerificationCaseIngestionRetryWorker.cs)):**
  - ينفذ [`IVerificationCaseIngestionRetryService`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Interfaces/IVerificationCaseIngestionRetryService.cs) ويفحص كل `15` ثانية الصفوف المستحقة في `RetryPending` (`NextIngestionRetryAtUtc <= now`) أو الصفوف التي تعطل فيها الخادم قبل انتهاء التسليم (`NotAttempted` / `InProgress` مع `IngestionLeaseExpiresAtUtc <= now`).
  - يكتسب حجزاً ذرياً عبر `ConcurrencyVersion`، ويطبق تراجعاً أسياً `[30s, 2m, 5m, 15m, 30m]` حتى `6` محاولات إجمالية (محاولة أولية + 5 إعادات) بعدها يتحول إلى `Failed` لإيقاف الدوران اللانهائي وإتاحة الاستعادة الإدارية عبر `RetryRequestIngestionAsync`.
  - عند إعادة المحاولة لحالة أنشأت فيها الإدارة `VerificationCase` فعلاً قبل أن يثبت `UserManagement` التسليم، يعيد [`VerificationCaseIngestionService`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationCaseIngestionService.cs) المعرف القائم `existing.Id` بصورة Idempotent، فيُحدَّث الطلب إلى `Delivered` بصفر قضايا مكررة.

---

## 7. الترحيلات (`Migrations`) والتعديلات على `hamoola_dev`
- **ملف الترحيل الجديد:** [`20261125002714_AddDurableUploadAndCaseIngestionLifecycle.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Migrations/20261125002714_AddDurableUploadAndCaseIngestionLifecycle.cs)
- **التغييرات المطبقة على سكيما `user_management` في `hamoola_dev` فقط:**
  1. إنشاء جدول `user_management.document_upload_operations` بـ `33` عموداً و`6` فهارس (`ix_document_upload_operations_user_id`, `ix_document_upload_operations_user_profile_id`, `ix_document_upload_operations_target_document_id`, `ix_document_upload_operations_status`, `ix_document_upload_operations_next_retry_at_utc`, `ix_document_upload_operations_lease_expires_at_utc`).
  2. إضافة الأعمدة العشرة الجديدة إلى `user_management.verification_requests` مع فهارس `ix_verification_requests_ingestion_status`, `ix_verification_requests_next_ingestion_retry_at_utc`, `ix_verification_requests_ingestion_lease_expires_at_utc`.
  3. **صون البيانات التاريخية:** خلو `Up()` من أي `DropTable` أو `DropColumn` أو حذف صفوف؛ ومعالجة آمنة محصورة في سكيما `user_management` لتعيين الصفوف السابقة للمرحلة (`457` صفاً تاريخياً) على `'Delivered'` لمنع إعادة دفع سجلات قديمة أو صفوف وحدة اختبارية سابقة.
  4. توفير دالة `Down()` عكسية كاملة.

---

## 8. مصفوفة اختبارات الأعطال والتزامن والاستعادة (Phase 7.1 Test Matrix)
جميع الاختبارات الـ 18 الجديدة نُفذت فعلياً في [`Phase71CriticalRecoveryGapsTests.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase7/Phase71CriticalRecoveryGapsTests.cs) مقابل PostgreSQL الحي (`hamoola_dev`) وخوادم HTTP متكاملة مع إعادة بناء Host:

| الاختبار | العطل / التزامن المحقون | النتيجة المثبتة | الحالة |
|---|---|---|---|
| `TrackA_01` | رفع طبيعي عبر HTTP | المرور الكامل إلى `Completed` + `Uploaded` + حذف `.tmp` + بث `200` ببصمة `SHA-256` مطابقة | Passed |
| `TrackA_02` | ملف تنفيذي مقنع بصيغة PNG أثناء Staging | `400 BadRequest` + انتقال `Initiated -> Failed -> Compensated` (`STAGING_VALIDATION_FAILED`) + `0` ملفات دائمة | Passed |
| `TrackA_03` | تعارض `EditVersion` في Commit بعد `FilesStaged` | `DbUpdateConcurrencyException -> 409 CONCURRENCY_CONFLICT` + انتقال `FilesStaged -> Compensated` + حذف `.tmp` | Passed |
| `TrackA_04` | حقن فشل `PromoteTempFileToPathAsync` | `HTTP 500`، إخفاء الوثيقة `"PendingPromotion"` من DraftView/Readiness/Stream، ثم استعادتها آلياً لـ `Completed` بعد زوال العطل | Passed |
| `TrackA_05` | محاكاة انهيار الخادم في `FilesPromoted` ثم تشغيل `Host 2` | استعادة `Host 2` بالتحقق من `SHA-256` وإنهاء العملية `Completed` دون إعادة نقل مفقود | Passed |
| `TrackA_06` | فقدان `.tmp` بعد `DatabaseCommitted` أثناء استبدال وثيقة مرجعية | تعويض `TEMP_FILE_MISSING -> Compensated` + حذف السجل المعلق + إعادة الوثيقة الأصلية إلى `Uploaded` وصون `VerificationSnapshotDocuments` | Passed |
| `TrackA_07` | حجز منتهي على `Host 1` + تسابق `DocumentUploadRecoveryWorker` x2 على `Host 2` | فائز واحد حصري (`PromoteCalls == 1`) واستعادة الحجز المنتهي دون تكرار | Passed |
| `TrackA_08` | تشغيل `DocumentCleanupWorker` مع ملفات `.tmp` نشطة + Snapshot + يتيم دائم قديم | حذف اليتيم المؤقت والدائم المثبت فقط؛ صون `.tmp` النشط للاستعادة وملف `VerificationSnapshot` | Passed |
| `TrackB_01` | حقن فشل لحظي في `IngestCaseAsync` عند التقديم | بقاء `Submitted` (`HTTP 200`) وتسجيل `RetryPending` ثم تسليم العامل للقضية بحالة `Open` في الإدارة | Passed |
| `TrackB_02` | فشل مستمر عبر كل درجات Backoff (6 محاولات) | تدرج `[30s, 2m, 5m, 15m, 30m]` -> `Failed` + إيقاف السحب الآلي + نجاح `RetryRequestIngestionAsync` يدوياً | Passed |
| `TrackB_03` | انهيار الخادم في حالة `InProgress` بحجز منتهي قبل التسليم | التقاط `Host 2` عند الإقلاع وتسليم قضية واحدة `Open` (`Delivered`) | Passed |
| `TrackB_04` | Timeout بعد إنشاء القضية في `Administration` وقبل تحديث `UserManagement` | replay idempotent من العامل يعيد `VerificationCaseId` القائم ويُغلق `Delivered` بـ `0` قضايا مكررة | Passed |
| `TrackB_05` | تسابق 4 استدعاءات `VerificationCaseIngestionRetryWorker` بالتوازي | فائز حجز حصري واحد وقضية واحدة فقط في `administration.verification_cases` | Passed |
| `TrackB_06` (x5) | المسار الكامل للاستعادة عبر الأنواع الخمسة (`Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`) | قبول التقديم مع فشل مبدئي -> استعادة جميع الأنواع الخمسة كـ `Open` مع مطابقة الهاتف و`AccountType` وسلامة وثائق Snapshot | Passed (5/5) |

---

## 9. نتائج اختبارات الحل الكامل مقارنة بخط الأساس (Full Solution Verification & Baseline Comparison)
نتيجة آخر تشغيل كامل للحل بعد آخر تعديل (`dotnet build "Hamoola-Backend/Hamoola.slnx" --no-restore -p:NuGetAudit=false` ثم `dotnet test "Hamoola-Backend/Hamoola.slnx" --no-build --no-restore`):

| مشروع الاختبار | الأساس Phase 6 | خط الأساس Phase 7 | بعد Phase 7.1 (Passed) | Failed | Skipped | الزيادة عن Phase 7 |
|---|---|---|---|---|---|---|
| `Hamoola.Administration.Tests` | 34 | 34 | **34** | 0 | 0 | 0 |
| `Hamoola.UserManagement.Tests` | 100 | 108 | **108** | 0 | 0 | 0 |
| `Hamoola.Identity.Tests` | 83 | 83 | **83** | 0 | 0 | 0 |
| `Hamoola.Api.IntegrationTests` | 83 | 101 | **119** | 0 | 0 | **+18** |
| **الإجمالي العام** | **300** | **326** | **344** | **0** | **0** | **+18** |

**تفسير التحديث الاختباري الوحيد على خط الأساس السابق (`Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs`):**
- في Phase 7 كان الاختبار `StorageFault_PromoteTempThrows_CleansUpTempFileAndPreservesVersion` يتحقق من النمط السابق (حيث كان النقل يسبق التزام DB ويحذف `.tmp`). تم تحديثه في Phase 7.1 إلى `StorageFault_PromoteTempThrows_RetainsDatabaseCommittedPendingRecovery_And_RecoversCleanly` وتحديث اختباري تعارض Commit (`StorageFault_DbCommitConflictDuringUpload_...` و`StorageFault_ReplaceReferencedDocumentFailsOnConcurrency_...`) في [`Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Phase7/Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs) لتتطابق مع الترتيب الإلزامي المعتمد في `AD-020` (`FilesStaged -> DatabaseCommitted -> FilesPromoted`) وإثبات إخفاء `"PendingPromotion"` واستعادة العامل ثم التعويض عند تعارض ما قبل Commit دون إنشاء ملف دائم.
- تم كذلك توسيع اختبار `CaseIngestionFault_DuringSubmit_...` ليتحقق من تسجيل `CaseIngestionStatus.RetryPending` و`NextIngestionRetryAtUtc` و`IngestionAttemptCount == 1`.

---

## 10. تدقيق سلامة قاعدة البيانات والتخزين الفيزيائي بعد الاختبارات
نتائج الاستعلامات القرائية المباشرة على `hamoola_dev` (`hamoola-dev-pg`) ومسار التخزين `C:\Users\shiha\Desktop\HamoolaStorage\identity-documents` بعد اكتمال اختبارات الحل الكامل (344/344):

- **سجل الهجرات (`user_management."__EFMigrationsHistory"`):** `4` ترحيلات مطبقة بالكامل، آخرها `20261125002714_AddDurableUploadAndCaseIngestionLifecycle`.
- **عمليات الرفع (`user_management.document_upload_operations`):**
  - `Completed`: **`211`**
  - `Compensated`: **`24`**
  - أي حالة عالقة أو قيد إعادة محاولة أو فاشلة: **`0`**
- **وثائق الملفات الشخصية (`user_management.profile_documents`):**
  - `Uploaded`: **`1,199`**، `Superseded`: **`44`**
  - أي وثيقة عالقة في `"PendingPromotion"`: **`0`**
- **وثائق اللقطات التاريخية (`user_management.verification_snapshot_documents`):**
  - الإجمالي: **`1,041`** وثيقة (`null_doc_id = 0`) — صيانة تاريخية بنسبة 100%.
- **استقبال القضايا (`user_management.verification_requests`):**
  - `Delivered`: **`539`**
  - `Failed`: **`1`** (الصف `8f9a2ada-fe3d-4b33-aa1b-ecfbbcffc6be` العائد للكيان الاختباري المعزول `'Test User'` في اختبار الوحدة `CaseIngestionFault_DuringSubmit`؛ دخل مسار إعادة المحاولة أثناء اختبار الفشل الكامل `TrackB_02` ووصل بسلام لحالة `Failed` عند المحاولة 6 فتوقف سحبه التلقائي).
  - حالات `NotAttempted` / `InProgress` / `RetryPending`: **`0`**
- **توزع قضايا الإدارة عبر الأنواع الخمسة (`administration.verification_cases`):**
  - `Commercial`: `39` | `Driver`: `181` | `Individual`: `213` | `TransportCompany`: `39` | `TransportOffice`: `39` (المجموع `511`، التكرار = **`0`**).
- **فحوصات التفرد والنزاهة الشاملة:**
  - `dup_drafts`: **`0`** | `dup_active_docs`: **`0`** | `dup_cases`: **`0`** | `multi_claims`: **`0`** | `stuck_decisions`: **`0`** | `missing_identity`: **`0`** | `missing_profile`: **`0`**
- **التخزين الفيزيائي الفعلي:** **`711`** ملفاً دائماً سليماً و**`0`** ملفات عالقة في `temp/`.

---

## 11. تقييم الالتزام بالقرارات المعمارية المعتمدة
- **`AD-018` و`AD-020` (دورة الرفع والتعويض):** التزام كامل بالحالات السبع، مرحلة `FilesStaged` قبل Commit، التزام DB أولاً بحالة `"PendingPromotion"`، نقل Idempotent، التحقق من `SHA-256`، التعويض الآمن للمسودة دون إتلاف المراجع، وعزل التنفيذ عن المعاملات الطويلة.
- **`AD-029` (حماية اللقطات التاريخية):** صيانة 100% لوثائق `VerificationSnapshotDocuments` و`Superseded` وعدم حذف أي ملف مرجعي في التنظيف أو التعويض.
- **`AD-030` (حدود الموديولات والـ Direct In-Process Coordination):** لم تُستخدم أي معاملة قاعدة بيانات مشتركة، لم يقرأ أي موديول جداول الآخر مباشرة، ولم يُعتمد نمط Outbox العام؛ تم الالتزام الكامل بعقود `BuildingBlocks` والمعاملات المحلية المستقلة مع عامل استعادة خاص بـ `UserManagement`.
- **`AD-013`, `AD-015`, `AD-025`, `POL-ADM-01`:** محفوظة بالكامل كما أثبتتها اختبارات التراجع الشاملة.

---

## 12. المخاطر المتبقية (Remaining Risks)
1. **واجهة HTTP إدارية لاستدعاء `RetryRequestIngestionAsync` يدوياً (Operational Nice-to-Have):** الآلية التطبيقية `IVerificationCaseIngestionRetryService.RetryRequestIngestionAsync(requestId)` منفذة ومختبرة عبر الاختبارات، ولا توجد حالياً Endpoint خارجية مخصصة لإعادة دفع طلب `Failed` من لوحة تحكم المشرف الخارق (لا تعيق Phase 8 في بيئة التطوير ويمكن إضافتها عند الحاجة التشغيلية لاحقاً بموافقة المالك).
2. **مفاتيح الحماية غير المضبوطة في الإقلاع التطويري العادي (`ephemeral-*`):** كما وُثّق في Phase 7، يجب تمرير مفاتيح `IdentitySecurity:*` و`RegistrationSecurity:*` عبر Secrets/Env في البيئات الفعلية لضمان استمرار صلاحية تحديات OTP قيد الإدخال عند إعادة تشغيل عملية النظام (OS Process Kill).

---

## 13. الحكم الصريح على جاهزية Phase 8
- **الحكم النهائي:** **نعم — المنصة جاهزة تماماً للانتقال إلى Phase 8 (التجارب الحية المتكاملة A وB على `hamoola_dev`).**
- لقد تم إغلاق فجوتي Phase 7 (`AD-020` و`CaseIngestion` Durable Auto-Retry) برمجياً وهيكلياً واختبارياً بنجاح **344/344** اختباراً (`0 Failed, 0 Skipped`) وتأكيد سلامة قاعدة `hamoola_dev` والتخزين الفيزيائي دون أي تراجع معماري أو بيانات يتيمة.
- **ملاحظة التنفيذ:** تم التوقف عند هذا الحد التزاماً بقواعد Phase 7.1 ولم يبدأ تنفيذ Phase 8 بعد.

---

## 14. حالة Git (Git Status)
- **الفرع النشط:** `feature/add-transportresources-support-modules`
- **تأكيد الالتزام:** لم يتم تنفيذ أي `git commit` أو `git push` أو `git merge`.
- **الملفات الجديدة والمعدلة في Phase 7.1:**
  - **Domain & Application:** [`DocumentUploadOperation.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/DocumentUploadOperation.cs), [`VerificationRequest.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/VerificationRequest.cs), [`DraftDtos.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Drafts/DTOs/DraftDtos.cs), [`IDocumentUploadRecoveryService.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Interfaces/IDocumentUploadRecoveryService.cs), [`IVerificationCaseIngestionRetryService.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Interfaces/IVerificationCaseIngestionRetryService.cs)
  - **BuildingBlocks & Infrastructure:** [`IPhysicalStorageEngine.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Storage/IPhysicalStorageEngine.cs), [`PhysicalStorageEngine.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Storage/PhysicalStorageEngine.cs), [`UserManagementDbContext.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/UserManagementDbContext.cs), [`DocumentUploadOperationConfiguration.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Configurations/DocumentUploadOperationConfiguration.cs), [`VerificationRequestConfiguration.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Configurations/VerificationRequestConfiguration.cs), [`DocumentUploadCoordinator.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Storage/DocumentUploadCoordinator.cs), [`PhysicalDocumentStorageService.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Storage/PhysicalDocumentStorageService.cs), [`UserProfileDraftService.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs), [`DocumentUploadRecoveryWorker.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/DocumentUploadRecoveryWorker.cs), [`VerificationCaseIngestionRetryWorker.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/VerificationCaseIngestionRetryWorker.cs), [`DocumentCleanupWorker.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/DocumentCleanupWorker.cs), [`UserManagementModuleExtensions.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/UserManagementModuleExtensions.cs)
  - **Migration:** [`20261125002714_AddDurableUploadAndCaseIngestionLifecycle.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Migrations/20261125002714_AddDurableUploadAndCaseIngestionLifecycle.cs) (+ `.Designer.cs` & `UserManagementDbContextModelSnapshot.cs`)
  - **Tests & Docs:** [`Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Phase7/Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs), [`Phase71CriticalRecoveryGapsTests.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase7/Phase71CriticalRecoveryGapsTests.cs), [`phase-07.1-critical-recovery-gaps-report.md`](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-07.1-critical-recovery-gaps-report.md), [`registration-to-administration-e2e-readiness-plan.md`](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/registration-to-administration-e2e-readiness-plan.md)

