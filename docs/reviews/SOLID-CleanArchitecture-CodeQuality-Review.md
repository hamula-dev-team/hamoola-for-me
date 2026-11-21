# التقرير الهندسي الشامل: مراجعة جودة الكود والالتزام بمبادئ SOLID وClean Architecture وأفضل الممارسات البرمجية في Hamoola Backend

**التاريخ:** 21 نوفمبر 2026  
**المستودع:** `hamula-dev-team/hamula-backend` (`D:\None\HamoolaProject\Hamoola-Backend`)  
**المراجع:** Lead Engineer, Software Architect & Senior Code Reviewer  
**النطاق المفحوص:** `Hamoola.Identity`، `Hamoola.UserManagement`، `Hamoola.BuildingBlocks`، `Hamoola.API`، ومشاريع الاختبارات الأربعة.  
**المنهجية:** تدقيق برمجي ومعماري محايد ومستقل يعتمد كلياً على الكود الفعلي المسجل في المستودع دون أي تعديل أو انحياز.

---

## 1. Executive Summary (الملخص التنفيذي)

يقدم هذا التقرير تقييماً معمارياً وهندسياً دقيقاً لمنصة `Hamoola Backend` استناداً إلى الكود الفعلي لـ 15 مشروعاً برمجياً.  
النتيجة العامة هي أن المشروع يمتلك **أساساً معمارياً قوياً جداً على مستوى عزل الموديولات والـ Project References والحدود المستقلة**، حيث لا توجد أي تبعيات دائرية، ويتم التكامل بين الموديولات عبر عقود واضحة ومجردة في `BuildingBlocks`. كما أن ممارسات الأمان والتشفير (مثل الـ Fixed-Time Cryptographic Comparison والـ Rate Limiting وتأمين الـ Proof Tokens) مطبقة بمستوى رفيع.

ومع ذلك، كشف التدقيق العميق عن **عدة فجوات معمارية وتصميمية داخلية** يجب معالجتها قبل اعتماد الكود كنموذج مرجعي لبقية موديولات المنصة:
1. **انعدام تام لنظام السجلات البرمجية (Zero Logging):** لا يوجد أي استخدام لـ `ILogger` في أي موديول، مما يجعل تتبع الأخطاء وتشخيص المشاكل في الإنتاج مستحيلاً.
2. **غياب معالج الاستثناءات الشامل (No Global Exception Handler):** يفتقر `Program.cs` إلى `UseExceptionHandler` أو `ProblemDetails`، مما قد يسبب تسرب تفاصيل الأخطاء وخروج الاستجابة عن قالب `ApiResponse<T>`.
3. **نموذج نطاق فقير بالسلوكيات (Anemic Domain Model):** الكيانات (`Entities`) عبارة عن حاويات بيانات برمجية (Property Bags) بلا أي دوال لحماية شروط الأعمال (`Invariants`)، بينما تتولى طبقة التطبيق إدارة حالات الكيانات بشكل إجرائي.
4. **فئات خدمية ضخمة تخرق مبدأ المسؤولية الواحدة (SRP):** تضخم خدمات مثل `ProfileVerificationApplicationService` (620 سطراً) و `UserProfileApplicationService` (491 سطراً) وجمعها بين إدارة البيانات، فحص البايتات السحرية للصور/PDF، وقواعد التدقيق الإداري.
5. **انتهاك مبدأ الانفتاح/الانغلاق (OCP) عبر الشروط الإجرائية الصلبة:** التحقق من أنواع الحسابات والوثائق يتم عبر جمل `switch` و `if-else` مكدسة، مما يستلزم تعديل الكود القائم عند إضافة أي نوع حساب أو وثيقة جديدة.
6. **خلل في دورة حياة التبعيات (DI Lifetimes):** تسجيل خدمات تطبيقية في `UserManagement` كـ `Singleton` بدلاً من `Scoped`، مما يشكل خطراً كبيراً لحدوث أخطاء `Captive Dependency` عند ربط قاعدة بيانات حقيقية (EF Core).

