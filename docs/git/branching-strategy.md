# استراتيجية الفروع المعتمدة — Git Branching Strategy

---

## 1. الهيكلية التفرعية للمستودعين (Dual-Repository Branching Strategy)

### أولاً: المستودع الرئيسي (`HamoolaProject`)

```text
main (النسخة المستقرة المركزية لكامل مشاريع المنصة)
│
├── frontend/mobile
│   ├── feature/mobile/driver-auth-screen
│   └── feature/mobile/trip-tracking-map
│
├── frontend/admin-web
│   ├── feature/admin-web/verification-review-queue
│   └── feature/admin-web/audit-logs-viewer
│
├── frontend/office-web
│   ├── feature/office-web/cargo-manifest-table
│   └── feature/office-web/fleet-management
│
└── Hamoola/Backend
    └── (مخصص لإدارة وتحديث مرجع Git Submodule واختبار تكامل الباك إند)
```

### ثانياً: مستودع الباك إند المستقل (`Hamoola-Backend`)

```text
main (النسخة المستقرة المعتمدة للباك إند)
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

## 2. آلية التكامل بين المستودعين (Cross-Repository Integration Flow)

عند اكتمال ميزة جديدة في الباك إند:
1. **في مستودع الباك إند (`Hamoola-Backend`):**
   - تُدمج ميزة `feature/{module}/{name}` في فرع الموديول المطابق `module/{module}`.
   - بعد اكتمال الموديول واختبار التكامل، يُدمج `module/{module}` في `main` الباك إند.
   - يتم رفع `main` إلى GitHub origin: `git push origin main`.
2. **في المستودع الرئيسي (`HamoolaProject`):**
   - ينتقل المطور أو الوكيل إلى فرع `Hamoola/Backend`.
   - يتم تحديث مرجع Submodule ليشير إلى الـ Commit المستقر الجديد.
   - يتم تشغيل اختبارات تكامل المنصة مع الباك إند.
   - بعد نجاح التكامل التام، يُدمج فرع `Hamoola/Backend` في فرع `main` الخاص بـ `HamoolaProject`.

---

## 3. قواعد الحماية الصارمة

- `main` في كل مستودع يمثل النسخة المستقرة النهائية.
- ❌ لا نستخدم `develop`.
- ❌ لا نستخدم `git push --force`.
- ❌ لا نحذف الفروع بعد الدمج.
- ❌ لا نضع ملفات الباك إند داخل المستودع الرئيسي كنسخة مكررة؛ يبقى Git Submodule.
- ❌ لا نحدث Submodule إلى Commit غير مرفوع أو غير مستقر.
- ❌ لا ندمج أي تغييرات غير مختبرة في `main`.
