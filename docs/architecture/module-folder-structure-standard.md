# المعيار المعماري الموحد لهيكلية وتنظيم المجلدات والملفات — Hamoola Module Architecture & Folder Structure Standard

---

## 1. القرار المعماري المعتمد (Architectural Decision)

تعتمد منصة **Hamoola** المعيار التالي كأساس هيكلي وتنظيمي موحد لجميع موديولات الباك إند الحالية والمستقبلية:

> **Layer-Based Architecture at Module Level + Feature-Based Organization within Layers.**  
> (معمارية مبنية على الطبقات الأربع على مستوى الموديول + تنظيم مبني على الميزات والوظائف داخل كل طبقة).

### الأهداف الجوهرية لهذا المعيار:
1. **الاتساق التام:** تمكين أي مهندس أو وكيل ذكاء اصطناعي (AI Agent) من التنقل بين موديولات النظام (`Identity`, `UserManagement`, `Administration`, والموديولات القادمة) بنفس الذهنية وبنفس توقعات أماكن الملفات والعقود والخدمات.
2. **الفصل الصارم للمسؤوليات (Separation of Concerns):** عزل واجهات HTTP، ومنطق التطبيق وحالات الاستخدام، وقواعد النطاق الأساسية (Domain)، وتفاصيل التخزين والبنية التحتية.
3. **التنظيم بالوظائف والميزات (High Cohesion):** تجنب تكديس مئات الملفات غير المترابطة داخل مجلدات عامة فضفاضة (مثل مجلد ضخم للـ DTOs أو Services أو Interfaces)، وجمع متعلقات كل ميزة معاً داخل طبقتها.
4. **حماية التبعيات آلياً (Enforceable Dependency Direction):** ضمان اتجاه الاعتماديات المعمارية عبر اختبارات آلية (`ArchitectureTests`) لمنع تسرب تفاصيل البنية التحتية إلى النطاق أو التطبيق.

---

## 2. الهيكلية المرجعية الموحدة (The Standard Reference Template)

```text
ModuleName/
│
├── APIs/                                   # طبقة واجهات HTTP الخارجية (Endpoints / Controllers)
│   ├── Endpoints/                          # مسارات الـ Minimal APIs منظمة حسب الميزات
│   │   └── FeatureName/
│   │       └── FeatureEndpoints.cs
│   ├── Controllers/                        # وحدات التحكم MVC (تبقى لـ Identity مؤقتاً لحين الانتقال)
│   ├── Contracts/                          # عقود HTTP الحصرية (عند اختلافها عن عقود Application)
│   ├── Filters/                            # فلاتر الـ Endpoint المشتركة
│   └── Extensions/                         # امتدادات تسجيل المسارات والمجموعات (Route Groups)
│
├── Application/                            # طبقة حالات الاستخدام وتنسيق العمليات (Use Cases & Orchestration)
│   ├── Features/                           # تنظيم حالات الاستخدام بحسب الميزات
│   │   └── FeatureName/
│   │       ├── DTOs/                       # كائنات نقل البيانات الخاصة بالميزة
│   │       ├── Validators/                 # قواعد التحقق من المدخلات
│   │       ├── Services/                   # خدمات التطبيق وحالات الاستخدام الخاصة بالميزة
│   │       └── Abstractions/               # واجهات التجريد الخاصة بالميزة فقط
│   ├── Abstractions/                       # واجهات التجريد المشتركة بين ميزات الموديول
│   ├── Common/                             # نماذج أو مساعدات مشتركة داخل الموديول
│   └── DependencyInjection/                # تسجيل خدمات التطبيق في DI
│
├── Domain/                                 # طبقة قواعد الأعمال الأساسية والمفاهيم (Core Business Logic)
│   ├── Features/                           # تنظيم كائنات النطاق حسب الميزة (عند الحاجة للفرز)
│   │   └── FeatureName/
│   │       ├── Entities/                   # الكيانات وجذور التجميع (Entities & Aggregates)
│   │       ├── ValueObjects/               # كائنات القيمة عديمة الهوية المستقلة
│   │       ├── Enums/                      # التعدادات الخاصة بالنطاق
│   │       ├── Policies/                   # سياسات وقواعد الأعمال المستقلة
│   │       └── Events/                     # أحداث النطاق (Domain Events)
│   ├── Entities/                           # الكيانات العامة للموديول
│   ├── Enums/                              # التعدادات العامة للموديول
│   ├── Shared/                             # عناصر النطاق المشتركة
│   └── Exceptions/                         # استثناءات قواعد الأعمال الخاصة بالموديول
│
├── Infrastructure/                         # طبقة تفاصيل التنفيذ والتقنيات (Implementation Details)
│   ├── Persistence/                        # إدارة البيانات والتخزين
│   │   └── InMemory/                       # التنفيذ المؤقت الحالي (In-Memory Stores)
│   │       └── Stores/
│   │           └── FeatureName/            # مخازن البيانات منظمة حسب الميزة أو المسؤولية
│   ├── ExternalServices/                   # تكامل الخدمات الخارجية (SMS, Email, Payment Gateway)
│   ├── Security/                           # أدوات التشفير والتوكنات وحماية البيانات
│   ├── BackgroundServices/                 # وظائف التنظيف والمهام الخلفية المجدولة (Hosted Services)
│   └── DependencyInjection/                # تسجيل خدمات البنية التحتية والمخازن في DI
│
└── ModuleRegistration.cs                   # نقطة الدخول والتسجيل المعمارية الرسمية للموديول
```

