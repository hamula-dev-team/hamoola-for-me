# Audit: Driver Profile Completion & Verification — Current Code Implementation

**تاريخ التدقيق:** 2026-11-25  
**نطاق التدقيق:** قراءة وتحليل الكود الفعلي الحالي في `Hamoola-Backend` فقط (تدقيق استكشافي بدون أي تعديل على الكود أو قاعدة البيانات).

---

## 1. ملخص رحلة السائق كاملة (End-to-End Flow in Current Code)

1. **بدء التسجيل وإرسال OTP:**  
   يستدعي العميل `POST /api/user-management/registrations` ([RegistrationApiEndpoints.cs:70-85](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/RegistrationApiEndpoints.cs#L70-L85)) -> `StartRegistrationService.StartRegistrationAsync` ([StartRegistrationService.cs:28-100](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/StartRegistrationService.cs#L28-L100)). يتحقق `RegistrationEligibilityService.Validate` ([RegistrationEligibilityService.cs:7-39](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/RegistrationEligibilityService.cs#L7-L39)) من صحة البيانات، ثم يرسل رمز OTP عبر `IIdentityRegistrationOtp` ويحفظ عملية التسجيل بحالة `PendingVerification`.
2. **التحقق من OTP:**  
   يستدعي العميل `POST /api/user-management/registrations/{registrationBindingId}/otp/verify` مع ترويسة `X-Registration-Access-Token` ([RegistrationApiEndpoints.cs:151-170](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/RegistrationApiEndpoints.cs#L151-L170))، فتتحول حالة التسجيل إلى `Verified` مع إصدار إثبات التحقق المشفر.
3. **إكمال التسجيل وإنشاء حساب Identity وملف السائق:**  
   يستدعي العميل `POST /api/user-management/registrations/{registrationBindingId}/complete` ([RegistrationApiEndpoints.cs:121-150](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/RegistrationApiEndpoints.cs#L121-L150)) -> `CompleteRegistrationService.CompleteAsync` ([CompleteRegistrationService.cs:23-120](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/CompleteRegistrationService.cs#L23-L120)):
   - ينشئ مستخدم `Identity` عبر `IIdentityAccountProvisioning.ProvisionAsync`.
   - ينشئ `UserProfile` (`VerificationStatus = "Unverified"`, `VerifiedVersion = 0`) و`DriverProfile` فارغاً (`UserProfileId` فقط) في معاملة PostgreSQL ذرية واحدة داخل `PostgreSqlUserProfileCreationService.CreateUserProfileAsync` ([PostgreSqlUserProfileCreationService.cs:78-133](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/PostgreSqlUserProfileCreationService.cs#L78-L133)).
4. **تسجيل الدخول وإنشاء/جلب المسودة:**  
   يسجل السائق الدخول عبر `POST /api/identity/auth/login` للحصول على JWT Bearer Token. عند أول استدعاء لـ `GET /api/user-management/profiles/me/draft` ([DraftApiEndpoints.cs:23-33](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/DraftApiEndpoints.cs#L23-L33))، ينشئ `UserProfileDraftService.EnsureDraftExistsAsync` صفاً واحداً في `user_profile_drafts` بحالة `"Draft"` و`EditVersion = 1` ([UserProfileDraftService.cs:67](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L67)).
5. **استكمال البيانات وحفظها:**  
   - بيانات الهوية المشتركة: `PUT /api/user-management/profiles/me/draft/identity` ([DraftApiEndpoints.cs:36-48](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/DraftApiEndpoints.cs#L36-L48)) -> `UpdateCommonIdentityAsync` ([UserProfileDraftService.cs:72-157](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L72-L157)).
   - البيانات التخصصية للسائق: `PUT /api/user-management/profiles/me/draft/specialized` ([DraftApiEndpoints.cs:50-61](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/DraftApiEndpoints.cs#L50-L61)) -> `UpdateSpecializedDataAsync` ([UserProfileDraftService.cs:159-230](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L159-L230)).
6. **رفع المستندات:**  
   عبر `POST /api/user-management/profiles/me/draft/documents` ([DraftApiEndpoints.cs:105-130](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/DraftApiEndpoints.cs#L105-L130)) -> `UploadDraftDocumentAsync` -> `DocumentUploadCoordinator.ExecuteUploadAsync` (حفظ مؤقت `temp/` + فحص Magic Bytes + حفظ في `profile_documents` بحالة `PendingPromotion` ثم ترقية إلى `Uploaded` في `{accountType}/yyyy/MM/`).
7. **تقديم الملف للمراجعة ووصوله إلى `Administration`:**  
   عبر `POST /api/user-management/profiles/me/draft/submit` ([DraftApiEndpoints.cs:91-102](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/DraftApiEndpoints.cs#L91-L102)) -> `SubmitDraftAsync` ([UserProfileDraftService.cs:432-630](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L432-L630)) يلتقط `VerificationSnapshot` + `VerificationSnapshotDocument` وينشئ `VerificationRequest` ويحوّل المسودة إلى `"Submitted"`، ثم يستدعي `IVerificationCaseIngestionService.IngestCaseAsync` لإنشاء `VerificationCase` في `Administration` (مع آلية إعادة المحاولة `VerificationCaseIngestionRetryWorker` وفق `AD-030`).
8. **المراجعة والقرار والترقية إلى `Verified`:**  
   المسؤول يحجز القضية (`POST /api/administration/verification-cases/{id}/claim`) ثم يصدر قراراً:
   - **الموافقة (`ApproveCaseAsync`):** [VerificationDecisionService.cs:31-148](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationDecisionService.cs#L31-L148) -> ينسّق عبر `IVerificationPromotionCoordinator.PromoteVerifiedProfileAsync` ([VerificationPromotionCoordinator.cs:22-140](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/VerificationPromotionCoordinator.cs#L22-L140)) لترقية `UserProfile.VerificationStatus = "Verified"` و`VerifiedVersion++` و`DraftStatus = "Approved"` و`RequestStatus = "Approved"`.
   - **الرفض (`RejectCaseAsync`):** [VerificationDecisionService.cs:150-255](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationDecisionService.cs#L150-L255) -> ينسّق عبر `IDraftActionRequiredCoordinator.ReopenDraftForActionRequiredAsync` لإعادة المسودة إلى `"ActionRequired"` وتعليم الوثائق المستهدفة `"Rejected"`.

---

## 2. جدول جميع البيانات المطلوبة من السائق (حسب التنفيذ الفعلي)

| اسم الحقل في الكود | الاسم المفهوم للمستخدم | نوع البيانات | إلزامي أم اختياري | قواعد التحقق الفعلية | متى يُطلب؟ | أين يُحفظ؟ (Entity والجدول) | هل يظهر في Snapshot؟ |
|---|---|---|---|---|---|---|---|
| `idempotencyKey` | مفتاح منع التكرار للطلب | `Guid` | **إلزامي** | `IdempotencyKey != Guid.Empty` ([RegistrationEligibilityService.cs:9](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/RegistrationEligibilityService.cs#L9)) | التسجيل | `RegistrationOperation` (`registration_operations`) | لا |
| `accountType` | نوع الحساب | `string` (`UserAccountType`) | **إلزامي** | يجب أن يطابق `"Driver"` (Case-sensitive `ignoreCase: false`) ([RegistrationEligibilityService.cs:14](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/RegistrationEligibilityService.cs#L14)) | التسجيل | `UserProfile.AccountType` (`user_profiles.account_type`) | نعم (`accountType`) |
| `fullName` | الاسم الكامل | `string` | **إلزامي** | في التسجيل: غير فارغ بعد `Trim()` ([RegistrationEligibilityService.cs:20](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/RegistrationEligibilityService.cs#L20)). في المسودة: غير فارغ في `CommonIdentityPayload` عند `ValidateReadinessAsync` ([UserProfileDraftService.cs:348](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L348)) | التسجيل + استكمال المسودة | `UserProfile.FullName` (`user_profiles`) + `UserProfileDraft.FullName` و`CommonIdentityPayload` (`user_profile_drafts`) | نعم (`fullName` + `commonIdentity.fullName`) |
| `phoneNumber` | رقم الهاتف | `string` | **إلزامي** | يمر عبر `IIdentityRegistrationOtp.ValidatePhoneNumberAsync` (صيغة E.164 وتوافر الرقم) | التسجيل | `AspNetUsers.PhoneNumber` (Identity) + `RegistrationProcess.PhoneNumberE164` (`registration_processes`) | لا (يُرسل إلى `VerificationCase.PhoneNumber` في Administration) |
| `termsAccepted` | الموافقة على الشروط | `bool` | **إلزامي** | يجب أن يكون `true` ([RegistrationEligibilityService.cs:26](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/RegistrationEligibilityService.cs#L26)) | التسجيل | `RegistrationProcess.TermsAccepted` (`registration_processes`) | لا |
| `termsVersion` | رقم نسخة الشروط | `string` | **إلزامي** | يجب أن يطابق `RegistrationOptions.ApprovedTermsVersions` ([RegistrationEligibilityService.cs:31-36](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/RegistrationEligibilityService.cs#L31-L36)) | التسجيل | `RegistrationProcess.TermsVersion` (`registration_processes`) | لا |
| `otp` | رمز التحقق | `string` | **إلزامي** | يطابق تحدي OTP النشط غير المنتهي داخل `Identity` | تأكيد الهاتف | `OtpChallenge` (Identity) | لا |
| `password` | كلمة المرور | `string` | **إلزامي** | غير فارغ ([CompleteRegistrationService.cs:60](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/CompleteRegistrationService.cs#L60)) + سياسة كلمات مرور `ASP.NET Identity` | إكمال التسجيل | `AspNetUsers.PasswordHash` (Identity) | لا |
| `nationalId` | رقم الهوية الوطنية | `string?` | **إلزامي للتقديم** | يُفحص فقط أنه غير فارغ (`!string.IsNullOrWhiteSpace`) في `ValidateReadinessAsync` ([UserProfileDraftService.cs:350](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L350)) — لا يوجد Regex أو طول محدد | استكمال المسودة | `UserProfileDraft.CommonIdentityPayload` (`user_profile_drafts`) | نعم (`commonIdentity.nationalId`) |
| `dateOfBirth` | تاريخ الميلاد | `DateOnly?` | **إلزامي للتقديم** | يُفحص فقط أنه غير فارغ في `ValidateReadinessAsync` ([UserProfileDraftService.cs:352](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L352)) — لا يوجد تحقق من السن القانوني | استكمال المسودة | `UserProfileDraft.CommonIdentityPayload` (`user_profile_drafts`) | نعم (`commonIdentity.dateOfBirth`) |
| `email` | البريد الإلكتروني | `string?` | اختياري | يتم `Trim()` فقط في `UpdateCommonIdentityAsync` ([UserProfileDraftService.cs:120](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L120)) — لا يُفحص في `ValidateReadinessAsync` | استكمال المسودة | `UserProfileDraft.CommonIdentityPayload` (`user_profile_drafts`) | نعم (`commonIdentity.email`) |
| `additionalFields` | حقول إضافية مرنة | `Dictionary<string, object?>?` | اختياري | لا يوجد تحقق | استكمال المسودة | `UserProfileDraft.CommonIdentityPayload` (`user_profile_drafts`) | نعم (`commonIdentity`) |
| `specializedData` | البيانات المهنية للسائق (JSON حر) | `Dictionary<string, object?>` | **إلزامي وجود JSON غير فارغ** | يشترط `ValidateReadinessAsync` ([UserProfileDraftService.cs:364-367](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L364-L367)) ألا يكون `SpecializedPayload` فارغاً؛ ويمنع `UpdateSpecializedDataAsync` ([UserProfileDraftService.cs:213-223](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L213-L223)) مفاتيح المركبات (`vehicles`, `vehiclePlateNumber`, `fleetId`). **لا يوجد فحص لأي مفتاح محدد مثل `licenseNumber` أو `licenseExpiry`!** | استكمال المسودة | `UserProfileDraft.SpecializedPayload` (`user_profile_drafts`). *(ملاحظة: لا يُنسخ إلى `driver_profiles` عند الاعتماد — انظر القسم 9)* | نعم (`specializedData`) |
| `expectedEditVersion` | رقم نسخة المسودة للتزامن | `int` | **إلزامي في كل تعديل/رفع/تقديم** | يجب أن يساوي `draft.EditVersion` وإلا يعيد `409 CONCURRENCY_CONFLICT` | استكمال/رفع/تقديم | `UserProfileDraft.EditVersion` (`user_profile_drafts`) | لا |

---

## 3. جدول المستندات المطلوبة والمسموحة للسائق

حسب `UserProfileDraftService.GetRequiredDocumentTypes` ([UserProfileDraftService.cs:1185-1196](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L1185-L1196)):

| اسم المستند في الكود | الغرض منه | إلزامي أم اختياري | الصيغ المسموحة الفعلية | الحد الأقصى للحجم | التحقق من الصلاحية / تاريخ الانتهاء |
|---|---|---|---|---|---|
| `IdentityFront` | صورة الوجه الأمامي للهوية | **إلزامي** | `.jpg`, `.jpeg`, `.png`, `.pdf` (فحص Magic Bytes في `FileIntegrityValidator`) | `15 MiB` (`15,728,640` bytes) | **غير موجود** (`ExpiryDate` غير مستخدم في `DraftDocumentUploadFormRequest`) |
| `DriverLicenseFront` | صورة الوجه الأمامي لرخصة القيادة | **إلزامي** | `.jpg`, `.jpeg`, `.png`, `.pdf` (فحص Magic Bytes) | `15 MiB` | **غير موجود** |
| `PersonalPhoto` | الصورة الشخصية للسائق | **إلزامي** | `.jpg`, `.jpeg`, `.png`, `.pdf` (فحص Magic Bytes) | `15 MiB` | **غير موجود** |
| بقية قيم `ProfileDocumentType` مثل `IdentityBack`, `IdentitySelfie`, `DriverLicenseBack`, `VehicleFront`... إلخ ([ProfileVerification.cs:9-26](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/ProfileVerification.cs#L9-L26)) | مستندات إضافية معرفّة في `Enum` | **غير مطلوبة للتقديم** *(ولكن `UploadDraftDocumentAsync` لا يمنع رفعها إذا أُرسلت كـ `documentType`)* | `.jpg`, `.jpeg`, `.png`, `.pdf` | `15 MiB` | **غير موجود** |

- **مصدر الصيغ والحجم:** `PhysicalStorageOptions` ([PhysicalStorageOptions.cs:9-11](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Storage/PhysicalStorageOptions.cs#L9-L11)) و`FileIntegrityValidator.Validate` ([FileIntegrityValidator.cs:19-120](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Storage/FileIntegrityValidator.cs#L19-L120)). *(ملاحظة: ملخص OpenAPI في `ProfileApiEndpoints.cs:108` يذكر 10 MiB للصور، لكن الكود الفعلي في `DraftApiEndpoints` و`PhysicalStorageOptions` يطبق `15 MiB` لجميع الملفات، وتخضع المسودة أيضاً لفحص أن اسم نوع المستند لا يتجاوز 50 حرفاً في `ProfileDocumentConfiguration.cs:22`).*
- **ماذا يحدث عند الرفض؟** يقوم `DraftActionRequiredCoordinator.ReopenDraftForActionRequiredAsync` ([DraftActionRequiredCoordinator.cs:108-147](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/DraftActionRequiredCoordinator.cs#L108-L147)) بتحديث `DocumentStatus = "Rejected"` وتعبئة `RejectionReason` للمستند المستهدف فقط، وفتح المسودة كـ `ActionRequired`.
- **كيف يتم استبداله؟ وما حالة القديم والجديد؟** عبر `PUT /api/user-management/profiles/me/draft/documents/{documentId}` ([DraftApiEndpoints.cs:133-159](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/DraftApiEndpoints.cs#L133-L159)) -> `DocumentUploadCoordinator.CommitDatabaseMetadataAsync` ([DocumentUploadCoordinator.cs:180-201](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Storage/DocumentUploadCoordinator.cs#L180-L201)):
  - المستند القديم يتحول إلى `DocumentStatus = "Superseded"` مع **الاحتفاظ** بـ `RejectionReason` وملفه الفيزيائي ومرجعه في أي `VerificationSnapshot` سابقة.
  - المستند الجديد يُنشأ بسجل `ProfileDocument` جديد (`Id` جديد، مسار جديد، `Sha256Hash` جديد) بحالة `PendingPromotion` ثم `Uploaded` بعد نجاح الترقية الفيزيائية.

---

## 4. شروط السماح بتقديم الملف (`SubmitDraftAsync`)

بفحص `UserProfileDraftService.SubmitDraftAsync` ([UserProfileDraftService.cs:432-605](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L432-L605)) و`ValidateReadinessAsync` ([UserProfileDraftService.cs:310-430](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L310-L430)):

1. **الحالات التي تمنع التقديم:**
   - المسودة مجمدة (`DraftStatus == "Frozen"`) -> `409 DRAFT_FROZEN`.
   - المسودة مقدمة بالفعل أو قيد المراجعة (`DraftStatus is "Submitted" or "UnderReview"`) -> `409 ALREADY_SUBMITTED`.
   - تعارض التزامن (`draft.EditVersion != request.ExpectedEditVersion`) -> `409 CONCURRENCY_CONFLICT`.
   - وجود طلب تحقق نشط (`RequestStatus` ضمن `Pending`, `Submitted`, `UnderReview`) -> `409 ACTIVE_REQUEST_EXISTS`.
   - وجود أي مستند نشط بحالة `Rejected` لم يُستبدل -> `409 REJECTED_DOCUMENTS_NOT_REPLACED` (تم تفعيله وحراسته في Phase 8.1).
   - وجود مستند بحالة `PendingPromotion` أو عملية رفع نشطة غير مكتملة في `DocumentUploadOperations`.
2. **الحقول والمستندات التي يجب استكمالها (`ValidateReadinessAsync`):**
   - `fullName`, `nationalId`, `dateOfBirth` غير فارغة داخل `CommonIdentityPayload`.
   - `SpecializedPayload` غير فارغ (لأن `AccountType != Individual`).
   - وجود مستندات نشطة (ليست `Superseded` ولا `PendingPromotion`) تغطي الأنواع الثلاثة: `IdentityFront`, `DriverLicenseFront`, `PersonalPhoto`.
   - **لا يمكن التقديم بملف ناقص** من هذه العناصر، ويعيد `400 DRAFT_NOT_READY`.
3. **إنشاء `VerificationSnapshot` ومحتواها:**
   - **نعم، تُنشأ Snapshot جامدة (`VerificationSnapshot` + `VerificationSnapshotDocument`)** داخل معاملة التقديم (`UserProfileDraftService.cs:523-580`).
   - تحتوي `SnapshotDataPayload` على: `submissionNumber`, `accountType`, `fullName`, `commonIdentity` (JSON), `specializedData` (JSON), وقائمة `documents` (مع `Id`, `DocumentType`, `FileName`, `MimeType`, `FileSizeBytes`, `Sha256Hash`, `StoragePath`, `ExpiryDate`)، مع حساب بصمة `SnapshotSha256`.

---

## 5. متى يصبح السائق معتمداً؟ (مسار الموافقة واستخدام المنصة)

1. **الشروط قبل الموافقة (`VerificationDecisionService.ApproveCaseAsync`):**
   - يجب أن يكون المتصل يحمل دور `VerificationReviewer` أو `SuperAdmin`.
   - يجب أن تكون القضية في حالة `VerificationCaseStatus.Claimed` وبحوزة المراجع نفسه عبر `X-Claim-Id` صالح غير منتهي الصلاحية (`ValidateActiveClaimAsync`).
2. **هل موافقة المسؤول وحدها كافية؟**
   - إدارياً نعم، ولكن تقنياً تكتمل الترقية فقط بعد نجاح تنفيذ `IVerificationPromotionCoordinator.PromoteVerifiedProfileAsync` ([VerificationPromotionCoordinator.cs:22-140](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/VerificationPromotionCoordinator.cs#L22-L140)) (وإذا تعثر لأي سبب عابر، تتحول حالة القرار إلى `PromotionFailed` ويتولى `VerificationRetryWorker` إعادة المحاولة).
3. **التغيرات الناتجة عن الموافقة:**
   - `UserProfile.VerificationStatus` -> `"Verified"`، `VerifiedVersion++`، `ApprovedAtUtc = now`.
   - `UserProfileDraft.DraftStatus` -> `"Approved"`.
   - `VerificationRequest.RequestStatus` -> `"Approved"`, `DecidedAtUtc = now`.
   - `VerificationCase.Status` -> `Completed`, `VerificationDecision.ProcessingStatus` -> `Completed`.
4. **هل توجد حالات أخرى مثل `Pending` أو `Suspended`؟**
   - على مستوى `UserProfile.VerificationStatus`، القيم المطبقة في الكود الجديد هي `"Unverified"` و `"Verified"` فقط (لا توجد `"Suspended"` على البروفايل، وإنما يوجد تعطيل للحساب في `Identity` عبر `ApplicationUser.IsEnabled`).
   - على مستوى `UserProfileDraft.DraftStatus`: `"Draft"`, `"Frozen"`, `"Submitted"`, `"ActionRequired"`, `"Approved"`.
   - على مستوى `VerificationRequest.RequestStatus`: `"Pending"` (افتراضي في الكيان), `"Submitted"`, `"Approved"`, `"Rejected"`.
5. **هل يمكن للسائق استخدام المنصة قبل الاعتماد؟ وما الذي يسمح به الكود فعلياً؟**
   - **بالبحث في جميع الموديولات (`TransportRequests`, `Trips`, `OffersAgreements`, `TransportResources`)**: هذه الموديولات حالياً مجرد مشاريع هيكلية (`ModuleRegistration.cs` فقط) ولا تحتوي أي Endpoints أو خدمات أعمال أو تحقق من `VerificationStatus == "Verified"`.
   - في الكود الحالي الفعلي، السائق بحالة `"Unverified"` يستطيع تسجيل الدخول والحصول على JWT والوصول إلى واجهات مسودته وملفه الشخصي، **ولا يوجد أي Middleware أو Filter يمنع الحسابات غير المعتمدة من استخدام واجهات تشغيلية لأن الواجهات التشغيلية لم تُبنَ بعد**.

---

## 6. حالات دورة حياة ملف السائق وانتقالاتها

| الكيان | الحالات الفعلية في الكود | الانتقالات |
|---|---|---|
| **`UserProfile.VerificationStatus`** | `Unverified`, `Verified` | `Unverified` (عند إكمال التسجيل) -> `Verified` (عند أول موافقة عبر `VerificationPromotionCoordinator`) |
| **`UserProfileDraft.DraftStatus`** | `Draft`, `Frozen`, `Submitted`, `ActionRequired`, `Approved` | `Draft` -> `Frozen` (خمول 90 يوماً عبر `DraftInactivityWorker`) -> `Draft` (`POST /draft/resume`)<br>`Draft` / `ActionRequired` / `Approved` -> `Submitted` (`POST /draft/submit`)<br>`Submitted` -> `ActionRequired` (عند الرفض عبر `DraftActionRequiredCoordinator`)<br>`Submitted` -> `Approved` (عند الموافقة عبر `VerificationPromotionCoordinator`) |
| **`ProfileDocument.DocumentStatus`** | `PendingPromotion`, `Uploaded`, `Rejected`, `Superseded` | `PendingPromotion` (عند commit قبل الترقية الفيزيائية) -> `Uploaded` (بعد الترقية)<br>`Uploaded` -> `Rejected` (عند رفض المستند عبر `DraftActionRequiredCoordinator`)<br>`Uploaded` / `Rejected` -> `Superseded` (عند الاستبدال أو الحذف مع وجود مرجع تاريخي) |
| **`VerificationRequest.RequestStatus`** | `Pending` (افتراضي), `Submitted`, `Approved`, `Rejected` | `Submitted` (عند التقديم) -> `Approved` (عند الموافقة) أو `Rejected` (عند الرفض) |
| **`VerificationCase.Status`** (`Administration`) | `Open`, `Claimed`, `Completed`, `RejectedWaitingAction`, `Reopened` | `Open` / `Reopened` -> `Claimed` -> `Completed` (موافقة) أو `RejectedWaitingAction` (رفض)، وعند إعادة التقديم تُنشأ قضية جديدة بحالة `Reopened` (`ReopenCount++`) |

---

## 7. حدود الموديولات وملكية البيانات

| الموديول | البيانات المملوكة فعلياً في الكود |
|---|---|
| **`Identity`** | بيانات المصادقة والأمن: رقم الهاتف، تجزئة كلمة المرور، رموز OTP، الجلسات (`RefreshTokens`)، حالة تفعيل الحساب (`IsEnabled`)، والأدوار (`VerificationReviewer`, `SuperAdmin`). |
| **`UserManagement`** | ملكية بيانات المستخدمين: `UserProfile`، `DriverProfile`، `UserProfileDraft`، `ProfileDocument` (والملفات الفيزيائية)، `VerificationSnapshot`، `VerificationRequest`، و`RegistrationProcess`. |
| **`TransportResources`** | مخصص معمارياً لملكية المركبات والأساطيل (وفق `AD-015`)، **وحالياً لا يحتوي أي جداول أو كيانات أو خدمات فعلية في الكود** (يحتوي فقط `ModuleRegistration.cs`). |
| **`Administration`** | طابور المراجعة (`VerificationCase`)، الحجوزات (`VerificationClaim`)، قرارات المراجعة (`VerificationDecision` + `RejectionReasonItem`)، سجلات التدقيق (`AdminAuditLog`)، ويمتلك قرار الاعتماد/الرفض الذي ينفذه في بيانات المستخدم عبر عقود `BuildingBlocks` (`IVerificationPromotionCoordinator` و`IDraftActionRequiredCoordinator`) وفق `AD-014` و`AD-030`. |

---

## 8. الاختبارات الموجودة وتغطيتها لسيناريو السائق

| ملف الاختبار | ما يغطيه فعلياً لسيناريو السائق |
|---|---|
| `Hamoola.Api.IntegrationTests/Registration/RegistrationAndAuthLiveVerificationIntegrationTests.cs` | تسجيل `Driver`، OTP، إكمال التسجيل، تسجيل الدخول، وثبات الجلسات. |
| `Hamoola.Api.IntegrationTests/UserManagement/DraftPhase5LiveVerificationIntegrationTests.cs` | مسودة السائق، التخصصية، منع مفاتيح المركبات (`AD-015`)، رفع المستندات، التقديم، واللقطات. |
| `Hamoola.Api.IntegrationTests/Administration/AdministrationPhase6LiveVerificationIntegrationTests.cs` | طابور الإدارة، حجز المراجع، الموافقة والرفض، وتعدد الجولات (`Snapshot 1` vs `Snapshot 2`). |
| `Hamoola.Api.IntegrationTests/Phase7/*` | فشل التنسيق، إعادة المحاولة (`RetryWorkers`)، تزامن الرفع (`AD-020`)، التلاعب بالبصمات، والأمن. |
| `Hamoola.Api.IntegrationTests/Phase8/Phase8RejectedDocumentGuardIntegrationTests.cs` | رفض مستندات السائق (مستند واحد أو اثنان)، حراسة `409 REJECTED_DOCUMENTS_NOT_REPLACED`، الاستبدال، والاعتماد. |
| `Hamoola.UserManagement.Tests/Unit/Drafts/RejectedDocumentGuardUnitTests.cs` | اختبارات وحدة لتعليم المستند `Rejected`، Idempotency، وحراسة إعادة التقديم. |
| **التجربة الحية Phase 8 (`Exp A`)** | رحلة E2E حية كاملة لحساب `Driver` عبر `Hamoola.API` و`hamoola_dev` وصولاً إلى `Verified`. |

**ما لم تتم تغطيته في الاختبارات:**
- التحقق من تعبئة أعمدة `user_management.driver_profiles` (`driver_license_number`, `license_expiry_date`, `license_type`) عند الترقية (لأن الترقية لا تملؤها أصلاً).
- منع السائق `Unverified` من العمليات التشغيلية (لأن موديولات الطلبات والرحلات والموارد غير مبنية بعد).
- التحقق من صلاحية تاريخ انتهاء الرخصة أو الهوية (غير مطبّق في الكود).

---

## 9. النواقص والتناقضات المكتشفة في الكود الحالي

1. **عدم مزامنة حقول `DriverProfile` عند الاعتماد (`VerificationPromotionCoordinator.cs:180-189`):**  
   يمتلك جدول `user_management.driver_profiles` الأعمدة `driver_license_number`, `license_expiry_date`, `license_type` ([DriverProfileConfiguration.cs:15-17](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Configurations/DriverProfileConfiguration.cs#L15-L17))، لكن `VerificationPromotionCoordinator.ApplySpecializedProfileData` ينشئ السجل أو يحدّث `UpdatedAtUtc` فقط **دون استخراج أي حقل من `specializedData` وتخزينه فيها**. تبقى البيانات المهنية للسائق داخل JSON المسودة وJSON الـ Snapshot فقط.
2. **غياب التحقق من هيكل الحقول التخصصية للسائق (`UserProfileDraftService.cs:362-368`):**  
   `ValidateReadinessAsync` يفحص فقط أن `SpecializedPayload` ليس فارغاً (`!string.IsNullOrWhiteSpace`)؛ أي يمكن للسائق تقديم أي كائن JSON غير فارغ (مثل `{"foo":"bar"}`) دون `licenseNumber` أو `licenseExpiry`!
3. **حقول `DocumentNumber`, `IssueDate`, `ExpiryDate` غير مستخدمة في واجهة رفع المسودة:**  
   رغم وجودها في `ProfileDocument` و`VerificationSnapshotDocument` و`DraftDocumentViewDto`، فإن `DraftDocumentUploadFormRequest` و`DraftDocumentReplaceFormRequest` ([DraftApiEndpoints.cs:286-297](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/DraftApiEndpoints.cs#L286-L297)) لا تستقبلها، ولا يوجد أي تحقق من انتهاء صلاحية رخصة القيادة أو الهوية.
4. **تناقض توثيق حد الحجم الأقصى للملفات:**  
   وصف OpenAPI في `ProfileApiEndpoints.cs:108` يذكر `10 MiB` للصور و`15 MiB` لـ PDF، بينما الحد المطبق فعلياً في `PhysicalStorageOptions.cs:9` و`DraftApiEndpoints.cs:270` هو `15 MiB` لجميع الملفات.
5. **غياب المنع التشغيلي للحسابات غير المعتمدة (`Unverified`):**  
   لا يوجد حالياً أي بوابة تشغيلية (`TransportRequests`, `Trips`, `TransportResources`) تمنع السائق غير المعتمد، لأن تلك الموديولات ما تزال هيكلية فارغة.
6. **مسارات قديمة متعايشة في `ProfileApiEndpoints.cs`:**  
   يوجد في [ProfileApiEndpoints.cs:43-141](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/ProfileApiEndpoints.cs#L43-L141) مسارات قديمة (`/profiles/me`, `/profiles/me/documents/...`, `/verifications/...`) تعتمد على `UserProfileApplicationService` (الذي يذكر `VehicleData` في الذاكرة) بجانب مسارات المسودة الحديثة في `DraftApiEndpoints.cs`، وهو ما يظهر في الكود الموروث عن المراحل الأولى.

