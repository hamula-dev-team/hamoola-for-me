# تقرير التحليل الفني والمعماري لتنفيذ المرحلة الثانية — موديول Identity
## Hamoola Platform — Identity Implementation Phase 2: Comprehensive Technical Analysis

**تاريخ التقرير:** 23 نوفمبر 2026  
**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**الموديول:** `Hamoola.Identity`  
**الحالة:** تحليل فني ومعماري شامل — جاهز للعرض والمراجعة (Awaiting Review & Approval)  
**المرجع الأساسي:** 
- تقرير تنفيذ المرحلة الأولى: [`phase-01-implementation-report.md`](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/identity/reports/phase-01-implementation-report.md)
- المراجعة المعمارية النهائية: [`phase-01-final-architecture-review.md`](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/identity/reports/phase-01-final-architecture-review.md)
- خطة التنفيذ المعتمدة: [`implementation-plan.md`](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/identity/implementation-plan.md)
- القرارات المعمارية المعتمدة: `AD-001` إلى `AD-024`

---

## 1. وصف المرحلة الثانية وأهدافها (Stage Description & Goals)

المرحلة الثانية في خطة Identity هي **مرحلة ترحيل وتثبيت قاعدة البيانات (Database Migration & Physical Schema Realignment)**.

### الأهداف الأساسية للمرحلة:
1. **توليد ترحيل EF Core رسمي (Official Migration):** إنشاء ملف Migration رسمي ومستقر في مجلد `Migrations` يوثق إضافة الجداول الستة المستحدثة في سكيما `identity` دون أي تأثير جانبي على جداول ASP.NET Identity القائمة.
2. **فحص وضمان دقة DDL (Schema & Constraint Integrity):** التأكد من أن الترحيل يولد DDL دقيقاً ومطابقاً بنسبة 100% لمعايير PostgreSQL (أنواع `timestamptz`, `bytea`, القيود `Cascade`, الفهارس الفريدة، والفهارس المفلترة للجلسات النشطة).
3. **توليد سكريبت SQL متكرر وصالح للإنتاج (Idempotent SQL Script):** استخراج سكريبت SQL مستقل يمكن تدقيقه وتنفيذه في أي بيئة تشغيل (Staging / Production) دون الاعتماد الحصري على أدوات التطوير.
4. **تجهيز بيئة التصميم والتطوير (Design-Time & Connection Readiness):** تأسيس آلية `IDesignTimeDbContextFactory` وتحديد مفتاح سلسلة الاتصال `ConnectionStrings:DefaultConnection` في `appsettings.Development.json` لضمان استقلالية أدوات EF Core عن منطق تشغيل الـ API في الذاكرة الحية.
5. **تثبيت المخطط على PostgreSQL المحلية:** تطبيق الـ Migration والتحقق من الوجود الفعلي للجداول الستة وسلامة فهارسها وقيودها في قاعدة البيانات المحلية.

---

## 2. تحليل الوضع الحالي (Current State Deep-Dive)

بناءً على الفحص الفعلي للكود وسجلات الترحيل الحالية:

1. **حالة سياق البيانات (`ApplicationIdentityDbContext`):**
   - تم في المرحلة الأولى بنجاح تنظيف الكيانات المهجورة (`RegistrationSession` و `AccountType`).
   - تم تعريف الـ 6 كائنات دومين والـ 6 تكوينات `IEntityTypeConfiguration<T>` داخل `Identity.Infrastructure.Configurations`.
   - تم ربط الـ 6 `DbSet` في `ApplicationIdentityDbContext` وتفعيل `modelBuilder.ApplyConfigurationsFromAssembly(...)`.
   - تم اختبار النموذج بالكامل عبر 10 اختبارات وحدة معمارية جديدة في `IdentityEntityAndConfigurationTests.cs` ونجحت جميعها 100%.

2. **حالة الترحيلات القائمة (`Migrations`):**
   - يوجد حالياً ترحيل واحد فقط في مجلد `Migrations`: `20261118014331_InitialIdentity.cs`.
   - هذا الترحيل يحتوي حصراً على جداول ASP.NET Identity السبعة:  
     `AspNetUsers`, `AspNetRoles`, `AspNetRoleClaims`, `AspNetUserClaims`, `AspNetUserLogins`, `AspNetUserRoles`, `AspNetUserTokens`.
   - لم يسبق إنشاء أو ترحيل أي جدول من جداول الـ OTP أو الجلسات أو التزويد سابقاً.
   - ملف `ApplicationIdentityDbContextModelSnapshot.cs` يحتوي حالياً على صورة الجداول السبعة فقط؛ وتوليد الـ Migration الجديد سيؤدي إلى مقارنة النموذج الجديد باللقطة وتوليد عبارات `CreateTable` للجداول الستة فقط.

