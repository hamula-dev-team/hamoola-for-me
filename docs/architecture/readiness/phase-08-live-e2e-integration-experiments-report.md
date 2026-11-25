# Phase 8 — Live End-to-End Integration Experiments Report (Experiments A & B + All 5 Account Types)

**تاريخ التنفيذ:** 2026-11-25  
**المرجع الأساسي:** [registration-to-administration-e2e-readiness-plan.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/registration-to-administration-e2e-readiness-plan.md)  
**بيئة التنفيذ:** Live `Hamoola.API.dll` (`ASPNETCORE_ENVIRONMENT=Development`, `http://127.0.0.1:5299`) + قاعدة البيانات الحية `hamoola_dev` (حاوية `hamoola-dev-pg`, المنفذ `5434`) + التخزين الفعلي (`C:\Users\shiha\Desktop\HamoolaStorage\identity-documents`)  
**معيار القبول المستهدف:** `AC-P8-01`

---

## 1. ملخص تنفيذي (Executive Summary)

تم تنفيذ تجارب التكامل الحية من الطرف إلى الطرف (**End-to-End**) عبر واجهات برمجة التطبيقات الحية (`Hamoola.API`) دون أي Mocking، مع التحقق المباشر من قاعدة البيانات `hamoola_dev` ومن ملفات التخزين الفعلي وسجلات الخادم والـ Workers:

- **التجربة (A) — `Driver` (المسار السعيد للاعتماد):** **ناجحة (`PASS`)** — بدء التسجيل -> استخراج OTP من سجلات التطوير -> التحقق من OTP -> إكمال التسجيل -> تسجيل الدخول -> تعبئة المسودة والبيانات التخصصية -> رفع 3 مستندات (`IdentityFront`, `DriverLicenseFront`, `PersonalPhoto`) -> التقديم -> ظهور القضية في طابور الإدارة -> حجز المراجع (`Claim`) -> البث من الـ Snapshot -> الاعتماد (`Approve`) -> ترقية البروفايل في PostgreSQL إلى `Verified` والمسودة إلى `Approved`.
- **التجربة (B) — `Commercial` (مسار الرفض والتصحيح وإعادة التقديم):** **ناجحة في التدفق الكامل (`PASS`) مع رصد فجوة حقيقية في حراسة إعادة التقديم المبكرة (موثقة بوضوح في القسم 5)** — تقديم مسودة بمستندين (`IdentityFront`, `CommercialRegistryPdf`) -> حجز المراجع -> الرفض بسبب `BLURRY_IMAGE` -> تحول المسودة تلقائياً إلى `ActionRequired` -> استبدال الوثيقة المرفوضة (`PUT /draft/documents/{docId}`) مع حفظ الوثيقة الأولى في `Snapshot #1` -> إعادة التقديم (`Snapshot #2`) -> إعادة الحجز والاعتماد -> ترقية البروفايل إلى `Verified` والمسودة إلى `Approved`.
- **بقية أنواع الحسابات الثلاثة (`Individual`, `TransportOffice`, `TransportCompany`):** **ناجحة جميعها (`PASS`)** من التسجيل وحتى الاعتماد (`Verified` / `Approved` / `Completed`).

---

## 2. جاهزية البيئة والتحقق المسبق (Environment Readiness)

| المكوّن | التفاصيل المرصودة | الحالة |
| :--- | :--- | :--- |
| **الخادم الحي** | `dotnet exec Hamoola.API.dll` على `http://127.0.0.1:5299` (`Development`) | ✅ يعمل |
| **قاعدة البيانات** | `hamoola_dev` (`Host=localhost;Port=5434;Username=postgres`) داخل `hamoola-dev-pg` | ✅ متصلة |
| **حساب المراجع الإداري** | `+967770000001` (`VerificationReviewer`, seeded by `DevelopmentIdentityDataSeeder`) | ✅ نشط (`HTTP 200`) |
| **التخزين الدائم** | `C:\Users\shiha\Desktop\HamoolaStorage\identity-documents` | ✅ كتابة وقراءة فعلية |
| **الـ Background Workers** | `VerificationRetryWorker`, `VerificationCaseIngestionRetryWorker`, `DocumentUploadRecoveryWorker` | ✅ بدأت وعملت بلا أخطاء |

