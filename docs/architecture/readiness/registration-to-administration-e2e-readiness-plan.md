# Hamoola Platform — Registration-to-Administration End-to-End Readiness & Execution Plan
## خطة المعالجة المعمارية والتشغيلية المتسلسلة لتمكين وتكرار رحلة المستخدم والإدارة الكاملة (E2E)

**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**الموديولات المعنية:** `Identity`, `UserManagement`, `Administration`, `BuildingBlocks`, `Hamoola.API`  
**الحالة:** مقترحة للاعتماد المعماري (Proposed for Architectural Review & Approval)  
**تاريخ الإعداد:** 24 نوفمبر 2026  
**المسار الكنسي:** `docs/architecture/readiness/registration-to-administration-e2e-readiness-plan.md`  
**القرارات المعمارية الحاكمة:** `AD-013`, `AD-014`, `AD-017`, `AD-018`, `AD-020`, `AD-026`, `AD-027`, `AD-028`, `AD-029`, `AD-030`, `POL-ADM-01`  

---

## 1. الملخص التنفيذي (Executive Summary)

أظهر التدقيق الهندسي الشامل لمشروع حمولة وجود فجوات تشغيلية ومعمارية حاسمة تمنع حالياً تنفيذ رحلة متكاملة حية تبدأ من تسجيل مستخدم جديد على واجهات التطبيق وتنتهي بصدور قرار إداري رسمي في موديول الإدارة.

على الرغم من اكتمال كافة اختبارات الوحدات والتكامل الصورية (246/246 اختباراً ناجحاً بنسبة 100%) بفضل استبدال التبعيات في بيئة الاختبار (`HamoolaWebApplicationFactory`)، فإن بيئة التشغيل الحقيقية (`Hamoola.API`) تواجه ثلاثة اختناقات جوهرية:
1. **انقطاع قناة إرسال OTP:** مزود `LocalOtpDeliveryProvider` الافتراضي يرمي استثناءً صريحاً يمنع استكمال التسجيل.
2. **انفصال التخزين بين الذاكرة وقاعدة البيانات (Persistence Disconnect):** عمليتا التسجيل الأولى وإنشاء المستخدم تستخدمان مستودعات الذاكرة المؤقتة (`InMemoryIdentityUserStore` و `InMemoryUserProfileStore`)، بينما تعمل موديولات المسودة والتحقق والإدارة حصرياً ومباشرة على قاعدة بيانات PostgreSQL (`UserManagementDbContext` و `AdministrationDbContext`).
3. **غياب حسابات الإدارة وتعيين الأدوار:** عدم وجود أي حساب مسبق لمراجع (`VerificationReviewer`) أو مشرف خارق (`SuperAdmin`)، مع خلو إعدادات تعيين الأدوار (`IdentityAuthorization:RoleAssignments`).

تهدف هذه الوثيقة إلى وضع **خطة تنفيذية متسلسلة وصارمة، مقسمة إلى 10 مراحل (Phase 0 إلى Phase 9)**، تبدأ بإعادة التحقق وتأسيس خط الأساس، وتمر بمعالجة مزود الـ OTP، وربط استمرارية المستخدمين بقاعدة البيانات، وتجهيز حسابات الإدارة بصورة آمنة، ثم التحقق المتدرج من كل محطة حتى إجراء تجربة حية شاملة وتوثيق تقرير الجاهزية النهائي.

---

## 2. الوضع الحالي المتحقق منه برمجياً (Verified Current State)

| المكون | الحالة الفعلية في الكود | الدليل ومسار الملف |
| :--- | :--- | :--- |
| **قاعدة بيانات PostgreSQL** | الحاوية `hamoola-dev-pg` قيد التشغيل على `localhost:5434`، وكافة السكيمات الثلاث (`identity`, `user_management`, `administration`) موجودة ومرحلة. | `docker ps`, `__EFMigrationsHistory` |
| **مزود خدمة OTP** | مسجل كـ `LocalOtpDeliveryProvider` الذي يرمي `InvalidOperationException` دون توفير بديل لبيئة `Development`. | `Identity/Infrastructure/LocalOtpDeliveryProvider.cs:10` |
| **مستودع مستخدمي الهوية** | مسجل كـ `InMemoryIdentityUserStore` في `IdentityModuleExtensions.cs`. الجداول (`identity.AspNetUsers` إلخ) موجودة في PostgreSQL ولكنها غير مفعلة في DI. | `Identity/Infrastructure/IdentityModuleExtensions.cs:163` |
| **مستودع ملفات المستخدم** | مسجل كـ `InMemoryUserProfileStore` في `UserManagementModuleExtensions.cs`. جدول `user_management.user_profiles` موجود ولكنه غير مرتبط بخدمة `UserProfileCreationService`. | `UserManagement/Infrastructure/UserManagementModuleExtensions.cs:75` |
| **إدارة المسودة والتوثيق** | ترتبط مباشرة بسياق `UserManagementDbContext` في PostgreSQL. | `UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs:32` |
| **طابور الإدارة وقفل التزامن** | ترتبط مباشرة بسياق `AdministrationDbContext` في PostgreSQL وتعتمد ترويسة `X-Claim-Id` وقفل 30 دقيقة. | `Administration/Infrastructure/Services/VerificationClaimService.cs:13` |
| **ترقية السجل ورفض الهوية** | منسقان داخلياً عبر `BuildingBlocks` بمعاملات محلية مستقلة (`AD-030`). | `UserManagement/Infrastructure/Coordinators/` |
| **حسابات المراجعين والأدوار** | خلو قسم `IdentityAuthorization:RoleAssignments` في ملفات `appsettings.json` و `appsettings.Development.json`. | `Hamoola.API/appsettings.Development.json` |
| **موديول الاتصالات الخارجية** | `Hamoola.Communication` مشروع فارغ هيكلياً ولم يتم بناؤه في هذه المرحلة. | `Hamoola-Backend/Backend/Modules/Communication/` |

---

## 3. تحليل الفجوات المعمارية والتشغيلية (Gap Analysis)

