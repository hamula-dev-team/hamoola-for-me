# خطة التنفيذ الشاملة لموديول الهوية والمصادقة (Identity Module Implementation Plan)
## Hamoola Platform — Complete Identity Module Roadmap

**تاريخ الخطة:** 23 نوفمبر 2026  
**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**الموديول المستهدف:** `Hamoola.Identity`  
**الحالة:** خطة تنفيذ معمارية مقترحة وبانتظار المراجعة والموافقة (Awaiting Review & Approval)  
**المرجع:** القرارات المعمارية المعتمدة (AD-001 إلى AD-024) وتقرير الوضع الحالي [current-state-analysis.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/identity/reports/current-state-analysis.md).

---

## 1. الأهداف المعمارية والتشغيلية للخطة

تهدف هذه الخطة إلى إنهاء موديول `Identity` بالكامل ليكون حجر الأساس الدائم والمستقر للمصادقة والأمان في المنصة، من خلال:
1. **التحول الكامل إلى التخزين الدائم في PostgreSQL:** استبدال مخازن الذاكرة الحية (`InMemory Stores`) بجداول حقيقية مستديمة عبر EF Core و Npgsql في المخطط `identity`.
2. **استقرار الجلسات وتدوير التوكنات (Session & Refresh Token Resilience):** ضمان بقاء الجلسات النشطة فعالة بعد إعادة تشغيل الخادم وتأمين تدوير التوكنات وكشف المحاولات المشبوهة.
3. **حماية مسار التسجيل واستعادة العمليات (AD-022 Compliance):** تثبيت جدول `provisioning_requests` لضمان منع إنشاء حسابات مكررة وتحقيق التعافي المتقدم (Forward Recovery).
4. **تنظيف البنية المعمارية:** حذف الكيانات المهجورة (`RegistrationSession.cs` و `AccountType.cs` في Identity) لمنع الازدواجية وتداخل المسؤوليات مع `UserManagement`.
5. **جاهزية بيئات التشغيل:** تأهيل الموديول للعمل في بيئات التطوير والاختبار والإنتاج الحقيقية دون قيود مصطنعة.

---

## 2. التصميم النهائي لقاعدة البيانات (Target Database Schema)

تنشأ وتستكمل الجداول التالية في سكيما `identity` داخل قاعدة بيانات PostgreSQL:

```mermaid
erDiagram
    identity_AspNetUsers ||--o{ identity_AspNetUserRoles : "has roles"
    identity_AspNetRoles ||--o{ identity_AspNetUserRoles : "assigned to"
    identity_AspNetUsers ||--o{ identity_AspNetUserClaims : "has claims"
    identity_AspNetRoles ||--o{ identity_AspNetRoleClaims : "has claims"
    identity_AspNetUsers ||--o{ identity_AspNetUserLogins : "external logins"
    identity_AspNetUsers ||--o{ identity_AspNetUserTokens : "framework tokens"

    identity_AspNetUsers ||--o{ identity_user_sessions : "1:N (Persistent Sessions)"
    identity_user_sessions ||--o{ identity_refresh_tokens : "1:N (Token Family)"
    identity_AspNetUsers ||--o{ identity_provisioning_requests : "1:N (Idempotent Provisioning)"
    
    identity_otp_challenges {
        uuid id PK
        varchar phone_number
        varchar code_hash
        timestamptz expires_at_utc
        int attempt_count
        boolean is_consumed
        timestamptz consumed_at_utc
        timestamptz created_at_utc
    }

    identity_verification_proofs {
        uuid id PK
        uuid registration_binding_id UK
        varchar phone_number_e164
        bytea encrypted_proof
        varchar proof_digest
        varchar key_version
        timestamptz expires_at_utc
        timestamptz consumed_at_utc
        timestamptz created_at_utc
    }

    identity_provisioning_requests {
        uuid provisioning_request_id PK
        uuid registration_binding_id UK
        uuid identity_user_id FK
        text request_fingerprint
        varchar phone_number_e164
        timestamptz created_at_utc
    }

    identity_user_sessions {
        uuid id PK
        uuid user_id FK
        varchar device_id
        varchar device_name
        varchar ip_address
        varchar user_agent
        boolean is_active
        timestamptz created_at_utc
        timestamptz expires_at_utc
        timestamptz revoked_at_utc
    }

    identity_refresh_tokens {
        uuid id PK
        uuid session_id FK
        bytea token_hash UK
        uuid token_family_id
        boolean is_revoked
        timestamptz created_at_utc
        timestamptz expires_at_utc
        timestamptz revoked_at_utc
    }
```

