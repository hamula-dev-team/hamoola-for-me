# التقرير المعماري الشامل وتصميم قاعدة البيانات: منظومة توثيق الهوية الموحدة لكافة أنواع الحسابات
## Hamoola Platform — UserManagement Unified Identity Verification Architecture & Database Design

**تاريخ التقرير:** 24 نوفمبر 2026  
**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**الموديول المستهدف:** `Hamoola.UserManagement`  
**قاعدة البيانات:** PostgreSQL (`hamoola_dev` على المنفذ `5434`، سكيما `user_management`)  
**الحالة:** تحليل وتصميم معماري معتمد رسمياً (Approved)  
**المراجع الحاكمة:**
- قرارات ADR المعتمدة: `AD-001` إلى `AD-026` (تحديداً: `AD-013`, `AD-014`, `AD-015`, `AD-017`, `AD-018`, `AD-019`, `AD-020`, `AD-022`, `AD-023`, `AD-024`, `AD-025`, `AD-026`).
- تقرير مواءمة الهوية المنجز: [`identity-clean-realignment-final-report.md`](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/identity/reports/identity-clean-realignment-final-report.md).
- الدليل المعماري الموحد: [`unified-profile-verification-lifecycle-and-review-history.md`](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/unified-profile-verification-lifecycle-and-review-history.md).
- سياسة عزل المسؤوليات: [`backend-flutter-responsibility-separation-policy.md`](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/backend-flutter-responsibility-separation-policy.md).

---

## 1. ملخص تنفيذي وسياق المهمة (Executive Summary)

يهدف هذا المستند إلى وضع **المعمارية الموحدة والتصميم الفيزيائي المتكامل لقاعدة البيانات** لموديول إدارة المستخدمين (`UserManagement`) في منصة حمولة، ليغطي دورة توثيق الهوية المشتركة لجميع أنواع الحسابات الخمسة المعتمدة في المنصة، بدءاً من إنشاء الحساب وتأكيد الهاتف في `Identity`، مروراً بإنشاء الملف الشخصي ومسودته التحريرية، ورفع المستندات الثبوتية وحفظها خارج قاعدة البيانات، وتوليد لقطات التوثيق المجمدة (`Snapshots`)، وإرسالها إلى موديول الإدارة والرقابة (`Administration`) للتدقيق الإداري، وانتهاءً باعتماد البيانات وترقيتها ذرياً للسجل الرسمي أو رفضها وإتاحة تعديل المسودة وإعادة التقديم.

### المبادئ المعمارية الجوهرية المعتمدة:
1. **الأساس المشترك لجميع الحسابات الخمسة:** توثيق الهوية يرتكز على دورة عمل موحدة ووعاء مستندات موحد لجميع الأنواع: (`Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`)، مع تأجيل الحقول والمسارات التشغيلية الخاصة بكل نوع حتى تحديد متطلباتها.
2. **الفصل الصارم بين المسودة والملف الرسمي (AD-013):** يحرر المستخدم بياناته في مسودة مستقلة (`user_profile_drafts`). لا يتأثر السجل الرسمي المعتمد `user_profiles` إطلاقاً، ولا تُخفض حالته المعتمدة أثناء تحرير أو مراجعة المسودة.
3. **سياسة تعديل الحساب المعتمد (Approved Profile Edit - Option A):** يستمر الحساب المعتمد في ممارسة عملياته التشغيلية والتجارية كاملة وفق بياناته السارية أثناء وجود مسودة تحديث قيد المراجعة، ولا تُرقّى البيانات الجديدة إلا بعد الموافقة الإدارية الصريحة.
4. **تخزين المستندات خارج قاعدة البيانات (AD-003, AD-017, AD-018, AD-019):** **حظر قاطع لتخزين أي بيانات ثنائية (Binary / `bytea`) في PostgreSQL**. تُحفظ الملفات على نظام تخزين فيزيائي/كائني محمي، وتخزن قاعدة البيانات حصراً البيانات الوصفية (Metadata)، والمسارات المشفرة، وتجزئة SHA-256 للتحقق من النزاهة.
5. **توليد لقطات التوثيق المجمدة (Immutable Snapshots):** عند ضغط المستخدم زر "إرسال للتوثيق"، يُولد النظام لقطة رقمية مجمدة وثابتة بالكامل (`verification_snapshots`) مدعومة بهاش SHA-256 وبيان تفصيلي للمستندات (Manifest). الإدارة تراجع **اللقطة المجمدة**، ولا تراجع المسودة الحية.
6. **فصل الرقابة عن ملكية البيانات (AD-014):** `UserManagement` يملك الملفات والمسودات والوثائق واللقطات. `Administration` يملك حصراً طوابير المراجعة، حجز الطلبات، وقرارات المشرفين، وسجل التدقيق. التكامل يتم عبر الأحداث الموزعة.
7. **عزل أصول المركبات بالكامل (AD-015):** أصول المركبات ووثائقها (استمارة، فحص، تأمين) تتبع موديول `TransportResources` حصراً ولا تُخزن في `UserManagement`.

---

## 2. جدول مطابقة وتقييم جداول `user_management` الحالية في `hamoola_dev` (Reconciliation Matrix)

أثبت الفحص الميداني لقاعدة البيانات المشتركة `hamoola_dev` (داخل حاوية `hamoola-dev-pg` على المنفذ `5434`) وجود **10 جداول** حالية بنمط PascalCase، تم تحليلها معمارياً كالتالي:

