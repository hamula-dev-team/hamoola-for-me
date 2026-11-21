# دليل تنفيذ الميزات في الباك إند — Backend Feature Development Lifecycle

دورة عمل موحدة من 7 مراحل لتطوير ميزات Hamoola Backend بجودة وموثوقية عالية.

---

## المرحلة الأولى: فهم المهمة وتحليل المتطلبات (Requirements Discovery)
- قراءة وصف الميزة ومتطلبات الأعمال.
- مراجعة القرارات المعمارية السابقة في `docs/02-القرارات-المعمارية/`.
- فحص واجهات وكيانات الموديول المعني في الكود الحالي.
- كتابة معايير قبول واضحة (Acceptance Criteria).

## المرحلة الثانية: إنشاء فرع الميزة (Branch Setup)
```powershell
git checkout module/{module-name}
git pull origin module/{module-name}
git checkout -b feature/{module-name}/{feature-name}
```

## المرحلة الثالثة: التحليل والتصميم المعماري (Analysis & Architecture)
- تحديد الطبقات المتأثرة (`Domain`, `Application`, `APIs`, `Infrastructure`).
- تصميم الكيانات والكائنات القيمية في `Domain`.
- تنظيم حالات الاستخدام داخل `Application/Features/{FeatureName}/` (Commands, Queries, DTOs, Services).
- التحقق من عدم وجود كسر لأي عقود مشتركة في `BuildingBlocks`.

## المرحلة الرابعة: التنفيذ البرمجي (Implementation)
- كتابة الكود داخل النطاق المخصص بدقة متناهية.
- استخدام التخزين In-Memory المحمي Thread-Safe عبر Interfaces واضحة.
- تجنب خلط المسؤوليات أو تعديل ملفات تتبع موديولات أخرى.
- الالتزام بنمط Clean Architecture.

## المرحلة الخامسة: الاختبار والتحقق الآلي (Testing & Verification)
- كتابة اختبارات الوحدة واختبارات التكامل في مشروع `tests/{Module}.Tests`.
- تشغيل التحقق الكامل:
  ```powershell
  dotnet build Hamoola.slnx
  dotnet test Hamoola.slnx
  ```
- التأكد من اجتياز 100% من الاختبارات دون أي تحذير أو خطأ.

## المرحلة السادسة: مراجعة الجودة وضمان المعايير (QA Review)
- مراجعة الفروقات عبر `git diff`.
- التأكد من عدم وجود بيانات حساسة أو أسرار (Secrets) في الكود أو الإعدادات.
- التحقق من تحديث التوثيق ذي الصلة.

## المرحلة السابعة: الدمج والمزامنة (Safe Merge)
```powershell
git checkout module/{module-name}
git merge feature/{module-name}/{feature-name} --no-ff -m "merge: feat({module-name}) {feature-name}"
git push origin module/{module-name}
```
*(ملاحظة: لا تحذف فرع الـ Feature بعد الدمج).*
