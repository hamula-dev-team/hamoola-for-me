# تقرير التحليل المعماري والأثر التقني لقواعد البيانات وتكامل الموديولات
## Deep Technical & Architectural Impact Analysis: Database Schemas & Cross-Module Architecture
**المنصة:** منصة حمولة للخدمات اللوجستية (Hamoola Platform)  
**المرجع:** وثيقة القرارات المعتمدة الموحدة `approved-product-and-system-decisions.md` (V1 — 24 نوفمبر 2026)  
**النطاق:** `identity` – `user_management` – `administration` – `BuildingBlocks` – `Hamoola.API`  
**قاعدة البيانات المستهدفة:** PostgreSQL 18  
**إعداد:** Agent F — Database & Cross-Module Architecture Specialist  
**التاريخ:** 24 نوفمبر 2026  

---

## 1. الملخص التنفيذي (Executive Summary)

أجرينا فحصاً شاملاً وتدقيقاً بنيوياً ومقارنة تفصيلية بين القرارات المعتمدة في وثيقة القرارات الموحدة V1 وبين كود ومخططات وقواعد بيانات منصة حمولة الحالية (`Backend/.NET 10 Modular Monolith` و `PostgreSQL 18`).

### أهم النتائج المعمارية (Key Architectural Findings):
1. **استمرار الاعتماد على التخزين المؤقت في الذاكرة (In-Memory Stores) في ميزات حرجة:**
   - جلسات التسجيل وتحديات OTP وإثباتات التحقق (`IOtpStore`, `IVerificationProofStore`, `IRegistrationStore`) تعمل كلياً أو جزئياً عبر مخازن In-Memory في الذاكرة، مما يعرض العمليات للتطاير عند إعادة تشغيل السيرفر بالمخالفة للقرار **DEC-REG-02**.
   - مخزن استعادة كلمة المرور (`IPasswordRecoveryStore`) يعمل كـ `InMemoryPasswordRecoveryStore` دون أي تمثيل في PostgreSQL بالمخالفة للقرار **DEC-PASS-01**.
   - سجلات الموظفين الإداريين (`IAdminEmployeeStore`) تعمل كـ `InMemoryAdminEmployeeStore` داخل موديول `Identity` بدلاً من جدول مستديم في موديول الإدارة بالمخالفة للقرار **DEC-ADM-02**.
2. **غياب كامل لهياكل تتبع الأجهزة الموثوقة (Trusted Devices) والجلسة الواحدة:**
   - لا يوجد أي جدول للأجهزة الموثوقة (`identity.trusted_devices`)، مما يعطل القرارات **DEC-DEV-01** و **DEC-DEV-02** و **DEC-DEV-03** و **DEC-DEV-05**.
   - جدول الجلسات الحالي (`identity.sessions`) لا يحتوي على معرف الجهاز (`device_id`) ولا يفرض قيد الجلسة النشطة الواحدة للحساب.
3. **تضارب جوهري في تعديل الملف الشخصي بعد الاعتماد (Profile Overwrite vs. Versioning):**
   - الكود الحالي في `UserProfileApplicationService.UpdateMyProfileAsync` يقوم بالكتابة المباشرة وتعديل بيانات الملف المعتمد في مكانه، مما يمسح البيانات السابقة المعتمدة. هذا يتناقض مباشرة مع القرار **DEC-KYC-03** والقرار المصحح **SUP-06** اللذين يفرضان الاحتفاظ بالنسخة المعتمدة فعالة وحفظ التعديلات كنسخة مستقلة قيد المراجعة (`PendingReview`).
4. **غياب منظومة المسودات المركزية والمرفقات المؤقتة:**
   - لا توجد جداول في `user_management` للمسودات (`drafts`) أو المرفقات المؤقتة (`temporary_attachments`) المطلوبة في القرارين **DEC-DFT-03** و **DEC-DFT-04**.
5. **فجوة في شمولية سجلات التدقيق الإداري (Audit Logging Gap):**
   - قرارات مراجعة التوثيق (`VerificationEvents`) وقرارات تعليق/إعادة تفعيل الحسابات (`DisableAccount`/`ReactivateAccount`) لا تسجل في `administration.audit_logs` بالمخالفة للقرارين **DEC-KYC-01** و **DEC-ADM-01**.
6. **انتهاك نمط محدد الخدمات (Service Locator Anti-Pattern) في `/api/me`:**
   - مسار `/api/me` في `Hamoola.API/Program.cs` يستخدم `serviceProvider.GetService<T>()` لجلب `IIdentityRoleAssignments`, `UserManager<ApplicationUser>`, `IAdminEmployeeStore`، متجاوزاً حدود الموديولات وحقن التبعيات النظيف.

---

## 2. مصفوفة تصنيف القرارات المعتمدة ومطابقتها للكود وقاعدة البيانات
*(Approved Decisions Classification & Compliance Matrix)*

تم تصنيف كافة القرارات ذات الأثر على قاعدة البيانات وتكامل الموديولات وفق الفئات المعتمدة:
- **Implemented & Verified:** منفذة ومحققة ومختبرة في الكود وقاعدة البيانات.
- **Implemented, Not Verified:** منشأة في قاعدة البيانات أو الكود لكن غير مفعلة أو غير مختبرة في البيئة التشغيلية.
- **Partial:** منفذة جزئياً (مثل وجود المنطق في الذاكرة وغيابه من قاعدة البيانات، أو نقص أعمدة وقيود).
- **Missing:** مفقودة تماماً وتتطلب تصميماً وتنفيذاً من الصفر.
- **Conflicting:** يوجد كود حالي يتعارض صراحة مع نص القرار المعتمد ويجب تعديله.
- **Pending Technical Design:** مسألة معمارية معلقة تتطلب اعتماد تفاصيلها قبل التنفيذ البرمجي.