### توصيف الجداول المستحدثة والمنقحة في `identity`:

#### 1. جدول `identity.otp_challenges` (تحديات التحقق من الهاتف)
- **الغرض:** حفظ تحديات الـ OTP برقم الهاتف وهاش الرمز المشفر لحمايته وضبط المحاولات.
- **الأعمدة:**
  - `id` (UUID, PK)
  - `phone_number` (VARCHAR(20), NOT NULL) — رقم الهاتف بصيغة E.164.
  - `code_hash` (VARCHAR(256), NOT NULL) — تجزئة SHA-256 للرمز لمنع تسريبه.
  - `attempt_count` (INT, NOT NULL, DEFAULT 0) — عدد المحاولات الفاشلة (يُقفل عند 5).
  - `is_consumed` (BOOLEAN, NOT NULL, DEFAULT FALSE) — لمنع إعادة الاستخدام (Anti-Replay).
  - `consumed_at_utc` (TIMESTAMPTZ, NULLABLE)
  - `expires_at_utc` (TIMESTAMPTZ, NOT NULL) — صلاحية 5 دقائق.
  - `created_at_utc` (TIMESTAMPTZ, NOT NULL, DEFAULT NOW())
- **الفهارس:** `CREATE INDEX ix_identity_otp_phone ON identity.otp_challenges (phone_number, expires_at_utc);`

#### 2. جدول `identity.verification_proofs` (إثباتات التحقق المشفرة)
- **الغرض:** حفظ إثباتات التحقق المشفرة الناتجة عن تأكيد OTP لتقديمها في خطوة تزويد الحساب.
- **الأعمدة:**
  - `id` (UUID, PK)
  - `registration_binding_id` (UUID, NOT NULL, UNIQUE) — مرتبط بالعملية في UserManagement.
  - `phone_number_e164` (VARCHAR(20), NOT NULL)
  - `encrypted_proof` (BYTEA, NOT NULL) — الإثبات المشفر بـ AES-GCM.
  - `proof_digest` (VARCHAR(128), NOT NULL)
  - `key_version` (VARCHAR(50), NOT NULL)
  - `expires_at_utc` (TIMESTAMPTZ, NOT NULL) — صلاحية 15 دقيقة.
  - `consumed_at_utc` (TIMESTAMPTZ, NULLABLE)
  - `created_at_utc` (TIMESTAMPTZ, NOT NULL, DEFAULT NOW())

#### 3. جدول `identity.provisioning_requests` (تتبع عدم التكرار والتعافي - AD-022)
- **الغرض:** تسجيل طلبات تزويد الحسابات المنفذة لضمان منع تكرار إنشاء الحسابات عند إعادة المحاولة (Idempotent Replay).
- **الأعمدة:**
  - `provisioning_request_id` (UUID, PRIMARY KEY)
  - `registration_binding_id` (UUID, NOT NULL, UNIQUE)
  - `identity_user_id` (UUID, NOT NULL, REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE)
  - `request_fingerprint` (BYTEA, NOT NULL) — بصمة HMAC للطلب والتحقق من التطابق.
  - `phone_number_e164` (VARCHAR(20), NOT NULL)
  - `created_at_utc` (TIMESTAMPTZ, NOT NULL, DEFAULT NOW())
- **الفهارس:** `CREATE INDEX ix_identity_prov_user ON identity.provisioning_requests (identity_user_id);`

#### 4. جدول `identity.user_sessions` (جلسات الأجهزة النشطة)
- **الغرض:** تتبع جلسات الدخول الفعالة للأجهزة وتمكين تسجيل الخروج الفردي أو الإلغاء الشامل (`RevokeAllSessions`).
- **الأعمدة:**
  - `id` (UUID, PRIMARY KEY)
  - `user_id` (UUID, NOT NULL, REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE)
  - `device_id` (VARCHAR(100), NULLABLE)
  - `device_name` (VARCHAR(150), NULLABLE)
  - `ip_address` (VARCHAR(50), NULLABLE)
  - `user_agent` (TEXT, NULLABLE)
  - `is_active` (BOOLEAN, NOT NULL, DEFAULT TRUE)
  - `created_at_utc` (TIMESTAMPTZ, NOT NULL, DEFAULT NOW())
  - `expires_at_utc` (TIMESTAMPTZ, NOT NULL) — الافتراضي 30 يوماً.
  - `revoked_at_utc` (TIMESTAMPTZ, NULLABLE)
- **الفهارس:** `CREATE INDEX ix_identity_sessions_user ON identity.user_sessions (user_id) WHERE is_active = TRUE;`

