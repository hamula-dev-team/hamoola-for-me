# تقرير مراجعة هيكل Identity وBuildingBlocks وHamoola.API

**تاريخ المراجعة:** 2026-11-19<br>
**النطاق:** الشجرة الحالية في مجلد العمل، بما فيها الملفات المعدلة وغير الملتزمة على `main`.<br>
**طريقة المراجعة:** جرد الملفات وقراءة إعدادات المشاريع والواجهات والخدمات والكيانات والهجرات. لم أشغّل بناءً أو اختبارات، ولم أقرأ قيم إعدادات حساسة.

مجلدات `bin/` و`obj/` موجودة محليًا كنواتج بناء سابقة، واستُبعدت من شجرة ملفات المصدر أدناه.

## الملخص التنفيذي

المشروع يحتوي على بداية فعلية لتكامل ASP.NET Core Identity، وطبقة مشتركة للترجمة والاستجابات، ومضيف API يكتشف Controller الخاصة بـIdentity. لكن تدفق التسجيل والتحقق وتسجيل الدخول غير مكتمل، وتوجد اختلافات بين العقود وتنفيذ الخدمات وController يرجح أن تمنع بناء Identity بصورته الحالية.

أبرز النتائج:

1. توقيعات `IAuthService` لا تتوافق مع `AuthService` أو الاستدعاءات في `AuthController`، و`RegisterRequest` لا يحتوي الحقول التي يقرأها Controller.
2. `IIdentityService` يطلب `IsPhoneNumberRegisteredAsync` لكن `IdentityService` لا ينفذها.
3. DbContext الحالي يحتوي جداول OTP وجلسات التسجيل، لكن ملفات migration وModel Snapshot الموجودة لا تحتويهما.
4. توجد كيانات OTP والجلسة فقط؛ لا توجد خدمة OTP أو خدمة جلسة فعلية أو تسجيل لها في Dependency Injection.
5. لا يوجد تنفيذ لإصدار JWT أو إعداد Authentication/Authorization في API pipeline.
6. لا يوجد إعداد `ConnectionStrings:HamoolaDatabase` في ملفات `appsettings` الموجودة، مع أن `Program.cs` يتطلبه. قد يأتي من User Secrets أو متغير بيئة، لكن ذلك لم يُتحقق منه.
7. وحدة UserManagement ما زالت قالبًا فارغًا، ولا يوجد عقد تكامل بينها وبين Identity.

هذه قراءة ساكنة للملفات. لم أتحقق من نتيجة `dotnet build` أو من قاعدة بيانات فعلية.

## حالة Git وقت المراجعة

الفرع الحالي `main`، وشجرة العمل غير نظيفة. قبل إنشاء التقرير، كان الجرد يشمل تغييرات موجودة مسبقًا: حذف ملف قالب واحد، ستة ملفات معدلة، وأحد عشر مسارًا غير متعقب. فحص `git diff --check` أظهر مسافات زائدة في التغييرات الموجودة في `Backend/Hamoola.API/Program.cs` و`Backend/Modules/Identity/Hamoola.Identity.csproj` و`Backend/Modules/Identity/Infrastructure/IdentityModuleExtensions.cs`؛ لم تُعدّل هذه الملفات لإعداد التقرير. لا يعرض هذا التقرير أسرارًا أو قيم اتصال.

## الهيكل الموجود

### Identity

