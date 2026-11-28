# Hamoola Platform — Contributing Guide (Backend)

دليل المساهمة الموحد لأعضاء الفريق الهندسي ووكلاء الذكاء الاصطناعي لتطوير واختبار ودمج مشاريع الباك إند في منصة **Hamoola** (ضمن فرع `Hamoola/Backend`).

---

## 1. متطلبات بيئة التطوير (Development Setup)

- **Git:** إصدار 2.40+ (مع استخدام `git worktree` للعمل على `Hamoola/Backend`).
- **.NET SDK:** 10.0+ للباك إند (`Hamoola-Backend`).
- **Docker Desktop & PostgreSQL 18:** بيئة التطوير والاختبار المحلية على المنفذ `5434` (راجع [DEVELOPMENT_ENVIRONMENT_AND_DOCKER_STANDARDIZATION.md](docs/DEVELOPMENT_ENVIRONMENT_AND_DOCKER_STANDARDIZATION.md)).
- **Flutter:** 3.24+ لتطبيق الموبايل (`../Mobile/hamoola-mobile`).
- **Node.js:** v20+ مع npm لتطبيقات الويب (`../AdminWeb/hamoola-admin-web` و `../OfficeWeb/hamoola-office-web`).

---

## 2. الاستنساخ والعمل على فرع الباك إند (`git worktree`)

يحتوي المستودع الموحد `HamoolaProject` على كامل الكود المصدري للباك إند والواجهات؛ استنسخه على `main` وافتح الباك إند من Worktree مستقل على فرع `Hamoola/Backend`:

```powershell
git clone https://github.com/hamula-dev-team/HamoolaProject.git D:\None\HamoolaProject
cd D:\None\HamoolaProject
git worktree add D:\None\Hamoola-Worktrees\Backend Hamoola/Backend
```

> [!NOTE]
> العمل داخل `D:\None\Hamoola-Worktrees\Backend` يبقيك دائماً على فرع `Hamoola/Backend` المعزول دون أي تداخل مع فروع الواجهات (انظر [development-workflow.md](../docs/git/development-workflow.md)).

---

## 3. المعيار المعماري الموحد للكود والمجلدات

يخضع أي تطوير لموديول جديد أو ميزة برمجية للمعيار المعماري الموثق في:  
[module-folder-structure-standard.md](../docs/architecture/module-folder-structure-standard.md)

### أهم القواعد للمساهمين:
1. **هيكلية الطبقات الأربع:** (`APIs`, `Application`, `Domain`, `Infrastructure`).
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
- **كود الباك إند:** يتم التطوير داخل `Worktrees/Backend` انطلاقاً من فرع **`Hamoola/Backend`**:
  ```powershell
  git checkout -b feature/backend/issue-30-trip-settlement
  ```
  ثم فتح Pull Request ودمجه إلى **`Hamoola/Backend`**، والعودة لفرع `Hamoola/Backend` بعد الدمج. (التحديث إلى `main` يتم لاحقاً عبر فرع التجميع `release/sync-...`).

---

## 5. معايير الجودة والاختبار قبل فتح الـ Pull Request

1. **بناء الحل بنجاح 100%:**
   - من جذر المستودع: `dotnet build Hamoola-Backend/Hamoola.slnx` (`0 Errors`).
2. **اجتياز الاختبارات الآلية (Unit + Integration + Architecture):**
   - `dotnet test Hamoola-Backend/Hamoola.slnx --no-build`
3. **الالتزام بمبادئ Clean Architecture وSOLID واجتياز اختبارات المعمارية المضمنة داخل مشاريع اختبارات الموديولات.**
4. **توثيق التغييرات والـ Endpoints في Swagger والمرجعيات التقنية المعتمدة.**
5. **ربط الـ PR بالـ Issue:** تضمين `Fixes #X` في وصف طلب الدمج.

---

## 6. إعداد قواعد بيانات التطوير والاختبار ومفاتيح التشفير (`dotnet user-secrets`)