```
[التسجيل وإنشاء المستخدم]              [المسودة واللقطات]                  [طابور وقرارات الإدارة]
  POST /registrations                PUT /profiles/me/draft/identity        POST /cases/{id}/claim
           │                                    │                                    │
           ▼                                    ▼                                    ▼
┌───────────────────────┐            ┌───────────────────────┐            ┌───────────────────────┐
│ InMemoryIdentityStore │            │ UserManagementDbContext│            │ AdministrationDbContext│
│ InMemoryProfileStore  │ ──GAP!───> │  (PostgreSQL: 5434)   │ ──OK (BB)─>│  (PostgreSQL: 5434)   │
└───────────────────────┘            └───────────────────────┘            └───────────────────────┘
 (تضيع عند Restart        (يبحث عن UserProfile في              (متكاملة بنجاح عبر
  ولا تراها المسودة)       قاعدة البيانات فلا تجده: 404!)       BuildingBlocks Contracts)
```

### الفجوة 1: انقطاع تسليم رمز التحقق (OTP Delivery Failure)
- **الأثر:** فشل واجهة `POST /api/user-management/registrations` فوراً برمز 503 أو استثناء سيرفر خارج بيئة اختبارات التكامل.
- **التشخيص:** `LocalOtpDeliveryProvider` صُمم لرمي خطأ عمداً عند غياب بوابة SMS خارجية، دون توفير موفر محلي بديل لبيئة التطوير يطبع الرمز في الـ Logs.

### الفجوة 2: الانفصال التخزيني الحرج بين التسجيل والمسودة (Persistence Disconnect)
- **الأثر:** بعد نجاح المستخدم في التسجيل، عند طلبه للمسودة `GET /api/user-management/profiles/me/draft` يواجه خطأ `404 Not Found (User profile not found)`.
- **التشخيص:** `CompleteRegistrationService` يستدعي `UserProfileCreationService` التي تحفظ السجل حصراً في `InMemoryUserProfileStore`، في حين أن `UserProfileDraftService` تستعلم مباشرة من جدول PostgreSQL عبر `_dbContext.UserProfiles`!

### الفجوة 3: فقدان المستخدمين عند إعادة التشغيل (In-Memory Identity Volatility)
- **الأثر:** أي إعادة تشغيل لخدمة `Hamoola.API` تفقد كافة المستخدمين المسجلين وكلمات مرورهم، وتؤدي إلى تعطل الجلسات المحفوظة في قاعدة بيانات PostgreSQL (`identity.user_sessions`).
- **التشخيص:** `IUserStore<ApplicationUser>` مسجل في الذاكرة بالرغم من أن جداول Identity (`AspNetUsers`) مهيأة ومرحلة بالفعل في سكيما `identity` داخل PostgreSQL.

### الفجوة 4: حظر الوصول الإداري واستحالة الحجز (Administrative Lockout)
- **الأثر:** استحالة تنفيذ المراجعة الإدارية الحية لأن مسار `POST /api/identity/auth/admin/login` يرفض أي مستخدم لا يملك دوراً معتمداً، ولا يوجد مستخدم مسبق يحمل دور `VerificationReviewer` أو `SuperAdmin`.
- **التشخيص:** الاعتماد على `ConfiguredIdentityRoleAssignments` المقيد بقسم إعدادات فارغ في ملفات التهيئة.

### الفجوة 5: غياب الإشعارات الخارجية وتأكيد دورة الإخطار
- **الأثر:** لا يتلقى المستخدم أي إشعار فوري (SMS أو Push) بعد صدور قرار الاعتماد أو الرفض.
- **التشخيص:** موديول `Communication` غير مفعل، وتعتمد المنظومة حالياً على نموذج السحب (Pull) عبر استعلام العميل لواجهات `/me` و `/draft`.

---

## 4. التوصيات والقرارات المعمارية (Architectural Recommendations)

1. **اعتماد `DevelopmentLoggingOtpDeliveryProvider` لبيئة التطوير:**
   - تسجيل رمز الـ OTP بوضوح عبر `ILogger<DevelopmentLoggingOtpDeliveryProvider>` بمستوى `Information` محصوراً ببيئة `Development` فقط.
   - حظر تسجيل الرمز في بيئة الإنتاج وحظر إرجاعه في استجابة الـ HTTP.
2. **الربط المباشر لـ `UserManagementDbContext` في خدمة `UserProfileCreationService`:**
   - توجيه حفظ `UserProfile` والسجلات التخصصية إلى `UserManagementDbContext` في قاعدة بيانات PostgreSQL، لضمان اتساق البيانات مع `UserProfileDraftService` و `VerificationPromotionCoordinator`.
3. **تفعيل مستودع PostgreSQL لـ Identity عبر `AddEntityFrameworkStores`:**
   - الاستفادة من الجداول الموجودة مسبقاً في سكيما `identity` (`AspNetUsers`, `AspNetRoles`, `AspNetUserRoles`).
   - استبدال `InMemoryIdentityUserStore` بتخزين EF Core القياسي، مع توفير تطبيق PostgreSQL لـ `IIdentityPhoneStore` للتحقق من فرادة رقم الهاتف وحجزه.
4. **تأسيس آلية تمهيد آمنة لحسابات الإدارة (Safe Administrative Bootstrap):**
   - إنشاء سكربت تهيئة أولي لبيئة التطوير (`Development Seed`) ينشئ حساب مراجع (`reviewer_dev`) وحساب مشرف خارق (`superadmin_dev`) بأرقام هواتف تطويرية محددة.
   - تهيئة قسم `IdentityAuthorization:RoleAssignments` في `appsettings.Development.json` لربط هذه الهويات بالأدوار المقابلة.

---

## 5. المراحل التنفيذية المتسلسلة (Phased Execution Plan)

---

### المرحلة 0: إعادة التحقق وتأسيس خط الأساس
### (Phase 0 — Readiness Revalidation & Baseline Establishing)
**الحالة:** مكتملة بنجاح 100% (Completed & Verified) — انظر تقرير الفحص التفصيلي: [phase-00-readiness-revalidation-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-00-readiness-revalidation-report.md)

#### الهدف
التحقق الدقيق من سلامة كافة مكونات البيئة والكود، وتوثيق خط الأساس وضمان نظافة فرع العمل وعدم وجود تضاربات مسبقة.

#### الملفات والمكونات المعنية
- `git status`, `git branch`
- حاوية Docker: `hamoola-dev-pg` (Port 5434)
- مسار التخزين: `C:\Users\shiha\Desktop\HamoolaStorage\identity-documents`

