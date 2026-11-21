# 02 — البنية التقنية والملفات

## خريطة المجلدات الموجودة

```text
lib/
├── app.dart, main.dart, firebase_options.dart
├── core/
│   ├── constants/       نصوص مشتركة
│   ├── database/        SQLite، seeder، جداول وDAOs
│   ├── responsive/      breakpoints وwidgets استجابة
│   ├── router/          GoRouter وسجل المسارات
│   ├── storage/         تفضيلات وجلسة محلية
│   ├── theme/           ألوان، أبعاد، خطوط، Material Theme
│   ├── utils/           إطلاق الاتصال الخارجي
│   └── widgets/         مكونات عامة
└── features/
    ├── auth/            نماذج ومحاكاة دخول + شاشات
    ├── onboarding/      Splash وثلاث شاشات تعريفية
    ├── client/          Home وAccount
    ├── merchant/        نماذج/مخزن + شاشات وWidgets كثيرة
    ├── driver/          نماذج/مخزن + شاشات وWidgets
    └── common/          دعم وإشعارات ونقاط خدمة
test/                     43 ملف اختبار Dart
assets/images, assets/icons/ صور، معاينات وثيقتين SVG
docs/                      قرارات ووثائق عربية موجودة
android/, ios/, web/, ...   ملفات المنصات التي أنشأها Flutter
```

## ما تثبته الشيفرة وما لا تثبته أسماء المجلدات

- تقسيم الميزات والطبقات `presentation` و`domain/models` موجود فعليًا.
- لا توجد مجلدات/تطبيقات `data`, `repositories`, `usecases`, `bloc`, أو `cubit` ضمن الشيفرة المصدرية المرئية.
- الملفات المسماة `*_simulation_store.dart` تحتوي منطق حالة وقواعد عمل وبيانات نموذجية، وبعضها يتعامل مباشرة مع DAOs. لذلك وجود `domain/models` لا يعني فصلًا كاملًا عن البنية التحتية أو تحقق Clean Architecture.
- `app_router.dart` مركزي لكنه كبير ويحتوي أيضًا تحويلات بيانات وcallbacks وSnackBars ومسارات أدوار.
- `core/database` هي قاعدة SQLite محلية فعلية لتجربة offline، وليست اتصال Backend.

## ملفّات مهمة

| الملف | ما يفعله فعليًا |
| --- | --- |
| `lib/main.dart` | تهيئة التطبيق وقاعدة البيانات والمخازن والتفضيلات. |
| `lib/app.dart` | الجذر والثيم/RTL وMaterialApp.router. |
| `lib/core/router/app_router.dart` | تعريف المسارات وتوجيه الاستخدام عبر callbacks. |
| `lib/features/auth/domain/models/auth_simulation_store.dart` | مستخدمون تجريبيون، تسجيل محلي، OTP ومحاكاة التحقق. |
| `lib/features/merchant/domain/models/merchant_simulation_store.dart` | الحمولة والطلبات والعروض والمحفظة والرحلات في مخزن مشترك. |
| `lib/features/driver/domain/models/driver_simulation_store.dart` | فرص السائق والعروض والطلبات المباشرة والرحلات. |
| `lib/core/database/app_database.dart` | فتح SQLite، إنشاء المخطط، seeding وترقية النسخة. |
| `lib/core/storage/app_preferences.dart` | إكمال onboarding ومعرّف المستخدم النشط. |
| `pubspec.yaml` / `pubspec.lock` | القيود والنسخ المحلولة للاعتماديات. |

## حالة المستودع

يوجد `.gitignore` لكن لم يظهر `.git` عند فحص مسار المشروع، وأمر Git لم يتعرف عليه كمستودع. لا يمكن من ذلك معرفة الفرع أو حالة التغييرات. كما لم يظهر workflow CI في الملفات المفهرسة؛ وجود قرار GitHub Actions في `docs` لا يثبت وجود pipeline منفذ.
