# خطة التنفيذ المرحلية: نظام الأجهزة الموثوقة والجلسات واستعادة الحساب — Hamoola

**نوع الوثيقة:** Phased Implementation & Verification Plan  
**الحالة:** مسودة محدّثة وفق القرارات النهائية المعتمدة (بانتظار مراجعة الخطة واعتمادها قبل إصدار أي أمر تنفيذي)  
**المرجع التصميمي:** [trusted-devices-and-sessions-design.md](./trusted-devices-and-sessions-design.md) *(يتطلب مواءمة لاحقة مع استبعاد الإشعارات وترتيب فحص القناة)*  
**المرجع البياناتي:** [identity-profile-and-document-decisions.md](identity-profile-and-document-decisions.md)  
**المرجع التنفيذي:** [00-INDEX-AND-EXECUTION-ORDER.md](INDEX.md) (`E-00` ← `E-01`)

---

## أولاً: القرارات الخمسة المعتمدة والملزمة

تُعد القرارات الخمسة التالية **قرارات نهائية معتمدة** وملزمة عبر جميع مراحل هذه الخطة:

1. **رفض قناة الدخول (`Login Channel Enforcement`):**
   - التحقق من رقم الهاتف وكلمة المرور **أولاً**.
   - بيانات الدخول غير الصحيحة: إرجاع **`401`**.
   - بيانات الدخول الصحيحة مع قناة غير مسموحة: إرجاع **`403 CHANNEL_NOT_ALLOWED`**.
   - عدم إنشاء جلسة أو إصدار أي `Tokens` عند رفض القناة.

2. **تغيير كلمة المرور (`Change Password — DEC-PASS-01`):**
   - اعتماد مسار من **خطوتين**:
     1. التحقق من كلمة المرور الحالية أولاً.
     2. إرسال `OTP` بعد نجاح التحقق من كلمة المرور الحالية.
     3. التحقق من `OTP`.
     4. السماح بتعيين كلمة المرور الجديدة.
     5. الاحتفاظ بالجلسة الحالية وإلغاء الجلسات الأخرى.
     6. إصدار `Access Token` و`Refresh Token` جديدين للجلسة الحالية.

3. **استعادة الحساب عند فقدان الهاتف والرقم معاً (`Account Recovery — ACC-REC-01`):**
   - اعتماد التدفق التالي:
     1. تقديم طلب الاستعادة وإرفاق الهوية والمستندات المطلوبة.
     2. مراجعة فريق الدعم (`Support`).
     3. اعتماد مسؤول مستقل مخوّل وفق ضوابط **`Four-Eyes SoD`**.
     4. الموافقة على تغيير رقم الهاتف إلى الرقم الجديد.
     5. متابعة الطلب باستخدام **`trackingToken`**.
     6. التحقق من الرقم الجديد باستخدام **`OTP`**.
     7. استكمال توثيق الجهاز الجديد وتعيينه جهازاً رئيسياً تلقائياً.
     8. إلغاء ثقة الأجهزة السابقة وجلساتها ورموزها.
   - **استقلالية الاستعادة:** لا تعتمد دورة استعادة الحساب (بنوعيها) على أي نظام إشعارات.

4. **تدوير `DeviceSecretToken`:**
   - تدوير `DeviceSecretToken` عند **كل دخول ناجح من جهاز موثوق**.
   - تخزين **`HMAC-SHA256 Hash`** فقط، وعدم تخزين السر الأصلي مطلقاً.
   - قبول السر السابق لمدة سماح قدرها **5 دقائق فقط** بعد التدوير.
   - رفض السر السابق بعد انتهاء مهلة الـ 5 دقائق.

5. **استبعاد وتأجيل نظام الإشعارات (`Scope Exclusion — Deferred`):**
   - **تم اتخاذ قرار بعدم تنفيذ نظام الإشعارات في الإصدار الحالي.**
   - يُستبعد كلياً من نطاق هذه الخطة كلٌّ من: `Firebase Cloud Messaging (FCM)`، جداول/خدمات/شاشات/APIs الإشعارات، مركز الإشعارات داخل التطبيق، `Push Tokens`، `Notification Delivery Logs`، وأي إشعارات أمنية عبر `Push` أو `SMS`.
   - يبقى `SMS` مخصصاً لرموز `OTP` والتحقق فقط.
   - يُؤجّل نظام الإشعارات إلى مرحلة مستقبلية مستقلة، ولا تعتمد عليه أي مرحلة في هذه الخطة (بما في ذلك كشف طرد الجلسة على الجهاز السابق الذي يعتمد على استجابة الجلسة/`Refresh` ورسالة الطرد المحلية).

---

## ثانياً: القرارات المرجعية السابقة المحفوظة دون تغيير

تبقى جميع القرارات المعتمدة سابقاً للأجهزة والجلسات سارية وملزمة في هذه الخطة دون أي تعديل أو إعادة فتح:
- `Access Token` لمدة **15 دقيقة**، و`Refresh Token` لمدة **30 يوماً** من عدم النشاط، والحد الأقصى المطلق لعمر الجلسة **90 يوماً**.
- مدة ثقة الجهاز (`TrustedDevice`) **90 يوماً** (وعند انتهائها يُرفض `Refresh` ويلزم الدخول بكلمة المرور و`OTP`).
- جلسة نشطة واحدة فقط للحساب الخارجي في الوقت نفسه، مع الفصل التام بين `TrustedDevice` و`ActiveSession`.
- تعيين أول جهاز موثوق جهازاً رئيسياً (`IsPrimary = true`) **تلقائياً** دون سؤال المستخدم.
- الاحتفاظ بثقة الأجهزة عند تسجيل الخروج العادي (`Logout`)، وعن بُعد، ومن جميع الأجهزة.
- منع إزالة آخر جهاز موثوق، ومنع إزالة الجهاز الرئيسي قبل نقل الصفة؛ ونقل الصفة لا يؤثر على الثقة أو الجلسات.
- استمرار مسار فقدان الهاتف مع توفر الرقم (`DEC-REC-01`)، وتأجيل تغيير الرقم مع توفر الهاتف القديم (`DEC-REC-03`).
- قصر البصمة المحلية على قفل التطبيق (`App Lock`) ومنع حفظ كلمة المرور محلياً (`MOB-AUTH-01`).
- جميع ضوابط `Four-Eyes SoD` وسجل التدقيق `administration.admin_audit_logs` في استعادة الحساب.
- استثناء حسابات الإدارة الداخلية (`AdminWeb`) من نظام الأجهزة الموثوقة.

