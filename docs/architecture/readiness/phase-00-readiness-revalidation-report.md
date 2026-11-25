# Hamoola Platform — Phase 0: Readiness Revalidation & Baseline Establishing Report
## تقرير التحقق المعماري الشامل وتأسيس خط الأساس لتشغيل وتكرار رحلة المستخدم والإدارة

**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**المرحلة:** Phase 0 — Readiness Revalidation & Baseline Establishing  
**الحالة:** مكتملة بنجاح 100% (Completed & Verified)  
**تاريخ الفحص:** 24 نوفمبر 2026  
**المسار الكنسي للتقرير:** `docs/architecture/readiness/phase-00-readiness-revalidation-report.md`  
**الوثيقة المرجعية:** `docs/architecture/readiness/registration-to-administration-e2e-readiness-plan.md`  
**طبيعة المرحلة:** فحص وتحليل حصري للقراءة فقط (Read-Only Analysis) دون أي تعديل على الكود أو قاعدة البيانات أو إعدادات التشغيل.

---

## 1. خط الأساس الحالي للبيئة والمستودع (Current Environment Baseline)

### 1.1. حالة مستودع Git والفرع النشط
- **الفرع الحالي:** `feature/add-transportresources-support-modules`.
- **حالة شجرة Git:** نظيفة من أي تضاربات برمجية. تم جرد التغييرات غير الملتزم بها (Uncommitted Changes) وهي تشمل ملفات التوثيق المعماري، وملفات موديول `Administration` و `TransportResources` و `Support`، وعقود `BuildingBlocks/Contracts/Verification/`، واختبارات التكامل الجديدة.
- **التوافق مع القواعد:** لا يوجد أي Commit أو Push أو Merge. التغييرات الحالية مصانة ومحمية بالكامل.

### 1.2. بيئة Docker وقاعدة بيانات PostgreSQL
- **حاوية Docker:** `hamoola-dev-pg` (`postgres:17-alpine`) تعمل بصورة صحية وطبيعية (`Up (healthy)`) على المنفذ `0.0.0.0:5434`.
- **قاعدة البيانات:** `hamoola_dev` متصلة ومتاحة.
- **سكيمات قاعدة البيانات:**
  - `identity`: 17 جدولاً (تشمل جداول ASP.NET Core Identity وجداول OTP والجلسات).
  - `user_management`: 14 جدولاً (تشمل العمليات، والملفات الشخصية، والمسودات، والوثائق، واللقطات).
  - `administration`: 9 جداول (تشمل القضايا، والحجوزات، والقرارات، والتدقيق، وسجل العمليات).
- **حالة بيانات الجداول الحالية (Live Tuples):**
  - جداول `user_management.user_profiles` (437 صفاً)، `user_profile_drafts` (161 صفاً)، `profile_documents` (283 صفاً)، `verification_snapshots` (74 صفاً).
  - جداول `administration.verification_cases` (51 صفاً)، `verification_claims` (19 صفاً)، `admin_audit_logs` (39 صفاً).
  - جداول `identity.AspNetUsers` (0 صفوف)، `identity.user_sessions` (0 صفوف)، `identity.otp_challenges` (0 صفوف).
  - **ملاحظة محورية:** صفرية جداول المستخدمين في `identity` تعود إلى أن الاختبارات كانت تعتمد على `InMemoryIdentityUserStore` و `InMemoryOtpStore`، بينما الجداول في PostgreSQL جاهزة تماماً ولم تُمس.

---

## 2. نتائج الفحص والتدقيق التفصيلي حسب المحاور

### 2.1. فحص التخزين والاتصال (Storage & Connectivity)
1. **سلسلة الاتصال:** مطابقة وموحدة في `appsettings.json` و `appsettings.Development.json` (`Host=localhost;Port=5434;Database=hamoola_dev`).
2. **مسار التخزين الفيزيائي:**
   - المسار المعتمد: `C:\Users\shiha\Desktop\HamoolaStorage\identity-documents`.
   - تم التحقق من وجوده وصلاحيته على القرص المحلي (`Test-Path: True`).
   - هيكلية المجلدات تتضمن مجلداً مؤقتاً `temp` ومجلدات نهائية موزعة بنمط الأنواع الخمسة (`driver`, `commercial`, `individual`, إلخ).

