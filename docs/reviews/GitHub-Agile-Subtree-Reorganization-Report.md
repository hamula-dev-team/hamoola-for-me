# تقرير إعادة تنظيم GitHub واعتماد Agile/Scrum والانتقال إلى Git Subtree في منصة Hamoola

**تاريخ التقرير:** 22 نوفمبر 2026  
**الصفة الهندسية:** Lead Engineer, Software Architect & Git Repository Architect (`$engineering-partner`)  
**المستودع الرئيسي:** `https://github.com/hamula-dev-team/HamoolaProject.git`  
**مستودع الباك إند:** `https://github.com/hamula-dev-team/hamula-backend.git`  
**المرجع:** مخرجات تدقيق Identity وUserManagement وSOLID Architecture Review  

---

## 1. الملخص التنفيذي والإنجازات الجوهرية (Executive Summary)

تم بنجاح استكمال واحدة من أهم المراحل المعمارية والتنظيمية في تاريخ منصة **Hamoola**، شملت:
1. **الانتقال الكامل من Git Submodule إلى Git Subtree:**
   - إزالة `.gitmodules` ومراجع Submodule القديمة نهائياً.
   - تضمين كامل كود الباك إند المصدري داخل شجرة المستودع الرئيسي تحت مجلد `Hamoola-Backend/`.
   - إثبات نجاح الاستنساخ النظيف (`git clone` عادي) وبناء الحل بنجاح 100% (0 Errors) واجتياز 150/150 اختباراً دون الحاجة لأي أوامر Submodule إضافية.
2. **توحيد استراتيجية وهيكلية الفروع عبر المستودعين:**
   - اعتماد الفرع `main` كخط أساس مستقر لكلا المستودعين.
   - تثبيت فروع الموديولات المستقلة (`module/identity`, `module/user-management`, `module/administration`).
   - تثبيت فروع الواجهات الأمامية (`frontend/mobile`, `frontend/admin-web`, `frontend/office-web`).
   - تخصيص فرع `Hamoola/Backend` كفرع حصري لإدارة وتكامل مزامنة الـ Subtree.
3. **تنظيف وأرشفة الفروع القديمة وحماية السجلات الفريدة:**
   - حفظ كافة السجلات الفريدة والـ Stashes عبر 5 Tags أرشيفية دائمة في GitHub (`archive/*`).
   - حذف الفروع المدمجة والمتقادمة محلياً وعن بُعد في المستودعين دون فقدان Commit واحد.
4. **تأسيس بنية Agile/Scrum وإدارة المهام عبر GitHub Issues:**
   - تصميم وتطبيق نظام تصنيف موحد للـ Labels (28 تصنيفاً يغطي Type, Scope, Priority, Status, Size).
   - إنشاء 4 قوالب معيارية للـ Issues في كلا المستودعين (`.github/ISSUE_TEMPLATE/`).
   - إعداد سكربت أتمتة التصنيفات `setup-github-labels.ps1`.
5. **استخراج قائمة مهام المنتج (Product Backlog) وخطة الـ Sprint الأول:**
   - تحويل نتائج تقارير التدقيق الأخيرة إلى 12 مهمة محددة مقسمة حسب الأولويات (P0 إلى P3) مع Story Points وAcceptance Criteria.
   - إطلاق خطة **Sprint 1** بإجمالي 20 نقطة جهد تركز على رفع تغطية اختبارات HTTP إلى 100%، بناء معالج الاستثناءات RFC 7807، وتطبيق مبادئ SOLID وتصحيح DI Lifetimes.
6. **ميثاق الوكلاء وضوابط منع التضارب المعماري:**
   - صياغة ميثاق صارم يربط عمل وكلاء الذكاء الاصطناعي بالـ Issues ويحدد مصفوفة العزل البرمجي للموديولات لمنع أي تضارب تزامني.

---

## 2. جدول المقارنة المعمارية: Git Submodule مقابل Git Subtree

