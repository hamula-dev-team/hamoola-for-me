# تقرير المرحلة الأولى (المحدّث): التحليل المعماري وتصميم قاعدة بيانات موديول Identity
## Phase 1: Identity Database Analysis & Shared Tables Specification (Revision 2)

**التاريخ:** 23 نوفمبر 2026  
**المشروع:** منصة حمولة (`HamoolaPlatform` / `Hamoola-Backend`)  
**الموديول المستهدف:** `Hamoola.Identity`  
**الحالة:** تقرير منقح ومحدث وبانتظار المراجعة (Awaiting Review)  
**المرجع:** وثيقة خطة العمل [implementation-plan.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/database-design/implementation-plan.md) والقرارات المعمارية المعتمدة (AD-001 إلى AD-024).

---

## 1. وصف الوضع الحالي الفعلي لموديول Identity (Current Reality)

بفحص الكود المصدري الفعلي لـ `Identity` في مجلد `Hamoola-Backend/Backend/Modules/Identity`:

### أ. الجداول المطبقة فعلياً في PostgreSQL (`identity` schema):
يطبق الموديول سياق `ApplicationIdentityDbContext` في المخطط `identity` استناداً إلى مكتبة `Microsoft.AspNetCore.Identity.EntityFrameworkCore`. الجداول المنشأة فعلياً عبر Migration الأول (`20261118014331_InitialIdentity`) هي:
1. `identity.AspNetUsers`: جدول المستخدمين الأساسي (يرث من `IdentityUser<Guid>`).
2. `identity.AspNetRoles`: جدول الأدوار النظامية (`IdentityRole<Guid>`).
3. `identity.AspNetUserRoles`: جدول الربط المتعدد بين المستخدمين والأدوار.
4. `identity.AspNetUserClaims`: مطالبات المستخدمين الأمنية.
5. `identity.AspNetRoleClaims`: مطالبات الأدوار الأمنية.
6. `identity.AspNetUserLogins`: تسجيل الدخول عبر موفري الطرف الثالث.
7. `identity.AspNetUserTokens`: التوكنات المؤقتة الخاصة بـ ASP.NET Identity Framework.

### ب. الكيانات المعلقة في الـ DbContext والمخازن في الذاكرة:
1. **الكيانات المعرفة في الـ DbContext وغير المهاجرة إلى قاعدة البيانات:**
   - كيان `OtpChallenge` و `RegistrationSession` معرّفان في كود [ApplicationIdentityDbContext.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Infrastructure/ApplicationIdentityDbContext.cs) كـ `DbSet<OtpChallenge>` و `DbSet<RegistrationSession>`.
   - **الواقع البرمجي:** لا توجد لهما جداول في ملف الـ Migration الأول ولا في `ApplicationIdentityDbContextModelSnapshot`.
2. **المخازن الحية العاملة في الذاكرة (InMemory Stores):**
   - جلسات الدخول والـ Refresh Tokens تدار في الذاكرة عبر `InMemoryIdentitySessionStore.cs`.
   - تحديات الـ OTP تدار عبر `InMemoryOtpStore.cs`.
   - إثباتات التحقق من الهاتف المشفرة تدار عبر `InMemoryVerificationProofStore.cs`.
   - سجلات طلبات التزويد وعدم التكرار تدار عبر `InMemoryProvisioningRequestStore.cs`.

---

## 2. تحليل الكيانات والجداول وتصحيح المفاهيم

### 2.1 وضع `RegistrationSession` الفعلي ودوره (هل يحتاج إلى جدول مستقل؟)
- **التحليل في الكود:** 
  - يوجد كلاس كيان قديم باسم [RegistrationSession.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Domain/Entities/RegistrationSession.cs) داخل موديول `Identity`.
  - **الحقيقة البرمجية:** هذا الكيان **مهجور تماماً وغير مستخدم في أي خدمة داخل موديول Identity**؛ حيث تم نقل دورة إدارة جلسات التسجيل المؤقتة وحمايتها بالكامل إلى موديول `UserManagement` تحت كياني `RegistrationProcess` و `RegistrationOperation` (وفقاً للقرارات المعمارية AD-022).
- **القرار والتبرير المعماري:**
  - **لا يحتاج موديول Identity إلى جدول `RegistrationSessions` مستقل في PostgreSQL**.
  - **التبرير:** وجوده في `Identity` يمثل ازدواجية وتكراراً غير مرغوب فيه (Redundancy) مع جدول `user_management.registration_operations` الذي يملك مفاتيح الجلسة والتوكن المؤقت `X-Registration-Access-Token` وهاش التوكن. لذلك نوصي بحذف `DbSet<RegistrationSession>` من `ApplicationIdentityDbContext` تجنباً لتشتت المسؤوليات.

