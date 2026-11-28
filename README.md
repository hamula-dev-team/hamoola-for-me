# منصة حمولة — Hamoola Platform

المستودع الرئيسي الموحد لمنصة **حمولة (Hamoola)** الذكية للخدمات اللوجستية ونقل البضائع.

---

## 1. نظرة عامة على بنية المنصة

تضم المنصة جميع تطبيقاتها ووثائقها داخل مستودع واحد (`HamoolaProject`):

```text
HamoolaProject/ (`main` — النسخة الكاملة للمنصة)
├── Mobile/                         # تطبيق الموبايل (Flutter) للسائقين والتجار والعملاء
├── AdminWeb/                       # لوحة تحكم الإدارة والتشغيل المركزية (React/Vite)
├── OfficeWeb/                      # بوابة مكاتب وشركات النقل والوسطاء (React/Vite)
├── Hamoola-Backend/                # الباك إند (.NET 10 Modular Monolith + Docker)
├── docs/                           # التوثيق المعماري وأدلة العمل والإصدارات
├── scripts/                        # سكربتات الأتمتة (مثل prepare-main-release.ps1)
├── AGENTS.md                       # تعليمات وإرشادات وكلاء الذكاء الاصطناعي
└── CONTRIBUTING.md                 # دليل المساهمة وإعداد البيئة للفريق الهندسي
```

---

## 2. الفروع الرسمية الستة للمستودع

| الفرع | المحتوى المعزول | الغرض |
| :--- | :--- | :--- |
| **`main`** | كل المجلدات أعلاه كاملةً | المرجع المستقر والمعتمد للمنصة |
| **`Hamoola/Backend`** | `Hamoola-Backend/` + `docs/` + ملفات الميثاق | تطوير واختبار الباك إند |
| **`frontend/admin-web`** | `AdminWeb/` + `docs/` (بوابة الإدارة) | تطوير لوحة الإدارة |
| **`frontend/office-web`** | `OfficeWeb/` + `docs/` (بوابة النقل) | تطوير بوابة المكاتب والشركات |
| **`frontend/mobile`** | `Mobile/` + `docs/` (الموبايل) | تطوير تطبيق Flutter |
| **`docs/backend-decisions-scenarios`** | `backend-decisions-scenarios/` | قرارات الأعمال وسيناريوهات الفاعلين |

---

## 3. البدء السريع (Quick Start مع `git worktree`)

```powershell
# 1. استنساخ المستودع الكامل على main (أمر عادي بدون submodules)
git clone https://github.com/hamula-dev-team/HamoolaProject.git D:\None\HamoolaProject
cd D:\None\HamoolaProject
git fetch origin --all --prune

# 2. إنشاء مجلد عمل مستقل لكل فرع معزول لتجنب تداخل IDE
New-Item -ItemType Directory -Force -Path D:\None\Hamoola-Worktrees | Out-Null
git worktree add D:\None\Hamoola-Worktrees\Backend   Hamoola/Backend
git worktree add D:\None\Hamoola-Worktrees\AdminWeb  frontend/admin-web
git worktree add D:\None\Hamoola-Worktrees\OfficeWeb frontend/office-web
git worktree add D:\None\Hamoola-Worktrees\Mobile    frontend/mobile
```

- لتفاصيل خطوات العمل اليومي في كل مجلد وآلية تحديث `main` عبر `scripts/prepare-main-release.ps1`، راجع:  
  [development-workflow.md](./docs/git/development-workflow.md) و[branching-strategy.md](./docs/git/branching-strategy.md).
- لإعداد بيئة الباك إند مع Docker وPostgreSQL 18 وتشغيل Visual Studio `F5`، راجع:  
  [DEVELOPMENT_ENVIRONMENT_AND_DOCKER_STANDARDIZATION.md](./Hamoola-Backend/docs/DEVELOPMENT_ENVIRONMENT_AND_DOCKER_STANDARDIZATION.md).
