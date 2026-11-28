# خطة التنفيذ المرحلية لموديول توثيق مكاتب ووكالات النقل (`TransportOffice Verification`)

**المرجع التصميمي المعتمد:** [`transport-office-verification-design.md`](transport-office-verification-design.md) (القرارات **D1–D10** معتمدة نهائياً)  
**الحالة:** تم التنفيذ (Phases 0–6 مكتملة؛ البناء والهجرات والاختبارات موثقة)  
**النطاق المعماري:** `Hamoola.BuildingBlocks` + `Hamoola.UserManagement` + `Hamoola.Administration` + `Hamoola.API`

---

## 1. جدول المراحل (Phases) والاعتماديات الفنية

| Phase | العنوان | الاعتماديات | المخرج الرئيسي |
|---|---|---|---|
| **Phase 0** | تجميد خط الأساس وفحص الاختبارات الحالية | — | Baseline موثق للاختبارات وبنية DB قبل أي تعديل |
| **Phase 1** | العقود المشتركة، الدومين، الـ Schema، وEF Migrations | Phase 0 | `DraftSubjectType` (8,9,10) + كيانات وجداول `UserManagement` و`Administration` + فصل `PersonalIdentity` |
| **Phase 2** | دليل الجهات المصدرة للتراخيص (`IssuingAuthorityCatalog`) | Phase 1 | CRUD إداري + سجل تغييرات + Endpoint قراءة + تحقق الاختصاص |
| **Phase 3** | دورة المنشأة المشتركة (`TransportOfficeFoundation`) | Phase 1 | مسودة المنشأة + البوابة 1 (`Strict Gate`) + `Submit` + ترقية `TransportOfficeProfile` |
| **Phase 4** | دورة تراخيص الأنشطة، الإصدارات التاريخية، والأهلية التشغيلية | Phase 2, 3 | مسودات التراخيص + البوابة 2 (`D10`) + `LicenseVersion` + `NewCycle` + `OperationalEligibility` |
| **Phase 5** | تكامل الإدارة وحوكمة التغييرات والإيقاف | Phase 3, 4 | قرارات `Administration` + `FoundationChangeReviewRecommended` + حوكمة `Suspended`/`Revoked` |
| **Phase 6** | اختبارات `Integration` و`E2E` و`Regression` واختبار الترقية في QA | Phase 5 | تغطية كاملة للرحلة والـ IDOR والـ Non-Regression دون كسر الموديولات القائمة |

---

## 2. تفاصيل المراحل (النطاق، الملفات، ومعايير القبول)

### Phase 0: تجميد خط الأساس وفحص الاختبارات الحالية
- **النطاق:**
  - تشغيل كافة اختبارات الحل (`Hamoola.slnx`) وتسجيل نتائج الأساس لـ `Identity`, `UserManagement`, `Administration`, `Api.IntegrationTests`.
  - حصر الاختبارات الحالية التي تستخدم `TransportOffice` مع `PersonalIdentity` (`TransportAuthorityLicensePdf` / `SpecializedPayload`) لتحديثها في Phase 1 عند فصل الدورتين.
- **معيار القبول:** توثيق نتائج Baseline + قائمة اختبارات `TransportOffice` القديمة المحددة للتحديث.

---

