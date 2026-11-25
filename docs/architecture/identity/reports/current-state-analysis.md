# تقرير تحليل الوضع الحالي الشامل لموديول Identity
## Hamoola Platform — Identity Module Current State Technical Audit

**تاريخ التقرير:** 23 نوفمبر 2026  
**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**الموديول:** `Hamoola.Identity`  
**الحالة:** تحليل فني معتمد للوضع الراهن (Technical Audit Report)  
**المرجع:** القرارات المعمارية المعتمدة (AD-001 إلى AD-024).

---

## 1. الملخص التنفيذي (Executive Summary)

تم إجراء فحص برمجي ومعماري دقيق لكافة ملفات موديول `Identity` (طبقات Domain, Application, Infrastructure, APIs, واختبارات الوحدة والتكامل).  
يُعد موديول Identity حجر الزاوية للمصادقة والأمان في منصة Hamoola، وهو مخصص حصراً لـ:
- توثيق هوية المستخدمين، كلمات المرور، والتحقق من أرقام الهواتف عبر OTP.
- إصدار وإدارة جلسات الدخول والتوكنات (JWT Access Tokens & Refresh Tokens).
- توفير واجهة تزويد الحسابات (`IIdentityAccountProvisioning`) المحمية بعدم التكرار (Idempotency).
- إدارة الأدوار الأمنية النظامية (Security Roles).

**الحقيقة الميدانية الأبرز:**  
الموديول يحتوي على بنية ASP.NET Core Identity مهيأة على PostgreSQL في المخطط `identity` عبر Migration سابق، ولكن **تسجيل حقن التبعيات (DI) في [IdentityModuleExtensions.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Infrastructure/IdentityModuleExtensions.cs) يستبدل مخازن قاعدة البيانات بمخازن في الذاكرة الحية (InMemory Stores)** مثل `InMemoryIdentityUserStore` و `InMemoryIdentitySessionStore` و `InMemoryOtpStore` و `InMemoryProvisioningRequestStore`. هذا يجعل الموديول يعمل في بيئة التطوير والاختبارات كـ InMemory كامل، مما يفرض تحويل هذه المخازن إلى PostgreSQL لضمان الاستمرارية الحقيقية.

---

## 2. الوضع الحالي الفعلي لكل طبقة في موديول Identity

### 2.1 طبقة الـ Domain
- **الكيانات الموجودة:**
  - `OtpChallenge.cs`: يمثل تحدي OTP (يحمل الهاتف، الرمز المجزأ، تاريخ الانتهاء، المحاولات الفاشلة، ومؤشر الاستهلاك).
  - `RegistrationSession.cs`: كيان قديم غير مستخدم في التدفقات الحالية.
  - `AccountType.cs`: Enum قديم (ServiceRequester, Driver, TransportOffice) مهجور ولا تشير إليه الخدمات الحديثة.
- **التقييم المعماري:**
  - موديول Identity معزول بالفعل عن مفاهيم الملفات الشخصية.
  - وجود `AccountType` في Domain Identity هو أثر قديم يجب إلغاؤه؛ فالأنواع الخمسة تملكها حصراً طبقة `UserManagement`.

### 2.2 طبقة الـ Infrastructure و DbContext
- **سياق قاعدة البيانات `ApplicationIdentityDbContext`:**
  - يرث من `IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>` في المخطط `identity`.
  - يعرف `DbSet<OtpChallenge>` و `DbSet<RegistrationSession>`.
  - كائن `ApplicationUser` يرث من `IdentityUser<Guid>` ويضيف `CreatedAt` و `IsEnabled` فقط.
- **الجداول الفعلية المطبقة في PostgreSQL عبر Migration:**
  - `identity.AspNetUsers`
  - `identity.AspNetRoles`
  - `identity.AspNetUserRoles`
  - `identity.AspNetUserClaims`
  - `identity.AspNetRoleClaims`
  - `identity.AspNetUserLogins`
  - `identity.AspNetUserTokens`
- **المخازن الحية العاملة في الذاكرة (InMemory):**
  - `InMemoryIdentityUserStore`: يدير المستخدمين بالذاكرة متجاوزاً EF Core!
  - `InMemoryIdentitySessionStore`: يدير الجلسات والـ Refresh Tokens في الذاكرة.
  - `InMemoryOtpStore`: يدير تحديات OTP في الذاكرة.
  - `InMemoryVerificationProofStore`: يدير إثباتات OTP المشفرة في الذاكرة.
  - `InMemoryProvisioningRequestStore`: يدير بصمات تزويد الحسابات ومنع التكرار في الذاكرة.
  - `InMemoryPasswordRecoveryStore`: يدير طلبات استعادة كلمة المرور في الذاكرة.

