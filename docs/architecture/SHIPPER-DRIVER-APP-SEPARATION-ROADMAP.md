# خارطة طريق فصل تطبيق الشاحن عن تطبيق السائق (`SHIPPER-DRIVER-APP-SEPARATION-ROADMAP.md`)

| الحقل | القيمة |
|---|---|
| **الإصدار** | `2.1.0` *(محدّث بتوضيح تطبيقين فقط وأنواع السائقين: مستقل وتابع لشركة — المهمة 51863)* |
| **الحالة** | `Draft — Proposed Roadmap (Awaiting Owner Approval)` |
| **تاريخ الإعداد** | `2026-12-06` |
| **المرجع المعماري التفصيلي** | [MOBILE-APP-SEPARATION-ARCHITECTURE.md](./MOBILE-APP-SEPARATION-ARCHITECTURE.md) |
| **النطاق** | فصل تطبيق Flutter الموحد (`Mobile/hamoola-mobile`) إلى تطبيقين مستقلين (`Shipper App` و`Driver App`) فوق حزم Flutter مشتركة |
| **ضابط المرحلة** | وثيقة تخطيط ومعمارية فقط — **يُمنع البدء الفعلي في إنشاء التطبيقات أو نقل الكود قبل اعتماد مالك المنتج** |

---

## 0. الهدف النهائي المعتمد للتوافق مع بنية الميزات (`Architecture v2`)

- **تطبيق `Shipper App`:** مستقل البناء والتوقيع والنشر والتحديث، ومساراته وتنقله وشاشاته وبياناته المحلية واختباراته وإصداراته مستقلة تحت `MOBILE/SHIPPER-APP/` في توثيق كل ميزة. *(مصطلحا `client/` و`merchant/` يخصان `As-Is` فقط ويوحدان في `Shipper App` في `To-Be`.)*
- **تطبيق `Driver App`:** مستقل البناء والتوقيع والنشر والتحديث، ومساراته وتنقله وشاشاته وبياناته المحلية واختباراته وإصداراته مستقلة تحت `MOBILE/DRIVER-APP/` في توثيق كل ميزة، ويخدم **نوعي السائقين معاً (`Independent Driver` السائق المستقل و`Company Driver` السائق التابع لشركة)** بهوية موحدة `Driver` دون تطبيق ثالث أو واجهة دخول منفصلة.
- **`TransportPartner`:** يبقى حصراً في `PartnerWeb` ولا يُنشأ له تطبيق Flutter ثالث.
- **مكتبات Flutter المشتركة (`MOBILE/SHARED/`):** تُستخرج عند وجود مكونات وخدمات مشتركة لمنع تكرار الكود.
- **`Backend` و`Identity` و`PostgreSQL` مشتركة (`SHARED/BACKEND/`):** لا يُنشأ Backend أو قاعدة بيانات منفصلة لكل تطبيق.
- **الربط العابر للمنصات:** يُوثق في `SHARED/CROSS-PLATFORM/` لكل ميزة دون وضع تفاصيل شاشات تطبيق معين فيه.

---

## 1. توثيق الوضع الحالي للتطبيق الموحد (`As-Is`)

استناداً إلى الفحص الفعلي لمشروع [Mobile/hamoola-mobile](../../Mobile/hamoola-mobile):
- **الهوية وبناء المشروع:**
  - `pubspec.yaml`: حزمة وحيدة باسم `flutter_application` (`version: 1.0.0+1`, `sdk: ^3.9.2`)، بنقطة دخول وحيدة `lib/main.dart` -> `HamulaApp` (`lib/app.dart`).
  - **Android:** `applicationId = "com.example.flutter_application"` و`namespace = "com.example.flutter_application"` في `android/app/build.gradle.kts`، مع `google-services.json` مرتبط بمشروع Firebase تجريبي (`flutterprojectprototype`)، و`usesCleartextTraffic="true"`، دون أي `productFlavors`.
  - **iOS:** `PRODUCT_BUNDLE_IDENTIFIER = com.example.flutterApplication` وScheme وحيد `Runner` دون Flavors.