---

## ثالثاً: هيكل المراحل ومبادئ الاعتماديات (`Dependency Gate Policy`)

1. **التسلسل الإلزامي:** لا تبدأ أي مرحلة تنفيذية قبل اعتماد الخطة وإغلاق متطلبات المرحلة السابقة لها.
2. **قفل العقود (`Backend-First Contract Lock`):** لا يبدأ Flutter بالتكامل مع أي Endpoint قبل اكتماله واختباره وتوثيقه في Swagger/OpenAPI من Backend.
3. **سياسة `Zero DB Reset Policy` (`ADR-DB-10`):** كل تعديلات قاعدة البيانات عبر EF Core Migrations تراكمية فقط.
4. **إدارة المهام (`AGENTS.md`):** تُنفَّذ كل مرحلة عبر GitHub Issues مرقمة وفق [agent-task-management.md](../../../AGENTS.md).
5. **سبب إعادة ترتيب المراحل:** بعد استبعاد مرحلة الإشعارات بالكامل من هذا الإصدار، أصبحت مرحلة **استعادة الحساب والمراجعة الإدارية (المرحلة 4)** مبنية مباشرة على المراحل `1` و`2` و`3` دون أي اعتماد على الإشعارات، وتليها مواءمة البنية الأساسية في Flutter (**المرحلة 5**)، ثم شاشات Flutter الجديدة (**المرحلة 6**)، ثم الاختبارات الشاملة (**المرحلة 7**)، مع إبقاء بوابة **الاعتماد النهائي وتحديث المراجع والإغلاق (المرحلة 8)** مستقلة عن تنفيذ الاختبارات لضمان مراجعة نتائج الاختبارات الحقيقية وسلامة التوثيق قبل أي دمج أو إصدار مستقر.

```mermaid
flowchart LR
    P0["المرحلة 0: تثبيت العقود وإغلاق الفجوات التأسيسية"] --> P1["المرحلة 1: قاعدة البيانات وقيود PostgreSQL"]
    P1 --> P2["المرحلة 2: نواة الأجهزة الموثوقة والجلسات والـ Concurrency"]
    P2 --> P3["المرحلة 3: APIs إدارة الأجهزة والجلسات وتغيير كلمة المرور"]
    P3 --> P4["المرحلة 4: استعادة الحساب بنوعيها والمراجعة الإدارية (SoD)"]
    P3 --> P5["المرحلة 5: مواءمة البنية الأساسية في Flutter"]
    P4 --> P6["المرحلة 6: شاشات Flutter (الأجهزة، كلمة المرور، الاستعادة)"]
    P5 --> P6
    P6 --> P7["المرحلة 7: الاختبارات والتكامل والتحقق الشامل (PostgreSQL + Flutter)"]
    P7 --> P8["المرحلة 8: الاعتماد النهائي، مواءمة المراجع، والإغلاق"]
```

---

## المرحلة 0: تثبيت العقود وإغلاق الفجوات التأسيسية (`E-00` Prerequisites)

- **الهدف:** تثبيت القرارات الخمسة في العقود والخطط (بما فيها استبعاد الإشعارات)، وإغلاق الفجوات الحرجة في البنية الحالية (`ChannelAccountTypePolicy`، جاهزية `Identity` ومزود `SMS`، واستهلاك `VerificationProof` في PostgreSQL) دون المساس بقاعدة البيانات أو إنشاء Migrations في هذه المرحلة.
- **الاعتماديات المسبقة:**
  - اعتماد هذه الخطة المحدّثة من مالك المشروع.
  - ربط كل بند تنفيذي برقم GitHub Issue وفق [agent-task-management.md](../../../AGENTS.md).
  - *تبعية اختبارات قائمة:* تحديث الاختبارات التي ما زالت تستخدم `"TransportCompanyWeb"` في `PhaseC1AccountTypesAndCommercialTests.cs` و`Hamoola.Api.IntegrationTests/TransportCompanies/*` عند تعديل `ChannelAccountTypePolicy`.

### نطاق الأعمال التفصيلي للمرحلة 0

#### 1. تثبيت العقود والقرارات (`Contracts & Decision Alignment`)
- تثبيت القرارات المعتمدة:
  - ترتيب `Login`: التحقق من الهاتف وكلمة المرور أولاً (`401`) ← ثم فحص القناة (`403 CHANNEL_NOT_ALLOWED`) بلا جلسة أو `Tokens`.
  - تغيير كلمة المرور من خطوتين (`change/start` للتحقق من كلمة المرور الحالية وإرسال OTP ← `change` للتحقق من OTP وتحديث كلمة المرور مع إبقاء الجلسة الحالية وإصدار `Token Pair` جديد وإلغاء الجلسات الأخرى).
  - استعادة الحساب عند فقدان الهاتف والرقم وفق التدفق المكون من 8 خطوات (`trackingToken` + `OTP` الرقم الجديد + تعيين الجهاز الجديد رئيسياً وإلغاء السابقات) دون أي اعتماد على الإشعارات.
  - تدوير `DeviceSecretToken` عند كل دخول موثوق بمهلة سماح 5 دقائق للسر السابق وحفظ `HMAC-SHA256 Hash` فقط.
  - استبعاد نظام الإشعارات بالكامل من نطاق هذا الإصدار وتخصيص `SMS` لرموز `OTP` والتحقق فقط.
