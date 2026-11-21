# خطة إعادة تنظيم معمارية Hamoola Flutter

**الحالة:** خطة مقترحة للمراجعة، لا تنفذ أي مرحلة دون اعتماد الخطة وحدود المرحلة.  
**ما تم في هذه المرحلة:** إنشاء وثائق مراجعة فقط؛ لا تغييرات Dart/SQLite/UI/API.

## 1. ترتيب المراحل

| الترتيب | المرحلة | النتيجة |
|---:|---|---|
| 0 | تثبيت النطاق والمرجع وخط أساس قابل للمقارنة | قرارات معمارية ومسؤوليات API موثقة، وخطة حفظ التغييرات المحلية. |
| 1 | تأسيس app composition وDI والتوجيه | نقطة إقلاع ومسارات حسب الميزات والأدوار من دون دورة import أو اعتماد مباشر على stores. |
| 2 | واجهات domain repositories وتغليف demo/state | إبقاء prototype يعمل خلف interfaces وإعداد اختبار لكل عملية قبل نقلها. |
| 3 | Identity وUserManagement | تسجيل آمن مطابق للمرجع، جلسة/token storage، وانتظار provisioning. |
| 4 | حدود SQLite/cache | تحديد سياسة البيانات المحلية ثم نقل mapping/DAO فقط بعد اعتماد المخطط والتأثيرات. |
| 5 | TransportResources وTransportRequests وOffersAgreements | فصل الموارد والحمولة والطلب والعرض/الاتفاق مع الاحتفاظ بالتفاعلات الحالية. |
| 6 | Trips وFinance | توحيد مصدر الحالة ومراجعة حدود الأوامر المالية والرحلة. |
| 7 | Communication وSupport | فصل قنوات التواصل عن الإشعار والدعم، وفق عقودها. |
| 8 | تنظيف التكرار والتحقق النهائي | إزالة المرشحات فقط بعد إثبات عدم الاستخدام، وتأكيد التغطية والجودة. |

**ملاحظة ترتيب:** لا يبدأ تنفيذ API خارج Identity/UserManagement قبل استلام عقود الموديولات الأخرى. ولا يبدأ schema migration محلي أو Backend بناءً على هذا التقرير. كل مرحلة تراجع diff ونتائج اختبارها قبل التالية.

## 2. تفاصيل المهام

### R0 — خط الأساس واعتماد حدود المجال

- **المشكلة الحالية:** لا توجد وثائق Backend تفصيلية لمعظم المجالات، ووثائق Flutter المعمارية متأخرة عن التنفيذ. لا يوجد مجلد .git في جذر التطبيق، لذلك لا يمكن عرض git status أو تحديد التغييرات المحلية المسجلة.
- **السبب:** التنفيذ تطور أسرع من تحديث الوثائق، ونطاق الأدوار والموديولات يحتاج محاذاة.
- **التغيير المقترح:** اعتماد ../04-Mobile-Architecture/Target-Architecture-Proposed.md و../05-Data-and-API/Backend-Feature-Mapping.md أو تسجيل الملاحظات قبل أي كود؛ تحديد المنصات، أدوار الموبايل، الحدود بين Cargo/Request/Offer/Trip، وتوفير عقود Backend للموديولات التي لا توثقها Identity reference. قبل التنفيذ العملي يجب توفير baseline يحفظ ملفات المستخدم (مثل مستودع Git/فرع أو نسخة عمل معتمدة).
- **الملفات المتأثرة:** ملفات التدقيق والمعمارية تحت 04-Mobile-Architecture، وخرائط الربط تحت 05-Data-and-API، وخطط المراحل تحت 09-Progress-and-Readiness؛ لا مصدر Dart في هذه المرحلة.
- **الاعتماديات:** مراجعة مالك المنتج والباك إند.
- **المخاطر:** تثبيت تسمية قبل حسم domain boundaries قد يؤدي إلى إعادة نقل الملفات مرتين.
- **الاختبارات المطلوبة:** لا اختبار تنفيذ؛ مراجعة أن كل مجال له owner/API source والأدوار داخلة في النطاق.
- **النتيجة المتوقعة:** هيكلية وحدود وعقود معلومة قبل التغيير.
- **الترتيب:** 0، شرط سابق لبقية المهام.

