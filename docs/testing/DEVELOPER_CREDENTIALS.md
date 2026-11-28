# Hamoola Platform — Dedicated Development Credentials Reference
# مرجع بيانات حسابات التطوير المعتمدة لمنصة حمولة

> **Environment:** Development (`http://localhost:5223` / PostgreSQL: `hamoola`)  
> **Last Verified:** 2026-11-23  
> **Status:** 100% Genuine, Active & Verified (Zero Mocks)

---

## 1. جدول الحسابات المعتمدة (Credentials Matrix)

| نوع الحساب (Persona) | رقم الهاتف (Phone) | كلمة المرور (Password) | الدور (Role) | الواجهة المعتمدة (Portal) | الحالة الحالية (Current Status) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SuperAdmin (الإدارة العليا)** | `+967770000001` | `Hamoola@DevAdmin2026!` | `SuperAdmin` | `AdminWeb` (`http://localhost:3000`) | حساب رئيسي نشط ومفعل عبر User Secrets |
| **Admin (مشرف إدارة)** | `+967770000010` | `Admin@Dev2026!` | `Admin` | `AdminWeb` (`http://localhost:3000`) | منشأ عبر واجهة SuperAdmin |
| **VerificationReviewer (مراجع توثيق)** | `+967770000020` | `Reviewer@Dev2026!` | `VerificationReviewer` | `AdminWeb` (`http://localhost:3000`) | منشأ عبر واجهة SuperAdmin |
| **Customer (العميل الفردي)** | `+967770000002` | `Customer@Dev2026!` | `IndividualRequester` | تطبيق `Flutter Mobile` | مسجل، يدعم التخطي، خاضع لـ Gate 1 |
| **Driver (السائق)** | `+967770000003` | `Driver@Dev2026!` | `Driver` | تطبيق `Flutter Mobile` | مسجل، بدون مركبة، خاضع لـ Gate 3 |
| **Merchant (التاجر)** | `+967770000004` | `Merchant@Dev2026!` | `CommercialRequester` | تطبيق `Flutter Mobile` | مسجل، يدعم الرقم الضريبي الاختياري |
| **TransportOffice (مكتب النقل)** | `+967770000005` | `Office@Dev2026!` | `TransportOffice` | `OfficeWeb` (`http://localhost:3001`) | مسجل وجاهز لاستكمال الترخيص |

---

## 2. آلية استخراج كود OTP في بيئة التطوير (Dev OTP Mechanism)

1. **عبر استدعاء API المباشر (HTTP GET):**
   ```http
   GET http://localhost:5223/api/dev/otp/{phoneNumber}
   ```
   *مثال:*
   ```bash
   curl http://localhost:5223/api/dev/otp/%2B967770000002
   ```
   *الاستجابة:*
   ```json
   {
     "phoneNumber": "+967770000002",
     "code": "482903",
     "expiresAtUtc": "2026-11-23T01:13:55Z"
   }
   ```

2. **عبر مخرجات كونسول خادم ASP.NET Core:**
   يقوم موفر الخدمة المحلي `LocalOtpDeliveryProvider` بطباعة الرمز فوراً:
   ```text
   [DEV OTP DELIVERY] OTP for +967770000002 is 482903 (valid for 5 mins)
   ```

---

## 3. أدوات التحقق وإعادة التهيئة الآمنة

- **فحص وتوليد الحسابات تلقائياً دون حذف أي بيانات:**
  ```powershell
  powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/seed-dev-accounts.ps1
  ```
- **تصفير حسابات الاختبار السبعة فقط (Scoped Reset):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts/testing/run-test-fixtures.ps1 -Reset
  ```