- **توثيق تعارضات مرجعية يلزم تسويتها قبل/مع فتح المرحلة 1:**
  - تحديث [trusted-devices-and-sessions-design.md](./trusted-devices-and-sessions-design.md) و[identity-profile-and-document-decisions.md](identity-profile-and-document-decisions.md) (`§14`, `§17`, `§20-أ`, `§24`) و[identity-profile-and-document-decisions.md](identity-profile-and-document-decisions.md) لعكس ترتيب فحص القناة الجديد واستبعاد الإشعارات وتسلسل استعادة الحساب.

#### 2. تصحيح `ChannelAccountTypePolicy`
- **الملف المتوقع:** `Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/ChannelAccountTypePolicy.cs` (مع مراجعة `Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/ClientChannel.cs` واختبارات `PhaseC1AccountTypesAndCommercialTests.cs` و`TransportCompanies/*`).
- **المطلوب:**
  - ربط `UserAccountType.TransportCompany` بقناة `ClientChannel.OfficeWeb` وفق `DEC-COMP-01`.
  - التحقق من توافق `GetRequiredChannel` و`IsAllowed` و`GetAllowedAccountTypes` مع الأنواع الستة والقنوات المعتمدة (`Mobile`, `CompanyWeb`, `OfficeWeb`, `AdminWeb`).
  - إضافة اختبارات وحدة وتكامل تغطي السماح والمنع لكل حالة.

#### 3. تهيئة `Identity` ومزود `SMS` (`SMS-OTP-01` Fail-Closed)
- **الملفات المتوقعة:**
  - `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/IdentityModuleExtensions.cs`
  - `Hamoola-Backend/Backend/Modules/Identity/Application/Features/PasswordManagement/PasswordManagementService.cs`
  - `Hamoola-Backend/Backend/Modules/Identity/APIs/Controllers/PasswordController.cs`
- **المطلوب:**
  - إزالة حظر التشغيل العام على `Staging` و`Production` في `IdentityModuleExtensions` بعد التحقق من شروط التشغيل الفعلية (اتصال PostgreSQL، مفاتيح JWT وHMAC والتشفير، وحدود `RateLimits:*`).
  - فصل جاهزية `PostgreSQL` عن جاهزية مزود `SMS` بحيث لا يمنع تعطل أو غياب مزود `SMS` تشغيل بقية خدمات `Identity`.
  - تطبيق `Fail-Closed` برفض عمليات `OTP` التي يتعذر إرسالها عبر مزود `SMS`.
  - عدم ابتلاع أخطاء `IOtpDeliveryProvider.DeliverAsync` في `PasswordManagementService.StartRecoveryAsync`.
  - **عدم استدعاء `RecordSendAsync` قبل نجاح `DeliverAsync`** حتى لا يُسجَّل إرسال فاشل ولا يُستهلك حد الإرسال أو مهلة الانتظار (`Cooldown`)، مع إعادة كود خطأ واضح (`503 OTP_DELIVERY_UNAVAILABLE` / `PasswordRecoveryFailure.DependencyUnavailable`) وبقاء `CanVerifyOtp = false`.

#### 4. تثبيت استهلاك `VerificationProof` في PostgreSQL
- **الملف المتوقع:** `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/PostgreSqlVerificationProofStore.cs` (مع `VerificationProofService.cs` و`OtpContracts.cs`).
- **نتيجة فحص البنية الحالية:**
  - عمودا `is_consumed` (`boolean NOT NULL DEFAULT FALSE`) و`consumed_at_utc` (`timestamptz NULL`) **موجودان بالفعل** في جدول `identity.verification_proofs` عبر Migration `20261123212439_RealignedIdentitySchema` وكيان `VerificationProof` و`VerificationProofConfiguration`.
  - **لذلك لا يلزم إنشاء Migration جديدة لهذين العمودين**؛ أما أي قيود DB إضافية مقترحة لاحقاً فتوضع في **المرحلة 1** وفق سياسة `Zero DB Reset`.
- **المطلوب:**
  - إصلاح حفظ وقراءة `is_consumed` و`consumed_at_utc` في `PostgreSqlVerificationProofStore`.
  - تنفيذ استهلاك ذري مشروط على مستوى PostgreSQL (`UPDATE ... SET is_consumed = TRUE, consumed_at_utc = @now, encrypted_proof = NULL WHERE ... AND is_consumed = FALSE AND consumed_at_utc IS NULL AND expires_at_utc > @now` والتحقق من `rowsAffected == 1`) لمنع الاستهلاك المزدوج حتى مع الطلبات المتزامنة عبر أكثر من نسخة Backend.
  - إضافة اختبارات `Persistence` و`Concurrency` على PostgreSQL.

### معايير القبول للمرحلة 0 (`Acceptance Criteria`)
1. تطابق عقود `Login` في الخطة مع قرار رفض القناة المعتمد (كلمة المرور أولاً ← `401` ← فحص القناة ← `403 CHANNEL_NOT_ALLOWED` بلا جلسة أو Tokens).
2. عدم وجود أي نص في الخطة يخالف ترتيب التحقق من كلمة المرور ثم القناة أو يدرج الإشعارات ضمن النطاق الحالي.
3. تطابق `ChannelAccountTypePolicy` مع `DEC-COMP-01`.
4. فصل جاهزية `Identity` وتشغيله على `Staging`/`Production` عن جاهزية مزود `SMS`.
5. معالجة فشل إرسال `OTP` بوضوح (`Fail-Closed` مع `503`) دون ابتلاع الأخطاء ودون تسجيل محاولة إرسال ناجحة في السجل عند فشل المزود.
6. عدم استهلاك `VerificationProof` أكثر من مرة في PostgreSQL حتى تحت الطلبات المتزامنة.
7. تحديد حالة أعمدة DB بوضوح وترحيل أي قيود/Migrations إضافية إلى المرحلة 1.
8. نجاح 100% لاختبارات `Identity` و`UserManagement` المتأثرة بعد تشغيلها فعلياً.
9. توثيق العقود والاعتماديات ومواءمة المراجع المتعارضة قبل الانتقال إلى المرحلة 1.

