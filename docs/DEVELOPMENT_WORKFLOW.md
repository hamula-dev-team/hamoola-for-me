# دليل بيئة التطوير الموحدة وسير عمل الفريق — Hamoola Development Workflow

هذا هو **المرجع الرسمي الشامل** لفريق تطوير منصة **حمولة (Hamoola)** لإعداد بيئة التطوير المحلية وتشغيل الأنظمة الأربعة عبر Docker، وتطبيق تحديثات قاعدة البيانات، والعمل الآمن على Git وGitHub دون تعارضات أو فقدان للبيانات. *(للوصول إلى خريطة التوثيق الكاملة أو مرجع المنافذ السريع: راجع [فهرس التوثيق المركزي](./README.md) و[LOCAL_RUNBOOK.md](./testing/LOCAL_RUNBOOK.md).)*

> **فلسفة الفريق:** بيئة واحدة بسيطة وواضحة وموحدة للأعضاء الأربعة، دون أدوات DevOps زائدة أو سكربتات معقدة. كل مطور يمتلك حاويات وقاعدة بيانات وملف `.env` ومفاتيح تشفير محلية خاصة بجهازه بالكامل، بينما نشارك الكود وملفات Migrations والإعدادات غير السرية فقط عبر GitHub.

---

## 1. نظرة عامة على بنية البيئة والمنافذ المعتمدة

| المكون | أسلوب التشغيل | المنفذ | العنوان المحلي / الملاحظات |
| :--- | :--- | :---: | :--- |
| **PostgreSQL 18** | داخل Docker (`postgres:18-alpine`) | `5434` | `localhost:5434` (تجنب تعارض المنفذ `5432` على الجهاز؛ قواعد `hamoola_dev`, `hamoola_test`, `hamoola_unit_tests`) |
| **Hamoola.API (.NET 10)** | داخل Docker **أو** محلياً (Visual Studio `F5` / `dotnet run`) | `5223` | `http://localhost:5223` • الفحص: `/health` • Swagger (في Development): `/swagger` |
| **AdminWeb (React + Vite)** | محلياً على جهاز المطور (`npm run dev`) | `3000` | `http://localhost:3000` (يمرر طلبات `/api` تلقائياً إلى `http://localhost:5223`) |
| **OfficeWeb (React + Vite)** | محلياً على جهاز المطور (`npm run dev`) | `3001` | `http://localhost:3001` (يمرر طلبات `/api` إلى `http://localhost:5223`؛ مراجعة الحالة الفعلية أدناه) |
| **Mobile (Flutter)** | محلياً على جهاز المطور (`flutter run`) **أو** حاوية Docker اختيارية (`--profile mobile` للتحليل والاختبار وبناء Android) | — | محاكي Android: `http://10.0.2.2:5223` • Windows / Web / USB (`adb reverse`): `http://localhost:5223` |

> **قواعد عدم التشارك وتوافق التشغيل:**
> - يعمل الجميع إما عبر **Docker Compose** (الموصى به لسرعة التطابق) أو عبر **تشغيل الخدمات محلياً بـ SDKs المثبتة** مع الإبقاء على قواعد البيانات والمنافذ والأسرار معزولة لكل مطور.
> - لا توجد أي مشاركة لحاويات أو قواعد بيانات أو Docker Volumes أو ملفات `.env` أو مفاتيح تشفير بين أجهزة أعضاء الفريق.

---

## 2. المتطلبات الأساسية والإصدارات المعتمدة (Prerequisites & Pinned Versions)

| الأداة / المكون | الإصدار المعتمد | ملف التثبيت في المستودع | ملاحظات التشغيل |
| :--- | :--- | :--- | :--- |
| **Git** | `2.40+` | — | يدعم `git worktree` (اختياري) |
| **Docker Desktop** | الأحدث مع WSL2 (اختياري لمن يفضّل التشغيل المحلي) | `Hamoola-Backend/docker-compose.yml` | يدير `postgres:18-alpine` (والخدمات في المرحلة 2) |
| **PostgreSQL** | **`18` (`postgres:18-alpine`)** | `Hamoola-Backend/docker-compose.yml` | المنفذ المعتمد **`5434`** |
| **.NET SDK** | **`10.0.100+`** (`rollForward: latestFeature`) + `dotnet-ef` (`dotnet tool install -g dotnet-ef`) | `global.json` و`Hamoola-Backend/global.json` | يستهدف `net10.0` في كل مشاريع `Hamoola.slnx` |
| **Node.js & npm** | **`Node.js 22 LTS`** (المتوافق الأدنى `^20.19.0 \|\| >=22.13.0`) + `npm 10+` | `.nvmrc` (`22`) + `engines` في `package.json` | لمشروعي `AdminWeb` و`OfficeWeb` |
| **Flutter & Dart** | **`Flutter 3.38.2`** / **`Dart 3.10.0`** (`>=3.38.0 <4.0.0` / `^3.10.0`) | `Mobile/hamoola-mobile/.fvmrc` و`pubspec.yaml` و`Dockerfile.dev` | يُدار محلياً عبر `FVM` (`fvm use`) أو التثبيت المباشر، أو اختيارياً عبر Docker (`--profile mobile`) |
| **Java JDK & Android SDK** | **`Java JDK 17`** + **Platform `36`** + **Build Tools `36.1.0`** | `Mobile/hamoola-mobile/android/app/build.gradle.kts` و`Dockerfile.dev` | مطلوب لبناء تطبيق Flutter Android عبر Gradle `8.14` / AGP `8.11.1` / Kotlin `2.2.20` (مع NDK `28.2.13676358` المتوافق مع `flutter.ndkVersion`) |

---

## 3. إعداد جهاز مطور جديد من الصفر (First-Time Setup)

> **تذكير:** نفّذ هذه الخطوات مرة واحدة فقط عند تجهيز جهاز جديد.

### الخطوة 1: استنساخ المستودع من GitHub
```powershell
git clone https://github.com/hamula-dev-team/HamoolaProject.git D:\None\HamoolaProject
cd D:\None\HamoolaProject
git fetch origin --all --prune
```

> **ملاحظة حول `git worktree`:** المستودع يستخدم فروعاً معزولة لكل نظام. يُنصح باستخدام `git worktree` إذا كنت ستعمل على أكثر من نظام بالتوازي على نفس الجهاز، لكنه **اختياري** وليس مفروضاً؛ الأهم ألا تبدّل الفروع عشوائياً بين `main` والفرع المعزول داخل نفس المجلد (انظر القسم 10).

### الخطوة 2: إنشاء الأسرار المحلية ومفاتيح التشفير (`setup-dev-secrets`)
من داخل مجلد `Hamoola-Backend/` (على جهازك أو داخل مجلد الباك إند الخاص بك):

```powershell
cd D:\None\HamoolaProject\Hamoola-Backend
powershell -ExecutionPolicy Bypass -File ./scripts/setup-dev-secrets.ps1
```
*(على Linux/macOS: `bash ./scripts/setup-dev-secrets.sh`)*