| وجه المقارنة | الوضع السابق (Git Submodule) | الوضع الحالي المعتمد (Git Subtree) | الأثر والقيمة الهندسية المحققة |
| :--- | :--- | :--- | :--- |
| **طبيعة الربط** | مجرد مؤشر (GitLink mode `160000`) على Commit SHA محدد مع ملف `.gitmodules` | الكود المصدري الفعلي وكامل الملفات مدمجة ومفهرسة في شجرة المستودع الرئيسي | لا تظهر مجلدات فارغة عند استنساخ المشروع، والكود متاح ومباشر للتصفح والبناء |
| **تجربة الاستنساخ (Clone)** | يتطلب إما `--recurse-submodules` أو استدعاء `git submodule update --init --recursive` | `git clone` عادي ومباشر بدون أي معاملات إضافية | إزالة الاحتكاك عند إعداد بيئة التطوير للمهندسين الجدد والوكلاء الآليين |
| **استقلالية مستودع الباك إند** | مستودع مستقل | يظل مستودع `hamula-backend` مستقلاً تماماً وله تاريخه وفروعه الخاصة | الحفاظ على خصوصية واستقلالية فريق الباك إند مع تحقيق التكامل في المستودع الرئيسي |
| **تاريخ الـ Commits** | تاريخ الباك إند منفصل تماماً ومحجوب عن المستودع الرئيسي | محفوظ بالكامل كـ Subtree Commits مدمجة داخل المستودع الرئيسي | إمكانية تتبع تطور كود الباك إند وتاريخ التعديلات مباشرة داخل المستودع الرئيسي |
| **المزامنة ثنائية الاتجاه** | تتطلب عمل Commit في الباك إند ثم تحديث المرجع في الرئيسي | مدعومة بالكامل عبر `git subtree pull` و`git subtree push` | مرونة فائقة: سحب التحديثات بسهولة أو دفع إصلاحات سريعة عند الضرورة |
| **سير عمل الـ CI/CD** | يتطلب خطوات إضافية لتهيئة Submodules في خطوط الأنابيب | يعمل كأي مستودع قياسي بمسار مباشر لملفات الكود | تسريع زمن البناء وتبسيط تكوينات الـ CI/CD |

---

## 3. السجل التفصيلي لعمليات Git والقرارات المنفذة

### 3.1 تنظيف وأرشفة الفروع في مستودع الباك إند (`hamula-backend`)

#### أولاً: حفظ السجلات الفريدة كـ Tags أرشيفية (Archive Tags)
تم التحقق من الفروع قبل الحذف، وتم تثبيت 5 Tags دائمة لحفظ التاريخ:
1. `archive/feat-identity-legacy` -> تشير إلى Commit `7ef8cc17490f3bbe084570c95336d677dd06e758` (الكود التأسيسي القديم).
2. `archive/codex-worktree-notes` -> تشير إلى Commit `dca0e19540c8a5df4f36fa62a08a66b470449afc` (ملاحظات بيئة العمل).
3. `archive/stash-0-module-identity-resources` -> تشير إلى Commit `f2a6c8382f983a3bf17edc3a5c7243fe40a86028` (موارد موديول الهوية).
4. `archive/stash-1-main-pre-feature-implementation` -> تشير إلى Commit `670ef57f1becac54b22124329d7f00ef0b129295` (حالة ما قبل الميزات).
5. `archive/stash-2-module-identity-checkout-main` -> تشير إلى Commit `80e6c21d53cd503c0b38a711082d0174342f9c16` (حالة التحقق من الهوية).

تم رفع جميع الـ Tags إلى GitHub:
```powershell
git push origin --tags
```

#### ثانياً: فحص نسب الفروع والتأكد من الدمج (Ancestry Verification)
تم التحقق بأوامر `git merge-base --is-ancestor`:
- `docs/identity-usermanagement-audit` (83e0d38) -> مدمج في `main` (Exit Code 0).
- `feature/identity/environment-hygiene` (d0e86be) -> مدمج في `main` (Exit Code 0).
- `feature/identity/registration-foundation` (b55149b) -> مدمج في `main` (Exit Code 0).
- `feature/identity/registration-foundation-codex` (e392484) -> مدمج في `main` (Exit Code 0).
- `feature/user-management/api-integration-tests` (c0442a3) -> مدمج في `module/user-management` (Exit Code 0).
- `feature/user-management/fix-cr-pdf-verification` (f89d79e) -> مدمج في `module/user-management` (Exit Code 0).