---

## 2. تقييم الهيكلية المعمارية (Architecture Structure Evaluation)

يعتمد الحل نمط **النموذج الموحد متعدد الموديولات (Modular Monolith)** داخل هيكل الـ Clean Architecture.

```
       ┌──────────────────────────────────────────────────────────┐
       │                   Hamoola.API (Host)                     │
       └─────┬──────────────────────┬──────────────────────┬──────┘
             │                      │                      │
             ▼                      ▼                      ▼
    ┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
    │ Hamoola.Identity│    │Hamoola.UserMgmt │    │Hamoola.Admin    │
    └────────┬────────┘    └────────┬────────┘    └────────┬────────┘
             │                      │                      │
             └──────────────────────┼──────────────────────┘
                                    ▼
                      ┌───────────────────────────┐
                      │  Hamoola.BuildingBlocks   │
                      │  (Contracts, Localization)│
                      └───────────────────────────┘
```

### نقاط القوة المعمارية:
- **عزل الموديولات (Module Decoupling):** موديول `Identity` لا يملك أي مرجع لـ `UserManagement` أو `Administration`، وموديول `UserManagement` لا يملك أي مرجع لـ `Identity`.
- **التكامل عبر العقود (Contract-Based Integration):** التكامل بين الهوية وإدارة المستخدمين يتم حصراً عبر `IIdentityRegistrationOtp` و `IIdentityAccountProvisioning` الموجودة في `Hamoola.BuildingBlocks`.
- **استقلالية مشاريع الاختبار:** كل موديول لديه مشروع اختبارات منعزل يختبره وحده (`Hamoola.Identity.Tests`, `Hamoola.UserManagement.Tests`)، بينما يختبر مشروع `Hamoola.Api.IntegrationTests` خط الأنابيب التكاملي المستضاف.

---

## 3. نتائج مراجعة مبادئ SOLID الخمسة

### 3.1 مبدأ المسؤولية الواحدة (Single Responsibility Principle - SRP)
- **التقييم:** **متوسط (Yellow - Needs Improvement)**
- **الملاحظات الإيجابية:**
  - تقسيم طبقة التخزين في `UserManagement` إلى واجهات دقيقة: `IUserProfileStore`، `ICommercialProfileStore`، `IDriverProfileStore`، `IProfileDocumentStore`، `IProfileVerificationStore`.
  - فصل خوارزميات التشفير وتوليد الأرقام في `OtpGenerator` و `RegistrationTokenProtector`.
- **المشاكل المكتشفة:**
  1. `ProfileVerificationApplicationService.cs` (620 سطراً): يجمع بين أدوار متعارضة: واجهة المستخدم المتقدم (تقديم الطلب، استعراض الشروط)، محرك فحص الشروط الإجرائي (`FindMissingFields`)، وتدفق المراجعة والاعتماد الإداري للـ Reviewer (`Approve`, `Reject`, `Reopen`, `GetReviewQueue`).
  2. `UserProfileApplicationService.cs` (491 سطراً): يجمع بين إدارة بيانات الملف الشخصي، والتحقق الجنائي من التواقيع الثنائية للملفات (`Magic Bytes Sniffing` لـ JPEG/PNG/PDF)، وتخزين البايتات وحذفها.
  3. `AuthService.cs` (267 سطراً): يجمع بين تسجيل الدخول، تسجيل دخول الإدارة، التحقق من القفل، قفل الـ Refresh Token المتزامن، وإصدار الـ Access Tokens.

### 3.2 مبدأ الانفتاح/الانغلاق (Open/Closed Principle - OCP)
- **التقييم:** **ضعيف (Orange - Requires Refactoring)**
- **الملاحظات الإيجابية:**
  - استخدام عقود `IOtpDeliveryProvider` يسمح باستبدال مزود الرسائل دون تعديل كود الـ OTP الأساسي.
