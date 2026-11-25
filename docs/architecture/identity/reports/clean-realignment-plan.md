# خطة المواءمة المعمارية الشاملة لقاعدة بيانات Hamoola Development
## Hamoola Platform — Identity Database Clean Realignment Plan (`hamoola_dev`)

**تاريخ الخطة:** 24 نوفمبر 2026  
**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**الموديول المستهدف:** `Hamoola.Identity`  
**قاعدة البيانات المستهدفة:** `Hamoola Development` (`hamoola_dev` على المنفذ `5434`)  
**الحالة:** خطة تفصيلية مقترحة — بانتظار المراجعة والاعتماد الصريح (Awaiting Explicit Approval)  
**المرجع:** 
- تقرير الفحص الميداني: [`hamoola-development-database-verification.md`](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/identity/reports/hamoola-development-database-verification.md)
- المراجعة المعمارية النهائية للمرحلة الأولى: [`phase-01-final-architecture-review.md`](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/identity/reports/phase-01-final-architecture-review.md)
- القرارات المعمارية المعتمدة: `AD-001` إلى `AD-024`

---

## 1. الأهداف وسياق المهمة (Context & Objectives)

بناءً على اعتماد **الخيار (أ): المواءمة المعمارية وإعادة البناء النظيف (Clean Realignment)**، تهدف هذه الخطة إلى وضع خارطة طريق هندسية دقيقة لتوفيق سكيما `identity` في قاعدة بيانات التطوير المشتركة `hamoola_dev` مع نموذج ومواصفات موديول `Identity` المعتمدة حديثاً، وذلك دون المساس بأي موديول آخر (`user_management` تظل محفوظة ومستقلة تماماً).

### الأهداف الأساسية:
1. **تصفية الفجوات الهيكلية القديمة:** إزالة مخلفات التسميات القديمة والكيانات التي تم إلغاؤها معمارياً (مثل حقل `AccountType` في OTP).
2. **توحيد نمط التسمية في PostgreSQL:** الانتقال الكامل والدائم إلى نمط `snake_case` لكافة الجداول والأعمدة والفهارس في سكيما `identity`.
3. **تثبيت الجداول المستحدثة:** إدراج جدول `phone_lockouts` المستقل لحظر الهاتف المتصاعد، وتأمين حقول الـ Grace Period في رموز التجديد.
4. **تأطير الجداول الإضافية (`OtpSendLogs`, `PasswordRecoveries`, `PasswordRecoverySendLogs`):** تحليل مسؤولياتها وتضمينها بشكل هندسي سليم وموثق.
5. **اعتماد استراتيجية موحدة وتاريخ نظيف لـ `__EFMigrationsHistory`:** تخصيص جدول ترحيلات مستقل تحت `identity.__EFMigrationsHistory` يمثل ترحيلاً مرجعياً موحداً لكامل الفريق.

---

## 2. الوضع الحالي الفعلي لقاعدة `hamoola_dev` (Current State)

أثبت الفحص الحي للمحرك المحلي (على المنفذ `5434`) الحقائق التالية:
- **المخططات الموجودة:** `identity` (16 جدولاً)، `user_management` (10 جداول)، `public`.
- **حالة البيانات:** **جميع الجداول بلا استثناء فارغة تماماً (0 سجلات)**، مما يمنحنا فرصة هندسية لتطبيق المواءمة النظيفة بأمان تام بنسبة مخاطر فقدان بيانات = 0%.
- **جداول Identity القائمة حالياً في `hamoola_dev` (16 جدولاً):**
  - 7 جداول ASP.NET Identity: (`AspNetUsers`, `AspNetRoles`, `AspNetUserRoles`, `AspNetUserClaims`, `AspNetRoleClaims`, `AspNetUserLogins`, `AspNetUserTokens`).
  - 8 جداول مخصصة سابقة بنمط PascalCase: (`IdentitySessions`, `OtpChallenges`, `RefreshTokens`, `VerificationProofs`, `ProvisioningRequests`, `OtpSendLogs`, `PasswordRecoveries`, `PasswordRecoverySendLogs`).
  - جدول هجرة موديول الهوية: `identity.__EFMigrationsHistory` (يحمل ترحيلاً قديماً: `20261122004515_InitialIdentity`).

---

## 3. جدول المطابقة الشامل لكافة جداول سكيما `identity` (Reconciliation Matrix)

