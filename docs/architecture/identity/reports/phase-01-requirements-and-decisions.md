# تقرير استكشاف متطلبات وقرارات المرحلة الأولى لموديول Identity
## Hamoola Platform — Identity Phase 1: Requirements & Architectural Discovery Report

**تاريخ الإعداد:** 23 نوفمبر 2026  
**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**الموديول:** `Hamoola.Identity`  
**الحالة:** تقرير استكشاف معتمد للجلسة وبانتظار المراجعة والموافقة الصريحة للانتقال للتنفيذ (Awaiting Approval)  
**المرجع:** القرارات المعمارية المعتمدة (AD-001 إلى AD-024) وخطة التنفيذ [implementation-plan.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/identity/implementation-plan.md).

---

## 1. نطاق المرحلة الأولى النهائي (Phase 1 Final Scope)

تركز **المرحلة الأولى من خطة Identity** حصراً على:
1. **تنظيف وتطهير بنية الكيانات وسياق DbContext:**
   - إزالة الكيانات والـ Enums المهجورة من Identity (`RegistrationSession.cs` و `AccountType.cs`) لتفادي أي ازدواجية أو خلط بالمسؤوليات مع `UserManagement`.
2. **تجهيز وتصميم كيانات وتكوينات الجداول المستديمة في PostgreSQL (سكيما `identity`):**
   - كيان وتكوين `OtpChallenge` وتتبع محاولات التحقق وحظر الهاتف المتصاعد.
   - كيان وتكوين `VerificationProof` لحفظ إثباتات التحقق المشفرة بالـ AES-GCM.
   - كيان وتكوين `ProvisioningRequest` لضمان عدم تكرار إنشاء الحسابات والتعافي (AD-022).
   - كيان وتكوين `UserSession` لتتبع جلسات الأجهزة النشطة والتعامل مع انتهاء الجلسات.
   - كيان وتكوين `RefreshToken` لإدارة سلاسل التدوير (Token Family) والكشف عن التوكنات المسروقة.
3. **حصر العمل المعماري والبرمجي داخل حدود موديول Identity فقط**، دون تعديل أي ملف في Flutter أو نقل أي مسؤوليات لـ `UserManagement`.

---

## 2. القرارات المعمارية المعتمدة خلال جلسة الاستكشاف (Approved Decisions)

تم التوصل إلى القرارات المعمارية والأمنية التالية واعتمادها رسمياً خلال جلسة الاستجواب:

### القرار 1: الإلغاء الشامل للجلسات والتوكنات عند تغيير كلمة المرور (Session Invalidation on Password Change)
- **القرار المعتمد:** عند نجاح تغيير كلمة المرور (`Change Password`)، يتم **إلغاء جميع جلسات المستخدم النشطة وجميع Refresh Tokens على مختلف أجهزته فوراً وبشكل موثوق**، بما في ذلك الجلسة الحالية التي تم تغيير كلمة المرور من خلالها.
- **الضوابط الأمنية:**
  1. لا يمكن استخدام أي Refresh Token سابق للحصول على Access Token جديد.
  2. يُلزم المستخدم بتسجيل الدخول مجدداً باستخدام كلمة المرور الجديدة.
  3. يتم التحقق في طبقة الحماية من صلاحية الجلسة المرتبطة بالـ Access Token الحالي عبر فحص `IsSessionActive` في قاعدة البيانات لضمان عدم بقاء أي توكن صالحاً للعمل بعد تغيير كلمة المرور.

### القرار 2: سياسة حظر الهاتف المتصاعد عند استنفاد محاولات OTP (Progressive Phone Lockout on OTP Failures)
- **القرار المعتمد:** تطبيق **حظر مؤقت متصاعد على رقم الهاتف** بعد استنفاد 5 محاولات تحقق فاشلة لكل تحدي OTP.
- **الضوابط الأمنية:**
  1. يُسمح بـ 5 محاولات تحقق فاشلة لكل تحدي OTP.
  2. بعد استنفاد المحاولات الخمس، يُحظر طلب أو التحقق من أي OTP لرقم الهاتف لمدة **15 دقيقة مبدئياً**.
  3. عند تكرار الاستنفاد، تتصاعد مدة الحظر تدريجياً وفق سياسة محددة قابلة للتهيئة.
  4. يشمل الحظر كافة تحديات OTP المرتبطة برقم الهاتف وليس التحدي الحالي فقط.
  5. يُفرض الحظر ويسجل في الـ Backend ولا يؤدي طلب رمز جديد إلى تصفير العداد أو تجاوز الحظر.

