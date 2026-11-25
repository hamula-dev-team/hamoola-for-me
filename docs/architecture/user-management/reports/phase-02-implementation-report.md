# Hamoola — UserManagement Phase 2 Implementation Report
## Physical Document Storage Service & Integrity Validation

**المشروع:** منصة حمولة (Hamoola) — النواة البرمجية الخلفية  
**الموديول:** `Hamoola.UserManagement` & `Hamoola.BuildingBlocks.Storage`  
**المرحلة:** المرحلة الثانية (Phase 2): خدمة التخزين الفيزيائي للمستندات والتحقق من سلامة الملفات  
**التاريخ:** 2026-11-24  
**الحالة:** مكتمل بنسبة 100% (جميع الاختبارات ناجحة 200/200)

---

## 1. الملخص التنفيذي (Executive Summary)

تم بحمد الله وتوفيقه إنجاز **المرحلة الثانية (Phase 2)** من خطة تطوير موديول إدارة المستخدمين (`UserManagement`) بالكامل وفقاً للتوجيهات والقرارات المعمارية المعتمدة (AD-003, AD-017, AD-018, AD-019, AD-020, AD-025, AD-026).

تركزت هذه المرحلة حصراً على:
1. **تأسيس بنية تحتية مشتركة للتخزين الفيزيائي** في طبقة البناء الأساسية (`Hamoola.BuildingBlocks.Storage`) معزولة تماماً عن قاعدة بيانات PostgreSQL وخارج مجلد الباك إند.
2. **التحقق الصارم من سلامة الملفات (File Integrity Validation)**: فحص التواقيع الثنائية (Magic Bytes)، الامتدادات المسموحة، أحجام الملفات، وحساب البصمة الرقمية (SHA-256) أثناء التدفق (Streaming).
3. **التحصين الأمني ضد هجمات مسار الملفات (Path Traversal Prevention)**.
4. **تكامل التخزين الفيزيائي مع جدول بيانات المستندات (`profile_documents`)** في Schema `user_management`، مع الالتزام التام بالقاعدة المعمارية: **صفر ملفات ثنائية (Zero `bytea`) في PostgreSQL**.
5. **إنشاء خدمة تنظيف دورية في الخلفية (`DocumentCleanupWorker`)** لإزالة الملفات المؤقتة غير المرتبطة دون المساس بالملفات المعتمدة.
6. **بناء واجهات برمجية آمنة (APIs)** للرفع والتحميل والحذف والاستعلام مع التحقق الصارم من ملكية المستندات.

---

## 2. القرارات الهندسية والتصميم المعماري (Architecture & Design Rationale)

### 2.1 فصل المسؤوليات (Separation of Concerns)

| المكون | المشروع / الطبقة | المسؤولية |
| :--- | :--- | :--- |
| **`Hamoola.BuildingBlocks.Storage`** | Shared Building Block | قدرة تقنية عامة مجردة من منطق الأعمال: إدارة المجلدات، تدفق الملفات (Streams)، حساب SHA-256، فحص Magic Bytes، منع Path Traversal، والحذف الآمن للملفات المؤقتة. |
| **`Hamoola.UserManagement`** | Business Module | ملكية المستندات وسياق الأعمال: ربط المستند بالمستخدم والمسودة ونوع الحساب (`Driver`, `Commercial`, إلخ)، فحص الصلاحيات والملكية، منع تعديل مستندات اللقطات المجمدة (`Frozen Snapshots`)، وتسجيل السجلات في PostgreSQL. |

### 2.2 تخزين الملفات خارج قاعدة البيانات (Zero `bytea` Policy)

وفقاً للقرار المعماري AD-018:
- يُمنع تخزين محتوى الملفات الثنائية (BLOBs/`bytea`) داخل قاعدة بيانات PostgreSQL نهائياً.
- قاعدة البيانات تحتفظ فقط بالميتاداتا:
  - معرف المستند (`id`).
  - مسار التخزين النسبي (`storage_path`).
  - بصمة التجزئة الرقمية (`sha256_hash`).
  - حجم الملف بالبايت (`file_size_bytes`).
  - نوع المحتوى وMIME (`mime_type`, `file_name`).
  - نوع المستند وحالته التشغيلية (`document_type`, `document_status`).

---

## 3. مسارات وهيكلية التخزين الفيزيائي (Physical Storage Structure)

### 3.1 الإعدادات المركزية (`appsettings.json`)

تم تكوين إعدادات التخزين ضمن قسم `Storage` مع دعم بيئات العمل المختلفة:

```json
"Storage": {
  "RootPath": "C:\\Users\\shiha\\Desktop\\HamoolaStorage\\identity-documents",
  "TempDirectoryName": "temp",
  "MaxFileSizeBytes": 15728640,
  "TempFileRetentionHours": 24,
  "CleanupIntervalMinutes": 60,
  "AllowedExtensions": [ ".jpg", ".jpeg", ".png", ".pdf" ]
}
```