---

### 2.2 علاقة `provisioning_requests` مع `AspNetUsers` و `registration_binding`
- **التدقيق في الكود الفعلي:**
  - في [ProvisioningContracts.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Application/Features/Provisioning/ProvisioningContracts.cs#L81-L155):
    - يتم فحص السجل عبر المفتاح الأساسي `ProvisioningRequestId`.
    - يسجل الكود: `ProvisioningRequestId`, `RegistrationBindingId`, `IdentityUserId`, `PhoneNumberE164`, `RequestFingerprint`.
- **طبيعة العلاقات (Cardinality):**
  - **مع `RegistrationBinding`:** العلاقة **1:1 منطقياً** لكل محاولة تسجيل ناجحة؛ حيث يولد موديول `UserManagement` معرّف `ProvisioningRequestId` فريداً مرتبطاً بـ `RegistrationBindingId`.
  - **مع `AspNetUsers`:** 
    - **في الحالة الطبيعية:** لكل مستخدم `ApplicationUser` سجل تزويد واحد يوثق لحظة إنشائه الأولي.
    - **لكن لا يجوز فرض قيد فريد (Unique Constraint) مطلق 1:1 صارم في قاعدة البيانات على `identity_user_id`**؛ لأن المستخدم قد يخضع لعمليات تزويد استثنائية أو إدارية مستقبلاً.
    - القيد الفريد المطلوب حتماً هو: `PRIMARY KEY (provisioning_request_id)` و `UNIQUE (registration_binding_id)`.

---

### 2.3 أثر تخزين Sessions و Refresh Tokens في الذاكرة (تمييز الأثر التقني)
من الضروري التمييز بدقة هندسية بين مستويات الفقدان عند انهيار الخادم (Server Crash / Restart):

```mermaid
flowchart TD
    subgraph Permanent["PostgreSQL (identity.AspNetUsers) - دائم وثابت"]
        U["حساب المستخدم (ApplicationUser)<br/>- Id, Phone, PasswordHash, IsEnabled"]
    end

    subgraph Volatile["InMemory (RAM) - متطاير ويفنى بالانهيار"]
        S["جلسات الأجهزة النشطة (UserSessions)"]
        R["رموز التجديد (RefreshTokens)"]
    end

    Crash["انهيار الخادم / إعادة التشغيل"] -.->|لا يتأثر إطلاقاً| Permanent
    Crash -->|يُمحى بالكامل من RAM| Volatile

    Volatile --> Result["الأثر: فقدان الجلسات النشطة فقط<br/>← إجبار المستخدم على تسجيل الدخول مجدداً<br/>← (بدون أي فقدان لبيانات الحساب أو المستخدمين)"]
```

- **ما الذي يُفقد؟** تُفقد الجلسات النشطة وسلاسل رموز التجديد فقط (`RefreshTokens`).
- **ما الأثر الفعلي؟**
  - **لا يوجد أي فقدان لحسابات المستخدمين أو بياناتهم أو كلمات مرورهم**؛ لأنها مثبتة في `identity.AspNetUsers` في PostgreSQL.
  - الأثر ينحصر حصراً في تجربة المستخدم: تنتهي صلاحية جلسة التطبيق فور انتهاء الـ Access Token (خلال 15 دقيقة) وتفشل عملية التجديد الصامت، مما يضطر السائق أو المستخدم إلى **إعادة إدخال كلمة المرور لتسجيل الدخول من جديد**.
- **التوصية:** نقل الجلسات إلى جداول دائمة في PostgreSQL يهدف إلى **استقرار الجلسات ومنع تسجيل الخروج القسري وتتبع الأجهزة المسروقة**، وليس لمنع ضياع الحسابات.

---

### 2.4 الفصل القاطع بين Account Types الخمسة و Security Roles في Identity
يجب الفصل المعماري التام بين مفهومين مختلفين كلياً:

| وجه المقارنة | أنواع الحسابات الوظيفية (Account Types) | الأدوار الأمنية في Identity (Security Roles) |
|---|---|---|
| **التعريف** | الصفة والنشاط التشغيلي والتجاري للمستخدم في المنصة. | الصلاحيات البرمجية والأذونات الأمنية للوصول للـ APIs والوظائف الإدارية. |
| **الأنواع المعتمدة** | 1. `IndividualRequester`<br/>2. `CommercialRequester`<br/>3. `Driver`<br/>4. `TransportOffice`<br/>5. `TransportCompany` | 1. `SystemAdministrator`<br/>2. `VerificationReviewer`<br/>3. `OperationsReviewer`<br/>4. `SupportAgent`<br/>5. `User` (الدور الافتراضي) |
| **مكان التخزين** | تملكها وتديرها جداول `user_management.user_profiles`. | تملكها وتديرها جداول `identity.AspNetRoles` و `AspNetUserRoles`. |
| **الظهور في Identity** | **لا وجود لها في جداول Identity**؛ Identity يجهل تماماً هل المستخدم سائق أم شركة نقل. | مخزنة في جداول `identity.AspNetRoles` وتُحقن في توكن الـ JWT كـ Role Claims. |

---

### 2.5 دورة حياة OTP وتخزين تحدياته (Lifecycle & Security)

```mermaid
stateDiagram-v2
    [*] --> Active: توليد الرمز وتجزئته (Hashing)
    Active --> Active: محاولة فاشلة (زيادة AttemptCount)
    Active --> Locked: تجاوز الحد الأقصى للمحاولات (5 محاولات)
    Active --> Expired: انقضاء المهلة الزمنية (5 دقائق)
    Active --> Consumed: التحقق بنجاح وتوليد إثبات التحقق المشفر

    Locked --> [*]: حظر الهاتف لفترة تهدئة
    Expired --> [*]: تحدٍ ملغى وغير صالح
    Consumed --> [*]: استهلاك فوري ومنع إعادة الاستخدام
```

- **تخزين التحدي:** يُخزن في جدول `identity.otp_challenges` متضمناً: `PhoneNumber`, `CodeHash` (تجزئة SHA-256 للرمز السري لمنع تسريبه)، `ExpiresAtUtc` (صلاحية 5 دقائق)، `AttemptCount`، ومؤشر الاستهلاك `IsConsumed`.
- **حالات انتهاء الصلاحية:** يفقد الرمز صلاحيته تلقائياً بمجرد انقضاء `ExpiresAtUtc <= NOW()`.
- **منع إعادة الاستخدام (Anti-Replay):** بمجرد التحقق بنجاح من الرمز، يتم وسم السجل فوراً كـ `IsConsumed = true` وتسجيل `ConsumedAtUtc`، ويُمنع منعاً باتاً قبول نفس الرمز مرة ثانية.
- **الحماية من الهجمات التخمينية (Brute-Force):** إذا بلغت `AttemptCount >= 5`، يُقفل التحدي ويُلزم المستخدم بانتظار انتهاء فترة التهدئة (Resend Cooldown).

---

### 2.6 سياسة تعدد الأجهزة (Multi-device Sessions)
- **التوجيه المعتمد:** **عدم فرض قيد جهاز نشط واحد للسائق** أو لأي حساب آخر في هذه المرحلة.
- **الوضع المعماري:** تترك مسألة قصر السائق على جهاز واحد أو السماح بعدة أجهزة متزامنة **كنقطة مفتوحة (Open Decision)** دون فرض أي قيد متشدد في تصميم الجداول، مع دعم البنية التحتية لتسجيل معرّف الجهاز `DeviceId` واسمه `DeviceName` في سجلات الجلسة للتمكين المستقبلي.

---

### 2.7 سياسة الاحتفاظ بالبيانات (Data Retention)
- **التوجيه المعتمد:** **عدم اعتماد مهلة 7 أيام** أو أي مهلة محددة لحذف أو أرشفة سجلات `provisioning_requests` أو تحديات الـ OTP.
- تظل سياسة الأرشفة والاحتفاظ بسجلات التزويد والتدقيق **مسألة مفتوحة ومؤجلة** تُبحث لاحقاً بالتنسيق مع السياسات العامة لحفظ البيانات.

---

## 3. تصنيف الجداول النهائي لموديول Identity

```mermaid
erDiagram
    %% جداول ASP.NET Core Identity المطبقة فعلياً في PostgreSQL
    identity_AspNetUsers ||--o{ identity_AspNetUserRoles : "has roles"
    identity_AspNetRoles ||--o{ identity_AspNetUserRoles : "assigned to"
    identity_AspNetUsers ||--o{ identity_AspNetUserClaims : "has claims"
    identity_AspNetRoles ||--o{ identity_AspNetRoleClaims : "has claims"
    identity_AspNetUsers ||--o{ identity_AspNetUserLogins : "external logins"
    identity_AspNetUsers ||--o{ identity_AspNetUserTokens : "framework tokens"

    %% الجداول الدائمة المقترح استكمالها في PostgreSQL
    identity_AspNetUsers ||--o{ identity_user_sessions : "1:N"
    identity_user_sessions ||--o{ identity_refresh_tokens : "1:N"
    identity_AspNetUsers ||--o{ identity_provisioning_requests : "1:N"
    
    identity_otp_challenges {
        uuid id PK
        varchar phone_number
        varchar code_hash
        timestamptz expires_at_utc
        int attempt_count
        boolean is_consumed
        timestamptz consumed_at_utc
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
        boolean is_active
        timestamptz created_at_utc
        timestamptz expires_at_utc
    }

    identity_refresh_tokens {
        uuid id PK
        uuid session_id FK
        bytea token_hash UK
        uuid token_family_id
        boolean is_revoked
        timestamptz expires_at_utc
    }
```

### جدول تفاصيل وتصنيف جداول Identity:

| اسم الجدول في PostgreSQL | الحالة الفعلية | نوع الجدول | الوصف والمسؤولية في دورة السائق والحسابات الأخرى |
|---|---|---|---|
| `identity.AspNetUsers` | **موجود فعلياً ومطبق** | **مشترك للأنواع الخمسة** | يحفظ حساب الدخول، الهاتف E.164، تجزئة كلمة المرور، القفل المؤقت، وتاريخ الإنشاء. |
| `identity.AspNetRoles` | **موجود فعلياً ومطبق** | **مشترك للأنواع الخمسة** | يحفظ الأدوار الأمنية النظامية (`SystemAdministrator`, `VerificationReviewer`, `User`). |
| `identity.AspNetUserRoles` | **موجود فعلياً ومطبق** | **مشترك للأنواع الخمسة** | جدول الربط المتعدد بين المستخدمين والأدوار الأمنية. |
| `identity.AspNetUserClaims` | **موجود فعلياً ومطبق** | **مشترك للأنواع الخمسة** | المطالبات الأمنية الفردية للمستخدمين. |
| `identity.otp_challenges` | **معرف في الكود / يعمل InMemory** | **مشترك للأنواع الخمسة** | حفظ تحديات OTP مجزأة لمنع الاختراق وضبط المحاولات الخمس ومواعيد الانتهاء. |
| `identity.provisioning_requests` | **يعمل InMemory فقط** | **مشترك للأنواع الخمسة** | **تطبيق AD-022:** حفظ بصمة طلب التزويد لضمان منع تكرار إنشاء الحسابات في Identity. |
| `identity.user_sessions` | **يعمل InMemory فقط** | **مشترك للأنواع الخمسة** | تتبع الجلسات النشطة والأجهزة لتمكين تسجيل الخروج والإلغاء الفوري للجلسات. |
| `identity.refresh_tokens` | **يعمل InMemory فقط** | **مشترك للأنواع الخمسة** | إدارة رموز التجديد وسلاسل تدوير التوكنات لمنع استغلال الرموز المسروقة. |
| `RegistrationSessions` *(الملغى)* | **معرف كـ DbSet مهجور** | **غير مطلوب (مستبعد)** | تم استبعاده لتفادي التكرار مع `user_management.registration_operations`. |

---

## 4. قائمة الملفات التي تم فحصها وتحديثها

### أ. الملفات التي تم فحصها:
- [ApplicationIdentityDbContext.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Infrastructure/ApplicationIdentityDbContext.cs)
- [RegistrationSession.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Domain/Entities/RegistrationSession.cs)
- [OtpChallenge.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Domain/Entities/OtpChallenge.cs)
- [AccountType.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Domain/Enums/AccountType.cs)
- [ProvisioningContracts.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Application/Features/Provisioning/ProvisioningContracts.cs)
- [InMemoryProvisioningRequestStore.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Infrastructure/InMemoryProvisioningRequestStore.cs)
- [InMemoryIdentitySessionStore.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Infrastructure/InMemoryIdentitySessionStore.cs)
- [ApplicationIdentityDbContextModelSnapshot.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Infrastructure/Migrations/ApplicationIdentityDbContextModelSnapshot.cs)

### ب. الملفات التي تم تحديثها:
1. تقرير المرحلة الأولى (هذا الملف المنقح): [docs/architecture/database-design/reports/phase-01-identity-analysis.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/database-design/reports/phase-01-identity-analysis.md)
2. خطة العمل المرحلية: [docs/architecture/database-design/implementation-plan.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/database-design/implementation-plan.md) (تحديث الملاحظات).

---

## 5. التوقف الإلزامي وطلب المراجعة (Stage-Gate Hold)

- **حالة المرحلة الأولى:** تم استيفاء الملاحظات السبع بالكامل وتحديث التقرير، وهي بحالة `Awaiting Review`.
- **التزام قاطع:** لم يتم تعديل أي سطر كود مصدري في Backend أو Flutter، ولم تُنشأ أي جداول أو Migrations، ولم تنفذ أي عمليات Git.
- **العمل متوقف تماماً الآن:** بانتظار مراجعتكم الكريمة وموافقتكم الصريحة للانتقال إلى المرحلة الثانية.