### القرار 3: إجراءات الكشف عن سرقة رموز التجديد (Token Family Invalidation on Reuse Detection)
- **القرار المعتمد:** عند اكتشاف محاولة إعادة استخدام رمز تجديد (`Refresh Token`) سبق إلغاؤه أو تدويره:
  1. **إلغاء جلسة الجهاز المعنية فوراً وبشكل ذري.**
  2. **إلغاء جميع Refresh Tokens التابعة لنفس عائلة التوكنات (`Token Family`) بالكامل**، بحيث لا يمكن استخدام أي رمز من السلسلة.
  3. تسجيل الحادثة كحدث أمني مع حفظ معلومات الجلسة، معرّف الجهاز، وتوقيت الاكتشاف.
  4. إجبار المستخدم على تسجيل الدخول مجدداً على الجهاز المتأثر فقط.
  5. **عدم إلغاء جلسات الأجهزة الأخرى تلقائياً**؛ لعدم ثبوت اختراق الحساب بالكامل على باقي الأجهزة، ومنعاً لإزعاج المستخدم على أجهزته الآمنة.

### القرار 4: سياسة قفل الحساب عند تكرار إدخال كلمة المرور وفك القفل (Account Lockout Policy)
- **القرار المعتمد:**
  1. قفل الحساب مؤقتاً لمدة **15 دقيقة** بعد 5 محاولات فاشلة لإدخال كلمة المرور.
  2. **السماح بفك القفل فوراً** بمجرد إثبات المستخدم لملكية رقم هاتفه من خلال إكمال التحقق من OTP بنجاح (عبر مسار استعادة كلمة المرور أو إعادة التحقق).
  3. طلب الـ OTP وحده لا يفك القفل؛ بل يشترط إكمال التحقق الصحيح من الرمز.
  4. تسجيل محاولات الدخول الفاشلة وأوقات القفل بدقة في قاعدة البيانات.
  5. عدم اعتماد قفل دائم تلقائي للحساب لمجرد إدخال كلمات مرور خاطئة.
  6. **استقلالية السياسات:** قفل الحساب مستقل تماماً عن حظر رقم الهاتف الناتج عن استنفاد OTP؛ فلكل منهما مساره الأمني المستقل.

---

## 3. تصميم المكونات والجداول المطلوبة للمرحلة الأولى (PostgreSQL Target Schema)

تستكمل وتعرف الجداول التالية ضمن سياق `ApplicationIdentityDbContext` في المخطط `identity`:

```mermaid
erDiagram
    identity_AspNetUsers ||--o{ identity_user_sessions : "1:N"
    identity_user_sessions ||--o{ identity_refresh_tokens : "1:N (Token Family)"
    identity_AspNetUsers ||--o{ identity_provisioning_requests : "1:N (Idempotent)"
    
    identity_otp_challenges {
        uuid id PK
        varchar phone_number
        varchar code_hash
        timestamptz expires_at_utc
        int attempt_count
        boolean is_consumed
        timestamptz consumed_at_utc
        timestamptz created_at_utc
    }

    identity_phone_lockouts {
        varchar phone_number PK
        int lockout_level
        timestamptz locked_until_utc
        timestamptz created_at_utc
        timestamptz updated_at_utc
    }

    identity_verification_proofs {
        uuid id PK
        uuid registration_binding_id UK
        varchar phone_number_e164
        bytea encrypted_proof
        varchar proof_digest
        varchar key_version
        timestamptz expires_at_utc
        timestamptz consumed_at_utc
        timestamptz created_at_utc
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
        varchar user_agent
        boolean is_active
        timestamptz created_at_utc
        timestamptz expires_at_utc
        timestamptz revoked_at_utc
        varchar revoke_reason
    }

    identity_refresh_tokens {
        uuid id PK
        uuid session_id FK
        bytea token_hash UK
        uuid token_family_id
        boolean is_revoked
        timestamptz created_at_utc
        timestamptz expires_at_utc
        timestamptz revoked_at_utc
    }
```

