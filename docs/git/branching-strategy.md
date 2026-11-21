# استراتيجية الفروع للمستودع الرئيسي — Main Repository Branching Strategy

---

## 1. الهيكلية التفرعية المعتمدة

```text
main (الفرع المستقر المركزي لكامل مشاريع المنصة)
│
├── module/mobile
│   ├── feature/mobile/driver-auth-screen
│   └── feature/mobile/trip-tracking-map
│
├── module/admin-web
│   ├── feature/admin-web/verification-review-queue
│   └── feature/admin-web/audit-logs-viewer
│
└── module/office-web
    ├── feature/office-web/cargo-manifest-table
    └── feature/office-web/fleet-management
```

---

## 2. قواعد الفروع وإدارة التغييرات

1. **`main`:** هو خط الأساس المعتمد والنسخة المتكاملة من مشاريع المنصة. لا يقبل أي Commit مباشر.
2. **فروع المشاريع (`module/mobile`, `module/admin-web`, `module/office-web`):**
   - تنطلق حصراً من `main`.
   - تمثل بيئة التكامل للمشروع المعني.
   - تدمج في `main` فقط بعد اكتمال الميزات واختبار التكامل العام للمنصة.
3. **فروع الميزات (`feature/{project}/{feature-name}`):**
   - تنطلق حصراً من فرع الـ Module التابع له المشروع.
   - مخصصة لميزة محددة النطاق.
   - تدمج في فرع الـ Module عبر Merge Commit.
4. **التغييرات والوثائق المشتركة (Shared Repository Files):**
   - التوثيق الشامل، ملفات إعداد Git، وملفات README العامة للمستودع ليست موديولاً تجارياً.
   - تُدار عبر فروع مهام تبدأ من `main` مباشرة مثل:
     - `feature/project/repository-documentation`
     - `chore/project/git-configuration`
   - تدمج في `main` بعد المراجعة دون إنشاء موديول وهمي.
5. **ممنوعات العمل:**
   - ❌ لا نستخدم `develop`.
   - ❌ لا نستخدم `git push --force`.
   - ❌ لا نحذف الفروع بعد الدمج.
   - ❌ لا ندمج كوداً غير مختبر.
