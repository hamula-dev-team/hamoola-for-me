# 04 — جرد الشاشات والمسارات

كل المسارات أدناه مأخوذة من AppRoutes وGoRouter في lib/core/router/app_router.dart. المسار الفعلي يختلف عن خريطة Markdown في archive/legacy-mvp/Legacy-Screen-and-Route-Map.md. حالة الشاشة تصف ما يقدمه النموذج الأولي، ولا تعني أن الخدمة أو البيانات حقيقية.

## البداية والمصادقة والتوثيق

| الشاشة ومسار الملف | المستخدم / المسار | الوظيفة والعناصر والإجراءات | الحالة والملاحظات |
|---|---|---|---|
| SplashScreen — features/onboarding/presentation/screens/splash_screen.dart | الجميع — / | شعار وهوية وتحميل وانتقال تلقائي إلى Onboarding/الدخول بحسب التفضيلات. | واجهة بداية؛ ليست بوابة جلسة أو خدمة خلفية. |
| Onboarding1Screen — features/onboarding/presentation/screens/onboarding_1_screen.dart | الجميع — /onboarding/1 | تعريف أولي بالخدمة، مؤشر تقدم، التالي وتخطي. | تفاعلية محلياً، نصوص وصور ثابتة. |
| Onboarding2Screen — features/onboarding/presentation/screens/onboarding_2_screen.dart | الجميع — /onboarding/2 | شريحة تعريف بالخدمة/الضمان، التالي وتخطي. | تفاعلية محلياً. |
| Onboarding3Screen — features/onboarding/presentation/screens/onboarding_3_screen.dart | الجميع — /onboarding/3 | الشريحة الأخيرة، بدء الاستخدام أو تخطي. | تكمل العلم المحلي لـOnboarding. |
| JourneyStartScreen — features/auth/presentation/screens/journey_start_screen.dart | الجميع — /auth/journey-start | شاشة اختيار تسجيل الدخول/إنشاء حساب/تخطي بحسب واجهة الملف. | لا تظهر فعلياً: GoRoute يعيد التوجيه مباشرة إلى /auth/login. |
| LoginScreen — features/auth/presentation/screens/login_screen.dart | الجميع — /auth/login | اختيار الدور، الهاتف ورمز الدولة، كلمة المرور، تذكر/دخول Offline، عرض حسابات تجريبية، رابط نسيت كلمة المرور، بصمة، نقاط الخدمة والدعم. | تحقق محلي من AuthSimulationStore. لا OTP دخول أو API؛ البيومتري واجهة محاكاة. |
| RegisterScreen — features/auth/presentation/screens/register_screen.dart | الجميع — /auth/register | اختيار الدور، الاسم والهاتف وكلمة المرور وتأكيدها والموافقة على الشروط. | ينشئ مستخدماً محلياً بحالة غير موثقة ثم يفتح OTP. |
| OtpVerifyScreen — features/auth/presentation/screens/otp_verify_screen.dart | الجميع — /auth/otp-verify | 6 خانات، مؤقت إعادة الإرسال، تعديل رقم الهاتف والتحقق. | OTP ثابت تجريبي، ولا إرسال SMS. |
| ForgotPasswordScreen — features/auth/presentation/screens/forgot_password_screen.dart | الجميع — /auth/forgot-password | تدفق واجهي من 3 مراحل: الهاتف، OTP، كلمة مرور جديدة وتأكيدها. | لا يظهر استدعاء AuthSimulationStore لتغيير كلمة المرور؛ لا SMS أو تحقق خدمة. |
| TermsScreen — features/auth/presentation/screens/terms_screen.dart | الجميع — /auth/terms | نصوص الشروط وزر قبول/عودة. | محتوى ثابت؛ القبول يعيد إلى الصفحة السابقة/الدخول، ولا يوجد تسجيل موافقة خادمي. |
| IdentityVerificationScreen — features/auth/presentation/screens/identity_verification_screen.dart | عميل/تاجر/سائق — /auth/identity-verify | نوع الهوية والجنسية وحقول الهوية والتواريخ، بطاقات صور، مسح/تخطي/إرسال. | حفظ/حالة محلية وصور تجريبية؛ لا اختيار ملف حقيقي ولا رفع أو مراجعة. |
| CommercialVerificationScreen — features/merchant/presentation/screens/commercial_verification_screen.dart | تاجر — /merchant/commercial-verify | بيانات المنشأة والسجل والتواريخ والعنوان، بطاقات المستندات والإرسال/التخطي. | UI وحالة تجريبية؛ لا تحقق تجاري أو رفع ملف. |
| MerchantVerificationScreen — features/merchant/presentation/screens/merchant_verification_screen.dart | تاجر — /merchant/verification | تدفق تحقق منشأة إضافي بحقول ومستندات وحالة إكمال. | مسار مستقل مكرر وظيفياً عن CommercialVerificationScreen؛ قرار أيهما المصدر المعتمد مفتوح. |
| DriverLicenseVerificationScreen — features/driver/presentation/screens/driver_license_verification_screen.dart | سائق — /driver/verify-license | تفاصيل الرخصة، الفئة والجهة والتواريخ وبطاقات صور أمامية/خلفية، متابعة/تخطي. | البيانات والمرفقات محلية ومحاكاة. |
| DriverVehicleVerificationScreen — features/driver/presentation/screens/driver_vehicle_verification_screen.dart | سائق — /driver/verify-vehicle | نوع المركبة وسعتها ولوحتها وصورها ومراجعة وإرسال. | واجهة تجريبية؛ لا كاميرا أو رفع أو اعتماد مركبة. |

