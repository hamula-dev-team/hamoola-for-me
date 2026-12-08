# خطة التنفيذ والاختبارات والاعتماديات — `SHARED / CAND-001`

| الحقل | القيمة |
|---|---|
| **الإصدار** | `1.0.1` *(مواءمة خطة التنفيذ والاختبارات مع قرارات G3-01..G3-06 ومرجع قاعدة البيانات الحالي)* |
| **الحالة** | `Draft — Blocked Pending Design Approvals` |
| **المرجع الوظيفي والتقني** | [الميزة.md](الميزة.md) · [DATABASE-DESIGN.md](DATABASE-DESIGN.md) (`v0.5.5` `Draft — Ready for Final Owner Review`) · [TECHNICAL-DESIGN.md](TECHNICAL-DESIGN.md) (`v0.5.1` `Draft — Ready for Final Owner Review`) |

---

## 1. الاعتماديات التأسيسية والميزات اللاحقة
- **التأسيسية:** بيئة `Docker` (`hamoola_dev`, `PostgreSQL 18.7`)، واعتماد [TECHNICAL-DESIGN.md](TECHNICAL-DESIGN.md) (`v0.5.1`)، واعتماد [MOBILE-APP-SEPARATION-ARCHITECTURE.md](../../docs/architecture/MOBILE-APP-SEPARATION-ARCHITECTURE.md) (`v1.1.0`).
- **ما يخرج من نطاق `CAND-001` للميزات اللاحقة:** `CAND-002` (تسجيل الدخول والجلسات)، `CAND-004` (التهيئة الأولية)، `CAND-005` (توثيق الهوية والرخص والمركبات والتجاري والمراجعة الإدارية)، وميزة إدارة الموظفين الداخلية تحت `ADMINISTRATION`.

---

## 2. مسار التنفيذ الموحد (حسب الاعتماديات)

1. **`Database Migrations` (`SHARED/BACKEND`):**
   - تنفيذ الترحيلين المستقلين المعتمدين في [DATABASE-DESIGN.md](DATABASE-DESIGN.md) (`v0.4.0`): `ApplicationIdentityDbContext` (`status`, `reservation_expires_at_utc`, `ck_otp_send_logs_valid_status`, فهرس `(phone_number, status, sent_at_utc)`) و`UserManagementDbContext` (`ck_registration_processes_valid_status` + حقول/فهارس `RegistrationProcess` و`RegistrationOperation`) بعد `Pre-Check`.
2. **`Backend` (`Identity` و`UserManagement`):**
   - تحديث `IIdentityRegistrationOtp` (`PrepareStartOtpChallengeAsync`, `PrepareResendOtpAsync`, `DispatchPreparedOtpAsync`, `InvalidateRegistrationOtpAsync`, `PendingDelivery=4`, `Invalidated=5`, `DeliveryFailed=6`, `OtpSendLimitExceeded`) و`IIdentityAccountProvisioning` (`GetProvisioningStatusAsync`).
   - استبدال `SemaphoreSlim` بـ `pg_advisory_xact_lock(bigint)` بمفاتيح `SHA-256` حتمية 64 بت، وفق النطاقات `UM:IDEMPOTENCY` و`UM:BINDING` و`IDN:OTP_PHONE` و`IDN:BINDING` وترتيبها العالمي المعتمد في `G3-02`.
   - تنفيذ `AndroidSmsGatewayOtpDeliveryProvider` (`20s` Timeout، `ReservationTtl = 60s`)، ومعاملة `ProvisionAsync` الواحدة، وإضافة `Expired` إلى `RegistrationProcessStatus`، وإضافة `GET /terms/current` وحجب `/recover` و`/access/refresh`.
3. **`Web` (`WebShared`, `MainWeb`, `ShipperWeb`, `PartnerWeb`):**
   - فرض `Live` في `createUnifiedAuthService.ts`، إرسال `Idempotency-Key`، إزالة `/recover`، ربط `GET /terms/current`، قصر `MainWeb` على التوجيه، وتفعيل `ShipperWeb` (`Shipper`) و`PartnerWeb` (`TransportPartner` + `#1D4ED8`) وفق [platforms/web.md](platforms/web.md). *(تبقى `AdminWeb` خارج النطاق).*
4. **`Mobile` (`Shipper App` و`Driver App`):**
   - تنفيذ شاشات التسجيل (`+967` فقط، `GET /terms/current`, `OTP` قبل كلمة المرور، `X-Hamoola-Client-Channel: Mobile`، وحفظ `X-Registration-Access-Token` في الذاكرة فقط) وفق [platforms/mobile-shared.md](platforms/mobile-shared.md)، [platforms/shipper-app.md](platforms/shipper-app.md)، و[platforms/driver-app.md](platforms/driver-app.md)، مع فك ارتباط `DriverMainShell` بـ `MerchantBottomNavBar`.

---

## 3. خطط الاختبارات الأساسية

- **`Backend` (`ArchitectureTests` + `Unit` + `HTTP Integration`):**
  - عدم وجود تبعية عكسية `Identity -> UserManagement`.
  - حجز `Reserved -> Succeeded/FailedReleased`، حماية `ReservationTtl` (`reservation_expires_at_utc > @nowUtc`)، تنظيف فشل `Prepare`/`Commit` (`sent_at_utc`/`created_at_utc`) دون المساس بـ `Pending` صالح، سباق `Verify` مع `Change Phone` (`UM:BINDING -> IDN:BINDING`)، وسباق `PendingDelivery`.
  - `Idempotency`، `Strict Anti-Enumeration`، معاملة `ProvisionAsync` الواحدة، واستئناف `CompleteAsync` وبقاء `RetryPending`.
- **`Web` (`WebShared` Unit + `Playwright E2E`):** تطبيع `+967`، `Idempotency-Key`، منع `Mock` في الإنتاج، توجيه `MainWeb`، وتسجيل `ShipperWeb` و`PartnerWeb` وصولاً إلى `/onboarding/welcome`.
- **`Shipper App` و`Driver App` (`Widget` + `integration_test`):** تقييد `+967`، `PrimaryIntent` الصحيح (`Shipper`/`Driver`)، `OTP` قبل كلمة المرور، عدم حفظ التوكن المؤقت محلياً، وخدمة `Independent`/`Company Driver` في نفس `Driver App` دون حقول شركة عند التسجيل.
- **`Cross-Platform`:** اتساق حساب `Shipper` وحدود `OTP` عبر `ShipperWeb` و`Shipper App`، ومنع تسجيل `Driver` على الويب أو `TransportPartner` على الموبايل.
