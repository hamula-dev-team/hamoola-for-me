# مراجعة معمارية تطبيق Hamoola Flutter

**تاريخ المراجعة:** 20 نوفمبر 2026  
**النطاق:** فحص ساكن لمصدر Flutter والوثائق والاختبارات وإعدادات الحزم.  
**حالة التنفيذ:** توثيق فقط. لم يتغير كود Dart أو SQLite أو سلوك الشاشات.

## 1. الملخص التنفيذي

التطبيق نموذج أولي غني بالواجهات والتدفقات المحلية، وتنظيمه الحالي Feature-First على مستوى العرض. لكنه ليس Clean Architecture مكتملة: لا توجد طبقات مستقلة واضحة لـ repositories أو use cases أو مصادر البيانات داخل الميزات، والمخازن التي تجمع الحالة والمحاكاة وSQLite موضوعة تحت domain/models. كذلك تتمحور الميزات حول أدوار client وmerchant وdriver، بينما تتوزع مسؤوليات Backend المطلوبة عبر مجالات متعددة داخل merchant وdriver.

أهم فجوات ما قبل التكامل:

1. تسجيل الدخول والتسجيل وOTP وملفات الأدوار مجمعة في AuthSimulationStore، مع تخزين كلمة المرور في SQLite ضمن نموذج المستخدم.
2. لا توجد واجهات API أو DTOs أو repositories أو إدارة Access/Refresh Tokens. المرجع المعتمد يتطلب عدم إرسال كلمة المرور قبل OTP، وعدم حفظها دائمًا، وتخزين الرموز في Flutter Secure Storage.
3. MerchantSimulationStore يضم الحمولات والطلبات والعروض والرحلات والمالية؛ وDriverSimulationStore يحتفظ بتمثيل آخر لبعض الطلبات والعروض والرحلات. لم يظهر عقد بيانات موحد يضمن اتساق التمثيلين.
4. app_router.dart ملف مركزي حجمه 994 سطرًا، ويبني شاشات الأدوار مباشرة ويربطها بمخازنها.
5. قرارات المشروع المكتوبة عن BLoC وClean Architecture لا تطابق الاستخدام الظاهر؛ الحالة الحالية مبنية على setState وChangeNotifier ومخازن singleton.

مرجع Identity/UserManagement المعتمد يحدد تصميم Backend فقط، ويمنع بدء التنفيذ أو تغييرات قاعدة البيانات قبل اعتماد التصميم التفصيلي. أما بقية مجالات Backend فلم أعثر في docs على وثائق تفصيلية مماثلة؛ لذلك يعرض تقرير الربط مسؤولياتها كما وردت في طلب المراجعة، لا كقرارات Backend إضافية.

## 2. النطاق والمراجع

- مصدر Flutter هو هذا المجلد لأن pubspec.yaml موجود هنا.
- تمت مراجعة أشجار lib وtest وassets وdocs، وملفات الإقلاع والتوجيه والحالة والتخزين وقاعدة البيانات والنماذج ومراجع Identity/UserManagement.
- المرجع المعتمد للهوية وإدارة المستخدمين: ../05-Data-and-API/Identity_UserManagement_Architecture_Reference.md. يضم قرارات معمارية معتمدة للتصميم فقط وتحديثات Phase 2.
- المرجع الوظيفي لدورة الحمولة: Hamoola_Mobile_Cargo_Lifecycle_and_Business_Rules.md، ويظل ما تعلنه الوثيقة غير محسوم مفتوحًا.
- وثائق ADR-001 وADR-002 وADR-004 ووثيقة معمارية التطبيق تحدد Flutter وFeature-First وBLoC وAPI-driven والتخزين المحلي المساعد.
- لا يوجد مجلد .git في جذر التطبيق، ولذلك تعذر استخراج git status أو مقارنة تغييرات محلية سابقة. لم تُلمس ملفات المصدر.

