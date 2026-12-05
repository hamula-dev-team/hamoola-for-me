# دليل سير العمل المتكامل — Hamoola Integrated Development Workflow (`docs/WORKFLOW.md`)

هذا هو الدليل الرسمي الموحد للعمل على مستودع **HamoolaProject** عبر: **Git & GitHub**، **Git Worktrees**، **`WebShared`**، **Docker Compose**، **GitHub Actions CI**، وتسليم الواجهات للربط مع الباك إند.

---

## 1. فلسفة البنية الجديدة (Unified Tree + Isolated Worktrees)

اعتمدنا بنية تجمع بين **بساطة المستودع الموحّد** و**عزل مجلدات العمل اليومي**:
1. **المستودع الكامل على `main`:** يحتوي جميع تطبيقات الواجهة الخمسة + `Hamoola-Backend/` + `WebShared/` + `docs/` (مجلد التوثيق الوحيد) + `docker-compose.dev.yml` + `scripts/` + `.github/`.
2. **فروع البوابات الدائمة لا تحذف بقية المجلدات من تاريخ Git:** كل فرع (`frontend/*` و`Hamoola/Backend`) متفرع بنظافة من `main` ليسمح بالدمج عبر Pull Request قياسي على GitHub دون حذف بقية المنصة.
3. **العزل المادي للمجلدات (`git sparse-checkout --cone`) + فحص CI (`Path-Scope Guard`):**
   - يفعّل `scripts/setup-worktrees.ps1` العزل المادي داخل كل Worktree بحيث لا يظهر في `AdminWeb` إلا `AdminWeb/`، وفي `Mobile` إلا `Mobile/`، وفي `Backend` إلا `Hamoola-Backend/`، وفي كل بوابة ويب إلا مجلدها + `WebShared/`.
   - يقوم GitHub Actions تلقائياً بمنع أي PR من فرع بوابة معينة من تعديل مجلدات بوابة أخرى أو لمس `docs/` مباشرة.
4. **مجلد `docs/` واحد فقط على `main`:** أي تحديث للتوثيق أو القرارات يتم عبر فرع `docs/*` ← Pull Request إلى `main`.

---

## 2. خريطة الفروع والـ Worktrees الدائمة

| النظام / الدور | الفرع الدائم | مجلد العمل المحلي (`Worktree`) | المنفذ |
| :--- | :--- | :--- | :--- |
| **التكامل والتوثيق والـ Docker** | `main` | `D:\None\HamoolaProject` | — |
| **البوابة التعريفية والدخول الموحد** | `frontend/main-web` | `D:\None\Hamoola-Worktrees\MainWeb` | `3004` |
| **بوابة الشاحن (عادي + تجاري)** | `frontend/shipper-web` | `D:\None\Hamoola-Worktrees\ShipperWeb` | `3003` |
| **بوابة شريك النقل (شركة + مكتب)** | `frontend/partner-web` | `D:\None\Hamoola-Worktrees\PartnerWeb` | `3001` |
| **لوحة تحكم الإدارة المركزية** | `frontend/admin-web` | `D:\None\Hamoola-Worktrees\AdminWeb` | `3000` |
| **تطبيق الموبايل (Flutter)** | `frontend/mobile` | `D:\None\Hamoola-Worktrees\Mobile` | — |
| **الباك إند (النسخة النظيفة للزميل)** | `Hamoola/Backend` | `D:\None\Hamoola-Worktrees\Backend` | `5223` |

> **ملاحظة:** لا تُنشأ أي فروع قديمة مهجورة مثل `frontend/office-web` أو `frontend/transport-company-web` أو `frontend/commercial-web` أو `docs/backend-decisions-scenarios`. أما `Hamoola/Backend` فهو فرع نظيف متفرع من `main` الجديد دون الكود القديم المؤرشف في `archive/pre-restructure-2026-12-05-backend`.

---

## 3. الإعداد السريع لأول مرة على أي جهاز

```powershell
# 1. استنساخ المستودع الرئيسي على main
git clone https://github.com/hamula-dev-team/HamoolaProject.git D:\None\HamoolaProject
cd D:\None\HamoolaProject

# 2. إنشاء الـ Worktrees الخمسة تلقائياً
powershell -ExecutionPolicy Bypass -File ./scripts/setup-worktrees.ps1
```

