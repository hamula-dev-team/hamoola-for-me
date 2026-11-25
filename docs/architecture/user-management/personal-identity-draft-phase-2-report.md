# تقرير تنفيذ Phase 2 — قواعد امتدادات المستندات وتعويض الاستبدال (`Personal Identity Draft — Phase 2 Report`)

**تاريخ التقرير:** 2026-11-25  
**الحالة النهائية:** **`PHASE 2 COMPLETED`**

---

## 1. ملخص التنفيذ
تم تنفيذ نطاق `Phase 2` بالكامل وفق خطة التنفيذ المعتمدة [personal-identity-draft-implementation-plan.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-implementation-plan.md) وقرارات `AD-017`, `AD-020`, `AD-029`, `AD-030`:
- تقييد صور الهوية الشخصية الأربع (`PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`) حصراً بصيغ `.jpg`, `.jpeg`, `.png` ومنع `.pdf` لها عبر `DocumentType` دون تعديل `PhysicalStorageOptions.AllowedExtensions` العامة.
- حفظ الحالة الأصلية للمستند المستبدَل في `DocumentUploadOperation.ReplacedDocumentPreviousStatus` عند البدء وقبل التحويل إلى `Superseded` في `DatabaseCommitted`، واستعادتها بدقة عند `Compensated` دون الاعتماد على `RejectionReason` ودون المساس بـ `EditVersion` أو اللقطات التاريخية أو أي مستند أحدث نشط.
- إضافة اختبارات Phase 2 الشاملة (`20` حالة اختبارية جديدة) وتشغيل البناء وجميع حزم الاختبارات بنجاح 100%.

---

## 2. الملفات الجديدة والمعدلة

### ملفات معدلة (Production)
- [IFileIntegrityValidator.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Storage/IFileIntegrityValidator.cs)
- [FileIntegrityValidator.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Storage/FileIntegrityValidator.cs)
- [IPhysicalStorageEngine.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Storage/IPhysicalStorageEngine.cs)
- [PhysicalStorageEngine.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Storage/PhysicalStorageEngine.cs)
- [DocumentUploadCoordinator.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Storage/DocumentUploadCoordinator.cs)

### ملفات جديدة ومعدلة (Tests)
- **جديد:** [Phase2DocumentRulesAndCompensationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Phase2/Phase2DocumentRulesAndCompensationTests.cs)
- **معدل (توافق واجهة `IPhysicalStorageEngine` وعزل التوازي):**
  - [Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Phase7/Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs)
  - [Phase71CriticalRecoveryGapsTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase7/Phase71CriticalRecoveryGapsTests.cs)
  - [Phase72CrashRecoveryAndIsolationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase7/Phase72CrashRecoveryAndIsolationTests.cs)

---

## 3. قواعد الامتدادات حسب `DocumentType`
- أضيف overload جديد في `IFileIntegrityValidator.Validate(..., IReadOnlyCollection<string>? allowedExtensionsOverride)` و`IPhysicalStorageEngine.SaveTempFileAsync(..., IReadOnlyCollection<string>? allowedExtensions, ...)`.
- في `DocumentUploadCoordinator.GetAllowedExtensionsForDocumentType(string documentType)`:
  - للأنواع `PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`: تُمرّر القائمة الحصرية `[".jpg", ".jpeg", ".png"]`.
  - لبقية أنواع المستندات (مثل `CommercialRegistryPdf`, `TaxCard`, `TransportAuthorityLicensePdf`): يُمرّر `null` لتستمر القواعد العامة المعتمدة بما فيها `.pdf`.
- تستمر جميع فحوصات الأمان في `FileIntegrityValidator`: التحقق من الحجم (`MinFileSizeBytes`/`MaxFileSizeBytes`)، التحقق من `Magic Bytes`، مطابقة الامتداد مع التوقيع الفعلي (`SIGNATURE_EXTENSION_MISMATCH`)، ومنع Path Traversal.

---