#### 5. جدول `identity.refresh_tokens` (تدوير توكنات التجديد)
- **الغرض:** إدارة رموز التجديد المشفرة وسلاسل التدوير (Token Family) وحظر الرموز المسروقة فوراً.
- **الأعمدة:**
  - `id` (UUID, PRIMARY KEY)
  - `session_id` (UUID, NOT NULL, REFERENCES identity.user_sessions(id) ON DELETE CASCADE)
  - `token_hash` (BYTEA, NOT NULL, UNIQUE) — تجزئة SHA-256 لرمز التجديد.
  - `token_family_id` (UUID, NOT NULL) — معرّف السلسلة للكشف عن إعادة الاستخدام (Reuse Detection).
  - `is_revoked` (BOOLEAN, NOT NULL, DEFAULT FALSE)
  - `created_at_utc` (TIMESTAMPTZ, NOT NULL, DEFAULT NOW())
  - `expires_at_utc` (TIMESTAMPTZ, NOT NULL)
  - `revoked_at_utc` (TIMESTAMPTZ, NULLABLE)
- **الفهارس:** `CREATE INDEX ix_identity_tokens_family ON identity.refresh_tokens (token_family_id);`

---

## 3. مراحل التنفيذ المتدرجة المقترحة (Implementation Roadmap)

تم تقسيم التنفيذ إلى **4 مراحل متتابعة**، بحيث تكون كل مرحلة قابلة للبناء والاختبار الآلي المستقل دون كسر الـ 58 اختباراً القائمة:

```mermaid
flowchart LR
    Stage1["المرحلة 1: تنظيف الكيانات والـ DbContext"] --> Stage2["المرحلة 2: إنشاء جداول التخزين المستديمة والـ Migration"]
    Stage2 --> Stage3["المرحلة 3: بناء مستودعات PostgreSQL وربط الـ DI"]
    Stage3 --> Stage4["المرحلة 4: تحديث خدمات الخلفية واختبارات التكامل الشاملة"]
```

---

### المرحلة 1: تنظيف الكيانات وتجهيز الـ DbContext (Cleanup & Model Preparation)
- **الهدف:** تنظيف موديول Identity من الكيانات المهجورة وضبط تكوينات Entity Framework Core بدقة.
- **المهام:**
  1. حذف الكيان القديم `RegistrationSession.cs` من مجلد Domain، وحذف `DbSet<RegistrationSession>` من `ApplicationIdentityDbContext`.
  2. حذف الـ Enum القديم `AccountType.cs` من مجلد Domain (التزاماً بالفصل بين الهوية وأنواع الحسابات).
  3. إنشاء كيانات الدومين الجديدة: `UserSessionRecord`, `RefreshTokenEntity`, `ProvisioningRequestEntity`, `VerificationProofEntity`.
  4. كتابة تكوينات EF Core (`IEntityTypeConfiguration`) للجداول الخمسة المستحدثة مع الفهارس والقيود.
- **الملفات المتأثرة:**
  - `Hamoola-Backend/Backend/Modules/Identity/Domain/Entities/*`
  - `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/ApplicationIdentityDbContext.cs`
  - `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/Configurations/*`
- **معايير القبول:** بناء المشروع بنجاح بنسبة 100% (0 Errors) دون أي كسر في عقود الـ DI القائمة.

---

### المرحلة 2: إصدار وتطبيق ترحيل قاعدة البيانات (Database Migration)
- **الهدف:** توليد ملف الـ Migration الخاص بسكيما `identity` لتثبيت الجداول في قاعدة بيانات PostgreSQL الفعلية.
- **المهام:**
  1. تشغيل أداة EF Core لتوليد Migration جديد باسم: `AddIdentityPersistentStoresAndSessions`.
  2. مراجعة كود الـ Migration والتأكد من مطابقة الأنواع والفهارس في المخطط `identity`.
  3. تطبيق الـ Migration على قاعدة بيانات PostgreSQL المحلية.
- **الملفات المتأثرة:**
  - `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/Migrations/*`
- **معايير القبول:** إنشاء الجداول الخمسة في PostgreSQL مع كافة القيود والمفاتيح الأجنبية بنجاح.

---