> [!IMPORTANT]
> **قاعدة الاستحقاق الفعلي:** هذه البنية معيار مرجعي وليست قائمة إجبارية بإنشاء مجلدات فارغة. لا تُنشأ مجلدات مثل `Filters/` أو `Policies/` أو `Events/` إلا عند وجود حاجة برمجية حقيقية لملف يوضع داخلها. المجلدات الفارغة محظورة تماماً.

---

## 3. المسؤوليات والقواعد التفصيلية لكل طبقة

### 3.1 طبقة الـ APIs (`APIs/`)
- **المسؤولية الحصرية:** التعامل مع بروتوكول HTTP ومدخلاته ومخرجاته.
- **ما يجب أن تحتويه:**
  - قراءة الـ Route Parameters، Query Strings، Headers، وRequest Body.
  - التحقق المبدئي لسلامة صيغة الطلب على مستوى HTTP.
  - تطبيق سياسات المصادقة والتفويض (`[Authorize]`, Policies, Rate Limiting).
  - تفويض التنفيذ فوراً إلى Application Service أو Use Case.
  - تحويل نتيجة العملية إلى كود استجابة معتمد (`200 OK`, `201 Created`, `400 BadRequest`, `404 NotFound`).
- **المحظورات الصارمة:**
  - يُمنع منعاً باتاً وضع Business Logic أو معالجة بيانات داخل الـ Endpoint أو Controller.
  - يُمنع وصول الـ Endpoint المباشر إلى مخازن البيانات (Stores أو DbContext) متجاوزاً طبقة Application.
- **المعيار المعتمد:** استخدام **Minimal APIs** لجميع الميزات والموديولات الجديدة. موديول `Identity` يحتفظ بـ Controllers الحالية مؤقتاً لحين نقلها في تذكرة مخصصة ومختبرة.

---

### 3.2 طبقة التطبيق (`Application/`)
- **المسؤولية الحصرية:** تنسيق حالات الاستخدام (Use Case Orchestration)، إدارة تدفق العمليات، استدعاء كائنات الـ Domain، وتنسيق الحفظ والتواصل عبر واجهات التجريد.
- **ما يجب أن تحتويه:**
  - `Features/<FeatureName>/`: كل ميزة تحتوي DTOs وServices وValidators الخاصة بها.
  - `Abstractions/`: واجهات التجريد التي تحتاجها الميزة (مثل واجهات المخازن أو مزودي الخدمة).