- **المشاكل المكتشفة:**
  1. دوال `FindMissingFields` و `BuildRequirements` و `AllowedDocumentTypes` في `ProfileVerificationApplicationService` و `UserProfileApplicationService` تعتمد على التحقق الشرطي اليدوي (`switch (profile.ProfileType)`). إضافة نوع حساب رابع (مثل `TransportOffice` أو `Broker`) أو نوع وثيقة جديدة تتطلب تعديل عدة ملفات قائمة وكتابة شروط برمجية جديدة داخلها، بدلاً من استخدام نمط السياسات أو الاستراتيجية (`Strategy / Specification Pattern`).

### 3.3 مبدأ استبدال لسكوف (Liskov Substitution Principle - LSP)
- **التقييم:** **مقبول مع استثناء حرج (Yellow)**
- **الملاحظات الإيجابية:**
  - تطبيق الـ In-Memory Stores يلتزم تماماً بالعقود المحددة في الـ Interfaces ويحافظ على ثبات الأنواع وتزامن العمليات.
- **المشاكل المكتشفة:**
  1. `LocalOtpDeliveryProvider.cs`: ينفذ واجهة `IOtpDeliveryProvider` عبر رمي استثناء غير مشروط: `throw new InvalidOperationException("No SMS delivery provider is configured...")`. هذا يكسر توقعات المستدعي (Caller) الذي يتوقع إرسال الرسالة، ويؤدي إلى فشل العملية ما لم يتم استبداله في بيئة الاختبار. كان يجب أن يسجل الرمز في السجلات أو عبر `ILogger` كبديل محلي آمن، أو يسمى بوضوح `ThrowingOtpDeliveryProvider`.

### 3.4 مبدأ فصل الواجهات (Interface Segregation Principle - ISP)
- **التقييم:** **ممتاز (Green - Good Design)**
- **الملاحظات الإيجابية:**
  - واجهات التخزين في `UserManagement` مفصولة بعناية فائقة: لا توجد واجهة مستودع عامة ضخمة (Fat Repository)، بل كل كيان فرعي له واجهته الخاصة (`ICommercialProfileStore`, `IDriverProfileStore`, `IProfileDocumentStore`).
  - واجهات الأمان مثل `IRefreshTokenOperationTracker` و `IIdentityUserOperationLocker` صغيرة وتحتوي على دالة أو دالتين فقط.
- **الملاحظات الهامشية:**
  - واجهة `IIdentityRegistrationOtp` تجمع بين التحقق الأولي من صحة الهاتف (`ValidatePhoneNumberAsync`) وإدارة تحديات الـ OTP الخمسة، وكان من الأفضل فصل فحص الهاتف في واجهة مستقلة.

### 3.5 مبدأ انعكاس التبعية (Dependency Inversion Principle - DIP)
- **التقييم:** **جيد جداً على مستوى المشاريع، مع تسرب محلي (Light Green)**
- **الملاحظات الإيجابية:**
  - مشاريع النطاق والتطبيق لا تعتمد على مشاريع البنية التحتية لموديولات أخرى.
  - تعتمد الـ APIs على الواجهات والخدمات عبر الـ Dependency Injection.
- **المشاكل المكتشفة:**
  1. تسرب طبقة البنية التحتية إلى التطبيق في Identity: في `AuthService.cs` (طبقة التطبيق)، يتم استيراد `using Hamoola.Identity.Infrastructure;` والاعتماد المباشر على الفئة الملموسة `ApplicationUser` و `UserManager<ApplicationUser>` التابعة لإطار العمل بدلاً من التجريد عبر كيان نطاق وواجهة مستودع مستخدمين.

---

## 4. مخطط التبعيات الفعلي بين المشاريع (Actual Dependency Graph)

تم استخراج العلاقات الفعلية من ملفات `.csproj` عبر الفحص البرمجي المباشر:

```mermaid
graph TD
    classDef api fill:#2563eb,stroke:#1d4ed8,color:#ffffff
    classDef module fill:#059669,stroke:#047857,color:#ffffff
    classDef bb fill:#d97706,stroke:#b45309,color:#ffffff
    classDef test fill:#7c3aed,stroke:#6d28d9,color:#ffffff

    Host["Hamoola.API (Host)"]:::api
    Identity["Hamoola.Identity"]:::module
    UserMgmt["Hamoola.UserManagement"]:::module
    Admin["Hamoola.Administration"]:::module
    BuildingBlocks["Hamoola.BuildingBlocks"]:::bb

    TestApi["Hamoola.Api.IntegrationTests"]:::test
    TestId["Hamoola.Identity.Tests"]:::test
    TestUm["Hamoola.UserManagement.Tests"]:::test
    TestAdm["Hamoola.Administration.Tests"]:::test

    Host --> Identity
    Host --> UserMgmt
    Host --> Admin
    Host --> BuildingBlocks

    Identity --> BuildingBlocks
    UserMgmt --> BuildingBlocks
    Admin --> BuildingBlocks

    TestApi --> Host
    TestId --> Identity
    TestUm --> UserMgmt
    TestAdm --> Admin
```

**الخلاصة:** الرسم البياني يؤكد عدم وجود أي اعتماد دائري (No Circular Dependencies) وعدم وجود أي تبعية بين `Identity` و `UserManagement`.

---

## 5. مراجعة الطبقات الأربع (Clean Architecture Layer Review)

### 5.1 طبقة واجهات العرض (APIs Layer)
- **المسؤوليات:** موجهة بشكل جيد عبر Controllers في Identity و Minimal API Endpoints في UserManagement.
- **العيوب المكتشفة:**
  - في `ProfileApiEndpoints.cs` (الأسطر 69-80): تقوم الـ Minimal API بقراءة ومطابقة بايتات الملفات ونسخ الـ Streams محلياً قبل تمريرها للخدمة. هذا منطق فني يجب أن تتولاه خدمة التطبيق أو معالج وسيط (`Filter / Handler`).

### 5.2 طبقة التطبيق (Application Layer)
- **المسؤوليات:** تحتوي على معظم منطق التنسيق وحالات الاستخدام (Use Cases).
- **العيوب المكتشفة:**
  - تضخم الفئات (`God Services`) مثل `ProfileVerificationApplicationService`.
  - تسرب بعض تفاصيل البنية التحتية (`UserManager<ApplicationUser>`).

### 5.3 طبقة النطاق (Domain Layer)
- **المسؤوليات:** تحوي الكيانات والـ Enums وسجلات الأحداث.
- **العيوب المكتشفة (Anemic Domain Model):**
  - الكيانات مثل `UserProfile` و `RegistrationProcess` و `ProfileVerificationCase` مجرد كائنات خاملة تحمل خصائص فقط (Getters / Setters).
  - قواعد الأعمال والحالات والانتقالات (مثل `Submit`, `Approve`, `Reject`, `Reopen`) مبعثرة داخل كود الخدمات الإجرائية بدلاً من حمايتها داخل الكيانات نفسها.

### 5.4 طبقة البنية التحتية (Infrastructure Layer)
- **المسؤوليات:** توفر التخزين المؤقت بالذاكرة ومولدات الرموز وعمال التنظيف في الخلفية (`Background HostedServices`).
- **العيوب المكتشفة:**
  - تخزين بايتات الملفات الكبيرة (15 MiB) داخل مصفوفات `byte[]` في الذاكرة (LOH) بدلاً من توفير تجريد لمخزن ملفات سحابي أو محلي (`IBlobStorageService`).

---

## 6. جدول المشاكل التفصيلي مرتبة حسب الأولوية (Issue Registry)