#### ثالثاً: دمج `module/user-management` في `main` الباك إند
تم دمج فرع `module/user-management` في فرع `main` بالباك إند بـ Merge Commit:
```powershell
git checkout main
git merge --no-ff module/user-management -m "release: integrate user-management fixes, API integration tests, and reviews into main"
git push origin main
```
(Commit الناتج: `437d7985774fbfc1ea668869dc9f2920d4c7aef1`).

#### رابعاً: حذف الفروع المتقادمة محلياً وعن بُعد
تم حذف الفروع التالية بأمان تام:
```powershell
git push origin --delete refs/heads/feat/identity refs/heads/feature/identity/registration-foundation-codex refs/heads/feature/identity/registration-foundation refs/heads/feature/identity/environment-hygiene refs/heads/docs/identity-usermanagement-audit refs/heads/archive/codex-worktree-notes refs/heads/archive/stash-0-module-identity-resources refs/heads/archive/stash-1-main-pre-feature-implementation refs/heads/archive/stash-2-module-identity-checkout-main refs/heads/feature/user-management/api-integration-tests refs/heads/feature/user-management/fix-cr-pdf-verification
```
الفروع النشطة الحالية في الباك إند: `main`, `module/identity`, `module/user-management`, `module/administration`.

---

### 3.2 تنظيف الفروع في المستودع الرئيسي (`HamoolaProject`)

تم فحص الفروع القديمة التي تم استبدالها بفروع `frontend/*`:
- `module/mobile` (a837a7d) -> سلف لـ `main` (Exit Code 0).
- `module/admin-web` (a837a7d) -> سلف لـ `main` (Exit Code 0).
- `module/office-web` (a837a7d) -> سلف لـ `main` (Exit Code 0).
- `feature/mobile/documentation-import` (15ff1a4) -> سلف لـ `frontend/mobile` (Exit Code 0).

تم حذفها محلياً وعن بُعد:
```powershell
git push origin --delete module/admin-web module/mobile module/office-web feature/mobile/documentation-import
git branch -D module/admin-web module/mobile module/office-web feature/mobile/documentation-import
```
الفروع النشطة الحالية في المستودع الرئيسي: `main`, `Hamoola/Backend`, `frontend/mobile`, `frontend/admin-web`, `frontend/office-web`.

---

### 3.3 التنفيذ الهندسي للانتقال إلى Git Subtree في `HamoolaProject`

1. **إزالة مرجع Submodule من فرع `Hamoola/Backend`:**
   ```powershell
   git rm --cached Hamoola-Backend
   git rm .gitmodules
   git commit -m "chore(git): remove submodule reference in favor of git subtree"
   ```
   (Commit: `7c7baf5`).
2. **إضافة الباك إند كـ Subtree كامل التاريخ:**
   ```powershell
   git subtree add --prefix=Hamoola-Backend https://github.com/hamula-dev-team/hamula-backend.git main -m "feat(git): add backend as git subtree under Hamoola-Backend"
   ```
   (Commit: `5179e59`).
3. **رفع التحديث إلى `origin/Hamoola/Backend`:**
   ```powershell
   git push origin Hamoola/Backend
   ```
4. **دمج فرع التكامل `Hamoola/Backend` في `main` المستودع الرئيسي:**
   ```powershell
   git checkout main
   git merge --no-ff Hamoola/Backend -m "release: integrate backend subtree into main"
   git push origin main
   ```
   (Commit: `9d44fc9`).

---

## 4. نتائج التحقق العملي واختبار الاستنساخ النظيف (Fresh Clone Test Verification)

لإثبات نجاح العملية بشكل قاطع، تم استنساخ المستودع الرئيسي في مسار جديد معزول:
`d:\None\test-fresh-clone-verification` عبر الأمر:
```powershell
git clone https://github.com/hamula-dev-team/HamoolaProject.git --branch Hamoola/Backend d:\None\test-fresh-clone-verification
```

