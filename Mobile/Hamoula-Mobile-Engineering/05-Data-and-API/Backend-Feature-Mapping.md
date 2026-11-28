# خريطة Backend Modules إلى Flutter Features

**الغرض:** بيان ربط Flutter بعقود Backend المتاحة والفجوات التي تُعرض للمستخدم كحالات فارغة/غير متاحة، محدث في 25 نوفمبر 2026.
**النطاق:** أدوار Flutter المسموحة هنا هي Client وMerchant وDriver فقط. TransportOffice نوع حساب في Backend لكنه مستبعد صراحة من واجهات Flutter الحالية، وAdministration خارج نطاق واجهات المستخدم الحالية.

## 1. أساس المطابقة وحدودها

- Identity وUserManagement موصوفان في المرجع المعتمد `Identity_UserManagement_Architecture_Reference.md` والقرارات التنفيذية في المستودع. الفصل بين الحساب الأمني والملف الوظيفي معتمد، وتدفقات التسجيل/الملف/التحقق لها عقود Backend فعلية.
- لم تُعتمد بعد عقود `TransportRequests` أو `OffersAgreements` أو `Trips` أو `Finance` أو `Communication`. لا تعرض Flutter نجاحًا محليًا لهذه العمليات؛ المسودات المحلية وحدها تبقى قابلة للحفظ حيث ينص القرار.
- تنظيم Flutter حسب Business Features لا يعني أن كل موديول Backend يتحول آليًا إلى شاشة أو package مطابق. واجهة الدور تعرض وتجمع الميزات، والميزة تملك حالة استخدامها وعقد بياناتها.

## 2. جدول الربط

| Backend Module | المسؤولية المرجعية المتاحة | Feature المقابلة المقترحة | أدوار Flutter | الشاشات الحالية | المكونات الحالية | الفجوة والتغيير المعماري المقترح |
|---|---|---|---|---|---|---|
| **Identity** | الحسابات الأمنية، الهاتف، كلمة المرور، OTP وVerification Proof، الدخول والخروج، الجلسات وAccess/Refresh Tokens، استعادة/تغيير كلمة المرور. المرجع يفصلها عن AccountType وملفات المستخدم. | features/identity | Client، Merchant، Driver؛ دون TransportOffice. | Login، OTP، Forgot Password، التحقق من الجهاز، إدارة الجلسة. | AuthRepository، SecureTokenStorage، LoginScreen، OtpVerifyScreen، ForgotPasswordScreen. | تسجيل الدخول والجلسات ورموزها مرتبطة بعقود API؛ لا توجد بيانات دخول أو OTP تجريبية في مسار التشغيل. OTP المحلي للتطوير/الاختبار فقط، والإنتاج ينتظر مزود SMS. لا تُحفظ كلمة المرور، وتخزن الرموز في Secure Storage. |
| **UserManagement** | أنواع الحسابات والتسجيل الوظيفي وRegistrationProcess وRegistrationBindingId وProvisioningRequestId وUserProfile والملفات الفرعية وإعادة محاولة provisioning ومتابعة حالة التسجيل. | features/user_management | Client، Merchant، Driver فقط. | Register، اختيار نوع الحساب، OTP، شاشات الملف واستكمال/حفظ التحقق. | RegistrationRepository، ProfileRepository، RegistrationScreen، IdentityVerificationScreen، شاشات الحساب والتحقق. | التسجيل وإنشاء الملف ومسودات التوثيق ورفع الوثائق وإعادة التقديم مرتبطة بعقود UserManagement؛ البيانات المعتمدة تحفظ في PostgreSQL، والمسودات محليًا مشفرة. التخزين الخاص للإنتاج يتطلب مزودًا مهيأ. mappings: Client↔IndividualRequester وMerchant↔CommercialRequester وDriver↔Driver. |
| **بيانات السائق والمركبة (ضمن UserManagement)** | قرارات `DR-001`–`DR-003` تحسم ملكية رخصة السائق ومجموعة النقل ووحداتها في `UserManagement`؛ لا يُنشأ موديول `TransportResources` ضمن هذا التغيير. | features/driver_profile | Driver، وتفاعلات الاختيار/الاستعراض لدى Client/Merchant. لا Office UI. | توثيق رخصة/مركبة السائق، ملف السائق. | ProfileRepository، DriverVehicleVerificationScreen، DriverAccountScreen. | حقول وملفات `DR-001`–`DR-003` مرتبطة بعقود UserManagement مع أكواد `VehicleType` الثابتة. تحفظ المراجعة مستقلة للقاطرة والمقطورة؛ لا تظهر بيانات أو وحدات نموذجية. |
| **TransportRequests** | لا توجد API معتمدة لإنشاء/نشر طلبات النقل أو معالجة الطلب المباشر حتى الآن. | features/transport_requests | Client/Merchant يحفظان مسودة؛ السائق يرى الحالة غير متاحة. | إنشاء وحفظ مسودة محلية؛ قوائم فارغة حتى الربط. | TransportOrderDraft، واجهات الطلبات؛ مخزن المسودات المحلية. | يجوز أن تكون الحمولة فارغة في المسودة المحلية ولا تُنشأ `DRAFT-CARGO`؛ النشر يتطلب حمولة فعلية ويعرض عدم التوفر حتى اعتماد API. تدخل المدينة والعنوان يدويًا ولا تحفظ إحداثيات مصطنعة. لا ينفذ السائق قبولًا أو اعتذارًا محليًا ولا تُعرض حالة نجاح. |
| **OffersAgreements** | لا توجد عقود API معتمدة للعروض أو الاتفاقات. | features/offers_agreements | جميع الأدوار حسب العقد لاحقًا. | قوائم فارغة وحالات غير متاحة. | لا مصدر عروض إنتاجي مرتبط. | لا تعرض Flutter عروض سائقين أو قبول/رفض/تأكيد اتفاق محليًا على أنها عمليات فعلية. |
| **Trips** | لا توجد API معتمدة للرحلات أو التتبع المباشر. | features/trips | Driver/Client/Merchant حسب العقد لاحقًا. | قوائم فارغة؛ لا خريطة GPS مباشرة. | لا مصدر رحلات إنتاجي مرتبط. | تزال المواقع والعلامات الوهمية؛ يعرض التطبيق حالة فارغة إلى أن يتوفر مصدر مواقع وواجهات رحلة فعلية. |
| **Finance** | لا توجد API مالية معتمدة للإيداع أو السحب أو الدفع أو الأرصدة. | features/finance | جميع الأدوار بعد اعتماد العقود. | سجل معاملات فارغ؛ العمليات معطلة مع رسالة موجزة. | لا مصدر مالي إنتاجي مرتبط. | لا تنشئ Flutter أرصدة أو سجلات مالية محلية ولا تعرض نجاحًا ماليًا حتى يتوفر Finance API. |
| **Communication** | لا توجد خدمة Backend معتمدة للإشعارات الفعلية في الموبايل. | features/communication | جميع الأدوار حسب العقد. | قائمة إشعارات فارغة. | NotificationsScreen، CommunicationLauncher. | لا تزرع إشعارات نموذجية؛ خدمة Push/Realtime وسياسة قراءة الإشعار تنتظر عقدًا معتمدًا. |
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

هذه الخريطة تسجل الحالة التنفيذية الحالية. تبقى عقود المجالات غير الموجودة خارج التطبيق حتى يعتمدها مالك المنتج والـBackend؛ لا تحول الشاشات المحلية مسودة أو إجراءً ماليًا أو رحلة إلى عملية منشورة.

