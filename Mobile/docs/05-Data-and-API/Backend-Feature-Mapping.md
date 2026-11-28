# خريطة Backend Modules إلى Flutter Features

**الغرض:** توضيح الوضع الحالي ومقترح مواءمة المسؤوليات قبل إعادة الهيكلة أو بناء تكامل API.  
**النطاق:** أدوار Flutter المسموحة هنا هي Client وMerchant وDriver فقط. TransportOffice نوع حساب في Backend لكنه مستبعد صراحة من واجهات Flutter الحالية، وAdministration خارج نطاق واجهات المستخدم الحالية.

## 1. أساس المطابقة وحدودها

- Identity وUserManagement موصوفان في المرجع المعتمد Identity_UserManagement_Architecture_Reference.md. هذا المرجع يحسم الفصل بين الحساب الأمني والتسجيل الوظيفي، ولا يحسم تفاصيل مسؤوليات مجالات Backend الأخرى.
- بقية الأوصاف في الجدول أدناه من قائمة المجالات في طلب المراجعة. لم أجد في docs وثائق تفصيلية معتمدة لـTransportResources أو TransportRequests أو OffersAgreements أو Trips أو Finance أو Communication أو Support أو Administration. لذلك خانة التغييرات لهذه المجالات تصور موبايل أولي ينتظر وثائقها وعقودها، وليست قواعد Backend جديدة.
- تنظيم Flutter حسب Business Features لا يعني أن كل موديول Backend يتحول آليًا إلى شاشة أو package مطابق. واجهة الدور تعرض وتجمع الميزات، والميزة تملك حالة استخدامها وعقد بياناتها.

## 2. جدول الربط

