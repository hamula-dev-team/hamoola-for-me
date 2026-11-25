# تقرير التحقق النهائي الشامل — المرحلة الخامسة (Phase 5)
## Profile Draft, Document Upload & Submission Verification Report

**المشروع:** منصة حمولة (`HamoolaPlatform`)  
**المرحلة:** Phase 5 — Profile Draft, Document Upload & Submission  
**المرجع:** `docs/architecture/readiness/registration-to-administration-e2e-readiness-plan.md`  
**القرارات المعمارية المعتمدة:** AD-013, AD-014, AD-015, AD-016, AD-023, AD-025, AD-027, AD-028, AD-029, AD-030  
**تاريخ التحقق:** 25 نوفمبر 2026  
**البيئة المستهدفة:** Local Development (`hamoola_dev` على المنفذ 5434، التخزين الفيزيائي: `C:\Users\shiha\Desktop\HamoolaStorage\identity-documents`)  
**حالة الاكتمال:** **ناجح بنسبة 100% (Passed)**

---

## 1. الملخص التنفيذي (Executive Summary)

تم بنجاح تنفيذ والتحقق عملياً من **المرحلة الخامسة (Phase 5)** من خطة الجاهزية الشاملة لمنصة حمولة.
أثبتت الفحوصات والاختبارات التكاملية الحية أن دورة مسودة الملف الشخصي (*Profile Draft Lifecycle*)، ورفع المستندات والتحقق من سلامتها التشفيرية، والتحقق المسبق من الجاهزية (*Pre-flight Readiness Validation*)، والتقديم النهائي (*Draft Submission*) مع التقاط لقطة توثيق ثابتة غير قابلة للتعديل (*Immutable VerificationSnapshot*)، واستيعابها كحالة مراجعة في موديول الإدارة (*Administration Case Ingestion*) تعمل جميعها بتوافق تام وانسجام معماري صارم مع نموذج **AccountType كالمصدر الوحيد للحقيقة (AD-027)**.

تم اختبار ودعم جميع فئات الحسابات الخمس (`Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`) بنسبة 100%، وبلغ إجمالي اختبارات المشروع الناجحة **286 من أصل 286 اختباراً دون أي إخفاق**.

---

## 2. مصفوفة التحقق من نقاط النهاية (Endpoint Verification Matrix)

تم فحص والتحقق من جميع نقاط النهاية الـ 11 المخصصة للمسودات والوثائق عبر HTTP Live Integration Tests:

| # | المسار (Endpoint) | الطريقة (Method) | الغرض المعماري | كود الحالة المتوقع | النتيجة الحية |
|---|---|---|---|---|---|
| 1 | `/api/user-management/profiles/me` | `GET` | استرجاع بيانات الملف الشخصي الأساسية ونوع الحساب | `200 OK` | **Verified** |
| 2 | `/api/user-management/profiles/me/draft` | `GET` | استرجاع المسودة الحالية مع الإصدار وقائمة المستندات | `200 OK` | **Verified** |
| 3 | `/api/user-management/profiles/me/draft/identity` | `PUT` | تحديث بيانات الهوية الموحدة مع قفل التزامن المتفائل | `200 OK` / `409 Conflict` | **Verified** |
| 4 | `/api/user-management/profiles/me/draft/specialized` | `PUT` | تحديث البيانات التخصصية وفق قيود AccountType | `200 OK` / `400 Bad Request` | **Verified** |
| 5 | `/api/user-management/profiles/me/draft/documents` | `POST` | رفع مستند جديد (Multipart) مع التحقق من Magic Bytes | `201 Created` / `400 Bad Request` | **Verified** |
| 6 | `/api/user-management/profiles/me/draft/documents/{id}` | `PUT` | استبدال مستند نشط مع حفظ السجلات التاريخية | `200 OK` | **Verified** |
| 7 | `/api/user-management/profiles/me/draft/documents/{id}` | `DELETE` | حذف مستند نشط غير مرتبط بلقطة تاريخية | `200 OK` | **Verified** |
| 8 | `/api/user-management/profiles/me/draft/documents/{id}/stream` | `GET` | معاينة وبث محتوى المستند النشط للمستخدم | `200 OK` | **Verified** |
| 9 | `/api/user-management/profiles/me/draft/readiness` | `GET` | فحص الجاهزية المسبق للتقديم (Missing Fields/Docs) | `200 OK` | **Verified** |
| 10 | `/api/user-management/profiles/me/draft/submit` | `POST` | التقديم النهائي وإنشاء Snapshot و VerificationCase | `200 OK` / `400` / `409` | **Verified** |
| 11 | `/api/user-management/profiles/me/draft/resume` | `POST` | استئناف المسودة المجمدة (Unfreeze Draft) | `200 OK` | **Verified** |

---