---

## 3. تفاصيل التجربة (A) — حساب `Driver` (المسار السعيد للاعتماد)

| الخطوة | المسار (Endpoint) | النتيجة الفعلية | المعرفات والبيانات المرصودة |
| :--- | :--- | :--- | :--- |
| **1. بدء التسجيل** | `POST /api/user-management/registrations` | `200 OK` | الهاتف: `+967778688452`، `bindingId`: `0c670b28-69eb-4a26-82c1-d94f671e4cf0` |
| **2. استخراج OTP** | سجل الخادم `[DEV-OTP]` | مستخرج فعلياً | `OTP Code: 526518` |
| **3. حراسة OTP خاطئ** | `POST .../otp/verify` (`otp="000000"`) | `422 Unprocessable` | `{"code":"InvalidOtp","message":"The verification code is invalid."}` |
| **4. التحقق من OTP** | `POST .../otp/verify` (`otp="526518"`) | `200 OK` | تم التحقق من الهاتف |
| **5. إكمال التسجيل والدخول** | `POST .../complete` ثم `POST /api/identity/auth/login` | `200 OK` | تم إنشاء الحساب والمصادقة بنجاح |
| **6. المسودة والهوية والتخصصية** | `GET /draft` -> `PUT /identity` -> `PUT /specialized` | `200 OK` | `editVersion`: `1` -> `2` -> `3` (`licenseNumber: DRV-2026-EXP-A`) |
| **7. رفع 3 مستندات** | `POST /api/user-management/profiles/me/draft/documents` | `201 Created` | `IdentityFront`: `0a6ff7c9-e8f0-45b1-a655-7f4bb5ca4ebe`<br>`DriverLicenseFront`: `383daa1f-ba6f-49d5-87e3-4a0f6daf6d92`<br>`PersonalPhoto`: `7d9763a3-9cfa-46e9-8bd1-4c7be557c4f3` |
| **8. التقديم** | `POST /api/user-management/profiles/me/draft/submit` | `200 OK` | `requestId`: `82fbff4f-e98c-409a-aa41-e35c97a07c14`<br>`snapshotId`: `0d1e3bf3-cf40-49b6-967f-35611553d308` |
| **9. طابور الإدارة** | `GET /api/administration/verification-queue` | `200 OK` | `caseId`: `1d8354a6-1fe1-4a37-bd22-e8ecc8cb3346` |
| **10. حراسة الاعتماد بلا Claim** | `POST .../decisions/approve` (بدون `X-Claim-Id`) | `400 Bad Request` | مرفوض حسب التصميم |
| **11. حجز المراجع** | `POST .../verification-cases/{caseId}/claim` | `200 OK` | `claimId`: `da6351d5-e9ab-46d1-935d-774a20c7edbd` |
| **12. بث وثيقة Snapshot** | `GET /api/user-management/snapshots/{snapshotId}/documents/{snapDocId}/stream` | `200 OK` | `Content-Type: image/png`, `69 bytes` |
| **13. الاعتماد النهائي** | `POST .../decisions/approve` (مع `X-Claim-Id`) | `200 OK` | `decisionId`: `5b74d425-0e32-4bc4-bbab-8e65e87c3d9e`<br>`decisionType`: `IdentityApproved`, `processingStatus`: `Completed` |

---

## 4. تفاصيل التجربة (B) — حساب `Commercial` (الرفض والتصحيح وإعادة التقديم)

