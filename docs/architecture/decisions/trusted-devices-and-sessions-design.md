# التصميم التقني المتكامل: نظام إدارة الأجهزة الموثوقة والجلسات واستعادة الحساب — Hamoola

> [!WARNING]
> **تنبيه مرجعي وتاريخي:** بعض أقسام هذه الوثيقة تاريخية ولم تعد مرجعاً حاكماً عند التعارض مع القرارات المعتمدة الأحدث:
> - **أنواع الحسابات والقنوات المعتمدة حالياً:** تُؤخذ من وثائق `CAND-001` وقرارات `G3` الأحدث (`Shipper`, `Driver`, `TransportPartner`)، ولا تُستخدم أنواع الحسابات الستة القديمة الواردة في القسم `0.1` كأساس لتصميم Migrations الحالية.
> - **تهيئة قاعدة البيانات (`hamoola_dev`):** سياسة `Zero DB Reset Policy` (`ADR-DB-10`) الواردة في القسم `1.1` لا تحكم قرار تهيئة `hamoola_dev`؛ المرجع الحاكم هو `feature-structure-workspace/CAND-001/DATABASE-DESIGN.md` وقرارات التطور المعتمدة (`DEC-EVO-01.2`).
> - **تصميم جداول `CAND-002` (`user_sessions`, `trusted_devices`, `device_verification_challenges`, `device_otp_send_logs`, `restricted_access_records`):** المرجع الحاكم هو `feature-structure-workspace/CAND-002/G3-CENTRAL-DATABASE-REVIEW.md` وملحقاته المعتمدة.

**نوع الوثيقة:** Technical Architecture, Database, API, Flutter & Test Design Specification  
**الحالة:** تصميم تقني مرجعي؛ بعض قواعده معتمدة وبعضها خطة تصميم. تُقرأ حالة التنفيذ والتحقق من الفهرس ولا يستنتج اكتمال التطبيق من وجود هذا التصميم.  
**النطاق الزمني:** الإصدار الأول (`V1`)  
**الموديولات المعنية:** `Hamoola.Identity` · `Hamoola.UserManagement` · `Hamoola.Administration` · `Hamoola.BuildingBlocks` · `Hamoola.API` · `Mobile/hamoola-mobile`  
*(ملاحظة نطاق: إشعارات Identity الأمنية وFCM/Push خارج هذا التصميم. الإشعارات العادية داخل التطبيق تتبع مركز Communication وفق AD-040؛ رسائل OTP تظل ضمن Identity. لا يعمم Transactional Outbox خارج النطاقين المعتمدين في AD-040.)*
**الوثائق المرجعية:**
- [فهرس القرارات](INDEX.md)
- [قرارات الهوية والوثائق](identity-profile-and-document-decisions.md)
- [معمارية الموديولات](../README.md)
- [مرجع Identity التقني](identity-module-reference.md)

---

## 0. نطاق الوثيقة ومصفوفة الفجوات المكتشفة بين الوضع الحالي والقرارات المعتمدة

### 0.1 حدود النطاق المعتمدة
- **الحسابات المشمولة:** أنواع الحسابات الخارجية الستة المعتمدة في `DEC-ACC-01` و`AD-031` و`DEC-COMP-01`:
  - عبر قناة `Mobile`: `Customer`, `IndividualMerchant`, `Driver`.
  - عبر قناة `CompanyWeb`: `CompanyMerchant`.
  - عبر قناة `OfficeWeb`: `TransportOffice`, `TransportCompany`.
- **الحسابات المستثناة (`DEC-DEV-01`):** حسابات الإدارة الداخلية `AdminWeb` (`SuperAdmin`, `Admin`, `Support`, `FinanceAdmin`, `VerificationReviewer`) خارج نطاق `TrustedDevice` وتخضع لسياسة دخول إدارية مستقلة عبر `/api/identity/auth/admin/login`.
- **المستبعد / المؤجَّل صراحةً خارج هذا التصميم:**
  - **الإشعارات الأمنية وFCM/Push:** خارج نطاق هذا التصميم. الإشعارات العادية In-App يملكها مركز `Communication` وفق `AD-040`؛ يبقى `OTP` في `Identity`، ولا يعمم `Outbox` خارج نطاقي `AD-040`.
  - تغيير رقم الهاتف عند توفر الهاتف القديم (`DEC-REC-03`): لا يكتمل التغيير إلا بعد إثبات OTP؛ وعند نجاح التغيير تُلغى جميع الجلسات والرموز القائمة. تفاصيل تنفيذ المسار خارج نطاق هذا التصميم.
  - المصادقة الحيوية الخادمية و`Passkeys` (`MOB-AUTH-01` مؤجلة إلى `V2+`).
  - تعدد الأدوار والعضويات الفرعية للموظفين في المنشآت (`SUP-02`).

### 0.2 مقارنة الحالة الراهنة في الكود (`As-Is`) مع القرارات المعتمدة

| المحور | الواقع المثبت حالياً في Backend | الواقع المثبت حالياً في Flutter | الفجوة الواجب معالجتها في التصميم |
|---|---|---|---|
| **الأجهزة الموثوقة (`TrustedDevice`)** | غير موجودة؛ `PostgreSqlIdentitySessionStore` يثبت `DeviceId = "system"` ولا يتحقق من جهاز أو سر جهاز. | `ApiConstants` و`AuthRepository` و`SecureTokenStorage` تحتوي تجهيزات مسبقة (`X-Device-Id`, `X-Device-Token`, `deviceSecretToken`, `device-challenge/*`)؛ لكن لا توجد شاشة إدارة أجهزة. | إنشاء كيان وجدول `identity.trusted_devices` وتحدياته ومسارات إدارته، وربط `user_sessions` به. |
| **تعيين الجهاز الرئيسي الأول (`DEC-DEV-05`)** | غير منفذ. | `DeviceVerificationOtpScreen` تطبق قراراً قديماً ملغى (`DEC-D1`) يسأل المستخدم في حوار منبثق اختيار تعيين الجهاز الأول رئيسياً أم لا. | إلغاء حوار `DEC-D1` في Flutter وتطبيق التعيين التلقائي في Backend لأول جهاز ينجح في التوثيق دون سؤال العميل. |
| **الجلسة النشطة الواحدة لكل Application Scope (`DEC-DEV-01`)** | `AuthService.LoginCoreAsync` يلغي الجلسات السابقة برمجياً في الذاكرة المحلية (`SemaphoreSlim`) مع فهرس غير فريد `ix_user_sessions_user_id_active`. | `SessionEvictionNotifier` و`SessionEvictionDialog` موجودان ويفحصان `SESSION_TERMINATED_BY_NEW_LOGIN` و`replacementDeviceName` و`replacedAtUtc`. | فرض القيد في PostgreSQL بـ `Partial Unique Index` + قفل صفوف ذريّ، وحفظ سبب الإلغاء محلياً في Flutter فور استلامه لعدم ضياعه عند انقطاع الاتصال، وتطابق نص الرسالة المعتمدة. |
| **سقف الـ 90 يوماً (`DEC-AUTH-02`)** | غير موجود في `user_sessions` (`ExpiresAtUtc` ينزلق مع كل تجديد 30 يوماً بلا سقف). | لا يعرض تنبيهاً خاصاً بانتهاء ثقة الجهاز (`DEVICE_TRUST_EXPIRED`). | إضافة `max_session_expires_at_utc` (`+90d` غير منزلق) وفحص صلاحية ثقة الجهاز (`trust_expires_at_utc`) عند كل Refresh وAccess Token validation. |
| **تحقق قناة الدخول (`DEC-AUTH-01`)** | `RegistrationApiEndpoints` تفحص `X-Hamoola-Client-Channel`؛ وتم تصحيح `ChannelAccountTypePolicy` لربط `TransportCompany` بـ `OfficeWeb` وفق `DEC-COMP-01`؛ أما `AuthController.Login` فما زال بحاجة لفحص القناة في المرحلة 1. | `ApiClient._buildHeaders` لا يرسل ترويسة `X-Hamoola-Client-Channel: Mobile` بعد. | إضافة فحص `Login` بترتيب كلمة المرور ثم حالة الحساب ثم `X-Hamoola-Client-Channel` (`401` لبيانات الدخول الخاطئة، و`403 CHANNEL_NOT_ALLOWED` عند صحة البيانات وتجاوز حالة الحساب وعدم توافق القناة دون جلسة أو Tokens)، وإرسال الترويسة من `ApiClient` في Flutter. |
| **تغيير كلمة المرور (`DEC-PASS-01`)** | `PasswordManagementService.ChangePasswordAsync` لا تطلب OTP وتلغي **جميع** الجلسات وترجع `204 NoContent`، ما يطرد المستخدم الحالي فوراً. | لا توجد شاشة تغيير كلمة مرور متكاملة مع OTP وإعادة تخزين الرموز الجديدة. | اعتماد مسار الخطوتين: تحقق كلمة المرور الحالية أولاً -> إرسال OTP -> التحقق من OTP وإتمام التغيير -> إبقاء الجلسة الحالية وإلغاء الأخرى -> إصدار `TokenPairResponse` جديد. |
| **الإشعارات الأمنية (`DEC-DEV-06`)** | مستبعد ومؤجل عن النطاق الحالي. | غير مطلوب ربط Push أو مركز الإشعارات في هذا الإصدار. | الاعتماد على حفظ سبب إنهاء الجلسة (`SESSION_TERMINATED_BY_NEW_LOGIN` + اسم الجهاز الجديد ووقت الاستبدال) في `user_sessions` وعرض الرسالة في Flutter عند التحقق من الجلسة أو تجديدها (وحفظها محلياً ضد انقطاع الاتصال). |
| **استعادة الحساب (`DEC-REC-01..02`, `ACC-REC-01`)** | لا يوجد إلا مسار استعادة كلمة المرور (`PasswordRecovery`). | توجد `ForgotPasswordScreen` فقط، ولا توجد شاشة استعادة عند فقدان الهاتف مع بقاء الرقم أو فقدان الهاتف والرقم معاً. | تصميم جدول ومسار `AccountRecovery` بنوعيه، مع مراجعة `Support` واعتماد `SuperAdmin` المستقل (`Four-Eyes / SoD`). |
| **البصمة المحلية (`MOB-AUTH-01`)** | متوافق (`Passkeys` مؤجلة لـ `V2+`). | `SecureTokenStorage` ما زال يخزن `_keyBiometricPassword` و`AuthRepository.loginWithBiometrics` يرسل كلمة المرور المخزنة للخادم. | إزالة تخزين كلمة المرور من `SecureTokenStorage` واستبداله بقفل محلي للتطبيق (`App Lock`) فقط وفق `MOB-AUTH-01`. |

---

## 1. المرحلة الأولى: تصميم قاعدة البيانات (`PostgreSQL 18`)

### 1.1 مبادئ التصميم العلائقي والعزل (`ADR-DB-06`, `ADR-DB-10`)
1. **العزل الصارم للمخططات:** لا توجد أي Foreign Keys بين المخططات (`identity`, `user_management`, `administration`). الترابط بين المخططات يتم عبر `UserId` (`UUID`) أو معرفات الكيانات عبر عقود `Hamoola.BuildingBlocks`.
2. **التكامل التراكمي (`Zero DB Reset Policy`):** كل التعديلات في المخطط `identity` و`administration` تتم عبر EF Core Migrations تراكمية تحافظ على الجداول والبيانات القائمة (ومخطط `communication` خارج هذا المسار).
3. **الإنفاذ في قاعدة البيانات أولاً:** القيود الحرجة (جلسة نشطة واحدة، جهاز رئيسي واحد، عدم تكرار `DeviceUuid` النشط، فصل المراجع عن المعتمد في `Four-Eyes SoD`) تُفرض عبر `Partial Unique Indexes` و`CHECK Constraints` في PostgreSQL، لا في الذاكرة وحدها.

### 1.2 مخطط العلاقات بين الكيانات (`ER Diagram`)

```mermaid
erDiagram
    ASPNET_USERS ||--o{ TRUSTED_DEVICES : "owns (external accounts only)"
    ASPNET_USERS ||--o{ USER_SESSIONS : "has (at most 1 active external)"
    ASPNET_USERS ||--o{ DEVICE_VERIFICATION_CHALLENGES : "initiates"
    ASPNET_USERS ||--o{ ACCOUNT_RECOVERY_REQUESTS : "targets"
    TRUSTED_DEVICES ||--o{ USER_SESSIONS : "originates (nullable for AdminWeb)"
    USER_SESSIONS ||--o{ REFRESH_TOKENS : "rotates"
    ACCOUNT_RECOVERY_REQUESTS ||--o{ ACCOUNT_RECOVERY_DOCUMENTS : "attaches"
```

### 1.3 الجداول والحقول والقيود التفصيلية

#### أ. جدول الأجهزة الموثوقة: `identity.trusted_devices`
| العمود | نوع PostgreSQL | الإلزامية / الافتراضي | الوصف والقواعد |
|---|---|---|---|
| `id` | `uuid` | `PK NOT NULL` | المعرف الداخلي لسجل الجهاز (`DeviceRecordId`). |
| `user_id` | `uuid` | `NOT NULL FK -> identity."AspNetUsers"(Id) ON DELETE CASCADE` | مالك الحساب. |
| `device_uuid` | `varchar(100)` | `NOT NULL` | المعرف الفريد الثابت للتثبيت/الجهاز المرسل من العميل (`X-Device-Id`). |
| `device_secret_token_hash` | `bytea` | `NOT NULL` | بصمة `HMAC-SHA256` (32 بايت) لسر الجهاز الحالي (`DeviceSecretToken`). لا يُخزن السر الأصلي مطلقاً. |
| `previous_device_secret_token_hash` | `bytea` | `NULL` | بصمة السر السابق خلال نافذة التدوير الآمن فقط لحماية انقطاع الشبكة أثناء التسليم. |
| `previous_secret_grace_until_utc` | `timestamptz` | `NULL` | نهاية صلاحية البصمة السابقة (مثال: 5 دقائق أو تُصفّر فور أول استخدام للسر الجديد). |
| `secret_key_version` | `varchar(50)` | `NOT NULL DEFAULT 'v1'` | إصدار مفتاح HMAC المستخدم لتدوير المفاتيح مستقبلاً. |
| `device_name` | `varchar(150)` | `NOT NULL` | الاسم المفهوم للجهاز (مثل `Samsung Galaxy S24` أو `iPhone 15` أو `Chrome on Windows`). |
| `platform` | `varchar(50)` | `NOT NULL` | `MobileAndroid` \| `MobileIOS` \| `Web` \| `Other`. |
| `client_channel` | `varchar(30)` | `NOT NULL` | قناة الجهاز المعتمدة: `Mobile` \| `CompanyWeb` \| `OfficeWeb`. |
| `is_primary` | `boolean` | `NOT NULL DEFAULT FALSE` | هل هذا هو الجهاز الرئيسي للحساب؟ أول جهاز يُوثّق يصبح `TRUE` تلقائياً. |
| `trusted_at_utc` | `timestamptz` | `NOT NULL` | تاريخ توثيق الجهاز (أو تجديد ثقته بعد انتهاء الـ 90 يوماً). |
| `trust_expires_at_utc` | `timestamptz` | `NOT NULL` | تاريخ انتهاء الثقة (`trusted_at_utc + interval '90 days'`). |
| `last_active_at_utc` | `timestamptz` | `NOT NULL` | آخر نشاط مصادقة أو تجديد جلسة من هذا الجهاز. |
| `is_revoked` | `boolean` | `NOT NULL DEFAULT FALSE` | هل أُزيلت ثقة الجهاز؟ (Soft Revoke للحفاظ على التكامل المرجعي وتاريخ الجلسات). |
| `revoked_at_utc` | `timestamptz` | `NULL` | وقت إزالة الثقة. |
| `revoke_reason` | `varchar(100)` | `NULL` | سبب الإزالة (`USER_REMOVED_DEVICE`, `ACCOUNT_RECOVERED_KEEP_PHONE`, `ACCOUNT_RECOVERED_ADMIN`, `ADMIN_REVOKED`). |
| `created_at_utc` | `timestamptz` | `NOT NULL` | تاريخ إنشاء السجل. |
| `updated_at_utc` | `timestamptz` | `NOT NULL` | آخر تحديث للسجل. |