| # | اسم الجدول الحالي في `hamoola_dev` | القرار الهندسي المعماري | الاسم المستهدف في التصميم الجديد | مبررات القرار والتعديلات البنيوية المطلوبة |
|:---:|:---|:---:|:---|:---|
| **1** | `UserProfiles` | **تعديل بنيوي وإعادة بناء** | `user_profiles` | - التحول إلى `snake_case`.<br>- قصر الجدول على **البيانات الرسمية المعتمدة فقط**.<br>- إضافة أعمدة حالة التوثيق الرسمية: `verification_status`, `approved_at_utc`, `verified_version`.<br>- إزالة حقل `IdentityData` كـ JSONB عائم وتحويل بيانات الهوية الأساسية إلى أعمدة صريحة. |
| **2** | `IndividualProfiles` | **إبقاء مع تعديل التسمية** | `individual_profiles` | جدول التخصيص للعميل الفردي؛ يرتبط بـ `user_profile_id` بعلاقة (1:1). |
| **3** | `CommercialProfiles` | **إبقاء مع تعديل التسمية** | `commercial_profiles` | جدول التخصيص للمنشأة التجارية؛ يرتبط بـ `user_profile_id`. |
| **4** | `DriverProfiles` | **تعديل بنيوي جذري** | `driver_profiles` | **حذف عمود `VehicleData` نهائياً تنفيذاً للقرار AD-015**؛ بيانات المركبات تُدار في `TransportResources`. يبقى الجدول متخصصاً برخصة القيادة المهنية للسائق فقط. |
| **5** | `TransportOfficeProfiles` | **إبقاء مع تعديل التسمية** | `transport_office_profiles` | جدول التخصيص لمكتب النسق / الوسيط؛ يرتبط بـ `user_profile_id`. |
| **6** | *(غير موجود سابقاً)* | **إنشاء جديد كلياً** | `transport_company_profiles` | **جديد:** تطبيق القرار المعماري **AD-024** لإنشاء ملف شركة النقل ككيان متخصص مستقل. |
| **7** | `ProfileDocuments` | **إعادة بناء جذرية (Critical Overhaul)** | `profile_documents` | **إلغاء عمود `Content (bytea)` نهائياً لمخالفته القرارات AD-003 وAD-017**. استبداله بـ `storage_path`, `file_size_bytes`, `sha256_hash`, `mime_type`. إضافة تواريخ الصلاحية، وحالة المستند، وملاحظات الإدارة، وربطه بالمسودة واللقطة. |
| **8** | `ProfileVerificationCases` | **إلغاء واستبدال بجدولين علائقيين** | `verification_requests` و `verification_snapshots` | التصميم الحالي يجمع الطلب واللقطة والأحداث في جدول واحد وحقل `Events` كـ JSONB غير منظم. يتم فصله إلى جدول طلبات المراجعة `verification_requests` وجدول اللقطات المجمدة غير القابلة للتعديل `verification_snapshots`. |
| **9** | *(غير موجود سابقاً)* | **إنشاء جديد كلياً** | `user_profile_drafts` | **جديد:** تطبيق القرار المعماري **AD-013** لإتاحة مسودة تحريرية نشطة واحدة لكل مستخدم مع عداد تضارب تزامني `edit_version` (Concurrency Token). |
| **10** | `RegistrationProcesses` | **إبقاء مع تعديل التسمية** | `registration_processes` | جدول استمرارية التسجيل والتعافي المتقدم (AD-022)؛ سليم هندسياً ويتحول إلى `snake_case`. |
| **11** | `RegistrationOperations` | **إبقاء مع تعديل التسمية** | `registration_operations` | جدول عمليات الـ OTP والـ Idempotency الخاصة بالتسجيل الأولي؛ سليم ويتحول إلى `snake_case`. |
| **12** | `__EFMigrationsHistory` | **إعادة تهيئة مستقلة** | `__EFMigrationsHistory` | جدول ترحيلات سكيما `user_management`؛ معزول تماماً ومستقل عن سكيما `identity`. |

---

## 3. أنواع الحسابات الخمسة وأساس التوثيق المشترك (Account Types & Shared Baseline)

بموجب القرار المعماري **AD-024** وتوجيهات المشروع، تنقسم حسابات منصة حمولة إلى خمسة أنواع رئيسية:

```mermaid
classDiagram
    class UserProfile {
        +UUID Id
        +UUID IdentityUserId
        +string FullName
        +AccountType AccountType
        +VerificationStatus VerificationStatus
        +DateTime CreatedAtUtc
    }

    class IndividualProfile {
        +UUID UserProfileId
        +string NationalIdNumber
    }

    class CommercialProfile {
        +UUID UserProfileId
        +string CommercialRegistrationNumber
        +string TaxNumber
        +string CompanyName
    }

    class DriverProfile {
        +UUID UserProfileId
        +string DrivingLicenseNumber
        +DateOnly LicenseExpiryDate
    }

    class TransportOfficeProfile {
        +UUID UserProfileId
        +string CommercialRegistrationNumber
        +string BrokerLicenseNumber
    }

    class TransportCompanyProfile {
        +UUID UserProfileId
        +string CommercialRegistrationNumber
        +string FleetOperatorLicenseNumber
        +string TaxNumber
    }

    UserProfile <|-- IndividualProfile : 1 to 1
    UserProfile <|-- CommercialProfile : 1 to 1
    UserProfile <|-- DriverProfile : 1 to 1
    UserProfile <|-- TransportOfficeProfile : 1 to 1
    UserProfile <|-- TransportCompanyProfile : 1 to 1
```

### أ) مصفوفة حقول الهوية والوثائق المشتركة (Shared Verification Matrix):
تتشارك جميع الحسابات قاعدة موحدة من متطلبات التوثيق الأساسية، بينما تطلب المنظومة وثائق إضافية بحسب نوع الحساب:

| نوع الحساب (`AccountType`) | بيانات الهوية الإلزامية المشتركة | المستندات الثبوتية المشتركة والإلزامية | المستندات التخصصية الإضافية |
|:---|:---|:---|:---|
| **1. Individual (فردي)** | الاسم الثلاثي/الرباعي، نوع الوثيقة (هوية وطنية/جواز)، رقم الوثيقة، تاريخ الانتهاء، تاريخ الميلاد. | - صورة شخصية واضحة (`PersonalPhoto`).<br>- الوجه الأمامي للهوية (`IdentityFront`).<br>- الوجه الخلفي للهوية (`IdentityBack`). | لا يوجد وثائق إضافية. |
| **2. Commercial (تجاري)** | الاسم التجاري، رقم السجل التجاري، الرقم الضريبي، اسم المفوض، رقم هوية المفوض. | - الوجه الأمامي لهوية المفوض.<br>- الوجه الخلفي لهوية المفوض.<br>- صورة السجل التجاري ساري المفعول (`CommercialRegistration`). | - البطاقة الضريبية (`TaxCard`).<br>- تفويض رسمي/وكالة شرعية (`PowerOfAttorney`). |
| **3. Driver (سائق مهني)** | الاسم الكامل، رقم الهوية/الإقامة، رقم رخصة القيادة، تاريخ انتهاء الرخصة، تاريخ الميلاد. | - صورة شخصية نظامية (`PersonalPhoto`).<br>- الوجه الأمامي للهوية.<br>- الوجه الخلفي للهوية.<br>- سيلفي مع الهوية (`IdentitySelfie`). | - الوجه الأمامي لرخصة القيادة (`DriverLicenseFront`).<br>- الوجه الخلفي لرخصة القيادة (`DriverLicenseBack`). |
| **4. TransportOffice (مكتب نقل)** | اسم المكتب، رقم السجل التجاري، رقم ترخيص الهيئة العامة للنقل (وسيط)، اسم المدير المسئول. | - صورة هوية المدير المسؤول.<br>- السجل التجاري للمكتب. | - ترخيص وسيط نقل بضائع معتمد سارٍ (`BrokerLicense`). |
| **5. TransportCompany (شركة نقل)** | الاسم القانوني للشركة، رقم السجل التجاري، الرقم الضريبي، رقم ترخيص مشغل أسطول، اسم المفوض. | - صورة هوية المفوض.<br>- السجل التجاري للشركة.<br>- البطاقة الضريبية. | - ترخيص مزاولة نشاط نقل بضائع (مشغل أسطول) (`FleetOperatorLicense`).<br>- تفويض إدارة الحساب. |

> [!NOTE]
> **قاعدة ضبط النطاق:** أصول المركبات وشاحنات النقل ورخص السير والفحص الدوري لا تُطلب ولا تُسجل هنا إطلاقاً؛ بل يتم توثيقها كأصول مستقلة في موديول `TransportResources` (تنفيذاً للقرارين AD-015 و AD-024).

---

## 4. المخطط العلائقي الشامل لسكيما `user_management` (Physical ERD)

```mermaid
erDiagram
    user_profiles ||--o| user_profile_drafts : "has 1 active editable draft"
    user_profiles ||--o| individual_profiles : "specialized (1:1)"
    user_profiles ||--o| commercial_profiles : "specialized (1:1)"
    user_profiles ||--o| driver_profiles : "specialized (1:1)"
    user_profiles ||--o| transport_office_profiles : "specialized (1:1)"
    user_profiles ||--o| transport_company_profiles : "specialized (1:1)"
    
    user_profiles ||--o{ profile_documents : "owns uploaded documents"
    user_profiles ||--o{ verification_requests : "submits verification requests"
    user_profiles ||--o{ verification_snapshots : "generates immutable snapshots"
    
    verification_requests ||--|| verification_snapshots : "bound to snapshot (1:1)"
    verification_snapshots ||--o{ verification_snapshot_documents : "contains document manifests"

    user_profiles {
        uuid id PK
        uuid user_id UK "FK to identity.AspNetUsers(Id)"
        varchar full_name
        varchar account_type
        varchar verification_status "Unverified, PendingApproval, Approved, Suspended"
        integer verified_version
        timestamptz approved_at_utc
        timestamptz created_at_utc
        timestamptz updated_at_utc
    }

    user_profile_drafts {
        uuid id PK
        uuid user_profile_id UK "FK to user_profiles(id) Cascade"
        varchar full_name
        varchar draft_status "Editing, SubmittedLocked, ActionRequired"
        jsonb common_identity_payload
        jsonb specialized_payload
        integer edit_version "Concurrency Token"
        timestamptz created_at_utc
        timestamptz updated_at_utc
    }

    profile_documents {
        uuid id PK
        uuid user_profile_id FK "FK to user_profiles(id) Cascade"
        varchar document_type
        varchar file_name
        varchar mime_type
        bigint file_size_bytes
        varchar storage_path "Relative external encrypted path"
        varchar sha256_hash
        varchar document_number
        date issue_date
        date expiry_date
        varchar document_status "Staged, Committed, AttachedToDraft, Approved, Rejected, Superseded"
        varchar rejection_reason
        timestamptz created_at_utc
        timestamptz updated_at_utc
    }

    verification_requests {
        uuid id PK
        uuid user_profile_id FK "FK to user_profiles(id) Cascade"
        uuid snapshot_id UK "FK to verification_snapshots(id)"
        integer submission_number
        varchar request_status "PendingReview, Claimed, Approved, Rejected"
        uuid reviewer_admin_id "Nullable - assigned reviewer"
        timestamptz submitted_at_utc
        timestamptz claimed_at_utc
        timestamptz decided_at_utc
        text rejection_reason_summary
        timestamptz created_at_utc
        timestamptz updated_at_utc
    }

    verification_snapshots {
        uuid id PK
        uuid user_profile_id FK "FK to user_profiles(id) Cascade"
        integer submission_number
        varchar account_type
        jsonb snapshot_data_payload "Frozen Draft Fields"
        varchar snapshot_sha256 "SHA-256 Checksum"
        timestamptz captured_at_utc
    }

    verification_snapshot_documents {
        uuid id PK
        uuid snapshot_id FK "FK to verification_snapshots(id) Cascade"
        uuid document_id FK "FK to profile_documents(id)"
        varchar document_type
        varchar storage_path
        varchar sha256_hash
        date expiry_date
        timestamptz captured_at_utc
    }

    individual_profiles {
        uuid user_profile_id PK "FK to user_profiles(id) Cascade"
        varchar national_id_number
        date birth_date
        varchar nationality
        timestamptz updated_at_utc
    }

    commercial_profiles {
        uuid user_profile_id PK "FK to user_profiles(id) Cascade"
        varchar commercial_registration_number
        varchar tax_number
        varchar company_legal_name
        varchar authorized_representative_name
        varchar representative_national_id
        timestamptz updated_at_utc
    }

    driver_profiles {
        uuid user_profile_id PK "FK to user_profiles(id) Cascade"
        varchar driver_license_number
        date license_expiry_date
        varchar license_type
        timestamptz updated_at_utc
    }

    transport_office_profiles {
        uuid user_profile_id PK "FK to user_profiles(id) Cascade"
        varchar commercial_registration_number
        varchar broker_license_number
        date broker_license_expiry_date
        varchar office_manager_name
        timestamptz updated_at_utc
    }

    transport_company_profiles {
        uuid user_profile_id PK "FK to user_profiles(id) Cascade"
        varchar commercial_registration_number
        varchar tax_number
        varchar fleet_operator_license_number
        date fleet_operator_license_expiry_date
        varchar authorized_manager_name
        timestamptz updated_at_utc
    }
```