| المعرف | القرار المعتمد | الموديول المعني | التصنيف المعماري | الوضع الحالي في الكود و PostgreSQL |
| :--- | :--- | :--- | :--- | :--- |
| **DEC-ACC-01** | أنواع الحسابات المعتمدة (4 أنواع خارجية) | `UserManagement` / `Identity` | **Implemented & Verified** | الحقل `account_type` موجود في `user_management.user_profiles`، ولا يمثل Role إدارياً في Identity. |
| **DEC-ACC-02** | فرادة رقم الهاتف والحساب الواحد | `Identity` / `UserManagement` | **Implemented & Verified** | قيد الفرادة محقق على `identity."AspNetUsers".PhoneNumber` وعلى `user_management.user_profiles.UserId` (1:1). |
| **DEC-REG-01** | أسبقية التحقق بالـ OTP على إنشاء الحساب | `Identity` / `UserManagement` | **Implemented & Verified** | مسار التسجيل يمر بـ `IIdentityRegistrationOtp` ثم `IIdentityAccountProvisioning` ولا يُنشأ الحساب قبل التحقق. |
| **DEC-REG-02** | استمرارية التسجيل والـ OTP في PostgreSQL | `Identity` / `UserManagement` | **Partial** | جداول `identity.otp_challenges` و `identity.registration_sessions` منشأة بـ EF Core، لكن المسجلات في DI لا تزال `InMemoryOtpStore` و `InMemoryVerificationProofStore` و `InMemoryRegistrationStore`! |
| **DEC-REG-03** | مدد وصلاحيات التسجيل و OTP والمحاولات | `Identity` | **Implemented & Verified** | مضبوطة برمجياً ومحققة في الذاكرة، ينقصها استمرار الحالة بين عمليات إعادة التشغيل. |
| **DEC-REG-04** | تشفير OTP كـ HMAC-SHA256 وتحديد المعدل | `Identity` / `API` | **Implemented & Verified** | الرمز يُحفظ كـ Hash، ومحددات المعدل مفعلة في `Program.cs`. |
| **DEC-DEV-01** | الفصل بين الجهاز الموثوق والجلسة النشطة (جلسة واحدة) | `Identity` | **Missing** | لا يوجد جدول `trusted_devices`، وجدول `sessions` لا يحوي `device_id` ولا يفرض قيد الجلسة الواحدة. |
| **DEC-DEV-02** | تسجيل الدخول من جهاز غير موثوق عبر OTP | `Identity` | **Missing** | تسجيل الدخول الحالي يقتصر على الهاتف وكلمة المرور دون أي تحقق من هوية الجهاز أو إطلاق تحدي OTP للجهاز الجديد. |
| **DEC-DEV-03** | الانتقال بين الأجهزة الموثوقة دون OTP وإلغاء الجلسة السابقة | `Identity` | **Missing** | آلية تدوير وثقة الأجهزة غير مبرمجة في طبقة المصادقة. |
| **DEC-DEV-04** | شاشة وإدارة الأجهزة والجلسات | All Frontends / `Identity` | **Missing** | لا توجد Endpoints لإدارة الأجهزة، إلغاء الثقة، أو تسجيل الخروج عن بعد في Backend. |
| **DEC-DEV-05** | الجهاز الرئيسي وضوابط حمايته | `Identity` | **Missing** | لا يوجد تمثيل للجهاز الرئيسي `is_primary` ولا توجد ضوابط لمنع حذف آخر جهاز. |
| **DEC-PASS-01** | استعادة كلمة المرور وتغييرها مع إلغاء الجلسات | `Identity` | **Partial** | الـ Endpoints موجودة، لكنها تعتمد كلياً على `InMemoryPasswordRecoveryStore` بدون جداول PostgreSQL مستديمة. |
| **DEC-DFT-03** | المزامنة المركزية للمسودات والمرفقات المؤقتة | `UserManagement` / DB | **Missing** | لا توجد جداول `user_management.drafts` أو `user_management.temporary_attachments`. |
| **DEC-DFT-04** | تحويل المسودة لطلب توثيق رسمي ونقل المرفقات | `UserManagement` | **Missing** | التوثيق الحالي يفترض وجود البيانات في البروفايل مباشرة دون مسار تحويل مسودة أو إدارة مرفقات مؤقتة. |
| **DEC-KYC-01** | صلاحيات المراجعة وتسجيل كافة القرارات في Audit Logs | `Administration` / `UserManagement` | **Partial** | الصلاحيات محققة بسياسات Authorization، لكن قرارات المراجعة لا تُرسل إلى `administration.audit_logs`. |
| **DEC-KYC-02** | قفل التعديل أثناء المراجعة وحالات الطلب | `UserManagement` | **Partial** | التحقق من القفل أثناء `Submitted` موجود، لكن فتح الحقول المستوضحة فقط (`ClarificationRequested`) يحتاج تدقيقاً إضافياً. |
| **DEC-KYC-03** | تعديل البيانات بعد الاعتماد (Versioning) | `UserManagement` / DB | **Conflicting** | الكود الحالي يكتب فوق الملف المعتمد مباشرة بدلاً من إنشاء نسخة قيد المراجعة والاحتفاظ بالنسخة المعتمدة فعالة. |
| **DEC-KYC-04** | إعادة التقديم بعد الرفض والاحتفاظ بالتاريخ | `UserManagement` | **Implemented & Verified** | محقق عبر `verification_cases` وجدول الأحداث `verification_events` بنظام الـ Submissions المتتابعة. |
| **DEC-KYC-05** | الفصل التام بين رفض التوثيق وتعطيل الحساب | `Identity` / `UserManagement` | **Implemented & Verified** | حالة الحساب `IsEnabled` في Identity مستقلة تماماً عن حالة التوثيق في UserManagement. |
| **DEC-ADM-01** | تعليق الحساب وإعادة تفعيله وتوثيقه في Audit Logs | `Administration` / `Identity` | **Partial** | تعطيل الحساب وإلغاء الجلسات منجز داخل `AccountSecurityService`، لكنه غير مربوط بـ Audit Logs الإدارية. |
| **DEC-ADM-02** | إدارة حسابات الموظفين وتخزينهم المستديم في DB | `Administration` / `Identity` | **Conflicting** | الموظفون يُحفظون في `InMemoryAdminEmployeeStore` بموديول `Identity` بدلاً من جدول مستديم `administration.employees`! |
| **PEND-01** | استرداد الحساب الإداري عند فقدان الهاتف والجهاز | `Identity` / `Administration` | **Pending Technical Design** | مسألة معلقة تتطلب اعتماد إجراءات التحقق الإداري الميداني. |
| **PEND-02** | سياسة حل تعارض المسودات متزامنة التعديل | `UserManagement` | **Pending Technical Design** | مسألة معلقة تتطلب اعتماد آلية `Last-Write-Wins` أو `Version-Check`. |
| **PEND-03** | سياسة الحذف الدوري للمسودات المهجورة | `UserManagement` | **Pending Technical Design** | مسألة معلقة لتحديد عمر الاحتفاظ بالمسودات غير المكتملة. |