| المعرف (ID) | المبدأ / المعيار | مسار الملف والسطر | الفئة / الدالة | المشكلة والأثر الفني | التوصية الهندسية | الأولوية |
|---|---|---|---|---|---|---|
| **ISSUE-01** | Observability & Operations | بكامل مشاريع الحل | كافة الخدمات | **غياب تام للـ Logging:** لا يوجد أي أثر لـ `ILogger`؛ الاستثناءات والعمليات الحرجة تلتقط وتخفى دون كتابة سجلات تشخيصية. | دمج `ILogger<T>` أو Serilog في كافة الخدمات ونقاط النهاية، وحقن معرف التتبع (Correlation ID). | **Critical** |
| **ISSUE-02** | Error Handling & Architecture | `Backend/Hamoola.API/Program.cs` (السطر 110) | `Program` | **غياب معالج الاستثناءات العام:** عدم وجود `app.UseExceptionHandler()` في خط الأنابيب، مما قد يسرب بيانات غير مهيكلة في حالة أخطاء 500. | تسجيل `builder.Services.AddExceptionHandler<GlobalExceptionHandler>()` واستخدام `UseExceptionHandler()`. | **Critical** |
| **ISSUE-03** | SOLID - DIP & DI Lifetime | `Backend/Modules/UserManagement/Infrastructure/UserManagementModuleExtensions.cs` (الأسطر 78-79) | `AddUserManagementModule` | **خدمات تطبيقية مسجلة كـ Singleton:** تم تسجيل `UserProfileApplicationService` و `ProfileVerificationApplicationService` كـ Singleton، مما يسبب `Captive Dependency` عند ربط EF Core DbContext مستقبلاً. | تحويل تسجيل جميع الـ Application Services إلى `Scoped` لمطابقة دورة حياة طلب الـ HTTP. | **High** |
| **ISSUE-04** | SOLID - SRP & God Class | `Backend/Modules/UserManagement/Application/Features/Verification/ProfileVerificationApplicationService.cs` (السطر 6) | `ProfileVerificationApplicationService` | **تضخم الفئة وخلط الفاعلين (620 سطراً):** تجمع الفئة بين خدمة المستخدم، فحص الشروط، وتدفق المراجعة الإدارية للـ Reviewer. | تفكيكها إلى: `ProfileVerificationSubmissionService` (للمستخدم) و `VerificationReviewApplicationService` (للمراجع). | **High** |
| **ISSUE-05** | SOLID - OCP | `Backend/Modules/UserManagement/Application/Features/Verification/ProfileVerificationApplicationService.cs` (الأسطر 324-420) | `FindMissingFields` & `BuildRequirements` | **قواعد أعمال مشفرة بشروط صلبة:** فحص الحسابات والشروط يعتمد على `if-else` لـ Commercial و Driver، وتعديلها يتطلب خرق الملف القائم. | استبدالها بنمط السياسات المفتوحة للتوسعة (`IVerificationPolicy<TProfile>` أو Strategy Pattern). | **High** |
| **ISSUE-06** | Clean Architecture & DDD | `Backend/Modules/UserManagement/Domain/Entities/` (`UserProfile.cs`, `ProfileVerification.cs`, `RegistrationProcess.cs`) | Domain Entities | **نموذج نطاق فقير (Anemic Domain):** الكيانات لا تملك دوالاً لحماية ثوابت الأعمال، ويتم تغيير حالاتها مباشرة عبر الـ Setters من أي مكان. | تغليف الخصائص وجعل التعديل يمر عبر دوال النطاق مثل `case.Approve(reviewerId, now)` و `case.Submit(snapshot)`. | **Medium** |
| **ISSUE-07** | SOLID - SRP | `Backend/Modules/UserManagement/Application/Features/Profiles/UserProfileApplicationService.cs` (الأسطر 150-250) | `UserProfileApplicationService` | **خلط إدارة الملفات الشخصية مع فحص البايتات الثنائية:** الفئة تفحص تواقيع الملفات السحرية وتدير بايتات الـ PDF والـ PNG بنفسها. | فصل إدارة الوثائق في خدمة مخصصة `IProfileDocumentService` ومخزن مستقل. | **Medium** |
| **ISSUE-08** | SOLID - LSP | `Backend/Modules/Identity/Infrastructure/LocalOtpDeliveryProvider.cs` (السطر 10) | `DeliverAsync` | **خرق لسكوف برمي استثناء دائم:** الفئة تنفذ الواجهة برمي `InvalidOperationException` دون إشعار المطورين أو توفير تسجيل محلي. | استبدال الاستثناء بتسجيل الـ OTP في `ILogger` كخدمة محاكاة تطويرية ناجحة (`DevelopmentOtpDeliveryProvider`). | **Medium** |
| **ISSUE-09** | SOLID - DIP | `Backend/Modules/Identity/Application/Features/Authentication/Services/AuthService.cs` (الأسطر 10-18) | `AuthService` | **تسرب البنية التحتية إلى التطبيق:** اعتماد خدمة التطبيق على `UserManager<ApplicationUser>` التابعة لـ Microsoft Identity والبنية التحتية مباشرة. | تجريد التعامل مع المستخدمين عبر واجهة نطاق مثل `IIdentityUserAccountStore`. | **Low** |
| **ISSUE-10** | Configuration & Options | `Backend/Hamoola.API/Program.cs` (الأسطر 130-144) | `GetConfiguredLimit` | **قراءة التكوين بنصوص سحرية:** استخدام دوال مساعدة مع سلاسل نصية بدلاً من نمط الـ Options المتوافق مع .NET 10. | استخدام نمط الخيارات القوي `IOptions<RateLimitingOptions>` و `ValidateOnStart()`. | **Low** |