يقوم السكربت بما يلي:
- إنشاء ملف محلي غير مرفوع لـ Git اسمه `Hamoola-Backend/.env` انطلاقاً من `.env.example`.
- توليد 7 مفاتيح تشفير وتوقيع عشوائية محلية (256-bit Base64) **خاصة بجهازك فقط** إذا لم تكن موجودة، وحفظها في `.env` ومزامنتها في `dotnet user-secrets` لكي يعمل Visual Studio `F5`.
- إعادة استخدام أي مفاتيح محلية موجودة مسبقاً وعدم تدويرها أو استبدالها تلقائياً.

### الخطوة 3: تشغيل قاعدة البيانات PostgreSQL 18 داخل Docker
تأكد أن **Docker Desktop** يعمل، ثم شغّل خدمة `postgres`:

```powershell
docker compose -f Hamoola-Backend/docker-compose.yml up -d postgres
docker compose -f Hamoola-Backend/docker-compose.yml ps
```

عند أول إنشاء لـ Volume فارغ، ينفّذ Docker سكربت `docker/postgres/init-databases.sql` لإنشاء قواعد الاختبار `hamoola_test` و`hamoola_unit_tests` تلقائياً بجانب قاعدة التطوير `hamoola_dev`.

### الخطوة 4: تطبيق ترحيلات قاعدة البيانات (EF Core Migrations)
طبّق جميع الترحيلات (`26` ترحيلاً حالياً عبر 4 موديولات) صراحةً عبر السكربت المعتمد:

```powershell
cd D:\None\HamoolaProject\Hamoola-Backend
powershell -ExecutionPolicy Bypass -File ./scripts/apply-migrations.ps1
```
*(على Linux/macOS: `bash ./scripts/apply-migrations.sh`)*

### الخطوة 5: تشغيل الخدمات التي تحتاجها
- **تشغيل الباك إند مع قاعدة البيانات في Docker (مناسب لمطوري الـ Frontend والـ Mobile):**
  ```powershell
  docker compose -f Hamoola-Backend/docker-compose.yml up -d
  ```
- **أو تشغيل الباك إند من Visual Studio (`F5`) للتطوير والتنقيح (Debugging):**
  أوقف حاوية `api` فقط إن كانت تعمل (`docker compose -f Hamoola-Backend/docker-compose.yml stop api`)، ثم افتح `Hamoola-Backend/Hamoola.slnx` واضغط **F5** على مشروع `Hamoola.API` (profile `http` على المنفذ `5223`).

---

## 4. قواعد الأسرار ومفاتيح التشفير المحلية

تفرض نواة الأمان في الباك إند (`ConfiguredKeyLoader`) وجود مفاتيح 256-bit صالحة ولا تقلع بدونها:
- `IdentitySecurity:OtpHmacKey`
- `IdentitySecurity:OtpEncryptionKey`
- `IdentitySecurity:ProvisioningHmacKey`
- `RegistrationSecurity:HmacKey`
- `RegistrationSecurity:EncryptionKey`
- ولتجنب بطلان التوكنات وروابط الملفات الموقّتة عند إعادة التشغيل: `IdentityTokens:SigningKey` و`DocumentSecurity:PresignedUrlHmacKey`.

**قواعد إلزامية لجميع المطورين:**
1. **لا ترفع `.env` إلى GitHub أبداً** ولا تطبع قيم الأسرار في المحادثات أو التوثيق أو السجلات.
2. **لا تنسخ ملف `.env` أو مفاتيح تشفير زميلك إلى جهازك؛** كل مطور يمتلك مفاتيح لقاعدة بياناته المحلية.
3. **لا تدوّر المفاتيح أو تعِد توليدها تلقائياً** على قاعدة بيانات فيها سجلات مشفرة؛ لأن البيانات المشفرة السابقة (OTP، التسجيل، التوكنات) لن تعد قابلة للقراءة.
4. **إذا أظهر `setup-dev-secrets` تحذير تعارض (`KEY MISMATCH DETECTED`)** بين `.env` و`dotnet user-secrets`: سيتوقف السكربت قبل تعديل أي ملف لحماية بياناتك المشفرة؛ تحقّق يدوياً أي مصدر يطابق قاعدة بياناتك الحالية قبل التوحيد، ولا تستخدم `-ForceRegenerateKeys` إلا عند بدء قاعدة بيانات جديدة تماماً.

---

## 5. تشغيل الأنظمة الأربعة يومياً

### أ. PostgreSQL وBackend API (`Hamoola-Backend`)
- **الخيار 1 — Full Docker (أسهل لمطوري الواجهات والموبايل):**
  ```powershell
  docker compose -f Hamoola-Backend/docker-compose.yml up -d
  ```
  - الرابط: `http://localhost:5223`
  - فحص الصحة: `Invoke-RestMethod http://localhost:5223/health` (النتيجة: `{"status":"Healthy"}`)
  - واجهة Swagger (في `Development`): `http://localhost:5223/swagger`
- **الخيار 2 — Hybrid للتطوير على كود C# (Postgres في Docker + API من Visual Studio / CLI):**
  ```powershell
  docker compose -f Hamoola-Backend/docker-compose.yml up -d postgres
  docker compose -f Hamoola-Backend/docker-compose.yml stop api
  dotnet run --project Hamoola-Backend/Backend/Hamoola.API/Hamoola.API.csproj --launch-profile http
  ```
- **الخيار 3 — تشغيل المنظومة كاملة عبر Docker للتطوير مع Hot Reload (`docker-compose.dev.yml` من جذر المستودع):**
  يشغّل افتراضياً خدمات `postgres` (PG 18) + `api` (`dotnet watch` مع `/artifacts` معزولة عن جهازك) + `admin-web` (`3000`) + `office-web` (`3001`) مع ربط Vite Proxy داخلياً بـ `http://api:8080`. *(خدمة `mobile` معرّفة تحت `profiles: [mobile]` ولا تبدأ تلقائياً في التشغيل الافتراضي.)*
  ```powershell
  # تأكد أولاً من إنشاء الأسرار المحلية ./scripts/setup-dev-secrets.ps1 ثم:
  docker compose -f docker-compose.dev.yml up -d --build
  # لتطبيق الـ Migrations لأول مرة:
  powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/apply-migrations.ps1
  ```
  - يدعم تخصيص اسم البيئة والمنافذ عبر متغيرات البيئة (`COMPOSE_PROJECT_NAME`, `POSTGRES_HOST_PORT`, `API_HOST_PORT`, `BACKEND_DIR`).
  - لإيقافها بدون حذف البيانات: `docker compose -f docker-compose.dev.yml stop`.
- **إيقاف البيئة اليومية بأمان دون فقدان أي بيانات:**
  ```powershell
  docker compose -f Hamoola-Backend/docker-compose.yml stop
  # أو لإزالة الحاويات مع الإبقاء التام على الـ Volumes:
  docker compose -f Hamoola-Backend/docker-compose.yml down
  ```
  > **ممنوع:** لا تستخدم `-v` (`down -v`) في العمل اليومي نهائياً؛ لأنه يحذف `hamoola_pgdata` و`hamoola_storage` وكل بياناتك المحلية!