---

## 5. المواصفة التفصيلية لجداول المخطط الفيزيائي (Detailed Schema Specifications)

تلتزم جميع الجداول بمعيار `snake_case`، وتُنشأ جميع المفاتيح الأساسية كمعرفات فريدة عالمية `UUID`، وتُضبط الفهارس والقيود العلائقية بدقة لمنع التضارب وضمان أعلى أداء للاستعلامات:

### 1. جدول الملف الشخصي الرسمي (`user_management.user_profiles`)
يحفظ البيانات الرسمية المعتمدة فقط؛ ولا تتغير هذه البيانات أثناء تحرير المستخدم لمسودته:
- `id` (UUID, Primary Key, Default: `gen_random_uuid()`).
- `user_id` (UUID, Unique, Not Null) — مرجع أجنبي إلى `identity.AspNetUsers(Id)`.
- `full_name` (VARCHAR(200), Not Null) — الاسم الرسمي المعتمد.
- `account_type` (VARCHAR(50), Not Null) — نوع الحساب (`Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`).
- `verification_status` (VARCHAR(30), Not Null, Default: `'Unverified'`) — الحالات: (`Unverified`, `PendingApproval`, `Approved`, `Suspended`).
- `verified_version` (INT, Not Null, Default: `0`) — رقم إصدار الاعتماد (يزداد مع كل ترقية جديدة).
- `approved_at_utc` (TIMESTAMPTZ, Nullable) — تاريخ ووقت أول اعتماد رسمي.
- `created_at_utc` (TIMESTAMPTZ, Not Null, Default: `NOW()`).
- `updated_at_utc` (TIMESTAMPTZ, Not Null, Default: `NOW()`).
- **الفهارس:**
  - `uq_user_profiles_user_id` (Unique Index على `user_id`).
  - `ix_user_profiles_verification_status` (B-Tree Index على `verification_status`).
  - `ix_user_profiles_account_type` (B-Tree Index على `account_type`).

### 2. جدول مسودة الملف الشخصي التحريرية (`user_management.user_profile_drafts`)
الوعاء التحريري الحصري للمستخدم للتعديل ورفع الوثائق بحرية (تطبيقاً لـ AD-013):
- `id` (UUID, Primary Key, Default: `gen_random_uuid()`).
- `user_profile_id` (UUID, Unique, Not Null) — مرجع إلى `user_profiles(id)` مع `ON DELETE CASCADE`.
- `full_name` (VARCHAR(200), Not Null) — الاسم تحت التحرير.
- `draft_status` (VARCHAR(30), Not Null, Default: `'Editing'`) — الحالات: (`Editing`, `SubmittedLocked`, `ActionRequired`).
- `common_identity_payload` (JSONB, Not Null, Default: `'{}'::jsonb`) — بيانات الهوية المشتركة (رقم الوثيقة، نوعها، التواريخ، الجنسية).
- `specialized_payload` (JSONB, Not Null, Default: `'{}'::jsonb`) — البيانات المتخصصة لنوع الحساب (السجل التجاري، التراخيص، إلخ).
- `edit_version` (INT, Not Null, Default: `1`) — رمز التزامن المتفائل لمنع الكتابة المتزامنة المتضاربة (`HTTP 409`).
- `created_at_utc` (TIMESTAMPTZ, Not Null, Default: `NOW()`).
- `updated_at_utc` (TIMESTAMPTZ, Not Null, Default: `NOW()`).
- **الفهارس والقيود:**
  - `uq_user_profile_drafts_profile_id` (Unique Index على `user_profile_id` لضمان مسودة واحدة نشطة فقط لكل ملف).
  - `ix_user_profile_drafts_status` (B-Tree Index على `draft_status`).

### 3. جدول البيانات الوصفية للمستندات الثبوتية (`user_management.profile_documents`)
يدير الوثائق والمستندات خارج قاعدة البيانات (تطبيقاً لـ AD-003 و AD-017 و AD-018):
- `id` (UUID, Primary Key, Default: `gen_random_uuid()`).
- `user_profile_id` (UUID, Not Null) — مرجع إلى `user_profiles(id)` مع `ON DELETE CASCADE`.
- `document_type` (VARCHAR(50), Not Null) — نوع الوثيقة: (`NationalIdFront`, `NationalIdBack`, `PersonalPhoto`, `IdentitySelfie`, `CommercialRegistration`, `TaxCard`, `DriverLicenseFront`, `DriverLicenseBack`, `BrokerLicense`, `FleetOperatorLicense`, `PowerOfAttorney`).
- `file_name` (VARCHAR(255), Not Null) — اسم الملف الأصلي المرفوع من قبل العميل.
- `mime_type` (VARCHAR(100), Not Null) — نوع المحتوى مثل: `image/jpeg`, `image/png`, `application/pdf`.
- `file_size_bytes` (BIGINT, Not Null) — حجم الملف بالبايت.
- `storage_path` (VARCHAR(500), Not Null) — المسار النسبي الآمن على وسيط التخزين الفيزيائي (مجلد خاص محمي).
- `sha256_hash` (VARCHAR(64), Not Null) — البصمة الرقمية للتحقق من سلامة الملف ومطابقته.
- `document_number` (VARCHAR(100), Nullable) — الرقم المدون على الوثيقة (مثل رقم الهوية أو رقم السجل).
- `issue_date` (DATE, Nullable) — تاريخ الإصدار.
- `expiry_date` (DATE, Nullable) — تاريخ الانتهاء.
- `document_status` (VARCHAR(30), Not Null, Default: `'Committed'`) — الحالات: (`Staged`, `Committed`, `AttachedToDraft`, `Approved`, `Rejected`, `Superseded`).
- `rejection_reason` (TEXT, Nullable) — سبب رفض الوثيقة من قبل المشرف الإداري.
- `created_at_utc` (TIMESTAMPTZ, Not Null, Default: `NOW()`).
- `updated_at_utc` (TIMESTAMPTZ, Not Null, Default: `NOW()`).
- **الفهارس والقيود:**
  - `ix_profile_documents_profile_type` (Index مركب على `user_profile_id`, `document_type`).
  - `ix_profile_documents_status` (Index على `document_status`).
  - `ix_profile_documents_sha256` (Index للتحقق من عدم تكرار الملفات والاحتيال).