### R1 — app bootstrap وDI والتوجيه

- **المشكلة الحالية:** main.dart ينسق database/seeder وثلاثة stores؛ app_router.dart ملف 994 سطرًا يستورد الشاشات والمخازن؛ AppPreferences يستورد router وauth، والrouter يستورد AppPreferences.
- **السبب:** التوجيه والإقلاع يعتمدان على تفاصيل الميزات ولا توجد composition root أو dependency setup.
- **التغيير المقترح:** فصل bootstrap عن main، تسجيل dependencies من نقطة واحدة، تقسيم route definitions حسب الميزات وتجميعها تحت GoRouter في app، وإضافة guards مركزية للجلسة والدور بعد اعتماد سياسة الوصول. إزالة اعتماد storage على route constants دون تغيير المسارات المرئية المعتمدة.
- **الملفات المتأثرة:** lib/main.dart، lib/app.dart، lib/core/router/app_router.dart، lib/core/storage/app_preferences.dart؛ إضافة ملفات تحت lib/app/ وroute files عند اعتماد الشجرة.
- **الاعتماديات:** اعتماد الهيكلية R0 واختيار DI/pattern قبل إضافة package جديدة.
- **المخاطر:** كسر deep links أو انتقالات onboarding أو تمرير order/cargo identifiers أو رجوع زر الخلفية.
- **الاختبارات المطلوبة:** اختبار المسار الأول، onboarding، session restore/logout، كل role shell، role guards، deep links وquery/extra parameters، واختبار عدم إعادة اختيار أول عنصر عند فقد معرف مورد.
- **النتيجة المتوقعة:** توجيه قابل للاختبار، bootstrap رفيع، وغياب import cycle.
- **الترتيب:** 1، قبل نقل state والميزات.

### R2 — واجهات repositories ومخازن demo وإدارة الحالة

- **المشكلة الحالية:** مخازن singleton تجمع الحالة والمحاكاة والتخزين؛ الواجهات تتصل بها مباشرة؛ التطبيق الفعلي يستخدم setState وChangeNotifier رغم ADR-001 الذي يعتمد BLoC.
- **السبب:** لم توضع واجهة بين application/domain وDAO/mock، وبعض المخازن كبرت مع إضافة flows.
- **التغيير المقترح:** تعريف repository contracts صغيرة لكل capability مع demo adapters تحافظ مؤقتًا على البيانات والسلوك؛ إضافة Bloc للتدفقات غير المتزامنة متعددة الخطوات وCubit للحالات المباشرة، وإبقاء setState لتفاصيل UI المؤقتة. ترحيل العمليات تدريجيًا بدل نقل store كامل إلى ملف جديد.
- **الملفات المتأثرة:** AuthSimulationStore، MerchantSimulationStore، DriverSimulationStore، نماذج domain الحالية، الشاشات التي تقرأ singleton مباشرة، app dependency setup، واختبارات القبول المعتمدة عليها.
- **الاعتماديات:** R0 وR1؛ قرار الالتزام بـBLoC/Cubit (متسق مع ADR الحالي).
- **المخاطر:** اختلاف ترتيب الأحداث، تحديث غير متزامن، أو فقد بيانات demo بسبب اعتمادات الاختبار/التهيئة.
- **الاختبارات المطلوبة:** unit tests لحالات Bloc/Cubit، adapter tests للديمو، تتابع الحالات loading/success/error/empty، واختبارات Widget محافظة على تدفق كل دور.
- **النتيجة المتوقعة:** الشاشة تعتمد على use case/state، ومصدر demo يمكن استبداله بلا تغيير الواجهة.
- **الترتيب:** 2؛ أساس لتقسيم الميزات.

### R3 — Identity وUserManagement وتدفق التسجيل الآمن