### 2.3 طبقة الـ Application والميزات (Features)
- **`Authentication`:**
  - يضم `AuthService` المسؤولة عن تسجيل الدخول عبر `LoginRequest` (رقم الهاتف + كلمة المرور)، وتجديد التوكن عبر `RefreshToken`.
  - إصدار JWT Access Token قصير الأجل (15 دقيقة) وتوليد Refresh Token مشفر.
- **`PhoneVerification`:**
  - `IdentityRegistrationOtpService`: ينفذ سياسة OTP الصارمة (توليد 6 أرقام، صلاحية 5 دقائق، 5 محاولات كحد أقصى، فترة تهدئة 60 ثانية لإعادة الإرسال).
  - `VerificationProofService`: يولد إثبات تحقق مشفر (AES-GCM / HMAC) يُمنح لـ UserManagement عند نجاح الـ OTP.
- **`PasswordManagement`:**
  - التحقق من تعقيد كلمة المرور عبر `IdentityPasswordValidator`.
  - تغيير واستعادة كلمة المرور عبر OTP.
- **`AccountSecurity`:**
  - استعلام الجلسات النشطة للمستخدم.
  - إلغاء فوري لجميع الجلسات النشطة (`RevokeAllSessions`).
- **`Provisioning`:**
  - `IdentityAccountProvisioningService`: الخدمة العابرة للموديولات التي تنشئ حساب الدخول `ApplicationUser` بعد التحقق من `VerificationProof`، ومحمية بـ `ProvisioningRequestId` و `RequestFingerprint`.

### 2.4 طبقة الـ APIs ووحدات التحكم
- `AuthController`:
  - `POST /api/identity/auth/login` (تسجيل الدخول وإصدار التوكنات).
  - `POST /api/identity/auth/refresh` (تجديد التوكن وتدويره).
  - `POST /api/identity/auth/logout` (تسجيل الخروج وإلغاء التوكن الحالي).
- `PasswordController`:
  - `POST /api/identity/password/change` (تغيير كلمة المرور للمستخدم الموثق).
  - `POST /api/identity/password/recovery/start` (بدء استعادة كلمة المرور عبر OTP).
  - `POST /api/identity/password/recovery/verify` (التحقق من OTP الاستعادة).
  - `POST /api/identity/password/recovery/complete` (تعيين كلمة المرور الجديدة).
- `AccountSecurityController`:
  - `GET /api/identity/security/sessions` (عرض الجلسات والأجهزة النشطة).
  - `POST /api/identity/security/sessions/revoke-all` (إلغاء كافة الجلسات النشطة فوراً).

### 2.5 تغطية الاختبارات الآلية (Existing Test Suite)
- يمتلك الموديول **58 اختبار وحدة وتكامل آلي** ناجح بنسبة 100% في مشروع `Hamoola.Identity.Tests`:
  - اختبارات الأمان والجلسات: `AuthenticationAndSessionTests.cs` (12 اختباراً).
  - اختبارات الأدوار والصلاحيات: `IdentityRoleAuthorizationTests.cs` (7 اختبارات).
  - اختبارات إدارة كلمات المرور: `PasswordManagementTests.cs` (14 اختباراً).
  - اختبارات التحقق من الهاتف والـ OTP: `RegistrationOtpTests.cs` (13 اختباراً).
  - اختبارات التزويد وعدم التكرار: `IdentityAccountProvisioningTests.cs` (8 اختبارات).
  - اختبارات المعمارية: `IdentityArchitectureTests.cs` (4 اختبارات).

---

## 3. التحليل المعماري للفجوات والتعارضات (Gaps & Inconsistencies)

