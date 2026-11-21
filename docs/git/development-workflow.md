# سير العمل اليومي للـ Git — Daily Git Development Workflow

دليل خطوات وأوامر Git اليومية من لحظة استلام المهمة وحتى الدمج النهائي.

---

## 1. تطوير ميزة في واجهات المنصة (Frontend Workflow)

### الخطوة 1: تحديث الفرع الأساسي
```powershell
git checkout main
git pull origin main
```

### الخطوة 2: الانتقال لفرع المشروع المعني وإنشاء فرع الميزة
```powershell
# مثال: تطوير شاشة في تطبيق الموبايل
git checkout frontend/mobile
git pull origin frontend/mobile
git checkout -b feature/mobile/cargo-details-view
```

### الخطوة 3: التنفيذ وتسجيل التغييرات
```powershell
git add .
git commit -m "feat(mobile): add cargo weight and dimensions validation"
```

### الخطوة 4: الرفع وطلب الدمج
```powershell
git push -u origin feature/mobile/cargo-details-view
```
يتم فتح Pull Request لدمج الميزة إلى `frontend/mobile` بـ **Merge Commit** دون حذف فرع الميزة.

---

## 2. إدارة وتحديث الباك إند عبر فرع `Hamoola/Backend`

لتحديث الباك إند وربط أحدث نسخة مستقرة منه:
```powershell
git checkout Hamoola/Backend
git pull origin Hamoola/Backend

# الدخول لمجلد الباك إند وتحديثه
cd Hamoola-Backend
git checkout main
git pull origin main
cd ..

# تسجيل الـ Gitlink الجديد واختباره
git add Hamoola-Backend
git commit -m "chore(backend): update backend submodule to latest stable release"
git push origin Hamoola/Backend
```
وبعد اختبار تكامل الواجهات مع الباك إند بنجاح:
```powershell
git checkout main
git pull origin main
git merge Hamoola/Backend --no-ff -m "release: integrate latest backend stable release into main"
git push origin main
```