---

## 3. التحليل التفصيلي لمخططات PostgreSQL 18 وتعديلات EF Core
*(Detailed PostgreSQL 18 Schema Impact & EF Core Specifications)*

### 3.1 موديول الهوية (`Hamoola.Identity` — Schema: `identity`)

#### أ) تعزيز جدول تحديات OTP (`identity.otp_challenges`):
- **الهدف:** استيعاب أغراض الـ OTP المتعددة (تسجيل، دخول جهاز غير موثوق، استعادة كلمة المرور، تغيير الهاتف) ودعم قيود إعادة الإرسال (DEC-REG-02, DEC-REG-03, DEC-DEV-02, DEC-PASS-01).
- **التعديلات الهيكلية المطلوبة:**
  ```sql
  ALTER TABLE identity.otp_challenges 
      ADD COLUMN IF NOT EXISTS purpose character varying(50) NOT NULL DEFAULT 'Registration',
      ADD COLUMN IF NOT EXISTS registration_binding_id uuid NULL,
      ADD COLUMN IF NOT EXISTS resend_available_at_utc timestamp with time zone NULL,
      ADD COLUMN IF NOT EXISTS resend_count integer NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS max_attempts integer NOT NULL DEFAULT 5;

  CREATE INDEX IF NOT EXISTS ix_otp_challenges_reg_binding 
      ON identity.otp_challenges (registration_binding_id) 
      WHERE registration_binding_id IS NOT NULL;

  CREATE INDEX IF NOT EXISTS ix_otp_challenges_phone_purpose 
      ON identity.otp_challenges (phone_number, purpose, is_used);
  ```

#### ب) تعزيز جدول جلسات التسجيل (`identity.registration_sessions`):
- **الهدف:** الانتقال الكامل من `InMemoryRegistrationStore` إلى التخزين المستديم في PostgreSQL (DEC-REG-02).
- **التعديلات الهيكلية المطلوبة:**
  ```sql
  ALTER TABLE identity.registration_sessions 
      ADD COLUMN IF NOT EXISTS registration_binding_id uuid NOT NULL DEFAULT gen_random_uuid(),
      ADD COLUMN IF NOT EXISTS idempotency_key uuid NULL,
      ADD COLUMN IF NOT EXISTS request_fingerprint character varying(128) NULL,
      ADD COLUMN IF NOT EXISTS encrypted_verification_proof bytea NULL,
      ADD COLUMN IF NOT EXISTS proof_expires_at_utc timestamp with time zone NULL,
      ADD COLUMN IF NOT EXISTS completed_at_utc timestamp with time zone NULL;

  CREATE UNIQUE INDEX IF NOT EXISTS uq_registration_sessions_binding_id 
      ON identity.registration_sessions (registration_binding_id);

  CREATE INDEX IF NOT EXISTS ix_registration_sessions_idempotency 
      ON identity.registration_sessions (idempotency_key) 
      WHERE idempotency_key IS NOT NULL;
  ```

