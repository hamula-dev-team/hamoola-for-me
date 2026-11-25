# تقييم التنفيذ الحالي لمسودة الهوية الشخصية (`Personal Identity Draft — Current Implementation Assessment`)

**تاريخ التقييم:** 2026-11-25  
**نطاق الفحص:** `Identity`, `UserManagement`, `Administration`, `BuildingBlocks` (تحليل استكشافي للكود الفعلي بدون أي تعديل)

---

## 1. الملفات والكلاسات والفحوصات المعتمدة

| الموديول | المسار / الكلاس | الدور الفعلي المرصود في الكود |
| :--- | :--- | :--- |
| **`Identity`** | `Hamoola.Identity.Infrastructure.ApplicationUser` ([ApplicationUser.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Infrastructure/ApplicationUser.cs)) | يرث `IdentityUser<Guid>` ويحتوي `CreatedAt`, `IsEnabled` فقط (لا يحتوي `AccountType` أو `Gender` أو بيانات هوية). |
| **`Identity`** | `PostgreSqlProvisioningRequestStore`, `IdentityAccountProvisioning` | ينشئ حساب الدخول في `AspNetUsers` (`PhoneNumber`, `PasswordHash`) ويعيد `IdentityUserId`. |
| **`UserManagement` (Registration)** | `RegistrationApiEndpoints`, `StartRegistrationService`, `RegistrationEligibilityService`, `CompleteRegistrationService`, `PostgreSqlUserProfileCreationService` | يستقبل `StartRegistrationRequest(IdempotencyKey, AccountType, FullName, PhoneNumber, TermsAccepted, TermsVersion)`، يؤكد OTP في `Identity`، وينشئ في معاملة PostgreSQL واحدة (`PostgreSqlUserProfileCreationService.cs:78-133`) كيان `UserProfile` (`VerificationStatus = "Unverified"`, `VerifiedVersion = 0`) + الكيان التخصصي المطابق للنوع (`IndividualProfile`, `CommercialProfile`, `DriverProfile`, `TransportOfficeProfile`, `TransportCompanyProfile`). |
| **`UserManagement` (Draft)** | `DraftApiEndpoints`, `UserProfileDraftService`, `UserProfileDraft`, `DraftDtos.cs` | يدير مسودة `UserProfileDraft` واحدة (`user_profile_drafts`, `UNIQUE(user_profile_id)`). يستقبل `UpdateCommonIdentityRequest(ExpectedEditVersion, FullName, NationalId, DateOfBirth, Email, AdditionalFields)`. |
| **`UserManagement` (Storage & Recovery)** | `DocumentUploadCoordinator`, `DocumentReferenceGuard`, `DocumentUploadRecoveryWorker`, `DraftInactivityWorker`, `VerificationCaseIngestionRetryWorker` | يدير دورة الرفع السباعية (`AD-020`)، الترقية الفيزيائية عبر `PhysicalStorageEngine` و`FileIntegrityValidator` (`AD-017`, `AD-019`)، الاستبدال (`Superseded` وفق `AD-029`)، التجميد بعد 90 يوماً (`AD-025`)، وإعادة محاولة إرسال الطلب إلى الإدارة (`AD-030`). |
| **`BuildingBlocks`** | `IVerificationCaseIngestionService`, `IVerificationPromotionCoordinator`, `IDraftActionRequiredCoordinator`, `PhysicalStorageEngine`, `FileIntegrityValidator` | عقود التكامل المباشر داخل العملية (`In-Process`) بين `UserManagement` و`Administration`، ومحرك التخزين الخاص وفحص Magic Bytes. |
| **`Administration`** | `VerificationCase`, `VerificationClaim`, `VerificationDecision`, `VerificationCaseIngestionService`, `VerificationDecisionService`, `VerificationRetryWorker` | يستقبل الطلب في `verification_cases` (`ix_verification_cases_verification_request_id` UNIQUE)، يدير الحجز (`X-Claim-Id`) والاعتماد/الرفض، وينفذ `PromotionFailed`/`DraftReopenFailed` retries. |

---

## 2. ما هو منفذ فعلياً مقابل ما لم يُنفّذ

### أ) المنفذ فعلياً (يعمل ومختبر حالياً)
1. **ربط التسجيل بـ `UserProfile`:** إنشاء `ApplicationUser` في `Identity` + `UserProfile` وملفه الفرعي ذرياً في `UserManagement`، مع بقاء `AccountType` مصدراً وحيداً للحقيقة (`AD-027`).
2. **المسودة الواحدة المستمرة (`AD-028`):** `UserProfileDraft` مع `EditVersion` (`IsConcurrencyToken`)، التجميد بعد 90 يوماً (`DraftInactivityWorker`)، والاستئناف (`ResumeDraftAsync`).
3. **التخزين المقاوم للفشل واستبدال المستندات (`AD-020`, `AD-029`):** `DocumentUploadCoordinator` + `DocumentUploadRecoveryWorker` + `DocumentReferenceGuard` + حراسة إعادة التقديم `REJECTED_DOCUMENTS_NOT_REPLACED` (`409 Conflict`).
4. **اللقطات التاريخية والتكامل الإداري (`AD-030`):** `VerificationSnapshot` + `VerificationSnapshotDocument` + `VerificationCaseIngestionService` + `VerificationDecisionService` + `VerificationRetryWorker`.