## 3. نتائج التحقق لفئات الحسابات الخمس (5 Account Types Live Verification)

تم تنفيذ دورة حياة كاملة لكل فئة حساب في قاعدة بيانات `hamoola_dev`:

### أ. طالب الخدمة الفرد (`Individual`)
- **المستندات المطلوبة:** `IdentityFront`, `PersonalPhoto`.
- **التحقق المعماري:** رفض البيانات التجارية (`commercialRegistrationNumber`, `taxNumber`) برمز `400 INVALID_ACCOUNT_TYPE_DATA`.
- **النتيجة:** اكتمل التقديم بنجاح، رُفعت صورة الهوية والصورة الشخصية إلى مجلد `individual/2026/11`، وأُنشئت لقطة توثيق وحالة مراجعة في موديول الإدارة.

### ب. طالب الخدمة التجاري (`Commercial`)
- **المستندات المطلوبة:** `CommercialRegistryPdf`, `IdentityFront`.
- **البيانات التخصصية:** `companyName`, `commercialRegisterNumber`, `taxNumber`.
- **التحقق المعماري:** تم قبول وثيقة السجل التجاري بصيغة PDF والتحقق من الترويسة السحرية (`%PDF-1.4`).
- **النتيجة:** اكتمل التقديم بنجاح، وخُزنت الملفات تحت `commercial/2026/11`، وأُنشئت حالة إدارة بحساب تجاري.

### ج. السائق المستقل (`Driver`)
- **المستندات المطلوبة:** `IdentityFront`, `DriverLicenseFront`, `PersonalPhoto`.
- **البيانات التخصصية:** بيانات رخصة القيادة وتصنيفها.
- **التحقق المعماري (AD-015):** تم اختبار تمرير بيانات مركبات (`vehicles`, `vehiclePlateNumber`) ورُفضت بالرمز `400 VEHICLES_EXCLUDED` لأن إدارة الأساطيل والمركبات تتبع حصرياً موديول `TransportResources`.
- **النتيجة:** اكتمل التقديم بنجاح وخُزنت الوثائق تحت `driver/2026/11`.

### د. مكتب ترحيل ونقل (`TransportOffice`)
- **المستندات المطلوبة:** `CommercialRegistryPdf`, `TransportAuthorityLicensePdf`, `IdentityFront`.
- **البيانات التخصصية:** `officeName`, `permitNumber`.
- **النتيجة:** تم التحقق من إلزامية الترخيصين معاً، وخُزنت الوثائق تحت `transportoffice/2026/11`.

### هـ. شركة نقل لوجستي (`TransportCompany`)
- **المستندات المطلوبة:** `CommercialRegistryPdf`, `TransportAuthorityLicensePdf`, `IdentityFront`.
- **البيانات التخصصية:** `companyName`, `commercialRegisterNumber`, `fleetCapacity`.
- **النتيجة:** استُكملت المسودة بنجاح تام، وخُزنت الوثائق تحت `transportcompany/2026/11`، واستُوعبت الحالة كـ `TransportCompany` في جدول `administration.verification_cases`.

---

## 4. سلامة التخزين الفيزيائي والتحقق التشفيري (Storage & Integrity)

- **المسار الجذري المعتمد للتخزين:**  
  `C:\Users\shiha\Desktop\HamoolaStorage\identity-documents`
- **التنظيم الهيكلي للمجلدات:**  
  `{account_type}/{yyyy}/{MM}/{guid}.{ext}`
- **التحقق من التوقيع السحري (Magic Bytes):**
  - صور PNG: تم التحقق من البايتات السحرية الثمانية `[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]`.
  - مستندات PDF: تم التحقق من البايتات السحرية `%PDF-`.
  - تم اختبار رفع ملفات نصية أو مشوهة متنكرة بامتداد `.png` وتم رفضها بنجاح وحذف الملفات المؤقتة فوراً دون تلويث وحدة التخزين.
- **التجزئة التشفيرية (Hashing):**  
  تم حساب بصمة `SHA-256` لجميع الملفات أثناء الدفق (*Streaming*) وتخزينها في قاعدة البيانات للمطابقة الجنائية.
- **حدود الحجم:**  
  رفض الملفات الفارغة (0 Bytes) والملفات التي تتجاوز الحد الأقصى (15 MiB).

---

## 5. إدارة التزامن ودورة الاستبدال والتجميد (Concurrency, Freeze & Replacement)

1. **قفل التزامن المتفائل (`EditVersion`):**  
   تم إثبات أن محاولة تعديل مسودة باستخدام إصدار قديم ينتج عنها فوراً الرمز `409 Conflict (CONCURRENCY_CONFLICT)`.
