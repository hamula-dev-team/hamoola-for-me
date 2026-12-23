# Hamoola Integration Merge Blueprint (`track/mustafa` + `track/shehab` -> `dev`)

هذه الوثيقة تحدّد نقاط التوحيد الفعلية المعتمدة لدمج مسارَي `track/mustafa` و`track/shehab` داخل فرع `dev` وفق المعيار الأعلى لحمولة كمنصة شحن ولوجستيات رائدة.

## 1. الباك إند (`Hamoola-Backend`)
* **موقع `BuildingBlocks` الموحّد:** `Hamoola-Backend/BuildingBlocks/Hamoola.BuildingBlocks/` (مُنجَز في `track/mustafa` عبر Commit `01a2ccd`).
* **عقود `BuildingBlocks` المشتركة (موحّدة بدون كسر أي موديول):**
  * `ApiResponse<T>` و`ApiResponse` الثابت (مع دعم `code` اختيارياً في `Ok`).
  * `DomainError` (بـ 9 حالات `ErrorKind` و`DomainError.None` ودوال مصنعية جاهزة) و`Result` / `Result<TValue>` بفحص Fail-Fast على `.Value`.
  * `EndpointResultMapper` يجمع `ToHttpResult`/`ToErrorHttpResult` (مسار شهاب) و`ToOk`/`ToCreated` (مسار مصطفى).
  * `ICurrentActorContext` يوحّد `string? ActorRole` مع `IsInAnyRole` و`IsInRole` و`VerificationStatus` و`TokenPurpose` و`AccountType`.
* **نقاط تقارب مطلوبة لحظة الدمج في `dev`:**
  * توحيد `NpgsqlDataSourceBuilder` المشترك بتفعيل **`.UseNetTopologySuite()`** حتى تعمل موديولات `Administration` و`TransportRequests` و`Marketplace` مع موديولات الهوية على Pool واحد دون أخطاء PostGIS.
  * قبول `Database:ConnectionString` مع Fallback اختياري من `ConnectionStrings:DefaultConnection` داخل `DatabaseOptions` / Composition Root.
  * اعتماد `Program.cs` الشامل الذي يضم `AddBuildingBlocks`، `AddHamoolaJwtAuthentication`، `AddAuthorization`، سياسة CORS `"HamoolaWebPortals"` شاملة لمنافذ `5173` و`5174` و`5175` و`4173`، و`/health`، وربط جميع الموديولات الثمانية (`Staff`, `Identity`, `Profiles`, `Verification`, `Administration`, `TransportRequests`, `Marketplace`, `Finance`).
  * تقييد `X-Dev-*` بعلم إعداد صريح `DevAuthFallback:Enabled=true` في `Development` فقط، ثم حذفه كلياً فور اكتمال تسجيل الدخول الفعلي في كل البوابات.
* **تنفيذ العقود البينية داخل `Identity` / `Profiles`:**
  * تنفيذ `IShipperVerificationGate` و`IAccountDisplayReader` و`IProviderEligibilityGate` فوق بيانات `Identity`/`Profiles`/`Verification`.
  * إبقاء `INetworkMembershipReader` على التنفيذ الافتراضي **Fail-Closed** (`FailClosedNetworkMembershipReader`) حتى يكتمل موديول `TransportResources`.
  * ربط عمليات المشرفين في `Administration` و`Finance` تدريجياً بـ `IStaffAuditWriter` للتسجيل في سجل التدقيق المركزي.

## 2. قاعدة البيانات PostgreSQL 18 والهجرات (`Migrations`)
* **عزل المخططات (صفر تصادم):**
  * مسار شهاب: `identity`، `staff`، `rbac`، `settings`، `audit`، `profiles`، `verification`، `documents`.
  * مسار مصطفى: `administration`، `transport_requests`، `marketplace`، `finance`.
* **الاستراتيجية الهجينة داخل `hamoola-for-me`:**
  * موديولات PostGIS والدفتر المالي (`administration`, `transport_requests`, `marketplace`, `finance`) أصبحت مكتفية ذاتياً داخل `Hamoola-Backend/database/sql/` (`01` إلى `09`) مع سكربت `Hamoola-Backend/database/bootstrap-db.ps1`.
  * موديولات الهوية والصلاحيات تستخدم EF Core `Migrations/` مع خيار `-ApplyEfMigrations` في نفس السكربت.
  * تم توحيد جدول سجل الهجرات إلى **`"__EFMigrationsHistory"`** في جميع الـ `DbContext` الثمانية.
* **تسمية الإعدادات في `AdminWeb` لتفادي الالتباس:**
  * `settings.system_settings` (شهاب) -> **إعدادات الأمان والهوية**.
  * `administration.system_settings` (مصطفى) -> **إعدادات التشغيل والحوكمة**.

