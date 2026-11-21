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
6. **إدارة المهام عبر GitHub Issues:**
   - لا كود بدون Issue مسجلة مسبقاً.
   - الالتزام بربط فروع الميزات ورسائل الـ Commit بأرقام الـ Issues (`Fixes #X`, `Relates to #X`).
7. **الالتزام الصارم بتعريف الاكتمال (DoD):**
   - مطابقة مبادئ SOLID وClean Architecture.
   - بناء الحل بنسبة 100% (0 Errors).
   - نجاح 100% لجميع اختبارات الـ Unit واختبارات الـ HTTP Integration (150/150 اختباراً حالياً + اختبارات الميزة الجديدة).
8. **الرجوع لمهارة المشروع الأساسية:** مهارة المشروع الأساسية هي `$engineering-partner`.
9. **حدود التوقف وطلب الموافقة:**
   - اتخذ القرارات الهندسية والبرمجية الروتينية باستقلالية.
   - توقف واطلب الموافقة فقط عند: القرارات التجارية/الوظيفية، سياسات الصلاحيات، التغييرات المعمارية الكبرى، أو أي خطر يمس أمان وسلامة البيانات.

---

## 2. خريطة الأدلة التفصيلية (Documentation Index)

| الدليل | مساره | الغرض منه |
| :--- | :--- | :--- |
| **دليل المساهمة وسير العمل** | [CONTRIBUTING.md](file:///d:/None/HamoolaProject/CONTRIBUTING.md) | إعداد البيئة، استنساخ Subtree، الفروع، وإجراءات PR |
| **استراتيجية الفروع الموحدة** | [branching-strategy.md](file:///d:/None/HamoolaProject/docs/git/branching-strategy.md) | هيكل الفروع للمستودع الرئيسي والباك إند وقواعد التسمية |
| **دليل مزامنة Subtree** | [repository-sync-strategy.md](file:///d:/None/HamoolaProject/docs/git/repository-sync-strategy.md) | سحب ودفع تحديثات Subtree بين المستودعين ثنائية الاتجاه |
| **دليل Issues وPull Requests** | [issues-and-pull-requests.md](file:///d:/None/HamoolaProject/docs/github/issues-and-pull-requests.md) | نظام الـ Labels، قوالب الـ Issues، وقواعد ربط الـ PRs |
| **سير عمل Agile/Scrum** | [scrum-workflow.md](file:///d:/None/HamoolaProject/docs/agile-scrum/scrum-workflow.md) | دورة الـ Sprint، مراسم Scrum، معايير DoR وDoD، ولوحة المشروع |
| **دليل التخطيط للـ Sprint** | [sprint-planning-guide.md](file:///d:/None/HamoolaProject/docs/agile-scrum/sprint-planning-guide.md) | مقاييس تقدير الجهد والـ Story Points وسعة الفريق |
| **قائمة المهام وخطة Sprint 1** | [initial-product-backlog-sprint-1.md](file:///d:/None/HamoolaProject/docs/agile-scrum/initial-product-backlog-sprint-1.md) | الـ Backlog المستخرج من التدقيق وخطة الـ Sprint الأول |
| **ميثاق إدارة مهام الوكلاء** | [agent-task-management.md](file:///d:/None/HamoolaProject/docs/ai/agent-task-management.md) | تكليف الوكلاء عبر Issues ومنع تضارب التعديل المتوازي |
| **إجراءات الإصدار المستقر** | [stable-release-process.md](file:///d:/None/HamoolaProject/docs/releases/stable-release-process.md) | معايير النسخة المستقرة ودمج فرع التكامل في `main` |