| Backend Module | المسؤولية المرجعية المتاحة | Feature المقابلة المقترحة | أدوار Flutter | الشاشات الحالية | المكونات الحالية | الفجوة والتغيير المعماري المقترح |
|---|---|---|---|---|---|---|
| **Identity** | الحسابات الأمنية، الهاتف، كلمة المرور، OTP وVerification Proof، الدخول والخروج، الجلسات وAccess/Refresh Tokens، استعادة/تغيير كلمة المرور. المرجع يفصلها عن AccountType وملفات المستخدم. | features/identity | Client، Merchant، Driver؛ دون TransportOffice. | Login، OTP، Forgot Password، مكونات biometrics/التواصل المساند. | AuthUser، AuthSimulationStore، AppPreferences، LoginScreen، OtpVerifyScreen، ForgotPasswordScreen. | نقل ملكية المصادقة والجلسات إلى واجهة مستقلة؛ استبدال demo login/OTP بعقود API بعد اعتمادها؛ عدم حفظ كلمة المرور؛ Flutter Secure Storage للرموز. أثناء تسجيل جديد يظل OTP جزءًا من orchestration الذي تعرضه UserManagement API، مع بقاء ملكية OTP في Backend Identity. |
| **UserManagement** | أنواع الحسابات والتسجيل الوظيفي وRegistrationProcess وRegistrationBindingId وProvisioningRequestId وUserProfile والملفات الفرعية وإعادة محاولة provisioning ومتابعة حالة التسجيل. | features/user_management | Client، Merchant، Driver فقط. | Register، اختيار نوع الحساب، إدخال الاسم والموافقة، استمرار التسجيل بعد OTP، شاشات الحساب/استكمال الملف. | أجزاء التسجيل داخل AuthSimulationStore وAuthUser؛ RegisterScreen، IdentityVerificationScreen، MerchantVerificationScreen، CommercialVerificationScreen، شاشات الملف والحساب. | فصل شاشة/حالة التسجيل عن Identity؛ تنفيذ واجهة Flutter العامة مع UserManagement لبدء التسجيل وOTP والتحقق والاستكمال والاستعلام عن الحالة. الحساب لا يدخل الصفحة الرئيسية قبل Profile الأساسي والفرعي والجلسة؛ استكمال بيانات الدور يكون لاحقًا. تحديد mappings بين Client↔IndividualRequester وMerchant↔CommercialRequester وDriver↔Driver. |
| **بيانات السائق والمركبة (ضمن UserManagement)** | قرارات `DR-001`–`DR-003` تحسم أن رخصة السائق والمركبة والقاطرة والمقطورة تبقى في `UserManagement` لهذا النطاق؛ لا يُنشأ موديول `TransportResources` ضمن هذا التغيير. | features/driver_profile | Driver، وتفاعلات الاختيار/الاستعراض لدى Client/Merchant. لا Office UI. | توثيق رخصة/مركبة السائق، اختيار السائق، ملف السائق، إعدادات/حساب السائق. | DriverLicenseData، DriverVehicleData، DriverSimulationStore، SelectDriverScreen، DriverProfileScreen، حقول user JSON في SQLite. | مواءمة النماذج والواجهات مع `DR-001`–`DR-003`، وربطها بعقود `UserManagement`؛ أكواد `VehicleType` الثابتة هي `Tractor`, `TractorWithTrailer`, `HeavyTruck`, `DumpTruck`, `RefrigeratedTruck`, `Dyna`, `TankerTruck`, `HeavyEquipmentTransportTruck` مع تسميات عربية في الواجهة. لا تُنشأ حدود Backend جديدة هنا. |
| **TransportRequests** | بحسب وصف الطلب وقواعد الحمولة: بيانات الحمولة، طلب النقل، النشر العام/الخاص، الإلغاء وإعادة النشر والمتابعة. | features/transport_requests | Client وMerchant ينشئان ويديران؛ Driver يتصفح الطلبات المتاحة. | إنشاء/قائمة/تفاصيل الحمولة والطلب؛ طلبات السائق المتاحة والتفاصيل. | CargoCardItem، MerchantOrder، TransportOrderDraft، MerchantSimulationStore، DriverSimulationStore، CargoDao، OrderDao، شاشات merchant create/cargos/orders، وشاشات driver available/order details. | فصل Cargo عن TransportRequest ونشره في model/use cases وstate؛ المصدر الحالي ينشئ MerchantOrder عند النشر ويربطه بالحمولة. يجب تطبيق نقطة التحويل فقط بعد توضيح قرار دورة الحمولة. |
| **OffersAgreements** | بحسب وصف الطلب: عروض وتفاوض واتفاقيات. قواعد الحمولة تسجل قبول/رفض عروض، توجيه خاص، وقبولًا يتبعه تأكيد. التفاصيل غير المحسومة تبقى مفتوحة. | features/offers_agreements | Client/Merchant يستقبلان ويختاران؛ Driver يقدم العرض ويقبل/يعتذر عن الخاص. | مراجعة عروض التاجر، تقديم عرض السائق، قبول/رفض طلب خاص، شاشة تأكيد الاتفاق والدفع. | DriverOffer، DriverSimulationStore، MerchantSimulationStore، DriverBidModalSheet، DriverSubmitBidSheet، MerchantOffersReviewScreen، MerchantOrderDetailsDialog. | توحيد تمثيل العرض وحالة الاتفاق وعقد الانتقال بين الطرفين؛ حاليًا توجد مخازن منفصلة. لا إضافة تفاوض أو حالات أو أسباب رفض قبل اعتماد قواعدها. |
| **Trips** | بحسب وصف الطلب: الرحلة وتنفيذها وتتبعها والتسليم. لا توجد وثيقة تفصيلية للموديول في docs. | features/trips | Driver ينفذ، Client/Merchant يتابعان ويؤكدان الاستلام وفق العقود. | Driver trips/tracking/map، Merchant map/trip tracking. | DriverTrip ضمن DriverSimulationStore، tracking_models.dart، lifecycle methods في MerchantSimulationStore، TripDao. | اعتماد Trip state موحد ومصدر مجال واحد؛ شاشات الأدوار تعرضها بحسب الصلاحية. يحدد Backend transitions/events وموقع GPS قبل تصميم المزامنة. |
| **Finance** | بحسب وصف الطلب: المحافظ والعمليات المالية والمدفوعات والسحب، مع حدود مسؤولية تنتظر وثائق Backend. | features/finance | بحسب الصلاحيات والعقود: حاليًا تظهر مسارات للتاجر والسائق والعميل. | Wallet، add balance، withdraw، assignment/payment. | wallet_models.dart، MerchantSimulationStore، WalletDao؛ بعض الشاشات تحت merchant وتقبل role. | فصل المالية عن merchant؛ عدم اعتبار أرصدة SQLite مصدرًا ماليًا؛ DTO/repository وسياسات عرض الأخطاء والتسوية تنتظر Finance contracts. |
| **Communication** | بحسب وصف الطلب: الإشعارات ووسائل التواصل المعتمدة. | features/communication | جميع الأدوار حسب نوع الحدث/التوجيه. | Notifications، فتح قنوات اتصال من الدعم وبعض الوسائط. | AppNotification، NotificationsScreen، CommunicationLauncher، url_launcher. | فصل الشاشة من خدمة delivery والتوجيه؛ تحديد push/realtime، read status، deeplinks، وأمان بيانات الأجهزة في وثائق Backend. لا توجد خدمة إشعار/مزامنة ظاهرة حاليًا. |
| **Support** | بحسب وصف الطلب: الدعم والبلاغات ومتابعة المشكلات. | features/support | جميع الأدوار وفق السياسات. | Customer support والأسئلة الشائعة وروابط الهاتف/WhatsApp. | CustomerSupportScreen، CommunicationLauncher. | الموجود واجهة تواصل ثابتة أكثر من كونه نظام تذاكر؛ لا تضف بلاغات أو تذاكر backend قبل توثيق عقود Support. |
| **Administration** | مسؤوليات إدارة المنصة بحسب Backend، لكن الطلب يستبعد الواجهات الإدارية من تطبيق Flutter. | لا تنشأ features/administration ذات UI في Flutter الآن. | لا دور Admin في التطبيق الحالي. | لا شاشات أو routes إدارية. | لا تظهر ميزة Admin؛ لدى Identity المرجع معالجة إدارية لعمليات تسجيل فاشلة في Backend. | تبقى الإدارة في المنصة/لوحة الإدارة. يستهلك Flutter فقط نتائج/إعدادات مسموحًا بها عبر API إذا حُددت لاحقًا، دون واجهة أو صلاحيات إدارية محلية. |

