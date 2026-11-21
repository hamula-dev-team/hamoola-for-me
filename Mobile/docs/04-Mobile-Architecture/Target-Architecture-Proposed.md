# الهيكلية المستهدفة لتطبيق Hamoola Flutter

**الحالة:** مقترح للمراجعة والاعتماد، لا يمثل قرار تنفيذ.
**توجيه حالة إدارة الحالة:** أكد المستخدم استمرار BLoC/Cubit هدفًا وفق ADR-001؛ هذا لا يعتمد بقية الهيكلية ولا يبدأ تنفيذها.  
**قيود النطاق:** Client وMerchant وDriver فقط؛ لا واجهات TransportOffice أو Administration. لا تكامل API أو تعديل SQLite في هذه المرحلة.

## 1. مبادئ التصميم

1. تقسيم الميزات وفق Business Features ومجالات العمل، مع فصل واجهة كل دور في roles.
2. واجهة الشاشة لا تتصل بـSQLite أو API مباشرة، ولا تستدعي singleton simulation store.
3. اتجاه الاعتماد: presentation → application/domain contracts → data implementations. لا يعتمد domain على Flutter أو SQLite أو HTTP.
4. تكامل Backend يتم عبر API عامة موثقة. لا يتصل Flutter مباشرة بخدمات داخلية بين Identity وUserManagement؛ المرجع يقرر أن UserManagement ينسق مع Identity داخليًا.
5. مصدر الحقيقة لبيانات العمل هو Backend. التخزين المحلي مساعد ومحدود بالـcache/المسودات التي يعتمدها المنتج، وفق ADR-004.
6. الحفاظ على سلوك prototype المعتمد أثناء النقل باختبارات مرجعية، مع عدم تحويل كل شاشة إلى Feature ولا إنشاء نسخة domain لكل دور.
7. عدم إدخال طبقات أو abstractions لا تخدم حدًا واضحًا بين الموديولات أو مصدر البيانات.

## 2. شجرة مقترحة

    lib/
    ├── main.dart
    ├── app/
    │   ├── bootstrap/
    │   │   ├── app_bootstrap.dart
    │   │   └── app_dependencies.dart
    │   ├── router/
    │   │   ├── app_router.dart
    │   │   ├── route_names.dart
    │   │   └── guards/
    │   ├── dependency_setup/
    │   └── app.dart
    ├── core/
    │   ├── config/
    │   ├── network/
    │   │   ├── api_client.dart
    │   │   ├── auth_interceptor.dart
    │   │   └── network_errors.dart
    │   ├── storage/
    │   │   ├── secure_token_storage.dart
    │   │   └── app_preferences.dart
    │   ├── database/                 ينشأ/يبقى فقط للـcache المحلي المعتمد
    │   ├── errors/
    │   ├── localization/
    │   ├── theme/
    │   └── widgets/
    ├── features/
    │   ├── identity/
    │   ├── user_management/
    │   ├── transport_resources/
    │   ├── transport_requests/
    │   ├── offers_agreements/
    │   ├── trips/
    │   ├── finance/
    │   ├── communication/
    │   └── support/
    └── roles/
        ├── client/
        ├── merchant/
        └── driver/

كل Feature ناضجة تنظّم داخليًا حسب الحاجة:

    feature_name/
    ├── domain/
    │   ├── entities/
    │   ├── repositories/              واجهات الملكية
    │   └── use_cases/
    ├── data/
    │   ├── dto/                       عقود API فقط
    │   ├── mappers/
    │   ├── datasources/
    │   │   ├── remote/
    │   │   └── local/                 cache/drafts عند اعتمادها
    │   └── repositories/              تطبيق واجهات domain
    └── presentation/
        ├── pages/
        ├── widgets/
        └── state/                     Bloc/Cubit بحسب حجم التدفق

لا يشترط إنشاء كل مجلد فارغ لكل Feature. تنشأ الطبقة عند وجود مسؤولية حقيقية، وبالحد الذي يجعل مصدر البيانات والاعتماد قابلين للاستبدال والاختبار.

## 3. مسؤوليات الطبقات