#### الإجراءات والتحقق
1. التحقق من نظافة شجرة Git وحصر التغييرات غير الملتزم بها (Uncommitted Changes).
2. فحص اتصال PostgreSQL وصحة السكيمات الثلاث (`identity`, `user_management`, `administration`).
3. التأكد من صلاحيات القراءة والكتابة على مجلد التخزين المؤقت والنهائي.
4. تشغيل بناء الحل بالكامل للتحقق من سلامة البناء (Build: 0 Errors).

#### معايير القبول (Acceptance Criteria)
- `AC-P0-01`: قاعدة البيانات متصلة وجداول السكيمات الثلاث متاحة بنسبة 100%.
- `AC-P0-02`: شجرة Git مفحوصة ومؤمنة، وبناء المشروع خالٍ تماماً من أي أخطاء.

---

### المرحلة 1: موفر رمز التحقق لبيئة التطوير
### (Phase 1 — Development OTP Delivery Provider)
**الحالة:** مكتملة بنجاح 100% (Completed & Verified) — انظر تقرير الفحص التفصيلي: [phase-01-dev-otp-delivery-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-01-dev-otp-delivery-report.md)

#### الهدف
تمكين المطور من الحصول على رمز الـ OTP أثناء الاختبارات المحلية الحية دون الحاجة إلى بوابة رسائل قصيرة SMS مدفوعة أو كسر القواعد الأمنية.

#### المشكلة المعالجة
فشل `LocalOtpDeliveryProvider` واستحالة تجاوز خطوة التسجيل الأولى.

#### التغييرات المطلوبة
1. إنشاء فئة `DevelopmentLoggingOtpDeliveryProvider` تنفذ `IOtpDeliveryProvider`.
2. استخدام `ILogger` لطباعة رسالة مهيكلة تتضمن رقم الهاتف ورمز الـ OTP ووقت الانتهاء بصيغة واضحة لبيئة `Development`.
3. تعديل تسجيل التبعيات في `IdentityModuleExtensions.cs`:
   - إذا كانت البيئة `Development`: تسجيل `DevelopmentLoggingOtpDeliveryProvider`.
   - في بيئة `Testing`: استمرار عمل المزودات الصورية الخاصة باختبارات التكامل.
   - في بيئات التشغيل الأخرى: الإبقاء على الحظر حتى ربط المزود التجاري.

#### القيود والضوابط الأمنية
- حظر إرجاع رمز الـ OTP في استجابة الـ HTTP (`ApiResponse`).
- الحفاظ الصارم على قيود التوليد (صلاحية 5 دقائق، حد أقصى للمحاولات، ومحددات المعدل Rate Limits).
- عدم استخدام أي رمز ثابت (Hardcoded OTP).

#### معايير القبول (Acceptance Criteria)
- `AC-P1-01`: عند إرسال طلب تسجيل جديد في بيئة التطوير، ينجح الطلب برمز `200 OK` ويظهر رمز الـ OTP في سجلات الـ Console.
- `AC-P1-02`: لا يحتوي رد الـ API على رمز الـ OTP، وتظل الحقول التشفيرية (`code_hash`) محفوظة في قاعدة البيانات.

---

### المرحلة 2: استمرارية مستخدمي الهوية وملفات المستخدم
### (Phase 2 — Identity & User Profile PostgreSQL Persistence Bridge)
**الحالة:** مكتملة بنجاح 100% (Completed & Verified) — انظر تقرير الفحص التفصيلي: [phase-02-postgresql-persistence-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-02-postgresql-persistence-report.md)

#### الهدف
توحيد طبقة التخزين عبر المنظومة بالكامل لتعتمد على قاعدة بيانات PostgreSQL، ومنع فقدان البيانات عند إعادة تشغيل السيرفر، وحل مشكلة انقطاع البيانات بين التسجيل والمسودة.

#### المشكلة المعالجة
استخدام الذاكرة المؤقتة لمستخدمي الهوية والملفات الشخصية، بينما تستعلم المسودة والإدارة من جداول PostgreSQL.

#### التغييرات المطلوبة
1. **في موديول Identity:**
   - تفعيل `identityBuilder.AddEntityFrameworkStores<ApplicationIdentityDbContext>()` للاستفادة من الجداول المرحّلة بالفعل في سكيما `identity`.
   - إنشاء وتنفيذ `PostgreSqlIdentityPhoneStore` ليكون بديلاً لـ `InMemoryIdentityUserStore` في تنفيذ `IIdentityPhoneStore`، مع الاستعلام المباشر عن فرادة رقم الهاتف من جدول المستخدمين.
2. **في موديول UserManagement:**
   - تعديل `UserProfileCreationService` أو توفير تطبيق مستودع `PostgreSqlUserProfileStore` يحفظ السجل الأساسي في جدول `user_management.user_profiles` والسجلات التخصصية في جداولها المقابلة (`driver_profiles`, `commercial_profiles`, إلخ).
   - ضمان اتساق المعاملات المحلية بحيث يرى `UserProfileDraftService` السجل المنشأ فور إكمال التسجيل.

#### معايير القبول (Acceptance Criteria)
- `AC-P2-01`: مستخدم الهوية المنشأ أثناء التسجيل يُحفظ في جدول `identity.AspNetUsers` ويبقى موجوداً بعد إيقاف وتشغيل خادم الـ API.
- `AC-P2-02`: الملف الشخصي `UserProfile` يُحفظ في جدول `user_management.user_profiles`، وتستطيع خدمة المسودة `UserProfileDraftService` قراءته بنجاح دون أي خطأ 404.
- `AC-P2-03`: اجتياز كافة اختبارات الوحدات والتكامل السابقة (246/246) دون تراجع.

---

### المرحلة 3: تهيئة حسابات الإدارة وتعيين الصلاحيات
### (Phase 3 — Administrative Accounts Provisioning & Role Assignments)
**الحالة:** مكتملة بنجاح 100% (Completed & Verified) — انظر تقرير الفحص التفصيلي: [phase-03-admin-accounts-provisioning-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-03-admin-accounts-provisioning-report.md)

#### الهدف
تجهيز حساب مراجع (`VerificationReviewer`) وحساب مشرف خارق (`SuperAdmin`) مؤمنين في بيئة التطوير، لتمكين تسجيل الدخول الإداري وتنفيذ الحجز والقرارات.