## الشاشات المشتركة

| الشاشة ومسار الملف | المستخدم / المسار | الوظيفة والعناصر والإجراءات | الحالة والملاحظات |
|---|---|---|---|
| CustomerSupportScreen — features/common/presentation/screens/customer_support_screen.dart | جميع الأدوار — /support | قنوات هاتف وواتساب وأسئلة شائعة قابلة للفتح. | الاتصال/واتساب يستخدمان url_launcher؛ المحتوى ثابت. |
| NotificationsScreen — features/common/presentation/screens/notifications_screen.dart | جميع الأدوار — /notifications | قوائم إشعار، فلاتر عروض/تتبع/مالية، تعليم كمقروء، حذف بالسحب وفتح الإشعار. | مجموعة محلية؛ لا push أو مخزن دائم/خادم. |
| ServicePointsScreen — features/common/presentation/screens/service_points_screen.dart | جميع الأدوار — /services/points | البحث/التصفية وعرض نقاط خدمة/صرافة وتفاصيلها. | بيانات محلية؛ زر الاتصال في بعض التفاصيل يعرض Snackbar بدلاً من مكالمة فعلية. |

## العميل

| الشاشة ومسار الملف | المستخدم / المسار | الوظيفة والعناصر والإجراءات | الحالة والملاحظات |
|---|---|---|---|
| ClientHomeScreen — features/client/presentation/screens/client_home_screen.dart | عميل — /client/home | تحية وشرائح تسويقية وبحث وبطاقات توثيق وخدمات/نشاط، ومداخل الطلبات والحساب والإشعارات والدعم والخريطة والمحفظة. | واجهة مفصلة وبيانات تجريبية. بعض callbacks الثانوية لا يمررها builder في AppRouter. |
| ClientAccountScreen — features/client/presentation/screens/client_account_screen.dart | عميل — /client/account | الملف الشخصي وحالة التوثيق ومؤشرات النشاط والأمان/الدعم/الشروط وتسجيل الخروج. | واجهة تجريبية؛ تحديث الهوية محلي، والمؤشرات المعروضة ليست بيانات API. |

لا توجد ملفات شاشة مستقلة للعميل لإنشاء الطلب أو استعراض الطلبات أو تفاصيل الطلب أو المحفظة. هذه الوظائف تنتقل إلى شاشات Merchant أو Wallet مشتركة.

## التاجر والعمليات المشتركة المستخدمة من العميل