3. **حالة خدمة PostgreSQL في بيئة التطوير:**
   - خدمة PostgreSQL تعمل حالياً على الجهاز المحلي كخدمة ويندوز: `postgresql-x64-18` (حالة: `Running`).
   - لم يتم بعد إدراج سلسلة الاتصال الخاصة بقاعدة البيانات في ملف `appsettings.Development.json` داخل مشروع `Hamoola.API`.
   - موديول `Identity` مسجل حالياً في الـ DI عبر مخازن InMemory (`InMemoryIdentityUserStore`, `InMemoryIdentitySessionStore`, إلخ)، وسياق `ApplicationIdentityDbContext` غير مضاف إلى الـ DI الخاص بالـ API بعد (حيث يُترك هذا الربط التشغيلي للمرحلة الثالثة).

---

## 3. نطاق التنفيذ المقترح للمرحلة الثانية (Proposed Implementation Scope)

ينحصر نطاق المرحلة الثانية في الإجراءات التالية بدقة:

```
[ المرحلة 1: منجزة ومختبرة ]
       │
       ▼
[ المرحلة 2: النطاق الحالي ]
  ├── 1. إنشاء IDesignTimeDbContextFactory لتمكين أدوات dotnet-ef
  ├── 2. تكوين سلسلة الاتصال في appsettings.Development.json
  ├── 3. تشغيل dotnet ef migrations add AddIdentityPersistentStoresAndSessions
  ├── 4. توليد وفحص سكريبت SQL الكامل AddIdentityPersistentStoresAndSessions.sql
  ├── 5. تطبيق الترحيل محلياً عبر dotnet ef database update
  └── 6. التحقق من سلامة الجداول والفهارس في PostgreSQL وتحديث اختبارات التكوين
       │
       ▼
[ المرحلة 3: بناء مستودعات PostgreSQL وربط DI - مؤجلة ]
```

### ما هو داخل النطاق (In Scope):
- إنشاء مصنع وقت التصميم: `ApplicationIdentityDbContextFactory.cs` في `Identity.Infrastructure`.
- إضافة `ConnectionStrings:DefaultConnection` في `Hamoola.API/appsettings.Development.json`.
- تشغيل أداة `dotnet-ef` لإنشاء ملف الترحيل الجديد `AddIdentityPersistentStoresAndSessions`.
- توليد سكريبت SQL غير متصل (`dotnet ef migrations script --idempotent`).
- تطبيق الترحيل على قاعدة بيانات PostgreSQL المحلية.
- إضافة اختبارات تكاملية للتحقق من سلامة المخطط في قاعدة البيانات الفعلية.

### ما هو خارج النطاق قطعياً (Out of Scope):
- كتابة مستودعات PostgreSQL البديلة لـ InMemory (`PostgreSqlIdentitySessionStore` وغيرها) — **يتبع المرحلة 3**.
- تعديل `IdentityModuleExtensions.cs` لاستبدال مخازن InMemory في DI — **يتبع المرحلة 3**.
- تعديل أو مساس بكود موديول `UserManagement` أو أي موديول أعمال آخر.
- أي تعديل في تطبيقات الهاتف (Flutter) أو الواجهات الأمامية.

---

## 4. الملفات والمكونات المتأثرة (Affected Files & Components)

