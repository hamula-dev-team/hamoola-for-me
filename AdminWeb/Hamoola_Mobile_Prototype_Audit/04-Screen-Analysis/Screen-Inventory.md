# 04 — جرد الشاشات والمسارات

الجرد أدناه يجمع ملفات الشاشة ومسارات `GoRouter` المعرفة في `lib/core/router/app_router.dart`. العدد: 43 شاشة مرتبطة بـ builder، إضافةً إلى ملف `JourneyStartScreen` غير المربوط؛ مسار `/auth/journey-start` نفسه يعيد التوجيه إلى تسجيل الدخول. المقصود بـ«جزئية» أن العرض أو الأثر يعتمد على بيانات تجريبية/محلية أو أن بعض الإجراء غير موصول، وليس حكمًا مبنيًا على تشغيل التطبيق.

## التهيئة والدخول والمشترك

| الشاشة | المسار | المستخدم | الغرض والعناصر/الإجراءات الرئيسية | حالة التنفيذ والملاحظة |
|---|---|---|---|---|
| SplashScreen | `/` | الجميع | شاشة بدء ثم توجيه وفق حالة onboarding | موجودة؛ التوجيه محلي |
| Onboarding1Screen | `/onboarding/1` | الجميع | أول صفحة تعريفية، متابعة/تخطي | واجهة تعريفية |
| Onboarding2Screen | `/onboarding/2` | الجميع | صفحة تعريفية، السابق/التالي/تخطي | واجهة تعريفية |
| Onboarding3Screen | `/onboarding/3` | الجميع | آخر صفحة تعريفية، بدء الاستخدام | واجهة تعريفية |
| LoginScreen | `/auth/login` | الجميع | حقول دخول، دور المستخدم، تذكر/استعادة كلمة المرور | تحقق محلي تجريبي |
| RegisterScreen | `/auth/register` | الجميع | حقول التسجيل واختيار الدور | إنشاء مستخدم محلي |
| ForgotPasswordScreen | `/auth/forgot-password` | الجميع | إدخال بيانات استعادة الحساب | لا يظهر إرسال Backend |
| TermsScreen | `/auth/terms` | الجميع | عرض الشروط | محتوى واجهة ثابت؛ لا موافقة خادمية |
| OtpVerifyScreen | `/auth/otp-verify` | الجميع | إدخال رمز والتحقق | محاكاة OTP محلية |
| IdentityVerificationScreen | `/auth/identity-verify` | الجميع | حقول ووثائق هوية وخيارات إكمال/تجاوز | لا تحقق أو رفع Backend |
| CustomerSupportScreen | `/support` | الجميع | خيارات دعم وروابط اتصال خارجية | تعتمد بعض الروابط على تطبيق خارجي |
| NotificationsScreen | `/notifications` | الجميع | قائمة إشعارات/حالات | بيانات محلية/ثابتة؛ لا push backend مثبت |
| ServicePointsScreen | `/services/points` | الجميع | نقاط خدمة على قائمة/خريطة | مواقع نموذجية؛ لا مزامنة حيّة |

## واجهات العميل

| الشاشة | المسار | المستخدم | الغرض والعناصر/الإجراءات الرئيسية | حالة التنفيذ والملاحظة |
|---|---|---|---|---|
| ClientHomeScreen | `/client/home` | العميل | لوحة العميل وروابط الطلب والحمولة والخدمات | واجهة موجودة؛ عدة وجهات تعيد استخدام صفحات التاجر |
| ClientAccountScreen | `/client/account` | العميل | بيانات الحساب وروابط الخدمات/التحقق | ملف محلي؛ لا حساب خادمي |

## واجهات التاجر (بما فيها التحقق التجاري)

