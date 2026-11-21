# 06 — الأنماط البرمجية الموجودة

| النمط/الفكرة | موضع الاستخدام المرصود | الملاحظة |
|---|---|---|
| Singleton | `AppDatabase` ومخازن `*_SimulationStore` | مناسب للوصول في النموذج، لكنه يجعل التبعيات خفية ويعقد العزل بين الاختبارات/المستخدمين. |
| Observer / ChangeNotifier | `MerchantSimulationStore` و`DriverSimulationStore` يستعملان `ChangeNotifier` لإشعار الواجهات | إدارة تفاعلية بسيطة؛ لا توجد طبقات use cases أو BLoC ظاهرة. |
| DAO | DAOs للـ users/cargos/orders/trips/wallet ضمن `core/database` | يحصر بعض SQL، لكن المخازن تتصل مباشرة به ولا يوجد Repository abstraction فوقه. |
| Seeder / Fixture | تهيئة بيانات demo عند بدء التطبيق والاختبارات | يدعم الاستكشاف وتكرار سيناريوهات prototype، ويجب فصله عن بيانات أي بيئة حقيقية. |
| Central Router | `GoRouter` مركزي يبني routes ويقدم callbacks | يسهّل العثور على المسارات، لكنه يحمل مسؤوليات وحقنًا كثيرًا. |
| Shared UI components | widgets عامة في `core/widgets` | إعادة استخدام جزئية؛ ليست كل الشاشات ملتزمة بها. |
| Simulation Store | stores محلية تمثل عمليات المجال | نمط خاص بالمحاكاة أكثر من كونه نمط تصميم معياريًا؛ يخلط الحالة وقواعد العمل والتخزين في بعض المواضع. |

## أنماط لم يظهر استخدامها فعليًا

- لم تظهر تطبيقات Bloc/Cubit رغم اعتماد `flutter_bloc`.
- لم تظهر repositories أو use cases منظمة كطبقة مستقلة.
- لم يظهر API client أو DTO mapper.
- وجود مجلد `domain/models` لا يكفي لإثبات Clean Architecture.

## اتجاه تطوير محتمل

حافظوا على البساطة، لكن عرّفوا عقدًا لكل مصدر بيانات مطلوب، ومحولًا بين DTO ونموذج العرض عند بدء أول module. يمكن استبدال DAO المحلي تدريجيًا عبر contract بدل استبدال كل الواجهات مرة واحدة. هذا اتجاه مقترح وليس قرارًا معماريًا مفروضًا.
