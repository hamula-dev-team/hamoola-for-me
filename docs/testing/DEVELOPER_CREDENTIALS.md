# Hamoola Platform — Development Credentials & Account Provisioning Guide
# دليل حسابات التطوير وآلية تهيئتها لمنصة حمولة

> **البيئة المستهدفة:** `Development` (`http://localhost:5223`)  
> **قاعدة البيانات المعتمدة:** PostgreSQL 18 — `hamoola_dev` على المنفذ `5434` (وقواعد الاختبار المعزولة `hamoola_test` و`hamoola_unit_tests`)  
> **السياسة الأمنية:** لا يضم هذا المستند أي كلمات مرور أو مفاتيح تشفير فعلية؛ تُضبط الأسرار محلياً خارج Git.

---

## 1. الحسابات الإدارية المُنشأة تلقائياً في بيئة التطوير (`DevelopmentIdentityDataSeeder`)

عند تشغيل `Hamoola.API` في بيئة `Development`، ينشئ `DevelopmentIdentityDataSeeder` حسابَي الإدارة التاليين في مخطط `identity` تلقائياً (وهو معطَّل تماماً خارج بيئة `Development`):

| الدور / الوظيفة (`Role`) | رقم الهاتف المهيأ | مصدر كلمة المرور المحلية (دون تخزينها هنا) | البوابة المستهدفة |
| :--- | :--- | :--- | :--- |
| **`VerificationReviewer`** (مراجع التوثيق) | `+967770000001` | متغير البيئة `HAMOOLA_DEV_REVIEWER_PASS` أو المفتاح المحلي `DevelopmentAdministrativeAccounts:Reviewer:DefaultPassword` في `appsettings.Development.json` / `user-secrets` | `AdminWeb` (`http://localhost:3000`) |
| **`SuperAdmin`** (الإدارة العليا) | `+967770000002` | متغير البيئة `HAMOOLA_DEV_SUPERADMIN_PASS` أو المفتاح المحلي `DevelopmentAdministrativeAccounts:SuperAdmin:DefaultPassword` في `appsettings.Development.json` / `user-secrets` | `AdminWeb` (`http://localhost:3000`) |

*(كما يقوم `CommercialActivityCatalogSeeder` عند الإقلاع في `Development` ببذر كتالوج الأنشطة التجارية تلقائياً.)*

---

## 2. حسابات المستخدمين الخارجيين في الاختبار اليدوي (Customer / Merchant / Driver / TransportOffice / TransportCompany)

- **لا يوجد حالياً سكربت تلقائي لبذر هذه الحسابات** (تمت إزالة الإشارات القديمة غير الموجودة).
- لتهيئة حساب اختباري جديد محلياً:
  1. سجّل الحساب عبر واجهة التطبيق (`Mobile` أو `OfficeWeb`) أو عبر نقاط نهاية التسجيل والـ OTP في Swagger (`http://localhost:5223/swagger`).
  2. استخرج رمز التحقق (OTP) في بيئة **`Development` فقط**:
     - **لا يوجد endpoint `/api/dev/otp/{phoneNumber}`** في الكود الحالي للباك إند.
     - يتم التسليم التطويري حصراً عبر سجلات الخادم / حاوية `Hamoola.API` بصيغة `[DEV-OTP]` من خلال `DevelopmentLoggingOtpDeliveryProvider` (والذي يرمي استثناءً ويرفض العمل خارج بيئة `Development`، بينما يُفعَّل `LocalOtpDeliveryProvider` بنمط Fail-Closed خارج `Development`).
     - لا تضمّن أي رموز OTP فعلية أو كلمات مرور في الوثائق أو Git.
  3. في حالة اختبارات Playwright (`AdminWeb` و`OfficeWeb`), مرّر كلمة مرور `SuperAdmin` عبر متغير البيئة `HAMOOLA_DEV_SUPERADMIN_PASS` عند التشغيل (أو اترك الإعداد يقرأ القيمة الافتراضية المهيأة في `playwright.config.ts` على بيئة التطوير المحلية).

---

## 3. تهيئة الأسرار المحلية وقواعد الاختبار المعزولة (السكربتات الفعلية المعتمدة)

- **تهيئة `.env` ومفاتيح التشفير المحلية و`dotnet user-secrets`:**
  ```powershell
  powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/setup-dev-secrets.ps1
  ```
- **تطبيق الـ EF Core Migrations (`26` ترحيلاً) على قواعد التطوير والاختبار:**
  ```powershell
  powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/apply-migrations.ps1 -Database hamoola_dev
  powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/apply-migrations.ps1 -Database hamoola_test -NoBuild
  powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/apply-migrations.ps1 -Database hamoola_unit_tests -NoBuild
  ```
- تحمي اختبارات التكامل والوحدة قاعدة `hamoola_dev` عبر حارسي `EnsureIsolatedTestDatabase` و`EnsureIsolatedUnitDatabase` لمنع تشغيل الاختبارات على بيانات التطوير المحلية.
