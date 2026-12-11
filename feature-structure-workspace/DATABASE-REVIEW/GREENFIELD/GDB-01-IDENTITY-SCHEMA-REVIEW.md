# GDB-01-IDENTITY-SCHEMA-REVIEW — المراجعة الشاملة لمخطط `identity` وتصميمه المستهدف في `Greenfield`

| الحقل | القيمة |
|---|---|
| **المرحلة** | `GDB-01` — مراجعة مخطط `identity` (بعد اعتماد `GDB-00` في Commit `ac7e680635a279a2842e1833e3a5967a520b1434`) |
| **الموديول المالك المستهدف** | `Hamoola.Identity` (`BACKEND-REBUILD-03`) |
| **خط الأساس المفحوص (`As-Is`)** | [`HAMOOLA-DEV-ACTUAL-INVENTORY.md`](../HAMOOLA-DEV-ACTUAL-INVENTORY.md) + فحص عميق للصلاحيات و`pg_attribute.attacl` و`pg_proc` في `hamoola_dev` |
| **حالة الوثيقة** | **`Completed — Awaiting Product Owner Approval before GDB-02`** *(لا تنفيذ DDL أو EF أو Migrations في هذه المرحلة)* |
| **التاريخ** | `2026-12-11` |

---

## 1. الملخص التنفيذي

شمل الفحص بالقراءة فقط جميع عناصر مخطط `identity` في `hamoola_dev` (**`25` جدولاً، `253` عموداً، `266` قيداً، `82` فهرساً، `2` Sequences، `10` دوال مخصصة، `1` Trigger، و`8` أدوار خادم**).

### أبرز نتائج المراجعة والتوصيات
1. **إسقاط الإرث غير المستخدم (`7` جداول) وتأجيل خارج نطاق V1 (`2` جدولان):**
   - إسقاط جداول الأدوار والمطالبات الإرثية لـ EF Identity (`AspNetRoles`, `AspNetUserRoles`, `AspNetRoleClaims`, `AspNetUserClaims`, `AspNetUserLogins`, `AspNetUserTokens` — `6` جداول فارغة بلا مبرر وظيفي) بالإضافة إلى `phone_lockouts` غير المستخدم فعلياً (`identity-module-reference.md §7.3`) ما لم يقر المالك قفل هاتف عابر للتحديات.
   - تأجيل جدولي `password_recoveries` و`password_recovery_send_logs` لما بعد `V1` (`CAND-003` حسب `CAND-002 G2`).
   - إبقاء `16` جدولاً وظيفياً أساسياً (منها `__EFMigrationsHistory` لترحيلات `Greenfield` المستقبلية): `users` (إعادة هيكلة `AspNetUsers`) + `5` جداول تسجيل (`otp_challenges`, `otp_send_logs`, `verification_proofs`, `provisioning_requests` — أو `4` بعد إسقاط `phone_lockouts`) + `6` جداول مصادقة وأجهزة (`trusted_devices`, `user_sessions`, `refresh_tokens`, `device_verification_challenges`, `device_otp_send_logs`, `restricted_access_records`) + `4` جداول إدارية معزولة (`admin_accounts`, `admin_bootstrap_state`, `admin_sessions`, `admin_refresh_tokens`). *(ملحوظة: المجموع `1 + 4 + 6 + 4 + 1 (__EFMigrationsHistory) = 16` جدولاً في `Greenfield`).*
2. **معالجة العيوب الهيكلية والأمنية المؤكدة:**
   - سد فجوة تفرد رقم الهاتف الغائب عن `AspNetUsers` (`DEF-001`).
   - تحويل حقول الحالة الرقمية المبهمة (`otp_challenges.state`, `AspNetUsers.account_status`) إلى نصوص مضبوطة بـ `CHECK Constraints` واضحة (`DEF-005`).
   - إضافة أعمدة مصالحة `Android SMS Gateway` (`provider_message_id`) إلى `otp_send_logs` و`device_otp_send_logs` (`DEF-004`, `DEF-019`).
   - تطهير `user_sessions` في `Greenfield` من بقايا الجلسات الإدارية التاريخية (`is_administrative_session`) لتكون جميع صفوفها خارجية وإلزامية الارتباط بـ `trusted_device_id` و`max_session_expires_at_utc` وفق `DCL-C2-03` (`DEF-008`).
   - فصل أدوار PostgreSQL الخاصة بتشغيل التطبيق (`app_runtime`، و`adm001_coordinator`) ومنع عضوية أدوار الهجرات في أدوار المالك دون مبرر (`DEF-021`).

---

## 2. جرد كامل لعناصر مخطط `identity` في `hamoola_dev`

### 2.1 إحصائية الكائنات والصلاحيات
- **الجداول (`25`):** `AspNet*` (`7`) + `__EFMigrationsHistory` (`1`) + تسجيل `CAND-001` (`5`) + دخول وأجهزة واستعادة `CAND-002` (`8`) + حسابات وجلسات الإدارة `FEAT-ADM-001` (`4`).
- **الأعمدة / القيود / الفهارس / التسلسلات:** `253` عموداً، `266` قيداً (`25 PK`, `26 FK`, `2 UNIQUE`, `44 CHECK`, `169 NOT NULL`)، `82` فهرساً، `2` Sequences (`AspNetRoleClaims_Id_seq`, `AspNetUserClaims_Id_seq` على جداول مقترح إسقاطها).
- **الدوال (`10`) والمحفزات (`1`):**
  - `9` دوال `SECURITY DEFINER` مملوكة لـ `adm001_routine_owner` (`adm001_bootstrap`, `adm001_complete_login`, `adm001_create_employee`, `adm001_credential_lookup`, `adm001_record_qualified_activity`, `adm001_revoke_sessions`, `adm001_rotate_refresh_token`, `adm001_update_employee`, `adm001_validate_session`) — كلها تضبط `search_path=pg_catalog` وتقتصر صلاحية `EXECUTE` فيها على `adm001_coordinator` و`adm001_routine_owner`.
  - دالة محفز `enforce_external_refresh_token_session_cap()` (مملوكة لـ `postgres`, `SECURITY INVOKER`, `search_path=pg_catalog`) مرتبطة بالمحفز `trg_refresh_tokens_session_max_cap` على `identity.refresh_tokens`.