> **ملاحظة:** في بيئة الاختبارات الآلية (`HamoolaWebApplicationFactory`)، يتم توجيه `RootPath` تلقائياً إلى مجلد معزول تحت `Path.GetTempPath()` لضمان عدم تلويث مجلد التخزين المحلي للتطوير.

### 3.2 هيكلية المجلدات على القرص

```text
C:\Users\shiha\Desktop\HamoolaStorage\identity-documents/
├── temp/
│   ├── {guid}.tmp                    <-- الاستقبال الأولي المؤقت للملفات
└── {account_type}/
    └── {yyyy}/
        └── {MM}/
            └── {guid}.{ext}          <-- الملف الدائم بعد التثبيت والترقية
```

---

## 4. التحقق من سلامة الملفات والأمان (Integrity & Security Validation)

تم تنفيذ `FileIntegrityValidator` ودمجه في مرحلة رفع الملفات ليطبق القواعد التالية:

1. **فحص التوقيع الثنائي (Magic Bytes):**
   - **JPEG / JPG:** يبدأ بالتسلسل `FF D8 FF`.
   - **PNG:** يبدأ بالتسلسل الثماني `89 50 4E 47 0D 0A 1A 0A`.
   - **PDF:** يبدأ بالتسلسل `%PDF` (`25 50 44 46`).
   - *يتم رفض أي ملف لا تتطابق بايتاته الأولى مع الامتداد حتى لو كان الامتداد مسموحاً.*
2. **الامتدادات المسموحة (Allowlist):**
   - مسموح فقط: `.jpg`, `.jpeg`, `.png`, `.pdf`.
   - يتم رفض أي امتداد آخر فوراً.
3. **فحص حدود الحجم (Size Limits):**
   - رفض الملفات الفارغة (0 بايت).
   - رفض الملفات التي يتجاوز حجمها الحد المسموح (15 ميجابايت) وإرجاع كود الاستجابة `413 Payload Too Large`.
4. **منع هجمات مسار الملفات (Path Traversal Defense):**
   - رفض أي مسار يحتوي على `..` أو أحرف غير صالحة أو مسارات مطلقة وجذور محركات أقراص (مثل `C:`).
5. **حساب البصمة الرقمية (SHA-256):**
   - حساب تجزئة SHA-256 أثناء قراءة الدفق (Streaming) وتخزينها كسلسلة أحرف ست عشرية صغيرة (Hex Lowercase) بطول 64 حرفاً.

---

## 5. خدمة التنظيف الدورية في الخلفية (DocumentCleanupWorker)

وفقاً للقرار المعماري AD-020:
- تم بناء `DocumentCleanupWorker` كخدمة `BackgroundService` تعمل بفواصل زمنية قابلة للضبط (افتراضياً كل 60 دقيقة).
- **نطاق عمل المنظف:**
  - ينظف **حصراً** المجلد المؤقت (`temp/`).
  - يحذف فقط الملفات المنتهية الصلاحية التي تجاوز عمرها مدة الاحتفاظ المحددة (`TempFileRetentionHours` - افتراضياً 24 ساعة).
  - لا يلمس المجلدات الدائمة أو الملفات المثبتة (`/{account_type}/...`).
  - يتجاوز أي ملفات مؤقتة قيد الكتابة أو لا تزال ضمن نافذة الصلاحية.

---

## 6. واجهات برمجة التطبيقات (API Endpoints)

تم توفير النقاط التالية وتوثيقها تحت المسار `/api/user-management/`:

### 6.1 نقاط التخزين المستقلة (`DocumentStorageApiEndpoints`)

