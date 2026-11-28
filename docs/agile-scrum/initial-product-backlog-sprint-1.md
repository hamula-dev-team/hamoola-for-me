# قائمة مهام المنتج وخطة الـ Sprint الأول — Initial Product Backlog & Sprint 1 Plan

---

## 1. الخلفية ومصدر المهام

تم استخراج هذه القائمة من مخرجات التدقيق الهندسي الشامل والفعلي للكود في منصة **Hamoola**:
1. **تقرير إغلاق الميزات وحصر تغطية الـ APIs:**  
   `Backend/docs/reviews/Identity-UserManagement-Feature-Closure-Report.md`  
   (الذي وثق 40 Endpoint، منها 29 مغطاة باختبارات HTTP و11 بحاجة لاختبارات تكاملية إضافية).
2. **تقرير مراجعة جودة الكود ومبادئ SOLID وClean Architecture:**  
   `Backend/docs/reviews/SOLID-CleanArchitecture-CodeQuality-Review.md`  
   (الذي شخص 6 محاور تحسين معمارية تشمل Exception Handling، Structured Logging، DI Lifetimes، Anemic Domain Models، وفصل الخدمات الضخمة).

---

## 2. قائمة مهام المنتج الأولية (Initial Product Backlog)

### الفئة P0: المهام الحرجة (Critical / Blocking)

| المعرف | عنوان المهمة | الموديول | النوع | الجهد | معايير القبول (Acceptance Criteria) |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **BACKLOG-01** | إضافة اختبارات HTTP Integration لحالات استرجاع وتعيين كلمة المرور | `scope:identity` | `type:test` | `size:M` (3pts) | - اختبار Endpoint `/api/v1/identity/password/forgot`<br/>- اختبار Endpoint `/api/v1/identity/password/reset`<br/>- اختبار سيناريوهات الفشل (Token منتهي الصلاحية، Token تم استخدامه، وكلمة مرور غير مطابقة للسياسة)<br/>- المرور بنسبة 100% عبر WebApplicationFactory. |
| **BACKLOG-02** | بناء معالج الاستثناءات العام الموحد `GlobalExceptionHandler` وفق معيار RFC 7807 | `scope:cross-cutting` | `type:feature` | `size:M` (3pts) | - تسجيل `IExceptionHandler` في ASP.NET Core وإرجاع استجابات `ProblemDetails`<br/>- منع تسريب الـ StackTrace في بيئة الإنتاج<br/>- معالجة `ValidationException` و`UnauthorizedAccessException` و`KeyNotFoundException` بأكواد HTTP القياسية (400, 401, 404, 500). |
| **BACKLOG-03** | تصحيح دورات حياة حقن الاعتماديات (DI Lifetimes) في موديول UserManagement | `scope:user-management` | `type:bug` | `size:S` (2pts) | - تحويل جميع الخدمات والمستودعات في `UserManagementModuleExtensions` من `Singleton` إلى `Scoped`<br/>- التأكد من عدم حدوث تسريب في الذاكرة أو تداخل بيانات بين الطلبات المتزامنة<br/>- اجتياز جميع اختبارات التوازي بنجاح. |

---

### الفئة P1: المهام ذات الأولوية العالية (High Priority)

| المعرف | عنوان المهمة | الموديول | النوع | الجهد | معايير القبول (Acceptance Criteria) |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **BACKLOG-04** | إضافة اختبارات HTTP Integration لحدود طلبات الـ OTP وحماية إعادة الإرسال | `scope:identity` | `type:test` | `size:M` (3pts) | - اختبار Endpoint `/api/v1/identity/auth/register/resend-otp`<br/>- التحقق من رفض الطلب المتكرر قبل انقضاء مهلة التبريد (Cooldown Period)<br/>- التحقق من قفل الجلسة عند تجاوز الحد الأقصى للمحاولات الفاشلة (Max Retries). |
| **BACKLOG-05** | استبدال `Console.WriteLine` بـ Structured Logging باستخدام `ILogger<T>` | `scope:cross-cutting` | `type:refactor` | `size:M` (3pts) | - إزالة كافة استدعاءات `Console.WriteLine` المباشرة في Identity وUserManagement<br/>- حقن `ILogger<T>` واستخدام Semantic Message Templates<br/>- إخفاء أرقام الهواتف ورموز OTP من السجلات لحماية الخصوصية. |
| **BACKLOG-06** | فصل خدمة `ProfileVerificationApplicationService` إلى مكونات متخصصة (SRP) | `scope:user-management` | `type:refactor` | `size:L` (5pts) | - استخراج معالجة الوثائق إلى `DocumentVerificationProcessor`<br/>- استخراج إدارة سير العمل إلى `VerificationWorkflowManager`<br/>- إبقاء واجهة الخدمة كـ Orchestrator خفيف دون المساس بالـ APIs أو كسر الاختبارات. |
| **BACKLOG-07** | توثيق عقود الـ APIs العامة في Swagger وإضافة تعليقات XML لجميع Endpoints | `scope:administration` | `type:docs` | `size:S` (2pts) | - تفعيل توليد ملفات XML Documentation لـ `Hamoola.API` وجميع الموديولات<br/>- إضافة توصيف كامل لكل Endpoint ومدخلاته وأكواد الاستجابة المحتملة (200, 400, 401, 403, 404)<br/>- مزامنة نماذج Swagger مع DTOs الفعلية. |

---

### الفئة P2: مهام الأولوية المتوسطة (Medium Priority)

