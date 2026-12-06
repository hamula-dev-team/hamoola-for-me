# التصميم المعماري لفصل تطبيق الشاحن عن تطبيق السائق (`MOBILE-APP-SEPARATION-ARCHITECTURE.md`)

| الحقل | القيمة |
|---|---|
| **الإصدار** | `1.1.0` *(محدّث باعتماد تطبيقين فقط لـ Flutter وتصنيف السائق المستقل وسائق الشركة — المهمة 51863)* |
| **الحالة** | `Draft — Proposed Architecture (Awaiting Owner Approval)` |
| **تاريخ الإعداد** | `2026-12-06` |
| **النطاق** | التحليل المعماري الكامل لفصل `Mobile/hamoola-mobile` إلى تطبيقين فقط (`Hamoola Shipper App` و`Hamoola Driver App`) + `Mobile/packages/` |
| **الوثائق المرتبطة** | [SHIPPER-DRIVER-APP-SEPARATION-ROADMAP.md](./SHIPPER-DRIVER-APP-SEPARATION-ROADMAP.md) · [APPLICATION-ECOSYSTEM-STRATEGY.md](./APPLICATION-ECOSYSTEM-STRATEGY.md) · [FEATURE-DOCUMENTATION-STANDARD.md](../../features/FEATURE-DOCUMENTATION-STANDARD.md) · [FEATURE-PLATFORM-MATRIX.md](../../features/FEATURE-PLATFORM-MATRIX.md) · [AD-024..054](./decisions/architecture-decision-records.md#ad-051-shipper-and-channels) |

---

## 0. التصنيف المعتمد للتطبيقات وأنواع السائقين (`Approved Classification`)

1. **تطبيقان اثنان فقط في `Flutter` (ولا يوجد تطبيق ثالث):**
   - **`Hamoola Shipper App` (`PrimaryIntent = Shipper`):** يخدم الشاحن الموحد (`AD-051`, `AD-054`). مصطلحا `Client` و`Merchant` يخصان الوضع الحالي (`As-Is`) وأسماء المجلدات القديمة (`lib/features/client/`, `lib/features/merchant/`) فقط، ولا يمثلان تطبيقين أو هويتي مستخدم مستقلتين في التصميم المستهدف (`To-Be`).
   - **`Hamoola Driver App` (`PrimaryIntent = Driver`):** يخدم جميع السائقين على الهاتف.
   - **`TransportPartner`:** يبقى حصراً ضمن بوابة الويب `PartnerWeb` (`AD-051`) ولا يُنشأ له تطبيق Flutter ثالث.

2. **نوعا السائقين داخل `Driver App` نفسه (دون فصل التطبيق أو شاشة الدخول):**
   - **الهوية والدور الأساسي للمستخدم (`User Identity & Primary Role`):** لكل سائق حساب واحد مستقل بهوية **`Driver`** (`PrimaryIntent = Driver`) مملوك لـ `UserManagement` و`Identity` (`AD-024 §3`, `AD-041`).
   - **نوع العلاقة التشغيلية (`Operational Relationship Type`):** ينقسم السائقون تشغيلياً داخل **نفس `Driver App`** إلى:
     1. **`Independent Driver` (سائق مستقل):** يعمل لحسابه الخاص ويدير مركبته الخاصة (`AD-015`, `AD-042`).
     2. **`Company Driver` (سائق تابع لشركة نقل):** مرتبط بعلاقة تشغيلية/تعاقدية مع شركة نقل (`TransportCompany`/`TransportPartner`) عبر مسار الربط الثنائي (`AD-024`, `AD-043`).
   - **ما يترتب على اختلاف النوعين وفق القرارات المعتمدة فقط:**
     - **عند التسجيل (`CAND-001` / `AD-041`):** تسجيل موحد وبسيط للجميع دون اختيار نوع العلاقة أو الشركة أو المركبة؛ ويُحظر فصل شاشة الدخول أو التطبيق.
     - **بعد التسجيل (`AD-042`):** يختار السائق نمط العمل (مستقل بإضافة مركبة مقابل تابع لشركة بالانضمام/الدعوة)، مع توثيق التعارض التاريخي القائم مع `AD-037`/`DEC-DRV-001` حتى حسمه.
     - **الارتباط وإسناد الحمولات (`AD-024`, `AD-015`, `AD-043`):** تُدار علاقات الانتساب في `TransportResources` (لا في `UserManagement`), وتملك الشركة إدارة سائقيها ومركباتها وإسناد طلبات النقل إليهم في `Trips` وفق الأهلية الثلاثية (`سائق معتمد + مركبة معتمدة + تفويض سارٍ`), بينما لا تملك الشركة حساب السائق الشخصي.
   - **نقاط غير محسومة (لا تُخترع تفاصيلها):**
     - غياب جداول/عقود `CompanyCode` و`CompanyDriverInvitation` و`DriverCompanyMembership` في DB/API حالياً (`AD-043` — `Schema & Backend Design Pending`).
     - توقيت اختيار نمط السائق (`AD-042` مقابل `AD-037`/`UX-13`/`DEC-DRV-001`).
     - نطاق الجلسة `Mobile Scope` (`AD-052`): هل يبقى نطاقاً واحداً أم ينقسم بين التطبيقين عند الفصل؟
     - ضوابط قبول سائق الشركة لطلبات السوق المستقلة بالتوازي مع ارتباطه بالشركة.

---

## 1. جرد الوضع الحالي الكامل للتطبيق الموحد (`Mobile/hamoola-mobile`)

استناداً إلى الفحص المباشر لجميع ملفات [Mobile/hamoola-mobile](../../Mobile/hamoola-mobile):

| المحور | الواقع الفعلي المرصود (`As-Is`) | التصنيف المستهدف |
|---|---|---|
| **الهوية والبناء** | `pubspec.yaml`: `name: flutter_application` (`sdk: ^3.9.2`)، نقطة دخول وحيدة `lib/main.dart` -> `HamulaApp` (`lib/app.dart`)، دون `productFlavors` في Android أو Schemes منفصلة في iOS | **يحتاج فصل** |
| **Android / iOS Config** | `applicationId = "com.example.flutter_application"`, `PRODUCT_BUNDLE_IDENTIFIER = com.example.flutterApplication`, `firebase.json` (`flutterprojectprototype` — Android فقط), `usesCleartextTraffic="true"`, توقيع Release بـ `debug` | **يحتاج فصل وإعداد إنتاجي** |
| **Dependencies (`pubspec.yaml`)** | `flutter_bloc: ^8.1.6` و`equatable: ^2.0.7` غير مستخدمين (`0 imports`)؛ `go_router: ^14.8.1`, `http: ^1.2.2`, `sqflite: ^2.4.2+1`, `flutter_secure_storage: ^9.2.2`, `shared_preferences: ^2.5.5`, `cryptography: ^2.9.0`, `flutter_map: ^8.3.2`, `latlong2: ^0.10.1`, `image_picker`, `file_picker`, `pdfx`, `local_auth`, `firebase_core` | **مشترك + فرز حسب التطبيق** (`flutter_map`/`latlong2` عند الحاجة) |
| **State Management** | `StatefulWidget` (`setState`) + `ChangeNotifier`/`ValueNotifier` (`AppPreferences`, `SessionEvictionNotifier`) + `SimulationStores` (`Auth`, `Driver`, `Merchant`) + `Repositories` أحادية (`Singleton`) | **يُعاد تنظيمه في حزم مشتركة + حالة مستقلة لكل تطبيق** |
| **Navigation (`app_router.dart`)** | موجه `GoRouter` واحد يضم `onboarding`, `auth`, `client`, `merchant`, `driver`, `wallet`, `common` | **يُفصل بالكامل** (موجه مستقل لكل تطبيق) |
| **Design System (`lib/core/`)** | `AppColors`, `AppTheme`, `AppTypography`, `AppDimensions`, `Breakpoints`, `Hamula*` widgets, `l10n` (`app_ar.arb`) | **مشترك (`hamoola_design_system`)** |
| **API Client & Auth** | `ApiClient` يرسل `X-Hamoola-Client-Channel: Mobile` و`X-Device-*` و`Bearer` ويدير `401 refresh` و`SessionEvictionNotifier`. `RegistrationRepository` يرسل `accountType` القديم دون `PrimaryIntent` (`0` ظهور) | **مشترك (`hamoola_core` + `hamoola_auth`)** |
| **Local Storage (`lib/core/`)** | `AppDatabase` (`hamoola_app.db` v4 مع 5 DAOs: `cargo`, `order`, `trip`, `user`, `wallet`), `SecureTokenStorage`, `AppPreferences`, `ProfileDraftStore` (`AES-256-GCM`), `DriverLocalDraftCache` (`HKDF-SHA256 + AES-256-GCM v2`) | **أساس مشترك + قاعدة/مخازن مستقلة لكل تطبيق** |
| **Notifications & Deep Links** | لا يوجد `firebase_messaging` في `pubspec.yaml` (`notifications_screen.dart` محلية في التطبيق)؛ ولا توجد `intent-filter` لـ Deep Links في `AndroidManifest.xml` أو `CFBundleURLTypes` في `Info.plist` | **إعداد مستقل لكل تطبيق عند التفعيل** |
| **مجلد `client/` (`As-Is` — 2 شاشة)** | `ClientHomeScreen` تعيد استخدام `MerchantBottomNavBar`, `MerchantStatCard`, `MerchantOrder`, `MerchantSimulationStore` وتنتقل لمسارات `merchant*`؛ `ClientAccountScreen` تعرض الملف والتحقق الأساسي | **مسارات قديمة (`As-Is`) تُوحَّد ضمن `Shipper App` (`To-Be`) ولا تمثل تطبيقاً أو هوية مستقلة** |
| **مجلد `merchant/` (`As-Is` — 19 شاشة + 13 ودجت)** | الحمولات، الطلبات، العروض، التعيين والدفع، التتبع، الخريطة، التحقق التجاري (`MerchantCommercialRepository`), **ومحفظة مشتركة (`?role=driver|merchant|client`)**، و`MerchantBottomNavBar` المستخدم في السائق! | **مسارات قديمة (`As-Is`) تُوحَّد ضمن `Shipper App` (`To-Be`)** (مع فك ارتباط السائق بـ `MerchantBottomNavBar` وفصل المحفظة المشتركة) |
| **مجلد `driver/` (11 شاشة + 7 ودجات)** | `DriverMainShell` (يستورد `MerchantBottomNavBar`!)، الرئيسية، الطلبات المتاحة، الخريطة، الرحلات، التتبع، التحقق من الرخصة والمركبات (`DriverLicenseRepository`, `DriverVehicleRepository`) | **خاص بالسائق (`Driver App` — يخدم السائق المستقل وسائق الشركة معاً)** |

---

## 2. مقارنة البدائل المعمارية

| المعيار | البديل 1 (الموصى به): تطبيقان مستقلان في Monorepo (`Mobile/apps/{shipper_app,driver_app}`) + حزم مشتركة (`Mobile/packages/*`) | البديل 2: تطبيقان داخل Monorepo دون استخراج حزم مشتركة كثيرة (نسخ/تنظيم داخلي أو Flavors) | البديل 3: مستودعان منفصلان بمكتبات مستقلة (Git/Pub خاصة) |
|---|---|---|---|
| **سهولة التطوير** | **عالية** — تغيير مشترك في `packages/` يظهر فوراً في التطبيقين عبر `path` dependencies | متوسطة ثم تتدهور بسبب تكرار `ApiClient` و`Auth` و`Theme` أو تشابك `Flavors` | منخفضة (تنسيق PRs ونشر إصدارات حزم عبر 3+ مستودعات) |
| **إعادة استخدام الكود** | **مثالية ومنضبطة** — مشاركة `Core/UI/Auth/Storage` دون أي تكرار | ضعيفة (أو خطر تسرب شاشات بين الدورين في `Flavors`) | متوسطة مع عبء صيانة نسخ الحزم |
| **استقلال البناء والإصدار** | **كامل** (`pubspec.yaml`, `Application ID`, Keystore, CI/CD, متجر مستقل لكل تطبيق) | ضعيف في `Flavors` (اعتماديات وبناء مشترك) / متاح مع النسخ لكنه مكلف | كامل |
| **إدارة الاعتماديات** | **نظيفة** — كل تطبيق يضم حزمه وتبعياته فقط | متضخمة في `Flavors` | معقدة (تضارب إصدارات عبر مستودعات) |
| **الاختبار والصيانة** | **عالية** — اختبارات معزولة لكل حزمة ولكل تطبيق | صعبة عند تكرار الكود أو تداخل المسارات | متوسطة مع بطء اختبار التكامل |
| **التعاون بين الفريق** | **ممتاز** — فريق الشاحن وفريق السائق يعملان دون تضارب | احتكاك عالٍ في `app_router` والملفات المشتركة | معزول أكثر من اللازم |

**التوصية (تُرفع لموافقة مالك المنتج):** اعتماد **البديل 1** (`Mobile/apps/shipper_app` و`Mobile/apps/driver_app` + `Mobile/packages/*`) مع **4 حزم مركّزة فقط** لتجنب التفتيت المفرط.

---

## 3. تصميم البنية المستهدفة وحدود الحزم

```text
Mobile/
├── hamoola-mobile/                 # التطبيق الموحد الحالي (يبقى عاملاً حتى اكتمال الانتقال)
├── packages/                       # 4 حزم مشتركة مركّزة فقط (دون تفتيت زائد)
│   ├── hamoola_core/               # ApiClient, ApiConstants, Exceptions, SessionEvictionNotifier, ErrorLocalizer, Validation, MediaPicker, SecureStorage/Preferences
│   ├── hamoola_design_system/      # AppColors, AppTheme, AppTypography, AppDimensions, Breakpoints, Hamula* widgets, l10n
│   ├── hamoola_auth/               # Auth/Registration/Profile DTOs & Repositories, Auth/OTP/ForgotPassword/IdentityVerification UI, Biometric/Eviction dialogs
│   └── hamoola_wallet_shared/      # (مرحلياً عند فصل المحفظة) نماذج وواجهات المحفظة المستخرجة من merchant/
└── apps/
    ├── shipper_app/                # تطبيق الشاحن المستقل (lib/main.dart, router.dart, features/{onboarding,home,cargos,orders,offers,tracking,kyc,wallet,account})
    └── driver_app/                 # تطبيق السائق المستقل (lib/main.dart, router.dart, DriverMainShell المستقل, features/{onboarding,home,available_orders,trips,tracking,license,vehicles,wallet,account})
```

- **حدود الاعتماديات (`Acyclic`):** `apps/*` $\leftarrow$ `hamoola_auth` + `hamoola_design_system` + `hamoola_core`؛ و`hamoola_auth` $\leftarrow$ `hamoola_design_system` + `hamoola_core`؛ ولا تستورد أي حزمة شيئاً من `apps/*` ولا يتبادل `shipper_app` و`driver_app` أي استيراد.

---

## 4. جدول توزيع الميزات والشاشات والمسارات بعد الفصل

| الميزة / الشاشة / المسار الحالي | الموقع الحالي في `lib/features/` | المصير بعد الفصل | ملاحظات الفصل وحل التشابك |
|---|---|---|---|
| `SplashScreen`, `Onboarding1..5` | `onboarding/` | `shipper_app` و`driver_app` (بنصوص مخصصة) | مكونات العرض من `hamoola_design_system` |
| `JourneyStart`, `Login`, `Register`, `OtpVerify`, `DeviceVerificationOtp`, `ForgotPassword`, `IdentityVerification`, `Terms` | `auth/` | `hamoola_auth` (مع تمرير `PrimaryIntent`) | يمرر `shipper_app` قيمة `Shipper`، و`driver_app` قيمة `Driver`؛ وتُلغى بطاقة اختيار الدور المزدوجة داخل كل تطبيق |
| `CustomerSupport`, `Notifications`, `ServicePoints` | `common/` | `hamoola_design_system` / `hamoola_core` أو استضافة خفيفة في التطبيقين | واجهة موحدة ببيانات خاصة بكل تطبيق |
| `ClientHomeScreen`, `ClientAccountScreen` | `client/` | **تُدمج في `shipper_app`** | توحد مع `merchant/` لأن `ClientHomeScreen` تستدعي أصلاً مسارات ونماذج الشاحن نفسها، مع إبقاء مستوى التوثيق الاختياري (فردي/تجاري) عبر الحالة |
| `MerchantHome`, `Cargos`, `CreateCargo`, `CreateOrder`, `Orders`, `OffersReview`, `AssignmentPayment`, `MerchantMap`, `MerchantTripTracking`, `SelectDriver`, `DriverProfile`, `MerchantAccount`, `MerchantVerification*` | `merchant/` | **`shipper_app` حصراً** | إزالة `onSwitchToDriver` من `MerchantHomeScreen`؛ وعزل `MerchantBottomNavBar` و`MerchantDrawer` داخل `shipper_app` |
| `MerchantWalletScreen`, `MerchantAddBalanceScreen`, `WalletWithdrawBalanceScreen` | `merchant/` (`?role=...`) | **`hamoola_wallet_shared`** (أو واجهة محفظة في كل تطبيق) | فك ارتباط السائق بـ `merchant/` عبر استخراج المحفظة المشتركة |
| `DriverMainShell` | `driver/presentation/widgets/` | **`driver_app` حصراً** | **فك الارتباط بـ `MerchantBottomNavBar`:** إنشاء `DriverBottomNavBar` مستقل داخل `driver_app` |
| `DriverHome`, `DriverAccount`, `DriverOrders`, `DriverTrips`, `DriverTripTracking`, `DriverCargoMap`, `DriverAvailableOrders`, `DriverOrderDetails`, `DriverLicenseVerification`, `DriverVehiclesHub`, `DriverVehicleVerification` | `driver/` | **`driver_app` حصراً** | عزل كامل لمستودعات `DriverLicenseRepository` و`DriverVehicleRepository` و`DriverLocalDraftCache` |

---

## 5. خطة الاستقلال لكل تطبيق

| المحور | `Hamoola Shipper App` | `Hamoola Driver App` |
|---|---|---|
| **Android `applicationId` *(مقترح للاعتماد)*** | `com.hamoola.shipper` | `com.hamoola.driver` |
| **iOS `Bundle ID` *(مقترح للاعتماد)*** | `com.hamoola.shipper` | `com.hamoola.driver` |
| **الاسم والأيقونة** | `حمولة — الشاحن` + أيقونة مخصصة للشاحن | `حمولة — السائق` + أيقونة مخصصة للسائق |
| **Environment Config** | `--dart-define` مستقل (`API_BASE_URL`, `TERMS_VERSION`, `PRIMARY_INTENT=Shipper`) | `--dart-define` مستقل (`API_BASE_URL`, `TERMS_VERSION`, `PRIMARY_INTENT=Driver`) |
| **Push Notifications** | تطبيق Firebase مستقل + Topics خاصة بالعروض والطلبات والشحنات | تطبيق Firebase مستقل + Topics خاصة بالطلبات القريبة والتعيينات والرخص |
| **Deep Links** | `hamoola-shipper://` + Universal Links لمسارات الشاحن | `hamoola-driver://` + Universal Links لمسارات السائق |
| **Permissions** | `INTERNET`, `CAMERA`, `READ_MEDIA_IMAGES`, `USE_BIOMETRIC` | المذكورة أعلاه + صلاحيات الموقع الجغرافي (`ACCESS_FINE_LOCATION` / التتبع) عند تفعيل التتبع الحي |
| **Local Storage** | قاعدة محلية معزولة `hamoola_shipper.db` + `SecureTokenStorage` | قاعدة محلية معزولة `hamoola_driver.db` + `DriverLocalDraftCache` + `SecureTokenStorage` |
| **Authentication & API** | `hamoola_auth` + `X-Hamoola-Client-Channel: Mobile` + `PrimaryIntent=Shipper` | `hamoola_auth` + `X-Hamoola-Client-Channel: Mobile` + `PrimaryIntent=Driver` |
| **Build, Signing, CI/CD, Release** | Keystore وProvisioning Profile وWorkflow CI/CD وإصدار متجر مستقل | Keystore وProvisioning Profile وWorkflow CI/CD وإصدار متجر مستقل |

---

## 6. خطة الانتقال التدريجية

1. **المرحلة 0 — الحفاظ على التطبيق الحالي وتأسيس الحزم:** إبقاء `Mobile/hamoola-mobile` عاملاً دون حذف، وتأسيس `packages/{hamoola_core,hamoola_design_system,hamoola_auth}` (تحقق: نجاح `flutter test` للحزم).
2. **المرحلة 1 — تجهيز هيكلي `shipper_app` و`driver_app`:** إنشاء نقاط الدخول و`GoRouter` المستقل وإعدادات البناء والتوقيع (تحقق: بناء `apk`/`ipa` فارغة متصلة بـ `hamoola_auth`).
3. **المرحلة 2 — نقل `Driver App` أولاً (نطاق أصغر وأوضح):** نقل `driver/` مع `DriverBottomNavBar` مستقل دون `MerchantBottomNavBar` وربطه بـ `CAND-001` (تحقق: اختبار كامل لرحلة السائق).
4. **المرحلة 3 — نقل `Shipper App` وتوحيد `client/` + `merchant/`:** نقل الشحن والطلبات والعروض والتتبع، واستخراج المحفظة المشتركة، وإزالة `onSwitchToDriver` (تحقق: عدم فقدان أي وظيفة من `client/` أو `merchant/`).
5. **المرحلة 4 — الاختبار المستقل وانتقال المستخدمين:** اختبار مستقل لكل تطبيق، ثم الإطلاق الإنتاجي؛ وفي حال وجود نسخة تجريبية قديمة لدى مستخدمين، تُعرض شاشة توجيه للتحديث للتطبيق المناسب مع بقاء الحساب الموحد في `Identity` صالحاً. **لا يُوقف التطبيق القديم إلا بقرار اعتماد صريح من مالك المنتج بعد نجاح الإطلاق.**

---

## 7. العلاقة مع `Backend` و`Identity` و`PostgreSQL`
- **تبقى مشتركة بالكامل:** `Hamoola-Backend` واحد، `Identity` واحدة، `PostgreSQL (hamoola_dev)` واحدة، وعقود API المشتركة وفق `Q1–Q8`.
- **قناة العميل والنية:** يحتفظ التطبيقان بـ `X-Hamoola-Client-Channel: Mobile`، مع تثبيت `PrimaryIntent = Shipper` في تطبيق الشاحن و`PrimaryIntent = Driver` في تطبيق السائق دون إنشاء أي Backend أو قاعدة بيانات منفصلة.
