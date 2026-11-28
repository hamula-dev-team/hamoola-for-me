# استراتيجية الفروع المعتمدة — Git Branching Strategy

تعتمد منصة **Hamoola** مستودعاً موحداً واحداً (`HamoolaProject`) يضم **6 فروع رسمية دائمة** تجمع بين وضوح المرجع الكامل على `main` وعزل كل تطبيق/مسار في فرعه المستقل.

---

## 1. الهيكلية التفرعية المعتمدة (`HamoolaProject`)

```text
main  (المرجع الكامل والأحدث: AdminWeb + OfficeWeb + Mobile + Hamoola-Backend + docs)
│
├── Hamoola/Backend                  [معزول: Hamoola-Backend/ + docs/ + ملفات الميثاق فقط]
│   ├── feature/backend/issue-X-<desc>
│   └── bugfix/backend/issue-X-<desc>
│
├── frontend/admin-web               [معزول: AdminWeb/ + docs/ فقط]
│   ├── feature/admin-web/issue-X-<desc>
│   └── bugfix/admin-web/issue-X-<desc>
│
├── frontend/office-web              [معزول: OfficeWeb/ + docs/ فقط]
│   ├── feature/office-web/issue-X-<desc>
│   └── bugfix/office-web/issue-X-<desc>
│
├── frontend/mobile                  [معزول: Mobile/ + docs/ فقط]
│   ├── feature/mobile/issue-X-<desc>
│   └── bugfix/mobile/issue-X-<desc>
│
└── docs/backend-decisions-scenarios [معزول: backend-decisions-scenarios/ فقط]
```

> [!NOTE]
> تم إيقاف وحذف مستودع الباك إند المستقل القديم (`hamula-backend`) وألغيت روابط `Git Submodule` و`Git Subtree`. يتم تطوير الباك إند بالكامل الآن مباشرة على فرع **`Hamoola/Backend`** داخل `HamoolaProject`.

---

## 2. جدول الفروع وقواعد التسمية

| نوع الفرع | نمط التسمية | الغرض والمسؤولية |
| :--- | :--- | :--- |
| **الفرع الرئيسي** | `main` | النسخة المستقرة والكاملة لجميع مشاريع المنصة |
| **فرع الباك إند** | `Hamoola/Backend` | تطوير ودمج واختبار `.NET 10` Backend معزولاً |
| **فروع الواجهات** | `frontend/<app>` | الفروع المعزولة لـ `admin-web` و`office-web` و`mobile` |
| **فرع القرارات** | `docs/backend-decisions-scenarios` | المرجع المعزول للقرارات المعتمدة وسيناريوهات الفاعلين |
| **فروع الميزات** | `feature/<scope>/issue-<id>-<name>` | فرع مؤقت ينشأ من فرع مشروعه المعزول ويُحذف بعد الدمج |
| **فروع الإصلاحات** | `bugfix/<scope>/issue-<id>-<name>` | فرع مؤقت لإصلاح خلل ضمن مشروعه المعزول ويُحذف بعد الدمج |
| **فروع التجميع/التوثيق** | `release/sync-YYYY-MM-DD` / `docs/<name>` | فروع مؤقتة لتحديث `main` عبر Pull Request وتُحذف بعد الدمج |

---

## 3. القواعد الإلزامية للدمج والتكامل

1. **لا تعديل ولا دفع مباشر على `main`:** كل تحديث على `main` يتم عبر **Pull Request** بـ **Merge Commit** (`--no-ff`) دون Fast-Forward أو Force Push.
2. **لا `git merge` مباشر من الفروع المعزولة إلى `main`:**
   - الفروع المعزولة (`Hamoola/Backend`, `frontend/*`) تحتوي في تاريخها على حذف مجلدات الأنظمة الأخرى؛ لذا دمجها مباشرة في `main` سيحذف بقية المشاريع.
   - تحديث `main` يتم حصراً عبر فرع تجميع **`release/sync-...`** (عبر [prepare-main-release.ps1](../../scripts/prepare-main-release.ps1)) الذي يستخرج لقطة كل مجلد معزول ثم يُدمج إلى `main` عبر Pull Request.
3. **الدمج داخل نفس المشروع طبيعي 100%:**
   - أي فرع `feature/<scope>/...` متفرع من `Hamoola/Backend` أو `frontend/<app>` يُدمج في فرعه المعزول عبر Pull Request بـ **Merge Commit** دون أي تعارضات مجلدات.
4. **العمل المحلي بـ `git worktree`:**
   - يُنصح بإبقاء `HamoolaProject` على `main` واستخدام مجلدات `worktree` منفصلة لكل فرع معزول كما هو مفصل في [development-workflow.md](./development-workflow.md).