- **إدارة الحالة والبيانات والتوجيه:**
  - `flutter_bloc` و`equatable` مدرجان في `pubspec.yaml` لكن **دون أي استخدام فعلي (0 imports)**؛ الحالة تدار حالياً عبر `StatefulWidget` (`setState`) ومخازن `ChangeNotifier`/`ValueNotifier` و`SimulationStores`.
  - **التوجيه (`lib/core/router/app_router.dart`):** موجه `GoRouter` واحد ضخم يدمج `onboarding` و`auth` و`client` و`merchant` و`driver` و`common` و`wallet`.
  - **الشبكة والهوية:** `ApiClient` يرسل `X-Hamoola-Client-Channel: Mobile` تلقائياً؛ لكن `RegistrationRepository.startRegistration` ما زال يرسل `accountType` القديم (`Customer`, `IndividualMerchant`, `Driver`) ولا يرسل `PrimaryIntent` (`Shipper`/`Driver`) حتى الآن (`0` ظهور لـ `PrimaryIntent` في `lib/`).
  - **التخزين المحلي:** `SQLite` (`AppDatabase` `hamoola_app.db` v4 مع 5 DAOs: `cargo`, `order`, `trip`, `user`, `wallet`)، و`FlutterSecureStorage` (`SecureTokenStorage`)، و`SharedPreferences` (`AppPreferences`)، ومسودات مشفرة (`ProfileDraftStore` بـ `AES-256-GCM`، و`DriverLocalDraftCache` بـ `HKDF-SHA256 + AES-256-GCM`).
- **نقاط التشابك الحرجة بين الشاحن والسائق (عوائق الفصل المباشر):**
  1. `DriverMainShell` (`lib/features/driver/presentation/widgets/driver_main_shell.dart`) يستخدم `MerchantBottomNavBar` من موديول `merchant`!
  2. `ClientHomeScreen` يعيد استخدام `MerchantBottomNavBar` و`MerchantStatCard` و`MerchantOrder` و`MerchantSimulationStore` ويوجه مباشرة إلى مسارات `merchant*` (`merchantCreateOrder`, `merchantOrders`, `merchantMap`, `merchantWallet?role=client`).
  3. شاشات المحفظة (`merchantWallet`, `merchantAddBalance`, `withdrawBalance`) مشتركة عبر معامل `?role=driver|merchant|client` داخل مجلد `merchant/`.

---

## 2. جرد الميزات والشاشات والمسارات الحالية

| النطاق | الشاشات والودجات المرصودة فعلياً | التبعية في الوضع المستهدف |
|---|---|---|
| **`onboarding/`** | `splash_screen`, `onboarding_1..5_screen` (`6` شاشات) | مشتركة هيكلياً مع تخصيص المحتوى/الرسائل لكل تطبيق |
| **`auth/`** | `journey_start`, `login`, `register`, `otp_verify`, `device_verification_otp`, `forgot_password`, `identity_verification`, `terms` (`8` شاشات + `4` ودجات + `3` Repositories) | حزمة `hamoola_auth` المشتركة (مع توجيه الدور/الـ `PrimaryIntent` الخاص بكل تطبيق بعد الدخول/التحقق) |
| **`common/`** | `customer_support`, `notifications`, `service_points` (`3` شاشات) | حزمة مشتركة أو مكونات مشتركة قابلة للتضمين في التطبيقين |
| **`client/`** | `client_home_screen`, `client_account_screen` (`2` شاشة) | **تُدمج/تُصنف ضمن `Shipper App`** (توحيد تجربة الشاحن الفردي والتجاري وفق `AD-051`) |
| **`merchant/`** | `19` شاشة (`merchant_home`, `orders`, `cargos`, `create_cargo`, `create_order`, `map`, `trip_tracking`, `offers_review`, `assignment_payment`, `wallet`, `add_balance`, `withdraw_balance`, `verification`...) + `13` ودجت | **تنتقل إلى `Shipper App`** (ما عدا المحفظة المشتركة التي تُستخرج كحزمة/ميزة مستقلة) |
| **`driver/`** | `11` شاشة (`driver_home`, `account`, `orders`, `trips`, `trip_tracking`, `cargo_map`, `available_orders`, `order_details`, `license_verification`, `vehicles_hub`, `vehicle_verification`) + `7` ودجات + `2` Repositories | **تنتقل حصراً إلى `Driver App`** |
| **`core/`** | `network`, `storage`, `database`, `theme`, `widgets`, `localization`, `utils`, `responsive`, `router` | تتوزع على حزم `Shared Flutter Packages`، بينما يبقى `router` مستقلاً لكل تطبيق |

---

## 3. ما يُشارك وما يُفصل