| # | العنصر | الوضع الفعلي في الكود | الوضع المستهدف والمعتمد | الفجوة المعمارية والحل المطلوب |
|---|---|---|---|---|
| **1** | **تخزين المستخدمين في الـ DI** | `InMemoryIdentityUserStore` مسجل كـ `IUserStore<ApplicationUser>`. | استخدام EF Core و PostgreSQL الحقيقي عبر `AddEntityFrameworkStores<ApplicationIdentityDbContext>()`. | ربط ASP.NET Core Identity مباشرة بـ `ApplicationIdentityDbContext` وإلغاء المخزن المؤقت. |
| **2** | **الجلسات و Refresh Tokens** | تدار في الذاكرة RAM عبر `InMemoryIdentitySessionStore`. | جداول مستديمة في PostgreSQL بسكيما `identity`. | إنشاء جدولي `identity.user_sessions` و `identity.refresh_tokens` لحماية الجلسات من الانقطاع عند إعادة التشغيل. |
| **3** | **تحديات OTP وإثباتات التحقق** | تدار بالذاكرة عبر `InMemoryOtpStore` و `InMemoryVerificationProofStore`. | جداول مستديمة في PostgreSQL بسكيما `identity`. | تفعيل جدول `identity.otp_challenges` وجدول `identity.verification_proofs`. |
| **4** | **سجلات التزويد وعدم التكرار** | تدار بالذاكرة عبر `InMemoryProvisioningRequestStore`. | جدول مستديم `identity.provisioning_requests` في PostgreSQL (**AD-022**). | إنشاء جدول التزويد لحماية عمليات التسجيل والتعافي من الانهيار. |
| **5** | **كيان RegistrationSession المهجور** | معرّف كـ `DbSet` في DbContext دون استخدام فعلي. | مستبعد تماماً؛ لأن جلسات التسجيل تملكها `UserManagement` (**AD-022**). | حذف `DbSet<RegistrationSession>` من DbContext لمنع الازدواجية والالتباس. |
| **6** | **قيد بيئة التشغيل في DI** | كود `IdentityModuleExtensions.cs` يرمي استثناء إذا لم تكن البيئة `Development` أو `Testing`. | دعم بيئات الإنتاج والتشغيل السحابي الحقيقي. | إزالة القيد وتفعيل مخازن PostgreSQL الدائمة. |

---

## 4. التكامل مع الموديولات الأخرى (Integration Contracts)

```mermaid
graph LR
    subgraph Identity["موديول Identity"]
        ID_Core["ApplicationUser & Tokens"]
        ID_OTP["IIdentityRegistrationOtp"]
        ID_Prov["IIdentityAccountProvisioning"]
    end

    subgraph UserManagement["موديول UserManagement"]
        UM_Reg["RegistrationFlow"]
        UM_Prof["UserProfile (Guid IdentityUserId)"]
    end

    subgraph Administration["موديول Administration"]
        AD_Admin["Admin Users (Roles & Claims)"]
    end

    UM_Reg -->|1. إرسال وتحقق OTP| ID_OTP
    UM_Reg -->|2. تزويد الحساب الآمن| ID_Prov
    ID_Prov -.->|إرجاع IdentityUserId| UM_Prof
    Administration -.->|فحص Role Claims في JWT| Identity
```

1. **مع موديول UserManagement:**
   - التكامل يتم حصراً عبر واجهتين مجردتين معرفتين في `BuildingBlocks`:
     1. `IIdentityRegistrationOtp`: لتحديات التحقق من الهاتف وإصدار الـ Proof المشفر.
     2. `IIdentityAccountProvisioning`: لتزويد الحساب وحفظ كلمة المرور وإرجاع `IdentityUserId`.
   - **الربط المنطقي الصارم:** لا يوجد أي Foreign Key في قاعدة البيانات بين `identity.AspNetUsers` وجداول `user_management.user_profiles`؛ بل يُستخدم معرّف الهوية المنطقي `Guid IdentityUserId`.
2. **مع موديول Administration:**
   - يستفيد موديول الإدارة من فحص المطالبات الأمنية (`IdentityRoleNames.VerificationReviewerPolicy`) المحقونة في توكن الـ JWT للتحقق من صلاحية المشرفين في فحص طلبات التوثيق.

---

## 5. مصفوفة القرارات المفتوحة والمخاطر التقنية

1. **سياسة تنظيف وأرشفة الجلسات ورموز التجديد:**
   - الجلسات المنتهية وتحديات OTP المستهلكة تحتاج إلى خدمة تنظيف دورية (`IdentitySessionCleanupService`).
   - **المسألة المفتوحة:** ما هي المدة الزمنية لبقاء الجلسات الملغاة في جدول الأرشيف قبل حذفها؟ (مؤجلة لحين اعتماد سياسة الاحتفاظ العامة).
2. **سياسة تعدد الأجهزة (Multi-device Sessions):**
   - هل يُسمح للسائق أو المستخدم بعدة جلسات متزامنة، أم يُقيد بجهاز نشط واحد؟
   - **المسألة المفتوحة:** تترك مفتوحة دون فرض قيود صلبة على مستوى قاعدة البيانات، مع دعم تسجيل `DeviceId` في الجلسة.
3. **مزود إرسال الرسائل القصيرة (SMS Provider):**
   - يعمل النظام حالياً بـ `LocalOtpDeliveryProvider` (طباعة الرمز في سجلات الخادم Console للبيئة التطويرية).
   - **الاعتمادية المستقبلية:** ربط بوابة SMS حقيقية عند الانتقال لبيئات الإنتاج.

---

*(تم إنجاز تقرير الوضع الراهن بدقة كاملة؛ ليكون الأساس الفني لخطة التنفيذ الشاملة لموديول Identity).*
