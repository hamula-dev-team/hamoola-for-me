# Phase 8.1 — Fix Rejected Document Resubmission Guard Report

**تاريخ التنفيذ:** 2026-11-25  
**المرجع الأساسي:** [phase-08-live-e2e-integration-experiments-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-08-live-e2e-integration-experiments-report.md)  
**القرارات المعمارية الملتزم بها:** `AD-014`, `AD-015`, `AD-028`, `AD-029`, `AD-030`  
**النتيجة النهائية:** **مغلق بنجاح (`PASS`)** — 365/365 اختباراً آلياً ناجحاً + تحقق حي على `hamoola_dev` عبر `Hamoola.API.dll`.

---

## 1. تحليل السبب الجذري (Root Cause Analysis)

1. **نقل بيانات الرفض عبر العقد (`AD-030`):**  
   عند قيام المراجع الإداري برفض طلب تحقق في موديول `Administration` (`VerificationDecisionService`, `AdminOverrideService`, `VerificationRetryWorker`)، يتم تمرير قائمة `IReadOnlyList<RejectionReasonContractItem> RejectionReasons` كاملةً داخل `DraftReopenExecutionRequest` عبر العقد التجريدي `IDraftActionRequiredCoordinator`.
2. **الفجوة في `DraftActionRequiredCoordinator.cs`:**  
   كان `DraftActionRequiredCoordinator.ReopenDraftForActionRequiredAsync` في موديول `UserManagement` يعيد فتح المسودة (`DraftStatus = "ActionRequired"`) ويحدّث `VerificationRequest.RequestStatus = "Rejected"`، لكنه **تجاهل `request.RejectionReasons` بالكامل**، فلم يحدّث حالة `ProfileDocument.DocumentStatus` للوثائق المستهدفة إلى `"Rejected"` ولم يملأ `RejectionReason`.
3. **أثر الفجوة على `UserProfileDraftService.cs`:**  
   رغم وجود فحص `d.DocumentStatus == "Rejected"` داخل `ValidateReadinessAsync`، بقيت جميع الوثائق في حالة `"Uploaded"` بعد الرفض، فسمح `SubmitDraftAsync` بإعادة التقديم قبل استبدال الوثيقة المرفوضة (`200 OK`) وأنشأ `VerificationSnapshot` و `VerificationRequest` جديدتين.

---

## 2. الإصلاح المنفذ والملفات المعدلة

تم تنفيذ الإصلاح بالكامل مع الحفاظ على حدود الموديولات (`AD-014`) ودون أي تعديل مباشر من `Administration` على جداول `UserManagement`، وضمن معاملة `UserManagement` المحلية المستقلة (`AD-030`):

| الملف | التعديل المنفذ |
| :--- | :--- |
| [DraftActionRequiredCoordinator.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/DraftActionRequiredCoordinator.cs) | داخل نفس المعاملة المحلية الذرية: استخراج عناصر `RejectionReasons` حيث `TargetType == "Document"` و`TargetIdentifier` غير فارغ، وتحديث حالة الوثائق النشطة المطابقة فقط (`DocumentStatus != "Superseded"` و`!= "PendingPromotion"`) إلى `"Rejected"` مع حفظ `RejectionReason` (مقصوصاً لحد 500 حرف) وتحديث `UpdatedAtUtc`. تبقى الوثائق الأخرى غير المستهدفة كما هي (`Uploaded`)، ولا تتغير أي `VerificationSnapshot` سابقة. التنفيذ محمي بـ Idempotency عبر التحديث الذري الشرطي على `VerificationRequest`. |
| [UserProfileDraftService.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs) | إضافة حراسة صريحة في `SubmitDraftAsync` قبل `ValidateReadinessAsync` وقبل إنشاء أي `VerificationSnapshot` أو `VerificationRequest`: فحص وجود أي `ProfileDocument` نشط بحالة `"Rejected"`. عند وجودها، تُرفض العملية بـ `409 Conflict` وكود الخطأ الثابت `"REJECTED_DOCUMENTS_NOT_REPLACED"` مع بقاء `DraftStatus = "ActionRequired"` و`EditVersion` دون تغيير. |
| [RejectedDocumentGuardUnitTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Drafts/RejectedDocumentGuardUnitTests.cs) | إضافة 4 اختبارات وحدة تغطي: تعليم الوثيقة المستهدفة `Rejected` وعزل غيرها، Idempotency عند تكرار الاستدعاء، منع `SubmitDraftAsync` بـ `409 REJECTED_DOCUMENTS_NOT_REPLACED` دون إنشاء Snapshot/Request، ومنع إعادة التقديم عند رفض وثيقتين واستبدال واحدة فقط. |
| [Phase8RejectedDocumentGuardIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase8/Phase8RejectedDocumentGuardIntegrationTests.cs) | إضافة 7 اختبارات تكامل عبر PostgreSQL (`hamoola_test`) وAPI الحقيقي تغطي: التكامل وفق `AD-030` لرفض `Commercial` ومنع إعادة التقديم قبل الاستبدال، `CONCURRENCY_CONFLICT` على `expectedEditVersion`، بقاء الوثيقة القديمة `Superseded` مع `RejectionReason` التاريخي وحفظ `Snapshot #1`، إعادة التقديم والاعتماد، سيناريو رفض وثيقتين واستبدال واحدة ثم الاثنتين على `Driver`، وتغطية الأنواع الخمسة للحسابات (`Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`). |