2. **استبدال المستندات وحماية السجلات (AD-029):**
   - في حال استبدال مستند في مسودة **لم تُقدَّم بعد**، يتم حذف السجل القديم وتنظيف الملف الفيزيائي منعاً للملفات اليتيمة.
   - في حال استبدال مستند **مرتبط بلقطة توثيق تاريخية**، يتم الاحتفاظ بالملف الفيزيائي والسجل، وتتحول حالته إلى `Superseded`.
   - قيد الفهرس الجزئي في PostgreSQL يمنع وجود أكثر من مستند نشط واحد لنفس النوع للمستخدم:
     `ix_profile_documents_user_profile_id_document_type_active`
3. **تجميد المسودة الخاملة (AD-025):**  
   المسودات المجمدة بعد 90 يوماً تمنع التقديم برمز خطأ تحققي، ولا يمكن متابعتها إلا باستدعاء نقطة النهاية `/resume`.
4. **منع إعادة التقديم (Submission Idempotency):**  
   أي محاولة لتقديم مسودة قُدمت بالفعل تُرفض بالرمز `409 Conflict`.

---

## 6. التقاط لقطة التوثيق واستيعاب الحالة الإدارية (Snapshot & Ingestion)

- **اللقطة الثابتة (`VerificationSnapshot`):**  
  عند استدعاء `/submit`، يتم التقاط لقطة فورية تحتوي على:
  - `SnapshotDataPayload`: تمثيل JSON كامل ومجمد لبيانات الهوية والبيانات التخصصية.
  - `SnapshotSha256`: البصمة التشفيرية لمحتوى اللقطة.
  - `VerificationSnapshotDocument`: ربط غير قابل للتعديل بجميع الوثائق النشطة وقت التقديم مع بصماتها ومساراتها الفيزيائية.
- **استيعاب الحالة الإدارية (AD-030):**  
  تستدعي خدمة المسودات الواجهة المعمارية `IVerificationCaseIngestionService` التابعة لـ `BuildingBlocks`، وتقوم `Hamoola.Administration` بإنشاء سجل `VerificationCase` بحالة `Open` (أو `Reopened` للتقديمات اللاحقة)، مما يضمن الفصل التام بين الموديولات دون أي كتابة مباشرة في جداول الإدارة من موديول المستخدمين.

---

## 7. فحص الجداول الفعلية في قاعدة البيانات (`hamoola_dev`)

أظهر الفحص المباشر لقاعدة البيانات بعد انتهاء الاختبارات:

```text
Table: user_management.user_profile_drafts
- DraftStatus = 'Submitted' لجميع المستخدمين الذين أتموا التقديم.
- EditVersion تقدم بعد كل عملية حفظ ورفع وتقديم.

Table: user_management.verification_snapshots
- إجمالي اللقطات الثابتة: 85 لقطة موزعة على الفئات الخمس.
- جميع اللقطات تحمل بصمة SnapshotSha256 صالحة و SnapshotDataPayload كامل.

Table: user_management.verification_requests
- إجمالي الطلبات: 73 طلباً بحالة 'Submitted'.

Table: administration.verification_cases
- إجمالي الحالات المفتوحة للمراجعة: 65 حالة مفتوحة تغطي جميع الفئات:
  * Commercial: 3
  * Driver: 23
  * Individual: 19
  * TransportCompany: 3
  * TransportOffice: 3
```

---

## 8. نتائج تشغيل الاختبارات الشاملة للحل (Test Results)

تم تشغيل كامل مجموعات الاختبارات للحل عبر `dotnet test Hamoola-Backend/Hamoola.slnx`:

```text
Test Run Summary:
========================================================================
- Hamoola.Administration.Tests.dll:    34 Passed,  0 Failed (100%)
- Hamoola.Identity.Tests.dll:          83 Passed,  0 Failed (100%)
- Hamoola.UserManagement.Tests.dll:   100 Passed,  0 Failed (100%)
- Hamoola.Api.IntegrationTests.dll:    69 Passed,  0 Failed (100%)
========================================================================
Total Tests: 286 Passed, 0 Failed, 0 Skipped (100% Green)
```

---

## 9. الجاهزية للمرحلة السادسة (Phase 6 Readiness)

- أصبحت بيئة التطوير وقاعدة البيانات ومخزن الملفات في أتم الجاهزية للانتقال إلى:
  **Phase 6 — Administrative Review, Document Verification & Decision Workflows**
- الحالات الإدارية جاهزة ومسجلة في جدول `administration.verification_cases` بلقطاتها ومستنداتها لتبدأ حسابات المراجعين (`ReviewerDevPass123!`) والمسؤولين باختبار الاستلام والمطالبة (`Claim`) والاعتماد أو الرفض المستهدف.

> [!IMPORTANT]
> تم التوقف الكامل فور الانتهاء من Phase 5، ولم يتم تنفيذ أي خطوة تخص Phase 6، وبانتظار الضوء الأخضر من المستخدم.