### الاختبارات المطلوبة في المرحلة 0
- `ChannelAccountTypePolicy` Unit Tests.
- `Login` Channel Policy Integration Tests *(عقداً في المرحلة 0 والتحقق الفعلي بعد تحديث `AuthService` في المرحلة 2، أو عبر اختبار مبدئي إذا أُدرج في نطاق المرحلة 0)*.
- `SMS` Provider Failure Tests (عدم ابتلاع الخطأ، عدم استهلاك حد الإرسال/Cooldown، إرجاع `503`).
- `OTP Fail-Closed` Tests.
- اختبارات عدم تأثر تشغيل `Identity` بتعطل مزود `SMS`.
- `VerificationProof` PostgreSQL Persistence Tests.
- `VerificationProof` Concurrent Consumption Tests (PostgreSQL حقيقية مع `Task.WhenAll`).

### مخرجات المرحلة 0
- عقود API محدّثة ومجمدة وفق القرارات الخمسة واستبعاد الإشعارات.
- `ChannelAccountTypePolicy` متوافق مع `DEC-COMP-01` ومختبر بالكامل.
- `IdentityModuleExtensions` و`PasswordManagementService` مهيئان لـ `Staging`/`Production` ومفصولان عن تعطل `SMS`.
- `PostgreSqlVerificationProofStore` يثبت الاستهلاك ذرياً دون استهلاك مزدوج، مع نتائج اختبارات فعلية موثقة.

---

## المرحلة 1: قاعدة البيانات وقيود PostgreSQL التراكمية (`Schema & Constraints`)

- **الهدف:** تجهيز جداول وقيود مخططي `identity` و`administration` في PostgreSQL لضمان سلامة بيانات الأجهزة الموثوقة والجلسات واستعادة الحساب على مستوى قاعدة البيانات.
- **النطاق:**
  1. إنشاء جدول `identity.trusted_devices` (`device_uuid`, `device_secret_token_hash`, `previous_device_secret_token_hash`, `previous_secret_grace_until_utc`, `device_name`, `platform`, `client_channel`, `is_primary`, `trusted_at_utc`, `trust_expires_at_utc`, `is_revoked`, `revoked_at_utc`, `revoke_reason`) مع الفهارس الفريدة الجزئية (`ux_trusted_devices_user_device_uuid_active`, `ux_trusted_devices_user_single_primary`).
  2. تحديث `identity.user_sessions`: إضافة `trusted_device_id` (`FK` اختياري لـ `AdminWeb` وإلزامي للخارجيين)، `max_session_expires_at_utc` (`+90d`)، `client_channel`، `revoke_reason_code`، `replaced_by_device_name`، `replaced_at_utc`، والفهرس الفريد الجزئي `ux_user_sessions_user_id_single_active_external` لضمان **جلسة نشطة واحدة** للحساب الخارجي.
  3. إنشاء `identity.device_verification_challenges` و`identity.device_otp_send_logs`.
  4. إنشاء `identity.account_recovery_requests` و`identity.account_recovery_documents` و`administration.account_recovery_reviews` (مع قيد `chk_account_recovery_four_eyes_sod`).
  5. إضافة مفاتيح الإعدادات في `administration.system_settings` (`TrustedDeviceDays = 90`, `SessionMaxDays = 90`, `RefreshTokenDays = 30`, `AccessTokenMinutes = 15`).
  6. *مستبعد من هذه المرحلة:* لا تُنشأ أي جداول في مخطط `communication` (`user_notifications`, `user_push_tokens`, `notification_delivery_logs`, أو `Outbox`).
- **الملفات والمكونات المتوقعة:**
  - Entities و`IEntityTypeConfiguration` في `Hamoola.Identity` و`Hamoola.Administration`.
  - EF Core Migrations تراكمية لمخططي `identity` و`administration` (دون `DropDatabase`).
- **الاعتماديات:** المرحلة 0.
- **معايير القبول:** تطبيق Migrations بنجاح على PostgreSQL، وفشل محاولات إدخال جلستين نشطتين أو جهازين رئيسيين أو اعتماد `Four-Eyes` لنفس المستخدم على مستوى SQL.
- **الاختبارات المطلوبة:** Migration Smoke Tests + PostgreSQL Constraint Verification Tests (`IdentityEntityAndConfigurationTests` + PostgreSQL real schema tests).
- **مخرجات المرحلة:** مخططا `identity` و`administration` محميان بقيود PostgreSQL ومجهزان للمرحلة 2.

---

## المرحلة 2: نواة الأجهزة الموثوقة، الجلسات، والتحكم بالتزامن (`Core Auth & Concurrency`)