#### ج) جدول طلبات استعادة كلمة المرور الجديد (`identity.password_recovery_requests`):
- **الهدف:** إلغاء `InMemoryPasswordRecoveryStore` وتخزين طلبات الاستعادة بشكل آمن ومستديم (DEC-PASS-01).
- **مخطط الجدول والـ DDL:**
  ```sql
  CREATE TABLE IF NOT EXISTS identity.password_recovery_requests (
      id uuid NOT NULL,
      user_id uuid NOT NULL,
      phone_number character varying(20) NOT NULL,
      otp_challenge_id uuid NULL,
      recovery_token_hash bytea NOT NULL,
      created_at_utc timestamp with time zone NOT NULL,
      expires_at_utc timestamp with time zone NOT NULL,
      used_at_utc timestamp with time zone NULL,
      is_completed boolean NOT NULL DEFAULT false,
      CONSTRAINT pk_password_recovery_requests PRIMARY KEY (id),
      CONSTRAINT fk_pwd_recovery_user FOREIGN KEY (user_id) 
          REFERENCES identity."AspNetUsers" ("Id") ON DELETE CASCADE,
      CONSTRAINT fk_pwd_recovery_otp FOREIGN KEY (otp_challenge_id) 
          REFERENCES identity.otp_challenges ("Id") ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS ix_pwd_recovery_user_id 
      ON identity.password_recovery_requests (user_id);
  CREATE UNIQUE INDEX IF NOT EXISTS uq_pwd_recovery_token_hash 
      ON identity.password_recovery_requests (recovery_token_hash);
  ```

#### د) جدول الأجهزة الموثوقة الجديد (`identity.trusted_devices`):
- **الهدف:** تحقيق الفصل المعماري التام بين الجهاز الموثوق والجلسة، وتتبع الجهاز الرئيسي، وحماية الأجهزة من الحذف التعسفي (DEC-DEV-01, DEC-DEV-02, DEC-DEV-03, DEC-DEV-05).
- **مخطط الجدول والـ DDL:**
  ```sql
  CREATE TABLE IF NOT EXISTS identity.trusted_devices (
      id uuid NOT NULL,
      user_id uuid NOT NULL,
      device_identifier character varying(128) NOT NULL,
      device_name character varying(150) NOT NULL,
      device_type character varying(50) NOT NULL,
      is_primary boolean NOT NULL DEFAULT false,
      is_trusted boolean NOT NULL DEFAULT true,
      trusted_at_utc timestamp with time zone NOT NULL,
      trust_expires_at_utc timestamp with time zone NOT NULL,
      last_used_at_utc timestamp with time zone NOT NULL,
      last_ip_address character varying(50) NULL,
      revoked_at_utc timestamp with time zone NULL,
      revocation_reason character varying(256) NULL,
      CONSTRAINT pk_trusted_devices PRIMARY KEY (id),
      CONSTRAINT fk_trusted_devices_user FOREIGN KEY (user_id) 
          REFERENCES identity."AspNetUsers" ("Id") ON DELETE CASCADE
  );

  -- قيد فرادة الجهاز للمستخدم الواحد إذا لم يكن ملغياً
  CREATE UNIQUE INDEX IF NOT EXISTS uq_trusted_devices_user_identifier 
      ON identity.trusted_devices (user_id, device_identifier) 
      WHERE revoked_at_utc IS NULL;

  -- قيد حاسم: جهاز رئيسي واحد فقط لكل حساب نشط (DEC-DEV-05)
  CREATE UNIQUE INDEX IF NOT EXISTS uq_trusted_devices_single_primary 
      ON identity.trusted_devices (user_id) 
      WHERE is_primary = true AND revoked_at_utc IS NULL;

  CREATE INDEX IF NOT EXISTS ix_trusted_devices_user_id 
      ON identity.trusted_devices (user_id);
  ```

#### هـ) تعديل جدول الجلسات (`identity.sessions`) وفرض الجلسة الواحدة:
- **الهدف:** ربط الجلسة بالجهاز الموثوق وفرض قيد الجلسة النشطة الواحدة للحساب في قاعدة البيانات (DEC-DEV-01).
- **التعديلات الهيكلية المطلوبة:**
  ```sql
  ALTER TABLE identity.sessions 
      ADD COLUMN IF NOT EXISTS device_id uuid NULL,
      ADD COLUMN IF NOT EXISTS device_name character varying(150) NULL,
      ADD COLUMN IF NOT EXISTS ip_address character varying(50) NULL,
      ADD COLUMN IF NOT EXISTS user_agent character varying(500) NULL;

  -- قيد المفتاح الأجنبي داخل نفس المخطط
  ALTER TABLE identity.sessions 
      ADD CONSTRAINT fk_sessions_trusted_device FOREIGN KEY (device_id) 
      REFERENCES identity.trusted_devices (id) ON DELETE RESTRICT;

  -- قيد فرادة الجلسة النشطة: لا يجوز وجود أكثر من جلسة واحدة غير ملغاة للمستخدم في أي لحظة (DEC-DEV-01)
  CREATE UNIQUE INDEX IF NOT EXISTS uq_sessions_single_active_session 
      ON identity.sessions (user_id) 
      WHERE revoked_at_utc IS NULL;

  CREATE INDEX IF NOT EXISTS ix_sessions_device_id 
      ON identity.sessions (device_id);
  ```

---

### 3.2 موديول إدارة المستخدمين (`Hamoola.UserManagement` — Schema: `user_management`)