| الملف | نوع الإجراء | الوصف والدور التقني |
| :--- | :--- | :--- |
| `Modules/Identity/Infrastructure/ApplicationIdentityDbContextFactory.cs` | **إنشاء جديد** | يطبق `IDesignTimeDbContextFactory<ApplicationIdentityDbContext>` لتزويد `dotnet ef` بسلسلة الاتصال والإعدادات أثناء توليد الترحيلات دون الحاجة لتشغيل الـ API. |
| `Hamoola.API/appsettings.Development.json` | **تعديل** | إضافة إعداد `ConnectionStrings:DefaultConnection` ليخدم بيئة التطوير المحلية. |
| `Modules/Identity/Infrastructure/Migrations/<Timestamp>_AddIdentityPersistentStoresAndSessions.cs` | **توليد آلي** | كود الـ Migration الرسمي الذي يحتوي على دوال `Up()` و `Down()` لإنشاء وحذف الجداول الستة. |
| `Modules/Identity/Infrastructure/Migrations/<Timestamp>_AddIdentityPersistentStoresAndSessions.Designer.cs` | **توليد آلي** | ميتاداتا الترحيل التي ينتجها EF Core. |
| `Modules/Identity/Infrastructure/Migrations/ApplicationIdentityDbContextModelSnapshot.cs` | **تحديث آلي** | تحديث لقطة النموذج لتعكس الجداول الستة الجديدة بجانب جداول ASP.NET Identity القائمة. |
| `docs/architecture/identity/scripts/AddIdentityPersistentStoresAndSessions.sql` | **توليد إضافي** | سكريبت DDL النقي للتفتيش والمراجعة المسبقة والاحتفاظ به كمرجع توثيقي للنشر. |

---

## 5. تفاصيل تغييرات قاعدة البيانات المطلوبة (Target Database Schema Changes)

الـ Migration سيقوم بإنشاء 6 جداول جديدة داخل سكيما `identity` دون تعديل الجداول القائمة:

```mermaid
erDiagram
    identity_AspNetUsers ||--o{ identity_user_sessions : "user_id -> Id (Cascade)"
    identity_user_sessions ||--o{ identity_refresh_tokens : "session_id -> id (Cascade)"
    identity_AspNetUsers ||--o{ identity_provisioning_requests : "identity_user_id -> Id (Cascade)"

    identity_otp_challenges {
        uuid id PK
        varchar phone_number "Length 20"
        varchar code_hash "Length 256"
        timestamptz expires_at_utc
        integer attempt_count "Default 0"
        boolean is_consumed "Default false"
        timestamptz consumed_at_utc "Nullable"
        timestamptz created_at_utc
    }

    identity_phone_lockouts {
        varchar phone_number PK "Length 20"
        integer lockout_level "Default 1"
        timestamptz locked_until_utc
        timestamptz created_at_utc
        timestamptz updated_at_utc
    }

    identity_verification_proofs {
        uuid id PK
        uuid registration_binding_id "Unique"
        varchar phone_number_e164 "Length 20"
        bytea encrypted_proof "Nullable"
        varchar proof_digest "Length 128"
        varchar key_version "Length 50"
        boolean is_consumed "Default false"
        timestamptz expires_at_utc
        timestamptz consumed_at_utc "Nullable"
        timestamptz created_at_utc
    }

    identity_provisioning_requests {
        uuid provisioning_request_id PK
        uuid registration_binding_id "Unique"
        uuid identity_user_id FK "Cascade"
        bytea request_fingerprint
        varchar phone_number_e164 "Length 20"
        timestamptz created_at_utc
    }

    identity_user_sessions {
        uuid id PK
        uuid user_id FK "Cascade"
        varchar device_id "Length 100"
        varchar device_name "Length 150, Nullable"
        varchar ip_address "Length 50, Nullable"
        varchar user_agent "Length 500, Nullable"
        boolean is_active "Default true"
        timestamptz created_at_utc
        timestamptz expires_at_utc
        timestamptz revoked_at_utc "Nullable"
        varchar revoke_reason "Length 250, Nullable"
    }

    identity_refresh_tokens {
        uuid id PK
        uuid session_id FK "Cascade"
        bytea token_hash "Unique"
        uuid token_family_id
        uuid replaced_by_token_id "Nullable - Grace Period"
        boolean is_revoked "Default false"
        timestamptz created_at_utc
        timestamptz expires_at_utc
        timestamptz revoked_at_utc "Nullable"
    }
```