**القيود والفهارس على `identity.trusted_devices`:**
- `PK`: `pk_trusted_devices (id)`
- `FK`: `fk_trusted_devices_user_id` -> `identity."AspNetUsers"(Id) ON DELETE CASCADE`
- **فهرس فريد جزئي للهوية النشطة:** `ux_trusted_devices_user_device_uuid_active` على `(user_id, device_uuid) WHERE is_revoked = FALSE` (يمنع تكرار نفس الجهاز الموثوق النشط، ويسمح بإعادة توثيق نفس `device_uuid` في سجل جديد أو إحيائه ذرياً بعد إزالة سابقة).
- **فهرس فريد جزئي للجهاز الرئيسي الواحد:** `ux_trusted_devices_user_single_primary` على `(user_id) WHERE is_primary = TRUE AND is_revoked = FALSE` (يضمن على مستوى PostgreSQL استحالة وجود أكثر من جهاز رئيسي نشط للحساب).
- **فهرس بحث:** `ix_trusted_devices_user_active` على `(user_id, is_revoked, trust_expires_at_utc)`.
- **Check Constraints:**
  - `chk_trusted_devices_revocation_consistency`: `(is_revoked = FALSE AND revoked_at_utc IS NULL) OR (is_revoked = TRUE AND revoked_at_utc IS NOT NULL)`
  - `chk_trusted_devices_primary_not_revoked`: `NOT (is_primary = TRUE AND is_revoked = TRUE)`
  - `chk_trusted_devices_trust_window`: `trust_expires_at_utc > trusted_at_utc`

#### ب. تحديث جدول الجلسات: `identity.user_sessions`
*(تطوير الجدول القائم دون إنشاء جدول بديل منفصل)*

| العمود | الحالة | النوع | الوصف والقواعد |
|---|---|---|---|
| `id` | قائم | `uuid PK` | معرف الجلسة (`sid` claim في JWT). |
| `user_id` | قائم | `uuid NOT NULL FK` | مرجع `AspNetUsers.Id` (`ON DELETE CASCADE`). |
| `trusted_device_id` | **جديد** | `uuid NULL FK` | مرجع `identity.trusted_devices(id) ON DELETE RESTRICT` (إلزامي لجميع الجلسات الخارجية؛ `NULL` فقط لجلسات `AdminWeb`). |
| `device_id` | قائم (محدّث) | `varchar(100) NOT NULL` | يحفظ `device_uuid` (أو `"admin-web"` لجلسات الإدارة) بدل القيمة الصلبة السابقة `"system"`. |
| `device_name` | قائم | `varchar(150) NULL` | اسم الجهاز وقت إنشاء الجلسة. |
| `client_channel` | **جديد** | `varchar(30) NULL` | القناة التي فُتحت منها الجلسة (`Mobile`, `CompanyWeb`, `OfficeWeb`, `AdminWeb`). |
| `application_scope` | **جديد** | `varchar(50) NOT NULL` للحسابات الخارجية | نطاق التطبيق الذي تُفرض داخله قاعدة الجلسة النشطة الواحدة (`DEC-DEV-01` / `PROP-003`); لا يُعامل قناة الواجهة بوصفها Scope دون تطابق مع تعريف التطبيق المعتمد. |
| `ip_address` | قائم | `varchar(50) NULL` | عنوان IP عند إنشاء الجلسة. |
| `user_agent` | قائم | `varchar(500) NULL` | User-Agent للطلب. |
| `is_active` | قائم | `boolean NOT NULL DEFAULT TRUE` | هل الجلسة نشطة؟ |
| `is_administrative_session` | قائم | `boolean NOT NULL DEFAULT FALSE` | يميّز جلسات `AdminWeb` المستثناة من نظام `TrustedDevice`. |
| `created_at_utc` | قائم | `timestamptz NOT NULL` | تاريخ إنشاء الجلسة. |
| `last_activity_at_utc` | قائم | `timestamptz NOT NULL` | آخر تجديد أو نشاط. |
| `expires_at_utc` | قائم | `timestamptz NOT NULL` | وقت انتهاء صلاحية الجلسة الحالي (`min(now + 30d, max_session_expires_at_utc)`). |
| `refresh_token_expires_at_utc` | قائم | `timestamptz NOT NULL` | وقت انتهاء صلاحية Refresh Token الحالي (`min(now + 30d, max_session_expires_at_utc)`). |
| `max_session_expires_at_utc` | **جديد** | `timestamptz NOT NULL` | **السقف المطلق لعمر الجلسة** (`created_at_utc + interval '90 days'` للحسابات الخارجية؛ لا يتمدد مع Refresh). |
| `revoked_at_utc` | قائم | `timestamptz NULL` | وقت إلغاء الجلسة. |
| `revoke_reason_code` | **جديد** | `varchar(64) NULL` | رمز سبب الإلغاء المعياري (`SESSION_TERMINATED_BY_NEW_LOGIN`, `USER_LOGOUT`, ...). |
| `revoke_reason` | قائم | `varchar(250) NULL` | وصف نصي للسبب (بما فيه سبب التعليق الإداري). |
| `replaced_by_device_name` | **جديد** | `varchar(150) NULL` | اسم الجهاز الجديد الذي تسبّب في طرد هذه الجلسة عند `SESSION_TERMINATED_BY_NEW_LOGIN`. |
| `replaced_at_utc` | **جديد** | `timestamptz NULL` | وقت دخول الجهاز الجديد الذي أنهى هذه الجلسة. |

<a id="session-scope-constraint"></a>

> **تحديد نطاقات الجلسات المعتمدة (`AD-052` — `2026-12-06`):**
> - **`Web Scope`:** نطاق ويب مشترك يشمل `MainWeb` و`ShipperWeb` و`PartnerWeb`؛ تطبق قاعدة الجلسة النشطة الواحدة داخل `Web Scope` المشترك، والدخول من إحدى البوابات لا ينهي الجلسة في البوابتين الأخريين، ولا يمنح تلقائياً صلاحيات الوصول لكل بوابة، و`MainWeb` ليست نطاقاً مستقلاً.
> - **`Mobile Scope`:** نطاق مستقل لتطبيق `Mobile` (يمكن وجود جلسة `Mobile` وجلسة `Web Scope` نشطتين بالتوازي؛ الدخول الجديد في `Mobile` يستبدل جلسة `Mobile` فقط).
> - **`Admin Scope`:** نطاق معزول ومستقل لـ `AdminWeb` ولا يشارك جلسة `Web` أو `Mobile`.
> - **تمييز إلزامي:** `Application Scope` يحدد نطاق الجلسة الأمني، بينما `ClientChannel` (`Mobile`, `WebPlatform`, `PartnerWeb`) يحدد قناة الوصول التقنية فقط.

**القيود والفهارس الحرجة على `identity.user_sessions` (جلسة نشطة واحدة لكل Application Scope على PostgreSQL):**
1. **إسقاط الفهرس القديم غير الفريد** `ix_user_sessions_user_id_active` وإنشاء **فهرس فريد جزئي**:
   - `ux_user_sessions_user_application_scope_single_active_external`: `UNIQUE (user_id, application_scope) WHERE is_active = TRUE AND is_administrative_session = FALSE`
   - هذا القيد يضمن على مستوى محرك PostgreSQL استحالة وجود جلستين نشطتين للمستخدم داخل Application Scope الواحد حتى مع تزامن نسخ Backend؛ وتبقى الجلسات في Scopes مستقلة قائمة.
2. **فهرس ربط الجهاز بالجلسات:** `ix_user_sessions_trusted_device_id` على `(trusted_device_id, is_active)`.
3. **Check Constraints:**
   - `chk_user_sessions_active_revoked_sync`: `(is_active = TRUE AND revoked_at_utc IS NULL) OR (is_active = FALSE AND revoked_at_utc IS NOT NULL)`
   - `chk_user_sessions_device_binding`: `(is_administrative_session = TRUE AND trusted_device_id IS NULL) OR (is_administrative_session = FALSE AND trusted_device_id IS NOT NULL)`
   - `chk_user_sessions_max_cap`: `max_session_expires_at_utc >= created_at_utc AND refresh_token_expires_at_utc <= max_session_expires_at_utc`

#### ج. جدول رموز التحديث: `identity.refresh_tokens`
*(تُحفظ البنية القائمة مع القواعد المحدثة)*
- الأعمدة القائمة: `id (UUID PK)`, `session_id (UUID FK -> user_sessions.id CASCADE)`, `token_hash (BYTEA 32B UNIQUE)`, `token_family_id (UUID)`, `replaced_by_token_id (UUID?)`, `rotated_at_utc (TIMESTAMPTZ?)`, `is_revoked (BOOLEAN)`, `created_at_utc`, `expires_at_utc`, `revoked_at_utc`.
- **تعديل سلوكي ملزم في PostgreSQL/Store:**
  - `expires_at_utc` لرمز التحديث الجديد يُحسب كـ `LEAST(now + 30 days, session.max_session_expires_at_utc, trusted_device.trust_expires_at_utc)` حتى لا يتجاوز عمر الجلسة الأقصى أو عمر ثقة الجهاز.
  - عند انتهاء `trusted_device.trust_expires_at_utc` أو `trusted_device.is_revoked = TRUE`، يُرفض التجديد وتُبطل الجلسة ورموزها.

#### د. جدول تحديات OTP للأجهزة وتغيير كلمة المرور والاستعادة بالرقم: `identity.device_verification_challenges` و`identity.device_otp_send_logs`
*(منفصل عن `otp_challenges` الخاص بالتسجيل لأن الأخير مرتبط بـ `registration_binding_id` قبل إنشاء `AspNetUsers`، بينما هذه التحديات مرتبطة بحساب قائم `user_id`)*

| العمود (`device_verification_challenges`) | النوع | القواعد |
|---|---|---|
| `id` | `uuid PK` | معرف التحدي (`challengeId`). |
| `user_id` | `uuid NOT NULL FK -> AspNetUsers(Id) CASCADE` | الحساب المستهدف. |
| `purpose` | `varchar(40) NOT NULL` | `NewDeviceLogin` \| `TrustExpiredRelogin` \| `AccountRecoveryKeepPhone` \| `ChangePasswordVerification`. |
| `device_uuid` | `varchar(100) NULL` | معرف الجهاز الطالب للتحقق (إلزامي في حالات الأجهزة والاستعادة). |
| `device_name` | `varchar(150) NULL` | اسم الجهاز الطالب للتحقق. |
| `platform` | `varchar(50) NULL` | منصة الجهاز. |
| `client_channel` | `varchar(30) NULL` | قناة الدخول (`Mobile`, `CompanyWeb`, `OfficeWeb`). |
| `phone_number_e164` | `varchar(20) NOT NULL` | رقم الهاتف وقت الإصدار. |
| `otp_digest` | `bytea NOT NULL` | `HMAC-SHA256(OtpHmacKey, $"device-otp|{id:N}|{userId:N}|{purpose}|{phone}|{otp}")`. |
| `hmac_key_version` | `varchar(50) NOT NULL` | إصدار مفتاح HMAC. |
| `can_verify_otp` | `boolean NOT NULL DEFAULT FALSE` | يصبح `TRUE` **فقط بعد** نجاح `IOtpDeliveryProvider.DeliverAsync` (`SMS-OTP-01`). |
| `failed_attempts` | `int NOT NULL DEFAULT 0` | الحد الأقصى `5` محاولات ثم يُقفل التحدي. |
| `resend_count` | `int NOT NULL DEFAULT 0` | عدد مرات إعادة الإرسال ضمن التحدي. |
| `last_sent_at_utc` | `timestamptz NOT NULL` | وقت آخر إرسال. |
| `resend_available_at_utc` | `timestamptz NOT NULL` | `last_sent_at_utc + 60 seconds`. |
| `expires_at_utc` | `timestamptz NOT NULL` | `last_sent_at_utc + 5 minutes`. |
| `is_consumed` | `boolean NOT NULL DEFAULT FALSE` | الرمز يُستخدم مرة واحدة فقط. |
| `consumed_at_utc` | `timestamptz NULL` | وقت الاستهلاك. |
| `proof_token_hash` | `bytea NULL` | عند `ChangePasswordVerification`: بصمة إثبات قصيرة الأمد (10 دقائق) أو التحقق المباشر مع الطلب. |
| `proof_expires_at_utc` | `timestamptz NULL` | صلاحية الإثبات عند استخدامه. |
| `created_at_utc` | `timestamptz NOT NULL` | وقت الإنشاء. |

<a id="otp-persistence"></a>