#### أ) جدول إصدارات وتاريخ الملف الشخصي (`user_management.profile_versions`):
- **الهدف:** تطبيق القرار **DEC-KYC-03** والمصحح **SUP-06**؛ حفظ النسخة المعتمدة فعالة، وحفظ أي تعديلات جديدة كنسخة منفصلة قيد المراجعة دون المساس بالبيانات المعتمدة السابقة.
- **مخطط الجدول والـ DDL:**
  ```sql
  CREATE TABLE IF NOT EXISTS user_management.profile_versions (
      id uuid NOT NULL,
      user_profile_id uuid NOT NULL,
      user_id uuid NOT NULL,
      version_number integer NOT NULL,
      status character varying(50) NOT NULL, -- ActiveApproved, PendingReview, Rejected, Superseded
      full_name character varying(200) NOT NULL,
      identity_data_json jsonb NULL,
      profile_details_json jsonb NOT NULL, -- بيانات الكيان التجاري أو السائق أو المكتب
      submitted_at_utc timestamp with time zone NOT NULL,
      reviewed_at_utc timestamp with time zone NULL,
      reviewed_by_user_id uuid NULL,
      review_public_notes text NULL,
      review_internal_reason character varying(1000) NULL,
      CONSTRAINT pk_profile_versions PRIMARY KEY (id),
      CONSTRAINT fk_profile_versions_profile FOREIGN KEY (user_profile_id) 
          REFERENCES user_management.user_profiles (id) ON DELETE CASCADE
  );

  CREATE UNIQUE INDEX IF NOT EXISTS uq_profile_versions_profile_number 
      ON user_management.profile_versions (user_profile_id, version_number);

  -- منع تقديم أكثر من تعديل واحد قيد المراجعة في نفس الوقت لنفس الملف
  CREATE UNIQUE INDEX IF NOT EXISTS uq_profile_versions_single_pending 
      ON user_management.profile_versions (user_profile_id) 
      WHERE status = 'PendingReview';

  CREATE INDEX IF NOT EXISTS ix_profile_versions_user_id 
      ON user_management.profile_versions (user_id);
  ```

#### ب) جدول المسودات المركزية (`user_management.drafts`):
- **الهدف:** تطبيق القرار **DEC-DFT-03** لحفظ المسودات السحابية ومزامنتها عبر الأجهزة.
- **مخطط الجدول والـ DDL:**
  ```sql
  CREATE TABLE IF NOT EXISTS user_management.drafts (
      id uuid NOT NULL,
      user_id uuid NOT NULL,
      draft_type character varying(50) NOT NULL, -- ProfileCompletion, TransportRequest, VehicleData
      payload_json jsonb NOT NULL,
      client_version integer NOT NULL DEFAULT 1,
      created_at_utc timestamp with time zone NOT NULL,
      updated_at_utc timestamp with time zone NOT NULL,
      CONSTRAINT pk_drafts PRIMARY KEY (id)
  );

  -- مسودة واحدة نشطة من كل نوع لكل مستخدم
  CREATE UNIQUE INDEX IF NOT EXISTS uq_drafts_user_type 
      ON user_management.drafts (user_id, draft_type);

  CREATE INDEX IF NOT EXISTS ix_drafts_user_id 
      ON user_management.drafts (user_id);
  ```

#### ج) جدول المرفقات المؤقتة للمسودات (`user_management.temporary_attachments`):
- **الهدف:** تطبيق القرارين **DEC-DFT-03** و **DEC-DFT-04** لعزل الملفات المؤقتة غير المعتمدة قبل إرسال طلب التوثيق الرسمي.
- **مخطط الجدول والـ DDL:**
  ```sql
  CREATE TABLE IF NOT EXISTS user_management.temporary_attachments (
      id uuid NOT NULL,
      draft_id uuid NOT NULL,
      user_id uuid NOT NULL,
      attachment_type character varying(50) NOT NULL,
      file_name character varying(260) NOT NULL,
      content_type character varying(100) NOT NULL,
      storage_path character varying(500) NOT NULL,
      file_size_bytes bigint NOT NULL,
      uploaded_at_utc timestamp with time zone NOT NULL,
      expires_at_utc timestamp with time zone NOT NULL,
      CONSTRAINT pk_temporary_attachments PRIMARY KEY (id),
      CONSTRAINT fk_temp_attachments_draft FOREIGN KEY (draft_id) 
          REFERENCES user_management.drafts (id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS ix_temp_attachments_draft_id 
      ON user_management.temporary_attachments (draft_id);
  CREATE INDEX IF NOT EXISTS ix_temp_attachments_user_id 
      ON user_management.temporary_attachments (user_id);
  CREATE INDEX IF NOT EXISTS ix_temp_attachments_expiry 
      ON user_management.temporary_attachments (expires_at_utc);
  ```

---

### 3.3 موديول الإدارة (`Hamoola.Administration` — Schema: `administration`)

#### أ) جدول الموظفين الإداريين المستديم (`administration.employees`):
- **الهدف:** تطبيق القرار **DEC-ADM-02** ونقل سجلات الموظفين من `InMemoryAdminEmployeeStore` بموديول الهوية إلى التخزين الدائم في موديول الإدارة.
- **مخطط الجدول والـ DDL:**
  ```sql
  CREATE TABLE IF NOT EXISTS administration.employees (
      id uuid NOT NULL,
      user_id uuid NOT NULL, -- Logical Reference to identity."AspNetUsers".Id (No cross-schema FK)
      phone_number character varying(20) NOT NULL,
      full_name character varying(200) NOT NULL,
      role character varying(100) NOT NULL, -- Admin, VerificationReviewer, Support, FinanceAdmin
      is_active boolean NOT NULL DEFAULT true,
      created_by_user_id uuid NOT NULL,
      created_at_utc timestamp with time zone NOT NULL,
      updated_at_utc timestamp with time zone NOT NULL,
      CONSTRAINT pk_employees PRIMARY KEY (id)
  );

  CREATE UNIQUE INDEX IF NOT EXISTS uq_employees_user_id 
      ON administration.employees (user_id);
  CREATE UNIQUE INDEX IF NOT EXISTS uq_employees_phone_number 
      ON administration.employees (phone_number);
  CREATE INDEX IF NOT EXISTS ix_employees_role 
      ON administration.employees (role);
  CREATE INDEX IF NOT EXISTS ix_employees_created_by 
      ON administration.employees (created_by_user_id);
  ```

