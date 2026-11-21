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

## 2. مسؤوليات المشاريع

### 1. `Mobile/` (تطبيق الموبايل)
- **التقنية:** Flutter / Dart.
- **الجمهور المستهدف:** السائقون، التجار، العملاء الأفراد، ومشرفو الشحنات.
- **المسؤولية:** تتبع الرحلات، قبول العروض، التسجيل، توثيق الهوية، وإدارة الإشعارات الميدانية.

### 2. `AdminWeb/` (لوحة تحكم الإدارة)
- **التقنية:** React / TypeScript / Vite.
- **الجمهور المستهدف:** مسؤولو النظام، مراجعو التوثيق (`VerificationReviewer`)، وفريق الدعم.
- **المسؤولية:** مراجعة وثائق السجلات التجارية، التدقيق الإداري، الرقابة التشغيلية، وحالة المنصة.

### 3. `OfficeWeb/` (بوابة مكاتب النقل والوسطاء)
- **التقنية:** React / TypeScript / Vite.
- **الجمهور المستهدف:** مكاتب الوساطة اللوجستية، شركات الشحن، وأصحاب الأساطيل.
- **المسؤولية:** إدارة شحنات المكاتب، توجيه السائقين، الاتفاقيات، ومتابعة الفواتير.

### 4. `Hamoola-Backend/` (الباك إند المستقل)
- **التقنية:** .NET 10 / C# 14 / Modular Monolith.
- **المسؤولية:** قلب الأعمال والمنطق البرمجي، المصادقة المركزية، الحسابات، الأمان، وإدارة البيانات.
