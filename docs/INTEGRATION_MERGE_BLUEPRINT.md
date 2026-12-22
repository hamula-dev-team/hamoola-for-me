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
