# استراتيجية فروع مستودع الباك إند — Backend Git Branching Strategy

---

## 1. شجرة الفروع المعتمدة

```text
main (النسخة المستقرة والمعتمدة للإنتاج)
│
├── module/identity
│   ├── feature/identity/session-management
│   └── feature/identity/account-security
│
├── module/user-management
│   ├── feature/user-management/user-registration
│   └── feature/user-management/profile-verification
│
└── module/administration
    ├── feature/administration/audit-logs
    └── feature/administration/system-status
```

---

## 2. قواعد الفروع الصارمة

1. **`main`:** هو الفرع المستقر الوحيد. يحتوي على كود تم اختباره بنسبة 100%، ويطابق ما تم اعتماده ورفعه إلى GitHub. لا يُنفذ أي Commit مباشر عليه.
2. **فروع الموديولات (`module/{module-name}`):**
   - تنطلق دائماً من `main`.
   - تمثل بيئة التكامل لميزات الموديول قيد التطوير.
   - لا تدمج في `main` إلا بعد اكتمال الموديول بالكامل واختبار التكامل الشامل.
3. **فروع الميزات (`feature/{module-name}/{feature-name}`):**
   - تنطلق دائماً من فرع الموديول المطابق (`module/{module-name}`).
   - تركّز على مسؤولية وظيفية محددة ومحصورة.
   - تدمج في فرع الموديول فقط عبر Merge Commit (بدون Fast-Forward أو Squash للحفاظ على السجل).
4. **الفروع المشتركة للبنية التحتية (`feature/backend/shared-infrastructure/{name}`):**
   - إذا تطلبت ميزة تعديلاً مشتركاً على `BuildingBlocks` أو `Hamoola.API` يؤثر في أكثر من موديول، يُنشأ لها فرع ميزة مشترك ينطلق من `main` ويُختبر بعناية ويدمج في `main` مع تحديث فروع الموديولات المفتوحة.
5. **ممنوعات مطلقة:**
   - ❌ لا نستخدم فرع `develop`.
   - ❌ لا نستخدم `git push --force`.
   - ❌ لا نحذف فروع الـ Features أو Modules بعد دمجها.
   - ❌ لا ندمج كوداً غير مختبر أو يكسر الـ Build.
   - ❌ لا ننشئ فروع موديولات وهمية مثل `module/backend-foundation`.

---

## 3. آلية التكامل مع المستودع الرئيسي (`HamoolaProject`)

يرتبط هذا المستودع بالمستودع الرئيسي (`HamoolaProject`) كـ **Git Submodule**:
1. عند اكتمال ميزات الموديول واختبارها في `Hamoola-Backend`، تُدمج في فرع `main`.
2. يتم رفع التحديث إلى GitHub: `git push origin main`.
3. في المستودع الرئيسي (`HamoolaProject`)، يُدار تكامل هذا المستودع حصراً عبر فرع مخصص اسمه:  
   `Hamoola/Backend`  
   حيث يتم تحديث مؤشر الـ Submodule فيه إلى الـ Commit المستقر الجديد، وإجراء اختبارات التكامل الشاملة للمنصة، ثم دمج `Hamoola/Backend` في `main` الخاص بـ `HamoolaProject`.
