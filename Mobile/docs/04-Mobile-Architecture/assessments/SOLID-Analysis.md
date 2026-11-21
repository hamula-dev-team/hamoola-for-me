# 06 — مراجعة SOLID

التقييم أدناه مبني على أمثلة الكود، وليس على أسماء المجلدات. النموذج الأولي لا يحتاج افتراض Clean Architecture، لكن فصل المسؤوليات والتبعيات مهم لتغيير مصدر البيانات تدريجياً.

| المبدأ | ما يظهر | التقييم والأمثلة |
|---|---|---|
| Single Responsibility | بعض عناصر عامة مثل HamulaButton وStatusBadge صغيرة ومحددة؛ مقابلها الشاشات الكبيرة والمخازن المركزية تجمع مسؤوليات. | ضعيف في الملفات المحورية: MerchantSimulationStore يدير الطلبات/المحافظ/الدفع/الرحلات؛ MerchantCreateOrderScreen مسؤول عن إدخال متعدد الخطوات وحالات UI وتعديل بيانات demo. |
| Open/Closed | حالات الأدوار تُعالج عبر switch وif داخل AppRouter وAppPreferences، وإضافة دور جديد تعني تعديلات بعدة مسارات. | محدود. لا تظهر استراتيجية تسجيل مكونات أو route configuration قابلة للامتداد دون تعديل القائمة المركزية. |
| Liskov Substitution | لا يوجد وراثة/واجهات مصدر بيانات كافية في طبقة المجال لتقييم الاستبدال. بعض الشاشات الموحدة تعتمد معاملات role لتغيير العرض. | غير قابل للحكم الكامل؛ لا ينبغي ادعاء تطبيقه لغياب حدود abstractions واضحة. |
| Interface Segregation | بعض الشاشات تستقبل عدة callbacks اختيارية؛ مثال MerchantAccountScreen يجمع navigation, verification, support, settings, logout, FAB وغيرها. | متوسط إلى ضعيف؛ واجهة callback كبيرة تربط الشاشة بعقد واسع، وبعض callbacks قد لا يحتاجها كل سياق. |
| Dependency Inversion | UI تستدعي MerchantSimulationStore.instance/AuthSimulationStore.instance مباشرة؛ المخزن يستعمل DAO ملموسة؛ DAO تعتمد AppDatabase singleton. | ضعيف؛ لا توجد interfaces/repositories أو dependency injection لاستبدال mock/SQLite بـREST دون تعديل المستهلكين. |

## أمثلة تعليمية من الملفات

- AppRouter يحدد النوايا، يمرر callback إلى screen، لكنه أيضاً يختار الدور والبيانات الاحتياطية ويدخل Store concretely.
- شاشة MerchantAddBalance تكتب في MerchantSimulationStore بنفسها؛ callback onSubmitDeposit إضافي وتعيينه في route فارغ.
- AuthSimulationStore يضم credentials والتحقق والإسناد والجلسة/التوثيق في class singleton.
- Core widgets تقدم أمثلة على وحدات أصغر يمكن أن تكون عقوداً مشتركة جيدة، لكنها لا تعالج المسؤوليات في الشاشات/المخازن.

## فرص تحسين دون فرض نمط معين

- فصل إدارة حالة الشاشة عن widget، وربطها بخدمة/Repository interface.
- جعل القواعد كعمليات domain/application ذات مدخلات ونتائج صريحة.
- تمرير المصدر إلى الكائن بدلاً من الوصول إلى static singleton.
- فصل واجهات callbacks حسب دور الشاشة أو استعمال route result typed بدلاً من تمرير عدة callbacks غير مستخدمة.
- مراجعة كل مبدأ على نطاق وحدة/feature بعد الاتفاق على العقود، بدلاً من إعادة كتابة النظام بأكمله لمطابقة تسمية معمارية.
