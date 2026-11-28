# Hamoola Platform — AI Agents Master Guidelines & Unified Policy

مرحباً بك في المستودع الرئيسي لمنصة **حمولة (Hamoola)** (`HamoolaProject`).  
هذا المستند هو نقطة الدخول والميثاق الإلزامي لجميع وكلاء الذكاء الاصطناعي (AI Agents) والمساعدين البرمجيين والمهندسين.

---

## 1. القواعد العامة غير القابلة للتفاوض (Non-Negotiable Rules)

1. **قراءة هذا الملف أولاً:** قبل بدء أي عمل أو كتابة أي كود، يجب قراءة هذا الملف والرجوع إلى الأدلة المتخصصة في مجلد `docs/`.
2. **فحص Git Status والمسار:** تحقق دائماً من الفرع الحالي ونظافة الشجرة عبر `git status` قبل إجراء أي تعديل.
3. **حظر التعديل المباشر على `main`:** يُمنع منعاً باتاً تنفيذ أي Commit مباشر على فرع `main`.
4. **منع الـ Force Push والحذف التعسفي:** يُحظر استخدام `git push --force`، أو حذف أي فروع نشطة، أو حذف تاريخ Git تحت أي ظرف.
5. **الالتزام ببنية Git Subtree والتكامل:**
   - الواجهات وتطبيقات الويب والموبايل مدارة داخل هذا المستودع (`Mobile`, `AdminWeb`, `OfficeWeb`) وتتبع فروع `frontend/*`.
   - كود الباك إند مدمج بالكامل كـ **Git Subtree** تحت مجلد `Hamoola-Backend/`.
   - مستودع الباك إند المستقل (`hamula-backend`) يدار بشكل منفصل، ويتم تكامله مع المستودع الرئيسي حصراً عبر فرع `Hamoola/Backend`.
6. **الالتزام بالمعيار المعماري الموحد للمجلدات والملفات:**
   - يجب الالتزام الصارم بدليل [module-folder-structure-standard.md](file:///d:/None/HamoolaProject/docs/architecture/module-folder-structure-standard.md).
   - المعمارية المعتمدة: Layer-Based على مستوى الموديول (APIs, Application, Domain, Infrastructure) + Feature-Based داخل الطبقات.
   - لكل موديول نقطة تسجيل معمارية واحدة `ModuleRegistration.cs` في جذره.
   - يُمنع إنشاء مجلدات فارغة أو واجهات واستخراجات غير مستخدمة.
7. **إدارة المهام عبر GitHub Issues:**
   - لا كود بدون Issue مسجلة مسبقاً.
   - الالتزام بربط فروع الميزات ورسائل الـ Commit بأرقام الـ Issues (`Fixes #X`, `Relates to #X`).
8. **الالتزام الصارم بتعريف الاكتمال (DoD):**
   - مطابقة مبادئ SOLID وClean Architecture وخضوع الكود لاختبارات `ArchitectureTests`.
   - بناء الحل بنسبة 100% (0 Errors).
   - نجاح 100% لجميع اختبارات الـ Unit واختبارات الـ HTTP Integration (158/158 اختباراً حالياً).
9. **الرجوع لمهارة المشروع الأساسية:** مهارة المشروع الأساسية هي `$engineering-partner`.
10. **حدود التوقف وطلب الموافقة:**
    - اتخذ القرارات الهندسية والبرمجية الروتينية باستقلالية.
    - توقف واطلب الموافقة فقط عند: القرارات التجارية/الوظيفية، سياسات الصلاحيات، التغييرات المعمارية الكبرى، أو أي خطر يمس أمان وسلامة البيانات.

---

## 2. خريطة الأدلة التفصيلية (Documentation Index)

| الدليل | مساره | الغرض منه |
| :--- | :--- | :--- |
| **المعيار المعماري للمجلدات** | [module-folder-structure-standard.md](file:///d:/None/HamoolaProject/docs/architecture/module-folder-structure-standard.md) | المعيار المعتمد لهيكلية الموديولات، تنظيم الطبقات والـ Features، ونقطة التسجيل |
| **القرارات المعتمدة الموحدة (V1)** | [approved-product-and-system-decisions.md](file:///d:/None/HamoolaProject/docs/architecture/approved-product-and-system-decisions.md) | المرجع المعتمد الشامل لقرارات الهوية والمستخدمين والتوثيق والجلسات والأجهزة وPWA |
| **قرارات إدارة السائقين والمركبات (V1)** | [driver-management-decisions.md](file:///d:/None/HamoolaProject/docs/architecture/driver-management-decisions.md) | المرجع الرسمي لقرارات السائق ورخصة القيادة والمركبة والقاطرة والمقطورة (`DR-001` إلى `DR-003`) والتعارضات والنقاط المفتوحة |
| **مصفوفة تتبع القرارات والشرائح** | [decision-traceability-matrix-and-vertical-slices.md](file:///d:/None/HamoolaProject/docs/architecture/decision-traceability-matrix-and-vertical-slices.md) | مصفوفة مطابقة القرارات مع الكود وقاعدة البيانات وخارطة طريق الشرائح الرأسية 1-5 |
| **حدود الموديولات والتكامل** | [module-boundaries.md](file:///d:/None/HamoolaProject/docs/architecture/module-boundaries.md) | قواعد عزل الموديولات، استقلالية البيانات، والتكامل عبر العقود |
| **دليل المساهمة وسير العمل** | [CONTRIBUTING.md](file:///d:/None/HamoolaProject/CONTRIBUTING.md) | إعداد البيئة، استنساخ Subtree، الفروع، وإجراءات PR |
| **استراتيجية الفروع الموحدة** | [branching-strategy.md](file:///d:/None/HamoolaProject/docs/git/branching-strategy.md) | هيكل الفروع للمستودع الرئيسي والباك إند وقواعد التسمية |
| **دليل مزامنة Subtree** | [repository-sync-strategy.md](file:///d:/None/HamoolaProject/docs/git/repository-sync-strategy.md) | سحب ودفع تحديثات Subtree بين المستودعين ثنائية الاتجاه |
| **دليل Issues وPull Requests** | [issues-and-pull-requests.md](file:///d:/None/HamoolaProject/docs/github/issues-and-pull-requests.md) | نظام الـ Labels، قوالب الـ Issues، وقواعد ربط الـ PRs |
| **سير عمل Agile/Scrum** | [scrum-workflow.md](file:///d:/None/HamoolaProject/docs/agile-scrum/scrum-workflow.md) | دورة الـ Sprint، مراسم Scrum، معايير DoR وDoD، ولوحة المشروع |
| **دليل التخطيط للـ Sprint** | [sprint-planning-guide.md](file:///d:/None/HamoolaProject/docs/agile-scrum/sprint-planning-guide.md) | مقاييس تقدير الجهد والـ Story Points وسعة الفريق |
| **قائمة المهام وخطة Sprint 1** | [initial-product-backlog-sprint-1.md](file:///d:/None/HamoolaProject/docs/agile-scrum/initial-product-backlog-sprint-1.md) | الـ Backlog المستخرج من التدقيق وخطة الـ Sprint الأول |
| **ميثاق إدارة مهام الوكلاء** | [agent-task-management.md](file:///d:/None/HamoolaProject/docs/ai/agent-task-management.md) | تكليف الوكلاء عبر Issues ومنع تضارب التعديل المتوازي |
| **إجراءات الإصدار المستقر** | [stable-release-process.md](file:///d:/None/HamoolaProject/docs/releases/stable-release-process.md) | معايير النسخة المستقرة ودمج فرع التكامل في `main` |