### ب. لوحة تحكم الإدارة (`AdminWeb`)
```powershell
cd AdminWeb/hamoola-admin-web
npm install      # عند أول مرة أو بعد تغير package-lock.json
npm run dev
```
- يعمل على `http://localhost:3000`.
- ملف `vite.config.ts` يمرّر طلبات `/api` تلقائياً إلى `http://localhost:5223`.
- وفي بيئة `Development`، يسمح الباك إند في `Program.cs` بسياسة CORS محدودة لمصادر التطوير المعتمدة (`http://localhost:3000`, `http://localhost:3001`, `http://localhost:8080` ومكافئات `127.0.0.1`) دون `AllowAnyOrigin`.

### ج. بوابة مكاتب وشركات النقل (`OfficeWeb`)
```powershell
cd OfficeWeb/hamoola-office-web
npm install      # عند أول مرة أو بعد تغير package-lock.json
npm run dev
```
- يعمل على `http://localhost:3001`.
- يمرّر `/api` تلقائياً إلى `http://localhost:5223`.
- **الحالة الفعلية للتكامل في `OfficeWeb`:** شاشات الحساب والمصادقة والتحقق ورفع المستندات (`src/core/api/`) تتصل فعلياً بـ Backend، بينما مراحل الأحمال والطلبات ولوحة المؤشرات ما زالت تعمل عبر طبقة واجهات معزولة (`src/services/api/backendIntegrationBoundary.ts` بوضع `mock-frontend-stage`) لحين إكمال عقودها الرسمية في الباك إند؛ لذا لا تفترض أنها مرتبطة بالـ API في تلك المراحل بعد.

### د. تطبيق الجوال (`Mobile` — Flutter)

يدعم المشروع أسلوبين متكاملين (Hybrid): **التطوير والتشغيل المحلي على جهاز المطور** (لتشغيل المحاكي والأجهزة الحقيقية) **وحاوية Docker اختيارية عبر `--profile mobile`** (لتوحيد بيئة `Flutter 3.38.2` و`Dart 3.10.0` و`JDK 17` و`Android SDK 36` عند التحليل والاختبار وبناء `APK`/`AAB` دون التأثير على بيئة Windows المحلية).

#### 1. التشغيل المحلي (Local Flutter + Emulator / USB / Desktop / Web)
أولاً نزّل الاعتماديات:
```powershell
cd Mobile/hamoola-mobile
flutter pub get
```
ثم شغّل حسب المنصة المستهدفة لأن كل منصة تستخدم عنواناً مختلفاً للوصول إلى الباك إند على `5223`:
- **Android Emulator:** (`10.0.2.2` يشير إلى Host الجهاز من داخل المحاكي)
  ```powershell
  flutter run --dart-define=API_BASE_URL=http://10.0.2.2:5223
  ```
- **Windows Desktop:**
  ```powershell
  flutter run -d windows
  ```
  *(القيمة الافتراضية في `ApiConstants.baseUrl` هي `http://localhost:5223`)*
- **Flutter Web (Chrome) على المنفذ المعتمد `8080`:**
  ```powershell
  flutter run -d chrome --web-port 8080
  ```
- **جهاز Android حقيقي عبر USB (باستخدام `adb reverse`):**
  ```powershell
  adb reverse tcp:5223 tcp:5223
  flutter run
  ```
  *(أو مرّر عنوان الشبكة المحلية LAN: `--dart-define=API_BASE_URL=http://<YOUR_LAN_IP>:5223`)*

> **ملاحظة:** ملف `android/app/src/main/AndroidManifest.xml` يفعّل `android:usesCleartextTraffic="true"`، وإعادة التوجيه `UseHttpsRedirection()` في الباك إند محصورة في غير بيئة `Development` كي لا ينكسر الاتصال المحلي على HTTP `5223`.

#### 2. بيئة Flutter في Docker (اختياري عبر `--profile mobile`)
خدمة `mobile` معرّفة في `docker-compose.dev.yml` تحت `profiles: [mobile]` ولا تبدأ إطلاقاً عند التشغيل الافتراضي (`postgres`, `api`, `admin-web`, `office-web`).

- **آلية العزل التام عن جهاز المطور:**
  - يُركّب مجلد Flutter داخل الحاوية للقراءة فقط (`/src:ro`)، وتُزامَن الملفات عبر `rsync` إلى المجلد المعزول `/app` (داخل volume `dev_mobile_workspace`) مع استثناء `.dart_tool/` و`build/` و`android/.gradle/` و`android/local.properties` و`android/key.properties` و`.flutter-plugins*` وملفات `.env`/`.env.*` ومفاتيح وشهادات التوقيع (`.keystore`, `.jks`, `.pfx`, `.p12`, `.key`, `.pem`) ومجلدات وملفات IDE (`.idea`, `.vscode`, `*.iml`).
  - يولّد الـ entrypoint ملف `/app/android/local.properties` بمسارات Linux داخل الحاوية فقط، ولا يلمس `android/local.properties` أو كاش Windows إطلاقاً.
  - تُحفظ كاشات Docker في 6 volumes مستقلة خاصة بهذه الخدمة: `dev_mobile_workspace` و`dev_mobile_pub_cache` و`dev_mobile_gradle_home` و`dev_mobile_dart_tool` و`dev_mobile_build` و`dev_mobile_android_gradle`.
- **العمل من `git worktree` (مثل فرع `frontend/mobile`):**
  بشكل افتراضي تستخدم الخدمة `./Mobile/hamoola-mobile`. إذا كنت تطور داخل `git worktree` معزول، حدّد `MOBILE_DIR` قبل التشغيل:
  ```powershell
  $env:MOBILE_DIR = "D:\None\Hamoola-Worktrees\Mobile\Mobile\hamoola-mobile"
  ```
