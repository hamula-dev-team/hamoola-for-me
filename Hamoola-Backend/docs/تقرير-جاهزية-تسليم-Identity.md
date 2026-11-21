# تقرير جاهزية تسليم Identity

**تاريخ الفحص:** 2026-11-19  
**النطاق:** Localization والتوثيق ومراجعة الجاهزية. لم يبدأ تنفيذ UserManagement، ولم تُنشأ Migration أو تُطبق تغييرات على قاعدة بيانات.

## الملخص

أُكمل إعداد مسار Localization للرسائل الموجودة حاليًا في Identity، وأُنشئ مرجع عربي مركزي للقرارات يضم README وتسع وثائق مترابطة، وربطت به تقارير Identity السابقة. اجتاز مشروع BuildingBlocks البناء، وتطابقت موارد اللغتين، ونجح فحص HTTP مؤقت لرسائل النجاح والخطأ والتحقق والرسالة ذات المعامل المتغير.

الموديول غير جاهز بعد للتسليم على أنه قابل للبناء أو التشغيل: بناء Identity وAPI يتوقف عند ستة أخطاء تجميع في عقود `AuthService` و`IdentityService` و`AccountType`. كما توجد فجوة بين نموذج EF الحالي وMigration الأولية. أبقيت هذه المشاكل موثقة ولم أوسع المهمة إلى إعادة تصميم تدفق التسجيل أو إنشاء Migration.

## 1. الملفات التي أُنشئت أو عُدلت في هذه المهمة

### Localization والكود

- [Program.cs](../Backend/Hamoola.API/Program.cs): ربط Data Annotations بموارد `SharedResource`، وإرجاع استجابة تحقق موحدة ومترجمة عند فشل ModelState.
- [AuthController.cs](../Backend/Modules/Identity/APIs/AuthController.cs): استخدام موارد للرسائل الظاهرة، وتحويل أكواد أخطاء Identity المعروفة إلى رسائل مترجمة دون إظهار وصف الخطأ الداخلي.
- DTOs: [RegisterRequest.cs](../Backend/Modules/Identity/Application/DTOs/RegisterRequest.cs)، [LoginRequest.cs](../Backend/Modules/Identity/Application/DTOs/LoginRequest.cs)، [CompleteRegistrationRequest.cs](../Backend/Modules/Identity/Application/DTOs/CompleteRegistrationRequest.cs)، [VerifyOtpRequest.cs](../Backend/Modules/Identity/Application/DTOs/VerifyOtpRequest.cs): استخدام مفاتيح الموارد لقواعد التحقق وأسماء الحقول.
- [AuthService.cs](../Backend/Modules/Identity/Application/Services/AuthService.cs): إرجاع أكواد داخلية بدل نصوص رسائل المستخدم.
- [IdentityService.cs](../Backend/Modules/Identity/Infrastructure/Services/IdentityService.cs): إرجاع `IdentityError.Code` بدل وصف Identity الافتراضي باللغة الإنجليزية.
- [SharedResource.resx](../Backend/BuildingBlocks/Resources/SharedResource.resx)، [SharedResource.ar.resx](../Backend/BuildingBlocks/Resources/SharedResource.ar.resx)، و[SharedResource.Designer.cs](../Backend/BuildingBlocks/Resources/SharedResource.Designer.cs): إضافة موارد الإنجليزية والعربية وتحديث الوصول المولد للمفاتيح.
- أُبقيت `services.AddLocalization()` في `LocalizationExtensions.cs` كما هي، دون `ResourcesPath`، وبقي اسم manifest متوافقًا مع `SharedResource`.

### التوثيق

