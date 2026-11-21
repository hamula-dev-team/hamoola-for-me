# سجل توحيد الوثائق ومصدرها

**التنفيذ:** إعادة تنظيم الوثائق تحت Hamoula-Mobile-Engineering، مع إبقاء المصدر خارج مشروع Flutter. يصف هذا السجل النقل الفعلي، ولا يثبت اعتماد أي محتوى موسوم بمسودة أو مقترح.

## 1. وثائق مشروع Flutter

المصدر السابق: hamoola-mobile/docs (25 عنصرًا: 24 ملف .md وملف Mobile_MVP بلا امتداد).

| العنصر المصدر | الوجهة والحالة |
|---|---|
| 00-دليل-التوثيق.md | archive/historical-analysis/Legacy-Documentation-Policy.md؛ أُنشئت سياسة حديثة في 08-Development-Guidelines/Documentation-Policy.md وفق موقع الوثائق المعتمد |
| 01-نظرة-عامة-على-المشروع.md | 00-Project-Foundation/Project-Scope-and-Overview.md |
| 06-نظام-التسمية.md | 08-Development-Guidelines/Naming-Conventions.md |
| 07-التصميم-والواجهة.md | 03-UI-UX-Design/Design-Reference.md |
| 09-سجل-التغييرات.md | 10-Open-Questions-and-Decisions/Change-History.md |
| Hamoola_Mobile_Cargo_Lifecycle_and_Business_Rules.md | 01-Business-Requirements/ بالاسم نفسه؛ نُقل دون تعديل المحتوى |
| Hamoola_Mobile_Cargo_Lifecycle_Preliminary_Compatibility_Review.md | 09-Progress-and-Readiness/Cargo-Lifecycle-Compatibility-Review.md |
| Mobile_Architecture_Audit.md | 04-Mobile-Architecture/Mobile-Architecture-Audit.md |
| Mobile_Backend_Feature_Mapping.md | 05-Data-and-API/Backend-Feature-Mapping.md |
| Mobile_Refactoring_Roadmap.md | 09-Progress-and-Readiness/Refactoring-Roadmap-Proposed.md |
| Mobile_Target_Architecture.md | 04-Mobile-Architecture/Target-Architecture-Proposed.md |
| ADR-001 إلى ADR-008 | 04-Mobile-Architecture/decisions/، بأسماء إنجليزية تعكس أرقام وعناوين القرارات |
| استراتيجية-البيئات.md ودورة-نشر-تطبيق-الموبايل.md | 09-Progress-and-Readiness/Environment-Strategy.md وMobile-Release-Process.md |
| سياسة-إدارة-الكود.md | 08-Development-Guidelines/Code-and-Git-Policy.md |
| معمارية-التطبيق.md | archive/historical-analysis/Legacy-Flutter-Architecture.md؛ مرجع تاريخي متباين مع التطبيق الحالي |
| Identity_UserManagement_Architecture_Reference.md | 05-Data-and-API/Identity_UserManagement_Architecture_Reference.md |
| Mobile_MVP (بلا امتداد) | لم يُبقَ كنسخة ثانية: مطابق بايتًا ببايت لـREADME القديم في مجموعة docs_mobile_mvp بحسب SHA-256؛ حُفظت نسخة واحدة في archive/legacy-mvp/README.md |

## 2. وثائق MVP الخارجية

المصدر السابق: D:\HamulaProject\Mobile\docs\docs_mobile_mvp (7 ملفات).