- **بناء الحاوية وتشغيل أوامر التحليل والاختبار والبناء:**
  ```powershell
  # بناء صورة Flutter (مرة واحدة أو عند تحديث Dockerfile.dev):
  docker compose -f docker-compose.dev.yml --profile mobile build mobile

  # تنزيل الحزم والتحليل والاختبار داخل الحاوية:
  docker compose -f docker-compose.dev.yml --profile mobile run --rm mobile flutter pub get
  docker compose -f docker-compose.dev.yml --profile mobile run --rm mobile flutter analyze --no-pub
  docker compose -f docker-compose.dev.yml --profile mobile run --rm mobile flutter test --no-pub

  # بناء Release APK وAndroid App Bundle (AAB):
  docker compose -f docker-compose.dev.yml --profile mobile run --rm mobile flutter build apk --release --dart-define=API_BASE_URL=http://10.0.2.2:5223
  docker compose -f docker-compose.dev.yml --profile mobile run --rm mobile flutter build appbundle --release --dart-define=API_BASE_URL=http://10.0.2.2:5223
  ```
  - **مكان النواتج واستخراجها (دون إبقاء الحاوية قيد التشغيل):**
    - مسار النواتج داخل حجم الحاوية الدائم (`dev_mobile_build`):
      - `APK`: `/app/build/app/outputs/flutter-apk/app-release.apk`
      - `AAB`: `/app/build/app/outputs/bundle/release/app-release.aab`
    - **مجلد الإخراج المتوقع على جهازك:** يُنصح بالاستخراج إلى مجلد مخصص متجاهَل في Git مثل `.\tmp\mobile-artifacts` (في جذر المستودع) لتفادي الكتابة فوق أي ملفات غير ذات صلة أو تلويث `git status`؛ ولا تُحذف نواتج البناء داخل `dev_mobile_build` بعد الاستخراج.
    - **إذا كنت تستخدم Worktree عبر `MOBILE_DIR`:** أبقِ `MOBILE_DIR` مضبوطاً بالمسار نفسه في نفس الجلسة (مثلاً `$env:MOBILE_DIR = "..\Hamoola-Worktrees\Mobile\Mobile\hamoola-mobile"` في PowerShell أو `export MOBILE_DIR="../Hamoola-Worktrees/Mobile/Mobile/hamoola-mobile"` في Git Bash).
    - **على Windows PowerShell (من جذر المستودع):**
      ```powershell
      New-Item -ItemType Directory -Force -Path .\tmp\mobile-artifacts | Out-Null

      # استخراج Release APK
      docker compose -f docker-compose.dev.yml --profile mobile run --rm -v "${PWD}\tmp\mobile-artifacts:/out" mobile cp /app/build/app/outputs/flutter-apk/app-release.apk /out/app-release.apk

      # استخراج Release AAB
      docker compose -f docker-compose.dev.yml --profile mobile run --rm -v "${PWD}\tmp\mobile-artifacts:/out" mobile cp /app/build/app/outputs/bundle/release/app-release.aab /out/app-release.aab
      ```
    - **على Git Bash (من جذر المستودع — مع `MSYS_NO_PATHCONV=1` لمنع تحويل مسارات Linux مثل `/out` و`/app/...`):**
      ```bash
      mkdir -p ./tmp/mobile-artifacts

      # استخراج Release APK
      MSYS_NO_PATHCONV=1 docker compose -f docker-compose.dev.yml --profile mobile run --rm -v "$(pwd -W)/tmp/mobile-artifacts:/out" mobile cp /app/build/app/outputs/flutter-apk/app-release.apk /out/app-release.apk

      # استخراج Release AAB
      MSYS_NO_PATHCONV=1 docker compose -f docker-compose.dev.yml --profile mobile run --rm -v "$(pwd -W)/tmp/mobile-artifacts:/out" mobile cp /app/build/app/outputs/bundle/release/app-release.aab /out/app-release.aab
      ```
- **ضبط `API_BASE_URL` مع بيئة Docker:**
  - بناء `APK`/`AAB` لتشغيله لاحقاً على Android Emulator في المضيف: `--dart-define=API_BASE_URL=http://10.0.2.2:5223`
  - الوصول إلى الباك إند من داخل شبكة المضيف أو عند توجيه أدوات داخلية: `--dart-define=API_BASE_URL=http://host.docker.internal:5223`
  - جهاز Android حقيقي: `--dart-define=API_BASE_URL=http://localhost:5223` (مع `adb reverse tcp:5223 tcp:5223` على المضيف) أو `--dart-define=API_BASE_URL=http://<YOUR_LAN_IP>:5223`
- **ضبط موارد الحاوية وGradle:**
  - `MOBILE_MEM_LIMIT` (افتراضياً `6g`) و`MOBILE_CPUS` (افتراضياً `4`).
  - `MOBILE_GRADLE_JVMARGS` (افتراضياً `-Xmx3g -XX:MaxMetaspaceSize=1g -XX:ReservedCodeCacheSize=512m -XX:+HeapDumpOnOutOfMemoryError`): يطبَّق تلقائياً داخل `/app/android/gradle.properties` في الحاوية مع `org.gradle.daemon=false` لتجنب استنفاد ذاكرة Docker Desktop (`-Xmx8G` على المضيف يبقى كما هو للمطورين ذوي الذاكرة الأكبر).
- **قيود المحاكي وADB وخطط التحسين المستقبلية:**
  - لا تحتوي صورة Docker على محاكي Android أو صور نظام أو تعريض منفذ ADB (`5037`)، لذا يبقى تشغيل المحاكي و`flutter run` على الجهاز المضيف؛ ويمكن مستقبلاً دراسة ربط Host ADB اختيارياً إذا احتاج الفريق تثبيت APK مباشرة من الحاوية.
- **ملاحظة أمنية حول أسرار التوقيع وFirebase:**
  - يستبعد `Mobile/hamoola-mobile/.dockerignore` أي ملفات `.keystore` و`.jks` و`key.properties` و`.env*` و`.pfx`/`.p12`/`.key`/`.pem` من سياق البناء، ولا تُضمَّن أي مفاتيح توقيع أو أسرار في صورة Docker.
  - ملف `Mobile/hamoola-mobile/android/app/google-services.json` متتبَّع حالياً في Git لأنه إعداد عميل Firebase المطلوب لبناء Gradle (`com.google.gms.google-services`)، ويُنصح بمراجعته وتفصيله بين بيئات `Development`/`Staging`/`Production` قبل نشر الإنتاج.

---

## 6. قواعد قاعدة البيانات والـ EF Core Migrations

1. قاعدة التطوير اليومية هي **`hamoola_dev`**، وقواعد الاختبار المعزولة هي **`hamoola_test`** و**`hamoola_unit_tests`** (جميعها على المنفذ **`5434`**).
2. تحتوي الاختبارات على حواجز حماية صريحة (`EnsureIsolatedTestDatabase` و`EnsureIsolatedUnitDatabase`) ترفض التشغيل تلقائياً إذا وُجّهت إلى `hamoola_dev`.
3. **عدد الترحيلات الفعلي الموجود حالياً في المستودع (`26` migration):**
   - `Identity` (`identity` schema): **4** migrations
   - `UserManagement` (`user_management` schema): **13** migrations
   - `Administration` (`administration` schema): **8** migrations
   - `TransportResources` (`transport_resources` schema): **1** migration
4. **قواعد إنشاء وتطبيق Migrations:**
   - **قبل إنشاء أي Migration جديدة:** اسحب آخر تحديثات فرع `Hamoola/Backend` أولاً وتأكد من الترتيب.
   - **لا تعدّل أو تحذف Migration سبق رفعها إلى GitHub.** أنشئ Migration جديدة للتصحيح إن لزم.
   - **عند وصول Migration جديدة من زميل:** طبّقها صراحةً بأمر `./scripts/apply-migrations.ps1` (التطبيق التلقائي عند Startup غير معتمد).
   - **لا تشارك قاعدة البيانات** بين المطورين، ولا تحذف قاعدة بياناتك المحلية عند أي خطأ قبل تشخيص السبب.

---

## 7. أوامر البناء والاختبار المعتمدة (Verified Commands)