## 3. الهيكل الحالي

    hamoola-mobile/
    ├── lib/
    │   ├── main.dart
    │   ├── app.dart
    │   ├── firebase_options.dart
    │   ├── core/
    │   │   ├── constants/       AppStrings
    │   │   ├── database/        AppDatabase, schema, seeder, DAOs
    │   │   ├── responsive/      breakpoints, ResponsiveLayout
    │   │   ├── router/          AppRoutes وGoRouter مركزي
    │   │   ├── storage/         AppPreferences
    │   │   ├── theme/           ألوان، أبعاد، خطوط، ThemeData
    │   │   ├── utils/           CommunicationLauncher
    │   │   └── widgets/         مكونات واجهة مشتركة
    │   └── features/
    │       ├── auth/            auth_user ومخزن محاكاة + شاشات/وسائط مصادقة
    │       ├── client/          الرئيسية والحساب
    │       ├── common/          إشعارات، دعم، نقاط خدمة
    │       ├── driver/          فرص/طلبات/رحلات ومخزن محاكاة
    │       ├── merchant/        حمولات/طلبات/عروض/رحلات/مالية ومخزن محاكاة
    │       └── onboarding/      Splash وثلاث شاشات تعريفية
    ├── assets/{images,icons}/
    ├── docs/                    README pointer to the external engineering docs
    ├── test/                    43 ملف اختبار
    ├── android/ ios/            مشغلات وإعدادات المنصات
    ├── linux/ macos/ windows/   مشغلات Flutter إضافية
    ├── web/                     تمهيد Flutter وملفات الويب
    ├── pubspec.yaml/lock         الحزم وإصداراتها
    └── build/ .dart_tool/        مخرجات وأدوات مولدة محلية

داخل lib توجد 105 ملفات Dart: 24 في core، و78 ضمن الميزات الست، وثلاثة في الجذر. يوجد 44 ملف شاشة حسب جرد الملفات. تتضمن docs قرارات معمارية، نطاقات MVP، وثيقة دورة الحمولة، ومراجعة توافقها الأولية.

## 4. وظيفة الملفات والمجلدات المهمة

| المسار | المسؤولية الفعلية | الملاحظة المعمارية |
|---|---|---|
| lib/main.dart | تهيئة التطبيق؛ فتح SQLite وزرع بيانات demo؛ تحميل Auth/Merchant/Driver stores؛ تحميل AppPreferences ثم runApp. | نقطة تركيب مركزية، لكنها تنفذ bootstrap لكل مخازن الميزات مباشرة. عند فشل تهيئة قاعدة البيانات يسجل الخطأ ثم يستمر. |
| lib/app.dart | MaterialApp.router والثيم وRTL واللغة ومراقبة lifecycle. | لا يوجد فيه تركيب DI أو BLoC providers. locale ثابت ar رغم دعم locales المعلن ar/en. |
| lib/core/router/app_router.dart | تعريف أسماء ومسارات التطبيق وإنشاء معظم الشاشات وتمرير callbacks وextra/query parameters. | ملف واحد 994 سطرًا يستورد تفاصيل معظم الميزات ومخازنها. |
| lib/core/storage/app_preferences.dart | إكمال onboarding ومعرف المستخدم النشط عبر SharedPreferences واستعادة المستخدم من AuthSimulationStore. | يعتمد core على auth، ويستورد أسماء المسارات من router، بينما router يستورد AppPreferences؛ يوجد اعتماد دائري. |
| lib/core/database/app_database.dart | فتح SQLite بإصدار مخطط 2، إنشاء الجداول، seeding، reset. | الترقية تستدعي CREATE IF NOT EXISTS ولا تعرض ترحيلات أعمدة صريحة. |
| lib/core/database/database_tables.dart | تعريف جداول users وcargos وorders وtrips وwallet_transactions وrole_wallets. | مخطط محلي للنموذج؛ جدول المستخدم يحتوي عمود password، وعمود office_data_json لا يعني أن Office دور في Flutter. |
| lib/core/database/database_seeder.dart | إدخال مستخدمين وحمولات وطلبات وعروض ومحافظ ورحلات demo عند فراغ الجداول. | يستورد نماذج ومخازن من عدة ميزات، مما يربط البنية التحتية بنماذجها. |
| lib/core/database/daos/{user,cargo,order,trip,wallet}_dao.dart | عمليات CRUD وتحويل خرائط SQLite إلى نماذج الميزات. | DAOs في core تستورد أنواعًا من auth/driver/merchant؛ اعتماد الاتجاه معكوس بالنسبة لطبقة مشتركة. |
| lib/core/constants/app_strings.dart | نصوص ثابتة موحدة للواجهة. | مستخدمة، لكن توجد أيضًا نصوص مباشرة في بعض الشاشات؛ ليست بنية ترجمة كاملة. |
| lib/core/theme/ | ألوان وأبعاد وخطوط وثيمات فاتح/داكن. | جزء مشترك واضح ويمكن الإبقاء عليه أساسًا. |
| lib/core/responsive/ | نقاط توقف وتخطيط متجاوب. | ResponsiveLayout معرف ومختبر، لكن لم يظهر مستهلك له في شاشات lib. |
| lib/core/utils/communication_launcher.dart | فتح قنوات اتصال الجهاز، مثل الهاتف/الروابط. | أداة تقنية؛ لا تمثل بحد ذاتها ميزة Communication كاملة. |
| lib/features/auth/domain/models/auth_user.dart | AuthUser وأدوار العميل والتاجر والسائق، بيانات الهوية والمركبة والتاجر وحالات التحقق. | يجمع هوية الدخول وحقول الملف والبيانات الفرعية في نماذج مرتبطة بالتطبيق. |
| lib/features/auth/domain/models/auth_simulation_store.dart | login/register/demo OTP والتحقق وملفات الأدوار والحالة الحالية؛ يحمّل ويحفظ المستخدمين. | 917 سطرًا، ويجمع Identity وUserManagement والتحقق الوظيفي؛ مصدره محاكاة محلية وليس API. |
| lib/features/merchant/domain/models/merchant_simulation_store.dart | Cargo/Order/Offers/Wallet/Trip/Settlement/Rating وتخزينها. | 1303 أسطر ومسؤوليات من عدة مجالات Backend. |
| lib/features/driver/domain/models/driver_simulation_store.dart | فرص السوق، العروض والطلبات الخاصة، الطلبات والرحلات وحالة السائق. | 752 سطرًا؛ توجد حالة مقابلة لبعض مسارات عروض/طلبات التاجر. |
| lib/features/{auth,driver,merchant}/presentation/ | شاشات ووسائط واجهة حسب الدور الحالي. | معظم الأعمال مرتبطة بمخازن singleton أو callback من router مباشرة. |
| lib/features/{client,common,onboarding}/ | واجهات عميل ومكونات مشتركة وتهيئة. | لا تملك بنية data/domain متكاملة. |
| pubspec.yaml | اعتماديات Flutter: flutter_bloc, equatable, go_router, sqflite, shared_preferences, خرائط، url_launcher، firebase_core وغيرها. | توجد حزمة flutter_bloc لكن لم يظهر استخدام Bloc/Cubit في lib. لا توجد حزمة flutter_secure_storage أو عميل HTTP مباشر. |