### Phase 1: العقود المشتركة، الدومين، قاعدة البيانات، وEF Migrations
- **التعديلات على `BuildingBlocks` و`Domain`:**
  - تحديث `DraftSubjectType.cs` بإضافة: `TransportOfficeFoundation = 8`, `TransportOfficeCargoOfficeLicense = 9`, `TransportOfficeCargoAgencyLicense = 10`.
  - إضافة عقود التنسيق في `BuildingBlocks/Contracts/Verification/`: `ITransportOfficeVerificationCoordinator.cs` و`ITransportOfficeActionRequiredCoordinator.cs`.
  - تحديث `TransportOfficeProfile.cs` (إزالة الاعتماد على `OfficeManagerName`، إضافة حقول المنشأة المشتركة `IsFoundationApproved`, `ApprovedFoundationSnapshotId`, `FoundationVerifiedVersion`, `ApprovedAtUtc`, والخاصية المشتقة `IsOfficeApproved` غير المخزنة).
  - إنشاء الكيانات الجديدة في `UserManagement/Domain/Entities/`:
    - `TransportOfficeLicenseDraft.cs`
    - `TransportOfficeActivityAuthorization.cs` (بمصدر الحقيقة الوحيد `AuthorizationStatus`: `NotApproved` | `Approved` | `Suspended` | `Revoked`)
    - `TransportOfficeActivityLicenseVersion.cs` (`Immutable`, يحمل `SubmittedAgainstFoundationSnapshotId`/`Version` الثابتين و`LastReviewedFoundationSnapshotId`/`Version`)
    - `TransportLicenseIssuingAuthority.cs` و`TransportLicenseAuthorityAuditLog.cs`
  - تحديث `UserProfileDraft.cs` بإضافة حقول `OfficeFoundationPayload`, `OfficeFoundationDraftStatus`, `OfficeFoundationEditVersion`, `OfficeFoundationSubmissionCycleId`, `OfficeFoundationLastActivityAtUtc`, `OfficeFoundationUpdatedAtUtc`.
- **التعديلات على السلوك الحالي (`C1` و`C2`):**
  - تعديل `UserProfileDraftService.cs` لإزالة اشتراط `SpecializedPayload` و`CommercialRegistryPdf` و`TransportAuthorityLicensePdf` من `PersonalIdentity` لحساب `TransportOffice`.
  - تعديل `VerificationPromotionCoordinator.cs` بإضافة `UserAccountType.TransportOffice` إلى استثناء الترقية المباشرة إلى `Verified`.
- **EF Configurations & Migrations:**
  - تحديث `UserProfileDraftConfiguration.cs`, `TransportOfficeProfileConfiguration.cs`, `UserManagementDbContext.cs`.
  - إنشاء **5 ملفات Configurations للكيانات الـ 5 الجديدة** (كل كيان يقابل جدولاً مستقلاً في `user_management` schema):
    1. `TransportOfficeLicenseDraftConfiguration.cs` ← `transport_office_license_drafts`
    2. `TransportOfficeActivityAuthorizationConfiguration.cs` ← `transport_office_activity_authorizations`
    3. `TransportOfficeActivityLicenseVersionConfiguration.cs` ← `transport_office_activity_license_versions`
    4. `TransportLicenseIssuingAuthorityConfiguration.cs` ← `transport_license_issuing_authority_catalog`
    5. `TransportLicenseAuthorityAuditLogConfiguration.cs` ← `transport_license_authority_audit_logs`
  - تحديث `VerificationCaseConfiguration.cs` في `Administration` لتوسيع `ck_verification_cases_valid_draft_subject_type` بالقيم `8, 9, 10` (والتحقق من أي `CHECK` constraint مشابه في `UserManagement` على `verification_requests` و`verification_snapshots`).
  - إنشاء Migration لـ `UserManagementDbContext` وMigration لـ `AdministrationDbContext`.
- **قائمة الملفات:**
  - **تعديل:** `DraftSubjectType.cs`, `TransportOfficeProfile.cs`, `UserProfileDraft.cs`, `UserProfileDraftService.cs`, `VerificationPromotionCoordinator.cs`, `UserProfileDraftConfiguration.cs`, `TransportOfficeProfileConfiguration.cs`, `UserManagementDbContext.cs`, `VerificationCaseConfiguration.cs` + الاختبارات القديمة المرتبطة بـ `TransportOffice` في `PersonalIdentity`.
  - **إنشاء:** `ITransportOfficeVerificationCoordinator.cs`, `ITransportOfficeActionRequiredCoordinator.cs`, 5 ملفات Entities + 5 ملفات EF Configurations + 2 EF Migrations.
