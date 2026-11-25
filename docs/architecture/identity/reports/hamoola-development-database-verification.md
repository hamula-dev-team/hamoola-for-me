# تقرير فحص ومطابقة قاعدة بيانات Hamoola Development الفعلية
## Hamoola Platform — Hamoola Development Database Audit & Reconciliation Report

**تاريخ الفحص:** 23 نوفمبر 2026  
**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**الموديول المستهدف:** `Hamoola.Identity`  
**قاعدة البيانات المستهدفة:** `Hamoola Development` (`hamoola_dev` عبر حاوية Docker `hamoola-dev-pg` على المنفذ `5434`)  
**طبيعة المهمة:** فحص وقراءة حية شاملة وتدقيق المخطط الفعلي دون أي تعديل في البيانات أو الكود.  

---

## 1. بيانات الاتصال بقاعدة البيانات التي تم فحصها فعلياً (Connection Profile)

تم الاتصال بقاعدة البيانات المستهدفة المعتمدة للزملاء (`Hamoola Development`) وقراءة المخططات والجداول بالكامل كالتالي:

| المعامل | القيمة المحققة |
| :--- | :--- |
| **اسم الخادم في pgAdmin 4** | `Hamoola Development` |
| **اسم قاعدة البيانات الفعلي في المحرك** | `hamoola_dev` |
| **المضيف والمنفذ (Host & Port)** | `localhost:5434` / `127.0.0.1:5434` |
| **الحاوية المشغلة (Container)** | `hamoola-dev-pg` (`postgres:17-alpine`) |
| **اسم المستخدم (Username)** | `postgres` |
| **كلمة المرور (Password)** | `postgres_dev_password` |
| **ترميز قاعدة البيانات** | `UTF8` / `en_US.utf8` |
| **سلسلة الاتصال الكاملة** | `Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=postgres_dev_password;` |

---

## 2. المخططات (Schemas) والجداول الموجودة فعلياً في `Hamoola Development`

تحتوي قاعدة البيانات `hamoola_dev` على **3 مخططات (Schemas)** و **26 جدولاً فعلياً**:

### أ. المخططات (Schemas):
1. `identity`: مخطط الهوية والمصادقة (يحتوي على 16 جدولاً).
2. `user_management`: مخطط إدارة المستخدمين والملفات الشخصية (يحتوي على 10 جداول).
3. `public`: المخطط الافتراضي لـ PostgreSQL.

### ب. قائمة الجداول الفعلية الكاملة وعدد السجلات:

| المخطط | اسم الجدول الفعلي | عدد السجلات | الملاحظات والوصف |
| :--- | :--- | :---: | :--- |
| `identity` | `AspNetRoleClaims` | **0** | ادعاءات الأدوار الأمنية. |
| `identity` | `AspNetRoles` | **0** | الأدوار الأمنية في Identity. |
| `identity` | `AspNetUserClaims` | **0** | ادعاءات المستخدمين. |
| `identity` | `AspNetUserLogins` | **0** | بيانات تسجيل الدخول الخارجي. |
| `identity` | `AspNetUserRoles` | **0** | ربط المستخدمين بالأدوار. |
| `identity` | `AspNetUserTokens` | **0** | رموز النظام الخاصة بـ Identity. |
| `identity` | `AspNetUsers` | **0** | جدول المستخدمين الأساسي. |
| `identity` | `IdentitySessions` | **0** | جلسات الأجهزة النشطة (بصيغة PascalCase). |
| `identity` | `OtpChallenges` | **0** | تحديات OTP السابقة (بصيغة PascalCase). |
| `identity` | `OtpSendLogs` | **0** | سجلات إرسال OTP للمراقبة والحد من الإغراق. |
| `identity` | `PasswordRecoveries` | **0** | سجلات عمليات استعادة كلمة المرور. |
| `identity` | `PasswordRecoverySendLogs` | **0** | سجلات إرسال رموز الاستعادة. |
| `identity` | `ProvisioningRequests` | **0** | طلبات تزويد الحسابات السابقة (PascalCase). |
| `identity` | `RefreshTokens` | **0** | توكنات التجديد وسلاسل التدوير (PascalCase). |
| `identity` | `VerificationProofs` | **0** | إثباتات التحقق السابقة (PascalCase). |
| `identity` | `__EFMigrationsHistory` | **1** | سجل الترحيل الخاص بسكيما `identity`. |
| `user_management` | `CommercialProfiles` | **0** | ملفات حسابات الشركات والتجار. |
| `user_management` | `DriverProfiles` | **0** | ملفات السائقين المهنية. |
| `user_management` | `IndividualProfiles` | **0** | ملفات العملاء الأفراد. |
| `user_management` | `ProfileDocuments` | **0** | وثائق ومستندات المستخدمين. |
| `user_management` | `ProfileVerificationCases` | **0** | ملفات حالات التدقيق والمراجعة. |
| `user_management` | `RegistrationOperations` | **0** | عمليات التسجيل المرحلية. |
| `user_management` | `RegistrationProcesses` | **0** | مسارات وحالات استكمال التسجيل. |
| `user_management` | `TransportOfficeProfiles` | **0** | ملفات مكاتب النقل. |
| `user_management` | `UserProfiles` | **0** | الملفات الأساسية للمستخدمين. |
| `user_management` | `__EFMigrationsHistory` | **1** | سجل الترحيل الخاص بسكيما `user_management`. |

> [!IMPORTANT]
> **تأكيد خلو الجداول من البيانات:** تم فحص كافة الجداول الـ 26 بالكامل، وثبت أن **جميع الجداول بلا استثناء فارغة تماماً (0 سجلات)**، ولا يوجد أي سجل مستخدم أو وثيقة أو جلسة مخزنة حالياً في قاعدة التطوير.

---

## 3. تفاصيل سكيما `identity` الفعلية في `Hamoola Development`

### أ. سجل الترحيل المطبق في `identity.__EFMigrationsHistory`:
- **MigrationId المطبق:** `20261122004515_InitialIdentity`
- **ProductVersion:** `10.0.0`
*(هذا الترحيل تم تطبيقه بالأمس من فرع `feature/identity-usermanagement-postgresql`).*

### ب. بنية الجداول الموجودة داخل `identity`:
1. **جداول ASP.NET Identity السبعة:** (`AspNetUsers`, `AspNetRoles`, `AspNetUserRoles`, `AspNetUserClaims`, `AspNetRoleClaims`, `AspNetUserLogins`, `AspNetUserTokens`)
   - تطابق تام في الحقول والمفاتيح والفهارس.
2. **جدول `IdentitySessions`:**
   - الحقول: `Id` (uuid, PK), `UserId` (uuid, FK), `DeviceId` (varchar(100)), `DeviceName` (varchar(150)), `IpAddress` (varchar(50)), `UserAgent` (varchar(500)), `IsActive` (bool), `CreatedAtUtc` (timestamptz), `ExpiresAtUtc` (timestamptz), `LastActivityAtUtc` (timestamptz), `RefreshTokenExpiresAtUtc` (timestamptz), `IsAdministrativeSession` (bool), `RevokedAtUtc` (timestamptz), `RevocationReason` (varchar(250)).
   - المفتاح الأجنبي: `FK_IdentitySessions_AspNetUsers_UserId` يشير إلى `AspNetUsers(Id)`.
3. **جدول `OtpChallenges`:**
   - الحقول: `Id` (uuid, PK), `RegistrationBindingId` (uuid), `PhoneNumber` (varchar(20)), `AccountType` (integer, NULLABLE), `OtpDigest` (bytea), `HmacKeyVersion` (varchar(64)), `CreatedAtUtc` (timestamptz), `ExpiresAtUtc` (timestamptz), `ResendAvailableAtUtc` (timestamptz), `FailedAttempts` (int), `ResendCount` (int), `State` (int).