- **المشكلة الحالية:** AuthSimulationStore يجمع login وOTP والتسجيل والملفات الوظيفية، يخزن كلمة المرور داخل AuthUser وSQLite، ويستخدم OTP/كلمات مرور demo؛ لا توجد APIs أو tokens أو secure storage أو حالة provisioning.
- **السبب:** المحاكاة تستبدل حدّي Identity وUserManagement وتختصر التسجيل إلى تحقق محلي.
- **التغيير المقترح:** إنشاء Identity feature للمصادقة/الجلسة واستعادة/تغيير كلمة المرور، وUserManagement feature لتدفق التسجيل/AccountType/Profile/الحالة. يتعامل Flutter مع UserManagement في التسجيل بما فيه OTP facade؛ Backend Identity يبقى owner للتحقق. حفظ كلمة المرور في الذاكرة فقط إلى ما بعد OTP ثم إرسالها للاستكمال؛ توفير شاشة تجهيز الحساب ومتابعة الحالة؛ تخزين الرموز فقط في Flutter Secure Storage. لا ينشأ TransportOffice UI أو role.
- **الملفات المتأثرة:** auth screens، AuthUser/AuthSimulationStore، AppPreferences، app routes/guards، user_dao وusers table بعد مراجعة schema، pubspec لإضافة secure storage عند الحاجة، وملفات UserManagement/Identity الجديدة.
- **الاعتماديات:** R0–R2؛ API contracts والتفاصيل المعتمدة في Identity reference؛ package/security review واعتماد فريق Backend.
- **المخاطر:** فقدان توافق users القديمة، تسرب كلمة مرور في log/crash، تكرار إنشاء حساب بعد انقطاع الشبكة، وحجب الدخول قبل اكتمال Profile/session.
- **الاختبارات المطلوبة:** لا إرسال password قبل OTP، عدم تخزينها أو logging؛ OTP errors، registration status waiting، retry/status recovery وidempotency من منظور Flutter، account type mapping للأدوار الثلاثة، secure token save/refresh/rotation/logout، شبكة offline/timeout، عدم دخول Home قبل success.
- **النتيجة المتوقعة:** تدفق موبايل مطابق لعقود Identity/UserManagement من دون اعتبار OTP وحده اكتمالًا للحساب.
- **الترتيب:** 3، بعد تثبيت interfaces والروت/الحالة. التكامل لا يبدأ قبل اعتماد API contracts.

### R4 — SQLite وcache وتصنيف البيانات

- **المشكلة الحالية:** SQLite نسخة demo دائمة لبيانات المستخدم والحمولة والطلب والرحلة والمحفظة؛ DAOs في core تعتمد على نماذج features، ولا تظهر cache freshness أو مزامنة أو migrations مفصلة.
- **السبب:** قاعدة البيانات أدت دور مصدر الحقيقة للنموذج قبل وجود API.
- **التغيير المقترح:** اعتماد مصفوفة مصدر الحقيقة/TTL/offline أولًا؛ فصل DB row models/mappers عن domain entities وAPI DTOs؛ وضع local datasource/cache تحت feature owner أو حدود مشتركة مدروسة. تحديد مصير كل جدول وحقل قبل أي تعديل أو حذف. نقل/إزالة تخزين password يتطلب خطة انتقال بيانات وموافقة.
- **الملفات المتأثرة:** database_tables.dart، app_database.dart، database_seeder.dart، DAOs الخمسة، النماذج ومخازنها، واختبارات local database.
- **الاعتماديات:** ADR-004، قرار offline/drafts/cache، عقود API، R3 للبيانات الأمنية.
- **المخاطر:** ضياع سجل محلي/تغيير بيانات demo، حالة stale، كشف بيانات، أو فشل ترقية قاعدة موجودة.
- **الاختبارات المطلوبة:** mappings، cache miss/refresh/TTL، migration من كل إصدار مدعوم، فشل/انقطاع network، حسابين مختلفين، logout/account switching، وعدم تضمين الأسرار.
- **النتيجة المتوقعة:** SQLite أداة تخزين مساعدة محدودة لا تنافس Backend ولا تربط domain بـSQLite.
- **الترتيب:** 4. تصميم سياسة أولًا؛ التنفيذ فقط بعد اعتماد المخطط وخطة migration.

### R5 — TransportResources وTransportRequests وOffersAgreements