| الطبقة | ما تملكه | ما لا تملكه |
|---|---|---|
| app | تشغيل التطبيق، composition root/DI، إنشاء الراوتر وتجميع routes، سياسات الدخول والتنقل العامة. | قواعد مجال الحمولة أو تحويل DTO أو CRUD لكل feature. |
| core | عميل HTTP وإعداداته والأخطاء العامة، secure storage، إعدادات التطبيق، الثيم والتوطين والمكونات المشتركة. | AuthUser/Cargo/Order/Trip أو منطق التسجيل/المالية/العروض. |
| feature/domain | أسماء ومفاهيم المجال، حالات الاستخدام، وشروط الاعتماد على repository contract. | Flutter widgets أو SQL أو DTO/API types أو singleton global. |
| feature/data | API DTOs ومحولاتها ومصادر remote/local وتطبيق interfaces. | قواعد انتقال UI أو تخزين access token في جداول SQLite. |
| feature/presentation | الشاشات والwidgets وحالة التدفق؛ تستدعي use cases أو واجهات application. | استعلام DAO أو بناء طلب HTTP أو الاتصال بمخزن دور آخر. |
| roles | الصفحة الرئيسية والتنقل والتكوين المخصص للدور، وربط القدرة المشتركة بمكانها في رحلة الدور. | إعادة تنفيذ request/offer/trip/finance logic لكل دور. |

## 4. ملكية الميزات والأدوار

| Feature | ما تملكه Flutter | ما تستخدمه الأدوار |
|---|---|---|
| identity | login/logout، استعادة/تغيير كلمة المرور، session lifecycle، تخزين tokens وتجديدها وفق API. | الأدوار الثلاثة. |
| user_management | تسجيل موحد، اختيار AccountType للموبايل، استكمال التسجيل، حالة provisioning، بيانات UserProfile وملف الدور. | الأدوار الثلاثة؛ لا تعرض TransportOffice كنوع تسجيل في التطبيق. |
| transport_resources | واجهات وعقود موارد السائق والمركبة والرخصة والخدمات المرتبطة بها بعد توثيق Backend. | Driver يدير موارده؛ Client/Merchant قد يستعرضان موارد متاحة حسب الصلاحية. |
| transport_requests | بيانات الحمولة وطلب النقل ونشره ومتابعته وفق وثيقة دورة الحمولة بعد حسم النقاط المفتوحة. | Client وMerchant ينشئان/يديران؛ Driver يكتشف الطلبات المتاحة. |
| offers_agreements | عرض السائق، مراجعة صاحب الحمولة، التعيين/الاتفاق وحالاتها وفق المرجع الوظيفي. | Driver يقدم/يرد؛ Client/Merchant يراجعان ويختاران. |
| trips | دورة تنفيذ الرحلة والتحديثات والتسليم وفق عقود Backend. | Driver ينفذ؛ Client/Merchant يتابعان. |
| finance | عرض الرصيد والمعاملات وإرسال أوامر مالية مسموحة؛ Backend هو مصدر الحقيقة. | الأدوار التي يقررها Finance؛ لا تستنتج صلاحية من الدور وحده داخل UI. |
| communication | إشعارات التطبيق وقنوات الربط وdeep links وفق وثائق المجال. | كل دور حسب الحدث. |
| support | قنوات الدعم والبلاغات/التذاكر إذا اعتمدها Backend. | الأدوار بحسب السياسة. |
| roles/client, merchant, driver | home shell، tabs/navigation، إظهار القدرات المشتركة بالترتيب والتخصيص المناسب للدور. | كل دور منفصل في تجربة الاستخدام دون نسخ domain. |

لا تنشأ إدارة Admin UI على الموبايل ضمن النطاق الحالي. أما إعدادات Backend أو نتائج قرارات الإدارة التي يحتاجها التطبيق فتصل عبر API بالمقدار الذي تعتمده الوثائق.

## 5. حدود Identity وUserManagement

المرجع المعتمد يقتضي أن تظل تجربة التسجيل عملية واحدة للمستخدم، مع فصل ملكية Backend:

1. يبدأ Flutter التسجيل مع UserManagement ويرسل AccountType وFullName وPhoneNumber وTermsAccepted وTermsVersion وفق API contract.
2. UserManagement يطلب OTP ويتابع RegistrationProcess؛ Identity يملك تحقق الهاتف وOTP. يستدعي Flutter واجهة UserManagement في تدفق التسجيل بدل الاتصال الداخلي المباشر بين backend modules.
3. كلمة المرور تدخل في الواجهة وتبقى في الذاكرة. لا ترسل قبل نجاح OTP ولا تحفظ في SQLite أو SharedPreferences أو logs.
4. بعد OTP يرسل Flutter كلمة المرور إلى خطوة استكمال التسجيل في UserManagement؛ Identity ينشئ الحساب الأمني ويعيد UserId داخليًا، وUserManagement ينشئ UserProfile والملف الفرعي.
5. تعرض Flutter حالة «جارٍ تجهيز حسابك» وتستعلم عن حالة العملية. لا تعرض home قبل اكتمال الحساب والملف الأساسي والملف الفرعي وإصدار الجلسة.
6. تحفظ Access Token وRefresh Token في Flutter Secure Storage؛ لا تحفظ في SharedPreferences أو قاعدة SQLite.
7. يحتفظ Backend بمفاتيح RegistrationBindingId وProvisioningRequestId وإعادة المحاولة/idempotency. Flutter لا يعيد provisioning من تلقاء نفسه ولا يخزن كلمة مرور لاستعادة التسجيل.
8. يرسل Flutter المستخدم إلى الدور الصحيح بعد استلام session. استكمال معلومات الملف بعد الدخول يخص UserManagement، ولا يخلط مع نجاح OTP أو توثيق رقم الهاتف.

التفاصيل المؤجلة في مرجع Identity/UserManagement، مثل بعض سياسات الحساب وكلمة المرور ومزود SMS وسياسة الجلسات بعد تغيير كلمة المرور، تبقى مؤجلة ولا تضاف كتدفقات أو حقول حتى تعتمد.

## 6. Models وRepositories

- Domain Entity تمثل معنى المجال في التطبيق ولا تحمل حقول تخزين/نقل لا يحتاجها الاستخدام.
- API DTO يطابق عقد backend المعتمد فقط، ويحوّل عبر mapper إلى entity/state. لا يستخدم DTO مباشرة في widgets أو SQLite.
- Local cache model يطابق احتياجات التخزين المحلي المعتمدة، ويمكن تحويله إلى domain entity. لا يساوي backend source-of-truth.
- Repository interface يحدد عمليات المجال التي يحتاجها التطبيق، مثل بدء عملية تسجيل، قراءة حالة، إرسال عرض، أو استعادة قائمة طلبات. لا يضم استدعاءات شاشة.
- Repository implementation يختار remote/local source، ويطبق سياسة cache التي يعتمدها المنتج.
- Demo data (إن استمر مؤقتًا) تُوضع خلف adapter يحقق نفس interface؛ يمكن استبداله تدريجيًا بـremote implementation من دون نقل قواعد العرض/المجال إلى ملف محاكاة جديد.

لا تعتمد أسماء endpoint أو DTO في هذه المرحلة لعدم توفر وثائق لبقية الموديولات.

## 7. State Management المقترح

وثائق المشروع وADR-001 تعتمد flutter_bloc؛ أوصي بالالتزام به بدل إضافة أداة جديدة:

- Bloc لتدفقات متعددة الأحداث والنتائج غير المتزامنة، مثل التسجيل متعدد الخطوات، متابعة حالة التجهيز، الطلبات/العروض/الاتفاق.
- Cubit للحالات البسيطة، مثل تحميل قائمة/تصفية/تحديث صفحة أو عرض موارد المستخدم.
- setState يبقى لتفاصيل UI المؤقتة المحلية التي لا تمثل حالة مجال، مثل إظهار/إخفاء قائمة أو تحريك مؤشر carousel.
- يملك كل feature الـBloc/Cubit الخاص به، ويحقن dependencies من app composition root. لا singleton ولا قراءة مباشرة من DAO داخل widget.
- لا نطبق التحويل الآن؛ الخطة تنقل ميزة واحدة في كل مرة مع اختبارات مقارنة بسلوك prototype.

هذا توصية متسقة مع ADR الحالي، واعتمادها التنفيذي ينتظر موافقتكم على الهيكلية.

## 8. توجيه المسارات والاعتماد