## 3. الواجهات الأمامية (`AdminWeb`, `ShipperWeb`, `PartnerWeb`)
* **الأمان والجلسات (معيار مسار شهاب الإنتاجي):**
  * اعتماد `sessionManager`، `AdminStoreProvider`، `ShipperSessionProvider`، `ConnectivityBanner`، `SessionExpiredReauthModal`، `ProtectedModule`، و`RequireAuth` كطبقة مصادقة وحيدة.
  * ربط دوال `configureAdminAuthBridge` و`configureShipperAuthBridge` و`configurePartnerAuthBridge` في ملفات `httpClient.ts` الثلاثة مباشرةً بـ `getActive*Token` و`tryRefresh*Session` (مع `credentials: 'include'` وإعادة إرسال `FormData` المستنسخ تلقائياً بعد `401`).
  * تعميم نفس بوابة الجلسة لاحقاً على `PartnerWeb` عبر `/api/v1/identity/auth/*`.
* **نظام التصميم والأداء (معيار `DESIGN_GUIDELINES.md` ومسار مصطفى):**
  * توحيد الألوان على Tokens `@theme inline` (`#3B2878` للإدارة، `#0F5C6E` للشاحن/الشريك، Copper `#EF7800`) مع صفر ألوان Hex صلبة داخل TSX.
  * مزامنة `ThemeProvider` حالياً لكل من `data-theme="dark"` وclass `dark` معاً كجسر انتقال حتى تُزال تجاوزات `html.dark .bg-\[\#...\]`.
  * تثبيت `AppIcon` المحلي (`Rule 08`) والتخلص التدريجي من `lucide-react`.
  * تفعيل `React.lazy` + `Suspense` + `manualChunks` (`maplibre`, `router`) في `router.tsx` و`vite.config.ts` لجميع البوابات.
* **حل تصادم المجلدات والمسارات:**
  * **`AdminWeb/src/features/auth/` و`verification-queue/`:** حذف نسختَي Stub في مسار مصطفى عند الدمج والاعتماد الكامل على نسختَي شهاب المرتبطتين بالباك إند وSSE.
  * **`AdminWeb` Shell:** توحيد Shell واحد يجمع `DESIGN_GUIDELINES` و`Ctrl+K` (`QuickJumpModal`) واختصارات لوحة المفاتيح مع تصفية القائمة الجانبية عبر `hasPermission` من شهاب.
  * **`AdminWeb` Toast:** اعتماد `ToastProvider` العام (مسار شهاب) ملوّناً بـ Tokens `@theme inline`.
  * **`ShipperWeb` مسار الشحنات:** تحويل `/shipments` إلى مسارات `features/loads/` الكاملة (`/loads/drafts`, `/loads/new`, `/loads/active`) مع الإبقاء على مسارات الهوية والملف (`/login`, `/register`, `/dashboard`, `/verify-identity`, `/upgrade-business`, `/profile/*`).
  * **دمج `i18n`:** دمج جميع ملفات Namespaces من الفرعين داخل `src/shared/i18n/index.ts` مع تثبيت الحفظ في `localStorage` ومزامنة `languageChanged`.

## 4. تطبيقات الموبايل (`ShipperApp`, `DriverApp`) و`MainWeb`
* **`MainWeb`:** متطابق 100% بين المسارين (`tree SHA 08922286...`) — صفر تعارض.
* **`ShipperApp`:** صفر تصادم في مجلدات الميزات (`features/auth`, `features/home`, `features/verification` في `track/shehab` مقابل `features/shipments` أوفلاين + خريطة + SQLite في `track/mustafa`). التداخل محصور في 6 ملفات نواة مشتركة فقط عند الدمج:
  * `shipper_theme.dart` (ترقية إلى ألوان `v2.0` مع دعم التبديل الليلي).
  * `app_router.dart` و`home_shell_screen.dart` (ضم مسارات `features/shipments` داخل قشرة الملاحة المحمية بالجلسة).
  * `shipper_session_controller.dart` و`app_icon_*` وملفات الترجمة `app_ar.arb`/`app_en.arb`.
* **`DriverApp`:** مسار شهاب يملك `features/auth` و`features/home`، ومسار مصطفى عدّل 4 ملفات فقط؛ التداخل محصور في `driver_theme.dart` و`widget_test.dart` (مع ملفَي تسجيل إضافات Linux).

