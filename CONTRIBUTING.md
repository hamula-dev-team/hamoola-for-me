# Hamoola Platform — Contributing Guide

دليل المساهمة الموحد لأعضاء الفريق الهندسي ووكلاء الذكاء الاصطناعي لتطوير واختبار ودمج المشاريع في منصة **Hamoola**.

---

## 1. متطلبات بيئة التطوير (Development Setup)

- **Git:** إصدار 2.40+ مع دعم Git Subtree.
- **.NET SDK:** 10.0+ للباك إند (`Hamoola-Backend`).
- **Flutter:** 3.24+ لتطبيق الموبايل (`Mobile/hamoola-mobile`).
- **Node.js:** v20+ مع npm/pnpm لتطبيقات الويب (`AdminWeb/hamoola-admin-web` و `OfficeWeb/hamoola-office-web`).

---

## 2. كيفية استنساخ المشروع بالكامل (Clean Subtree Clone)

يحتوي المستودع الرئيسي الآن على كامل الكود المصدري للباك إند والواجهات ضمن شجرته، لذلك يكفي تنفيذ استنساخ عادي بأمر واحد دون أي خيارات إضافية:

```powershell
git clone https://github.com/hamula-dev-team/HamoolaProject.git
cd HamoolaProject
```

> [!NOTE]
> لا حاجة لاستخدام `--recurse-submodules` أو `git submodule update`، حيث تم استبدال Submodule بـ **Git Subtree** بالكامل وأصبحت جميع الملفات متوفرة مباشرة فور عمل Clone.

---

## 3. دورة حياة تطوير ميزة جديدة (Feature Workflow)

### 3.1 قاعدة الربط بالـ Issues
لا تبدأ بتطوير أي ميزة دون وجود Issue مسجلة في GitHub. اختر الـ Issue واطلع على معايير القبول (Acceptance Criteria) وحجم الجهد المحدد لها.

### 3.2 اختيار الفرع الأساسي وتسمية الفرع الجديد
- **تطبيق الموبايل:** يتفرع من `frontend/mobile`:
  ```powershell
  git checkout frontend/mobile
  git pull origin frontend/mobile
  git checkout -b feature/mobile/issue-12-driver-tracking
  ```
- **لوحة تحكم الإدارة:** يتفرع من `frontend/admin-web`:
  ```powershell
  git checkout frontend/admin-web
  git pull origin frontend/admin-web
  git checkout -b feature/admin-web/issue-18-verification-queue
  ```
- **بوابة مكاتب النقل:** يتفرع من `frontend/office-web`:
  ```powershell
  git checkout frontend/office-web
  git pull origin frontend/office-web
  git checkout -b feature/office-web/issue-22-cargo-manifest
  ```
- **كود الباك إند:** يتم التطوير في مستودع الباك إند المستقل (`hamula-backend`) على فروع الموديولات المعنية (`module/identity`, `module/user-management`, `module/administration`)، وتتم المزامنة إلى المستودع الرئيسي عبر فرع `Hamoola/Backend`.

---

## 4. معايير الجودة والاختبار قبل فتح الـ Pull Request

1. **بناء الحل بنجاح 100%:**
   - للباك إند: `dotnet build Hamoola-Backend/Hamoola.slnx` (0 Errors).
2. **اجتياز جميع الاختبارات الآلية:**
   - `dotnet test Hamoola-Backend/Hamoola.slnx --no-build` (150/150 اختباراً ناجحاً).
3. **الالتزام بمبادئ Clean Architecture وSOLID.**
4. **توثيق التغييرات والـ Endpoints في Swagger.**
5. **ربط الـ PR بالـ Issue:** تضمين `Fixes #X` في وصف طلب الدمج.