#### المشكلة المعالجة
استحالة تسجيل الدخول الإداري عبر `POST /api/identity/auth/admin/login` نظراً لغياب الحسابات والأدوار.

#### التغييرات المطلوبة
1. إضافة قسم تهيئة الأدوار `IdentityAuthorization:RoleAssignments` في ملف `appsettings.Development.json` بمعرفات ثابتة معروفة لبيئة التطوير.
2. إنشاء فئة خدمة تهيئة خفيفة لبيئة التطوير (`DevelopmentIdentityDataSeeder`) تعمل عند الإقلاع في بيئة `Development`:
   - التحقق من وجود مستخدم المراجع التطويري برقم هاتف مخصص (مثال: `+967770000001`).
   - التحقق من وجود مستخدم المشرف الخارق التطويري برقم هاتف مخصص (مثال: `+967770000002`).
   - إنشاء الحسابين وتعيين كلمات مرور تطويرية قوية لهما عبر `UserManager<ApplicationUser>` في حال عدم وجودهما.
3. التأكد من ربط معرفات هذين المستخدمين في مصفوفة الأدوار `RoleAssignments`.

#### الضوابط الأمنية
- حصر آلية الـ Seeding ببيئة `Development` واستبعادها تماماً في بيئة الإنتاج (`!environment.IsProduction()`).
- عدم كتابة أي كلمات مرور حقيقية في Git.

#### معايير القبول (Acceptance Criteria)
- `AC-P3-01`: يستطيع المراجع تسجيل الدخول بنجاح عبر `POST /api/identity/auth/admin/login` واستلام Access Token يتضمن دور `VerificationReviewer`.
- `AC-P3-02`: يستطيع المشرف الخارق تسجيل الدخول بنجاح واستلام Access Token يتضمن دور `SuperAdmin`.
- `AC-P3-03`: يُمنع أي مستخدم عادي لا يملك دوراً إدارياً من تسجيل الدخول عبر واجهة الإدارة برمز `401 Unauthorized`.

---

### المرحلة 3.1: دعم استمرارية شركات النقل وتصفير بيانات التطوير
### (Phase 3.1 — TransportCompany Persistence & Development Database Reset)
**الحالة:** مكتملة بنجاح 100% (Completed & Verified) — انظر تقرير الفحص التفصيلي: [phase-03.1-transport-company-and-data-integrity-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-03.1-transport-company-and-data-integrity-report.md)

#### الهدف
استكمال الدعم المعماري الكامل لنوع حساب شركات النقل (`TransportCompany`) عبر طبقات التخزين والعرض التخصصي، وتنفيذ تنظيف شامل واعٍ بالاعتماديات لقاعدة بيانات التطوير `hamoola_dev` ومجلد التخزين الفيزيائي لإزالة 1,741 سجلاً تجريبياً قديماً، مع إعادة بذر الحسابات الإدارية المعتمدة والتأكد من صفرية البيانات اليتيمة واجتياز كامل اختبارات الحل.

---

### المرحلة 4: اختبار مسار التسجيل والمصادقة التأسيسي
### (Phase 4 — Registration & Authentication Live Verification)
**الحالة:** مكتملة بنجاح 100% (Completed & Verified) — انظر تقرير الفحص التفصيلي: [phase-04-registration-authentication-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-04-registration-authentication-report.md)

---

### مرحلة معمارية مفصلية: توحيد نوع الحساب كمصدر وحيد للحقيقة
### (Architectural Milestone: AccountType as Single Source of Truth Refactoring)
**الحالة:** مكتملة بنجاح 100% (Completed & Verified) — انظر التقرير الشامل: [account-type-single-source-of-truth-refactoring-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/account-type-single-source-of-truth-refactoring-report.md)

#### الهدف
إلغاء الازدواجية والتناقض المعماري بين `UserAccountType` و `RequesterProfileType`، وحذف عمود `requester_profile_type` الزائد من الجداول، وفرض قيد `profile_type = account_type` على مستوى قاعدة بيانات PostgreSQL مباشرة، وجعل `AccountType` هو المصدر الوحيد والنهائي للحقيقة لكافة أنواع الحسابات الخمسة المعتمدة (`Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`).

#### النتائج المحققة
- حذف عمود `requester_profile_type` نهائياً من قاعدة البيانات عبر Migration رسمي.
- إضافة القيود `ck_user_profiles_valid_account_type` و `ck_user_profiles_profile_type_matches_account`.
- تحديث جميع العقود ونقاط النهاية ونماذج النطاق والخدمات التطبيقية وملفات التوطين.
- نجاح 100% لجميع اختبارات الحل (278/278 اختباراً) واختبارات التكامل الحية مع قاعدة PostgreSQL.

#### الهدف
التحقق الحي من أول 5 محطات في رحلة المستخدم الحقيقية، وإثبات استقرار الجلسات وإعادة التشغيل.

#### النطاق الإجرائي والاختباري
1. استدعاء `POST /api/user-management/registrations` لرقم هاتف جديد.
2. قراءة رمز الـ OTP الصادر في الـ Console.
3. استدعاء `POST /api/user-management/registrations/{id}/otp/verify` والتأكد من قبول الرمز.
4. استدعاء `POST /api/user-management/registrations/{id}/complete` مع كلمة المرور.
5. التحقق من وجود السجل في جدول `identity.AspNetUsers` وجدول `user_management.user_profiles`.
6. استدعاء `POST /api/identity/auth/login` واستلام الرموز وتجربة `GET /api/identity/auth/me`.
7. تجربة تدوير الرمز `POST /api/identity/auth/refresh`.
8. اختبار إعادة تشغيل السيرفر (`Restart API`) وإثبات استمرار صلاحية الجلسة ومطابقة المستخدم.

#### معايير القبول (Acceptance Criteria)
- `AC-P4-01`: نجاح دورة التسجيل والمصادقة بالكامل واستلام رمز الـ JWT بنجاح.
- `AC-P4-02`: بقاء الحساب والجلسة صالحة وفعالة بعد إعادة تشغيل خادم التطبيق.

---

### المرحلة 5: اختبار مسار بناء المسودة ورفع الوثائق وتقديم التوثيق
### (Phase 5 — Profile Draft, Document Upload & Submission Verification)
> **الحالة: مكتملة بنجاح 100% (Completed & Verified)**  
> **تقرير التحقق النهائي:** [phase-05-profile-draft-document-upload-submission-report.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-05-profile-draft-document-upload-submission-report.md)  
> **تاريخ الإنجاز:** 25 نوفمبر 2026