| العنصر المصدر | الوجهة والحالة |
|---|---|
| 01-نطاق-العمل-وسيناريوهات-العميل.md | 06-Features-Specifications/Client-MVP-Draft.md، مسودة |
| 02-نطاق-العمل-وسيناريوهات-التاجر.md | 06-Features-Specifications/Merchant-MVP-Draft.md، مسودة |
| 03-نطاق-العمل-وسيناريوهات-السائق.md | 06-Features-Specifications/Driver-MVP-Draft.md، مسودة |
| README.md | archive/legacy-mvp/README.md؛ روابطه محدّثة إلى الملفات بعد النقل |
| 04-دورة-حياة-الطلب-والرحلة.md | archive/legacy-mvp/Legacy-Order-and-Trip-Lifecycle.md |
| 05-خريطة-الشاشات-والمسارات.md | archive/legacy-mvp/Legacy-Screen-and-Route-Map.md |
| 06-هيكل-البيانات-المحلية.md | archive/legacy-mvp/Legacy-Local-Data-Model.md |

حُفظ محتوى مواصفات الأدوار دون إعادة صياغة، مع إضافة تنبيه أعلى كل ملف يوضح حالة المسودة ومرجعية قواعد Cargo.

## 3. حزمة تدقيق النموذج الأولي

المصدر السابق: حزمة تدقيق النموذج الأولي (20 ملف .md و3 مخططات .mmd)، وقد نُقلت مادتها إلى الأقسام الحالية والأرشيف.

- Project-Overview.md إلى 00-Project-Foundation/Prototype-Project-Snapshot.md.
- Customer-Flows.md وMerchant-Flows.md وDriver-Flows.md إلى 02-User-Flows.
- Screen-Inventory.md وScreen-Details.md وملفا التصميم إلى 03-UI-UX-Design.
- Code-Quality.md وDesign-Patterns.md وSOLID-Analysis.md وState-Management.md إلى 04-Mobile-Architecture/assessments.
- Current-Architecture.md وTechnical-Structure.md حُفظا في archive/historical-analysis لتقليل تكرار وصف الحالة مع التدقيق المعماري الأحدث.
- Backend-Integration-Readiness.md إلى 05-Data-and-API.
- Testing-Analysis.md وREADME الخاص بغياب screenshots إلى 07-Testing-and-Quality.
- Completed-And-Pending.md إلى 09-Progress-and-Readiness.
- Decisions-And-Questions.md إلى 10-Open-Questions-and-Decisions.
- README الأصلي للتدقيق إلى archive/historical-analysis/Prototype-Audit-README.md.
- مخططات العميل والسائق والتاجر بقيت في assets/diagrams.

## 4. سياسة المصدر بعد النقل

- مرجع الوثائق الوحيد هو هذا المجلد الخارجي.
- hamoola-mobile/docs يحتوي README إحالة فقط، وREADME مشروع Flutter يشير إلى المرجع الخارجي.
- أُزيلت مجموعة docs_mobile_mvp القديمة بعد نقل ملفاتها، وأُزيلت النسخة المتطابقة الوحيدة المثبتة بالمقارنة.
- حُفظت الوثائق القديمة المتعارضة أو المقترحة في archive، ولم تُحوّل إلى قرارات أو عقود.



## 5. وثائق تنظيمية أُنشئت أو حُدثت أثناء التوحيد

- README.md: فهرس المرجع الموحد وسياسة الحالات والروابط.
- 00-Project-Foundation/Project-Status.md: يفصل Current State وTarget State وPending Work وBackend Integration Status.
- 10-Open-Questions-and-Decisions/Decision-Register.md وDocumentation-Conflicts.md: يسجلان التوجيهات الصريحة والتعارضات المفتوحة.
- 07-Testing-and-Quality/Non-Functional-Requirements-and-Gaps.md: يجمع المتطلبات الموثقة والفجوات دون إنشاء معايير جديدة.
- 08-Development-Guidelines/Contributor-and-Agent-Guide.md وDocumentation-Policy.md: يوحدان إرشاد المساهمين وسياسة موقع الوثائق.
- README داخل hamoola-mobile وhamoola-mobile/docs: إحالة إلى هذا الدليل الخارجي فقط.
- حُدثت روابط الوثائق المنقولة، وعُلّمت مواصفات الأدوار الثلاثة كمسودات. حُفظت النصوص الأصلية الأخرى في مواقعها الجديدة دون إعادة صياغة قواعدها.