## 5. تدفق الاعتماديات والحالة

    main.dart
      ├── AppDatabase + DatabaseSeeder
      ├── AuthSimulationStore / MerchantSimulationStore / DriverSimulationStore
      ├── AppPreferences
      └── HamulaApp
            └── appRouter
                  └── شاشات الميزات + استدعاءات المخازن

الشاشات تحدث الحالة عبر setState، أو تستمع إلى ChangeNotifier بواسطة AnimatedBuilder/ListenableBuilder أو addListener. المخازن الثلاثة singleton وتجمع تغييرات المجال، التخزين، وتحضير بيانات العرض. يوجد كود SQLite عبر DAOs، لكن لا يوجد حد Repository يتيح للشاشة أو الـstate controller تبديل مصدر البيانات.

التوجيه يعتمد go_router. معظم المسارات مسجلة في AppRoutes داخل app_router.dart؛ ينتقل التطبيق بـcontext.go/context.push، ويمرر بيانات عبر state.extra أو query. مسار /auth/journey-start يعيد التوجيه إلى login بدل عرض JourneyStartScreen. كما أن العميل يستدعي مسارات وشاشات merchant لإنشاء الطلبات والقائمة والخريطة والمالية. لم يظهر guard مركزي عام للمصادقة والدور، مع وجود منطق حالة/دور داخل بعض الشاشات.

## 6. مراجعة Identity وUserManagement

