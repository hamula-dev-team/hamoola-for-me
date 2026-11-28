# تقرير التحليل المعماري والأثر التقني لمنظومة الهوية والمصادقة (Identity & Authentication)
## Hamoola Platform — Deep Technical & Architectural Impact Analysis (V1 Approved Decisions)

**المُعِد:** الوكيل أ — أخصائي الهوية والمصادقة (Agent A — Identity & Authentication Specialist)  
**المشروع:** منصة حمولة (Hamoola Platform)  
**النطاق التحليلي:** موديول الهوية (`Hamoola.Identity`) وواجهة برمجة التطبيقات (`Hamoola.API`) ونقاط تقاطعها مع موديول إدارة المستخدمين (`Hamoola.UserManagement`)  
**المرجع الأساسي:** وثيقة القرارات المعتمدة الموحدة `docs/architecture/approved-product-and-system-decisions.md` (إصدار 24 نوفمبر 2026)  
**تاريخ التحليل:** 24 نوفمبر 2026  
**حالة التقرير:** نهائي وشامل ومعتمد للجاهزية المعمارية والتنفيذية  

---

## 1. الملخص التنفيذي (Executive Summary)

تم إجراء تدقيق معماري وكودي شامل وعميق لكافة فئات، واجهات، نماذج، قواعد بيانات، وعقود موديول الهوية والمصادقة (`Hamoola.Identity`) في `Hamoola-Backend/Backend/Modules/Identity` و `Hamoola.API` ومقارنتها حرفياً وتفصيلياً بالقرارات المعتمدة في وثيقة القرارات المعتمدة الموحدة (V1).

### أبرز نتائج التدقيق والجاهزية:
1. **الفجوة الحرجة في الاستمرارية (State Persistence Gap):** يعتمد موديول الهوية حالياً على مخازن في الذاكرة (`InMemoryOtpStore`, `InMemoryVerificationProofStore`, `InMemoryPasswordRecoveryStore`). على الرغم من وجود جدولي `identity.otp_challenges` و `identity.registration_sessions` في `ApplicationIdentityDbContext`، إلا أنهما **كود خامل (Dead Code)** غير موصول بالخدمات التشغيلية. عند إعادة تشغيل السيرفر أو انقطاع الاتصال تتلاشى كافة تحديات OTP وجلسات التسجيل واستعادة كلمات المرور فورياً، وهو ما يتعارض بصورة جوهرية مع القرار **DEC-REG-02**.
2. **الغياب التام لمنظومة الأجهزة الموثوقة (Trusted Devices Absence):** لا يحتوي الكود الحالي على أي مفهوم للأجهزة (`Device` / `TrustedDevice` / `DeviceId` / `ClientType` / `IsPrimary`). القرارات الخمسة الخاصة بالأجهزة (**DEC-DEV-01 إلى DEC-DEV-05**) وقرار استرداد الجهاز المفقود (**DEC-REC-01**) وقرار تغيير الهاتف (**DEC-REC-03**) **غير مطبقة كلياً (Missing)** وتتطلب تصميماً وبناءً معماريين كاملاً من الصفر.
3. **تعارضات صريحة في المدد والسياسات (Direct Policy Conflicts):**
   - **نافذة وحدود إعادة إرسال OTP:** القرار **DEC-REG-03** حدد 3 مرات كحد أقصى خلال 15 دقيقة، بينما الكود الحالي يحدد 5 مرات خلال ساعة كاملة.
   - **صلاحية جلسة التسجيل وإثبات التحقق:** القرار **DEC-REG-03** حدد صلاحية الجلسة بـ **24 ساعة** من نجاح التحقق، بينما الكود الحالي يقصرها على **10 دقائق** في `VerificationProofLifetime` و **30 دقيقة** في `AccessTokenLifetime`.
   - **الحد الأقصى لعمر الجلسة (Absolute Session Lifetime):** القرار **DEC-AUTH-02** ألزم بحد أقصى **90 يوماً** يفرض بعدها تسجيل دخول جديد، بينما الكود الحالي يمدد الجلسة بلا سقف عبر تدوير الـ Refresh Token المنزلق.
   - **تثبيت الإعدادات في الكود:** القرار **DEC-AUTH-02** ألزم بوضع المدد في `appsettings.json`، بينما الكود الحالي يثبتها كـ `static readonly` constants.
   - **تغيير كلمة المرور من داخل الحساب:** القرار **DEC-PASS-01** يفرض التحقق عبر OTP، ويفرض الإبقاء على الجلسة الحالية نشطة وإلغاء الجلسات الأخرى. الكود الحالي لا يطلب OTP كلياً، ويقوم بإلغاء **كافة** الجلسات بما فيها الجلسة الحالية ليطرد المستخدم فوراً!

---

## 2. مصفوفة مقارنة القرارات المعتمدة بالواقع البرمجي (Decisions Compliance Matrix)