```text
Backend/Modules/Identity/
├── Hamoola.Identity.csproj
├── APIs/
│   ├── .gitkeep
│   └── AuthController.cs
├── Application/
│   ├── .gitkeep
│   ├── DTOs/
│   │   ├── AuthResult.cs
│   │   ├── CompleteRegistrationRequest.cs
│   │   ├── IdentityOperationResult.cs
│   │   ├── LoginRequest.cs
│   │   ├── OtpChallengeDto.cs
│   │   ├── OtpVerificationResult.cs
│   │   ├── RegisterRequest.cs
│   │   ├── RegistrationSessionData.cs
│   │   ├── RegistrationSessionDto.cs
│   │   ├── RegistrationStatusDto.cs
│   │   └── VerifyOtpRequest.cs
│   ├── Interfaces/
│   │   ├── IAuthService.cs
│   │   ├── IIdentityService.cs
│   │   └── IRegistrationSessionService.cs
│   └── Services/AuthService.cs
├── Domain/
│   ├── .gitkeep
│   ├── Entities/OtpChallenge.cs
│   ├── Entities/RegistrationSession.cs
│   └── Enums/AccountType.cs
└── Infrastructure/
    ├── .gitkeep
    ├── ApplicationIdentityDbContext.cs
    ├── ApplicationUser.cs
    ├── IdentityModuleExtensions.cs
    ├── Identity/                 (مجلد فارغ)
    ├── Migrations/
    │   ├── 20261118014331_InitialIdentity.cs
    │   ├── 20261118014331_InitialIdentity.Designer.cs
    │   └── ApplicationIdentityDbContextModelSnapshot.cs
    └── Services/IdentityService.cs
```

`Hamoola.Identity.csproj` يستهدف `net10.0` ويستخدم حزم ASP.NET Core Identity EF وNpgsql. كما يشير إلى `Hamoola.BuildingBlocks`.

### BuildingBlocks

```text
Backend/BuildingBlocks/
├── Hamoola.BuildingBlocks.csproj
├── Common/                       (فارغ)
├── Contracts/                    (فارغ)
├── Shared/                       (فارغ)
├── Localization/LocalizationExtensions.cs
├── Responses/ApiResponse.cs
└── Resources/
    ├── SharedResource.cs
    ├── SharedResource.Designer.cs
    ├── SharedResource.resx
    └── SharedResource.ar.resx
```

يوفر `LocalizationExtensions` تسجيل خدمات localization، و`ApiResponse<T>` غلافًا موحدًا للاستجابة، وملفات موارد بالعربية والإنجليزية. المفاتيح التي يستخدمها `AuthController` موجودة في ملفي الموارد باللغتين.

### إعدادات API وHamoola.API

```text
Backend/Hamoola.API/
├── Configuration/ModuleRegistration.cs
├── Program.cs
├── Hamoola.API.csproj
├── appsettings.json
├── appsettings.Development.json
├── Hamoola.API.http
└── Properties/launchSettings.json
```

`ModuleRegistration.AddModuleControllers` يضيف Assemblies إلى MVC Application Parts. يستدعي `Program.cs` هذا الامتداد مع Assembly الخاصة بـIdentity فقط، ثم يستدعي `AddIdentityModule` و`AddHamoolaLocalization` ويستخدم `MapControllers()`.

ملفات `appsettings` التي فُحصت لا تحتوي قسم `ConnectionStrings`. يحتوي `Program.cs` على طلب إلزامي للمفتاح `HamoolaDatabase`، وإلا يتوقف عند بدء التشغيل. المشروع يعرّف `UserSecretsId`؛ لم يتم فحص وجود قيمة فعلية في User Secrets أو البيئة.

## ما هو ناقص في كل جزء؟

### Identity

- تنفيذ متوافق لـ`IAuthService` و`IIdentityService`.
- تنفيذ `IRegistrationSessionService` وتسجيله في DI.
- خدمة إصدار OTP والتحقق منه، ومزود إرسال SMS، وسياسات انتهاء/إعادة إرسال/محاولات.
- تسجيل مرحلي فعلي: بدء التسجيل، التحقق من OTP، إكمال التسجيل، ثم تسليم بيانات الملف إلى UserManagement.
- سياسة موحدة لتطبيع رقم الهاتف ومنع تكراره عبر جميع أنواع الحسابات. لا يوجد قيد فريد صريح على `AspNetUsers.PhoneNumber`.
- تمثيل واضح لنوع الحساب والتفريعات: `IndividualRequester` و`CommercialRequester` غير موجودتين في enum الحالي.
- إعدادات موثقة لكلمات المرور والقفل، وإصدار الرموز والتحقق منها وتجديدها وإلغائها.
- إعداد Authentication/Authorization وmiddleware في API عند اعتماد نوع الرمز والسياسات.
- إدارة أجهزة وجلسات الدخول، وهي غير موجودة حاليًا.
- تكامل مع UserManagement؛ مشروع UserManagement الحالي يحتوي فقط على `Class1.cs` ولا توجد ملفات Profiles أو واجهة عامة للتكامل.
- مجلد `Infrastructure/Configurations` غير موجود؛ إعدادات OTP والجلسات مكتوبة حاليًا داخل `ApplicationIdentityDbContext.OnModelCreating`.
- اختبارات Identity والعقود بين الطبقات غير موجودة ضمن الملفات التي جرى جردها.