4. **جدول `RefreshTokens`:**
   - الحقول: `Id` (uuid, PK), `SessionId` (uuid, FK), `TokenFamilyId` (uuid), `TokenHash` (bytea, Unique), `IssuedAtUtc` (timestamptz), `ExpiresAtUtc` (timestamptz), `State` (int), `ReplacedByTokenId` (uuid), `RotatedAtUtc` (timestamptz), `RevokedAtUtc` (timestamptz).
   - المفتاح الأجنبي: `FK_RefreshTokens_IdentitySessions_SessionId` يشير إلى `IdentitySessions(Id)`.
5. **جدول `VerificationProofs`:**
   - الحقول: `Id` (uuid, PK), `ProofDigest` (bytea, Unique), `EncryptedProof` (bytea), `HmacKeyVersion` (varchar(64)), `EncryptionKeyVersion` (varchar(64)), `RegistrationBindingId` (uuid), `PhoneNumber` (varchar(20)), `CreatedAtUtc` (timestamptz), `ExpiresAtUtc` (timestamptz), `ConsumedAtUtc` (timestamptz).
6. **جدول `ProvisioningRequests`:**
   - الحقول: `Id` (uuid, PK), `RegistrationBindingId` (uuid), `RequestFingerprint` (bytea), `PhoneNumber` (varchar(20)), `IdentityUserId` (uuid, FK), `CreatedAtUtc` (timestamptz).
   - المفتاح الأجنبي: `FK_ProvisioningRequests_AspNetUsers_IdentityUserId` يشير إلى `AspNetUsers(Id)`.
7. **جداول إضافية سابقة للمراقبة والاستعادة:**
   - `OtpSendLogs`: لتتبع مرات الإرسال ومنع الإغراق.
   - `PasswordRecoveries`: لإدارة دورة استعادة كلمة المرور المشفرة.
   - `PasswordRecoverySendLogs`: لتتبع مرات إرسال استعادة كلمة المرور.

---

## 4. مقارنة المخطط الفعلي مع نموذج الكود الحالي (Gap Analysis)

عند مقارنة المخطط الفعلي في `Hamoola Development` مع كود المرحلة الأولى الذي تم إعداده في فرعنا الحالي:

| وجه المقارنة | الموجود فعلياً في `Hamoola Development` (`hamoola_dev`) | المنفذ في المرحلة الأولى في فرعنا الحالي |
| :--- | :--- | :--- |
| **سجل ترحيل الهوية** | مسجل الترحيل `20261122004515_InitialIdentity` تحت `identity.__EFMigrationsHistory`. | فرعنا كان يستند لـ `20261118014331_InitialIdentity` في `public.__EFMigrationsHistory`. |
| **تسمية الجداول** | نمط **PascalCase** (`OtpChallenges`, `IdentitySessions`, `RefreshTokens`, `VerificationProofs`, `ProvisioningRequests`). | نمط **snake_case** (`otp_challenges`, `user_sessions`, `refresh_tokens`, `verification_proofs`, `provisioning_requests`). |
| **جدول قفل الهاتف** | **غير موجود** في `hamoola_dev` (تم حظر الـ OTP عبر حقول مدمجة). | كيان وتكوين جديد مستقل `phone_lockouts` لفصل قفل الهاتف عن قفل الحساب. |
| **عمود `AccountType` في OTP** | **موجود** في جدول `OtpChallenges` الفعلي (`AccountType integer NULL`). | **محذوف تماماً** التزاماً بقرارات العزل المعماري وحيادية الهوية. |
| **حقول إثبات التحقق** | يستخدم `HmacKeyVersion` و `EncryptionKeyVersion` و `ProofDigest bytea`. | يستخدم `KeyVersion` و `ProofDigest varchar(128)` و `EncryptedProof` قابل للقيم الفارغة لتطهيره بعد الاستهلاك. |
| **جداول الاستعادة والإرسال** | موجودة فعلياً: `PasswordRecoveries`, `OtpSendLogs`, `PasswordRecoverySendLogs`. | تم تمثيلها في المخازن الحالية ولم تُفرد كجداول دومين في نموذج المرحلة الأولى. |