### Backend (.NET 10 — يتطلب تشغيل Docker Postgres على `5434` وتطبيق الترحيلات على قواعد الاختبار)
```powershell
# مرة واحدة على الجهاز الجديد أو بعد كل Migration جديدة:
powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/apply-migrations.ps1 -Database hamoola_test
powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/apply-migrations.ps1 -Database hamoola_unit_tests -NoBuild

dotnet build Hamoola-Backend/Hamoola.slnx
dotnet test Hamoola-Backend/Hamoola.slnx --no-build -- xunit.parallelizeTestCollections=false
```
*(في بيئة offline تماماً، يمكن تمرير `-p:NuGetAudit=false` أثناء البناء لتفادي تحذير NU1900. وتمرير `xunit.parallelizeTestCollections=false` يمنع تضارب البذور الأولية عند تشغيل اختبارات التكامل بالتوازي على `hamoola_test`.)*

### AdminWeb (React + TypeScript + Playwright)
```powershell
cd AdminWeb/hamoola-admin-web
npm run build         # tsc -b && vite build
npm run test:e2e      # playwright test (يتطلب متصفح Chromium من Playwright وقاعدة/باك إند شغالين أو يبدأ الخوادم حسب playwright.config.ts)
```

### OfficeWeb (React + TypeScript + Playwright)
```powershell
cd OfficeWeb/hamoola-office-web
npm run build         # tsc -b && vite build
npm run test:e2e      # playwright test
```

### Mobile (Flutter)
**محلياً (Windows):**
```powershell
cd Mobile/hamoola-mobile
flutter analyze --no-pub
flutter test --no-pub
```
**اختيارياً عبر Docker (`--profile mobile`):**
```powershell
docker compose -f docker-compose.dev.yml --profile mobile run --rm mobile bash -lc "flutter pub get && flutter analyze --no-pub && flutter test --no-pub"
docker compose -f docker-compose.dev.yml --profile mobile run --rm mobile flutter build apk --release --dart-define=API_BASE_URL=http://10.0.2.2:5223
docker compose -f docker-compose.dev.yml --profile mobile run --rm mobile flutter build appbundle --release --dart-define=API_BASE_URL=http://10.0.2.2:5223
```

---

## 8. استراتيجية Git وإدارة الفروع (Git Workflow)

يحافظ الفريق على **الفروع الستة الدائمة** المعزولة كما يلي (انظر أيضاً [branching-strategy.md](./git/branching-strategy.md) و[development-workflow.md](./git/development-workflow.md)):

| الفرع الدائم | محتواه المعزول | لمن مخصص |
| :--- | :--- | :--- |
| **`main`** | كل أنظمة المنصة + `docs/` + `scripts/` | النسخة المجمعة المستقرة (لا يُرفع عليها Commit مباشر) |
| **`Hamoola/Backend`** | `Hamoola-Backend/` + وثائق المعمارية والباك إند | مطورو الباك إند |
| **`frontend/admin-web`** | `AdminWeb/` + وثائق بوابة الإدارة | مطورو لوحة الإدارة |
| **`frontend/office-web`** | `OfficeWeb/` + وثائق بوابة النقل | مطورو بوابة مكاتب النقل |
| **`frontend/mobile`** | `Mobile/` + وثائق الموبايل | مطورو Flutter |
| **`docs/backend-decisions-scenarios`** | `backend-decisions-scenarios/` | قرارات الأعمال وسيناريوهات الفاعلين |

### قواعد العمل على الفروع
1. **كل فرع معزول يحوي مجلده فقط:** لذلك يُمنع `git checkout` المباشر بين `main` والفرع المعزول داخل نفس المجلد إذا كانت لديك تعديلات أو حتى لا يحذف Git مجلدات بقية الأنظمة من أمام المحرر.
2. **خياران آمنان للعمل:**
   - **إذا كنت تعمل على نظام واحد فقط:** استنسخ المستودع على فرع نظامك أو اعمل عليه داخل مجلد مستقل بدون التبديل إلى `main` في نفس المجلد.
   - **إذا كنت تعمل على أكثر من نظام (اختياري):** استخدم `git worktree` (مثل `D:\None\Hamoola-Worktrees\Backend` لـ `Hamoola/Backend`). ليس مفروضاً على من لا يحتاجه.
3. **فروع الميزات (Feature Branches):** أنشئ فرع ميزة مثل `feature/backend/issue-30-trip-settlement` من فرع نظامك (`Hamoola/Backend` مثلاً)، ثم افتح **Pull Request** نحو فرع النظام نفسه (وليس `main`).
4. **مزامنة `main`:** لا يُدمج أي فرع معزول في `main` بأمر `git merge` مباشر؛ تتم المزامنة حصراً عبر سكربت `scripts/prepare-main-release.ps1` الذي يجمع التغييرات في فرع `release/sync-...` ويُرفع عبر PR إلى `main`.

---

## 9. المطور الحالي: الحفاظ على التعديلات المحلية ومزامنتها ورفعها

هذا القسم مخصص للمطور الذي يملك نسخة من المشروع وأجرى تعديلات محلية لم يرفعها بعد، ويريد حمايتها وجلب تحديثات فريقه ثم رفع عمله بأمان إلى GitHub.

### 9.1 فحص حالة المشروع قبل أي إجراء
نفّذ هذه الأوامر الخمسة قبل لمس أي فرع أو عمل Pull:

```bash
git status
git branch --show-current
git remote -v
git diff
git diff --staged
```

ماذا تكشف لك هذه الأوامر:
- **`git branch --show-current`:** يخبرك بالضبط على أي فرع أنت الآن (مثلاً `main` أو `Hamoola/Backend` أو `feature/...`).
- **`git remote -v`:** يؤكد أن `origin` يشير إلى مستودع GitHub الرسمي (`hamula-dev-team/HamoolaProject`).
- **`git status`:** يصنف ملفاتك إلى:
  - *Changes to be committed* ← التعديلات الموجودة في **Staging** (جاهزة للـ Commit القادم).
  - *Changes not staged for commit* ← **ملفات معدلة (`modified`) أو محذوفة (`deleted`)** لم تدخل Staging بعد.
  - *Untracked files* ← **ملفات جديدة** أنشأتها ولم يتتبعها Git بعد (تأكد ألا يظهر `.env` هنا — يجب أن يظل مخفياً بواسطة `.gitignore`).
- **`git diff`:** يعرض سطراً بسطر التعديلات التي لم تدخل Staging بعد.
- **`git diff --staged`:** يعرض التعديلات التي أضفتها إلى Staging فعلاً بانتظار الـ Commit.

### 9.2 تحديد مكان العمل الصحيح (وإذا كنت بالخطأ على `main`)
تأكد أنك على فرع النظام المناسب أو على Feature Branch متفرع منه — وليس على `main` مباشرة.