| موضوع المرجع المعتمد | الوضع الحالي | التعارض أو الفجوة |
|---|---|---|
| Identity يملك بيانات الدخول وOTP وكلمات المرور والجلسات والرموز؛ UserManagement يملك نوع الحساب والتسجيل الوظيفي والملفات. | AuthSimulationStore يملك التسجيل والدخول وOTP والتحقق وملفات الأدوار في كائن واحد. | لا تظهر الحدود التي يحددها المرجع. |
| التسجيل يبدأ من UserManagement؛ Flutter يرسل بيانات بدء التسجيل، ويستدعي عمليات OTP/إكمال التسجيل/متابعة الحالة عبر واجهته العامة؛ Identity ينفذ OTP والحساب الأمني داخليًا. | RegisterScreen تستدعي محاكاة Auth مباشرة؛ لا API أو عملية تسجيل خادمية أو RegistrationBindingId أو ProvisioningRequestId. | تدفق الشاشة لا يطابق العقود العامة المفترضة في المرجع. |
| لا ترسل كلمة المرور قبل نجاح OTP، وتبقى مؤقتًا في ذاكرة Flutter؛ لا تحفظ في RegistrationProcess أو تخزين محلي دائم. | AuthUser يتضمن password؛ UserDao يحفظه في عمود SQLite password، وAuthSimulationStore يpersist المستخدم بعد تحقق OTP. وتقبل محاكاة login كلمات مرور demo عامة. | تعارض أمني ومعماري يجب إصلاحه قبل أي استخدام حقيقي؛ لا تعديلات نفذت هنا. |
| بعد OTP، اكتمال التسجيل يتطلب Identity account وUserProfile والملف الفرعي ثم جلسة؛ تعرض Flutter شاشة انتظار وتجلب حالة التسجيل. | OTP يحول الواجهة إلى IdentityVerificationScreen/خطوات التوثيق؛ لا تظهر شاشة تجهيز حساب أو polling لحالة Backend أو provisioning. | مسار ما بعد OTP غير مطابق. المرجع يسمح بإكمال البيانات المهنية بعد الوصول للرئيسية. |
| UserManagement ينشئ UserProfile وملفًا فرعيًا مطابقًا؛ Profile هو صاحب الاسم، والهاتف الأمني لدى Identity. | AuthUser يخزن الاسم والهاتف وكلمة المرور وحقول البيانات الوظيفية داخل تمثيل واحد/حقول JSON محلية. | فصل النموذج المحلي عن Domain/DTO غير موجود. |
| Access Token مدته 15 دقيقة وRefresh Token مدته 30 يومًا، والتجديد والتدوير والإلغاء مسؤولية Identity؛ تخزينهما في Flutter Secure Storage. | لا توجد token/session API، ولا flutter_secure_storage؛ AppPreferences يخزن معرف مستخدم فقط في SharedPreferences. | فجوة جاهزية مصادقة؛ لا ينبغي وضع الرموز في SharedPreferences. |
| إغلاق التطبيق قبل OTP يبدأ التسجيل من جديد، وكلمة المرور لا تستعاد؛ الانقطاعات بعد إرسال طلبات الخادم تستعاد بمفاتيح idempotency لدى backend. | المحاكاة تحتفظ بحالة pending في singleton حتى نهاية الجلسة/التشغيل. | لا توجد بعد حالات client/server المنفصلة أو عقود الاستعادة. |

المرجع يقرر أيضًا أن تسجيل الحساب الموحد يستقبل الاسم والهاتف وكلمة المرور وتأكيدها وموافقة الشروط؛ يدعم Backend أربعة AccountTypes لكن تطبيق Flutter وفق طلب المراجعة يدعم ثلاثة أدوار فقط: Client، Merchant، Driver. لا يضاف TransportOffice إلى Flutter. تظل متطلبات حالة الحساب، سياسات اكتمال كل Profile، قوة كلمة المرور، بعض تفاصيل إصدار/استعادة الجلسة، ومزود SMS موضوعات مؤجلة في المرجع ولا ينبغي اختراعها.

## 7. الحالة المحلية وSQLite

