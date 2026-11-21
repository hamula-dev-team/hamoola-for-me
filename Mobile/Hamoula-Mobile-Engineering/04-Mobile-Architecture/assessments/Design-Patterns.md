# 06 — الأنماط الموجودة فعلياً

| النمط | مكان ظهوره | التقييم |
|---|---|---|
| Singleton | AppDatabase.instance، AuthSimulationStore.instance، MerchantSimulationStore.instance، DriverSimulationStore.instance، AppPreferences.instance. | يسهّل العرض التجريبي، لكنه يجعل الحالة global ويصعّب العزل والحقن والاختبارات المتوازية. |
| Observer / ChangeNotifier | مخازن Auth/Merchant/Driver وAppPreferences ترسل notifyListeners، وبعض widgets تبني نفسها مع Listenable. | مستخدم فعلياً؛ لا يعني أن المشروع يستخدم BLoC. |
| DAO | UserDao, CargoDao, OrderDao, TripDao, WalletDao. | يفصل SQL عن كل شاشة جزئياً، لكنه لا يكوّن Repository أو مصدر API. |
| Callback / presentation composition | AppRouter يمرر onBack/onSubmit/onWallet وغيرها إلى الشاشات. | واضح في المسارات، لكن ينتشر توزيع المسؤولية بين router/screen، وبعض callbacks فارغة. |
| Factory/configuration | createAppRouter(initialLocation) يبني GoRouter مع موقع قابل للحقن للاختبارات. | نقطة مفيدة للاختبار، مع بقاء الـrouter singleton معرفاً أدناه بالملف. |
| Seeder / Fixture | DatabaseSeeder وdemo* getters في نماذج ومخازن. | يجهز شاشة العرض سريعاً؛ توجد أكثر من نقطة تعرف بيانات تجريبية. |
| Copy/Update | copyWith في عدد من النماذج، وDAO insert-or-update. | أسلوب value update جزئي، ولا تظهر منظومة immutable models موحدة. |

## أنماط لم تظهر

- لا Bloc/Cubit ولا Provider scope.
- لا Repository أو Unit of Work أو Use Case layer.
- لا API client/Interceptor/Auth token manager.
- لا DTO mapping موحد لـREST.
- لا state machine/Reducer عامة؛ قواعد الحالة موجودة في المخازن وwidgets.

هذه ملاحظات وصفية فقط، وليست حكماً بأن نمطاً بعينه واجب اعتماده.
