# Hamoola Backend — Contributing & Developer Guide

دليل المساهمة الموحد لأعضاء الفريق ووكلاء الذكاء الاصطناعي لتطوير واختبار ودمج ميزات Hamoola Backend.

---

## 1. إعداد بيئة التطوير (Prerequisites)

- **SDK:** .NET 10 SDK (أو أحدث).
- **IDE:** Visual Studio 2026 أو VS Code أو JetBrains Rider مع دعم C# 14 و .NET 10.
- **Git:** الإصدار 2.40+ مع دعم Submodules.
- **Solution:** `Hamoola.slnx` في جذر مستودع الباك إند.

---

## 2. دورة حياة تطوير ميزة جديدة (Feature Workflow)

### الخطوة 1: تحديث خط الأساس
```powershell
git checkout main
git pull origin main
```

### الخطوة 2: الانتقال إلى فرع الموديول وإنشاء فرع الميزة
```powershell
# مثال: تطوير ميزة في موديول الهوية
git checkout module/identity
git pull origin module/identity
git checkout -b feature/identity/my-feature-name
```

### الخطوة 3: التنفيذ والالتزام بالطبقات
- نظّم الملفات داخل `Features/{FeatureName}/` طبقاً لـ ADR-010.
- واجهات التخزين في `Application/Interfaces/` أو داخل ميزات الموديول.
- التطبيقات التقنية والتخزين In-Memory في `Infrastructure/Persistence/`.
- وحدات التحكم في `APIs/Controllers/` أو `APIs/Endpoints/`.

### الخطوة 4: تشغيل الاختبارات والتحقق
```powershell
dotnet build Hamoola.slnx
dotnet test Hamoola.slnx
```
يجب التأكد من:
- 0 تحذيرات و 0 أخطاء في الـ Build.
- نجاح 100% لجميع اختبارات الوحدة والتكامل.

### الخطوة 5: تسجيل التغييرات (Commit Convention)
اتبع نمط Conventional Commits:
```powershell
git add .
git commit -m "feat(identity): implement refresh token rotation"
```

### الخطوة 6: الدمج في فرع الموديول
بعد اكتمال الميزة واختبارها محلياً:
```powershell
git checkout module/identity
git merge feature/identity/my-feature-name --no-ff -m "merge: feat(identity) my-feature-name into module/identity"
git push origin module/identity
```
*(ملاحظة: لا تحذف فرع `feature/identity/my-feature-name` بعد الدمج للحفاظ على السجل).*

### الخطوة 7: دمج الموديول في `main` وتحديث المستودع الرئيسي
يتم هذا الإجراء فقط بعد اكتمال جميع ميزات الموديول واختبار التكامل الشامل بين الموديولات:
```powershell
git checkout main
git merge module/identity --no-ff -m "release: merge module/identity into main"
git push origin main
```
ثم في المستودع الرئيسي (`HamoolaProject`)، يتم تحديث فرع `Hamoola/Backend` ليرتبط بالـ Commit الجديد.