### نتائج الفحص الميداني:
1. **وجود كامل الملفات:** مجلد `Hamoola-Backend` يحتوي على كافة الملفات والمشاريع (`Backend/`, `docs/`, `ERD_Documentation/`, `Hamoola.slnx`, `.gitignore`, `AGENTS.md`, `CONTRIBUTING.md`).
2. **عدم وجود `.gitmodules`:** تم تأكيد `Test-Path .gitmodules: False`.
3. **نجاح عملية البناء (Build):**
   ```text
   dotnet build Hamoola-Backend/Hamoola.slnx
   Restored all 15 projects.
   Build succeeded: 0 Error(s), 12 Warning(s).
   Time Elapsed: 00:05:20
   ```
4. **نجاح الاختبارات الآلية (Test Run):**
   ```text
   dotnet test Hamoola-Backend/Hamoola.slnx --no-build
   Passed! - Hamoola.Administration.Tests.dll: 16 Passed, 0 Failed.
   Passed! - Hamoola.UserManagement.Tests.dll:  50 Passed, 0 Failed.
   Passed! - Hamoola.Identity.Tests.dll:        58 Passed, 0 Failed.
   Passed! - Hamoola.Api.IntegrationTests.dll:  26 Passed, 0 Failed.
   Total: 150 Passed, 0 Failed, 0 Skipped (100% Success).
   ```
تم تنظيف المسارات المؤقتة بعد اكتمال التحقق بنجاح.

---

## 5. نظام تصنيف GitHub Labels وهيكل لوحة المشاريع (Engineering Board)

### 5.1 ملخص الـ Labels المعتمدة (28 تصنيفاً)
تم حفظ التعريفات البرمجية الكاملة في `.github/labels.json`، وتوفير سكربت التطبيق `scripts/setup-github-labels.ps1`:
- **الأنواع (7):** `type:feature`, `type:bug`, `type:task`, `type:refactor`, `type:docs`, `type:test`, `type:chore`.
- **النطاقات (8):** `scope:identity`, `scope:user-management`, `scope:administration`, `scope:mobile`, `scope:admin-web`, `scope:office-web`, `scope:cross-cutting`, `scope:devops`.
- **الأولويات (4):** `priority:P0-critical`, `priority:P1-high`, `priority:P2-medium`, `priority:P3-low`.
- **الحالات (6):** `status:backlog`, `status:ready`, `status:in-progress`, `status:in-review`, `status:blocked`, `status:done`.
- **مقاسات الجهد (5):** `size:XS` (1pt), `size:S` (2pts), `size:M` (3pts), `size:L` (5pts), `size:XL` (8pts).

### 5.2 قوالب الـ Issues في `.github/ISSUE_TEMPLATE/`
1. `feature_request.md` (محدد بالـ User Story، النطاق، ومعايير القبول).
2. `bug_report.md` (محدد بخطوات إعادة الإنتاج، وسجلات الخطأ، واختبار الانتكاس).
3. `technical_task.md` (محدد بالأهداف المعمارية ومخرجات التحقق).
4. `refactor_task.md` (محدد بخروقات SOLID المعنية وخطة المعمارية البديلة).

### 5.3 هيكل لوحة المشاريع (`Hamoola Engineering Board`)
- **الأعمدة:** `Backlog` -> `Ready (Sprint Backlog)` -> `In Progress` -> `In Review / Testing` -> `Done`.
- **العروض (Views):**
  - **Sprint Kanban View:** العرض التفاعلي اليومي للـ Sprint الجاري.
  - **Product Backlog Table View:** جدول تصفية وفرز المهام حسب الأولوية والموديول وحجم الجهد.
  - **Roadmap / Timeline View:** عرض المعالم الكبرى وخريطة الطريق الزمنية.
  - **Agent Task Board:** عرض عزل مهام الوكلاء الآليين لمنع التضارب.

---

## 6. قائمة مهام المنتج (Product Backlog) وتفاصيل Sprint 1

### 6.1 حصر مهام الـ Backlog المستخرجة من التدقيق الهندسي