| المعرف | نص القرار المعتمد | الحالة البرمجية الحالية (Status) | الفجوة المعمارية والبرمجية الأساسية |
| :--- | :--- | :--- | :--- |
| **DEC-REG-01** | أسبقية التحقق بالـ OTP قبل إنشاء الحساب وتكوين `RegistrationSession` وعدم المساس بـ `AspNetUsers` إلا بعد الاكتمال. | **Implemented & Verified** | التسلسل سليم وظيفياً، لكنه يفتقر للربط المستديم مع PostgreSQL عند التسجيل. |
| **DEC-REG-02** | استمرارية التسجيل وتخزين جلسات التسجيل وتحديات OTP في PostgreSQL لمنع التطاير وضمان Idempotency. | **Conflicting & Missing (Persistence)** | التخزين الحقيقي في الذاكرة (`InMemoryOtpStore`, `InMemoryRegistrationStore`). جداول DB الحالية خاملة وغير مستخدمة. |
| **DEC-REG-03** | صلاحية OTP 5 دقائق، جلسة التسجيل 24 ساعة، إعادة الإرسال بعد 60 ث، الحد الأقصى 3 مرات خلال 15 د، 5 محاولات فاشلة. | **Conflicting** | تضارب في حد الإعادة (الكود: 5 في الساعة vs المعتمد: 3 في 15 د)، وتضارب حرج في عمر جلسة التسجيل (الكود: 10 د vs المعتمد: 24 ساعة). |
| **DEC-REG-04** | تشفير OTP كـ HMAC-SHA256 محمي بمفاتيح سرية مدارة مركزياً ومحددات معدل على IP ورقم الهاتف. | **Partial** | الـ HMAC و Rate Limiting مطبقان، لكن مفاتيح التشفير تتولد عشوائياً في الذاكرة عند الإقلاع (`ephemeral`) وتضيع عند إعادة التشغيل. |
| **SMS-OTP-01** (`PEND-08` — اعتماد 26 نوفمبر 2026) | تأجيل اختيار مزود SMS التجاري (دون إجازة مزود تجريبي بالإنتاج)؛ تشغيل `Staging` و`Production` على PostgreSQL دون `InMemory`؛ فصل فحص DB عن فحص مزود SMS في `IdentityModuleExtensions`؛ حصر `LocalOtpDeliveryProvider` في Dev/Testing؛ تطبيق `Fail-Closed` وإرجاع خطأ آمن وواضح عند غياب/سوء إعداد المزود في Staging/Production؛ واعتماد `IOtpDeliveryProvider` للتوصيل المستقبلي. | **Conflicting (في الكود الحالي — يُنفَّذ في `F-00.1` و`F-01.2`)** | `IdentityModuleExtensions.cs:32-36` يرفض Staging/Production كلياً؛ الوسطر `257-261` يسجل `LocalOtpDeliveryProvider` دائماً؛ كما أن `PasswordManagementService.cs:121-126` يبتلع خطأ الإرسال ويعيد نجاحاً وهمياً و`DeviceChallengeService.cs:65-70` يحفظ التحدي قبل نجاح الإرسال. |
| **DEC-PASS-01** | استعادة كلمة المرور عبر الهاتف و OTP وإلغاء كل الجلسات. تغيير كلمة المرور بالقديمة + الجديدة + **OTP** وإلغاء الجلسات الأخرى مع **الإبقاء على الحالية**. | **Partial & Conflicting** | الاستعادة تعمل في الذاكرة. تغيير كلمة المرور يفتقر تماماً لـ OTP، ويلغي كل الجلسات بما فيها الجلسة المنفذة للمستخدم. |
| **DEC-AUTH-01** | تسجيل الدخول الاعتيادي بالهاتف + كلمة المرور دون OTP، وطلب OTP فقط عند الدخول من جهاز غير موثوق أو الحالات الأمنية. | **Partial** | الدخول بالهاتف والكلمة يعمل، ولكن غياب مفهوم الجهاز يجعله يقبل أي جهاز دون فحص ولا يطلب OTP من الأجهزة الجديدة. |
| **DEC-AUTH-02** | دورة حياة الرموز: Access 15m، Refresh 30d، سقف الجلسة 90d، الثقة بالجهاز 90d، والإعداد عبر `appsettings.json`. | **Conflicting** | الـ Access و Refresh مطبقان لكنهما Hardcoded في الكود. سقف الـ 90 يوماً المطلق غائب كلياً. مدة ثقة الجهاز غائبة لغياب الكيان. |
| **DEC-DEV-01** | الفصل المعماري التام بين الجهاز الموثوق (`Trusted Device`) والجلسة النشطة (`Active Session`)، وجلسة نشطة واحدة فقط. | **Missing** | لا يوجد أي كيان أو جدول للأجهزة الموثوقة. حظر تعدد الجلسات مطبق سطحياً عبر `RevokeAllSessions` عند الدخول دون تمييز الأجهزة. |
| **DEC-DEV-02** | تسجيل الدخول من جهاز جديد: تحقق هاتف وكلمة مرور -> OTP -> توثيق الجهاز -> جلسة جديدة -> إلغاء الجلسة السابقة -> إشعار أمني. | **Missing** | الدخول من جهاز جديد لا يمر بـ OTP ولا يسجل الجهاز كجهاز موثوق ولا يرسل إشعارات أمنية. |
| **DEC-DEV-03** | الانتقال بين الأجهزة الموثوقة: دخول الجهاز B يلغي جلسة A فوراً مع بقاء A موثوقاً 90 يوماً. العودة لـ A بدون OTP ونقل الجلسة له. | **Missing** | غياب كامل لسجل الأجهزة الموثوقة وتتبع الانتقال السلس للجلسات الفردية بينها. |
| **DEC-DEV-04** | قسم إدارة الأجهزة والجلسات في الملف الشخصي (عرض الأجهزة وحالتها، تسجيل خروج عن بعد، إزالة الثقة، تعيين رئيسي). | **Missing** | لا توجد أي Endpoints أو واجهات لجلب أو إدارة الأجهزة والجلسات من قِبل المستخدم. |
| **DEC-DEV-05** | الجهاز الرئيسي وضوابط حمايته: جهاز رئيسي واحد، حظر حذف آخر جهاز موثوق، حظر إزالة الرئيسي دون نقل صفته لجهاز آخر. | **Missing** | غياب كامل لخاصية الجهاز الرئيسي (`IsPrimary`) وقواعد حمايته البرمجية. |
| **DEC-REC-01** | استرداد الحساب عند فقدان الجهاز مع توفر الهاتف (هاتف + كلمة مرور + OTP -> تأكيد أمني -> تعيين الجديد كرئيسي وإلغاء المفقود). | **Missing** | لا يوجد مسار عمل أو Endpoint لمعالجة استرداد الجهاز المفقود وإلغاء ثقته وتعيين بديل له. |
| **DEC-REC-02** | فقدان الجهاز ورقم الهاتف معاً (مفصّل في **`ACC-REC-01` — حُسم 26 نوفمبر 2026**: منع الاسترداد بالهاتف/كلمة المرور وحدها، طلب موثق بمستندات الحساب، تحقق `Support`، اعتماد مسؤول مستقل غير المحقق، OTP للرقم الجديد، فحص `DEC-ACC-02`، طرد الجلسات/الأجهزة، إشعار أمني، و`audit_logs`). | **Approved Spec (`ACC-REC-01`) — Pending Implementation (`F-01.2`)** | لا توجد آلية استرداد ذاتية بالكلمة (وهذا سليم)، وينقص بناء المسار الإداري الثنائي المنفصل الصلاحيات في `Identity`/`Administration`/`AdminWeb` وفق `ACC-REC-01`. |
| **DEC-REC-03** | سياسة تغيير رقم الهاتف (كلمة مرور + OTP على القديم + OTP على الجديد + فحص الفرادة + إلغاء ثقة الأجهزة الأخرى وتوثيق التدقيق). | **Missing** | لا يوجد Endpoint أو Service لتغيير رقم الهاتف في النظام كلياً. |
| **MOB-AUTH-01** (`PEND-05` — اعتماد 26 نوفمبر 2026) | البصمة والقفل المحلي في Flutter Mobile: إزالة تخزين كلمة المرور في `SecureStorage` وإلغاء `loginWithBiometrics` وتطهير أي بيانات محفوظة سابقاً؛ حصر البصمة في القفل المحلي بشرط جلسة صالحة أو `Refresh Token` صالح والعودة للدخول المعتاد عند انتهائه أو فشله؛ **وتأجيل المصادقة الحيوية المرتبطة بالخادم و`Passkeys` إلى V2+ خارج نطاق V1**. | **Approved Spec (No Backend Endpoints in V1; Conflicting in Mobile `F-00.3`)** | Backend خالٍ من أي مسارات `Biometric`/`Passkeys` وهو متوافق مع استبعادها من V1؛ بينما ما يزال تطبيق Flutter الحالي يحفظ `_keyBiometricPassword` ويرسلها عبر `loginWithBiometrics` وتُعالج إزالتها واستبدالها بالقفل المحلي المشروط بالجلسة ضمن `E-00` (`F-00.3`). |