- **جدول `identity.device_otp_send_logs` وتصميم الحجز ثلاثي الحالات لإرسال OTP (يتطلب اعتماد Migration لاحقاً لجداول `otp_send_logs` و`password_recovery_send_logs` أيضاً):**
  - قاعدة معتمدة (`SMS-OTP-01`): تخزن التحديات وسجلات حدود الإرسال في مخزن دائم مشترك بين كل نسخ Backend، وتُفرض الحدود بعملية ذرية واحدة عبر جميع النسخ. لمنع تجاوز حدود الإرسال (`3` مرات خلال `15` دقيقة + `60s` cooldown) عند وصول طلبات متزامنة عبر نسخ Backend متعددة، مع عدم احتساب الإرسال الفاشل ضمن الحد أو المهلة وفق `Fail-Closed`، يُعتمد نموذج الحجز ثلاثي الحالات (`3-State Send Reservation`):
    - الأعمدة المعتمدة عند التنفيذ: `id (uuid PK)`, `user_id (uuid NULL)`, `phone_number_e164 (varchar(20) NOT NULL)`, `purpose (varchar(40) NOT NULL)`, `status (varchar(20) NOT NULL: Reserved | Succeeded | FailedReleased)`, `sent_at_utc (timestamptz NOT NULL)`, `reservation_expires_at_utc (timestamptz NULL)`, `completed_at_utc (timestamptz NULL)`.
    - **سلوك التنفيذ المتزامن:**
      1. **حجز (`Reserved`):** داخل قفل/معاملة قاعدة البيانات على مستوى رقم الهاتف (`pg_advisory_xact_lock`), تُفحص فقط السجلات التي حالتها `Succeeded` أو (`Reserved AND reservation_expires_at_utc > now`). إذا لم يُتجاوز الحد، يُدرج سجل جديد بحالة `Reserved` و`reservation_expires_at_utc = now + 90s` قبل مغادرة المعاملة.
      2. **إرسال فعلي (`DeliverAsync`):** يتم استدعاء مزود SMS خارج المعاملة حتى لا تُحجز أقفال DB أثناء الشبكة.
      3. **إرسال ناجح (`Succeeded`):** يُحدّث السجل ذرياً إلى `status = 'Succeeded'`, `completed_at_utc = now`, `reservation_expires_at_utc = NULL`, وتُفعّل صلاحية التحقق (`can_verify_otp = TRUE`).
      4. **إرسال فاشل (`FailedReleased`):** عند أي استثناء من مزود SMS، يُحدّث السجل ذرياً إلى `status = 'FailedReleased'`, `completed_at_utc = now`, ويبقى التحدي `can_verify_otp = FALSE` ويُرجع الخادم `503 OTP_DELIVERY_UNAVAILABLE` — وبذلك **لا يُحتسب الفشل ضمن الحد أو مهلة الانتظار**، وإذا تعطل الخادم أثناء النداء تنتهي صلاحية `Reserved` تلقائياً بانتهاء `reservation_expires_at_utc`.
  - *(ملاحظة المرحلة 0: جداول `otp_send_logs` و`password_recovery_send_logs` الحالية تحتوي فقط على `(id, phone_number, sent_at_utc)`؛ ولعدم إجراء أي Migration في المرحلة 0، تم في المرحلة 0 منع تسجيل الإرسال الفاشل وإرجاع `503` وتجهيز هذا التصميم للموافقة قبل إضافته في هجرة المرحلة 1).*
- **قيد إلغاء التحدي السابق:** عند إصدار تحدٍّ جديد لنفس `(user_id, purpose, device_uuid)` تُبطل التحديات غير المستهلكة السابقة (`is_consumed = TRUE` أو `can_verify_otp = FALSE`, `expires_at_utc = now`) ذرياً داخل نفس المعاملة.

#### هـ. جداول طلبات استعادة الحساب عند فقدان الهاتف والرقم معاً (`identity.account_recovery_requests` & `identity.account_recovery_documents` & `administration.account_recovery_reviews`)

1. **جدول `identity.account_recovery_requests`:**
   - `id (uuid PK)` — معرف الطلب (`recoveryRequestId`).
   - `reference_code (varchar(24) UNIQUE NOT NULL)` — رقم مرجعي مقروء للمستخدم (مثل `REC-20261128-XXXX`).
   - `target_user_id (uuid NULL FK -> AspNetUsers(Id) ON DELETE SET NULL)` — يُربط عند مطابقة الرقم القديم أثناء التقديم/المراجعة دون كشف عدم الوجود في الاستجابة العامة (`Anti-Enumeration`).
   - `old_phone_number_e164 (varchar(20) NOT NULL)` — الرقم القديم المفقود.
   - `new_phone_number_e164 (varchar(20) NOT NULL)` — الرقم الجديد المقترح.
   - `new_phone_otp_digest (bytea NULL)` — HMAC-SHA256 لرمز OTP المرسل على **الرقم الجديد** *(يُنشأ بعد اعتماد الإدارة وتقديمه عبر شاشة المتابعة)*.
   - `new_phone_otp_expires_at_utc (timestamptz NULL)` — صلاحية 5 دقائق.
   - `new_phone_otp_failed_attempts (int NOT NULL DEFAULT 0)` — حد أقصى 5 محاولات.
   - `new_phone_otp_verified_at_utc (timestamptz NULL)` — وقت إثبات ملكية الرقم الجديد (`ACC-REC-01 §5`).
   - `tracking_token_hash (bytea UNIQUE NOT NULL)` — بصمة رمز متابعة خاص بمقدم الطلب للاستعلام عن حالة طلبه ومتابعة التفعيل دون مصادقة حساب.
   - `loss_reason (varchar(1000) NOT NULL)` — سبب فقدان الهاتف والرقم.
   - `declaration_accepted (boolean NOT NULL)` — إقرار صحة البيانات (`CHECK declaration_accepted = TRUE`).
   - `new_device_uuid (varchar(100) NOT NULL)` — الجهاز الجديد الذي قدّم الطلب.
   - `new_device_name (varchar(150) NOT NULL)`, `new_device_platform (varchar(50) NOT NULL)`, `client_channel (varchar(30) NOT NULL)`.
   - `status (varchar(50) NOT NULL)` — `SubmittedForReview` \| `UnderSupportReview` \| `ClarificationRequested` \| `PendingAdminApproval` \| `ApprovedPendingNewPhoneOtp` \| `ApprovedPendingDeviceActivation` \| `Completed` \| `Rejected` \| `Cancelled`.
   - `activation_token_hash (bytea NULL)` & `activation_token_expires_at_utc (timestamptz NULL)` — يُصدر بعد اعتماد الإدارة وتحقق OTP الرقم الجديد (أو مباشرة عند `VerifyNewPhoneOtp`) لإتمام تفعيل الجهاز الجديد وتعيينه رئيسياً.
   - `created_at_utc`, `updated_at_utc`, `expires_at_utc`, `completed_at_utc?`.
   - **فهرس فريد جزئي:** `ux_account_recovery_active_old_phone` على `(old_phone_number_e164) WHERE status IN ('SubmittedForReview','UnderSupportReview','ClarificationRequested','PendingAdminApproval','ApprovedPendingNewPhoneOtp','ApprovedPendingDeviceActivation')` لمنع فتح عشرات الطلبات المتنافسة على نفس الحساب.

2. **جدول `identity.account_recovery_documents`:**
   - `id (uuid PK)`
   - `recovery_request_id (uuid NOT NULL FK -> identity.account_recovery_requests(id) ON DELETE CASCADE)`
   - `document_type (varchar(60) NOT NULL)` — مثل `PersonalIdentityFront`, `PersonalIdentityBack`, `PersonalIdentitySelfie`, `CommercialRegistry`, `SimLossReportOrAffidavit`, `SupportingEvidence`.
   - `storage_key (varchar(255) NOT NULL)` — مسار خاص تحت `{StorageRoot}/account-recovery-documents/...` (`DEC-DOC-01`؛ لا روابط عامة).
   - `sha256_hex (char(64) NOT NULL)`, `content_type (varchar(100) NOT NULL)`, `size_bytes (bigint NOT NULL)`, `uploaded_at_utc (timestamptz NOT NULL)`.

3. **جدول `administration.account_recovery_reviews` (فصل المسؤوليات `Four-Eyes / SoD` وفق `ACC-REC-01` و`ADR-DB-06`):**
   - `id (uuid PK)`
   - `recovery_request_id (uuid UNIQUE NOT NULL)` — مرجع منطقي إلى `identity.account_recovery_requests.id` (بدون FK عابر للمخططات).
   - `claimed_by_support_user_id (uuid NULL)` — موظف الدعم الحاجز للطلب.
   - `claim_expires_at_utc (timestamptz NULL)` — مهلة الحجز لمنع تعليق الطلب.
   - `support_reviewer_user_id (uuid NULL)` — موظف `Support` الذي أتمّ المراجعة.
   - `support_recommendation (varchar(30) NULL)` — `RecommendApprove` \| `RecommendReject` \| `RequestClarification`.
   - `support_notes (text NULL)`, `support_reviewed_at_utc (timestamptz NULL)`.
   - `approver_user_id (uuid NULL)` — مسؤول مخول مستقل (`SuperAdmin` وفق `ACC-REC-01 §4`).
   - `final_decision (varchar(30) NULL)` — `Approved` \| `Rejected`.
   - `decision_reason (text NULL)`, `decided_at_utc (timestamptz NULL)`.
   - **قيد `Four-Eyes / SoD` على مستوى PostgreSQL:**
     `chk_account_recovery_four_eyes_sod`:
     `CHECK (support_reviewer_user_id IS NULL OR approver_user_id IS NULL OR support_reviewer_user_id <> approver_user_id)`

#### و. جداول الإشعارات الأمنية ورموز Push (`communication` schema) — مؤجل ومستبعد عن النطاق الحالي
> **قرار نطاق معتمد:** تم استبعاد وتأجيل نظام الإشعارات بكل مكوناته (`communication.user_notifications`, `communication.user_push_tokens`, `communication.notification_delivery_logs`, `FCM`, `Outbox`, `BackgroundWorker`, وواجهات الإشعارات) عن نطاق الإصدار الحالي؛ لذا لا تُنشأ لها جداول أو هجرات أو خدمات في هذا المسار، ويُكتفى في V1 بالرسائل التشغيلية لاستبدال الجلسة في `identity.user_sessions`.

### 1.4 آلية التحقق من سر الجهاز (`DeviceSecretToken`) وتدويره وتجديده
1. **التوليد:** لا يُقبل سر جهاز مولَّد من العميل أبداً؛ يصدر الخادم عند نجاح توثيق الجهاز (أو الاستعادة) قيمة عشوائية `256-bit` عبر `RandomNumberGenerator.GetBytes(32)` مشفرة بـ `Base64Url` (طول 43 محرفاً).
2. **الحساب والتخزين:**
   - يُحسب الملخص في الخادم عبر مفتاح مهيأ إلزامي `IdentitySecurity:DeviceSecretHmacKey` (`32-byte Base64` عبر `ConfiguredKeyLoader.ResolveRequiredKey`):
     $$\text{Hash} = \text{HMAC-SHA256}(\text{DeviceSecretHmacKey}, \text{"device-secret|"} + \text{deviceRecordId:N} + \text{"|"} + \text{userId:N} + \text{"|"} + \text{deviceUuid} + \text{"|"} + \text{secretToken})$$
   - يُخزن الناتج (32 بايت) فقط في `device_secret_token_hash` (لا يُخزن السر الأصلي مطلقاً)، ويُقارن عند الدخول عبر `CryptographicOperations.FixedTimeEquals`.
3. **التحقق عند تسجيل الدخول من جهاز موثوق (`Login`):**
   - يُرسل العميل `X-Device-Id` (`deviceUuid`) + `X-Device-Token` (`deviceSecretToken`).
   - يبحث الخادم عن سجل `trusted_devices` حيث `user_id = @userId AND device_uuid = @deviceUuid AND is_revoked = FALSE`.
   - إذا وُجد السجل وكانت `trust_expires_at_utc > now`:
     - يتحقق من تطابق `device_secret_token_hash` (أو `previous_device_secret_token_hash` إذا كان `previous_secret_grace_until_utc > now` خلال نافذة الـ **5 دقائق فقط**).
     - إذا انتهت مدة السماح (5 دقائق) أو فشل التطابق أو غاب `X-Device-Token`: **يُرفض السر السابق، ويُعامل الدخول كجهاز غير موثوق** ويُطلب `OTP` (`RequiresDeviceVerification`) ولا تُمنح جلسة بدون OTP.
4. **التدوير الآمن (`Secret Rotation with 5-Minute Grace`):**
   - **عند كل تسجيل دخول ناجح من جهاز موثوق:** يصدر الخادم `DeviceSecretToken` جديداً في الاستجابة، وينسخ الـ Hash الحالي إلى `previous_device_secret_token_hash` مع `previous_secret_grace_until_utc = now + 5 minutes`، ويحفظ الـ Hash الجديد في `device_secret_token_hash`.
   - يُقبل السر السابق لمدة سماح **5 دقائق فقط** بعد التدوير ويُرفض كلياً بعد انقضاء الدقائق الخمس (أو فور استخدام السر الجديد بنجاح).
   - **مهم:** تدوير `DeviceSecretToken` أثناء الدخول الاعتيادي **لا يمدّد `trust_expires_at_utc`**؛ تظل مدة الـ 90 يوماً ثابتة من `trusted_at_utc`!
5. **التجديد (`Trust Renewal`):**
   - عند انتهاء `trust_expires_at_utc <= now`: يتعطل `Refresh` برمز `DEVICE_TRUST_EXPIRED`، وعند محاولة الدخول بكلمة المرور يُطلق تحدي `OTP` (`Purpose = TrustExpiredRelogin`). بعد نجاح OTP، يُعاد تعيين `trusted_at_utc = now` و`trust_expires_at_utc = now + 90 days` ويُصدر `DeviceSecretToken` جديد مع إبطال أي سر قديم.

---

## 2. المرحلة الثانية: تصميم Backend المعماري

### 2.1 التوزيع المعياري على الموديولات (`architecture/README.md`)