#### ب) توسيع تغطية سجلات التدقيق الإداري (`administration.audit_logs`):
- **الهدف:** تطبيق القرارين **DEC-KYC-01** و **DEC-ADM-01** لتسجيل قرارات التوثيق وتعليق الحسابات وإغلاق الأمان.
- جدول `administration.audit_logs` الحالي ممتاز البنية، والتوسيع المطلوب يكمن في تغطية الأحداث وفهرسة الـ Metadata:
  ```sql
  -- فهرس GIN للبحث السريع في البيانات الوصفية الغنية
  CREATE INDEX IF NOT EXISTS ix_audit_logs_metadata_gin 
      ON administration.audit_logs USING gin (metadata_json);

  -- فهرس مركب للبحث بالعملية والتاريخ
  CREATE INDEX IF NOT EXISTS ix_audit_logs_action_timestamp 
      ON administration.audit_logs (action, timestamp_utc DESC);
  ```
- **قائمة الإجراءات الإلزامية الجديدة للتسجيل في Audit Logs:**
  1. `KycDecisionApproved`: تسجيل موافقة مراجع التوثيق، المعرفات، والأوقات.
  2. `KycDecisionRejected`: تسجيل رفض التوثيق والسبب الداخلي والملاحظات العامة.
  3. `KycClarificationRequested`: تسجيل طلب استيضاح والحقول المطلوبة.
  4. `AccountSuspended`: تعليق حساب، المنفذ، السبب، وإلغاء الجلسات.
  5. `AccountReactivated`: إعادة تفعيل حساب والمسؤول المنفذ.
  6. `AccountLockoutTriggered`: قفل آلي بعد استنفاد محاولات الدخول الخاطئة.
  7. `AdminEmployeeCreated`: تسجيل إنشاء موظف جديد والدور المسند.
  8. `AdminEmployeeDeactivated`: سحب صلاحيات الموظف أو تعطيله.

---

## 4. حدود الموديولات والتصميم النظيف (Module Boundaries & Clean Architecture)

### 4.1 ميثاق انعدام المفاتيح الأجنبية عبر المخططات (Zero Cross-Schema Foreign Keys)
تؤكد المعمارية المعتمدة لمنصة حمولة على **الفصل الصارم لقواعد البيانات على مستوى المخططات (Schema Isolation)**:
- **المخططات الثلاثة مستقلة ذاتياً:**
  - `identity` يدير مستخدمي ASP.NET Identity والجلسات والأجهزة والتحديات.
  - `user_management` يدير الملفات التشغيلية والوثائق والتوثيق والمسودات.
  - `administration` يدير سجلات التدقيق والإعدادات والموظفين الإداريين.
- **قاعدة الربط المنطقي الصارم:**
  - كل ربط بين مستخدم أو ملف أو سجل تدقيق يتم حصراً عبر معرفات فريدة عالمياً `Guid (UUID)`.
  - **يُحظر كلياً** وضع قيود `FOREIGN KEY ... REFERENCES` تعبر من مخطط إلى مخطط آخر.
  - **السبب التقني:** منع القفل التبادلي لقواعد البيانات (Deadlocks across schemas)، وإتاحة استقلالية الميغريشن لكل موديول على حدة، وحماية النظام عند التوسع المستقبلي لفصل قواعد البيانات فيزيائياً دون الحاجة لإعادة هيكلة الجداول.

---

### 4.2 الاتصال بالأحداث داخل المعالج (In-Process Event Communication & MediatR)
بدلاً من الاستدعاءات المباشرة بين الموديولات التي تسبب اقتراناً شديداً أو استدعاء Services عبر حاويات خارجية، يتم اعتماد **الأحداث التكاملية غير المتزامنة داخل المعالج (In-Process Integration Events)** عبر MediatR أو Event Publisher محايد في `BuildingBlocks`:

```mermaid
flowchart TD
    subgraph Administration_Module ["Administration Module"]
        AdminAction["Admin Suspends User / Approves KYC"]
        AuditHandler["AuditLogIntegrationEventHandler"]
    end

    subgraph BuildingBlocks_Events ["BuildingBlocks (Contracts & Events)"]
        UserSuspendedEvt["UserSuspendedIntegrationEvent"]
        KycApprovedEvt["KycDecisionIntegrationEvent"]
        EventBus["IMediator / IEventPublisher"]
    end

    subgraph Identity_Module ["Identity Module"]
        RevokeHandler["IdentityRevokeSessionsOnSuspensionHandler"]
    end

    AdminAction -->|Publishes| UserSuspendedEvt
    UserSuspendedEvt --> EventBus
    EventBus -->|Dispatches| RevokeHandler
    EventBus -->|Dispatches| AuditHandler
    RevokeHandler -->|Revokes Sessions & Tokens| Identity_Module
    AuditHandler -->|Writes to audit_logs| Administration_Module
```