```text
Product Backlog Summary (12 Items):
├── P0 (Critical - 8 Story Points)
│   ├── BACKLOG-01: HTTP Integration Tests for Password Reset & Forgot (Identity - 3pts)
│   ├── BACKLOG-02: RFC 7807 Global Exception Handler & ProblemDetails (Cross-Cutting - 3pts)
│   └── BACKLOG-03: Fix UserManagement Dependency Injection Lifetimes (UserManagement - 2pts)
├── P1 (High - 13 Story Points)
│   ├── BACKLOG-04: HTTP Integration Tests for OTP Resend Limits & Cooldown (Identity - 3pts)
│   ├── BACKLOG-05: Replace Console.WriteLine with ILogger Structured Logging (Cross-Cutting - 3pts)
│   ├── BACKLOG-06: Decompose ProfileVerificationApplicationService via SRP (UserManagement - 5pts)
│   └── BACKLOG-07: OpenAPI / Swagger XML Documentation for Public Endpoints (Administration - 2pts)
├── P2 (Medium - 11 Story Points)
│   ├── BACKLOG-08: Transform Anemic Domain Entities to Rich Domain Models (Identity - 5pts)
│   ├── BACKLOG-09: Introduce Strongly-Typed Value Objects (Cross-Cutting - 3pts)
│   └── BACKLOG-10: Multi-Reviewer Assignment Queue & Concurrency Locking (Administration - 3pts)
└── P3 (Low / Polish - 5 Story Points)
    ├── BACKLOG-11: Kubernetes Readiness & Liveness Probes / Health Checks (DevOps - 2pts)
    └── BACKLOG-12: Built-in Rate Limiting for Auth & Registration Endpoints (Identity - 3pts)
```

### 6.2 تفاصيل خطة Sprint 1
- **الهدف (Sprint Goal):**
  > "إغلاق الثغرات الاختبارية المتبقية في Identity وUserManagement لرفع تغطية اختبارات HTTP إلى 100%، بناء معالج الاستثناءات العام RFC 7807، وتطبيق مبادئ SOLID وتصحيح دورات حقن التبعيات والتسجيل المنظم في كامل الباك إند."
- **المهام المختارة:** 7 مهام (BACKLOG-01 حتى BACKLOG-07).
- **إجمالي الجهد المجدول:** 20 Story Points.
- **المخرجات المعتمدة للتسليم:**
  1. 175+ اختباراً آلياً ناجحاً بنسبة 100%.
  2. استجابات أخطاء موحدة عبر `ProblemDetails`.
  3. كود موديول UserManagement خالٍ من الـ God Classes وScoped Lifetimes نظيفة.
  4. سجلات منظمة وجاهزة للمراقبة (Observability).
  5. مزامنة Subtree محدثة ومختبرة في المستودع الرئيسي.

---

## 7. دليل المزامنة ثنائية الاتجاه للـ Subtree (Sync Quick Reference)

### سيناريو سحب التحديثات (Backend -> HamoolaProject):
```powershell
# داخل d:\None\HamoolaProject
git checkout Hamoola/Backend
git pull origin Hamoola/Backend
git subtree pull --prefix=Hamoola-Backend https://github.com/hamula-dev-team/hamula-backend.git main -m "chore(backend): sync updates"
dotnet test Hamoola-Backend/Hamoola.slnx --no-build
git push origin Hamoola/Backend
# ثم دمج Hamoola/Backend في main بعد الاعتماد
```

### سيناريو دفع التعديلات (HamoolaProject -> Backend):
```powershell
# داخل d:\None\HamoolaProject على فرع متفرع من Hamoola/Backend
git subtree push --prefix=Hamoola-Backend https://github.com/hamula-dev-team/hamula-backend.git <target-branch>
```

---

## 8. فهرس الملفات التي تم إنشاؤها وتحديثها