- **يُشارك في حزم Flutter المشتركة (`Shared Packages`):**
  1. `hamoola_core`: `ApiClient`، `ApiConstants`، `ApiResponse`، `ApiExceptions`، `SessionEvictionNotifier`، `ErrorLocalizer`، `PasswordPolicy`، `FormValidationController`، `SafeMediaPicker`، `CommunicationLauncher`.
  2. `hamoola_design_system`: `AppColors`، `AppTypography`، `AppDimensions`، `AppTheme`، `Breakpoints`، `ResponsiveLayout`، `HamulaButton`، `HamulaCard`، `HamulaTextField`، `HamulaAppBar`، `StatusBadge`، `CenteredErrorOverlay`، وملفات `l10n`.
  3. `hamoola_storage`: `SecureTokenStorage`، `AppPreferences`، وأدوات التشفير (`AES-256-GCM` / `HKDF-SHA256`)، مع عزل اسم قاعدة البيانات المحلية لكل تطبيق (`hamoola_shipper.db` مقابل `hamoola_driver.db`).
  4. `hamoola_auth`: نماذج وخدمات `RegistrationRepository` و`AuthRepository` و`ProfileRepository` وشاشات التسجيل والدخول و`OTP` واستعادة كلمة المرور والتحقق الأساسي للهوية (مع تمرير `PrimaryIntent` الخاص بالتطبيق دون إظهار شاشات الدور الآخر).
  5. `hamoola_wallet_ui` (اختيارياً مستقبلاً): واجهات المحفظة المشتركة المستخرجة من `merchant/` دون ربطها بهيكل التاجر.
- **يُفصل كلياً بين التطبيقين:**
  - `GoRouter` ونقاط الدخول (`main.dart`, `app.dart`).
  - `BottomNavBar` و`Shell` (استخراج شريط تنقل مستقل لـ `Driver App` وفك ارتباطه بـ `MerchantBottomNavBar`).
  - جميع شاشات ومستودعات وـ DAOs الشاحن (`client/` + `merchant/`) عن شاشات ومستودعات وـ DAOs السائق (`driver/`).
  - إعدادات التطبيق (`Application ID`، `Bundle ID`، التوقيع، Firebase App، الأذونات، Deep Links، Push Topics).

---

## 4. مقارنة البدائل المعمارية والتوصية

| المعيار | البديل أ (الموصى به): تطبيقان مستقلان في Monorepo + حزم Dart مشتركة (`packages/*` + `apps/{shipper,driver}`) | البديل ب: قاعدة كود واحدة مع `Android productFlavors` + `iOS Schemes` | البديل ج: مستودعان منفصلان تماماً دون حزم مشتركة |
|---|---|---|---|
| **فصل الحجم والأذونات والتنقل** | **كامل** (كل تطبيق يبني أصوله وتبعياته وأذوناته فقط) | جزئي (خطر تسرب تبعيات أو استيرادات أو مسارات بين الدورين) | كامل |
| **منع تكرار الكود** | **ممتاز** (مشاركة مباشرة عبر `path` packages وMelos) | ممتاز | سيئ (نسخ `ApiClient` و`Auth` و`Theme` وتعارضها) |
| **استقلالية الإصدار والاختبار** | **كامل** (CI/CD وإصدار متجر مستقل لكل تطبيق) | مقترن بنفس `pubspec.yaml` والترقيات | كامل |
| **تعقيد الانتقال الأولي** | متوسط ومضبوط على مراحل | منخفض مبدئياً لكنه يزيد الدين التقني لاحقاً | مرتفع |

**التوصية:** اعتماد **البديل أ (تطبيقان مستقلان في `Mobile/apps/shipper_app` و`Mobile/apps/driver_app` + حزم مشتركة في `Mobile/packages/*`)**، مع الإبقاء التام على `Hamoola-Backend` و`Identity` و`PostgreSQL` مشتركة، والحفاظ على `ClientChannel = Mobile` و`PrimaryIntent` المعتمدين.

---

## 5. البنية المستهدفة للتطبيقين ونقاط الدخول والإعدادات

```text
Mobile/
├── hamoola-mobile/                 # التطبيق الموحد الحالي (يبقى عاملاً حتى اكتمال الانتقال واعتماد إيقافه)
├── packages/                       # 4 حزم مشتركة مركّزة فقط:
│   ├── hamoola_core/               # الشبكة، الأخطاء، الجلسة، التحقق، الوسائط، SecureTokenStorage/Preferences
│   ├── hamoola_design_system/      # الألوان، الثيم، المكونات المشتركة، l10n
│   ├── hamoola_auth/               # التسجيل (CAND-001)، الدخول، OTP، التحقق الأساسي
│   └── hamoola_wallet_shared/      # واجهات ونماذج المحفظة المستخرجة من merchant/
└── apps/
    ├── shipper_app/                # تطبيق الشاحن (Shipper App — يوحّد client/ وmerchant/)
    │   ├── lib/main.dart
    │   ├── lib/app_router.dart     # مسارات الشاحن فقط (بدون أي مسار Driver)
    │   └── lib/features/           # onboarding, shipper_home, cargos, orders, offers, tracking, kyc, wallet
    └── driver_app/                 # تطبيق السائق (Driver App)
        ├── lib/main.dart
        ├── lib/app_router.dart     # مسارات السائق فقط (DriverMainShell + DriverBottomNavBar مستقل)
        └── lib/features/           # onboarding, driver_home, available_orders, trips, tracking, license, vehicles, wallet
```