يوضح الجدول التالي القرار الهندسي الدقيق لكل جدول من الجداول الـ 16 الموجودة حالياً في `identity` داخل `hamoola_dev`:

| # | اسم الجدول الحالي في `hamoola_dev` | القرار الهندسي | الاسم المستهدف | الكيان / التكوين البرمجي المقابل | سبب ومبرر القرار المعماري |
|:---:|:---|:---:|:---|:---|:---|
| **1** | `AspNetUsers` | **إبقاء (Keep)** | `AspNetUsers` | `ApplicationUser` | جدول الهوية الموحد الأساسي؛ مطابق تماماً للنموذج، وفهارسه (`UserNameIndex`, `EmailIndex`) سليمة. |
| **2** | `AspNetRoles` | **إبقاء (Keep)** | `AspNetRoles` | `IdentityRole<Guid>` | جدول الأدوار الأمنية البرمجية؛ مطابق للمواصفات. |
| **3** | `AspNetUserRoles` | **إبقاء (Keep)** | `AspNetUserRoles` | `IdentityUserRole<Guid>` | جدول ربط المستخدمين بالأدوار (N:M)؛ مطابق. |
| **4** | `AspNetUserClaims` | **إبقاء (Keep)** | `AspNetUserClaims` | `IdentityUserClaim<Guid>` | جدول ادعاءات المستخدمين؛ مطابق. |
| **5** | `AspNetRoleClaims` | **إبقاء (Keep)** | `AspNetRoleClaims` | `IdentityRoleClaim<Guid>` | جدول ادعاءات الأدوار؛ مطابق. |
| **6** | `AspNetUserLogins` | **إبقاء (Keep)** | `AspNetUserLogins` | `IdentityUserLogin<Guid>` | جدول الارتباطات الخارجية؛ مطابق. |
| **7** | `AspNetUserTokens` | **إبقاء (Keep)** | `AspNetUserTokens` | `IdentityUserToken<Guid>` | جدول رموز إطار عمل ASP.NET Identity؛ مطابق. |
| **8** | `IdentitySessions` | **إعادة بناء** | `user_sessions` | `UserSession` / `UserSessionConfiguration` | التوافق مع نمط `snake_case`، وتثبيت الفهرس المفلتر `ix_user_sessions_user_id_active` للجلسات النشطة. |
| **9** | `OtpChallenges` | **إعادة بناء** | `otp_challenges` | `OtpChallenge` / `OtpChallengeConfiguration` | التوافق مع `snake_case`، **حذف عمود `AccountType` الملغى معمارياً (AD-020)**، استبدال `OtpDigest` بـ `code_hash` (SHA-256). |
| **10** | `RefreshTokens` | **إعادة بناء** | `refresh_tokens` | `RefreshToken` / `RefreshTokenConfiguration` | التوافق مع `snake_case`، دعم حقل `replaced_by_token_id` لنافذة السماح (Grace Period 30s) وعلاقة Cascade مع `user_sessions`. |
| **11** | `VerificationProofs` | **إعادة بناء** | `verification_proofs` | `VerificationProof` / `VerificationProofConfiguration` | التوافق مع `snake_case`، دعم جعل `encrypted_proof` قابلاً للقيم الفارغة (تطهير بعد الاستهلاك)، وفهرس فريد لـ `registration_binding_id`. |
| **12** | `ProvisioningRequests` | **إعادة بناء** | `provisioning_requests` | `ProvisioningRequest` / `ProvisioningRequestConfiguration` | التوافق مع `snake_case`، ربط المفتاح الأجنبي بـ `AspNetUsers(Id)`، وضمان عدم التكرار والتعافي المتقدم (AD-022). |
| **13** | *(غير موجود سابقاً)* | **إنشاء جديد** | `phone_lockouts` | `PhoneLockout` / `PhoneLockoutConfiguration` | **جديد:** تطبيق القرار المعماري المعتمد لفصل قفل الهاتف المتصاعد (15 دقيقة) عن قفل حساب المستخدم. |
| **14** | `OtpSendLogs` | **إعادة بناء مستهدفة** | `otp_send_logs` | `OtpSendLog` / تابع لـ `IOtpStore` | **ضروري جداً:** تتبع تردد إرسال رسائل الـ OTP لإنفاذ سياسة Rate Limiting ومنع الإغراق والاحتيال. |
| **15** | `PasswordRecoveries` | **إعادة بناء مستهدفة** | `password_recoveries` | `PasswordRecovery` / تابع لـ `IPasswordRecoveryStore` | **ضروري جداً:** إدارة دورة استعادة كلمة المرور المشفرة لضمان استمراريتها في PostgreSQL بعد إعادة التشغيل. |
| **16** | `PasswordRecoverySendLogs` | **إعادة بناء مستهدفة** | `password_recovery_send_logs` | تابع لـ `IPasswordRecoveryStore` | **ضروري جداً:** حماية مسار استعادة كلمة المرور من الإغراق بطلب رموز متكررة لنفس الهاتف (SMS Bombing). |
| **17** | `__EFMigrationsHistory` | **إعادة تهيئة** | `__EFMigrationsHistory` | سكيما `identity` | تسجيل الترحيل الجديد المعتمد وحذف السجل القديم لمنع تضارب تاريخ الترحيلات. |