```text
Backend/
├── BuildingBlocks/Contracts/
│   ├── Identity/
│   │   ├── IIdentityRegistrationOtp.cs           (قائم)
│   │   ├── IIdentityAccountProvisioning.cs       (قائم)
│   │   └── IUserAccountChannelReader.cs          [جديد] عقد قراءة AccountType لقناة الدخول من UserManagement
│   ├── Notifications/
│   │   └── ISecurityNotificationDispatcher.cs    [جديد] عقد إرسال الإشعارات الأمنية إلى Communication
│   └── Governance/
│       ├── IAdminAuditWriter.cs                  (قائم)
│       └── IAccountRecoveryGovernanceContracts.cs [جديد] عقود التنسيق بين Administration وIdentity لـ ACC-REC-01
│
├── Modules/Identity/
│   ├── APIs/Controllers/
│   │   ├── AuthController.cs                     (تحديث: Channel check, Device headers, Revocation metadata)
│   │   ├── PasswordController.cs                 (تحديث: ChangePassword OTP + إرجاع TokenPairResponse)
│   │   ├── DevicesController.cs                  [جديد] إدارة الأجهزة الموثوقة والجلسات والـ Challenge
│   │   └── AccountRecoveryController.cs          [جديد] استعادة الحساب (بقاء الرقم / فقدان الهاتف والرقم)
│   ├── Application/Features/
│   │   ├── Authentication/                       (تحديث: Login, Refresh, Channel validation, Device verification)
│   │   ├── Devices/                              [جديد] DTOs, Services, Policies (90d trust, IsPrimary, Removal guards)
│   │   ├── Sessions/                             (تحديث: MaxSessionExpiresAtUtc, DeviceId binding, Eviction metadata)
│   │   ├── PasswordManagement/                   (تحديث: ChangePasswordStart/Complete مع OTP وتدوير جلسة حالية)
│   │   └── AccountRecovery/                      [جديد] KeepPhoneRecoveryService, LostPhoneAndNumberRecoveryService
│   ├── Domain/Entities/
│   │   ├── TrustedDevice.cs                      [جديد]
│   │   ├── DeviceVerificationChallenge.cs        [جديد]
│   │   ├── DeviceOtpSendLog.cs                   [جديد]
│   │   ├── AccountRecoveryRequest.cs             [جديد]
│   │   ├── AccountRecoveryDocument.cs            [جديد]
│   │   ├── UserSession.cs                        (تحديث)
│   │   └── RefreshToken.cs                       (قائم)
│   └── Infrastructure/
│       ├── Persistence/PostgreSql/
│       │   ├── PostgreSqlTrustedDeviceStore.cs   [جديد]
│       │   ├── PostgreSqlDeviceChallengeStore.cs [جديد]
│       │   ├── PostgreSqlAccountRecoveryStore.cs [جديد]
│       │   └── PostgreSqlIdentitySessionStore.cs (تحديث: معاملات ذرية، FOR UPDATE، إزالة "system")
│       ├── Security/
│       │   └── DeviceSecretTokenService.cs       [جديد] HMAC-SHA256 + FixedTimeEquals + Rotation
│       └── BackgroundServices/
│           ├── IdentitySessionCleanupService.cs  (تحديث)
│           └── DeviceChallengeCleanupService.cs  [جديد]
│
├── Modules/UserManagement/
│   ├── Application/Features/Registration/
│   │   └── ChannelAccountTypePolicy.cs           (تحديث: ربط TransportCompany بـ OfficeWeb وفق DEC-COMP-01)
│   └── Infrastructure/Services/
│       └── UserAccountChannelReader.cs           [جديد] تطبيق IUserAccountChannelReader
│
├── Modules/Administration/
│   ├── APIs/Controllers/
│   │   └── AccountRecoveryAdminController.cs     [جديد] طابور المراجعة، الحجز، توصية Support، اعتماد SuperAdmin
│   ├── Application/Features/AccountRecovery/     [جديد] AccountRecoveryReviewService (Four-Eyes / SoD)
│   └── Domain/Entities/
│       └── AccountRecoveryReview.cs              [جديد]
│
│   *(ملاحظة نطاق: يظل `Modules/Communication` خارج نطاق هذا التصميم والتنفيذ بعد قرار استبعاد وتأجيل نظام الإشعارات).*
```

### 2.2 مسؤوليات المكونات الأساسية
1. **`IUserAccountChannelReader` (`BuildingBlocks` -> `UserManagement`):**
   - يسترجع `UserAccountType?` و`ClientChannel` المطلوب لـ `UserId` معين دون أن يعرف `Identity` جداول `UserManagement`.
2. **`TrustedDevicePolicy` (`Identity.Domain`):**
   - يحتضن القواعد النقية: حساب `TrustExpiresAtUtc` (`+90d`)، قواعد حماية إزالة آخر جهاز أو الجهاز الرئيسي، قواعد الأهلية للتعيين التلقائي لأول جهاز.
3. **`IDeviceSecretTokenService` (`Identity.Infrastructure.Security`):**
   - توليد `DeviceSecretToken`، حساب `HMAC-SHA256`، والتحقق الزمني الثابت (`FixedTimeEquals`) بما في ذلك نافذة الـ Grace (5 دقائق).
4. **`AuthService` & `DeviceManagementService` (`Identity.Application`):**
   - تنسيق الدخول، التحقق من كلمة المرور أولاً ثم القناة، التحقق من الجهاز الموثوق أو إطلاق تحدي OTP، استبدال الجلسة السابقة ذرياً، التجديد مع فحص `TrustExpiresAtUtc` و`MaxSessionExpiresAtUtc`، نقل الصفة الرئيسية، إزالة الجهاز، وتسجيل الخروج بأنواعه الثلاثة.
5. **`AccountRecoveryService` & `AccountRecoveryReviewService`:**
   - الأول في `Identity` يدير المسار السريع (فقدان الهاتف مع بقاء الرقم) وإنشاء وتفعيل طلبات فقدان الهاتف والرقم معاً عبر `trackingToken` وOTP الرقم الجديد؛ والثاني في `Administration` يدير المراجعة الإدارية وتوثيق التدقيق (`IAdminAuditWriter`) وفرض `Four-Eyes SoD`.

### 2.3 دورات العمليات التشغيلية العشر (`Lifecycles`)

<a id="login-order"></a>

#### 1) دورة تسجيل الدخول الاعتيادي وفحص القناة (`DEC-AUTH-01`, `DEC-DEV-02..03`)
1. تطبيع رقم الهاتف اليمني (`+967...`) والبحث عن `ApplicationUser` في `identity."AspNetUsers"`.
2. التحقق من وجود الحساب وكلمة المرور؛ عند الخطأ يرجع `401 Unauthorized` دون كشف توافق القناة أو وجود الهاتف.
3. التحقق من حالة الحساب بعد نجاح كلمة المرور. الحساب `Disabled` لا يسمح بمتابعة الدخول؛ ويُعامل `Suspended` وفق المسار المقيد المعتمد.
4. بعد اجتياز حالة الحساب، فحص `X-Hamoola-Client-Channel` ومطابقته لنوع الحساب. عند عدم التوافق يرجع `403 CHANNEL_NOT_ALLOWED` دون إنشاء جلسة أو إصدار Tokens. `TransportCompany` يستخدم `OfficeWeb`.
5. فحص عدم القفل (`LockoutEnd`) ومتطلبات مسار الحساب المسموح.
6. **تقييم الجهاز (`X-Device-Id` + `X-Device-Token`):**
   - **الحالة أ (جهاز موثوق سارٍ):** وُجد سجل `trusted_devices` نشط (`!is_revoked && trust_expires_at_utc > now`) وتطابق `DeviceSecretTokenHash` (أو `PreviousDeviceSecretTokenHash` ضمن مهلة 5 دقائق). ينتقل مباشرة للدورة (3).
   - **الحالة ب (جهاز جديد أو منتهي الثقة أو سر مفقود/غير مطابق أو منتهي المهلة):** ينتقل للدورة (2) ولا تُنشأ أي جلسة بعد.
#### 2) دورة توثيق جهاز جديد / منتهي الثقة (`DEC-DEV-02`, `DEC-DEV-05`)
1. بعد نجاح كلمة المرور وفحص حالة الحساب والقناة في الحالة (ب): إنشاء سجل `device_verification_challenges` (`Purpose = NewDeviceLogin` أو `TrustExpiredRelogin`).
2. إرسال OTP عبر `IOtpDeliveryProvider.DeliverAsync` (`SMS-OTP-01`؛ `Fail-Closed` في كل البيئات الإنتاجية والتجريبية: إذا فشل الإرسال، لا تُضبط `can_verify_otp = TRUE` ولا يُحتسب الفشل ضمن حد الإرسال أو المهلة ويُرجع `503 OTP_DELIVERY_UNAVAILABLE`).
3. إرجاع `200 OK` مع `{ requiresDeviceVerification: true, challengeId, resendAvailableAtUtc, expiresAtUtc }`.
4. عند إرسال العميل `challengeId` + `otp` إلى `POST /api/identity/devices/challenges/verify`:
   - التحقق ذرياً داخل معاملة PostgreSQL من صلاحية التحدي (`can_verify_otp`, `!is_consumed`, `expires_at_utc > now`, `failed_attempts < 5`) ومطابقة `HMAC-SHA256`.
   - عند الخطأ: زيادة `failed_attempts` (وقفل التحدي عند 5).
   - عند النجاح: وضع `is_consumed = TRUE`، ثم:
     - توليد `DeviceSecretToken` جديد وحساب `DeviceSecretTokenHash`.
     - هل يوجد أي جهاز موثوق نشط للحساب (`!is_revoked`)؟ إذا لا -> **`is_primary = TRUE` تلقائياً** (`DEC-DEV-05 §1`) دون سؤال العميل؛ وإذا وجد جهاز منتهي الثقة بنفس `device_uuid` يُجدّد `trusted_at_utc = now`, `trust_expires_at_utc = now + 90d` مع الإبقاء على `is_primary` كما كانت.
     - تنفيذ استبدال الجلسة النشطة السابقة (إن وجدت) وإنشاء الجلسة الجديدة + Refresh Token + Access Token.

#### 3) دورة الدخول من جهاز موثوق آخر والانتقال الفوري للجلسة (`DEC-DEV-03`, `DEC-DEV-06`)
1. عند نجاح التحقق من كلمة المرور والقناة وسر الجهاز على الجهاز `B` ساري الثقة:
2. داخل معاملة PostgreSQL ذرية واحدة (مع `SELECT ... FOR UPDATE` على صف `AspNetUsers` أو `pg_advisory_xact_lock`):
   - تدوير `DeviceSecretToken` للجهاز `B` (مع نافذة `previous_secret_grace_until_utc = now + 5m`).
   - إيجاد أي جلسة نشطة حالية على الجهاز `A` (`is_active = TRUE AND is_administrative_session = FALSE`):
     - تحديثها: `is_active = FALSE`, `revoked_at_utc = now`, `revoke_reason_code = 'SESSION_TERMINATED_BY_NEW_LOGIN'`, `revoke_reason = 'ReplacedByNewLogin'`, `replaced_by_device_name = B.DeviceName`, `replaced_at_utc = now`.
     - إبطال جميع `refresh_tokens` التابعة لها (`is_revoked = TRUE`, `revoked_at_utc = now`).
     - **الإبقاء التام على سجل `A` في `trusted_devices` كما هو دون مساس بثقته أو بصفته الرئيسية.**
   - إنشاء جلسة جديدة للجهاز `B` مع `max_session_expires_at_utc = now + 90d` و`refresh_token_expires_at_utc = LEAST(now + 30d, trust_expires_at_utc, max_session_expires_at_utc)`.
   - إصدار `AccessToken` (15 دقيقة) و`RefreshToken` جديدين.
3. لا يعتمد إنهاء الجلسة على أي إشعار خارجي؛ وعند فتح الجهاز `A` لاحقاً واستدعاء `/refresh` أو `/me` يكتشف التطبيق سبب الإلغاء ويعرض رسالة الطرد المعتمدة ويحفظها محلياً.

#### 4) دورة انتهاء ثقة الجهاز (`DEC-AUTH-02`, `DEC-DEV-05 §3`)
1. عند وصول `trust_expires_at_utc <= now`:
   - عند أي استدعاء لـ `POST /api/identity/auth/refresh`: يكتشف الخادم أن `trustedDevice.TrustExpiresAtUtc <= now` -> يلغي الجلسة (`revoke_reason_code = 'DEVICE_TRUST_EXPIRED'`) ويبطل رموزها -> يُرجع `401 DEVICE_TRUST_EXPIRED`.
   - عند تحقق Access Token في `OnTokenValidated`: يتحقق `IsSessionActiveAsync` من أن الجلسة نشطة وأن `max_session_expires_at_utc > now` وأن الجهاز المرتبط غير ملغى ولم تنته ثقته.
   - عند محاولة الدخول مجدداً بكلمة المرور: ينتقل تلقائياً لدورة توثيق الجهاز عبر OTP (`Purpose = TrustExpiredRelogin`) لتجديد الثقة 90 يوماً جديدة.

#### 5) دورة إزالة جهاز موثوق (`DEC-DEV-04`, `DEC-DEV-05 §4`)
1. التحقق من ملكية الجهاز للمستخدم وأن `!device.IsRevoked`.
2. داخل معاملة ذرية مع قفل الأجهزة النشطة للمستخدم (`FOR UPDATE`):
   - **قيد 1:** عدد الأجهزة الموثوقة النشطة (`!is_revoked`) يجب أن يكون `> 1`؛ وإلا يُرجع `409 LAST_TRUSTED_DEVICE_CANNOT_BE_REMOVED`.
   - **قيد 2:** يجب أن يكون `device.IsPrimary == FALSE`؛ وإلا يُرجع `409 PRIMARY_DEVICE_CANNOT_BE_REMOVED_BEFORE_TRANSFER`.
   - تعيين `is_revoked = TRUE`, `revoked_at_utc = now`, `revoke_reason = 'USER_REMOVED_DEVICE'`.
   - إلغاء أي جلسة نشطة مرتبطة بـ `trusted_device_id = device.Id` (`revoke_reason_code = 'DEVICE_REVOKED'`) وإبطال جميع `refresh_tokens` التابعة لها فوراً.

#### 6) دورة تغيير الجهاز الرئيسي (`DEC-DEV-05 §2`)
1. التحقق من ملكية الجهاز الهدف `targetDeviceId` للمستخدم، وأنه نشط (`!is_revoked`)، وساري الثقة (`trust_expires_at_utc > now`).
2. داخل معاملة ذرية مع قفل أجهزة المستخدم (`FOR UPDATE`):
   - إذا كان `targetDevice.IsPrimary` بالفعل `TRUE` -> إرجاع نجاح `200 OK` (Idempotent).
   - تعيين `is_primary = FALSE` للجهاز الرئيسي الحالي، ثم `is_primary = TRUE` للجهاز الهدف (بترتيب يتوافق مع الفهرس الجزئي `ux_trusted_devices_user_single_primary`: تعيين `FALSE` أولاً ثم `SaveChanges` أو استعلام SQL واحد).
   - **عدم المساس** بـ `trust_expires_at_utc` أو بأي `user_sessions` نشطة أو `refresh_tokens`.

#### 7) دورات تسجيل الخروج الثلاث (`DEC-DEV-05 §5`, `DEC-DEV-07`)
- **تسجيل الخروج العادي (`POST /api/identity/auth/logout`):**
  - يلغي الجلسة الحالية (`sid`) بسبب `USER_LOGOUT` ويبطل رموز التحديث التابعة لها.
  - يبقي سجل `trusted_devices` وصفة `is_primary` سليمين تماماً على الخادم؛ ويحتفظ Flutter بـ `DeviceUuid` و`DeviceSecretToken`.
- **تسجيل الخروج عن بُعد (`POST /api/identity/devices/{deviceId}/revoke-session`):**
  - يتحقق أن الجهاز مملوك للمستخدم، ويلغي الجلسة النشطة المرتبطة بذلك الجهاز (`SESSION_REVOKED_BY_USER`) ويبطل `refresh_tokens` التابعة لها، مع **الاحتفاظ بثقة الجهاز**.
- **تسجيل الخروج من جميع الأجهزة (`POST /api/identity/sessions/revoke-all`):**
  - يلغي كافة الجلسات النشطة للمستخدم (بما فيها الحالية) بسبب `USER_REVOKED_ALL_SESSIONS` ويبطل كافة `refresh_tokens`، مع **الاحتفاظ بجميع الأجهزة الموثوقة وصفة `is_primary`**.

