# قرار معماري 010 — اعتماد معمارية Modular Monolith + Clean Architecture + Feature-Based Organization

**الحالة:** معتمد كـ Target Architecture للمشروع  
**تاريخ الاعتماد:** 2026-11-21  

---

## 1. السياق والمشكلة

مشروع Hamoola Backend ينمو ليشمل موديولات متعددة (Identity, UserManagement, Administration, Trips, TransportRequests, Finance, Communication).  
لضمان قابلية التوسع والصيانة وسهولة العمل بالتوازي بين الفرق والمطورين، تم اقتراح وتحديد المعمارية المستهدفة (Target Architecture) التي تجمع بين:
1. **Modular Monolith**: فصل الموديولات في مشاريع مستقلة داخل Solution موحد مع نقطة استضافة مركزية (`Hamoola.API`).
2. **Clean Architecture**: الحفاظ على الطبقات الأربع داخل كل موديول (`APIs`, `Application`, `Domain`, `Infrastructure`).
3. **Feature-Based Organization**: تنظيم ملفات طبقة التطبيق (`Application`) والـ APIs داخل كل موديول حسب الميزات الوظيفية (`Features`) بدلاً من تجميعها فقط حسب نوع الملف التقني.

---

## 2. القرار المعتمد

تم اعتماد الهيكلية التفصيلية التالية كـ **Target Architecture** للمشروع:

### 2.1 بنية الحل (Solution Structure)
- `Hamoola.API`: نقطة الدخول والاستضافة وتجميع الموديولات وإعدادات Middleware و Swagger و Rate Limiting.
- `Hamoola.BuildingBlocks`: مكوّنات تقنية محايدة ومشتركة (`Common`, `Abstractions`, `Contracts`, `Exceptions`, `Results`, `Security`, `DependencyInjection`)، وخالية من أي قواعد عمل خاصة بموديول بعينه.
- الموديولات (`Modules/`):
  - `Hamoola.Identity`: أمان الهوية، المصادقة، الجلسات، التوكنات، كلمات المرور، أمان الحسابات.
  - `Hamoola.UserManagement`: التسجيل، الملفات الشخصية، أنواع الحسابات، إدارة الوثائق وتواقيعها، حالات وقرارات التوثيق والمراجعة.
  - `Hamoola.Administration`: إدارة المنصة، سجلات التدقيق، العمليات والطلبات الإدارية، وإسناد الأدوار.
- الاختبارات (`tests/`):
  - `Hamoola.Identity.Tests`
  - `Hamoola.UserManagement.Tests`
  - `Hamoola.Administration.Tests`
  - `Integration.Tests`
- التوثيق (`docs/`):
  - `Architecture/`, `Decisions/`, `API/`, `Features/`, `Testing/`, `Progress/`

---

## 3. قواعد تنظيم الملفات المعتمدة (Architectural Rules)

1. كل Feature تكون ملفاتها منظمة معاً (Commands, Queries, DTOs, Validators, Services).
2. Controller / Endpoints تستقبل الطلب وتوجهه إلى طبقة Application فقط.
3. قواعد العمل (Business Logic) تبقى حصرية في طبقتي Application و Domain.
4. الواجهات (Interfaces) تُعرّف في Application، وتطبيقاتها التقنية في Infrastructure.
5. لا توضع DTOs الخاصة بميزة معينة في مجلد عام إذا كانت خاصة بها فقط.
6. لا توضع كيانات Domain (Entities) داخل طبقة Application.
7. لا يصل أي موديول مباشرة إلى مخازن In-Memory أو جداول موديول آخر؛ يتم التواصل عبر Contracts و Interfaces و Application events.
8. عدم تكرار العقود المشتركة، وتوحيدها عبر BuildingBlocks عند الحاجة.
9. عدم إنشاء Abstractions أو ملفات فارغة دون استخدام حقيقي.
10. استمرار التخزين In-Memory خلف Interfaces في هذه المرحلة، دون إدخال PostgreSQL أو Migrations حتى اكتمال استقرار النماذج.
11. تصميم الواجهات البرمجية بما يضمن سهولة وسلاسة الانتقال المستقبلي إلى PostgreSQL و EF Core.
12. وضوح تسميات الملفات وتعبيرها الصريح عن مسؤوليتها.

---

## 4. استراتيجية التنفيذ والانتقال

- **الحفاظ على العمل القائم:** عدم تعطيل الميزات المكتملة أو كسر البناء والاختبارات القائمة (88 اختباراً ناجحاً).
- **التنفيذ التراكمي:** اعتماد الهيكلية على أي ميزات جديدة يتم إضافتها (مثل `AccountSecurity` و `Administration`).
- **إعادة التنظيم التدريجي:** نقل الملفات الحالية داخل الموديولات يتم بشكل تدريجي ومدروس عند تعديل الـ Feature الخاصة بها لتجنب أي تعارضات غير ضرورية.
