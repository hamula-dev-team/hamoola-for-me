# Hamoola Platform — Contributing Guide

دليل المساهمة الموحد لأعضاء الفريق الهندسي ووكلاء الذكاء الاصطناعي لتطوير واختبار ودمج المشاريع في منصة **Hamoola**.

---

## 1. متطلبات بيئة التطوير (Development Setup)

> **دور الوثائق المرجعية (Single Source of Truth):**
> - **الفهرس المركزي لكل التوثيق:** [docs/README.md](./docs/README.md)
> - **تثبيت البيئة وDocker والأسرار والواجهات:** [docs/DEVELOPMENT_WORKFLOW.md](./docs/DEVELOPMENT_WORKFLOW.md)
> - **عمليات Git والفروع والـ PRs اليومية:** [docs/git/development-workflow.md](./docs/git/development-workflow.md)
> - **مرجع المنافذ والتشغيل السريع:** [docs/testing/LOCAL_RUNBOOK.md](./docs/testing/LOCAL_RUNBOOK.md)

- **Git:** إصدار `2.40+` (`git worktree` اختياري لمن يعمل على أكثر من نظام بالتوازي).
- **.NET SDK & Database:** `.NET SDK 10.0.100+` (`rollForward: latestFeature` في `global.json`) و**PostgreSQL 18 (`postgres:18-alpine`)** عبر Docker Desktop أو تشغيل محلي متوافق.
- **Flutter & Android:** **`Flutter 3.38.2`** (`Dart ^3.10.0`، مثبّت في `Mobile/hamoola-mobile/.fvmrc` و`pubspec.yaml`) و**`Java JDK 17`** لبناء Android (Gradle `8.14` / AGP `8.11.1`).
- **Node.js & Web:** **`Node.js 22 LTS`** (`.nvmrc = 22`؛ المتوافق الأدنى `^20.19.0 || >=22.13.0` و`npm 10+`) لتطبيقات الويب (`AdminWeb/hamoola-admin-web` و`OfficeWeb/hamoola-office-web`).

---

## 2. الاستنساخ وإعداد مجلدات العمل المستقلة (`git worktree`)

يحتوي المستودع الموحد `HamoolaProject` على كامل الكود المصدري للباك إند والواجهات؛ استنسخه على `main` وأنشئ `worktree` مخصصاً لكل فرع معزول:

```powershell
git clone https://github.com/hamula-dev-team/HamoolaProject.git D:\None\HamoolaProject
cd D:\None\HamoolaProject
git fetch origin --all --prune

New-Item -ItemType Directory -Force -Path D:\None\Hamoola-Worktrees | Out-Null
git worktree add D:\None\Hamoola-Worktrees\Backend   Hamoola/Backend
git worktree add D:\None\Hamoola-Worktrees\AdminWeb  frontend/admin-web
git worktree add D:\None\Hamoola-Worktrees\OfficeWeb frontend/office-web
git worktree add D:\None\Hamoola-Worktrees\Mobile    frontend/mobile
```

> [!IMPORTANT]
> لا تحذف `D:\None\HamoolaProject` لأنه يحمل قاعدة `.git` الأساسية، ولا تبدّل الفروع بين المشاريع داخل المجلد نفسه. التفاصيل الكاملة في [development-workflow.md](./docs/git/development-workflow.md).

---

## 3. المعيار المعماري الموحد للكود والمجلدات (الباك إند)

يخضع أي تطوير لموديول جديد أو ميزة برمجية في الباك إند للمعيار المعماري الموثق في:  
[module-folder-structure-standard.md](./docs/architecture/module-folder-structure-standard.md)

### أهم القواعد للمساهمين:
1. **هيكلية الطبقات الأربع:** (`APIs`, `Application`, `Domain`, `Infrastructure`).
2. **التنظيم بحسب الميزات داخل كل طبقة:** جمع DTOs وServices وValidators لكل Feature معاً.
3. **نقطة الدخول:** كل موديول يمتلك `ModuleRegistration.cs` في جذره.
4. **منع المجلدات الفارغة:** لا تنشئ مجلدات فارغة أو واجهات غير مستخدمة.

---

## 4. دورة حياة تطوير ميزة جديدة (Feature Workflow)

1. **الربط بالـ Issue:** لا تبدأ بتطوير أي ميزة دون Issue مسجلة في GitHub وواضحة معايير القبول.
2. **إنشاء فرع الميزة من داخل الـ Worktree المخصص للمشروع فقط:**
   - **الباك إند (`Worktrees/Backend`):** يتفرع من `Hamoola/Backend` ← `feature/backend/issue-X-<name>`
   - **تطبيق الموبايل (`Worktrees/Mobile`):** يتفرع من `frontend/mobile` ← `feature/mobile/issue-X-<name>`
   - **لوحة الإدارة (`Worktrees/AdminWeb`):** يتفرع من `frontend/admin-web` ← `feature/admin-web/issue-X-<name>`
   - **بوابة النقل (`Worktrees/OfficeWeb`):** يتفرع من `frontend/office-web` ← `feature/office-web/issue-X-<name>`
3. **فتح Pull Request إلى الفرع المعزول نفسه** (وبعد الدمج، إرجاع الـ Worktree لفرعه الأساسي وحذف فرع الميزة).
4. **لتحديث `main` بالنسخة الكاملة لاحقاً:** يُستخدم سكربت [prepare-main-release.ps1](./scripts/prepare-main-release.ps1) عبر فرع `release/sync-...` ثم PR إلى `main` (يُحظر `git merge` المباشر من الفروع المعزولة إلى `main`).

---

## 5. معايير الجودة والاختبار قبل فتح الـ Pull Request

1. **الباك إند (مع تشغيل Docker PostgreSQL على المنفذ `5434`):**
   - `dotnet build Hamoola-Backend/Hamoola.slnx` (`0 Errors`)
   - `dotnet test Hamoola-Backend/Hamoola.slnx --no-build` (Unit + Integration + ArchitectureTests)
   - راجع [docs/DEVELOPMENT_WORKFLOW.md](./docs/DEVELOPMENT_WORKFLOW.md) و[DEVELOPMENT_ENVIRONMENT_AND_DOCKER_STANDARDIZATION.md](./Hamoola-Backend/docs/DEVELOPMENT_ENVIRONMENT_AND_DOCKER_STANDARDIZATION.md) لإعداد المفاتيح وDocker والـ Migrations.
2. **تطبيقات الويب (`AdminWeb` / `OfficeWeb`):** `npm run build` واختبارات Playwright إن وُجدت.
3. **تطبيق الموبايل (`Mobile`):** `flutter analyze` و`flutter test`.
4. **ربط الـ PR بالـ Issue:** تضمين `Fixes #X` أو `Relates to #X`.