- **معرفات التطبيقات المقترحة (تحتاج اعتماد مالك المنتج — بدلاً من `com.example.flutter_application`):**
  - **Shipper App:** Android `applicationId`: `com.hamoola.shipper` | iOS `BUNDLE_ID`: `com.hamoola.shipper`
  - **Driver App:** Android `applicationId`: `com.hamoola.driver` | iOS `BUNDLE_ID`: `com.hamoola.driver`
  - **التوقيع وFirebase:** إعداد Keystore وتوقيع Release منفصل لكل تطبيق (مع إزالة الاعتماد على Debug signing في Release و`usesCleartextTraffic="true"` في الإنتاج)، وتسجيل تطبيقي Android/iOS منفصلين ضمن مشروع Firebase الإنتاجي.
- **الإشعارات (`Push`) و`Deep Links` والأذونات:**
  - **Shipper App:** Deep Links مثل `hamoola-shipper://` وروابط نطاق الشاحن؛ أذونات `INTERNET`, `CAMERA`, `READ_MEDIA_IMAGES`, `USE_BIOMETRIC`؛ إشعارات العروض وحالة الطلب وتتبع الشحنة.
  - **Driver App:** Deep Links مثل `hamoola-driver://`؛ أذونات إضافية للموقع الجغرافي (`ACCESS_FINE_LOCATION` / الخلفية عند تفعيل التتبع الحي) بجانب الكاميرا والوثائق والبصمة؛ إشعارات الحمولات القريبة وتحديثات التعيين والرخص.
- **بيانات `ClientChannel` و`PrimaryIntent`:**
  - يرسل كلا التطبيقين `X-Hamoola-Client-Channel: Mobile` كما هو معتمد.
  - يثبّت `Shipper App` نية `PrimaryIntent = Shipper` عند التسجيل (مع إزالة نموذج الاختيار المزدوج إذا فُصل التطبيق، أو وفق قرار `CAND-001` المعتمد)، ويثبّت `Driver App` نية `PrimaryIntent = Driver`.

---

## 6. خطة الانتقال وترتيب نقل الميزات والاختبارات

1. **انتقال المستخدمين:** بما أن `com.example.flutter_application` تطبيق تطويري حالي ولم يُطلق إنتاجياً بعد، يتم الإطلاق الإنتاجي الأول مباشرةً عبر التطبيقين المستقلين؛ وفي حال وجود نسخة تجريبية سابقة لدى مستخدمين، تُعرض شاشة تحديث إجباري/توجيه للمتجر الرسمي للتطبيق المناسب (`Shipper` أو `Driver`) مع بقاء الحساب الموحد في `Identity` صالحاً دون فقدان بيانات.
2. **ترتيب نقل الميزات (تدريجياً دون كسر):**
   - **المرحلة 0 (الأساس):** استخراج `hamoola_core` و`hamoola_design_system` و`hamoola_storage` من `Mobile/hamoola-mobile/lib/core/`.
   - **المرحلة 1 (`CAND-001..003`):** استخراج `hamoola_auth` وتنفيذ `CAND-001` وفق المعيار الجديد (`PrimaryIntent` بدلاً من `accountType` القديم).
   - **المرحلة 2 (فك تشابك السائق):** استخراج `DriverMainShell` وشريط تنقل خاص بالسائق وفصل `driver/` في `driver_app`.
   - **المرحلة 3 (توحيد الشاحن):** دمج مسارات `client/` و`merchant/` في `shipper_app` بهوية وتجربة موحدة للشاحن.
   - **المرحلة 4 (الاختبار والإطلاق المستقل):** اختبارات Widget/Integration/E2E مستقلة لكل تطبيق وبناء `apk/aab/ipa` منفصلة.

---

## 7. المخاطر ونقاط اعتماد مالك المنتج

| البند | الوصف / الخطر | نقطة الاعتماد المطلوبة |
|---|---|---|
| **اعتماد البديل المعماري** | تطبيقان مستقلان في `Mobile/apps/` + حزم مشتركة في `Mobile/packages/` | موافقة مالك المنتج |
| **اعتماد المعرفات (`App IDs`)** | `com.hamoola.shipper` و`com.hamoola.driver` وإعدادات Firebase/التوقيع | موافقة مالك المنتج |
| **مصير `client/` مقابل `merchant/`** | توحيدهما في `Shipper App` (تطبيق شاحن واحد يخدم الفرد والتاجر) | موافقة مالك المنتج |
| **تزامن `CAND-001` مع الفصل** | هل يُنفذ `CAND-001` في التطبيق الموحد أولاً مع عزل المسارات أم بالتوازي مع تأسيس `packages/`؟ | موافقة مالك المنتج |
