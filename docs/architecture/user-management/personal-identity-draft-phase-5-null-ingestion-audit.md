# تقرير التدقيق المعماري النهائي لـ Phase 5 — معالجة `DraftSubjectType = NULL` في Ingestion (`Personal Identity Draft — Phase 5 NULL Ingestion Audit`)

**تاريخ التقرير:** 2026-11-25  
**الحالة النهائية:** **`PHASE 5 NULL INGESTION AUDIT PASSED`** (بانتظار المراجعة والموافقة الصريحة قبل بدء `Phase 6-A` — لم تبدأ `Phase 6-A` أو `Phase 6-B`).

---

## 1. ملخص الفحص المعماري (إجابات الأسئلة الخمسة)

1. **هل كان يمكن إنشاء `VerificationCase` جديد من Ingestion Request يحمل `DraftSubjectType = NULL`؟**  
   **نعم (فجوة مؤكدة).** في [VerificationCaseIngestionService.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationCaseIngestionService.cs) كان التحقق السابق:
   ```csharp
   if (request.DraftSubjectType.HasValue && !Enum.IsDefined(request.DraftSubjectType.Value))
   ```
   مما سمح بتمرير `DraftSubjectType = null` لإنشاء `VerificationCase` جديد بقيمة `NULL`.

2. **هل كان النظام يتحقق من Idempotency قبل التحقق من صحة النوع أم بعده؟**  
   كان يتحقق من صحة `DraftSubjectType` **قبل** فحص Idempotency (`_dbContext.VerificationCases.FirstOrDefaultAsync(...)`).

3. **هل سيؤدي منع `NULL` إلى كسر إعادة Ingestion لطلب تاريخي موجود بالفعل؟**  
   لو أُضيف رفض `null` **قبل** فحص Idempotency، لانكسرت إعادة Ingestion للطلبات التاريخية الموجودة ذات `DraftSubjectType = null`. لذلك تم تصحيح الترتيب بحيث يُفحص Idempotency **أولاً**، ولا يُطبق شرط `DraftSubjectType` الإلزامي إلا عند إنشاء `VerificationCase` جديد.

4. **هل توجد مسارات أخرى تنشئ `VerificationCase` جديداً دون `DraftSubjectType`؟**  
   **لا.** بفحص جميع ملفات الإنتاج تحت `Hamoola-Backend/Backend/Modules` و`BuildingBlocks`، تبين أن `VerificationCaseIngestionService.IngestCaseAsync` هو الموضع الوحيد الذي ينشئ `new VerificationCase`. المستدعيان الوحيدان في الإنتاج هما:
   - `UserProfileDraftService.SubmitDraftAsync` (يمرر `DraftSubjectType.PersonalIdentity`).
   - `VerificationCaseIngestionRetryWorker` (يمرر `req.DraftSubjectType ?? req.Snapshot?.DraftSubjectType`).

5. **هل كانت توجد اختبارات تثبت قبول السجلات التاريخية `NULL` ورفض الطلبات الجديدة `NULL`؟**  
   **لا.** الاختبار السابق في [Phase5AdministrationDraftSubjectTypeIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase5/Phase5AdministrationDraftSubjectTypeIntegrationTests.cs) كان يمرر `null` لطلب جديد ويتوقع نجاحه، وقد تم تصحيحه وتغطية الحالات الثماني كاملة.

---

## 2. التعديل المنفذ وترتيب Idempotency والتحقق

في [VerificationCaseIngestionService.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationCaseIngestionService.cs):
1. التحقق من `request.VerificationRequestId == Guid.Empty`.
2. **فحص Idempotency أولاً:** البحث عن `VerificationCase` قائم بنفس `VerificationRequestId`؛ عند وجوده (بما في ذلك الحالات التاريخية ذات `DraftSubjectType = NULL`) يعيد فوراً `VerificationCaseIngestionResult(true, existing.Id, null)` دون تعديل أو Backfill.
3. **التحقق من `DraftSubjectType` للطلبات الجديدة فقط:**
   ```csharp
   if (!request.DraftSubjectType.HasValue || !Enum.IsDefined(request.DraftSubjectType.Value))
   {
       return new VerificationCaseIngestionResult(
           false,
           null,
           request.DraftSubjectType.HasValue
               ? $"Invalid DraftSubjectType '{request.DraftSubjectType.Value}'."
               : "DraftSubjectType is required for new verification case ingestion.");
   }
   ```
