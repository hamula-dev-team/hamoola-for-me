# تقرير التدقيق الشامل والواقعي لمنظومة حمولة (Hamoola Platform State Audit)
**تاريخ التدقيق:** 22 نوفمبر 2026  
**المحقق والمسؤول الهندسي:** Lead Engineer & Proactive Engineering Partner  
**مرجعية السياسة الموحدة:** [AGENTS.md](file:///d:/None/HamoolaProject/AGENTS.md) | [module-folder-structure-standard.md](file:///d:/None/HamoolaProject/docs/architecture/module-folder-structure-standard.md)  
**نطاق التدقيق:** جميع مشاريع المستودع (`HamoolaProject`, `Hamoola-Backend`, `Mobile`, `AdminWeb`, `OfficeWeb`, مجلدات التوثيق, تاريخ وفروع Git).

---

## 1. ملخص الحالة العامة وواقع الجاهزية الحقيقي (Executive Summary & True Health Status)

بناءً على فحص دقيق وشامل للكود المصدري والاختبارات الآلية وشبكة المجلدات والوثائق في كافة مشاريع منصة حمولة، تم استخلاص الصورة الواقعية الكاملة دون أي تجميل أو افتراضات غير متحققة:

### الخلاصة التنفيذية الصريحة:
1. **الباك إند (`Hamoola-Backend`):**
   - **الوضع الفعلي:** ناضج معمارياً ومنظم وفق Clean Architecture وModular Monolith على مستوى موديولات `Identity` و`UserManagement` و`Administration`.
   - **الجاهزية:** يحتوي على منطق تحكم متقدم بالجلسات، وتدوير الـ Refresh Tokens، وفحص الهويات، وتدفقات التسجيل المتعددة.
   - **العائق الأساسي:** لا يزال يعمل كلياً على **In-Memory Stores** في بيئة التشغيل، وتطبيق التخزين الدائم على PostgreSQL جاهز للتنفيذ فور اعتماد الـ ERD النهائي وخطة الهجرة.
   - **حالة الاختبارات:** **170 اختباراً آلياً ناجحاً بنسبة 100% (0 فشل)** عبر 4 مشاريع اختبارات (.NET 10).
2. **تطبيق الموبايل (`Mobile/hamoola-mobile`):**
   - **الوضع الفعلي:** واجهة مستخدم غنية جداً ومتطورة بصرياً تغطي شاشات الأدوار الثلاثة (تاجر Merchant، عميل Client/Customer، سائق Driver)، بالإضافة إلى شاشات Onboarding والمصادقة والتحقق والمحفظة وتتبع الشحنات.
   - **الجاهزية والربط:** **0% ربط حقيقي مع الباك إند عبر HTTP**. التطبيق يعمل بالكامل على مخازن محاكاة محلية (`AuthSimulationStore`, `MerchantSimulationStore`, `DriverSimulationStore`) وقاعدة بيانات محلية Drift/SQLite (`app_database.dart`). لم يتم إنشاء عميل HTTP (Dio/Http) ولا طبقة استهلاك الـ APIs حتى الآن.
3. **مشروع إدارة المنصة للويب (`AdminWeb/hamoola-admin-web`):**
   - **الوضع الفعلي:** **هيكل أولي مجرد (Skeleton Scaffold)** تم إنشاؤه عبر Vite + React 19 + TypeScript.
   - **الجاهزية:** لا يحتوي على شاشات أو مسارات (Routing)، ولم يتم تثبيت أو إعداد Tailwind CSS حتى الآن، والملفات داخل مجلد `src/` عبارة عن قوالب فارغة ومجلدات `.gitkeep`. يوجد بروتوتايب قديم منفصل للمعاينة البصرية فقط بصيغة HTML/CSS/JS داخل `AdminWeb/Hamoula_Admin_Prototype/index.html`.
4. **مشروع مكتب النقل للويب (`OfficeWeb/hamoola-office-web`):**
   - **الوضع الفعلي:** **هيكل أولي مجرد (Skeleton Scaffold)** مماثل لـ AdminWeb (Vite + React 19 + TypeScript).
   - **الجاهزية:** لا يحتوي على أي شاشة أو منطق برمجي، ولم يتم تثبيت Tailwind CSS، ولا توجد حتى ملفات بروتوتايب HTML سابقة في مجلده.
5. **منظومة التصميم والهوية البصرية:**
   - **الوضع الفعلي:** هوية حمولة معتمدة ومحددة بدقة في وثائق Flutter وكوده المركزي (`lib/core/theme/app_colors.dart`, `app_typography.dart`, `app_dimensions.dart`, `app_theme.dart`). ترتكز على البرتقالي الدافئ `#FF6B00` كرمز للعلامة التجارية وحركة الشحن، مع الكحلي الداكن `#0F172A` و`#1E293B` للأسطح والنصوص الرسمية، والخط العربي المعتمد حصراً هو `Cairo`، مع اتجاه RTL إلزامي.
6. **شجرة وعمليات Git:**
   - توجد ملفات معدلة وغير مرحلة (Unstaged) وملفات غير متتبعة (Untracked) ناتجة عن أعمال سابقة لتأسيس SuperAdmin وتحديث متطلبات مكتب النقل ومستندات التصميم، ويجب تنظيفها ونقلها إلى فروع ميزات متوافقة مع استراتيجية الفروع المعتمدة في المستودع.

---

## 2. جرد الوثائق في جميع المشاريع ومجلداتها الفرعية (Exhaustive Documentation Inventory)

تم إجراء مسح استكشافي كامل لجميع ملفات التوثيق عبر كافة المجلدات الفرعية للمستودع:

| المشروع | مسار التوثيق | أهم محتوياته | هل هو محدث؟ | ملاحظات وتوصيات |
|:---|:---|:---|:---:|:---|
| **HamoolaProject (الجذر)** | [AGENTS.md](file:///d:/None/HamoolaProject/AGENTS.md) | الميثاق الموحد لجميع وكلاء الذكاء الاصطناعي، قواعد Git، وهيكلية Subtree | نعم (معتمد) | الوثيقة الحاكمة العليا لجميع المطورين والوكلاء. |
| **HamoolaProject (الجذر)** | [CONTRIBUTING.md](file:///d:/None/HamoolaProject/CONTRIBUTING.md) | دليل المساهمة وإعداد البيئة والتفرع | نعم (معتمد) | محدث ويتوافق مع Subtree. |
| **docs/architecture** | [module-folder-structure-standard.md](file:///d:/None/HamoolaProject/docs/architecture/module-folder-structure-standard.md) | المعيار المعماري الموحد للموديولات وتنظيم الطبقات وModuleRegistration | نعم (معتمد) | معيار صارم مطبق ومدعوم باختبارات `ArchitectureTests`. |
| **docs/architecture** | [module-boundaries.md](file:///d:/None/HamoolaProject/docs/architecture/module-boundaries.md) | حدود الموديولات، استقلالية البيانات، والتكامل عبر العقود | نعم (معتمد) | يمنع الربط المباشر بين الموديولات. |
| **docs/architecture** | [superadmin-provisioning-guide.md](file:///d:/None/HamoolaProject/docs/architecture/superadmin-provisioning-guide.md) | دليل تهيئة SuperAdmin في Development والـ CLI | نعم (حديث) | يوثق Seeder والـ CLI والسكربت المقترح `setup-dev-admin.ps1`. |
| **docs/architecture** | [database-design-decisions.md](file:///d:/None/HamoolaProject/docs/architecture/database-design-decisions.md) | وثيقة قرارات الانتقال لقاعدة بيانات PostgreSQL | قيد الاعتماد (Draft) | بانتظار اعتماد النسخة النهائية من المالك. |
| **docs/agile-scrum** | [initial-product-backlog-sprint-1.md](file:///d:/None/HamoolaProject/docs/agile-scrum/initial-product-backlog-sprint-1.md) | الـ Backlog الأولي وخطة سبرنت 1 | نعم (معتمد) | يحتوي على تفاصيل الـ Backlog الفني. |
| **docs/git & github** | [branching-strategy.md](file:///d:/None/HamoolaProject/docs/git/branching-strategy.md), [issues-and-pull-requests.md](file:///d:/None/HamoolaProject/docs/github/issues-and-pull-requests.md) | سياسة الفروع والتكامل وإدارة الـ Issues | نعم (معتمد) | مرجع موحد لإدارة المهام. |
| **docs/reviews** | [TransportOffice-Account-Profile-Audit.md](file:///d:/None/HamoolaProject/docs/reviews/TransportOffice-Account-Profile-Audit.md) | تدقيق متطلبات مكتب النقل وإلغاء التفويض | نعم (معتمد) | يوثق قرارات المالك بشأن هوية المالك الحقيقي وترخيص النقل. |
| **Hamoola-Backend** | `ERD_Documentation/` (الفصول 01 إلى 04) | 41 كياناً في 7 نطاقات، مصفوفة العلاقات، ومخططات Draw.io | يحتاج تحديث | يعكس التصميم الأولي الشامل ويتطلب مزامنة مع قرارات مكتب النقل المعتمدة أخيراً. |
| **Mobile** | [Visual-Identity.md](file:///d:/None/HamoolaProject/Mobile/docs/03-UI-UX-Design/Visual-Identity.md), [Current-Design-System.md](file:///d:/None/HamoolaProject/Mobile/docs/03-UI-UX-Design/Current-Design-System.md) | الهوية البصرية الرسمية، الألوان، الخطوط Cairo، المسافات | نعم (معتمد كمرجع رسمي) | **المصدر المرجعي المعتمد الوحيد** للهوية لجميع الواجهات (موبايل وويب). |
| **Mobile** | `Mobile/docs/` (الفصول 00-10) | توثيق هندسة الموبايل، تدفقات المستخدمين، وبطاقات الشحنات | نعم | تفاصيل دقيقة لتجربة تطبيق Flutter. |
| **Mobile** | `Mobile/Hamoula-Mobile-Engineering/` | نسخة موازية/أرشيفية لتوثيق الموبايل | قديم/مكرر | يطابق `Mobile/docs/`؛ يوصى بأرشفته أو توحيده لمنع التشتت. |
| **AdminWeb** | [ADR-001-independent-repository.md](file:///d:/None/HamoolaProject/AdminWeb/docs/decisions/ADR-001-independent-repository.md) | قرار استقلالية مستودع لوحة الإدارة | معتمد | يوضح سبب إبقاء الكود كفرع ومجلد مستقل. |
| **AdminWeb** | `AdminWeb/Hamoola_Mobile_Prototype_Audit/` | تدقيق كامل للموبايل بروتوتايب (10 فصول) | مضلل المسار | وُضع بالخطأ داخل مجلد `AdminWeb` مع أنه يخص تطبيق الموبايل بالكامل! |
| **AdminWeb** | `AdminWeb/docs/06-نظام-التسمية.md` | إرشادات تسمية المجلدات والملفات | متعارض | منقول حرفياً من معايير Flutter (يذكر `lib/` و`Dart` و`Widgets`) بدلاً من معايير React! |
| **OfficeWeb** | `OfficeWeb/docs/06-نظام-التسمية.md`, `07-التصميم-والواجهة.md` | إرشادات التسمية والتصميم | متعارض | منقول حرفياً من وثائق Flutter (يذكر `HamulaButton` و`Dart`) بدلاً من React/Vite! |

### تحليل التعارض والوثائق الناقصة:
- **الوثائق المعتمدة المرجعية:** وثائق الجذر `docs/`، ووثائق تصميم الموبايل `Mobile/docs/03-UI-UX-Design/`، ووثائق معايير الباك إند `docs/architecture/`.
- **التعارض المكتشف:** وثائق `AdminWeb/docs` و`OfficeWeb/docs` لا تصف مشاريع React إطلاقاً بل تم نسخ ملفات وثائق Dart/Flutter إليها دون تكييف مع React وTypeScript وTailwind. كما أن وجود تدقيق الموبايل داخل `AdminWeb` يشكل تشويشاً توثيقياً يجب نقله للأرشيف.
- **المتطلبات الموثقة غير المنفذة في الكود:** 
  1. طلب استيضاح التوثيق (`NeedsClarification`) موثق في متطلبات الأعمال ولكنه غير موجود كـ Status أو Endpoint في الباك إند.
  2. إظهار سبب الرفض لصاحب الطلب: الكود الحالي يخفي أسباب الرفض عن المستخدم بموجب سياسة داخلية صارمة (`HideReviewerNotesForRequester`).

---

## 3. التدقيق التفصيلي لكل مشروع (Project-by-Project Deep Audit)

### A. مشروع الباك إند (`Hamoola-Backend`)
- **التقنيات:** .NET 10 (C# 13), ASP.NET Core Minimal APIs & Controllers, Microsoft.AspNetCore.Identity, EF Core (مجهز لـ Npgsql ولكن محقون InMemory).
- **الهيكلية المعمارية:** Modular Monolith يلتزم بدليل المعيار المعماري الموحد للمجلدات:
  - `Hamoola.BuildingBlocks`: استجابات موحدة `ApiResponse<T>`، دعم اللغات (عربي/إنجليزي)، والـ Exceptions.
  - `Hamoola.Identity`: موديول المصادقة والأمان.
  - `Hamoola.UserManagement`: موديول إدارة المستخدمين، الملفات الشخصية، والتوثيق.
  - `Hamoola.Administration`: موديول سجلات التدقيق والرقابة الإدارية.
- **حالة الاختبارات الآلية:**
  - `Hamoola.Administration.Tests`: **18/18 ناجح**.
  - `Hamoola.Identity.Tests`: **66/66 ناجح**.
  - `Hamoola.UserManagement.Tests`: **56/56 ناجح**.
  - `Hamoola.Api.IntegrationTests`: **30/30 ناجح**.
  - **الإجمالي:** **170/170 اختباراً ناجحاً بنسبة 100%**.
- **نقاط القوة:**
  - حماية متقدمة من هجمات انتحال الـ Refresh Token (Token Family Tracking مع كشف إعادة الاستخدام وإبطال كافة الرموز المرتبطة).
  - تحديد معدل الطلبات (Rate Limiting) على مستوى الـ IP لعمليات بدء التسجيل، التحقق، وتسجيل الدخول.
  - دعم تعدد اللغات الصريح (Arabic/English) مع رسائل أخطاء واضحة مستندة إلى `SharedResource`.
- **الفجوات الفنية في الباك إند:**
  1. استمرار الاعتماد على التخزين الذاكري المؤقت (`InMemory`).
  2. غياب Endpoint موحد وشامل (`WhoAmI`) يدمج بين بيانات الحساب، الدور، ونوع الملف، وحالة التوثيق (سنفصل ذلك في إجابات الأسئلة الـ 14).
  3. حصر عمليات المراجعة الإدارية للتوثيق تحت `UserManagement` بدلاً من استهلاكها من موديول `Administration` المستقل، رغم ضبط الصلاحيات بـ `VerificationReviewer`.

### B. مشروع تطبيق الموبايل (`Mobile/hamoola-mobile`)
- **التقنيات:** Flutter 3.x, Dart 3, Material 3, GoRouter, Drift / SQLite.
- **الهيكلية:** Feature-First Architecture (`features/auth`, `features/merchant`, `features/driver`, `features/client`, `features/onboarding`).
- **الشاشات المنفذة في الواجهة (Screens):**
  - **Auth & Onboarding:** `SplashScreen`, `Onboarding_1..5`, `LoginScreen`, `RegisterScreen`, `OtpVerifyScreen`, `ForgotPasswordScreen`, `TermsScreen`, `IdentityVerificationScreen`.
  - **Merchant (التاجر):** `MerchantHomeScreen`, `MerchantOrdersScreen`, `MerchantCargosScreen`, `MerchantCreateCargoScreen`, `MerchantCreateOrderScreen`, `MerchantCargoDetailsScreen`, `MerchantOffersReviewScreen`, `MerchantAssignmentPaymentScreen`, `MerchantMapScreen`, `MerchantTripTrackingScreen`, `MerchantAccountScreen`, `MerchantVerificationScreen`, `MerchantWalletScreen`, `MerchantAddBalanceScreen`, `WalletWithdrawBalanceScreen`.
  - **Driver (السائق):** `DriverHomeScreen`, `DriverOrdersScreen`, `DriverOrderDetailsScreen`, `DriverAvailableOrdersScreen`, `DriverCargoMapScreen`, `DriverTripsScreen`, `DriverTripTrackingScreen`, `DriverAccountScreen`, `DriverLicenseVerificationScreen`, `DriverVehicleVerificationScreen`.
  - **Client/Customer (العميل):** `ClientHomeScreen`, `ClientAccountScreen`.
- **الواقع الحقيقي للربط والتكامل:**
  - **ربط الـ API:** **غير موجود (0%)**. لا يوجد ملف استدعاء HTTP واحد موجه إلى `Hamoola.API`.
  - **إدارة الحالة:** تعتمد كلياً على `AuthSimulationStore` المحقون بحسابات تجريبية ثابتة:
    - `USR-CLIENT-01`: مصطفى طنين (عميل موثق).
    - `USR-DRIVER-01`: أحمد السالمي (سائق موثق).
    - `USR-MERCHANT-01`: مجموعة الرويشان للتجارة (تاجر موثق).
  - **التخزين المحلي:** يستخدم Drift/SQLite (`UserDao`) لحفظ الحسابات محلياً على الجهاز فقط حتى لا تضيع عند إعادة تشغيل التطبيق.
- **النتيجة:** التطبيق عبارة عن واجهة أمامية ممتازة وتفاعلية ولكنها تعمل كـ Mock محلي بالكامل وبمعزل تام عن خادم الباك إند.

### C. مشروع إدارة المنصة للويب (`AdminWeb/hamoola-admin-web`)
- **التقنيات:** React 19.3.1, Vite 8.3.6, TypeScript.
- **الوضع الفعلي:** 
  - مشروع Scaffold مبدئي نظيف ولكن غير مكتمل إطلاقاً.
  - ملف `package.json` لا يحتوي على: `tailwindcss`, `postcss`, `autoprefixer`, `react-router-dom`, أو أي مكتبة HTTP مثل `axios` أو `ky`.
  - مجلد `src/` يحتوي فقط على `App.tsx` و`main.tsx` الافتراضيين مع مجلدات فارغة تحوي `.gitkeep` (`core/`, `features/`, `shared/`).
  - **البروتوتايب المتوفر:** يوجد مجلد مستقل `AdminWeb/Hamoula_Admin_Prototype/index.html` بحجم 394 كيلوبايت يمثل بروتوتايب HTML/CSS/JS للوحة التحكم الإدارية، ولكنه كود قديم للمعاينة البصرية ولم يتم تحويل أي مكون منه إلى React.

### D. مشروع مكتب النقل للويب (`OfficeWeb/hamoola-office-web`)
- **التقنيات:** React 19.3.1, Vite 8.3.6, TypeScript.
- **الوضع الفعلي:**
  - مماثل تماماً لـ AdminWeb؛ مجرد قالب فارغ مُنشأ عبر Vite.
  - لا يحتوي على Tailwind CSS أو React Router أو أي شاشة مكتب نقل.
  - لا يوجد بروتوتايب HTML سابق داخل هذا المجلد.

---

## 4. تدقيق موديولات الباك إند (Backend Modules Audit)

```mermaid
flowchart TD
    subgraph Hamoola.API [Hamoola.API Host]
        direction TB
        AuthCtrl[AuthController - Identity]
        SecCtrl[AccountSecurityController - Identity]
        PassCtrl[PasswordController - Identity]
        AuditCtrl[AdminAuditController - Administration]
        StatusCtrl[AdministrationStatusController - Administration]
        RegApi[RegistrationApiEndpoints - UserManagement]
        ProfApi[ProfileApiEndpoints - UserManagement]
    end

    subgraph Identity [Identity Module]
        AuthService[AuthService]
        SessionStore[InMemoryIdentitySessionStore]
        RoleStore[InMemoryIdentityRoleAssignments]
        UserStore[InMemoryIdentityUserStore]
    end

    subgraph UserManagement [User Management Module]
        RegService[StartRegistrationService & CompleteService]
        ProfileAppService[UserProfileApplicationService]
        VerificationService[ProfileVerificationApplicationService]
        ProfileStores[InMemoryProfileStores]
    end

    subgraph Administration [Administration Module]
        AuditService[AdminAuditService]
        AuditSink[AdministrationSuperAdminAuditSink]
    end

    AuthCtrl --> AuthService
    RegApi --> RegService
    ProfApi --> ProfileAppService
    ProfApi --> VerificationService
    AuditCtrl --> AuditService
    RegService -.->|Idempotent Link| AuthService
```

### 1. موديول الهوية (`Hamoola.Identity`):
- **إنشاء الحساب والمصادقة:**
  - يتم إنشاء مستخدم Identity عبر خدمة `IIdentityUserService` بواسطة كلمة مرور مشفرة بـ PBKDF2 (`IdentityPasswordHasher`).
  - يدعم نوعين من تسجيل الدخول عبر مسارين منفصلين:
    1. `POST /api/identity/auth/login`: للمستخدمين العاديين (هاتف + كلمة مرور).
    2. `POST /api/identity/auth/admin/login`: للمشرفين الإداريين (يشترط امتلاك دور إداري معتمد).
- **إدارة الجلسات والرموز (Tokens & Sessions):**
  - مدة صلاحية Access Token قصيرة (15 دقيقة افتراضياً).
  - Refresh Token طويل الأجل (7 أيام) مع تتبع العائلة (Family Tracking). عند طلب التدوير عبر `POST /api/identity/auth/refresh` يتم إصدار رمز جديد وإلغاء القديم فوراً، وفي حال إعادة تقديم رمز ملغى يتم اعتبار ذلك هجوماً احتيالياً وإلغاء كافة جلسات المستخدم.
  - يدعم إنهاء الجلسة الفردية `POST /api/identity/auth/logout` أو إبطال كافة الجلسات النشطة `POST /api/identity/sessions/revoke-all`.
- **أول SuperAdmin:**
  - مدمج عبر `SuperAdminSeeder` على مستوى الـ Startup في بيئة Development، وعبر CLI `SuperAdminCliHandler` عند تمرير معطيات `superadmin create`.

### 2. موديول إدارة المستخدمين (`Hamoola.UserManagement`):
- **دورة التسجيل المتكاملة (Registration Flow):**
  - فحص الهاتف: `POST /api/user-management/registrations/phone/validate` (تطبيع دولي، كشف التكرار).
  - بدء التسجيل: `POST /api/user-management/registrations` (Idempotent Key، إصدار OTP، تقييد بالـ IP).
  - التحقق من OTP: `POST /api/user-management/registrations/{id}/otp/verify`.
  - استكمال التسجيل: `POST /api/user-management/registrations/{id}/complete` (إنشاء حساب Identity، وإنشاء Profile في UserManagement بنفس الـ UserId).
- **الملفات الشخصية والمستندات (Profiles & Documents):**
  - قراءة الملف: `GET /api/user-management/profiles/me` (يعيد البيانات الأساسية والخاصة بالدور).
  - تحديث المسودة: `PUT /api/user-management/profiles/me` (تحديث مسودة البيانات الشخصية/التجارية).
  - رفع المستندات: `POST /api/user-management/profiles/me/documents/{documentType}` (يقبل JPEG/PNG حتى 10MB وPDF حتى 15MB).
  - تنزيل المستند: `GET /api/user-management/profiles/me/documents/{documentId}/content` (تنزيل خاص بالمالك).
- **التوثيق والمراجعة (Verification Lifecycle):**
  - متطلبات التوثيق: `GET /api/user-management/verifications/requirements` (قائمة الحقول والمستندات المطلوبة حسب نوع الحساب).
  - تقديم الطلب: `POST /api/user-management/verifications` (التحقق من اكتمال كافة المتطلبات وإقفال التعديل وتحويل الحالة إلى `Submitted`).
  - طابور مراجعة المشرفين: `GET /api/user-management/verifications/review-queue` (يتطلب دور `VerificationReviewer`).
  - قرارات المراجعة: اعتماد `approve`، رفض `reject`، أو إعادة فتح `reopen`.

### 3. موديول الإدارة والرقابة (`Hamoola.Administration`):
- **سجلات التدقيق (Audit Logging):**
  - استعلام السجلات: `GET /api/administration/audit/logs` (فلترة متقدمة حسب الإجراء، نوع الهدف، المستخدم، مستوى الخطورة Severity، والنطاق الزمني).
  - تسجيل العمليات الإدارية الحساسة آلياً (مثل إنشاء SuperAdmin أو قرارات المراجعة).
  - يتطلب سياسة `AdminOnly` أو `OperationsReviewer`.

---

## 5. مصفوفة الميزات الموحدة لجميع أنواع المستخدمين (Unified Feature Matrix)

تم تقييم كل ميزة وفق الفئات الصارمة المطلوبة:
- **Complete and Verified:** مكتمل ومنفذ ومفحوص باختبارات آلية.
- **Implemented but Not Fully Tested:** منفذ برمجياً ولكن تنقصه بعض الاختبارات.
- **Partially Implemented:** منفذ جزئياً (مثلاً في الباك إند دون الواجهة أو العكس).
- **Not Implemented:** غير منفذ نهائياً.
- **Blocked by Decision:** متوقف على حسم قرار إداري/تجاري.
- **Needs Correction:** منفذ بطريقة غير دقيقة وتحتاج تصحيحاً.

| المجال والميزة | نوع المستخدم | Backend | Frontend | API Integration | Tests | الحالة النهائية للميزة |
|:---|:---|:---:|:---:|:---:|:---:|:---:|
| **إنشاء الحساب وبدء التسجيل** | الجميع (عدا المشرف) | Complete | Complete (Flutter) / None (Web) | Not Implemented (0%) | Backend Unit+Integration / Flutter Unit (Mock) | **Partially Implemented** |
| **التحقق من هاتف OTP** | الجميع (عدا المشرف) | Complete | Complete (Flutter) / None (Web) | Not Implemented (0%) | Backend Integration / Flutter Mock | **Partially Implemented** |
| **تسجيل الدخول (Login)** | المستخدمون العاديون | Complete | Complete (Flutter) / None (Web) | Not Implemented (0%) | Backend Integration / Flutter Mock | **Partially Implemented** |
| **تسجيل دخول المشرف** | المشرف (Admin) | Complete | None (AdminWeb فارغ) | Not Implemented (0%) | Backend Integration (100%) | **Partially Implemented** |
| **تجديد الرموز (Token Refresh)** | الجميع | Complete | None (لا يوجد Interceptor) | Not Implemented (0%) | Backend Integration | **Partially Implemented** |
| **فحص هوية المستخدم الحالي (WhoAmI)** | الجميع | Partially | None | Not Implemented | Backend Partial | **Needs Correction** |
| **استكمال بيانات التاجر والمنشأة** | التاجر (Merchant) | Complete | Complete (Flutter UI) | Not Implemented (0%) | Backend Unit+Integration / Flutter Mock | **Partially Implemented** |
| **رفع مستندات التاجر (سجل/هوية)** | التاجر (Merchant) | Complete | Complete (Flutter UI) | Not Implemented (0%) | Backend Unit+Integration / Flutter Mock | **Partially Implemented** |
| **استكمال بيانات العميل الشخصية** | العميل (Client) | Complete | Complete (Flutter UI) | Not Implemented (0%) | Backend Unit / Flutter Mock | **Partially Implemented** |
| **استكمال بيانات السائق ورخصته** | السائق (Driver) | Complete | Complete (Flutter UI) | Not Implemented (0%) | Backend Unit / Flutter Mock | **Partially Implemented** |
| **تسجيل واستكمال مكتب النقل** | مكتب النقل | Partially (Domain فقط) | None (OfficeWeb فارغ) | Not Implemented (0%) | Backend Unit | **Partially Implemented** |
| **رفع ترخيص النقل المستقل** | مكتب النقل | Complete (كود المستند) | None | Not Implemented (0%) | Backend Unit | **Partially Implemented** |
| **تقديم طلب التوثيق (Submit)** | تاجر / سائق / مكتب | Complete | Complete (Flutter UI) | Not Implemented (0%) | Backend Unit+Integration / Flutter Mock | **Partially Implemented** |
| **متابعة حالة التوثيق** | تاجر / سائق / مكتب | Complete | Complete (Flutter UI) | Not Implemented (0%) | Backend Unit+Integration / Flutter Mock | **Partially Implemented** |
| **طلب استيضاح التوثيق** | المشرف والعملاء | Not Implemented | None | Not Implemented | None | **Not Implemented** |
| **عرض سبب الرفض للمستخدم** | المستخدم المرفوض | Needs Correction (محجوب) | Complete (Mock UI) | Not Implemented | Backend Unit | **Needs Correction** |
| **طابور مراجعة التوثيق للمشرف** | المشرف (Reviewer) | Complete | Prototype HTML فقط | Not Implemented (0%) | Backend Integration | **Partially Implemented** |
| **اتخاذ قرار التوثيق (اعتماد/رفض)**| المشرف (Reviewer) | Complete | Prototype HTML فقط | Not Implemented (0%) | Backend Integration | **Partially Implemented** |
| **إنشاء أول SuperAdmin محلياً** | بيئة Development | Complete | لا ينطبق | Complete (CLI/Seeder) | Backend Integration | **Complete and Verified** |
| **سجلات التدقيق الإداري (Audit)** | المشرف (Admin) | Complete | Prototype HTML فقط | Not Implemented (0%) | Backend Unit | **Partially Implemented** |

---

## 6. التدقيق الشامل في أسئلة المصادقة والهوية الـ 14 (Cross-Cutting Auth Audit)

أدناه إجابات حاسمة ومدعومة بأدلة الكود والاختبارات على الأسئلة الجوهرية الـ 14 التي طرحها المالك:

### س1: هل لدينا نظام تسجيل دخول مشترك لجميع التطبيقات؟
- **الحالة الحالية:** نعم، موحد في طبقة الباك إند عبر `AuthController`، ولكنه غير مربوط بالواجهات إطلاقاً.
- **الدليل من الكود:**
  - المستخدمون العاديون (تاجر، عميل، سائق، مكتب نقل): `POST /api/identity/auth/login` في [AuthController.cs#L23-L43](file:///d:/None/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/APIs/Controllers/AuthController.cs#L23-L43).
  - المشرفون الإداريون: `POST /api/identity/auth/admin/login` في [AuthController.cs#L45-L65](file:///d:/None/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/APIs/Controllers/AuthController.cs#L45-L65).
- **الفجوة:** تطبيق الموبايل يستخدم `AuthSimulationStore` الداخلي، ومشاريع الويب لا تحتوي على نماذج تسجيل دخول.
- **الإجراء المطلوب:** ربط واجهات تسجيل الدخول في الموبايل والويب بالـ Endpoints المذكورة.

### س2: هل يستخدم التاجر والعميل والسائق ومكتب النقل Identity نفسه؟
- **الحالة الحالية:** نعم.
- **الدليل من الكود:** كائن المستخدم في الهوية هو `IdentityUser` يحفظ بيانات الحساب الموحدة (الهاتف، كلمة المرور المشفرة، حالة القفل) بمعزل عن نوع الحساب التجاري.
- **الفجوة:** لا توجد فجوة معمارية؛ الفصل بين الهوية (Identity) والملف التجاري (UserManagement) سليم ويطابق معايير Clean Architecture.
- **الإجراء المطلوب:** الحفاظ على هذا الفصل وتجنب حقن منطق الأدوار التجارية داخل جدول الهوية.

### س3: هل يستخدم مستخدم AdminWeb Identity نفسه مع أدوار إدارية وصلاحيات منفصلة؟
- **الحالة الحالية:** نعم، مع أدوار إدارية صارمة.
- **الدليل من الكود:**
  - الأدوار الإدارية معرفة في [IdentitySessionContracts.cs#L91-L108](file:///d:/None/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Application/Features/Sessions/IdentitySessionContracts.cs#L91-L108): `SuperAdmin`, `Admin`, `Support`, `FinanceAdmin`, `VerificationReviewer`.
  - خدمة `AdminLoginAsync` في [AuthService.cs](file:///d:/None/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Application/Features/Authentication/Services/AuthService.cs) تتحقق من امتلاك المستخدم لأحد هذه الأدوار، وتصدر Session بعلامة `IsAdministrativeSession = true`.
- **الفجوة:** تخزين الصلاحيات حالياً محقون كـ `InMemoryIdentityRoleAssignments`، وواجهة `AdminWeb` غير مبرمجة.
- **الإجراء المطلوب:** نقل الأدوار إلى جداول قاعدة البيانات عند الهجرة، وبناء واجهة الدخول في `AdminWeb`.

### س4: كيف يتم تحديد نوع المستخدم بعد تسجيل الدخول؟
- **الحالة الحالية:** **هنا توجد فجوة تصميمية مهمة!**
- **الدليل من الكود:**
  - استجابة تسجيل الدخول `TokenPairResponse` تعيد فقط: `AccessToken`, `RefreshToken`, `TokenType`, `ExpiresIn`, `ExpiresAtUtc`.
  - الـ JWT Access Token يحتوي فقط على: `sub` (UserId), `sid` (SessionId), والأدوار الإدارية إن وجدت. **لا يحتوي على نوع الحساب (`AccountType` أو `ProfileType`) للمستخدمين العاديين.**
  - لمعرفة نوع المستخدم، يجب على التطبيق استدعاء `GET /api/user-management/profiles/me` لقراءة حقل `AccountType` وحقل `RequesterProfileType`.
- **الفجوة:** لا يستطيع تطبيق الموبايل أو الويب معرفة شاشته التالية بمجرد فك تشفير Token الدخول دون استدعاء API إضافي.
- **الإجراء المطلوب:** توفير عقد موحد وواضح (WhoAmI) أو إرشاد الواجهات رسمياً للقيام بـ Handshake فوري بعد الدخول.

### س5: هل يوجد Endpoint واضح يعيد بيانات المستخدم الحالي ونوع حسابه وحالة ملفه وصلاحياته؟
- **الحالة الحالية:** **غير موجود كـ Endpoint واحد شامل.**
- **الدليل من الكود:**
  - `GET /api/identity/auth/me` يعيد فقط: `IdentityCurrentUserView(UserId, IsEnabled, PhoneNumberConfirmed)` كما في [IdentitySessionContracts.cs#L139-L142](file:///d:/None/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Application/Features/Sessions/IdentitySessionContracts.cs#L139-L142).
  - `GET /api/user-management/profiles/me` يعيد: تفاصيل الملف الشخصي والوثائق والحالة `Verification.Status` كما في [ProfileManagementContracts.cs#L28-L43](file:///d:/None/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Profiles/ProfileManagementContracts.cs#L28-L43).
- **الفجوة:** تشتت بيانات المستخدم بين `Identity` و`UserManagement` يتطلب من العميل إرسال استدعائين منفصلين لجمع معلومات حالته وصلاحياته.
- **الإجراء المطلوب:** إنشاء Composite Endpoint أو إثراء استجابة الملف الشخصي لتقديم صورة شاملة ومريحة للواجهات الأمامية.

### س6: هل يستطيع التطبيق تحديد الشاشة التي يجب أن يفتحها المستخدم بعد تسجيل الدخول؟
- **الحالة الحالية:** في Flutter يتم التوجيه بناءً على `AuthSimulationStore` المحلي، ولكن برمجياً عبر الـ Backend الحقيقي **يحتاج إلى دمج خطوتين**.
- **الدليل من الكود:** في [app_router.dart#L100-L200](file:///d:/None/HamoolaProject/Mobile/hamoola-mobile/lib/core/router/app_router.dart), يفحص الراوتر `activeUserId` و`currentUser.role` المخزنة محلياً.
- **الفجوة:** عند الربط الحقيقي، يجب أن يوجه الراوتر المستخدم بناءً على مصفوفة حالات تبدأ بـ `GET /api/user-management/profiles/me`:
  1. إذا كان `Profile` غير مكتمل -> شاشة إكمال البيانات.
  2. إذا كان `Verification.Status == Submitted` -> شاشة قيد المراجعة.
  3. إذا كان `Verification.Status == Rejected` -> شاشة توضيح الرفض وإعادة التقديم.
  4. إذا كان `Verification.Status == Approved` -> الشاشة الرئيسية للدور (تاجر/سائق/عميل/مكتب).
- **الإجراء المطلوب:** برمجة حارس التوجيه (Router Guard) في Flutter وReact ليعتمد على مصفوفة الحالات المسترجعة من الـ Backend.

### س7: هل يوجد تدفق واضح للمستخدم الذي سجّل ولم يستكمل بياناته؟
- **الحالة الحالية:** نعم في الباك إند، وغير مربوط في الواجهة.
- **الدليل من الكود:** عند إتمام التسجيل الأولي `POST .../complete`، يتم إنشاء `UserProfile` بحالة `VerificationStatus.Draft`.
- **الفجوة:** واجهات الموبايل لا تعترض المستخدم في حال تسجيل الدخول وهو بحالة `Draft` لإجباره على إكمال النواقص.
- **الإجراء المطلوب:** تفعيل التحقق من حالة `Draft` وإعادة توجيه المستخدم لشاشة استكمال البيانات.

### س8: هل يوجد تدفق للمستخدم الذي ينتظر التوثيق؟
- **الحالة الحالية:** نعم في الباك إند والواجهات البصرية (Flutter)، وينقصه الربط.
- **الدليل من الكود:**
  - الباك إند: `POST /api/user-management/verifications` يحول الحالة إلى `Submitted` ويمنع تعديل الملف (`VerificationLocked`).
  - الموبايل: شاشات التوثيق (`MerchantVerificationScreen`, `DriverLicenseVerificationScreen`) تحتوي على بطاقات الحالة الصفراء "قيد المراجعة".
- **الفجوة:** واجهات الموبايل لا تجلب حالة الطلب الحقيقية من `GET /api/user-management/verifications/me`.
- **الإجراء المطلوب:** ربط شاشة متابعة التوثيق بالـ API.

### س9: هل يوجد تدفق للمستخدم الذي رُفض طلبه أو طُلب منه استكمال معلومات؟
- **الحالة الحالية:** **فجوة حرجة مزدوجة (في الـ Domain وفي الـ API):**
- **الدليل من الكود:**
  1. **غياب حالة طلب الاستيضاح:** تعداد `VerificationStatus` في [ProfileVerification.cs#L29-L35](file:///d:/None/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/ProfileVerification.cs#L29-L35) يحتوي فقط على: `Draft`, `Submitted`, `Approved`, `Rejected`. لا توجد حالة `NeedsClarification` إطلاقاً.
  2. **حجب سبب الرفض:** كود [ProfileVerificationApplicationService.cs](file:///d:/None/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Verification/ProfileVerificationApplicationService.cs) يطبق سياسة صارمة تحجب ملاحظات المراجع (`InternalReason`) عن صاحب الملف لعدم تسريب ملاحظات المشرفين، مما يجعل المستخدم المرفوض يرى أنه مرفوض دون معرفة السبب أو الحقل المطلوب تصحيحه!
- **الفجوة:** عدم قدرة المستخدم على فهم سبب الرفض أو تلبية طلب استيضاح المراجع.
- **الإجراء المطلوب:** إضافة حقل `PublicReason` أو `UserFacingNotes`، وإضافة حالة `ClarificationRequested` في حال رغب المالك بذلك.

### س10: كيف يتم التعامل مع المستخدم الذي وثّق حسابه؟
- **الحالة الحالية:** مدعوم ومحمي بميزات أمنية متقدمة في الباك إند.
- **الدليل من الكود:** عند وصول الحالة إلى `Approved`:
  - يمنح المستخدم الوصول الكامل لعمليات الشحن.
  - **ميزة أمنية ذكية منفذة:** إذا قام المستخدم الموثق بتعديل بيانات حساسة في هويته أو سجله التجاري، يقوم الباك إند آلياً بإنشاء مسودة توثيق جديدة (`DraftedAfterApprovedChange`) ويطلب إعادة التحقق مع الحفاظ على تاريخ التوثيق السابق، كما تم إثباته في اختبارات `ProfileVerificationTests.cs`.
- **الفجوة:** عدم تفعيل هذه السلوكيات في واجهة Flutter.
- **الإجراء المطلوب:** ربط صلاحيات إنشاء الشحنات في واجهة الموبايل بحالة `Approved`.

### س11: كيف يتم الاحتفاظ بالجلسة وتجديد الرموز (Tokens)؟
- **الحالة الحالية:** الباك إند جاهز ومكتمل بأعلى المعايير، والواجهات تفتقر لـ Interceptors.
- **الدليل من الكود:** `POST /api/identity/auth/refresh` ينفذ تدوير الرموز مع كشف الاحتيال وإلغاء العائلة (`TokenFamilyId`).
- **الفجوة:** لا يوجد في Flutter أو Web كود يقوم بالتقاط انتهاء الـ Access Token واستدعاء Refresh تلقائياً وتحديث التخزين الآمن.
- **الإجراء المطلوب:** بناء `AuthInterceptor` في Flutter (باستخدام Dio أو ما يماثله) وفي React (باستخدام Axios/Fetch interceptor).

### س12: ماذا يحدث عند انتهاء صلاحية الرمز (Token)؟
- **الحالة الحالية:** الباك إند يعيد `401 Unauthorized`.
- **الدليل من الكود:** التحقق القياسي عبر `JwtBearerHandler` يرفض الرمز منتهي الصلاحية فوراً.
- **الفجوة:** الواجهات الحالية لا تحتوي على معالج عام لرموز `401` ينهي الجلسة المحلية ويعيد المستخدم لشاشة الدخول مع تنبيه منتهي الصلاحية.
- **الإجراء المطلوب:** برمجة معالج خطأ 401 مركزي في الواجهات.

### س13: هل يستطيع مستخدم من نوع معين الوصول إلى Endpoints خاصة بنوع آخر؟
- **الحالة الحالية:** **محمي بين الإدارة والمستخدمين، ومحمي منطقياً في الطبقة التطبيقية بين المستخدمين العاديين.**
- **الدليل من الكود:**
  - واجهات الإدارة والمراجعة محمية بـ Policies: `AdminOnly` و`VerificationReviewer`، ويرفض الباك إند أي مستخدم عادي فوراً بـ `403 Forbidden`.
  - واجهات الملف الشخصي `/api/user-management/profiles/me` تقبل أي مستخدم مسجل (`Authorize`)، ولكن عند محاولة تعديل بيانات لا تخص نوعه (مثلاً سائق يحاول تحديث بيانات السجل التجاري)، ترفض الطبقة التطبيقية ذلك بخطأ `ProfileOperationFailure.InvalidProfileType`.
- **الفجوة:** الاعتماد على فحص نوع الملف داخل Application Service وليس كـ Authorization Attribute على مستوى الـ Endpoint.
- **الإجراء المطلوب:** هذا السلوك سليم معمارياً (Defense-in-depth) ويكفي توثيقه للفريق.

### س14: هل اختبارات HTTP تثبت هذه السلوكيات فعلياً؟
- **الحالة الحالية:** نعم ومثبتة بالكامل في الباك إند (170/170)، وغير مثبتة للواجهات الأمامية.
- **الدليل من الكود:** اختبارات `Hamoola.Api.IntegrationTests` تفحص تدفقات HTTP الفعلية بما فيها قيود الصلاحيات، إنشاء وتدوير الرموز، رفع المستندات، وتهيئة SuperAdmin.
- **الفجوة:** غياب اختبارات تكاملية طرفية (E2E) تربط Flutter أو React بالباك إند الحقيقي.

---

## 7. تدقيق آلية تهيئة أول SuperAdmin في بيئة التطوير

بناءً على طلب المالك بتوفير تجربة سلسة للفريق تتيح لأي مطور تشغيل النظام واستخدام حساب إداري تجريبي موحد دون إعدادات معقدة:
- **الوضع الحالي المنفذ:**
  - تمت إضافة `SuperAdminSeeder` في `Hamoola.API/Infrastructure/SuperAdminSeeder.cs` واستدعاؤه أثناء تشغيل التطبيق في بيئة `Development`:
    ```csharp
    await app.SeedDevelopmentSuperAdminAsync();
    ```
  - آلية عمله: يتحقق من وجود أي مستخدم يحمل دور `SuperAdmin`. إذا لم يوجد، يقوم بإنشائه فوراً وبشكل Idempotent، مع تسجيل العملية في سجل التدقيق الإداري `AdministrationSuperAdminAuditSink`.
  - تم توفير سكربت `scripts/setup-dev-admin.ps1` لإعداد الـ User Secrets المحلية تلقائياً ببيانات الاعتماد التجريبية الموحدة:
    - الهاتف: `+967777000001`
    - كلمة المرور: `DevAdmin@Hamoola2026!`
    - الدور: `SuperAdmin`
- **الحماية المفروضة:**
  - يمنع تشغيل الـ Seeder قطعياً إذا لم تكن البيئة `builder.Environment.IsDevelopment()`.
  - في بيئة الـ Production، يتوفر `SuperAdminCliHandler` عبر أوامر السطر البرمجي (`dotnet run -- superadmin create ...`) لإنشاء المشرف يدوياً وبطريقة آمنة.

---

## 8. هوية وتصميم حمولة المعتمدة (Canonical Design System Specification)

تم استخراج الهوية البصرية من وثائق وكود تطبيق Flutter، وهي المرجع الحصري المعتمد لمنصات الموبايل والويب:

### 1. المسارات المرجعية للوثائق:
- [Visual-Identity.md](file:///d:/None/HamoolaProject/Mobile/docs/03-UI-UX-Design/Visual-Identity.md)
- [Current-Design-System.md](file:///d:/None/HamoolaProject/Mobile/docs/03-UI-UX-Design/Current-Design-System.md)
- [Design-Reference.md](file:///d:/None/HamoolaProject/Mobile/docs/03-UI-UX-Design/Design-Reference.md)
- كود Flutter المركزي: `Mobile/hamoola-mobile/lib/core/theme/` (`app_colors.dart`, `app_typography.dart`, `app_dimensions.dart`, `app_theme.dart`).

### 2. مصفوفة الألوان والرموز المعتمدة:
- **لون العلامة التجارية الأساسي (Primary Brand Color):** البرتقالي الدافئ الذهبي `#FF6B00` (حالة الضغط: `#E85D04`، خلفية باهتة: `#FFF0E6`). يرمز للطاقة اللوجستية والحركة وشاحنات النقل.
- **اللون المساعد (Secondary / Accent):** العنبر/الذهب `#F59E0B` و`#D97706`.
- **لوحة الكحلي والأسطح الرسمية (Navy & Slate Palette):**
  - الكحلي الداكن جداً: `#0F172A` (النصوص الرئيسية والخلفية الداكنة).
  - الكحلي المتوسط: `#1E293B` (أسطح البطاقات في الوضع الداكن).
  - الكحلي المؤسسي: `#1E3A5F` و`#163A5F` (عناوين الـ Hero والأزرار الثانوية).
- **الأسطح والخلفيات الفاتحة:**
  - الخلفية العامة: `#F8FAFC`.
  - السطح الأبيض للبطاقات: `#FFFFFF`.
  - الحدود الفاتحة: `#E2E8F0` و`#CBD5E1`.
- **ألوان الحالات الدلالية (Semantic Statuses):**
  - **النجاح والاعتماد (Success / Verified):** `#10B981` (الخلفية: `#ECFDF5`، النص: `#065F46`).
  - **التعليق والمراجعة (Warning / Pending Review):** `#D97706` و`#F59E0B` (الخلفية: `#FEF3C7`، النص: `#92400E`).
  - **الأخطاء والخطر الحقيقي فقط (Error / Danger):** `#EF4444` (الخلفية: `#FEF2F2`، النص: `#991B1B`).
  - **الحالات المحايدة (Neutral / Cancelled / Rejected):** الرمادي الداكن `#475569` مع خلفية `#F1F5F9`.

### 3. الخطوط واللغة والاتجاه:
- **الخط المعتمد الوحيد:** **Cairo** (أوزان: 400 Regular, 500 Medium, 600 SemiBold, 700 Bold).
- **الاتجاه:** **RTL First** (من اليمين إلى اليسار) كأساس لجميع شاشات المنصة.

### 4. معايير Tailwind CSS للويب (`AdminWeb` و`OfficeWeb`):
عند تفعيل Tailwind CSS في مشاريع الويب، يتم تضمين الهوية في `tailwind.config.js` كالتالي:
```javascript
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#FF6B00',
          hover: '#E85D04',
          light: '#FFF0E6',
        },
        navy: {
          900: '#0F172A',
          800: '#1E293B',
          700: '#1E3A5F',
        },
        gold: {
          500: '#F59E0B',
          600: '#D97706',
          light: '#FEF3C7',
        }
      },
      fontFamily: {
        cairo: ['Cairo', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
```

---

## 9. المشاكل البرمجية والديون التقنية المتحقق منها (Verified Technical Debt)

1. **انعدام الربط الشبكي في Flutter:** التطبيق معزول تماماً عن خادم الباك إند ويستخدم مخازن محاكاة وSQLite فقط.
2. **غياب البنية التحتية في مشاريع الويب:** `AdminWeb` و`OfficeWeb` عبارة عن قوالب فارغة خالية من Tailwind CSS، وأدوات التوجيه (Router)، والمكونات المشتركة.
3. **غياب Endpoint موحد للهوية الشاملة (`WhoAmI`):** يحتاج العميل حالياً لطلبين لجمع بيانات المستخدم وحالة توثيقه.
4. **نقص في تدفقات التوثيق:**
   - عدم وجود حالة "طلب استيضاح" (`ClarificationRequested`).
   - حجب أسباب الرفض عن المستخدم المرفوض، مما يعطل قدرته على إعادة التقديم المصحح.
5. **شجرة Git تحتوي تغييرات غير مرحلة (Dirty Working Tree):**
   - تعديلات في `Hamoola-Backend/Backend/Hamoola.API/Program.cs` و`UserProfileApplicationService.cs` و`ProfileVerification.cs`.
   - ملفات غير متتبعة بحاجة لتنسيق ودمج سليم.

---

## 10. الاختبارات وأوامر تشغيلها ونتائجها الفعلية (Automated Test Execution)

تم تشغيل الاختبارات الآلية بنجاح وكانت النتائج كالتالي:

### نتائج اختبارات الباك إند (.NET 10):
- **الأمر المنفذ:**
  ```powershell
  dotnet test Hamoola-Backend/Backend/tests/Hamoola.Administration.Tests/Hamoola.Administration.Tests.csproj --no-restore
  dotnet test Hamoola-Backend/Backend/tests/Hamoola.Identity.Tests/Hamoola.Identity.Tests.csproj --no-restore
  dotnet test Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Hamoola.UserManagement.Tests.csproj --no-restore
  dotnet test Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Hamoola.Api.IntegrationTests.csproj --no-restore
  ```
- **النتائج:**
  - `Hamoola.Administration.Tests`: **18 Passed** (0 Failed)
  - `Hamoola.Identity.Tests`: **66 Passed** (0 Failed)
  - `Hamoola.UserManagement.Tests`: **56 Passed** (0 Failed)
  - `Hamoola.Api.IntegrationTests`: **30 Passed** (0 Failed)
  - **الإجمالي: 170 اختباراً ناجحاً بنسبة 100%**.

### نتائج اختبارات تطبيق الموبايل (Flutter):
- **الأمر المنفذ:**
  ```powershell
  cd Mobile/hamoola-mobile; flutter test
  ```
- **النتائج الحقيقية:** 
  - إجمالي الاختبارات: **282 اختباراً** عبر **43 ملف اختبار**.
  - الناجحة: **256 Passed**.
  - الفاشلة: **26 Failed** (تنبيه صريح لمالك المشروع!).
  - **سبب فشل الاختبارات الـ 26:** 
    1. تم تعديل حالة الحسابات التجريبية داخل `AuthSimulationStore` في مرحلة لاحقة لتصبح `AccountVerificationStatus.verified` تلقائياً بدلاً من `unverified`، مما أدى إلى فشل اختبارات التوثيق السابقة في `prompt01_auth_simulation_test.dart` و`prompt02_client_identity_verification_test.dart` التي كانت تتوقع أن تبدأ الحسابات كـ `unverified`.
    2. تداخل وتضارب وصول التخزين الذاكري لـ `sqflite` عند التشغيل المتوازي عبر ملفات الاختبار المتعددة (`You are changing sqflite default factory`).
  - **ملاحظة للمالك:** هذه الاختبارات كانت تفحص الـ Simulation الداخلي فقط، وتثبت وجود تراجع جزئي (Regression) في حالة الحسابات التجريبية الافتراضية داخل كود Flutter يجب تصحيحه قبل الربط.

---

## 11. القرارات المحسومة والمعتمدة من مالك المشروع (Decisions Approved by Project Owner)

تمت مناقشة وحسم القرارات الأربعة الأساسية تفاعلياً مع مالك المشروع واعتمادها رسمياً في [database-design-decisions.md](file:///d:/None/HamoolaProject/docs/architecture/database-design-decisions.md):

1. **إضافة حالة "طلب استيضاح" (`ClarificationRequested`) [ADR-DB-07]:**
   - **القرار:** `Approved` ✅
   - **التطبيق:** اعتماد حالة رسمية وسيطة تسمح للمشرف بطلب نواقص معينة وإعادة فتح تعديل المستندات المطلوبة للمستخدم دون رفض حسابه كلياً.
2. **إظهار سبب الرفض/الاستيضاح للمستخدم (`PublicNotes` مقابل `InternalNotes`) [ADR-DB-08]:**
   - **القرار:** `Approved` ✅
   - **التطبيق:** الفصل الصارم بين حقل ملاحظات علني يقرأه المستخدم في التطبيق لتصحيح النواقص، وحقل ملاحظات سري داخلي للتدقيق والتحقيقات الإدارية في إدارة حمولة.
3. **تصميم عقد Endpoint الموحد (`GET /api/me`) [ADR-DB-09]:**
   - **القرار:** `Approved` ✅
   - **التطبيق:** بناء نقطة دخول موحدة لكافة الواجهات (Flutter وWeb) تعيد الهوية ونوع الحساب وحالة التوثيق وملاحظات الاستيضاح والأدوار الإدارية بطلب واحد لتوجيه الشاشات فوراً.
4. **استراتيجية التأسيس وقاعدة البيانات أولاً (Database-First Foundation عبر الشريحة 0) [ADR-DB-10]:**
   - **القرار:** `Approved` ✅
   - **التطبيق:** البدء بالشريحة 0 فوراً لتنظيف Git وتفعيل PostgreSQL عبر Docker Compose وتوليد الـ Migrations قبل فتح فروع الواجهات لضمان ديمومة وثبات البيانات.

---

## 12. خطة الاستكمال المرحلية المبنية على الشرائح الرأسية (Vertical-Slice Implementation Roadmap)

تقسيم العمل المقترح لا يعتمد فقط على (Backend مقابل Frontend)، بل يعتمد على **شرائح رأسية متكاملة (Vertical Slices)** لكل سيناريو ومستخدم:

```mermaid
flowchart LR
    S0[Slice 0: Foundation & Core Contracts] --> S1[Slice 1: Auth Handshake & Token Interceptors]
    S1 --> S2[Slice 2: Merchant Vertical Slice]
    S1 --> S3[Slice 3: Customer Vertical Slice]
    S1 --> S4[Slice 4: Driver Vertical Slice]
    S1 --> S5[Slice 5: Transport Office Web Slice]
    S1 --> S6[Slice 6: Admin Web Platform Slice]
```

### الشريحة 0: التأسيس المعماري ونظافة Git وقاعدة البيانات (Foundation & Database)
- تنظيف شجرة Git وترحيل التعديلات العالقة إلى فروع ميزات مخصصة.
- تنفيذ هجرة PostgreSQL على مستوى الموديولات وتفعيل جداول الـ Identity والـ Profiles والـ Verifications والـ Audit.
- تثبيت Tailwind CSS وخط Cairo في مشروعي `AdminWeb` و`OfficeWeb`.

### الشريحة 1: شريحة المصادقة الموحدة وإدارة الجلسات (Authentication Core Slice)
- إضافة الـ Endpoint الموحد `GET /api/me` في الباك إند.
- بناء طبقة استدعاء HTTP في Flutter باستخدام Dio + Secure Storage لتخزين الرموز والـ Refresh التلقائي.
- ربط شاشتي تسجيل الدخول وOTP في Flutter بالباك إند.

### الشريحة 2: الشريحة الرأسية للتاجر (Merchant Vertical Slice)
- **Backend:** التحقق من جاهزية متطلبات التاجر (السجل التجاري والبيانات الشخصية).
- **Flutter:** استبدال `MerchantSimulationStore` بـ Repositories حقيقية تستدعي `/api/user-management/profiles/me` ورفع المستندات.
- **التوجيه:** فحص حالة التوثيق وتوجيه التاجر إلى `MerchantHomeScreen` فقط بعد التحقق.

### الشريحة 3: الشريحة الرأسية للعميل (Customer / Client Vertical Slice)
- **Backend:** التحقق من مسار تسجيل العميل الفردي دون إلزامه بمستندات تجارية.
- **Flutter:** ربط ملف العميل وشاشته الرئيسية بالباك إند.

### الشريحة 4: الشريحة الرأسية للسائق (Driver Vertical Slice)
- **Backend:** مراجعة وثائق رخصة القيادة والسيارة والتأكد من مطابقة العقود.
- **Flutter:** ربط شاشات رفع رخصة القيادة والسيارة ومتابعة حالة الاعتماد بالسيرفر.

### الشريحة 5: الشريحة الرأسية لمكتب النقل (Transport Office Web Slice)
- **Web:** بناء واجهة مكتب النقل في `OfficeWeb` (React + Tailwind).
- **التدفق:** تسجيل، إدخال بيانات المالك الحقيقي، رفع السجل التجاري، رفع ترخيص النقل المستقل، ومتابعة حالة التوثيق.

### الشريحة 6: الشريحة الرأسية لإدارة المنصة (Admin Platform Web Slice)
- **Web:** بناء واجهة المشرف في `AdminWeb` (React + Tailwind).
- **التدفق:** تسجيل دخول المشرف الإداري، استعراض طابور المراجعة `/review-queue`، فحص الوثائق المرفوعة، وتنفيذ قرارات الاعتماد أو الرفض أو طلب الاستيضاح، مع استعراض سجلات التدقيق الإداري.

---
**نهاية تقرير التدقيق.**  
*تم إنشاء هذا التقرير بحيادية هندسية تامة وصراحة مطلقة بناءً على فحص الأكواد والاختبارات الفعلية لمنصة حمولة.*
