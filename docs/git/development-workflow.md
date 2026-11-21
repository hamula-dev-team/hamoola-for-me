# سير العمل اليومي للـ Git — Daily Git Development Workflow

دليل خطوات وأوامر Git اليومية من لحظة استلام المهمة وحتى الدمج النهائي.

---

## 1. بدء ميزة جديدة

### الخطوة 1: تحديث الفرع الأساسي
```powershell
git checkout main
git pull origin main
```

### الخطوة 2: التفرع لفرع الموديول والتأكد من أحدث نسخة
```powershell
git checkout module/mobile
git pull origin module/mobile
```

### الخطوة 3: إنشاء فرع الميزة
```powershell
git checkout -b feature/mobile/cargo-details-view
```

---

## 2. العمل والتنفيذ اليومي

### حفظ التعديلات بـ Commits متسقة:
```powershell
git add .
git commit -m "feat(mobile): add cargo weight and dimensions validation"
```

---

## 3. التحقق المحلي قبل الرفع
- تشغيل اختبارات المشروع المعني (Unit / Widget / Component tests).
- فحص `git status` والتأكد من عدم وجود ملفات غير مرغوبة أو أسرار.

---

## 4. الرفع وطلب الدمج

### رفع الفرع إلى GitHub:
```powershell
git push -u origin feature/mobile/cargo-details-view
```

### الدمج في فرع الموديول:
يتم فتح Pull Request من `feature/mobile/cargo-details-view` إلى `module/mobile`.  
عند الاعتماد والموافقة، يتم الدمج بـ **Merge Commit** (مع خيار Create a merge commit وعدم استخدام Squash).

---

## 5. دمج الموديول في `main`

عند اكتمال Milestone كامل للموديول:
1. يتم التأكد من اجتياز جميع اختبارات المنصة وتكاملها مع الباك إند.
2. فتح Pull Request من `module/mobile` إلى `main`.
3. الدمج بـ Merge Commit.
