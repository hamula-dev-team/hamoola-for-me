# Hamoola Platform — Local Environment Runbook
# دليل تشغيل البيئة المحلية الشامل لمنصة حمولة

> **الهدف:** توفير أوامر التشغيل القياسية لجميع طبقات المنصة ومنافذها لتمكين المطورين ومالك المشروع من تشغيل واختبار المنصة محلياً.

---

## 1. خريطة المنافذ والخدمات (Port Allocation)

| الخدمة (Service) | التقنية (Technology) | المنفذ (Port) | المسار / الرابط (URL) |
| :--- | :--- | :--- | :--- |
| **قاعدة البيانات** | PostgreSQL 17/18 | `5432` | `localhost:5432` (قاعدة: `hamoola`) |
| **الباك إند الرئيسي** | ASP.NET Core (.NET 10) | `5223` | `http://localhost:5223`<br>وثائق Swagger: `http://localhost:5223/swagger` |
| **بوابة الإدارة المركزية** | React 19 + Vite (Tailwind v4) | `3000` | `http://localhost:3000` |
| **بوابة مكاتب النقل** | React 19 + Vite (Tailwind v4) | `3001` | `http://localhost:3001` |
| **تطبيق الموبايل** | Flutter 3.x (Web/Desktop/Mobile) | `8080` (Web) | `http://localhost:8080` أو تشغيل محلي كـ Windows App |

---

## 2. خطوات التشغيل السريع (Step-by-Step Startup)

افتح 4 نوافذ طرفية (Terminal Tabs) وشغّل الخدمات كالتالي:

### الخطوة 1: تشغيل الباك إند (Backend API)
```powershell
cd d:\None\HamoolaProject\Hamoola-Backend\Backend\Hamoola.API
dotnet run
```
*سيعمل الخادم ويستمع على المنفذ `http://localhost:5223`.*

---

### الخطوة 2: تشغيل بوابة الإدارة المركزية (AdminWeb)
```powershell
cd d:\None\HamoolaProject\AdminWeb\hamoola-admin-web
npm run dev
```
*افتح المتصفح على:* `http://localhost:3000`

---

### الخطوة 3: تشغيل بوابة مكاتب النقل (OfficeWeb)
```powershell
cd d:\None\HamoolaProject\OfficeWeb\hamoola-office-web
npm run dev
```
*افتح المتصفح على:* `http://localhost:3001`

---

### الخطوة 4: تشغيل تطبيق الهاتف (Flutter Mobile)
لتشغيله على متصفح Chrome:
```powershell
cd d:\None\HamoolaProject\Mobile\hamoola-mobile
flutter run -d chrome --web-port 8080
```
أو لتشغيله كتطبيق ويندوز مكتبي مباشر:
```powershell
cd d:\None\HamoolaProject\Mobile\hamoola-mobile
flutter run -d windows
```

---

## 3. التحقق من صحة البيئة (Health Checks)

- **فحص صحة اتصال الـ API وقاعدة البيانات:**
  ```powershell
  Invoke-RestMethod -Uri "http://localhost:5223/api/user-management/account-types" -Method Get
  ```
- **فحص جاهزية الحسابات التجريبية:**
  ```powershell
  powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/seed-dev-accounts.ps1
  ```
- **تشغيل اختبارات الحماية وجودة الباك إند:**
  ```powershell
  dotnet test Hamoola-Backend/Hamoola.slnx --nologo
  ```
