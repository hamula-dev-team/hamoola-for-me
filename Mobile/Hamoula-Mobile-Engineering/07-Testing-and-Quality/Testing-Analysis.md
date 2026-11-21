# 08 — تحليل الاختبارات

## الموجود في المصدر

- 43 ملفاً باسم *_test.dart تحت test.
- 282 موضع استدعاء لـtest أو testWidgets وفق بحث نصي في ملفات الاختبار.
- الاعتمادات تشمل flutter_test وflutter_lints.
- لم يظهر مجلد integration_test أو أي package mocking/network tests.

## نطاقات مغطاة بحسب أسماء المجموعات والاختبارات

| النطاق | أمثلة من الملفات |
|---|---|
| Widgets مشتركة | widgets_test.dart، widget_test.dart |
| بداية التطبيق والتنقل والجلسة | splash_screen_test.dart، onboarding_1_screen_test.dart، prompt_app_lifecycle_startup_and_navigation_test.dart |
| تسجيل/OTP/دور/تحقق | auth_screens_test.dart، prompt01_auth_simulation_test.dart، prompt01_client_login_register_test.dart، prompt02_otp_and_flow_test.dart، prompt02_client_identity_verification_test.dart، prompt03_client_verification_flow_test.dart، prompt04_driver_verification_flow_test.dart، prompt05_merchant_verification_flow_test.dart، role_verification_flow_test.dart |
| العميل | prompt04_client_home_screen_test.dart، client_account_screen_test.dart |
| التاجر والحمولات والطلبات | merchant_home_test.dart، merchant_cargos_test.dart، merchant_create_cargo_test.dart، merchant_order_lifecycle_test.dart، merchant_offers_review_test.dart، merchant_order_details_dialog_test.dart، merchant_journey_simulation_test.dart، merchant_tracking_and_map_test.dart، merchant_verification_test.dart |
| السائق | driver_home_test.dart، driver_home_prototype_screen_test.dart، driver_account_screen_test.dart، driver_order_details_and_bid_test.dart، driver_features_acceptance_test.dart |
| المحافظ والدفع/الرحلات | add_balance_unified_acceptance_test.dart، driver_and_merchant_wallet_redesign_test.dart، merchant_financial_and_account_test.dart، wallet_withdraw_balance_acceptance_test.dart، prompt08_order_lifecycle_and_payment_flow_test.dart، prompt09_agreement_payment_trip_lifecycle_test.dart |
| التخزين المحلي | local_database_persistence_test.dart |
| الدعم والإشعارات | auth_and_support_extras_test.dart، notifications_test.dart |

توجد ملفات acceptance/prompt موسعة تختبر قواعد المحاكاة محلياً؛ أمثلة من العناوين تشمل دور المستخدم وOTP، حفظ المسودة، منع الدفع عند نقص الرصيد، مراحل الرحلة، والسحب/المحفظة.

## ما لا تغطيه هذه المجموعة بحسب الملفات

- لا اختبارات تكامل مع API أو عقد OpenAPI؛ لا API client موجود.
- لا تحقق من real auth/JWT أو أخطاء خادم أو انتهاء refresh token.
- لا اختبار upload حقيقي للهوية أو وثائق السائق/التاجر.
- لا إثبات لخريطة GPS/تتبع حي أو push notification.
- لا اختبارات end-to-end على جهاز/بيئة حقيقية ضمن integration_test.
- لا يوجد في مجلد الاختبارات ما يثبت أداء SQLite migration من schema قديم؛ اختبار الاستمرارية لا يكفي لإثبات استراتيجية ترحيل إصدار تطبيق.
- كثير من الاختبارات تتوقع بيانات demo واستدعاءات محاكاة، ولذلك لا تثبت جاهزية الإنتاج.

## نتيجة التشغيل

لم تُشغّل الاختبارات أو flutter analyze/build في هذا التدقيق. لذلك عدد الملفات والاستدعاءات وصف ثابت للمصدر، وليس نتيجة نجاح. README.md الخاص بالمشروع يدعي سابقاً نجاح analyzer والاختبارات، لكن flutter_01.log وflutter_02.log في المجلد هما سجلا flutter doctor/البيئة وليس تقرير test run؛ لم أجد تقرير تشغيل حديثاً يمكن ربطه بهذه الحالة.

## توصيات للفحص اللاحق

1. الاحتفاظ باختبارات الوحدة للقرارات الخالصة بعد فصلها عن singleton والـUI.
2. اختبار mapping بين API DTOs ونماذج التطبيق، ونجاح/فشل كل Repository.
3. تغطية role/permission guards ومسارات params/IDs، خاصة المسارات التي تعود لـdemo عند غياب المعرف.
4. اختبار حالات انقطاع الشبكة وتكرار الطلب idempotency وتجديد الجلسة.
5. اختبار قواعد الدفع/الإلغاء/التسوية ضد Backend sandbox، لا مقابل رصيد mock.
6. التحقق الآلي من migrations ورفع الملفات وأحجام الشاشة وRTL/LTR بعد اعتمادها.