- **نتيجة فحص الـ ACLs والأدوار الفعلي (`GDB-01 Audit`):**
  - جدولاً الـ `4` لـ `FEAT-ADM-001` مملوكة لـ `adm001_schema_owner` مع امتيازات عمودية (`pg_attribute.attacl`) دقيقة لـ `adm001_routine_owner` (`SELECT`, `INSERT` محدد، و`UPDATE` محصور بالأعمدة المتغيرة فقط؛ ولا صلاحية لـ `PUBLIC` أو `app_runtime` أو `adm001_coordinator` المباشر).
  - بقية الجداول الـ `21` مملوكة لـ `postgres` بـ `relacl = null`؛ وأدوار `app_runtime` و`cand002_app_runtime` **لا تملك حالياً أي صلاحية `USAGE` على المخطط أو `DML` على أي جدول في `identity`**، بينما يظهر الدور `cand002_migrator` عضواً في `adm001_schema_owner` (`DEF-021`).

---

## 3. مراجعة تفصيلية لكل جدول من الجداول الـ `25`

> التزاماً بضوابط `GDB-01`، يغطي كل بند: الغرض، المالك، المرجع، الأعمدة/الأنواع/Nullability، القيود والعلاقات والفهارس، الحالات، التزامن، الأمان/الاحتفاظ، **التصنيف النهائي**، السبب والأثر والاختبارات.

### المجموعة أ — حساب المستخدم وإرث `ASP.NET Core Identity` (`7` جداول)

#### 3.1 `identity."AspNetUsers"` ← المستهدف: **`identity.users` (`Refactor / Consolidate`)**
- **الغرض والمسؤولية:** حساب الدخول البشري للمستخدمين الخارجيين (رقم الهاتف، كلمة المرور المجزأة، حالة الحساب `Active/Suspended/Disabled`, عداد الفشل، الطوابع الأمنية).
- **الموديول المالك:** `Hamoola.Identity`.
- **المرجع الوظيفي:** `CAND-001 Q1.2, Q3.1, Q3.5, Q6.1`؛ `CAND-002 G2`؛ `AD-047`, `AD-052`, `UM-REVIEW-01`.
- **الأعمدة الحالية وتدقيقها (`18` عموداً):** يحمل `Id`, `CreatedAt`, `UserName`, `NormalizedUserName`, `Email`, `NormalizedEmail`, `EmailConfirmed`, `PasswordHash`, `SecurityStamp`, `ConcurrencyStamp`, `PhoneNumber (text NULL)`, `PhoneNumberConfirmed`, `TwoFactorEnabled`, `LockoutEnd`, `LockoutEnabled`, `AccessFailedCount`, `IsEnabled (default true)`, `account_status (int default 1)`.
  - *ملاحظات العيوب:* البريد الإلكتروني (`Email*`) غير مستخدم في التسجيل أو الدخول في `V1`؛ `PhoneNumber` بلا طول محدد وبلا `UNIQUE` (`DEF-001`)؛ `account_status (int)` و`IsEnabled` يمثلان ازدواجاً يتطلب قيد مزامنة؛ `TwoFactorEnabled` لا يقابله متطلب `2FA` مستقل هنا.
- **القيود والفهارس:** حالياً `PK_AspNetUsers`, `UserNameIndex (UNIQUE)`, `EmailIndex`, `ix_aspnetusers_account_status`, و`chk_aspnetusers_account_status_is_enabled_sync`. هدف `10` علاقات `FK` واردة في `identity`.
- **الحالات ودورة الحياة:** `Active`, `Suspended`, `Disabled` (`UM-REVIEW-01`)؛ لا يُسمح بتسجيل الدخول قبل وصول `RegistrationProcess` إلى `Completed` (`G2-05`).
- **التزامن ومنع التكرار:** يضمن القيد `UNIQUE (phone_number_e164)` + معاملة `ProvisionAsync` منع حسابين لنفس الهاتف حتى مع التزامن (`Q7.1`).
- **الأمان والاحتفاظ:** `password_hash` بناتج `IPasswordHasher` فقط؛ يُمنع استرداد الحسابات الإدارية من هذا الجدول (`FEAT-ADM-001`)؛ ولا يُحذف الصف حفاظاً على أثر التدقيق (`Disabled` بدل الحذف).
- **التصنيف النهائي:** **`Refactor / Consolidate` → إلى `identity.users`** *(رهن اعتماد المالك في `§8 #1`: إسقاط حقول البريد/`2FA` وتسميات `AspNet` أو الإبقاء عليها)*.
- **السبب والأثر والاختبارات:** يتوافق مع إزالة حزمة `Microsoft.AspNetCore.Identity.EntityFrameworkCore` في `BACKEND-REBUILD-05` ويحسم `DEF-001` و`DEF-005`؛ الاختبارات المطلوبة: تفرد رقم الهاتف، انتقالات `account_status`, وقفل المحاولات الفاشلة.

#### 3.2–3.7 `AspNetRoles`, `AspNetUserRoles`, `AspNetRoleClaims`, `AspNetUserClaims`, `AspNetUserLogins`, `AspNetUserTokens` (**`Drop from Greenfield`**)
- **الغرض في `hamoola_dev`:** جداول بنية `ASP.NET Core Identity` الافتراضية (`0` صفوف في جميعها).
- **الموديول المالك:** `Hamoola.Identity`.
- **التحليل مقابل المتطلبات:**
  - الأدوار في النظام محصورة بالموظفين الإداريين فقط وتُحفظ في `administration.admin_employees` (`ADM-001-DEC-02`)، والمستخدم الخارجي ليست له أدوار `AspNetRoles` (`Default` مستخدم، وبصلاحيات مشتقة من `PrimaryIntent`/الصفات في `UserManagement` وليس `AspNetUserRoles`).
  - لا يوجد مزودو دخول خارجيون (`Google/Apple Login` في `AspNetUserLogins`) أو `UserTokens` أو `RoleClaims` في `CAND-001`, `CAND-002`, أو `FEAT-ADM-001`.
- **التصنيف النهائي:** **`Drop from Greenfield`** (`DEF-009`).
- **السبب والأثر والاختبارات:** تنظيف المخطط من `6` جداول و`2` Sequences غير مستخدمة وتأكيد عدم وجود أي اعتماد عليها أثناء بناء `Identity`.

