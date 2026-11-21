# 05 — خريطة الشاشات والمسارات (Screens & GoRouter Map)

## 1. مسارات المصادقة والتسجيل المشتركة (Common & Auth Routes)

| المسار (Path) | الشاشة (Widget) | الوصف |
| :--- | :--- | :--- |
| `/splash` | `SplashScreen` | شاشة البداية وشعار حمولة وفحص حالة التشغيل الأولى |
| `/onboarding/1`..`3` | `OnboardingScreen` | شاشات التهيئة الترحيبية للتعريف بخدمات النقل والضمان |
| `/journey-start` | `JourneyStartScreen` | شاشة اختيار بدء الرحلة (تسجيل الدخول / إنشاء حساب / تخطي) |
| `/auth/login` | `LoginScreen` | تسجيل الدخول وتحديد الدور (عميل، تاجر، سائق) مع البصمة |
| `/auth/register` | `RegisterScreen` | إنشاء حساب جديد وتحديد الدور المطلوب |
| `/auth/otp` | `OtpVerifyScreen` | التحقق من رقم الهاتف عبر كود OTP التجريبي السريع |
| `/auth/identity-verification` | `IdentityVerificationScreen` | توثيق بطاقة الهوية الوطنية للمواطن أو السائق أو المفوض |
| `/support` | `CustomerSupportScreen` | مركز خدمة العملاء والدعم الفني والاتصال المباشر والواتساب |
| `/service-points` | `ServicePointsScreen` | شبكة نقاط الخدمة ومحطات الصرافة المعتمدة بالمحافظات |

---

## 2. مسارات العميل (Client Routes)

| المسار (Path) | الشاشة (Widget) | الوصف |
| :--- | :--- | :--- |
| `/client/home` | `ClientHomeScreen` | الشاشة الرئيسية للعميل، الشرائح الترويجية، الخدمات السريعة |
| `/client/account` | `ClientAccountScreen` | شاشة حسابي الشخصية، بيانات التوثيق، مؤشرات النشاط، والأمان |
| `/client/add-balance` | `MerchantAddBalanceScreen` | شحن رصيد محفظة العميل لسداد طلبات النقل وحجز الضمان |

---

## 3. مسارات التاجر (Merchant Routes)

| المسار (Path) | الشاشة (Widget) | الوصف |
| :--- | :--- | :--- |
| `/merchant/home` | `MerchantHomeScreen` | الشاشة الرئيسية للتاجر، مؤشرات النشاط، ملخص الطلبات، والأزرار |
| `/merchant/commercial-verification` | `CommercialVerificationScreen` | توثيق السجل التجاري والمنشأة والبطاقة الضريبية |
| `/merchant/orders` | `MerchantOrdersScreen` | إدارة طلبات النقل مع فلاتر البحث وحالات الطلب |
| `/merchant/create-order` | `MerchantCreateOrderScreen` | معالج إنشاء طلب نقل بضائع من 3 خطوات ونشر الطلب |
| `/merchant/orders/:id/offers` | `MerchantOffersReviewScreen` | مراجعة عروض أسعار السائقين وقبول الكابتن الأنسب |
| `/merchant/assignment-payment` | `MerchantAssignmentPaymentScreen` | سداد وحجز النولون في حساب الضمان للرحلة |
| `/merchant/trip-tracking/:id` | `MerchantTripTrackingScreen` | تتبع مسار الرحلة على الخريطة ومتابعة المراحل الـ 9 |
| `/merchant/wallet` | `MerchantWalletScreen` | محفظة التاجر، الرصيد المتاح، كشف الحساب والعمليات |
| `/merchant/add-balance` | `MerchantAddBalanceScreen` | شحن وتغذية رصيد محفظة التاجر |
| `/merchant/account` | `MerchantAccountScreen` | الملف التعريفي للمنشأة والتاجر وإعدادات الحساب |

---

## 4. مسارات السائق (Driver Routes)

| المسار (Path) | الشاشة (Widget) | الوصف |
| :--- | :--- | :--- |
| `/driver/home` | `DriverHomeScreen` | لوحة تحكم السائق، زر المتاحية، الرحلة الجارية، وسوق الحمولات |
| `/driver/available-orders` | `DriverAvailableOrdersScreen` | السوق الكامل للحمولات المتاحة مع فلاتر المسارات والمركبات |
| `/driver/orders` | `DriverOrdersScreen` | عروض الأسعار والطلبات المباشرة الخاصة الموجهة للكابتن |
| `/driver/trips` | `DriverTripsScreen` | سجل الرحلات (النشطة والسابقة المكتملة) |
| `/driver/trip-tracking` | `DriverTripTrackingScreen` | شاشة إدارة ومتابعة تنفيذ الرحلة وتحديث المراحل التسع |
| `/driver/cargo-map` | `DriverCargoMapScreen` | خريطة الحمولات التفاعلية لتحديد مواقع الشحنات |
| `/driver/wallet` | `DriverWalletScreen` | محفظة أرباح السائق، المستحقات المتاحة، وسجل العمليات |
| `/driver/withdraw-balance` | `WalletWithdrawBalanceScreen` | سحب الرصيد والأرباح نقداً عبر شبكات الصرافة |
| `/driver/account` | `DriverAccountScreen` | الملف التعريفي للكابتن، رخصة القيادة، وبيانات الشاحنة |

---

> ⚠️ **التأكيد على استبعاد مكتب النقل من مسارات الموبايل:**  
> لا يوجد أي مسار أو شاشة خاصة بمكتب النقل (`/transport-office/*`) في GoRouter بتطبيق الموبايل، حيث تم تنظيف الكود بالكامل وربط مسارات الموبايل حصرياً بالأدوار الثلاثة: العميل، التاجر، والسائق.