### الفهارس المعتمدة في الترحيل:
1. `ix_otp_challenges_phone_number_expires_at` على `identity.otp_challenges (phone_number, expires_at_utc)`.
2. `ix_verification_proofs_registration_binding_id` (Unique) على `identity.verification_proofs (registration_binding_id)`.
3. `ix_verification_proofs_phone_number_e164` على `identity.verification_proofs (phone_number_e164)`.
4. `ix_provisioning_requests_registration_binding_id` (Unique) على `identity.provisioning_requests (registration_binding_id)`.
5. `ix_provisioning_requests_identity_user_id` على `identity.provisioning_requests (identity_user_id)`.
6. `ix_user_sessions_user_id_active` (Filtered) على `identity.user_sessions (user_id)` بشرط `is_active = TRUE`.
7. `ix_refresh_tokens_token_hash` (Unique) على `identity.refresh_tokens (token_hash)`.
8. `ix_refresh_tokens_session_id` على `identity.refresh_tokens (session_id)`.
9. `ix_refresh_tokens_token_family_id` على `identity.refresh_tokens (token_family_id)`.

---

## 6. الاعتماديات على مكونات Identity الحالية (Dependencies)

1. **الاعتماد على المرحلة الأولى:** المرحلة الثانية تعتمد اعتماداً كلياً ومباشراً على الكيانات والتكوينات التي تم إنجازها واختبارها في المرحلة الأولى.
2. **الاعتماد على حزمة `Npgsql.EntityFrameworkCore.PostgreSQL`:** مثبتة بالفعل في `Hamoola.Identity.csproj` بإصدار `10.0.0`.
3. **أداة `dotnet-ef`:** مثبتة كأداة عالمية على النظام بإصدار `10.0.9`.
4. **العزل التام عن التطبيق والـ DI:** لا يوجد أي اعتماد تشغيلي يمنع توليد وتطبيق الـ Migration؛ حيث تستمر مخازن الذاكرة الحية الحالية في خدمة الـ API واختبارات الوحدة الـ 71 دون أي انقطاع أثناء تطبيق المرحلة الثانية.

---

## 7. الاختبارات المطلوبة ومعايير القبول (Verification & Acceptance Criteria)

### معايير القبول الصارمة للمرحلة الثانية:
1. **سلامة كود الترحيل (Migration Code Quality):**
   - توليد ملف Migration خالي من أي استدعاءات `DropTable` أو مساس بجداول ASP.NET Identity السبعة.
   - التحقق من احتواء دالة `Down()` على حذف الجداول الستة الجديدة فقط بترتيب عكسي يراعي المفاتيح الأجنبية.
2. **بناء الحل بنسبة 100%:**
   - نجاح `dotnet build Hamoola-Backend/Hamoola.slnx --no-restore` دون أي أخطاء (`0 Errors`).
3. **صمود اختبارات الوحدة:**
   - استمرار نجاح كافة الاختبارات الحالية: `71/71` في Identity، و `171/171` على مستوى الحل ككل بنسبة 100%.
4. **سلامة التطبيق على PostgreSQL:**
   - نجاح أمر `dotnet ef database update` دون أي أخطاء SQL أو انتهاكات قيود.
   - التحقق من وجود الجداول الستة وفهارسها في السكيما `identity` عبر استعلامات `information_schema` و `pg_indexes`.

---

## 8. مصفوفة القرارات المعمارية المفتوحة والمحسومة (Decisions Matrix)

| # | الموضوع المعماري / التقني | الحالة | التفاصيل والتوثيق |
|---|---|---|---|
| **1** | **تعدد جداول الهوية (6 جداول)** | **محسوم ومعتمد** | تم حسمه في AD-020 و AD-022 وتأكيده في المراجعة النهائية (Phase 1). |
| **2** | **نافذة سماح التدوير (Grace Period)** | **محسوم ومعتمد** | تم تمثيله عبر الحقل `replaced_by_token_id` في جدول `refresh_tokens`. |
| **3** | **تطهير إثباتات التحقق (Data Sanitization)** | **محسوم ومعتمد** | تم اعتماده عبر جعل `encrypted_proof` قابلاً للقيم الفارغة `NULL` بعد الاستهلاك. |
| **4** | **فصل قفل الهاتف عن قفل الحساب** | **محسوم ومعتمد** | تم اعتماده عبر إنشاء جدول مستقل `phone_lockouts`. |
| **5** | **استراتيجية تمكين أدوات وقت التصميم (Design-Time)** | **محسوم تقنياً** | اعتماد `IDesignTimeDbContextFactory<ApplicationIdentityDbContext>` لعزل توليد الترحيلات عن الـ API. |
| **6** | **بيانات اتصال قاعدة البيانات المحلية** | **قرار تنفيذي بسيط** | إدراج سلسلة الاتصال في `appsettings.Development.json` للمطور المحلي (يتم استئذان المستخدم عند التنفيذ لتأكيد المنفذ واسم المستخدم وكلمة المرور لقاعدة بيانات PostgreSQL المحلية). |

