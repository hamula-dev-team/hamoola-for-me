# Hamoola Platform — Contributing Guide

دليل المساهمة الموحد لأعضاء الفريق الهندسي ووكلاء الذكاء الاصطناعي لتطوير واختبار ودمج المشاريع في منصة **Hamoola**.

---

## 1. متطلبات بيئة التطوير (Development Setup)

- **Git:** إصدار 2.40+ مع دعم Git Subtree.
- **.NET SDK:** 10.0+ للباك إند (`Hamoola-Backend`).
- **Flutter:** 3.24+ لتطبيق الموبايل (`Mobile/hamoola-mobile`).
- **Node.js:** v20+ مع npm/pnpm لتطبيقات الويب (`AdminWeb/hamoola-admin-web` و `OfficeWeb/hamoola-office-web`).

---

## 2. كيفية استنساخ المشروع بالكامل (Clean Subtree Clone)

يحتوي المستودع الرئيسي الآن على كامل الكود المصدري للباك إند والواجهات ضمن شجرته، لذلك يكفي تنفيذ استنساخ عادي بأمر واحد دون أي خيارات إضافية:

```powershell
git clone https://github.com/hamula-dev-team/HamoolaProject.git
cd HamoolaProject
```

> [!NOTE]
> لا حاجة لاستخدام `--recurse-submodules` أو `git submodule update`، حيث تم استبدال Submodule بـ **Git Subtree** بالكامل وأصبحت جميع الملفات متوفرة مباشرة فور عمل Clone.

---

## 3. المعيار المعماري الموحد للكود والمجلدات

يخضع أي تطوير لموديول جديد أو ميزة برمجية للمعيار المعماري الموثق في:  
[module-folder-structure-standard.md](file:///d:/None/HamoolaProject/docs/architecture/module-folder-structure-standard.md)

### أهم القواعد للمساهمين:
1. **هيكلية الطبقات الأربع:** (APIs, Application, Domain, Infrastructure).
2. **التنظيم بحسب الميزات داخل كل طبقة:** (جمع DTOs وServices وValidators لكل Feature معاً).
3. **نقطة الدخول:** كل موديول يمتلك `ModuleRegistration.cs` في جذره.
4. **منع المجلدات الفارغة:** لا تنشئ مجلدات فارغة أو واجهات واستخراجات غير مستخدمة.

---

## 4. دورة حياة تطوير ميزة جديدة (Feature Workflow)

### 4.1 قاعدة الربط بالـ Issues
لا تبدأ بتطوير أي ميزة دون وجود Issue مسجلة في GitHub. اختر الـ Issue واطلع على معايير القبول (Acceptance Criteria) وحجم الجهد المحدد لها.

### 4.2 اختيار الفرع الأساسي وتسمية الفرع الجديد
- **تطبيق الموبايل:** يتفرع من `frontend/mobile`:
  ```powershell
  git checkout frontend/mobile
  git pull origin frontend/mobile
  git checkout -b feature/mobile/issue-12-driver-tracking
  ```
- **لوحة تحكم الإدارة:** يتفرع من `frontend/admin-web`:
  ```powershell
  git checkout frontend/admin-web
  git pull origin frontend/admin-web
  git checkout -b feature/admin-web/issue-18-verification-queue
  ```
- **بوابة مكاتب النقل:** يتفرع من `frontend/office-web`:
  ```powershell
  git checkout frontend/office-web
  git pull origin frontend/office-web
  git checkout -b feature/office-web/issue-22-cargo-manifest
  ```
- **كود الباك إند:** يتم التطوير في مستودع الباك إند المستقل (`hamula-backend`) على فروع الموديولات المعنية (`module/identity`, `module/user-management`, `module/administration`)، وتتم المزامنة إلى المستودع الرئيسي عبر فرع `Hamoola/Backend`.

---

## 5. معايير الجودة والاختبار قبل فتح الـ Pull Request

1. **بناء الحل بنجاح 100%:**
   - للباك إند: `dotnet build Hamoola-Backend/Hamoola.slnx` (0 Errors).
2. **اجتياز جميع الاختبارات الآلية (Unit + Integration + Architecture):**
   - `dotnet test Hamoola-Backend/Hamoola.slnx --no-build` (158/158 اختباراً ناجحاً بنسبة 100%).
3. **الالتزام بمبادئ Clean Architecture وSOLID واجتياز اختبارات المعمارية الآلية.**
4. **توثيق التغييرات والـ Endpoints في Swagger.**
5. **ربط الـ PR بالـ Issue:** تضمين `Fixes #X` في وصف طلب الدمج.

---

## 6. إعداد قواعد بيانات الاختبار المعزولة ومفاتيح التشفير (`user-secrets`)

### عزل قواعد بيانات الاختبار (عدم لمس `hamoola_dev`)
- تُشغَّل اختبارات التكامل على قاعدة `hamoola_test` واختبارات الوحدة على قاعدة `hamoola_unit_tests` (ضمن حاوية `hamoola-dev-pg` على المنفذ `5434`).
- يُمنع منعاً باتاً توجيه أي اختبار إلى `hamoola_dev`، وتوجد حواجز فحص (`EnsureIsolatedTestDatabase` / `EnsureIsolatedUnitDatabase`) ترفض التشغيل تلقائياً إذا احتوى نص الاتصال على `hamoola_dev`.
- لإنشاء القاعدتين وتطبيق الـ Migrations عليهما لأول مرة:
  ```powershell
  docker exec hamoola-dev-pg psql -U postgres -c "CREATE DATABASE hamoola_test;"
  docker exec hamoola-dev-pg psql -U postgres -c "CREATE DATABASE hamoola_unit_tests;"
  ```
  ثم تشغيل تطبيق الـ Migrations (لكل من `IdentityDbContext` و`UserManagementDbContext` و`AdministrationDbContext` على `hamoola_test`، و`UserManagementDbContext` على `hamoola_unit_tests`).
- لتشغيل جميع الاختبارات بعد العزل:
  ```powershell
  dotnet build Hamoola-Backend/Hamoola.slnx --no-restore -p:NuGetAudit=false
  dotnet test Hamoola-Backend/Hamoola.slnx --no-build --no-restore
  ```

### إعداد مفاتيح التشفير والتوقيع عبر `dotnet user-secrets`
- يرفض النظام الإقلاع عند غياب مفاتيح `IdentitySecurity` أو `RegistrationSecurity` أو عدم صلاحية طولها (32 بايت Base64)، ولا يستخدم أي مفاتيح عشوائية صامتة.
- لا تُخزَّن المفاتيح الحقيقية داخل `appsettings*.json` أو Git. في بيئة التطوير المحلية، اضبطها في `Hamoola.API` عبر `dotnet user-secrets`:
  ```powershell
  # مثال لتهيئة المفاتيح محلياً عبر قيم Base64 عشوائية (32 بايت) بدون حفظها في المستودع:
  dotnet user-secrets set "IdentitySecurity:OtpHmacKey" "<BASE64_32_BYTE_KEY>" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "IdentitySecurity:OtpEncryptionKey" "<BASE64_32_BYTE_KEY>" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "IdentitySecurity:OtpKeyVersion" "v1" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "IdentitySecurity:ProvisioningHmacKey" "<BASE64_32_BYTE_KEY>" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "RegistrationSecurity:HmacKey" "<BASE64_32_BYTE_KEY>" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "RegistrationSecurity:EncryptionKey" "<BASE64_32_BYTE_KEY>" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "RegistrationSecurity:KeyVersion" "v1" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  ```

