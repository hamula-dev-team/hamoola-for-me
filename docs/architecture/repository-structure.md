# بنية المستودعات وهيكلية المشاريع — Repository Architecture & Project Hierarchy

---

## 1. المخطط الهيكلي العام للمستودعين (Dual-Repository Architecture)

منصة حمولة تُدار من خلال مستودعين مستقلين على GitHub متكاملين عبر **Git Submodule**:

```text
┌────────────────────────────────────────────────────────────────────────┐
│  GitHub: hamula-dev-team/HamoolaProject (Main Root Repository)         │
│  Local: D:\None\HamoolaProject                                         │
│                                                                        │
│  ├── Mobile/                                                           │
│  │   ├── hamoola-mobile/               (Flutter Production App)        │
│  │   └── Hamoula-Mobile-Engineering/   (Mobile Specs & Design Assets)  │
│  │                                                                     │
│  ├── AdminWeb/                                                         │
│  │   ├── hamoola-admin-web/            (Admin Management Web Portal)   │
│  │   └── docs/                         (Admin Specs & Prototypes)      │
│  │                                                                     │
│  ├── OfficeWeb/                                                        │
│  │   ├── hamoola-office-web/           (Brokers & Office Portal)       │
│  │   └── docs/                         (Office Portal Specs)           │
│  │                                                                     │
│  ├── docs/                             (Platform Documentation)        │
│  │                                                                     │
│  └── Hamoola-Backend/  ───[ Git Submodule (gitlink) ]──────────────────┐
└────────────────────────────────────────────────────────────────────────┼───┐
                                                                         │   │
┌────────────────────────────────────────────────────────────────────────┘   │
│  GitHub: hamula-dev-team/hamula-backend (Independent Backend Repo)         │
│  Local: D:\None\HamoolaProject\Hamoola-Backend                             │
│                                                                            │
│  ├── Backend/                                                              │
│  │   ├── BuildingBlocks/              (Shared Contracts, Localization)     │
│  │   ├── Modules/                                                          │
│  │   │   ├── Identity/                (Auth, Security, Sessions)           │
│  │   │   ├── UserManagement/          (Profiles, Registration, KYC)        │
│  │   │   ├── Administration/          (Audit Logs, System Status)          │
│  │   │   └── ...                      (Transport, Trips, Finance)          │
│  │   ├── Hamoola.API/                 (Gateway & Host Entry Point)         │
│  │   └── tests/                       (Unit & Integration Test Suites)     │
│  │                                                                         │
│  └── docs/                            (Backend Architecture & ADRs)        │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. فروع المستودع الرئيسي ومسؤولياتها

يتفرع فرع `main` في المستودع الرئيسي إلى أربعة فروع مشاريع:

1. **`frontend/mobile`**: مسؤول عن تطوير تطبيق الهاتف (Flutter) وإدماج ميزات `feature/mobile/*`.
2. **`frontend/admin-web`**: مسؤول عن تطوير لوحة تحكم الإدارة (React/Vite) وإدماج ميزات `feature/admin-web/*`.
3. **`frontend/office-web`**: مسؤول عن تطوير بوابة المكاتب والوسطاء وإدماج ميزات `feature/office-web/*`.
4. **`Hamoola/Backend`**: هو الفرع الرابع في المستودع الرئيسي، ومسؤوليته الحصرية هي إدارة تكامل الباك إند مع مشاريع المنصة وتحديث مؤشر الـ Git Submodule إلى النسخة المستقرة المعتمدة من مستودع `Hamoola-Backend`.