---

## 4. التحليل المعماري للجداول الإضافية الثلاثة ومبررات الاحتفاظ بها

بناءً على التوجيه الصارم بعدم تجاهل أو حذف الجداول الثلاثة دون مبرر موثق:

### 1. جدول `otp_send_logs` (سجلات إرسال الـ OTP):
- **المسؤولية الوظيفية:** تسجيل التوقيت الزمني الدقيق لكل رسالة OTP يتم إرسالها لرقم هاتف محدد (`phone_number`, `sent_at_utc`).
- **الارتباط بالكود:** واجهة `IOtpStore` في `OtpContracts.cs` تتضمن صراحة:
  ```csharp
  Task<IReadOnlyList<DateTimeOffset>> GetSendTimesAsync(string phoneNumberE164, CancellationToken cancellationToken);
  Task RecordSendAsync(string phoneNumberE164, DateTimeOffset sentAtUtc, CancellationToken cancellationToken);
  ```
- **المبرر والقرار:** هذا الجدول هو المرجع الوحيد لحساب عدد الرسائل المرسلة خلال النافذة الزمنية (مثلاً: حد أقصى 3 رسائل كل 15 دقيقة أو 10 رسائل في الساعة). بدونه، لا يمكن لمستودع PostgreSQL المستديم معرفة تاريخ الإرسال لأن جدول `otp_challenges` يمثل التحدي الحالي فقط ولا يحتفظ بتاريخ الطوابع الزمنية لكل إعادة إرسال. **القرار: الاحتفاظ به وتضمينه كجدول مستديم بنمط `snake_case`.**

### 2. جدول `password_recoveries` (طلبات استعادة كلمة المرور):
- **المسؤولية الوظيفية:** تخزين طلبات استعادة كلمة المرور المشفرة ورموزها ونتائج التحقق منها (`PasswordRecoveryRecord`).
- **الارتباط بالكود:** واجهة `IPasswordRecoveryStore` وخدمة `PasswordManagementService` تتطلب حفظ:
  - `recovery_request_id` (PK, uuid)
  - `user_id` (FK to `AspNetUsers.Id`)
  - `phone_number` (varchar(20))
  - `otp_hash` (bytea)
  - `recovery_token_hash` (bytea, Unique)
  - `is_completed` (boolean)
  - `failed_attempts` (int)
  - `expires_at_utc` (timestamptz)
- **المبرر والقرار:** استعادة كلمة المرور ميزة أمنية رئيسية. إذا لم تُحفظ في PostgreSQL، فلن تعمل الميزة إلا في الذاكرة الحية المؤقتة وستبطل كافة الرموز فور إعادة تشغيل السيرفر. **القرار: الاحتفاظ به وتثبيته كجدول دائم في سكيما `identity`.**

### 3. جدول `password_recovery_send_logs` (سجلات إرسال استعادة كلمة المرور):
- **المسؤولية الوظيفية:** تتبع أوقات إرسال رسائل استعادة كلمة المرور لرقم الهاتف المستهدف.
- **الارتباط بالكود:** يدعم دوال `RecordSendAsync` و `GetSendTimesAsync` في `IPasswordRecoveryStore`.
- **المبرر والقرار:** منع استغلال مسار استعادة كلمة المرور في إزعاج المستخدم برسائل متكررة (SMS Bombing). **القرار: الاحتفاظ به إما كجدول مستقل `password_recovery_send_logs` أو توحيده كحقل `purpose` داخل `otp_send_logs`. التوصية الهندسية: إبقاؤه مستقلاً منعاً لتشابك سياسات الـ Rate Limiting بين التسجيل والاستعادة.**