| الشاشة | المسار | المستخدم | الغرض والعناصر/الإجراءات الرئيسية | حالة التنفيذ والملاحظة |
|---|---|---|---|---|
| CommercialVerificationScreen | `/merchant/commercial-verify` | التاجر | بيانات ومستندات التحقق التجاري | إدخال محلي؛ لا مراجعة خادمية |
| MerchantHomeScreen | `/merchant/home` | التاجر | لوحة ملخص واختصارات للطلبات والحمولات والمحفظة | بيانات نموذجية |
| MerchantOrdersScreen | `/merchant/orders` | التاجر/عميل عبر مشاركة المسار | قائمة طلبات وفلاتر/إجراءات فتح | قراءة من محاكاة محلية |
| MerchantCargosScreen | `/merchant/cargos` | التاجر/عميل عبر مشاركة المسار | قائمة الحمولات وإنشاء/فتح تفاصيل | مخزن محلي |
| MerchantCargoDetailsScreen | `/merchant/cargo-details` | التاجر/عميل عبر مشاركة المسار | تفاصيل حمولة وإجراءات المتابعة | بيانات محلية |
| MerchantCreateCargoScreen | `/merchant/create-cargo` | التاجر/عميل عبر مشاركة المسار | حقول إنشاء حمولة | حفظ محلي |
| MerchantCreateOrderScreen | `/merchant/create-order` | التاجر/عميل عبر مشاركة المسار | اختيار الحمولة والمسار والمركبة والميزانية والنطاق | إنشاء طلب محلي؛ مقتطفات مرئية متاحة |
| SelectDriverScreen | `/merchant/select-driver` | التاجر/عميل عبر مشاركة المسار | عرض/اختيار سائق | قائمة نموذجية |
| DriverProfileScreen | `/merchant/driver-profile` | التاجر/عميل عبر مشاركة المسار | ملف السائق ومعلوماته | بيانات نموذجية |
| MerchantMapScreen | `/merchant/map` | التاجر/عميل عبر مشاركة المسار | خريطة ومؤشرات المسار | بلا تتبع GPS حي |
| MerchantTripTrackingScreen | `/merchant/trip-tracking` | التاجر/عميل عبر مشاركة المسار | عرض تقدم الرحلة | حالة محاكاة |
| MerchantOffersReviewScreen | `/merchant/offers-review` | التاجر/عميل عبر مشاركة المسار | استعراض وقبول عروض السائقين | محلي |
| MerchantAssignmentPaymentScreen | `/merchant/assignment-payment` | التاجر/عميل عبر مشاركة المسار | مراجعة الدفع وتأكيد تعيين | لا بوابة دفع |
| MerchantAccountScreen | `/merchant/account` | التاجر | الحساب وروابط الخدمات | بيانات محلية |
| MerchantVerificationScreen | `/merchant/verification` | التاجر | عرض/متابعة حالة التحقق | حالة محلية |
| MerchantWalletScreen | `/merchant/wallet` | التاجر | الرصيد والحركات وخيارات المحفظة | أرصدة تجريبية |
| MerchantAddBalanceScreen | `/merchant/add-balance` | التاجر | إدخال/طلب إضافة رصيد | callback الإرسال في route فارغ |
| WalletWithdrawBalanceScreen | `/wallet/withdraw` | التاجر/واجهة محفظة مشتركة | إدخال مبلغ السحب | callback الإرسال في route فارغ |

## واجهات السائق والتحقق

| الشاشة | المسار | المستخدم | الغرض والعناصر/الإجراءات الرئيسية | حالة التنفيذ والملاحظة |
|---|---|---|---|---|
| DriverLicenseVerificationScreen | `/driver/verify-license` | السائق | إدخال/عرض وثيقة الرخصة | محاكاة محلية |
| DriverVehicleVerificationScreen | `/driver/verify-vehicle` | السائق | بيانات ووثائق المركبة | محاكاة محلية |
| DriverHomeScreen | `/driver/home` | السائق | لوحة وفرص وحالة السائق | بيانات محلية |
| DriverAccountScreen | `/driver/account` | السائق | ملف وحساب وخيارات السائق | تغييرات محلية |
| DriverOrdersScreen | `/driver/orders` | السائق | قائمة الطلبات المرتبطة | من حالة المحاكاة |
| DriverTripsScreen | `/driver/trips` | السائق | قائمة الرحلات | DAO محلي |
| DriverTripTrackingScreen | `/driver/trip-tracking` | السائق | مراحل الرحلة | لا تحديث حي |
| DriverCargoMapScreen | `/driver/cargo-map` | السائق | عرض خريطة مرتبطة بفرصة/رحلة | نقاط تجريبية |
| DriverAvailableOrdersScreen | `/driver/available-orders` | السائق | استعراض فرص السوق | قائمة محلية |
| DriverOrderDetailsScreen | `/driver/order-details` | السائق | تفاصيل طلب وتقديم عرض | تحديث محلي |

## ملف شاشة غير موصول

`lib/features/auth/presentation/screens/journey_start_screen.dart` يحتوي `JourneyStartScreen`، لكن `app_router.dart` لا يبنيه؛ المسار الثابت `AppRoutes.journeyStart` يوجه إلى `/auth/login`. يوصى بحسم ما إذا كان الملف قديمًا أو أن المسار يجب أن يعرضه.
