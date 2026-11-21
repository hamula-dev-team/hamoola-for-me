# استراتيجية الفروع المعتمدة — Git Branching Strategy

---

## 1. الهيكلية التفرعية الموحدة للمستودعين (Unified Branching Strategy)

تعتمد منصة **Hamoola** نموذجاً هجيناً يجمع بين مستودع مجمع للمنصة بالكامل (`HamoolaProject`) ومستودع مستقل متخصص للباك إند (`hamula-backend`)، مع توحيد كامل لأسماء الفروع وقواعد التفرع.

### أولاً: المستودع الرئيسي (`HamoolaProject`)

```text
main (النسخة المستقرة المركزية لجميع مشاريع المنصة - إنتاج)
│
├── Hamoola/Backend (فرع التكامل والمزامنة ثنائية الاتجاه مع الباك إند عبر Subtree)
│   └── feature/backend/issue-X-<description>
│
├── frontend/mobile (الفرع الأساسي لتطبيق الموبايل)
│   └── feature/mobile/issue-X-<description>
│
├── frontend/admin-web (الفرع الأساسي للوحة تحكم الإدارة)
│   └── feature/admin-web/issue-X-<description>
│
└── frontend/office-web (الفرع الأساسي لبوابة مكاتب النقل)
    └── feature/office-web/issue-X-<description>
```

### ثانياً: مستودع الباك إند المستقل (`hamula-backend`)

```text
main (النسخة المستقرة للباك إند - خط الأساس البرمجي)
│
├── module/identity (الفرع الأساسي لموديول الهوية والمصادقة)
│   └── feature/identity/issue-X-<description>
│   └── bugfix/identity/issue-X-<description>
│
├── module/user-management (الفرع الأساسي لموديول المستخدمين والتحقق)
│   └── feature/user-management/issue-X-<description>
│   └── bugfix/user-management/issue-X-<description>
│
└── module/administration (الفرع الأساسي لموديول لوحة الإدارة والتدقيق)
    └── feature/administration/issue-X-<description>
    └── bugfix/administration/issue-X-<description>
```

---

## 2. معايير وقواعد تسمية الفروع (Branch Naming Taxonomy)

| نوع الفرع | نمط التسمية المعتمد | مثال عملي | الوصف |
| :--- | :--- | :--- | :--- |
| **الفرع الرئيسي** | `main` | `main` | النسخة المعتمدة والمستقرة فقط |
| **فروع تكامل المشاريع** | `frontend/<app>` | `frontend/mobile` | الفرع الأساسي لكل تطبيق واجهة |
| **فرع تكامل الباك إند** | `Hamoola/Backend` | `Hamoola/Backend` | فرع سحب ودفع Subtree واختبار التكامل |
| **فروع موديولات الباك إند** | `module/<module>` | `module/user-management` | الفرع المستقر لكل موديول في الباك إند |
| **فروع الميزات** | `feature/<scope>/issue-<id>-<name>` | `feature/identity/issue-10-token-refresh` | فرع مؤقت لتطوير ميزة محددة |
| **فروع الإصلاحات** | `bugfix/<scope>/issue-<id>-<name>` | `bugfix/user-management/issue-12-cr-pdf` | فرع مؤقت لإصلاح خلل برمجي |
| **فروع التوثيق والمعمارية** | `docs/<scope>/<name>` | `docs/architecture/review-update` | فرع لتحديث الأدلة والتوثيق |

---

## 3. آلية الدمج والتكامل (Integration & Release Flow)

1. **لا دمج مباشر على `main` إطلاقاً:**
   - تدمج فروع الميزات في فروع مشاريعها أو موديولاتها عبر Pull Requests.
   - تدمج فروع المشاريع في `main` فقط بعد اجتياز معايير الإصدار المستقر (Stable Release Process).
2. **منع Fast-Forward على الفروع المستقرة:**
   - يتم الدمج دائماً باستخدام `git merge --no-ff` لضمان وضوح السجل التفرعي وتاريخ الـ Features.
3. **مزامنة Subtree دورياً:**
   - يتم سحب تحديثات `hamula-backend/main` إلى `HamoolaProject` عبر فرع `Hamoola/Backend` واختبارها قبل دمجها في `main`.