- **معيار القبول والاختبارات:**
  - نجاح بناء الحل (`0 Errors`)، ونجاح `ArchitectureTests`.
  - تطبيق الـ Migrations على قاعدة اختبار نظيفة بدون أخطاء، مع إبقاء `Identity`, `CompanyMerchant`, `Driver` بدون أي تغيير.
  - اختبار Unit يؤكد أن `PersonalIdentity` لـ `TransportOffice` يكتمل بالـ 12 حقلاً + 4 صور فقط، ولا يرقّي الحساب إلى `Verified`.

---

### Phase 2: دليل الجهات المصدرة للتراخيص (`IssuingAuthorityCatalog`)
- **النطاق:**
  - إنشاء `TransportLicenseAuthorityContracts.cs` و`TransportLicenseAuthorityService.cs` في `UserManagement`.
  - إنشاء `TransportLicenseAuthorityEndpoints.cs` وتسجيلها في `Program.cs`:
    - `GET /api/user-management/transport-license-authorities` (قراءة مفلترة بـ `?governorate=` و`?activityKind=`).
    - `GET/POST/PUT /api/user-management/admin/transport-license-authorities` (صلاحية `Admin` / `SuperAdmin` فقط).
  - إلزامية `LegalBasisReference` عند الإضافة أو التعديل، وتسجيل سجل التغييرات في `TransportLicenseAuthorityAuditLog` و`AdminAuditLog`.
  - يبدأ الدليل فارغاً من أي جهات غير متحقق منها (بدون Seeder افتراضي).
- **قائمة الملفات:**
  - **إنشاء:** `TransportLicenseAuthorityContracts.cs`, `TransportLicenseAuthorityService.cs`, `TransportLicenseAuthorityEndpoints.cs`, وملف Unit Tests للكتالوج.
  - **تعديل:** `UserManagementModuleExtensions.cs`, `Program.cs`.
- **معيار القبول والاختبارات:**
  - Unit Tests تتحقق من: رفض إضافة جهة بدون `LegalBasisReference`، منع غير `Admin`/`SuperAdmin` (`403`)، تسجيل التعديل/الإيقاف في سجل التدقيق، وصحة الفلترة حسب المحافظة والنشاط.

---

### Phase 3: دورة المنشأة المشتركة (`TransportOfficeFoundation`)
- **النطاق:**
  - إنشاء `TransportOfficeFoundationContracts.cs`, `TransportOfficeDocumentTypes.cs`, `TransportOfficeDateValidator.cs`.
  - إنشاء `TransportOfficeFoundationDraftService.cs` لتغطية:
    - بوابة `Strict Gate` البوابة 1 (`IsIdentityApproved == true`، وإلا `409 IDENTITY_APPROVAL_REQUIRED`؛ لغير `TransportOffice`: `403`).
    - حفظ السجل التجاري (بإعادة استخدام حقول `CompanyMerchant` دون البطاقة الضريبية ودون `merchant_selected_activities`)، والشكل القانوني/التأسيس (دعم `SoleProprietorship` بالسجل التجاري + اختيارية شهادة القيد، والشركات عبر `CompanyLegalFormCatalog`)، وصفة الممثل القانوني (`OfficialIdentityPayload` + `RepresentationBasis` بدون إعادة رفع صور الهوية)، وبطاقة الغرفة التجارية.
    - رفع/استبدال/حذف/بث المستندات عبر `DocumentUploadCoordinator`.
    - السماح بالمستندات المنتهية عند الإرسال (`D6`) مع رفض تواريخ الإصدار المستقبلية و`Expiry < Issue`.
    - دعم `NewCycle` بعد `FinalRejected` (`POST .../draft/foundation/new-cycle`).
  - **حفظ Foundation Snapshots:** عند إرسال مسودة المنشأة، تُنشأ لقطة غير قابلة للتعديل (`Immutable`) في `verification_snapshots` (`DraftSubjectType = TransportOfficeFoundation`) مع `VerificationSnapshotDocuments` وSHA-256، وعند الاعتماد يشير `TransportOfficeProfile.ApprovedFoundationSnapshotId` إلى هذه اللقطة دون تعديل أو حذف اللقطات التاريخية السابقة.
  - إنشاء `TransportOfficeFoundationEndpoints.cs` (`/api/user-management/transport-offices/me/draft/foundation*`).
  - تنفيذ ترقية المنشأة في `TransportOfficeVerificationCoordinator` (`IsFoundationApproved = true`, `ApprovedFoundationSnapshotId`, `FoundationVerifiedVersion++`) وإعادة الفتح في `TransportOfficeActionRequiredCoordinator`.
