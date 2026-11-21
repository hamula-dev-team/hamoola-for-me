# تقرير إعادة التحقق والتدقيق المستقل لموديولي Identity وUserManagement
**منصة حمولة (Hamoola Platform) — المراجعة الهندسية المعيارية وتصحيح الأدلة والاستنتاجات**

- **تاريخ إعادة التحقق:** 21 نوفمبر 2026
- **المستودع المدقق:** `Hamoola-Backend` (`https://github.com/hamula-dev-team/hamula-backend.git`)
- **Commit SHA المعتمد للفحص:** `d123482124d88f1fcd937828d62b8d7cca30f1eb` (فرع `main`)
- **الدور الهندسي:** الشريك الهندسي الأول والمراجع البرمجي المستقل (Senior Engineering Partner & Independent Code Auditor)
- **المنهجية المتبعة:** `$engineering-partner`

---

## 1. الملخص التنفيذي (Executive Summary)

أجريت هذه الجولة الرقابية المستقلة لإعادة فحص الكود المصدري، وتدقيق مسارات الـ APIs، وتفحص نتائج الاختبارات الآلية، وإعادة تقييم الديون التقنية والعيوب المصنفة سابقاً دون أي تعديل على الكود أو المساس بالمنطق التشغيلي (Audit-Only).

### أبرز نتائج إعادة التحقق:
1. **سلامة البناء (Build Health):** نجح بناء الحل بالكامل (`Hamoola.slnx`) لجميع المشاريع الـ 14 دون أي خطأ (0 Errors) ودون أي تحذير (0 Warnings) خلال 23.97 ثانية.
2. **نتائج الاختبارات والـ TRX:** تم تشغيل كافة الاختبارات بنجاح 100% (116 اختباراً: 58 Identity، 42 UserManagement، 16 Administration)، وحُفظت تقارير الـ TRX الرسمية.
3. **تصحيح جوهري لنوعية الاختبارات (Test Evidence Reality):**
   - **لا توجد أي اختبارات من نوع HTTP/API Tests فعلية:** لا تستخدم مشاريع الاختبارات `WebApplicationFactory<Program>` أو `HttpClient` عبر شبكة وهمية؛ بل تختبر وحدات الكود وخدمات التطبيق مباشرة، مع استدعاء الـ Controllers كـ C# Classes عادية وتمرير `DefaultHttpContext` وهمي.
   - **الادعاء بتغطية الـ Happy Paths بنسبة 100% غير دقيق:** التدفقات الأساسية مختبرة منطقياً، لكن خط أنابيب الـ HTTP (Routing, Model Binding, JSON Deserialization, Middleware Pipeline, Rate Limiting) لم يُختبر تشغيلياً عبر HTTP حقيقي.
4. **تصحيح تصنيف العيوب السابقة (Bugs Re-classification):**
   - تم خفض تصنيف استهلاك الذاكرة (BUG-02) من "خطأ برمجي" إلى **"قيد مرحلي معتمد (Accepted Current-Phase Limitation)"** نظراً لأن التخزين في الذاكرة قرار معتمد لهذه المرحلة.
   - تم تصحيح غياب مزود SMS (BUG-03) ليكون **"متطلب تكامل إنتاجي ناقص (Missing Production Integration)"** وليس عيباً في المزود التجريبي (`LocalOtpDeliveryProvider`).
   - تم تصحيح ادعاء تسريب رقم الهاتف (BUG-05) واعتبر **"إنذاراً خاطئاً (False Positive)"** لأن التقنيع هو السلوك المطلوب للواجهات وليس تشفيراً.
   - تم رفض مقترح حقن `IAdminAuditService` مباشرة في `Identity` (BUG-04) لأنه **يخرق الحدود المعمارية للـ Modular Monolith**، واقتراح بديل مبني على العقود أو الأحداث (Domain Events).
5. **اكتشاف عيب منطقي مؤكد في التحقق من وثائق السجل التجاري (Confirmed Bug):**
   - دالة `FindMissingFields` في `ProfileVerificationApplicationService.cs` ترفض طلبات السجل التجاري التي ترفع بصيغة PDF وتطلب إلزامياً صور الوجهين الأمامي والخلفي، رغم أن نظام الرفع يقبل الـ PDF رسميّاً.
6. **تصحيح ادعاء "الذرية (Atomicity)" في التسجيل:**
   - عملية إكمال التسجيل **ليست ذرية (Not Atomic)**؛ بل هي نمط **Saga منسق متعدد الخطوات ذو اتساق مرحلي (Orchestrated Multi-Step Eventual Consistency)** يعتمد على إعادة المحاولة، وله نقطة ضعف حرجة تتمثل في فقدان المهام المعلقة عند إعادة تشغيل الخادم في مرحلة الـ In-Memory الحالية.