---

## 3. التحليل المعماري التفصيلي لكل قرار والمكونات المتأثرة والتغييرات المطلوبة

### 3.1 التحقق من الهاتف ورمز التحقق (DEC-REG-01, DEC-REG-03, DEC-REG-04)

#### أ. الملفات والطبقات المتأثرة:
- **Application Layer:**
  - `IdentityOtpPolicy.cs`
  - `IdentityRegistrationOtpService.cs`
  - `VerificationProofService.cs`
  - `OtpContracts.cs`
  - `RegistrationContracts.cs` (في UserManagement)
- **Infrastructure Layer:**
  - `IdentityModuleExtensions.cs`
  - `InMemoryOtpStore.cs` -> مطلوب استبداله بـ `PostgreSqlOtpStore.cs`
  - `InMemoryVerificationProofStore.cs` -> مطلوب استبداله بـ `PostgreSqlVerificationProofStore.cs`
  - `ApplicationIdentityDbContext.cs`
- **APIs & Host:**
  - `Hamoola.API/Program.cs` (إعدادات الـ Rate Limiter)
  - `Hamoola.API/appsettings.json` (مفاتيح تشفير OTP وسياسات المدد)
- **قواعد البيانات:**
  - جدول `identity.otp_challenges`
  - جدول `identity.registration_sessions`

#### ب. التغييرات البرمجية المطلوبة (Backend Changes):
1. **تصحيح ثوابت السياسة في `IdentityOtpPolicy.cs`:**
   ```csharp
   public static class IdentityOtpPolicy
   {
       public static readonly TimeSpan OtpLifetime = TimeSpan.FromMinutes(5); // مطبق
       public const int MaximumFailedAttempts = 5; // مطبق
       public static readonly TimeSpan ResendCooldown = TimeSpan.FromSeconds(60); // مطبق
       
       // تصحيح: تغيير من 5 في الساعة إلى 3 في 15 دقيقة
       public const int MaximumAdditionalResendsInWindow = 3;
       public static readonly TimeSpan ResendWindow = TimeSpan.FromMinutes(15);
       
       // تصحيح حرج: تمديد صلاحية جلسة التسجيل وإثبات التحقق إلى 24 ساعة
       public static readonly TimeSpan RegistrationSessionLifetime = TimeSpan.FromHours(24);
       public static readonly TimeSpan VerificationProofLifetime = TimeSpan.FromHours(24);
       public static readonly TimeSpan ExpiredChallengeRetention = TimeSpan.FromDays(7);
   }
   ```
2. **إدارة المفاتيح السرية مركزياً (DEC-REG-04):**
   - نقل مفاتيح الـ HMAC والـ Encryption من التوليد العشوائي المؤقت في `IdentityModuleExtensions.cs` إلى قراءتها من `IConfiguration` عبر قسم `IdentityOtp:SigningKey` و `IdentityOtp:EncryptionKey` مع دعم تدوير المفاتيح (`KeyVersion`).
3. **تزامن عمر الـ Access Token المؤقت للتسجيل:**
   - تعديل `RegistrationOptions.AccessTokenLifetime` في `UserManagement` ليصبح **24 ساعة** بدلاً من 30 دقيقة، ليتطابق مع صلاحية الجلسة المعتمدة.

#### ج. التغييرات في قاعدة البيانات (Database Schema Changes):
تحديث جدول `identity.otp_challenges` ليتطابق مع السجلات الفعلية:
```sql
ALTER TABLE identity.otp_challenges 
    ADD COLUMN registration_binding_id UUID NOT NULL,
    ADD COLUMN otp_digest BYTEA NOT NULL,
    ADD COLUMN hmac_key_version VARCHAR(64) NOT NULL,
    ADD COLUMN resend_available_at_utc TIMESTAMPTZ NOT NULL,
    ADD COLUMN resend_count INT NOT NULL DEFAULT 0,
    ADD COLUMN state VARCHAR(32) NOT NULL DEFAULT 'Pending';

CREATE INDEX ix_otp_challenges_binding ON identity.otp_challenges(registration_binding_id);
```