### 4. جدول طلبات التوثيق الإدارية (`user_management.verification_requests`)
يسجل كل محاولة تقديم للمراجعة الإدارية وسجل قراراتها التاريخية:
- `id` (UUID, Primary Key, Default: `gen_random_uuid()`).
- `user_profile_id` (UUID, Not Null) — مرجع إلى `user_profiles(id)` مع `ON DELETE CASCADE`.
- `snapshot_id` (UUID, Unique, Not Null) — مرجع إلى اللقطة المجمدة `verification_snapshots(id)`.
- `submission_number` (INT, Not Null) — رقم المحاولة (1، 2، 3...).
- `request_status` (VARCHAR(30), Not Null, Default: `'PendingReview'`) — الحالات: (`PendingReview`, `Claimed`, `Approved`, `Rejected`).
- `reviewer_admin_id` (UUID, Nullable) — معرف المشرف الإداري الذي حجز وفحص الطلب.
- `submitted_at_utc` (TIMESTAMPTZ, Not Null, Default: `NOW()`).
- `claimed_at_utc` (TIMESTAMPTZ, Nullable) — تاريخ ووقت حجز الطلب من قبل المشرف.
- `decided_at_utc` (TIMESTAMPTZ, Nullable) — تاريخ صدور قرار الاعتماد أو الرفض.
- `rejection_reason_summary` (TEXT, Nullable) — ملخص سبب الرفض الموجه للعميل.
- `created_at_utc` (TIMESTAMPTZ, Not Null, Default: `NOW()`).
- `updated_at_utc` (TIMESTAMPTZ, Not Null, Default: `NOW()`).
- **الفهارس والقيود:**
  - `uq_verification_requests_snapshot_id` (Unique Index على `snapshot_id`).
  - `ix_verification_requests_profile_submission` (Index مركب على `user_profile_id`, `submission_number`).
  - `ix_verification_requests_status_submitted` (Index لفرز طابور الانتظار الإداري: `request_status, submitted_at_utc`).

### 5. جدول لقطات التوثيق المجمدة (`user_management.verification_snapshots`)
يحفظ اللقطة الرقمية الكاملة غير القابلة للتعديل عند كل تقديم:
- `id` (UUID, Primary Key, Default: `gen_random_uuid()`).
- `user_profile_id` (UUID, Not Null) — مرجع إلى `user_profiles(id)` مع `ON DELETE CASCADE`.
- `submission_number` (INT, Not Null) — رقم دورة التقديم.
- `account_type` (VARCHAR(50), Not Null) — نوع الحساب وقت التقديم.
- `snapshot_data_payload` (JSONB, Not Null) — كامل بيانات المسودة النصية مجمدة وقت التقديم.
- `snapshot_sha256` (VARCHAR(64), Not Null) — بصمة SHA-256 للبيانات لضمان عدم التلاعب.
- `captured_at_utc` (TIMESTAMPTZ, Not Null, Default: `NOW()`).
- **الفهارس:**
  - `ix_verification_snapshots_profile_captured` (Index على `user_profile_id, captured_at_utc`).

### 6. جدول بيان مستندات اللقطة (`user_management.verification_snapshot_documents`)
يربط اللقطة المجمدة بالمستندات المرفقة بها بدقة وقت التقديم:
- `id` (UUID, Primary Key, Default: `gen_random_uuid()`).
- `snapshot_id` (UUID, Not Null) — مرجع إلى `verification_snapshots(id)` مع `ON DELETE CASCADE`.
- `document_id` (UUID, Not Null) — مرجع إلى `profile_documents(id)`.
- `document_type` (VARCHAR(50), Not Null).
- `storage_path` (VARCHAR(500), Not Null).
- `sha256_hash` (VARCHAR(64), Not Null).
- `expiry_date` (DATE, Nullable).
- `captured_at_utc` (TIMESTAMPTZ, Not Null, Default: `NOW()`).
- **الفهارس:**
  - `ix_snapshot_docs_snapshot_id` (Index على `snapshot_id`).
  - `ix_snapshot_docs_document_id` (Index على `document_id`).

### 7. جداول التخصيص الرسمية للأنواع الخمسة (Specialized 1:1 Profiles)
تحفظ فقط البيانات الرسمية المعتمدة لكل نوع:
- `individual_profiles`: (`user_profile_id` PK, `national_id_number`, `birth_date`, `nationality`, `updated_at_utc`).
- `commercial_profiles`: (`user_profile_id` PK, `commercial_registration_number`, `tax_number`, `company_legal_name`, `authorized_representative_name`, `representative_national_id`, `updated_at_utc`).
- `driver_profiles`: (`user_profile_id` PK, `driver_license_number`, `license_expiry_date`, `license_type`, `updated_at_utc`).
- `transport_office_profiles`: (`user_profile_id` PK, `commercial_registration_number`, `broker_license_number`, `broker_license_expiry_date`, `office_manager_name`, `updated_at_utc`).
- `transport_company_profiles`: (`user_profile_id` PK, `commercial_registration_number`, `tax_number`, `fleet_operator_license_number`, `fleet_operator_license_expiry_date`, `authorized_manager_name`, `updated_at_utc`).

