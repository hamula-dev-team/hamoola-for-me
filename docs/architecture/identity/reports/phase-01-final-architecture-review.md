# وثيقة المراجعة المعمارية النهائية الشاملة: موديول Identity (المرحلة الأولى)
## Hamoola Platform — Identity Phase 1: Comprehensive Final Architecture Review

**تاريخ التقرير:** 23 نوفمبر 2026  
**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**الموديول:** `Hamoola.Identity`  
**الحالة:** مراجعة معمارية مكتملة وبانتظار الاعتماد النهائي (Final Review Completed - Awaiting Stage Approval)  
**المرجع:** القرارات المعمارية المعتمدة (AD-001 إلى AD-024)، ووثيقة استكشاف المتطلبات [phase-01-requirements-and-decisions.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/identity/reports/phase-01-requirements-and-decisions.md).

---

## 1. ما تم التحقق منه وفحصه في المشروع (Verified Codebase Facts)

1. **بنية ASP.NET Core Identity في PostgreSQL:**
   - جدول `identity.AspNetUsers` هو جدول الدخول الأساسي، وهو مطبق ومهاجر عبر Migration رسمي، ويرتبط برقم الهاتف كـ `UserName` و `PhoneNumber` بصيغة E.164 مع فهرس فريد صارم `UserNameIndex`.
2. **فصل الأدوار الأمنية عن أنواع الحسابات:**
   - جدول `identity.AspNetRoles` و `identity.AspNetUserRoles` يداران لحساب الأدوار الأمنية البرمجية فقط (`VerificationReviewer`, `SystemAdministrator`, `User`)، ولا يحتوي موديول Identity على أي أعمدة تحدد صفة الحساب كـ Driver أو Requester.
3. **واقع مخازن الذاكرة الحية (InMemory Stores):**
   - الكود المصدري يعتمد حالياً في الـ DI على 6 مخازن تعمل بالذاكرة الحية: `InMemoryIdentityUserStore`, `InMemoryIdentitySessionStore`, `InMemoryOtpStore`, `InMemoryVerificationProofStore`, `InMemoryProvisioningRequestStore`, `InMemoryPasswordRecoveryStore`.
   - هذا يجعل الجلسات ورموز التجديد عرضة للفناء فور إعادة تشغيل الخادم، وتأكيد تحويلها إلى PostgreSQL هو جوهر خطة Identity.
4. **عقود التكامل في BuildingBlocks:**
   - واجهة `IIdentityAccountProvisioning` و `IIdentityRegistrationOtp` هما القناتان الوحيدتان للتكامل مع `UserManagement` برباط منطقي `Guid IdentityUserId` دون وجود أي Foreign Keys عابرة للمخططات.

---

## 2. ما كان صحيحاً في التقرير الحالي وما يحتاج إلى تعديل واستكمال

### أ. ما ثبتت صحته في التقرير الحالي:
1. صحة قرار إزالة الكيانين المهجورين `RegistrationSession.cs` و `AccountType.cs` من Identity لمنع الازدواجية وتداخل المسؤوليات مع `UserManagement`.
2. صحة استقلالية الحسابات الخمسة وعدم تضمين أي بيانات وظيفية داخل Identity.
3. صحة تصميم جداول الجلسات `identity.user_sessions` والرموز `identity.refresh_tokens` والتزويد `identity.provisioning_requests`.

### ب. ما تم تصحيحه واستكماله في هذه الجلسة المعمارية:
1. **آلية إبطال الـ Access Tokens الفورية:** تم اعتماد استراتيجية الربط بين `SecurityStamp` والـ Distributed Cache Invalidation لضمان عدم صلاحية التوكنات القديمة دون إرهاق PostgreSQL باستعلام في كل نداء API.
2. **استقلالية قفل الحساب عن حظر الهاتف:** تم الفصل القاطع بين قفل الحساب المؤقت (Account Lockout الناتج عن 5 محاولات كلمة مرور خاطئة) وبين حظر الهاتف (Phone Lockout الناتج عن استنفاد 5 محاولات OTP)، مع منع المهاجم من تعطيل القناة الأساسية بالكامل.
3. **معالجة تضارب التزامن في تدوير الرموز (Grace Period):** إضافة نافذة سماح زمنية ذكية (30 ثانية) لتدوير الـ Refresh Token لمعالجة نداءات الموبايل المتزامنة دون إلغاء الجلسة بالخطأ.
4. **تطهير إثباتات التحقق (Data Sanitization):** تفريغ الرمز المشفر `encrypted_proof = NULL` فور استهلاكه، والاحتفاظ بسجل التدقيق الرقمي `proof_digest` فقط.
5. **صلابة تفرد رقم الهاتف:** تأكيد منع إنشاء أي حساب مكرر برقم هاتف مسجل مسبقاً حتى لو كان الحساب القديم معطلاً إدارياً.