- **قائمة الملفات:**
  - **إنشاء:** `TransportOfficeFoundationContracts.cs`, `TransportOfficeDocumentTypes.cs`, `TransportOfficeDateValidator.cs`, `TransportOfficeFoundationDraftService.cs`, `TransportOfficeVerificationCoordinator.cs`, `TransportOfficeActionRequiredCoordinator.cs`, `TransportOfficeFoundationEndpoints.cs`, وUnit Tests للمنشأة.
  - **تعديل:** `UserManagementModuleExtensions.cs`, `Program.cs`.
- **معيار القبول والاختبارات:**
  - Unit Tests تغطي: `409 IDENTITY_APPROVAL_REQUIRED`، قواعد المؤسسة الفردية مقابل الشركات، قواعد `RepresentationBasis`، السماح بالمنتهي، `CONCURRENCY_CONFLICT`، و`FinalRejected` + `NewCycle`.
  - التأكد من عدم تأثر `IsIdentityApproved` عند رفض أو إعادة فتح مسودة المنشأة.

---

### Phase 4: دورة تراخيص الأنشطة، الإصدارات التاريخية، والأهلية التشغيلية
- **النطاق:**
  - إنشاء `TransportOfficeLicenseContracts.cs` و`TransportOfficeLicenseDraftService.cs` لكل `ActivityKind` (`CargoTransportOffice` | `CargoTransportAgency`) مستقلة تماماً:
    - البوابة 1 (`IsIdentityApproved == true`) مطلوبة للتجهيز والحفظ والرفع والجاهزية المبدئية.
    - البوابة 2 (`D10`: `IsFoundationApproved == true`) شرط مسبق حصري لإرسال الترخيص (`POST .../draft/licenses/{activityKind}/submit`، وإلا `409 FOUNDATION_APPROVAL_REQUIRED`).
    - **تثبيت مراجع المنشأة واللقطات غير القابلة للتعديل:** وقت إرسال الترخيص، يلتقط `TransportOfficeLicenseDraftService` القيمتين `SubmittedAgainstFoundationSnapshotId = profile.ApprovedFoundationSnapshotId` و`SubmittedAgainstFoundationVersion = profile.FoundationVerifiedVersion` ويثبّتهما داخل `VerificationSnapshot.SnapshotDataPayload` (سجل `Immutable`)؛ وعند المراجعة والاعتماد يُنشأ سجل جديد غير قابل للتعديل في `TransportOfficeActivityLicenseVersion` يحتفظ بـ `SubmittedAgainstFoundationSnapshotId`/`Version` الثابتين من لقطة التقديم، ويسجل `LastReviewedFoundationSnapshotId`/`Version` اللذين راجعهما الموظف وقت الاعتماد، دون تعديل أي إصدار تاريخي سابق.
    - التحقق من الجهة المصدرة: منع الجهة المعروفة غير المطابقة للمحافظة/النشاط (`400 ISSUING_AUTHORITY_JURISDICTION_MISMATCH`)، وقبول `OtherIssuingAuthority` + `CustomIssuingAuthorityName` للمراجعة الإدارية الخاصة.
    - دعم `NewCycle` بعد `FinalRejected` للنشاط المرفوض فقط دون المساس بالمنشأة أو النشاط الآخر.
  - استكمال `TransportOfficeVerificationCoordinator`:
    - إنشاء إصدار تاريخي جديد غير قابل للتعديل في `TransportOfficeActivityLicenseVersion` عند كل اعتماد/تجديد.
    - **معالجة التزامن والذرية عند اعتماد النشاطين بالتوازي:**
      1. استخدام `ExecuteUpdateAsync` على `VerificationRequest` لمنع الاعتماد المزدوج لنفس الطلب.
      2. قفل صف `TransportOfficeProfile` داخل Transaction واحدة (عبر `FOR UPDATE` في PostgreSQL أو `ConcurrencyToken`) قبل فحص بوابة التفعيل النهائي (`Verified`) وتحديث `UserProfile.VerificationStatus = "Verified"` و`VerifiedVersion = 1`، لمنع فقدان التحديثات أو السباق عند اعتماد `CargoTransportOffice` و`CargoTransportAgency` بالتوازي.
      3. استخدام `ConcurrencyToken` على `TransportOfficeActivityAuthorization` مع فهرس فريد `(ActivityAuthorizationId, VersionNumber)` على `TransportOfficeActivityLicenseVersion` لمنع تعارض أرقام الإصدارات.
    - تحديث المؤشر الحالي في `TransportOfficeActivityAuthorization` ذرياً، مع **عدم إغلاق** `FoundationChangeReviewRecommended` تلقائياً إذا كان مفتوحاً، ومع **حماية `Suspended`/`Revoked`**.
    - ترقية `UserProfile.VerificationStatus = "Verified"` فقط عند تحقق: `IsIdentityApproved && IsFoundationApproved && (وجود نشاط واحد يحقق AuthorizationStatus == Approved && CurrentApprovedVersionId != null)`.
  - إنشاء `ITransportOfficeOperationalEligibilityService` و`TransportOfficeOperationalEligibilityService` + Endpoint (`/api/user-management/transport-offices/me/operational-eligibility`) للفصل الصارم بين `AuthorizationStatus` والأهلية التشغيلية.
  - إنشاء `TransportOfficeLicenseEndpoints.cs`.