- **الهدف:** استبدال منطق الجلسة الثابت الحالي (`DeviceId = "system"` و`SemaphoreSlim`) بالنظام الكامل للأجهزة الموثوقة، والتحقق من كلمة المرور ثم القناة، وتدوير `DeviceSecretToken` مع مهلة 5 دقائق، وسقف 90 يوماً.
- **النطاق:**
  1. بناء عقد `IUserAccountChannelReader` في `BuildingBlocks` وتنفيذه في `UserManagement` (دون أي FK عابر للمخططات).
  2. بناء `IDeviceSecretTokenService` في `Identity`:
     - توليد `DeviceSecretToken` عشوائياً (`256-bit`).
     - تخزين `HMAC-SHA256 Hash` فقط وعدم حفظ السر الأصلي.
     - تدويره عند **كل دخول ناجح من جهاز موثوق**، وقبول السر السابق لمدة سماح **5 دقائق فقط**، ثم رفضه بعد انتهاء المهلة.
  3. بناء `PostgreSqlTrustedDeviceStore` و`PostgreSqlDeviceChallengeStore` وتحديث `PostgreSqlIdentitySessionStore` لاستخدام أقفال معاملات PostgreSQL (`pg_advisory_xact_lock`) والعمليات الذرية عبر تعدد نسخ Backend.
  4. تحديث `AuthService.LoginAsync` وفق التسلسل المعتمد:
     - التحقق من رقم الهاتف وكلمة المرور **أولاً** (`401` عند الخطأ).
     - التحقق من توافق نوع الحساب مع `X-Hamoola-Client-Channel`: عند الرفض إرجاع **`403 CHANNEL_NOT_ALLOWED`** دون إنشاء جلسة أو إصدار `Tokens`.
     - تقييم `TrustedDevice`: إذا كان موثوقاً وسارياً (`trust_expires_at_utc > now`) وتطابق السر (أو السر السابق ضمن 5 دقائق) ← الدخول مباشرة وتدوير `DeviceSecretToken` وطرد الجلسة السابقة فوراً مع حفظ `ReplacedByDeviceName` و`ReplacedAtUtc` وإبقاء ثقة الجهاز السابق؛ وإلا إطلاق تحدي `OTP` (`RequiresDeviceVerification`).
  5. تحديث `AuthService.RefreshAsync` و`OnTokenValidated`:
     - فحص `MaxSessionExpiresAtUtc > now` و`TrustExpiresAtUtc > now` و`!IsRevoked`.
     - إرجاع أكواد الخطأ الدقيقة (`SESSION_TERMINATED_BY_NEW_LOGIN` مع `replacementDeviceName` و`replacedAtUtc`، `SESSION_REVOKED_BY_ADMIN`، `SESSION_EXPIRED`، `DEVICE_TRUST_EXPIRED`، `DEVICE_REVOKED`).
  6. تنفيذ مسارات `VerifyDeviceChallenge` (مع تعيين أول جهاز موثوق رئيسياً تلقائياً دون سؤال العميل) و`ResendDeviceChallenge`.
- **الملفات والمكونات المتوقعة:**
  - `BuildingBlocks/Contracts/Identity/IUserAccountChannelReader.cs`
  - `UserManagement/Infrastructure/Services/UserAccountChannelReader.cs`
  - `Identity/Infrastructure/Security/DeviceSecretTokenService.cs`
  - `Identity/Application/Features/Devices/*`
  - `Identity/Application/Features/Authentication/Services/AuthService.cs`
  - `Identity/APIs/Controllers/AuthController.cs`, `DevicesController.cs` (Challenges)
- **الاعتماديات:** المرحلة 1.
- **معايير القبول:** نجاح ترتيب (كلمة المرور أولاً `401` ← القناة `403 CHANNEL_NOT_ALLOWED`)، نجاح التدوير وقبول السابق لـ 5 دقائق ورفضه بعدها، بقاء ثقة الجهاز السابق عند انتقال الجلسة، تعيين الأول رئيسياً تلقائياً، ونجاح اختبارات التزامن على PostgreSQL.
- **الاختبارات المطلوبة:** Unit Tests + `Login` Channel Policy Integration Tests + Secret Rotation Grace Window Tests + HTTP Integration Tests + Real PostgreSQL Concurrency Tests.
- **مخرجات المرحلة:** نواة مصادقة وجلسات وأجهزة موثوقة متكاملة وجاهزة عبر نسخ Backend المتعددة.

---

## المرحلة 3: واجهات إدارة الأجهزة، الجلسات، وتغيير كلمة المرور (`Management & Password APIs`)

- **الهدف:** توفير واجهات REST لإدارة الأجهزة الموثوقة والجلسات وتغيير كلمة المرور عبر خطوتين دون إنهاء الجلسة الحالية.
- **النطاق:**
  1. إكمال `DevicesController`:
     - `GET /api/identity/devices` (عرض الأجهزة، الصفة الرئيسية، حالة الثقة، وحالة الجلسة).
     - `POST /api/identity/devices/{id}/set-primary` (نقل الصفة الرئيسية دون مساس بالثقة أو الجلسات).
     - `DELETE /api/identity/devices/{id}` (إزالة الجهاز وإبطال جلسته ورموزه فوراً مع فرض قيود حماية آخر جهاز والجهاز الرئيسي).
     - `POST /api/identity/devices/{id}/revoke-session` (تسجيل الخروج عن بُعد مع الاحتفاظ بثقة الجهاز).
  2. تحديث/تأكيد `POST /api/identity/auth/logout` (إنهاء الجلسة الحالية مع الاحتفاظ بثقة الجهاز) و`POST /api/identity/sessions/revoke-all` (إنهاء جميع الجلسات بما فيها الحالية مع الاحتفاظ بجميع الأجهزة الموثوقة والجهاز الرئيسي).
  3. تطبيق `TrustedDevicePolicy` في `Domain`.
  4. تحديث `PasswordController` و`PasswordManagementService` لتغيير كلمة المرور من داخل الحساب عبر **خطوتين**:
     - **الخطوة 1 (`POST /api/identity/password/change/start`):** التحقق من كلمة المرور الحالية أولاً، ثم إرسال `OTP` عبر `SMS` بعد نجاح التحقق.
     - **الخطوة 2 (`POST /api/identity/password/change`):** التحقق من `OTP`، تعيين كلمة المرور الجديدة وتحديث `SecurityStamp`، إلغاء جميع الجلسات الأخرى، الإبقاء على الجلسة الحالية، وإصدار `Access Token` و`Refresh Token` جديدين للجلسة الحالية.