---

## 6. معمارية إدارة وتخزين المستندات (Document Storage Architecture)

تنفيذاً للقرارات المعمارية المعتمدة **AD-003** و **AD-017** و **AD-018** و **AD-019**:

```
┌────────────────────────────────────────────────────────────────────────┐
│              Physical Private Storage (Outside Backend Repo)           │
│         Path: C:\Users\shiha\Desktop\HamoolaStorage\identity-docs      │
├────────────────────────────────────────────────────────────────────────┤
│  /temp/                                                                │
│    └── {staging_guid}.tmp           <-- المرحلة 1: استقبال مؤقت         │
│                                                                        │
│  /{account_type}/{yyyy}/{MM}/                                          │
│    ├── {document_guid_1}.jpg        <-- المرحلة 3: حفظ فيزيائي نهائي    │
│    ├── {document_guid_2}.pdf        <-- أسماء عشوائية بلا بيانات شخصية  │
│    └── {document_guid_3}.png        <-- وصول خاص محمي عبر API فقط      │
└────────────────────────────────────────────────────────────────────────┘
```

### أ) ضوابط الأمان والتخزين الفيزيائي:
1. **المسار المعتمد في التطوير:** `C:\Users\shiha\Desktop\HamoolaStorage\identity-documents`.
2. **عزل التخزين:** التخزين خارج مجلد مستودع الكود تماماً، وقابل للتوجيه عبر `appsettings.json: Storage:RootPath`.
3. **منع الروابط العامة (No Direct Public Access):** الملفات خاصة (`Private`). يُمنع كشف المسارات الفيزيائية أو تمكين التصفح المباشر.
4. **تسمية عشوائية مشفرة:** تسمية المجلدات والملفات بـ GUID عشوائي؛ يُحظر قاطعاً استخدام رقم الهوية أو اسم المستخدم في التسمية.
5. **الوصول المحمي حصراً (Protected Streaming Endpoint):**
   - يتم جلب المستندات عبر الواجهة: `GET /api/user-management/documents/{id}/stream`.
   - الواجهة تتحقق من: هل الطالب هو صاحب المستند؟ أو هل الطالب مشرف إداري معتمد يملك صلاحية فحص الطلبات (`VerificationReviewer`)؟ إذا لم تتوفر الصلاحية، يُرفض الطلب فوراً بـ `403 Forbidden`.

### ب) آلية الاستقبال والتخزين المرحلي (Staged Ingestion - AD-018 & AD-020):
1. **الاستقبال الموحد:** يتم استقبال البيانات والملفات في طلب واحد `multipart/form-data`.
2. **المرحلة 1 (FilesStaged):** حفظ الملف في مجلد فرعي مؤقت `/temp/{guid}.tmp` والتحقق من نوع MIME ومطابقة الامتدادات والحد الأقصى للحجم (10MB للصور، 15MB للـ PDF) وحساب هاش SHA-256.
3. **المرحلة 2 (DatabaseCommitted):** فتح معاملة ذرية في PostgreSQL وحفظ البيانات الوصفية للمستند في جدول `profile_documents` وربطه بالمسودة.
4. **المرحلة 3 (FilesPromoted):** نقل الملف فيزيائياً من مجلد `/temp/` إلى المجلد النهائي المنظم `/{account_type}/{yyyy}/{MM}/{guid}.ext`.
5. **المعاملات التعويضية وخدمة التنظيف (Compensating Transactions):** في حال حدوث عطل غير مسترد، تلغي المعاملة التعويضية بيانات المستند وتحذف الملف المؤقت دون المساس بأي مستندات معتمدة سابقة.

---

## 7. آلات الحالات ودورة العمل الكاملة (State Machines & Lifecycle)

تدار منظومة التوثيق عبر ثلاث آلات حالات متكاملة ومستقلة:

```mermaid
stateDiagram-v2
    direction LR

    state "الملف الرسمي user_profiles" as ProfileStatus {
        [*] --> Unverified : تسجيل جديد
        Unverified --> Approved : اعتماد أول طلب
        Approved --> Suspended : قرار تجميد إداري
        Suspended --> Approved : رفع التجميد
    }

    state "المسودة user_profile_drafts" as DraftStatus {
        [*] --> Editing : تهيئة المسودة
        Editing --> SubmittedLocked : إرسال للتوثيق
        SubmittedLocked --> Editing : اعتماد الإدارة (تحديث للرسمي)
        SubmittedLocked --> ActionRequired : رفض الإدارة مع الملاحظات
        ActionRequired --> SubmittedLocked : تصحيح وإعادة تقديم
    }

    state "طلب التوثيق verification_requests" as RequestStatus {
        [*] --> PendingReview : إنشاء اللقطة والطلب
        PendingReview --> Claimed : حجز بواسطة مشرف
        Claimed --> Approved : موافقة واعتماد
        Claimed --> Rejected : رفض وتسجيل الأسباب
    }
```

### تفصيل دورة العمل خطوة بخطوة:

1. **الخطوة 1: التسجيل وتأكيد الهاتف (`Identity`):**
   - العميل يؤكد هاتفه بالـ OTP في موديول `Identity`.
   - يُنشأ حساب `ApplicationUser` في `identity.AspNetUsers` ويحصل النظام على `IdentityUserId`.
2. **الخطوة 2: إنشاء الملف الشخصي والمسودة ذرياً (`UserManagement`):**
   - تنفيذاً لـ **AD-023**، يُنشأ سجل `user_profiles` الرسمي بحالة `Unverified`، وسجل التخصيص المناسب (`individual_profiles`, إلخ)، ومسودة تحريرية أولى `user_profile_drafts` بحالة `Editing` داخل معاملة ذرية واحدة.