| الجدول الحالي | البيانات الظاهرة | مصدر الحقيقة المقترح معماريًا | تخزين جهاز محتمل |
|---|---|---|---|
| users | الاسم والهاتف والدور والتحقق وبيانات JSON، بما فيها كلمة المرور حاليًا. | Identity للحساب الأمني والهاتف وكلمة المرور؛ UserManagement للملف. | كلمة المرور لا تحفظ. يمكن الاحتفاظ بملف عرض محدود كـcache بعد اعتماد سياسة الخصوصية؛ لا تنسخ بيانات اعتماد. |
| cargos | بيانات حمولة وعرض/حالة محلية. | TransportRequests/الـBackend. | cache أو مسودات محلية فقط إن اعتُمدت الحاجة والعمل دون اتصال؛ ليست مصدر الحقيقة. |
| orders | حالة الطلب والعرض/الموفر والأجرة والنشر والحقول التفصيلية. | TransportRequests مع OffersAgreements بحسب العقد. | cache قابل لإعادة التحميل؛ التفصيل والمدة وسياسة offline تحتاج قرارًا. |
| trips | مراحل الرحلة ومواقع/نقاط وبيانات الرحلة. | Trips/الـBackend. | cache للتتبع والقراءة عند الحاجة؛ أوامر تقدم الرحلة تعتمد العقد والخدمة المتصلة. |
| wallet_transactions | معاملات مالية وعرضها حسب الدور. | Finance/الـBackend. | cache محدود للقراءة؛ لا تعتمد الأرصدة المحلية للقرار المالي ولا تخزن بيانات دفع حساسة. |
| role_wallets | رصيد وإحصاءات حسب الدور. | Finance/الـBackend. | cache مشتق قابل لإعادة المزامنة، وليس دفترًا ماليًا محليًا. |
| SharedPreferences | حالة onboarding ومعرف المستخدم النشط. | onboarding محلي؛ الجلسة الأمنية من Identity. | يمكن إبقاء علم onboarding. تحفظ الرموز المستقبلية في Flutter Secure Storage. |

الصورة أعلاه تقييم معماري للبيانات القائمة وليست تصميم SQLite جديدًا. ADR-004 ينص أن التخزين على الجهاز مساعد وليس بديلًا عن API. الجداول الحالية تنفذ نموذج demo قائمًا بذاته، ولا يظهر فيها فصل بيانات API DTO عن domain أو cache model. كما أن DatabaseSeeder وonUpgrade لا يشكلان استراتيجية ترحيل متوافقة مع تطور مخطط إنتاجي.

## 8. ازدواجية وتداخل واعتماديات

1. MerchantSimulationStore يضم ستة مجالات تقريبًا؛ فصل الملف وحده لن يكفي ما لم تتحدد ملكية الحالات والعمليات.
2. الطلب/العرض الخاص في DriverSimulationStore والعرض الذي تراجعه شاشة التاجر لهما تمثيلان محليان؛ يلزم مصدر مجال موحد أو عقد مزامنة.
3. الرحلة تظهر في شاشات السائق والتاجر، لكن التمثيل والحالة موزعان بين المخازن.
4. core/database وDatabaseSeeder يستوردان نماذج الميزات بدل الاعتماد على عقود/محولات بيانات مستقلة.
5. AppPreferences يعتمد على auth وعلى router؛ router يعتمد على AppPreferences وعلى شاشات ومخازن الميزات.
6. ميزتا merchant وclient متداخلتان في مسارات الشاشة. واجهة العميل تدفع معرف الطلب إلى تفاصيل الحمولة كـquery، لكن منشئ المسار يقرأ state.extra أو أول Cargo، ولا يقرأ query id.
7. MerchantCargoDetailsScreen وMerchantCargoDetailsDialog كلاهما مستخدم في مسارين؛ اختلاف الاستخدام موجود لكن الملكية بين صفحة التفاصيل والحوار تحتاج توحيدًا بصريًا/وظيفيًا، لا حذفًا تلقائيًا.
8. CommercialVerificationScreen وMerchantVerificationScreen مساران مستخدمان للتحقق التجاري/حساب التاجر؛ يجب تثبيت الفرق قبل دمجهما.
9. ResponsiveLayout لا يظهر له استدعاء داخل lib، مع اختبار في test؛ widgets.dart التجميعي لا تظهر له مستوردات؛ firebase_options.dart لا يظهر له مستهلك في التطبيق. هذه مرشحات تحقق وليست قرارات حذف.
10. توجد صفحة supervisor-questions-batch-1.html في web ولا يظهر لها مرجع من التطبيق؛ لا أحكم بأنها غير مطلوبة قبل معرفة غرضها.
11. وثائق سبتمبر توثق BLoC وميزات trader/office غير المطابقة للتنفيذ الحالي. يجب تحديث خريطة المعمارية بعد اعتماد الهيكلية بدل التعامل معها كوصف دقيق للحالة الراهنة.

## 9. الاختبارات والتحقق

يوجد 43 ملف اختبار تغطي onboarding، المصادقة التجريبية وOTP، حسابات الأدوار، واجهات العميل والتاجر والسائق، الطلبات والعروض والرحلات والمحافظ والدعم والإشعارات واستمرارية SQLite. توجد اختبارات مفيدة لحفظ سلوك النموذج الأولي، لكنها مرتبطة بمخازن singleton وبيانات demo؛ يلزم نقل/تعديل ما يعتمد على بنية المحاكاة عند إنشاء حدود repositories وstate.