---

### 3.2 استمرارية التسجيل بعد إعادة التشغيل (DEC-REG-02)

#### أ. التحليل الفني والواقع الراهن:
- يُعد هذا البند أحد أهم نقاط الضعف في المعمارية الحالية؛ فعندما يرسل المستخدم OTP ويتوقف عند إدخال البيانات أو يُغلق التطبيق أو يُعاد تشغيل خادم الـ API، يُفاجأ المستخدم بفشل استكمال التسجيل (`ChallengeNotFound` أو `InvalidAccessToken`) بسبب تطاير كائنات الذاكرة `_challengesById` و `_sessions`.

#### ب. التغييرات البرمجية المطلوبة (Backend Changes):
1. **تطوير `PostgreSqlOtpStore`:**
   - تطبيق واجهة `IOtpStore` بالاعتماد على `ApplicationIdentityDbContext.OtpChallenges`.
   - استخدام المعاملات وقفل الصفوف المتفائل أو قفل `SELECT FOR UPDATE` لضمان حماية عدادات المحاولات الفاشلة وطلبات إعادة الإرسال من السباق المتوازي (Race Conditions).
2. **تطوير `PostgreSqlVerificationProofStore`:**
   - تطبيق واجهة `IVerificationProofStore` وحفظ الإثبات المشفر والهاش في جدول `identity.registration_sessions`.
3. **تطوير `PostgreSqlRegistrationStore` في موديول `UserManagement`:**
   - تطبيق واجهة `IRegistrationStore` وحفظ سجلات مسار التسجيل `RegistrationOperation` و `RegistrationProcess` وبصمة الطلب `IdempotencyFingerprint` في جدول جديد بقاعدة بيانات PostgreSQL ضمن مخطط `user_management.registration_operations`.
4. **تحديث تسجيل الخدمات في `ModuleRegistration`:**
   - استبدال `services.AddSingleton<InMemoryOtpStore>()` بـ `services.AddScoped<IOtpStore, PostgreSqlOtpStore>()` عند وجود Connection String.

#### ج. التغييرات في قاعدة البيانات (Database Schema Changes):
1. مخطط `identity`:
```sql
-- جدول جلسات التسجيل في الهوية لحفظ إثباتات التحقق المستديمة
ALTER TABLE identity.registration_sessions
    ADD COLUMN registration_binding_id UUID NOT NULL,
    ADD COLUMN encrypted_proof BYTEA NOT NULL,
    ADD COLUMN proof_digest BYTEA NOT NULL,
    ADD COLUMN key_version VARCHAR(64) NOT NULL,
    ADD COLUMN consumed_at_utc TIMESTAMPTZ NULL;

CREATE UNIQUE INDEX uq_registration_sessions_binding ON identity.registration_sessions(registration_binding_id);
```
2. مخطط `user_management`:
```sql
-- إنشاء جدول مسارات التسجيل المستديمة
CREATE TABLE user_management.registration_operations (
    registration_binding_id UUID PRIMARY KEY,
    idempotency_fingerprint VARCHAR(128) NOT NULL,
    account_type VARCHAR(32) NOT NULL,
    requester_profile_type VARCHAR(32) NULL,
    full_name VARCHAR(128) NOT NULL,
    status VARCHAR(32) NOT NULL,
    encrypted_access_token BYTEA NULL,
    access_token_hash BYTEA NULL,
    access_token_expires_at_utc TIMESTAMPTZ NOT NULL,
    idempotency_expires_at_utc TIMESTAMPTZ NOT NULL,
    created_at_utc TIMESTAMPTZ NOT NULL,
    updated_at_utc TIMESTAMPTZ NOT NULL
);

CREATE INDEX ix_registration_operations_fingerprint ON user_management.registration_operations(idempotency_fingerprint);
```

---

### 3.3 سياسات كلمات المرور واستعادتها وتغييرها (DEC-PASS-01)

#### أ. التحليل الفني والتعارضات الحالية:
- **في مسار الاستعادة (Recovery):** يعمل منطقياً لكن مخزنه `InMemoryPasswordRecoveryStore` غير مستديم.
- **في مسار التغيير من داخل الحساب (Change Password):**
  1. **غياب OTP:** الـ Endpoint الحالي `POST /api/identity/password/change` يطلب فقط كلمة المرور الحالية والجديدة وتأكيدها. لا يطلب OTP، وهذا خرق مباشر لـ DEC-PASS-01.
  2. **إلغاء الجلسة الحالية تعسفياً:** يستدعي الكود `sessionStore.RevokeAllSessions(userId, now, "PasswordChanged")`؛ مما يتسبب في تسجيل خروج المستخدم فوراً من جلسته الحالية، بينما يفرض القرار صراحة: *"الإبقاء على الجلسة الحالية نشطة وإلغاء كافة الجلسات الأخرى"*.

#### ب. التغييرات البرمجية المطلوبة (Backend Changes):
1. **تعديل واجهات `IIdentitySessionStore`:**
   - إضافة دالة `RevokeOtherSessions(Guid userId, Guid currentSessionId, DateTimeOffset nowUtc, string reason)` في `IIdentitySessionStore` وتطبيقها في `PostgreSqlIdentitySessionStore` و `InMemoryIdentitySessionStore`.
2. **إعادة هيكلة مسار تغيير كلمة المرور:**
   - **الخيار المعماري الموصى به:** تقسيم عملية التغيير إلى خطوتين متكاملتين لمنع تعليق المدخلات:
     - `POST /api/identity/password/change/request-otp`: يتأكد من صحة الجلسة الحالية وكلمة المرور الحالية، ثم يرسل OTP إلى هاتف المستخدم المسجل.
     - `POST /api/identity/password/change/confirm`: يستقبل (`CurrentPassword`, `NewPassword`, `ConfirmNewPassword`, `Otp`)، يتحقق من صحة OTP والكلمة وسياسة التعقيد، ثم يستدعي `RevokeOtherSessions` مع الإبقاء على جلسة الطلب الحالية.