7. **موقف أرشيف Codex والـ Stashes:**
   - مجلد الأرشيف `archive/codex-worktree-backup/` والـ Stashes الثلاثة **موجودة على القرص المحلي فقط وغير مرفوعة على GitHub**، مما يشكل خطراً حقيقياً بفقدانها إذا تعطلت البيئة المحلية.

---

## 2. ما تأكد وثبت من التقرير السابق (Validated Findings)

1. **الالتزام المعماري الصارم بالـ Modular Monolith:**
   - التقسيم الطبقي والوحداتي نظيف للغاية؛ موديول `Identity` وموديول `UserManagement` مستقلان برمجياً، ويفصل بينهما مشروع `Hamoola.BuildingBlocks` عبر واجهات `IIdentityRegistrationOtp` و `IIdentityAccountProvisioning`.
2. **فصل الأدوار الإدارية عن أنواع الحسابات التجارية:**
   - الحسابات التجارية (`ServiceRequester`, `Driver`, `TransportOffice`) مدارة في `UserManagement`.
   - الأدوار الأمنية (`SuperAdmin`, `Admin`, `Support`, `FinanceAdmin`, `VerificationReviewer`) مدارة حصراً في `Identity`.
   - لا يمكن لأي حساب تجاري تسجيل الدخول عبر مسار المشرفين (`/api/identity/auth/admin/login`).
3. **سياسة الجلسة النشطة الواحدة (Single Active Session):**
   - تسجيل الدخول الجديد يبطل الجلسات السابقة للمستخدم تلقائياً (`RevokeAllSessions(user.Id, now, "ReplacedByNewLogin")`).
   - الـ Middleware يفحص نشاط الجلسة وحالة المستخدم على كل طلب محمي داخل `OnTokenValidated` في `IdentityModuleExtensions.cs:83-100`.
4. **تدوير الـ Refresh Token وكشف إعادة الاستخدام (Reuse Detection):**
   - استخدام الـ Token المستبدل يؤدي فوراً إلى إبطال كامل عائلة الجلسة (`RefreshTokenReuse`).
5. **حماية خصوصية استعادة كلمة المرور (Anti-Enumeration):**
   - نقطة النهاية `/api/identity/auth/password/forgot` تعيد استجابة موحدة دائماً ولا تكشف ما إذا كان رقم الهاتف مسجلاً في النظام أم لا.
6. **حماية التوثيق والمراجعة (KYC Protections):**
   - منع تعديل الملف الشخصي عند وجود طلب قيد المراجعة (`VerificationLocked`).
   - اشتراط سبب إلزامي عند إعادة فتح الطلب المرفوض (`ReopenReasonRequired`) لمنع التلاعب.
   - منع الوصول لوثائق المستخدمين الآخرين (IDOR Protection).

---

## 3. ما لم يتم إثباته وتم تصحيحه (Corrected Claims & Clarifications)

| الادعاء في التقرير السابق | الحقيقة المثبتة بعد إعادة الفحص | أثر التصحيح |
| :--- | :--- | :--- |
| **"تم التحقق من الـ APIs واختبار الـ Endpoints عبر اختبار تكامل مكافئ"** | **لم يتم تشغيل أي HTTP Test فعلي:** الاختبارات لا تستخدم `HttpClient` ولا تمر عبر Kestrel أو WebApplicationFactory. ما تم هو استدعاء دوال الـ Controllers مباشرة كـ C# Methods مع تمرير كائنات Mock. | يجب توضيح أن مسار الـ HTTP (التحويل، التوجيه، الترويسات) غير مثبت باختبارات آلية حية. |
| **"إكمال التسجيل يتم بصورة ذرية (Atomic)"** | **العملية ليست ذرية إطلاقاً:** إنشاء حساب الهوية يتم أولاً في `Identity`، ثم يُحفظ، ثم يُستدعى إنشاء الملف في `UserManagement`. إذا فشل إنشاء الملف، **لا يتم التراجع عن حساب الهوية (No Rollback)**، بل يدخل النظام في مسار إعادة محاولة (Retry). | العملية تتبع نمط Eventual Consistency وليست Atomic Transaction. |
| **"تغطية الـ Happy Paths بنسبة 100%"** | **التغطية تغطي منطق الخدمات فقط:** سيناريوهات واجهات المستخدم (مثل رفع ملفات مشوهة عبر ترويسات HTTP، أو استدعاء مسار بتنسيق JSON غير صالح) غير مغطاة باختبارات آلية لمسار الطلب. | التحفظ على نسبة الـ 100% وقصرها على منطق الخدمات الداخلي. |
| **"تخزين الوثائق في الذاكرة عيب برمجي (High Bug)"** | **قيد مرحلي معتمد:** تم اعتماد In-Memory لكافة التخزين في هذه المرحلة. لا يجوز تصنيف استخدام الذاكرة كعيب برمجي، بل قيد تصميمي معروف يتطلب حلاً سحابياً قبل الإنتاج. | إعادة تصنيف من Bug إلى Accepted Phase Limitation. |
| **"اقتراح حقن IAdminAuditService داخل Identity"** | **اقتراح غير معماري:** حقن خدمة من موديول `Administration` داخل `Identity` ينتهك استقلالية الموديولات وقواعد Modular Monolith. | تصحيح المعالجة لتبني نمط Domain Events أو عقد وسيط في BuildingBlocks. |
| **"تسريب أرقام الهواتف في الردود (BUG-05)"** | **إنذار خاطئ:** التقنيع (`+967***4567`) تم تنفيذه للمحافظة على سرية الرقم أثناء مسار الاستعادة والتسجيل، وهو متوافق تماماً مع المتطلبات الأمنية. | شطب BUG-05 وتصنيفه كـ False Positive. |