| المجموعة | الحكم الأولي قبل التنفيذ |
|---|---|
| widgets_test.dart وwidget_test.dart والاختبارات البصرية/التفاعلية البسيطة | تبقى مفيدة لاختبار عناصر الواجهة بعد فصل dependencies؛ لا تحتاج إعادة كتابة لمجرد تغيير ترتيب المجلدات. |
| اختبارات onboarding وsplash ودورة حياة التطبيق | تبقى regression tests، وتراجع توقعاتها عند تقسيم router أو تعديل session restore. |
| اختبارات تسجيل/OTP/تحقق الأدوار | مرتبطة حاليًا بـAuthSimulationStore وOTP demo؛ يعاد تأطيرها حول Identity/UserManagement states والعقود، وتضاف حالات كلمة المرور/الرموز الآمنة والتجهيز. |
| merchant/driver acceptance tests للحمولة والطلب والعرض والرحلة والمالية | تبقى السيناريوهات المرجعية المهمة؛ يعاد ربطها بـuse cases/repository adapters بدل singleton، وتفصل الاختبارات حسب المجال والطرف. |
| local_database_persistence_test.dart | يحفظ سلوك SQLite الحالي فقط؛ لا يثبت صلاحية الجداول كـcache إنتاجي. يُحدّث بعد قرار local storage ويضاف اختبار migration للإصدارات المدعومة. |
| أي اختبار يفترض اختيار بيانات demo عند غياب معرف أو تخطي التسجيل | لا يعتمد كسلوك مستقبلي إذا تعارض مع مسار معرفات الموارد/التحقق/إتمام التسجيل المعتمد؛ يحدد كل case قبل تعديله. |

النواقص الظاهرة: اختبار عقود API ومحوّلات DTO، repositories وبيانات cache، إدارة token/secure storage، أخطاء وانقطاع الشبكة وتجديد الجلسات، سير التسجيل المتدرج وإعادة محاولته، حواجز الدور، migrations، وواجهات رفع مستندات حقيقية. لا يوجد مجلد integration_test.

محاولة تشغيل flutter --version لم تنتج مخرجات بعد الانتظار، وflutter analyze --no-pub ظل بلا مخرجات لأكثر من دقيقة وتم إيقافه. لذلك لم تشغل مجموعة الاختبارات، ولا توجد نتيجة analyze أو test يمكن نسبها لهذه المراجعة. Git غير مهيأ في مجلد التطبيق، فلا يمكن اعتماد git status كخط أساس.

## 10. خلاصة التقييم

| الجزء | التقييم | السبب |
|---|---|---|
| منصة Flutter والثيم والأصول | مناسب مع قرار نطاق المنصات | الأساس واضح؛ وجود web/desktop يحتاج تأكيدًا لأن المنتج موصوف كموبايل. |
| تقسيم الميزات حسب الأدوار | يحتاج إعادة تنظيم | يكرر/يجمع مسؤوليات Backend بدل وضع مجالات العمل في حدود مستقلة. |
| core والـwidgets | يحتاج تحسينًا | الثيم والـwidgets مناسبان، لكن التخزين والقاعدة يعتمدان على تفاصيل features. |
| التوجيه والإقلاع | يحتاج إعادة تنظيم | ملف توجيه ضخم وbootstrap مربوط بالمخازن، مع import cycle بين router/preferences. |
| الحالة والمخازن | يحتاج إعادة تنظيم | لا يطابق ADR المعتمد، ومخازن singleton واسعة ومتقاطعة. |
| SQLite والنماذج | يحتاج تصحيحًا قبل الربط | بيانات demo هي مصدر الحقيقة الحالي وفيها كلمة مرور دائمة؛ لا API cache boundary. |
| الاختبارات | يحتاج تحسينًا تدريجيًا | تغطية واسعة لسلوك prototype، غير كافية لاختبار الحدود الجديدة. |
| docs | يحتاج تحديثًا بعد الاعتماد | بعض الوثائق تصف مخططًا وأدوارًا وحالة تنفيذ قديمة. |

هذه الوثيقة تصف الوضع الحالي. لا تعتمد الهيكلية المقترحة ولا تنفذ النقل قبل مراجعة Target-Architecture-Proposed.md و../09-Progress-and-Readiness/Refactoring-Roadmap-Proposed.md واعتمادهما.