- **قائمة الملفات:**
  - **إنشاء:** `TransportOfficeLicenseContracts.cs`, `TransportOfficeLicenseDraftService.cs`, `TransportOfficeOperationalEligibilityService.cs`, `TransportOfficeLicenseEndpoints.cs`, وUnit Tests للتراخيص والأهلية.
  - **تعديل:** `TransportOfficeVerificationCoordinator.cs`, `TransportOfficeActionRequiredCoordinator.cs`, `UserManagementModuleExtensions.cs`, `Program.cs`.
- **معيار القبول والاختبارات:**
  - Unit Tests تغطي: التجهيز قبل اعتماد المنشأة، `409 FOUNDATION_APPROVAL_REQUIRED`، استقلالية النشاطين، أول ترخيص مقابل التجديد في حالتين منفصلتين:
    - **التجديد قبل انتهاء النسخة الحالية:** بقاء `AuthorizationStatus == Approved` و`OperationalEligibility == Eligible` على `Version 1` طوال `PendingReview`/`ActionRequired`/`FinalRejected`.
    - **التجديد بعد انتهاء النسخة الحالية:** بقاء `AuthorizationStatus == Approved` و`CurrentApprovedVersionId = Version1.Id` (دون تحول إلى `NotApproved`) مع توقف `OperationalEligibility` (`LICENSE_EXPIRED`) حتى اعتماد `Version 2`.
  - اختبار تزامن (`Concurrency`) يحاكي اعتماد النشاطين بالتوازي ويتحقق من سلامة `VerifiedVersion == 1` وعدم تعارض أرقام الإصدارات، وحماية `Suspended`/`Revoked` عند اعتماد تجديد جديد.

---