- **الملفات والمكونات المتوقعة:**
  - `Identity/APIs/Controllers/DevicesController.cs`, `PasswordController.cs`, `AuthController.cs`
  - `Identity/Application/Features/Devices/Services/DeviceManagementService.cs`
  - `Identity/Domain/Features/Devices/Policies/TrustedDevicePolicy.cs`
  - `Identity/Application/Features/PasswordManagement/PasswordManagementService.cs`
- **الاعتماديات:** المرحلة 2.
- **معايير القبول:** إنفاذ قيود حماية آخر جهاز والجهاز الرئيسي تحت التزامن، عمل أنواع تسجيل الخروج الثلاثة دون مسح الثقة، وعمل تغيير كلمة المرور من خطوتين مع بقاء الجلسة الحالية فعالة بالرموز الجديدة.
- **الاختبارات المطلوبة:** Unit + HTTP Integration + PostgreSQL Concurrency Tests (إزالة/نقل رئيسي متوازيان، تغيير كلمة المرور من خطوتين والتحقق من إبطال الجلسات الأخرى وبقاء الحالية).
- **مخرجات المرحلة:** واجهات REST موثقة في Swagger لإدارة الأجهزة والجلسات وتغيير كلمة المرور.

---

## المرحلة 4: استعادة الحساب بنوعيها والمراجعة الإدارية (`Account Recovery & Four-Eyes SoD`)

- **الهدف:** تنفيذ مساري استعادة الحساب (فقدان الهاتف مع توفر الرقم، وفقدان الهاتف والرقم معاً عبر المراجعة الإدارية `Four-Eyes SoD`) بصورة مستقلة تماماً عن أي نظام إشعارات.
- **النطاق:**
  1. **فقدان الهاتف مع توفر الرقم (`DEC-REC-01`):**
     - `keep-phone/start` (الهاتف + كلمة المرور ← إرسال OTP على الرقم المسجل) و`keep-phone/complete` (التحقق من OTP ← إلغاء ثقة جميع الأجهزة السابقة وجلساتها ورموزها ← توثيق الجهاز الجديد وتعيينه رئيسياً تلقائياً ← إصدار الجلسة).
  2. **فقدان الهاتف والرقم معاً (`DEC-REC-02` / `ACC-REC-01`) وفق التدفق المعتمد من 8 خطوات:**
     - **1. تقديم الطلب:** إرسال طلب الاستعادة وإرفاق الهوية والمستندات المطلوبة (في التخزين الخاص وفق `DEC-DOC-01`) مع الرقم القديم والجديد وسبب الفقدان والإقرار وإصدار `trackingToken` و`referenceCode` (مع التحقق من فرادة الرقم الجديد `DEC-ACC-02` دون تغيير الرقم عند التقديم).
     - **2. مراجعة فريق الدعم (`Support`):** حجز الطلب وفحص المستندات وتوثيق نتيجة المراجعة والتوصية عبر `Administration`.
     - **3. اعتماد مسؤول مستقل مخوّل (`SuperAdmin`) وفق `Four-Eyes SoD`:** منع مراجع `Support` من اعتماد الطلب الذي راجعه برمجياً وبقيد PostgreSQL.
     - **4. الموافقة على تغيير رقم الهاتف:** عند الاعتماد تتغير حالة الطلب للموافقة على الرقم الجديد ويُوثّق القرار في `administration.admin_audit_logs`.
     - **5. متابعة الطلب:** يستخدم العميل `trackingToken` من شاشة متابعة الطلب للوصول إلى حالة طلبه ومعرفة الموافقة.
     - **6. التحقق من الرقم الجديد بـ `OTP`:** عند المتابعة بعد الموافقة يُرسل `OTP` إلى رقم الهاتف الجديد ويُتحقق منه.
     - **7. استكمال توثيق الجهاز الجديد وتعيينه رئيسياً تلقائياً.**
     - **8. إلغاء ثقة جميع الأجهزة السابقة وجلساتها ورموزها** مع تثبيت تبديل الرقم في `AspNetUsers`.
     - *(لا يعتمد هذا المسار على إرسال أي إشعارات Push أو SMS إعلانية؛ `SMS` مخصص لـ `OTP` التحقق من الرقم الجديد فقط).*
- **الملفات والمكونات المتوقعة:**
  - `BuildingBlocks/Contracts/Governance/IAccountRecoveryGovernanceContracts.cs`
  - `Identity/APIs/Controllers/AccountRecoveryController.cs`
  - `Identity/Application/Features/AccountRecovery/*`
  - `Administration/APIs/Controllers/AccountRecoveryAdminController.cs`
  - `Administration/Application/Features/AccountRecovery/*`
- **الاعتماديات:** المراحل 1 و2 و3.
- **معايير القبول:** عدم تغير الرقم قبل الموافقة واستكمال التحقق، فرض `Four-Eyes SoD`، تطهير جميع الأجهزة السابقة وجلساتها ورموزها، تعيين الجهاز الجديد رئيسياً تلقائياً، وتوثيق كل القرارات في `admin_audit_logs` دون أي اعتماد على الإشعارات.
- **الاختبارات المطلوبة:** Unit + HTTP Integration + PostgreSQL `Four-Eyes SoD` Constraint Tests + End-to-End Recovery Lifecycle Tests (للمسارين).
- **مخرجات المرحلة:** نظام استعادة حساب متكامل في Backend عبر `Identity` و`Administration`.

---