- **قواعد الاستخدام:**
  - لا تجعل Application تعتمد على تنفيذ ملموس (Concrete Implementation) من Infrastructure.
  - استخدم DTOs واضحة ومحددة لنقل البيانات بين APIs والتطبيق.
  - لا تفرض نمط CQRS أو مكتبات MediatR على ميزات CRUD البسيطة؛ استخدم CQRS فقط عندما يكون هناك تعقيد حقيقي أو تباين جذري بين مسارات القراءة ومسارات الكتابة.

---

### 3.3 طبقة النطاق (`Domain/`)
- **المسؤولية الحصرية:** تمثيل مفاهيم الأعمال وقواعدها وسياساتها الجوهرية (Enterprise & Core Business Logic).
- **ما يجب أن تحتويه:**
  - الكيانات وجذور التجميع (Entities & Aggregate Roots) ذات السلوك المحمي.
  - كائنات القيمة عديمة الهوية (Value Objects) التي تتسم بالثبات (Immutability) والتحقق الذاتي.
  - التعدادات (Domain Enums) وسياسات الأعمال (Business Policies).
  - أحداث النطاق (Domain Events) والاستثناءات الخاصة بالأعمال (Business Exceptions).
- **المحظورات الصارمة:**
  - طبقة النطاق مستقلة ونقية تماماً؛ **لا تعتمد إطلاقاً على Application أو APIs أو Infrastructure أو ASP.NET Core**.
  - يُمنع وضع DTOs أو DbContext أو مخازن InMemory داخل Domain.

---

### 3.4 طبقة البنية التحتية (`Infrastructure/`)
- **المسؤولية الحصرية:** تقديم التنفيذ الفعلي والتقني (Concrete Implementation) للعقود وواجهات التجريد التي عرفتها طبقة Application.
- **ما يجب أن تحتويه:**
  - `Persistence/`: مخازن التخزين الحالية (`InMemory`) وتكوينات EF Core وقواعد البيانات مستقبلاً (`PostgreSQL`).
  - `ExternalServices/`: تكاملات مزودي الرسائل النصية، والبريد، والخدمات الحكومية الخارجية.
  - `Security/`: مولدات التوكنات، حماية المفاتيح، والتشفير.
  - `BackgroundServices/`: الوظائف الدورية والمهام المجدولة (مثل تنظيف الجلسات المنتهية أو محاولات الـ OTP).
  - `DependencyInjection/`: تسجيل كافة الخدمات والمخازن في حاوية حقن التبعيات.
- **المحظورات الصارمة:**
  - يُمنع وضع أي منطق أعمال (Business Logic) داخل Infrastructure.
  - يجب أن يكون التبديل من In-Memory إلى PostgreSQL ممكناً بمجرد إضافة Implementation جديد للمخازن دون تعديل سطر واحد في Application أو Domain.

---

## 4. قواعد التسمية والـ Namespaces (Naming & Namespace Conventions)

### 4.1 اتساق الـ Namespaces مع المسار الفيزيائي للملفات
يجب أن يعكس الـ Namespace المسار الهيكلي للملف بدقة:
```csharp
// APIs Layer
namespace Hamoola.UserManagement.APIs.Endpoints.Registration;

// Application Layer
namespace Hamoola.UserManagement.Application.Features.Registration.Services;
namespace Hamoola.UserManagement.Application.Features.Registration.DTOs;
namespace Hamoola.UserManagement.Application.Abstractions;

// Domain Layer
namespace Hamoola.UserManagement.Domain.Entities;
namespace Hamoola.UserManagement.Domain.Enums;

// Infrastructure Layer
namespace Hamoola.UserManagement.Infrastructure.Persistence.InMemory.Stores;
namespace Hamoola.UserManagement.Infrastructure.BackgroundServices;
namespace Hamoola.UserManagement.Infrastructure.DependencyInjection;
```