4. إنشاء `VerificationCase` الجديد وحفظه.

---

## 3. الملفات المعدلة

- [VerificationCaseIngestionService.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationCaseIngestionService.cs) — ترتيب Idempotency قبل التحقق من `DraftSubjectType` ورفض `NULL` والقيم غير المعرفة للطلبات الجديدة.
- [Phase5AdministrationDraftSubjectTypeIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase5/Phase5AdministrationDraftSubjectTypeIntegrationTests.cs) — استبدال الاختبار السابق باختباري `Ingestion_RejectsNullAndUndefinedDraftSubjectType_ForNewCases` و`HistoricalNullCase_PreservesNullOnReIngestion_Queue_AndRetryWorker`.
- [Phase7CoordinationAndRetryFaultTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase7/Phase7CoordinationAndRetryFaultTests.cs) — تمرير `DraftSubjectType.PersonalIdentity` الصريح في `SeedClaimedVerificationCaseAsync` و`CaseIngestionService_ParallelDuplicateCalls_CreateSingleVerificationCase` بدلاً من القيمة الافتراضية `null`.

---

## 4. تغطية الاختبارات الثماني المطلوبة

| # | الحالة المختبرة | الاختبار المغطي | النتيجة |
|---|---|---|---|
| 1 | Ingestion جديد بقيمة `PersonalIdentity` ينجح | `Ingestion_SupportsAllFiveApprovedTypes_Idempotency_AndBlocksCrossDraftRouting` | نجح |
| 2 | Ingestion جديد بالقيم الأربع الأخرى ينجح | `Ingestion_SupportsAllFiveApprovedTypes_Idempotency_AndBlocksCrossDraftRouting` | نجح |
| 3 | Ingestion جديد بقيمة `NULL` يُرفض | `Ingestion_RejectsNullAndUndefinedDraftSubjectType_ForNewCases` | نجح |
| 4 | Ingestion جديد بقيمة Enum غير معرفة (`999`) يُرفض | `Ingestion_RejectsNullAndUndefinedDraftSubjectType_ForNewCases` | نجح |
| 5 | إعادة Ingestion لطلب موجود لا تنشئ `Case` مكررة | `Ingestion_SupportsAllFiveApprovedTypes_Idempotency_AndBlocksCrossDraftRouting` و`CaseIngestionService_ParallelDuplicateCalls_CreateSingleVerificationCase` | نجح |
| 6 | إعادة التعامل مع `Case` تاريخية ذات `NULL` لا تغير قيمتها | `HistoricalNullCase_PreservesNullOnReIngestion_Queue_AndRetryWorker` | نجح |
| 7 | Retry للقضايا التاريخية `NULL` يحافظ على السلوك السابق | `HistoricalNullCase_PreservesNullOnReIngestion_Queue_AndRetryWorker` | نجح |
| 8 | لا يحدث أي Backfill أو تعديل تاريخي | `HistoricalNullCase_PreservesNullOnReIngestion_Queue_AndRetryWorker` | نجح |

---

## 5. نتائج Build والاختبارات (بعد آخر تعديل)

| الحزمة | الناجح | الفاشل | المتخطى | الإجمالي |
|---|---:|---:|---:|---:|
| **Solution Build (`Hamoola.slnx`)** | **نجح (`0 Errors`)** | — | — | — |
| **`Hamoola.Administration.Tests`** | **42** | **0** | **0** | **42** |
| **`Hamoola.UserManagement.Tests`** | **152** | **0** | **0** | **152** |
| **`Hamoola.Identity.Tests`** | **83** | **0** | **0** | **83** |
| **`Hamoola.Api.IntegrationTests`** | **144** | **0** | **0** | **144** |

---

## 6. الضوابط
- لم تُضف أي Migration جديدة.
- لم يتم الاتصال بـ `hamoola_dev` مطلقاً (الاختبارات جرت على `hamoola_test` و`hamoola_unit_tests` على `localhost:5434`).
- لم تتغير قواعد التوجيه التاريخية في `VerificationDecisionService` و`VerificationRetryWorker` ولا حدود الموديولات (`AD-030`).
- لم يُنفذ أي `git commit` أو `push` أو `merge`، ولم تبدأ `Phase 6-A` أو `Phase 6-B`.

