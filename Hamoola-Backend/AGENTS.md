# Hamoola Platform — AI Agents Master Guidelines & Unified Policy (Backend Subtree)

مرحباً بك في مجلد الباك إند لمنصة **حمولة (Hamoola)** (`Hamoola-Backend/` ضمن مستودع `HamoolaProject`).  
هذا المستند هو نقطة الدخول الإلزامية لوكلاء الذكاء الاصطناعي والمهندسين العاملين على الباك إند.

---

## 1. القواعد العامة غير القابلة للتفاوض (Non-Negotiable Rules)

1. **قراءة هذا الملف أولاً:** قبل بدء أي عمل أو كتابة أي كود، يجب قراءة هذا الملف والرجوع إلى الأدلة المرجعية المعتمدة أدناه.
2. **فحص Git Status والمسار:** تحقق دائماً من الفرع الحالي ونظافة الشجرة عبر `git status` قبل إجراء أي تعديل.
3. **حظر التعديل المباشر على `main`:** يُمنع منعاً باتاً تنفيذ أي Commit مباشر على فرع `main`.
4. **منع الـ Force Push والحذف التعسفي:** يُحظر استخدام `git push --force`، أو حذف أي فروع نشطة، أو حذف تاريخ Git تحت أي ظرف.
5. **الالتزام ببنية Git Subtree والتكامل:**
   - تطبيقات الواجهات مدارة في المستودع الرئيسي (`../Mobile/`, `../AdminWeb/`, `../OfficeWeb/`) وتتبع فروع `frontend/*`.
   - كود الباك إند مدمج كـ **Git Subtree** تحت مجلد `Hamoola-Backend/`.
   - مستودع الباك إند المستقل (`hamula-backend`) يدار بشكل منفصل، ويتم تكامله مع المستودع الرئيسي حصراً عبر فرع `Hamoola/Backend`.
6. **الالتزام بالمعيار المعماري الموحد للمجلدات والملفات:**
   - يجب الالتزام الصارم بدليل [module-folder-structure-standard.md](../docs/architecture/module-folder-structure-standard.md).
   - المعمارية المعتمدة: Layer-Based على مستوى الموديول (`APIs`, `Application`, `Domain`, `Infrastructure`) + Feature-Based داخل الطبقات.
   - لكل موديول نقطة تسجيل معمارية واحدة `ModuleRegistration.cs` في جذره.
   - يُمنع إنشاء مجلدات فارغة أو واجهات واستخراجات غير مستخدمة.
7. **إدارة المهام عبر GitHub Issues:**
   - لا كود بدون Issue مسجلة مسبقاً.
   - الالتزام بربط فروع الميزات ورسائل الـ Commit بأرقام الـ Issues (`Fixes #X`, `Relates to #X`).
8. **الالتزام الصارم بتعريف الاكتمال (DoD):**
   - مطابقة مبادئ SOLID وClean Architecture واجتياز اختبارات المعمارية (`ArchitectureTests`) المضمنة داخل مشاريع اختبارات الموديولات (`Hamoola.Identity.Tests`, `Hamoola.UserManagement.Tests`, `Hamoola.Administration.Tests`).
   - بناء الحل `Hamoola.slnx` بنسبة 100% (`0 Errors`).
   - تشغيل واجتياز اختبارات الـ Unit واختبارات الـ HTTP Integration (`Hamoola.Api.IntegrationTests`) مع التحقق الفعلي من عدم وجود تراجعات.
9. **الرجوع لمهارة المشروع الأساسية:** مهارة المشروع الأساسية هي `$engineering-partner`.
10. **حدود التوقف وطلب الموافقة:**
    - اتخذ القرارات الهندسية والبرمجية الروتينية باستقلالية.
    - توقف واطلب الموافقة فقط عند: القرارات التجارية/الوظيفية، سياسات الصلاحيات، التغييرات المعمارية الكبرى، أو أي خطر يمس أمان وسلامة البيانات.

---

## 2. خريطة الأدلة التفصيلية (Documentation Index)

| الدليل | مساره | الغرض منه |
| :--- | :--- | :--- |
| **نظرة عامة على الباك إند** | [README.md](./README.md) | بنية `Hamoola.slnx` (16 مشروعاً)، الموديولات المنفذة والهيكلية، وأوامر البناء والاختبار |
| **المعيار المعماري للمجلدات** | [module-folder-structure-standard.md](../docs/architecture/module-folder-structure-standard.md) | المعيار المعتمد لهيكلية الموديولات، تنظيم الطبقات والـ Features، ونقطة التسجيل |
| **حدود الموديولات والتكامل** | [module-boundaries.md](../docs/architecture/module-boundaries.md) | قواعد عزل الموديولات، استقلالية البيانات، والتكامل عبر العقود |
| **فصل مسؤوليات Backend وFlutter** | [backend-flutter-responsibility-separation-policy.md](../docs/architecture/backend-flutter-responsibility-separation-policy.md) | الفصل الصارم بين منطق الأعمال في الخادم وتجربة المستخدم في التطبيق |
| **المرجع التقني لموديول Identity** | [identity-module-reference.md](../docs/architecture/identity/identity-module-reference.md) | المرجع المعتمد لواجهات Identity، الجلسات، JWT/OTP، مخطط `identity`، والقيود الفعلية |
| **دليل المساهمة (الباك إند)** | [CONTRIBUTING.md](./CONTRIBUTING.md) | إعداد البيئة، الفروع، قواعد بيانات الاختبار المعزولة، و`user-secrets` |
| **دليل المساهمة (المستودع الرئيسي)** | [CONTRIBUTING.md](../CONTRIBUTING.md) | دليل المساهمة الموحد للمستودع الرئيسي بالكامل |
| **سير عمل ميزات الباك إند** | [backend-feature-workflow.md](docs/agile-scrum/backend-feature-workflow.md) | دورة تنفيذ الميزات البرمجية داخل الباك إند |
| **دليل وكيل الباك إند** | [backend-agent-guide.md](docs/ai/backend-agent-guide.md) | إرشادات العمل الخاصة بوكلاء الباك إند |
| **دليل وكلاء التطوير العام** | [agent-development-guide.md](../docs/ai/agent-development-guide.md) | قواعد التطوير المشتركة للوكلاء على مستوى المستودع |
| **استراتيجية الفروع (الباك إند)** | [branching-strategy.md](docs/git/branching-strategy.md) | قواعد تسمية وفصل فروع الباك إند |
| **استراتيجية الفروع (الموحدة)** | [branching-strategy.md](../docs/git/branching-strategy.md) | هيكل الفروع للمستودع الرئيسي وتكامل Subtree |
| **دليل Issues وPull Requests** | [issues-and-pull-requests.md](docs/github/issues-and-pull-requests.md) | قوالب الـ Issues، الـ Labels، وقواعد ربط الـ PRs في الباك إند |
| **إجراءات الإصدار المستقر** | [stable-release-process.md](../docs/releases/stable-release-process.md) | معايير النسخة المستقرة ودمج فرع التكامل في `main` |