#### العقود التكاملية الجديدة في `BuildingBlocks/Contracts/Events/`:
1. **`UserSuspendedIntegrationEvent`:**
   ```csharp
   namespace Hamoola.BuildingBlocks.Contracts.Events;
   
   public sealed record UserSuspendedIntegrationEvent(
       Guid UserId,
       Guid PerformedByUserId,
       string PerformedByRole,
       string Reason,
       string IpAddress,
       DateTimeOffset TimestampUtc) : INotification;
   ```
2. **`UserReactivatedIntegrationEvent`:**
   ```csharp
   public sealed record UserReactivatedIntegrationEvent(
       Guid UserId,
       Guid PerformedByUserId,
       string PerformedByRole,
       string IpAddress,
       DateTimeOffset TimestampUtc) : INotification;
   ```
3. **`KycDecisionIntegrationEvent`:**
   ```csharp
   public sealed record KycDecisionIntegrationEvent(
       Guid VerificationId,
       Guid UserProfileId,
       Guid UserId,
       Guid ReviewerUserId,
       string Decision, // Approved, Rejected, ClarificationRequested
       string? InternalReason,
       string? PublicNotes,
       DateTimeOffset TimestampUtc) : INotification;
   ```

---

### 4.3 خطة إعادة هيكلة `/api/me` في `Program.cs` واستئصال الـ Service Locator
في الكود الحالي لـ `Hamoola.API/Program.cs`:
```csharp
// الكود الحالي المنتهك للمعمارية في Program.cs
var roleAssignments = serviceProvider.GetService<IIdentityRoleAssignments>();
var userManager = serviceProvider.GetService<UserManager<ApplicationUser>>();
var employeeStore = serviceProvider.GetService<IAdminEmployeeStore>();
```
هذا الأسلوب يمثل **Anti-Pattern صريح (Service Locator)**؛ فهو يخفي التبعيات، ويجعل نقطة الدخول `Program.cs` تعتمد على تفاصيل داخلية لثلاثة موديولات، ويعطل الفحص الثابت للتبعيات.

#### البديل المعماري النظيف المعتمد:
1. **إنشاء عقد موحد في `BuildingBlocks/Contracts/CurrentUser/`:**
   ```csharp
   namespace Hamoola.BuildingBlocks.Contracts.CurrentUser;

   public interface ICurrentUserProfileService
   {
       Task<CurrentUserInfoResult> GetCurrentUserInfoAsync(
           ClaimsPrincipal principal, 
           CancellationToken cancellationToken = default);
   }
   ```
2. **نقل التنسيق إلى خدمة تطبيقية مخصصة أو استخدام واجهات قراءة متخصصة ومحقونة صراحة عبر الـ Constructor:**
   - استبدال الاستعلامات المباشرة بواجهات قراءة محايدة مسجلة عبر DI:
     - `IIdentityUserReader` (لقراءة الهاتف والأدوار من الهوية).
     - `IUserProfileReader` (لقراءة بيانات الملف ونوع الحساب والتوثيق من UserManagement).
     - `IAdminEmployeeReader` (لقراءة الاسم الإداري للموظف من Administration).
3. **نقل الـ Endpoint من `Program.cs` إلى طبقة الـ Endpoints:**
   - إنشاء `Hamoola.API/Endpoints/CurrentUserEndpoints.cs` مع حقن الخدمات صراحة عبر مدخلات الـ Minimal API بدون تمرير `IServiceProvider` نهائياً.

---

## 5. خطة أمان البيانات والميغريشن لـ PostgreSQL 18
*(Data Safety & Zero Data Loss Guarantee for Local `hamoola` DB)*

> [!IMPORTANT]
> **قاعدة ذهبية غير قابلة للتفاوض:**  
> يُحظر تماماً تنفيذ أي أمر يؤدي إلى `DROP DATABASE`، أو `DROP TABLE`، أو `TRUNCATE`، أو حذف أي بيانات موجودة في قاعدة بيانات PostgreSQL المحلية (`hamoola`).

### 5.1 إرشادات تصميم الميغريشن الآمن (Safe Additive Migrations):
1. **جميع العمليات إضافية بحتة (Additive Only):**
   - إضافة الجداول الجديدة (`trusted_devices`, `profile_versions`, `drafts`, `temporary_attachments`, `employees`, `password_recovery_requests`) عبر `CREATE TABLE`.
   - إضافة الأعمدة الجديدة عبر `ADD COLUMN` مع قيم افتراضية آمنة (`DEFAULT`) أو جعلها قابلة للقيمة الفارغة (`NULL`) في البداية لمنع فشل الجداول المحتوية على بيانات حالية.
2. **التعامل مع القيود الفريدة المشروطة (Partial Indexes):**
   - استخدام الفهارس الجزئية مثل `WHERE revoked_at_utc IS NULL` لمنع أي تعارض مع بيانات تاريخية سابقة.
3. **عدم المساس بالبيانات الحالية:**
   - جداول `user_profiles`, `individual_profiles`, `commercial_profiles`, `driver_profiles`, `transport_office_profiles` تظل محتفظة بكامل بياناتها الحالية 100%.
   - لن يتم تعديل أسماء أو أنواع الأعمدة الحالية في الجداول المنشأة.