### Phase 5: تكامل الإدارة وحوكمة التغييرات والإيقاف
- **النطاق:**
  - تحديث `VerificationDecisionService.cs` و`VerificationCaseRecoveryWorker.cs` في `Administration` لدعم `DraftSubjectType` 8 و9 و10 والتوجيه إلى `ITransportOfficeVerificationCoordinator` و`ITransportOfficeActionRequiredCoordinator` (شاملاً دعم `FinalRejected`).
  - تنفيذ تنبيه `FoundationVersionChangedDuringReview` عند محاولة اعتماد ترخيص تغيرت نسخة المنشأة أثناء مراجعته تغييراً جوهرياً.
  - تنفيذ دورة تنبيه `FoundationChangeReviewRecommended` عند اعتماد تحديث جوهري للمنشأة: العرض في الإدارة بمقارنة اللقطات، والإغلاق عبر `AcknowledgeAndKeepActive` (تحديث `LastReviewedFoundationSnapshotId`/`Version` فقط) أو `RequireLicenseUpdateOrSuspend` مع تسجيل `AdminAuditLog`.
  - إنشاء `TransportOfficeGovernanceController.cs` في `Administration` لإدارة قرارات `Suspended` / `Revoked` / `Reactivate` بصورة صريحة وموثقة في `AdminAuditLog`، وإعادة تقييم أثر ذلك على الحساب.
- **قائمة الملفات:**
  - **تعديل:** `VerificationDecisionService.cs`, `VerificationCaseRecoveryWorker.cs`, وملفات DTOs المراجعة في `Administration` (لإظهار شارات المنتهي والجهة غير المدرجة واختلاف نسخة المنشأة).
  - **إنشاء:** `TransportOfficeGovernanceController.cs` + `Administration.Tests` جديدة.
- **معيار القبول والاختبارات:**
  - `Administration.Tests` تمر بنسبة 100% وتشمل القضايا الثلاث المستقلة، إغلاق `FoundationChangeReviewRecommended`، تنبيه `FoundationVersionChangedDuringReview`، وحوكمة `Suspended`/`Revoked`/`Reactivate`.

---

### Phase 6: اختبارات `Integration` و`E2E` و`Regression` واختبار الترقية في QA
- **النطاق:**
  - إنشاء مجموعة اختبارات E2E متكاملة في `Hamoola.Api.IntegrationTests/TransportOffices/`:
    1. رحلة كاملة: تسجيل ← اعتماد الهوية ← تجهيز الترخيص ومنع إرساله (`409`) ← اعتماد المنشأة ← إرسال النشاطين مستقلين.
    2. استقلالية النشاطين: اعتماد `CargoTransportOffice` + `ActionRequired`/`FinalRejected` على `CargoTransportAgency` ← التحقق من `Verified` والأهلية التشغيلية للمكتب فقط.
    3. `FinalRejected` + `NewCycle` مع بقاء اللقطات والمستندات القديمة دون تعديل.
    4. **تجديد الترخيص (`Non-Regression`) في حالتين منفصلتين:**
       - **التجديد قبل انتهاء النسخة الحالية:** بقاء `AuthorizationStatus == Approved` و`OperationalEligibility == Eligible` على `Version 1` أثناء `PendingReview`/`ActionRequired`/`FinalRejected`، ثم الانتقال الذري إلى `Version 2` عند الاعتماد مع بقاء `Version 1` محفوظاً.
       - **التجديد بعد انتهاء النسخة الحالية:** بقاء `AuthorizationStatus == Approved` و`CurrentApprovedVersionId = Version1.Id` مع توقف `OperationalEligibility` (`LICENSE_EXPIRED`) حتى اعتماد `Version 2`؛ وحماية `Suspended`/`Revoked` عند اعتماد تجديد جديد.
    5. **الاعتماد المتوازي للنشاطين:** محاكاة اعتماد `CargoTransportOffice` و`CargoTransportAgency` بالتوازي والتحقق من ثبات `VerifiedVersion == 1` وعدم فقدان التحديثات أو تعارض الإصدارات.
    6. تحديث المنشأة الجوهري، `FoundationVersionChangedDuringReview`، و`FoundationChangeReviewRecommended` (مع التحقق من ثبات `SubmittedAgainstFoundationSnapshotId`/`Version` وتحديث `LastReviewed` فقط).
    7. اختبارات `IDOR` ومنع الوصول بين مكاتب مختلفة.
  - تشغيل Regression كامل لـ `Identity.Tests`, `UserManagement.Tests`, `Administration.Tests`, `Api.IntegrationTests`.