- **تحذير:** لا تحذف مجلد `D:\None\HamoolaProject` لأنه يحتوي قاعدة `.git` التي تعتمد عليها كل الـ Worktrees.

---

## 4. سير العمل اليومي على Git وGitHub

### أ. العمل داخل بوابة محددة (مثال: `PartnerWeb`)
```powershell
cd D:\None\Hamoola-Worktrees\PartnerWeb

# 1. مزامنة فرع البوابة مع أحدث main
git fetch origin --prune
git rebase origin/main

# 2. إنشاء فرع ميزة مرتبط بـ Issue (للمهام الكبيرة) أو العمل على فرع البوابة
git checkout -b feat/partner-web/issue-42-outbound-wizard

# 3. التطوير والتحقق محلياً
cd PartnerWeb\hamoola-partner-web
npm ci    # عند تغير package-lock.json فقط
npm run build
npm test
cd ..\..

# 4. رفع التعديلات وفتح Pull Request
git status --short
git add PartnerWeb/
git commit -m "feat(partner-web): refine outbound load wizard (Fixes #42)"
git push -u origin feat/partner-web/issue-42-outbound-wizard
```
- **على GitHub:** افتح PR (`base: main` ⟵ `compare: feat/partner-web/...` أو `frontend/partner-web`) باستخدام **Merge Commit**.
- بعد الدمج في `main`، حدّث `main` المحلي وأعد مزامنة باقي الـ Worktrees:
  ```powershell
  cd D:\None\HamoolaProject
  git pull --ff-only origin main
  ```

### ب. تحديث التوثيق أو القرارات (`docs/`)
```powershell
cd D:\None\HamoolaProject
git pull --ff-only origin main
git checkout -b docs/update-decisions
# ... تعديل الملفات داخل docs/ فقط ...
git add docs/ AGENTS.md AI_CONTEXT.md README.md .antigravity/
git commit -m "docs: update workflow and decisions"
git push -u origin docs/update-decisions
```
- افتح PR على GitHub إلى `main`، وبعد الدمج احذف فرع `docs/*`.

---

## 5. التعامل مع `WebShared/` أثناء التطوير

- تعيش الحزمة المشتركة في `WebShared/` (`tokens/`, `ui/`, `core/`) على `main` وتُستهلك مباشرة عبر المسار النسبي `../../WebShared/...` في `MainWeb`, `ShipperWeb`, `PartnerWeb` (و`AdminWeb` مستقبلاً).
- **لأن كل الفروع تحتوي الشجرة الكاملة:** لا يوجد أي نسخ أو تكرار أو `sync-web-shared.ps1`! أي تعديل في `WebShared/` يظهر فوراً في كل البوابات.
- **قواعد التعديل على `WebShared/`:**
  1. عدّل `WebShared/` من فرع مخصص (`feat/web-shared/...`) أو من `D:\None\HamoolaProject` عبر PR إلى `main`.
  2. شغّل اختبارات الحزمة المشتركة وبناء البوابات الأربع قبل الدمج:
     ```powershell
     node --test WebShared/core/tests/validators.test.mjs
     ```
  3. بعد دمج تعديل `WebShared/` في `main`، ينفّذ المطورون في الـ Worktrees `git rebase origin/main` ليصلهم التحديث فوراً.
- **ممنوع:** وضع منطق أعمال خاص ببوابة واحدة أو Routes داخل `WebShared/`. ضع فقط المكونات العامة، الـ Design Tokens، مصنع `createApiClient`، وعقود التكامل المشتركة.

---

## 6. التطوير باستخدام Docker (`docker-compose.dev.yml`)

تم تجهيز `docker-compose.dev.yml` في جذر المستودع لتشغيل البوابات الأربع **في وضع Frontend-Only (`VITE_API_MODE=mock`) بدون الحاجة لتشغيل Backend**:

| الخدمة | المنفذ | الرابط المحلي |
| :--- | :--- | :--- |
| `admin-web` | `3000` | `http://localhost:3000` *(دخول معزول للإدارة)* |
| `partner-web` | `3001` | `http://localhost:3004/partner/` *(أو مباشر `http://localhost:3001/partner/`)* |
| `shipper-web` | `3003` | `http://localhost:3004/shipper/` *(أو مباشر `http://localhost:3003/shipper/`)* |
| `main-web` | `3004` | `http://localhost:3004` *(البوابة التعريفية والدخول الموحد وبروكسي للويب العام)* |

### أوامر التشغيل اليومية
```powershell
# تشغيل البوابات الأربع بوضع Frontend Mock (مع Hot Reload)
docker compose -f docker-compose.dev.yml up -d --build

# تشغيل بوابة واحدة فقط
docker compose -f docker-compose.dev.yml up -d main-web shipper-web

# تشغيل البوابة متصلة بخادم Backend محلي عند الزميل (خارج Docker أو على الشبكة)
$env:VITE_API_MODE="live"
$env:VITE_API_PROXY_TARGET="http://host.docker.internal:5223"
docker compose -f docker-compose.dev.yml up -d --force-recreate

# متابعة السجلات أو الإيقاف
docker compose -f docker-compose.dev.yml logs -f main-web
docker compose -f docker-compose.dev.yml down
```

### العمل مع Docker والـ Worktrees
- عند التشغيل من `D:\None\HamoolaProject`، يقوم Docker بعمل Mount لمجلدات `MainWeb`, `ShipperWeb`, `PartnerWeb`, `AdminWeb`, و`WebShared`.
- لتشغيل بوابة معينة من مجلد الـ Worktree الخاص بها أثناء التطوير عليها، مرّر متغيرات المسار في `.env` أو الأمر:
  ```powershell
  $env:PARTNER_WEB_DIR="D:/None/Hamoola-Worktrees/PartnerWeb/PartnerWeb/hamoola-partner-web"
  $env:PARTNER_WEB_ROOT="D:/None/Hamoola-Worktrees/PartnerWeb"
  docker compose -f docker-compose.dev.yml up -d --no-deps partner-web
  ```

---

## 7. بوابات الحماية والفحص الآلي (`CI` — `.github/workflows/ci-and-isolation.yml`)

يعمل الـ CI تلقائياً عند كل `push` أو `pull_request` إلى `main` أو فروع `frontend/*`:
1. **`security-and-structure-guard`:**
   - يمنع رفع أي ملفات أسرار (`.env`, `*.pem`, `*.key`, `google-maps-key.js`, `*.zip`).
   - يمنع وجود مجلدات `docs/` فرعية داخل `MainWeb/`, `ShipperWeb/`, `PartnerWeb/`, `AdminWeb/`, `Mobile/`.
   - يتحقق من نطاق الملفات المعدّلة في الـ PR (`frontend/partner-web` لا يعدّل `AdminWeb/` أو `Mobile/`).
2. **`web-shared-ci`:** يشغّل اختبارات `WebShared/core/tests/*.test.mjs`.
3. **`main-web-ci` / `shipper-web-ci` / `partner-web-ci` / `admin-web-ci`:** يشغّل `npm ci` + `npm run build` + `npm test` (إن وجد) لأي بوابة تأثرت بالتغيير (أو عند تغيير `WebShared/` أو الـ workflow).
4. **`mobile-ci`:** يشغّل `flutter pub get` + `flutter analyze` + `flutter test` عند تعديل `Mobile/`.

---

## 8. ربط الواجهات بالباك إند (عند عمل الزميل)

1. تبقى الواجهات افتراضياً على `VITE_API_MODE=mock` لتعمل كل الشاشات والتدفقات دون توقف.
2. لا يُعدّل الزميل مكونات الواجهة (`pages`/`components`) للربط؛ يتم التبديل فقط في طبقة الخدمات والعقود داخل `src/core/api/` و`WebShared/core/` وتحديد `VITE_API_MODE=live` و`VITE_API_PROXY_TARGET`.
3. راجع التفاصيل الكاملة للعقود ونقاط النهاية في [FRONTEND_API_HANDOFF.md](./FRONTEND_API_HANDOFF.md).