---

### المجموعة ب — مسار تسجيل `CAND-001` الداعم (`5` جداول)

#### 3.8 `identity.otp_challenges` (**`Keep / Correct`**)
- **الغرض:** حفظ تحدي الـ `OTP` لعملية التسجيل (`RegistrationBindingId`), رقم الهاتف, تجزئة الرمز، محاولات الفشل (`5`), وموعد إعادة الإرسال والانتهاء (`5` دقائق).
- **الموديول المالك:** `Hamoola.Identity` (`Q1.2`, `Q3.4`, `Q6.1`, `Q7.1`).
- **الأعمدة والفجوات:** `id (uuid PK)`, `registration_binding_id (uuid NOT NULL)`, `phone_number (varchar(20) NOT NULL)` ← يوحد اسمه إلى `phone_number_e164`, `code_hash (varchar(256))`, `hmac_key_version`, `expires_at_utc`, `resend_available_at_utc`, `attempt_count (default 0)`, `resend_count (default 0)`, `state (integer)` ← **عيب `DEF-005`**: يجب تحويله إلى `varchar(24)` مع `CHECK (state IN ('PendingDispatch', 'Active', 'Verified', 'Locked', 'Invalidated', 'Expired'))` أو `Active/Verified/Locked/Invalidated/Expired` حسب `Fail-Closed`، وإضافة `retention_until_utc` الصريح (`24h` بعد الانتهاء — `Q3.4`).
- **القيود والفهارس:** إضافة `CHECK (attempt_count BETWEEN 0 AND 5)`، وإضافة فهرس فريد جزئي **`ux_otp_challenges_single_active_binding ON (registration_binding_id) WHERE state = 'Active' AND is_consumed = false`** (`DCL-C2-04 #4`, `Q7.1`)؛ `ix_otp_challenges_phone_expires` للأرشفة والتنظيف.
- **التزامن والأمان والاحتفاظ:** يخضع لـ `pg_advisory_xact_lock(registration_binding_id)` عند Verify/Resend/Invalidate (`Q7.1`)؛ يُحفظ مجزأً بـ `HMACSHA256` فقط، ويبقى `24h` بعد الانتهاء (`ExpiredChallengeRetention`).
- **الاختبارات المطلوبة:** `5` أخطاء ← `Locked`, انتهاء `5m`, إبطال التحدي السابق عند `Resend` أو `InvalidateRegistrationOtpAsync`, ومنع تحديين نشطين لنفس المحاولة تحت التزامن.

#### 3.9 `identity.otp_send_logs` (**`Keep / Correct`**)
- **الغرض:** السجل الذري المشترك لضبط حدود الإرسال على الهاتف (`60s` cooldown، `6/ساعة`، `10/24 ساعة`) ونموذج الحجز ثلاثي المراحل ومعالجة غموض `Android SMS Gateway`.
- **الموديول المالك:** `Hamoola.Identity` (`SMS-OTP-01`, `DCL-C1-02`, `Q3.4`, `Q5.5`, `Q6.3`).
- **الأعمدة والفجوات (`DEF-004`):** يحتوي حالياً `5` أعمدة فقط (`id`, `phone_number`, `sent_at_utc`, `reservation_expires_at_utc`, `status`). **يجب التصحيح بإضافة:**
  - `registration_binding_id uuid NULL/NOT NULL` (لتتبع المحاولة التي حجزت الرسالة)
  - `provider_message_id varchar(128) NULL` (شرط أساسي لتمكين استعلام البوابة عن الحجوزات المعلقة بعد `90s` في `DCL-C1-02`)
  - `completed_at_utc timestamptz NULL` (التماثل مع `device_otp_send_logs` وتوثيق وقت التسوية `Succeeded`/`FailedReleased`).
- **الحالات والقيود:** `status IN ('Reserved', 'Succeeded', 'FailedReleased')` مع CHECK تناسق الحجز (بلا `DEFAULT 'Succeeded'` لمنع الافتراض المتفائل!).
- **التزامن:** `pg_advisory_xact_lock` على `phone_number_e164`؛ فهرس `ix_otp_send_logs_phone_quota` على `(phone_number_e164, sent_at_utc DESC)` و`WHERE status = 'Reserved'` للمصالحة بعد `90s`.
- **الاختبارات المطلوبة:** إنفاذ `60s`, `6/h`, `10/24h`، بقاء الحجز عند `Reserved` `90s` وعدم تحريره عشوائياً، وتحريره إلى `FailedReleased` فقط عند إثبات الفشل (`Fail-Closed`).

#### 3.10 `identity.phone_lockouts` (**`Drop from Greenfield`** *— رهن تأكيد المالك في `DEF-006`*)
- **الغرض الملاحظ:** `phone_number PK`, `lockout_level`, `locked_until_utc`. أثبتت `identity-module-reference.md §7.3` أنه غير مستخدم برمجياً في وقت التشغيل (`0` صفوف).
- **السبب:** `CAND-001 Q3.4` و`CAND-002 3.6.16` يقفلان التحدي (`OtpChallenge` / `DeviceVerificationChallenge`) بعد `5` أخطاء، بينما تضبط `otp_send_logs` و`device_otp_send_logs` سقوف الإرسال؛ ولا يوجد نص وظيفي معتمد لقفل زمني متعدد المستويات (`lockout_level`) على رقم الهاتف خارج التحديات وسجلات الإرسال.
- **الأثر والبديل:** إسقاطه يبسط النموذج ويمنع الارتباك، إلا إذا اعتمد المالك قاعدة قفل هاتف صريحة عابرة للعمليات (`§8 #4`).

#### 3.11 `identity.verification_proofs` (**`Keep / Correct`**)
- **الغرض:** إثبات التحقق الداخلي أحادي الاستخدام المملوك لـ `Identity` حصراً (`10` دقائق — `G2-03`)، ويدعم الإرجاع `Idempotent` عند تكرار `VerifyOtpAsync` (`Q7.1`).
- **التحسينات المطلوبة في `Greenfield` (`DEF-022`):**
  - إضافة `otp_challenge_id uuid NOT NULL UNIQUE FK -> identity.otp_challenges(id) ON DELETE RESTRICT` لفرض ربط `1:1` مع التحدي الفائز.
  - إضافة `invalidated_at_utc timestamptz NULL` صريحاً (بدل تعديل `expires_at_utc` أو المسح فقط) لعمليات `InvalidateRegistrationOtpAsync` (`Q7.1`), مع قيد `CHECK (NOT (is_consumed = true AND invalidated_at_utc IS NOT NULL))`.
  - الإبقاء على `encrypted_proof bytea` داخلياً لإعادة الإرجاع الآمن أثناء `VerifyOtpAsync` (`Q7.1`), ومسحه بـ `NULL` فور الاستهلاك أو الإبطال!
