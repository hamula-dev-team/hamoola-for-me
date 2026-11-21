# 06 — المعمارية المستخدمة فعلياً

## الحكم المختصر

التنظيم الفعلي Feature-first مع مجلد core مشترك، لكن التطبيق ليس BLoC أو Clean Architecture مكتملة. فصل العرض عن بعض منطق الحالة موجود جزئياً عبر SimulationStore وDAO، بينما تتجه الشاشات مباشرة إلى مخازن singleton، وتخلط بعض الشاشات إدارة الحالة والإدخال والقواعد المحلية والتنقل.

## فصل المسؤوليات

### ما هو منفصل

- AppRouter في ملف واحد مسؤول عن تركيب المسارات وتمرير callbacks.
- الثيم والمكونات العامة في core.
- SQLite schema وDAOs منفصلة عن widgets.
- AuthSimulationStore وMerchantSimulationStore وDriverSimulationStore تحمل بعض منطق الأعمال وتُشعر المستمعين.
- النماذج المميزة مثل MerchantOrder وCargoCardItem وDriverOffer موجودة في ميزات domain/models.

### ما هو غير منفصل

- لا توجد طبقة repositories أو data sources أو use cases.
- لا يوجد API client أو abstraction للتبديل بين SQLite/mock وREST.
- أسماء domain/models تجمع نماذج العرض وحالات تجريبية ومخازن ChangeNotifier.
- شاشات كبيرة تستضيف الكثير من العرض، validation، dialogs، إدارة controllers، وربط المخزن.
- AppRouter يستورد مباشرة Store والنماذج ويربط الأعمال بواجهة التنقل.

## State Management

تستخدم الشاشات setState لحالة النموذج المحلي، وتستخدم ChangeNotifier في مخازن Singleton. بعض widgets تشترك في MerchantSimulationStore بواسطة Listenable/AnimatedBuilder. لا توجد Bloc/Cubit/BlocProvider/BlocBuilder في lib رغم اعتماد flutter_bloc والوثائق التي تعلنه.

انظر State-Management.md.

## Navigation

GoRouter في lib/core/router/app_router.dart يدير الشاشات ويستخدم go/push وstate.extra/query. لا يوجد Router لكل feature أو تعريف routes مولد. بعض الانتقالات تتم من widgets باستخدام Navigator، وبعضها من callbacks في router. حماية تسجيل الدخول/الدور غير عامة. توجد fallback IDs وبيانات demo عند فقدان parameters.

## Data handling

SQLite local + DAOs + SharedPreferences + مخازن in-memory. بعض النماذج تتسلسل حقولها المحلية بصيغة Map/JSON إلى حقول JSON في SQLite. لا توجد DTOs مستقلة لعقود REST ولا fromJson/toJson معيارية لكل entity. جدول users يخزن password string؛ لا يلزم ذلك في نموذج عرض، لكنه غير مناسب كنمط أمني لتطبيق فعلي.

## Error handling

توجد validation ورسائل SnackBar للحالات المحلية. تلتقط تهيئة قاعدة البيانات والبذر أخطاء وتواصل التشغيل؛ DAOs داخل بعض المخازن تتجاهل استثناءات الكتابة. لا يوجد error/result model موحد أو تحويل لأخطاء network/server، ولا توجد واجهة retry أو telemetry.

## Localization

لا توجد طبقة localization للتطبيق نفسه. locale ثابت ar وsupportedLocales تضم en، ولكن AppStrings ثابتة عربية مع نصوص hardcoded داخل الشاشات. التعريب الموجود بصري، لا بنية ترجمة مكتملة.

## أمثلة مؤيدة

- lib/main.dart يهيئ قاعدة بيانات ومخازن تنفيذية بشكل مباشر قبل runApp.
- MerchantSimulationStore يضم الطلبات والعروض والمحافظ والدفع والتتبع في مخزن واحد تفاعلي.
- lib/core/router/app_router.dart يربط المسار بواجهات كثيرة وبمنطق اختيار الدور/الـfallback.
- شاشة ClientHome توجه إلى MerchantCreateOrder/MerchantOrders/Map/CargoDetails.
- OrderDao وUserDao يقومان بتحويل الخرائط يدوياً؛ لا يوجد Repository أعلى منهما.

هذه هي القراءة للكود الفعلي؛ لا تستنتج اسم المعمارية من أسماء المجلدات أو وثائق القرار القديمة.