---

## 3. القرارات المعمارية والأمنية المعتمدة نهائياً للمرحلة الأولى

| # | الموضوع المعماري | القرار والضوابط المعتمدة |
|---|---|---|
| **1** | **إبطال الجلسات عند تغيير كلمة المرور** | إلغاء فوري لكافة جلسات المستخدم و Refresh Tokens (بما فيها الجلسة الحالية)، وتحديث `SecurityStamp` ونشر إشارة إبطال الكاش فوراً، وإلزام المستخدم بتسجيل الدخول بكلمة المرور الجديدة. |
| **2** | **حظر الهاتف المتصاعد (OTP)** | 5 محاولات فاشلة لكل تحدي، ثم حظر مؤقت لرقم الهاتف لمدة 15 دقيقة يتصاعد تدريجياً، مع تطبيقه في الـ Backend على مستوى الرقم كاملاً، وعدم تصفير العداد بطلب رمز جديد. |
| **3** | **فصل قفل الحساب وفك القفل** | قفل مؤقت للحساب لمدة 15 دقيقة بعد 5 محاولات كلمة مرور خاطئة، ويُفك فورياً إذا أثبت المستخدم ملكية هاتفه بنجاح عبر OTP، مع عدم تأثير حظر الهاتف على إمكانية الدخول بكلمة المرور بعد انقضاء مدة القفل. |
| **4** | **تدوير الرموز ونافذة السماح (Grace Period)** | تدوير ذري للـ Refresh Token، مع نافذة سماح قابلة للتهيئة (30 ثانية) لإعادة إرسال نفس الرمز الجديد عند حدوث سباق شبكة متزامن، واعتبار أي محاولة بعد النافذة اختراقاً يلغي كامل الـ Token Family والجلسة. |
| **5** | **دورة حياة إثبات التحقق المشفر** | وسم الإثبات كـ `IsConsumed = true` فور استخدامه وتفريغ النص المشفر (`encrypted_proof = NULL`) لمنع إعادة الاستخدام، وحفظ سجل التدقيق، وحظر حذفه قبل اكتمال التزويد. |
| **6** | **تفرد رقم الهاتف عالمياً** | رقم الهاتف E.164 فريد قطعياً في Identity؛ يُحظر تكراره أو تحريره تلقائياً حتى لو كان الحساب معطلاً إدارياً، وتتم إضافة أنشطة الحسابات الأخرى عبر `UserManagement`. |

---

## 4. التصميم النهائي المعتمد لقاعدة البيانات والجداول (Target PostgreSQL Schema)

```mermaid
erDiagram
    identity_AspNetUsers ||--o{ identity_user_sessions : "1:N (Persistent Sessions)"
    identity_user_sessions ||--o{ identity_refresh_tokens : "1:N (Token Family)"
    identity_AspNetUsers ||--o{ identity_provisioning_requests : "1:N (Idempotent Provisioning)"
    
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
        bytea encrypted_proof "Nullable after consumption"
        varchar proof_digest
        varchar key_version
        boolean is_consumed
        timestamptz expires_at_utc
        timestamptz consumed_at_utc
        timestamptz created_at_utc
    }

    identity_provisioning_requests {
        uuid provisioning_request_id PK
        uuid registration_binding_id UK
        uuid identity_user_id FK
        bytea request_fingerprint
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
        uuid replaced_by_token_id "Nullable - for Grace Period"
        boolean is_revoked
        timestamptz created_at_utc
        timestamptz expires_at_utc
        timestamptz revoked_at_utc
    }
```

---

## 5. تقييم الجاهزية المعمارية للاعتماد (Readiness Assessment)

- **وضوح المتطلبات:** 100% (تم حسم كافة آليات الإلغاء، التدوير، القفل، وتفرد الهاتف).
- **التوافق مع الـ ADRs:** متطابق تماماً مع AD-001 حتى AD-024، ومع سياسة مسؤوليات الـ Backend الحصرية.
- **سلامة عقود التكامل:** العقود مع `UserManagement` محددة ونظيفة وعابرة للموديولات عبر `BuildingBlocks`.
- **الحكم المعماري:** **المرحلة الأولى جاهزة تماماً للاعتماد الصريح للانتقال إلى التنفيذ الفعلي في الكود وقاعدة البيانات.**

---

*(تم إعداد وثيقة المراجعة الشاملة بالكامل دون تعديل أي ملف في كود المشروع؛ والعمل متوقف بانتظار مراجعتكم واعتمادكم النهائي).*