### 2.2. فحص دورة حياة الـ OTP ومزود الإرسال
1. **التوليد والتشفير:**
   - التوليد عبر `IOtpGenerator`: يولد 6 أرقام عشوائية ASCII (`0-9`).
   - التجزئة والحفظ: الرمز الخام **لا يُخزن في قاعدة البيانات أبداً**. يتم حساب هضم تشفيري `HMAC-SHA256` عبر الدالة:
     `material = "registration-otp|challengeId|bindingId|phoneNumber|otp"`
     ويُخزن الـ `OtpDigest` و `HmacKeyVersion` فقط.
2. **الصلاحية والمحاولات والحظر:**
   - صلاحية الرمز: 5 دقائق (`OtpLifetime = 5 minutes`).
   - حد المحاولات الفاشلة: 5 محاولات (`MaximumFailedAttempts = 5`).
   - الإقفال: عند تجاوز 5 محاولات فاشلة، تتحول حالة الطلب فوراً إلى `Locked` مع تسجيل حدث `PhoneLockout`.
   - كولداون إعادة الإرسال: 60 ثانية، مع سقف 3 إرسالات إضافية في الساعة.
3. **مزود الإرسال وتسجيل الـ DI:**
   - `LocalOtpDeliveryProvider` مسجل في `IdentityModuleExtensions.cs:191`.
   - الفئة ترمي استثناءً غير مشروط: `throw new InvalidOperationException("No SMS delivery provider is configured...")`.
   - عند رمي الاستثناء، يلتقطه `IdentityRegistrationOtpService` ويرجع `IdentityOtpFailure.DeliveryFailed`، والذي يترجمه موديول المستخدمين إلى `503 Service Unavailable`، مما يمنع استكمال أي تسجيل خارج بيئة الاختبارات الصورية.

### 2.3. فحص استمرارية Identity و UserProfile (Persistence Disconnect)
- **في موديول Identity:**
  - يتم استخدام `InMemoryIdentityUserStore` في `IdentityModuleExtensions.cs`.
  - جداول `identity.AspNetUsers` موجودة في PostgreSQL ولكنها معطلة في DI.
  - فقدان المستخدمين وكلمات مرورهم بالكامل عند إعادة تشغيل خادم `Hamoola.API`.
- **في موديول UserManagement:**
  - `CompleteRegistrationService` يستدعي `UserProfileCreationService` التي تحفظ السجل حصراً في `InMemoryUserProfileStore`.
  - بينما `UserProfileDraftService` يستعلم **مباشرة من جدول PostgreSQL** (`_dbContext.UserProfiles`).
  - **الفجوة القاتلة:** عند محاولة المستخدم طلب مسودته بعد التسجيل يواجه `404 Profile Not Found`، لأن ملفه الشخصي محفوظ في الذاكرة ومفقود في قاعدة البيانات.

### 2.4. فحص الجلسات وإدارة التوكنز (Sessions & Token Lifecycle)
- **مستودع الجلسات:** مسجل كـ `PostgreSqlIdentitySessionStore` ويعمل مباشرة على جدول `identity.user_sessions` وجدول `identity.refresh_tokens`.
- **التحقق من صحة التوكن:**
  - حدث `OnTokenValidated` في JWT يتحقق أولاً من وجود ونشاط الجلسة في `user_sessions`.
  - ثم يتحقق من وجود المستخدم عبر `userManager.FindByIdAsync(userId)`.
  - بسبب وجود المستخدم في الذاكرة والجلسة في قاعدة البيانات، تؤدي أي إعادة تشغيل للتطبيق إلى إبطال كافة التوكنز والجلسات برمز `401 Unauthorized` لأن `userManager` لا يجد المستخدم في الذاكرة بعد الـ Restart.

