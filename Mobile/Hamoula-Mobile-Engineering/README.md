# Hamoola Mobile Engineering

هذه هي قاعدة المعرفة الهندسية المرجعية لتطبيق Hamoola Mobile. موقعها خارج مصدر Flutter في:
D:\HamulaProject\Mobile\Hamoula-Mobile-Engineering

## المرجعية والحالة

- مرجع دورة حياة الحمولة وقواعد العمل المعتمد هو [Hamoola Mobile Cargo Lifecycle and Business Rules](01-Business-Requirements/Hamoola_Mobile_Cargo_Lifecycle_and_Business_Rules.md). نُقل دون تعديل للمحتوى.
- نطاق تطبيق الموبايل الحالي هو Client وMerchant وDriver. لا توجد واجهات TransportOffice أو Administration في هذا النطاق.
- وثائق MVP المؤرشفة أو الموسومة كمسودات لا تتغلب على مرجع دورة حياة الحمولة ولا تمثل عقود Backend.
- كل ما يصف معمارية مستقبلية أو API غير موثق يظل مقترحًا أو معلّقًا حتى اعتماده.

## دليل الأقسام

- [الملخص الحالي والحالة](00-Project-Foundation/Project-Status.md)
- [نظرة المنتج والنطاق](00-Project-Foundation/Project-Scope-and-Overview.md)
- [قواعد الأعمال](01-Business-Requirements/Hamoola_Mobile_Cargo_Lifecycle_and_Business_Rules.md)
- [تدفقات الأدوار](02-User-Flows/Client-Flows.md) · [التاجر](02-User-Flows/Merchant-Flows.md) · [السائق](02-User-Flows/Driver-Flows.md)
- [جرد الشاشات الحالي](03-UI-UX-Design/Prototype-Screen-Inventory.md) · [نظام التصميم](03-UI-UX-Design/Current-Design-System.md)
- [تدقيق المعمارية الحالية](04-Mobile-Architecture/Mobile-Architecture-Audit.md) · [المعمارية المقترحة](04-Mobile-Architecture/Target-Architecture-Proposed.md)
- [ربط مجالات Backend بميزات Flutter](05-Data-and-API/Backend-Feature-Mapping.md) · [جاهزية الربط](05-Data-and-API/Backend-Integration-Readiness.md)
- [مسودات مواصفات الأدوار](06-Features-Specifications/Client-MVP-Draft.md) · [التاجر](06-Features-Specifications/Merchant-MVP-Draft.md) · [السائق](06-Features-Specifications/Driver-MVP-Draft.md)
- [الاختبارات والجودة](07-Testing-and-Quality/Testing-Analysis.md) · [المتطلبات غير الوظيفية والفجوات](07-Testing-and-Quality/Non-Functional-Requirements-and-Gaps.md)
- [إرشادات التطوير](08-Development-Guidelines/Naming-Conventions.md) · [سياسة الكود وGit](08-Development-Guidelines/Code-and-Git-Policy.md) · [سياسة التوثيق](08-Development-Guidelines/Documentation-Policy.md) · [دليل المطورين ووكلاء البرمجة](08-Development-Guidelines/Contributor-and-Agent-Guide.md)
- [الجاهزية وخطة إعادة التنظيم](09-Progress-and-Readiness/Completed-And-Pending.md) · [الخطة المقترحة](09-Progress-and-Readiness/Refactoring-Roadmap-Proposed.md)
- [سجل القرارات](10-Open-Questions-and-Decisions/Decision-Register.md) · [التعارضات](10-Open-Questions-and-Decisions/Documentation-Conflicts.md) · [سجل النقل](10-Open-Questions-and-Decisions/Consolidation-Manifest.md)
- [الأرشيف](archive/)

## قراءة الحالات

- **الحالي:** ما تم التحقق منه في مصدر Flutter أو الوثائق المعتمدة.
- **مقترح:** تصميم أو خطة مستقبلية غير معتمدة للتنفيذ.
- **معلّق:** سؤال لم يُحسم؛ لا يُعامل كقاعدة.
- **مرجعي/تاريخي:** وثيقة محفوظة للسياق ولا تثبت وحدها سلوك التطبيق الحالي.

## حدود المعرفة الحالية

المجلد المتاح هنا يحتوي مشروع Flutter ووثائقه، ولا يحتوي مصدر Backend أو OpenAPI لبقية المجالات. خريطة Backend أولية للتنسيق فقط، وليست تعريفًا لعقود أو endpoints.



