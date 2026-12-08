# وثيقة التصميم التقني — تسجيل الحساب والتحقق من رقم الهاتف (`CAND-001`)

| الحقل | القيمة |
|---|---|
| **اسم الميزة** | تسجيل الحساب والتحقق من رقم الهاتف وإنشاء الملف البشري الأساسي (`CAND-001`) |
| **اسم مرحلة التصميم** | المرحلة الثانية: التصميم التقني (`Technical Design`) |
| **رقم إصدار الوثيقة** | `0.5.1` *(مواءمة كاملة مع قرار `G3-02` المعتمد: مفاتيح `SHA-256` بطول 64 بت (`bigint`) ونطاقات الأقفال الأربعة؛ بانتظار الاعتماد النهائي)* |
| **الحالة** | `Draft — Ready for Final Owner Review` |
| **تاريخ الإعداد** | `2026-12-06` |
| **الوثائق والقرارات المرجعية** | [الميزة.md](الميزة.md) (`Q1.1`–`Q8.3`) · [DATABASE-DESIGN.md](DATABASE-DESIGN.md) (`v0.5.5` — `Draft — Ready for Final Owner Review`) · [DATABASE-LIFECYCLE-STRATEGY.md](../../docs/architecture/database/DATABASE-LIFECYCLE-STRATEGY.md) · [AD-051..054](../../docs/architecture/decisions/architecture-decision-records.md#ad-051-shipper-and-channels) · [DEC-EVO-01.1..01.6](../../docs/architecture/database/database-evolution-decision-log.md) |

---

## الغرض من الوثيقة ونطاقها

تحويل قرارات التحليل المعتمدة (`Q1.1`–`Q8.3`) وتصميم قاعدة البيانات المعتمد ([DATABASE-DESIGN.md](DATABASE-DESIGN.md) `v0.4.0`) إلى تصميم تقني وتكاملي متكامل بين موديولي `UserManagement` و`Identity` والتطبيقات الخمسة (`MainWeb`, `ShipperWeb`, `PartnerWeb`, `Mobile`, `WebShared`) وبيئة `Docker`، مع الفصل الصارم بين الوضع الحالي (`As-Is`) والتصميم المقترح (`To-Be`).

- **يدخل في النطاق:** مسؤوليات الوحدات، الخدمات القائمة والمحدَّثة، تدفق التسجيل و`OTP` ونموذج الحجز الثلاثي، عقود `BuildingBlocks/Contracts/Identity`، مسارات HTTP API، حدود المعاملات والأقفال، معالجة الفشل الجزئي، الأمن والتشخيص، ومسؤوليات التطبيقات.
- **يخرج عن النطاق:** تصميم شاشات وتفاصيل تجربة المستخدم (`UI-UX-DESIGN.md`)، آليات الجلسات وتجديد التوكن بعد الدخول (`CAND-002`)، ومسارات `KYC` (`CAND-005`)، وتنفيذ الكود أو إنشاء `Migrations`.

---

## 1. الوضع الحالي (`As-Is`) والفجوات التقنية المرصودة

### 1.1 في `Backend` (`UserManagement` و`Identity`)
- **`RegistrationApiEndpoints.cs`:** يعرض الأنواع الستة القديمة عند غياب القناة (`L43-51`)، ويمرر فحص التوفر في `/phone/validate` مع إرجاع `409 PhoneNumberAlreadyRegistered` (`L83-88`)، ويحتفظ بـ `POST /recover`، ويفتقد `GET /api/user-management/terms/current`.
- **`UserManagement` Services:** `CompleteRegistrationService.CompleteAsync` ترفض الاستئناف عند `IdentityUserId != null` (`L47-50`)؛ `ChannelAccountTypePolicy` تفترض قناة وحيدة لكل نوع؛ `PostgreSqlUserProfileCreationService` تنشئ صفوفاً تخصصية (`AddSpecializedProfile`)؛ و`PhysicalDocumentStorageService.UploadDocumentAsync` تنشئ `UserProfile` تلقائياً عند غيابه (`DEC-EVO-01.6`).
- **`Identity` Contracts & Services:**
  - [IIdentityRegistrationOtp.cs](../../Hamoola-Backend/Backend/BuildingBlocks/Contracts/Identity/IIdentityRegistrationOtp.cs) يفتقد `InvalidateRegistrationOtpAsync` ويحتوي `GetCurrentVerificationProofAsync` و`PhoneNumberAlreadyRegistered` قبل `OTP` و`HourlyResendLimit`.
  - [IIdentityAccountProvisioning.cs](../../Hamoola-Backend/Backend/BuildingBlocks/Contracts/Identity/IIdentityAccountProvisioning.cs) يفتقد `GetProvisioningStatusAsync`.
  - `IdentityAccountProvisioningService.ProvisionAsync` ينفذ `UserManager.CreateAsync` واستهلاك `VerificationProof` وحفظ `ProvisioningRequest` في نطاقات/سياقات منفصلة لا في معاملة PostgreSQL واحدة (`Q7.1`).
  - [PostgreSqlOtpStore.cs](../../Hamoola-Backend/Backend/Modules/Identity/Infrastructure/PostgreSqlOtpStore.cs#L11) يستخدم قفل `SemaphoreSlim` محلياً لا يكفي عبر نسخ Backend المتعددة، و`identity.otp_send_logs` يفتقد `status` و`reservation_expires_at_utc`.
  - مزود الإرسال الإنتاجي (`Android SMS Gateway` — `Q3.3`) غير موصول بعد في `Identity` (يوجد فقط [DevelopmentLoggingOtpDeliveryProvider.cs](../../Hamoola-Backend/Backend/Modules/Identity/Infrastructure/DevelopmentLoggingOtpDeliveryProvider.cs) للتطوير و[LocalOtpDeliveryProvider.cs](../../Hamoola-Backend/Backend/Modules/Identity/Infrastructure/LocalOtpDeliveryProvider.cs) الرافض خارج التطوير).

### 1.2 في التطبيقات و`WebShared`
- `createUnifiedAuthService.ts` يفترض `mock` عند غياب `VITE_API_MODE`، ولا يرسل `Idempotency-Key`، ويستدعي `/registrations/recover`.
- `MainWeb` ينفذ تسجيلاً محلياً بـ `WebPortal`؛ و`ShipperWeb` يثبّت `CompanyMerchant` و`WebPortal` و`local-test-v1`؛ و`PartnerWeb` يثبّت `TransportOffice` و`WebPortal` و`local-test-v1`؛ و`Mobile` يجمع كلمة المرور قبل `OTP` ويقبل `+966`.

---

## 2. المعمارية المقترحة (`To-Be`) وتوزيع المسؤوليات والخدمات

### 2.1 حدود الوحدات وملكية البيانات
- **`UserManagement` (المالك):** يدير دورة حياة `RegistrationProcess` (الحالات العشر `Q5.1`)، `RegistrationOperation` (`IdempotencyKey`, التوكنات المشفرة، البصمة)، التحقق من الشروط والقنوات (`ChannelAccountTypePolicy`)، إنشاء `UserProfile` الأساسي المجرد (`DEC-EVO-01.3`)، واستئناف الفشل الجزئي (`CompleteAsync`, `RegistrationProfileRetryService`).
- **`Identity` (المساند):** يملك `ApplicationUser`، `OtpChallenge`، `OtpSendLog`، `PhoneLockout`، `VerificationProof`، و`ProvisioningRequest`؛ ينفذ التحقق من الهاتف و`OTP` (الحجز الثلاثي + `pg_advisory_xact_lock`)، ومزود `SMS`، وإنشاء الحساب ضمن معاملة PostgreSQL واحدة عبر `ApplicationIdentityDbContext`.
- **التكامل:** حصراً عبر عقود `BuildingBlocks/Contracts/Identity` دون أي وصول مباشر لجداول الموديول الآخر.

### 2.2 خريطة الخدمات (إعادة استخدام الموجود دون خدمات مكررة)

| الموديول | الخدمة القائمة | التعديل التقني المطلوب (`To-Be`) |
|---|---|---|
| `UserManagement` | `RegistrationApiEndpoints` | إضافة `GET /terms/current`، إزالة `/recover` و`/access/refresh`، حجب `isAvailable`/`409` من `/phone/validate`، ودعم `PreviousRegistrationBindingId` في `POST /registrations` |
| `UserManagement` | `ChannelAccountTypePolicy` و`RegistrationEligibilityService` | دعم القيم الثلاث (`Shipper`, `Driver`, `TransportPartner`) وقنوات (`Mobile`, `WebPlatform`, `PartnerWeb`) |
| `UserManagement` | `StartRegistrationService` | حساب بصمة `Idempotency` شاملة `PreviousRegistrationBindingId`، تنسيق إلغاء المحاولة السابقة وإبطال `OTP` القديم، ثم تنفيذ **المرحلة الأولى `Prepare`** (`PrepareStartOtpChallengeAsync` / `PrepareResendOtpAsync`) تحت قفل `UM:BINDING` (`DB-only`)، وتحرير الأقفال ثم تنفيذ **المرحلة الثانية `Dispatch`** (`DispatchPreparedOtpAsync`) خارج كافة الأقفال والمعاملات |
| `UserManagement` | `CompleteRegistrationService` و`RegistrationProfileRetryService` | تطبيق ضوابط `DEC-EVO-01.4` الثمانية تحت قفل PostgreSQL مشترك، واستدعاء `GetProvisioningStatusAsync` عند التعافي |
| `UserManagement` | `PostgreSqlUserProfileCreationService` و`PhysicalDocumentStorageService` | إزالة `AddSpecializedProfile` و`profile_type` (`DEC-EVO-01.1`, `DEC-EVO-01.3`)، ومنع إنشاء `UserProfile` في التخزين وإرجاع `409`/`404`/`500` (`DEC-EVO-01.6`, `Q6.4`) |
| `Identity` | `IdentityRegistrationOtpService` و`PostgreSqlOtpStore` | فصل التنفيذ الداخلي لـ `Start` و`Resend` إلى `Prepare` (`Tx1`: `Reserved` + `PendingDelivery = 4`) و`Dispatch` (`SMS` خارج الأقفال + `Tx2`: `Succeeded` + `Pending = 0`)، جعل `VerifyOtpAsync` `Idempotent`، كشف `AccountAlreadyExistsAfterOtp` بعد `OTP` فقط، إضافة `InvalidateRegistrationOtpAsync`، واستبدال `SemaphoreSlim` بـ `pg_advisory_xact_lock` |
| `Identity` | `IdentityAccountProvisioningService` | تنفيذ `UserManager.CreateAsync` + استهلاك `VerificationProof` + حفظ `ProvisioningRequest` في **معاملة PostgreSQL واحدة** على `ApplicationIdentityDbContext`، وإضافة `GetProvisioningStatusAsync` |
| `Identity` | `IOtpDeliveryProvider` | إضافة مزود `AndroidSmsGatewayOtpDeliveryProvider` للإنتاج مع مهلة HTTP منضبطة وإرجاع فشل منظم (`Fail-Closed` / `503 DependencyUnavailable`) |

---

## 3. العقود الداخلية وواجهات API المعتمدة

### 3.1 العقود الداخلية (`BuildingBlocks/Contracts/Identity`)
1. **`IIdentityRegistrationOtp`:**
   - إبقاء العمليات الوظيفية المعتمدة: `ValidatePhoneNumberAsync` (تطبيع الصيغة اليمنية فقط دون كشف الوجود)، `StartOtpChallengeAsync`، `VerifyOtpAsync` (Idempotent + إرجاع `AccountAlreadyExistsAfterOtp` بعد نجاح `OTP` فقط)، `ResendOtpAsync`، `GetOtpChallengeStatusAsync`.
   - توسيع العقد بالتنفيذ الثنائي المرحلي (`Q7.1` محفوظ دون تغيير ملكية `Identity`):
     - `PrepareStartOtpChallengeAsync` و`PrepareResendOtpAsync` (تحضير `DB-only` تحت قفل `UM:UM:BINDING` ينشئ `Reserved` + `PendingDelivery = 4` دون استدعاء `SMS`، ويُرجع `IdentityPreparedOtpDelivery` في الذاكرة).
     - `DispatchPreparedOtpAsync` (يستدعي مزود `SMS` خارج جميع الأقفال والمعاملات ثم يثبت `Tx2`).
     - *(تعمل `StartOtpChallengeAsync` و`ResendOtpAsync` كواجهتين تنسيقيتين تحافظان على الدلالة الوظيفية المعتمدة، بينما يستدعي `UserManagement` خطوتي `Prepare` ثم `Dispatch` لضمان تحرير `UM:UM:BINDING` قبل `SMS`).*
   - إضافة: `InvalidateRegistrationOtpAsync(Guid registrationBindingId, CancellationToken)`.
   - الحفاظ على القيم الرقمية الحالية لـ `IdentityOtpChallengeState` (`Pending = 0`, `Expired = 1`, `Locked = 2`, `Verified = 3`)، وإضافة الحالات الداخلية: `PendingDelivery = 4`, `Invalidated = 5`, `DeliveryFailed = 6`.
   - حذف: `GetCurrentVerificationProofAsync` (`Q7.1`).
   - توحيد رمز تجاوز الإرسال: `OtpSendLimitExceeded` بدل `HourlyResendLimit`.
2. **`IIdentityAccountProvisioning`:**
   - إبقاء: `ProvisionAsync(IdentityAccountProvisioningRequest, CancellationToken)`.
   - إضافة: `GetProvisioningStatusAsync(Guid provisioningRequestId, Guid registrationBindingId, CancellationToken)` للاستعلام عند التعافي دون إعادة إنشاء `ApplicationUser`.

### 3.2 واجهات HTTP API (`Q7.2`)
- `GET /api/user-management/account-types` (اختيارياً `?channel=Mobile|WebPlatform|PartnerWeb` أو هيدر `X-Hamoola-Client-Channel`).
- `GET /api/user-management/terms/current` (جلب `termsVersion` الفعالة ونص/مرجع الشروط).
- `POST /api/user-management/registrations/phone/validate` (فحص صحة الصيغة `+967` فقط، دون `isAvailable`).
- `POST /api/user-management/registrations` (يتطلب `IdempotencyKey`، ويدعم `PreviousRegistrationBindingId` + `X-Registration-Access-Token` لتغيير الرقم في `PendingVerification`).
- `POST /api/user-management/registrations/{id}/otp/verify` و`.../otp/resend` و`.../complete` و`GET /api/user-management/registrations/{id}` (تتطلب `X-Registration-Access-Token`، وتُرجع `/complete` `200 OK` أو `IDN:BINDING Accepted` عند `RetryPending`).
- **المسارات المستبعدة نهائياً من `V1`:** `/api/user-management/registrations/recover` و`/access/refresh`.

---

## 4. تدفق التسجيل الكامل وتفاصيل `OTP` ونموذج الحجز الثلاثي (`Q6.3`, `Q7.1`, `Q7.2`)

### 4.1 مخطط تدفق التسجيل وتغيير الرقم والرقم المسجل

```mermaid
sequenceDiagram
    autonumber
    actor User as المستخدم / التطبيق
    participant UM as UserManagement
    participant IDN as Identity (PG)
    participant SMS as Android SMS Gateway

    User->>UM: GET /terms/current
    UM-->>User: 200 OK (termsVersion)
    User->>UM: POST /registrations (IdempotencyKey, PrimaryIntent, FullName, Phone, Terms, [PreviousBindingId])
    alt تغيير رقم من PendingVerification
        UM->>UM: Lock(UM:IDEMPOTENCY, newKey) -> Lock(UM:BINDING, prevBindingId) -> تحقق PendingVerification & AccessToken
        UM->>IDN: InvalidateRegistrationOtpAsync(prevBindingId) (IDN:BINDING, DB-only)
        UM->>UM: إلغاء القديمة (Cancelled) + إنشاء الجديدة (PendingVerification) -> Commit & تحرير UM:IDEMPOTENCY/UM:BINDING
    else بدء تسجيل جديد أو Idempotent Retry
        UM->>UM: Lock(UM:IDEMPOTENCY, idempotencyKey) -> Lock(UM:BINDING, bindingId) -> فحص Idempotency وإنشاء/استرجاع RegistrationProcess
    end
    Note over UM,IDN: المرحلة 1 Prepare (DB-only تحت قفل UM UM:BINDING — دون أي SMS):
    UM->>IDN: PrepareStartOtpChallengeAsync(bindingId, phoneE164) (IDN:OTP_PHONE -> IDN:BINDING: Reserved + PendingDelivery)
    UM->>UM: Commit & تحرير أقفال UM:IDEMPOTENCY/UM:BINDING قبل استدعاء SMS
    Note over IDN,SMS: المرحلة 2 Dispatch (خارج جميع الأقفال والمعاملات — تفصيل 4.2):
    UM->>IDN: DispatchPreparedOtpAsync(preparedDelivery)
    IDN->>SMS: DeliverAsync (20s HTTP Timeout)
    alt فشل SMS أو انتهاء ReservationTtl أو عدم الحسم
        IDN-->>UM: DeliveryFailed (FailedReleased / Reserved حتى 60s)
        UM-->>User: 503 DependencyUnavailable (Fail-Closed — لا تأكيد قبل Succeeded)
    else نجاح SMS
        IDN-->>UM: Tx2 (IDN:OTP_PHONE -> IDN:BINDING): Succeeded + Pending (0)
        UM-->>User: 200 OK (StartRegistrationResponse)
    end
    User->>UM: POST /registrations/{id}/otp/verify (X-Registration-Access-Token, otp)
    UM->>IDN: VerifyOtpAsync (Idempotent)
    alt الرقم مسجل مسبقاً بعد نجاح OTP
        IDN-->>UM: AccountAlreadyExistsAfterOtp (بلا VerificationProof)
        UM->>UM: إغلاق المحاولة (Failed) ومسح بيانات الوصول
        UM-->>User: توجيه إلى تسجيل الدخول
    else رقم غير مسجل ونجح OTP
        IDN-->>UM: VerificationProof
        UM->>UM: تحديث الحالة إلى Verified + حفظ الإثبات مشفراً
        UM-->>User: 200 OK (Verified)
    end
    User->>UM: POST /registrations/{id}/complete (X-Registration-Access-Token, password)
    UM->>IDN: ProvisionAsync (Single PG Transaction: AspNetUsers + VerificationProof + ProvisioningRequest)
    IDN-->>UM: IdentityUserId
    UM->>UM: قفل مشترك -> إنشاء UserProfile أساسي واحد فقط (DEC-EVO-01.3/01.4)
    UM-->>User: 200 OK (Completed) أو IDN:BINDING Accepted (RetryPending)
```

### 4.2 تفاصيل نموذج الحجز الثلاثي لـ `OTP` وفصل الإرسال إلى مرحلتين (`Prepare` و`Dispatch`)
يُنفَّذ هذا النموذج عبر **نسخ Backend المتعددة** بالقيم المعتمدة من مالك المنتج: **`HTTP Timeout` لمزود `Android SMS Gateway` = `20` ثانية** (قيمة أولية قابلة للضبط والتحقق عند ربط البوابة الفعلية)، و**`ReservationTtl` = `60` ثانية**، وبفصل عملية `OTP` إلى **مرحلتين داخليتين** لإغلاق سباق الإلغاء قبل إنشاء `PendingDelivery`:

1. **المرحلة الأولى — `Prepare OTP Delivery` (`DB-only` تحت قفل `UM:UM:BINDING`):**
   - يحصل `UserManagement` على قفل `UM:BINDING` (`UM:BINDING`) (بعد `UM:IDEMPOTENCY` في `Start`/`Change Phone`، أو مباشرةً في `Resend`)، ويتحقق من أن `RegistrationProcess` لا يزال في حالة **`PendingVerification`** وأن `X-Registration-Access-Token` صالح (في `Resend`) أو من الـ `Idempotency` (في `Start`). إذا كانت الحالة `Cancelled` أو غير `PendingVerification`، يرفض الطلب فوراً ولا يستدعي `Identity`.
   - يستدعي `UserManagement` (وهو محتفظ بقفل `UM:UM:BINDING`) عملية `Prepare` داخل `Identity` (`DB-only` — دون أي استدعاء `SMS`):
     - تبدأ معاملة قصيرة (`Tx1`) على `ApplicationIdentityDbContext` وتنفذ `SELECT pg_advisory_xact_lock(@idnOtpPhoneLockKey64)` (`IDN:OTP_PHONE`) ثم `SELECT pg_advisory_xact_lock(@idnBindingLockKey64)` (`IDN:BINDING`) وفق الترتيب العالمي (`IDN:OTP_PHONE → IDN:BINDING`).
     - تُفحص صفوف `identity.otp_send_logs` لهذا الرقم:
       - **تنظيف الحجوزات المنتهية عند الطلب التالي (دون الحاجة إلى `Worker` منفصل):** أي صف في حالة `Reserved` تجاوز `reservation_expires_at_utc <= @nowUtc` دون تأكيد يتحول فوراً تحت قفل `IDN:OTP_PHONE` (`IDN:OTP_PHONE`) إلى `FailedReleased`.
       - **ضمان استبعاد الحجوزات المنتهية من حدود الإرسال:** تُحسب الحدود المعتمدة (`60s` cooldown، `6` رسائل/ساعة، `10` رسائل/24 ساعة) حصراً على الصفوف التي تحقق:
         `status = 'Succeeded' OR (status = 'Reserved' AND reservation_expires_at_utc > @nowUtc)`؛ وبذلك لا تُحتسب أي صفوف `Reserved` منتهية الصلاحية أو `FailedReleased` ضمن حدود الإرسال إطلاقاً حتى قبل تشغيل التنظيف.
     - إذا سمحت الحدود:
       1. يُدرج صف جديد في `identity.otp_send_logs` بحالة **`Reserved`** و`sent_at_utc = @nowUtc` و`reservation_expires_at_utc = @nowUtc + 60s`.
       2. **يُدرج صف تحدٍّ جديد `C_new` في `identity.otp_challenges` مرتبط بـ `registration_binding_id` وبجميع حقوله الإلزامية الحقيقية (`phone_number`, `code_hash`, `hmac_key_version`, `expires_at_utc`, `resend_available_at_utc`) بحالة داخلية غير نشطة `PendingDelivery = 4` (`IsConsumed = false`)**.
       3. **في حالة إعادة الإرسال (`PrepareResendOtpAsync`):** **لا يُمس التحدي السابق الصالح `C_old` (`Pending = 0`) في `Tx1`**؛ يظل `Pending` وقابلاً للتحقق حتى ينجح تأكيد الإرسال الجديد في `Tx2`.
       4. تُغلق معاملة `Identity` (`Tx1`) وتُحرر أقفال `IDN:OTP_PHONE` و`IDN:BINDING`، وتُرجع نتيجة التحضير في الذاكرة (`IdentityPreparedOtpDelivery`؛ دون تخزين رمز `OTP` نصياً في DB أو Logs).
   - يحدّث `UserManagement` حالته عند الحاجة (إنشاء `RegistrationProcess` و`RegistrationOperation` في `Start`) ثم يلتزم (`Commit`) و**يحرر جميع أقفال `UM` (`UM:IDEMPOTENCY`, `UM:BINDING`)** قبل الانتقال إلى المرحلة الثانية.

2. **المرحلة الثانية — `Dispatch OTP Delivery` (خارج جميع الأقفال والمعاملات):**
   - **استدعاء مزود `SMS` خارج أي معاملة أو قفل (`20s HTTP Timeout`):** يُستدعى `IOtpDeliveryProvider.DeliverAsync` (`Android SMS Gateway`) بعد تحرير كافة أقفال `UM` و`Identity` بالكامل.
   - **المعاملة القصيرة الثانية (`Tx2`) — الذرية وحماية انتهاء `ReservationTtl` وحسم النتيجة:**
     - تبدأ معاملة PostgreSQL واحدة على `ApplicationIdentityDbContext` تحت الأقفال المرتبة `IDN:OTP_PHONE` (`IDN:OTP_PHONE`) ثم `IDN:BINDING` (`IDN:BINDING`).
     - **تنظيف استباقي:** تُحوَّل أي حجوزات أخرى منتهية (`status = 'Reserved' AND reservation_expires_at_utc <= @nowUtc`) لنفس الهاتف إلى `FailedReleased`.
     - **عند تأكيد قبول `Android SMS Gateway` للطلب:**
       1. يُحدَّث سجل `otp_send_logs` بشرط الصلاحية الصارم:
          `WHERE id = @id AND status = 'Reserved' AND reservation_expires_at_utc > @nowUtc`
          إلى **`Succeeded`** مع **تحديث `sent_at_utc = @nowUtc`**.
       2. **إذا كان `affectedRows == 0` (انتهت `ReservationTtl` أو حُرِّر مسبقاً إلى `FailedReleased`):**
          - إن كان الحجز ما زال `Reserved` وقد انتهت صلاحيته (`reservation_expires_at_utc <= @nowUtc`)، يُحوَّل إلى **`FailedReleased`**، وإن كان `FailedReleased` يبقى كما هو (يُحظر تماماً إعادة تفعيل `FailedReleased` أو حجز منتهٍ).
          - يُحدَّث `C_new` (إن كان `PendingDelivery`) إلى **`DeliveryFailed = 6`** (`IsConsumed = true`)، **ولا يُفعَّل التحدي ولا يُبطل أي تحدٍّ سابق صالح `C_old`**، وتعود نتيجة فشل (`503 DependencyUnavailable`).
       3. **إذا كان `affectedRows == 1`:** يُفحص صف `C_new` في `identity.otp_challenges` وسائر صفوف `registration_binding_id`:
          - إذا كان `C_new` قد تحول أثناء انتظار `SMS` إلى **`Invalidated = 5`** (بسبب تغيير الرقم) أو وُجد تحدٍّ **`Verified = 3`** لنفس `registration_binding_id`: يُترك سجل `otp_send_logs` على `Succeeded` (لأن البوابة قبلت الرسالة فعلاً فيُحفظ دقة عداد الإرسال)، **ويبقى `C_new` غير نشط (`Invalidated` / `DeliveryFailed`, `IsConsumed = true`) ولا يُفعَّل إلى `Pending`**.
          - إذا ظل `C_new` في حالة `PendingDelivery` ولم يبطل الحجز: يُبطل التحدي السابق `C_old` (إن وُجد في حالة إعادة الإرسال: `State = Invalidated`, `IsConsumed = true`) ويُفعَّل `C_new` من `PendingDelivery` إلى **`Pending = 0`** ذرياً ضمن نفس المعاملة.
       *(ملاحظة `Q3.4`: يُعرَّف `Succeeded` بأنه قبول البوابة لطلب الإرسال، وليس إثبات وصول الرسالة لهاتف المستلم).*
     - **عند الرفض المؤكد من المزود:** يتحول سجل `otp_send_logs` مباشرةً إلى **`FailedReleased`** (`WHERE id = @id AND status = 'Reserved'`)، ويتحول `C_new` من `PendingDelivery` إلى **`DeliveryFailed = 6`** (`IsConsumed = true`)، و**لا يُبطل أي تحدٍّ سابق صالح `C_old`** (`Fail-Closed`)، وتعود `503 DependencyUnavailable`.
     - **سياسة نتيجة `SMS` غير المحسومة (`20s` Timeout أو انقطاع الاتصال وفق `Q6.3`):**
       - يبقى سجل `otp_send_logs` بحالة `Reserved` حتى انتهاء `ReservationTtl` (`60` ثانية) ويُحتسب خلال هذه المدة ضمن حدود الإرسال المعتمدة دون تغيير أي حد (`60s` cooldown، `6/ساعة`، `10/24 ساعة`).
       - يبقى `C_new` بحالة `PendingDelivery` غير قابل للتحقق، ولا يُبطل التحدي السابق `C_old` (إن وُجد).
       - بعد انقضاء `60` ثانية دون تأكيد، يتحول الحجز إلى **`FailedReleased`** عند الطلب التالي تحت `IDN:OTP_PHONE` (`IDN:OTP_PHONE`) ويُستبعد من حدود الإرسال، ويتحول `C_new` إلى `DeliveryFailed`.

3. **معالجة الفشل بين `Prepare` و`Commit` (تنظيف `Reserved` و`PendingDelivery` دون أعمدة إضافية):**
   - إذا نجحت معاملة `Identity` (`Tx1`: حفظ `Reserved` و`PendingDelivery = 4` بنفس الطابع الزمني `@nowUtc` في `sent_at_utc` و`created_at_utc` لنفس `phone_number`)، ثم فشلت معاملة `UserManagement` قبل تثبيت `RegistrationProcess`/`RegistrationOperation` فلم يُنفذ `Dispatch`:
     - عند أول طلب تالٍ لنفس الهاتف تحت قفل `IDN:OTP_PHONE` (`IDN:OTP_PHONE`) وبعد انقضاء `ReservationTtl` (`60s`):
       1. تُحدَّث الحجوزات المنتهية: `WHERE phone_number = @phoneE164 AND status = 'Reserved' AND reservation_expires_at_utc <= @nowUtc` إلى `FailedReleased` مع إرجاع قيم `sent_at_utc` الخاصة بها (`RETURNING sent_at_utc`).
       2. تُحدَّث التحديات المقابلة: `WHERE phone_number = @phoneE164 AND state = PendingDelivery (4) AND created_at_utc = ANY(@expiredSentAtUtcList) AND created_at_utc <= @nowUtc - INTERVAL '60 seconds'` إلى `DeliveryFailed = 6` (`IsConsumed = true, ConsumedAtUtc = @nowUtc`).
     - **عدم الالتباس مع المحاولات والتحديات السابقة:**
       - جميع معاملات `Tx1` لنفس `phone_number` متسلسلة حصراً تحت `pg_advisory_xact_lock(IDN:OTP_PHONE, @phoneKeyHash)`، وتلتزم بختم `sent_at_utc` و`created_at_utc` بقيمة موحدة متزايدة زمنياً داخل `Tx1`؛ فلا يتطابق حجز منتهٍ مع تحدٍّ `PendingDelivery` سارٍ أحدث منه.
       - قيد `state = PendingDelivery (4)` يضمن **عدم المساس إطلاقاً بأي تحدٍّ `Pending (0)` سابق صالح أو `Verified (3)`** للرقم نفسه.

4. **حماية `Idempotency` بعد `Prepare` (دون إرسال `SMS` مكرر أو تأكيد قبل `Succeeded`):**
   - **تكرار `Start` بنفس `IdempotencyKey`:** إذا كان `RegistrationOperation` قد ثبتت بنجاح و`OtpChallenge` نشط (`Pending`)، تُعاد النتيجة المخزنة دون `Prepare` أو `SMS` جديد؛ وإذا كانت النتيجة غير مؤكدة (انقطاع بعد `Prepare` أو فشل `Dispatch`)، يُفحص `GetOtpChallengeStatusAsync`: إن وُجد `Pending` نشط تُعاد بياناته دون إعادة إرسال، وإن لم يوجد (`DeliveryFailed` / `PendingDelivery` منتهٍ) لا تُرجع `200 OK` بل يُعاد `503` أو يُسمح بإعادة الإرسال وفق الحدود المعتمدة.
   - **تكرار `Resend`:** وجود حجز `Reserved` سارٍ (`reservation_expires_at_utc > @nowUtc`) أو `Cooldown (60s)` سارٍ يمنع `PrepareResendOtpAsync` فوراً (`ResendCooldown`)؛ فلا ينشئ تحضيراً مكرراً ولا يرسل `SMS` جديداً.
   - **توقف `Backend` بعد `Prepare` وقبل `Dispatch` / انتهاء الحجز قبل `Dispatch` / نتيجة `SMS` غير محسومة:** لا يُعاد إرسال `SMS` تلقائياً في الخلفية، ولا تُرجع أي استجابة تؤكد إرسال `OTP` قبل تأكيد حالة `Succeeded` في `Tx2`؛ وإن انتهت `ReservationTtl` قبل `Dispatch` يفشل `Tx2` (`affectedRows == 0`) ويتحول السجل إلى `FailedReleased` و`DeliveryFailed` وتعود `503 DependencyUnavailable`.

5. **منع إعادة تفعيل حجز محرَّر (`FailedReleased`) أو منتهي الصلاحية:**
   - يُحظر تحويل `FailedReleased` أو `Reserved` المنتهي الصلاحية إلى `Succeeded` أو `Reserved` مجدداً (عبر الشرط المزدوج `status = 'Reserved' AND reservation_expires_at_utc > @nowUtc`). ولا تُضاف حالة رابعة أو جدول جديد أو `Worker` إضافي.

---

## 5. حدود المعاملات، الأقفال، الاستئناف، والأمن والتشخيص

### 5.1 آلية الأقفال المعتمدة ونطاقاتها (`Lock Namespaces`) ومنع `Deadlocks`
تُعتمد أقفال **`pg_advisory_xact_lock` ذات نطاق المعاملة فقط** (يُمنع استخدام `pg_advisory_lock` ذي نطاق الجلسة أو `SemaphoreSlim` المحلي وحده) بمفاتيح `bigint` حتمية بطول 64 بت محسوبة في طبقة التطبيق عبر **`SHA-256` (أول 8 بايتات بصيغة `Big-Endian`)** بدلاً من `hashtext()`؛ ويُحسب مدخل التجزئة بصيغة `<SCOPE>:<normalized_key>` وفق اسم النطاق المعتمد، ثم تُمرر القيمة كوسيط `bigint` واحد إلى `pg_advisory_xact_lock(bigint)` لضمان ثبات المفاتيح عبر جميع نسخ Backend وإصدارات PostgreSQL، مع توحيد التمثيل القياسي للمدخلات قبل التجزئة:
- **قاعدة اشتقاق المفتاح:** `lockKey64 = Int64FromBigEndian(SHA256(UTF8(scope + ":" + normalized_key))[0..8])`. تُفسَّر البايتات الثمانية الأولى كعدد صحيح موقّع 64 بت بترتيب `Big-Endian` متوافق مع PostgreSQL `bigint`، ويُمرر المفتاح الناتج كوسيط واحد إلى `pg_advisory_xact_lock(bigint)`؛ ولا تُستخدم صيغة `(int, int)` أو `hashtext()`.
- **`UUID` (`registrationBindingId`):** بصيغة `ToString("D").ToLowerInvariant()` (`36` محرفاً بأحرف صغيرة مع الشرطات، UTF-8) في جميع الخدمات.
- **`E.164` (`phoneE164`):** مطبَّع مسبقاً عبر `IIdentityPhoneNumberValidator` إلى `+967XXXXXXXXX` (أرقام ASCII فقط، UTF-8).
- **`idempotencyKey`:** بعد `Trim()` بصيغة UTF-8 الموحدة.
- يجب أن تستخدم جميع نسخ `Backend` أسماء النطاقات والتطبيع والتحويل نفسها؛ لا يجوز لكل خدمة اختيار تمثيل أو خوارزمية مختلفة.

| الوحدة | النطاق (`SCOPE`) | مدخل التطبيع (`normalized_key`) | مفتاح القفل الممرر إلى PostgreSQL | الغرض |
|---|---|---|---|---|
| `UserManagement` | `UM:IDEMPOTENCY` | `idempotencyKey` بعد `Trim()` | `SHA256_Int64("UM:IDEMPOTENCY:" + normalized_key)` | حماية إنشاء/استرجاع `RegistrationOperation` و`RegistrationProcess` ومنع `Idempotency` المكرر |
| `UserManagement` | `UM:BINDING` | `registrationBindingId` بصيغة UUID `D` بأحرف صغيرة | `SHA256_Int64("UM:BINDING:" + normalized_key)` | حماية حالة `RegistrationProcess` أثناء التعديل/الإلغاء/التحقق من `OTP`/الاستكمال والاستئناف (`CompleteAsync` و`RetryService`) |
| `Identity` | `IDN:OTP_PHONE` | `phoneE164` بصيغة `E.164` | `SHA256_Int64("IDN:OTP_PHONE:" + normalized_key)` | حماية حدود الإرسال وتنظيف/حجز `otp_send_logs` على مستوى الهاتف |
| `Identity` | `IDN:BINDING` | `registrationBindingId` بصيغة UUID `D` بأحرف صغيرة | `SHA256_Int64("IDN:BINDING:" + normalized_key)` | المفتاح المشترك داخل `Identity` بين `VerifyOtpAsync` و`InvalidateRegistrationOtpAsync` و`Tx1`/`Tx2` في `StartOtpChallengeAsync`/`ResendOtpAsync` و`ProvisionAsync` و`GetProvisioningStatusAsync` (`Q7.1`) |

- يمكن استخدام `SELECT ... FOR UPDATE` وسيلةً إضافيةً على صف موجود، لكنه لا يحل محل القفل المنطقي `pg_advisory_xact_lock` على `IdempotencyKey` أو `PhoneE164` قبل إنشاء السجل.
- **الترتيب العالمي الصارم للأقفال ومنع `Deadlocks` (`UM:IDEMPOTENCY → UM:BINDING → IDN:OTP_PHONE → IDN:BINDING`):**
  - داخل `UserManagement`: دائماً `UM:IDEMPOTENCY (UM:Idempotency)` ثم `UM:BINDING (UM:RegistrationBinding)`.
  - داخل `Identity`: دائماً `IDN:OTP_PHONE (IDN:OtpPhone)` ثم `IDN:BINDING (IDN:Binding)`.
  - **عبر الوحدتين:** اتجاه الاستدعاء أحادي دائماً (`UserManagement → Identity`)؛ `Identity` لا يستدعي `UserManagement` أبداً ولا يكتسب أقفال `UM:IDEMPOTENCY`/`UM:BINDING`.
  - **تسلسل `Start` و`Resend` و`Change Phone` و`OTP Verify` (تحت الأقفال المرتبة `UM:IDEMPOTENCY → UM:BINDING → IDN:OTP_PHONE → IDN:BINDING`):**
    - **`Start OTP` (تسجيل جديد):** `Lock(UM:IDEMPOTENCY, idempotencyKey) → Lock(UM:BINDING, newBindingId)` ← تحقق `Idempotency` وإنشاء `RegistrationProcess` (`PendingVerification`) ← استدعاء `PrepareStartOtpChallengeAsync` (`IDN:OTP_PHONE → IDN:BINDING`, DB-only) ← `Commit` وتحرير `UM:IDEMPOTENCY, UM:BINDING` ← ثم `DispatchPreparedOtpAsync` خارج كافة الأقفال.
    - **`Resend OTP`:** `Lock(UM:BINDING, bindingId)` ← تحقق `PendingVerification` و`X-Registration-Access-Token` ← استدعاء `PrepareResendOtpAsync` (`IDN:OTP_PHONE → IDN:BINDING`, DB-only) ← `Commit` وتحرير `UM:BINDING` ← ثم `DispatchPreparedOtpAsync` خارج كافة الأقفال.
    - **`Change Phone`:** `Lock(UM:IDEMPOTENCY, newIdempotencyKey) → Lock(UM:BINDING, prevBindingId)` ← تحقق `PendingVerification` و`Token` واختلاف الهاتف ← استدعاء `InvalidateRegistrationOtpAsync(prevBindingId)` (`IDN:BINDING`, DB-only) ← إلغاء القديمة (`Cancelled`) وإنشاء الجديدة (`PendingVerification`) ← `Commit` وتحرير `UM:IDEMPOTENCY, UM:BINDING` ← ثم تحضير `newBindingId` تحت `Lock(UM:BINDING, newBindingId) → PrepareStartOtpChallengeAsync (IDN:OTP_PHONE → IDN:BINDING)` ← `Commit` وتحرير `UM:BINDING` ← ثم `DispatchPreparedOtpAsync` خارج كافة الأقفال. *(لا يُمسك قفلان من `UM:BINDING` معاً، والترتيب دائماً `UM:IDEMPOTENCY → UM:BINDING → IDN:OTP_PHONE → IDN:BINDING`)*.
    - **`OTP Verify`:** يحتفظ `UserManagement` بقفل `UM:BINDING (UM:RegistrationBinding)` أثناء استدعاء `Identity.VerifyOtpAsync` (`IDN:BINDING`, DB-only، مع اعتماد زمن الاستجابة المنخفض كـ **هدف أداء يُقاس أثناء التنفيذ**)، ثم يُحدِّث `RegistrationProcess` (`Verified` أو `Failed`) ويلتزم (`Commit`) قبل تحرير `UM:BINDING`.
  - **لا يُحتفظ بأي قفل أو معاملة أثناء استدعاء `SMS` الخارجي:** في جميع المسارات يُستدعى مزود `SMS` في مرحلة `Dispatch` بعد إغلاق `Tx1` وتحرير كافة أقفال `UM` و`Identity`.
- **في `Identity` (`ProvisionAsync`):** ينفذ `UserManager.CreateAsync` + استهلاك `VerificationProof` + إدراج `ProvisioningRequest` في **معاملة PostgreSQL واحدة** على `ApplicationIdentityDbContext` تحت `IDN:BINDING` (`IDN:BINDING`) (`Q7.1`).

### 5.2 تدفق تغيير رقم الهاتف والتحقق من `OTP` وحماية الإرسال المتزامن (`Mermaid`)

- **إغلاق سباق الإلغاء قبل وبعد `PendingDelivery` (بدون أي تعديل `Schema`):**
  - بالرجوع إلى الكيان الفعلي [OtpChallenge.cs](../../Hamoola-Backend/Backend/Modules/Identity/Domain/Entities/OtpChallenge.cs) وإعداده [OtpChallengeConfiguration.cs](../../Hamoola-Backend/Backend/Modules/Identity/Infrastructure/Configurations/OtpChallengeConfiguration.cs)، فإن عمود `identity.otp_challenges.state` هو `integer` دون قيد `CHECK` في قاعدة البيانات، كما تبقى القيم الرقمية الحالية في `IdentityOtpChallengeState` كما هي دون تغيير (`Pending = 0`, `Expired = 1`, `Locked = 2`, `Verified = 3`)، وتُضاف بعدها القيم الداخلية فقط: **`PendingDelivery = 4`**، **`Invalidated = 5`**، **`DeliveryFailed = 6`**.
  - **إغلاق نافذة السباق قبل `Prepare`:** بما أن `PrepareStartOtpChallengeAsync` و`PrepareResendOtpAsync` يُنفذان تحت قفل `UM:UM:BINDING` وبعد التحقق من أن `RegistrationProcess.Status == PendingVerification`، فإن أي طلب `Start` أو `Resend` قديم يصل بعد إتمام `Change Phone` سيجد العملية `Cancelled` تحت `UM:UM:BINDING` فيُرفض فوراً دون استدعاء `Identity`.
  - **إغلاق نافذة السباق بعد `Prepare` (أثناء `Dispatch`):** بما أن `PendingDelivery = 4` أُنشئ في `Tx1` قبل تحرير `UM:UM:BINDING`، فإن `InvalidateRegistrationOtpAsync(prevBindingId)` يجد دائماً `PendingDelivery` ويحوّله إلى `Invalidated = 5`، فيمتنع `Dispatch` في `Tx2` عن تفعيله إلى `Pending = 0`.
  - **مقترح توسيع عقد `IIdentityRegistrationOtp` (يُرفع لاعتماد مالك المنتج مع الحفاظ على `Q7.1`):**
    - إضافة طرق التحضير والتسليم: `PrepareStartOtpChallengeAsync` و`PrepareResendOtpAsync` و`DispatchPreparedOtpAsync` مع سجل الذاكرة `IdentityPreparedOtpDelivery` (مع إبقاء `StartOtpChallengeAsync` / `ResendOtpAsync` كواجهات تنسيقية داخلية عند الحاجة). يبقى اتجاه التبعية أحادياً (`UserManagement → Identity`) وملكية بيانات `OTP` لـ `Identity` بالكامل وفق `Q7.1`.

```mermaid
sequenceDiagram
    autonumber
    participant UM as UserManagement (NS: UM:IDEMPOTENCY, UM:BINDING)
    participant IDN as Identity (NS: IDN:OTP_PHONE, IDN:BINDING)
    participant SMS as Android SMS Gateway

    Note over UM,IDN: تغيير الرقم (إبطال القديمة تحت UM:IDEMPOTENCY->UM:BINDING->IDN:BINDING ثم تحضير الجديدة تحت UM:BINDING->IDN:OTP_PHONE->IDN:BINDING):
    UM->>UM: TxA: Lock(UM:IDEMPOTENCY, newKey) -> Lock(UM:BINDING, prevBindingId) -> تحقق PendingVerification & Token
    UM->>IDN: InvalidateRegistrationOtpAsync(prevBindingId)
    IDN->>IDN: Tx: Lock(IDN:BINDING, prevBindingId) -> تحديث Pending/PendingDelivery إلى Invalidated (5) -> Commit
    UM->>UM: إلغاء القديمة (Cancelled) + إنشاء الجديدة (PendingVerification) -> Commit (تحرير UM:IDEMPOTENCY, UM:BINDING)

    Note over UM,IDN: المرحلة 1 Prepare (DB-only تحت UM UM:BINDING — ينطبق على Start وResend وNew Binding):
    UM->>UM: TxB: Lock(UM:BINDING, newBindingId) -> تحقق PendingVerification
    UM->>IDN: PrepareStartOtpChallengeAsync(newBindingId, newPhoneE164)
    IDN->>IDN: Tx1: Lock(IDN:OTP_PHONE, newPhone) -> Lock(IDN:BINDING, newBindingId) -> تنظيف المنتهي + Reserved (60s) + PendingDelivery (4) -> Commit
    UM->>UM: Commit (تحرير UM:BINDING — نهاية الأقفال قبل SMS)

    Note over UM,SMS: المرحلة 2 Dispatch (خارج جميع أقفال UM وIdentity):
    UM->>IDN: DispatchPreparedOtpAsync(preparedDelivery)
    IDN->>SMS: DeliverAsync (20s Timeout، خارج أي معاملة/قفل)
    IDN->>IDN: Tx2: Lock(IDN:OTP_PHONE, newPhone) -> Lock(IDN:BINDING, newBindingId) -> تحقق ReservationTtl>now و State==PendingDelivery -> Succeeded + Pending (0) -> Commit
```

- عند `IdentityUserId != null` يُستأنف إنشاء `UserProfile` عبر `CompleteAsync` أو `RegistrationProfileRetryService` (`1, 5, 15, 30, 60` دقيقة، ثم يبقى في `RetryPending`) تحت قفل `UM:BINDING` (`UM:BINDING`).
- إذا كانت نتيجة `ProvisionAsync` غير محسومة، يُستعلم عبر `GetProvisioningStatusAsync` (تحت `IDN:BINDING`) قبل أي إغلاق أو إعادة محاولة (`Q5.3`, `Q7.1`).
- تعالج جميع الحالات العشر في `RegistrationProcess` (`PendingVerification`..`Expired`) وفق `Q5.1` و`DATABASE-DESIGN.md` (`v0.4.0`)، مع إضافة `Expired` إلى `RegistrationProcessStatus` في `EF Core` عند التنفيذ.

### 5.3 الأمن والخصوصية والتشخيص (`Logging`)
- **`X-Registration-Access-Token`:** `32` بايت، صلاحية `30` دقيقة، مخزن مهشماً (`HMACSHA256`) ومشفراً (`AES-GCM`)، يُقارن بزمن ثابت، ولا يُجدد في `V1`.
- **`VerificationProof`:** أحادي الاستخدام، صلاحية `10` دقائق، مربوط بـ `registration_binding_id` و`phone_number_e164`.
- **`Strict Anti-Enumeration`:** عدم كشف وجود الحساب قبل `OTP`، وعدم إرجاع تفاصيل داخلية في أخطاء `500` (`PROFILE_STATE_INCONSISTENT`).
- **ضوابط `Logging`:** تسجيل `RegistrationBindingId`, `ClientChannel`, `PrimaryIntent`, حالة العملية، ورمز الخطأ مع إخفاء الهاتف (`MaskedPhone`)؛ و**حظر تسجيل** رمز `OTP` (خارج `DevelopmentLoggingOtpDeliveryProvider` في بيئة التطوير فقط)، أو كلمة المرور، أو `X-Registration-Access-Token`، أو `VerificationProof`.

### 5.4 مسؤوليات التطبيقات والربط مع Docker و`Migrations`
- تلتزم التطبيقات الخمسة بضوابط `Q7.4` (`Live` إلزامي في الإنتاج، منع التحول الصامت إلى `Mock`، `MainWeb` توجيهي فقط، `Mobile` يجمع كلمة المرور بعد `OTP` وبنطاق `+967`، واستبعاد `/recover` و`/access/refresh`).
- تتصل خدمات `Backend` بقاعدة `hamoola_dev` في Docker (`PostgreSQL 18.7`)؛ ولا ينفذ `Program.cs` الترحيلات تلقائياً، بل تُطبق عبر خطة الترحيلين المستقلين في `DATABASE-DESIGN.md` (`v0.4.0`).

---

## 6. الفجوات والتعارضات المسجلة (دون تعديل الكود)

1. **`RegistrationProcessStatus` في الكود يضم `9` قيم فقط:** يفتقد قيمة `Expired` المعتمدة في `Q5.1` و`ck_registration_processes_valid_status`؛ يلزم إضافتها عند التنفيذ.
2. **فجوة `PostgreSqlOtpStore` و`otp_send_logs`:** استخدام `SemaphoreSlim` المحلي وغياب `pg_advisory_xact_lock` وعمودي `status` و`reservation_expires_at_utc`.
3. **غياب مزود `Android SMS Gateway` الفعلي:** وجود `LocalOtpDeliveryProvider` الرافض خارج التطوير فقط.
4. **عقدا `IIdentityRegistrationOtp` و`IIdentityAccountProvisioning`:** يحتاجان إضافة `InvalidateRegistrationOtpAsync` و`GetProvisioningStatusAsync`، وإضافة `PendingDelivery = 4` و`Invalidated = 5` و`DeliveryFailed = 6` إلى `IdentityOtpChallengeState` (مع بقاء `0..3` دون تغيير، ودون أي تعديل على `Schema` أو `DATABASE-DESIGN.md v0.4.0`)، ومقترح فصل `PrepareStartOtpChallengeAsync` / `PrepareResendOtpAsync` / `DispatchPreparedOtpAsync`، وإزالة `GetCurrentVerificationProofAsync`، وتوحيد `OtpSendLimitExceeded`، وتطبيق المعاملة الواحدة في `ProvisionAsync`.
5. **فجوات `UserManagement` والواجهات:** موثقة بالكامل في القسم (1) وفي `Q7.4`.

---

## 7. القرارات المعتمدة من مالك المنتج (مغلقة في هذه المراجعة)

1. **اعتماد مهلة `OTP` (`Q3.4`, `Q6.3`):** `HTTP Timeout` لمزود `Android SMS Gateway` = **`20` ثانية** (قيمة أولية قابلة للضبط والتحقق عند ربط البوابة الفعلية)، و`ReservationTtl` = **`60` ثانية**، مع تحديث `sent_at_utc` عند تأكيد القبول وذرية معاملة التأكيد وعدم إبطال تحدي `OTP` صالح سابق عند فشل إعادة الإرسال.
2. **اعتماد `pg_advisory_xact_lock` ونطاقات الأقفال المنفصلة:** أقفال ذات نطاق معاملة فقط بمفاتيح حتمية ونطاقات منفصلة (`UM:IDEMPOTENCY/UM:BINDING` في `UserManagement` و`IDN:OTP_PHONE/IDN:BINDING` في `Identity`) لمنع أي تعارض أو `Deadlock` عبر الوحدتين.

---

## 8. سجل التعديلات والاعتمادات

| الإصدار | التاريخ | التعديل | الحالة | المعتمد |
|---|---|---|---|---|
| `0.1.0` | `2026-12-06` | الهيكل الأولي للتصميم التقني | `Draft` | مالك المنتج |
| `0.2.0` | `2026-12-06` | إعداد التصميم التقني الكامل (البنود الـ 14 + نموذج الحجز الثلاثي لـ `OTP` + مخطط التسلسل) | `Draft` | — |
| `0.3.0` | `2026-12-06` | اعتماد مهلة `OTP` (`20s`/`60s`) وذرية التأكيد وتفاصيل `pg_advisory_xact_lock` ومنع تعارض الأقفال بين `UserManagement` و`Identity` | `Draft` | مالك المنتج |
| `0.4.0` | `2026-12-06` | إغلاق فجوة `ReservationTtl`، حل تعارض `OTP Verify` مع تغيير الرقم (`UM:BINDING -> IDN:BINDING`)، فصل `OTP` إلى `Prepare` (تحت `UM:UM:BINDING`) و`Dispatch` (خارج الأقفال) لإغلاق سباق الإلغاء قبل وبعد `PendingDelivery`، توحيد `UUID`/`E.164`، وهدف أداء يُقاس أثناء التنفيذ | `Draft` | مالك المنتج |
| `0.5.1` | `2026-12-08` | مواءمة جميع مواضع الأقفال مع `G3-02`: إزالة مفاتيح `int32` و`Namespace ID` الرقمية، واعتماد `SHA-256`/64-bit `bigint` و`pg_advisory_xact_lock(bigint)` والنطاقات `UM:IDEMPOTENCY → UM:BINDING → IDN:OTP_PHONE → IDN:BINDING` | `Draft — Ready for Final Owner Review` | بانتظار المراجعة النهائية |
| `0.5.0` | `2026-12-06` | توحيد `Prepare`/`Dispatch` في الأقسام `2.2`، `3.1`، `4.1`، `4.2`، `5.1`، `5.2`، وتوثيق تنظيف الفشل بين `Prepare` و`Commit` (`sent_at_utc`/`created_at_utc`) وحماية `Idempotency` بعد `Prepare` | `Draft — Ready for Final Owner Review` | بانتظار الاعتماد النهائي |