---

## 4. نتائج Build والاختبارات الموثقة (Build & Test Execution Evidence)

### 1. إثبات بناء الحل الكامل (Solution Build Proof)
- **أمر البناء:** `dotnet build Hamoola.slnx --verbosity normal`
- **حالة المشاريع الـ 14:**
  1. `Hamoola.BuildingBlocks` -> نجح
  2. `Hamoola.Identity` -> نجح
  3. `Hamoola.UserManagement` -> نجح
  4. `Hamoola.Administration` -> نجح
  5. `Hamoola.Communication` -> نجح
  6. `Hamoola.Finance` -> نجح
  7. `Hamoola.OffersAgreements` -> نجح
  8. `Hamoola.TransportRequests` -> نجح
  9. `Hamoola.Trips` -> نجح
  10. `Hamoola.API` -> نجح
  11. `Hamoola.Identity.Tests` -> نجح
  12. `Hamoola.UserManagement.Tests` -> نجح
  13. `Hamoola.Administration.Tests` -> نجح
- **النتيجة:** `0 Warning(s), 0 Error(s) - Time Elapsed: 23.97s`

### 2. إثبات الاختبارات وتقارير TRX (Test Proofs)
- **أمر التشغيل:** `dotnet test Hamoola.slnx --no-build --logger "trx;LogFileName=audit_test_results.trx"`
- **مسارات ملفات التقارير الرسمية على القرص:**
  - `Backend/tests/Hamoola.Identity.Tests/TestResults/audit_test_results.trx` (58 اختباراً ناجحاً)
  - `Backend/tests/Hamoola.UserManagement.Tests/TestResults/audit_test_results.trx` (42 اختباراً ناجحاً)
  - `Backend/tests/Hamoola.Administration.Tests/TestResults/audit_test_results.trx` (16 اختباراً ناجحاً)
  - **المجموع:** 116 اختباراً ناجحاً (0 فشل / 0 معلق).

### 3. التمييز الهندسي بين مستويات الاختبارات الثلاثة:
1. **Unit Tests (اختبارات الوحدة):**
   - موجودة وتغطي الخوارزميات المنفصلة: التحقق من صيغة الهاتف اليمني (`IdentityPhoneNumberValidator`)، سياسات كلمة المرور (`IdentityPasswordValidator`)، توقيع الملفات الثنائي (`GetValidatedContentType`)، وتوليد وتجزئة الـ OTP (`OtpGenerator`, `OtpCryptography`).
2. **Integration Tests (اختبارات التكامل الطبقي الداخلي):**
   - موجودة وتغطي تكامل الخدمات مع المخازن الذاكرية ومع موديول الهوية: `CompleteRegistrationService` مع `InMemoryRegistrationStore` و `IIdentityAccountProvisioning`.
   - تغطي التزامن (Concurrency) لضمان عدم إنشاء حسابين متطابقين بالتوازي.
3. **HTTP / API Live Pipeline Tests (اختبارات خط أنابيب الويب):**
   - **غير موجودة (0 Tests):** لا يوجد مشروع يطلق خادم Kestrel تجريبي لاختبار طلبات الـ HTTP الحقيقية والتأكد من عمل الميدلوير والـ Rate Limiter على الشبكة.

