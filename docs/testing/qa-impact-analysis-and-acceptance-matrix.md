# تقرير التحليل الأثري الشامل وضوابط الجودة وهندسة الاختبارات
## Comprehensive Quality Engineering Impact Analysis & Acceptance Criteria Matrix
**المشروع:** منصة حمولة (Hamoola Platform)  
**الدور:** Agent G — Quality & Testing Specialist  
**المرجع الأساسي المعتمد:** [approved-product-and-system-decisions.md](file:///d:/None/HamoolaProject/docs/architecture/approved-product-and-system-decisions.md)  
**نطاق التحليل:** Backend (.NET 10), Frontend (Flutter Mobile, OfficeWeb PWA, AdminWeb PWA), Database (PostgreSQL 18), CI/CD Gates  
**تاريخ التقرير:** 24 نوفمبر 2026  
**حالة التقرير:** نهائي ومعتمد للإدراج ضمن خطة الاختبارات وبوابات التحقق (Zero-Regression Gates)

---

## 1. الملخص التنفيذي وهندسة الجودة (Executive Summary)

أجرى اختصاصي الجودة والاختبارات (**Agent G**) تحليلاً أثرياً عميقاً للقرارات المعتمدة الموحدة (V1) الصادرة بتاريخ 24 نوفمبر 2026، لتقييم جاهزية منظومة الاختبارات المؤتمتة وتغطيتها لمتطلبات المنظومة عبر طبقات المعمارية الثلاث (Backend, Frontend, Database).

### مؤشرات الوضع الراهن للاختبارات (Current Test Baseline):
- **Backend (.NET 10 Modular Monolith):** **207 اختبارات مؤتمتة** موزعة عبر 4 مشاريع، وجميعها ناجحة بنسبة **100% (207/207 Passed)**:
  - `Hamoola.Identity.Tests`: 79 اختباراً (Unit & Architecture).
  - `Hamoola.UserManagement.Tests`: 56 اختباراً (Unit & Architecture).
  - `Hamoola.Administration.Tests`: 24 اختباراً (Unit & Architecture).
  - `Hamoola.Api.IntegrationTests`: 48 اختباراً (HTTP WebApplicationFactory & PostgreSQL Persistence).
- **Flutter Mobile Application (`Mobile/hamoola-mobile`):**
  - تم التحقق من اختبارات البوابات المعمارية ورحلات المستخدمين (`user_journeys_and_gates_test.dart` - 7 اختبارات بوابات ناجحة 100%).
  - تم التحقق من اختبارات تكامل الخادم والتوثيق والرموز (`backend_integration_test.dart` - 10 اختبارات ناجحة 100%).
  - تم التحقق من استدامة SQLite المحلية (`local_database_persistence_test.dart` - 5 سيناريوهات متكاملة).
- **Web Applications E2E (Playwright):**
  - `OfficeWeb`: اختبار E2E شامل لدورة حياة مكتب النقل (`transport-office.spec.ts`) يشمل التسجيل، OTP، رفع المستندات، الاستيضاح، والاعتماد وإعادة الدخول.
  - `AdminWeb`: اختبار E2E شامل لإدارة الموظفين والحوكمة الإدارية (`admin-users.spec.ts`) يشمل إنشاء المراجع وعزل الصلاحيات وحجب RoleGuard 403.

### أهم الثغرات ومخاطر الانحدار المكتشفة (Critical Discovered Gaps & Risks):
1. **ثغرة سياسة اعتماد السوبر آدمن (SuperAdmin Verification 403 Regression):**
   - في `IdentityModuleExtensions.cs`، تم تسجيل سياسة `VerificationReviewer` لتشترط حصراً دور `VerificationReviewer` دون `SuperAdmin`.
   - هذا يتعارض مع القرار المعتمد **DEC-KYC-01** والتصحيح الملزم **SUP-05**، مما يؤدي إلى رفض اعتماد السوبر آدمن بـ `403 Forbidden` ما لم يُمنح الدور الثاني صراحة.
2. **ثغرة نسبيّة الملف المعتمد وإلغاء الاعتماد (Profile Versioning Gap - DEC-KYC-03 / SUP-06):**
   - في `UserProfileApplicationService.cs` (السطر 148)، عند تعديل مستخدم معتمد لبياناته، يُعاد الطلب فوراً إلى `VerificationStatus.Draft`.
   - القرار المعتمد **DEC-KYC-03** يُلزم بالاحتفاظ بالنسخة المعتمدة فعالة (`Approved Version`) وحفظ التعديلات كنسخة مستقلة قيد المراجعة (`PendingReview Version`) لضمان عدم توقف عمليات المستخدم الميدانية.
3. **غياب منظومة الأجهزة الموثوقة (Trusted Device Missing Implementation & Tests - DEC-DEV-01..05):**
   - على الرغم من التحقق من طرد الجلسة السابقة (Single Active Session)، إلا أن جدول وكيان `TrustedDevice`، ومدة الثقة (90 يوماً)، والتحقق الإجباري بـ OTP عند الدخول من جهاز جديد، وحماية الجهاز الرئيسي غير مغطاة باختبارات مؤتمتة في Backend أو Frontend.
4. **استمرارية التسجيل عند إعادة تشغيل السيرفر (Server Restart Resilience - DEC-REG-02):**
   - تسجيل المستخدمين في `UserManagement` يعتمد على `InMemoryRegistrationStore`. إعادة تشغيل السيرفر تؤدي إلى تطاير الجلسات غير المكتملة في الذاكرة لعدم ربطها بجدول دائم في قاعدة البيانات.
5. **غياب PWA Manifest و IndexedDB في تطبيقات الويب (DEC-DFT-02, DEC-PWA-01):**
   - مجلدات `public` في `OfficeWeb` و `AdminWeb` خالية من ملفات `manifest.webmanifest` و Service Worker، وتخزين المسودات بـ IndexedDB لم يبدأ بعد.

---

## 2. تقييم تغطية الاختبارات الحالية (Current Baseline Evaluation)

### 2.1 اختبارات الباك إند المؤتمتة (Backend 207 Automated Tests)

| مشروع الاختبار | عدد الاختبارات | نسبة النجاح | نطاق التغطية الحالي | نقاط القوة | النواقص والثغرات المرصودة |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **Hamoola.Identity.Tests** | 79 | 100% | - التحقق من أرقام الهواتف وتنسيق E.164.<br>- تشفير وتوليد والتحقق من OTP المحمي بـ HMAC.<br>- تسجيل الدخول الاعتيادي وإنشاء الرموز.<br>- طرد الجلسة السابقة فور تسجيل الدخول الجديد (Single Session).<br>- تدوير الرموز (Refresh Token Rotation) وكشف إعادة الاستخدام.<br>- قفل الحساب بعد 5 محاولات فاشلة.<br>- تعليق الحساب وتجريد الصلاحيات وإبطال الرموز.<br>- عزل طبقات المعمارية (Architecture Tests). | - تغطية شاملة لدورة حياة الرموز وحالات التزوير.<br>- اختبارات دقيقة لتعليق الحساب (Suspension).<br>- قواعد معمارية تمنع تسرب البنية التحتية. | - عدم وجود اختبارات لكيان `TrustedDevice` وضوابط الـ 90 يوماً.<br>- عدم وجود اختبار لدخول جهاز غير موثوق يطلب OTP.<br>- عدم وجود اختبارات استرداد الحساب بسبب فقدان الجهاز (DEC-REC-01).<br>- عدم وجود اختبار تغيير الهاتف بـ Dual-OTP (DEC-REC-03). |
| **Hamoola.UserManagement.Tests** | 56 | 100% | - إنشاء واسترجاع وتحديث الملفات الشخصية (Customer, Driver, Merchant, TransportOffice).<br>- التحقق من نوع المستند وحجمه والامتدادات المسموحة والتوقيع الثنائي (Magic Bytes).<br>- دورة حالات التوثيق (Draft -> Submitted -> Clarification -> Approved -> Rejected).<br>- منع تسرب المستندات بين المستخدمين.<br>- عزل طبقات المعمارية (Architecture Tests). | - اختبارات متقدمة لفحص سلامة الملفات الثنائية (PNG/PDF).<br>- تغطية ممتازة لمسار الاستيضاح (Clarification).<br>- صرامة في منع الحقول غير المطلوبة لنوع الحساب. | - اختبار التعديل بعد الاعتماد يُسقط الاعتماد إلى Draft بدلاً من Versioning (DEC-KYC-03).<br>- غياب اختبارات مسودات SQLite المتزامنة.<br>- اعتماد `InMemoryRegistrationStore` بدلاً من PostgreSQL. |
| **Hamoola.Administration.Tests** | 24 | 100% | - تسجيل وتدقيق العمليات الإدارية (`AdminAuditLog`).<br>- إنشاء وإدارة موظفي المنصة بواسطة SuperAdmin.<br>- فحص سياسات التفويض (SuperAdminOnly, AdminOnly, OperationsReviewer).<br>- فحص حالة النظام ومحددات المنظومة. | - منع وصول Admin إلى وظائف SuperAdmin.<br>- تدقيق دقيق لكافة السجلات الإدارية.<br>- عزل معمارية موديول الإدارة. | - غياب اختبار مباشر لفحص صلاحية SuperAdmin على مراجعة التوثيق داخل موديول UserManagement.<br>- غياب اختبارات تعليق الحسابات من واجهة الإدارة وتوثيق سبب التعليق في Audit Logs عبر HTTP. |
| **Hamoola.Api.IntegrationTests** | 48 | 100% | - اختبارات التكامل الشاملة عبر WebApplicationFactory.<br>- فحص نقاط النهاية `/api/identity/auth/login`, `/admin/login`, `/me`.<br>- فحص دورة التسجيل عبر OTP السريع `/api/dev/otp`.<br>- فحص مسار الاستيضاح والرد عليه وتحديث البيانات.<br>- اختبار عزل المخططات بقاعدة البيانات الحقيقية (`SchemaIsolation_ZeroCrossSchemaForeignKeys`).<br>- اختبار تعطيل وتفعيل الحساب وتأثيره الفوري على الرموز. | - بيئة تكامل حقيقية في الذاكرة تحاكي الشبكة الفعلية.<br>- فحص صارم لعدم وجود أي Foreign Key عابر للمخططات في PostgreSQL.<br>- التحقق من عدم تسرب الملاحظات الداخلية للمستخدمين. | - تشغيل الاختبارات بالذاكرة الافتراضية بدلاً من اختبارات إعادة التشغيل القسري للسيرفر مع PostgreSQL.<br>- غياب اختبار فحص رفض الـ OTP بعد 5 محاولات فاشلة عبر HTTP.<br>- غياب اختبار رفض دخول السوبر آدمن لتوثيق المستخدمين عند غياب دور Reviewer. |

### 2.2 اختبارات فلاتر وموبايل (`Mobile/hamoola-mobile`)

| ملف الاختبار | النوع | الحالة | نطاق التغطية الحالي | الثغرات والنواقص المرصودة |
| :--- | :---: | :---: | :--- | :--- |
| `backend_integration_test.dart` | Integration / Unit | Passed (10/10) | تخزين الرموز الآمن (`SecureTokenStorage`)، بدء واستكمال التسجيل، استرجاع الملف الشخصي وتحديثه، فحص عدم تسرب الملاحظات الداخلية في `ClarificationBannerWidget`. | يعتمد على الـ Memory Fallback و Simulation Store في حال عدم اتصال السيرفر. |
| `user_journeys_and_gates_test.dart` | Widget / Gate | Passed (7/7) | - **Gate 1:** منع العميل غير الموثق من قبول العرض وسداد الضمان.<br>- **Gate 2:** إتاحة تخطي استكمال الملف للعميل وظهور شريط التذكير.<br>- **Gate 3:** منع السائق من التبديل لوضع الاستعداد (Online) بدون مركبة.<br>- **Gate 4:** حقول ومستندات السجل التجاري والضريبي للتاجر (الضريبة اختيارية).<br>- **Gate 5:** إتمام توثيق التاجر برقم السجل فقط دون بطاقة ضريبية.<br>- **Gate 6:** منع السائق من تقديم التوثيق النهائي دون إضافة مركبة.<br>- **Gate 7:** حجب سداد الضمان للعميل غير الموثق. | تغطية مثالية للبوابات؛ ينقص اختبار الحساب المعلق وتفاعل التطبيق مع طرد الجلسة برمز 401، وشاشات إدارة الأجهزة. |
| `local_database_persistence_test.dart` | Persistence (SQLite) | Passed (5/5) | استدامة المستخدمين، الشحنات، الطلبات والعروض، المحافظ والمعاملات في SQLite محلياً. | لم يتم اختبار حفظ واسترجاع مسودة التسجيل أو مسودة نموذج التوثيق غير المكتمل بعد إغلاق التطبيق. |

### 2.3 اختبارات الويب E2E بـ Playwright

| ملف الاختبار | التطبيق | الحالة | نطاق التغطية الحالي | الثغرات والنواقص المرصودة |
| :--- | :--- | :---: | :--- | :--- |
| `transport-office.spec.ts` | `OfficeWeb` | Passed | رحلة كاملة لمكتب النقل: تسجيل، OTP، هوية المالك، السجل التجاري، ترخيص النقل، استيضاح وتعديل، اعتماد، وتوجيه للصفحة الرئيسية وإعادة تسجيل الدخول. | - الاعتماد يتم عبر مستخدم Reviewer منفصل تم إنشاؤه في الاختبار لتجاوز ثغرة 403 للسوبر آدمن.<br>- لا يختبر تشغيل PWA المستقل أو التثبيت.<br>- لا يختبر حفظ المسودة في IndexedDB عند انقطاع الاتصال. |
| `admin-users.spec.ts` | `AdminWeb` | Passed | تسجيل دخول SuperAdmin، إنشاء موظف جديد (`VerificationReviewer`)، فحص ظهور الموظف في الجدول والبحث، تسجيل الدخول بالموظف الجديد والتأكد من حجب شاشات الإدارة عنه وتوجيهه لصفحة 403 RoleGuard. | - لا يختبر مراجعة واعتماد طلبات التوثيق بواسطة SuperAdmin مباشرة.<br>- لا يختبر تعليق الحسابات وإلغاء جلساتها النشطة من لوحة الإدارة. |

---

## 3. مصفوفة تصنيف القرارات المعتمدة (Decisions Coverage Matrix)

تصنيف حالة تغطية الاختبارات لكل قرار معتمد:
- **Implemented & Verified:** الكود منفذ ومغطى باختبارات مؤتمتة ناجحة في الـ CI.
- **Partial:** منفذ جزئياً أو مغطى باختبارات لا تفحص كافة القيود والشروط الحدية.
- **Missing:** غير مغطى باختبارات مؤتمتة أو غير منفذ بالكامل في المنظومة.

| المعرف | القرار المعتمد | الموديول المعني | حالة الاختبار | الاختبار القائم / الدليل | الثغرة أو النقص المرصود |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **DEC-ACC-01** | أنواع الحسابات المعتمدة V1 (4 أنواع) | `UserManagement` | **Implemented & Verified** | `UserManagementApiIntegrationTests.AccountTypes_Returns200` | تم التحقق من الأنواع الأربعة بدقة. |
| **DEC-ACC-02** | فرادة رقم الهاتف وحساب واحد لكل رقم | `Identity` / DB | **Implemented & Verified** | `UserManagementApiIntegrationTests.PhoneValidate_AlreadyRegistered_Returns409Conflict` | منع التكرار فريد عالمياً ومفحوص. |
| **DEC-REG-01** | أسبقية التحقق بالـ OTP قبل إنشاء الحساب | `Identity` | **Implemented & Verified** | `RegistrationOrchestrationTests` + `backend_integration_test.dart` | التسجيل لا يُنشئ مستخدماً إلا بعد نجاح OTP. |
| **DEC-REG-02** | استمرارية التسجيل بعد إعادة التشغيل | `Identity` / `UserManagement` | **Missing** | لا يوجد | `InMemoryRegistrationStore` يتطاير عند إعادة التشغيل؛ لا يوجد اختبار Restart Resilience. |
| **DEC-REG-03** | مدد وصلاحيات OTP وجلسات التسجيل (5د، 24س، 5 محاولات) | `Identity` | **Partial** | `LocalOtpDeliveryProviderTests`, `RegistrationTests` | تم فحص مدة الصلاحية وإبطال الرمز القديم؛ ينقص فحص قفل التحدي بعد 5 محاولات فاشلة عبر API. |
| **DEC-REG-04** | أمان وتشفير OTP ومحددات المعدل | `Identity` | **Partial** | `LocalOtpDeliveryProviderTests` (HMAC SHA-256) | تشفير الـ Digest مفحوص؛ ينقص اختبار محدد المعدل (Rate Limiting) على مستوى IP والهاتف. |
| **DEC-CUST-01** | مسار العميل وتخطي استكمال البيانات | `Flutter` | **Implemented & Verified** | `user_journeys_and_gates_test.dart` (Test 1) | إتاحة التخطي وظهور شريط التذكير مفحوصان بدقة. |
| **DEC-CUST-02** | صلاحيات العميل قبل التوثيق وحجب الدفع | `Flutter` / Backend | **Implemented & Verified** | `user_journeys_and_gates_test.dart` (Tests 2, 7) | السماح بنشر الطلب وحظر قبول العرض وسداد الضمان مفحوصان. |
| **DEC-DRV-01** | مسار السائق وتخطي المركبة وحجب التوثيق/Online | `Flutter` | **Implemented & Verified** | `user_journeys_and_gates_test.dart` (Tests 3, 6) | حجب التوثيق النهائي وحجب وضع Online مفحوصان بالكامل. |
| **DEC-MERCH-01** | البيانات الضريبية اختيارية للتاجر | `Flutter` / `UserManagement` | **Implemented & Verified** | `user_journeys_and_gates_test.dart` (Tests 4, 5) | قبول السجل فقط دون بطاقة ضريبية مفحوص بالكامل. |
| **DEC-OFFICE-01** | بيانات مكتب النقل والمالك الحقيقي | `OfficeWeb` / Backend | **Implemented & Verified** | `transport-office.spec.ts` (Playwright E2E) | التحقق من هوية المالك واستقلال السجل والترخيص مفحوص. |
| **DEC-AUTH-01** | الدخول الاعتيادي (هاتف + كلمة مرور) | `Identity` | **Implemented & Verified** | `IdentityApiIntegrationTests.Login_WithValidPhoneAndPassword` | الدخول الاعتيادي بدون OTP مفحوص. |
| **DEC-AUTH-02** | دورة حياة الرموز والجلسات (15د، 30ي، 90ي) | `Identity` | **Partial** | `AuthenticationAndSessionTests.RefreshRotatesToken` | التدوير والانفجار العائلي مفحوص؛ الحد الأقصى 90 يوماً غير مفحوص باختبار زمني محاكى. |
| **DEC-DEV-01** | الفصل بين الجهاز الموثوق والجلسة النشطة (جلسة واحدة) | `Identity` | **Partial** | `AuthenticationAndSessionTests.LoginCreatesBearerTokensAndOnlyOneSessionPerUser` | طرد الجلسة السابقة مفحوص؛ كيان الجهاز الموثوق نفسه غير موجود. |
| **DEC-DEV-02** | الدخول من جهاز غير موثوق يطلب OTP | `Identity` / Clients | **Missing** | لا يوجد | الدخول حالياً لا يميز الجهاز ولا يطلب OTP للجهاز الجديد. |
| **DEC-DEV-03** | الانتقال بين الأجهزة الموثوقة دون OTP خلال 90 يوماً | `Identity` | **Missing** | لا يوجد | غير مغطى؛ لا تتبع للأجهزة الموثوقة في قاعدة البيانات. |
| **DEC-DEV-04** | شاشة إدارة الأجهزة والجلسات في الملف الشخصي | All Frontends | **Missing** | لا يوجد | الواجهات البرمجية وتصميم الشاشات غير مغطى باختبارات. |
| **DEC-DEV-05** | الجهاز الرئيسي وضوابط حمايته | `Identity` | **Missing** | لا يوجد | قيود منع حذف آخر جهاز أو إزالة الرئيسي غير مفحوصة. |
| **DEC-REC-01** | استرداد الحساب عند فقدان الجهاز مع توفر الهاتف | `Identity` | **Missing** | لا يوجد | لا يوجد مسار مؤتمت يطرد الجهاز القديم ويعين الجديد كجهاز رئيسي. |
| **DEC-REC-02** | فقدان الجهاز ورقم الهاتف معاً (مسار إداري) | `Identity` / Support | **Missing** | لا يوجد | منع الاسترداد بالباسورد فقط مفحوص، لكن المسار الإداري غير مؤتمت. |
| **DEC-REC-03** | سياسة تغيير رقم الهاتف بـ Dual-OTP | `Identity` | **Missing** | لا يوجد | لا توجد نقطة نهاية أو اختبارات للتحقق على الرقمين معاً. |
| **DEC-PASS-01** | استعادة وتغيير كلمة المرور وطرد الجلسات | `Identity` | **Implemented & Verified** | `PasswordManagementTests` (Tests 1, 2, 3) | الاستعادة بـ OTP وطرد الجلسات السابقة مفحوص بدقة. |
| **DEC-DFT-01** | مسودات فلاتر المحلية في SQLite مشفرة | `Flutter` | **Partial** | `local_database_persistence_test.dart` | استدامة البيانات العامة مفحوصة؛ مسودات نماذج التسجيل والتوثيق غير مفحوصة. |
| **DEC-DFT-02** | مسودات PWA المحلية في IndexedDB | `OfficeWeb` / `AdminWeb` | **Missing** | لا يوجد | لم يتم تطبيق IndexedDB في تطبيقي الويب بعد. |
| **DEC-DFT-03** | المزامنة المركزية للمسودات والمرفقات المؤقتة | Backend / Clients | **Partial** | `UserManagementApiIntegrationTests` (Draft PUT) | تحديث المسودة مفحوص؛ تخزين المرفقات كمؤقتة مستقلة غير مفحوص. |
| **DEC-DFT-04** | تحويل المسودة لطلب توثيق رسمي ومفتاح Idempotency | `UserManagement` | **Partial** | `ClarificationWorkflowIntegrationTests` | التحويل لطلب رسمي مفحوص؛ حماية التكرار بـ Idempotency Key غير مفحوصة. |
| **DEC-PWA-01** | تطبيقات PWA مستقلة بوضع Standalone | `OfficeWeb` / `AdminWeb` | **Missing** | لا يوجد | غياب الـ Manifest و Service Worker واختبارات التشغيل المستقل. |
| **DEC-KYC-01** | صلاحيات مراجعة التوثيق للسوبر آدمن والمراجع | `Administration` / `UserManagement` | **Partial (Risk: 403)** | `ClarificationWorkflowIntegrationTests` | **ثغرة:** السوبر آدمن محجوب بسياسة `VerificationReviewer`؛ الاختبار استعان بمراجع وسيط. |
| **DEC-KYC-02** | قفل التعديل أثناء المراجعة وحالات الطلب | `UserManagement` | **Implemented & Verified** | `ClarificationWorkflowIntegrationTests` | فحص قفل التعديل عند Submitted، وفتحه عند Clarification بدقة. |
| **DEC-KYC-03** | تعديل البيانات بعد الاعتماد (Versioning) | `UserManagement` | **Missing / Inverted** | لا يوجد (الكود يعيد الحالة إلى Draft) | السلوك الحالي يخالف القرار المعتمد ويتطلب Versioning Test Suite. |
| **DEC-KYC-04** | إعادة التقديم بعد الرفض والاحتفاظ بالتاريخ | `UserManagement` | **Implemented & Verified** | `ProfileVerificationTests` | ربط الطلب الجديد برقم تقديم متزايد والاحتفاظ بالسجل مفحوص. |
| **DEC-KYC-05** | الفصل التام بين رفض التوثيق وتعطيل الحساب | `Identity` / `UserManagement` | **Implemented & Verified** | `ClarificationWorkflowIntegrationTests` + `AccountSecurityTests` | رفض التوثيق لا يغير `IsEnabled`؛ المستخدم يستمر بالدخول. |
| **DEC-ADM-01** | تعليق الحساب وإعادة تفعيله الفوري | `Identity` / `Administration` | **Implemented & Verified** | `IdentityApiIntegrationTests` (Test 283) + `AccountSecurityTests` | تعليق الحساب يرفض الرموز فورياً بـ 401 ويمنع الدخول تماماً. |
| **DEC-ADM-02** | إدارة موظفي المنصة حصراً بالسوبر آدمن | `Administration` | **Implemented & Verified** | `admin-users.spec.ts` + `AdminEmployeeManagementIntegrationTests` | إنشاء الموظفين وتعيين الأدوار وحجب التسجيل العام مفحوص. |
| **DEC-NAV-01** | التوجيه المباشر للرئيسية بعد الدخول | Frontends | **Implemented & Verified** | `transport-office.spec.ts` + `user_journeys_and_gates_test.dart` | التوجيه للرئيسية مع Banner وتجنب العودة للتسجيل مفحوص. |
| **ARCH-FK-01** | انعدام الـ Foreign Keys العابرة للمخططات | PostgreSQL DB | **Implemented & Verified** | `PostgreSqlPersistenceIntegrationTests.SchemaIsolation_ZeroCrossSchemaForeignKeys` | فحص استعلامي على `information_schema` يضمن العزل بنسبة 100%. |

---

## 4. سيناريوهات الاختبار الجديدة ومعايير القبول التفصيلية

### 4.1 بؤرة التركيز 1: المصادقة، الجلسات النشطة، وإدارة الأجهزة الموثوقة (DEC-AUTH-01..02, DEC-DEV-01..05)

#### سيناريو TEST-DEV-01: طرد الجلسة السابقة عند تسجيل الدخول من جهاز آخر (Single Active Session Enforcement)
- **المستوى:** Integration Test (Backend) + E2E (Multi-context Playwright).
- **المدخلات:** المستخدم `U1` مسجل وله جلسة نشطة على الجهاز `A` برمز وصول `AccessToken_A`.
- **الإجراء:** يقوم المستخدم `U1` بتسجيل الدخول بنجاح من الجهاز `B` برقم الهاتف وكلمة المرور.
- **النتيجة المتوقعة:**
  1. صدور رمز وصول جديد للجهاز `B` (`AccessToken_B`) وجلسة جديدة برقم `Session_B`.
  2. تصبح جلسة الجهاز `A` (`Session_A`) ملغاة فوراً في قاعدة البيانات (`RevokedAtUtc != null`, سبب: `SupersededByNewSession`).
  3. أي طلب تالٍ من الجهاز `A` باستخدام `AccessToken_A` يُرفض فوراً برمز `401 Unauthorized` مع الرسالة المترجمة: "The authenticated session is no longer active".
  4. استدعاء Refresh Token من الجهاز `A` يُرفض فورياً.

#### سيناريو TEST-DEV-02: تسجيل الدخول من جهاز غير موثوق يفرض التحقق بـ OTP (Untrusted Device OTP Gate)
- **المستوى:** Integration Test (`Hamoola.Api.IntegrationTests`).
- **المدخلات:** هاتف `+967771234567`، كلمة مرور صحيحة، مع ترويسة جهاز غير مسجل مسبقاً `X-Device-Id: dev-unknown-999`.
- **الإجراء:** إرسال طلب تسجيل الدخول `POST /api/identity/auth/login`.
- **النتيجة المتوقعة:**
  1. الخادم لا يصدر رموز JWT، بل يُرجع استجابة `200 OK` بحالة `RequiresTwoFactor` مع `DeviceChallengeToken` ساري لمدة 5 دقائق.
  2. توليد رمز OTP وحفظه كـ HMAC Digest وإرساله عبر SMS للهاتف المسجل.
  3. عند إرسال `POST /api/identity/auth/device/verify-otp` بالرمز الصحيح: يُضاف الجهاز إلى جدول `identity.trusted_devices` بصلاحية 90 يوماً، وتُصدر الرموز والجلسة النشطة للجهاز.
  4. تسجيل إشعار أمني في سجل التدقيق: "New trusted device registered".

#### سيناريو TEST-DEV-03: التنقل السلس بين الأجهزة الموثوقة دون OTP خلال 90 يوماً (Trusted Device Transition)
- **المستوى:** Integration Test (`Hamoola.Api.IntegrationTests`).
- **المدخلات:** الحساب لديه جهازين موثوقين مسبقاً: الجهاز `A` والجهاز `B`.
- **الإجراء:**
  1. تسجيل الدخول من الجهاز `A`: ينجح بدون OTP.
  2. الانتقال إلى الجهاز `B` وتسجيل الدخول: ينجح بدون OTP، وتُلغى جلسة الجهاز `A` فوراً.
  3. العودة للجهاز `A` وتسجيل الدخول بعد ساعتين: ينجح برقم الهاتف وكلمة المرور فقط بدون OTP، وتنتقل الجلسة النشطة إليه وتُلغى جلسة `B`.
- **النتيجة المتوقعة:** عدم طلب OTP طالما أن تاريخ إضافة الجهاز أو تجديد الثقة لم يتجاوز 90 يوماً.

#### سيناريو TEST-DEV-04: انتهاء ثقة الجهاز بعد 90 يوماً وانحطاطه لجهاز غير موثوق (Device Trust Expiration Gate)
- **المستوى:** Unit Test (`TimeProvider` محاكى في `Hamoola.Identity.Tests`).
- **المدخلات:** جهاز موثوق `Dev-Alpha` مسجل في `T0`.
- **الإجراء:** تقديم الوقت في `TimeProvider` بمقدار 90 يوماً وثانية واحدة (`T0 + 90 days + 1s`) ومحاولة تسجيل الدخول برقم الهاتف وكلمة المرور.
- **النتيجة المتوقعة:**
  1. يكتشف الخادم انتهاء صلاحية الثقة (`TrustedUntilUtc < Now`).
  2. يُرفض الدخول المباشر ويُطلب رمز OTP للتحقق وتجديد الثقة لجهاز موثوق لدورة 90 يوماً جديدة.

#### سيناريو TEST-DEV-05: ضوابط حماية الجهاز الرئيسي ومنع الحذف التعسفي (Primary Device Safeguards)
- **المستوى:** Integration Test (`Hamoola.Api.IntegrationTests`).
- **المدخلات:** حساب يمتلك جهازاً موثوقاً واحداً وهو الجهاز الرئيسي (`IsPrimary = true`).
- **الإجراء:**
  1. محاولة استدعاء `DELETE /api/identity/devices/{deviceId}` لحذف الجهاز الوحيد.
  2. محاولة تجريد صفة الجهاز الرئيسي دون تعيين بديل: `PUT /api/identity/devices/{deviceId}/unset-primary`.
- **النتيجة المتوقعة:**
  1. فشل العملية الأولى برمز `400 BadRequest` مع رسالة خطأ نظامية: "Cannot remove the only trusted device on account".
  2. فشل العملية الثانية برمز `400 BadRequest`: "A primary device must always be designated; switch primary to another device first".

---

### 4.2 بؤرة التركيز 2: استمرارية التسجيل وصموده أمام إعادة تشغيل السيرفر (DEC-REG-01..04)

#### سيناريو TEST-REG-01: استئناف التسجيل متعدد الخطوات بعد إعادة تشغيل الخادم (Server Restart Resilience Test)
- **المستوى:** Integration Test مع إعادة تشغيل الـ WebApplicationFactory المتصل بـ PostgreSQL.
- **المدخلات:** رقم هاتف جديد `+967778811223`، بدء التسجيل والتحقق من رمز OTP، والحصول على `RegistrationBindingId` و `RegistrationAccessToken`.
- **الإجراء:**
  1. إتمام خطوة OTP بنجاح.
  2. إيقاف خادم التطبيق قسرياً (`factory.DisposeAsync()`) ثم إعادة تشغيله في بيئة جديدة متصلة بنفس قاعدة بيانات PostgreSQL.
  3. استدعاء خطوة تعيين كلمة المرور واكتمال التسجيل `POST /api/user-management/registrations/complete` باستخدام الـ `RegistrationAccessToken` السابق.
- **النتيجة المتوقعة:**
  1. استعادة جلسة التسجيل بنجاح من جدول `identity.registration_sessions` في قاعدة البيانات.
  2. اكتمال التسجيل وإنشاء المستخدم في `AspNetUsers` وإنشاء الملف الشخصي في `user_profiles`.
  3. منع فقدان حالة المستخدم أو إجباره على إعادة إرسال OTP من البداية.

#### سيناريو TEST-REG-02: حماية التسجيل من التكرار وضمان الـ Idempotency (Registration Idempotency Gate)
- **المستوى:** Integration Test (`Hamoola.Api.IntegrationTests`).
- **المدخلات:** طلب مكتمل لتسجيل عميل برقم هاتف وكلمة مرور.
- **الإجراء:** إرسال طلب `complete` مرتين متتاليتين في أجزاء من الثانية بنفس الـ Token والبيانات (محاكاة نقرة مزدوجة أو انقطاع شبكة).
- **النتيجة المتوقعة:**
  1. الطلب الأول ينجح وينشئ الحساب برمز `200 OK` أو `201 Created`.
  2. الطلب الثاني يُعامل كـ Idempotent إما بإرجاع نفس النتيجة أو برمز `409 Conflict` دون إنشاء سجلات مكررة أو تدمير حالة الحساب.

#### سيناريو TEST-REG-03: قفل تحدي الـ OTP بعد 5 محاولات خاطئة (Brute-Force Lockout Gate)
- **المستوى:** Integration Test (`Hamoola.Api.IntegrationTests`).
- **المدخلات:** جلسة OTP نشطة لرقم هاتف.
- **الإجراء:** إرسال 5 رموز خاطئة متتالية: `000000`, `111111`, `222222`, `333333`, `444444`.
- **النتيجة المتوقعة:**
  1. المحاولات من 1 إلى 4 تُرجع `400 BadRequest` مع عدد المحاولات المتبقية.
  2. المحاولة الخامسة تُقفل التحدي نهائياً برمز `429 TooManyRequests` أو `400 BadRequest` مع رسالة: "Challenge locked due to excessive failed attempts".
  3. المحاولة السادسة حتى لو أدخل الرمز الصحيح الفعلي تُرفض بالكامل وتُلزم المستخدم بطلب رمز جديد بعد انتهاء فترة التبريد (Cooldown).

---

### 4.3 بؤرة التركيز 3: استرداد الحسابات وتغيير أرقام الهواتف (DEC-REC-01..03)

#### سيناريو TEST-REC-01: استرداد الحساب عند فقدان الجهاز مع توفر الهاتف (Lost Device Account Recovery)
- **المستوى:** Integration Test (`Hamoola.Api.IntegrationTests`).
- **المدخلات:** مستخدم فقد جهازه القديم `Dev-Old` ولديه هاتف مسجل وشريحة SIM تعمل، وجهاز جديد `Dev-New`.
- **الإجراء:**
  1. إدخال الهاتف وكلمة المرور في شاشة "استرداد الحساب بسبب فقدان الجهاز".
  2. إرسال وتحقق من OTP بنجاح.
  3. تأكيد طلب الاسترداد وتجريد الجهاز المفقود.
- **النتيجة المتوقعة:**
  1. تعيين `Dev-New` كجهاز موثوق ورئيسي.
  2. إلغاء ثقة الجهاز المفقود `Dev-Old` فوراً وشطب كافة رموزه وجلساته.
  3. إرسال رسالة SMS تنبيهية فورية للهاتف تفيد بإتمام استرداد الحساب وإلغاء الجهاز القديم.

#### سيناريو TEST-REC-02: حجب استرداد الحساب بكلمة المرور وحدها عند فقدان الهاتف والجهاز (Dual-Loss Protection)
- **المستوى:** Integration Test (`Hamoola.Api.IntegrationTests`).
- **المدخلات:** طلب تغيير رقم الهاتف واستعادة الحساب قادم بدون إثبات ملكية الهاتف القديم وبكلمة المرور فقط.
- **الإجراء:** استدعاء نقطة النهاية المباشرة لتغيير الهاتف.
- **النتيجة المتوقعة:**
  1. الرفض الصارم برمز `403 Forbidden` أو `401 Unauthorized`.
  2. التوجيه الإلزامي لقناة الدعم الفني الإداري مع تسجيل المحاولة في `Audit Logs`.

#### سيناريو TEST-REC-03: تغيير رقم الهاتف باشتراط التحقق المزدوج (Dual-OTP Phone Change Handshake)
- **المستوى:** Integration Test (`Hamoola.Api.IntegrationTests`).
- **المدخلات:** مستخدم مسجل يطلب تغيير رقمه من `P_Old` إلى `P_New`.
- **الإجراء:**
  1. إدخال كلمة المرور الحالية.
  2. إرسال وتأكيد OTP على الرقم القديم `P_Old`.
  3. إرسال وتأكيد OTP على الرقم الجديد `P_New` (مع التحقق المسبق من عدم ارتباطه بحساب آخر).
  4. اعتماد التغيير.
- **النتيجة المتوقعة:**
  1. تحديث `PhoneNumber` في `AspNetUsers`.
  2. إلغاء ثقة كافة الأجهزة الأخرى وإسقاط جلساتها لحماية الحساب من أي تسلل على الرقم القديم.
  3. الإبقاء على الجهاز الحالي الذي نفذ العملية موثوقاً.

---

### 4.4 بؤرة التركيز 4: نسبيّة الملف الشخصي المعتمد وحفظ البيانات عند التعديل (DEC-KYC-03, SUP-06)

#### سيناريو TEST-VER-01: تعديل البيانات بعد الاعتماد لا يلغي الصفة المعتمدة السابقة (Profile Versioning Gate)
- **المستوى:** Unit Test (`Hamoola.UserManagement.Tests`) + Integration Test (`Hamoola.Api.IntegrationTests`).
- **المدخلات:** ملف مستخدم معتمد رسمياً (`VerificationStatus = Approved`).
- **الإجراء:** يقوم المستخدم بتعديل بيانات تجارية أو شخصية (مثل الاسم التجاري أو رقم السجل) واستدعاء `PUT /api/user-management/profiles/me`.
- **النتيجة المتوقعة:**
  1. **عدم هبوط الحالة إلى `Draft`** (إلغاء السلوك القديم المعيب في السطر 148 من `UserProfileApplicationService.cs`).
  2. الاحتفاظ بالنسخة المعتمدة كـ `ActiveApprovedVersion` تتيح للمستخدم الاستمرار في عملياته الميدانية المقيدة بالتوثيق (مثل سداد الضمان أو استقبال الشحنات).
  3. حفظ التعديلات الجديدة في سجل منفصل كنسخة قيد التدقيق (`PendingReviewVersion`).
  4. استجابة واجهة المستخدم بظهور شارة: "تعديلاتك قيد المراجعة لدى الإدارة مع استمرار عمل حسابك بالبيانات المعتمدة السابقة".

#### سيناريو TEST-VER-02: اعتماد التعديلات الجديدة يرقي النسخة ويحفظ القديمة في الأرشيف (Version Promotion)
- **المستوى:** Integration Test (`Hamoola.Api.IntegrationTests`).
- **المدخلات:** ملف له نسخة معتمدة V1 ونسخة معدلة قيد التدقيق V2.
- **الإجراء:** يقوم المراجع الإداري باستدعاء `POST /api/user-management/verifications/{id}/approve`.
- **النتيجة المتوقعة:**
  1. تصبح النسخة V2 هي النسخة الفعالة المعتمدة (`ActiveApprovedVersion`).
  2. أرشفة النسخة V1 في تاريخ المراجعة والتدقيق بكامل تفاصيلها دون حذف.
  3. تسجيل الحدث في `verification_events` بنوع `ApprovedPendingVersion`.

#### سيناريو TEST-VER-03: رفض التعديلات الجديدة يُبقي النسخة المعتمدة الفعالة دون انقطاع (Rejected Version Fallback)
- **المستوى:** Integration Test (`Hamoola.Api.IntegrationTests`).
- **المدخلات:** ملف له نسخة معتمدة V1 ونسخة معدلة V2 مرفوضة بسبب عدم وضوح المستند.
- **الإجراء:** يقوم المراجع برفض التعديل: `POST /api/user-management/verifications/{id}/reject`.
- **النتيجة المتوقعة:**
  1. تظل النسخة V1 معتمدة وفعالة، ويستمر المستخدم في ممارسة صلاحياته بالكامل.
  2. إظهار سبب رفض التعديلات للمستخدم لإعادة تصحيحها، دون الإضرار بحالة الحساب المعتمدة الأصلية.

---

### 4.5 بؤرة التركيز 5: صلاحيات مراجعة واعتماد التوثيق للسوبر آدمن ومنع خطأ 403 (DEC-KYC-01, SUP-05)

#### سيناريو TEST-AUTHZ-01: السوبر آدمن يعتمد التوثيق مباشرة دون الحاجة لدور VerificationReviewer (Preventing 403 Regression)
- **المستوى:** Integration Test (`Hamoola.Api.IntegrationTests`) + Unit Test (`Hamoola.Identity.Tests`).
- **المدخلات:** مستخدم إداري يمتلك فقط دور `SuperAdmin` (غير مسند إليه دور `VerificationReviewer` صراحة).
- **الإجراء:** استدعاء نقاط نهاية طابور ومراجعة التوثيق:
  1. `GET /api/user-management/verifications/review-queue`
  2. `POST /api/user-management/verifications/{id}/approve`
  3. `POST /api/user-management/verifications/{id}/request-clarification`
- **النتيجة المتوقعة:**
  1. نجاح كافة الطلبات برمز `200 OK` (معالجة الثغرة الحالية في `IdentityModuleExtensions.cs` التي تقصر السياسة على `VerificationReviewer`).
  2. تسجيل معرف السوبر آدمن في حدث الاعتماد وسجل التدقيق الإداري.

#### سيناريو TEST-AUTHZ-02: حجب موظف Admin العادي عن مراجعة التوثيق ما لم يمنح الدور صراحة (Admin Strict Separation)
- **المستوى:** Integration Test (`Hamoola.Api.IntegrationTests`).
- **المدخلات:** موظف إداري يمتلك دور `Admin` فقط.
- **الإجراء:** محاولة استدعاء `POST /api/user-management/verifications/{id}/approve`.
- **النتيجة المتوقعة:**
  1. الرفض الصارم برمز `403 Forbidden` ورسالة خطأ: "Auth_AccessDenied".
  2. عدم السماح لـ Admin العادي بممارسة مهام التدقيق إلا بعد قيام SuperAdmin بإسناد دور `VerificationReviewer` له صراحة.

---

### 4.6 بؤرة التركيز 6: مسودات النماذج المحلية وتطبيقات PWA المستقلة (DEC-DFT-01..04, DEC-PWA-01)

#### سيناريو TEST-DFT-01: استدامة مسودة التسجيل ونموذج التوثيق في SQLite بفلاتر (Mobile Draft Auto-Save)
- **المستوى:** Flutter Widget & Persistence Test (`Mobile/hamoola-mobile/test`).
- **المدخلات:** مستخدم يقوم بتعبئة شاشة الهوية الوطنية وتوقف بعد إدخال الاسم وتاريخ الميلاد.
- **الإجراء:**
  1. محاكاة إغلاق التطبيق قسرياً (`tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.detached)`).
  2. إعادة فتح التطبيق وتسجيل الدخول بنفس الحساب.
- **النتيجة المتوقعة:**
  1. استعادة الحقول المدخلة تلقائياً من جدول المسودات المشفر في SQLite.
  2. التأكد الصارم من عدم حفظ أي كلمات مرور أو رموز OTP في قاعدة بيانات SQLite المحلية.

#### سيناريو TEST-DFT-02: حفظ المسودة المحلية في PWA عبر IndexedDB عند انقطاع الاتصال (PWA IndexedDB Draft Storage)
- **المستوى:** Playwright E2E Test مع وضع Offline محاكى (`OfficeWeb`).
- **المدخلات:** مستخدم مكتب النقل يعبئ بيانات السجل التجاري وترخيص النقل في PWA.
- **الإجراء:**
  1. قطع اتصال الشبكة (`page.context().setOffline(true)`).
  2. إدخال بيانات الترخيص وحفظ المسودة.
  3. إعادة تحميل الصفحة (`page.reload()`).
- **النتيجة المتوقعة:**
  1. تحميل البيانات المدخلة من IndexedDB وعرضها في النموذج دون أخطاء شبكة.
  2. عند عودة الاتصال (`setOffline(false)`): مزامنة المسودة تلقائياً مع Backend وحفظها تحت معرف الحساب.

#### سيناريو TEST-PWA-01: تشغيل تطبيقي الويب كـ PWA Standalone مستقلين (Installable PWA Verification)
- **المستوى:** E2E / Automation Verification (`OfficeWeb` & `AdminWeb`).
- **الإجراء:** فحص ملفات التكوين والتشغيل في المتصفح.
- **النتيجة المتوقعة:**
  1. وجود `manifest.webmanifest` في مجلد `public` لكل تطبيق مع:
     - `name`: اسم التطبيق العربي والإنجليزي المستقل.
     - `display`: `standalone`.
     - `start_url`: `/`.
     - `scope`: نطاق التطبيق المستقل.
     - أيقونات بأحجام 192x192 و 512x512 مع خاصية `maskable`.
  2. تسجيل Service Worker سليم يتولى كاش الأصول الثابتة.
  3. التأكد من فتح التطبيق عند التثبيت كنافذة مستقلة بدون شريط عنوان المتصفح (Address Bar) أو تبويبات المتصفح.

---

### 4.7 بؤرة التركيز 7: عزل المخططات المعمارية في قاعدة البيانات (Zero Cross-Schema FK Gate)

#### سيناريو TEST-DB-01: التحقق الآلي الصارم من انعدام القيود المرجعية العابرة للمخططات (Zero Cross-Schema Foreign Key Gate)
- **المستوى:** Automated Persistence Integration Test (`PostgreSqlPersistenceIntegrationTests.cs`).
- **المدخلات:** مخططات قاعدة بيانات PostgreSQL الحقيقية: `identity`, `user_management`, `administration`.
- **الإجراء:** تنفيذ استعلام فحص الـ Foreign Keys من `information_schema.table_constraints`:
  ```sql
  SELECT tc.table_schema, tc.table_name, ccu.table_schema AS foreign_table_schema, ccu.table_name AS foreign_table_name
  FROM information_schema.table_constraints AS tc 
  JOIN information_schema.key_column_usage AS kcu ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
  JOIN information_schema.constraint_column_usage AS ccu ON ccu.constraint_name = tc.constraint_name
  WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_schema IN ('identity', 'user_management', 'administration');
  ```
- **النتيجة المتوقعة:**
  - قائمة الانتهاكات فارغة تماماً (`violations.Count == 0`).
  - أي محاولة لربط مفتاح خارجي بين جدول في `user_management` وجدول في `identity` (مثل `AspNetUsers`) تؤدي إلى فشل فوري في بوابة الـ CI/CD.

---

## 5. مصفوفة خطة الاختبارات ومعايير القبول (QA & Acceptance Criteria Matrix)

| معرف الاختبار | القرار المعتمد | مستوى الاختبار | المكون المستهدف | الشروط المسبقة | المدخلات والإجراء | النتيجة المتوقعة | معيار القبول البرمجي (Assertion) |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **TC-SEC-01** | DEC-DEV-01 | Integration | Backend (Identity) | حساب مسجل له جلسة A نشطة | تسجيل دخول جديد للجهاز B | إصدار جلسة B وإلغاء جلسة A فوراً | `IsSessionActive(sessionIdA) == false && IsSessionActive(sessionIdB) == true` |
| **TC-SEC-02** | DEC-DEV-02 | Integration | Backend (Identity) | مستخدم مسجل | تسجيل دخول بترويسة جهاز جديد | إرجاع تحدي 2FA وإرسال OTP | `response.Status == 200 && body.RequiresTwoFactor == true && body.ChallengeToken != null` |
| **TC-SEC-03** | DEC-DEV-03 | Integration | Backend (Identity) | جهازين موثوقين مسجلين مسبقاً | تسجيل الدخول من الجهاز الثاني | نجاح الدخول بكلمة المرور دون OTP | `response.StatusCode == HttpStatusCode.OK && body.Tokens.AccessToken != null` |
| **TC-SEC-04** | DEC-DEV-04 | E2E | All Frontends | مستخدم مسجل الدخول | فتح صفحة الملف الشخصي -> إدارة الأجهزة | عرض قائمة الأجهزة وحالة كل جهاز | `expect(page.getByText('الأجهزة الموثوقة والجلسات النشطة')).toBeVisible()` |
| **TC-SEC-05** | DEC-DEV-05 | Unit / Int | Backend (Identity) | حساب يمتلك جهازاً موثوقاً واحداً | طلب حذف هذا الجهاز الوحيد | رفض الحذف برسالة خطأ نظامية | `Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode)` |
| **TC-REG-01** | DEC-REG-02 | Integration | Backend (Identity + UM) | خطوة OTP مكتملة بنجاح | إيقاف الخادم قسرياً وتشغيله ثم طلب `complete` | استكمال التسجيل بنجاح من PostgreSQL | `user != null && profile != null && user.PhoneNumber == phone` |
| **TC-REG-02** | DEC-REG-03 | Integration | Backend (Identity) | تحدي OTP نشط | إرسال 5 محاولات متتالية برموز خاطئة | قفل التحدي نهائياً ورفض المحاولة السادسة | `Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode)` |
| **TC-REG-03** | DEC-REG-04 | Integration | Backend (Identity) | IP محدد | إرسال طلبات OTP تتجاوز المعدل المسموح | رفض الطلب بمحدد المعدل (Rate Limit) | `Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode)` |
| **TC-REC-01** | DEC-REC-01 | Integration | Backend (Identity) | هاتف متوفر وجهاز مفقود | هاتف + باسوورد + OTP + تأكيد استرداد | طرد الجهاز المفقود وتعيين الجديد رئيساً | `oldDevice.IsTrusted == false && newDevice.IsPrimary == true` |
| **TC-REC-02** | DEC-REC-03 | Integration | Backend (Identity) | مستخدم مسجل الدخول | باسوورد + OTP القديم + OTP الجديد | تحديث الهاتف وطرد الجلسات الأخرى | `user.PhoneNumber == newPhone && otherSessions.All(s => s.IsRevoked)` |
| **TC-KYC-01** | DEC-KYC-01 | Integration | Backend (UserManagement) | مستخدم له دور SuperAdmin فقط | طلب اعتماد توثيق عبر API | نجاح الاعتماد بنسبة 100% دون خطأ 403 | `Assert.Equal(HttpStatusCode.OK, response.StatusCode) // 0 Regression` |
| **TC-KYC-02** | DEC-KYC-03 | Unit / Int | Backend (UserManagement) | ملف موثق معتمد (Approved) | تعديل الاسم التجاري وإرسال PUT | بقاء الحالة معتمدة وحفظ نسخة جديدة | `profile.VerificationStatus == Approved && profile.PendingChanges != null` |
| **TC-KYC-03** | DEC-KYC-05 | Unit / Int | Backend (Identity + UM) | طلب توثيق مرفوض | استدعاء الدخول برقم الهاتف وكلمة المرور | نجاح الدخول كحساب عادي مع بقاء IsEnabled | `user.IsEnabled == true && authResult.Succeeded == true` |
| **TC-ADM-01** | DEC-ADM-01 | Integration | Backend (Identity) | حساب نشط ومسجل الدخول | SuperAdmin يستدعي `/accounts/{id}/disable` | طرد الجلسة ورفض التوكن فورا بـ 401 | `Assert.Equal(HttpStatusCode.Unauthorized, client.GetAsync("/api/me").StatusCode)` |
| **TC-ADM-02** | DEC-ADM-02 | E2E | AdminWeb | SuperAdmin مسجل الدخول | إنشاء موظف جديد وتعيين دوره | تسجيل الدخول بالموظف وحجب شاشات الإدارة | `expect(page.locator('a[href="/admin-users"]')).toHaveCount(0)` |
| **TC-DFT-01** | DEC-DFT-01 | Widget / Unit | Flutter Mobile | نموذج التوثيق قيد التعبئة | إغلاق التطبيق وإعادة تشغيله | استعادة الحقول من SQLite المشفر | `expect(find.text(enteredName), findsOneWidget)` |
| **TC-DFT-02** | DEC-DFT-02 | E2E | OfficeWeb PWA | انقطاع الشبكة (Offline) | حفظ مسودة التوثيق في نموذج الويب | استرجاع المسودة من IndexedDB | `expect(page.getByText('تم حفظ المسودة محلياً في وضع عدم الاتصال')).toBeVisible()` |
| **TC-PWA-01** | DEC-PWA-01 | E2E / Static | OfficeWeb & AdminWeb | تشغيل التطبيق في المتصفح | فحص `manifest.webmanifest` و Service Worker | مطابقة معايير Standalone PWA | `manifest.display === 'standalone' && navigator.serviceWorker != null` |
| **TC-ARCH-01**| ARCH-FK-01 | Integration | PostgreSQL Database | قاعدة بيانات PostgreSQL | فحص قيود المخططات الثلاثة | عدم وجود أي Foreign Key عابر | `Assert.Empty(violations)` |

---

## 6. تعريف الاكتمال وبوابات التحقق (Definition of Done & Verification Gates)

### 6.1 تعريف الاكتمال العام للمنصة (Unified Definition of Done - DoD)
لا يُعتبر أي تعديل برمجياً، أو ميزة وظيفية، أو شريحة رأسية (Vertical Slice) مكتملاً إلا بتحقيق المعايير الصارمة التالية:
1. **خلو الكود من الأخطاء والتحذيرات:** البناء بنسبة 100% (0 Compilation Errors, 0 Warnings).
2. **مطابقة القواعد المعمارية:** اجتياز 100% من اختبارات المعمارية (`ArchitectureTests`) لمنع تسرب التبعيات.
3. **نجاح الاختبارات الحالية بنسبة 100%:** استمرار نجاح كافة الاختبارات القائمة (207 اختبارات بالباك إند، اختبارات فلاتر، واختبارات Playwright) دون أي انحدار (Zero-Regression).
4. **تغطية متطلبات القرار المعتمد:** كتابة اختبارات Unit و Integration تفحص كلاً من المسار الإيجابي (Happy Path) والمسارات الاستثنائية والحدية (Failure & Boundary Paths) للقرار المنفذ.
5. **سلامة المخططات:** اجتياز اختبار عزل المخططات في PostgreSQL وعدم إضافة أي Foreign Keys عابرة للمخططات.
6. **فحص الـ E2E:** نجاح سيناريوهات Playwright على متصفح Chromium/WebKit دون أخطاء Console.
7. **التوثيق وتتبع القرارات:** تحديث مصفوفة القرارات وسجلات الـ Audit في حال وجود تعديل على السلوك أو عقود الـ APIs.

---

### 6.2 بوابات التحقق للشريحة الصفرية (Vertical Slice 0: Foundation & Core Identity)
- **بوابة 1: بوابة فرادة الهاتف والتسجيل بـ OTP (Registration Gate):**
  - منع إنشاء أي حساب بـ `AspNetUsers` قبل اكتمال OTP.
  - صمود جلسة التسجيل أمام إعادة تشغيل السيرفر واختبارها عبر PostgreSQL.
- **بوابة 2: بوابة الجلسة الواحدة والأجهزة الموثوقة (Single Session & Device Trust Gate):**
  - نجاح طرد الجلسة السابقة عند تسجيل الدخول من جهاز آخر.
  - رفض التوكن المطرود فوراً عند أول استدعاء برمز `401 Unauthorized`.
  - طلب رمز OTP عند الدخول من جهاز غير مسجل كجهاز موثوق.
- **بوابة 3: بوابة التعليق الإداري الفوري (Immediate Suspension Gate):**
  - عند تعليق الحساب (`IsEnabled = false`)، يتم إبطال الرموز والجلسات وطرد المستخدم من كافة الأجهزة فوراً.

---

### 6.3 بوابات التحقق للشريحة الأولى (Vertical Slice 1: Profiles & Role Workflows)
- **بوابة 1: بوابة العميل غير الموثق (Customer Unverified Gate):**
  - تمكين العميل من نشر الطلب واستقبال العروض.
  - الحجب الصارم لقبول العرض أو سداد مبلغ الضمان ما لم تكن الهوية الوطنية معتمدة.
- **بوابة 2: بوابة السائق والمركبة (Driver Vehicle Gate):**
  - إتاحة تخطي إضافة المركبة أثناء التسجيل.
  - الحجب الصارم لتقديم التوثيق النهائي والتبديل لوضع (Online) قبل إضافة مركبة واعتمادها.
- **بوابة 3: بوابة بيانات التاجر والضريبة (Merchant Tax Exemption Gate):**
  - قبول السجل التجاري فقط وتوثيق حساب التاجر بنجاح إذا كانت البيانات الضريبية لا تنطبق على منشأته.
- **بوابة 4: بوابة مكتب النقل المستقل (Transport Office Identity Gate):**
  - فصل هوية المالك عن المنشأة، وفصل ترخيص النقل عن السجل التجاري.

---

### 6.4 بوابات التحقق للشريحة الثانية (Vertical Slice 2: KYC Verification & Admin Review)
- **بوابة 1: بوابة السوبر آدمن والمراجع (SuperAdmin Approval Gate - 0 Regression 403):**
  - التأكد من قدرة `SuperAdmin` على مراجعة واعتماد وطلب استيضاح التوثيق مباشرة دون الحاجة لأي أدوار إضافية.
  - التأكد من حجب `Admin` العادي عن التوثيق ما لم يُسند له دور `VerificationReviewer`.
- **بوابة 2: بوابة نسبيّة الملف المعتمد (Profile Versioning Gate):**
  - منع تحويل الملف المعتمد إلى `Draft` عند التعديل، والاحتفاظ بالنسخة المعتمدة فعالة أثناء مراجعة التعديلات.
- **بوابة 3: بوابة حماية الملاحظات الداخلية (Internal Notes Privacy Gate):**
  - التأكد من عدم تسرب حقل `InternalReason` للمستخدمين في كافة الاستجابات ومطابقة ذلك لاختبار `Assert.DoesNotContain`.

---

### 6.5 بوابات التحقق للشريحة الثالثة (Vertical Slice 3: Offline Drafts, Sync & Installable PWA)
- **بوابة 1: بوابة استدامة المسودات المحلية (Offline Local Draft Gate):**
  - استرجاع مسودة النموذج بعد الإغلاق القسري في فلاتر (SQLite) وفي الويب (IndexedDB).
  - منع تخزين كلمات المرور أو OTP في قواعد البيانات المحلية نهائياً.
- **بوابة 2: بوابة المزامنة المركزية والمرفقات المؤقتة (Draft Sync & Temporary Promotion Gate):**
  - مزامنة المسودات إلى Backend عند توفر الاتصال.
  - ترقية المرفقات من المؤقتة إلى الدائمة عند الضغط على "إرسال طلب التوثيق" فقط.
- **بوابة 3: بوابة تشغيل وتثبيت PWA Standalone (PWA Compliance Gate):**
  - توفر WebManifest بأيقونات ونطاق مستقل ووضع `standalone`.
  - توفر Service Worker صالح يضمن كاش واجهة المستخدم دون اتصال.

---

## 7. الخلاصة وخطة تسليم المهام (Conclusion & Next Steps)

يقدم هذا التقرير تحليلاً أثرياً شاملاً ومصفوفة دقيقة لاختبار كافة القرارات المعتمدة لمنصة حمولة. تم تحديد الثغرات الجوهرية (سياسة السوبر آدمن 403، ونسخ الملفات Versioning، وجلسات الأجهزة الموثوقة، والمسودات المحلية وPWA) وتجهيز حالات الاختبار المؤتمتة لمعالجتها.

**التوصيات المباشرة للتنفيذ البرمجي:**
1. تصحيح تسجيل سياسة `VerificationReviewer` في `IdentityModuleExtensions.cs` لتشمل دور `SuperAdmin` فوراً لمنع خطأ 403.
2. تعديل `UserProfileApplicationService.cs` لإلغاء تحويل الملف المعتمد إلى `Draft` وبناء منطق نسبيّة الملفات (Versioning).
3. استكمال تطبيق كيان وجدول `trusted_devices` في `Hamoola.Identity` وتغطيتها باختبارات التكامل الجديدة.
4. تجهيز ملفات `manifest.webmanifest` و Service Worker و IndexedDB في `OfficeWeb` و `AdminWeb`.

---
*تم إعداد هذا التقرير بواسطة Agent G — Quality & Testing Specialist لمنصة حمولة.*  
*تاريخ الاعتماد: 24 نوفمبر 2026.*