| الشاشة ومسار الملف | المستخدم / المسار | الوظيفة والعناصر والإجراءات | الحالة والملاحظات |
|---|---|---|---|
| MerchantHomeScreen — features/merchant/presentation/screens/merchant_home_screen.dart | تاجر — /merchant/home | لوحة مؤشرات وبطاقات الطلبات والتنبيهات وخدمات سريعة وروابط المحفظة والخريطة والحساب. | مخزن تجريبي؛ بعض القيم والحسابات مصدرها قائمة ثابتة. |
| MerchantOrdersScreen — features/merchant/presentation/screens/merchant_orders_screen.dart | تاجر، وتفتح للعميل — /merchant/orders | قائمة الطلبات، تبويبات/فلاتر للحالات، فتح التفاصيل/العروض وإنشاء طلب. | بيانات MerchantSimulationStore؛ ليس هناك فصل شاشة أو استعلام واضح خاص بالعميل. |
| MerchantCargosScreen — features/merchant/presentation/screens/merchant_cargos_screen.dart | تاجر — /merchant/cargos | قائمة الحمولات المخزنة والبحث/التصفية واختيار/عرض تفاصيل أو إضافة حمولة. | محلية؛ DAO موجود لبعض بيانات الحمولة. |
| MerchantCargoDetailsScreen — features/merchant/presentation/screens/merchant_cargo_details_screen.dart | تاجر، وتفتح من العميل — /merchant/cargo-details | صورة ووصف الحمولة وتفاصيلها وحذف/تعديل/استخدام الحمولة لطلب وربطها بطلب. | في وصول العميل بالـquery id، يتجاهل builder المعرّف ويختار أول CargoCardItem؛ هذا عدم تطابق مسار وبيانات. |
| MerchantCreateCargoScreen — features/merchant/presentation/screens/merchant_create_cargo_screen.dart | تاجر — /merchant/create-cargo | نموذج اسم/فئة/وزن/كمية ومناولة وصورة/تفاصيل ثم حفظ. | تفاعل محلي؛ الصورة من أصول/اختيار محاكاة، ويمكن حفظ بيانات عبر DAO محلي. |
| MerchantCreateOrderScreen — features/merchant/presentation/screens/merchant_create_order_screen.dart | تاجر، وتفتح من العميل — /merchant/create-order | إنشاء متعدد الخطوات: حمولة، مسار/وقت، شاحنة ومتطلبات، سعر/ميزانية ونطاق نشر، حفظ مسودة أو نشر. | عملية محلية مع فحوصات رصيد/حالات. تستعمل Store التاجر حتى عند الدخول من مسار العميل. |
| SelectDriverScreen — features/merchant/presentation/screens/select_driver_screen.dart | تاجر — /merchant/select-driver | استعراض/بحث/تصفية سائقين واختيار سائق، مع عرض ملفه. | قائمة تجريبية؛ مسار إنشاء الطلب يفتح DriverProfileScreen مباشرة في بعض الحالات بدلاً منها. |
| DriverProfileScreen — features/merchant/presentation/screens/driver_profile_screen.dart | تاجر — /merchant/driver-profile | ملف السائق وتقييم/مركبة ومعلومات اتصال وأزرار طلب مباشر/استخدامه في الطلب. | بيانات سائقي mock؛ بعض التواصل فعلي عبر الهاتف/واتساب، والتعاقد محلي. |
| MerchantMapScreen — features/merchant/presentation/screens/merchant_map_screen.dart | تاجر، وتفتح للعميل — /merchant/map | خريطة شاحنات ومحددات، بحث/فلاتر، تغيير طبقة خريطة، تكبير/ملء الشاشة واختيار موقع/سائق. | tiles عبر الإنترنت؛ العلامات والإحداثيات/تحديد موقع المستخدم محاكاة، ولا GPS حي. |
| MerchantTripTrackingScreen — features/merchant/presentation/screens/merchant_trip_tracking_screen.dart | تاجر — /merchant/trip-tracking | خريطة، شريط مراحل الرحلة، بيانات السائق، أدوات تشغيل/إيقاف/سرعة محاكاة ومراحل. | لا تحديث GPS أو realtime؛ أرقام الرحلات وبياناتها محلية. |
| MerchantOffersReviewScreen — features/merchant/presentation/screens/merchant_offers_review_screen.dart | تاجر — /merchant/offers-review | قائمة عروض وفلاتر، مراجعة بطاقة السائق والسعر، فتح الملف وقبول عرض. | عروض تجريبية؛ المسار الافتراضي REQ-1024 إذا لم يُمرر orderId. |
| MerchantAssignmentPaymentScreen — features/merchant/presentation/screens/merchant_assignment_payment_screen.dart | تاجر — /merchant/assignment-payment | مراجعة العرض والأجرة وطريقة الدفع ورصيد المحفظة وتأكيد العملية. | يطبق تحويلاً مالياً محلياً في Store؛ ليس بوابة دفع أو escrow مركزي. |
| MerchantWalletScreen — features/merchant/presentation/screens/merchant_wallet_screen.dart | تاجر/عميل/سائق — /merchant/wallet | رصيد وسجل حركة وتفاصيل عملية وإضافة رصيد/سحب حسب الدور. | واجهة موحدة ببيانات Store محلي؛ جداول محلية فقط. |
| MerchantAddBalanceScreen — features/merchant/presentation/screens/merchant_add_balance_screen.dart | الأدوار المالية — /merchant/add-balance | إدخال مبلغ واختيار وسيلة/بيانات إيداع ثم تأكيد/نجاح. | ينشئ طلب إيداع تجريبياً؛ يوجد اعتماد فوري للعرض. callback route onSubmitDeposit فارغ لكنه ليس المسار الوحيد للتأثير المحلي. |
| WalletWithdrawBalanceScreen — features/merchant/presentation/screens/wallet_withdraw_balance_screen.dart | أدوار المحفظة — /wallet/withdraw | المبلغ وطريقة السحب ومراجعة نجاح العملية. | Store محلي؛ callback onSubmitWithdrawal في AppRouter فارغ ولا يوجد بنك أو تحويل. |
| MerchantAccountScreen — features/merchant/presentation/screens/merchant_account_screen.dart | تاجر — /merchant/account | بيانات المنشأة، شارات التحقق، الإعدادات والدعم والشروط، التنقل والخروج. | قيم/إعدادات محلية؛ عنصر الإعدادات يعرض تنبيهاً تجريبياً. |