---

## 5. الحصر المحدث لجميع الـ APIs والـ Endpoints

> **قاعدة الفصل:** هذا الجدول يقتصر حصراً على نقاط النهاية العامة (Public HTTP Endpoints) المسجلة في خط الأنابيب، مع تمييز حالة التوثيق في Swagger ونوع الإثبات البرمجي المتوفر لها.

| HTTP Method | Route | موقع التسجيل في الكود | الظهور في Swagger | هل يمكن استدعاؤه؟ | نوع الصلاحية المطلوبة | هل اختُبرت حالات سلبية؟ | مستوى الإثبات الفعلي |
| :---: | :--- | :--- | :---: | :---: | :--- | :---: | :---: |
| `POST` | `/api/identity/auth/login` | `AuthController.cs:22` | نعم | نعم | عام (محدد معدل 20/15د) | نعم (فشل كلمة المرور، القفل) | Controller Test (C# Instance) |
| `POST` | `/api/identity/auth/admin/login` | `AuthController.cs:46` | نعم | نعم | عام للمشرفين (محدد معدل) | نعم (رفض الحساب العادي) | Controller Test (C# Instance) |
| `POST` | `/api/identity/auth/refresh` | `AuthController.cs:70` | نعم | نعم | عام | نعم (توكن منتهي، توكن مستخدم) | Controller Test (C# Instance) |
| `POST` | `/api/identity/auth/logout` | `AuthController.cs:91` | نعم | نعم | `[Authorize]` | نعم (غياب claims) | Controller Test (C# Instance) |
| `GET` | `/api/identity/auth/me` | `AuthController.cs:105` | نعم | نعم | `[Authorize]` | نعم (جلسة منتهية) | Controller Test (C# Instance) |
| `GET` | `/api/identity/auth/sessions` | `AuthController.cs:122` | نعم | نعم | `[Authorize]` | نعم | Controller Test (C# Instance) |
| `POST` | `/api/identity/auth/sessions/{sessionId}/revoke` | `AuthController.cs:136` | نعم | نعم | `[Authorize]` | نعم (إبطال جلسة غير مملوكة) | Controller Test (C# Instance) |
| `POST` | `/api/identity/auth/sessions/revoke-all` | `AuthController.cs:155` | نعم | نعم | `[Authorize]` | نعم | Controller Test (C# Instance) |
| `POST` | `/api/identity/auth/password/change` | `PasswordController.cs:22` | نعم | نعم | `[Authorize]` | نعم (عدم تطابق الكلمة، ضعفها) | Controller Test (C# Instance) |
| `POST` | `/api/identity/auth/password/forgot` | `PasswordController.cs:44` | نعم | نعم | عام | نعم (هاتف غير مسجل - تمويه) | Controller Test (C# Instance) |
| `POST` | `/api/identity/auth/password/verify-otp` | `PasswordController.cs:64` | نعم | نعم | عام | نعم (كود خاطئ، انتهاء الصلاحية) | Controller Test (C# Instance) |
| `POST` | `/api/identity/auth/password/reset` | `PasswordController.cs:86` | نعم | نعم | عام | نعم (توكن منتهي، كلمة ضعيفة) | Controller Test (C# Instance) |
| `POST` | `/api/identity/accounts/{userId}/disable` | `AccountSecurityController.cs:21` | نعم | نعم | `SuperAdmin, Admin` | نعم (مستخدم غير موجود) | Controller Test (C# Instance) |
| `POST` | `/api/identity/accounts/{userId}/reactivate` | `AccountSecurityController.cs:45` | نعم | نعم | `SuperAdmin, Admin` | نعم | Controller Test (C# Instance) |
| `GET` | `/api/identity/accounts/{userId}/security` | `AccountSecurityController.cs:66` | نعم | نعم | `SuperAdmin, Admin` | نعم | Controller Test (C# Instance) |
| `GET` | `/api/identity/account/security` | `AccountSecurityController.cs:84` | نعم | نعم | `[Authorize]` | نعم | Controller Test (C# Instance) |
| `GET` | `/api/user-management/account-types` | `RegistrationApiEndpoints.cs:15` | نعم | نعم | عام | لا توجد | Minimal API Handler Test |
| `POST` | `/api/user-management/registrations/phone/validate` | `RegistrationApiEndpoints.cs:41` | نعم | نعم | عام | نعم (رقم مسجل مسبقاً، غير صالح) | Service Integration Test |
| `POST` | `/api/user-management/registrations` | `RegistrationApiEndpoints.cs:67` | نعم | نعم | عام (محدد معدل 10/س) | نعم (شروط مرفوضة، تكرار الهاتف) | Service Integration Test |
| `POST` | `/api/user-management/registrations/recover` | `RegistrationApiEndpoints.cs:87` | نعم | نعم | عام (محدد معدل 10/س) | نعم (عملية غير موجودة) | Service Integration Test |
| `POST` | `/api/user-management/registrations/{id}/otp/verify` | `RegistrationApiEndpoints.cs:107`| نعم | نعم | عام (محدد معدل 20/س) | نعم (رمز خاطئ، تجاوز محاولات) | Service Integration Test |
| `POST` | `/api/user-management/registrations/{id}/otp/resend` | `RegistrationApiEndpoints.cs:127`| نعم | نعم | عام (محدد معدل 10/س) | نعم (قبل انقضاء 60 ثانية) | Service Integration Test |
| `GET` | `/api/user-management/registrations/{id}/status` | `RegistrationApiEndpoints.cs:147`| نعم | نعم | عام | نعم | Service Integration Test |
| `POST` | `/api/user-management/registrations/complete` | `RegistrationApiEndpoints.cs:163`| نعم | نعم | `X-Registration-Access-Token` | نعم (توكن خاطئ، كلمة ضعيفة) | Service Integration Test |
| `GET` | `/api/user-management/me/profile` | `ProfileApiEndpoints.cs:18` | نعم | نعم | `[Authorize]` | نعم (مستخدم غير موجود) | Service Integration Test |
| `PUT` | `/api/user-management/me/profile` | `ProfileApiEndpoints.cs:33` | نعم | نعم | `[Authorize]` | نعم (قفل التعديل أثناء المراجعة) | Service Integration Test |
| `GET` | `/api/user-management/profiles/{userId}` | `ProfileApiEndpoints.cs:52` | نعم | نعم | `Admin, Support, Reviewer` | نعم | Service Integration Test |
| `GET` | `/api/user-management/profiles/{userId}/audit-history`| `ProfileApiEndpoints.cs:67` | نعم | نعم | `Admin, Support, Reviewer` | نعم | Service Integration Test |
| `GET` | `/api/user-management/me/verification/requirements` | `ProfileApiEndpoints.cs:82` | نعم | نعم | `[Authorize]` | نعم | Service Integration Test |
| `POST` | `/api/user-management/me/verification/documents` | `ProfileApiEndpoints.cs:97` | نعم | نعم | `[Authorize]` | نعم (ملف مزيف، حجم كبير) | Service Integration Test |
| `GET` | `/api/user-management/me/verification/documents/{docId}` | `ProfileApiEndpoints.cs:127`| نعم | نعم | `[Authorize]` | نعم (محاولة تحميل وثيقة مستخدم آخر) | Service Integration Test |
| `POST` | `/api/user-management/me/verification/submit` | `ProfileApiEndpoints.cs:146`| نعم | نعم | `[Authorize]` | نعم (نقص وثائق، نقص حقول) | Service Integration Test |
| `GET` | `/api/user-management/me/verification/status` | `ProfileApiEndpoints.cs:161`| نعم | نعم | `[Authorize]` | نعم | Service Integration Test |
| `GET` | `/api/user-management/verifications` | `ProfileApiEndpoints.cs:176`| نعم | نعم | `VerificationReviewer` | نعم (صفحة غير صالحة) | Service Integration Test |
| `GET` | `/api/user-management/verifications/{id}` | `ProfileApiEndpoints.cs:195`| نعم | نعم | `VerificationReviewer` | نعم (طلب غير موجود) | Service Integration Test |
| `GET` | `/api/user-management/verifications/{id}/documents/{docId}` | `ProfileApiEndpoints.cs:211`| نعم | نعم | `VerificationReviewer` | نعم (وثيقة ليست ضمن الطلب) | Service Integration Test |
| `POST` | `/api/user-management/verifications/{id}/approve` | `ProfileApiEndpoints.cs:228`| نعم | نعم | `VerificationReviewer` | نعم | Service Integration Test |
| `POST` | `/api/user-management/verifications/{id}/reject` | `ProfileApiEndpoints.cs:244`| نعم | نعم | `VerificationReviewer` | نعم | Service Integration Test |
| `POST` | `/api/user-management/verifications/{id}/reopen` | `ProfileApiEndpoints.cs:262`| نعم | نعم | `VerificationReviewer` | نعم (غياب السبب الإلزامي) | Service Integration Test |

---

## 6. مراجعة اتساق التسجيل (Registration Consistency Audit)

### الحقيقة الهندسية للتدفق:
الادعاء بأن إكمال التسجيل يتم بصورة "ذرية (Atomic)" هو ادعاء غير صحيح تقنياً. التدفق الفعلي مبني على نمط **Saga منسق بخطوتين مع إعادة المحاولة التلقائية (Two-Step Orchestration with At-Least-Once Retries)**:

```text
[العميل: POST /complete] 
        │
        ├── 1. فحص إثبات التحقق المشفر (Proof)
        │
        ├── 2. استدعاء Identity: ProvisionAsync()
        │      └── في حال النجاح: يتم حفظ IdentityUserId وتغيير الحالة إلى IdentityCreated
        │
        └── 3. استدعاء UserManagement: CreateUserProfileAsync()
               ├── في حال النجاح: تغيير الحالة إلى Completed
               └── في حال الفشل: تغيير الحالة إلى RetryPending وجدولة المحاولة (Backoff)
```

### تحليل حالات الفشل والتزامن:
1. **نجاح إنشاء حساب الهوية وفشل إنشاء الملف الشخصي:**
   - الحساب يُنشأ في `Identity` بنجاح، لكن لا يتم التراجع عنه (No Rollback).
   - يتم تخزين `IdentityUserId` داخل سجل العملية `RegistrationOperation`.
   - يتم وسم العملية بحالة `RetryPending` وتحديد موعد المحاولة القادمة `NextRetryAtUtc`.
2. **إعادة محاولة العميل أو تكرار الطلب بنفس الـ Token:**
   - إذا استدعى العميل مسار `/complete` مرة أخرى بنفس التوكن، يتحقق الكود من وجود `IdentityUserId`.
   - إذا كان المعرف موجوداً، **لا يُعاد استدعاء `Identity` نهائياً**، بل يتجه الكود مباشرة لإكمال إنشاء الملف الشخصي المتبقي. هذا يمنع إنشاء حسابات هوية مكررة.
3. **أداء عامل إعادة المحاولة (`Resilient Profile Retry Worker`):**
   - ينفذ فترات تراجع متزايدة: `1 دقيقة، 5 دقائق، 15 دقيقة، 30 دقيقة، 60 دقيقة`، ويتوقف بعد 5 محاولات.
4. **نقطة الضعف الحرجة عند إعادة تشغيل الخادم:**
   - **فقدان المهام المعلقة:** نظراً لأن `registrationStore` في الذاكرة الحية (In-Memory)، فإن إعادة تشغيل التطبيق أو انهياره يؤدي إلى **مسح كافة العمليات التي في حالة `RetryPending`**.
   - في حال الانتقال إلى قاعدة بيانات حقيقية، إذا لم تكن العمليات محفوظة في مخزن دائم، ستتحول حسابات الهوية إلى حسابات يتيمة (Orphan Accounts) دون ملف شخصي.

---

## 7. فحص ميزات الملفات التجارية (Commercial Profiles Audit)

تمت مطابقة الكود الفعلي في `ProfileVerification.cs` و `ProfileVerificationApplicationService.cs` مع المتطلبات المعتمدة:

| الحقل / المتطلب | الحالة في الكود | ملاحظات التدقيق الهندسي |
| :--- | :---: | :--- |
| **اسم المنشأة (`BusinessName`)** | منفذ وإلزامي | يتم التحقق منه ومنع الفراغ |
| **رقم السجل التجاري (`RegistrationNumber`)** | منفذ وإلزامي | نصي للتعامل مع الأرقام المختلفة |
| **الشكل القانوني (`LegalForm`)** | منفذ وإلزامي | فردي، شركة تضامن، شركة محدودة، إلخ |
| **النشاط التجاري (`BusinessActivity`)** | منفذ وإلزامي | يصف طبيعة النقل أو النشاط التجاري |
| **مكتب / محافظة الإصدار (`IssuingOffice`)** | منفذ وإلزامي | فرع وزارة التجارة أو المحافظة |
| **تاريخ التسجيل (`RegistrationDate`)** | منفذ وإلزامي | بصيغة `DateOnly` |
| **تاريخ التجديد أو الانتهاء (`RenewalOrExpiryDate`)**| منفذ واختياري | حقل اختياري وفق القرارات المعتمدة |
| **العنوان المسجل (`RegisteredAddress`)** | منفذ وإلزامي | العنوان الفعلي للمنشأة |
| **الرقم الضريبي (`TaxNumber`)** | منفذ واختياري | حقل اختياري غير حاجب للاعتماد |
| **وثيقة السجل التجاري كـ PDF** | منفذ كرفع، **معطل كاعتماد** | **BUG-CONFIRMED-01:** متاح للرفع كـ `CommercialRegistryPdf`، لكن دالة التحقق ترفض إرسال الطلب إن لم تُرفع صورتا الوجهين الأمامي والخلفي! |
| **بيانات المفوض (`RepresentativeData`)** | منفذ ومشروط | إلزامي فقط إذا كان `ApplicantIsRegisteredOwnerOrManager == false`، ويطلب الاسم ورقم الهوية ووثيقة التفويض. |

---

## 8. إعادة تصنيف وتقييم العيوب البرمجية (Bugs Re-Assessment)

### 1. العيوب البرمجية المؤكدة (Confirmed Bugs)

#### **BUG-CONFIRMED-01: تعارض التحقق من وثائق السجل التجاري (Commercial Registry PDF Blocker)**
- **الخطورة:** **متوسطة إلى عالية (Medium-High)**
- **الموقع:** `ProfileVerificationApplicationService.cs:356-357`
- **المشكلة:** كود الرفع في `UploadDocumentAsync` يسمح برفع السجل التجاري بصيغة PDF (`CommercialRegistryPdf`) ويفحص توقيع الـ PDF الحقيقي. لكن عند استدعاء `SubmitAsync`، تقوم دالة `FindMissingFields` باشتراط وجود الوثيقتين:
  ```csharp
  Require(missing, HasDocument(userId, commercial?.RegistryFrontDocumentId, ProfileDocumentType.CommercialRegistryFront), "Documents.CommercialRegistryFront");
  Require(missing, HasDocument(userId, commercial?.RegistryBackDocumentId, ProfileDocumentType.CommercialRegistryBack), "Documents.CommercialRegistryBack");
  ```
- **الأثر:** أي منشأة ترفع سجلها التجاري كملف PDF موحد لن تتمكن من إرسال طلب التوثيق وسيعيد الخادم `422 ProfileIncomplete`.
- **التوصية:** تعديل الشرط ليقبل: `(Front && Back) || Pdf`.

---

### 2. المشاكل المحتملة (Potential Issues)

#### **ISSUE-01: قيود الـ Rate Limiter خلف البروكسي (Forwarded Headers)**
- **الموقع:** `Program.cs:134-148`
- **التشخيص:** الكود يقرأ `context.Connection.RemoteIpAddress` مباشرة.
- **التقييم:** هذا ليس خطأ في بيئة التطوير المحلية، لكنه **مشكلة نشر مؤكدة (Deployment Issue)** إذا تم وضع التطبيق خلف Cloudflare أو Nginx. يجب إضافة `UseForwardedHeaders` مع حصر الـ `KnownNetworks` لمنع هجمات التزييف (IP Spoofing).

#### **ISSUE-02: غياب تسجيل عمليات أمان الحساب في سجل المشرفين العام**
- **الموقع:** `AccountSecurityService.cs:38, 59`
- **التشخيص:** تعطيل الحساب وإعادة تفعيله لا يرسل إشعاراً لسجل `AdminAuditLog`.
- **التقييم المعماري:** لا يجوز حقن `IAdminAuditService` مباشرة داخل `Identity`. الحل الصحيح هو إطلاق حدث محلي (In-Process Domain Event) أو إنشاء عقد وسيط في `BuildingBlocks`.

---

### 3. القيود المرحلية المعتمدة (Accepted Current-Phase Limitations)

#### **LIMITATION-01: تخزين الوثائق والبيانات في الذاكرة الحية (RAM Storage)**
- **التشخيص:** حفظ مصفوفات البايتات `byte[]` للملفات والبيانات في `ConcurrentDictionary`.
- **التقييم:** قرار معتمد للمرحلة الحالية ولا يعد خطأ برمجياً. تم وضع قيود حجم (10MB للصور و15MB للـ PDF) وفحص التواقيع الثنائية. النقل إلى S3/MinIO وقاعدة بيانات PostgreSQL هو خطوة أساسية قبل النشر.

#### **LIMITATION-02: مزود الـ SMS التجريبي (Mock Delivery)**
- **التشخيص:** `LocalOtpDeliveryProvider` يسجل الكود في الذاكرة.
- **التقييم:** العقد المعماري `IOtpDeliveryProvider` معزول ومجرد بنجاح. لا يتطلب ربط المزود الحقيقي أي تغيير في Business Logic.

#### **LIMITATION-03: مفاتيح التشفير في ملفات الإعدادات التجريبية**
- **التشخيص:** وجود مفاتيح تجريبية في `appsettings.Development.json`.
- **التقييم:** مخصصة لبيئة التطوير المحلي، واستخدام بيئة الإنتاج يفرض حقنها عبر متغيرات البيئة أو Key Vault.

---

### 4. الإنذارات الخاطئة (False Positives)

#### **FALSE-POSITIVE-01: ادعاء عدم تشفير رقم الهاتف (BUG-05 سابقاً)**
- **التشخيص:** التحقق أثبت أن التقنيع (`+967***4567`) هو السلوك المعتمد لواجهات المستخدم، ورقم الهاتف الكامل لا يتم تسريبه لأي مستخدم غير مخول.

---

## 9. تدقيق فرع Codex والأرشيف والـ Stashes

1. **فرع Codex المعتمد:**
   - الفرع: `feature/identity/registration-foundation-codex`
   - الـ Commit: `e392484c0a70584cc3d9cd9bc42734eeb3893c6e` (Initial commit)
   - الفرع مرفوع بالكامل على GitHub ومتزامن مع `origin`.
2. **محتوى الأرشيف المحلي (`archive/codex-worktree-backup/`):**
   - يحتوي على 4 ملفات توثيق ومسودات تصميمية فقط:
     - `CHANGELOG.md` (1,076 بايت)
     - `identity/backend-architecture.md` (8,858 بايت)
     - `identity/development-log.md` (2,260 بايت)
     - `identity/README.md` (9,929 بايت)
   - **لا يحتوي الأرشيف على أي ملفات كود مصدري (C# Source Code).**
3. **مخاطر فقدان البيانات (Data Loss Risk):**
   - **تحذير أمني عالي:** مجلد `archive/` موجود في ملف `.gitignore`، وبالتالي فإن هذه الوثائق الـ 4 **موجودة على القرص المحلي فقط وليست محفوظة على GitHub**. في حال حذف المستودع أو تعطل القرص، ستفقد هذه الوثائق.
   - **الـ Stashes الثلاثة:** مخزنة داخل مجلد `.git/refs/stash` محلياً، ولا ترفع إلى GitHub عبر `git push` تلقائياً.

---

## 10. عوائق التشغيل والإنتاج الحقيقية (Production Blockers)

لكي يصبح موديولا Identity وUserManagement جاهزين للإطلاق الحي في الإنتاج، يجب استيفاء العوائق التالية حصراً:
1. **قاعدة البيانات الدائمة (PostgreSQL Migration):** تحويل مخازن الذاكرة الحالية إلى Entity Framework Core مع جداول ومؤشرات حقيقية.
2. **مخزن الكائنات للمستندات (Object Storage):** ربط S3 أو MinIO لتخزين ملفات الهويات والسجلات وتفادي انهيار ذاكرة التطبيق (OOM).
3. **مزود اتصالات SMS حقيقي:** التعاقد مع بوابة رسائل قصيرة وربطها برمجياً عبر `IOtpDeliveryProvider`.
4. **تأمين ترويسات الوكيل (Forwarded Headers Configuration):** ضبط إعدادات الخادم الوكيل في `Program.cs`.
5. **إصلاح عيب التحقق من وثائق السجل التجاري (BUG-CONFIRMED-01):** السماح بملف الـ PDF كبديل لصور الوجهين.

---

## 11. خارطة الطريق الموصى بها (Recommended Roadmap)

```text
[المرحلة 1: إصلاحات المنطق الداخلي] 
   └── معالجة عيب التحقق من وثائق السجل التجاري (BUG-CONFIRMED-01)
   └── تأمين الوثائق المؤرشفة والـ Stashes برفعها على فرع توثيق احتياطي في GitHub

[المرحلة 2: بناء طبقة البيانات الدائمة (Persistence Layer)]
   └── تصميم نماذج EF Core في PostgreSQL
   └── تطبيق Migrations وبناء الفهارس والقيود
   └── اختبار استرجاع البيانات والـ Retries بعد إعادة التشغيل

[المرحلة 3: خدمات البنية التحتية والاتصال (Infrastructure Services)]
   └── تطبيق تخزين المستندات في MinIO / S3
   └── تطبيق مزود SMS حقيقي (SmsGateway)
   └── ضبط ForwardedHeaders للـ Rate Limiting خلف Reverse Proxy

[المرحلة 4: اختبارات الـ HTTP الحقيقية (Live Pipeline Testing)]
   └── بناء مشروع اختبارات WebApplicationFactory للتحقق من خط الأنابيب الفعلي
```