- أُنشئ [الفهرس المركزي](./توثيق-القرارات-المعمارية-والتصميمية/README.md) والوثائق من `01` إلى `09` في [مجلد توثيق القرارات المعمارية والتصميمية](./توثيق-القرارات-المعمارية-والتصميمية/).
- أُلحقت إضافة مؤرخة بـ[ADR-009](./02-القرارات-المعمارية/ADR-009-معمارية-الـBackend.md) تسجل توضيح قرار TransportOffice الأحدث وحدود Identity/UserManagement وظهور TransportResources في قائمة الموديولات المطلوبة.
- راجع README المركزي تقارير Identity السبعة وملف ZIP في `docs/reports/Identity-Architecture-Blueprint/`، مع توضيح أن التقرير السابق لا يتقدم على قرار أحدث صريح.

## 2. نتائج Localization

| الفحص | النتيجة |
|---|---|
| موارد الإنجليزية والعربية | 25 مفتاحًا في كل ملف؛ لا توجد مفاتيح ناقصة أو زائدة |
| تحميل الموارد من الـassembly | 50 قراءة وقت التشغيل (25 مفتاحًا × ثقافتين)؛ لا توجد قيمة فارغة أو مفتاح ظاهر بدل الترجمة |
| بناء BuildingBlocks | نجح، صفر تحذيرات وأخطاء |
| اختبار HTTP مؤقت | نجحت استجابات عربية وإنجليزية للتحقق والنجاح والخطأ، بما فيها قيمة الحد المتغيرة `150` |
| فحص نصوص Identity الثابتة | لم تظهر رسائل واجهة طبيعية ثابتة في نطاق Identity؛ بقيت أسماء المسارات ومفاتيح الموارد وأكواد الأخطاء التقنية كنصوص داخلية |

أمثلة من اختبار HTTP:

- العربية، تجاوز طول الاسم: `يجب ألا يتجاوز الحقل «الاسم الكامل» عدد 150 من الأحرف.`
- الإنجليزية، تجاوز طول الاسم: `The Full name field must be no more than 150 characters long.`
- العربية، نجاح التسجيل: `تم إنشاء الحساب بنجاح.`
- الإنجليزية، فشل بيانات الدخول: `The phone number or password is incorrect.`

الاختبار استخدم DTO الفعلي وإعداد Data Annotations نفسه، وشغّل مضيف HTTP مؤقتًا ثم أزال مجلد الفحص. لا يعني ذلك أن API الكاملة تعمل؛ مشروع API يتوقف حاليًا عند أخطاء تجميع Identity الموضحة أدناه. الميزات غير الموجودة في الكود، مثل إدارة الجلسات وتغيير كلمة المرور وPasskeys، لا يمكن اعتبارها منفذة أو اختبار رسائلها في هذه المرحلة.

## 3. مراجعة الجاهزية الفعلية

| السؤال | النتيجة الحالية |
|---|---|
| ما الوظائف الموجودة؟ | توجد مصادر لـ`ApplicationUser` وIdentity EF، وواجهات تسجيل دخول/تسجيل، وDTOs، وكيانا OTP وRegistration Session، وAuthController بمساري register/login. وجود الكود لا يثبت اكتمال التدفق أو تشغيله. |
| ما الذي لم يُنفذ؟ | تدفق OTP وRegistration Session المتكامل، إصدار وإبطال التوكنات، Refresh Tokens، جلسات وأجهزة المستخدم، Logout، استعادة/تغيير كلمة المرور، تغيير الهاتف بالدعم، Passkeys/المصادقة الحيوية، ونقل ملكية TransportOffice ليست جاهزة كتدفقات عاملة. |
| هل DI مكتمل؟ | جزئي. `AddIdentityModule` يسجل DbContext وASP.NET Identity و`IIdentityService` و`IAuthService`؛ لا يوجد تنفيذ أو تسجيل لـ`IRegistrationSessionService`. |
| هل العقود والتنفيذ متوافقة؟ | لا. `AuthService` لا يطبق أربع عمليات `IAuthService`، و`IdentityService` لا يطبق `IsPhoneNumberRegisteredAsync`. |
| هل Controller وDTOs متوافقة؟ | لا. Controller يستدعي عقد تسجيل غير موجود، ويقرأ حقولًا غير موجودة على `RegisterRequest`؛ كما توجد مواضع اختلاف في توقيع `AuthResult`. |
| هل EF وMigrations متوافقان؟ | لا. `ApplicationIdentityDbContext` يضم `OtpChallenges` و`RegistrationSessions`، لكن Migration الأولية وModel Snapshot لا يحتويان جدولي الكيانين. لم أنشئ Migration جديدة. |
| ما عقد UserManagement؟ | `ApplicationUser.Id` هو `Guid UserId` المشترك. Identity يملك المصادقة وبيانات الاعتماد؛ UserManagement يملك `UserProfiles` والجداول المتخصصة. تفاصيل إنشاء الملف الشخصي وإعادة المحاولة تحتاج اتفاقًا بين المطورين. |