## المرحلة 5: مواءمة البنية الأساسية في Flutter (`Core Mobile Alignment`)

*(لا تبدأ قبل اكتمال وتوثيق عقود المراحل 2 و3 في Backend)*

- **الهدف:** تحديث طبقة الشبكة والتخزين الآمن وتجربة التحقق والطرد في تطبيق Flutter لتطابق القرارات المعتمدة.
- **النطاق:**
  1. `ApiClient`: إرسال ترويسة `X-Hamoola-Client-Channel: Mobile` في جميع الطلبات (شاملة `refresh`)، وتمرير `X-Device-Id` في `refresh`، ومعالجة `403 CHANNEL_NOT_ALLOWED` و`DEVICE_TRUST_EXPIRED` و`DEVICE_REVOKED` و`SESSION_TERMINATED_BY_NEW_LOGIN`.
  2. `SecureTokenStorage`:
     - إزالة `_keyBiometricPassword` وأي حفظ لكلمة المرور (`MOB-AUTH-01`).
     - حفظ `PendingSessionEviction` محلياً فور استلام خطأ الطرد حتى لا تضيع الرسالة عند انقطاع الاتصال.
     - الحفاظ على `DeviceUuid` و`DeviceSecretToken` عند تسجيل الخروج العادي، وتحديث `DeviceSecretToken` عند كل تدوير في Login/Verify/Recovery، ومسح `DeviceSecretToken` فقط عند `DEVICE_REVOKED` أو استعادة الحساب.
  3. `AuthRepository`: حذف `loginWithBiometrics` القديم واستبداله بقفل محلي للتطبيق (`App Lock`)، ومزامنة تدوير `DeviceSecretToken`، وحفظ `PendingSessionEviction` قبل مسح الجلسة.
  4. `DeviceVerificationOtpScreen`: حذف حوار `DEC-D1` الملغى كلياً، والتوجيه المباشر بعد التوثيق الأول (`DEC-DEV-05`).
  5. `SessionEvictionDialog` وبدء التشغيل: عرض الرسالة المعتمدة («تم تسجيل خروجك لأن حسابك استُخدم على جهاز آخر») مع اسم الجهاز البديل ووقت الدخول من استجابة الجلسة/`Refresh` أو من المخزن المحلي عند عدم توفر الاتصال، ومسح التنبيه المحلي فقط بعد ضغط «تسجيل الدخول».
  6. *(مستبعد من هذه المرحلة:* لا يتم ربط `FCM` أو `PushNotificationService` أو `NotificationsScreen` في هذا الإصدار).
- **الملفات والمكونات المتوقعة:**
  - `Mobile/hamoola-mobile/lib/core/network/api_client.dart`, `api_constants.dart`, `api_exceptions.dart`
  - `Mobile/hamoola-mobile/lib/core/storage/secure_token_storage.dart`
  - `Mobile/hamoola-mobile/lib/features/auth/data/repositories/auth_repository.dart`
  - `Mobile/hamoola-mobile/lib/features/auth/presentation/screens/device_verification_otp_screen.dart`
  - `Mobile/hamoola-mobile/lib/features/auth/presentation/widgets/session_eviction_dialog.dart`
  - `Mobile/hamoola-mobile/lib/core/router/app_router.dart`
- **الاعتماديات:** المراحل 2 و3.
- **معايير القبول:** إرسال ترويسة القناة، معالجة `403 CHANNEL_NOT_ALLOWED`، غياب أي كلمة مرور مخزنة، اختفاء حوار `DEC-D1`، حفظ واستخدام `DeviceSecretToken` المدوّر، وظهور رسالة الطرد محلياً حتى عند انقطاع الاتصال.
- **الاختبارات المطلوبة:** Flutter Unit & Widget Tests (Mock HTTP Client + SecureStorage + Eviction Dialog offline persistence tests).
- **مخرجات المرحلة:** طبقة شبكة ومصادقة متوافقة مع قرارات V1 في Flutter.

---

## المرحلة 6: شاشات Flutter لإدارة الأجهزة وتغيير كلمة المرور والاستعادة (`Flutter Feature Screens`)

*(لا تبدأ أي شاشة قبل جاهزية واجهات الـ Backend الخاصة بها في المراحل 3 و4)*

- **الهدف:** بناء شاشات ومستودعات إدارة الأجهزة الموثوقة والجلسات، وتغيير كلمة المرور، واستعادة الحساب في Flutter.
- **النطاق:**
  1. **`TrustedDevicesScreen` + `DeviceManagementRepository` + Controller:**
     - عرض الأجهزة الموثوقة، تمييز الجهاز الرئيسي، عرض حالة الثقة وانتهائها (90 يوماً) وحالة الجلسة (`نشطة` / `غير نشطة`).
     - إجراءات: تعيين جهاز رئيسي، إزالة جهاز (مع إظهار قيود منع إزالة آخر جهاز أو الرئيسي قبل النقل)، تسجيل الخروج عن بُعد، وتسجيل الخروج من جميع الأجهزة.
  2. **`ChangePasswordScreen`:**
     - واجهة الخطوتين: إدخال كلمة المرور الحالية ← خطوة `OTP` ← تعيين كلمة المرور الجديدة ← تحديث الرموز الجديدة للجلسة الحالية وبقاء المستخدم مسجل الدخول.
  3. **`KeepPhoneRecoveryScreen`:**
     - إدخال الهاتف وكلمة المرور (مع رابط لمسار نسيت كلمة المرور `ForgotPasswordScreen`) ← `OTP` ← توثيق الجهاز الجديد وتعيينه رئيسياً تلقائياً.
  4. **`LostPhoneAndNumberRecoveryScreen` و`RecoveryStatusScreen`:**
     - تقديم طلب الاستعادة وإرفاق الهوية والمستندات ← حفظ `trackingToken` و`referenceCode` محلياً ← متابعة الطلب في `RecoveryStatusScreen` عبر `trackingToken` ← عند الموافقة الإدارية: إرسال والتحقق من `OTP` على الرقم الجديد ثم إتمام تفعيل الجهاز الجديد وتعيينه رئيسياً تلقائياً.
  5. *(مستبعد من هذه المرحلة:* لا تُضاف أي شاشات إشعارات أو مستودعات إشعارات أو خدمات Push).