| الخطوة | المسار (Endpoint) | النتيجة الفعلية | المعرفات والبيانات المرصودة |
| :--- | :--- | :--- | :--- |
| **1. التسجيل والدخول** | `/registrations` -> `otp/verify` -> `complete` -> `login` | `200 OK` | الهاتف: `+967774003379`, `OTP: 577176`, `bindingId`: `4e9a6808-8fc9-4f64-8cee-fdc9b1da0e65` |
| **2. تعبئة المسودة ورفع مستندين** | `PUT /identity` -> `PUT /specialized` -> `POST /documents` | `200` / `201` | `IdentityFront`: `8e0cdecf-f0c1-43a3-a59c-d19f22e30164`<br>`CommercialRegistryPdf`: `e7a0a7cf-378a-4f4c-94f5-9e6220243e94` |
| **3. التقديم الأول** | `POST .../draft/submit` | `200 OK` | `requestId`: `1ee9a809-de3a-429a-b8a1-aa1d1d2299c7`<br>`snapshotId (#1)`: `84b57957-5e5c-475b-86b4-f5d967b333a4` |
| **4. الحجز الأول** | `POST .../claim` | `200 OK` | `caseId (#1)`: `4fc9270a-69af-4cc9-a21c-418409aa7fdb`<br>`claimId`: `0c0e161a-b545-42c4-99ea-555b5214187d` |
| **5. حراسة الرفض بلا Claim** | `POST .../decisions/reject` (بدون `X-Claim-Id`) | `400 Bad Request` | مرفوض حسب التصميم |
| **6. الرفض (`BLURRY_IMAGE`)** | `POST .../decisions/reject` (مع `X-Claim-Id`) | `200 OK` | `decisionId`: `c149104c-a74c-4e93-bdc2-1bd288ddc20a`<br>`targetType`: `Document`, `targetIdentifier`: `IdentityFront`, `reasonCode`: `BLURRY_IMAGE` |
| **7. تحول المسودة لـ `ActionRequired`** | `GET /api/user-management/profiles/me/draft` | `200 OK` | تحولت في الاستطلاع الأول فوراً إلى `draftStatus: ActionRequired`, `editVersion: 7` |
| **8. استبدال الوثيقة المرفوضة** | `PUT .../draft/documents/8e0cdecf-...` | `200 OK` | الوثيقة البديلة الجديدة: `a04c8350-0c84-4a28-afc5-12d57cef09c6` |
| **9. إعادة التقديم (`Resubmit`)** | `POST .../draft/submit` | `200 OK` | `requestId2`: `f55f9dbf-dae8-4506-8871-f56daa1414de`<br>`snapshotId2 (#2)`: `75ab37fa-0add-4ca9-bc91-ad4e46700d4e` |
| **10. الحجز الثاني والاعتماد** | `GET /verification-queue` -> `POST /claim` -> `POST /approve` | `200 OK` | `caseId2`: `9fa65a2a-e912-41cf-bff0-dece61fbbcff`<br>`claimId`: `a7476e36-e7e9-4e11-87f5-064f2831ad75`<br>`decisionId`: `39378725-ac8b-46ff-8a0a-d5ffc2f81ae3` (`IdentityApproved` / `Completed`) |

---

## 5. اختبارات الحراسة والفشل (Guard & Failure Paths)

| اختبار الحراسة | الحالة المتوقعة | النتيجة الفعلية | الحكم |
| :--- | :--- | :--- | :--- |
| **إدخال OTP خاطئ (`000000`)** | رفض الطلب (`4xx`) | `422 Unprocessable Entity` (`InvalidOtp`) | ✅ ناجح |
| **الاعتماد بدون ترويسة `X-Claim-Id`** | رفض الطلب (`400`) | `400 Bad Request` | ✅ ناجح |
| **الرفض بدون ترويسة `X-Claim-Id`** | رفض الطلب (`400`) | `400 Bad Request` | ✅ ناجح |
| **إعادة التقديم قبل استبدال الوثيقة المرفوضة** *(رُصد في تشغيل تجريبي على الحساب `+967778268800`)* | حجب التقديم (`400` / `409`) | **`200 OK`** — سمح الخادم بإعادة التقديم وقفل المسودة من جديد (`Submitted`) | ⚠️ **فجوة مكتشفة** |