---

## 5. استراتيجية معالجة تسمية الجداول (PascalCase vs snake_case)

1. **طبيعة محرك PostgreSQL:**
   - يعتبر محرك PostgreSQL التسميات غير المحاطة باقتباس (`Unquoted Identifiers`) حالة غير حساسة للأحرف وتتحول تلقائياً إلى أحرف صغيرة (`lowercase`).
   - استخدام PascalCase يجبر المطورين وأدوات إدارة قواعد البيانات على إحاطة كل جدول وعمود باقتباس مزدوج دائم (`"IdentitySessions"`, `"RefreshTokenExpiresAtUtc"`).
2. **المعيار الهندسي لمنصة حمولة:**
   - تم في وثائق المنصة والـ ADRs والتكوينات الحديثة اعتماد معيار **`snake_case`** في قواعد البيانات كمعيار موحد.
3. **قرار المواءمة:**
   - تطبيق `snake_case` على جميع الجداول المستحدثة والمعاد بناؤها في `identity`:
     `otp_challenges`, `phone_lockouts`, `verification_proofs`, `provisioning_requests`, `user_sessions`, `refresh_tokens`, `otp_send_logs`, `password_recoveries`, `password_recovery_send_logs`.
   - الإبقاء على تسميات جداول ASP.NET Identity الأساسية كما هي (`AspNetUsers`, `AspNetRoles`, إلخ) لتوافقها التام مع مكتبة `Microsoft.AspNetCore.Identity.EntityFrameworkCore` الافتراضية وتجنب أي تعقيد غير ضروري.

---

## 6. استراتيجية موقع وتاريخ `__EFMigrationsHistory`

1. **الاستراتيجية المعتمدة (Isolated Schema History):**
   - يُلزم كل موديول بامتلاك جدول ترحيلات مستقل داخل السكيما الخاصة به:
     `identity.__EFMigrationsHistory` لموديول الهوية.
     `user_management.__EFMigrationsHistory` لموديول إدارة المستخدمين.
   - يتم ضبط ذلك برمجياً في تكوين الـ DbContext عبر:
     ```csharp
     x.MigrationsHistoryTable("__EFMigrationsHistory", "identity");
     ```
2. **معالجة الترحيل السابق في `hamoola_dev`:**
   - السجل القديم `20261122004515_InitialIdentity` يمثل بنية سابقة غير متطابقة.
   - في خطة المواءمة النظيفة، يتم تصفير هذا السجل وتسجيل الترحيل المرجعي الجديد الموحد (مثلاً: `20261124000000_InitialIdentityPersistentStores`)، ليكون هذا الترحيل هو نقطة البداية الصلبة لكافة أعضاء الفريق.

---

## 7. التصميم النهائي المقترح للمخطط الفيزيائي في سكيما `identity`

```mermaid
erDiagram
    AspNetUsers ||--o{ user_sessions : "user_id -> Id (Cascade)"
    user_sessions ||--o{ refresh_tokens : "session_id -> id (Cascade)"
    AspNetUsers ||--o{ provisioning_requests : "identity_user_id -> Id (Cascade)"
    AspNetUsers ||--o{ password_recoveries : "user_id -> Id (Cascade)"

    otp_challenges {
        uuid id PK
        varchar phone_number
        varchar code_hash
        timestamptz expires_at_utc
        integer attempt_count
        boolean is_consumed
        timestamptz consumed_at_utc
        timestamptz created_at_utc
    }

    phone_lockouts {
        varchar phone_number PK
        integer lockout_level
        timestamptz locked_until_utc
        timestamptz created_at_utc
        timestamptz updated_at_utc
    }

    otp_send_logs {
        uuid id PK
        varchar phone_number
        timestamptz sent_at_utc
    }

    verification_proofs {
        uuid id PK
        uuid registration_binding_id UK
        varchar phone_number_e164
        bytea encrypted_proof "Nullable"
        varchar proof_digest
        varchar key_version
        boolean is_consumed
        timestamptz expires_at_utc
        timestamptz consumed_at_utc
        timestamptz created_at_utc
    }

    provisioning_requests {
        uuid provisioning_request_id PK
        uuid registration_binding_id UK
        uuid identity_user_id FK
        bytea request_fingerprint
        varchar phone_number_e164
        timestamptz created_at_utc
    }

    user_sessions {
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
        varchar revoke_reason
    }

    refresh_tokens {
        uuid id PK
        uuid session_id FK
        bytea token_hash UK
        uuid token_family_id
        uuid replaced_by_token_id "Nullable - Grace Period"
        boolean is_revoked
        timestamptz created_at_utc
        timestamptz expires_at_utc
        timestamptz revoked_at_utc
    }

    password_recoveries {
        uuid id PK
        uuid user_id FK
        varchar phone_number
        bytea recovery_token_hash UK
        boolean can_verify_otp
        integer failed_attempts
        boolean is_completed
        timestamptz created_at_utc
        timestamptz expires_at_utc
    }

    password_recovery_send_logs {
        uuid id PK
        varchar phone_number
        timestamptz sent_at_utc
    }
```