## 5. القواعد والمهارات وأدلة التصميم الجذرية (`.agent/rules/`, `.agent/skills/`, `DESIGN_GUIDELINES.md`)
* **معيار التصميم الموحّد (`DESIGN_GUIDELINES.md`):** مسار شهاب ما زال على `v1` (`#4338CA` / `#0F4C81`)، بينما مسار مصطفى رقّى الدليل و`11-ui-design-standards.md` و`hamoola-ui-design-system/SKILL.md` إلى **`v2.0 — Sovereign Industrial Freight`** (`#3B2878`, `#0F5C6E`, `#EF7800`, `@theme inline`, `AppIcon`, `SearchableSelect`, الحوارات المتمركزة، ومعيار MapLibre العربي)، كما تمت إزالة المسار الشخصي من `DESIGN_GUIDELINES.md` ليصبح `~/.agents/skills/...`.
* **إضافات نظيفة في `track/mustafa`:** `FRONTEND_DESIGN_GUIDELINES.md` و`.agent/skills/hamoola-db-spec/` و`docs/PROGRESS_ARCHIVE.md` بلا أي تصادم مع مسار شهاب.
* **ترقيم القواعد بلا تصادم:**
  * حجز الرقم `13` لقاعدة شهاب `13-session-connectivity-and-nonblocking-ui.md` (معيار أساسي وممتاز لمنع حجب الإغلاق/الهروب وفصل `401` عن انقطاع الاتصال وتدوير Refresh Token الهجين).
  * إعادة ترقيم اختصارات الويب لدينا إلى `16-keyboard-shortcuts.md` مع تحديث مراجعها في `GEMINI.md` و`hamoola-ui-design-system/SKILL.md`.
  * الإبقاء على `14-github-mcp-research-governance.md` و`15-session-hygiene-rtl-and-team-sync.md`.
* **تنبيه تنظيف على `track/shehab`:** ملف `.agent/rules/01-backend-architecture.md` على `track/shehab` يحتوي تكراراً ثلاثياً لنفس النص (`16.5KB` مقابل `5.2KB`) — يُنصح بتنظيفه لتوفير التوكنز.
* **ملف `GEMINI.md`:** اعتماد النسخة الخفيفة الموحّدة في `track/mustafa` المفهرسة للقواعد `00`–`16` والمهارات وأدلة التصميم دون تكرار نص `00-main-branch-gate.md`.

## 6. حوكمة الإصدارات الموحّدة عبر المشاريع الـ 7 (`Directory.Packages.props` + `Rule 07`)
* **`Hamoola-Backend` (`global.json` + `Directory.Packages.props` + `xunit.v3`):**
  * تم إضافة `Hamoola-Backend/global.json` (`SDK 10.0.202` مع `latestFeature` و`Microsoft.Testing.Platform`) وإنشاء `Hamoola-Backend/Directory.Packages.props` لتثبيت إصدارات جميع حزم `.NET 10` للمسارين في ملف مركزي واحد (`Npgsql 10.0.0`, `NetTopologySuite 10.0.0`, `EFCore.NamingConventions 10.0.1`, `Dapper 2.1.100`, `BCrypt.Net-Next 4.0.3`, `JwtBearer 10.0.0`, `Swashbuckle 11.0.1`, `libphonenumber-csharp 9.0.43`, `xunit.v3 4.0.4`, `Microsoft.NET.Test.Sdk 18.13.0`, `xunit.runner.visualstudio 4.0.2`).
  * تمت ترقية `Hamoola.UnitTests` و`Hamoola.ArchitectureTests` في `track/mustafa` إلى **`xunit.v3` (`4.0.4`)** حتى تتطابق 100% مع اختبارات `track/shehab` بدون أي تعارض عند الدمج.
  * **إجراء لحظة الدمج في `dev`:** حذف سمة `Version="..."` من وسوم `<PackageReference />` في المشاريع الخمسة القادمة من `track/shehab` (`Identity`, `Staff`, `Profiles`, `Verification`, `IntegrationTests`) لتخضع جميع المشاريع الـ 12 لـ `Directory.Packages.props` دون خطأ `NU1008`.
* **بوابات الويب الـ 4 (`AdminWeb`, `ShipperWeb`, `PartnerWeb`, `MainWeb`):**
  * إصدارات النواة متطابقة 100% (`React ^19.3.1`, `React Router ^7.18.7`, `TypeScript ~7.0.2`, `Vite ^8.4.0`, `Tailwind ^4.3.5`, `i18next ^27.2.12`, `oxlint ^1.94.0`).
  * تمت إزالة `"lucide-react": "^1.90.0"` غير المستخدمة من ملفات `package.json` الأربعة التزاماً بـ `Rule 08` (`AppIcon`).
* **تطبيقا الموبايل (`ShipperApp`, `DriverApp`):**
  * اعتماد **`maplibre_gl: 0.28.1`** كمعيار خرائط وحيد وحذف `flutter_map` غير المستخدم من `ShipperApp/pubspec.yaml` عند الدمج.
  * يوجد محركا SQLite في `ShipperApp` بين المسارين (`sqflite 2.4.2+1` في `core/storage/database/` لمسودات الشحنات مقابل `drift 2.36.0` في `core/database/` للهوية): يُحافظ على عزلهما المؤقت أثناء تجميد الموبايل، ثم يُحسم التوحيد على محرك واحد فقط قبل فك تجميد الموبايل.
