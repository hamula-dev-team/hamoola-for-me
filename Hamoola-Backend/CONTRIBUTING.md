# Hamoola Backend — Contributing Guide

دليل المساهمة الموحد لتطوير واختبار وإدارة مستودع الباك إند في منصة **Hamoola**.

---

## 1. متطلبات بيئة العمل

- **.NET SDK:** 10.0+
- **الحل البرمجي:** `Hamoola.slnx`
- **أداة إدارة الحزم:** NuGet

---

## 2. أوامر البناء والاختبار الأساسية

```powershell
# بناء الحل بالكامل
dotnet build Hamoola.slnx

# تشغيل جميع الاختبارات الآلية (150 اختباراً)
dotnet test Hamoola.slnx --no-build
```

---

## 3. دورة تطوير ميزة في الباك إند

1. مراجعة الـ Issue المعتمدة في GitHub ومعايير القبول.
2. التفرع من فرع الموديول المطابق:
   ```powershell
   git checkout module/identity
   git pull origin module/identity
   git checkout -b feature/identity/issue-20-jwt-refresh
   ```
3. كتابة الكود والاختبارات ومطابقة معايير SOLID.
4. التأكد من نجاح جميع الاختبارات: `dotnet test Hamoola.slnx`.
5. دمج الميزة في فرع الموديول بـ Merge Commit (`--no-ff`).
6. دمج الموديول في `main` بعد استكمال المرحلة، ثم مزامنة `main` إلى المستودع الرئيسي عبر Git Subtree.