- **الملفات والمكونات المتوقعة:**
  - `Mobile/hamoola-mobile/lib/features/auth/presentation/screens/trusted_devices_screen.dart`
  - `Mobile/hamoola-mobile/lib/features/auth/presentation/screens/change_password_screen.dart`
  - `Mobile/hamoola-mobile/lib/features/auth/presentation/screens/keep_phone_recovery_screen.dart`
  - `Mobile/hamoola-mobile/lib/features/auth/presentation/screens/lost_phone_and_number_recovery_screen.dart`
  - `Mobile/hamoola-mobile/lib/features/auth/presentation/screens/recovery_status_screen.dart`
  - مستودعات/DTOs مقابلة داخل `features/auth/data/`، وتحديث `client_account_screen.dart`, `driver_account_screen.dart`, `merchant_account_screen.dart`, `app_router.dart`.
- **الاعتماديات:** المراحل 3 و4 و5.
- **معايير القبول:** تغطية كل شاشة لحالات التحميل/الفراغ/النجاح/الخطأ دون بيانات وهمية أو منطق أعمال مكرر في العميل (`Backend-Flutter Separation Policy`).
- **الاختبارات المطلوبة:** Flutter Widget & Repository Tests لكل شاشة وتدفق.
- **مخرجات المرحلة:** واجهات Flutter مكتملة لإدارة الأجهزة، تغيير كلمة المرور، واستعادة الحساب.

---

## المرحلة 7: الاختبارات والتكامل والتحقق الشامل (`Integration, PostgreSQL & E2E Testing`)

- **الهدف:** التحقق الشامل من جميع المتطلبات الأمنية والتشغيلية عبر Backend وPostgreSQL الحقيقية وFlutter دون الاعتماد على اختبارات وهمية للقيود الحرجة.
- **النطاق:**
  1. تشغيل اختبارات Backend الشاملة: `ArchitectureTests`, `Unit Tests`, `HTTP Integration Tests`.
  2. تشغيل اختبارات PostgreSQL الحقيقية والتزامن عبر تعدد النسخ (`Task.WhenAll`):
     - منع الجلسات المتزامنة (`ux_user_sessions_user_id_single_active_external`).
     - منع تعدد الأجهزة الرئيسية (`ux_trusted_devices_user_single_primary`).
     - سباق تدوير `DeviceSecretToken` ومهلة الـ 5 دقائق ورفض السر بعد انتهائها.
     - سباق `RefreshToken` و`OTP` و`VerificationProof`.
     - قيود `Four-Eyes SoD` في استعادة الحساب.
  3. التحقق من جميع السيناريوهات المعتمدة (الجهاز الجديد، الجهاز الموثوق، انتهاء 90 يوماً، إزالة الجهاز وحماية الأخير/الرئيسي، نقل الصفة، الخروج بأنواعه الثلاثة، تغيير كلمة المرور من خطوتين، الاستعادة بنوعيها، رفض القناة `403 CHANNEL_NOT_ALLOWED` بعد التحقق من كلمة المرور، وانقطاع الاتصال عند الطرد).
  4. تشغيل اختبارات Flutter الكاملة (`flutter analyze`, `flutter test`).
- **الاعتماديات:** اكتمال المراحل 0 إلى 6.
- **معايير القبول:** نسبة بناء 100% (`0 Errors`)، ونجاح 100% لجميع اختبارات Backend وPostgreSQL وFlutter دون تخطي أو إرخاء للتحققات.
- **مخرجات المرحلة:** تقرير نتائج الاختبارات الفعلية الموثقة بالأرقام والأوامر المنفذة.

---

## المرحلة 8: الاعتماد النهائي، مواءمة المراجع، والإغلاق (`Final Sign-Off & Release Gate`)

*(مفصولة عن المرحلة 7 كبوابة حوكمة وتوثيق وإصدار رسمية تلي إثبات الاختبارات ولا تسبقه)*

- **الهدف:** إقفال التوافق المرجعي والتوثيقي واعتماد الجاهزية للدمج والإصدار المستقر وفق [CONTRIBUTING.md](../../../CONTRIBUTING.md) و[AGENTS.md](../../../AGENTS.md).
- **النطاق:**
  1. تحديث [identity-module-reference.md](./identity-module-reference.md) ليعكس الواقع المنفذ فعلياً (الجداول الجديدة، المسارات، القيود، والاختبارات المعتمدة).
  2. التحقق النهائي من خلو جميع الوثائق المعتمدة من أي تعارض مع القرارات المنفذة، وتأكيد حدود نطاق هذا التصميم: إشعارات Identity الأمنية وPush خارج النطاق، مع ملكية Communication للإشعارات العادية In-App وفق AD-040.
  3. مراجعة استيفاء تعريف الاكتمال (`DoD`) في `AGENTS.md` وإغلاق جميع GitHub Issues المرتبطة بعد المراجعة.
- **الاعتماديات:** نجاح المرحلة 7 بالكامل.
- **معايير القبول (`DoD`):** تطابق 100% بين الكود والوثائق ونتائج الاختبارات، وموافقة مالك المشروع على الإغلاق والدمج لفرع التكامل.
- **مخرجات المرحلة:** حزمة معتمدة وجاهزة لعملية الإصدار المستقر (`stable-release-process.md`).