#### 8) دورة تغيير كلمة المرور (`DEC-PASS-01`)
1. **الخطوة 1 — بدء التحقق (`POST /api/identity/password/change/start`):** المستخدم المصادق يدخل `currentPassword` -> يتحقق الخادم من صحتها أولاً -> يصدر تحدي OTP (`Purpose = ChangePasswordVerification`) ويرسله لهاتف الحساب المسجل (`SMS-OTP-01`).
2. **الخطوة 2 — تنفيذ التغيير (`POST /api/identity/password/change`):** المستخدم يرسل `{ challengeId, otp, newPassword, confirmNewPassword }` -> داخل معاملة ذرية:
   - التحقق من صحة OTP واستهلاكه (`is_consumed = TRUE`)، وتطابق كلمة المرور الجديدة، واجتياز `IdentityPasswordPolicyValidator`.
   - تحديث كلمة المرور وتجديد `SecurityStamp` في `AspNetUsers`.
   - إلغاء **جميع الجلسات الأخرى** (`id <> currentSessionId`) بسبب `PASSWORD_CHANGED` وإبطال رموزها.
   - **الإبقاء على الجلسة الحالية نشطة** مع تحديث `last_activity_at_utc = now` وتدوير `RefreshToken` وإصدار **`AccessToken` جديد يحمل `sstamp` الجديد** و`RefreshToken` جديد وإرجاعهما في الاستجابة (`200 OK ApiResponse<TokenPairResponse>`).

#### 9) دورتا استعادة الحساب (`DEC-REC-01`, `DEC-REC-02`, `ACC-REC-01`)
- **المسار أ — فقدان الهاتف مع الاحتفاظ بالرقم (`DEC-REC-01`):**
  1. يدخل العميل رقم الهاتف وكلمة المرور والجهاز الجديد (`X-Device-Id`...) في `POST /api/identity/account-recovery/keep-phone/start`. *(وإذا نسي كلمة المرور، يستخدم مسار `Forgot Password` المستقل `DEC-PASS-01` أولاً).*
  2. يتحقق الخادم من صحة كلمة المرور ثم القناة (`X-Hamoola-Client-Channel`)، ويرسل OTP على الرقم المسجل (`Purpose = AccountRecoveryKeepPhone`).
  3. عند تحقق العميل من OTP في `POST /api/identity/account-recovery/keep-phone/complete`:
     - داخل معاملة ذرية: إلغاء ثقة **جميع الأجهزة السابقة** (`is_revoked = TRUE`, `is_primary = FALSE`, `revoke_reason = 'ACCOUNT_RECOVERED_KEEP_PHONE'`)، إلغاء **جميع الجلسات السابقة** و`refresh_tokens` (`ACCOUNT_RECOVERED`)، إنشاء/توثيق الجهاز الجديد وتعيينه **`is_primary = TRUE` تلقائياً** لمدة 90 يوماً، إنشاء جلسة جديدة وإصدار الرموز + `DeviceSecretToken`.
- **المسار ب — فقدان الهاتف ورقم الهاتف معاً (`DEC-REC-02`, `ACC-REC-01`) — التدفق المعتمد من 8 خطوات:**
  1. يرسل العميل طلب الاستعادة (`oldPhoneNumber`, `newPhoneNumber`, `lossReason`, `declarationAccepted = true`, والمستندات المطلوبة) مع بيانات الجهاز الجديد -> يتحقق الخادم من عدم ارتباط `newPhoneNumber` بأي حساب آخر (`DEC-ACC-02`) دون كشف حالة `oldPhoneNumber` للمهاجم (Anti-Enumeration). يصبح الطلب `SubmittedForReview` وتُسلّم للعميل `referenceCode` و`trackingToken` للمتابعة. **لا يتغير رقم الهاتف في `AspNetUsers` مطلقاً في هذه المرحلة.**
  2. موظف `Support` يحجز الطلب ويفحص الهوية والمستندات والأدلة ويرفع توصيته فقط (`UnderSupportReview` -> `PendingAdminApproval` أو `ClarificationRequested`).
  3. مسؤول مخول مستقل تماماً عن المراجع (`SuperAdmin` وفق `Four-Eyes / SoD`) يصدر القرار النهائي (`Approved` / `Rejected`).
  4. **موافقة الإدارة (`ApprovedPendingNewPhoneOtp`):** تمنح الموافقة الإدارية الإذن باستكمال تغيير الرقم للطلب في انتظار تحقق OTP الرقم الجديد؛ **ولا يتم تغيير `PhoneNumber` الفعلي في `AspNetUsers` قبل نجاح التحقق من الرقم الجديد عبر OTP**.
  5. يتابع العميل طلبه من شاشة متابعة الطلب باستخدام `trackingToken` (`GET .../status`)؛ ولا يعتمد التدفق على أي نظام إشعارات.
  6. عند ظهور الموافقة، يطلب العميل إرسال OTP للرقم الجديد ويثبت ملكيته (`POST .../verify-new-phone` مع `trackingToken`)؛ ويتحقق الخادم مجدداً من فرادة `newPhoneNumber` (`DEC-ACC-02`).
  7. عند نجاح OTP للرقم الجديد داخل معاملة PostgreSQL ذرية واحدة:
     - تحديث `PhoneNumber`, `NormalizedUserName`, `UserName` في `AspNetUsers` إلى الرقم الجديد وتجديد `SecurityStamp`.
     - استكمال توثيق الجهاز الجديد وتعيينه **`is_primary = TRUE` تلقائياً** لمدة 90 يوماً وإنشاء جلسته الأولى وإصدار `TokenPairResponse` + `DeviceSecretToken`.
  8. **إلغاء ثقة جميع الأجهزة السابقة وجلساتها ورموزها فوراً** (`ACCOUNT_RECOVERED_ADMIN`) وتوثيق كل المراحل في `administration.admin_audit_logs` وتحديث حالة الطلب إلى `Completed`.

> **تحليل حماية الحساب في النافذة الزمنية بين موافقة الإدارة (`ApprovedPendingNewPhoneOtp`) وإتمام التفعيل عبر `OTP` الرقم الجديد *(المتطلب الأمني للمرحلة 0)*:**
> - **سبب الخطورة:** وفق القرار المعتمد، لا يتغير `PhoneNumber` الفعلي قبل نجاح `OTP` الرقم الجديد؛ مما يعني أن هناك نافذة زمنية بين قرار `SuperAdmin` وإدخال العميل لرمز `OTP` الرقم الجديد على شاشة المتابعة. لو بقي الجهاز المفقود يحمل جلسة قديمة صالحة أو `RefreshToken` صالحاً، فقد يحاول من يحوز الجهاز المفقود إجراء عمليات مالية أو تشغيلية أو استعادة كلمة مرور على الرقم القديم خلال هذه النافذة!
> - **آليات الحماية المتاحة دون اختراع قرار وظيفي جديد:**
>   1. **حماية مسار الاستعادة نفسه:** لا يُسمح بتمرير الرقم الجديد دون فحص `Four-Eyes SoD` + التحقق من `trackingToken` السري + OTP الرقم الجديد المقيد بـ `CanVerifyOtp = TRUE` و`FailedAttempts <= 5` + التحقق من `newDeviceUuid` المطابق للطلب أو الموثق عند التفعيل + فحص الفرادة `DEC-ACC-02` مرة ثانية داخل معاملة التنفيذ الذرية مع قفل `pg_advisory_xact_lock(userId)`.
>   2. **حماية الحساب القائم خلال النافذة (تستوجب تأكيداً صريحاً أو تندرج ضمن الآثار الأمنية لموافقة الإدارة):** بمجرد انتقال طلب الاستعادة لحالة `ApprovedPendingNewPhoneOtp`، توجد سياستان ممكنتان لإغلاق نافذة استغلال الجهاز المفقود:
>      - **الخيار أ (إبطال وقائي فوري عند الموافقة):** عند اعتماد `SuperAdmin` للطلب، تُلغى الجلسات النشطة و`RefreshTokens` (أو تُوقف عمليات الاستعادة الحساسة بالهاتف القديم) فوراً وتوضع حالة انتظار إكمال OTP الجديد — هذا يمنع أي استخدام من الجهاز المفقود خلال النافذة، لكنه يعني إنهاء أي جلسة قديمة عند الموافقة الإدارية قبل أن يدخل صاحب الحساب بالرقم الجديد.
>      - **الخيار ب (إبقاء الجلسة حتى إتمام OTP الرقم الجديد مع حظر OTP التغييرات الحساسة):** الإبقاء على الجلسات حتى نجاح OTP الرقم الجديد مع قفل طلبات استرداد كلمة المرور/تغيير كلمة المرور/تغيير الهاتف لحساب يملك طلباً في حالة `ApprovedPendingNewPhoneOtp`. *(انظر البند المفتوح §6.2 لتأكيد الاختيار التشغيلي قبل تنفيذ المرحلة 5).*

#### 10) حماية العمليات من Race Conditions عند تعدد نسخ Backend
1. **إلغاء الاعتماد على `SemaphoreSlim` كحماية وحيدة:** `InMemoryIdentityUserOperationLocker` و`InMemoryRefreshTokenOperationTracker` لا يحميان عبر أكثر من نسخة خادم (`Pod/Container`).
2. **قفل PostgreSQL على مستوى الصف / المعاملة (`PostgreSQL Transaction + Row/Advisory Lock`):**
   - كل عملية حرجة (`Login`, `VerifyDeviceChallenge`, `Refresh`, `SetPrimaryDevice`, `RemoveTrustedDevice`, `RevokeSession`, `ChangePassword`, `AccountRecovery`) تُنفَّذ داخل معاملة PostgreSQL (`IsolationLevel.ReadCommitted`) مع **`SELECT pg_advisory_xact_lock(hashtextextended('identity-user:' || @userId::text, 0))`** (أو `SELECT ... FROM identity."AspNetUsers" WHERE "Id" = @userId FOR UPDATE`).
   - هذا يضمن تسلسلاً صارماً لجميع عمليات نفس المستخدم عبر كل نسخ Backend دون Deadlocks (قفل واحد ثابت على `UserId`) ودون الاعتماد على الذاكرة المحلية.
3. **الفرض الذري في قواعد البيانات:**
   - `ux_user_sessions_user_application_scope_single_active_external` يمنع أكثر من جلسة نشطة للمستخدم داخل Application Scope الواحد؛ ولا يلغي جلسة Scope مستقل.
   - `ux_trusted_devices_user_single_primary` يمنع جهازين رئيسيين.
   - تحديث `RefreshToken` يتم باستعلام مشروط (`UPDATE refresh_tokens SET rotated_at_utc = @now, replaced_by_token_id = @newId WHERE id = @id AND rotated_at_utc IS NULL AND is_revoked = FALSE`) بحيث إذا وصل طلبان متزامنان لنفس `RefreshToken` عبر نسختي Backend، ينجح أحدهما فقط (`rowsAffected == 1`) ويكتشف الآخر إعادة الاستخدام أو التزامن بأمان.
   - استهلاك OTP يتم باستعلام مشروط (`is_consumed = FALSE AND can_verify_otp = TRUE AND failed_attempts < 5`).

---

## 3. المرحلة الثالثة: عقود APIs التفصيلية

> **التنسيق الموحد:** جميع الاستجابات تلتزم بـ `ApiResponse<T>` (`{ "succeeded": bool, "message": string, "data": T?, "errors": string[]? }`).  
> **الترويسات القياسية لـ Flutter Mobile:**
> - `X-Hamoola-Client-Channel`: `Mobile`
> - `X-Device-Id`: `<DeviceUuid>` (UUID v4 ثابت في `SecureTokenStorage`)
> - `X-Device-Name`: `<DeviceName>` (مثل `Pixel 8` / `iPhone 15`)
> - `X-Device-Platform`: `MobileAndroid` \| `MobileIOS` \| `Web`
> - `X-Device-Token`: `<DeviceSecretToken>` (تُرسل عند توفرها؛ وتُحجب في السجلات)

### 3.1 جدول الفروقات الحاسمة لرموز الأخطاء (`Error Codes Semantics`)