### BuildingBlocks

- المجلدات `Common` و`Contracts` و`Shared` موجودة لكنها فارغة؛ لم تُنقل إليها عناصر مشتركة بعد.
- لا توجد معالجة أخطاء مركزية أو Validation abstractions أو أدوات مشتركة أخرى ضمن المجلدات الحالية. لا تُضفها إلا عند وجود حاجة مشتركة مؤكدة.
- `AddHamoolaLocalization()` يستدعي `AddLocalization()` دون ضبط `ResourcesPath`، بينما ملفات `.resx` داخل `Resources/`. ينبغي اختبار حل الموارد أو تحديد مسار الموارد صراحة.
- لا توجد اختبارات لتمثيل `ApiResponse<T>` أو تحميل موارد اللغات في الجرد الحالي.

### Configuration

- مجلد `Backend/Hamoola.API/Configuration` يحتوي ملفًا واحدًا فقط: `ModuleRegistration.cs`، وهو لا يسجل إلا Controllers عند تمرير Assembly إليه.
- لا توجد فئات إعداد لـJWT أو OTP/SMS أو سياسات Identity أو خصائص قاعدة البيانات.
- لا يوجد مفتاح اتصال في ملفات `appsettings` المفحوصة، رغم أن API يتطلبه عند التشغيل؛ مصدر توفيره خارج الملفات لم يُتحقق منه.
- لا يوجد `Infrastructure/Configurations` داخل Identity لفصل إعدادات الكيانات عن DbContext.

### Hamoola.API

- يوجد تسجيل Controller لـIdentity فقط؛ لا توجد مراجع مشروع أو Assemblies مسجلة لـUserManagement أو بقية الوحدات.
- Controller مسجل في MVC، لكن تناقض العقود يمنع اعتبار مساري التسجيل والدخول قابلين للاستخدام.
- لا توجد إعدادات scheme للمصادقة أو middleware `UseAuthentication()` و`UseAuthorization()` أو سياسات صلاحيات.
- لا توجد فحوص اتصال قاعدة البيانات أو Health Checks ضمن الملفات الحالية.

## التعارضات والنواقص في Identity بالتفصيل

### 1. تعارضات العقود قد تمنع البناء

- `IAuthService` يعرّف `StartRegistrationAsync(RegisterRequest)` و`VerifyRegistrationOtpAsync(VerifyOtpRequest)` و`CompleteRegistrationAsync(...)` و`LoginAsync(LoginRequest)`. لكن `AuthService` يعرّف `RegisterAsync(...)` و`LoginAsync(string, string)`؛ ولا ينفذ الأعضاء التي يطلبها الواجهة.
- `AuthController` يستدعي `RegisterAsync` على متغير نوعه `IAuthService`، ويقرأ `FullName` و`Password` و`ConfirmPassword` من `RegisterRequest`. هذه الخصائص غير موجودة في `RegisterRequest` الحالي، الذي يحتوي `AccountType` و`PhoneNumber` فقط.
- `AuthController` يمرر رقم الهاتف وكلمة المرور إلى `LoginAsync`، بينما الواجهة تتطلب `LoginRequest`.
- `IIdentityService` يتطلب `IsPhoneNumberRegisteredAsync`؛ `IdentityService` لا يحتوي على تنفيذ لها.
- `AuthResult` الحالي يتطلب خمسة قيم في constructor، بينما `AuthService` ينشئه بثلاث قيم.
- `AuthService` يستخدم `AccountType` دون استيراد namespace الخاص بـ`Hamoola.Identity.Domain.Enums`.

