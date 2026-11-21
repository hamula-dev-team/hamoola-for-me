# Hamoola Platform — AI Agents Master Guidelines & Unified Policy

مرحباً بك في المستودع الرئيسي لمنصة **حمولة (Hamoola)** (`HamoolaProject`).  
هذا المستند هو نقطة الدخول والميثاق الإلزامي لجميع وكلاء الذكاء الاصطناعي (AI Agents) والمساعدين البرمجيين والمهندسين.

---

## 1. القواعد العامة غير القابلة للتفاوض (Non-Negotiable Rules)

1. **قراءة هذا الملف أولاً:** قبل بدء أي عمل أو كتابة أي كود، يجب قراءة هذا الملف والرجوع إلى الأدلة المتخصصة في مجلد `docs/`.
2. **فحص Git Status والمسار:** تحقق دائماً من الفرع الحالي ونظافة الشجرة عبر `git status` قبل إجراء أي تعديل.
3. **حظر التعديل المباشر على `main`:** يُمنع منعاً باتاً تنفيذ أي Commit مباشر على فرع `main`.
4. **منع الـ Force Push والحذف:** يُحظر استخدام `git push --force`، أو حذف أي فروع، أو حذف تاريخ Git تحت أي ظرف.
5. **الالتزام بالهيكلية ومسارات المشاريع:**
   - الواجهات وتطبيقات الويب والموبايل مدارة داخل هذا المستودع (`Mobile`, `AdminWeb`, `OfficeWeb`) وتتبع فروع `frontend/*`.
   - الباك إند مدار في مستودع مستقل (`Hamoola-Backend`) مرتبط كـ Git Submodule، ويُدار تكامله في المستودع الرئيسي حصراً عبر فرع `Hamoola/Backend`.
6. **عدم اختراع ميزات أو متطلبات:** التزم بنطاق المهمة الموكلة إليك ومعايير القبول المعتمدة.
7. **الرجوع لمهارة المشروع:** مهارة المشروع الأساسية هي `$engineering-partner` (`C:\Users\Mostafa Tonin\.gemini\config\skills\engineering-partner\SKILL.md`).
8. **حدود التوقف وطلب الموافقة:**
   - اتخذ القرارات الهندسية والبرمجية الروتينية باستقلالية.
   - توقف واطلب الموافقة فقط عند: القرارات التجارية/الوظيفية، سياسات الصلاحيات، التغييرات المعمارية الكبرى، أو أي خطر يمس أمان وسلامة البيانات.

---

## 2. خريطة الأدلة التفصيلية (Documentation Index)

| الدليل | مساره | الغرض منه |
| :--- | :--- | :--- |
| **دليل المساهمة وسير العمل** | [CONTRIBUTING.md](file:///D:/None/HamoolaProject/CONTRIBUTING.md) | إعداد البيئة، الفروع، فتح Pull Requests، وقواعد الكود |
| **بنية المستودعات والمشاريع** | [repository-structure.md](file:///D:/None/HamoolaProject/docs/architecture/repository-structure.md) | تفصيل بنية المنصة وعلاقة Submodule والمشاريع الأربعة |
| **استراتيجية الفروع** | [branching-strategy.md](file:///D:/None/HamoolaProject/docs/git/branching-strategy.md) | هيكل الفروع للمستودع الرئيسي والباك إند وقواعد التسمية |
| **سير العمل اليومي للـ Git** | [development-workflow.md](file:///D:/None/HamoolaProject/docs/git/development-workflow.md) | أوامر Git خطوة بخطوة من إنشاء الفرع حتى الدمج |
| **دليل تنفيذ الميزات** | [feature-development-guide.md](file:///D:/None/HamoolaProject/docs/development/feature-development-guide.md) | دورة حياة الـ Feature من 7 مراحل من التحليل إلى الدمج |
| **معايير الاختبار والمراجعة** | [testing-and-review.md](file:///D:/None/HamoolaProject/docs/development/testing-and-review.md) | متطلبات الجودة، الاختبارات الآلية، ومراجعة PR |
| **دليل الوكلاء والسرب** | [agent-development-guide.md](file:///D:/None/HamoolaProject/docs/ai/agent-development-guide.md) | قواعد Swarm / Subagents ومنع التضارب في التعديل المتوازي |
| **قالب تكليف الوكلاء** | [agent-task-template.md](file:///D:/None/HamoolaProject/docs/ai/agent-task-template.md) | القالب الموحد لتكليف أي وكيل بمهمة محددة |
| **إجراءات الإصدار المستقر** | [stable-release-process.md](file:///D:/None/HamoolaProject/docs/releases/stable-release-process.md) | معايير النسخة المستقرة، تحديث main، وتحديث Submodule |