| رمز الخطأ (`errorCode`) | HTTP | طبقة التحقق | المعنى الدقيق | هل تبقى ثقة الجهاز؟ | الإجراء المطلوب من العميل |
|---|---|---|---|---|---|
| **`SESSION_TERMINATED_BY_NEW_LOGIN`** | `401` | الجلسة (`Session`) | أُلغيت الجلسة الحالية لأن الحساب سجل دخوله من جهاز آخر. | **نعم (تبقى الثقة)** | مسح Access/Refresh Tokens، حفظ سبب الطرد محلياً، عرض رسالة الطرد المعتمدة واسم الجهاز البديل ووقته وزر «تسجيل الدخول». |
| **`SESSION_REVOKED_BY_ADMIN`** | `401` | الجلسة (`Session`) | أُلغيت الجلسة إدارياً (تعليق/تعطيل حساب أو إنهاء إداري). | حسب الإجراء الإداري | مسح الجلسة، عرض سبب الإلغاء الإداري وتوجيه لصفحة الدعم/التعليق. |
| **`SESSION_EXPIRED`** | `401` | الجلسة (`Session`) | انتهى العمر الأقصى للجلسة (`90d`) أو خمول Refresh (`30d`) أو سُحبت الجلسة من المستخدم عن بُعد/تسجيل خروج من الكل. | **نعم (ما لم تنته مدتها)** | مسح الجلسة والعودة لتسجيل الدخول (بدون OTP إن بقيت الثقة سارية). |
| **`DEVICE_TRUST_EXPIRED`** | `401` | الجهاز (`TrustedDevice`) | انتهت مدة ثقة الجهاز (90 يوماً)؛ يرفض `Refresh` استخدام Refresh Token. | **لا (منتهية)** | مسح الجلسة، إعادة توجيه لتسجيل الدخول مع **كلمة المرور + OTP** لتجديد الثقة 90 يوماً. |
| **`DEVICE_REVOKED`** | `401` | الجهاز (`TrustedDevice`) | أُزيلت ثقة الجهاز يدوياً أو عبر استعادة الحساب. | **لا (مُزالة)** | مسح الجلسة و`DeviceSecretToken` المحلي، وتنبيه المستخدم أن الجهاز أُزيل ويتطلب OTP للدخول مجدداً. |
| **`CHANNEL_NOT_ALLOWED`** | `403` / `401`* | قناة الدخول (`Channel`) | محاولة دخول حساب ويب (`CompanyMerchant`, `TransportOffice`, `TransportCompany`) عبر `Mobile` (أو العكس). | غير ذي صلة | منع الدخول وإظهار رسالة واضحة دون كشف ما إذا كان رقم الهاتف مسجلاً (انظر §3.2 #1 و§6.2). |

---

### 3.2 مواصفات نقاط النهاية الـ 14 (`API Contracts`)

#### 1. `Login` — `POST /api/identity/auth/login` (`DEC-AUTH-01`, `DEC-DEV-02..03`)
- **Auth:** `[AllowAnonymous]` · **Rate Limit:** `identity-login-ip`
- **Headers المطلوبة:** `X-Hamoola-Client-Channel`, `X-Device-Id`, `X-Device-Name`, `X-Device-Platform`, `X-Device-Token` (اختياري للجهاز الجديد).
- **Request JSON:**
```json
{
  "phoneNumber": "+967771234567",
  "password": "******",
  "deviceId": "optional-uuid-fallback-if-not-in-header",
  "deviceName": "optional-fallback",
  "platform": "MobileAndroid"
}
```
- **Validation:** تطبيع الهاتف اليمني (`+967`)، مطابقة `X-Hamoola-Client-Channel ∈ {Mobile, CompanyWeb, OfficeWeb}` (رفض `AdminWeb` هنا)، `DeviceUuid` غير فارغ (<= 100 محرف).
- **Response JSON — نجاح من جهاز موثوق (`200 OK`):**
```json
{
  "succeeded": true,
  "message": "تم تسجيل الدخول بنجاح.",
  "data": {
    "requiresDeviceVerification": false,
    "accessToken": "<jwt>",
    "refreshToken": "<opaque>",
    "tokenType": "Bearer",
    "expiresIn": 900,
    "expiresAtUtc": "2026-11-28T20:15:00Z",
    "maxSessionExpiresAtUtc": "2027-02-26T20:00:00Z",
    "deviceId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "deviceSecretToken": "<new-rotated-secret>",
    "trustExpiresAtUtc": "2027-02-26T18:00:00Z",
    "isPrimaryDevice": false
  },
  "errors": null
}
```
- **Response JSON — جهاز جديد أو منتهي الثقة (`200 OK`):**
```json
{
  "succeeded": true,
  "message": "تم إرسال رمز التحقق لتوثيق هذا الجهاز.",
  "data": {
    "requiresDeviceVerification": true,
    "challengeId": "a1b2c3d4-...",
    "challengePurpose": "NewDeviceLogin",
    "expiresAtUtc": "2026-11-28T20:05:00Z",
    "resendAvailableAtUtc": "2026-11-28T20:01:00Z"
  },
  "errors": null
}
```
- **حالات الفشل:**
  - `400 VALIDATION_FAILED`: نقص `X-Device-Id` أو صيغة مدخلات غير صالحة أو غياب/عدم صلاحية `X-Hamoola-Client-Channel`.
  - `401 AUTH_INVALID_CREDENTIALS`: رقم الهاتف غير موجود أو كلمة المرور غير صحيحة (يُفحص أولاً قبل القناة).
  - `403 CHANNEL_NOT_ALLOWED`: رقم الهاتف وكلمة المرور صحيحان، ولكن القناة `X-Hamoola-Client-Channel` غير مسموحة لنوع الحساب؛ **لا تُنشأ جلسة ولا تصدر Tokens** (`403`, error code: `CHANNEL_NOT_ALLOWED`).
  - `429 RATE_LIMIT_EXCEEDED`: تجاوز حد المحاولات.
  - `503 OTP_DELIVERY_UNAVAILABLE`: فشل مزود SMS (`SMS-OTP-01` Fail-Closed).

#### 2. `Refresh` — `POST /api/identity/auth/refresh` (`DEC-AUTH-02`, `DEC-DEV-05 §3`, `DEC-DEV-06`)
- **Auth:** `[AllowAnonymous]` · **Headers:** `X-Hamoola-Client-Channel`, `X-Device-Id`
- **Request JSON:** `{ "refreshToken": "<opaque>" }`
- **Response JSON — نجاح (`200 OK`):**
  نفس بنية `TokenPairResponse` (مع `accessToken`, `refreshToken`, `expiresIn: 900`, `expiresAtUtc`, `maxSessionExpiresAtUtc`, `deviceId`, `trustExpiresAtUtc`, `isPrimaryDevice`).
- **حالات الفشل (`401 Unauthorized`) — التمييز الإلزامي:**
```json
{
  "succeeded": false,
  "message": "تم تسجيل خروجك لأن حسابك استُخدم على جهاز آخر.",
  "data": {
    "errorCode": "SESSION_TERMINATED_BY_NEW_LOGIN",
    "reason": "ReplacedByNewLogin",
    "replacementDeviceName": "iPhone 15 Pro",
    "replacedAtUtc": "2026-11-28T19:42:10Z"
  },
  "errors": ["SESSION_TERMINATED_BY_NEW_LOGIN"]
}
```
- رموز `401` المحتملة من `Refresh`: `SESSION_TERMINATED_BY_NEW_LOGIN`, `SESSION_REVOKED_BY_ADMIN`, `SESSION_EXPIRED`, `DEVICE_TRUST_EXPIRED`, `DEVICE_REVOKED`, `INVALID_REFRESH_TOKEN`.

#### 3. `Logout` — `POST /api/identity/auth/logout` (`DEC-DEV-05 §5`)
- **Auth:** `[Authorize]` + `[AllowDuringAccountSuspension]`
- **Request:** فارغ.
- **Response:** `204 No Content`. (ينهي الجلسة الحالية فقط ويحفظ ثقة الجهاز).
- **فشل:** `401` عند عدم صلاحية التوكن.

#### 4. `Device Challenge (Active Inquiry / Resend Context)` — `GET /api/identity/devices/challenges/{challengeId}`
- **Auth:** `[AllowAnonymous]` (يتحقق من مطابقة `X-Device-Id` مع `challenge.DeviceUuid` لمنع تسرب الحالة لغير نفس الجهاز).
- **Response (`200 OK`):** `{ challengeId, purpose, expiresAtUtc, resendAvailableAtUtc, remainingAttempts, isLocked }`.
- **فشل:** `404 CHALLENGE_NOT_FOUND` (عند عدم التطابق أو الانتهاء).

#### 5. `Verify Device` — `POST /api/identity/devices/challenges/verify` (`DEC-DEV-02`, `DEC-DEV-05`)
*(يتوافق مع مسار Flutter المحدَّث أو يُدعم المسار التوافقي `/api/identity/auth/device-challenge/verify`)*
- **Auth:** `[AllowAnonymous]` · **Rate Limit:** `registration-verify-ip` · **Headers:** `X-Hamoola-Client-Channel`, `X-Device-Id`
- **Request JSON:** `{ "challengeId": "uuid", "otp": "123456" }`
- **Response (`200 OK`):** `ApiResponse<TokenPairResponse>` يتضمن `deviceSecretToken` الجديد و`deviceRecordId` و`isPrimaryDevice` (تلقائياً `true` إذا كان أول جهاز موثق) و`trustExpiresAtUtc` (`+90d`).
- **حالات الفشل:** `400 INVALID_OTP` / `CHALLENGE_EXPIRED`, `423 CHALLENGE_LOCKED` (بعد 5 أخطاء), `429 RATE_LIMIT_EXCEEDED`.

#### 6. `Resend OTP (Device Challenge)` — `POST /api/identity/devices/challenges/resend` (`DEC-REG-03`, `SMS-OTP-01`)
- **Auth:** `[AllowAnonymous]` · **Rate Limit:** `registration-start-ip` · **Headers:** `X-Device-Id`
- **Request JSON:** `{ "challengeId": "uuid" }`
- **Response (`200 OK`):** `{ "challengeId": "uuid", "expiresAtUtc": "...", "resendAvailableAtUtc": "..." }`
- **حالات الفشل:** `429 OTP_RESEND_COOLDOWN` (قبل 60 ثانية) أو `OTP_RESEND_LIMIT_EXCEEDED` (3/15د)، `503 OTP_DELIVERY_UNAVAILABLE`.

#### 7. `Get Trusted Devices` — `GET /api/identity/devices` (`DEC-DEV-04`)
- **Auth:** `[Authorize]`
- **Response (`200 OK`):**
```json
{
  "succeeded": true,
  "message": "تم جلب الأجهزة الموثوقة بنجاح.",
  "data": {
    "items": [
      {
        "deviceRecordId": "uuid",
        "deviceUuid": "client-uuid",
        "deviceName": "Samsung Galaxy S24",
        "platform": "MobileAndroid",
        "clientChannel": "Mobile",
        "isPrimary": true,
        "isCurrentDevice": true,
        "trustStatus": "Active",
        "trustedAtUtc": "2026-11-01T10:00:00Z",
        "trustExpiresAtUtc": "2027-01-30T10:00:00Z",
        "lastActiveAtUtc": "2026-11-28T20:00:00Z",
        "sessionStatus": "Active",
        "activeSessionLastActivityAtUtc": "2026-11-28T20:00:00Z"
      }
    ]
  }
}
```

#### 8. `Set Primary Device` — `POST /api/identity/devices/{deviceRecordId:guid}/set-primary` (`DEC-DEV-05 §2`)
- **Auth:** `[Authorize]`
- **Validation:** الجهاز مملوك للمستخدم الحالي، `!is_revoked`، `trust_expires_at_utc > now`.
- **Response (`200 OK`):** `{ "deviceRecordId": "uuid", "isPrimary": true, "updatedAtUtc": "..." }`.
- **فشل:** `404 DEVICE_NOT_FOUND`, `409 DEVICE_TRUST_EXPIRED` (لا يُعيَّن جهاز منتهي الثقة رئيسياً قبل إعادة توثيقه).

#### 9. `Remove Trusted Device` — `DELETE /api/identity/devices/{deviceRecordId:guid}` (`DEC-DEV-05 §4`)
- **Auth:** `[Authorize]`
- **Validation & Guards:** يمنع إزالة آخر جهاز موثوق ويمنع إزالة الجهاز الرئيسي قبل نقل الصفة.
- **Response (`200 OK`):** `{ "deviceRecordId": "uuid", "revokedSession": true, "revokedAtUtc": "..." }`.
- **فشل:** `404 DEVICE_NOT_FOUND`, `409 LAST_TRUSTED_DEVICE_CANNOT_BE_REMOVED`, `409 PRIMARY_DEVICE_CANNOT_BE_REMOVED_BEFORE_TRANSFER`.

#### 10. `Revoke Specific Device Session` — `POST /api/identity/devices/{deviceRecordId:guid}/revoke-session` (`DEC-DEV-04`, `DEC-DEV-05 §5`)
- **Auth:** `[Authorize]`
- **Behavior:** ينهي الجلسة النشطة لذلك الجهاز (`SESSION_REVOKED_BY_USER`) ويبطل Refresh Tokens مع **الاحتفاظ بثقة الجهاز**.
- **Response (`200 OK`):** `{ "deviceRecordId": "uuid", "revokedSessionsCount": 1 }`. (يعيد `revokedSessionsCount: 0` بأمان لو لم تكن هناك جلسة نشطة).
- **فشل:** `404 DEVICE_NOT_FOUND`.

#### 11. `Revoke All Sessions` — `POST /api/identity/sessions/revoke-all` (`DEC-DEV-07`)
- **Auth:** `[Authorize]`
- **Behavior:** يلغي جميع جلسات المستخدم بما فيها الحالية ويبطل كل Refresh Tokens مع الاحتفاظ بجميع الأجهزة الموثوقة والجهاز الرئيسي.
- **Response (`200 OK`):** `{ "revokedCount": 1, "trustedDevicesPreserved": true }`.

#### 12. `Change Password` (`DEC-PASS-01`)
- **الخطوة 1 — `POST /api/identity/password/change/start` (`[Authorize]`):**
  - **Request:** `{ "currentPassword": "******" }`
  - **Behavior:** يتحقق من كلمة المرور الحالية، يرسل OTP لهاتف الحساب (`Purpose = ChangePasswordVerification`).
  - **Response (`200 OK`):** `{ "challengeId": "uuid", "expiresAtUtc": "...", "resendAvailableAtUtc": "..." }`.
  - **فشل:** `400 CURRENT_PASSWORD_INCORRECT`, `429 OTP_RESEND_LIMIT_EXCEEDED`, `503 OTP_DELIVERY_UNAVAILABLE`.
- **الخطوة 2 — `POST /api/identity/password/change` (`[Authorize]`):**
  - **Request:** `{ "challengeId": "uuid", "otp": "123456", "newPassword": "******", "confirmNewPassword": "******" }`
  - **Behavior:** يتحقق من OTP + كلمة المرور الجديدة -> يحدّث كلمة المرور و`SecurityStamp` -> يلغي كل الجلسات الأخرى -> يبقي الجلسة الحالية ويدوّر `RefreshToken` ويصدر `AccessToken` جديداً.
  - **Response (`200 OK`):** `ApiResponse<TokenPairResponse>` (الجلسة الحالية مستمرة دون إعادة تسجيل دخول).
  - **فشل:** `400 INVALID_OTP` / `PASSWORD_REJECTED` / `PASSWORDS_DO_NOT_MATCH`.

#### 13. `Account Recovery` (`DEC-REC-01`, `DEC-REC-02`, `ACC-REC-01`)
- **أ. فقدان الهاتف مع بقاء الرقم (`DEC-REC-01`):**
  1. `POST /api/identity/account-recovery/keep-phone/start` (`[AllowAnonymous]`, `identity-login-ip`, Header `X-Hamoola-Client-Channel`, `X-Device-Id`, `X-Device-Name`, `X-Device-Platform`):
     - Request: `{ "phoneNumber": "+967...", "password": "******" }`
     - Behavior: فحص القناة وكلمة المرور -> إرسال OTP للرقم المسجل.
     - Response (`200 OK`): `{ "challengeId": "uuid", "expiresAtUtc": "...", "resendAvailableAtUtc": "..." }` (مع حماية Anti-Enumeration إذا لزم، أو `401` عند خطأ كلمة المرور).
  2. `POST /api/identity/account-recovery/keep-phone/complete` (`[AllowAnonymous]`, `registration-verify-ip`):
     - Request: `{ "challengeId": "uuid", "otp": "123456" }`
     - Behavior: إلغاء ثقة جميع الأجهزة السابقة وجلساتها ورموزها -> توثيق الجهاز الجديد وتعيينه `IsPrimary = true` تلقائياً -> إصدار جلسة جديدة.
     - Response (`200 OK`): `ApiResponse<TokenPairResponse>` مع `isPrimaryDevice: true` و`deviceSecretToken`.
- **ب. فقدان الهاتف ورقم الهاتف معاً (`DEC-REC-02`, `ACC-REC-01`) — متابعة بـ `trackingToken` بدون إشعارات:**
  1. `POST /api/identity/account-recovery/lost-phone-and-number/requests` (`[AllowAnonymous]`, `multipart/form-data`, `registration-start-ip`):
     - Fields: `oldPhoneNumber`, `newPhoneNumber`, `lossReason`, `declarationAccepted` + Documents (`IdentityFront`, `IdentityBack`, `IdentitySelfie`, `SupportingEvidence...`).
     - Validation: فحص صيغة الرقمين، فرادة `newPhoneNumber` (`409 NEW_PHONE_ALREADY_REGISTERED`)، عدم السماح بتطابق الرقمين، فحص `Magic Bytes` وأحجام الملفات (`DEC-DOC-01`) — **دون إرسال OTP ودون تغيير رقم الهاتف في هذه المرحلة**.
     - Response (`201 Created`): `{ "recoveryRequestId": "uuid", "referenceCode": "REC-...", "trackingToken": "<secret>", "status": "SubmittedForReview" }`.
  2. `GET /api/identity/account-recovery/lost-phone-and-number/requests/{id:guid}/status` (`[AllowAnonymous]` مع `X-Recovery-Tracking-Token`):
     - يعيد حالة الطلب (`status`, `referenceCode`, `publicNotes`, `clarificationRequiredItems`, `canVerifyNewPhoneAndActivate`) لمتابعتها من شاشة المتابعة في Flutter.
  3. `POST /api/identity/account-recovery/lost-phone-and-number/requests/{id:guid}/new-phone-otp/send` (`[AllowAnonymous]` مع `X-Recovery-Tracking-Token`, بعد حالة `ApprovedPendingNewPhoneOtp`):
     - يتحقق من `Four-Eyes` Approval القائم وفرادة `newPhoneNumber`، ويرسل OTP عبر SMS إلى `newPhoneNumber` وفق قاعدة `Fail-Closed` (`503 OTP_DELIVERY_UNAVAILABLE` عند فشل المزود).
  4. `POST /api/identity/account-recovery/lost-phone-and-number/requests/{id:guid}/activate` (`[AllowAnonymous]`, `X-Recovery-Tracking-Token`, `X-Device-Id`, `X-Device-Name`, `X-Device-Platform`, `X-Hamoola-Client-Channel`):
     - يتحقق من `trackingToken` + `otp` للرقم الجديد + فرادة `newPhoneNumber` -> ينفذ **تغيير رقم الهاتف فعلياً في `AspNetUsers`**، يوثّق الجهاز الجديد ويعيّنه **`IsPrimary = true` تلقائياً**، يُصدر الجلسة الأولى، و**يلغي ثقة جميع الأجهزة السابقة وجلساتها ورموزها**، ويغلق الطلب كـ `Completed`.

#### 14. `Administrative Recovery Review` (`ACC-REC-01` في `Administration`)
- **جميع المسارات في `Administration` (`AdminWeb`):**
  1. `GET /api/administration/account-recovery/requests` — `[Authorize(Roles = "SuperAdmin,Support")]`: استعراض الطابور مع التصفية بالحالة.
  2. `GET /api/administration/account-recovery/requests/{id:guid}` — `[Authorize(Roles = "SuperAdmin,Support")]`: تفاصيل الطلب + معاينة المستندات عبر مسار محمي `GET /api/administration/account-recovery/requests/{id:guid}/documents/{docId:guid}/content` (`DEC-DOC-01`).
  3. `POST /api/administration/account-recovery/requests/{id:guid}/claim` — `[Authorize(Roles = "Support")]`: حجز الطلب للمراجعة.
  4. `POST /api/administration/account-recovery/requests/{id:guid}/support-review` — `[Authorize(Roles = "Support")]`: تثبيت نتيجة المراجعة (`RecommendApprove` | `RecommendReject` | `RequestClarification`) والملاحظات. **لا يغيّر رقم الهاتف.**
  5. `POST /api/administration/account-recovery/requests/{id:guid}/decision` — `[Authorize(Roles = "SuperAdmin")]`: الاعتماد النهائي (`Approve` | `Reject`).
     - **حماية `Four-Eyes / SoD`:** إذا كان `currentAdminUserId == review.SupportReviewerUserId` -> يرفض بـ `409 SOD_VIOLATION_SELF_APPROVAL`.
     - عند `Approve`: تسجيل الموافقة الإدارية في `administration.admin_audit_logs` وتغيير حالة الطلب إلى `ApprovedPendingNewPhoneOtp` لتمكين صاحب الطلب من التحقق بالـ OTP على الرقم الجديد؛ **لا يتم تغيير `PhoneNumber` الفعلي قبل نجاح OTP الرقم الجديد**.

---

## 4. المرحلة الرابعة: تصميم Flutter (`Mobile/hamoola-mobile`)

### 4.1 مقارنة المكونات الموجودة مقابل المطلوب تعديله أو إنشاؤه

| المكون / الشاشة | الحالة الحالية في `Mobile/hamoola-mobile` | التصنيف | المطلوب تقنياً عند بدء التنفيذ |
|---|---|---|---|
| **`ApiClient` (`core/network/api_client.dart`)** | يرسل `X-Device-Id`, `X-Device-Name`, `X-Device-Platform`, `X-Device-Token` ويعالج `401` Refresh + `SessionEvictionException`. | **تعديل** | إضافة ترويسة `X-Hamoola-Client-Channel: Mobile` لكل الطلبات (بما فيها `login` و`refresh`)، ودعم أكواد `DEVICE_TRUST_EXPIRED` و`DEVICE_REVOKED` و`CHANNEL_NOT_ALLOWED`، وتمرير `X-Device-Id` في طلب `_attemptTokenRefresh`. |
| **`SecureTokenStorage` (`core/storage/secure_token_storage.dart`)** | يحتفظ بـ `DeviceUuid` و`DeviceSecretToken` عبر `clearAll()`، **لكنه يخزن `_keyBiometricPassword`**. | **تعديل** | (1) حذف `_keyBiometricPassword` و`saveBiometricCredentials` امتثالاً لـ `MOB-AUTH-01`؛ (2) إضافة حفظ/قراءة `PendingSessionEvictionPayload` محلياً لضمان بقاء رسالة الطرد عند انقطاع الاتصال؛ (3) التأكد من عدم مسح `DeviceUuid`/`DeviceSecretToken` عند Logout العادي، ومسح `DeviceSecretToken` فقط عند `DEVICE_REVOKED` أو استعادة الحساب. |
| **`AuthRepository` (`features/auth/data/repositories/auth_repository.dart`)** | ينفذ `login`, `verifyDeviceChallenge`, `resendDeviceChallenge`, `setPrimaryDevice`, `logout`, `restoreSession`. | **تعديل** | إزالة `loginWithBiometrics` المرسل لكلمة المرور (`MOB-AUTH-01`)، تحديث حفظ `deviceSecretToken` عند التدوير في Login/Verify/Recovery، إضافة حفظ سبب الطرد محلياً قبل مسح الجلسة، وإضافة دوال `ChangePassword` و`AccountRecovery` و`TrustedDevices`. |
| **`DeviceVerificationOtpScreen`** | موجودة، **لكنها تطبق `DEC-D1` الملغى** وتعرض حواراً يسأل المستخدم تعيين الجهاز رئيسياً. | **تعديل** | إزالة `_showSetPrimaryDialog` نهائياً (`DEC-DEV-05 §1`)، وعرض إشعار خفيف بأن الجهاز وُثّق (وإن كان الأول صار رئيسياً تلقائياً)، ودعم حالة انتهاء الثقة (`TrustExpiredRelogin`) وحالة استعادة الحساب بالرقم. |
| **`SessionEvictionDialog` & `SessionEvictionNotifier`** | موجودان؛ النص الحالي «تم تسجيل الدخول إلى حسابك من جهاز آخر، وتم إنهاء جلستك على هذا الجهاز...». | **تعديل** | ضبط العنوان/النص الأساسي ليطابق النص المعتمد حرفياً: **«تم تسجيل خروجك لأن حسابك استُخدم على جهاز آخر»** مع عرض `replacementDeviceName` و`replacedAtUtc` وزر «تسجيل الدخول»، وعدم مسح التنبيه المحلي إلا بعد ضغط المستخدم على الزر أو تسجيل الدخول مجدداً. |
| **`ForgotPasswordScreen`** | موجودة وتغطي 3 خطوات. | **إبقاء** (مع ربط) | إضافة رابط واضح منها ومن شاشة الدخول إلى «فقدان الهاتف والوصول للرقم» وإلى «فقدان الهاتف ورقم الهاتف معاً». |
| **شاشة الأجهزة الموثوقة والجلسات (`TrustedDevicesScreen`)** | غير موجودة. | **إنشاء جديد** | شاشة جديدة تعرض: الجهاز الرئيسي (`شارة رئيسي`)، الأجهزة الموثوقة الأخرى، حالة الثقة وتاريخ انتهائها (90 يوماً)، حالة الجلسة (`نشطة الآن` / `غير نشطة`)، وإجراءات: تعيين كرئيسي، تسجيل الخروج عن بُعد، إزالة جهاز (مع تعطيل/توضيح منع إزالة الرئيسي أو الأخير)، وزر «تسجيل الخروج من جميع الأجهزة». |
| **شاشة تغيير كلمة المرور (`ChangePasswordScreen`)** | غير موجودة. | **إنشاء جديد** | إدخال كلمة المرور الحالية -> شاشة/خطوة OTP -> كلمة المرور الجديدة -> حفظ الرموز الجديدة للجلسة الحالية وبقاء المستخدم مسجل الدخول دون طرد. |
| **شاشة استعادة الحساب عند فقدان الهاتف (`KeepPhoneRecoveryScreen`)** | غير موجودة. | **إنشاء جديد** | إدخال الهاتف + كلمة المرور (مع رابط «نسيت كلمة المرور؟» لـ `ForgotPasswordScreen`) -> OTP -> توثيق الجهاز الجديد وتعيينه رئيسياً والدخول مباشرة. |
| **شاشة الاستعادة الإدارية (`LostPhoneAndNumberRecoveryScreen` & `RecoveryStatusScreen`)** | غير موجودة. | **إنشاء جديد** | نموذج تقديم الطلب (الرقم القديم، الرقم الجديد، سبب الفقدان، الإقرار، رفع المستندات) -> عرض `ReferenceCode` وحفظ `trackingToken` محلياً لمتابعة الحالة -> بعد موافقة الإدارة التحقق بـ `OTP` للرقم الجديد وتفعيل الجهاز الجديد وتعيينه رئيسياً تلقائياً (دون اعتماد على إشعارات). |
| **`NotificationsScreen` & `AppNotification` & Push Handler** | مؤجلة خارج النطاق الحالي. | **مستبعد / مؤجل** | لا يُربط FCM أو مركز الإشعارات في هذا المسار؛ تقتصر تجربة طرد الجلسة على `SessionEvictionDialog` والتخزين المحلي لسبب الإلغاء. |

### 4.2 تدفق معالجة انقطاع الاتصال عند الطرد (`Offline Eviction Resilience Flow`)
1. عند إغلاق الجهاز `A` وفتح التطبيق لاحقاً:
   - يفحص `AppStartupCoordinator` أولاً هل يوجد `PendingSessionEviction` محفوظ محلياً في `SecureTokenStorage`؛ إذا وجد (حتى بدون إنترنت!) -> يعرض `SessionEvictionDialog` فوراً بالرسالة المعتمدة.
   - إذا لم يوجد تنبيه محلي محفوظ، ولديه رموز جلسة -> يطلب `GET /api/me` (أو `restoreSession`).
   - إذا انتهت صلاحية Access Token (15د) أو فشل فحص الجلسة بـ `401`، يحاول `ApiClient` استدعاء `POST /api/identity/auth/refresh`.
   - يعيد Backend `401` مع `SESSION_TERMINATED_BY_NEW_LOGIN` + `replacementDeviceName` + `replacedAtUtc`.
   - يحفظ Flutter فوراً `PendingSessionEviction` في `SecureTokenStorage` **ثم** يمسح `accessToken`/`refreshToken` **مع الإبقاء على `DeviceUuid` و`DeviceSecretToken`**، ويطلق `SessionEvictionNotifier`.
   - إذا انقطع الإنترنت في اللحظة التالية قبل أن يقرأ المستخدم الرسالة، تبقى محفوظة محلياً وتظهر عند كل فتح حتى يضغط «تسجيل الدخول».

### 4.3 البصمة والقفل المحلي (`MOB-AUTH-01`)
- يقتصر زر البصمة في الدخول السريع على **فتح قفل التطبيق محلياً (`App Lock`)** طالما هناك جلسة صالحة أو `RefreshToken` صالح لم يُبطل.
- إذا كانت الجلسة منتهية أو ملغاة أو انتهت ثقة الجهاز، يوجّه التطبيق المستخدم لإدخال كلمة المرور (وOTP عند انتهاء الثقة) دون أي كلمة مرور محفوظة.

---

## 5. المرحلة الخامسة: مصفوفة الاختبارات ومعايير القبول

| # | السيناريو الاختباري | اختبارات Unit (Backend) | اختبارات Integration & HTTP (Backend) | اختبارات PostgreSQL الحقيقية & Concurrency | اختبارات Flutter (Unit/Widget/Repo) | معيار القبول الملزم |
|---|---|---|---|---|---|---|
| **1** | **الجهاز الجديد** | توليد تحدي OTP، عدم منح جلسة قبل OTP، تعيين أول جهاز `IsPrimary=true`. | `Login` -> `RequiresDeviceVerification` -> `Verify` -> `200 TokenPair` + `DeviceSecretToken`. | التحقق من صف `trusted_devices` + `user_sessions` + حذف/استهلاك التحدي. | `LoginScreen` ينتقل لـ `DeviceVerificationOtpScreen`؛ عدم ظهور حوار `DEC-D1`. | توثيق الجهاز 90 يوماً وجعل الأول رئيسياً تلقائياً بلا سؤال. |
| **2** | **الجهاز الموثوق** | التحقق من `HMAC-SHA256` لـ `DeviceSecretToken` ونافذة Grace عند التدوير. | `Login` من جهاز موثوق سارٍ ينجح بـ `200` بلا OTP ويدوّر السر. | التأكد من عدم إنشاء تحدي OTP جديد وتحديث `last_active_at_utc`. | `AuthRepository.login` يرسل `X-Device-Id` و`X-Device-Token` ويحفظ السر المدوّر. | دخول مباشر دون OTP مع تدوير آمن للسر. |
| **3** | **انتهاء الثقة (90 يوماً)** | فحص `TrustExpiresAtUtc <= now` في `RefreshAsync` و`IsSessionActiveAsync`. | `Refresh` يرجع `401 DEVICE_TRUST_EXPIRED`؛ `Login` يطلب OTP ويجدد الثقة +90د. | التحقق من بقاء `trust_expires_at_utc` غير منزلق أثناء Refresh قبل الـ 90 يوماً. | `ApiClient` يلتقط `DEVICE_TRUST_EXPIRED` ويوجه للدخول بـ OTP دون حذف `DeviceUuid`. | رفض التجديد بعد 90 يوماً وإلزام OTP للتجديد. |
| **4** | **إزالة الثقة عن جهاز** | قواعد إزالة جهاز غير رئيسي وحذف جلسته. | `DELETE /devices/{id}` يلغي الثقة والجلسة؛ الدخول اللاحق يطلب OTP. | `is_revoked = TRUE` وحذف/إبطال `user_sessions` و`refresh_tokens` ذرياً. | إزالة جهاز من `TrustedDevicesScreen` وتحديث القائمة؛ حذف السر عند طرد نفس الجهاز. | إبطال فوري للثقة والجلسة والرموز. |
| **5** | **انتقال الجلسة بين جهازين** | إبطال جلسة `A` عند دخول `B` وحفظ `ReplacedByDeviceName` و`ReplacedAtUtc`. | دخول `B` -> طلب `A` لـ `/refresh` يعيد `401 SESSION_TERMINATED_BY_NEW_LOGIN`. | بقاء `A` في `trusted_devices` ساري الثقة وعودته دون OTP لاحقاً. | ظهور `SessionEvictionDialog` في `A` بالنص المعتمد واسم `B` ووقته. | طرد فوري لـ `A` وبقاء ثقته سليمة. |
| **6** | **منع الجلسات المتزامنة داخل Application Scope** | التحقق من منطق استبدال الجلسات في `AuthService`. | محاولتا Login متوازيتان في Scope واحد لا تتركان إلا جلسة نشطة واحدة؛ Scope مستقل لا يلغي الآخر. | قيد `ux_user_sessions_user_application_scope_single_active_external` على `(user_id, application_scope)`. | معالجة الطلبات المتنافسة دون تعطل واجهة التطبيق. | استحالة وجود جلستين نشطتين للمستخدم في Scope واحد على PostgreSQL. |
| **7** | **تغيير الجهاز الرئيسي** | نقل `IsPrimary` دون المساس بالجلسات أو الثقة. | `POST /devices/{id}/set-primary` ينجح؛ لا يُقبل جهاز منتهي الثقة. | قيد `ux_trusted_devices_user_single_primary` يضمن رئيسياً واحداً فقط. | تحديث الشارة في `TrustedDevicesScreen` وبقاء الجلسة نشطة. | انتقال الصفة بذرية تامة وبقاء جميع الجلسات. |
| **8** | **حماية آخر جهاز والجهاز الرئيسي** | اختبارات `TrustedDevicePolicy` لـ `Count == 1` و`IsPrimary == true`. | `DELETE` يرجع `409 LAST_TRUSTED_DEVICE_CANNOT_BE_REMOVED` أو `PRIMARY_DEVICE_...`. | فشل محاولة حذف/إلغاء رئيسي دون نقل؛ اتساق القيد بعد النقل ثم الحذف. | تعطيل زر الحذف مع تلميح واضح وعرض رسالة الخطأ عند الفشل. | منع قفل الحساب بلا جهاز موثوق. |
| **9** | **تسجيل الخروج (عادي / عن بُعد / من الكل)** | التحقق من بقاء `TrustedDevice` و`IsPrimary` في الحالات الثلاث. | `Logout` (204), `RevokeSpecific` (200), `RevokeAll` (200)؛ عدم طلب OTP عند العودة. | بقاء `trusted_devices` نشطة؛ إبطال `user_sessions` و`refresh_tokens`. | `logout()` يبقي `DeviceUuid` و`DeviceSecretToken` في `SecureTokenStorage`. | فصل كامل بين إنهاء الجلسة وإزالة الثقة. |
| **10** | **تغيير كلمة المرور** | تحقق كلمة المرور الحالية + OTP + تحديث `SecurityStamp` + تدوير جلسة حالية. | `ChangePassword` يُبقي الجلسة الحالية ويعيد `TokenPairResponse` جديداً ويلغي الأخرى. | الجلسات الأخرى تتحول إلى `is_active=FALSE`؛ الجلسة الحالية تبقى `TRUE`. | حفظ الرموز الجديدة بعد التغيير واستمرار تصفح التطبيق بلا خروج. | استمرار الجلسة الحالية وإبطال الأخرى فقط. |
| **11** | **استعادة الحساب (النوعان)** | التحقق من قواعد `DEC-REC-01` و`ACC-REC-01` وفحص الفرادة. | Keep-Phone يلغي القديمة ويعيّن الجديد رئيسياً؛ Lost-Both يتطلب `Support` ثم `SuperAdmin` ثم `trackingToken` + `OTP` الرقم الجديد. | قيد `chk_account_recovery_four_eyes_sod` يمنع اعتماد المراجع لطلبه؛ عدم تغير الهاتف قبل OTP؛ تدقيق `admin_audit_logs`. | تدفقات الشاشتين + متابعة الطلب بـ `trackingToken` + OTP الرقم الجديد + التفعيل. | عدم تغيير الرقم قبل موافقة الإدارة ونجاح OTP الجديد، وتصفير الأجهزة القديمة عند الإتمام. |
| **12** | **فشل مزود SMS (`Fail-Closed`) وحجز OTP** | اختبار عدم استهلاك الحد عند الفشل واستهلاك الإثبات الذري. | رجوع `503 OTP_DELIVERY_UNAVAILABLE` عند فشل المزود في Recovery/Login/Registration؛ عدم كسر التشغيل العام للـ Login عند غياب SMS. | منع تجاوز حد الإرسال عبر الحجز ثلاثي الحالات، واستهلاك إثبات التحقق ذرياً في `verification_proofs`. | عرض رسالة واضحة عند `503` مع إتاحة إعادة المحاولة دون احتساب مهلة كاذبة. | تطبيق `Fail-Closed` دون إسقاط باقي النظام. |
| **13** | **رفض قناة الدخول غير المسموحة** | `ChannelAccountTypePolicy` بعد توحيد `OfficeWeb` (`TransportCompany` -> `OfficeWeb`). | فحص كلمة المرور أولاً (`401` للخطأ) ثم `403 CHANNEL_NOT_ALLOWED` عند صحة البيانات وعدم توافق القناة دون جلسة/Tokens. | عدم إنشاء أي جلسة أو `RefreshToken` عند `403 CHANNEL_NOT_ALLOWED`. | `ApiClient` يرسل `X-Hamoola-Client-Channel: Mobile` ويعرض رسالة الرفض. | تطبيق قرار `401` ثم `403 CHANNEL_NOT_ALLOWED` وتوحيد `OfficeWeb`. |
| **14** | **تعدد نسخ Backend والتزامن** | محاكاة سباق Refresh وOTP وتدوير السر. | استدعاءان متزامنان لـ `Refresh` أو `VerifyOtp` من مثيلين متوازيين. | اختبارات تزامن فعلية بـ `Task.WhenAll` على PostgreSQL (`pg_advisory_xact_lock` + Unique Indexes). | عدم تعرض المستخدم لتسجيل خروج خاطئ عند إعادة المحاولة الشبكية. | نجاح طلب واحد فقط واستقرار الحالة في PostgreSQL. |
| **15** | **انقطاع الاتصال أثناء الإلغاء** | حفظ بيانات الاستبدال في `user_sessions` عند الإلغاء. | استدعاء `Refresh` بعد إعادة الاتصال يعيد `SESSION_TERMINATED_BY_NEW_LOGIN`. | بقاء سجل الجلسة الملغاة متاحاً حتى انتهاء الاحتفاظ (90 يوماً). | حفظ `PendingSessionEviction` محلياً وبقاؤه ظاهراً عند إعادة فتح التطبيق بدون إنترنت. | عدم ضياع رسالة الطرد أبداً حتى عند انقطاع الاتصال. |

---

## 6. المراجعة النهائية: مصفوفة التوافق الشامل والنقاط المفتوحة للاعتماد

### 6.1 مصفوفة التوافق الشامل بين الطبقات (`Cross-Layer Traceability Matrix`)

| القاعدة / القرار المعتمد | قاعدة البيانات (PostgreSQL) | Backend Architecture | عقود API | Flutter | خطة الاختبارات |
|---|---|---|---|---|---|
| تعدد الأجهزة الموثوقة + جلسة واحدة لكل Application Scope (`DEC-DEV-01`) | `trusted_devices` + `ux_user_sessions_user_application_scope_single_active_external` | `AuthService` + `pg_advisory_xact_lock` | `Login`, `VerifyDevice`, `GetDevices` | `AuthRepository` + `TrustedDevicesScreen` | بنود #1، #5، #6، #14 |
| دخول من جهاز موثوق بلا OTP + طرد فوري (`DEC-DEV-03`) | `user_sessions.replaced_by_device_name`, `replaced_at_utc` | `AuthService.LoginCoreAsync` + تدوير السر | `Login` (200 بلا OTP) + `Refresh` (401 تفصيلي) | `ApiClient` + `SessionEvictionDialog` | بنود #2، #5، #15 |
| ثقة 90 يوماً ومنع Refresh عند الانتهاء (`DEC-AUTH-02`, `DEC-DEV-05 §3`) | `trusted_devices.trust_expires_at_utc`, `user_sessions.max_session_expires_at_utc` | `AuthService.RefreshAsync` + `OnTokenValidated` | `Refresh` (`DEVICE_TRUST_EXPIRED`) + `Login` (`TrustExpiredRelogin`) | معالجة `DEVICE_TRUST_EXPIRED` والانتقال للـ OTP | بند #3 |
| أول جهاز رئيسي تلقائياً + نقل الصفة + حماية الحذف (`DEC-DEV-05`) | `ux_trusted_devices_user_single_primary` + Soft Revoke | `DeviceManagementService` + `TrustedDevicePolicy` | `VerifyDevice`, `SetPrimary`, `DELETE /devices/{id}` | حذف حوار `DEC-D1` + `TrustedDevicesScreen` | بنود #1، #7، #8 |
| تسجيل الخروج: عادي، عن بُعد، من الكل (`DEC-DEV-05 §5`, `DEC-DEV-07`) | بقاء `trusted_devices` + إبطال `user_sessions` و`refresh_tokens` | `AuthService` + `DeviceManagementService` | `Logout`, `RevokeSpecific`, `RevokeAll` | `SecureTokenStorage` يبقي `DeviceUuid` و`DeviceSecretToken` | بند #9 |
| تغيير كلمة المرور مع بقاء الجلسة الحالية (`DEC-PASS-01`) | `device_verification_challenges` + إبطال الجلسات الأخرى فقط | `PasswordManagementService` + تحديث `SecurityStamp` + تدوير Token | `password/change/start` + `password/change` (`TokenPairResponse`) | `ChangePasswordScreen` + حفظ الرموز الجديدة | بند #10 |
| استعادة الحساب (النوعان `DEC-REC-01`, `ACC-REC-01`) | `account_recovery_requests` + `documents` + `reviews` (`Four-Eyes CHECK`) | `AccountRecoveryService` + `AccountRecoveryReviewService` | مسارات `keep-phone/*`, `lost-phone-and-number/*` (`trackingToken` + `OTP` بعد الموافقة), `administration/*` | `KeepPhoneRecoveryScreen` + `LostPhoneAndNumberRecoveryScreen` + المتابعة | بند #11 |
| الإشعارات الأمنية (`DEC-DEV-06`) — مؤجلة | مستبعد ومؤجل (`communication.*` غير مفعلة) | مستبعد ومؤجل | مستبعد ومؤجل (الاعتماد على استبدال الجلسة في `Refresh`/`Me`) | `SessionEvictionDialog` + حفظ محلي ضد Offline | بند #15 |
| ترتيب فحص الدخول (`DEC-AUTH-01`) | `user_management.user_profiles.account_type` | `IUserAccountChannelReader` + `ChannelAccountTypePolicy` | كلمة المرور ثم حالة الحساب ثم `X-Hamoola-Client-Channel` (`403 CHANNEL_NOT_ALLOWED`) | `ApiClient` يرسل الترويسة في كل طلب | بند #13 |
| استثناء `AdminWeb` (`DEC-DEV-01`) | `is_administrative_session = TRUE`, `trusted_device_id IS NULL` | `AuthService.AdminLoginAsync` مستقل | `/api/identity/auth/admin/login` مستقل | غير متاح في Flutter (`AdminWeb` مستقل) | التحقق من عزل `AdminWeb` في #6 و#13 |

### 6.2 القرارات المحسومة والنقاط المفتوحة المتبقية قبل المراحل اللاحقة

#### القرارات المعتمدة
<a id="phone-change"></a>

1. **ترتيب تسجيل الدخول (`PROP-005`):** التحقق من كلمة المرور، ثم حالة الحساب، ثم `Client Channel`. يعاد `401` لبيانات دخول خاطئة؛ تُرفض حالة الحساب قبل فحص القناة؛ ويعاد `403 CHANNEL_NOT_ALLOWED` عند عدم توافق القناة دون جلسة أو Tokens.
2. **الجلسات (`PROP-003`):** جلسة نشطة واحدة للمستخدم داخل كل Application Scope؛ لا تلغي جلسة في Scope مستقل جلسة Scope آخر. تفاصيل القيم التقنية للـ Scope تطابق عقد التطبيق عند التنفيذ.
3. **تغيير رقم الهاتف (`DEC-REC-03`, `PROP-006`):** لا يتغير الرقم ولا تُلغى الجلسات قبل نجاح OTP وإتمام التغيير. بعد إثبات الرقم الجديد واكتمال التغيير، تُلغى كل الجلسات ورموز التحديث السابقة.
4. **تخزين OTP وحدوده (`SMS-OTP-01`, `PROP-007`):** التخزين دائم ومشترك بين نسخ Backend، وفرض حدود الإرسال ذريّ عبرها. التفاصيل الحالية تتضمن 3 مرات خلال 15 دقيقة، و60 ثانية cooldown، وصلاحية OTP خمس دقائق، وحد خمس محاولات؛ لا تُزاد أو تُغير دون قرار.
5. **تغيير كلمة المرور:** مسار الخطوتين (التحقق من الحالية -> إرسال OTP -> التحقق من OTP -> تغيير الكلمة -> إبقاء الجلسة الحالية وإلغاء الأخرى + إصدار `TokenPair` جديد).
6. **استعادة الحساب عند فقدان الهاتف والرقم:** التدفق ذو الـ 8 خطوات (الطلب + المستندات -> `Support` -> `Four-Eyes SoD` -> الموافقة لتغيير الرقم -> متابعة بـ `trackingToken` -> تحقق `OTP` الرقم الجديد -> توثيق الجديد وتعيينه رئيسياً تلقائياً -> إلغاء الأجهزة السابقة وجلساتها ورموزها).
7. **تدوير `DeviceSecretToken`:** تدوير عند كل دخول ناجح من جهاز موثوق، حفظ `HMAC-SHA256` Hash فقط، وقبول السر السابق لمدة خمس دقائق بعد التدوير.
8. **حدود الإشعارات:** الإشعارات الأمنية في Identity وFCM/Push خارج هذا التصميم. الإشعارات العادية In-App يملكها مركز Communication؛ OTP يظل في Identity. لا يعمم Outbox خارج النطاقين المحددين في AD-040.

#### المسائل المفتوحة
1. **تفاصيل مخطط/hydration لتخزين OTP:** قرار مركزية التخزين الدائم والإنفاذ الذري متعدد النسخ محسوم. تبقى مطابقة الترحيل والحقول على مخططات قاعدة البيانات الفعلية مع التنفيذ قبل إدخالها.
2. **نافذة استعادة الحساب الإدارية (`ApprovedPendingNewPhoneOtp`):** لا يتغير الرقم الفعلي قبل نجاح OTP الرقم الجديد. توقيت إلغاء الجلسات بين موافقة الإدارة وإتمام OTP يظل غير محسوم، ولا تحسمه قاعدة DEC-REC-03 الخاصة بتغيير الرقم العادي.
