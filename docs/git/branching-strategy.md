# استراتيجية الفروع لمستودع الباك إند — Backend Git Branching Strategy

---

## 1. هيكلية الفروع المعتمدة

```text
main (النسخة المستقرة المعتمدة للباك إند)
│
├── module/identity (فرع موديول الهوية والمصادقة)
│   ├── feature/identity/issue-X-<description>
│   └── bugfix/identity/issue-X-<description>
│
├── module/user-management (فرع موديول المستخدمين والملفات والتحقق)
│   ├── feature/user-management/issue-X-<description>
│   └── bugfix/user-management/issue-X-<description>
│
└── module/administration (فرع موديول لوحة الإدارة وسجلات التدقيق)
    ├── feature/administration/issue-X-<description>
    └── bugfix/administration/issue-X-<description>
```

---

## 2. قواعد الفروع والتسمية

1. **الفرع الأساسي:** `main` (يُمنع الـ Commit المباشر عليه).
2. **فروع الموديولات:** دائمة وتستقبل الميزات التابعة لها فقط.
3. **فروع الميزات والإصلاحات:** مؤقتة وتُحذف بعد الدمج، وتتبع النمط:
   - `feature/<module>/issue-<id>-<name>`
   - `bugfix/<module>/issue-<id>-<name>`
4. **الدمج:** بـ Merge Commit (`--no-ff`) دون Fast-Forward.
5. **المزامنة:** يتم سحب `main` إلى المستودع الرئيسي `HamoolaProject` عبر فرع `Hamoola/Backend` باستخدام Git Subtree.