### 2.5. فحص الإدارة والصلاحيات (Administration & RBAC)
- **طابور المراجعة وحجز التزامن:** مكتمل بنسبة 100% ويعمل مباشرة على سكيما `administration` في PostgreSQL مع فرض ترويسة `X-Claim-Id` وقفل تفاؤلي `concurrency_version`.
- **حسابات المراجعين والمشرفين:**
  - لا توجد أي حسابات مسبقة في النظام.
  - قسم `IdentityAuthorization:RoleAssignments` في ملف `appsettings.Development.json` فارغ تماماً.
  - لا يمكن للمراجع أو المشرف الخارق تسجيل الدخول عبر `POST /api/identity/auth/admin/login` لعدم وجود حساب أو تعيين للأدوار.

### 2.6. فحص التكامل بين Administration و UserManagement
- **العقود المشتركة:** مكتملة في `Hamoola.BuildingBlocks/Contracts/Verification/`.
- **تغذية الطابور:** `UserProfileDraftService.SubmitDraftAsync` يستدعي `IVerificationCaseIngestionService.IngestCaseAsync` تلقائياً وذرياً.
- **الترقية والرفض:** `VerificationPromotionCoordinator` و `DraftActionRequiredCoordinator` منسقان داخلياً في نفس العملية (`AD-030`) ويعملان مباشرة على `UserManagementDbContext`.
- **بث الوثائق واللقطات:** `VerificationSnapshotReader` يتحقق من بصمة `SHA-256` تشفيرياً ويبث الوثائق للمراجع المصرح له.

### 2.7. فحص حالة الاختبارات الحالية
- الحل كاملاً يبنى بنجاح بنسبة 100% (0 Errors).
- نجاح 100% لجميع اختبارات الحل (246/246 اختباراً):
  - `Hamoola.Identity.Tests`: 73/73
  - `Hamoola.UserManagement.Tests`: 99/99
  - `Hamoola.Administration.Tests`: 34/34
  - `Hamoola.Api.IntegrationTests`: 40/40

---

## 3. مصفوفة الفجوات المكتشفة وتأثيرها (Gap Register)

| # | الفجوة المكتشفة | المستوى | الأثر التشغيلي | المرحلة المعالجة |
| :-: | :--- | :---: | :--- | :---: |
| **G-01** | `LocalOtpDeliveryProvider` يرمي خطأ صريحاً لعدم وجود SMS | **حرج (مانع للتسجيل)** | فشل `POST /registrations` فوراً برمز 503. | **Phase 1** |
| **G-02** | `UserProfileCreationService` يكتب في الذاكرة والمسودة تقرأ من PostgreSQL | **حرج (مانع للتوثيق)** | ظهور خطأ `404 Profile Not Found` عند فتح المسودة بعد التسجيل. | **Phase 2** |
| **G-03** | `IUserStore<ApplicationUser>` في الذاكرة بالرغم من وجود جداول PostgreSQL | **حرج (مانع للاستمرارية)** | فقدان المستخدمين وإبطال الجلسات والتوكنز عند إعادة تشغيل السيرفر. | **Phase 2** |
| **G-04** | خلو حسابات المراجعين وقسم `IdentityAuthorization:RoleAssignments` | **حرج (مانع للإدارة)** | استحالة تسجيل الدخول الإداري وحجز القضايا للمراجعة. | **Phase 3** |
| **G-05** | موديول الاتصالات `Communication` غير مفعل | **وظيفي (غير مانع)** | عدم استلام رسائل خارجية عند صدور القرار (الاكتفاء بـ Pull APIs). | مراحل لاحقة |

---

## 4. الملفات المتأثرة في المرحلتين القادمتين (Impacted Files)

