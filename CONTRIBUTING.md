# Hamoola Platform — Contributing Guide

دليل المساهمة الموحد لأعضاء الفريق الهندسي ووكلاء الذكاء الاصطناعي لتطوير واختبار ودمج المشاريع في منصة **Hamoola**.

---

## 1. متطلبات بيئة التطوير (Development Setup)

- **Git:** إصدار 2.40+ مع دعم كامل للـ Submodules.
- **Flutter:** 3.24+ لتطبيق الموبايل (`Mobile/hamoola-mobile`).
- **Node.js:** v20+ مع npm/pnpm لتطبيقات الويب (`AdminWeb/hamoola-admin-web` و `OfficeWeb/hamoola-office-web`).
- **.NET SDK:** 10.0+ للباك إند (`Hamoola-Backend`).

---

## 2. كيفية استنساخ المشروع بالكامل مع الباك إند

لاستنساخ المستودع الرئيسي مع مستودع الباك إند المضمن كـ Submodule بأمر واحد:

```powershell
git clone --recurse-submodules https://github.com/hamula-dev-team/HamoolaProject.git
cd HamoolaProject
```

إذا قمت باستنساخ المشروع بدون `--recurse-submodules`:
```powershell
git submodule update --init --recursive
```

---

## 3. دورة حياة تطوير ميزة جديدة (Feature Workflow)

### 3.1 اختيار فرع المشروع المعني في المستودع الرئيسي
- لتطبيقات الموبايل: يبدأ من `frontend/mobile`.
- للوحة تحكم الإدارة: يبدأ من `frontend/admin-web`.
- لبوابة المكاتب: يبدأ من `frontend/office-web`.
- لتكامل وتحديث الباك إند: يُدار عبر فرع `Hamoola/Backend`.
- للملفات المشتركة للمستودع (توثيق، إعدادات): يبدأ من `main`.

### 3.2 إنشاء فرع الميزة
```powershell
# مثال: تطوير شاشة في تطبيق الموبايل
git checkout frontend/mobile
git pull origin frontend/mobile
git checkout -b feature/mobile/driver-trip-view
```

### 3.3 تنفيذ الميزة والاختبار
- اكتب الكود طبقاً لمعايير المشروع.
- اختبر محلياً (Run Flutter tests / Vitest / E2E).
- تأكد من نظافة الكود وعدم وجود أي أسرار أو ملفات مؤقتة.

### 3.4 تسجيل التغييرات (Conventional Commits)
```powershell
git add .
git commit -m "feat(mobile): add driver active trip real-time view"
```

### 3.5 الدمج والمراجعة
- ارفع الفرع: `git push -u origin feature/mobile/driver-trip-view`.
- افتح Pull Request لدمج الميزة إلى `frontend/mobile`.
- بعد المراجعة والاختبار، يتم الدمج عبر **Merge Commit** (مع الاحتفاظ بفرع الميزة وعدم حذفه).

---

## 4. تكامل الباك إند عبر فرع `Hamoola/Backend`

عند اعتماد نسخة مستقرة جديدة في مستودع الباك إند:
```powershell
git checkout Hamoola/Backend
git pull origin Hamoola/Backend
cd Hamoola-Backend
git checkout main
git pull origin main
cd ..
git add Hamoola-Backend
git commit -m "chore(backend): update backend submodule to latest stable release"
git push origin Hamoola/Backend
```
وبعد اختبار التكامل الشامل للمنصة، يُدمج فرع `Hamoola/Backend` في `main` بـ Merge Commit.
