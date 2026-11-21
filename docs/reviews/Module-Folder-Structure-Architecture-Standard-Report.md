# التقرير المعماري النهائي: اعتماد المعيار الموحد لهيكلية وتنظيم المجلدات والملفات في منصة Hamoola

**تاريخ التقرير:** 22 نوفمبر 2026  
**الصفة الهندسية:** Software Architect & Lead Backend Engineer (`$engineering-partner`)  
**النطاق:** كامل موديولات الباك إند (`Hamoola.Identity`, `Hamoola.UserManagement`, `Hamoola.Administration`، والموديولات المستقبلية)  
**المستودع:** `HamoolaProject` (مع تحديث Subtree في `hamula-backend`)  
**المرجع الرسمي:** [module-folder-structure-standard.md](file:///d:/None/HamoolaProject/docs/architecture/module-folder-structure-standard.md)  

---

## 1. المعيار المعماري النهائي المعتمد (The Approved Standard)

تم اعتماد القرار المعماري النهائي والموحد لجميع موديولات منصة **حمولة (Hamoola)**:

> **Layer-Based Architecture at Module Level + Feature-Based Organization within Layers.**  
> (معمارية مبنية على الطبقات الأربع على مستوى الموديول + تنظيم مبني على الميزات والوظائف داخل كل طبقة).

### البنية القياسية المرجعية:
```text
ModuleName/
│
├── APIs/                                   # بروتوكول HTTP (Minimal API Endpoints / Controllers)
│   ├── Endpoints/                          # مسارات الـ API منظمة حسب الميزة
│   │   └── FeatureName/
│   ├── Contracts/                          # عقود HTTP الحصرية
│   ├── Filters/                            # فلاتر المسارات المشتركة
│   └── Extensions/                         # امتدادات المجموعات والمسارات
│
├── Application/                            # حالات الاستخدام والتنسيق (Use Cases & Orchestration)
│   ├── Features/                           # تنظيم الميزات
│   │   └── FeatureName/
│   │       ├── DTOs/                       # كائنات نقل البيانات الخاصة بالميزة
│   │       ├── Validators/                 # قواعد التحقق من المدخلات
│   │       ├── Services/                   # خدمات التطبيق وحالات الاستخدام
│   │       └── Abstractions/               # واجهات التجريد الخاصة بالميزة
│   ├── Abstractions/                       # واجهات التجريد المشتركة داخل الموديول
│   ├── Common/                             # نماذج ومساعدات مشتركة داخل الموديول
│   └── DependencyInjection/                # تسجيل خدمات التطبيق في DI
│
├── Domain/                                 # قواعد الأعمال الأساسية والمفاهيم (Core Business Logic)
│   ├── Features/                           # كائنات النطاق بحسب الميزة (عند الحاجة)
│   │   └── FeatureName/
│   │       ├── Entities/                   # الكيانات وجذور التجميع
│   │       ├── ValueObjects/               # كائنات القيمة عديمة الهوية
│   │       ├── Enums/                      # التعدادات الخاصة بالنطاق
│   │       ├── Policies/                   # سياسات وقواعد الأعمال
│   │       └── Events/                     # أحداث النطاق (Domain Events)
│   ├── Entities/                           # الكيانات العامة للموديول
│   ├── Enums/                              # التعدادات العامة للموديول
│   ├── Shared/                             # عناصر النطاق المشتركة
│   └── Exceptions/                         # استثناءات قواعد الأعمال الخاصة بالموديول
│
├── Infrastructure/                         # تفاصيل التنفيذ التقني ومخازن التخزين
│   ├── Persistence/                        # إدارة البيانات والتخزين
│   │   └── InMemory/Stores/                # المخازن المؤقتة الحالية
│   ├── ExternalServices/                   # الخدمات والمزودات الخارجية
│   ├── Security/                           # التشفير وتوليد وحماية التوكنات
│   ├── BackgroundServices/                 # المهام المجدولة والوظائف الخلفية (Hosted Services)
│   └── DependencyInjection/                # تسجيل خدمات البنية التحتية والمخازن في DI
│
└── ModuleRegistration.cs                   # نقطة الدخول والتسجيل المعمارية الموحدة للموديول
```

---

## 2. جدول مقارنة الهيكلية: قبل التعديل مقابل بعد التعديل

| المكون / الطبقة | الهيكلية السابقة (Before) | الهيكلية المعتمدة المنفذة (After) | الأثر والقيمة الهندسية المحققة |
| :--- | :--- | :--- | :--- |
| **نقطة تسجيل الموديول** | كانت موزعة داخل كلاسات امتدادات فرعية في `Infrastructure/` أو داخل `Hamoola.API/Program.cs` | كل موديول يمتلك `ModuleRegistration.cs` في جذره (`Hamoola.Identity`, `Hamoola.UserManagement`, `Hamoola.Administration`) | توحيد واجهة التسجيل لجميع الموديولات؛ يمكن للـ Host استدعاء `Register<Module>()` دون الحاجة لمعرفة تفاصيل البنية التحتية الداخلية |
| **واجهات الـ APIs** | تباين في الأسلوب: Identity وAdministration تستخدم MVC Controllers، بينما UserManagement تستخدم Minimal APIs | تم اعتماد **Minimal APIs** كمعيار رسمي لجميع الميزات والموديولات الجديدة، مع إبقاء Controllers الحالية في `APIs/Controllers/` مؤقتاً | وضوح مسار التطور المستقبلي دون كسر الـ APIs العاملة حالياً |
| **تنظيم Application** | بعض الواجهات كانت في مجلد عام `Application/Interfaces/`، والبعض الآخر داخل `Features/` | تم توحيد الواجهات المشتركة في `Application/Abstractions/`، والواجهات الخاصة بالميزات داخل `Features/<Feature>/Abstractions/` | منع الفوضى والتجميع العشوائي للواجهات، ورفع درجة التماسك (High Cohesion) |
| **مشاريع الاختبارات** | ملفات الاختبارات كانت مكدسة بشكل مسطح داخل جذر مشاريع الاختبارات دون تقسيم واضح | تم تنظيم الاختبارات بحسب الميزات: `Unit/Features/<Feature>/`، إضافة مجلد `Common/`، ومجلد `Architecture/` لاختبارات القواعد المعمارية | سهولة تتبع تغطية كل ميزة، وإمكانية إضافة اختبارات معمارية آلية تمنع الانتكاس البرمجي |
| **حماية حدود المعمارية** | كانت القواعد المعمارية مجرد توجيهات نصية غير مفحوصة برمجياً | تمت إضافة **Architecture Tests** آلية تعتمد على الـ Reflection وxUnit داخل كل مشروع اختبارات | فحص فوري ومستمر لعدم اختراق حدود الطبقات عند كل عملية بناء (Build) دون الحاجة لحزم طرف ثالث ثقيلة |

---

## 3. الفروقات بين الموديولات الحالية ومبررات الاستثناءات

### 1. موديول `Hamoola.Identity`
- **الحالة:** يعتمد على ASP.NET Core Identity وMVC Controllers (`APIs/Controllers/`).
- **مبرر الاستثناء الأول (بقاء Controllers مؤقتاً):**
  الـ Endpoints الحالية في Identity مغطاة بـ 58 اختبار وحدة و26 اختبار تكامل HTTP وتعمل بكفاءة 100%. تحويلها إلى Minimal APIs أثناء هذه المرحلة قد يسبب تشتيتاً ومخاطر غير مبررة؛ لذا تم تثبيتها في `APIs/Controllers/` على أن يتم الانتقال إلى Minimal APIs في تذكرة مخصصة ضمن خطة الـ Sprint.
- **مبرر الاستثناء الثاني (`ApplicationUser` في اختبار المعمارية):**
  كشفت اختبارات المعمارية الآلية أن `PasswordManagementService` و`AuthService` تعتمد على `UserManager<ApplicationUser>` المحقون في طبقة التطبيق. هذا اقتران معروف مع مكتبة ASP.NET Core Identity. تم توثيق هذا الاستثناء في `IdentityArchitectureTests` وتتبعه كبند تحسين معماري (Technical Debt) لاستبداله لاحقاً بواجهة تجريد محايدة (`IIdentityUserManager`).

### 2. موديول `Hamoola.UserManagement`
- **الحالة:** يتبع Minimal APIs بالكامل (`APIs/Endpoints/RegistrationApiEndpoints.cs`, `ProfileApiEndpoints.cs`).
- **التوافق:** مطابق بنسبة 100% لمعايير الـ Layer-Based + Feature-Based والـ Architecture Tests تجتاز بالكامل دون أي استثناء.

### 3. موديول `Hamoola.Administration`
- **الحالة:** موديول إداري يحتوي `APIs/Controllers/AdminAuditController.cs` و`AdministrationStatusController.cs`.
- **التوافق:** مطابق لمعايير عزل النطاق وحالات الاستخدام، واختبارات المعمارية تجتاز بنسبة 100%.

---

## 4. جدول مسارات الملفات (File Organization & Mapping Table)

### 4.1 موديول `Hamoola.UserManagement`

| الملف / المكون | المسار الأصلي (Current Path) | المسار المعماري المعتمد (Target Path) |
| :--- | :--- | :--- |
| **نقطة تسجيل الموديول** | *غير موجود* | `Modules/UserManagement/ModuleRegistration.cs` |
| **عقود المخازن** | `Application/Interfaces/IRegistrationStore.cs` | `Application/Abstractions/IRegistrationStore.cs` |
| **عقود ملفات المستخدم** | `Application/Interfaces/IUserProfileStores.cs` | `Application/Abstractions/IUserProfileStores.cs` |
| **مسارات التسجيل** | `APIs/Endpoints/RegistrationApiEndpoints.cs` | `APIs/Endpoints/RegistrationApiEndpoints.cs` |
| **مسارات الملفات والتوثيق** | `APIs/Endpoints/ProfileApiEndpoints.cs` | `APIs/Endpoints/ProfileApiEndpoints.cs` |
| **مخازن الذاكرة** | `Infrastructure/InMemoryRegistrationStore.cs` | `Infrastructure/Persistence/InMemory/Stores/InMemoryRegistrationStore.cs` |
| **مخازن الملفات** | `Infrastructure/InMemoryProfileStores.cs` | `Infrastructure/Persistence/InMemory/Stores/InMemoryProfileStores.cs` |
| **خدمة التنظيف الخلفية** | `Infrastructure/RegistrationCleanupService.cs` | `Infrastructure/BackgroundServices/RegistrationCleanupService.cs` |
| **حماية التوكنات** | `Infrastructure/RegistrationTokenProtector.cs` | `Infrastructure/Security/RegistrationTokenProtector.cs` |
| **حقن التبعيات** | `Infrastructure/UserManagementModuleExtensions.cs` | `Infrastructure/DependencyInjection/UserManagementModuleExtensions.cs` |

### 4.2 موديول `Hamoola.Identity`

| الملف / المكون | المسار الأصلي (Current Path) | المسار المعماري المعتمد (Target Path) |
| :--- | :--- | :--- |
| **نقطة تسجيل الموديول** | *غير موجود* | `Modules/Identity/ModuleRegistration.cs` |
| **وحدات التحكم** | `APIs/Controllers/*.cs` | `APIs/Controllers/*.cs` (مؤقتاً) |
| **مخازن الذاكرة** | `Infrastructure/InMemory*.cs` | `Infrastructure/Persistence/InMemory/Stores/*.cs` |
| **مهام التنظيف الخلفية** | `Infrastructure/*CleanupService.cs` | `Infrastructure/BackgroundServices/*CleanupService.cs` |
| **إصدار التوكنات** | `Infrastructure/IdentityAccessTokenIssuer.cs` | `Infrastructure/Security/IdentityAccessTokenIssuer.cs` |
| **حقن التبعيات** | `Infrastructure/IdentityModuleExtensions.cs` | `Infrastructure/DependencyInjection/IdentityModuleExtensions.cs` |

### 4.3 موديول `Hamoola.Administration`

| الملف / المكون | المسار الأصلي (Current Path) | المسار المعماري المعتمد (Target Path) |
| :--- | :--- | :--- |
| **نقطة تسجيل الموديول** | *غير موجود* | `Modules/Administration/ModuleRegistration.cs` |
| **مخازن التدقيق والإعدادات** | `Infrastructure/InMemory*.cs` | `Infrastructure/Persistence/InMemory/Stores/*.cs` |
| **حقن التبعيات** | `Infrastructure/AdministrationModuleExtensions.cs` | `Infrastructure/DependencyInjection/AdministrationModuleExtensions.cs` |

---

## 5. هيكلية الاختبارات ونتائج الـ Architecture Tests الآلية

تمت إضافة مجلد `Architecture/` في مشاريع الاختبارات الثلاثة، ويحتوي على اختبارات آلية تعتمد على تقنية Reflection لفحص سلامة الكود:

```text
tests/
├── Hamoola.Identity.Tests/
│   ├── Unit/Features/
│   │   ├── AccountSecurity/AccountSecurityTests.cs
│   │   ├── Authentication/AuthenticationAndSessionTests.cs
│   │   ├── Provisioning/IdentityAccountProvisioningTests.cs
│   │   ├── Authorization/IdentityRoleAuthorizationTests.cs
│   │   ├── PasswordManagement/PasswordManagementTests.cs
│   │   └── PhoneVerification/RegistrationOtpTests.cs
│   └── Architecture/IdentityArchitectureTests.cs
│
├── Hamoola.UserManagement.Tests/
│   ├── Unit/Features/
│   │   ├── Registration/CompleteRegistrationTests.cs
│   │   ├── Registration/RegistrationOrchestrationTests.cs
│   │   ├── Profiles/UserProfileCreationTests.cs
│   │   └── Verification/ProfileVerificationTests.cs
│   └── Architecture/UserManagementArchitectureTests.cs
│
├── Hamoola.Administration.Tests/
│   ├── Unit/Features/
│   │   ├── Audit/AdminAuditServiceTests.cs
│   │   ├── Audit/AdminControllersTests.cs
│   │   ├── Authorization/AdministrationAuthorizationTests.cs
│   │   └── SystemStatus/AdministrationStatusServiceTests.cs
│   ├── Common/TestHelpers.cs
│   └── Architecture/AdministrationArchitectureTests.cs
│
└── Hamoola.Api.IntegrationTests/
    ├── Identity/IdentityApiIntegrationTests.cs
    ├── UserManagement/UserManagementApiIntegrationTests.cs
    └── Infrastructure/HamoolaWebApplicationFactory.cs
```

### نتائج تنفيذ الاختبارات الآلية الميدانية:
- **`Hamoola.Administration.Tests`:** 18 Passed, 0 Failed, 0 Skipped (تتضمن 2 Architecture Tests).
- **`Hamoola.UserManagement.Tests`:** 53 Passed, 0 Failed, 0 Skipped (تتضمن 3 Architecture Tests).
- **`Hamoola.Identity.Tests`:** 61 Passed, 0 Failed, 0 Skipped (تتضمن 3 Architecture Tests).
- **`Hamoola.Api.IntegrationTests`:** 26 Passed, 0 Failed, 0 Skipped.
- **الإجمالي الكلي:** **158 اختباراً ناجحاً بنسبة 100% (0 أخطاء بناء، 0 فشل).**

---

## 6. المشاكل المعمارية المكتشفة التي لم تتم معالجتها (Tracked Technical Debt)

تم حصر وتوثيق المشاكل التالية لإدراجها في خطة الـ Sprints القادمة وتجنب خلطها مع إعادة تنظيم المجلدات:
1. **الاقتران المباشر مع `UserManager<ApplicationUser>` في Identity Application Layer:**
   - *التشخيص:* تعتمد خدمات `AuthService` و`PasswordManagementService` مباشرة على `UserManager<ApplicationUser>` الذي ينتمي للـ Infrastructure.
   - *الحل المخطط:* استخراج واجهة تجريد `IIdentityUserManager` أو `IUserAccountStore` في Application Layer.
2. **تضخم خدمة `ProfileVerificationApplicationService` (SRP Violation):**
   - *التشخيص:* الخدمة تجمع بين معالجة صيغ وتواقيع الوثائق وإدارة حالات سير عمل التحقق في موديول UserManagement.
   - *الحل المخطط:* تجزئتها إلى `DocumentVerificationProcessor` و`VerificationWorkflowManager` (مسجلة كمهمة BACKLOG-06 في Sprint 1).
3. **انتقال Identity Controllers إلى Minimal APIs:**
   - *التشخيص:* تباين نمط الـ APIs بين Identity (MVC Controllers) وبقية المنصة (Minimal APIs).
   - *الحل المخطط:* ترحيل مسارات Identity إلى Minimal APIs بعد اكتمال مرحلة الإغلاق الحالية.

---

## 7. دليل إرشادي لتطبيق المعيار على الميزات والموديولات القادمة

عندما يبدأ أي مهندس أو وكيل ذكاء اصطناعي العمل على ميزة جديدة:
1. **حدد الطبقة المناسبة لكل ملف أولاً:**
   - هل هو كود يتعامل مع HTTP؟ -> ضعه في `APIs/Endpoints/<Feature>/`.
   - هل هو حالة استخدام أو DTO؟ -> ضعه في `Application/Features/<Feature>/`.
   - هل هو كيان أو قاعدة أعمال خالصة؟ -> ضعه في `Domain/`.
   - هل هو مخزن أو تكامل تقني؟ -> ضعه في `Infrastructure/Persistence/` أو `ExternalServices/`.
2. **سجل في `ModuleRegistration.cs`:** تأكد من أن أي خدمة جديدة مسجلة ضمن امتداد DI التابع للموديول، ومربوطة في `ModuleRegistration`.
3. **اكتب اختبارات الوحدة في `Unit/Features/<Feature>/`:** ونفّذ اختبارات المعمارية للتأكد من عدم انتهاك حدود الطبقات.
4. **تأكد من نجاح الـ 158 اختباراً:** لا تقبل أي PR يقلل من نسبة نجاح الاختبارات عن 100%.

---

## 8. فهرس الوثائق المحدثة

1. [module-folder-structure-standard.md](file:///d:/None/HamoolaProject/docs/architecture/module-folder-structure-standard.md) — المعيار المعماري الرسمي المعتمد.
2. [module-boundaries.md](file:///d:/None/HamoolaProject/docs/architecture/module-boundaries.md) — حدود الموديولات والتكامل البيني.
3. [AGENTS.md](file:///d:/None/HamoolaProject/AGENTS.md) — ميثاق الوكلاء والسياسات الموحدة.
4. [CONTRIBUTING.md](file:///d:/None/HamoolaProject/CONTRIBUTING.md) — دليل المساهمة المحدث.
5. [agent-development-guide.md](file:///d:/None/HamoolaProject/docs/ai/agent-development-guide.md) — دليل تنسيق وعمل الوكلاء.
6. [Module-Folder-Structure-Architecture-Standard-Report.md](file:///d:/None/HamoolaProject/docs/reviews/Module-Folder-Structure-Architecture-Standard-Report.md) — هذا التقرير الشامل.