#### الهدف
التحقق من المحطات 6 و 7 و 8 للرحلة، وإثبات اكتمال المسودة وحفظ الملفات الفيزيائية وتقديم الطلب.

#### النطاق الإجرائي والاختباري
1. استدعاء `GET /api/user-management/profiles/me/draft` والتأكد من إنشاء المسودة الدائمة (`EditVersion = 1`).
2. استدعاء `PUT /api/user-management/profiles/me/draft/identity` وتحديث البيانات الأساسية.
3. رفع وثائق الهوية بصيغ مدعومة (PNG/JPEG/PDF) عبر `POST /api/user-management/profiles/me/draft/documents`.
4. التحقق من تخزين الملفات فعلياً في المسار `C:\Users\shiha\Desktop\HamoolaStorage\identity-documents` وصحة البصمة `SHA-256`.
5. التحقق من واجهة الجاهزية `GET /api/user-management/profiles/me/draft/readiness`.
6. استدعاء واجهة التقديم `POST /api/user-management/profiles/me/draft/submit`.
7. التحقق من تجميد اللقطة في جدول `user_management.verification_snapshots`.
8. التحقق من التغذية التلقائية لطابور الإدارة في جدول `administration.verification_cases` بنمط FIFO.

#### معايير القبول (Acceptance Criteria)
- `AC-P5-01`: رفع وتخزين الوثائق بنجاح على القرص الفيزيائي مع تطابق بصمة SHA-256. (محقق ومختبر)
- `AC-P5-02`: تجميد اللقطة وتحول حالة المسودة إلى `Submitted` مع زيادة رقم النسخة. (محقق ومختبر)
- `AC-P5-03`: ظهور القضية الجديدة فوراً في طابور موديول الإدارة بحالة `Open`. (محقق ومختبر)

---

### المرحلة 6: اختبار التدقيق الإداري الحبيبي وإصدار القرارات
### (Phase 6 — Administrative Queue Review, Claim Lock & Decisions)
> **الحالة: مكتملة بنجاح 100% (Completed & Verified)**  
> **تقرير التحقق النهائي:** [phase-06-administration-review-decisions-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-06-administration-review-decisions-report.md)  
> **تاريخ الإنجاز:** 25 نوفمبر 2026

#### الهدف
التحقق من المحطات 9 و 10 و 11 و 12 و 13 و 14 في بيئة حية مكتملة.

#### النطاق الإجرائي والاختباري
1. تسجيل دخول المراجع واستعراض الطابور عبر `GET /api/administration/verification-queue`.
2. حجز القضية عبر `POST /api/administration/verification-cases/{id}/claim` واستلام ترويسة `X-Claim-Id`.
3. التحقق من قفل التزامن ومنع مراجع آخر من حجز نفس القضية برمز `409 Conflict`.
4. استعراض تفاصيل اللقطة والمعاينة المشفرة للوثائق عبر نقطة البث المعتمدة `OD-SC10-02`.
5. تسجيل التدقيق الحبيبي لكل وثيقة عبر `PUT .../documents/{docId}/review`.
6. تجربة المسار الأول (الاعتماد `Approve`):
   - استدعاء واجهة الاعتماد والتأكد من الترقية الذرية في `UserManagement` (`VerifiedVersion++`).
   - التحقق من تحديث حالة المسودة إلى `Approved`.
   - استعلام المستخدم عن ملفه عبر `GET /profiles/me` وظهور حالة `Verified`.
7. تجربة المسار الثاني (الرفض الهادف `Reject` في سيناريو مستقل):
   - تسجيل أسباب الرفض المستهدفة للمستند.
   - التحقق من تحول المسودة لدى المستخدم إلى `ActionRequired` مع زيادة `EditVersion++`.
   - صون الاعتماد السابق لحساب المستخدم دون إلغائه (`AD-013`).

#### معايير القبول (Acceptance Criteria)
- `AC-P6-01`: الحجز الحصري يمنع التضارب ويفرض مدة 30 دقيقة بنجاح.
- `AC-P6-02`: معاينة الوثائق تثبت صحة فحص SHA-256.
- `AC-P6-03`: قرار الاعتماد يرقي الملف الرسمي ذرياً، وقرار الرفض يتيح المسودة للتصحيح مع حفظ السجل الإداري.

---

### المرحلة 7: اختبارات سيناريوهات الفشل والتعافي والأمان
### (Phase 7 — Failure Modes, Concurrency, Recovery & Security Hardening)
> **الحالة: منجزة ومحققة برمجياً واختبارياً ضمن نطاق Phase 7 (326/326 اختباراً ناجحاً؛ أُغلقت فجوتاها الحرجتان لاحقاً في Phase 7.1 أدناه)**  
> **تقرير التحقق النهائي:** [phase-07-failure-concurrency-recovery-security-report.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-07-failure-concurrency-recovery-security-report.md)  
> **تاريخ الإنجاز:** 25 نوفمبر 2026

#### الهدف
إخضاع المسار الكامل لسيناريوهات الفشل الصعبة واختبارات الأمان لضمان صمود النظام في الحالات الشاذة.

#### مصفوفة حالات الفشل المستهدفة
1. **أمان الـ OTP:** إدخال رمز خاطئ 5 مرات متتالية، والتأكد من حظر الرقم (`PhoneLockout`).
2. **انتهاء مهلة الحجز:** ترك القضية محجوزة لأكثر من 30 دقيقة والتأكد من انتهاء الحجز تلقائياً وإتاحتها لمراجع آخر.
3. **تزوير أو تلاعب الملفات:** تعديل بايت واحد في ملف على القرص ومحاولة معاينته، والتأكد من رفض النظام بثه لاكتشاف فشل بصمة `SHA-256`.
4. **تجاوز الصلاحيات:** محاولة المراجع العادي استدعاء مسارات التجاوز الاستثنائي لـ SuperAdmin (مثل `reopen` أو `force-release-claim`) والتأكد من رفضه برمز `403 Forbidden`.
5. **التعافي من التعثر (POL-ADM-01):** محاكاة تعثر الاتصال أثناء الترقية والتأكد من قيام العامل الخلفي `VerificationRetryWorker` بإعادة المحاولة بنجاح وفق التراجع الأسي.