### الملفات المستهدفة في المرحلة 1 (Phase 1):
1. إنشاء: `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/DevelopmentLoggingOtpDeliveryProvider.cs`.
2. تعديل: `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/IdentityModuleExtensions.cs` (تسجيل المزود التطويري مشروطاً بـ `environment.IsDevelopment()`).
3. إضافة اختبار وحدة: `Hamoola-Backend/Backend/tests/Hamoola.Identity.Tests/Unit/Features/PhoneVerification/DevelopmentLoggingOtpDeliveryProviderTests.cs`.

### الملفات المستهدفة في المرحلة 2 (Phase 2):
1. تعديل: `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/IdentityModuleExtensions.cs` (تفعيل `identityBuilder.AddEntityFrameworkStores<ApplicationIdentityDbContext>()` وربط `IIdentityPhoneStore` مع PostgreSQL).
2. تعديل: `Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/UserManagementModuleExtensions.cs` (توجيه `IUserProfileStore` والسجلات التخصصية إلى `UserManagementDbContext`).
3. تعديل: `Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Profiles/UserProfileCreationService.cs` (التأكد من الحفظ المباشر في قاعدة البيانات).

---

## 5. معايير القبول للمراحل القادمة (Acceptance Criteria)

### المرحلة 1 (Phase 1 — Dev OTP Delivery):
- `AC-P1-01`: إرسال طلب تسجيل جديد برقم هاتف تنموي والحصول على استجابة `200 OK` مع `RegistrationBindingId`.
- `AC-P1-02`: ظهور رسالة واضحة في سجلات الـ Console تتضمن رقم الهاتف ورمز الـ OTP الصالح ووقت الانتهاء.
- `AC-P1-03`: عدم احتواء استجابة HTTP على رمز الـ OTP إطلاقاً.
- `AC-P1-04`: التحقق من الرمز المدخل بنجاح عبر واجهة التحقق واستصدار `VerificationProof`.
- `AC-P1-05`: بقاء كافة اختبارات Identity السابقة (73/73) ناجحة بنسبة 100%.

### المرحلة 2 (Phase 2 — Persistence Bridge):
- `AC-P2-01`: إنشاء مستخدم الهوية أثناء التسجيل وحفظه في جدول `identity.AspNetUsers` في PostgreSQL.
- `AC-P2-02`: إنشاء الملف الشخصي `UserProfile` وحفظه في جدول `user_management.user_profiles` في PostgreSQL.
- `AC-P2-03`: نجاح استدعاء `GET /api/user-management/profiles/me/draft` للمستخدم المسجل دون أي خطأ 404.
- `AC-P2-04`: إيقاف وإعادة تشغيل خدمة الـ API والتأكد من بقاء بيانات المستخدم والجلسة صالحة وفعالة.
- `AC-P2-05`: اجتياز كافة اختبارات الحل الشاملة (246/246) دون تراجع.

---

## 6. المخاطر والقرارات المرفوعة للمستخدم (Decisions for Approval)

1. **اعتماد آلية الـ Logging لمزود OTP التطويري:**  
   الطباعة المهيكلة في `ILogger` لبيئة `Development` فقط مع الحظر الصارم في بيئة الإنتاج. *(موصى به ومعتمد مبدئياً)*.
2. **اعتماد تفعيل مستودعات PostgreSQL في Phase 2:**  
   ربط `Identity` و `UserManagement` بجداول PostgreSQL القائمة مسبقاً، للقضاء نهائياً على انفصال التخزين وفقدان البيانات عند Restart. *(موصى به بشدة)*.
3. **اعتماد Seeder تطويري لحسابات الإدارة في Phase 3:**  
   إنشاء حساب مراجع تطويري وحساب مشرف خارق تطويري تلقائياً عند الإقلاع في بيئة `Development` فقط وتعيين أدوارهما. *(موصى به)*.

---
*اكتمل تنفيذ وتوثيق Phase 0 بالكامل، ولم يتم إجراء أي تعديل برمجي أو تشغيلي، ونحن بانتظار موافقة المستخدم الصريحة للانتقال إلى المرحلة 1 (Phase 1).*