**الحالة الخاصة المهمة:** إذا اكتشفت في `git branch --show-current` أنك عدّلت ملفاتك وأنت ما زلت واقفاً على **`main`** ولم تنفذ Commit بعد:
- **لا تنفّذ** `git checkout Hamoola/Backend` مباشرة من داخل نفس المجلد، لأن `Hamoola/Backend` فرع معزول يختلف هيكله عن `main` (لا يحوي `AdminWeb`/`OfficeWeb`/`Mobile`) وقد يرفض التبديل أو يربك ملفاتك!
- **الحل الآمن:** أنشئ Feature Branch مؤقتاً من موقعك لحماية تعديلاتك في Commit محلي أولاً، أو انقل تعديلاتك (عبر patch / نسخ الملفات المعدلة) إلى Worktree أو مجلد فرع النظام المناسب:
  1. إذا كانت تعديلاتك تخص نظاماً واحداً وأنت في `main`:
     ```bash
     # احفظ نسخة آمنة في فرع محلي من main مؤقتاً حتى لا يضيع أي سطر
     git checkout -b wip/my-local-backup
     git add <المسارات-المعدلة-المقصودة-فقط>
     git commit -m "wip: save local changes safely before moving to target subsystem branch"
     ```
     *(بعد ذلك يمكنك تطبيق نفس التعديلات بـ `git checkout wip/my-local-backup -- <files>` أو `cherry-pick` داخل Worktree الخاص بالنظام المستهدف مثل `Hamoola/Backend` دون أي فقدان!).*

### 9.3 حماية العمل المحلي (الفرق بين Uncommitted / Local Commit / Pushed)
- **تغييرات غير محفوظة (`Working Tree / Uncommitted`):** موجودة على القرص فقط؛ أي أمر دمج أو تبديل خاطئ قد يتعطل أو يتعارض معها.
- **تغييرات محفوظة في Commit محلياً (`Local Commit`):** مسجلة في تاريخ Git على جهازك، ويمكن الرجوع إليها دائماً حتى لو فشلت عملية Rebase.
- **تغييرات مرفوعة على GitHub (`Pushed`):** محفوظة على الخادم وبإمكان فريقك مراجعتها عبر Pull Request.

**متى تستخدم `commit` ومتى تستخدم `stash`؟**
- استخدم **`commit`** على Feature Branch دائماً عندما يكتمل جزء منطقي أو قبل سحب/تبديل الفروع، لأن الـ Commit له رسالة وتاريخ ولا يُنسى.
- استخدم **`git stash push -u -m "wip-..."`** فقط للتوقف المؤقت السريع (تعديل غير مكتمل وتريد سحب تحديث سريع على نفس الفرع)، ثم استعده فور الانتهاء بـ `git stash pop`.

### 9.4 حفظ التعديلات ورفعها إلى GitHub بالتسلسل

نفّذ هذه الخطوات بالترتيب من داخل مجلد/Worktree فرع النظام الصحيح (مثال لفرع الباك إند `Hamoola/Backend` — استبدل الاسم حسب نظامك: `frontend/admin-web` أو `frontend/office-web` أو `frontend/mobile`):

1. **إنشاء Feature Branch من فرع النظام الأساسي:**
   ```bash
   git checkout -b feature/backend/issue-42-short-description
   ```
2. **مراجعة التعديلات قبل الإضافة:**
   ```bash
   git status
   git diff
   ```
3. **إضافة الملفات المقصودة فقط إلى Staging (وتأكد من استبعاد أي أسرار أو ملفات مؤقتة):**
   ```bash
   git add <path1> <path2>
   # أو لإضافة كل ملفات النظام المعدلة بعد التحقق من git status:
   # git add Hamoola-Backend/
   ```
4. **مراجعة Staged Changes والتحقق من خلوها من `.env` أو مفاتيح:**
   ```bash
   git diff --staged --stat
   git diff --staged
   ```
5. **إنشاء Commit وفق Convention الفريق (`type(scope): summary (Fixes #X)`):**
   ```bash
   git commit -m "feat(identity): enforce local setup check (Fixes #42)"
   ```
6. **جلب آخر تحديثات Remote من GitHub:**
   ```bash
   git fetch origin
   ```
7. **مزامنة Feature Branch مع آخر نسخة من فرع النظام الأساسي:**
   ```bash
   git rebase origin/Hamoola/Backend
   ```
8. **حل التعارضات إن وجدت** (انظر القسم `9.5` أدناه)، ثم شغّل البناء والاختبارات (`dotnet build` و`dotnet test` أو `npm run build` أو `flutter test`) للتأكد أن الدمج سليم 100%.
9. **رفع Feature Branch إلى GitHub:**
   ```bash
   git push -u origin feature/backend/issue-42-short-description
   ```
10. **إنشاء Pull Request على GitHub:**
    - اجعل **`base`** هو فرع النظام الصحيح (`Hamoola/Backend` أو `frontend/admin-web` أو `frontend/office-web` أو `frontend/mobile`) — **وليس `main`**.
    - اجعل **`compare`** هو فرع الميزة (`feature/...`).
11. **التأكد أن التعديلات وصلت فعلاً إلى GitHub:**
    ```bash
    git ls-remote origin feature/backend/issue-42-short-description
    git log -1 --oneline origin/feature/backend/issue-42-short-description
    ```
    أو افتح صفحة الـ Pull Request في GitHub وتحقق من تبويب **Files changed**.

### 9.5 التعامل مع Merge Conflicts (دون فقدان عمل زميلك)
إذا توقف `git rebase` وظهرت رسالة `CONFLICT (content): Merge conflict in ...`:

1. **حدّد الملفات المتعارضة:**
   ```bash
   git status
   ```
   ستظهر تحت قسم *Unmerged paths*.
2. **افتح الملف المتعارض** وابحث عن العلامات:
   - `<<<<<<< HEAD` (ما هو موجود في الفرع الأساسي / عمل زميلك عند إعادة تطبيق rebase)
   - `=======`
   - `>>>>>>> ...` (تعديلك الذي يُعاد تطبيقه)
3. **راجع كلا الجزأين** واحتفظ بالتغييرات الصحيحة من الجانبين دون حذف عمل زميلك، ثم احذف أسطر `<<<<<<<` و`=======` و`>>>>>>>` بالكامل.
4. **تأكد أن الملف يبني وينجح في الاختبار** قبل المتابعة، ثم أضفه وأكمل Rebase:
   ```bash
   git add <الملف-الذي-تم-حله>
   git rebase --continue
   ```
5. **إذا تعقدت الأمور وأردت التراجع الآمن للحالة التي كنت عليها قبل `rebase`:**
   ```bash
   git rebase --abort
   ```
   *(هذا يعيد الفرع كما كان تماماً قبل البدء في `rebase` دون حذف أي Commit محلي).*

### 9.6 محاذير إلزامية
- **تجنب هذه الأوامر كإجراء روتيني — لأنها تمسح عملك المحلي نهائياً ولا يمكن التراجع عنها بسهولة:**
  ```bash
  git reset --hard
  git clean -fd
  ```
  لا تستخدم أياً منهما دون فحص `git status` و`git diff` وفهم الأثر بالكامل.
- **ممنوع وضع `.env`** أو كلمات المرور أو مفاتيح `.pfx` / `.pem` / `.key` داخل أي Commit.
- **ممنوع `git push --force`** على الفروع الرئيسية الدائمة.

---

## 10. المطور الجديد أو الحالي: جلب تحديثات الفريق والتحقق من سلامة بيئة التطوير

هذا القسم مخصص لأي عضو في الفريق يريد جلب التحديثات التي رفعها بقية الأعضاء إلى GitHub، ثم التأكد من أن قاعدة البيانات والباك إند والواجهات تعمل لديه بسلام.