---

## 3. نتائج الاختبارات الآلية (قبل الإصلاح وبعده)

| المرحلة / الحزمة | النتيجة |
| :--- | :--- |
| **قبل الإصلاح (Phase 8 Live Exp B)** | إعادة التقديم قبل استبدال `IdentityFront` المرفوضة أعادت **`200 OK`** (فشل الحراسة). |
| **`Hamoola.UserManagement.Tests` (بعد الإصلاح)** | **113 / 113** ناجح (تشمل 4/4 اختبارات جديدة في `RejectedDocumentGuardUnitTests`). |
| **`Hamoola.Administration.Tests` (بعد الإصلاح)** | **34 / 34** ناجح. |
| **`Hamoola.Identity.Tests` (بعد الإصلاح)** | **83 / 83** ناجح. |
| **`Hamoola.Api.IntegrationTests` (بعد الإصلاح)** | **135 / 135** ناجح (تشمل 7/7 اختبارات جديدة في `Phase8RejectedDocumentGuardIntegrationTests`). |
| **إجمالي الحل (`Hamoola.slnx`)** | **365 / 365** ناجح (`0 Failed`, `0 Skipped`)، وبناء نظيف `0 Errors`. |

---

## 4. نتائج التحقق الحي على `hamoola_dev` (Live API Re-Verification)

تم تشغيل `Hamoola.API.dll` على `http://127.0.0.1:5299` ضد `hamoola_dev` مع حساب `Commercial` جديد ومعزول (`Phase8.1 Commercial Live`, الهاتف `+967779684415`):

1. **التقديم الأول:** `POST /draft/submit` -> `200 OK` (`req1=e4a02d00-...`, `snap1=985c6bde-...`).
2. **الرفض على `IdentityFront` (`BLURRY_IMAGE`):** `POST /decisions/reject` -> `200 OK` (`case1=ad748681-...`).
3. **حالة المسودة والوثائق بعد الرفض:**  
   `draftStatus = ActionRequired`, `IdentityFront = Rejected (BLURRY_IMAGE: Blurry ID front)`, `CommercialRegistryPdf = Uploaded`.
4. **محاولة إعادة التقديم قبل الاستبدال (Guard Verification):**  
   `POST /draft/submit` -> **`409 Conflict`**  
   `{"succeeded":false,"message":"Cannot submit draft: rejected document(s) [IdentityFront] must be replaced before resubmission.","data":null,"errors":["REJECTED_DOCUMENTS_NOT_REPLACED"]}`
5. **استبدال `IdentityFront`:** `PUT /draft/documents/{id}` -> `200 OK` (`newDocId=5651c8e0-...`).
6. **إعادة التقديم والاعتماد النهائي:** `POST /draft/submit` -> `200 OK` (`req2=156108b9-...`, `snap2=0dec2dd2-...`) -> `POST /decisions/approve` -> `200 OK`.
7. **التحقق من سلامة البيانات والـ Snapshots في `hamoola_dev`:**
   - البروفايل النهائي: `Verified` | المسودة: `Approved` | عدد الـ Snapshots: `2` | عدد الطلبات: `2`.
   - `profile_documents`: الوثيقة القديمة `c5dc4906` حالتها `Superseded` ومحتفظة بـ `rejection_reason = "BLURRY_IMAGE: Blurry ID front"`، والوثيقة غير المستهدفة `0a53bd03` (`CommercialRegistryPdf`) بقيت `Uploaded`، والوثيقة الجديدة `5651c8e0` حالتها `Uploaded`.
   - `verification_snapshot_documents`:
     - `Snapshot #1 (985c6bde)`: `IdentityFront:c5dc4906 | CommercialRegistryPdf:0a53bd03` (لم تتغير).
     - `Snapshot #2 (0dec2dd2)`: `CommercialRegistryPdf:0a53bd03 | IdentityFront:5651c8e0`.

---

## 5. الفجوات المتبقية والحدود

- **الفجوات المتبقية:** لا توجد فجوات متبقية في حراسة إعادة التقديم أو دورة حياة الوثائق المرفوضة.
- **الحدود:** لم يُنفّذ أي `commit` أو `push` أو `merge`، ولم تبدأ Phase 9، ولم تُحذف أي بيانات تاريخية من `hamoola_dev`.