هذه اختلافات مباشرة بين ملفات المصدر. لم يُشغّل البناء في هذه المراجعة، لذلك لم أرفق مخرجات compiler.

### 2. الـDbContext والهجرات غير متزامنة

`ApplicationIdentityDbContext` يتضمن `DbSet<OtpChallenge>` و`DbSet<RegistrationSession>` وإعداداتهما، لكن migration وModel Snapshot الموجودين يحتويان جداول ASP.NET Identity فقط. لذلك لم تُسجل كيانات OTP والجلسة في migration الحالية؛ يلزم إنشاء migration لاحقة بعد تثبيت نموذجها وقواعدها. حالة قاعدة بيانات فعلية غير معروفة.

### 3. نموذج الحساب والهاتف غير مكتمل

`AccountType` الحالي يحتوي `ServiceRequester` و`Driver` و`TransportOffice`. هذا يسمي التصنيف التشغيلي `AccountType`، بينما وثائق ERD تفصل بين `UserType` لهذه القيم و`AccountType` للقيم `Personal` و`Commercial`. لا يظهر في الكود تمثيل واضح لـ`IndividualRequester` و`CommercialRequester` كفرعين من `ServiceRequester`.

`IdentityService` يضع الهاتف في `UserName` و`PhoneNumber` كما هو، لكنه لا يطبع الرقم إلى صيغة موحدة ولا يفحص تسجيله قبل الإنشاء. فهرس اسم المستخدم المعياري في ASP.NET Identity لا يثبت وحده تحقق شرط uniqueness على رقم الهاتف بصيغته القانونية.

### 4. تدفق التسجيل لا يطابق التصميم المعلن

توجد كيانات OTP والجلسة وبعض DTOs، لكن لا يوجد تنفيذ للتحقق أو الإرسال أو إنشاء الجلسة. `AuthService` الحالي ينشئ مستخدمًا مباشرة عبر `UserManager.CreateAsync` دون المرور بـOTP، ولا يحفظ `AccountType` أو `FullName` في `ApplicationUser`. تسجيل المستخدم لا يضبط `PhoneNumberConfirmed`.

الاستجابة الناجحة للدخول تُنشأ دون Access Token فعلي؛ يوجد تعليق صريح بأن JWT سيضاف لاحقًا. كما لا توجد خدمة إدارة رمز أو middleware للتحقق منه.

### 5. تكامل UserManagement غير موجود

لا يوجد مرجع مشروع من Identity إلى UserManagement أو عقد API/Application بينهما. إضافة إلى ذلك، مشروع UserManagement نفسه قالب فارغ حاليًا. إنشاء الملف الشخصي بعد التسجيل، ownership البيانات، التعامل مع إعادة المحاولة، والفشل بين الوحدتين كلها غير منفذة.

## ترتيب مقترح لمعالجة العمل

1. توحيد DTOs و`IAuthService` و`AuthService` و`AuthController` على تدفق واحد، ثم إصلاح تنفيذ `IIdentityService` و`AuthResult`.
2. تحديد أسماء وتصنيف الحسابات وتطبيع الهاتف، ثم فرض uniqueness على الهاتف على مستوى التخزين والسلوك.
3. إكمال OTP وRegistration Session وربطهما بـDI، وتحديث migration لتطابق DbContext النهائي.
4. الاتفاق مع مطور UserManagement على عقد إنشاء الملف الشخصي وأخطاء التكامل وإعادة المحاولة.
5. اعتماد إعدادات الرمز وسياسات المصادقة والتفويض، ثم تفعيل middleware في API.
6. ضبط اختبار تحميل ملفات الموارد في اللغتين وتحديد `ResourcesPath` إذا لزم.