### 4.2 معايير تسمية العناصر البرمجية
- **الملفات والـ Classes:** PascalCase معبر عن الوظيفة (`CompleteRegistrationService.cs`).
- **واجهات التجريد (Interfaces):** تبدأ بحرف `I` متبوعاً بالمسؤولية (`IRegistrationStore`, `IAuthService`).
- **كائنات نقل البيانات (DTOs):** تنتهي بـ `Request` أو `Response` أو `Dto` (`RegisterUserRequest`, `UserProfileDto`).
- **المخازن والتخزين:** تنتهي بـ `Store` أو `Repository` (`InMemoryRegistrationStore`).

---

## 5. معيار تسجيل الموديول (`ModuleRegistration.cs`)

يمتلك كل موديول ملفاً رئيسياً في جذره يُسمى `ModuleRegistration.cs` يمثل البوابة الرسمية لتسجيل خدماته ومساراته دون أن يضطر الـ Host (`Hamoola.API/Program.cs`) إلى معرفة التفاصيل الداخلية للموديول:

```csharp
namespace Hamoola.ModuleName;

public static class ModuleRegistration
{
    // تسجيل خدمات الموديول (Application + Infrastructure)
    public static IServiceCollection RegisterModuleNameModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        // استدعاء تسجيلات البنية التحتية والتطبيق الداخلية
        return services.AddModuleNameModule(configuration, environment);
    }

    // تسجيل مسارات الـ Minimal APIs الخاصة بالموديول (إن وجدت)
    public static IEndpointRouteBuilder MapModuleNameModuleEndpoints(this IEndpointRouteBuilder app)
    {
        // استدعاء Endpoint Mappers لجميع Features التابعة للموديول
        return app;
    }
}
```

---

## 6. قواعد اتجاه الاعتماديات (Architectural Dependency Rules)

```mermaid
flowchart TD
    Host["Host (Hamoola.API)"] --> APIs["APIs Layer"]
    APIs --> Application["Application Layer"]
    Application --> Domain["Domain Layer (Core)"]
    Infrastructure["Infrastructure Layer"] --> Application
    Infrastructure --> Domain
    BuildingBlocks["BuildingBlocks (Shared Contracts)"] -.-> APIs
    BuildingBlocks -.-> Application
    BuildingBlocks -.-> Domain
    BuildingBlocks -.-> Infrastructure
```

### القواعد الإلزامية غير القابلة للكسر:
1. **اتجاه السريان:** `APIs` يعتمد على `Application`، و`Application` يعتمد على `Domain`.
2. **عزل النطاق (Domain Isolation):** لا يعتمد `Domain` على أي طبقة أخرى إطلاقاً.
3. **عكس التبعية (Inversion of Control):** تعتمد `Infrastructure` على واجهات `Application Abstractions` و`Domain` لتنفيذها، ولا تعتمد `Application` على كلاسات `Infrastructure` الملموسة.
4. **عزل الموديولات (Module Boundaries):** لا يعتمد موديول على موديول آخر بشكل مباشر؛ يتم التكامل حصراً عبر عقود `Hamoola.BuildingBlocks.Contracts.*`.
5. **منع اختراق قواعد البيانات:** لا يجوز لموديول الوصول إلى مخزن أو جدول يخص موديولاً آخر.

---

## 7. القواعد العشر لمنع الفوضى المعمارية (Anti-Clutter Rules)

