# منصة حمولة — Hamoola Platform

المستودع الرئيسي لمنصة **حمولة (Hamoola)** الذكية للخدمات اللوجستية ونقل البضائع.

---

## 1. نظرة عامة على بنية المنصة

تتكون منصة حمولة من منظومة متكاملة من التطبيقات والواجهات البرمجية:

```text
HamoolaProject/ (المستودع الرئيسي)
├── Mobile/                         # تطبيق الموبايل (Flutter) للسائقين والتجار والعملاء
├── AdminWeb/                       # لوحة تحكم الإدارة والتشغيل المركزية (Web App)
├── OfficeWeb/                      # بوابة مكاتب النقل والوسطاء والشركات (Web App)
├── Hamoola-Backend/                # مستودع الباك إند المستقل (Git Submodule - .NET 10)
├── docs/                           # التوثيق الشامل والمعماري وأدلة التطوير والوكلاء
├── AGENTS.md                       # تعليمات وإرشادات وكلاء الذكاء الاصطناعي
└── CONTRIBUTING.md                 # دليل المساهمة وإعداد البيئة للفريق الهندسي
```

---

## 2. فروع المستودع الرئيسي الأربعة (Main Project Branches)

ينطلق من `main` أربعة فروع مشاريع رئيسية:
1. `frontend/mobile`: إدارة تطوير تطبيق الموبايل.
2. `frontend/admin-web`: إدارة تطوير لوحة تحكم الإدارة.
3. `frontend/office-web`: إدارة تطوير بوابة مكاتب النقل.
4. `Hamoola/Backend`: إدارة تكامل الباك إند وتحديث مرجع الـ Submodule المستقر.

---

## 3. البدء السريع (Quick Start)

### استنساخ المشروع بالكامل
```powershell
git clone --recurse-submodules https://github.com/hamula-dev-team/HamoolaProject.git
cd HamoolaProject
```

### تحديث الباك إند التابع (Submodule Update)
```powershell
git submodule update --remote --merge
```

---

## 4. استراتيجية المستودعات

- **`HamoolaProject` (المستودع الحالي):** يدير واجهات المنصة، إعدادات المشروع، الوثائق، وتكامل الأنظمة.
- **`Hamoola-Backend` (مستودع مستقل):** مستودع مستقل بالكامل على الرابط:  
  [https://github.com/hamula-dev-team/hamula-backend.git](https://github.com/hamula-dev-team/hamula-backend.git)  
  يرتبط هنا كـ **Git Submodule** يشير إلى أحدث نسخة مستقرة ومختبرة.

---

## 5. قواعد الفروع وبيئات العمل (Git Branching & Worktrees)

- راجع الدليل الرسمي المعتمد لإنشاء الفروع وإدارة بيئات العمل المركزية في:
  [GIT-BRANCHING-AND-WORKTREE-RULES.md](docs/git/GIT-BRANCHING-AND-WORKTREE-RULES.md)