---

## 7. أمثلة الكود والأدلة النصية (Code Evidence)

### الدليل على ISSUE-05 (انتهاك OCP في شروط التحقق):
*المسار:* `Backend/Modules/UserManagement/Application/Features/Verification/ProfileVerificationApplicationService.cs` (الأسطر 345-375):
```csharp
if (profile.ProfileType == UserProfileType.CommercialRequester)
{
    var commercial = commercialProfileStore.FindByUserProfileId(profile.Id)?.RegistryData;
    // ... شروط يدوية متعددة
    if (!hasPdf)
    {
        if (hasFront && !hasBack) missing.Add("Documents.CommercialRegistryBack");
        else if (!hasFront && hasBack) missing.Add("Documents.CommercialRegistryFront");
        else if (!hasFront && !hasBack) missing.Add("Documents.CommercialRegistryDocument");
    }
}
// ثم شروط يدوية للسائق:
if (profile.ProfileType == UserProfileType.Driver)
{
    // ... شروط أخرى مشفرة يدوياً
}
```
*الأثر:* إضافة نوع حساب جديد يتطلب فتح هذا الملف والتعديل عليه مباشرة وتكرار نفس منطق الـ `if-else`.

---

### الدليل على ISSUE-08 (انتهاك LSP في مزود الـ OTP المحلي):
*المسار:* `Backend/Modules/Identity/Infrastructure/LocalOtpDeliveryProvider.cs` (الأسطر 5-11):
```csharp
public sealed class LocalOtpDeliveryProvider : IOtpDeliveryProvider
{
    public ValueTask DeliverAsync(DeliveredOtp message, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        throw new InvalidOperationException("No SMS delivery provider is configured for this environment.");
    }
}
```
*الأثر:* الفئة لا تحقق العقد المتوقع لـ `IOtpDeliveryProvider` بل تفشل عمداً، مما يجعل السلوك الافتراضي للمنظومة خارج الاختبارات هو رمي خطأ وإرجاع `DeliveryFailed`.

---

## 8. الممارسات الجيدة التي يجب المحافظة عليها (Good Practices to Preserve)