#### معايير القبول (Acceptance Criteria)
- `AC-P7-01`: حظر محاولات التخمين للـ OTP وفرض قفل الهاتف.
- `AC-P7-02`: كشف أي تلاعب تشفيري بالمستندات ومنع بثها.
- `AC-P7-03`: منع أي تصعيد صلاحيات غير مصرح به برمز `403`.

---

### المرحلة 7.1: إغلاق الفجوتين الحرجتين للاستعادة والتحقق الشامل
### (Phase 7.1 — Close Critical Recovery Gaps + Comprehensive Verification)
> **الحالة: مكتملة بنجاح 100% (Completed & Verified — 344/344 اختباراً ناجحاً، إغلاق فجوتي AD-020 وCaseIngestion وفق AD-030)**  
> **تقرير التحقق النهائي:** [phase-07.1-critical-recovery-gaps-report.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-07.1-critical-recovery-gaps-report.md)  
> **تاريخ الإنجاز:** 25 نوفمبر 2026

#### ما تم إنجازه والتحقق منه
1. **إغلاق فجوة `AD-020` بالكامل:** استحداث `user_management.document_upload_operations` بالدورة السباعية (`Initiated`, `FilesStaged`, `DatabaseCommitted`, `FilesPromoted`, `Completed`, `Failed`, `Compensated`)، وتنفيذ `DocumentUploadCoordinator` و`DocumentUploadRecoveryWorker` مع عزل `"PendingPromotion"` وصون وثائق اللقطات التاريخية وتنظيف اليتائم الآمن في `DocumentCleanupWorker`.
2. **إغلاق فجوة استعادة `CaseIngestion` وفق `AD-030`:** تتبع `CaseIngestionStatus` (`NotAttempted`, `InProgress`, `Delivered`, `RetryPending`, `Failed`) داخل `user_management.verification_requests` مع `VerificationCaseIngestionRetryWorker` وتراجع متدرج `[30s, 2m, 5m, 15m, 30m]` وReplay Idempotent دون أي معاملات مشتركة أو Outbox.
3. **الترحيل والتحقق:** تطبيق `20261125002714_AddDurableUploadAndCaseIngestionLifecycle` بأمان على `hamoola_dev` فقط واجتياز **344/344** اختباراً (`0 Failed, 0 Skipped`).

---

### المرحلة 7.2: تنفيذ معالجة سلامة البيانات والعزل الكامل والتحقق النهائي
### (Phase 7.2 — Data Remediation, Test Isolation, Key Governance & Final Verification)
> **الحالة: مكتملة بنجاح 100% (Completed & Verified — 354/354 اختباراً ناجحاً في دورتين متتاليتين مع عزل كامل لـ `hamoola_test` و`hamoola_unit_tests` وتأمين مفاتيح `user-secrets`)**  
> **تقرير الجاهزية:** [phase-07.2-development-readiness-report.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-07.2-development-readiness-report.md)  
> **تاريخ الإنجاز:** 25 نوفمبر 2026

#### ما تم إنجازه والتحقق منه
1. **معالجة `hamoola_dev` ضمن النطاق المعتمد:** حذف 32 طلب اختبار `'Test User'` وتعبئة `ingestion_case_id` لـ 426 طلباً حقيقياً وحذف 3 حالات يتيمة من الإدارة (`508/508` مطابقة كاملة بعد التنفيذ).
2. **عزل الاختبارات نهائياً:** توجيه اختبارات التكامل إلى `hamoola_test` واختبارات الوحدة إلى `hamoola_unit_tests` عبر `builder.UseSetting(...)` وحواجز رفض صريحة لـ `hamoola_dev` مع عزل مسارات التخزين.
3. **إغلاق نقاط انهيار `AD-020` والقتل الفعلي للعملية:** إضافة 9 اختبارات شاملة في `Phase72CrashRecoveryAndIsolationTests` بما فيها اختبار `OS Process.Kill()` على `Hamoola.API.dll` وإعادة التشغيل.
4. **إلزامية مفاتيح التشفير:** تفعيل `ConfiguredKeyLoader.ResolveRequiredKey` وضبط 7 مفاتيح عبر `dotnet user-secrets` لـ `Hamoola.API`.
5. **التحقق الشامل:** بناء الحل (0 Errors) ونجاح **354/354** اختباراً في دورتين متتاليتين دون أي أثر لاحق في `hamoola_dev`.

---

### المرحلة 8: التجربة الحية المتكاملة من الصفر إلى القرار
### (Phase 8 — Final End-to-End Live Trials)

#### الهدف
تنفيذ رحلتين متكاملتين واقعيتين لاختبار تدفق الأعمال الفعلي دون أي Mocking:
- **التجربة (A): المسار السعيد للاعتماد (Happy Path to Approval):**
  - مستخدم جديد (نوع الحساب: `Driver`) -> OTP -> تسجيل -> تسجيل دخول -> مسودة -> رفع 3 مستندات -> تقديم -> طابور الإدارة -> حجز مراجع -> تدقيق -> اعتماد -> ترقية السجل إلى `Verified`.
- **التجربة (B): مسار الرفض والتصحيح وإعادة التقديم (Rejection, Correction & Resubmission):**
  - مستخدم جديد (نوع الحساب: `Commercial`) -> تقديم مسودة بمستند غير واضح -> طابور -> حجز -> رفض مع سبب `BLURRY_IMAGE` -> عودة المسودة للمستخدم كـ `ActionRequired` -> استبدال الوثيقة المرفوضة -> إعادة التقديم -> إعادة المراجعة والاعتماد.

#### معايير القبول (Acceptance Criteria)
- `AC-P8-01`: إنجاز التجربتين الحيتين A و B بنجاح تام وتوثيق كافة استجابات الـ API وقيم الجداول المقابلة.

---

### المرحلة 9: التقرير النهائي وإعلان الجاهزية التشغيلية
### (Phase 9 — Final Handover & Readiness Certification)

#### الهدف
إصدار الحكم الهندسي الموثق لجاهزية النظام وفق مستويات الاعتماد الثلاثة:
1. **Ready for Controlled Development Trial:** متاح للتطوير والاختبار المحلي الحبيبي.
2. **Ready for Repeatable Integration Testing:** مؤهل للاختبارات المؤتمتة المتكررة واختبارات القبول (QA).
3. **Ready for Production Preparation:** مؤهل للتكامل مع بوابات الـ SMS الحقيقية ومزودات التخزين السحابي وإطلاق النسخة الإنتاجية.