- **المشكلة الحالية:** بيانات السائق والسيارة في auth models/store؛ Cargo وOrder في merchant store؛ Driver offers/direct requests في driver store؛ قبول العرض لا يثبت تزامن الطرفين. واجهات العميل تستخدم بعض شاشات merchant.
- **السبب:** ملكية الشاشات حسب الدور غلبت ملكية المجال، كما أن Cargo/Request/Offer/Agreement ليست مفصولة بما يكفي.
- **التغيير المقترح:** إنشاء domain boundaries الثلاثة؛ domain model وrepository لكل عملية، وrole UI تستدعي القدرات ذاتها. الحفاظ على كل الشاشات والcallbacks أولًا ثم إعادة ربطها. تطبيق دورة Cargo فقط وفق وثيقة القواعد، وعدم اختراع الحالات المؤجلة.
- **الملفات المتأثرة:** merchant models/screens/widgets؛ driver cargo/opportunity/store/screens/widgets؛ client routes/screens؛ cargo/order DAOs/schema بعد الموافقة؛ اختبارات cargo/order/offer/bid.
- **الاعتماديات:** R0–R4؛ قرار حدث إنشاء TransportRequest من Cargo، وثائق Backend للعروض/الموارد، وقواعد الحمولة المعتمدة.
- **المخاطر:** اختلاف حالات العروض أو تعيين السائق بين الطرفين؛ تغيير عرض Client/Merchant؛ إسقاط تاريخ نشر أو رفض.
- **الاختبارات المطلوبة:** إنشاء ومراجعة cargo، public/private flows، عروض السائق والتاجر على معرف واحد، accept/reject/cancel/re-publish حسب المعتمد، عدم تفاوض غير معتمد، دور المستخدم، route IDs.
- **النتيجة المتوقعة:** حد مجال واحد لكل من الموارد والطلب والعروض، مع واجهات مستخدم ثلاث دون تكرار منطق.
- **الترتيب:** 5، بعد ثبات data/state boundaries.

### R6 — Trips وFinance

- **المشكلة الحالية:** Trip/timeline موزعة بين واجهات ومخازن التاجر والسائق، ومالية الأدوار ضمن ميزة merchant مع DAO ومحاكاة رصيد.
- **السبب:** الواجهات صممت حسب الدور قبل تثبيت مصدر المجال المالي والرحلة.
- **التغيير المقترح:** فصل trips وfinance كـfeatures؛ تبقى شاشة كل دور عرضًا أو أمرًا عبر use case، وتكون بيانات الحالة/المبلغ من Backend. عدم استخدام رصيد محلي لقبول قرار دفع أو تسوية.
- **الملفات المتأثرة:** tracking_models.dart، merchant/driver stores، trip_dao، wallet_models.dart، wallet_dao، شاشات الخريطة والتتبع والمحفظة/الدفع، واختباراتها.
- **الاعتماديات:** R2 وR4 وR5؛ عقود Trips/Finance وحالات الدفع/تسوية/التسليم المعتمدة.
- **المخاطر:** ازدواج انتقال مرحلة الرحلة، اختلاف الرصيد أو عرض معاملة غير مؤكدة، كسر واجهات الأدوار.
- **الاختبارات المطلوبة:** حالات الرحلة المسموحة، تكرار/فشل أمر تحديث، مطابقة مصدر الرحلة بين الأدوار، منع تعديل مالي محلي، حالات انتظار/فشل الدفع، إعادة جلب الرصيد والمعاملة.
- **النتيجة المتوقعة:** مصدر موحد للرحلة والمالية مع واجهات خاصة بالدور.
- **الترتيب:** 6، بعد TransportRequest/Agreement.

### R7 — Communication وSupport

