# Hamoola Platform — AI Agents Master Guidelines (`AGENTS.md`)

مرحباً بك في مستودع **منصة حمولة (`HamoolaProject`)**.  
هذا المستند هو نقطة الدخول الإلزامية لجميع وكلاء الذكاء الاصطناعي والمهندسين، ويعمل بالتكامل مع [.antigravity/rules.md](./.antigravity/rules.md) وسياق المشروع في [docs/AI_CONTEXT.md](./docs/AI_CONTEXT.md).

---

## 1. القواعد غير القابلة للتفاوض (Non-Negotiable Rules)

1. **اقرأ المراجع الأربعة أولاً:**
   - [.antigravity/rules.md](./.antigravity/rules.md) (الدستور والقواعد الملزمة).
   - [docs/AI_CONTEXT.md](./docs/AI_CONTEXT.md) (الحالة الحية والمكونات).
   - [docs/WORKFLOW.md](./docs/WORKFLOW.md) (سير العمل لـ Git وWorktrees وDocker وCI و`WebShared`).
   - [docs/القرارات/DEC-BE-001-دورة-حياة-الحمولة-الكاملة.md](./docs/%D8%A7%D9%84%D9%82%D8%B1%D8%A7%D8%B1%D8%A7%D8%AA/DEC-BE-001-%D8%AF%D9%88%D8%B1%D8%A9-%D8%AD%D9%8A%D8%A7%D8%A9-%D8%A7%D9%84%D8%AD%D9%85%D9%88%D9%84%D8%A9-%D8%A7%D9%84%D9%83%D8%A7%D9%85%D9%84%D8%A9.md) (المرجع الوظيفي المعتمد لدورة حياة الحمولة).
2. **فحص Git قبل أي تعديل:** تحقق من الفرع الحالي عبر `git status` ومسار الـ Worktree الذي تعمل داخله.
3. **حظر التعديل المباشر على `main`:** كل تغيير يتم عبر فرع مخصص أو فرع البوابة، ويُدمج عبر Pull Request.
4. **ممنوع `git push --force` أو حذف التاريخ أو تسريب الأسرار (`.env`, `*.key`, `google-maps-key.js`).**
5. **الالتزام بنطاق كل Worktree/Branch:**
   - بوابات الويب تستهلك `WebShared/` من الجذر مباشرة.
   - لا تنشئ مجلدات `docs/` أو `Prototype/` داخل تطبيقات الويب أو الموبايل؛ التوثيق يعيش في `docs/` على `main` فقط.
   - لا تربط الواجهات أو الموبايل بباك إند غير معتمد؛ حافظ على طبقة العقود ووضع `Mock` في الويب واترك `Mobile/` كما هو حالياً.
6. **تعريف الاكتمال (DoD):**
   - نجاح فحص TypeScript والبناء (`npm run build`) في كل تطبيق ويب متأثر وفي `WebShared`.
   - نجاح اختبارات الوحدة (`npm test`) واختبارات الموبايل (`flutter analyze` و`flutter test` عند لمس `Mobile/`).
   - عدم وجود أخطاء في CI (`ci-and-isolation.yml`).
   - تحديث `docs/AI_CONTEXT.md` أو `docs/FRONTEND_API_HANDOFF.md` إذا تغيرت العقود أو البنية.

---

## 2. دليل استخدام المهارات المعتمدة (Skills Playbook)

يحدد الجدول التالي **متى يجب على الوكيل تفعيل كل مهارة** أثناء العمل على مشروع حمولة:

| المهارة (Skill) | متى تُستخدم في هذا المشروع؟ | أمثلة تطبيقية |
| :--- | :--- | :--- |
| **`engineering-partner`** *(أساسية دائماً)* | عند أي مهمة تحتوي غموضاً، تعارضاً مع `DEC-BE-001`، قراراً معمارياً، تغيير عقود، أو بناء ميزة عبر عدة ملفات. | مراجعة تطابق `ShipperWeb` مع `DEC-BE-001`، أو حسم حدود `PartnerWeb` قبل التعديل. |
| **`visual-design-studio`** | عند تصميم أو تحسين الواجهات، التخطيطات، الهوية البصرية، الألوان، التجاوب (RTL/Mobile/Desktop)، أو حالات العرض في بوابات الويب. | تطوير الصفحة الرئيسية في `MainWeb`، تحسين تجربة إنشاء الحمولة في `ShipperWeb`، أو صقل لوحات `PartnerWeb` و`AdminWeb`. |
| **`flutter-product-engineering`** | عند إجراء مراجعة معمارية، تدقيق جودة، أو تخطيط مستقبلي لتطبيق `Mobile/hamoola-mobile` (فقط عند الطلب الصريح). | تدقيق قابلية الصيانة في `Mobile` أو تجهيز خريطة الربط المستقبلية دون تعديل التصميم الحالي. |
| **`flutter-build-responsive-layout` / `flutter-fix-layout-issues` / `flutter-add-widget-test`** | عند معالجة مهام UI أو اختبارات مكونات محددة داخل `Mobile/hamoola-mobile`. | إصلاح overflow في شاشة Flutter أو إضافة Widget test. |
| **`dart-run-static-analysis` / `dart-add-unit-test`** | قبل إغلاق أي تعديل على `Mobile/hamoola-mobile` للتحقق من خلوه من أخطاء Dart. | تشغيل التحليل الساكن واختبارات الوحدة على الموبايل. |
| **`create-rule` / `create-skill`** | عند الحاجة لتحويل قاعدة متكررة أو مسار عمل خاص بحمولة إلى Rule أو Skill دائم. | توثيق نمط قياسي لإنشاء صفحات `Mock-to-Live` في بوابات الويب. |

---

## 3. خريطة التوثيق الموحدة (على `main` فقط)

| الملف | الغرض |
| :--- | :--- |
| [README.md](./README.md) | مدخل المشروع السريع، البنية، المنافذ، وأوامر التشغيل |
| [.antigravity/rules.md](./.antigravity/rules.md) | القواعد الدستورية غير القابلة للتفاوض |
| [docs/AI_CONTEXT.md](./docs/AI_CONTEXT.md) | السياق الحي للأنظمة الخمسة وحالة التطوير |
| [docs/WORKFLOW.md](./docs/WORKFLOW.md) | الدليل الشامل لـ Git, Worktrees, `WebShared`, Docker, CI |
| [docs/FRONTEND_API_HANDOFF.md](./docs/FRONTEND_API_HANDOFF.md) | دليل الزميل لربط الباك إند ببوابات الويب الجاهزة |
| [docs/القرارات/DEC-BE-001-دورة-حياة-الحمولة-الكاملة.md](./docs/%D8%A7%D9%84%D9%82%D8%B1%D8%A7%D8%B1%D8%A7%D8%AA/DEC-BE-001-%D8%AF%D9%88%D8%B1%D8%A9-%D8%AD%D9%8A%D8%A7%D8%A9-%D8%A7%D9%84%D8%AD%D9%85%D9%88%D9%84%D8%A9-%D8%A7%D9%84%D9%83%D8%A7%D9%85%D9%84%D8%A9.md) | المرجع الوظيفي المعتمد لدورة حياة الحمولة الكاملة |