| المعرف | عنوان المهمة | الموديول | النوع | الجهد | معايير القبول (Acceptance Criteria) |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **BACKLOG-08** | تحويل الكيانات الهزيلة (Anemic Domain Entities) إلى Rich Domain Models | `scope:identity` | `type:refactor` | `size:L` (5pts) | - جعل الـ Setters خاصة (`private set`) في كيانات `UserAccount` و`UserProfile`<br/>- تضمين قواعد التحقق وتغيير الحالة داخل الكيان مباشرة عبر Domain Methods معبرة<br/>- إنشاء Domain Events لتغيرات الحالة الجوهرية (مثل `UserRegisteredEvent`, `ProfileApprovedEvent`). |
| **BACKLOG-09** | استبدال الأنواع الأولية (Primitive Obsession) بـ Value Objects معبرة | `scope:cross-cutting` | `type:refactor` | `size:M` (3pts) | - نمذجة `PhoneNumber` كـ Value Object يحمل التحقق والتحويل الدولي<br/>- نمذجة `NationalId` و`CommercialRegistryNumber` كـ Value Objects ذات تحقق ذاتي<br/>- ضمان ثبات القيمة (Immutability) ومقارنة القيم بنجاح. |
| **BACKLOG-10** | دعم التدقيق الإداري لنطاق المراجعة المتعددة (Review Assignment Queue) | `scope:administration` | `type:feature` | `size:M` (3pts) | - دعم تعيين طلب التحقق لمراجع محدد ومنع تضارب مراجعة نفس الملف من عدة مشرفين<br/>- تسجيل حركة السحب والقفل في سجل التدقيق الإداري `AdminAuditLog`<br/>- اختبار التزامن والتنافسية عبر اختبارات HTTP. |

---

### الفئة P3: مهام التحسين المستقبلية (Low Priority / Polish)

| المعرف | عنوان المهمة | الموديول | النوع | الجهد | معايير القبول (Acceptance Criteria) |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **BACKLOG-11** | إضافة مسارات فحص الصحة الجاهزة (Health Checks & Readiness Probes) | `scope:devops` | `type:feature` | `size:S` (2pts) | - إضافة Endpoints `/health` و`/health/ready`<br/>- فحص اتصال قواعد البيانات والخدمات الخارجية دون تعطيل تدفق العمل<br/>- استجابة معيارية لبيئات التشغيل الحاوياتي (Kubernetes/Docker). |
| **BACKLOG-12** | إضافة دعم Rate Limiting لحماية مسارات تسجيل الدخول وطلب الـ OTP | `scope:identity` | `type:feature` | `size:M` (3pts) | - استخدام `System.Threading.RateLimiting` المدمج في .NET<br/>- تقييد الطلبات بناءً على عنوان IP ورقم الهاتف<br/>- إرجاع كود الاستجابة القياسي `429 Too Many Requests`. |

---

## 3. خطة الـ Sprint الأول (Sprint 1 Plan)

### 3.1 بيانات الـ Sprint الأساسية
- **اسم الـ Sprint:** `Sprint 1 — Backend Hardening, Architecture Quality & 100% Test Coverage`
- **المدة:** أسبوعان عمل.
- **إجمالي النقاط المجدولة:** 20 Story Points (ضمن السعة الإنتاجية الآمنة).

### 3.2 هدف الـ Sprint (Sprint Goal)
> **"إغلاق الثغرات الاختبارية المتبقية في Identity وUserManagement لرفع تغطية اختبارات HTTP إلى 100%، بناء معالج الاستثناءات العام RFC 7807، وتطبيق مبادئ SOLID وتصحيح دورات حقن التبعيات والتسجيل المنظم في كامل الباك إند."**

### 3.3 المهام المختارة للـ Sprint 1
1. **BACKLOG-01:** اختبارات HTTP لمسارات استرجاع وتعيين كلمة المرور (`size:M` - 3pts).
2. **BACKLOG-02:** معالج الاستثناءات الموحد `GlobalExceptionHandler` (`size:M` - 3pts).
3. **BACKLOG-03:** تصحيح دورات حياة حقن الاعتماديات (`Scoped`) في UserManagement (`size:S` - 2pts).
4. **BACKLOG-04:** اختبارات HTTP لحماية حدود الـ OTP وطلب إعادة الإرسال (`size:M` - 3pts).
5. **BACKLOG-05:** هيكلة السجلات عبر `ILogger<T>` وحماية البيانات الحساسة (`size:M` - 3pts).
6. **BACKLOG-06:** تجزئة خدمة `ProfileVerificationApplicationService` (SRP) (`size:L` - 5pts).
7. **BACKLOG-07:** توثيق Swagger XML للـ Endpoints وعقود الاستجابة (`size:S` - 2pts).

### 3.4 المخرجات المتوقعة في نهاية الـ Sprint 1 (Sprint 1 Deliverables)
1. **تغطية اختبارات HTTP بنسبة 100%:** وصول إجمالي اختبارات المنصة إلى 175+ اختباراً آلياً ناجحاً (0 فشل).
2. **استجابات خطأ معيارية وموحدة:** جميع الأخطاء تعود بصيغة `ProblemDetails` القياسية بدلاً من أخطاء نصية متباينة.
3. **بنية برمجية معيارية مطابقة لـ SOLID:** تخلص موديول UserManagement من الكلاسات الضخمة وتصحيح كامل لـ DI Scopes.
4. **سجلات تشغيلية نظيفة:** اعتماد سجلات منظمة وجاهزة للمراقبة (Observability) عبر OpenTelemetry.
5. **مزامنة تامة مع المستودع الرئيسي:** سحب كافة التحديثات إلى المستودع الرئيسي عبر Subtree والتحقق التام من البناء.