- **قائمة الملفات:**
  - **إنشاء:** `Hamoola.Api.IntegrationTests/TransportOffices/TransportOfficeE2EIntegrationTests.cs` و`TransportOfficeGovernanceIntegrationTests.cs`.
- **معيار القبول:** نجاح 100% لجميع الاختبارات الجديدة واختبارات الـ Regression القائمة.

---

## 3. خطة تطبيق Migrations والتحقق من التوافق والترقية والتراجع (QA)

1. **ترتيب التطبيق الإلزامي:**
   - أولاً: تطبيق Migration الخاص بـ `AdministrationDbContext` (لتوسيع `ck_verification_cases_valid_draft_subject_type` بالقيم 8، 9، 10 قبل استقبال أي قضية).
   - ثانياً: تطبيق Migration الخاص بـ `UserManagementDbContext` (الأعمدة الجديدة + الجداول الخمسة الجديدة).
2. **التوافق مع البيانات الحالية:**
   - جميع الأعمدة الجديدة على `user_profile_drafts` و`transport_office_profiles` تقبل `NULL` أو لها قيم افتراضية آمنة (`edit_version = 1`, `is_foundation_approved = false`, `foundation_verified_version = 0`)، لذا لا تتطلب مسح بيانات حالية ولا تؤثر على حسابات `Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`.
   - الحسابات الموجودة مسبقاً من نوع `TransportOffice` (إن وجدت في QA) ستظل بحاجة لإتمام مسار المنشأة والترخيص الجديد إذا لم تكن قد أُنشئت بياناتها الجديدة.
3. **اختبار الترقية والتراجع في QA:**
   - أخذ نسخة احتياطية (`pg_dump`) من قاعدة QA قبل التطبيق.
   - تطبيق الـ Migrations بالترتيب والتحقق من `__EFMigrationsHistory` و`CHECK` constraints.
   - التحقق من قابلية التراجع (`dotnet ef database update <PreviousMigration>`) على نسخة الاختبار قبل الاعتماد النهائي.

---

## 4. ملخص المخاطر التقنية الفعلية فقط

1. **تعارض اختبارات `TransportOffice` القديمة مع الفصل الجديد (`C1`/`C2`):** توجد اختبارات حالية في `PhaseC1` و`Phase8` تفترض رفع `TransportAuthorityLicensePdf` داخل `PersonalIdentity`. يجب تحديثها ضمن **Phase 1** بالتزامن مع تعديل `UserProfileDraftService`.
2. **قيد `CHECK` على `draft_subject_type` في PostgreSQL:** `VerificationCaseConfiguration` يفرض قائمة ثابتة على `draft_subject_type`؛ نسيان تحديثه في `Administration` Migration سيؤدي لفشل إدراج القضايا من `UserManagement`.
3. **التزامن والذرية عند اعتماد النشاطين بالتوازي:** قد يُعتمد `CargoTransportOffice` و`CargoTransportAgency` بالتوازي لنفس المكتب؛ لذا يجب قفل `TransportOfficeProfile` داخل Transaction واحدة قبل فحص التفعيل النهائي (`Verified`) مع استخدام `ConcurrencyToken` وفهرس فريد `(ActivityAuthorizationId, VersionNumber)` لمنع فقدان التحديثات أو تعارض أرقام الإصدارات.