### أخطاء البناء الحالية

نتيجة `dotnet build Backend/Modules/Identity/Hamoola.Identity.csproj --no-restore --verbosity minimal -m:1` ونتيجة بناء API:

1. لا يجد `AuthService` النوع `AccountType` في النطاق الحالي.
2. `AuthService` لا يطبق `IAuthService.StartRegistrationAsync(RegisterRequest)`.
3. `AuthService` لا يطبق `IAuthService.VerifyRegistrationOtpAsync(VerifyOtpRequest)`.
4. `AuthService` لا يطبق `IAuthService.CompleteRegistrationAsync(string, CompleteRegistrationRequest)`.
5. `AuthService` لا يطبق `IAuthService.LoginAsync(LoginRequest)`.
6. `IdentityService` لا يطبق `IIdentityService.IsPhoneNumberRegisteredAsync(string)`.

تُظهر مراجعة الكود أيضًا اختلاف استدعاءات Controller وحقول DTO وتوقيع `AuthResult`؛ لم يظهر لهذه الاختلافات أخطاء إضافية لأن الترجمة تتوقف عند أخطاء العقود السابقة.

## 4. نتيجة الاستعادة والبناء والاختبارات

| الأمر/الفحص | النتيجة |
|---|---|
| `dotnet restore Hamoola.slnx --verbosity minimal -m:1` | نجح؛ جميع المشاريع محدثة للاستعادة. ظهرت ملاحظتا NU1902 وNU1903 للحزمة `System.Security.Cryptography.Pkcs 9.0.0`. |
| `dotnet build Backend/BuildingBlocks/Hamoola.BuildingBlocks.csproj --no-restore --verbosity minimal -m:1` | نجح، 0 تحذيرات و0 أخطاء. |
| `dotnet build Backend/Modules/Identity/Hamoola.Identity.csproj --no-restore --verbosity minimal -m:1` | فشل بستة أخطاء تجميع أعلاه. |
| `dotnet build Backend/Hamoola.API/Hamoola.API.csproj --no-restore --verbosity minimal -m:1` | فشل بالأخطاء الستة نفسها، مع ملاحظتي NU1902 وNU1903. |
| `dotnet build Hamoola.slnx --no-restore --verbosity minimal -m:1` | فشل بالأخطاء الستة نفسها في Identity؛ نجح بناء BuildingBlocks وAdministration وCommunication وFinance وOffersAgreements وTransportRequests وTrips وUserManagement. ظهرت ملاحظتا NU1902 وNU1903. |
| `dotnet test Hamoola.slnx --no-restore --verbosity minimal -m:1` | خرج بنجاح دون تشغيل اختبارات. لا توجد ملفات مشاريع اختبارات `*Tests.csproj` أو `*Test.csproj` في المستودع. |
| فحص مفاتيح الموارد وHTTP | نجح كما هو موضح أعلاه. |

لم تُحدّث الحزمة ذات التحذير؛ معالجة اعتمادياتها خارج تعديل Localization. لم يُتصل بقاعدة بيانات ولم تُطبق Migration.