### في المستودع الرئيسي (`HamoolaProject`):
1. [AGENTS.md](file:///d:/None/HamoolaProject/AGENTS.md) — ميثاق الوكلاء المحدث.
2. [CONTRIBUTING.md](file:///d:/None/HamoolaProject/CONTRIBUTING.md) — دليل المساهمة المحدث للـ Subtree.
3. [branching-strategy.md](file:///d:/None/HamoolaProject/docs/git/branching-strategy.md) — استراتيجية الفروع الموحدة.
4. [repository-sync-strategy.md](file:///d:/None/HamoolaProject/docs/git/repository-sync-strategy.md) — دليل مزامنة Subtree ثنائية الاتجاه.
5. [issues-and-pull-requests.md](file:///d:/None/HamoolaProject/docs/github/issues-and-pull-requests.md) — دليل استخدام Issues وPRs والتصنيفات.
6. [scrum-workflow.md](file:///d:/None/HamoolaProject/docs/agile-scrum/scrum-workflow.md) — دليل مراسم Scrum وDoR وDoD.
7. [sprint-planning-guide.md](file:///d:/None/HamoolaProject/docs/agile-scrum/sprint-planning-guide.md) — دليل تخطيط الـ Sprint وتقدير الجهد.
8. [initial-product-backlog-sprint-1.md](file:///d:/None/HamoolaProject/docs/agile-scrum/initial-product-backlog-sprint-1.md) — الـ Backlog وخطة Sprint 1.
9. [agent-task-management.md](file:///d:/None/HamoolaProject/docs/ai/agent-task-management.md) — ميثاق إدارة مهام الوكلاء وعزل التضارب.
10. [.github/labels.json](file:///d:/None/HamoolaProject/.github/labels.json) — تكوين الـ Labels الـ 28.
11. [setup-github-labels.ps1](file:///d:/None/HamoolaProject/scripts/setup-github-labels.ps1) — سكربت أتمتة الـ Labels عبر GitHub CLI.
12. [.github/ISSUE_TEMPLATE/feature_request.md](file:///d:/None/HamoolaProject/.github/ISSUE_TEMPLATE/feature_request.md) — قالب ميزة جديدة.
13. [.github/ISSUE_TEMPLATE/bug_report.md](file:///d:/None/HamoolaProject/.github/ISSUE_TEMPLATE/bug_report.md) — قالب تقرير خلل.
14. [.github/ISSUE_TEMPLATE/technical_task.md](file:///d:/None/HamoolaProject/.github/ISSUE_TEMPLATE/technical_task.md) — قالب مهمة هندسية.
15. [.github/ISSUE_TEMPLATE/refactor_task.md](file:///d:/None/HamoolaProject/.github/ISSUE_TEMPLATE/refactor_task.md) — قالب تحسين وجودة SOLID.
16. [GitHub-Agile-Subtree-Reorganization-Report.md](file:///d:/None/HamoolaProject/docs/reviews/GitHub-Agile-Subtree-Reorganization-Report.md) — هذا التقرير الشامل.

### في مستودع الباك إند (`hamula-backend`):
1. [AGENTS.md](file:///d:/None/Hamoola-Backend/AGENTS.md) — ميثاق الباك إند المحدث.
2. [CONTRIBUTING.md](file:///d:/None/Hamoola-Backend/CONTRIBUTING.md) — دليل المساهمة في الباك إند.
3. [branching-strategy.md](file:///d:/None/Hamoola-Backend/docs/git/branching-strategy.md) — استراتيجية فروع الباك إند.
4. [issues-and-pull-requests.md](file:///d:/None/Hamoola-Backend/docs/github/issues-and-pull-requests.md) — دليل إدارة المهام في الباك إند.
5. [backend-feature-workflow.md](file:///d:/None/Hamoola-Backend/docs/agile-scrum/backend-feature-workflow.md) — دورة حياة الميزة البرمجية.
6. [.github/labels.json](file:///d:/None/Hamoola-Backend/.github/labels.json) — تصنيفات الباك إند.
7. [.github/ISSUE_TEMPLATE/feature_request.md](file:///d:/None/Hamoola-Backend/.github/ISSUE_TEMPLATE/feature_request.md)
8. [.github/ISSUE_TEMPLATE/bug_report.md](file:///d:/None/Hamoola-Backend/.github/ISSUE_TEMPLATE/bug_report.md)
9. [.github/ISSUE_TEMPLATE/technical_task.md](file:///d:/None/Hamoola-Backend/.github/ISSUE_TEMPLATE/technical_task.md)