### 10.1 التحقق من الحالة الحالية قبل الجلب
```bash
git status
git branch --show-current
git remote -v
```
السبب: قبل سحب أي تحديث، يجب التأكد أنك تقف على الفرع الصحيح وأن `Working Tree` نظيف ولا يحتوي تعديلات غير محفوظة قد تتعطل عند الجلب.

### 10.2 جلب معلومات التحديثات من GitHub (بدون تغيير ملفاتك)
```bash
git fetch origin
```
أمر `fetch` ينزّل معلومات الـ Commits الجديدة في `origin` للمقارنة فقط دون المساس بملفاتك المحلية.

### 10.3 تحديث فرع النظام الصحيح بأمان
نفّذ هذا الأمر مع استبدال `<branch-name>` بفرعك الفعلي (مثل `Hamoola/Backend` أو `frontend/admin-web` أو `frontend/office-web` أو `frontend/mobile` — ولا تنفذ السحب من `main` وأنت داخل فرع معزول):

```bash
git pull --ff-only origin <branch-name>
```

- **متى يكون `--ff-only` مناسباً:** عندما لا توجد لديك Commits محلية متفرعة لم تُرفع بعد؛ فيتقدم الفرع بسلاسة بدون إنشاء دمج عشوائي.
- **ماذا تفعل إذا رفض Git التحديث (`Not possible to fast-forward`)؟**
  معناه أنك أنشأت Commit محلياً يختلف عن مسار `origin/<branch-name>`. عندها:
  - انقل تعديلك إلى Feature Branch: `git checkout -b feature/<area>/my-work` ثم أعد الفرع الأساسي ليتطابق مع `origin` بأمان، أو استخدم `git pull --rebase origin <branch-name>` إذا كنت تقصد العمل مباشرة فوق آخر تحديث.

### 10.4 إذا أظهر `git status` أن لديك تعديلات محلية لم تُحفظ بعد
**لا تنفّذ `git pull` مباشرة.** احمِ تعديلاتك أولاً بأحد طريقتين:
- **الطريقة الأفضل (Commit في Feature Branch):**
  ```bash
  git checkout -b feature/<area>/issue-X-work
  git add <files>
  git commit -m "wip: save local progress"
  ```
- **أو الحفظ المؤقت (Stash) ثم الاسترجاع بعد التحديث:**
  ```bash
  git stash push -u -m "wip-before-pull"
  git pull --ff-only origin <branch-name>
  git stash pop
  ```

### 10.5 تحديث قاعدة البيانات والباك إند بعد جلب التحديثات
> **الفرق الجوهري:** `git pull` يحدّث **ملفات الكود وملفات الترحيل (Migrations)** على القرص فقط، لكنه **لا يغيّر هيكل الجداول (Schema) داخل PostgreSQL**. التطبيق لا ينفذ Migrations تلقائياً عند التشغيل وفق السياسة المعتمدة.

1. تأكد من أن Docker Desktop يعمل.
2. شغّل الحاويات اليومية:
   ```powershell
   docker compose -f Hamoola-Backend/docker-compose.yml up -d
   ```
3. تحقق من حالة الحاويات:
   ```powershell
   docker compose -f Hamoola-Backend/docker-compose.yml ps
   ```
4. تحقق عبر `git log -n 5 --stat` هل أضاف التحديث ملفات جديدة داخل `*/Migrations/`.
5. إذا وُجدت Migrations جديدة (أو عند الشك)، طبّقها صراحةً دون حذف قاعدة البيانات أو الـ Volume:
   ```powershell
   powershell -ExecutionPolicy Bypass -File Hamoola-Backend/scripts/apply-migrations.ps1
   ```
   *(ممنوع تماماً حذف قاعدة البيانات أو الـ Volume كوسيلة للحصول على التحديثات!)*

### 10.6 متى تعيد بناء حاوية API (`--build`) ومتى يكفي التشغيل العادي؟
- **لا تحتاج `--build`** إذا جلب التحديث تغييرات في Frontend أو Docs أو Migrations طبقتها وتستخدم Visual Studio `F5` (لأن `F5` يبني الكود محلياً).
- **تحتاج `--build`** إذا كنت تشغّل **Backend API داخل Docker Container** وتغيّر كود C# في `Hamoola-Backend/`:
  ```powershell
  docker compose -f Hamoola-Backend/docker-compose.yml up -d --build api
  ```
- **ممنوع:** لا تستخدم `docker compose down -v` لإعادة البناء؛ `--build` يحدّث حاوية `api` فقط مع الحفاظ على `hamoola_pgdata` و`hamoola_storage`.

### 10.7 قائمة التحقق من عمل بيئة المطور (Verification Checklist)

مرّ على هذه النقاط بعد تجهيز البيئة أو سحب تحديثات كبيرة:

- [ ] Docker Desktop وDocker Daemon يعملان (`docker info`).
- [ ] حاوية PostgreSQL تعمل بحالة `healthy` (`docker compose -f Hamoola-Backend/docker-compose.yml ps`).
- [ ] PostgreSQL يستجيب على المنفذ `5434` (`Test-NetConnection localhost -Port 5434`).
- [ ] قواعد البيانات الثلاث موجودة: `hamoola_dev`, `hamoola_test`, `hamoola_unit_tests`.
- [ ] جميع EF Core Migrations مطبقة عبر `./scripts/apply-migrations.ps1`.
- [ ] Backend API يبدأ دون أخطاء (`docker compose ... ps` أو Visual Studio `F5`).
- [ ] رابط الفحص يعمل: `GET http://localhost:5223/health` يعيد `200 OK` (`{"status":"Healthy"}`).
- [ ] واجهة Swagger تفتح في `Development`: `http://localhost:5223/swagger`.
- [ ] AdminWeb يبدأ على `http://localhost:3000` ويتصل بنجاح بالـ API عبر `/api`.
- [ ] OfficeWeb يبدأ على `http://localhost:3001` ويتصل بنجاح في شاشات المصادقة/الحساب (مع الانتباه إلى أن مراحل الطلبات/الأحمال ما زالت على Mock Adapters محلياً).
- [ ] Flutter يعمل بالعنوان الصحيح للمنصة (`10.0.2.2:5223` للمحاكي، `localhost:5223` لـ Windows/Web/USB مع `adb reverse`).
- [ ] الاختبارات المتاحة تنجح (`dotnet test`, `npm run build`, `flutter analyze`, `flutter test`).
- [ ] الفرع الحالي في Git (`git branch --show-current`) هو الفرع الصحيح للنظام الذي تعمل عليه.
- [ ] `git status` نظيف ولا يحتوي تغييرات عرضية أو ملفات أسرار.

### 10.8 التشخيص المرتب عند فشل التحقق (Diagnose Before Touching Data)

> **قاعدة ذهبية:** اتّبع جدول التشخيص هذا خطوة بخطوة ولا تحذف أي قاعدة بيانات أو Volume أبداً قبل تحديد السبب الفعلي.