3. **ترحيل مخزن الاستعادة إلى PostgreSQL:**
   - بناء `PostgreSqlPasswordRecoveryStore` وتخزين تحديات الاستعادة ورموزها في جدول `identity.password_recoveries`.

#### ج. التغييرات في قاعدة البيانات (Database Schema Changes):
```sql
CREATE TABLE identity.password_recoveries (
    recovery_request_id UUID PRIMARY KEY,
    user_id UUID NULL REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE,
    phone_number_e164 VARCHAR(20) NOT NULL,
    otp_digest BYTEA NOT NULL,
    recovery_token_hash BYTEA NULL,
    recovery_token_encrypted BYTEA NULL,
    created_at_utc TIMESTAMPTZ NOT NULL,
    expires_at_utc TIMESTAMPTZ NOT NULL,
    resend_available_at_utc TIMESTAMPTZ NOT NULL,
    can_verify_otp BOOLEAN NOT NULL DEFAULT FALSE,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    failed_attempts INT NOT NULL DEFAULT 0
);

CREATE INDEX ix_password_recoveries_phone ON identity.password_recoveries(phone_number_e164);
```

---

### 3.4 ميكانيكية المصادقة ودورة حياة الرموز والجلسات (DEC-AUTH-01, DEC-AUTH-02)

#### أ. التحليل الفني والتعارضات الحالية:
1. **سقف الـ 90 يوماً للجلسة مفقود:** الكود الحالي يمدد انتهاء صلاحية الجلسة في `AuthService.RefreshAsync` عبر:
   `session.RefreshTokenExpiresAtUtc = now + IdentityTokenOptions.RefreshTokenLifetime;`
   وبالتالي إذا ظل المستخدم نشطاً، يمكن أن تستمر جلسته لسنوات دون تسجيل دخول جديد، مما يخالف صراحة بند: *"الحد الأقصى لعمر الجلسة: 90 يوماً بعدها يُلزم المستخدم بتسجيل دخول جديد"*.
2. **تثبيت المتغيرات في الكود (Hardcoded Configuration):** فترات الصلاحية مثبتة كثوابت C# في `IdentityTokenOptions.cs`.

#### ب. التغييرات البرمجية المطلوبة (Backend Changes):
1. **تحديث كائن `IdentitySessionRecord`:**
   ```csharp
   public sealed class IdentitySessionRecord
   {
       public Guid SessionId { get; init; }
       public Guid UserId { get; init; }
       public Guid? DeviceId { get; init; } // ربط الجلسة بالجهاز
       public string? ClientType { get; init; }
       public DateTimeOffset CreatedAtUtc { get; init; }
       public DateTimeOffset LastActivityAtUtc { get; set; }
       public DateTimeOffset RefreshTokenExpiresAtUtc { get; set; } // انزلاقي (30 يوم)
       public DateTimeOffset AbsoluteExpiresAtUtc { get; init; }    // سقف مطلق (90 يوم)
       public bool IsAdministrativeSession { get; init; }
       public DateTimeOffset? RevokedAtUtc { get; set; }
       public string? RevocationReason { get; set; }
   }
   ```
2. **ضبط التدوير والتحقق من السقف المطلق في `AuthService.RefreshAsync`:**
   ```csharp
   var now = timeProvider.GetUtcNow();
   if (session.AbsoluteExpiresAtUtc <= now)
   {
       RevokeSession(session.SessionId, now, "AbsoluteSessionLifetimeExpired");
       return Failed(AuthenticationFailure.SessionExpired);
   }

   // حساب تاريخ انتهاء الـ Refresh Token الجديد بحيث لا يتجاوز السقف المطلق أبداً
   var proposedSlidingExpiry = now + options.RefreshTokenInactivityLifetime;
   var effectiveExpiry = proposedSlidingExpiry > session.AbsoluteExpiresAtUtc 
       ? session.AbsoluteExpiresAtUtc 
       : proposedSlidingExpiry;
   ```
3. **تحديث `IdentityModuleExtensions.OnTokenValidated`:**
   - فحص `AbsoluteExpiresAtUtc` للجلسة للتأكد من عدم تجاوز الـ 90 يوماً حتى لو كان الـ Access Token الحالي صالحاً.
4. **تفعيل قراءة كافة الفترات من `appsettings.json`:**
   ```json
   "IdentityTokens": {
     "Issuer": "Hamoola.Identity",
     "Audience": "Hamoola.Api",
     "AccessTokenLifetimeMinutes": 15,
     "RefreshTokenInactivityDays": 30,
     "AbsoluteSessionLifetimeDays": 90,
     "DeviceTrustLifetimeDays": 90,
     "ClockSkewSeconds": 30
   }
   ```

#### ج. التغييرات في قاعدة البيانات (Database Schema Changes):
```sql
ALTER TABLE identity.sessions
    ADD COLUMN absolute_expires_at_utc TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days'),
    ADD COLUMN device_id UUID NULL,
    ADD COLUMN client_type VARCHAR(32) NULL;

CREATE INDEX ix_sessions_device_id ON identity.sessions(device_id);
```

---

### 3.5 منظومة الأجهزة الموثوقة مقابل الجلسات النشطة (DEC-DEV-01 إلى DEC-DEV-05)

#### أ. التحليل الفني والواقع الراهن:
- **الموقف الحالي:** غير مطبق بالكامل (Completely Missing).
- **المطلوب معمارياً:**
  1. الحساب يمكنه امتلاك عدة أجهزة موثوقة (`Trusted Devices`).
  2. لكل حساب جهاز رئيسي واحد فقط (`IsPrimary`).
  3. لكل حساب **جلسة نشطة واحدة فقط (Single Active Session)** على مستوى كافة أجهزته.
  4. عند تسجيل الدخول من جهاز جديد غير موثوق: إجبار المستخدم على التحقق عبر SMS OTP قبل منح الثقة للجهاز وإنشاء الجلسة وإلغاء جلسة الجهاز الآخر وإرسال إشعار أمني.
  5. عند الانتقال لجهاز موثوق سابقاً: تسجيل الدخول برقم الهاتف وكلمة المرور مباشرة دون OTP، ونقل الجلسة النشطة إليه فوراً وإلغاء جلسة الجهاز السابق فوراً.
  6. قيود الحماية: حظر حذف آخر جهاز موثوق، وحظر حذف الجهاز الرئيسي قبل نقل صفتها لجهاز موثوق آخر أولاً.

