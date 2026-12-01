# Hamoola Platform — Local Environment Runbook
# دليل التشغيل السريع ومنافذ البيئة المحلية لمنصة حمولة

> **الدور والمسؤولية:** هذا الدليل مرجع سريع للمنافذ وأوامر التشغيل المحلية والفحوصات اليومية.
> - **للإعداد الشامل لأول مرة وDocker والأسرار والترحيلات وFlutter Docker:** راجع [DEVELOPMENT_WORKFLOW.md](../DEVELOPMENT_WORKFLOW.md).
> - **لفهرس التوثيق الكامل:** راجع [docs/README.md](../README.md).

---

## 1. خريطة المنافذ والخدمات المعتمدة (Port Allocation)

| الخدمة (Service) | التقنية (Technology) | المنفذ (Port) | العنوان / الملاحظات |
| :--- | :--- | :---: | :--- |
| **PostgreSQL 18** | PostgreSQL 18 (`postgres:18-alpine`) | `5434` | `localhost:5434` (القواعد: `hamoola_dev`، `hamoola_test`، `hamoola_unit_tests`) |
| **Hamoola.API (Backend)** | ASP.NET Core (`.NET 10`) | `5223` | `http://localhost:5223` • الصحة: `/health` • Swagger (`Development`): `/swagger` |
| **AdminWeb** | React 19 + TypeScript + Vite | `3000` | `http://localhost:3000` (يمرر `/api` تلقائياً إلى `http://localhost:5223` محلياً، أو `http://api:8080` في Docker Compose Dev) |
| **OfficeWeb** | React 19 + TypeScript + Vite | `3001` | `http://localhost:3001` *(المصادقة والتوثيق مرتبطة بالـ API؛ مراحل الأحمال والطلبات ما زالت على `mock-frontend-stage` مؤقتاً)* |
| **Mobile** | Flutter `3.38.2` / Dart `3.10.0` | `8080` (Web) | Emulator: `--dart-define=API_BASE_URL=http://10.0.2.2:5223` • Windows / Web / USB (`adb reverse`): `http://localhost:5223` |

---

## 2. خيارات التشغيل السريع

### الخيار أ — التشغيل عبر Docker (الأسرع للواجهات أو للمنظومة كاملة)
- **PostgreSQL 18 + Backend API فقط:**
  ```powershell
  docker compose -f Hamoola-Backend/docker-compose.yml up -d
  ```
- **أو كامل منظومة التطوير مع Hot Reload (`postgres` + `api` + `admin-web` + `office-web`):**
  ```powershell
  docker compose -f docker-compose.dev.yml up -d --build
  ```
  *(التفاصيل ومتغيرات تخصيص المنافذ وخيار `--profile mobile` لـ Flutter Docker موثقة في [DEVELOPMENT_WORKFLOW.md](../DEVELOPMENT_WORKFLOW.md)).*

### الخيار ب — التشغيل المحلي بالأدوات المثبتة (Local SDKs + Docker Postgres)

1. **تشغيل PostgreSQL 18 وتهيئة الأسرار والترحيلات (عند أول مرة أو بعد سحب Migrations جديدة):**
   ```powershell
   docker compose -f Hamoola-Backend/docker-compose.yml up -d postgres
   powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/setup-dev-secrets.ps1
   powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/apply-migrations.ps1
   ```
2. **تشغيل Backend API (`http://localhost:5223`):**
   ```powershell
   dotnet run --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj --launch-profile http
   ```
3. **تشغيل AdminWeb (`http://localhost:3000`):**
   ```powershell
   cd AdminWeb/hamoola-admin-web
   npm install   # عند أول مرة أو تغير package-lock.json
   npm run dev
   ```
4. **تشغيل OfficeWeb (`http://localhost:3001`):**
   ```powershell
   cd OfficeWeb/hamoola-office-web
   npm install   # عند أول مرة أو تغير package-lock.json
   npm run dev
   ```
5. **تشغيل Mobile (Flutter `3.38.2`):**
   ```powershell
   cd Mobile/hamoola-mobile
   flutter pub get
   flutter run --dart-define=API_BASE_URL=http://10.0.2.2:5223   # Android Emulator
   # أو: flutter run -d windows
   # أو: flutter run -d chrome --web-port 8080
   ```

---

## 3. فحوصات الصحة والاختبار (Health Checks & Tests)

- **فحص صحة الـ API:**
  ```powershell
  Invoke-RestMethod -Uri "http://localhost:5223/health" -Method Get
  Invoke-RestMethod -Uri "http://localhost:5223/api/user-management/account-types" -Method Get
  ```
- **توليد بيانات التطوير الإدارية:** يتم تلقائياً عند إقلاع `Hamoola.API` في بيئة `Development` عبر `DevelopmentIdentityDataSeeder` و`CommercialActivityCatalogSeeder` (راجع [DEVELOPER_CREDENTIALS.md](./DEVELOPER_CREDENTIALS.md)).
- **تشغيل اختبارات Backend الكاملة (على `hamoola_test` و`hamoola_unit_tests` على المنفذ `5434`):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/apply-migrations.ps1 -Database hamoola_test
  powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/apply-migrations.ps1 -Database hamoola_unit_tests -NoBuild
  dotnet build Hamoola-Backend/Hamoola.slnx
  dotnet test Hamoola-Backend/Hamoola.slnx --no-build -- xunit.parallelizeTestCollections=false
  ```
- **اختبارات الويب والموبايل:** راجع أوامر البناء والاختبار المعتمدة في [DEVELOPMENT_WORKFLOW.md](../DEVELOPMENT_WORKFLOW.md#7-أوامر-البناء-والاختبار-المعتمدة-verified-commands).