1. **الالتزام الصارم بالتشفير والمقارنة الآمنة:** استخدام `CryptographicOperations.FixedTimeEquals` في مقارنة رموز الـ OTP والـ Refresh Tokens لمنع هجمات التوقيت (Timing Attacks).
2. **عزل الموديولات النظيف:** بناء مشاريع مستقلة لا تشير إلى بعضها، والتكامل المنضبط عبر طبقة `BuildingBlocks`.
3. **توليد نسخ غير قابلة للتعديل عند التقديم (Immutable Snapshots):** في `ProfileVerificationCase`، يتم أخذ لقطة كاملة (`ProfileVerificationSnapshot`) للوثائق والبيانات عند لحظة التقديم وحفظها في سجل الأحداث لضمان سلامة التدقيق الإداري وعدم تأثرها بأي تعديل لاحق للمستخدم.
4. **تزامن الذاكرة المنضبط (Thread-Safety):** استخدام `SemaphoreSlim` مع `ConcurrentDictionary` وتغليف الحجز بنمط `IAsyncDisposable Lease` لحماية المتاجر بالذاكرة من حالات التسابق (Race Conditions).
5. **معمارية الاختبارات الشاملة:** الفصل الواضح بين اختبارات النطاق السريعة (Unit Tests) واختبارات الأنابيب المستضافة (Hosted HTTP Tests عبر `WebApplicationFactory`).

---

## 9. تقييم القابلية للصيانة والاختبار (Maintainability & Testability)

- **قابلية الاختبار (Testability):** **9.5 / 10**  
  النظام يتمتع بقابلية اختبار استثنائية حالياً بفضل حقن التبعيات بالكامل واستخدام `TimeProvider` التجريدي، مما مكن من كتابة 150 اختباراً ناجحاً بنسبة 100% دون أي بطء أو اعتمادات شبكية معلقة.
- **قابلية الصيانة (Maintainability):** **7.5 / 10**  
  متوسطة إلى جيدة. يرفع من قيمتها وضوح الموديولات والتوثيق والتعريب، ولكن يقلل منها كبر حجم بعض الفئات الخدمية (`God Classes`)، وغياب الـ Logging، وتشتت قواعد الأعمال في كود التطبيق بدلاً من النطاق.

---

## 10. خارطة طريق لتحسين جودة الكود (Refactoring Roadmap)

يوصى بتنفيذ هذه التحسينات تدريجياً وبشكل منظم دون تعطيل سير العمل:

### المرحلة الأولى: المتطلبات الحرجة للأمان والتشغيل (Immediate)
1. **تفعيل الـ Logging الشامل:** حقن `ILogger` في كافة الخدمات ونقاط النهاية، وإلغاء كتم الاستثناءات في `catch (Exception)`.
2. **تفعيل معالج الأخطاء العام (Global Exception Handler):** إضافة `AddExceptionHandler` و `UseExceptionHandler` في `Program.cs` للحفاظ على قالب استجابة موحد.
3. **تصحيح دورات حياة التبعيات في UserManagement:** تعديل خدمات التطبيق لتصبح `Scoped` بدلاً من `Singleton`.

### المرحلة الثانية: إعادة هيكلة الفئات الكبيرة وقواعد النطاق (Short-Term)
4. **تقسيم `ProfileVerificationApplicationService`:** فصل منطق تقديم المستخدم عن منطق المراجعة والاعتماد الإداري.
5. **اعتماد نمط السياسات (Specification / Policy Pattern) للتحقق:** نقل فحص الحقول والوثائق الخاصة بالملفات التجارية والسائقين إلى كائنات سياسة مستقلة وقابلة للتوسعة.
6. **فصل خدمة الوثائق:** إنشاء `ProfileDocumentApplicationService` لعزل فحص وتخزين الملفات عن بيانات الملف الشخصي.

### المرحلة الثالثة: نضوج نموذج النطاق والبيئة الإنتاجية (Medium-Term)
7. **إثراء نموذج النطاق (Rich Domain Model):** نقل آلة الحالات (State Machine) الخاصة بالتحقق والتسجيل إلى داخل كائنات النطاق نفسها.
8. **استبدال سلاسل النصوص بكائنات قيمة (Value Objects):** استخدام `PhoneNumber` كـ Value Object لتغليف التحقق والتنسيق والقناع المشفر بدلاً من الـ `string`.
9. **ربط مزودات الإنتاج الحقيقية:** استبدال المتاجر بالذاكرة بقاعدة بيانات PostgreSQL ومخزن Blob حقيقي للوثائق ومزود SMS فعلي للـ OTP.