### ب) ما لم يُنفّذ بعد (مقارنة بمتطلبات مسودة الهوية المعتمدة)
1. **تقسيم الاسم إلى 4 حقول:** الحالي يعتمد `FullName` كحقل واحد؛ المطلوب: `FirstName`, `FatherName`, `GrandfatherName`, `FamilyName` (وإزالة الاعتماد على `FullName` كحقل إدخال وحيد).
2. **الحقول الـ 6 الإضافية:** غياب `IdentityType` (`NationalIdCard`), `Nationality` (`Yemeni`), `IssuingAuthority`, `IssueDate`, `ExpiryDate`, `PlaceOfBirth` من `UpdateCommonIdentityRequest` ومن فحوصات `ValidateReadinessAsync`.
3. **الصور الأربع الإلزامية:** الحالي يطلب `IdentityFront` و`PersonalPhoto` فقط للـ `Individual` (و`IdentityFront` فقط بدون `PersonalPhoto` للـ `Commercial`/`TransportOffice`/`TransportCompany`!)، ولا يفرض `IdentityBack` أو `IdentitySelfie` لأي نوع!
4. **حقول غير مرغوبة في `UpdateCommonIdentityRequest` الحالي:** يحتوي حالياً على `Email` و`AdditionalFields`، وهما غير معتمدين في `CommonIdentityPayload` الجديد.
5. **التمييز بين `Driver` وغيره عند اعتماد الهوية (`Approach C`):** الحالي يرقّي `UserProfile.VerificationStatus` إلى `"Verified"` بمجرد اعتماد `UserProfileDraft` لأي نوع حساب بما في ذلك `Driver`!

---

## 3. تعارضات التنفيذ الحالي مع Approach C والقرارات المعتمدة

1. **تعارض الترقية الفورية للسائق (`VerificationPromotionCoordinator.cs:97`):** يرقّي السائق إلى `Verified` فور اعتماد مسودة الهوية وحدها، وهو ما يخالف قاعدة اعتماد المسودات الثلاث للسائق (`Identity` + `License` + `Vehicle`).
2. **تداخل `SpecializedPayload` داخل `UserProfileDraft` (`UserProfileDraft.cs:10`):** المسودة الحالية تخلط بيانات الهوية المشتركة (`CommonIdentityPayload`) مع بيانات الرخصة/المكاتب/الشركات (`SpecializedPayload`) في الصف نفسه. في Approach C، تنفصل رخصة السائق إلى `DriverLicenseDraft` مستقلة، بينما تظل البيانات التخصصية لـ `Commercial`/`TransportOffice`/`TransportCompany` بحاجة لإيضاح مسارها دون كسرها.
3. **نقص تمييز نوع المسودة في `Administration`:** `VerificationCase` و`VerificationCaseIngestionRequest` لا يحملان `DraftSubjectType` (`PersonalIdentity`, `DriverLicense`, `Vehicle`, إلخ)، مما لا يسمح بفصل مسودات السائق الثلاث في طابور المراجعة.
4. **غياب حفظ حقول الهوية المهيكلة في `UserProfile` عند الترقية:** `VerificationPromotionCoordinator.ApplySpecializedProfileData` ينسخ `fullName` فقط إلى `user_profiles.full_name` ولا يخزن بقية حقول الهوية الرسمية المعتمدة (رقم البطاقة، تاريخ الانتهاء، الجنسية، إلخ) في `user_profiles`.
5. **استعادة الحالة في تعويض استبدال المستند (`DocumentUploadCoordinator.cs:636-644`):** يحتوي `DocumentUploadOperation` ([DocumentUploadOperation.cs:24-25](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/DocumentUploadOperation.cs#L24-L25)) على `ReplacedDocumentId` و`ReplacedStoragePath` فقط دون حقل لحفظ الحالة السابقة (`ReplacedDocumentPreviousStatus`)، ويعيد `CompensateCommittedDatabaseAsync` المستند القديم تلقائياً إلى `"Uploaded"` إذا كان `"Superseded"`, حتى لو كانت حالته الأصلية قبل الاستبدال `"Rejected"`.
6. **تقييد امتدادات صور الهوية (`PhysicalStorageOptions.cs:11`):** يقبل المحرك العام حالياً `[".jpg", ".jpeg", ".png", ".pdf"]` دون قصر صور الهوية الأربع على الصور فقط بحسب `DocumentType`.
7. **عزل الاعتماديات في ملفات المشاريع (`.csproj`):** تشير مشاريع `Hamoola.UserManagement.csproj` و`Hamoola.TransportResources.csproj` و`Hamoola.Administration.csproj` إلى `Hamoola.BuildingBlocks.csproj` فقط دون أي مراجع مباشرة فيما بينها، بينما يربطها `Hamoola.API.csproj` كـ Composition Root.

---

## 4. ما يمكن إعادة استخدامه مباشرة وتوصيات بدون تنفيذ

- **قابل لإعادة الاستخدام بالكامل:**
  - بنية التسجيل الكاملة (`StartRegistrationService`, `CompleteRegistrationService`, `PostgreSqlUserProfileCreationService`) مع `ApplicationUser`.
  - محرك التخزين الفيزيائي (`PhysicalStorageEngine`, `FileIntegrityValidator`, `DocumentUploadCoordinator`, `DocumentUploadRecoveryWorker`, `DocumentReferenceGuard`).
  - بنية `UserProfileDraft`, `VerificationSnapshot`, `VerificationSnapshotDocument`, `VerificationRequest`, و`DraftInactivityWorker`.
  - منظومة `Administration` (`VerificationCase`, `Claim`, `Decision`, `VerificationRetryWorker`) مع إضافة حقل تمييزي `DraftSubjectType`.
- **التوصية:** تطبيق التعديلات في `personal-identity-draft-backend-design.md` على مراحل مع عزل أثر `Driver` عن الأنواع الأربعة غير السائقين، والحفاظ على عدم إزالة البيانات التخصصية لـ `Commercial`/`TransportOffice`/`TransportCompany` أثناء ترقية مسودة الهوية المشتركة.