| المنهج | المسار | الوصف | الصلاحيات |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/user-management/documents/upload` | رفع ملف مستند بصيغة Multipart وتخزينه وترقيته وحفظ الميتاداتا في `profile_documents` | مستخدم موثق (Bearer) |
| `GET` | `/api/user-management/documents/{documentId}` | تحميل وتدفق محتوى المستند فيزيائياً مع رؤوس MIME واسم الملف | المالك فقط أو الإدارة/المراجع |
| `DELETE` | `/api/user-management/documents/{documentId}` | حذف المستند ومساره الفيزيائي وسجل الميتاداتا (يُمنع إذا كان المستند ضمن مراجعة مجمدة) | المالك فقط أو الإدارة |
| `GET` | `/api/user-management/documents/me` | استعراض قائمة ميتاداتا المستندات المرفوعة الخاصة بالمستخدم الحالي | مستخدم موثق (Bearer) |

### 6.2 نقاط التكامل مع الملف الشخصي (`ProfileApiEndpoints`)

تم تحديث وتكامل النقاط المسبقة:
- `POST /api/user-management/profiles/me/documents/{documentType}`: رفع وتحديث مستند نوع معين للملف الشخصي مع التخزين الفيزيائي.
- `GET /api/user-management/profiles/me/documents/{documentId}/content`: تدفق محتوى المستند مباشرة من التخزين الفيزيائي.

---

## 7. الملفات التي تم إنشاؤها وتعديلها (File Manifest)

### 7.1 مشاريع جديدة ومعدلة
- `Hamoola-Backend/Backend/BuildingBlocks/Storage/PhysicalStorageOptions.cs`
- `Hamoola-Backend/Backend/BuildingBlocks/Storage/FileValidationResult.cs`
- `Hamoola-Backend/Backend/BuildingBlocks/Storage/IFileIntegrityValidator.cs`
- `Hamoola-Backend/Backend/BuildingBlocks/Storage/FileIntegrityValidator.cs`
- `Hamoola-Backend/Backend/BuildingBlocks/Storage/IPhysicalStorageEngine.cs`
- `Hamoola-Backend/Backend/BuildingBlocks/Storage/PhysicalStorageEngine.cs`
- `Hamoola-Backend/Backend/Modules/UserManagement/Application/Interfaces/IPhysicalDocumentStorageService.cs`
- `Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Storage/PhysicalDocumentStorageService.cs`
- `Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/DocumentCleanupWorker.cs`
- `Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/DocumentStorageApiEndpoints.cs`
- `Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/ProfileApiEndpoints.cs`
- `Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/UserManagementModuleExtensions.cs`
- `Hamoola-Backend/Backend/Hamoola.API/appsettings.json`
- `Hamoola-Backend/Backend/Hamoola.API/appsettings.Development.json`

### 7.2 الاختبارات الآلية المضافة
- `Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Storage/PhysicalDocumentStorageTests.cs` (13 اختبار وحدة شاملاً لجميع سيناريوهات السلامة، الامتدادات، Magic Bytes، التحصين ضد Path Traversal، الصلاحيات، والترقية).
- `Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Workers/DocumentCleanupWorkerTests.cs` (3 اختبارات وحدة للتأكد من تنظيف الملفات المنتهية وحماية الملفات السارية والدائمة).
- `Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/UserManagement/UserManagementApiIntegrationTests.cs` (إضافة اختبار تكاملي شامل للرفع والتحميل والتحقق من منع وصول الغرباء 403 والحذف).

---

## 8. نتائج الاختبارات وضمان الجودة (Verification & Test Results)

تم تشغيل الاختبارات الآلية على كامل الحل البرمجي (`Hamoola.slnx`) وكانت النتائج كالتالي:

```text
Passed!  - Failed: 0, Passed: 18, Skipped: 0, Total: 18  - Hamoola.Administration.Tests.dll
Passed!  - Failed: 0, Passed: 73, Skipped: 0, Total: 73  - Hamoola.Identity.Tests.dll
Passed!  - Failed: 0, Passed: 82, Skipped: 0, Total: 82  - Hamoola.UserManagement.Tests.dll
Passed!  - Failed: 0, Passed: 27, Skipped: 0, Total: 27  - Hamoola.Api.IntegrationTests.dll

الإجمالي الكلي: 200 اختبار ناجح من أصل 200 (نسبة نجاح 100%)
عدد الأخطاء (Build Errors): 0
```

---

## 9. تحليل المخاطر والقرارات المعلقة (Open Risks & Decisions)

### قرار معلق للمرحلة الإنتاجية: فحص الفيروسات والبرمجيات الخبيثة (Malware Scanning)
- **الموقف الحالي:** النظام يتحقق بدقة من التواقيع الثنائية (Magic Bytes) والامتدادات والأحجام لمنع هجمات التزييف وPolyglot files.
- **التوصية للمرحلة الإنتاجية:** إضافة خطوة فحص متقدمة باستخدام محرك مكافحة فيروسات (مثل `ClamAV` كـ Sidecar Container في Docker، أو خدمة سحابية مثل `Google Cloud Web Risk / VirusTotal`) لفحص الملف داخل المجلد المؤقت (`temp/`) قبل ترقيته للمجلد الدائم.

---

## 10. الالتزام بالسياسات والحدود (Policy Compliance)

1. **الالتزام بالحدود الوظيفية:** اقتصر العمل حصراً على المرحلة الثانية (التخزين الفيزيائي وسلامة الملفات). لم يتم الانتقال إلى المرحلة الثالثة (المسودات) أو المرحلة الرابعة (اللقطات والمراجعة).
2. **سلامة الموديولات الأخرى:**
   - لم يتم تعديل أي كود في تطبيقات Flutter أو AdminWeb.
   - موديول `Identity` وجداوله الـ 17 في قاعدة بيانات `hamoola_dev` بقيت سليمة 100% دون أي تغيير.
3. **سياسة Git:** لم يتم تنفيذ أي Git commit أو push أو دمج مباشر على فرع `main`.