### المرحلة 3: بناء مستودعات PostgreSQL وربط حقن التبعيات (Repositories & DI Realignment)
- **الهدف:** استبدال كلاسات الـ InMemory بمستودعات فعلية تعتمد على `ApplicationIdentityDbContext` و EF Core.
- **المهام:**
  1. بناء مستودع الجلسات `PostgreSqlIdentitySessionStore` كبديل لـ `InMemoryIdentitySessionStore`.
  2. بناء مستودع الـ OTP `PostgreSqlOtpStore` كبديل لـ `InMemoryOtpStore`.
  3. بناء مستودع التزويد `PostgreSqlProvisioningRequestStore` كبديل لـ `InMemoryProvisioningRequestStore` (تطبيق **AD-022**).
  4. بناء مستودع الإثباتات `PostgreSqlVerificationProofStore`.
  5. تعديل [IdentityModuleExtensions.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Infrastructure/IdentityModuleExtensions.cs):
     - استخدام `identityBuilder.AddEntityFrameworkStores<ApplicationIdentityDbContext>()` للتعامل مع `AspNetUsers` الحقيقي.
     - تسجيل المستودعات الدائمة كـ `Scoped`.
     - إزالة شرط البيئة المقيد (`if (!environment.IsDevelopment()) throw...`).
- **الملفات المتأثرة:**
  - `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/Persistence/*`
  - `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/IdentityModuleExtensions.cs`
- **معايير القبول:** عمل موديول Identity بالكامل ضد قاعدة البيانات الحقيقية وتمرير جميع طلبات تسجيل الدخول والـ OTP والـ Refresh والتزويد بنجاح.

---

### المرحلة 4: خدمات الخلفية والاختبارات التوكيدية الشاملة (Workers & Integration Testing)
- **الهدف:** تفعيل خدمات التنظيف الدورية واختبار صمود المنظومة بالكامل بنسبة 100%.
- **المهام:**
  1. تحديث `IdentitySessionCleanupService` و `OtpCleanupService` لتعمل عبر الاستعلامات المباشرة ضد PostgreSQL وحذف السجلات المنتهية.
  2. تشغيل مجموعة اختبارات الوحدة الـ 58 والتأكد من نجاحها بالكامل.
  3. كتابة اختبارات تكاملية إضافية لاختبار تدوير الـ Refresh Token بعد إعادة تشغيل الـ Host، واختبار الـ Idempotency لعملية التزويد.
  4. فحص الـ Endpoints عبر Swagger / OpenAPI للتأكد من استقرار كافة المسارات.
- **الملفات المتأثرة:**
  - `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/IdentitySessionCleanupService.cs`
  - `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/OtpCleanupService.cs`
  - `Hamoola-Backend/Backend/tests/Hamoola.Identity.Tests/**/*`
- **معايير القبول:** اجتياز 100% من اختبارات موديول Identity، و0 Warnings، وبقاء الجلسات فعالة بعد إعادة تشغيل الخادم.

---

## 4. مصفوفة المخاطر والاعتماديات والقرارات المفتوحة

| المخاطرة / النقطة المفتوحة | الأثر التقني | الإجراء المعتمد في الخطة |
|---|---|---|
| **تعدد جلسات الأجهزة** | تحديد هل يُسمح للمستخدم بعدة أجهزة متزامنة. | **مفتوحة:** التصميم يدعم تعدد الجلسات بحرية ويسجل `DeviceId`، دون فرض قيد صلب في قاعدة البيانات. |
| **سياسة أرشفة الجلسات القديمة** | تضخم حجم جدول `user_sessions`. | **مفتوحة:** تنظيف الجلسات المنتهية والصريحة الحذف، وتأجيل قرار الأرشفة التاريخية لحين اعتماد سياسة الاحتفاظ. |
| **بوابة الرسائل النصية (SMS Gateway)** | وصول رسائل OTP للمستخدمين الفعليين. | الاستمرار في استخدام `LocalOtpDeliveryProvider` لبيئة التطوير والاختبار، مع عزل واجهة `IOtpDeliveryProvider` للربط المستقبلي. |

---

## 5. الخلاصة والتسليم

تم إعداد الوثيقتين وحفظهما رسمياً في مستودع المشروع:
1. **تقرير تحليل الوضع الحالي الشامل:** [docs/architecture/identity/reports/current-state-analysis.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/identity/reports/current-state-analysis.md)
2. **خطة التنفيذ الشاملة لموديول Identity (هذا الملف):** [docs/architecture/identity/implementation-plan.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/identity/implementation-plan.md)

- **التزام قاطع:** لم يتم تعديل أي سطر كود مصدري، ولم تُجرَ أي Migrations، ولم تنفذ أي عمليات Git.
- **العمل متوقف تماماً الآن وبانتظار مراجعتكم الكريمة وموافقتكم الصريحة للانتقال إلى مرحلة التنفيذ الفعلي.**