#### ب. التصميم الفني للكيانات والخدمات الجديدة (New Entities & Services):
1. **كيان `TrustedDevice`:**
   ```csharp
   namespace Hamoola.Identity.Domain.Entities;

   public class TrustedDevice
   {
       public Guid Id { get; set; }
       public Guid UserId { get; set; }
       public string DeviceIdentifier { get; set; } = string.Empty; // بصمة UUID للمتصفح أو الموبايل
       public string DeviceName { get; set; } = string.Empty;       // مثال: "Samsung S24 Ultra", "Chrome on Windows"
       public string ClientType { get; set; } = string.Empty;       // 'Mobile', 'WebOffice', 'WebAdmin'
       public bool IsPrimary { get; set; }
       public bool IsTrusted { get; set; }
       public DateTimeOffset TrustedAtUtc { get; set; }
       public DateTimeOffset TrustedUntilUtc { get; set; }          // تاريخ نهاية الثقة (90 يوماً)
       public DateTimeOffset LastActiveAtUtc { get; set; }
       public DateTimeOffset? RevokedAtUtc { get; set; }
       public string? RevocationReason { get; set; }
   }
   ```
2. **واجهة وخدمة `ITrustedDeviceService` ومخزن `ITrustedDeviceStore`:**
   - `Task<DeviceTrustValidationResult> ValidateOrChallengeDeviceAsync(Guid userId, DeviceMetadataDto device, CancellationToken ct);`
   - `Task<IdentityResult> ConfirmDeviceTrustAndCreateSessionAsync(Guid userId, ConfirmDeviceTrustRequest request, CancellationToken ct);`
   - `Task<IReadOnlyList<DeviceSessionViewDto>> GetUserDevicesAndSessionsAsync(Guid userId, CancellationToken ct);`
   - `Task<bool> RevokeDeviceTrustAsync(Guid userId, Guid deviceId, string reason, CancellationToken ct);`
   - `Task<bool> SetPrimaryDeviceAsync(Guid userId, Guid newPrimaryDeviceId, CancellationToken ct);`
   - `Task<bool> RemoteRevokeSessionAsync(Guid userId, Guid deviceId, CancellationToken ct);`

3. **تعديل عقد تسجيل الدخول الاعتيادي `LoginRequest` و `AuthService.LoginAsync`:**
   - إضافة بيانات الجهاز إلى `LoginRequest`:
     ```csharp
     public sealed record LoginRequest(
         [Required] string PhoneNumber,
         [Required] string Password,
         [Required] string DeviceIdentifier,
         [Required] string DeviceName,
         [Required] string ClientType);
     ```
   - عند مطابقة الهاتف والكلمة:
     - فحص هل الجهاز مسجل كموثوق ولم تنتهِ مدة ثقته (`TrustedUntilUtc > now`)؟
       - **نعم (جهاز موثوق):** إنشاء الجلسة فوراً للجهاز، إلغاء كافة الجلسات السابقة للحساب، تحديث `LastActiveAtUtc` للجهاز، وإرجاع التوكنات مباشرة دون OTP (تطبيقاً لـ DEC-DEV-03).
       - **لا (جهاز جديد أو غير موثوق):** إصدار تحدي OTP خاص بتوثيق الجهاز، إرجاع رد 200 بحالة `RequiresDeviceVerification = true` مع `DeviceChallengeId`، وعدم إصدار أي Access Token أو Session حتى نجاح التحقق (تطبيقاً لـ DEC-DEV-02).
4. **توفير واجهات إدارة الأجهزة في الـ Controller (DEC-DEV-04):**
   - إضافة `DevicesController` في `Hamoola.Identity.APIs`:
     - `GET /api/identity/devices`
     - `POST /api/identity/devices/{deviceId}/set-primary`
     - `DELETE /api/identity/devices/{deviceId}`
     - `POST /api/identity/devices/{deviceId}/logout`

#### ج. التغييرات في قاعدة البيانات (Database Schema Changes):
```sql
CREATE TABLE identity.trusted_devices (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE,
    device_identifier VARCHAR(256) NOT NULL,
    device_name VARCHAR(128) NOT NULL,
    client_type VARCHAR(32) NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    is_trusted BOOLEAN NOT NULL DEFAULT TRUE,
    trusted_at_utc TIMESTAMPTZ NOT NULL,
    trusted_until_utc TIMESTAMPTZ NOT NULL,
    last_active_at_utc TIMESTAMPTZ NOT NULL,
    revoked_at_utc TIMESTAMPTZ NULL,
    revocation_reason VARCHAR(256) NULL,
    CONSTRAINT uq_user_device_identifier UNIQUE (user_id, device_identifier)
);

CREATE INDEX ix_trusted_devices_user ON identity.trusted_devices(user_id);
```

---

### 3.6 استرداد الحسابات وسياسة تغيير رقم الهاتف (DEC-REC-01, DEC-REC-02, DEC-REC-03)

#### أ. التحليل الفني والواقع الراهن:
1. **استرداد الحساب عند فقدان الجهاز مع توفر الهاتف (DEC-REC-01):**
   - غير موجود حالياً.
   - **سير العمل المطلوب:** تسجيل دخول بالهاتف والكلمة + التحقق عبر OTP + اختيار "استرداد بسبب فقدان الجهاز" -> إجراء تأكيد أمني -> تسجيل الجهاز الحالي كجهاز رئيسي فوري، وإلغاء ثقة الجهاز المفقود فوراً مع شطب كافة جلساته ورموزه، وتسجيل العملية في سجل الأمان وإرسال إشعار أمني.
