# Hamoola — Driver Personal Identity Verification API Architecture & Implementation Plan
## وثيقة التصميم المعماري لعقود واجهات برمجة التطبيقات (Backend API Design) — توثيق هوية السائق

**التاريخ:** 23 نوفمبر 2026  
**النطاق:** الواجهات الخلفية فقط (Backend Only) — لا يشمل تعديلات الواجهات الأمامية أو تطبيق Flutter  
**الحالة:** مقترح تصميم معماري جاهز للمراجعة والاعتماد (Architecture Proposal)  
**الموديولات المعنية:** `Identity` ، `UserManagement` ، `Administration` ، `Communication` ، `BuildingBlocks`  
**المرجع:** القرارات المعمارية AD-013 و AD-014 و AD-015 والدليل المعماري الموحد `docs/architecture/unified-profile-verification-lifecycle-and-review-history.md`

---

## فهرس المحتويات
1. [تدقيق ومراجعة البنية الحالية للباك إند (Existing Backend Implementation Audit)](#1-تدقيق-ومراجعة-البنية-الحالية-للباك-إند)
2. [تحليل الفجوات المعمارية والوظيفية (Gap Analysis)](#2-تحليل-الفجوات-المعمارية-والوظيفية)
3. [نموذج دومين هوية السائق المقترح (Proposed Driver Identity Domain Model)](#3-نموذج-دومين-هوية-السائق-المقترح)
4. [تصميم التخزين المستديم ومخطط قاعدة البيانات PostgreSQL (Persistence Design & ERD)](#4-تصميم-التخزين-المستديم-ومخطط-قاعدة-البيانات-postgresql)
5. [كتالوج عقود واجهات برمجة التطبيقات (Complete API Endpoint Catalog)](#5-كتالوج-عقود-واجهات-برمجة-التطبيقات)
6. [تعريفات كائنات نقل البيانات (Request & Response DTOs)](#6-تعريفات-كائنات-نقل-البيانات)
7. [قواعد التحقق وعقود الأخطاء البرمجية (Validation Rules & Error Contracts)](#7-قواعد-التحقق-وعقود-الأخطاء-البرمجية)
8. [آلة حالات وثائق ومسودة الهوية (Identity Document State Machine)](#8-آلة-حالات-وثائق-ومسودة-الهوية)
9. [سير عمل المراجعة والرفض الإداري (Review & Rejection Workflow)](#9-سير-عمل-المراجعة-والرفض-الإداري)
10. [سير عمل إعادة الإرسال المستهدفة (Targeted Resubmission Workflow)](#10-سير-عمل-إعادة-الإرسال-المستهدفة)
11. [عقود أحداث التكامل ونمط Transactional Outbox (Integration Events & Outbox)](#11-عقود-أحداث-التكامل-ونمط-transactional-outbox)
12. [التصميم الأمني وقيود الوصول قبل التفعيل (Security & Pre-Activation Access Control)](#12-التصميم-الأمني-وقيود-الوصول-قبل-التفعيل)
13. [سيناريوهات ومعايير الاختبارات المؤتمتة (Backend Testing Scenarios)](#13-سيناريوهات-ومعايير-الاختبارات-المؤتمتة)
14. [خطة التجزئة التنفيذية المحددة بالملفات والموديولات (Implementation Breakdown)](#14-خطة-التجزئة-التنفيذية-المحددة-بالملفات-والموديولات)
15. [التبعيات والقرارات المعمارية العالقة (Dependencies & Open Architectural Decisions)](#15-التبعيات-والقرارات-المعمارية-العالقة)

---

## 1. تدقيق ومراجعة البنية الحالية للباك إند

بناءً على الفحص الفعلي لكود الباك إند في المستودع:

### أ. موديول `Identity`
- **الحالة الحالية:** يملك كيان `ApplicationUser` وجداول EF Core في مخطط `identity` (`AspNetUsers`, `OtpChallenges`, `RegistrationSessions`) ([ApplicationIdentityDbContext.cs#L27-L64](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Infrastructure/ApplicationIdentityDbContext.cs#L27-L64)).
- **الحدود:** يخزن فقط المعرف `Id` ورقم الهاتف `PhoneNumber` وتجزئة كلمة المرور. **لا يحتوي إطلاقاً** على الاسم الكامل أو بيانات الهوية أو رخص القيادة.
- **التوافق:** مطابق تماماً لقرار عدم نقل بيانات الهوية الشخصية إلى موديول الهوية.

### ب. موديول `UserManagement`
- **الكيانات الحالية:**
  - `UserProfile` ([UserProfile.cs#L11-L22](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/UserProfile.cs#L11-L22)): يمثل الملف الشخصي.
  - `DriverProfile` ([UserProfile.cs#L32-L36](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/UserProfile.cs#L32-L36)): يمثل التخصص كسائق ويحوي حالياً `LicenseData` و `VehicleData`.
  - `IdentityProfileData` ([ProfileVerification.cs#L45-L60](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/ProfileVerification.cs#L45-L60)): يحوي بالفعل جميع الحقول التسعة المطلوبة ومراجع وثائق الهوية الأربع.
  - `ProfileDocumentRecord` ([ProfileVerification.cs#L123-L132](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/ProfileVerification.cs#L123-L132)): يمثل المستند المرفوع ومحتواه الثنائي.
  - `ProfileVerificationCase` و `ProfileVerificationSnapshot` ([ProfileVerification.cs#L141-L170](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/ProfileVerification.cs#L141-L170)): تمثيل لقضية التوثيق واللقطات المجمدة.
- **واجهات الـ API الحالية:**
  - `POST /api/user-management/profiles/me/documents/{documentType}` ([ProfileApiEndpoints.cs#L55-L93](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/ProfileApiEndpoints.cs#L55-L93)): يدعم رفع المستندات وفحص أحجامها وأنواعها.
  - `PUT /api/user-management/profiles/me` ([ProfileApiEndpoints.cs#L39-L54](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/ProfileApiEndpoints.cs#L39-L54)): يستبدل بيانات الملف الشخصي الحالية.
  - `POST /api/user-management/verifications` ([ProfileApiEndpoints.cs#L147-L164](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/ProfileApiEndpoints.cs#L147-L164)): يرسل الملف للتوثيق الإجمالي.
- **طبقة التخزين الحالية:**
  - جميع مخازن `UserManagement` تعمل كلياً **في الذاكرة فقط (In-Memory)** عبر `InMemoryProfileStores.cs` و `ConcurrentDictionary`.
  - **لا يوجد أي DbContext أو جداول أو Migrations في PostgreSQL لموديول `UserManagement` حتى الآن.**

### ج. موديول `Administration`
- **الحالة الحالية:** يقتصر على `AdminAuditLog` و `SystemSetting`.
- **الفجوة:** **لا يحتوي على أي واجهات أو نماذج دومين لمراجعة السائقين أو الوثائق**؛ وحالياً تُدار المراجعة بشكل خاطئ داخل موديول `UserManagement` عبر `reviewer.MapPost("/{verificationId:guid}/approve")` مما يخالف القرار المعماري AD-014.

---

## 2. تحليل الفجوات المعمارية والوظيفية (Gap Analysis)

| الجانب المعماري | الوضع الفعلي في الكود | الوضع المستهدف في التصميم الجديد | طبيعة الفجوة والتصحيح |
| :--- | :--- | :--- | :--- |
| **عزل المسودة (AD-013)** | التعديل عبر `PUT /profiles/me` يعدل مباشرة في `UserProfile` ويحول حالة التوثيق إلى `Draft` ([UserProfileApplicationService.cs#L99-L133](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Profiles/UserProfileApplicationService.cs#L99-L133)). | إنشاء كيان مستقل `DriverIdentityDraft` لا يمس `UserProfile` إطلاقاً حتى الاعتماد. | **فجوة حرجة:** يلزم فصل المسودة عن الكيان الرسمي. |
| **فصل الرقابة الإدارية (AD-014)** | مراجعة واعتماد الطلبات تتم داخل موديول `UserManagement` بواسطة `ProfileVerificationApplicationService`. | نقل كامل دورة الفحص وقوائم المراجعين وتسجيل القرارات إلى موديول `Administration`. | **فجوة معمارية:** تصحيح حدود المسؤوليات وعزل المراجعة عبر عقود `BuildingBlocks`. |
| **حالات مراجعة الوثائق (Document States)** | حالة التوثيق عامة للملف ككل (`Draft`, `Submitted`, `Approved`, `Rejected`). | حالات خماسية دقيقة لكل وثيقة: `NotSubmitted`, `Pending`, `Approved`, `Rejected`, `Resubmitted`. | **فجوة دقة:** دعم تدقيق ورفض كل وثيقة على حدة والاحتفاظ بحالتها. |
| **استدامة التخزين (PostgreSQL Persistence)** | جميع بيانات المستخدمين والمستندات واللقطات في الذاكرة (`InMemory`). | إنشاء `UserManagementDbContext` وجداول مستديمة في مخطط `user_management` ومخطط `administration`. | **فجوة إنتاجية:** الانتقال من التطوير المؤقت للإنتاج المستدام. |
| **تخزين المستندات الثنائية (Binary Storage)** | المستندات تُخزن كـ `byte[]` في الذاكرة RAM داخل `ProfileDocumentRecord`. | تخزين المستندات عبر خدمة تخزين وسائط مشتركة (Local/Cloud Blob Storage) وحفظ المسارات والبيانات الوصفية فقط في DB. | **فجوة أداء وأمان:** منع تضخم قاعدة البيانات وحماية الذاكرة. |
| **الترقية الذرية للبيانات الرسمية** | لا توجد آلية ترقية ذرية منفصلة للبيانات المعتمدة. | محرك ترقية ذري ينقل بيانات لقطة الهوية المعتمدة حصراً إلى `UserProfile` عند صدور قرار الاعتماد. | **فجوة تكامل:** ضمان عدم ترقية أي بيان غير معتمد. |

---

## 3. نموذج دومين هوية السائق المقترح

```
┌────────────────────────────────────────────────────────────────────────┐
│               UserManagement Module — Driver Identity Domain            │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│   ┌──────────────────────────┐         ┌───────────────────────────┐   │
│   │   UserProfile (Root)     │         │   DriverIdentityDraft     │   │
│   ├──────────────────────────┤         ├───────────────────────────┤   │
│   │ - Id: Guid               │         │ - Id: Guid                │   │
│   │ - UserId: Guid           │◄───────┐│ - UserProfileId: Guid     │   │
│   │ - FullName: string       │        ││ - DocumentType: Enum      │   │
│   │ - VerificationStatus     │        ││ - Nationality: string     │   │
│   │ - OfficialIdentity: VO   │        ││ - DocumentNumber: string  │   │
│   │ - ApprovedAt: DateTime?  │        ││ - IssuingAuthority: string│   │
│   └──────────────────────────┘        ││ - IssueDate: DateOnly     │   │
│                                       ││ - ExpiryDate: DateOnly    │   │
│                                       ││ - BirthPlace: string      │   │
│                                       ││ - BirthDate: DateOnly     │   │
│                                       ││ - PersonalPhotoDocId: Guid│   │
│                                       ││ - IdentityFrontDocId: Guid│   │
│                                       ││ - IdentityBackDocId: Guid │   │
│                                       ││ - IdentitySelfieDocId:Guid│   │
│                                       ││ - DraftStatus: Enum       │   │
│                                       ││ - EditVersion: int        │   │
│                                       │└───────────────────────────┘   │
│                                       │                                │
│   ┌──────────────────────────┐        │┌───────────────────────────┐   │
│   │ IdentityDocumentMetadata │        ││ DriverIdentitySnapshot    │   │
│   ├──────────────────────────┤        │├───────────────────────────┤   │
│   │ - Id: Guid               │        ││ - Id: Guid (PK)           │   │
│   │ - UserProfileId: Guid    │◄───────┼┤ - UserProfileId: Guid     │   │
│   │ - DocumentType: Enum     │        ││ - CycleNumber: int        │   │
│   │ - StoragePath: string    │        ││ - IdentityDataJson: string│   │
│   │ - ContentType: string    │        ││ - DocumentsJson: string   │   │
│   │ - FileSizeBytes: long    │        ││ - SnapshotSha256: string  │   │
│   │ - UploadedAt: DateTime   │        ││ - CapturedAt: DateTime    │   │
│   └──────────────────────────┘        │└───────────────────────────┘   │
└───────────────────────────────────────┴────────────────────────────────┘
```

### حقول الهوية التسعة ومطابقتها البرمجية الصارمة:
1. `FullName` (`string`): الاسم الرباعي الرسمي المطابق لوثيقة الهوية.
2. `DocumentType` (`IdentityDocumentType` Enum: `NationalId = 1`, `Passport = 2`).
3. `Nationality` (`string`): جنسية حامل الهوية.
4. `DocumentNumber` (`string`): رقم الهوية الوطنية أو رقم جواز السفر.
5. `IssuingAuthority` (`string`): جهة الإصدار الرسمية (مثل: الأحوال المدنية، مصلحة الهجرة والجوازات).
6. `IssueDate` (`DateOnly`): تاريخ إصدار الهوية.
7. `ExpiryDate` (`DateOnly`): تاريخ انتهاء سريان الهوية.
8. `BirthPlace` (`string`): مكان وتاريخ ومحافظة الميلاد.
9. `BirthDate` (`DateOnly`): تاريخ ميلاد السائق.

### وثائق الهوية الأربع الإلزامية:
1. `PersonalPhoto` (`Guid PersonalPhotoDocumentId`): الصورة الشخصية الحديثة ذات الخلفية البيضاء.
2. `IdentityFront` (`Guid IdentityFrontDocumentId`): صورة الوجه الأمامي للهوية/الجواز.
3. `IdentityBack` (`Guid IdentityBackDocumentId`): صورة الوجه الخلفي للهوية (إلزامية للبطاقة الوطنية، واختيارية أو غير مطلوبة للجواز إن كان صفحة واحدة).
4. `IdentitySelfie` (`Guid SelfieDocumentId`): صورة السائق وهو يحمل الهوية بوضوح لمنع انتحال الشخصية.

---

## 4. تصميم التخزين المستديم ومخطط قاعدة البيانات PostgreSQL

```sql
-- ============================================================================
-- Schema: user_management
-- ============================================================================

-- 1. جدول مسودات هوية السائق المعزولة (Drafts)
CREATE TABLE IF NOT EXISTS user_management.driver_identity_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_profile_id UUID NOT NULL UNIQUE REFERENCES user_management.user_profiles(id) ON DELETE CASCADE,
    document_type INT NOT NULL, -- 1: NationalId, 2: Passport
    nationality VARCHAR(100) NOT NULL,
    document_number VARCHAR(50) NOT NULL,
    issuing_authority VARCHAR(150) NOT NULL,
    issue_date DATE NOT NULL,
    expiry_date DATE NOT NULL,
    birth_place VARCHAR(150) NOT NULL,
    birth_date DATE NOT NULL,
    personal_photo_doc_id UUID NULL,
    identity_front_doc_id UUID NULL,
    identity_back_doc_id UUID NULL,
    identity_selfie_doc_id UUID NULL,
    draft_status INT NOT NULL DEFAULT 1, -- 1: NotSubmitted, 2: Pending, 3: Approved, 4: Rejected, 5: Resubmitted
    edit_version INT NOT NULL DEFAULT 1,
    created_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    xmin XID -- Concurrency token
);

-- 2. جدول البيانات الوصفية للمستندات المرفوعة
CREATE TABLE IF NOT EXISTS user_management.identity_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_profile_id UUID NOT NULL REFERENCES user_management.user_profiles(id) ON DELETE CASCADE,
    document_type VARCHAR(50) NOT NULL,
    storage_path TEXT NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    file_hash_sha256 VARCHAR(64) NOT NULL,
    uploaded_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_identity_docs_user_type 
ON user_management.identity_documents(user_profile_id, document_type);

-- 3. جدول لقطات هوية السائق المجمدة غير القابلة للعبث (Snapshots)
CREATE TABLE IF NOT EXISTS user_management.driver_identity_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_profile_id UUID NOT NULL REFERENCES user_management.user_profiles(id) ON DELETE RESTRICT,
    cycle_number INT NOT NULL,
    identity_data_json JSONB NOT NULL,
    documents_json JSONB NOT NULL,
    snapshot_sha256 VARCHAR(64) NOT NULL,
    captured_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_driver_identity_snapshot_cycle 
ON user_management.driver_identity_snapshots(user_profile_id, cycle_number);

-- ============================================================================
-- Schema: administration
-- ============================================================================

-- 4. جدول قضايا تدقيق السائقين الإدارية
CREATE TABLE IF NOT EXISTS administration.driver_verification_cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_user_profile_id UUID NOT NULL UNIQUE,
    current_cycle_number INT NOT NULL DEFAULT 1,
    overall_identity_status INT NOT NULL DEFAULT 2, -- 2: Pending, 3: Approved, 4: Rejected
    assigned_reviewer_id UUID NULL,
    opened_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_reviewed_at_utc TIMESTAMPTZ NULL,
    xmin XID
);

-- 5. جدول سجل قرارات تدقيق وثائق الهوية الفردية
CREATE TABLE IF NOT EXISTS administration.identity_document_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES administration.driver_verification_cases(id) ON DELETE CASCADE,
    cycle_number INT NOT NULL,
    snapshot_id UUID NOT NULL,
    document_type VARCHAR(50) NOT NULL,
    review_status INT NOT NULL, -- 3: Approved, 4: Rejected
    rejection_reason VARCHAR(100) NULL,
    reviewer_comment TEXT NULL,
    reviewed_by_admin_id UUID NOT NULL,
    reviewed_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_doc_reviews_case_cycle 
ON administration.identity_document_reviews(case_id, cycle_number);
```

---

## 5. كتالوج عقود واجهات برمجة التطبيقات (Complete API Endpoint Catalog)

### أ. واجهات السائق في موديول `UserManagement` (`/api/user-management/driver/identity/`)

| # | الطريقة والمسار | الوصف والغرض | التخويل المطلوب | كود النجاح المتوقع |
|---|---|---|---|---|
| **1** | `GET /api/user-management/driver/identity/draft` | جلب المسودة الحالية لبيانات هوية السائق والمستندات المربوطة بها وحالتها. | `Bearer Driver` | `200 OK` |
| **2** | `PUT /api/user-management/driver/identity/draft` | حفظ أو تحديث مسودة بيانات الهوية (الحقول النصية ومراجع المستندات). | `Bearer Driver` | `200 OK` |
| **3** | `POST /api/user-management/driver/identity/documents/{documentType}` | رفع ملف صورة لوثيقة معينة والتحقق منها وحفظها وإرجاع معرف المستند. | `Bearer Driver` | `201 Created` |
| **4** | `GET /api/user-management/driver/identity/documents/{documentId}/metadata` | جلب البيانات الوصفية للمستند المرفوع (الاسم، الحجم، تاريخ الرفع). | `Bearer Driver` | `200 OK` |
| **5** | `GET /api/user-management/driver/identity/draft/validation` | التحقق المسبق من اكتمال المسودة وتوافق الحقول قبل الإرسال النهائي. | `Bearer Driver` | `200 OK` |
| **6** | `POST /api/user-management/driver/registration/submit` | نقطة الإرسال الموحدة للسائق (تنشئ لقطة الهوية وتطلق الحدث للإدارة). | `Bearer Driver` | `202 Accepted` |
| **7** | `GET /api/user-management/driver/identity/status` | استعلام السائق عن حالة مراجعة هويته الحالية والملاحظات دون فتح التطبيق بالكامل. | `Bearer Driver` | `200 OK` |
| **8** | `GET /api/user-management/driver/identity/rejection-details` | جلب تقرير أسباب الرفض المفصل لكل وثيقة مرفوضة وملاحظات المراجع. | `Bearer Driver` | `200 OK` |
| **9** | `POST /api/user-management/driver/identity/resubmit` | إعادة إرسال وثائق الهوية المصححة بعد الرفض لإنشاء دورة مراجعة جديدة. | `Bearer Driver` | `202 Accepted` |
| **10**| `GET /api/user-management/driver/identity/official` | استعراض بيانات الهوية الرسمية المعتمدة (متاح فقط بعد اكتمال الترقية). | `Bearer Driver` | `200 OK` |

---

### ب. واجهات المشرفين في موديول `Administration` (`/api/administration/verifications/drivers/`)

| # | الطريقة والمسار | الوصف والغرض | التخويل المطلوب | كود النجاح المتوقع |
|---|---|---|---|---|
| **1** | `GET /api/administration/verifications/drivers/identity/queue` | استعراض طابور طلبات فحص هوية السائقين وتصفيتها وترتيبها حسب الأقدمية. | `Role: VerificationReviewer` | `200 OK` |
| **2** | `POST /api/administration/verifications/drivers/{driverProfileId}/claim` | حجز القضية وقفلها للمشرف الحالي لمنع ازدواج المراجعة مع التحقق من Concurrency Token. | `Role: VerificationReviewer` | `200 OK` |
| **3** | `GET /api/administration/verifications/drivers/{driverProfileId}/identity/snapshot/{snapshotId}` | قراءة لقطة بيانات الهوية المجمدة الخاصة بدورة المراجعة المحددة. | `Role: VerificationReviewer` | `200 OK` |
| **4** | `GET /api/administration/verifications/drivers/{driverProfileId}/documents/{documentId}/view` | توليد رابط آمن وموقوت أو تدفق ثنائي مصرح لعرض صورة الهوية للمشرف. | `Role: VerificationReviewer` | `200 OK` |
| **5** | `POST /api/administration/verifications/drivers/{driverProfileId}/identity/documents/{documentType}/decision` | اتخاذ قرار فوري (قبول أو رفض) لوثيقة هوية معينة مع سبب وملاحظة اختيارية. | `Role: VerificationReviewer` | `200 OK` |
| **6** | `POST /api/administration/verifications/drivers/{driverProfileId}/identity/complete-review` | اعتماد القرار النهائي لدورة مراجعة الهوية وإطلاق أحداث Outbox للتكامل. | `Role: VerificationReviewer` | `200 OK` |
| **7** | `GET /api/administration/verifications/drivers/{driverProfileId}/identity/history` | استعراض السجل التاريخي الكامل لجميع دورات المراجعة واللقطات السابقة والقرارات. | `Role: VerificationReviewer` | `200 OK` |

---

## 6. تعريفات كائنات نقل البيانات (Request & Response DTOs)

### أ. كائنات نقل البيانات لموديول `UserManagement`

```csharp
namespace Hamoola.UserManagement.Application.DTOs.DriverIdentity;

// 1. طلب تحديث مسودة الهوية
public sealed record UpdateDriverIdentityDraftRequest(
    string FullName,
    int DocumentType, // 1: NationalId, 2: Passport
    string Nationality,
    string DocumentNumber,
    string IssuingAuthority,
    DateOnly IssueDate,
    DateOnly ExpiryDate,
    string BirthPlace,
    DateOnly BirthDate,
    Guid? PersonalPhotoDocumentId,
    Guid? IdentityFrontDocumentId,
    Guid? IdentityBackDocumentId,
    Guid? IdentitySelfieDocumentId
);

// 2. استجابة قراءة مسودة الهوية
public sealed record DriverIdentityDraftResponse(
    Guid DraftId,
    Guid UserProfileId,
    string FullName,
    int DocumentType,
    string Nationality,
    string DocumentNumber,
    string IssuingAuthority,
    DateOnly IssueDate,
    DateOnly ExpiryDate,
    string BirthPlace,
    DateOnly BirthDate,
    DocumentAttachmentDto? PersonalPhoto,
    DocumentAttachmentDto? IdentityFront,
    DocumentAttachmentDto? IdentityBack,
    DocumentAttachmentDto? IdentitySelfie,
    string DraftStatus, // NotSubmitted, Pending, Approved, Rejected, Resubmitted
    int EditVersion,
    DateTimeOffset UpdatedAtUtc
);

public sealed record DocumentAttachmentDto(
    Guid DocumentId,
    string DocumentType,
    string FileName,
    long FileSizeBytes,
    string ReviewStatus, // NotSubmitted, Pending, Approved, Rejected, Resubmitted
    string? RejectionReason,
    string? ReviewerComment
);

// 3. استجابة رفع المستند
public sealed record UploadIdentityDocumentResponse(
    Guid DocumentId,
    string DocumentType,
    string ContentType,
    long FileSizeBytes,
    DateTimeOffset UploadedAtUtc
);

// 4. استجابة التحقق المسبق من المسودة
public sealed record ValidateDriverIdentityDraftResponse(
    bool IsComplete,
    bool CanSubmit,
    IReadOnlyList<string> MissingFields,
    IReadOnlyList<string> MissingDocuments,
    IReadOnlyList<string> ValidationErrors
);

// 5. استجابة إرسال التوثيق
public sealed record SubmitDriverIdentityResponse(
    Guid SnapshotId,
    int CycleNumber,
    string Status,
    DateTimeOffset SubmittedAtUtc,
    string Message
);

// 6. استجابة تفاصيل الرفض
public sealed record DriverIdentityRejectionDetailsResponse(
    int CycleNumber,
    DateTimeOffset ReviewedAtUtc,
    string? GeneralNotes,
    IReadOnlyList<RejectedDocumentItemDto> RejectedDocuments
);

public sealed record RejectedDocumentItemDto(
    string DocumentType,
    Guid DocumentId,
    string RejectionReason,
    string? ReviewerComment,
    bool RequiresReupload
);
```

### ب. كائنات نقل البيانات لموديول `Administration`

```csharp
namespace Hamoola.Administration.Application.DTOs.DriverVerification;

// 1. عنصر في طابور مراجعة الهوية
public sealed record DriverIdentityQueueItemDto(
    Guid DriverProfileId,
    string DriverFullName,
    string DocumentType,
    string DocumentNumber,
    int CycleNumber,
    DateTimeOffset SubmittedAtUtc,
    string? AssignedReviewerName,
    bool IsLockedByCurrentUser
);

// 2. طلب تسجيل قرار على وثيقة هوية
public sealed record DocumentReviewDecisionRequest(
    int Decision, // 3: Approved, 4: Rejected
    string? RejectionReason, // كود سبب الرفض
    string? ReviewerComment  // ملاحظة اختيارية للمراجع
);

// 3. طلب إنهاء مراجعة دورة الهوية
public sealed record CompleteIdentityReviewRequest(
    string? OverallNotes,
    string ConcurrencyToken
);

// 4. استجابة التاريخ التدقيقي
public sealed record DriverIdentityHistoryResponse(
    Guid DriverProfileId,
    IReadOnlyList<DriverIdentityHistoryCycleDto> Cycles
);

public sealed record DriverIdentityHistoryCycleDto(
    int CycleNumber,
    Guid SnapshotId,
    string SnapshotSha256,
    DateTimeOffset SubmittedAtUtc,
    DateTimeOffset? ReviewedAtUtc,
    string? ReviewerName,
    string CycleDecision, // Approved, Rejected
    string? OverallNotes,
    IReadOnlyList<DocumentDecisionHistoryDto> DocumentDecisions
);

public sealed record DocumentDecisionHistoryDto(
    string DocumentType,
    string Decision,
    string? RejectionReason,
    string? ReviewerComment
);
```

---

## 7. قواعد التحقق وعقود الأخطاء البرمجية (Validation Rules & Error Contracts)

### أ. مصفوفة قواعد التحقق الصارمة

| الحقل / العنصر | قاعدة التحقق (Validation Rule) | كود الخطأ البرمجي | رسالة الخطأ للمستخدم |
| :--- | :--- | :--- | :--- |
| `FullName` | إلزامي، الطول بين 8 و 160 حرفاً، يحتوي 3 مسافات على الأقل (اسم رباعي). | `IDENTITY_FULLNAME_INVALID` | يجب إدخال الاسم الرباعي كاملاً كما هو مدون بالهوية. |
| `DocumentType` | إلزامي، محصور بقيم الـ Enum (`NationalId = 1`, `Passport = 2`). | `IDENTITY_TYPE_UNSUPPORTED` | نوع الهوية غير مدعوم (يجب اختيار بطاقة شخصية أو جواز سفر). |
| `Nationality` | إلزامي، نص غير فارغ، بحد أقصى 100 حرف. | `IDENTITY_NATIONALITY_REQUIRED` | يرجى تحديد جنسية حامل الوثيقة. |
| `DocumentNumber` | إلزامي، حروف وأرقام إنجليزية دون مسافات خاصة، الطول بين 6 و 20 حرفاً. | `IDENTITY_NUMBER_INVALID` | رقم الهوية غير صحيح، يرجى كتابة الرقم بدون فواصل أو رموز. |
| `IssuingAuthority`| إلزامي، نص غير فارغ، بحد أقصى 150 حرفاً. | `IDENTITY_AUTHORITY_REQUIRED` | يرجى إدخال جهة إصدار الهوية الرسمية. |
| `IssueDate` | إلزامي، تاريخ سابق بالكامل لتاريخ اليوم الحالي (`< Today`). | `IDENTITY_ISSUE_DATE_FUTURE` | تاريخ إصدار الهوية لا يمكن أن يكون تاريخاً مستقبلياً. |
| `ExpiryDate` | إلزامي، تاريخ لاحق بالكامل لتاريخ اليوم الحالي (`> Today`). | `IDENTITY_EXPIRED` | وثيقة الهوية منتهية الصلاحية، لا يمكن قبول هوية منتهية. |
| `BirthDate` | إلزامي، عمر السائق المحسوب يجب ألا يقل عن 18 عاماً وألا يتجاوز 75 عاماً. | `DRIVER_AGE_INELIGIBLE` | عمر السائق غير مؤهل (يجب أن يكون العمر بين 18 و 75 عاماً). |
| `Issue vs Birth` | يجب أن يكون تاريخ إصدار الهوية لاحقاً لتاريخ الميلاد بـ 10 سنوات على الأقل. | `IDENTITY_DATES_INCONSISTENT` | تعارض بين تاريخ إصدار الهوية وتاريخ الميلاد. |
| الصور الأربع | جميع الصور الأربع مطلوبة (`PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`). استثناء: `IdentityBack` اختياري إذا كان `DocumentType = Passport`. | `IDENTITY_DOCUMENTS_INCOMPLETE` | يلزم رفع جميع الصور المطلوبة للهوية لإتمام الطلب. |
| صيغ الملفات | صور فقط من نوع `image/jpeg` أو `image/png`، مع فحص Magic Bytes الحقيقي للملف. | `INVALID_IMAGE_FORMAT` | صيغة الملف غير مقبولة (الصيغ المدعومة فقط: JPG, PNG). |
| أحجام الملفات | الصورة الشخصية بحد أقصى 5 ميجابايت، وصور الهوية والسيلفي بحد أقصى 10 ميجابايت. | `FILE_SIZE_EXCEEDED` | حجم الصورة يتجاوز الحد الأقصى المسموح به. |

---

## 8. آلة حالات وثائق ومسودة الهوية (Identity Document State Machine)

تم توحيد الحالات المتفق عليها للوثائق ومسودة الهوية:

```mermaid
stateDiagram-v2
    [*] --> NotSubmitted: إنشاء حساب السائق وتهيئة المسودة
    NotSubmitted --> NotSubmitted: حفظ وتعديل بيانات المسودة ورفع الصور
    NotSubmitted --> Pending: إرسال حزمة التسجيل للتوثيق (Submit)
    
    state Pending {
        [*] --> InReviewQueue
        InReviewQueue --> UnderReview: حجز المشرف للقضية (Claim)
    }

    Pending --> Approved: المشرف يوافق على جميع وثائق وبيانات الهوية
    Pending --> Rejected: المشرف يرفض وثيقة أو أكثر (مع سبب اختياري)

    state Rejected {
        [*] --> ActionRequired
        ActionRequired --> ActionRequired: تعديل الوثائق المرفوضة فقط
    }

    Rejected --> Resubmitted: السائق ينقر على إعادة إرسال الوثائق المصححة
    Resubmitted --> Pending: إدراج اللقطة الجديدة في طابور المراجعة الإدارية

    state Approved {
        [*] --> OfficiallyPromoted: ترقية البيانات ذرياً إلى UserProfile
        OfficiallyPromoted --> Locked: تجميد المسودة كمرجع معتمد
    }
```

### توصيف ملكية وانتقال الحالات:
1. **`NotSubmitted` (ملك موديول `UserManagement`):** المسودة قيد التحرير لدى السائق؛ يقبل تعديل الحقول واستبدال المستندات.
2. **`Pending` (ملك مشترك بين `UserManagement` و `Administration`):** المسودة مجمدة برقم لقطة ثابت (`Snapshot`) وتنتظر قرار المشرف في الإدارة.
3. **`Rejected` (يصدر من `Administration` ويُعالج في `UserManagement`):** المسودة تفتح التعديل **فقط على الحقول والوثائق المرفوضة**، بينما تظل الوثائق المقبولة مقفلة ومحتفظاً بها.
4. **`Resubmitted` (ملك `UserManagement`):** السائق أتم تصحيح النواقص وأعاد إرسالها؛ يُولد النظام لقطة جديدة `Snapshot` ترفع الحالة إلى `Pending` لدورة تدقيق ثانية (`Cycle 2`).
5. **`Approved` (يصدر من `Administration`):** اعتماد كامل ينتج عنه إطلاق ترقية ذرية للبيانات المعتمدة إلى `UserProfile`.

---

## 9. سير عمل المراجعة والرفض الإداري (Review & Rejection Workflow)

```mermaid
sequenceDiagram
    autonumber
    actor Admin as مشرف الإدارة
    participant AdminMod as موديول Administration
    participant Outbox as Transactional Outbox
    participant UM as موديول UserManagement
    participant Comm as موديول Communication
    actor Driver as السائق

    Admin->>AdminMod: طلب طابور فحص هوية السائقين GET /queue
    AdminMod-->>Admin: عرض الطلبات المعلقة مرتبة حسب تاريخ الإرسال
    Admin->>AdminMod: حجز الطلب POST /{driverId}/claim
    AdminMod-->>Admin: قفل الطلب باسم المشرف وإرجاع ConcurrencyToken
    Admin->>AdminMod: قراءة لقطة الهوية GET /snapshot/{snapshotId}
    Admin->>AdminMod: عرض صور الوثائق GET /documents/{docId}/view
    
    alt قرار الرفض على وثيقة معينة
        Admin->>AdminMod: رفض صورة الوثيقة (مثال: رخصة/هوية غير واضحة) POST /decision {Status: Rejected, Reason: "Blurry", Comment: "الصورة غير واضحة"}
        Admin->>AdminMod: إنهاء المراجعة POST /complete-review
        AdminMod->>Outbox: حفظ قرار الرفض وحفظ حدث DriverIdentityRejectedEvent
        Outbox->>UM: إرسال الحدث إلى UserManagement
        UM->>UM: تحويل حالة مسودة الهوية إلى Rejected ووسم الوثيقة المرفوضة
        Outbox->>Comm: إرسال حدث الإشعار NotificationEvent
        Comm-->>Driver: إشعار عبر SMS و Push: "تم رفض وثيقة الهوية: الصورة غير واضحة"
    else قرار الموافقة الكاملة
        Admin->>AdminMod: موافقة على جميع الوثائق POST /decision {Status: Approved}
        Admin->>AdminMod: إنهاء المراجعة POST /complete-review
        AdminMod->>Outbox: حفظ قرار الموافقة وحفظ حدث DriverIdentityApprovedEvent
        Outbox->>UM: إرسال الحدث إلى UserManagement
        UM->>UM: ترقية بيانات الهوية ذرياً إلى Official Profile
    end
```

---

## 10. سير عمل إعادة الإرسال المستهدفة (Targeted Resubmission Workflow)

عندما يتلقى السائق قرار الرفض:
1. يستدعي التطبيق واجهة `GET /api/user-management/driver/identity/rejection-details`.
2. يعرض النظام تفاصيل الرفض بدقة:
   - الوثائق التي تم قبولها تظهر بعلامة خضراء (`Approved`) وتكون **غير قابلة للتعديل أو الحذف** لمنع العبث بها.
   - الوثيقة المرفوضة فقط تظهر بعلامة حمراء (`Rejected`) مع سبب الرفض وتعليق المراجع.
3. يقوم السائق بالتقاط أو رفع الصورة المصححة للوثيقة المرفوضة حصراً عبر `POST /api/user-management/driver/identity/documents/{documentType}`.
4. يربط السائق المعرف الجديد في المسودة عبر `PUT /api/user-management/driver/identity/draft`.
5. ينقر السائق على "إعادة الإرسال" عبر `POST /api/user-management/driver/identity/resubmit`.
6. **سلوك النظام:**
   - يولد لقطة جديدة `Snapshot 2` تحتوي على الوثائق القديمة المقبولة مع الوثيقة الجديدة المصححة برقم هاش SHA-256 جديد.
   - يفتح دورة مراجعة ثانية (`Cycle 2`) في `Administration`.
   - **يحافظ النظام 100% على اللقطة السابقة `Snapshot 1` والقرار الإداري السابق وتاريخ المراجعة في جدول `identity_document_reviews` دون أي حذف أو تعديل.**

---

## 11. عقود أحداث التكامل ونمط Transactional Outbox

لتحقيق الفصل التام ومنع الربط المباشر بين الموديولات، تُعرّف الأحداث في مكتبة `Hamoola.BuildingBlocks.Contracts.Events`:

```csharp
namespace Hamoola.BuildingBlocks.Contracts.Events.DriverIdentity;

// 1. حدث إرسال هوية السائق للتوثيق
public record DriverIdentitySubmittedIntegrationEvent(
    Guid EventId,
    Guid DriverProfileId,
    Guid UserId,
    Guid SnapshotId,
    int CycleNumber,
    string FullName,
    string DocumentType,
    string DocumentNumber,
    DateTime SubmittedAtUtc
) : IIntegrationEvent;

// 2. حدث اتخاذ القرار الإداري النهائي
public record DriverIdentityDecisionIntegrationEvent(
    Guid EventId,
    Guid DriverProfileId,
    Guid SnapshotId,
    int CycleNumber,
    int OverallDecision, // 3: Approved, 4: Rejected
    Guid ReviewerAdminId,
    string? OverallNotes,
    IReadOnlyList<DocumentDecisionVo> DocumentDecisions,
    DateTime ReviewedAtUtc
) : IIntegrationEvent;

public record DocumentDecisionVo(
    string DocumentType,
    Guid DocumentId,
    int Decision, // 3: Approved, 4: Rejected
    string? RejectionReason,
    string? ReviewerComment
);

// 3. حدث إشعار السائق بنتيجة المراجعة
public record DriverIdentityReviewedNotificationIntegrationEvent(
    Guid EventId,
    Guid UserId,
    string PhoneNumber,
    int Decision,
    string? GeneralComment,
    IReadOnlyList<string> RejectionReasonsSummary,
    DateTime OccurredAtUtc
) : IIntegrationEvent;

// 4. حدث إتمام ترقية الهوية الرسمية في UserManagement
public record DriverIdentityPromotedIntegrationEvent(
    Guid EventId,
    Guid DriverProfileId,
    Guid UserId,
    Guid SnapshotId,
    DateTime PromotedAtUtc
) : IIntegrationEvent;
```

---

## 12. التصميم الأمني وقيود الوصول قبل التفعيل (Security & Pre-Activation Access Control)

### أ. قاعدة الحظر الصارمة قبل التفعيل (Pre-Activation Restriction)
* **القاعدة:** موافقة المشرف على وثائق الهوية **لا تعني إطلاقاً تفعيل حساب السائق**؛ فالتفعيل يتطلب اكتمال فحص رخصة القيادة والمركبة بقرار تفعيل نهائي.
* السائق غير المفعل يُمنع منعاً باتاً من استدعاء أي من الواجهات التالية:
  - واجهات تصفح وقبول طلبات الشحن (`TransportRequests`).
  - واجهات إنشاء وتتبع الرحلات (`Trips`).
  - واجهات المحفظة والسحب المالي (`Finance`).
  - واجهات عروض النقل والاتفاقيات (`OffersAgreements`).

### ب. سياسة التخويل المخصصة (`DriverPreActivationPolicy`)
يتم بناء فحص تخويل وسيط (Authorization Filter / Middleware) في الباك إند:

```csharp
public class DriverPreActivationRequirement : IAuthorizationRequirement;

public class DriverPreActivationHandler : AuthorizationHandler<DriverPreActivationRequirement>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, DriverPreActivationRequirement requirement)
    {
        var isActivatedClaim = context.User.FindFirst("driver_account_activated")?.Value;
        if (string.Equals(isActivatedClaim, "true", StringComparison.OrdinalIgnoreCase))
        {
            context.Succeed(requirement);
        }
        return Task.CompletedTask;
    }
}
```

* **الواجهات المسموحة للسائق غير المفعل فقط:**
  - واجهات مسودة الهوية ورفع الوثائق والتصحيح (`/api/user-management/driver/identity/*`).
  - واجهات استعلام حالة التوثيق (`/api/user-management/driver/identity/status`).
  - واجهات الأمان وتغيير كلمة المرور في موديول `Identity`.

---

## 13. سيناريوهات ومعايير الاختبارات المؤتمتة (Backend Testing Scenarios)

### أ. اختبارات الوحدة (Unit Tests)
1. **التحقق من صحة الحقول (Validation Tests):**
   - التحقق من رفض الاسم إذا كان أقل من رباعي.
   - التحقق من رفض نوع وثيقة بخلاف `NationalId` و `Passport`.
   - التحقق من رفض تاريخ إصدار مستقبلي `IssueDate >= Today`.
   - التحقق من رفض تاريخ انتهاء سابق `ExpiryDate <= Today`.
   - التحقق من رفض عمر سائق أقل من 18 عاماً أو أكبر من 75 عاماً.
2. **التحقق من وثائق الهوية (Document Validation Tests):**
   - التحقق من رفض المسودة إذا كانت تفتقد أي من الصور الأربع المطلوبة للهوية الوطنية.
   - التحقق من قبول جواز السفر بدون صورة خلفية مع اشتراط الصور الثلاث الأخرى.
   - فحص رفض الملفات التي تتجاوز الحد الأقصى للحجم أو التي لا تطابق صيغ `JPEG/PNG`.

### ب. اختبارات التكامل (Integration Tests)
1. **سيناريو دورة الإرسال واللقطة المجمدة (Snapshot Immutability Test):**
   - إرسال المسودة والتأكد من توليد `DriverIdentitySnapshot` وتوليد هاش SHA-256 مطابق للبيانات.
   - التأكد من قفل المسودة ومنع أي تعديل عليها أثناء وجودها بحالة `Pending`.
2. **سيناريو التدقيق الإداري والموافقة (Admin Approval & Promotion Test):**
   - حجز الطلب من قبل المراجع الإداري والتحقق من قفل القضية برمز تزامن لمنع المراجعين الآخرين.
   - تسجيل الموافقة على جميع الوثائق والتحقق من إطلاق حدث `DriverIdentityDecisionIntegrationEvent`.
   - استلام الحدث في `UserManagement` والتحقق من ترقية البيانات إلى `UserProfile` بنجاح.
3. **سيناريو الرفض المستهدف وإعادة الإرسال (Targeted Resubmission Test):**
   - رفض صورة الوثيقة الخلفية فقط مع قبول باقي الوثائق.
   - التحقق من فتح قفل الوثيقة المرفوضة فقط في المسودة وتثبيت الوثائق المقبولة.
   - رفع صورة بديلة وإعادة الإرسال والتحقق من إنشاء الدورة الثانية `Cycle 2` واللقطة الثانية `Snapshot 2` مع بقاء بيانات الدورة الأولى كاملة دون تغيير.
4. **سيناريو حماية التزامن (Optimistic Concurrency Control Test):**
   - محاولة اتخاذ قرارين متزامنين من مراجعين اثنين على نفس اللقطة والتأكد من نجاح الأول وفشل الثاني بخطأ تزامن `409 Conflict`.

---

## 14. خطة التجزئة التنفيذية المحددة بالملفات والموديولات (Implementation Breakdown)

| # | الموديول المعني | الملفات المطلوب إنشاؤها أو تعديلها | المسؤولية البرمجية |
|---|---|---|---|
| **1** | `BuildingBlocks` | `Hamoola.BuildingBlocks/Contracts/Events/DriverIdentityEvents.cs`<br/>`Hamoola.BuildingBlocks/Enums/IdentityDocumentEnums.cs` | عقود أحداث التكامل المشتركة والـ Enums الخاصة بالحالات. |
| **2** | `UserManagement` (Domain) | `Modules/UserManagement/Domain/Entities/DriverIdentityDraft.cs`<br/>`Modules/UserManagement/Domain/Entities/DriverIdentitySnapshot.cs`<br/>`Modules/UserManagement/Domain/Entities/IdentityDocumentMetadata.cs` | نماذج الدومين الجديدة لعزل مسودات الهوية واللقطات. |
| **3** | `UserManagement` (Infra) | `Modules/UserManagement/Infrastructure/Persistence/UserManagementDbContext.cs`<br/>`Modules/UserManagement/Infrastructure/Persistence/Configurations/*Configuration.cs`<br/>`Modules/UserManagement/Infrastructure/Storage/LocalBlobFileStorageService.cs` | إنشاء سياق البيانات لـ PostgreSQL والتهيئة التخزينية. |
| **4** | `UserManagement` (App) | `Modules/UserManagement/Application/Features/DriverIdentity/DriverIdentityDraftService.cs`<br/>`Modules/UserManagement/Application/Features/DriverIdentity/DriverIdentityValidationService.cs`<br/>`Modules/UserManagement/Application/Features/DriverIdentity/DriverIdentityPromotionHandler.cs` | منطق الأعمال والتحقق المسبق والترقية الذرية. |
| **5** | `UserManagement` (APIs) | `Modules/UserManagement/APIs/Endpoints/DriverIdentityApiEndpoints.cs` | تسجيل الـ 10 واجهات الخاصة بالسائق لمسودة الهوية ورفع الوثائق. |
| **6** | `Administration` (Domain) | `Modules/Administration/Domain/Entities/DriverVerificationCase.cs`<br/>`Modules/Administration/Domain/Entities/IdentityDocumentReview.cs` | كيانات قضايا فحص السائقين وسجلات تدقيق الوثائق. |
| **7** | `Administration` (Infra) | `Modules/Administration/Infrastructure/Persistence/AdministrationDbContext.cs`<br/>`Modules/Administration/Infrastructure/Persistence/Configurations/*Configuration.cs` | سياق قاعدة البيانات وتكوين جداول الإدارة في PostgreSQL. |
| **8** | `Administration` (App & APIs)| `Modules/Administration/Application/Features/DriverReview/DriverIdentityReviewService.cs`<br/>`Modules/Administration/APIs/Controllers/DriverIdentityVerificationController.cs` | واجهات المشرفين للطابور، الحجز، عرض المستندات، وإصدار القرارات. |
| **9** | `Communication` (Consumer) | `Modules/Communication/Application/EventHandlers/DriverIdentityReviewedEventHandler.cs` | معالج الحدث لإرسال رسائل الرفض أو القبول للسائقين. |

---

## 15. التبعيات والقرارات المعمارية العالقة (Dependencies & Open Decisions)

### أ. التبعيات الفنية (Technical Dependencies):
1. **مزود التخزين الفيزيائي للمستندات (Shared Blob Storage Provider):**
   - هل نعتمد في بيئة التطوير الحالية خدمة تخزين محلية في نظام الملفات المشترك (`LocalFileSystemStorageService`) مع توفير واجهة تجريد `IBlobStorageService` تمهيداً للانتقال إلى (S3 / GCS / MinIO) في الإنتاج؟
   *(التوصية المعمارية: نعم، إنشاء تجريد `IBlobStorageService` مع تنفيذ محلي في مجلد آمن للمشروع).*
2. **آلية تسليم أحداث Outbox (Outbox Dispatcher):**
   - الاعتماد على `BackgroundService` دوري يفحص جدول `outbox_messages` كل ثانيتين لمعالجة الأحداث وتسليمها للموديول المستهدف.

---

> [!IMPORTANT]
> **التزام صارم بالقيود:**  
> - هذا المستند يمثل تحليلاً وتصميماً معمارياً كاملاً للواجهات الخلفية فقط (Backend API Architecture).
> - لم يتم تعديل أي سطر برمجي في المشروع، ولم يتم إنشاء أو تطبيق أي Migrations في قاعدة البيانات.
> - التوقف التام بانتظار مراجعتك وموافقتك الصريحة على هذا التصميم لاعتماد خطة التنفيذ خطوة بخطوة.

