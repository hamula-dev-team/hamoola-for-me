# 02 — البنية التقنية للمشروع

## خريطة المجلدات الفعلية

```text
hamoola-mobile/
├── lib/
│   ├── main.dart, app.dart, firebase_options.dart
│   ├── core/
│   │   ├── constants/        نصوص ثابتة
│   │   ├── database/         AppDatabase، schema، seeder، DAOs
│   │   ├── responsive/       breakpoints وwidgets متجاوبة
│   │   ├── router/           AppRouter واحد مركزي
│   │   ├── storage/          AppPreferences (SharedPreferences)
│   │   ├── theme/            ألوان، خطوط، أبعاد، ThemeData
│   │   ├── utils/            تشغيل الهاتف/واتساب
│   │   └── widgets/          عناصر واجهة عامة
│   └── features/
│       ├── auth/             domain/models + presentation/screens/widgets
│       ├── client/           presentation/screens
│       ├── common/           domain/models + presentation/screens
│       ├── driver/           domain/models + presentation/screens/widgets
│       ├── merchant/         domain/models + presentation/screens/widgets
│       └── onboarding/       presentation/screens
├── assets/images, assets/icons
├── test/
├── android, ios, web, windows, macos, linux/
├── docs/
└── pubspec.yaml / pubspec.lock
```

هناك تنظيم Feature-first حقيقي في ملفات العرض والنماذج، لكنه لا يساوي Clean Architecture مكتملة. لا توجد مجلدات data/repositories/use_cases أو عقود مستقلة لمصادر البيانات ضمن الميزات. بعض المخازن موجودة تحت domain/models مع أن مسؤوليتها تشغيل المحاكاة والتخزين وChangeNotifier، وهي مسؤوليات أوسع من نموذج مجال صافي.

## تهيئة التطبيق

في lib/main.dart تُهيأ قاعدة البيانات وتُزرع البيانات ثم تُحمّل مخازن Auth وMerchant وDriver. الأخطاء تلتقط وتُكتب بـdebugPrint ويستمر التطبيق في التشغيل. بعد ذلك تُستعاد تفضيلات المستخدم ويبدأ HamulaApp.

في lib/app.dart يوجد root StatefulWidget لمراقبة lifecycle، لكنه لا يغير الحالة عند الاستئناف. الإعدادات تشمل:

- MaterialApp.router مع AppRouter.
- ThemeData فاتح وداكن، لكن ThemeMode.light ثابت.
- locale ثابت على ar، مع supportedLocales تتضمن ar وen.
- Flutter localization delegates القياسية.

## توجيه الشاشات

جميع المسارات معرفة في AppRoutes داخل lib/core/router/app_router.dart ويُبنى معظم التطبيق من GoRouter واحد مركزي. الربط يتم بتعريف callbacks داخل كل builder؛ التنقل يستخدم context.go وcontext.push، ويمرر بعض الكائنات عبر state.extra والبعض الآخر عبر query parameters.

نقاط مثبتة:

- مسار البداية هو / ويعرض SplashScreen.
- مسار /auth/journey-start يعيد التوجيه إلى /auth/login؛ ملف JourneyStartScreen موجود لكنه غير مستخدم بواسطة هذا المسار.
- المسارات لا تستخدم معرّفات مورد ضمن path segments في الخريطة الفعلية؛ بعض الشاشات تستقبل extra أو query.
- لا يوجد حارس صلاحيات عام يتحقق من الجلسة والدور قبل عرض كل مسار.
- المسارات والمكونات الرئيسية للدورين Merchant وDriver يمكن الوصول إليها حتى بعد تسجيل دخول بدور مختلف؛ تظهر أيضاً إجراءات تبديل بين الدورين في الواجهات.
- مخطط المسارات في ../legacy-mvp/Legacy-Screen-and-Route-Map.md لا يطابق المسارات وأسماء الشاشات الحالية في AppRouter.

## مصادر البيانات والتخزين المحلي

### SQLite

AppDatabase singleton يفتح hamoola_app.db، ويهيئ مخططاً بإصدار 2. الجداول هي users وcargos وorders وtrips وwallet_transactions وrole_wallets. توجد DAO لكل users وcargos وorders وtrips وwallet، وتحوّل خرائط SQLite إلى النماذج يدوياً.

DatabaseSeeder يملأ البيانات التجريبية إذا كان الجدول فارغاً. قاعدة البيانات تخزن بيانات مستخدمين مع حقول التوثيق، وحمولات وطلبات وعروض، ورحلات ومحافظ. هذه قاعدة محلية للجهاز في النموذج الحالي، وليست قاعدة بيانات المركز أو طبقة Cache متصلة بخادم.

حدود البنية:

- onUpgrade يعيد استدعاء أوامر CREATE TABLE IF NOT EXISTS؛ لا تظهر خطة ALTER/ترحيل أعمدة عند تغير schema.
- أجزاء من المخازن تكتب إلى DAO ثم تتجاهل خطأ Future باستخدام catchError فارغ، ولا تنتظر اكتمال التخزين.
- لا يظهر عزل بيانات حقيقي حسب الحساب الحالي في جميع الاستعلامات/المخازن؛ توجد بيانات تجريبية مشتركة على مستوى الدور.
- لا توجد تهيئة Web خاصة لقاعدة SQLite رغم وجود scaffold للويب؛ دعم تشغيل الويب يحتاج تحققاً مستقلاً.

### SharedPreferences

AppPreferences يخزن فقط علم إكمال onboarding ومعرّف المستخدم النشط. يقرأ المستخدم من AuthSimulationStore عند الاستعادة. لا يظهر تخزين access/refresh token أو secret آمن.

## تدفق البيانات الفعلي

```mermaid
flowchart LR
  UI[الشاشات: setState وcallbacks] --> AS[AuthSimulationStore]
  UI --> MS[MerchantSimulationStore]
  UI --> DS[DriverSimulationStore]
  AS --> UDAO[UserDao]
  MS --> MDAO[CargoDao / OrderDao / WalletDao]
  DS --> TDAO[TripDao]
  UDAO --> DB[(SQLite على الجهاز)]
  MDAO --> DB
  TDAO --> DB
  PREF[AppPreferences] --> SP[(SharedPreferences)]
  API[ASP.NET Core REST] -. غير موجود .-> UI
```

الأسهم إلى SQLite موجودة للكيانات التي لها DAO. ليست كل حالة UI دائمة؛ على سبيل المثال، قوائم عروض السائق والطلبات الخاصة والمفضلة محفوظة في الذاكرة في DriverSimulationStore، بينما بعض الطلبات والعروض والمحافظ والرحلات لها persistence محلي.

## حالة التوثيق والـHTML prototype

وثائق المشروع الداخلية مفيدة لقرارات المنتج، لكن عدة ملفات مؤرخة 25 سبتمبر 2026 تصف بنية قديمة: BLoC، Clean Architecture، مسار /splash، شاشات دخول غير منفذة، وتضمين مكتب النقل. التنفيذ الحالي أوسع في الواجهة لكنه مختلف معمارياً ونطاقياً. ضمن HTML الموجود في المساحة، ظهر web/index.html الخاص بتمهيد Flutter وصفحة supervisor-questions-batch-1.html فقط؛ لا توجد نسخة كاملة من prototype المشار إليه يمكن إجراء مطابقة شاشة بشاشة.