---

## 8. مخاطر إعادة البناء وإجراءات الحماية والتحقق (Risk & Safeguards)

حتى مع تأكيد خلو كافة الجداول من البيانات (0 سجلات)، تلتزم خطتنا بأعلى معايير الأمان المتبعة في المؤسسات:

### إجراءات الحماية الإلزامية قبل أي تعديل:
1. **أخذ نسخة احتياطية كاملة مسبقة (Pre-Realignment Snapshot):**
   - تصدير نسخة DDL كاملة لقاعدة `hamoola_dev` وحفظها في ملف:
     `docs/architecture/identity/backports/hamoola_dev_pre_realignment_backup.sql`.
2. **عزل مخطط `user_management` تماماً (Strict Schema Isolation):**
   - حظر أي استعلامات أو عمليات DDL تطال سكيما `user_management` أو جدول ترحيلاتها.
3. **تنفيذ التعديلات داخل Transaction ذرية واحدة (ACID Guard):**
   - تنفيذ خطوات حذف الجداول القديمة وإعادة بناء الجداول المستهدفة داخل `BEGIN ... COMMIT` لضمان التراجع الفوري الشامل في حال حدوث أي خطأ عابر.

---

## 9. خطة التنفيذ المرتبة خطوة بخطوة (Step-by-Step Execution Plan)

عند صدور الموافقة الصريحة للبدء، سيتم تنفيذ المواءمة بالترتيب الهندسي الصارم التالي:

- **المرحلة 1: التجهيز البرمجي للكيانات الإضافية:**
  - إضافة كيانات وتكوينات `OtpSendLog`, `PasswordRecovery`, `PasswordRecoverySendLog` بنمط `snake_case` إلى جانب الكيانات الستة المنفذة في المرحلة الأولى.
  - ضبط استهداف جدول الترحيلات في سكيما `identity` داخل `ApplicationIdentityDbContext`:
    ```csharp
    optionsBuilder.UseNpgsql(connStr, b => b.MigrationsHistoryTable("__EFMigrationsHistory", "identity"));
    ```
- **المرحلة 2: النسخ الاحتياطي لقاعدة `hamoola_dev`:**
  - تصدير سكريبت الحفظ الاحتياطي لحاوية `hamoola-dev-pg`.
- **المرحلة 3: تنظيف جداول PascalCase القديمة في `identity`:**
  - تنفيذ سكريبت تنظيف آمن يسقط الجداول الـ 8 القديمة وجدول `identity.__EFMigrationsHistory` فقط داخل معالمة واحدة.
- **المرحلة 4: توليد وتطبيق ترحيل EF Core الموحد:**
  - توليد ترحيل موحد ونظيف يثبت الجداول التسعة المستحدثة بجانب جداول `AspNet*` السبعة.
  - تطبيق الترحيل عبر `dotnet ef database update`.
- **المرحلة 5: التحقق الشامل:**
  - استعلام الجداول والفهارس في PostgreSQL والتأكد من وجود الجداول الـ 16 الجديدة بالكامل بنمط `snake_case`.
  - تشغيل كامل حزمة الاختبارات الآلية (Unit & Architecture Tests) والتأكد من نجاحها 100%.

---

## 10. إشعار التوقف وبوابة المراجعة (Stage-Gate Hold)

- **تم إعداد الخطة التفصيلية للتحليل والمواءمة فقط دون تعديل الكود أو قاعدة البيانات.**
- **نحن متوقفون هنا بالكامل بانتظار مراجعتكم واعتمادكم الصريح لهذه الخطة قبل البدء في أي خطوة تنفيذية.**