## 5. القرارات التي جُمعت في المرجع المركزي

- هيكل النظام المضيف والموديولات واتجاه الاعتماد، مع التمييز بين المخطط المعتمد وما هو موجود فعلًا.
- حدود Identity وUserManagement، و`Guid UserId` المشترك، وملكية أنواع الحسابات والملفات الشخصية.
- الأنواع المعتمدة: `ServiceRequester` و`Driver` و`TransportOffice`؛ و`IndividualRequester` و`CommercialRequester` نوعان فرعيان من ServiceRequester.
- استقلال حساب TransportOffice وعدم وجود عضويات موظفين داخله؛ الأدوار الإدارية صلاحيات وليست أنواع حسابات.
- مبادئ التسجيل عبر OTP وRegistration Session وتسجيل الهاتف/كلمة المرور والجلسات، مع فصل ما لم يُنفذ بعد.
- أمن كلمات المرور والتوكنات وPasskeys، وسياسة موارد الرسائل العربية والإنجليزية.
- معايير تنظيم الطبقات وواجهات الموديول، القرارات المفتوحة، وإرشادات التسليم والعمل بعد Clone.

تظل حالات الحساب الدقيقة، ودلالات التحقق والسماح بمزاولة النشاط، وتفاصيل نقل ملكية مكتب النقل، وسياسة رقم الهاتف عند تعدد الحسابات، وعقود إنشاء الملف الشخصي وإعادة المحاولة قرارات تحتاج حسمًا أو تنسيقًا. أضافت الوثائق ملاحظة بأن قرار TransportOffice الأحدث يتقدم على صياغة أقدم في ADR-009.

## 6. التنسيق المطلوب مع UserManagement

قبل ربط التدفقين، يتفق المطوران على:

1. أن `UserId` هو `Guid` الصادر من `ApplicationUser.Id`، وألا ينشئ UserManagement معرف دخول منفصلًا.
2. إنشاء `UserProfiles` بعد نجاح إنشاء حساب Identity، وحفظ ملف subtype مناسب للحساب.
3. مصدر البيانات المسموح نقله من Identity إلى UserManagement، مع عدم تكرار كلمة المرور أو بيانات الدخول أو رقم الهاتف في جداول الملف الشخصي.
4. سياسة الفشل بين إنشاء الحساب والملف الشخصي: الاستدعاء المتزامن أو رسالة/حدث، إعادة المحاولة، idempotency، ومعالجة الحساب الذي لا يملك ملفًا بعد.
5. الحقول الإلزامية لكل ملف شخصي، وأي واجهة/حدث تكامل وإصدارها. لا توجد عقود تنفيذية جاهزة أو خدمة UserManagement عاملة في الشجرة الحالية.

## 7. تعليمات الزميل بعد Clone وأول مهمة مقترحة

ابدأ بقراءة [الفهرس المركزي](./توثيق-القرارات-المعمارية-والتصميمية/README.md) و[دليل التسليم والتكامل](./توثيق-القرارات-المعمارية-والتصميمية/09-دليل-تسليم-الموديولات-والتكامل.md)، ثم افحص `git status` قبل تغيير أي ملف. بعد الاتفاق على الفرع المقصود، حدّثه وفق سير العمل المعتمد، نفّذ `dotnet restore Hamoola.slnx -m:1`، واضبط إعدادات اتصال محلية غير متتبعة من دون إدراج كلمات مرور أو أسرار في Git. بناء Identity الحالي سيفشل حتى تُعالج عقود البناء المذكورة.

**أول مهمة موصى بها:** اجتماع قصير لتثبيت عقد `UserId` وإنشاء الملف الشخصي وفشل/إعادة المحاولة، ثم بدء مخطط UserManagement الأساسي (`UserProfiles` وأنواع الملفات المعتمدة) داخل موديوله فقط. لا يعدّل الزميل Identity أو ينشئ علاقات قاعدة بيانات عابرة للموديولات قبل الاتفاق على الحقول وعقد التكامل.