> [!NOTE]
> لا توجد أي قرارات معمارية أو تجارية مفتوحة تتطلب استجواباً عبر `grill-me` في هذه المرحلة؛ فالمرحلة الثانية تقنية وهندسية بحتة ومبنية بالكامل على القرارات التي تم إقرارها واعتمادها رسمياً في المرحلة الأولى.

---

## 9. مصفوفة المخاطر وخطة التعامل معها (Risk Assessment & Mitigations)

| المخاطرة المحتملة | مستوى الأثر | خطة التخفيف والوقاية المعتمدة |
|---|---|---|
| **تضارب في تسميات الكائنات مع PostgreSQL** | منخفض | تم فحص جميع أسماء الجداول والأعمدة مسبقاً في التكوينات والتأكد من أنها تتبع صيغة `snake_case` وسكيما `identity` بدقة. |
| **فشل الاتصال بقاعدة بيانات PostgreSQL المحلية** | متوسط | التأكد من تشغيل خدمة `postgresql-x64-18`، والتحقق المسبق من وجود قاعدة البيانات وبيانات الاعتماد الصحيحة قبل تشغيل `database update`. |
| **حدوث خطأ في سكريبت `Down()`** | منخفض | مراجعة الترتيب العكسي لحذف الجداول (`refresh_tokens` أولاً ثم `user_sessions`، إلخ) لمنع تعارض Foreign Key Constraints. |
| **كسر اختبارات التكامل الحالية** | منعدم | الاختبارات الحالية تعتمد على بيئة معزولة ولا تعتمد على اتصال مباشر بقاعدة البيانات في هذه المرحلة، مما يضمن صمود الـ 171 اختباراً. |

---

## 10. ترتيب خطوات التنفيذ المقترحة للمرحلة الثانية (Execution Steps)

عند استلام الموافقة الصريحة على بدء تنفيذ المرحلة الثانية، سيتم اتباع الخطوات التالية بالترتيب:

1. **الخطوة 1:** إنشاء مصنع وقت التصميم [`ApplicationIdentityDbContextFactory.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Infrastructure/ApplicationIdentityDbContextFactory.cs) داخل مجلد `Infrastructure`.
2. **الخطوة 2:** ضبط سلسلة الاتصال `DefaultConnection` في [`appsettings.Development.json`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Hamoola.API/appsettings.Development.json).
3. **الخطوة 3:** تنفيذ أمر إضافة الترحيل عبر الـ CLI:
   ```powershell
   dotnet ef migrations add AddIdentityPersistentStoresAndSessions --project Hamoola-Backend/Backend/Modules/Identity/Hamoola.Identity.csproj --startup-project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
   ```
4. **الخطوة 4:** توليد وفحص سكريبت الـ SQL غير المتصل:
   ```powershell
   dotnet ef migrations script 20261118014331_InitialIdentity AddIdentityPersistentStoresAndSessions --project Hamoola-Backend/Backend/Modules/Identity/Hamoola.Identity.csproj --startup-project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj --idempotent
   ```
5. **الخطوة 5:** تطبيق الترحيل على قاعدة بيانات PostgreSQL المحلية (`dotnet ef database update`).
6. **الخطوة 6:** تشغيل `dotnet build` وتشغيل كامل حزمة الاختبارات (`dotnet test` 171/171) للتحقق النهائي.
7. **الخطوة 7:** إعداد تقرير تنفيذ المرحلة الثانية والتوقف للمراجعة والاعتماد.

---

## 11. تقييم جاهزية المرحلة للبدء (Readiness Assessment)

- **اكتمال المتطلبات والتحليل الفني:** 100%.
- **توافق البنية التحتية والمكتبات:** 100% (أداة `dotnet-ef 10.0.9` مثبتة، خدمة PostgreSQL قيد التشغيل).
- **وضوح خطة التنفيذ ومخاطرها:** 100%.
- **الحكم المعماري:** **المرحلة الثانية جاهزة تماماً للبدء التنفيذي فور تلقي الموافقة وتأكيد بيانات اتصال قاعدة البيانات المحلية.**