## 4. تفاصيل حفظ واستعادة `ReplacedDocumentPreviousStatus`
1. **عند إنشاء العملية (`Initiated`):** تسجيل `ReplacedDocumentPreviousStatus = replacedDoc?.DocumentStatus`.
2. **في معاملة `DatabaseCommitted`:** تثبيت `op.ReplacedDocumentPreviousStatus = replacedDoc.DocumentStatus` ذرياً قبل تحويل `replacedDoc.DocumentStatus = "Superseded"`.
3. **عند نجاح `Completed`:** تبقى حالة المستند القديم `Superseded` إذا كان مرتبطاً بـ `VerificationSnapshot` (مع الحفاظ على الملف الفيزيائي)، أو يُزال السجل غير المرجع وفق `AD-029`.
4. **عند `Compensated` (`CompensateCommittedDatabaseAsync`):**
   - فحص عدم وجود مستند أحدث نشط لنفس `(UserProfileId, DocumentType)` (`id != op.TargetDocumentId && id != oldDoc.Id && document_status != 'Superseded'`).
   - إذا لم يوجد مستند أحدث نشط، تُستعاد الحالة الدقيقة عبر `op.ReplacedDocumentPreviousStatus` مع إبقاء `RejectionReason` و`EditVersion` دون تغيير، دون استخدام `RejectionReason` لاستنتاج الحالة.
   - آمنة عند `Retry`/`Restart` لثبات الحقل في PostgreSQL وإهمال العمليات المكتملة/المعوّضة (`Completed`/`Compensated`).

---

## 5. نتائج الاختبارات التفصيلية

| حزمة الاختبار | الناجح | الفاشل | المتخطى | الإجمالي |
|---|---:|---:|---:|---:|
| **`Hamoola.UserManagement.Tests`** (تشمل 20 حالة في `Phase2DocumentRulesAndCompensationTests`) | **137** | **0** | **0** | **137** |
| **`Hamoola.Administration.Tests`** | **36** | **0** | **0** | **36** |
| **`Hamoola.Identity.Tests`** | **83** | **0** | **0** | **83** |
| **`Hamoola.Api.IntegrationTests`** | **135** | **0** | **0** | **135** |

---

## 6. نتائج Build والاختبارات التكاملية
- **Build (`Hamoola.slnx`):** نجح (`0 Errors`).
- **الاختبارات التكاملية (`Hamoola.Api.IntegrationTests`):** نجحت بالكامل (`135/135`) على `hamoola_test` دون أي تراجع.

---

## 7. أدلة عدم تغيير سياسة PDF العامة
- لم يُحذف `.pdf` من `PhysicalStorageOptions.AllowedExtensions`.
- أثبتت اختبارات `Phase2DocumentRulesAndCompensationTests.NonIdentityDocuments_ShouldContinueAcceptingPdf` و`IdentityImages_ShouldRejectPdf_WhileGlobalOptionsKeepPdfAllowed` استمرار وجود `.pdf` في `PhysicalStorageOptions.AllowedExtensions` وقبول `.pdf` لـ `CommercialRegistryPdf` و`TaxCard` و`TransportAuthorityLicensePdf` ورفضه لصور الهوية الأربع.

---

## 8. أدلة عدم المساس بالمستندات التاريخية وSnapshots
- أثبت اختبار `SuccessfulReplacement_WithHistoricalSnapshotReference_KeepsReplacedDocSupersededAndPreservesSnapshotAndFile` بقاء المستند القديم المرتبط بـ `VerificationSnapshotDocument` بحالة `Superseded` وبقاء ملفه الفيزيائي محفوظاً على القرص.
- في `CompensateCommittedDatabaseAsync`، لا يُحذف أي `ProfileDocument` مرتبط بـ `VerificationSnapshotDocuments`.

---

## 9–12. قواعد البيانات، الاختلافات، والضوابط
- **قواعد البيانات التي تم الاتصال بها:** `hamoola_unit_tests` (`localhost:5434`) لاختبارات `UserManagement.Tests` و`hamoola_test` (`localhost:5434`) لاختبارات `Api.IntegrationTests`.
- **تأكيد `hamoola_dev`:** لم يتم الاتصال بـ `hamoola_dev` مطلقاً ولم تُطبّق عليها أي Migration.
- **اختلافات/مخاطر/اختبارات غير مكتملة:** لا توجد؛ احتاجت اختبارات الاسترداد المتوازية (`Phase2DocumentRulesAndCompensationTests` و`Phase7DraftFreezeConcurrencyAndStorageFaultTests`) إلى `[Collection("DocumentUploadRecovery")]` لمنع تداخل `ProcessPendingOperationsAsync` على `hamoola_unit_tests`.
- **تأكيد Git:** لم يُنفّذ أي `commit` أو `push` أو `merge`، ولم تبدأ `Phase 3`.

**`PHASE 2 COMPLETED`**

