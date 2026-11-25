# تقرير تنفيذ Phase 5 — تكامل Administration وتوجيه `DraftSubjectType` (`Personal Identity Draft — Phase 5 Report`)

**تاريخ التقرير:** 2026-11-25  
**الحالة النهائية:** **`PHASE 5 COMPLETED`** (بانتظار الموافقة الصريحة لبدء `Phase 6-A` — لم تبدأ `Phase 6-A` أو `Phase 6-B`).

---

## 1. ملخص الفحص الأولي
- في بداية Phase 5 تم فحص موديول `Administration` بالكامل (`VerificationCaseIngestionService`, `VerificationQueueService`, `VerificationQueueController`, `VerificationReviewService`, `VerificationDecisionService`, `VerificationRetryWorker`, `VerificationQueueDto`, `VerificationCaseDetailsDto`).
- **الفجوات التي رُصدت قبل التعديل:**
  1. `VerificationCaseIngestionService.IngestCaseAsync` لم يكن يحفظ `request.DraftSubjectType` أو يتحقق من صحة القيمة المعرفة في `DraftSubjectType`.
  2. `VerificationQueueItemDto`, `VerificationQueueFilter`, `VerificationQueueController`, و`VerificationCaseDetailDto` لم تكن تتضمن `DraftSubjectType`.
  3. `VerificationDecisionService` و`VerificationRetryWorker` كانا يرسلان جميع القضايا إلى منسقي `PersonalIdentity` دون فحص `DraftSubjectType`.

---

## 2. خريطة تدفق `DraftSubjectType`
```text
UserProfileDraftService.SubmitDraftAsync / VerificationCaseIngestionRetryWorker
  └─> VerificationSnapshot.DraftSubjectType (PersonalIdentity)
  └─> VerificationRequest.DraftSubjectType (PersonalIdentity)
  └─> VerificationCaseIngestionRequest.DraftSubjectType (AD-030 Direct In-Process)
        └─> VerificationCaseIngestionService.IngestCaseAsync (حفظ + تحقق + Idempotency)
              └─> VerificationCase.DraftSubjectType (administration.verification_cases)
                    ├─> VerificationQueueService / VerificationQueueController (عرض + فلتر اختياري)
                    ├─> VerificationReviewService.GetCaseDetailsAsync (عرض تفاصيل القضية)
                    └─> VerificationDecisionService & VerificationRetryWorker
                          ├─ PersonalIdentity / NULL -> IVerificationPromotionCoordinator / IDraftActionRequiredCoordinator
                          └─ DriverLicense / Vehicle* -> حظر التوجيه الخاطئ إلى PersonalIdentity حتى بناء منسقاتها
```

---

## 3. الملفات المنشأة والمعدلة

### ملفات معدلة (Production)
- [VerificationCaseIngestionService.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationCaseIngestionService.cs)
- [VerificationQueueDto.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Application/DTOs/VerificationQueueDto.cs)
- [VerificationCaseDetailsDto.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Application/DTOs/VerificationCaseDetailsDto.cs)
- [VerificationQueueController.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/APIs/Controllers/VerificationQueueController.cs)
- [VerificationQueueService.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationQueueService.cs)
- [VerificationReviewService.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationReviewService.cs)
- [VerificationDecisionService.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationDecisionService.cs)
- [VerificationRetryWorker.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Workers/VerificationRetryWorker.cs)

### ملفات جديدة (Tests)
- [Phase5DraftSubjectTypeRoutingTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Administration.Tests/Unit/Phase5/Phase5DraftSubjectTypeRoutingTests.cs)
- [Phase5AdministrationDraftSubjectTypeIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase5/Phase5AdministrationDraftSubjectTypeIntegrationTests.cs)

---

## 4–7. التعديلات المعمارية، معالجة الأنواع الخمسة، السجلات التاريخية `NULL`، وRetry/Idempotency
- **الأنواع الخمسة المعتمدة:** `PersonalIdentity`, `DriverLicense`, `VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer` تُحفظ وتُسترجع وتُفلتر عبر `GET /api/administration/verification-queue?draftSubjectType=...` بدقة، مع رفض القيم غير المعرفة (`(DraftSubjectType)999`) بـ `Succeeded = false` عند Ingestion و`400 BadRequest` في Queue API.
- **عدم خلط المسودات:** التوجيه في `VerificationDecisionService` و`VerificationRetryWorker` يوجه `PersonalIdentity` (و`NULL` التاريخية) فقط إلى منسقي `UserManagement`؛ أما `DriverLicense` و`Vehicle*` فممنوعة من التوجيه الخاطئ إلى `UserProfileDraft` / `PersonalIdentity`.
- **السجلات التاريخية `NULL`:** تبقى `DraftSubjectType = NULL` دون أي Backfill تخميني أو تحويل تلقائي إلى `PersonalIdentity`، وتستمر قراءتها ومعالجتها في الطابور والقرارات.
- **Idempotency & Retry:** إعادة Ingestion لنفس `VerificationRequestId` تعيد `CaseId` القائم دون تكرار؛ و`VerificationRetryWorker` يحافظ على `DraftSubjectType` المخزنة في `VerificationCase` عند كل إعادة محاولة.
- **حدود الموديولات (`AD-030`):** لا توجد أي كتابة عابرة بين `Administration` و`UserManagement` أو `TransportResources`.

---

## 8. نتائج Build والاختبارات (بعد آخر تعديل)

| الحزمة | الناجح | الفاشل | المتخطى | الإجمالي |
|---|---:|---:|---:|---:|
| **Solution Build (`Hamoola.slnx`)** | **نجح (`0 Errors`)** | — | — | — |
| **`Hamoola.Administration.Tests`** (تشمل `Phase5DraftSubjectTypeRoutingTests`) | **42** | **0** | **0** | **42** |
| **`Hamoola.UserManagement.Tests`** | **152** | **0** | **0** | **152** |
| **`Hamoola.Identity.Tests`** | **83** | **0** | **0** | **83** |
| **`Hamoola.Api.IntegrationTests`** (تشمل `Phase5AdministrationDraftSubjectTypeIntegrationTests`) | **143** | **0** | **0** | **143** |

---

## 9–12. Migrations والضوابط
- **Migrations:** لم تُضف أي Migration جديدة في Phase 5 (تمت تغطية عمود وفهرس وقيد `verification_cases.draft_subject_type` في Phase 1).
- **قواعد البيانات المتصل بها:** `hamoola_unit_tests` و`hamoola_test` فقط (`localhost:5434`).
- **تأكيد `hamoola_dev`:** لم يتم الاتصال بـ `hamoola_dev` مطلقاً ولم تُطبّق عليها أي Migration.
- **تأكيد Git والمرحلة التالية:** لم يُنفّذ أي `commit` أو `push` أو `merge`، ولم تبدأ `Phase 6-A` أو `Phase 6-B`.

**`PHASE 5 COMPLETED`**