---

## 6. مصفوفة تتبع الاعتماديات بين المراحل (Dependencies Matrix)

```
[Phase 0: Baseline & Revalidation]
       │
       ▼
[Phase 1: Dev OTP Delivery] ──────────┐
       │                              │
       ▼                              ▼
[Phase 2: DB Persistence Bridge] ──> [Phase 3: Admin Accounts & Roles]
       │                              │
       └──────────────┬───────────────┘
                      ▼
       [Phase 4: Registration & Auth Test]
                      │
                      ▼
       [Phase 5: Draft & Verification Test]
                      │
                      ▼
       [Phase 6: Admin Review & Decision Test]
                      │
                      ▼
       [Phase 7: Failure & Security Testing]
                      │
                      ▼
       [Phase 8: Full Live E2E Trials (A & B)]
                      │
                      ▼
       [Phase 9: Final Certification Report]
```

---

## 7. خارطة واجهات البرمجة للرحلة الكاملة (API Journey Map)

```
[العميل / المستخدم]                                             [خادم المنصة]                                           [المراجع / الإدارة]
        │                                                               │                                                        │
        │── 1. POST /api/user-management/registrations ────────────────>│ (StartRegistration + Generate OTP)                     │
        │<── 200 OK (RegistrationBindingId + X-Registration-Token) ─────│                                                        │
        │                                                               │ (OTP logged in Console)                                │
        │── 2. POST .../{id}/otp/verify (with OTP) ────────────────────>│ (VerifyOtp + Issue Proof)                              │
        │<── 200 OK ────────────────────────────────────────────────────│                                                        │
        │                                                               │                                                        │
        │── 3. POST .../{id}/complete (with Password) ─────────────────>│ (Provision IdentityUser + Create UserProfile in DB)    │
        │<── 200 OK ────────────────────────────────────────────────────│                                                        │
        │                                                               │                                                        │
        │── 4. POST /api/identity/auth/login ──────────────────────────>│ (Authenticate & Issue JWT Bearer)                      │
        │<── 200 OK (AccessToken + RefreshToken) ───────────────────────│                                                        │
        │                                                               │                                                        │
        │── 5. GET /api/user-management/profiles/me/draft ─────────────>│ (Ensure Persistent Draft in DB)                       │
        │<── 200 OK (Draft Payload, EditVersion=1) ─────────────────────│                                                        │
        │                                                               │                                                        │
        │── 6. POST /api/user-management/profiles/me/draft/documents ──>│ (Upload file to disk + SHA-256 + Save in DB)           │
        │<── 201 Created (DocumentId, Sha256Hash) ──────────────────────│                                                        │
        │                                                               │                                                        │
        │── 7. POST /api/user-management/profiles/me/draft/submit ─────>│ (Freeze Snapshot + Ingest to Admin Queue)              │
        │<── 200 OK (SnapshotId, DraftStatus="Submitted") ──────────────│                                                        │
        │                                                               │                                                        │
        │                                                               │<── 8. POST /api/identity/auth/admin/login ─────────────│
        │                                                               │─── 200 OK (Admin JWT with VerificationReviewer) ──────>│
        │                                                               │                                                        │
        │                                                               │<── 9. GET /api/administration/verification-queue ──────│
        │                                                               │─── 200 OK (List of Open Cases, FIFO) ─────────────────>│
        │                                                               │                                                        │
        │                                                               │<── 10. POST .../verification-cases/{id}/claim ─────────│
        │                                                               │─── 200 OK (ClaimId, TTL=1800s, X-Claim-Id) ───────────>│
        │                                                               │                                                        │
        │                                                               │<── 11. GET .../verification-cases/{id} (X-Claim-Id) ───│
        │                                                               │─── 200 OK (Snapshot Details + Document List) ─────────>│
        │                                                               │                                                        │
        │                                                               │<── 12. PUT .../documents/{docId}/review ───────────────│
        │                                                               │─── 200 OK (Document Audit Recorded) ──────────────────>│
        │                                                               │                                                        │
        │                                                               │<── 13. POST .../decisions/approve (X-Claim-Id) ────────│
        │                                                               │ (Atomic Profile Promotion: Verified, VerifiedVersion++) │
        │                                                               │─── 200 OK (Decision: Approved, Status: Completed) ────>│
        │                                                               │                                                        │
        │── 14. GET /api/user-management/profiles/me ──────────────────>│                                                        │
        │<── 200 OK (VerificationStatus="Verified", VerifiedVersion=1) ─│                                                        │
```

---

## 8. تقييم الأثر على قواعد البيانات والتخزين (Database & Storage Impact)

| المكون | التعديل المتوقع | الأثر على الترحيلات والحقول | المخاطر واستراتيجية الأمان |
| :--- | :--- | :--- | :--- |
| **سكيما `identity`** | تفعيل الربط مع جداول `AspNetUsers` و `AspNetUserRoles`. | لا توجد حاجة لترحيلات جديدة؛ الجداول منشأة ومطابقة في PostgreSQL. | مخاطر معدومة، مجرد توجيه سياق الـ Store إلى DbContext القائم. |
| **سكيما `user_management`** | توجيه حفظ `UserProfile` إلى `UserManagementDbContext` وإضافة تتبع عمليات الرفع (`AD-020`) واستقبال القضايا (`AD-030`). | تم تطبيق الترحيل `20261125002714_AddDurableUploadAndCaseIngestionLifecycle` (جدول `document_upload_operations` وحقول `ingestion_*` في `verification_requests`) على `hamoola_dev`. | ترحيل غير إتلافي (Additive Only) يصون كافة البيانات التاريخية واللقطات السابقة (`457` صفاً تاريخياً). |
| **سكيما `administration`** | لا تعديل على قاعدة البيانات. | كافة الجداول والترحيلات مكتملة وجاهزة بنسبة 100%. | الحفاظ على قفل التزامن التفاؤلي الصارم ومطابقة ترويسات الحجز. |
| **التخزين الفيزيائي** | تخزين وثائق المسودة في المسار المحلي المعتمد. | مجلدات التخزين المؤقت والدائم مفصولة ومحمية. | فحص حجم الملفات (سقف 15 ميجابايت) والتحقق التشفيري الإلزامي من بصمة SHA-256. |