| المشكلة | ما يجب فحصه أولاً | الخطوة العملية الأولى |
| :--- | :--- | :--- |
| **Docker لا يعمل** | Docker Desktop وWSL 2 وخدمة `com.docker.service` | افتح Docker Desktop وانتظر تحوّل الحالة إلى خضراء (`docker info`) |
| **PostgreSQL لا يتصل** | حالة الحاوية، المنفذ `5434`، نص الاتصال | `docker compose -f Hamoola-Backend/docker-compose.yml ps` وفحص `logs postgres` و`POSTGRES_HOST_PORT` |
| **API لا يبدأ** | Docker logs، مفاتيح التشفير، نص الاتصال | `docker compose -f Hamoola-Backend/docker-compose.yml logs api` والتحقق من `setup-dev-secrets.ps1` |
| **فشل فك التشفير (Cryptographic / HMAC error)** | تطابق مفاتيح التشفير المحلية | تأكد من أن `.env` و`dotnet user-secrets` يملكان نفس المفاتيح المرتبطة بقاعدة البيانات المحلية |
| **فشل Migration** | حالة قاعدة البيانات وسجل `__EFMigrationsHistory` | اقرأ الخطأ الفعلي من `apply-migrations.ps1` ولا تحذف DB؛ تحقق أي موديول فشل وحالته |
| **Frontend لا يتصل بالـ API** | `vite.config.ts`، سياسة `CORS` في `Program.cs`، منفذ `5223` | تأكد أن Backend يعمل على `http://localhost:5223` وأن المنفذ `3000`/`3001` يمرّر `/api` |
| **Flutter لا يتصل** | `API_BASE_URL` والمنصة المستهدفة | Android Emulator يحتاج `--dart-define=API_BASE_URL=http://10.0.2.2:5223`؛ USB يحتاج `adb reverse tcp:5223 tcp:5223` |
| **Git يرفض Pull** | `git status`، الفرع الحالي، Commits المحلية | افحص `git status` واحفظ تعديلاتك في Feature Branch أو Stash قبل السحب |
| **الاختبارات تفشل** | قاعدة `hamoola_test` / `hamoola_unit_tests` على `5434` | تأكد من تشغيل `postgres` على `5434` وأن القاعدتين موجودتان عبر `init-databases.sql` |

---

## 11. النسخ الاحتياطي واستعادة البيانات (Backup & Restore)

قبل تنفيذ أي نسخة احتياطية أو استعادة، **لا تفترض أسماء Volumes؛ افحصها أولاً** على جهازك:

```powershell
docker compose -f Hamoola-Backend/docker-compose.yml ps
docker volume ls
```
*(في الوضع الاعتيادي للمشروع `name: hamoola-backend`، تكون الـ Volumes عادةً `hamoola-backend_hamoola_pgdata` و`hamoola-backend_hamoola_storage` — تحقق من اسمها الدقيق من مخرجات `docker volume ls`).*

### أ. النسخ الاحتياطي لقاعدة بيانات PostgreSQL
نسخ جميع القواعد (`hamoola_dev`, `hamoola_test`, `hamoola_unit_tests`) مع الصلاحيات:
```powershell
New-Item -ItemType Directory -Force -Path .\backups | Out-Null
docker compose -f Hamoola-Backend/docker-compose.yml exec -T postgres pg_dumpall -U postgres > .\backups\hamoola-pg-backup.sql
```
أو لقاعدة التطوير `hamoola_dev` فقط بصيغة مضغوطة:
```powershell
docker compose -f Hamoola-Backend/docker-compose.yml exec -T postgres pg_dump -U postgres -Fc hamoola_dev > .\backups\hamoola_dev.dump
```

### ب. النسخ الاحتياطي لمجلد المستندات (`hamoola_storage` Volume)
استبدل `<ACTUAL_STORAGE_VOLUME_NAME>` بالاسم الفعلي الظاهر في `docker volume ls`:
```powershell
docker run --rm `
  -v <ACTUAL_STORAGE_VOLUME_NAME>:/source:ro `
  -v "${PWD}\backups:/backup" `
  alpine tar -czf /backup/hamoola-storage-backup.tar.gz -C /source .
```

### ج. استعادة قاعدة البيانات والملفات والتحقق منهما
1. **استعادة `hamoola_dev` من ملف `.dump`:**
   *(يفترض وجود قاعدة `hamoola_dev` فارغة أو استعادة مستهدفة — تأكد أولاً قبل الكتابة فوق أي بيانات حالية)*:
   ```powershell
   Get-Content .\backups\hamoola_dev.dump -AsByteStream | docker compose -f Hamoola-Backend/docker-compose.yml exec -T postgres pg_restore -U postgres -d hamoola_dev --clean --if-exists
   ```
2. **استعادة ملفات Storage Volume:**
   ```powershell
   docker run --rm `
     -v <ACTUAL_STORAGE_VOLUME_NAME>:/target `
     -v "${PWD}\backups:/backup:ro" `
     alpine sh -c "tar -xzf /backup/hamoola-storage-backup.tar.gz -C /target"
   ```
3. **التحقق من نجاح الاستعادة:**
   ```powershell
   docker compose -f Hamoola-Backend/docker-compose.yml exec postgres psql -U postgres -d hamoola_dev -c "SELECT count(*) FROM identity.\"AspNetUsers\";"
   Invoke-RestMethod http://localhost:5223/health
   ```

---

## 12. تشغيل بيئة تجريبية معزولة عند الحاجة فقط (Isolated Experimental Environment)

هذا الخيار **ليس جزءاً من التشغيل اليومي**؛ يُستخدم فقط إذا احتجت اختبار Migration خطرة أو تغيير بنية بدون لمس قاعدة بياناتك اليومية `hamoola-backend`.

> **ملاحظة تقنية:** تمت إزالة `container_name` من `Hamoola-Backend/docker-compose.yml` ومواءمة مسار التخزين `/var/lib/postgresql` مع PostgreSQL 18؛ لذا يعمل العزل عبر `-p hamoola-exp` مباشرة دون أي تعارض في أسماء الحاويات أو الشبكات أو الـ Volumes.

لإنشاء البيئة التجريبية بأسماء حاويات وشبكة وVolumes معزولة تماماً ومنافذ غير متعارضة:
```powershell
# شغّل البيئة التجريبية بمنافذ غير متعارضة وعزل كامل:
$env:POSTGRES_HOST_PORT = "5435"
$env:API_HOST_PORT = "5224"
docker compose -p hamoola-exp -f Hamoola-Backend/docker-compose.yml up -d
```
- جميع الحاويات والشبكات والـ Volumes ستأخذ البادئة `hamoola-exp_` ولا تلمس `hamoola-backend_hamoola_pgdata` أو المنفذ `5434`.
- **قبل أي حذف لموارد البيئة التجريبية مستقبلاً:** تحقق أولاً من اسم المشروع والموارد عبر:
  ```powershell
  docker compose -p hamoola-exp ps
  docker volume ls --filter "name=hamoola-exp"
  ```
  ولا تنفذ `docker compose -p hamoola-exp -f Hamoola-Backend/docker-compose.yml down -v` إلا بعد التحقق اليقيني من أنك تستهدف `hamoola-exp` وحدها وبموافقة صريحة عند وجود بيانات مهمة.