## 3. حدود Identity وUserManagement في واجهة الموبايل

1. **Identity داخل Flutter:** الدخول، الخروج، استعادة/تغيير كلمة المرور، التعامل مع الجلسة وتجديدها، وحفظ الرموز الآمنة. لا يختار Identity نوع الحساب ولا يملك الملف الشخصي.
2. **UserManagement داخل Flutter:** تدفق بدء التسجيل واختيار نوع حساب الموبايل وإرسال الاسم/الهاتف والشروط ومتابعة حالة التسجيل واستكمال ملف الدور. وفق مرجع Backend، Flutter يتحدث مع UserManagement لتدفق التسجيل بما فيه طلب OTP والتحقق منه؛ UserManagement ينسق داخليًا مع Identity، وليس على Flutter إنشاء اتصال backend داخلي بين الموديولين.
3. **الرموز:** المرجع يحدد Access Token 15 دقيقة وRefresh Token 30 يومًا وسياسة تدوير/إلغاء. تخزينهما في Flutter Secure Storage، وعدم تخزينهما في SharedPreferences.
4. **كلمة المرور:** تحفظ مؤقتًا في ذاكرة Flutter أثناء إدخالها، ولا ترسل قبل نجاح OTP ولا تحفظ في SQLite أو SharedPreferences أو logs. كلمة المرور الحالية في DB تخص demo ولا يجوز نقلها إلى تصميم الإنتاج.
5. **الانتظار:** بعد OTP تنتظر الشاشة اكتمال الحساب الأمني وUserProfile والملف الفرعي ثم session. لا تقرر Flutter نجاح provisioning من نجاح OTP وحده.
6. **الاستعادة:** RegistrationBindingId وProvisioningRequestId واستعادة profile/session نتائج backend. لا تنفذ Flutter إعادة إنشاء غير idempotent أو تخزن كلمات مرور لاستئناف تسجيل.
7. **حدود الحساب:** ينص الطلب الحالي على 3 أدوار Flutter. TransportOffice يظل نوعًا لدى Backend ولا يضاف إلى enum أو shell أو route للموبايل. وجود office_data_json في قاعدة demo لا يغير هذا النطاق.

## 4. مبادئ الربط أثناء إعادة التنظيم

- لكل مجال Flutter واجهة repository داخل domain، وتنفيذ data مستقل للـremote/local/cache؛ لا تعتمد الشاشة على DAO أو SimulationStore.
- تُسجل routes وتجارب الدخول ضمن التطبيق/الأدوار، بينما تملك feature حالات الاستخدام والبيانات الخاصة بالمجال.
- يمكن أن يستدعي client وmerchant capability واحدة في transport_requests، مع اختلاف صفحات الدور وتخصيص العرض.
- لا تشارك ميزات Flutter النماذج الداخلية لبعضها عبر imports عشوائية؛ يكون التواصل عبر contracts/واجهات معلنة أو تجميع application use cases.
- Administration ليس Feature UI للموبايل في هذا النطاق.
- لا تصميم تفصيلي لمخزن محلي جديد ولا API endpoint جديد ضمن هذه الخريطة.

## 5. النواقص التي تمنع تثبيت جميع الصفوف

1. لا توجد وثائق Backend تفصيلية أو OpenAPI للعقود خارج مرجع Identity/UserManagement.
2. لا توجد وثائق مجال معتمدة لحدود `TransportRequests`/`OffersAgreements`/`Trips`/`Finance`/`Communication`/`Support`، ولا حالات أو DTOs أو أخطاء API. حُسمت ملكية بيانات السائق ومركبته لـ`UserManagement` وقيم `VehicleType` في `DR-002`.
3. وثيقة دورة الحمولة نفسها تبقي بعض التوقيتات/الحالات مفتوحة؛ يجب ألا تمثلها Flutter كقرارات محسومة.
4. يجب تأكيد فصل Client عن Merchant في العرض مع إعادة استخدام العمليات المشتركة، وتأكيد عدم وجود Office UI وAdmin UI وفق النطاق الحالي.

خريطة العمل هذه أساس لمراجعة واعتماد الهيكلية، وليست موافقة على API أو State Management أو نموذج SQLite.