- **التزامن والأمن:** قفل `RegistrationBindingId`؛ الاستهلاك الذري داخل معاملة `ProvisionAsync` (`Q7.1`).

#### 3.12 `identity.provisioning_requests` (**`Keep / Correct`**)
- **الغرض:** ضمان `Idempotency` وعدم تكرار `ApplicationUser` تحت التزامن والانقطاع (`G2-04`, `Q7.1`), والمرجع الحاسم لـ `GetProvisioningStatusAsync`.
- **المراجعة والتحسينات (`DEF-007`, `DEF-022`):**
  - تغيير `FK identity_user_id` من `ON DELETE CASCADE` إلى **`ON DELETE RESTRICT`** لحماية سجل الـ Provisioning، وإضافة **`UNIQUE (identity_user_id)`** لمنع ربط حساب واحد بطلبين.
  - الإبقاء على `client_channel`, `device_id`, `encrypted_initial_device_secret`, `initial_device_secret_expires_at_utc`, `initial_device_secret_key_version` رهناً بحسم `DEF-007` (الاحتفاظ بالاسترداد المشفر `2m` في `Identity` أم `UserManagement` — وتوصيتنا ببقائها هنا في `Identity` لأن `TrustedDevice` و`DeviceSecretToken` ملك أصيل لـ `Identity` حسب `BACKEND-REBUILD-03`).

---

### المجموعة ج — المصادقة والأجهزة والجلسات الخارجية والوصول المقيد (`CAND-002` — `8` جداول)

#### 3.13 `identity.trusted_devices` (**`Keep / Correct`**)
- **الغرض:** سجل الأجهزة الموثوقة للمستخدم الخارجي (`90` يوماً، جهاز رئيسي نشط واحد `is_primary`, تدوير `DeviceSecretToken` مع فترة سماح `5` دقائق).
- **المرجع:** `CAND-002 G2`, `BE-REVIEW-01`, `DCL-C2-04 #2/#3`.
- **القيود المحققة وفرص التحسين (`DEF-020`):** الفهارس الجزئية `ux_trusted_devices_user_single_primary` و`ux_trusted_devices_user_device_uuid_active` وقيد القنوات `('Mobile', 'WebPlatform', 'PartnerWeb')` (يمنع `AdminWeb`!) ممتازة وتُحفظ. **التحسينات:** `FK user_id` → `ON DELETE RESTRICT`، قيد طول الـ Hash (`32` بايت أو non-empty)، وقيد تناسق لزوج التدوير (`previous_device_secret_token_hash IS NULL = previous_secret_grace_until_utc IS NULL`).

#### 3.14 `identity.user_sessions` (**`Keep / Correct`**)
- **الغرض:** الجلسات التشغيلية للمستخدم الخارجي عبر `Web Scope`, `ShipperApp Session Scope`, و`DriverApp Session Scope` (`AD-052`, `30` يوماً سقفاً مطلقاً)، مع استرداد نتيجة Login لمدة `2` دقيقة (`DCL-C2-05`).
- **التصحيحات الإلزامية في `Greenfield` (`DEF-008`, `DEF-020`):**
  1. **إسقاط `is_administrative_session` بالكامل:** الجلسات الإدارية معزولة في `identity.admin_sessions` (`DCL-C2-03`, `FEAT-ADM-001`).
  2. **إلزام `NOT NULL`** على `trusted_device_id` و`max_session_expires_at_utc` لجميع الصفوف في `Greenfield` (انتفاء حاجة التوافق التاريخي مع جلسات قديمة غير مصنفة!).
  3. حذف عمود `revoke_reason` النصي المكرر مع `revoke_reason_code`، وفرض تناسق: `(is_active = true AND revoked_at_utc IS NULL AND revoke_reason_code IS NULL) OR (is_active = false AND revoked_at_utc IS NOT NULL AND revoke_reason_code IS NOT NULL)`.
  4. إضافة `CHECK` صريح لقيم `application_scope` (`WebScope`, `ShipperAppScope`, `DriverAppScope` — الأسماء التقنية المعتمدة دون `AdminScope`) و`client_channel` (`Mobile`, `WebPlatform`, `PartnerWeb`).
  5. الإبقاء على `ux_user_sessions_user_application_scope_single_active_external` (أصبح يشمل كل الصفوف النشطة `WHERE is_active = true`) و`ux_user_sessions_login_operation_id` وقيود نافذة الدقيقتين.

#### 3.15 `identity.refresh_tokens` (**`Keep / Correct`**)
- **الغرض:** رموز التحديث الخارجية، تتبع العائلة `token_family_id`, كشف إعادة الاستخدام, نافذة استرداد الدقيقتين (`DCL-C2-06`), وضمان عدم تجاوز حد الجلسة المطلق (`30` يوماً) عبر `trg_refresh_tokens_session_max_cap`.
- **التحسينات:** تحويل `FK session_id` إلى `ON DELETE RESTRICT`، وتقييم إبقاء Trigger `enforce_external_refresh_token_session_cap()` مضافاً إليه `CHECK (expires_at_utc > created_at_utc)` و`ux_refresh_tokens_token_hash` (مع تأكيد العلاقة الدقيقة بين `is_revoked` و`rotated_at_utc` في `GDB-06/07`).