2. **فقدان الجهاز والهاتف معاً (`DEC-REC-02` & `ACC-REC-01` — حُسم `PEND-01` في 26 نوفمبر 2026):**
   - النظام محمي حالياً من الاسترداد الذاتي غير المصرح به؛ فلا يمكن للمستخدم استعادة الحساب دون الهاتف.
   - المطلوب في `F-01.2` وفق ضوابط **`ACC-REC-01`**: إنشاء مسار إداري منفصل الصلاحيات (`Support` للتحقق من المستندات وتوثيق المراجعة فقط، ومسؤول مخوّل مستقل مثل `SuperAdmin` للاعتماد — **مع حظر اعتماد موظف الدعم للطلب الذي راجعه بنفسه**)، مع اشتراط OTP على الرقم الجديد وفحص فرادته (`DEC-ACC-02`)، ومنع تغيير الهاتف قبل تمام الاعتماد والتحقق، ثم إلغاء الجلسات والأجهزة الموثوقة القديمة وإشعار المستخدم أمنياً وتوثيق التقديم والتحقق والاعتماد في `administration.audit_logs`.
3. **سياسة تغيير رقم الهاتف (DEC-REC-03):**
   - غائب تماماً عن الكود الحالي.
   - **الضوابط الصارمة المطلوبة:**
     1. إدخال كلمة المرور الحالية للتأكد من هوية صاحب الجلسة.
     2. إرسال وتحقق من OTP1 على الرقم القديم لإثبات حيازته.
     3. إرسال وتحقق من OTP2 على الرقم الجديد لإثبات امتلاكه.
     4. التأكد من فرادة الرقم الجديد عالمياً في `identity."AspNetUsers"`.
     5. تحديث `PhoneNumber` في Identity و UserManagement.
     6. إلغاء ثقة كافة الأجهزة الأخرى وإلغاء جلساتها فوراً والاحتفاظ فقط بالجهاز الحالي.
     7. توثيق العملية الحساسة في `administration.audit_logs`.

#### ب. التغييرات البرمجية المطلوبة (Backend Changes):
1. **بناء `PhoneChangeService` في موديول الهوية:**
   - توفير Endpoints تحت `api/identity/account/phone`:
     - `POST request-old-otp`: يتحقق من كلمة المرور الحالية ويرسل OTP للرقم الحالي.
     - `POST verify-old-otp`: يتحقق من رمز الرقم القديم ويصدر رمز تفويض مؤقت مشفر.
     - `POST request-new-otp`: يتأكد من عدم استخدام الرقم الجديد ويرسل رمز OTP إليه.
     - `POST confirm-change`: يتحقق من رمز الرقم الجديد والتوكيد المشفر، وينفذ تحديث الهاتف وإلغاء الأجهزة الأخرى.
2. **التكامل بين الموديولات (Cross-Module Integration):**
   - إرسال حدث تكاملي `UserPhoneNumberChangedIntegrationEvent` أو استدعاء عقد متبادل لتحديث الهاتف في ملف `user_management.user_profiles`.

#### ج. التغييرات في قاعدة البيانات (Database Schema Changes):
```sql
CREATE TABLE identity.phone_change_requests (
    request_id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE,
    old_phone_number VARCHAR(20) NOT NULL,
    new_phone_number VARCHAR(20) NOT NULL,
    old_phone_otp_digest BYTEA NOT NULL,
    old_phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
    new_phone_otp_digest BYTEA NULL,
    new_phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at_utc TIMESTAMPTZ NOT NULL,
    expires_at_utc TIMESTAMPTZ NOT NULL,
    completed_at_utc TIMESTAMPTZ NULL
);

CREATE INDEX ix_phone_change_user ON identity.phone_change_requests(user_id);
```

---

## 4. خطة الاختبارات الشاملة المطلوبة (Required Testing Matrix)

لتحقيق متطلبات الجودة الصارمة (Definition of Done) ومنع أي تراجع في اختبارات الحل الحالية (158 اختباراً)، يجب إضافة حزمة الاختبارات التالية وتصنيفها كالتالي:

### 4.1 اختبارات الوحدة (Unit Tests) المطلوبة لموديول `Hamoola.Identity.Tests`:
1. **PhoneVerification & OTP Policy:**
   - `ResendOtp_RejectsFourthAttempt_Within15Minutes`: التحقق من حظر المحاولة الرابعة خلال 15 دقيقة وإرجاع `TooManyResends`.
   - `ResendOtp_AllowsFourthAttempt_After15MinutesWindow`: التحقق من تصفير العداد بعد انقضاء 15 دقيقة.
   - `VerificationProof_RemainsValid_For24Hours`: التحقق من أن إثبات التحقق يظل صالحاً حتى 24 ساعة ولا ينتهي بعد 10 دقائق.
   - `PostgreSqlOtpStore_SavesAndRetrieves_ChallengeCorrectly`: اختبارات الحفظ والقراءة المستديمة في المخزن الجديد.
   - **اختبارات بيئات مزود SMS/OTP (`SMS-OTP-01` — `PEND-08`):**
     - `AddIdentityModule_InDevelopmentAndTesting_RegistersLocalOtpDeliveryProvider`: تفعيل `LocalOtpDeliveryProvider` في `Development` و`Testing`.
     - `AddIdentityModule_InStagingAndProduction_WithPostgreSqlAndNoSmsProvider_DoesNotFailDbStartup_AndFailsClosedOnOtpDelivery`: تهيئة PostgreSQL بنجاح في `Staging` و`Production` دون `InMemory`، وفصل فحص DB عن فحص مزود SMS في `IdentityModuleExtensions`، مع منع إرسال OTP (التسجيل / الاستعادة / تحدي الجهاز) وإرجاع خطأ آمن وواضح عند غياب المزود أو سوء إعداده.
     - `AddIdentityModule_InStagingAndProduction_RejectsLocalOrDemoProvider`: ضمان عدم تسجيل أو تفعيل `LocalOtpDeliveryProvider` أو أي مزود تجريبي في `Staging`/`Production`.
     - `IdentityOtpFlow_WithConfiguredRealSmsProviderAbstraction_DeliversViaIOtpDeliveryProvider_AcrossAllServices`: قبول مزود حقيقي مهيأ بصورة صحيحة عبر `IOtpDeliveryProvider` دون أي تعديل في منطق الهوية والمصادقة.