- يبقى GoRouter نقطة دخول واحدة في app/router، لكن كل feature توفر قائمة route definitions/route registration الخاصة بها من دون أن يستورد router ملفات المخازن.
- role shells في roles تحدد الرئيسية والتنقل ومداخل القدرات. تستخدم الشاشات معرّفات واضحة في المسارات، ويحوّل app arguments إلى use case parameters بدل اختيار بيانات demo عند غيابها.
- يملك app الحراس العامة للجلسة والدور ويختبر deep links. لا تستورد core/storage أسماء route من router.
- dependency setup يربط Bloc/Cubit بواجهات repository وتنفيذ demo/remote؛ لا تنشئ feature أخرى اعتمادًا على الملف الداخلي للـfeature الأولى.

## 9. التخزين المحلي والأمان

| البيانات | المصدر والاقتراح الأولي |
|---|---|
| كلمة المرور | Identity. ذاكرة مؤقتة فقط خلال تدفق التسجيل؛ ممنوع تخزينها دائمًا. إزالة/عدم نقل عمود demo إلى أي تصميم إنتاجي بعد مراجعة الاعتماديات وخطة الترحيل. |
| Access/Refresh Tokens | Identity. Flutter Secure Storage، تدوير وتجديد وإلغاء حسب العقد؛ لا SQLite ولا SharedPreferences. |
| علم onboarding | قيمة تجربة محلية في SharedPreferences. |
| معرف الجلسة/المستخدم | ليس بديلًا عن token؛ يحدد التصميم إن كان يلزم cache ومعالجة logout. |
| UserProfile/ملفات الأدوار | UserManagement هو المصدر؛ cache محدود فقط إذا احتاجت UX ذلك وبسياسة مسح/تحديث واضحة. |
| الحمولات والطلبات والعروض والرحلات والمحافظ | الموديول الخلفي المختص هو المصدر؛ أي SQLite مستقبلي cache/read model أو drafts معتمدة، وليس ledger أو قواعد أعمال مستقلة. |
| مستندات الهوية والرخص والمركبة | backend بعد upload؛ الاحتفاظ المحلي المؤقت ومسح الملفات وسياسة الحماية تحتاج قرارًا وأمنًا موثقًا. |
| إشعارات/دعم | Communication/Support APIs؛ التخزين المحلي، مدة الاحتفاظ، ومزامنة read state تحتاج عقودًا. |

هذه تصنيفات على البيانات الحالية وليست مخطط SQLite. يظل تعريف الحقول وTTL والمزامنة وoffline behavior خارج التصميم حتى اعتماد سياسة المنتج والموديولات.

## 10. ما يبقى كما هو مبدئيًا

- Flutter وGoRouter والثيم والألوان والمكونات المشتركة الموجودة، مع فصل الاستخدام عن تفاصيل الميزات عند الحاجة.
- تجارب client وmerchant وdriver الحالية وأصولها المرئية؛ لا يحذف شيء لمجرد نقل الملكية المعمارية.
- قواعد العميل والتاجر المشتركة في دورة الحمولة كما يحدد مرجع Cargo، مع إبقاء الأسئلة الوظيفية المفتوحة دون قرار جديد.
- مبدأ API-driven والتخزين المحلي المساعد في ADRs.
- نمط BLoC/Cubit المعتمد في الوثائق، ما لم تقرروا فتح ADR لمراجعته.

## 11. نقاط اعتماد قبل التنفيذ

1. تثبيت الهيكلية Feature domains مع Roles presentation كما وردت هنا.
2. تحديد المنصات المستهدفة فعليًا: Android/iOS فقط أم إبقاء web/desktop.
3. اعتماد mapping لأدوار التطبيق إلى AccountTypes (Client/IndividualRequester، Merchant/CommercialRequester، Driver/Driver).
4. تأكيد أن UserManagement هو API facade لتسجيل Flutter وعمليات OTP المتعلقة به؛ وتحديد API login/refresh الخاص بـIdentity من العقود لاحقًا.
5. تحديد سياسة الـlocal cache/مسودات العمل دون اتصال، من دون تصميم جداول قبل اعتمادها.
6. حسم نقاط دورة الحمولة التي تحدد الحدود بين Cargo وTransportRequest وOffer/Agreement، وفق المرجع المعتمد.
7. توفير وثائق باقي Backend modules وAPI contracts قبل تثبيت DTOs أو مسؤوليات لم يذكرها المرجع.