#### 3.16 `identity.device_verification_challenges` (**`Keep / Correct`**)
- **الغرض:** تحديات `OTP` لمسارات `CAND-002` الأربعة (`NewDeviceLogin`, `TrustExpiredRelogin`, `AccountRecoveryKeepPhone`, `ChangePasswordVerification`).
- **المرجع:** `CAND-002 G2 (3.6.7, 3.6.16)`, `DCL-C2-04 #4`, `DCL-C2-07`.
- **التقييم:** تصميم القيود الحالية (`chk_device_verification_challenges_context_consistency`, `ux_device_verification_challenges_active_context`) قوي ومتوافق مع القرارات. **التحسينات في `Greenfield`:** إضافة `CHECK` صريح لقيم `application_scope` و`client_channel` (منع `AdminWeb`/`AdminScope`)، وقيد `failed_attempts <= 5`، و`ON DELETE RESTRICT` على `user_id`.

#### 3.17 `identity.device_otp_send_logs` (**`Keep / Correct`**)
- **الغرض:** حجز إرسال `OTP` لتحديات الأجهزة بحدود `CAND-002` المستقلة (`5m` صلاحية OTP، `60s` إعادة إرسال، `3` إرسالات خلال `15` دقيقة — `DCL-C2-07`) ودورة `Reserved / Succeeded / FailedReleased`.
- **التصحيح (`DEF-019`):** إضافة `provider_message_id varchar(128) NULL` لدعم مصالحة `Android SMS Gateway` بعد `90s` (`DCL-C2-07`)، وفهرس للمصالحة غير مقيد بفرض المالك على العمود. *(انظر مسألة #3 حول توحيد جدولي `otp_send_logs` أم الإبقاء على استقلالهما).*

#### 3.18 `identity.restricted_access_records` (**`Keep / Correct`**)
- **الغرض:** إدارة اعتماد الوصول المقيد المستقل لمدة `24` ساعة ثابتة لحسابات `Suspended` (`G2-3.6.8/15..22`, `DCL-C2-04 #5`, `DCL-C2-08`), تتبع `issuance_attempt_id`, وتصعيد الدعم `RequiresSupportReview` بعد `15` دقيقة عند استمرار غموض الحالة.
- **التحسينات:** إضافة `CHECK` صريح على `application_scope`, وقيد زمني يؤكد عدم تجاوز مدة `24h` (`expires_at_utc = issued_at_utc + interval '24 hours'` أو `<=`), و`UNIQUE` جزئي أو قيد على `issuance_attempt_id` لمنع تضارب المحاولة، مع الإبقاء على `ux_restricted_access_records_user_application_scope_active` و`ON DELETE RESTRICT`.

#### 3.19–3.20 `identity.password_recoveries` و`identity.password_recovery_send_logs` (**`Defer Post-V1 — CAND-003`**)
- **السبب الحاسم من المصادر (`CAND-002 WORKING-ANALYSIS-G0-G2.md:30` و`DEF-016`):**
  - استعادة كلمة المرور المنسية خارج الجلسة تتبع **`CAND-003`** وتخرج صراحةً عن نطاق `CAND-001` و`CAND-002` (`V1` الحالي)! كما أن الجدولين يفتقران إلى الحجز الثلاثي المراحل والقيود الحديثة.
- **الأثر:** يُؤجلان إلى مرحلة `CAND-003` ولا يُنشآن في `Greenfield V1` لتجنب تحميل الدورة الحالية بنطاق لم تبدأ مراجعته أو اعتماده.

---

### المجموعة د — مسار الإدارة المعزول `FEAT-ADM-001` وتاريخ الترحيلات (`5` جداول)

#### 3.21 `identity.admin_accounts` (**`Keep / Correct`**)
- **الغرض:** حسابات دخول موظفي الإدارة المستقلة (`email`/`normalized_email`, `password_hash`, `is_enabled`, `failed_login_count`, `lockout_end_utc`).
- **التقييم:** مطابق تماماً لـ `FEAT-ADM-001` و`ADM-001-DEC-01/04/14` و`DCL-ADM-14/15`؛ يُحتفظ به مع نفس القيود وعدم الربط بـ `users`.

#### 3.22 `identity.admin_bootstrap_state` (**`Keep / Correct`**)
- **الغرض:** صف مفرد (`id = 1`, `is_completed`) لضمان تهيئة `SuperAdmin` واحد لمرة واحدة فقط (`ADM-001-DEC-01`).
- **التقييم:** مطابق بالكامل (`id = 1`, `ck_admin_bootstrap_state_completion_consistency`, `FK -> admin_accounts ON DELETE RESTRICT`).

#### 3.23 `identity.admin_sessions` (**`Keep / Correct`**)
- **الغرض:** جلسات `AdminWeb` (`Admin Scope` المستقل: `30` دقيقة خمول، `8` ساعات حد مطلق، بلا IP/User-Agent/DeviceId، جلسة نشطة واحدة، رموز إنهاء خمسة `IdleTimeout`, `AbsoluteMaxCapReached`, `ReplacedByNewLogin`, `UserLogout`, `AdminRevoked`).
- **التقييم:** مطابق تماماً لـ `FEAT-ADM-001 DATABASE-IMPLEMENTATION-PLAN.md` و`DCL-ADM-12/17`. *(تجدر مراعاة ضبط `last_activity_at_utc >= created_at_utc` عند تحديث النشاط المؤهل).*

#### 3.24 `identity.admin_refresh_tokens` (**`Keep / Correct`**)
- **الغرض:** رموز التحديث الإدارية أحادية الاستخدام وعائلاتها (`token_hash 32 bytes UNIQUE`, `parent_token_id UNIQUE` لمنع تفرع شجرة التدوير).
- **التقييم:** مطابق تماماً لـ `FEAT-ADM-001`. *(تحسين اختياري: تناسق أن لا تتجاوز `expires_at_utc` الحد المطلق للجلسة أو التحقق الصارم داخل الروتين).*

#### 3.25 `identity.__EFMigrationsHistory` (**`Keep / Re-establish Cleanly in Greenfield`**)
- يحتفظ به كجدول تقني مملوك لمسار ترحيلات `ApplicationIdentityDbContext` الجديدة في `Greenfield` عند بدء مرحلة التنفيذ (دون خلطه بسجلات `hamoola_dev` القديمة).

---

## 4. مصفوفة المتطلبات والقرارات مقابل عناصر قاعدة البيانات

| المتطلب / القرار المعتمد | العنصر في `hamoola_dev` | حالة التطابق الحالية | الإجراء المستهدف في `Greenfield` |
|---|---|---|---|
| `CAND-001 Q3.1, Q7.1` (تفرد رقم الهاتف) | `AspNetUsers.PhoneNumber` (بلا UNIQUE) | **عيب مؤكد (`DEF-001`)** | `identity.users.phone_number_e164` (`NOT NULL UNIQUE`) |
| `CAND-001 Q3.4, Q5.5` (قفل التحدي + 24h retention) | `otp_challenges` (`state int`, بلا `UX` نشط) | **فجوة (`DEF-005`)** | `state varchar + CHECK`, `ux_otp_challenges_single_active_binding`, `retention_until_utc` |
| `SMS-OTP-01`, `DCL-C1-02` (حجز 90s + مصالحة SMS) | `otp_send_logs` (5 cols؛ بلا `provider_message_id`) | **فجوة (`DEF-004`)** | إضافة `provider_message_id`, `registration_binding_id`, `completed_at_utc` |
| `DCL-C2-07` (مصالحة SMS لأجهزة `CAND-002`) | `device_otp_send_logs` (بلا `provider_message_id`) | **فجوة (`DEF-019`)** | إضافة `provider_message_id` |
| `CAND-001 Q7.1`, `G2-03` (`VerificationProof` 10m idempotent) | `verification_proofs` (بلا `otp_challenge_id FK` و`invalidated_at_utc`) | **جزئي (`DEF-022`)** | إضافة `otp_challenge_id FK UNIQUE` و`invalidated_at_utc` |
| `CAND-001 Q7.1`, `G2-04` (`ProvisionAsync` ذري) | `provisioning_requests` (`FK CASCADE`) | **مطابق مع تحسين (`DEF-022`)** | تحويل FK إلى `ON DELETE RESTRICT` + `UNIQUE (identity_user_id)` |
| `CAND-002 G2 (2026-12-10)` / `G2-3.6.2` | `provisioning_requests` (`device_id`, `encrypted_initial_device_secret`) | **تداخل (`DEF-007`)** | حسم التموضع الوحيد لاسترداد `2m` في `Identity` أو `UserManagement` |
| `AD-052`, `DCL-C2-03`, `DCL-C2-04 #1` | `user_sessions` (`nullable device/max_cap`, `is_administrative_session`) | **عيب انتقالي (`DEF-008`, `DEF-020`)** | عزل تام: إلزام `NOT NULL` وحذف `is_administrative_session` وربط سبب الإلغاء |
| `BE-REVIEW-01`, `DCL-C2-04 #2/#3` | `trusted_devices` | **مطابق مع تحسين (`DEF-020`)** | قيد زوج التدوير `5m` وطول Hash و`ON DELETE RESTRICT` |
| `DCL-C2-04 #6`, `DCL-C2-06` (`Refresh` + 2m recovery) | `refresh_tokens` + Trigger سقف الجلسة | **مطابق** | الحفظ مع `ON DELETE RESTRICT` |
| `DCL-C2-04 #5`, `DCL-C2-08` (وصول مقيد 24h) | `restricted_access_records` | **مطابق مع تحسين** | فرض `CHECK` على `application_scope` وسقف `24h` |
| `CAND-002 WORKING-ANALYSIS:30` (استعادة كلمة خارج الجلسة = `CAND-003`) | `password_recoveries`, `password_recovery_send_logs` | **خارج نطاق `V1` (`DEF-016`)** | **`Defer Post-V1`** (`CAND-003`) |
| `FEAT-ADM-001`, `AD-055`, `DCL-ADM-12..17` | `admin_accounts`, `admin_bootstrap_state`, `admin_sessions`, `admin_refresh_tokens`, و`9` دوال `SECURITY DEFINER` | **مطابق ممتاز** | الحفاظ الكامل مع ضبط ACLs (`GDB-01/05`) |

---

## 5. ملخص العيوب المؤكدة والفجوات المحتملة في `identity`

*(تبقى المعرفات `DEF-001`..`DEF-018` محفوظة في [`GDB-00-INITIAL-DEFECT-REGISTER.md`](GDB-00-INITIAL-DEFECT-REGISTER.md) مع إضافة `DEF-019` إلى `DEF-022` دون إعادة استخدام أي معرف):*

- **عيوب مؤكدة يجب تصحيحها في `Greenfield`:** `DEF-001` (تفرد الهاتف في جدول المستخدمين)، `DEF-004` و`DEF-019` (`provider_message_id` لمصالحة SMS في الجدولين)، `DEF-005` (حالات `otp_challenges` الرقمية وغياب `ux_active` وغموض `account_status int`)، `DEF-008` (تنظيف `user_sessions` من `is_administrative_session` و`NULL` الانتقالية)، `DEF-009` (`6` جداول `AspNetRoles/*` مهجورة)، `DEF-016` (تأجيل `password_recoveries*` لـ `CAND-003`)، `DEF-020` (`C2-DB-A` تناسق `revoke_reason_code` وتكرار `revoke_reason` وتناسق `previous_device_secret_*`)، `DEF-021` (فجوة صلاحيات `app_runtime`/`cand002_app_runtime` وعضوية `cand002_migrator` في `adm001_schema_owner`)، و`DEF-022` (ربط `otp_challenge_id` في `verification_proofs` وتحويل حذف الـ FK إلى `RESTRICT`).
- **فجوات/مسائل تتطلب حسم مالك المنتج قبل التثبيت:** `DEF-006` (إسقاط `phone_lockouts` أم اعتماد قفل هاتف صريح) و`DEF-007` (التدفق الفعلي لـ `device_id` وتسليم سر الجهاز الأولي بين `CAND-001 /complete` و`CAND-002 /login`).

---

## 6. التصميم المقترح لمخطط `identity` في `Greenfield` (`16` جدولاً)

| # | الجدول المستهدف (`identity.*`) | التصنيف | التغييرات الجوهرية مقارنة بـ `hamoola_dev` |
|---:|---|---|---|
| 1 | `identity.users` *(أو `AspNetUsers` النظيف حسب قرار #1)* | `Refactor / Consolidate` | `phone_number_e164 varchar(20) NOT NULL UNIQUE`؛ `account_status varchar(24) CHECK ('Active', 'Suspended', 'Disabled')` (إسقاط ازدواج `IsEnabled`)؛ حذف أعمدة البريد/`TwoFactor` غير المستخدمة في `V1` |
| 2 | `identity.otp_challenges` | `Keep / Correct` | `state varchar(24) CHECK (...)`, فهرس `ux_otp_challenges_single_active_binding`, `retention_until_utc`, و`attempt_count BETWEEN 0 AND 5` |
| 3 | `identity.otp_send_logs` | `Keep / Correct` | إضافة `registration_binding_id`, `provider_message_id`, `completed_at_utc` مع قيود `Reserved/Succeeded/FailedReleased` |
| 4 | `identity.verification_proofs` | `Keep / Correct` | إضافة `otp_challenge_id FK UNIQUE` و`invalidated_at_utc` وقيد تنافي الاستهلاك والإبطال |
| 5 | `identity.provisioning_requests` | `Keep / Correct` | `ON DELETE RESTRICT` + `UNIQUE (identity_user_id)` + تثبيت موضع حقول `encrypted_initial_device_secret` وفق قرار #3 |
| 6 | `identity.trusted_devices` | `Keep / Correct` | تناسق زوج تدوير السر `5m` + `ON DELETE RESTRICT` + طول الـ Hash |
| 7 | `identity.user_sessions` | `Keep / Correct` | حذف `is_administrative_session` و`revoke_reason` النصي المكرر؛ إلزام `NOT NULL` على `trusted_device_id` و`max_session_expires_at_utc`؛ فرض `CHECK` لـ `application_scope` وتناسق الإلغاء (`C2-DB-A`) |
| 8 | `identity.refresh_tokens` | `Keep / Correct` | إبقاء `trg_refresh_tokens_session_max_cap` مع `ON DELETE RESTRICT` وتدقيق اقتران الإلغاء/التدوير |
| 9 | `identity.device_verification_challenges` | `Keep / Correct` | إضافة `CHECK` لـ `application_scope` و`client_channel` وحد `failed_attempts <= 5` و`ON DELETE RESTRICT` |
| 10 | `identity.device_otp_send_logs` | `Keep / Correct` | إضافة `provider_message_id` لدعم مصالحة `DCL-C2-07` |
| 11 | `identity.restricted_access_records` | `Keep / Correct` | إضافة `CHECK` لـ `application_scope` وضبط سقف `24h` وتفرد محاولة الإصدار |
| 12 | `identity.admin_accounts` | `Keep / Correct` | كما هو مطابق لـ `FEAT-ADM-001` |
| 13 | `identity.admin_bootstrap_state` | `Keep / Correct` | كما هو مطابق لـ `FEAT-ADM-001` (`id = 1`) |
| 14 | `identity.admin_sessions` | `Keep / Correct` | كما هو مطابق لـ `FEAT-ADM-001` |
| 15 | `identity.admin_refresh_tokens` | `Keep / Correct` | كما هو مطابق لـ `FEAT-ADM-001` |
| 16 | `identity.__EFMigrationsHistory` | `Keep / Correct` | سجل الترحيلات الجديد الخاص بـ `ApplicationIdentityDbContext` فقط |

---

## 7. القيود والفهارس والتزامن والأمن وحسابات الإدارة (`§4` الحاسمة)

1. **تقييم `SECURITY DEFINER` والصلاحيات والمخاطر (`ADM-001` vs بقية `identity`):**
   - **الجوانب القوية المراد الحفاظ عليها:** جميع دوال `adm001_*` التسع مضبوطة بـ `SECURITY DEFINER` مع `SET search_path = pg_catalog` وأسماء مؤهلة (`identity.*`, `administration.*`)، دون SQL ديناميكي أو `COMMIT` داخلي، مع امتيازات أعمدة (`attacl`) تقلل أثر استغلال `adm001_routine_owner` (فلا يستطيع تعديل `id` أو حذف سجلات تدقيق `admin_audit_logs` مثلاً).
   - **المخاطر ونقاط التصحيح الواجبة في `Greenfield`:**
     - سحب عضوية `cand002_migrator` من `adm001_schema_owner` وفصل كل هوية نشر عن الأخرى تماماً (`DEF-021`).
     - تفعيل صلاحيات التشغيل الدنيا لهوية `app_runtime` (مستخدم خارجي: `SELECT/INSERT/UPDATE` حسب الجداول التشغيلية لـ `CAND-001`/`CAND-002` **فقط**، مع **منع أي وصول** إلى جداول `admin_*` الأربع و`admin_employees`).
     - منع `PUBLIC` من `USAGE` على `identity` ومن `EXECUTE` على `enforce_external_refresh_token_session_cap()` صراحةً.
     - إبقاء العزل الإداري مطلقاً: `admin_sessions` و`admin_accounts` لا يرتبطان أبداً بـ `identity.users` أو `trusted_devices` (`AD-052`, `FEAT-ADM-001`).
2. **الأقفال والاستمرارية والتكامل العابر للمخططات (دون `Cross-Schema FKs`):**
   - **`identity` ↔ `user_management`:** الارتباط عبر `RegistrationBindingId` (`otp_challenges`, `otp_send_logs`, `verification_proofs`, `provisioning_requests`), و`identity_user_id` (`users.id` ↔ `user_profiles.user_id` و`registration_processes.identity_user_id`) عبر عقود `BuildingBlocks/Contracts/Identity` وأقفال `pg_advisory_xact_lock` على الهاتف (`otp_send_logs`) وعلى `RegistrationBindingId`.
   - **`identity` ↔ `administration`:** الارتباط الحصري لـ `FEAT-ADM-001` (`AD-055` الاستثناء المحدود) عبر `admin_account_id` (`identity.admin_accounts.id` ↔ `administration.admin_employees.admin_account_id`) وتنسيقه عبر الدوال المحمية التسع.

---

## 8. القرارات التي تحتاج اعتماد مالك المنتج قبل الانتقال النهائي للفيزيائي (`GDB-07`)

| # | المسألة | الخيارات المتاحة | التوصية الهندسية (تحت الاعتماد) |
|---|---|---|---|
| **1** | **نموذج جدول المستخدمين (`AspNetUsers` vs `identity.users` النظيف)** | **أ:** إنشاء `identity.users` النظيف بمسميات واضحة وحذف البريد/`TwoFactor`/جدول `AspNet*`؛ أو **ب:** استبقاء اسم `"AspNetUsers"` وملحقات EF Identity. | **(أ) `identity.users` النظيف** لأن حزمة EF Core Identity أزيلت في Reset ولا يوجد استخدام للبريد أو الأدوار المدمجة في `V1`. |
| **2** | **فصل أم دمج سجلات إرسال OTP (`otp_send_logs` و`device_otp_send_logs`)** | **أ:** بقاؤهما جدولين مستقلين بحدود مستقلة (`6/h و10/24h` للتسجيل مقابل `3/15m` للأجهزة)؛ أو **ب:** جدول موحد بنوع `flow_type`. | **(أ) الإبقاء على جدولين مستقلين** التزاماً بنص `DCL-C2-07` («لا تخلط هذه الحدود مع OTP التسجيل») مع إضافة `provider_message_id` لكليهما. |
| **3** | **موضع حفظ استرداد `DeviceSecretToken` الأولي (`2m` — `DEF-007`)** | **أ:** حفظ الاسترداد في `Identity` (`provisioning_requests`) فقط عند تفعيل الإنشاء التلقائي لـ `TrustedDevice` في `ProvisionAsync`؛ أو **ب:** إبقاء التسليم لاحقاً في `CAND-002 Login` دون حفظ نسخة في التسجيل؛ أو **ج:** التكرار الحالي في `UserManagement` و`Identity`. | **(أ)** ليتطابق مع قرار `CAND-002 G2 (2026-12-10)` ومع ملكية `Identity` للأجهزة الموثوقة، مع حذف التكرار غير المبرر (يُستكمل فحص شق `registration_operations` في `GDB-02` و`GDB-06`). |
| **4** | **مصير `identity.phone_lockouts` (`DEF-006`)** | **أ:** إسقاطه من `Greenfield` والاكتفاء بقفل التحدي بعد `5` أخطاء وبسقوف الإرسال في `otp_send_logs`؛ أو **ب:** تفعيله بسياسة قفل هاتف زمنية صريحة. | **(أ) الإسقاط** لعدم وجود قاعدة وظيفية معتمدة لقفل الهاتف متعدد المستويات (`lockout_level`) في `CAND-001` أو `CAND-002`. |
| **5** | **حفظ `Terms` والـ `PasswordRecovery` (`CAND-003`)** | تأكيد تأجيل `password_recoveries` و`password_recovery_send_logs` لما بعد `V1` (`CAND-003`). | **التأجيل (`Defer Post-V1`)** لتطابق نطاق الدورة الحالية (`CAND-001`, `CAND-002`, `FEAT-ADM-001`). |

---

## 9. الاختبارات المطلوبة للتحقق من مخطط `identity` في `Greenfield`

(تربط بسجل [`FEATURE-CYCLE-IMPLEMENTATION-AND-FINAL-TESTS.md`](../../FEATURE-CYCLE-IMPLEMENTATION-AND-FINAL-TESTS.md) وتُفصل في `GDB-11`، وتشمل اختبارات PostgreSQL حقيقية لـ):
1. تفرد `phone_number_e164` في `identity.users` تحت التزامن (`ProvisionAsync`) وحفظ `ProvisioningRequest` مرة واحدة (`ON DELETE RESTRICT`).
2. `VerifyOtpAsync` Idempotency وتفرد `VerificationProof` (`1:1` مع `otp_challenge_id` و`registration_binding_id`)، ومنع تحديين `Active` متزامنين، وإنفاذ `AttemptCount <= 5 -> Locked`.
3. حجز `otp_send_logs` و`device_otp_send_logs` (`Reserved -> Succeeded | FailedReleased`)، مهلة `90s`, قفل `pg_advisory_xact_lock`, ورفض الاستعلام/المصالحة دون وجود `provider_message_id`.
4. تفرد الجلسة النشطة في `user_sessions` لكل `(user_id, application_scope)`، تفرد الجهاز الرئيسي `is_primary = true` والجهاز غير الملغى، تناسق `revoke_reason_code`، استرداد `2m` لـ `Login` و`Refresh`، ومنع تجاوز سقف الـ `30` يوماً عبر المحفز.
5. تفرد `restricted_access_records` بحالة `Pending/Active` لكل Scope، وسقف الـ `24` ساعة.
6. عزل `admin_accounts` و`admin_sessions` (`30m` خمول، `8h` مطلق)، فشل `app_runtime` المباشر عند محاولة قراءة/تعديل جداول `admin_*`, وبقاء `search_path = pg_catalog` على الدوال التسع.

---

## 10. تقرير العناصر المسقطة والمؤجلة وأسبابها (`9` جداول + `2` Sequences)

| العنصر | القرار في `Greenfield` | السبب الموثق |
|---|---|---|
| `AspNetRoles`, `AspNetUserRoles`, `AspNetRoleClaims`, `AspNetUserClaims`, `AspNetUserLogins`, `AspNetUserTokens` (`6` جداول + `2` Sequences) | **`Drop from Greenfield`** | الأدوار الإدارية محصورة في `administration.admin_employees` (`ADM-001-DEC-02`)، ولا يوجد دخول خارجي بأطراف ثالثة أو أدوار مستخدمين خارجيين أو Claims مخصصة في `V1`. |
| `phone_lockouts` (`1` جدول) | **`Drop from Greenfield`** *(رهن اعتماد #4)* | غير مستخدم برمجياً (`identity-module-reference.md §7.3`) ولا توجد قاعدة عمل معتمدة لقفل الهاتف متعدد المستويات بخلاف قفل التحدي وسقوف الإرسال. |
| `password_recoveries`, `password_recovery_send_logs` (`2` جدولان) | **`Defer Post-V1`** | نسيت كلمة المرور خارج الجلسة مصنفة صراحةً ضمن ميزة `CAND-003` الخارجة عن نطاق `V1` الحالي (`CAND-002 WORKING-ANALYSIS-G0-G2.md:30`). |
| عمود `is_administrative_session` و`revoke_reason` المكرر في `user_sessions`؛ وحقول البريد/`TwoFactor` في `users` | **`Drop Columns in Greenfield`** | فصل الجلسات الإدارية في `admin_sessions` (`DCL-C2-03`)، توحيد سبب الإلغاء في `revoke_reason_code`، وقصر هوية المستخدم الخارجي في `V1` على الهاتف وكلمة المرور. |