---

## 5. التعارضات والمخاطر المعمارية قبل تنفيذ المرحلة الثانية (Critical Conflicts & Risks)

1. **خطر تكرار الجداول في نفس السكيما:**  
   إذا قمنا بتوليد Migration جديد بناءً على تكوينات `snake_case` الحالية دون معالجة المخطط القائم في `hamoola_dev`، سيقوم EF Core بمحاولة إنشاء جداول جديدة (`otp_challenges` بجانب `OtpChallenges`، و `user_sessions` بجانب `IdentitySessions`) داخل نفس السكيما `identity`!
2. **خطر تعارض جدول تاريخ الترحيل (`__EFMigrationsHistory`):**  
   في `hamoola_dev`، جدول الترحيلات يقع داخل السكيما المستقلة `identity.__EFMigrationsHistory` ومسجل فيه الترحيل `20261122004515_InitialIdentity`. بينما ترحيلات فرعنا المحلي السابقة كانت تسجل في `public.__EFMigrationsHistory` باسم `20261118014331_InitialIdentity`.
3. **فرصة ذهبية لعدم وجود بيانات (0 Data Loss Risk):**  
   نظراً لأن قاعدة `Hamoola Development` **فارغة تماماً من أي بيانات حقيقية (0 سجلات في كافة الجداول الـ 26)**، فإن عملية التوفيق والمواءمة أو إعادة التهيئة النظيفة للمخطط لا تنطوي على أي خطر لفقدان البيانات إطلاقاً.

---

## 6. الخيارات المعمارية المتاحة للمعالجة (Architectural Options)

قبل إصدار أي ترحيل جديد، نقترح الخيارين التاليين لحسم التباين بين قاعدة `Hamoola Development` ونموذج الكود:

### الخيار (أ) — المواءمة المعمارية الكاملة وإعادة البناء النظيف (Clean Realignment - Recommended):
- استغلال خلو قاعدة `hamoola_dev` من البيانات بالكامل.
- تنظيف سكيما `identity` في `hamoola_dev` لإزالة جداول الـ PascalCase والترحيل القديم.
- اعتماد تكوينات وتسميات المرحلة الأولى المحسومة معمارياً (`snake_case`، وجود `phone_lockouts`، إزالة `AccountType`، وتطهير الإثباتات).
- تطبيق الترحيل الجديد ليصبح المخطط الفيزيائي في `Hamoola Development` متطابقاً 100% مع أحدث قرارات المنصة ووثائق الـ ADRs.

### الخيار (ب) — مطابقة التكوينات البرمجية مع أسماء الجداول القائمة في `hamoola_dev` (In-Place Schema Mapping):
- تعديل كلاسات التكوين في الكود لتستهدف أسماء الجداول القائمة (`OtpChallenges`, `IdentitySessions`, إلخ).
- إنشاء ترحيل تكميلي يقتصر على تعديل الأعمدة وإضافة جدول `PhoneLockouts` وجدول تاريخ الترحيلات في `identity`.

---

## 7. حالة التوقف وبوابة المراجعة (Stage-Gate Hold)

- تم إنجاز الفحص الحي الكامل والشامل لقاعدة `Hamoola Development` وتوثيق كل جدول وعمود وقيد.
- **العمل متوقف بالكامل؛ لم يتم إجراء أي تعديل برمجياً أو على قاعدة البيانات.**
- نحن بانتظار قراركم وتوجيهكم بشأن الخيار المعماري المفضل لمعالجة التباين قبل البدء في المرحلة الثانية.