> [!WARNING]
> **تفاصيل الفجوة المكتشفة في حراسة إعادة التقديم المبكرة:**  
> عند رفض `IdentityFront` في التجربة B، يقوم `DraftActionRequiredCoordinator` بتحويل `draft.DraftStatus` إلى `"ActionRequired"`، ولكنه لا يحدّث `ProfileDocument.DocumentStatus` للوثيقة المرفوضة إلى `"Rejected"` (تبقى `"Uploaded"`). وبما أن `UserProfileDraftService` يفحص `d.DocumentStatus == "Rejected"` لمنع إعادة التقديم قبل الاستبدال، فقد أعادت محاولة التقديم قبل الاستبدال `200 OK` بدلاً من الحجب. تم توثيق هذه النتيجة بصدق كما هي دون تعديل أو إخفاء، ويوصى بمعالجتها قبل الإطلاق الإنتاجي.

---

## 6. ملخص نتائج جميع أنواع الحسابات الخمسة (5 Account Types)

| نوع الحساب | الهاتف | `requestId` | `snapshotId` | `caseId` | حالة البروفايل النهائية (`DB`) | حالة المسودة (`DB`) | حالة القضية والقرار (`DB`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Driver (Exp A)** | `+967778688452` | `82fbff4f-...` | `0d1e3bf3-...` | `1d8354a6-...` | `Verified` | `Approved` | `Completed` / `IdentityApproved` (`Completed`) |
| **Commercial (Exp B)** | `+967774003379` | `1ee9a809-...` (1)<br>`f55f9dbf-...` (2) | `84b57957-...` (1)<br>`75ab37fa-...` (2) | `4fc9270a-...` (1)<br>`9fa65a2a-...` (2) | `Verified` | `Approved` | (1) `RejectedWaitingAction` / `IdentityRejected`<br>(2) `Completed` / `IdentityApproved` |
| **Individual** | `+967776420785` | `a097fa5c-...` | `ebcf92bd-...` | `de861eb5-...` | `Verified` | `Approved` | `Completed` / `IdentityApproved` (`Completed`) |
| **TransportOffice** | `+967777226008` | `dc846ed2-...` | `893dcd22-...` | `9125102e-...` | `Verified` | `Approved` | `Completed` / `IdentityApproved` (`Completed`) |
| **TransportCompany** | `+967779269275` | `288320a0-...` | `30588675-...` | `f528acb6-...` | `Verified` | `Approved` | `Completed` / `IdentityApproved` (`Completed`) |

---

## 7. أدلة قاعدة البيانات والتخزين الفعلي والـ Workers

### 7.1 التحقق من سلامة الـ Snapshots وربط الوثائق (PostgreSQL `hamoola_dev`)
```text
       full_name        |   account_type   |             snapshot_id              | submission_number | snap_docs | docs_detail
------------------------+------------------+--------------------------------------+-------------------+-----------+-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
 Phase8 Commercial ExpB | Commercial       | 84b57957-5e5c-475b-86b4-f5d967b333a4 |                 1 |         2 | IdentityFront:8e0cdecf:commercial/2026/11/8e0cdecff0c143a3a59cd19f22e30164.png | CommercialRegistryPdf:e7a0a7cf:commercial/2026/11/e7a0a7cf378a4f4c94f59e6220243e94.pdf
 Phase8 Commercial ExpB | Commercial       | 75ab37fa-0add-4ca9-bc91-ad4e46700d4e |                 2 |         2 | IdentityFront:a04c8350:commercial/2026/11/a04c83500c844a28afc512d57cef09c6.png | CommercialRegistryPdf:e7a0a7cf:commercial/2026/11/e7a0a7cf378a4f4c94f59e6220243e94.pdf
 Phase8 Driver ExpA     | Driver           | 0d1e3bf3-cf40-49b6-967f-35611553d308 |                 1 |         3 | IdentityFront:0a6ff7c9:driver/2026/11/0a6ff7c9e8f045b1a6557f4bb5ca4ebe.png | DriverLicenseFront:383daa1f:driver/2026/11/383daa1fba6f49d587e34a0f6daf6d92.png | PersonalPhoto:7d9763a3:driver/2026/11/7d9763a39cfa46e98bd14c7be557c4f3.png
 Phase8 Individual ExpC | Individual       | ebcf92bd-2ba4-469c-9fbb-5dcc7d3edf7f |                 1 |         2 | PersonalPhoto:c11a1a82:individual/2026/11/c11a1a82341543bea128c39b804cddc1.png | IdentityFront:7d44f10c:individual/2026/11/7d44f10c23cd44b9a61104f273a77842.png
 Phase8 TCompany ExpE   | TransportCompany | 30588675-9456-4dd6-b3b7-530074a0839d |                 1 |         3 | CommercialRegistryPdf:40802a06:transportcompany/2026/11/40802a06b298454aae10eb4d855ee1ab.pdf | IdentityFront:3738cbe7:transportcompany/2026/11/3738cbe7b918405bafb452d4c4f3d105.png | TransportAuthorityLicensePdf:877cc526:transportcompany/2026/11/877cc52699ea4b7894c47e874c9da7bd.pdf
 Phase8 TOffice ExpD    | TransportOffice  | 893dcd22-dc08-4a53-a5e3-018d2a4dfb9b |                 1 |         3 | TransportAuthorityLicensePdf:9be36106:transportoffice/2026/11/9be36106ed584a5688b5ce8088d25ac0.pdf | CommercialRegistryPdf:687e425d:transportoffice/2026/11/687e425d9f324edaa9ed6df6b4de6e5f.pdf | IdentityFront:584e9215:transportoffice/2026/11/584e921594bd4771af42c74f11276f8e.png
```
- تثبت هذه النتيجة أن الـ `Snapshot #1` في التجربة B احتفظ بالوثيقة المرفوضة (`8e0cdecf`), بينما احتوى `Snapshot #2` على الوثيقة البديلة الجديدة (`a04c8350`) مع الإبقاء على مرجع `CommercialRegistryPdf` (`e7a0a7cf`) دون الحاجة لإعادة رفعه.

### 7.2 التحقق من الملفات الفعلية على القرص
تم التحقق من وجود كافة الملفات المرقاة من `temp/` إلى مساراتها الدائمة تحت `C:\Users\shiha\Desktop\HamoolaStorage\identity-documents\` بأحجامها الفعلية (`69 bytes` لملفات PNG).

### 7.3 مقتطفات سجلات الخادم والـ Workers (`phase8_api.log`)
- `VerificationRetryWorker started.`
- `VerificationCaseIngestionRetryWorker started.`
- `DocumentUploadRecoveryWorker started.`
- `PhysicalStorageEngine`: ترقية كل ملف مؤقت `temp/*.tmp` إلى المسار الدائم `{accountType}/2026/11/{id}.{ext}` مع SHA-256.
- `VerificationCaseIngestionService`: `Successfully ingested VerificationCase ... for request ...` لكل الطلبات.
- `DraftActionRequiredCoordinator`: تحويل مسودة التجربة B إلى `ActionRequired` فور قرار الرفض.

---

## 8. القرار النهائي للمرحلة 8 (Verdict)

- **معيار القبول `AC-P8-01`:** **ناجح (`PASS`)** — اكتملت التجربتان الحيتان **A (`Driver`)** و**B (`Commercial`)** بالإضافة إلى الأنواع الثلاثة المتبقية (**`Individual`**, **`TransportOffice`**, **`TransportCompany`**) عبر الـ Live API حتى الوصول إلى الحالة النهائية `Verified` / `Approved` / `Completed` في قاعدة البيانات `hamoola_dev`، مع توثيق فجوة واحدة في حراسة إعادة التقديم المبكرة قبل استبدال الوثيقة المرفوضة (`Premature Submit -> 200 OK`) للمعالجة اللاحقة.
- **حالة Git:** لم يتم تنفيذ أي `commit` أو `push` أو `merge`. ولم تبدأ المرحلة 9.