## السائق

| الشاشة ومسار الملف | المستخدم / المسار | الوظيفة والعناصر والإجراءات | الحالة والملاحظات |
|---|---|---|---|
| DriverHomeScreen — features/driver/presentation/screens/driver_home_screen.dart | سائق — /driver/home | لوحة التحكم، زر التوفر، الرحلة النشطة، مؤشرات وسوق/خدمات سريعة، حساب ومحفظة ودعم. | Store محلي؛ توفر السائق لا يرسل heartbeat للخادم. |
| DriverAvailableOrdersScreen — features/driver/presentation/screens/driver_available_orders_screen.dart | سائق — /driver/available-orders | سوق الحمولات وفلاتر المسار/نوع المركبة/حالة الفرصة. | قوائم تجريبية؛ لا API. |
| DriverOrderDetailsScreen — features/driver/presentation/screens/driver_order_details_screen.dart | سائق — /driver/order-details | تفاصيل الحمولة والمسار والخريطة والسعر، مفضلة وتقديم عرض عبر sheet. | عرض/تقديم محلي؛ الخريطة تستعمل نقاطاً وعناوين ثابتة. |
| DriverOrdersScreen — features/driver/presentation/screens/driver_orders_screen.dart | سائق — /driver/orders | تبويبات عروضي والطلبات المباشرة وحالاتها، وتفاعلات القبول/الرفض أو التفاصيل. | عروض وطلبات خاصة في الذاكرة وليست محفوظة ككيانات API. |
| DriverTripsScreen — features/driver/presentation/screens/driver_trips_screen.dart | سائق — /driver/trips | قائمة الرحلات القادمة/النشطة/المكتملة مع فتح شاشة الرحلة. | بيانات أولية؛ بعض الرحلات فقط persisted في SQLite. |
| DriverTripTrackingScreen — features/driver/presentation/screens/driver_trip_tracking_screen.dart | سائق — /driver/trip-tracking | تفاصيل رحلة وخط تقدم ومراحل تنفيذ وتسليم/إغلاق. | يتقدم Store محلياً، ويكتب جزءاً من المراحل إلى SQLite؛ لا POD أو موقع حي. |
| DriverCargoMapScreen — features/driver/presentation/screens/driver_cargo_map_screen.dart | سائق — /driver/cargo-map | خريطة فرص، محددات، أدوات تكبير/تحديد وفتح فرص. | إحداثيات مدن ثابتة وtiles خارجية؛ لا تحديد موقع GPS. |
| DriverAccountScreen — features/driver/presentation/screens/driver_account_screen.dart | سائق — /driver/account | ملف سائق ومركبة ورخصة وحالة الاعتماد وروابط الحساب والرحلات والمحفظة والدعم. | عرض تجريبي؛ بيانات ملف وصور ليست قادمة من خدمة. |

## مكونات الحوار/الواجهات المساعدة

الملفات داخل features/*/presentation/widgets وmerchant/presentation/widgets تضيف bid sheets، بطاقات طلب/حمولة، قوائم سفلية، حوارات مراجعة، خريطة، واختيار مستند. وهي widgets داخل الشاشات وليست Routes مستقلة. العناصر العامة موثقة في 05-Design-System.