### التفاصيل الهندسية للجداول:
1. **`identity.otp_challenges`:** لتتبع محاولات OTP لكل عملية وفحص الصلاحية والاستهلاك الفوري لمنع هجمات Replay.
2. **`identity.phone_lockouts`:** جدول خفيف وسريع الفهرسة لتتبع حظر الهواتف المتصاعد (15 دقيقة، 30 دقيقة، إلخ) ومنع إصدار رموز للهواتف المحظورة.
3. **`identity.verification_proofs`:** لحفظ الإثباتات المشفرة وربطها برقم الهاتف و `registration_binding_id`.
4. **`identity.provisioning_requests`:** لتحقيق متطلب AD-022 في منع إنشاء حسابات مكررة (Idempotent Replay).
5. **`identity.user_sessions`:** لحفظ الجلسات النشطة، مع عمود `is_active` و `revoked_at_utc` و `revoke_reason`.
6. **`identity.refresh_tokens`:** لإدارة التوكنات المشفرة مع فهرس على `token_family_id` لتمكين الإلغاء الشامل للعائلة فور اكتشاف التكرار.

---

## 4. الملفات المتوقع تعديلها وإنشاؤها في المرحلة الأولى

### أ. ملفات سيتم حذفها (Cleanup):
- `Hamoola-Backend/Backend/Modules/Identity/Domain/Entities/RegistrationSession.cs`
- `Hamoola-Backend/Backend/Modules/Identity/Domain/Enums/AccountType.cs`

### ب. ملفات سيتم إنشاؤها (Domain Entities & Configurations):
- `Hamoola-Backend/Backend/Modules/Identity/Domain/Entities/UserSessionEntity.cs`
- `Hamoola-Backend/Backend/Modules/Identity/Domain/Entities/RefreshTokenEntity.cs`
- `Hamoola-Backend/Backend/Modules/Identity/Domain/Entities/ProvisioningRequestEntity.cs`
- `Hamoola-Backend/Backend/Modules/Identity/Domain/Entities/VerificationProofEntity.cs`
- `Hamoola-Backend/Backend/Modules/Identity/Domain/Entities/PhoneLockoutEntity.cs`
- مجلد التكوينات: `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/Configurations/*` (فصل تكوين كل جدول في كلاس مستقل يطبق `IEntityTypeConfiguration<T>`).

### ج. ملفات سيتم تعديلها:
- `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/ApplicationIdentityDbContext.cs` (إزالة الـ DbSet المهجور وإضافة الـ DbSets الجديدة واستدعاء التكوينات عبر `ApplyConfigurationsFromAssembly`).

---

## 5. الاعتماديات والمخاطر ومعايير القبول

### أ. الاعتماديات:
- لا توجد أي اعتماديات خارجية أو موديولية تعيق المرحلة الأولى؛ فالعمل يقتصر على تنظيف الكيانات وتجهيز الـ DbContext داخل موديول Identity حصراً.

### ب. المخاطر وكيفية إدارتها:
- **مخاطر كسر الاختبارات الحالية:** نظراً لأن كود الـ DI الحالي يستخدم كلاسات In-Memory، فإن تعديل Domain و DbContext في المرحلة الأولى دون لمس الـ DI لن يكسر الـ 58 اختباراً القائمة؛ ويتم التأكد من تشغيل `dotnet build` بنجاح 100%.

### ج. معايير القبول (Acceptance Criteria):
1. حذف الكيانات المهجورة دون أي خطأ في البناء (0 Errors, 0 Warnings).
2. اكتمال كود جميع الكيانات والتكوينات الجديدة في C# وفق الأنواع والفهارس المعتمدة في هذا التقرير.
3. جاهزية سياق `ApplicationIdentityDbContext` لتوليد ترحيل قاعدة البيانات (Migration) في المرحلة الثانية.
4. نجاح 100% لاختبارات المعمارية `IdentityArchitectureTests`.

---

## 6. المسائل المتبقية المؤجلة (النقاط المفتوحة)
1. **المدد التصاعدية الدقيقة لحظر الهاتف بعد الـ 15 دقيقة الأولى:** تم اعتماد الـ 15 دقيقة الأولى، بينما تترك مضاعفات المدد اللاحقة قابلة للتهيئة عبر Configuration دون قيد صلب.
2. **سياسة أرشفة وحذف سجلات الجلسات المنتهية:** مؤجلة لحين اعتماد السياسة العامة لحفظ البيانات في المنصة.

---

*(تم إنجاز التقرير الشامل للمرحلة الأولى وحفظه؛ والعمل متوقف تماماً بانتظار مراجعتكم الكريمة وموافقتكم الصريحة للانتقال لتنفيذ خطوات المرحلة الأولى).*
