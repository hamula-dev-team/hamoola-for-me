# 01 — نظرة عامة على المشروع

## الوظيفة الحالية

تطبيق سوق نقل ثقيل باللغة العربية، يعرض رحلة المستخدم من التعريف والتسجيل والتحقق إلى نشر طلب نقل/عرض سعر واختيار مقدم خدمة ومتابعة الرحلة. توجد واجهات للعميل (`client`)، والتاجر (`merchant`)، والسائق (`driver`)، إضافة إلى صفحات مشتركة للدعم والإشعارات ونقاط الخدمة. وصف `pubspec.yaml` هو “Hamoola - Heavy Transportation Marketplace”، لكن اسم الحزمة ما زال `flutter_application` وملف README الأصلي هو قالب Flutter افتراضي.

## نقطة الدخول وطريقة التنظيم

- نقطة التشغيل: `lib/main.dart`؛ تهيئة Flutter، قفل الاتجاه على الوضع العمودي، تهيئة SQLite وزرع البيانات التجريبية، تحميل المخازن، تهيئة التفضيلات، ثم `runApp`.
- الجذر: `lib/app.dart`؛ `MaterialApp.router` مع `GoRouter`, الثيمات، العربية وRTL.
- التنقل: `lib/core/router/app_router.dart`؛ سجل مسارات مركزي وcallbacks تربط كل شاشة بإجراءات المخازن والشاشات الأخرى.
- الميزة: `lib/features/{auth,onboarding,client,merchant,driver,common}`. أغلب الشاشات في `presentation/screens`، والمكونات الجزئية في `presentation/widgets`.
- الشيفرة المشتركة: `lib/core/{database,responsive,router,storage,theme,utils,widgets}`.

## التقنيات والإصدارات

قيد Dart في `pubspec.yaml`: `^3.10.0`؛ إصدار التطبيق `1.0.0+1`. النسخ المحلولة في `pubspec.lock`:

| الحزمة | القيد في `pubspec.yaml` | النسخة المقفلة |
| --- | --- | --- |
| `flutter_bloc` | `^8.1.6` | `8.1.6` |
| `equatable` | `^2.0.7` | `2.1.0` |
| `go_router` | `^14.8.1` | `14.8.1` |
| `google_fonts` | `^6.2.1` | `6.3.3` |
| `flutter_svg` | `^2.0.17` | `2.3.0` |
| `intl` | `^0.20.2` | `0.20.2` |
| `url_launcher` | `^6.3.2` | `6.3.2` |
| `firebase_core` | `^4.15.0` | `4.15.0` |
| `flutter_map` | `^8.3.2` | `8.3.2` |
| `latlong2` | `^0.10.1` | `0.10.1` |
| `shared_preferences` | `^2.5.5` | `2.5.5` |
| `sqflite` | `^2.4.2+1` | `2.4.2+1` |
| `path` | `^1.9.1` | `1.9.1` |
| `path_provider` | `^2.1.6` | `2.1.6` |
| `sqflite_common_ffi` | `^2.4.0+3` | `2.4.0+3` |
| `flutter_lints` (dev) | `^6.0.0` | `6.0.0` |

كما يعتمد المشروع على `flutter_localizations`, `flutter_test` و`cupertino_icons`. هذه نسخ ملفات المشروع، ولم أتحقق من إصدار Flutter المثبت على الجهاز.

## المنصات والاعتماديات المهمة

توجد مجلدات runner لـ Android وiOS وLinux وmacOS وWeb وWindows. هذا يثبت وجود scaffolding لهذه المنصات، ولا يثبت أن كل منصة تُبنى أو تعمل. التطبيق يقفل اتجاه الجهاز على portrait (`lib/main.dart`) ويستخدم `dart:io` في إدارة قاعدة البيانات؛ مسار Web يحتاج تحققًا منفصلًا.

`go_router` للتوجيه، `google_fonts` للخطوط، `flutter_svg` لأيقونات SVG، `flutter_map` و`latlong2` للخرائط، `url_launcher` للاتصال وWhatsApp، و`shared_preferences` وSQLite للتخزين المحلي. لا يظهر عميل HTTP أو اعتماد REST.

## طريقة التشغيل

المشروع Flutter تقليدي؛ نقطة التشغيل `lib/main.dart`، ولا توجد تعليمات مشروع مخصصة في README الحالي beyond القالب العام. يمكن للفريق تشغيله من بيئة Flutter المعتادة، لكن هذا التدقيق لم ينفذ تشغيلًا أو بناءً، ولم يتحقق من التوافق الفعلي للمنصات أو الاعتماديات.

## وثائق المشروع مقابل الكود

وثائق `docs/08-تطبيق-الموبايل-Flutter/معمارية-التطبيق.md` وADR-001 تصف BLoC وClean Architecture، كما تصف وثائق نظرة المشروع أن التنفيذ ما زال في onboarding. الكود الحالي يحتوي شاشات أكثر بكثير ومخازن `ChangeNotifier`، ولا يحتوي تطبيق BLoC. تعامل مع الوثائق كقرارات/نية مؤرخة تحتاج مواءمة، لا كدليل على التنفيذ.