4. **تسلسل الميغريشن (Migration Sequence):**
   - موديول `Identity`: ميغريشن `AddTrustedDevicesAndPasswordRecovery`.
   - موديول `UserManagement`: ميغريشن `AddProfileVersionsAndDrafts`.
   - موديول `Administration`: ميغريشن `AddPersistentEmployees`.
   - تنفيذ الميغريشن بشكل منفصل وآمن دون أي تشابك.

---

## 6. العقود البرمجية المشتركة المطلوبة في `BuildingBlocks/Contracts`
*(Required Cross-Module Contracts)*

لتنفيذ متطلبات التكامل بالكامل، سنحتاج لإنشاء/تحديث العقود التالية في `Hamoola.BuildingBlocks`:

### 6.1 `BuildingBlocks/Contracts/Administration/IAdminEmployeeDirectory.cs`
```csharp
namespace Hamoola.BuildingBlocks.Contracts.Administration;

public interface IAdminEmployeeDirectory
{
    Task<AdminEmployeeDetails?> FindByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<AdminEmployeeDetails?> FindByPhoneAsync(string phoneNumber, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AdminEmployeeDetails>> GetAllEmployeesAsync(CancellationToken cancellationToken = default);
    Task<bool> SaveEmployeeAsync(AdminEmployeeDetails employee, CancellationToken cancellationToken = default);
}

public sealed record AdminEmployeeDetails(
    Guid Id,
    Guid UserId,
    string PhoneNumber,
    string FullName,
    string Role,
    bool IsActive,
    Guid CreatedByUserId,
    DateTimeOffset CreatedAtUtc);
```

### 6.2 `BuildingBlocks/Contracts/Identity/ITrustedDeviceService.cs`
```csharp
namespace Hamoola.BuildingBlocks.Contracts.Identity;

public interface ITrustedDeviceService
{
    Task<DeviceTrustValidationResult> ValidateOrChallengeDeviceAsync(
        Guid userId,
        string deviceIdentifier,
        string deviceName,
        string deviceType,
        string ipAddress,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<TrustedDeviceSummary>> GetUserDevicesAsync(
        Guid userId, 
        CancellationToken cancellationToken = default);

    Task<bool> RevokeDeviceTrustAsync(
        Guid userId, 
        Guid deviceId, 
        string reason, 
        CancellationToken cancellationToken = default);

    Task<bool> SetPrimaryDeviceAsync(
        Guid userId, 
        Guid deviceId, 
        CancellationToken cancellationToken = default);
}

public sealed record TrustedDeviceSummary(
    Guid Id,
    string DeviceName,
    string DeviceType,
    bool IsPrimary,
    bool IsTrusted,
    DateTimeOffset LastUsedAtUtc,
    bool HasActiveSession);

public sealed record DeviceTrustValidationResult(
    bool IsTrusted,
    Guid? DeviceId,
    bool RequiresOtpChallenge,
    Guid? ChallengeId);
```

### 6.3 `BuildingBlocks/Contracts/UserManagement/IProfileVersionService.cs`
```csharp
namespace Hamoola.BuildingBlocks.Contracts.UserManagement;

public interface IProfileVersionService
{
    Task<ProfileVersionResult> CreatePendingVersionAsync(
        Guid userId, 
        UpdateProfileVersionRequest request, 
        CancellationToken cancellationToken = default);

    Task<ProfileVersionResult> ApprovePendingVersionAsync(
        Guid userProfileId, 
        Guid reviewerUserId, 
        CancellationToken cancellationToken = default);

    Task<ProfileVersionResult> RejectPendingVersionAsync(
        Guid userProfileId, 
        Guid reviewerUserId, 
        string reason, 
        CancellationToken cancellationToken = default);
}
```

---

## 7. خارطة طريق التنفيذ والمخاطر والتوصيات
*(Roadmap, Risks & Technical Recommendations)*

```mermaid
flowchart LR
    Phase1["المرحلة 1: البنية التحتية والميغريشن<br>(PostgreSQL 18 Schemas)"]
    Phase2["المرحلة 2: العقود ومخازن البيانات<br>(Persistence & Stores)"]
    Phase3["المرحلة 3: تكامل الأحداث وتعديل /api/me<br>(Clean Architecture & Events)"]
    Phase4["المرحلة 4: الاختبارات والتحقق الشامل<br>(Tests & Verification)"]

    Phase1 --> Phase2 --> Phase3 --> Phase4
```

### توصيات الأولوية الفنية (Technical Recommendations):
1. **إيقاف الكتابة المباشرة في الملفات المعتمدة فوراً:** تعديل `UserProfileApplicationService` لفرض مسار `profile_versions` وحماية البيانات المعتمدة النشطة من الاستبدال.
2. **استبدال الـ In-Memory Stores تدريجياً:** كتابة مخازن EF Core المقابلة لـ `IOtpStore`, `IVerificationProofStore`, `IRegistrationStore`, `IPasswordRecoveryStore`, `IAdminEmployeeStore` وتسجيلها في DI للبيئات غير الاختيارية.
3. **تنظيف `Program.cs`:** استخراج مسار `/api/me` إلى ملف مستقل والتخلص تماماً من استخدام `IServiceProvider.GetService`.
4. **تفعيل قيد الجلسة الواحدة:** إضافة الفهرس الجزئي الفريد `uq_sessions_single_active_session` في PostgreSQL لضمان منع تعدد الجلسات النشطة على مستوى محرك قاعدة البيانات.

---
*تم إعداد هذا التقرير بدقة متناهية لمطابقة كافة القواعد المعمارية الصارمة لمنصة حمولة.*