3. **الخطوة 3: تسجيل الدخول وتصفح التطبيق:**
   - يستطيع المستخدم تسجيل الدخول وتصفح التطبيق بحرية كـ `Unverified` مع تقييد العمليات المالية والتشغيلية المتقدمة التي تشترط الاعتماد.
4. **الخطوة 4: تعبئة البيانات ورفع المستندات:**
   - يملأ المستخدم حقول الهوية ويرفع المستندات المطلوبة لنوع حسابه.
   - تُحفظ الوثائق على التخزين الفيزيائي وتسجل بياناتها في `profile_documents` بالحالة `AttachedToDraft`.
5. **الخطوة 5: حفظ المسودة المتكرر:**
   - يستطيع المستخدم الخروج والعودة واستئناف الحفظ (`Save Draft`) مراراً وتكراراً دون أن يطّلع عليها أي مراجع إداري، ودون أدنى أثر على سجله الرسمي.
6. **الخطوة 6: إرسال طلب التوثيق (`Submit For Verification`):**
   - يفحص النظام اكتمال الحقول الإلزامية والوثائق المطلوبة بحسب مصفوفة نوع الحساب.
   - عند الاكتمال، تُنفذ الخطوات التالية ذرياً:
     أ) تحويل حالة المسودة إلى `SubmittedLocked` (تُقفل الواجهة لمنع التعديل أثناء المراجعة).
     ب) إنشاء لقطة ثابتة ومجمدة `verification_snapshots` تحتوي كافة البيانات ومستنداتها وهاش SHA-256.
     ج) إنشاء سجل طلب توثيق `verification_requests` برقم تقديم متسلسل (`submission_number`) وحالة `PendingReview`.
     د) إطلاق حدث تكاملي: `ProfileVerificationSubmittedIntegrationEvent`.
7. **الخطوة 7: المراجعة الإدارية (`Administration`):**
   - يستقبل موديول `Administration` الحدث التكاملي ويُدرج الطلب في طابور المراجعة الإداري.
   - يحجز المشرف الطلب (`Claim`).
   - يفحص المشرف البيانات النصية ويدقق الوثائق وثيقة بوثيقة عبر الواجهة المحمية.
8. **الخطوة 8 (المسار أ): الموافقة والاعتماد (`Approval`):**
   - يصدر المشرف قرار الاعتماد في `Administration`.
   - يُطلق حدث تكاملي: `ProfileVerificationApprovedIntegrationEvent`.
   - يستقبل `UserManagement` الحدث وينفذ **الترقية الذرية (Atomic Promotion)**:
     - نقل البيانات المعتمدة من اللقطة المجمدة إلى `user_profiles` والسجل التخصصي المقابل.
     - ترقية حالة الملف الرسمي إلى `Approved` وزيادة إصدار الاعتماد `verified_version++`.
     - فتح المسودة مجدداً بحالة `Editing` ومطابقة بياناتها بالرسمي الجديد.
     - ترقية حالة الوثائق المرتبطة إلى `Approved`.
   - يستقبل `Communication` الحدث ويرسل رسالة تهنئة للعميل باعتماد حسابه.
9. **الخطوة 9 (المسار ب): الرفض الإداري (`Rejection`):**
   - يرفض المشرف الطلب مع تدوين سبب الرفض الإجمالي وملاحظات تفصيلية على كل وثيقة مرفوضة.
   - يُطلق حدث تكاملي: `ProfileVerificationRejectedIntegrationEvent`.
   - يستقبل `UserManagement` الحدث:
     - **الحفاظ التام على السجل الرسمي:** إذا كان الحساب معتمداً مسبقاً، **يبقى اعتماده الرسمي Approved سارياً في السوق بلا انقطاع**.
     - تحويل حالة المسودة إلى `ActionRequired`.
     - تدوين سبب الرفض وملاحظات كل مستند في المسودة والوثائق لإبرازها للمستخدم في التطبيق.
   - يستقبل `Communication` الحدث ويرسل إشعاراً فورياً للمستخدم لتوضيح أسباب الرفض.
10. **الخطوة 10: تصحيح المسودة وإعادة التقديم (`Re-submission`):**
    - يفتح العميل التطبيق فيرى تنبيهاً يوضح الحقول أو المستندات المرفوضة وسبب رفضها.
    - يستبدل العميل الوثيقة المرفوضة فقط (تُحفظ كوحدة جديدة في `profile_documents` وتصبح الوثيقة القديمة `Superseded`).
    - يضغط العميل "إعادة إرسال للتوثيق".
    - تُنشأ **لقطة مجمدة جديدة برقم تقديم جديد (`submission_number = 2`)** وترسل للإدارة، محتفظين باللقطة الأولى كاملة في التاريخ.
11. **الخطوة 11: تحديث البيانات بعد الاعتماد (Post-Approval Updates):**
    - المستخدم المعتمد مسبقاً يستطيع فتح مسودته وتعديل بياناته أو وثائقه (مثل تجديد السجل التجاري).
    - يتم فحص التحديث في دورة مراجعة جديدة.
    - أثناء الفحص، تستمر تعاملات المستخدم الرسمية ورحلاته بالملف الساري، وفور موافقة الإدارة على التحديث، تُرقّى التعديلات ذرياً ويصبح الإصدار `verified_version = 2`.

---

## 8. حدود المسؤوليات والتكامل بين الموديولات (Module Boundaries & Decoupled Architecture)

التزاماً بالقواعد المعمارية للمنصة، لا يوجد استدعاء مباشر لقواعد البيانات أو مشاركة جداول بين الموديولات، بل يتم التخاطب حصراً عبر العقود وأحداث التكامل:

```
┌──────────────────┐               ┌───────────────────────┐
│     Identity     │               │    UserManagement     │
├──────────────────┤               ├───────────────────────┤
│ - Users & Roles  │  UserId       │ - UserProfiles        │
│ - Passwords & OTP├──────────────►│ - ProfileDrafts       │
│ - JWT & Sessions │               │ - ProfileDocuments    │
└──────────────────┘               │ - Snapshots & Requests│
                                   └───────────┬───────────┘
                                               │
               VerificationSubmitted Event     │ DecisionIssued Event
                                               ▼
                                   ┌───────────────────────┐
                                   │    Administration     │
                                   ├───────────────────────┤
                                   │ - Verification Queues │
                                   │ - Claiming & Locking  │
                                   │ - Review Audit Logs   │
                                   └───────────────────────┘
```

### عقود التكامل المعتمدة في `BuildingBlocks`:

```csharp
namespace Hamoola.BuildingBlocks.Contracts.UserManagement;

// حدث إرسال طلب التوثيق للمراجعة الإدارية
public record ProfileVerificationSubmittedIntegrationEvent(
    Guid EventId,
    Guid RequestId,
    Guid UserProfileId,
    Guid UserId,
    string AccountType,
    int SubmissionNumber,
    Guid SnapshotId,
    string SnapshotSha256,
    DateTime SubmittedAtUtc
) : IIntegrationEvent;

// حدث صدور قرار الإدارة (اعتماد أو رفض)
public record ProfileVerificationDecisionIssuedIntegrationEvent(
    Guid EventId,
    Guid RequestId,
    Guid UserProfileId,
    Guid SnapshotId,
    int Decision, // 1 = Approved, 2 = Rejected
    Guid ReviewerAdminId,
    string? OverallNotes,
    IReadOnlyDictionary<Guid, DocumentReviewResultVo> DocumentDecisions,
    DateTime DecidedAtUtc
) : IIntegrationEvent;

public record DocumentReviewResultVo(
    bool IsApproved,
    string? RejectionReason,
    string? Notes
);

// استعلام سريان اعتماد المستخدم لموديول الرحلات
public interface IUserVerificationStatusQueries
{
    Task<UserVerificationStatusDto> GetVerificationStatusAsync(Guid userId, CancellationToken ct = default);
}

public record UserVerificationStatusDto(
    Guid UserId,
    Guid UserProfileId,
    string AccountType,
    bool IsVerified,
    string VerificationStatus
);
```

---

## 9. ضوابط الأمان والصلاحيات وسلامة المعاملات (Security & Transactional Invariants)

1. **منع اعتماد المستخدم لبياناته ذاتياً (Self-Approval Prevention):**
   - مسار الاعتماد الإداري محمي بسياسة أمنية صارمة: `[Authorize(Policy = "VerificationReviewerPolicy")]`.
   - لا يستطيع أي مستخدم عادي أو سائق أو تاجر استدعاء نقاط نهاية المراجعة الإدارية.
   - فحص إضافي في الخادم: يُمنع المراجع الإداري من اعتماد طلبه الخاص إذا كان يمتلك حساباً شخصياً في المنصة (`ReviewerAdminId != TargetUserId`).
2. **سلامة المعاملات ومنع الحالات نصف المكتملة (Transaction Guard):**
   - حفظ بيانات الهوية والمستندات يتم داخل معالمة PostgreSQL ذرية واحدة (`Single Transaction`).
   - عملية الترقية الذرية للملف الرسمي بعد الاعتماد تتم داخل معاملة واحدة تشمل: تحديث `user_profiles`، تحديث السجل التخصصي، ترقية الوثائق، وتحديث حالة الطلب. إذا فشل أي جزء، تتراجع المعاملة فوراً (`Rollback`).
3. **حصانة السجل الرسمي أثناء التحديث:**
   - لا توجد أي عبارة برمجية أو استعلام `UPDATE` يطال السجل الرسمي `user_profiles` من مسار المستخدم العادي. التعديل الوحيد المتاح للمستخدم يطال مسودته `user_profile_drafts`.
4. **منع التضارب التزامني (Optimistic Concurrency Control):**
   - فحص عداد `edit_version` عند حفظ المسودة؛ إذا كان الرقم المرسل غير مطابق، يُرفض الطلب فوراً بـ `HTTP 409 Conflict` لحماية المستخدم من فقدان بياناته عند التعديل من جهازين.
5. **النزاهة الرقمية للمستندات (Data Integrity):**
   - حساب وفحص SHA-256 للملفات فور الاستلام وتخزينه في قاعدة البيانات لمطابقته عند أي تنزيل أو استعراض مستقبلي.

---

## 10. القرارات المحسومة حديثاً والنطاق المؤجل (Resolved Decisions & Deferred Scope)

### أ) القرارات المحسومة والمعتمدة رسمياً:
1. **انتهاء صلاحية المسودة بسبب عدم النشاط (AD-025):** حُسمت بتحول المسودة إلى حالة مجمدة (`Inactive` / `Frozen`) بعد 90 يوماً من عدم النشاط دون حذف البيانات أو المستندات، مع إمكانية استئنافها عند تسجيل الدخول (`frozen_at_utc`, `resumed_at_utc`).
2. **سياسة إعادة التقديم بعد الرفض (AD-026):** حُسمت بعدم وجود حد أقصى لعدد مرات التقديم، مع حفظ سجل اللقطات والطلبات التاريخية كاملاً وإتاحة الرصد والتدخل الإداري عند ثبوت إساءة الاستخدام.

### ب) النطاق المؤجل صراحة (Deferred Scope):
- تفاصيل الحقول التشغيلية والتجارية المتقدمة الخاصة بكل حساب (تم تأجيلها بناءً على التوجيه الصريح).
- مسار توثيق المركبات والشاحنات والمقطورات (يتبع موديول `TransportResources` في مرحلة مستقلة).
- تنفيذ شاشات الموبايل (Flutter) وواجهات لوحة الإدارة (AdminWeb).
- المراحل البرمجية اللاحقة (خدمات التخزين الفيزيائي للمستندات ونقاط النهاية للـ API).

---

## 11. الخلاصة وحالة التنفيذ
- تم اعتماد التصميم المعماري رسمياً وتنفيذ المرحلة الأولى الخاصة بالكيانات ومخطط قاعدة البيانات والتكوينات والترحيل الآمن والاختبارات بنجاح 100%.