- **المشكلة الحالية:** شاشة الإشعارات وموديل واحد داخل common، بينما الدعم قناة static وروابط اتصال؛ لا API/repository أو دفع إشعار/تذكرة ظاهر.
- **السبب:** common جمع شاشات مشتركة دون حدود مجال أو خدمة بيانات.
- **التغيير المقترح:** تقسيم إشعارات وقنوات التواصل تحت Communication، والدعم تحت Support؛ إضافة backends فقط للعقود الموثقة. نقل widget المشترك إلى core عند ثبوت عموميته.
- **الملفات المتأثرة:** features/common، AppNotification، CommunicationLauncher، app routes، pubspec إذا تطلبت خدمة معتمدة، واختبارات notifications/support.
- **الاعتماديات:** R1–R2 ووثائق Communication/Support وسياسات الصلاحية/التوجيه.
- **المخاطر:** deep link غير صحيح، تكرار الإشعار أو فقد حالة القراءة، إضافة تذاكر بلا عقد أو صلاحيات.
- **الاختبارات المطلوبة:** عرض/قراءة الإشعار، routes آمنة، فشل delivery، فتح الاتصال، تذاكر/بلاغات فقط إذا اعتمدت.
- **النتيجة المتوقعة:** فصل خدمة الاتصال والإشعار عن واجهة الدعم.
- **الترتيب:** 7.

### R8 — تكرار الملفات، توثيق، واختبار نهائي

- **المشكلة الحالية:** مرشحات غير مستخدمة/متداخلة ووثائق قديمة؛ تشغيل flutter analyze لم ينتج نتيجة في البيئة الحالية.
- **السبب:** تحديثات prototype لم تتبعها مراجعة للأصول والـroutes والتوثيق.
- **التغيير المقترح:** تحقق مرجعي لكل مرشح قبل إزالة؛ تحديث docs وroute/screen inventory؛ إعداد CI quality gate بعد استعادة تشغيل Flutter؛ إلغاء demo adapters فقط بعد تأكيد تغطية البديل.
- **الملفات المتأثرة:** ResponsiveLayout وwidgets.dart وfirebase_options.dart وJourneyStartScreen والـCargo detail/verification routes وweb/supervisor-questions-batch-1.html ووثائق docs والاختبارات، بحسب نتيجة التحقق فقط.
- **الاعتماديات:** انتهاء R1–R7 وتوفر Flutter/CI.
- **المخاطر:** حذف شاشة أو أصل يستخدم عبر تشغيل/رابط غير ظاهر بالبحث النصي؛ تفاوت نتيجة جهاز حقيقي عن widget test.
- **الاختبارات المطلوبة:** flutter analyze، كل flutter test، تغطية routes والأدوار، widget/regression tests، smoke test على منصات النطاق المعتمدة؛ نتائج CI خضراء قبل الدمج.
- **النتيجة المتوقعة:** إزالة موثقة للتكرار، مرجع معمارية محدث، وحالة جودة قابلة للتكرار.
- **الترتيب:** 8، بعد استقرار جميع النقلات.

## 3. بوابات الانتقال بين المراحل

- لا انتقال إلى كود قبل موافقة الهيكلية والخطة.
- لا تعديل لـSQLite أو migration قبل اعتماد السياسة وخطة ترحيل البيانات.
- لا تكامل API قبل توثيق الطلبات/الاستجابات والأخطاء والصلاحيات وidempotency.
- لا تغيير State Management شاملًا؛ الانتقال تدريجي وباختبارات قبل إزالة adapter القديم.
- لا حذف ملف أو شاشة حتى يثبت عدم وجود route/import/use خارجي وتُحفظ الوظيفة المعتمدة.
- يحتفظ كل PR/مرحلة باختبارات قديمة مفيدة، ويستبدل الاختبار المرتبط ببنية simulation بعد إثبات السلوك الجديد، لا قبله.

## 4. القرارات والمعلومات المطلوبة

1. اعتماد الهيكلية Feature domains + Roles presentation.
2. اعتماد BLoC/Cubit وفق ADR-001 أو فتح قرار جديد لمراجعته.
3. تحديد المنصات المدعومة.
4. اعتماد mappings لأدوار التطبيق إلى Backend account types.
5. تحديد سياسة local cache والمسودات والعمل دون اتصال؛ لا تفصيل جداول الآن.
6. حسم نقاط Cargo/TransportRequest/Offer/Agreement المشار إليها في وثيقة دورة الحمولة.
7. توفير وثائق Backend التفصيلية لبقية الموديولات وعقود API.
8. توفير طريقة baseline آمنة لمراجعة الملفات المحلية قبل مرحلة الكود؛ مجلد التطبيق الحالي لا يحتوي Git metadata.

لا تبدأ أي من مراحل التنفيذ أعلاه قبل مراجعة واعتماد هذه الخطة.