### عزل قواعد بيانات الاختبار (عدم لمس `hamoola_dev`)
- قاعدة بيانات التطوير المحلية هي `hamoola_dev` على PostgreSQL (المنفذ `5434`). لا تتضمن ملفات `appsettings.json` أو `appsettings.Development.json` نص الاتصال `ConnectionStrings:DefaultConnection`، لذا يجب تمريره عبر `dotnet user-secrets` أو متغيرات البيئة (وفي `Identity` يوجد fallback افتراضي إلى `hamoola_dev` عند التطوير المحلي).
- تُشغَّل اختبارات التكامل على قاعدة `hamoola_test` واختبارات الوحدة على قاعدة `hamoola_unit_tests` (ضمن حاوية `hamoola-dev-pg` على المنفذ `5434`).
- يُمنع منعاً باتاً توجيه أي اختبار إلى `hamoola_dev`، وتوجد حواجز فحص (`EnsureIsolatedTestDatabase` و`EnsureIsolatedUnitDatabase`) ترفض التشغيل تلقائياً إذا احتوى نص الاتصال على `hamoola_dev`.
- لإنشاء قواعد الاختبار لأول مرة:
  ```powershell
  docker exec hamoola-dev-pg psql -U postgres -c "CREATE DATABASE hamoola_test;"
  docker exec hamoola-dev-pg psql -U postgres -c "CREATE DATABASE hamoola_unit_tests;"
  ```
- لتشغيل الحل والاختبارات بعد العزل:
  ```powershell
  dotnet build Hamoola-Backend/Hamoola.slnx --no-restore -p:NuGetAudit=false
  dotnet test Hamoola-Backend/Hamoola.slnx --no-build --no-restore
  ```

### إعداد مفاتيح التشفير والتوقيع وإعدادات التشغيل عبر `dotnet user-secrets`
- يرفض النظام الإقلاع عند غياب مفاتيح `IdentitySecurity:*` أو `RegistrationSecurity:*` أو عدم صلاحية طولها (32 بايت Base64)، ولا يستخدم أي مفاتيح عشوائية صامتة لتلك المفاتيح.
- بالنسبة لتوقيع JWT، يقرأ النظام `IdentityTokens:SigningKey` (32 بايت Base64 على الأقل؛ وفي `Development`/`Testing` فقط يولّد مفتاحاً مؤقتاً إذا غاب).
- لا تُخزَّن المفاتيح أو كلمات المرور الحقيقية داخل `appsettings*.json` أو Git. في بيئة التطوير المحلية، اضبطها في `Hamoola.API` عبر `dotnet user-secrets`:
  ```powershell
  dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=<DEV_PG_PASSWORD>;" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "IdentitySecurity:OtpHmacKey" "<BASE64_32_BYTE_KEY>" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "IdentitySecurity:OtpEncryptionKey" "<BASE64_32_BYTE_KEY>" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "IdentitySecurity:OtpKeyVersion" "v1" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "IdentitySecurity:ProvisioningHmacKey" "<BASE64_32_BYTE_KEY>" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "IdentityTokens:SigningKey" "<BASE64_32_BYTE_KEY>" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "RegistrationSecurity:HmacKey" "<BASE64_32_BYTE_KEY>" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "RegistrationSecurity:EncryptionKey" "<BASE64_32_BYTE_KEY>" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "RegistrationSecurity:KeyVersion" "v1" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  dotnet user-secrets set "Storage:RootPath" "<LOCAL_STORAGE_ROOT_PATH>" --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj
  ```
- عند تشغيل `DevelopmentIdentityDataSeeder` في بيئة `Development` لتهيئة الحسابات الإدارية المعرفة في `DevelopmentAdministrativeAccounts` (`Reviewer` و`SuperAdmin`)، تُمرَّر كلمات المرور عبر متغيرات البيئة `HAMOOLA_DEV_REVIEWER_PASS` و`HAMOOLA_DEV_SUPERADMIN_PASS` (أو عبر `DevelopmentAdministrativeAccounts:{Reviewer,SuperAdmin}:DefaultPassword` في `user-secrets`).