1. **لا مجلدات عامة فضفاضة:** يُمنع تجميع كل DTOs أو Services في مجلد مشترك واحد؛ وزعها حسب الـ Features.
2. **لا مجلدات فارغة:** لا تنشئ أي مجلد إلا عندما تضع فيه ملف كود فعلي.
3. **لا واجهات مصطنعة (No Interface-for-everything):** لا تنشئ Interface لكلاس داخلي لا يحتاج إلى استبدال أو عزل أو اختبار مستقل.
4. **لا رمي عشوائي في BuildingBlocks:** لا تضع في `BuildingBlocks` إلا العقود المشتركة الحقيقية وموارد التعريب والاستجابات العامة؛ المنطق التجاري مكانه الموديول الخاص به.
5. **لا أنماط تصميمية بدون مبرر (No Over-Engineering):** تجنب سلاسل Handlers وFactories وMediators في العمليات البسيطة والمباشرة.
6. **لا تكرار للـ DTOs:** إذا كان Request/Response Model كافياً للاستخدام في الـ API والـ Application معاً، استخدمه مباشرة دون استنساخ DTO ثانٍ متطابق.
7. **لا اعتماد على تفاصيل التخزين:** اجعل التطبيق يتعامل مع واجهة تجريد (`IStore`) دون معرفة هل التخزين يتم في الذاكرة، أو PostgreSQL، أو ملف محلي.
8. **لا كيانات فاقدة للحماية (No Anemic Models with unrestricted access):** احمِ خصائص الكيان الأساسية عبر طرق وميثودات تعبر عن النطاق وتضمن صحة البيانات.
9. **لا تبعيات دائرية (No Circular Dependencies):** حافظ على اتجاه شجري أحادي للتبعيات.
10. **الأتمتة عبر Architecture Tests:** يتم فحص هذه القواعد تلقائياً في كل دورة بناء عبر `ArchitectureTests` لضمان عدم حدوث أي انتكاس معماري.

---

## 8. هيكلية مشاريع الاختبارات المعتمدة (Test Organization Standard)

يتبع كل مشروع اختبارات هيكلية تعكس ميزات الموديول وتضمن شمولية الفحص:

```text
Hamoola.<Module>.Tests/
├── Unit/                                   # اختبارات الوحدة المنعزلة (Unit Tests)
│   └── Features/                           # منظمة حسب ميزات الموديول
│       ├── FeatureA/
│       │   └── FeatureAServiceTests.cs
│       └── FeatureB/
│           └── FeatureBValidationTests.cs
├── Integration/                            # اختبارات التكامل المحلية للموديول
│   └── Features/
├── Architecture/                           # اختبارات المعمارية والتحقق من حدود الطبقات
│   └── <Module>ArchitectureTests.cs
└── Common/                                 # مساعدات الاختبار وبيانات الفحص (Test Helpers)
```

---

## 9. دليل إنشاء موديول جديد خطوة بخطوة (New Module Checklist)

عند الحاجة لإنشاء موديول جديد (مثلاً: `Hamoola.Trips` أو `Hamoola.Finance`):
1. **إنشاء مجلد الموديول:** تحت `Backend/Modules/<ModuleName>/`.
2. **إنشاء ملف المشروع:** `<ModuleName>.csproj` بالاعتماد على `.NET 10.0` وربط `Hamoola.BuildingBlocks`.
3. **إنشاء الطبقات حسب الحاجة الفعلية فقط:**
   - ابدأ بـ `Domain/` لتعريف الكيانات والتعدادات.
   - أنشئ `Application/Features/<Feature>/` لحالات الاستخدام وعقود التخزين.
   - أنشئ `Infrastructure/Persistence/` لتنفيذ مخازن البيانات.
   - أنشئ `APIs/Endpoints/<Feature>/` لمسارات Minimal APIs.
4. **إنشاء `ModuleRegistration.cs`:** في جذر الموديول لتعريف نقطة الدخول في الـ DI ومسارات المسارات.
5. **إنشاء مشروع الاختبارات:** `Backend/tests/Hamoola.<ModuleName>.Tests/` مع إضافة `ArchitectureTests`.
6. **ربط الموديول في `Hamoola.API/Program.cs`:** باستدعاء `builder.Services.RegisterModuleNameModule(...)` و`app.MapModuleNameModuleEndpoints()`.
