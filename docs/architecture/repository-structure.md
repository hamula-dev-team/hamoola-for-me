# بنية المستودع وهيكلية المشاريع — Repository Architecture & Project Hierarchy

---

## 1. المخطط الهيكلي الموحد (`HamoolaProject`)

تُدار منصة **حمولة (Hamoola)** ضمن مستودع موحد واحد على GitHub (`hamula-dev-team/HamoolaProject`) يضم جميع التطبيقات والواجهات البرمجية والتوثيق في شجرة متكاملة:

```text
GitHub: hamula-dev-team/HamoolaProject (Main Unified Repository)
Local `main`: D:\None\HamoolaProject
Local isolated worktrees: D:\None\Hamoola-Worktrees\{Backend,AdminWeb,OfficeWeb,Mobile}

├── Mobile/
│   ├── hamoola-mobile/                  (Flutter Production App)
│   └── docs/                            (Mobile Specs & Design Docs)
│
├── AdminWeb/
│   ├── hamoola-admin-web/               (Admin Management Web Portal - React/Vite)
│   └── docs/                            (Admin Portal Specs & Architecture)
│
├── OfficeWeb/
│   ├── hamoola-office-web/              (Brokers, Offices & Companies Portal - React/Vite)
│   └── docs/                            (Office Portal Specs & Architecture)
│
├── Hamoola-Backend/                     (.NET 10 Modular Monolith Backend)
│   ├── Dockerfile / docker-compose.yml  (Containerized API + PostgreSQL 18 Dev Setup)
│   ├── scripts/                         (Dev Secrets & Multi-Module EF Migrations)
│   ├── docs/                            (Docker Standardization, Agile, AI, GitHub Guides)
│   └── Backend/
│       ├── BuildingBlocks/              (Shared Contracts, Localization, Storage, Security)
│       ├── Modules/                     (Identity, UserManagement, Administration, TransportResources, ...)
│       ├── Hamoola.API/                 (Gateway & Host Entry Point)
│       └── tests/                       (Unit, Architecture & HTTP Integration Tests)
│
├── docs/                                (Platform Architecture, Decisions, Git & Release Guides)
│   └── backend-decisions-scenarios/     (Synced from docs/backend-decisions-scenarios branch)
│
└── scripts/                             (Repository Automation Scripts e.g. prepare-main-release.ps1)
```

> [!NOTE]
> تم إيقاف وحذف مستودع الباك إند المستقل القديم (`hamula-backend`) وألغيت روابط `Git Submodule` و`Git Subtree`. يتم تطوير الباك إند بالكامل الآن عبر فرع **`Hamoola/Backend`** داخل `HamoolaProject`.

---

## 2. فروع المستودع الدائمة ومسؤولياتها

| الفرع | النطاق المسموح داخله | الدور |
| :--- | :--- | :--- |
| **`main`** | جميع المجلدات أعلاه كاملةً | خط الأساس المستقر والمجمع للمنصة |
| **`Hamoola/Backend`** | `Hamoola-Backend/` + `docs/` + ملفات الميثاق | تطوير واختبار الباك إند معزولاً |
| **`frontend/admin-web`** | `AdminWeb/` + `docs/` (بوابة الإدارة) | تطوير لوحة الإدارة معزولةً |
| **`frontend/office-web`** | `OfficeWeb/` + `docs/` (بوابة المكاتب والشركات) | تطوير بوابة النقل معزولةً |
| **`frontend/mobile`** | `Mobile/` + `docs/` (تطبيق الموبايل) | تطوير تطبيق Flutter معزولاً |
| **`docs/backend-decisions-scenarios`** | `backend-decisions-scenarios/` | توثيق القرارات المعتمدة وسيناريوهات الفاعلين |

لتفاصيل خطوات العمل اليومي بالـ `git worktree` وآلية تجميع `release/sync-...` إلى `main`، راجع [development-workflow.md](../git/development-workflow.md) و[branching-strategy.md](../git/branching-strategy.md).
