# تقرير التحليل المعماري والفني لأثر القرارات المعتمدة: منظومة إدارة المستخدمين والتوثيق (V1)
## Hamoola Platform — Deep Technical & Architectural Impact Analysis: User Management & Verification
**إعداد:** Agent B — أخصائي إدارة المستخدمين والتوثيق (User Management & Verification Specialist)  
**المشروع:** منصة حمولة (`HamoolaProject`)  
**الموديولات المستهدفة:** `Hamoola-Backend/Backend/Modules/UserManagement`، `Hamoola.Identity`، `Hamoola.API`  
**تاريخ التحليل:** 24 نوفمبر 2026  
**المرجع الأساسي المعتمد:** [approved-product-and-system-decisions.md](file:///d:/None/HamoolaProject/docs/architecture/approved-product-and-system-decisions.md)

---

## 1. الملخص التنفيذي ومصفوفة التصنيف الموحدة (Executive Summary & Classification Matrix)

أُجري فحص شامل ودقيق للكود المصدري للموديولات `UserManagement` و `Identity` و `Hamoola.API` ومخطط قاعدة بيانات PostgreSQL 18 واختبارات التكامل والوحدة (158 اختباراً). يهدف التحليل إلى مطابقة القرارات المعتمدة في وثيقة القرارات الموحدة (V1) وتحديد الفجوات والتعارضات والمتطلبات الهندسية الدقيقة اللازمة للتنفيذ.

### جدول تصنيف القرارات المعتمدة (Decisions Status Summary)

| معرف القرار | موضوع القرار | التصنيف الفني (Status) | مستوى الأثر | الملاحظة الجوهرية |
| :--- | :--- | :--- | :--- | :--- |
| **DEC-ACC-01** | أنواع الحسابات المعتمدة في V1 (`Customer`, `Merchant`, `Driver`, `TransportOffice`) | **Partial / Conflicting** | عالي (High) | الكود يعتمد نموذجاً هرمياً (`ServiceRequester` متفرع إلى `IndividualRequester` / `CommercialRequester`) بينما القرار المعتمد وحدها إلى 4 أنواع مسطحة ومباشرة. |
| **DEC-ACC-02** | فرادة رقم الهاتف وقاعدة الحساب الواحد والملف الواحد | **Implemented, Not Verified** | متوسط (Medium) | التحقق البرمجي مطبق في `PostgreSqlIdentityPhoneStore`، لكن ينقصه قيد Unique Index على مستوى جدول قاعدة البيانات `identity."AspNetUsers"."PhoneNumber"`. |
| **DEC-CUST-01** | مسار تسجيل العميل الفرد وتخطي استكمال البيانات | **Implemented & Verified** | منخفض (Low) | الباك إند ينشئ الحساب والملف الشخصي فور اكتمال التسجيل، ولا يفرض مستندات سجل تجاري أو ضريبة؛ التخطي وعرض الشريط يقعان على عاتق الواجهات. |
| **DEC-CUST-02** | صلاحيات العميل الفرد قبل التوثيق vs قبول العرض والضمان | **Missing / Pending Technical Design** | عالي (High) | موديولات `TransportRequests` و `OffersAgreements` ما زالت هياكل فارغة؛ ينقص `UserManagement` عقد تكامل عام (`IUserVerificationQueryService`) لحظر قبول العرض دون توثيق. |
| **DEC-DRV-01** | مسار السائق وتخطي إضافة المركبة وحظر Online | **Partial** | متوسط (Medium) | حظر تقديم التوثيق بدون مركبة مطبق بنجاح؛ ميزة التبديل إلى "Online" غير منجزة بعد وتنتظر بناء موديول الرحلات والأسطول. |
| **DEC-MERCH-01** | البيانات الضريبية للتاجر (اختيارية وشرطية) | **Partial** | منخفض (Low) | الحقول اختيارية حالياً في التوثيق (`Required = false`)، ولكن لا توجد قواعد شرطية بناءً على الشكل القانوني للمنشأة (`LegalForm`). |
| **DEC-OFFICE-01** | بيانات مكتب النقل واستقلالية المالك الحقيقي والترخيص | **Implemented & Verified** | منخفض (Low) | بنية البيانات مطابقة تماماً؛ ترخيص النقل مستقل والسجل التجاري مستقل وهوية المالك مسجلة في `IdentityData`. |
| **DEC-KYC-01** | صلاحيات مراجعة التوثيق (`SuperAdmin` + `VerificationReviewer`) | **Conflicting** | عالي (High) | السياسة `VerificationReviewerPolicy` محصورة برول `VerificationReviewer` فقط؛ مدير النظام الأعلى `SuperAdmin` محجوب حالياً من المراجعة بـ 403 Forbidden بالمخالفة لـ SUP-05. كما لا تسجل القرارات في `administration.audit_logs`. |
| **DEC-KYC-02** | دورة حياة التوثيق وقفل التعديل وحالات الطلب | **Partial / Conflicting** | عالي (High) | حالة `UnderReview` مفقودة. حالة `Rejected` تقفل التعديل كلياً بالمخالفة للقرار. حالة `ClarificationRequested` تفتح تعديل كافة البيانات دون تقييد بالحقول المطلوبة. |
| **DEC-KYC-03** | تعديل البيانات بعد الاعتماد وإدارة النسخ (Versioning) | **Conflicting** | حرج (Critical) | الكود الحالي يطبق المنطق القديم الملغى صراحة بـ **SUP-06**؛ حيث يلغي الاعتماد ويعيد الملف فوراً لمسودة (`DraftedAfterApprovedChange`) ويدمر النسخة المعتمدة بتعديلها مكانياً. |
| **DEC-KYC-04** | إعادة التقديم بعد الرفض والاحتفاظ بالتاريخ | **Conflicting** *(قرار الحسم: `DEC-KYC-REOPEN-01` — 2026-11-26)* | عالي (High) | بعد الرفض كان الملف يُقفل (`VerificationLocked`) في المسار القديم ويُمنع التقديم؛ وحُسم لاحقاً في **`DEC-KYC-REOPEN-01`** إلغاء `/reopen` نهائياً وتوحيد جميع خدمات التوثيق والواجهات لإتاحة التقديم الذاتي (`SubmissionNumber + 1`) وإزالة قفل `Rejected` من `UserProfileApplicationService` ليطابق `ProfileDraftApplicationService`. |
| **DEC-KYC-05** | الفصل التام بين رفض التوثيق وتعطيل الحساب (`IsEnabled`) | **Implemented & Verified** | منخفض (Low) | رفض التوثيق يغير `VerificationStatus` فقط ولا يمس `ApplicationUser.IsEnabled` مطلقاً؛ يستمر المستخدم في تسجيل الدخول. |
| **DEC-DFT-04** | تحويل المسودات إلى طلبات توثيق ومفتاح Idempotency | **Missing / Pending Technical Design** | متوسط (Medium) | لا توجد منظومة مسودات مركزية في الباك إند ولا تخزين مؤقت للمرفقات، و `POST /api/user-management/verifications` لا يدعم `Idempotency-Key`. |

---

## 2. التحليل التفصيلي لكل قرار معتمد (Deep Technical Breakdown)

### 2.1. أنواع الحسابات والفرادة (DEC-ACC-01, DEC-ACC-02)

#### الوضع الحالي في الكود:
- في `Hamoola.UserManagement.Domain.Entities.UserProfile.cs` و `RegistrationProcess.cs`:
  ```csharp
  public enum UserAccountType { ServiceRequester, Driver, TransportOffice }
  public enum RequesterProfileType { IndividualRequester, CommercialRequester }
  public enum UserProfileType { IndividualRequester, CommercialRequester, Driver, TransportOffice }
  ```
- في جدول `user_management.user_profiles`:
  - `account_type` (VARCHAR 50): يُخزن "ServiceRequester", "Driver", "TransportOffice".
  - `requester_profile_type` (VARCHAR 50): يُخزن "IndividualRequester", "CommercialRequester".
  - `profile_type` (VARCHAR 50): يُخزن "IndividualRequester", "CommercialRequester", "Driver", "TransportOffice".
- في واجهة التسجيل `GET /api/user-management/account-types`: تُعرض شجرة هرمية بنوعين فرعيين لـ `ServiceRequester`.
- في هوية المستخدم `identity."AspNetUsers"`: لا يوجد قيد فريد (Unique Constraint) على عمود `PhoneNumber`. الفحص يتم برمجياً فقط في `PostgreSqlIdentityPhoneStore.cs`.

#### المتطلبات الهندسية والتغييرات المطلوبة:
1. **الباك إند (Backend):**
   - تعديل تصنيف الحسابات في `UserAccountType` ليعكس المصطلحات المعتمدة: `Customer`, `Merchant`, `Driver`, `TransportOffice`.
   - تعديل `ProfileTypeResolver.cs` و `RegistrationContracts.cs` لإلغاء الازدواجية بين نوع الحساب ونوع الملف.
   - تحديث واجهة `GET /api/user-management/account-types` لترجع الأنواع الأربعة مباشرة كخيارات متكافئة ومستقلة.
2. **قاعدة البيانات (Database Schema):**
   - إضافة هجرة EF Core في `Hamoola.Identity`:
     ```csharp
     entity.HasIndex(u => u.PhoneNumber)
         .IsUnique()
         .HasFilter("\"PhoneNumber\" IS NOT NULL");
     ```
   - إضافة هجرة بيانات في `Hamoola.UserManagement`:
     تحديث قيم `account_type` القديمة (`ServiceRequester` + `IndividualRequester` -> `Customer`, `ServiceRequester` + `CommercialRequester` -> `Merchant`).
3. **الاختبارات (Tests):**
   - اختبار تكامل لمنع إنشاء حسابين بنفس رقم الهاتف بالتوازي على مستوى قاعدة البيانات (Concurrency / Constraint test).
   - اختبار استدعاء `GET /api/user-management/account-types` والتأكد من خروج 4 أنواع حسابات خارجية فقط.

---

### 2.2. مسارات التسجيل واستكمال البيانات (DEC-CUST-01, DEC-DRV-01, DEC-MERCH-01, DEC-OFFICE-01)

#### الوضع الحالي في الكود:
- **DEC-CUST-01:** مطبق في الباك إند؛ العميل الفرد يكتمل تسجيله فور التحقق من OTP وتعيين كلمة المرور، ويُنشأ له سجل في `user_profiles` و `individual_profiles` ببيانات الاسم فقط. لا يُطلب سجل تجاري. شاشة الاستكمال والتخطي من اختصاص تطبيق الموبايل.
- **DEC-DRV-01:** السائق يستطيع إتمام التسجيل الأولي؛ ولكن في `ProfileVerificationApplicationService.FindMissingFields`، التقديم للتوثيق مشروط بوجود بيانات الرخصة وبيانات المركبة ومستنداتها كاملة (اللوحة، الوجه، الظهر، الجانب). ميزة التبديل إلى "Online" لم تُبرمج بعد لغياب موديول الرحلات.
- **DEC-MERCH-01:** الرقم الضريبي والبطاقة الضريبية معلمان كـ `Required = false` في التوثيق التجاري. غير أنه لا توجد قواعد عمل تربط الإلزام بالشكل القانوني للمنشأة (`LegalForm`).
- **DEC-OFFICE-01:** مطبق بالكامل ومعماريته ممتازة؛ حيث يمتلك `TransportOfficeProfileEntity` حقلي `OfficeName` و `TransportLicenseNumber` ومستند ترخيص النقل مستقلاً تماماً عن السجل التجاري، وهوية المالك الشخصية موثقة في `IdentityData`.

#### المتطلبات الهندسية والتغييرات المطلوبة:
1. **الباك إند (Backend):**
   - إضافة خاصية `IsOnline` / `AvailabilityStatus` في موديول السائقين المستقبلي مع وضع Gate صريح: `CanGoOnline => VerificationStatus == Approved && HasApprovedPrimaryVehicle`.
   - إضافة منطق تحقق شرطي للضرائب في `FindMissingFields`: إذا كان `LegalForm` يتطلب سجلاً ضريبياً إلزامياً (مثل شركة تضامن أو مساهمة)، يُطلب الرقم الضريبي؛ أما المنشآت الفردية غير الخاضعة فتُعفى.
2. **الاختبارات (Tests):**
   - اختبارات وحدة لـ `ProfileVerificationApplicationService` تختبر تقديم السائق بدون مركبة وتتأكد من إرجاع `ProfileIncomplete`.
   - اختبار تقديم التاجر الفردي للتوثيق بدون بطاقة ضريبية والتأكد من قبول الطلب.

---

### 2.3. توقيت توثيق العميل الفرد vs نشر الحمولات وقبول العروض (DEC-CUST-02)

#### الوضع الحالي في الكود:
- موديولا `TransportRequests` و `OffersAgreements` ما زالا مجرد ملفات فارغة (`Class1.cs`).
- موديول `UserManagement` لا يُصدّر أي واجهة برمجية أو عقد عام (Cross-Module Contract) يمكن الموديولات الأخرى من الاستعلام السريع عن حالة توثيق المستخدم وما إذا كان يحق له قبول العرض وسداد الضمان.

#### المتطلبات الهندسية والتغييرات المطلوبة:
1. **الباك إند (Backend):**
   - إنشاء عقد موحد في `Hamoola.BuildingBlocks/Contracts/UserManagement`:
     ```csharp
     namespace Hamoola.BuildingBlocks.Contracts.UserManagement;

     public sealed record UserVerificationSummary(
         Guid UserId,
         Guid ProfileId,
         string AccountType,
         string VerificationStatus,
         bool IsIdentityApproved);

     public interface IUserVerificationQueryService
     {
         Task<UserVerificationSummary?> GetUserVerificationSummaryAsync(Guid userId, CancellationToken ct);
         Task<bool> CanAcceptOfferAndPayEscrowAsync(Guid userId, CancellationToken ct);
     }
     ```
   - تنفيذ العقد داخل `Hamoola.UserManagement.Application`.
   - عند بناء موديول `TransportRequests`: السماح بإنشاء ونشر الطلبات دون التحقق من حالة التوثيق.
   - عند بناء موديول `OffersAgreements`: فرض فحص `CanAcceptOfferAndPayEscrowAsync` كحارس معماري (Precondition Gate) قبل اعتماد قبول أي عرض سعر أو تحويل إلى بوابة الدفع/الضمان المالي.
2. **الاختبارات (Tests):**
   - اختبار تكامل (Integration Test): عميل غير موثق ينشر طلباً -> يستقبل عروضاً -> يحاول قبول عرض -> يتلقى خطأ `403 VerificationRequired` مع رابط الاستكمال.

---

### 2.4. دورة حياة التوثيق وقفل التعديل والمراجعة (DEC-KYC-01, DEC-KYC-02)

#### الوضع الحالي في الكود:
1. **حالات التوثيق (Verification Statuses):**
   - الحالة `UnderReview` غير معرفة في Enum `VerificationStatus`. عند استعراض الطلب من المراجع الإداري، تظل حالته `Submitted`.
2. **قفل التعديل:**
   - الكود الحالي في `UserProfileApplicationService.cs` يقفل التعديل إذا كانت الحالة `Submitted` أو `Rejected`:
     ```csharp
     if (verification?.Status is VerificationStatus.Submitted or VerificationStatus.Rejected)
         return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.VerificationLocked);
     ```
   - هذا **تعارض صارخ** مع DEC-KYC-02 و DEC-KYC-04؛ لأن المستخدم المرفوض يجب أن يتمكن من رؤية أسباب الرفض وتعديل بياناته ونواقصه دون قفل.
3. **طلب الاستيضاح (ClarificationRequested):**
   - عند طلب الاستيضاح، يُفتح التعديل كاملاً للمستخدم دون أي تقييد؛ لا توجد آلية تحصر التعديل بالحقول أو المستندات المحددة من المراجع.
4. **صلاحيات المراجعة (DEC-KYC-01 & SUP-05):**
   - السياسة في `IdentityModuleExtensions.cs` معرفة هكذا:
     ```csharp
     options.AddPolicy(IdentityRoleNames.VerificationReviewerPolicy,
         policy => policy.RequireRole(IdentityRoleNames.VerificationReviewer));
     ```
   - هذا يمنع حساب `SuperAdmin` من مراجعة الحالات أو دخول الـ Queue إلا إذا أُعطي دور `VerificationReviewer` يدوياً، وهو ما يخالف نص القرار الصريح SUP-05 الذي يقضي بمنح `SuperAdmin` الصلاحية العليا تلقائياً.
5. **سجل التدقيق الإداري:**
   - عمليات المراجعة (Approve, Reject, Clarification, Reopen) تسجل أحداثاً محلية في `user_management.verification_events` فقط، ولا تستدعي `IAdminAuditSink` أو تسجل في `administration.audit_logs`.

#### المتطلبات الهندسية والتغييرات المطلوبة:
1. **الباك إند (Backend):**
   - تحديث Enum `VerificationStatus` بإضافة `UnderReview`.
   - تعديل سياسة الصلاحيات في `IdentityModuleExtensions.cs`:
     ```csharp
     options.AddPolicy(IdentityRoleNames.VerificationReviewerPolicy,
         policy => policy.RequireRole(IdentityRoleNames.VerificationReviewer, IdentityRoleNames.SuperAdmin));
     ```
   - تصحيح حارس القفل في `UserProfileApplicationService.cs` و `UploadDocumentAsync`:
     القفل ينطبق فقط على: `VerificationStatus.Submitted` و `VerificationStatus.UnderReview`.
     أما `Draft` و `ClarificationRequested` و `Rejected` فتكون قابلة للتعديل.
   - تطوير هيكل الاستيضاح: إضافة `IReadOnlyList<string> TargetedFields` و `IReadOnlyList<ProfileDocumentType> TargetedDocuments` إلى كائن `RequestClarificationRequest` وتخزينها في القضية.
   - حقن خدمة سجل التدقيق (`IAdminAuditStore` أو `IAdminAuditSink`) في `ProfileVerificationApplicationService` لتسجيل كافة قرارات المراجعة في `administration.audit_logs`.
2. **قاعدة البيانات (Database Schema):**
   - إضافة عمود `targeted_clarifications` (JSONB) لجدول `user_management.verification_cases`.
3. **الاختبارات (Tests):**
   - اختبار محاولة التعديل أثناء `Submitted` -> إرجاع `409 Conflict`.
   - اختبار التعديل أثناء `Rejected` -> السماح بالتعديل بنجاح.
   - اختبار تسجيل دخول `SuperAdmin` واستدعاء `GET /api/user-management/verifications/review-queue` واعتماد طلب دون الحاجة لدور إضافي.

---

### 2.5. تعديل البيانات بعد الاعتماد وإدارة النسخ (DEC-KYC-03 - Versioning)

#### الوضع الحالي في الكود (Conflicting):
في `UserProfileApplicationService.cs` (السطور 146-158):
```csharp
if (verification?.Status == VerificationStatus.Approved)
{
    verification.Status = VerificationStatus.Draft;
    verification.UpdatedAtUtc = profile.UpdatedAtUtc;
    verification.Events.Add(new ProfileVerificationEvent(
        VerificationEventType.DraftedAfterApprovedChange,
        verification.SubmissionNumber,
        userId,
        profile.UpdatedAtUtc,
        null,
        null));
    verificationStore.TryUpdate(verification);
}
```
وفي السطور (109-144) يتم تعديل الاسم وبيانات السجل التجاري ورخصة القيادة في الجداول الحية `user_profiles`, `commercial_profiles`, `driver_profiles` مباشرة!  
**هذا المنطق ملغى تماماً بالقرار المعتمد SUP-06 و DEC-KYC-03.**  
القرار المعتمد يفرض بقاء البيانات المعتمدة السابقة فعالة وقابلة للتشغيل الميداني، وحفظ التعديلات الجديدة في طبقة مستقلة (`PendingReview`) لحين البت فيها من الإدارة.

#### المتطلبات الهندسية والتغييرات المطلوبة:
1. **النموذج المعماري لإدارة النسخ (Profile Versioning Architecture):**
   - إنشاء كيان جديد `PendingProfileChange`:
     - `Id` (Guid)
     - `UserProfileId` (Guid)
     - `VersionNumber` (int)
     - `ProposedFullName` (string?)
     - `ProposedIdentityData` (JSONB)
     - `ProposedSpecializedData` (JSONB - Registry / Driver / Office)
     - `ProposedDocumentIds` (List<Guid>)
     - `Status` (PendingReview, Approved, Rejected)
     - `SubmittedAtUtc` (DateTimeOffset)
     - `ReviewedAtUtc` (DateTimeOffset?)
     - `ReviewerNotes` (string?)
2. **سير العمل البرمجي (Workflow):**
   - عند استدعاء `UpdateMyProfileAsync` لمستخدم بحالة `Approved`:
     1. لا يتم تعديل سجلات `user_profiles` أو الجداول التخصصية الحالية.
     2. تُحفظ البيانات الجديدة كـ `PendingProfileChange`.
     3. تظل حالة القضية الأصلية `Approved` (مع وجود مؤشر `HasPendingReview = true`).
     4. تُنشأ قضية مراجعة تحديث في لوحة الإدارة (`ProfileUpdateReviewCase`).
     5. إذا اعتمد المراجع التعديل: تُنسخ البيانات الجديدة للجدول الحي وتُحدث النسخة وتصبح هي الفعالة.
     6. إذا رفض المراجع التعديل: تُلغى المسودة المعلقة ويبقى الملف الحي المعتمد كما هو دون أي تأثير على نشاط المستخدم الميداني.
3. **قاعدة البيانات (Database Schema):**
   - إنشاء جدول جديد `user_management.pending_profile_changes`.
   - إضافة عمود `current_version (int)` وعمود `has_pending_update (boolean)` لجدول `user_management.user_profiles`.
4. **الاختبارات (Tests):**
   - اختبار وحدة وتكامل: مستخدم `Approved` يعدل اسمه وسجله التجاري -> الملف الحي يظل بالبيانات القديمة وتظل حالته `Approved`، وتُنشأ مسودة معلقة.
   - اختبار اعتماد المراجع للتعديل المعلق -> تحديث الملف الحي فوراً.
   - اختبار رفض المراجع للتعديل المعلق -> استمرار الملف الحي بالبيانات القديمة دون تغيير حالته.

---

### 2.6. إعادة التقديم بعد الرفض والاحتفاظ بالتاريخ (DEC-KYC-04)

#### الوضع الحالي في الكود (Conflicting):
- السطر 55 في `UserProfileApplicationService.cs`: يقفل التعديل إذا كانت الحالة `Rejected`.
- السطر 46 في `ProfileVerificationApplicationService.cs`: يمنع إعادة التقديم:
  ```csharp
  if (verification?.Status is VerificationStatus.Submitted or VerificationStatus.Rejected or VerificationStatus.Approved)
      return ProfileOperationResult<SubmitVerificationResponse>.Failed(ProfileOperationFailure.VerificationAlreadyClosed);
  ```
- الطريقة الوحيدة لإعادة فتح الملف هي قيام موظف الدعم باستدعاء endpoint خاص: `POST /verifications/{id}/reopen`!
- هذا يحرم المستخدم من حقه المعتمد في تصحيح النواقص وإعادة التقديم ذاتياً.

#### المتطلبات الهندسية والتغييرات المطلوبة:
1. **الباك إند (Backend):**
   - إزالة `VerificationStatus.Rejected` من قيود القفل في `UserProfileApplicationService`.
   - تعديل دالة `SubmitAsync`:
     إذا كانت الحالة `Rejected`، يُسمح بالتقديم؛ يتم زيادة رقم المحاولة `SubmissionNumber++`، وتوليد لقطة جديدة `ProfileVerificationSnapshot`، ونقل الحالة إلى `Submitted`، مع إضافة حدث `Submitted` إلى قائمة الأحداث التاريخية للطلب.
2. **قاعدة البيانات (Database Schema):**
   - الجدول الحالي `user_management.verification_events` مصمم أصلاً كجدول تاريخي 1:N ويرتبط برقم المحاولة `submission_number` واللقطة `snapshot_json`؛ لذلك لا يتطلب تغييرات هيكلية جذرية سوى ضمان عدم حذف أي سجل سابق عند إنشاء اللقطة الجديدة.
   - *(تحديث معتمد بتاريخ 26 نوفمبر 2026 — **`DEC-KYC-REOPEN-01`**):* تقرر رسمياً **إلغاء مسار `/reopen` نهائياً** وعدم إعادة الطلب المرفوض نفسه إلى حالة `Draft` إدارياً، والاكتفاء بالتقديم الذاتي للمستخدم (`SubmissionNumber + 1`) مع حفظ الطلب المرفوض السابق وسجله، وتوحيد جميع خدمات التوثيق والواجهات بإزالة قفل `Rejected` في `UserProfileApplicationService` ليتطابق مع `ProfileDraftApplicationService`.
3. **الاختبارات (Tests):**
   - اختبار متكامل (End-to-End API Integration Test):
     مستخدم يقدم طلب توثيق (Submission 1) -> المراجع يرفض مع كتابة أسباب الرفض -> المستخدم يرى سبب الرفض في `GET /api/me` -> المستخدم يعدل المستند الناقص -> المستخدم يعيد التقديم ذاتياً عبر `POST /verifications` -> الطلب يُقبل بحالة `Submitted` و `SubmissionNumber = 2` -> الإدارة تستعرض التاريخ وتجد المحاولة 1 المرفوضة والمحاولة 2 الجديدة بكامل تفاصيلهما.

---

### 2.7. تحويل المسودات والمزامنة و Idempotency (DEC-DFT-04)

#### الوضع الحالي في الكود (Missing):
- لا يوجد نموذج للمسودات في الباك إند؛ التعديلات الحالية تذهب مباشرة للجداول الحية `user_profiles` والمستندات تُخزن مباشرة في `profile_documents`.
- الـ Endpoint الخاص بالتقديم `POST /api/user-management/verifications`:
  - لا يستقبل أي جسم طلب (Request Body) أو مفتاح تكرار `Idempotency-Key` في الترويسات.
  - إذا انقطع الاتصال أثناء الإرسال وأعاد التطبيق إرسال الطلب، يفشل الطلب في المرة الثانية بـ `409 VerificationAlreadyClosed` بدلاً من إرجاع نتيجة مقبولة لنفس العملية.

#### المتطلبات الهندسية والتغييرات المطلوبة:
1. **الباك إند (Backend):**
   - دعم الترويسة `Idempotency-Key: <guid>` في `ProfileApiEndpoints.MapPost("/verifications")`.
   - حفظ المفتاح في سجل الطلب أو في مخزن الـ Idempotency. إذا وصل طلب بنفس المفتاح خلال 24 ساعة، يتم إرجاع نفس الاستجابة الناجحة السابقة دون إلقاء خطأ تعارض.
   - بناء خدمة مزامنة مسودات الملفات الشخصية المركزية (DEC-DFT-03) لدعم استكمال النماذج بين الموبايل والويب PWA:
     - `GET /api/user-management/profiles/me/draft`
     - `PUT /api/user-management/profiles/me/draft`
   - رفع المستندات المؤقتة في مسار مؤقت (`storage/temp/{userId}/...`) ولا تُحول لمستندات توثيق نهائية إلا عند نجاح تحويل المسودة لطلب توثيق رسمي.
2. **قاعدة البيانات (Database Schema):**
   - إضافة جدول `user_management.profile_drafts`:
     `user_id (UUID PK)`, `draft_type (VARCHAR)`, `payload (JSONB)`, `updated_at_utc (TIMESTAMPTZ)`.
   - إضافة عمود `submission_idempotency_key (UUID)` مفهرس لجدول `user_management.verification_cases`.
3. **الاختبارات (Tests):**
   - اختبار إرسال طلب التوثيق مرتين بنفس الـ `Idempotency-Key` والتأكد من إرجاع نفس النتيجة (HTTP 202 Accepted) دون تكرار إنشاء الأحداث أو إلقاء خطأ تعارض.

---

## 3. خطة ومصفوفة الاختبارات المطلوبة (Required Automated Testing Matrix)

للوصول إلى نسبة نجاح 100% ومطابقة معايير اكتمال الحل (Definition of Done)، يجب إضافة وتعديل الاختبارات وفق الجدول التالي:

| نوع الاختبار | مسار ملف الاختبار المستهدف | نطاق وسيناريو الاختبار المطلوب |
| :--- | :--- | :--- |
| **Database Concurrency Test** | `Hamoola.Identity.Tests/Persistence` | التحقق من رمي قاعدة بيانات PostgreSQL لخطأ `UniqueConstraintViolation` عند محاولة إدخال رقم هاتف مكرر في `AspNetUsers`. |
| **Domain Unit Test** | `Hamoola.UserManagement.Tests/Unit/Profiles` | التحقق من أن تعديل بيانات مستخدم بحالة `Approved` ينتج عنه `PendingProfileChange` ولا يغير بيانات الملف المعتمد الحي (DEC-KYC-03). |
| **Domain Unit Test** | `Hamoola.UserManagement.Tests/Unit/Verification` | التحقق من أن حالة `Rejected` تتيح للمستخدم تعديل حقول الملف ورفع مستندات بديلة دون قفل (DEC-KYC-04). |
| **Domain Unit Test** | `Hamoola.UserManagement.Tests/Unit/Verification` | التحقق من أن تقديم السائق للتوثيق بدون مركبة مسجلة يرجع `ProfileIncomplete` (DEC-DRV-01). |
| **API Integration Test** | `Hamoola.Api.IntegrationTests/UserManagement` | سيناريو كامل لدورة إعادة التقديم بعد الرفض: تسجيل -> تقديم -> رفض المراجع -> استعراض أسباب الرفض -> تعديل البيانات -> إعادة التقديم بنجاح برقم محاولة 2 (DEC-KYC-04). |
| **API Integration Test** | `Hamoola.Api.IntegrationTests/UserManagement` | سيناريو إدارة النسخ: اعتماد التوثيق -> تعديل الاسم والسجل التجاري -> فحص `GET /me` (الحالة تظل `Approved`) -> مراجعة الإدارة واعتماد النسخة المعلقة -> تحديث النسخة الحية (DEC-KYC-03). |
| **Security & Auth Policy Test**| `Hamoola.Api.IntegrationTests/Identity` | التحقق من أن حساب `SuperAdmin` يمتلك الصلاحية التلقائية للدخول لقائمة المراجعة واعتماد أو رفض التوثيق دون اشتراط دور إضافي (DEC-KYC-01). |
| **Idempotency Integration Test**| `Hamoola.Api.IntegrationTests/UserManagement` | التحقق من إرسال `POST /api/user-management/verifications` مرتين متتاليتين بنفس `Idempotency-Key` وإرجاع نفس كود النجاح دون حدوث تعارض (DEC-DFT-04). |

---

## 4. المخاطر التقنية والتبعيات والتوصيات المعمارية (Risks & Recommendations)

### المخاطر التقنية (Technical Risks):
1. **تزامن تعديل البيانات المعتمدة والتشغيل الميداني:**  
   الخطر: في حال تم تعديل بيانات منشأة معتمدة أثناء وجود رحلات نشطة لها، فإن تعديل السجل المباشر قد يؤدي إلى ارتباك في فواتير الرحلات الحالية أو المسؤولية القانونية للسائق.  
   *الحل المعماري:* تطبيق نموذج الـ Versioning (DEC-KYC-03) بشكل صارم؛ بحيث ترتبط الرحلات والاتفاقيات برقم نسخة الملف المعتمد في وقت التعاقد (`ApprovedProfileVersion`).
2. **تراجع التوافق مع تطبيقات الموبايل الحالية:**  
   الخطر: تغيير أسماء حسابات التسجيل من `ServiceRequester` إلى `Customer` / `Merchant` قد يؤثر على النماذج المشتركة أو تطبيقات الويب والموبايل إذا لم تكن متوافقة.  
   *الحل المعماري:* دعم الـ Mapping المزدوج مؤقتاً في طبقة الـ API Serialization مع اعتماد الأسماء الرسمية في وثائق Swagger.
3. **تراكم الملفات والمستندات المرفوضة في التخزين:**  
   الخطر: إعادة التقديم المتكررة بعد الرفض تؤدي إلى رفع مستندات وصور متعددة قد تستهلك مساحات التخزين.  
   *الحل المعماري:* ربط المستندات برقم المحاولة، وتطبيق سياسة تنظيف دورية (PEND-03) للأرشيفات غير المعتمدة بعد مضي فترة التقادم النظامية.

### التوصيات المعمارية ذات الأولوية للتنفيذ:
1. **الأولوية القصوى (P0):** إصلاح تعارض تعديل ما بعد الاعتماد (DEC-KYC-03) بحذف منطق `DraftedAfterApprovedChange` وبناء نموذج النسخ `PendingProfileChanges`.
2. **الأولوية القصوى (P0):** فك قفل التعديل عن الحالات المرفوضة (DEC-KYC-04) وتمكين التقديم الذاتي المتكرر وحفظ السجل التاريخي.
3. **الأولوية العالية (P1):** تصحيح سياسة التفويض `VerificationReviewerPolicy` لإدراج `SuperAdmin` تلقائياً وربط قرارات المراجعة بـ `administration.audit_logs`.
4. **الأولوية العالية (P1):** إضافة القيد الفريد لرقم الهاتف في قاعدة بيانات `Identity` (DEC-ACC-02).
5. **الأولوية المتوسطة (P2):** إضافة دعم `Idempotency-Key` ومزامنة مسودات الاستكمال المركزية (DEC-DFT-03, DEC-DFT-04).
6. **الأولوية لربط الموديولات (P2):** إنشاء عقد الاستعلام عن توثيق العميل `IUserVerificationQueryService` في `BuildingBlocks` تمهيداً لبناء موديول العروض والطلبات (DEC-CUST-02).

---
**نهاية التقرير الفني والمعماري.**  
*تم الإعداد والتدقيق بواسطة: Agent B (أخصائي إدارة المستخدمين والتوثيق لمنصة حمولة).*
