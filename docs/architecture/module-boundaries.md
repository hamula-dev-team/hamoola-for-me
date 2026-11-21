# حدود الموديولات والتكامل البيني — Module Boundaries & Contracts

---

## 1. مبادئ الفصل الصارم (Isolation Principles)

1. **استقلالية البيانات:** لا يجوز لأي موديول الوصول المباشر إلى مخازن In-Memory أو الكيانات الداخلية أو قواعد بيانات موديول آخر.
2. **التكامل عبر العقود (Contract-Based Integration):** يتم تبادل البيانات والتواصل بين الموديولات حصراً عبر واجهات وعقود محايدة معرّفة داخل `Hamoola.BuildingBlocks/Contracts/`.
3. **منع التبعيات الدائرية:** لا يجوز لموديول أن يعتمد على موديول آخر بصورة دائرية أو مباشرة.
4. **الالتزام بالمعيار المعماري الموحد للمجلدات والملفات:** يخضع كل موديول للمعيار المعماري الموثق في [module-folder-structure-standard.md](file:///d:/None/HamoolaProject/docs/architecture/module-folder-structure-standard.md) والذي يحدد مسؤوليات الطبقات الأربع (APIs, Application, Domain, Infrastructure) وتنظيم الميزات داخلها ونقطة الدخول `ModuleRegistration.cs`.

---

## 2. مسؤوليات الموديولات الحالية

### موديول الهوية (`Hamoola.Identity`)
- مسؤول عن الهوية الرقمية، المصادقة (Authentication)، التوكنات (JWT & Refresh Tokens)، سياسات كلمات المرور، وإدارة الجلسات.
- يتيح خدمات التدقيق الأمني وتعطيل وتفعيل الحسابات (`AccountSecurity`).
- يقدّم واجهة `IIdentityAccountProvisioning` و `IIdentityRegistrationOtp` للموديولات الأخرى عبر `BuildingBlocks`.
- نقطة التسجيل المعمارية: `Hamoola.Identity.ModuleRegistration`.

### موديول إدارة المستخدمين (`Hamoola.UserManagement`)
- مسؤول عن إجراءات التسجيل والملفات الشخصية (تجار، سائقون، وسطاء، عملاء).
- إدارة الوثائق والتأكد من تواقيع الملفات الرقمية وأحجامها.
- إدارة حالات وتدقيق طلبات التوثيق (`VerificationCases`) وصلاحيات المراجعين (`VerificationReviewer`).
- نقطة التسجيل المعمارية: `Hamoola.UserManagement.ModuleRegistration`.

### موديول الإدارة (`Hamoola.Administration`)
- إدارة النظام، سجلات التدقيق الإداري (`AdminAuditLog`) مع مستويات الخطورة المختلفة.
- إعدادات النظام ومراقبة الحالة التشغيلية للمنصة.
- إسناد الأدوار الإدارية بالتكامل مع عقود الهوية.
- نقطة التسجيل المعمارية: `Hamoola.Administration.ModuleRegistration`.

### مشروع المكونات المشتركة (`Hamoola.BuildingBlocks`)
- مشروع مشترك محايد خالي تماماً من قواعد الأعمال التجارية (Business Rules).
- يحتوي على:
  - العقود المشتركة (`Contracts/Identity/`, `Contracts/UserManagement/`).
  - موارد التعريب والترجمة (`Resources/SharedResource.resx` و `.ar.resx`).
  - الاستجابات المعيارية الموحدة (`Responses/ApiResponse.cs`).
  - الامتدادات التقنية العامة (`LocalizationExtensions.cs`).

### مشروع الاستضافة (`Hamoola.API`)
- نقطة تجميع الـ Gateway واستضافة كافة الموديولات.
- إعدادات Swagger، Rate Limiting، المصادقة المركزية عبر JWT، و Middleware معالجة الأخطاء.
- يستدعي `ModuleRegistration` لكل موديول دون التدخل في تفاصيله الداخلية.

---

## 3. الفحص الآلي للحدود عبر Architecture Tests

تخضع جميع الموديولات لاختبارات معمارية آلية تنفذ عند كل Build للتأكد من:
- عدم اعتماد `Domain` على أي طبقة أخرى.
- عدم اعتماد `Application` على مخازن أو تفاصيل البنية التحتية.
- عدم وصول موديول إلى مخازن موديول آخر.