2. **PasswordManagement:**
   - `ChangePassword_Fails_WhenOtpIsMissingOrInvalid`: التحقق من إلزامية OTP عند تغيير كلمة المرور.
   - `ChangePassword_KeepsCurrentSessionActive_AndRevokesAllOtherSessions`: التأكد من أن جلسة المستخدم الحالية تظل صالحة وأن بقية الجلسات تُلغى فعلياً برمز سبب `PasswordChanged`.
   - `RecoverySession_PersistedInDb_SurvivesServiceRestart`: التحقق من استمرارية طلب الاستعادة بعد إعادة بناء الخدمة.
3. **SessionLifecycles & Trusted Devices:**
   - `RefreshToken_Fails_WhenAbsoluteSessionLifetime90DaysExceeded`: التحقق من رفض التدوير بعد 90 يوماً من تاريخ إنشاء الجلسة حتى لو كانت حركة المستخدم مستمرة.
   - `Login_FromUntrustedDevice_ReturnsChallenge_WithoutEmittingTokens`: التحقق من حجب الرموز وطلب OTP للجهاز الجديد.
   - `Login_FromTrustedDevice_EmitsTokens_AndRevokesPreviousActiveSession`: التحقق من سلاسة الدخول للجهاز الموثوق وتطبيق قاعدة الجلسة النشطة الواحدة.
   - `DeleteDevice_Fails_WhenDeviceIsLastRemainingDevice`: اختبار حماية منع حذف الجهاز الموثوق الأخير.
   - `DeleteDevice_Fails_WhenDeviceIsPrimary_WithoutReassignment`: اختبار حظر حذف الجهاز الرئيسي دون نقل صفته.

### 4.2 اختبارات التكامل (HTTP Integration Tests) في `Hamoola.Api.IntegrationTests`:
1. `RegistrationPersistence_AcrossServerRestart_IntegrationTests`:
   - محاكاة بدء تسجيل -> إرسال OTP -> إعادة تشغيل الـ WebApplicationFactory -> استكمال التحقق بنجاح من قاعدة بيانات PostgreSQL المشتركة.
2. `TrustedDevice_FullLifecycle_IntegrationTests`:
   - تسجيل الدخول من جهاز A -> تسجيل الدخول من جهاز B الجديد عبر OTP -> التحقق من تحول جلسة A إلى غير صالحة فورا (401 Unauthorized على الـ Endpoints المحمية) -> العودة للجهاز A وتسجيل الدخول بكلمة المرور دون OTP -> التحقق من عمل A وإلغاء B.
3. `PhoneChange_DualOtp_IntegrationTests`:
   - اختبار دورة تغيير رقم الهاتف بالكامل (كلمة مرور + كودين OTP) وتأكيد تحديث الجداول وإلغاء الأجهزة الأخرى.

---

## 5. تحليل المخاطر، التبعيات، والتوصيات الهندسية (Risks & Recommendations)

### 5.1 المخاطر المعمارية المحتملة (Identified Risks):
1. **خطر كسر الجلسات أثناء النقل (Migration Disruption):**
   - تعديل جدول `identity.sessions` بإضافة أعمدة إلزامية مثل `absolute_expires_at_utc` قد يؤثر على الجلسات السابقة إذا لم يتم تزويد أعمدة الترحيل بقيم افتراضية متوافقة (`NOW() + INTERVAL '90 days'`).
2. **خطر تجربة المستخدم عند فقدان الجهاز (UX Friction):**
   - طلب OTP عند الدخول من متصفحات الويب قد يسبب احتكاكاً متكرراً إذا لم تكن بصمة الجهاز (`DeviceIdentifier`) مخزنة في مكان مستديم داخل المتصفح (مثل `IndexedDB` أو `LocalStorage` الموقعة).
3. **خطر تعارضات الهوية المتبادلة في تغيير الهاتف:**
   - تغيير رقم الهاتف يمس موديولين: `Identity` (حيث هو اسم المستخدم الفريد للمصادقة) و `UserManagement` (حيث هو وسيلة التواصل في الملف الشخصي). أي فشل جزئي قد يخلق عدم اتساق بيانات كارثي إذا لم ينفذ في Distributed Transaction أو عبر Outbox Pattern و Domain Events مضمونة الوصول.

### 5.2 التوصيات الفنية والتنفيذية المقترحة (Engineering Recommendations):
1. **أولوية التنفيذ الأولى (P0):**
   - ترحيل مخازن الذاكرة (`InMemoryOtpStore`, `InMemoryVerificationProofStore`, `InMemoryPasswordRecoveryStore`) إلى جداول PostgreSQL فوراً لضمان عدم فقدان بيانات التسجيل عند النشر أو إعادة التشغيل.
2. **أولوية التنفيذ الثانية (P0):**
   - تعديل `IdentityOtpPolicy` لمطابقة قرارات الـ 15 دقيقة (3 محاولات) وصلاحية الـ 24 ساعة لجلسة التسجيل.
3. **أولوية التنفيذ الثالثة (P1):**
   - بناء كيان وجدول `TrustedDevice` وتعديل مسار `Login` لدعم التعرف على الأجهزة وتحدي الجهاز غير الموثوق، وفرض جلسة نشطة واحدة، مع إضافة سقف الـ 90 يوماً المطلق.
4. **أولوية التنفيذ الرابعة (P1):**
   - تصحيح Endpoint تغيير كلمة المرور بإضافة التحقق عبر OTP وإصلاح إبقاء الجلسة الحالية نشطة، وبناء دورة تغيير الهاتف برمزين OTP.

---
**نهاية التقرير التحليلي.**  
*تم الإعداد بواسطة الوكيل أ (Agent A — Identity & Authentication Specialist).*