---

## 9. التقييم والضوابط الأمنية (Security Assessment)

1. **حماية أسرار الـ OTP:**
   - يقتصر تسجيل الـ OTP على `ILogger` المخصص لبيئة `Development`.
   - يُمنع إرسال رمز الـ OTP في استجابات الـ HTTP نهائياً.
   - التحقق من تطبيق ضوابط الإقفال بعد 5 محاولات فاشلة (`PhoneLockout`).
2. **أمان الصلاحيات الإدارية (RBAC & Separation of Duties):**
   - حظر تصعيد صلاحيات المستخدم العادي إلى مراجع أو مشرف خارق.
   - حظر استدعاء مسارات التجاوز الاستثنائي لـ SuperAdmin بواسطة المراجع العادي برمز `403 Forbidden`.
   - عزل الجلسات الإدارية وتوثيق كل إجراء برقم التذكرة وهوية المنفذ في `admin_audit_logs`.
3. **حماية الملفات والوثائق الحساسة:**
   - بث الوثائق مشروط دائماً إما بملكية المستخدم المسجل للمسودة أو بوجود حجز إداري نشط مصحوب بترويسة `X-Claim-Id`.
   - حظر التخزين المؤقت في المتصفح (`Cache-Control: private, no-store`).

---

## 10. استراتيجية التراجع والتعافي (Rollback & Recovery Strategy)

- **استراتيجية التراجع البرمجي:** في حال حدوث أي خطأ غير متوقع أثناء تفعيل مستودعات PostgreSQL، يمكن فوراً إعادة تعيين مسار التسجيل إلى المستودعات المؤقتة عبر تفعيل الـ Flags في `appsettings.Development.json`.
- **عزل بيانات الاختبار:** استخدام أرقام هواتف تطويرية بنمط مخصص (مثل `+96777000xxxx`) لسهولة فرز وتنظيف البيانات الاختبارية بعد إتمام التجارب دون التأثير على أي بيانات نظامية أخرى.
- **سلامة قاعدة البيانات:** منع أي ترحيلات إتلافية (Destructive Migrations) أو أوامر حذف جداول (`Drop Table`).

---

## 11. المخاطر والقرارات المفتوحة (Risks & Open Decisions)

| البند | طبيعة الموضوع | الخيارات المتاحة | التوصية الهندسية |
| :--- | :--- | :--- | :--- |
| **مزود الـ OTP في Development** | قرار تنفيذي | 1. طباعة الرمز في الـ Logs.<br>2. استخدام رمز ثابت لجميع الأرقام. | **الخيار 1 (طباعة الرمز في الـ Logs):** أكثر أماناً ويحافظ على سلامة خوارزميات التوليد والتشفير وانتهاء الصلاحية. |
| **ربط المستخدمين بـ PostgreSQL** | قرار معماري | 1. الإبقاء على In-Memory في التطوير.<br>2. تفعيل PostgreSQL Identity Store. | **الخيار 2:** ضروري ولازم لربط التسجيل بالمسودة وقضايا الإدارة ولتجنب انهيار الجلسات عند Restart. |
| **إشعارات المستخدم بعد القرار** | فجوة مستقبلية | 1. بناء موديول Communication الآن.<br>2. الاكتفاء بنموذج الـ Pull والواجهات الحالية. | **الخيار 2:** الاستمرار بنموذج Pull حالياً وتأجيل موديول Communication إلى مرحلته المستقلة المعتمدة. |

---

## 12. قائمة التحقق النهائية لإعلان الجاهزية (Readiness Checklist)

- [x] إتمام المرحلة 0 وتأكيد خط الأساس ونظافة البيئة.
- [x] إتمام المرحلة 1 وتفعيل `DevelopmentLoggingOtpDeliveryProvider` بنجاح (256/256 اختباراً ناجحاً).
- [x] إتمام المرحلة 2 وتوجيه `Identity` و `UserManagement` لحفظ المستخدمين والملفات في PostgreSQL بنجاح (261/261 اختباراً ناجحاً).
- [x] إتمام المرحلة 3 وتهيئة حسابات المراجع والمشرف الخارق في `appsettings.Development.json` (261/261 اختباراً ناجحاً).
- [x] إتمام المرحلة 3.1 ودعم استمرارية شركات النقل وتصفير بيانات التطوير وإعادة البذر (269/269 اختباراً ناجحاً).
- [x] إتمام المرحلة 4 واختبار دورة التسجيل والمصادقة الحية وصمود الجلسات أمام إعادة الإقلاع (278/278 اختباراً ناجحاً).
- [x] إتمام المرحلة 5 واختبار المسودة ورفع الوثائق والتقديم (286/286 اختباراً ناجحاً).
- [x] إتمام المرحلة 6 واختبار حجز المراجع وتدقيق الوثائق وإصدار قراري الاعتماد والرفض والتجاوزات الإدارية (299/299 اختباراً ناجحاً).
- [x] إتمام المرحلة 7 واختبار حالات الفشل والتعافي وقفل التزامن والتلاعب بالبصمات (326/326 اختباراً ناجحاً).
- [x] إتمام المرحلة 7.1 وإغلاق فجوتي استعادة رفع الملفات (`AD-020`) وإعادة محاولة استقبال القضايا (`CaseIngestion` وفق `AD-030`) وتطبيق الهجرة الآمنة على `hamoola_dev` بنجاح (344/344 اختباراً ناجحاً؛ `0 Failed`, `0 Skipped`).
- [x] إتمام المرحلة 8 وتنفيذ التجربتين الحيتين الشاملتين A و B مع جميع الأنواع الخمسة للحسابات بنجاح، وإغلاق فجوة حراسة إعادة التقديم للوثائق المرفوضة في المرحلة 8.1 (`REJECTED_DOCUMENTS_NOT_REPLACED` / `409 Conflict`؛ 365/365 اختباراً ناجحاً + تحقق حي على `hamoola_dev`).
- [ ] إتمام المرحلة 9 وإصدار وثيقة الاعتماد والشهادة النهائية للجاهزية.

---
*تم إعداد هذه الوثيقة كخطة هندسية معمارية شاملة جاهزة للاعتماد والبدء التدريجي.*