## 8. تغييرات راجعها المالك قبل Commit/Push

- راجع تغييرات Localization في DTOs وAuthController وProgram والموارد، وخصوصًا شكل استجابة ModelState الموحدة.
- راجع ملفات التوثيق العربية التسعة مع README وملاحظة ADR-009، وقارن الإضافات القديمة دون حذف تقاريرها.
- راجع الملفات المعدلة/غير المتتبعة التي كانت موجودة قبل هذه المهمة. عند أول فحص كان الفرع `main` وكانت شجرة العمل تحتوي تغييرات سابقة، من بينها حذف `Backend/BuildingBlocks/Class1.cs` وحذف وثيقتين من `docs/`، وتعديلات في ملفات csproj و`ApplicationIdentityDbContext.cs` و`IdentityModuleExtensions.cs`، وملفات غير متتبعة في BuildingBlocks وAPI وIdentity و`docs/reports/`. لم أزل تلك التغييرات ولم أنفذ Commit أو Push أو Merge.
- يعرض `git reflog` في نهاية الفحص انتقالات بين `main` و`feat/identity` على نفس commit `e392484`. لم أنفذ أوامر تبديل الفروع؛ الفرع الظاهر عند نهاية الفحص هو `feat/identity`. تحقق من الفرع المقصود قبل الرفع.
- قرر متى تُعالج أخطاء Identity الستة وفجوة Migration، وراجع ملاحظتي ثغرات `System.Security.Cryptography.Pkcs 9.0.0` قبل اعتماد الحزم.

## 9. جدول الحالة النهائي

| البند | الحالة | الملاحظة |
|---|---|---|
| ملفات Resources العربية والإنجليزية ومفاتيحها | مكتمل | 25 مفتاحًا متطابقًا، ونجاح 50 قراءة وقت التشغيل |
| ربط Localization برسائل API والتحقق الحالية | مكتمل جزئيًا | تحقق HTTP ناجح؛ تشغيل API الكامل متعذر بسبب تجميع Identity |
| مرجع القرارات المركزي وربطه بتقارير Blueprint | مكتمل | README وتسع وثائق وروابط للتقارير السبعة وZIP |
| تقرير الجاهزية وفحص Git | مكتمل | يذكر حالة ما قبل المهمة وحالة الفرع عند النهاية |
| بناء BuildingBlocks والاستعادة | مكتمل | نجاح؛ الاستعادة تعرض ملاحظتي حزمة أمنية |
| بناء Identity وAPI | مكتمل جزئيًا | جُربا؛ يفشلان بستة أخطاء عقود/نطاق |
| اختبارات آلية للموديول | لم يبدأ | لا يوجد مشروع اختبارات في المستودع؛ أمر `dotnet test` لم يشغل حالات اختبار |
| DI وتدفق OTP/Registration Session | مكتمل جزئيًا | لا يوجد تنفيذ/تسجيل لـ`IRegistrationSessionService`، والتدفق لا يطابق الواجهات |
| توافق EF Core وMigration | مكتمل جزئيًا | OTP وRegistration Session في DbContext دون وجودهما في Migration/Model Snapshot |
| تسليم UserManagement والتكامل | يحتاج تنسيقًا بين الموديولات | يلزم اعتماد عقد إنشاء الملف الشخصي وإعادة المحاولة ومجموعة الحقول |
| حالات الحساب ونقل الملكية وسياسة الحساب/الهاتف | يحتاج قرارًا | موثقة كمسائل مفتوحة ولا توجد تفاصيل تنفيذ معتمدة كافية |
| إدارة الجلسات وكلمات المرور وPasskeys/المصادقة الحيوية | لم يبدأ | لا توجد تدفقات مكتملة في Identity الحالي |

