# خطة التنفيذ المرحلية لمسودة الهوية الشخصية (`Personal Identity Draft — Implementation Plan`)

**تاريخ الخطة:** 2026-11-25  
**الحالة:** مكتملة حتى `Phase 6-B` (`Phases 1–5`, `Phase 6-A = PASS`, `Gate 3 = مغلق ومعتمد`, `Phase 6-B = PASS` على `hamoola_dev`) — بانتظار تنظيم الـ Commits أو بدء المسارات اللاحقة عند التوجيه الصريح.  
**المرجع الأساسي:** [personal-identity-draft-backend-design.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-backend-design.md) و[personal-identity-draft-final-closure-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-final-closure-report.md)

---

## 1. ترتيب التنفيذ والتبعيات ونقاط التوقف (Execution Order & Gates)

```mermaid
flowchart LR
    P1["Phase 1: Domain, Contracts & Schema/Migrations"] --> G1{"Gate 1: اعتماد المخطط والهجرات"}
    G1 --> P2["Phase 2: Document Type Rules & Compensation"]
    P2 --> P3["Phase 3: Identity DTOs, Readiness & Lifecycle"]
    P3 --> P4["Phase 4: Promotion, Versions, Legacy & Driver Guard"]
    P4 --> P5["Phase 5: Administration DraftSubjectType Routing"]
    P5 --> G2{"Gate 2: مراجعة التكامل"}
    G2 --> P6A["Phase 6-A: Full QA & Migration Tests on hamoola_test"]
    P6A --> G3{"Gate 3: مراجعة النتائج + pg_dump على hamoola_dev"}
    G3 --> P6B["Phase 6-B: Live Verification on hamoola_dev"]
```

- **نقاط التوقف والاعتماد (`Gates`):**
  1. **Gate 1 (بعد Phase 1 وقبل Phase 2):** مراجعة عقود `BuildingBlocks` (بما فيها `VerificationCaseIngestionRequest`) وملفات الـ Migrations واختبارها على بيانات تاريخية تمثل الحالات الست في `hamoola_test`.
  2. **Gate 2 (بعد Phase 5):** مراجعة اكتمال التكامل بين `UserManagement` و`Administration` و`TransportResources`.
  3. **Gate 3 (بين Phase 6-A و Phase 6-B):** نقطة اعتماد مستقلة للتحقق الحي على `hamoola_dev` **فقط** بعد نجاح 100% من اختبارات `hamoola_test` ومراجعة النتائج وأخذ النسخة الاحتياطية (`pg_dump`) من `hamoola_dev`.

---

## 2. تفاصيل مراحل التنفيذ (Phases 1–6)

### المرحلة 1: نموذج النطاق، العقود المشتركة، وتغييرات قاعدة البيانات (`Domain, Contracts & Schema/Migrations`)
- **الهدف:** تأسيس Enums/Value Objects للهوية، وتوسيع عقود `BuildingBlocks` (بما فيها `VerificationCaseIngestionRequest`)، وإعداد الحقول والفهارس الجديدة في `UserManagement` و`Administration` بهجرات غير إتلافية تحمي البيانات التاريخية دون تصنيفها تخميناً.
- **النطاق الوظيفي:** إضافة `PersonalIdentityPayload`, `IdentityDocumentType`, `NationalityCode`, `DraftSubjectType`, حقول `UserProfile` (`OfficialIdentityPayload`, `OfficialIdentityVersion`, `IsIdentityApproved`, `ApprovedIdentitySnapshotId`), حقل `DocumentUploadOperation.ReplacedDocumentPreviousStatus`, و`DraftSubjectType` في `VerificationSnapshot`, `VerificationRequest`, `VerificationCaseIngestionRequest`, و`VerificationCase`.
- **سياسة حماية البيانات التاريخية لـ `DraftSubjectType` وتمثيل الهوية التاريخية (قرارات معتمدة نهائياً):**
  - **عدم وضع `DEFAULT 'PersonalIdentity'` على السجلات التاريخية:** لا تُصنّف السجلات القديمة تلقائياً كـ `PersonalIdentity` لأنها كانت تمثل مسودات موحدة (هوية + تخصصية).
  - **تمييز الجديد عن القديم (`NULL` للتاريخي فقط):** إضافة `draft_subject_type` (`varchar(50)`) قابلة للقيمة `NULL` للسجلات التاريخية التي لا يمكن تحديد نوعها بشكل موثوق، وعدم اعتماد `LegacyCombinedProfile` كقيمة سادسة؛ بينما يجب أن تحمل الطلبات الجديدة إحدى القيم الخمس المعتمدة فقط (`PersonalIdentity`, `DriverLicense`, `VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer`) دون تعديل أي `VerificationSnapshot` أو `SnapshotSha256`.
  - **منع Backfill التخميني وتطابق القيم:** يُمنع أي Backfill تخميني؛ وتحتفظ السجلات التاريخية بـ `NULL`، مع ضمان تطابق القيمة بين `VerificationSnapshot` و`VerificationRequest` و`VerificationCaseIngestionRequest` و`VerificationCase` في الطلبات الجديدة.
  - **تمثيل الهوية التاريخية في `UserProfile` (محسوم سابقاً):** تُعتمد الصيغة (`IsIdentityApproved = true`, `ApprovedIdentitySnapshotId != null`, `OfficialIdentityPayload = null`, `OfficialIdentityVersion = 0`) دون إضافة عمود `IdentitySchemaVersion`.
- **المشاريع المتأثرة:** `Hamoola.BuildingBlocks`, `Hamoola.UserManagement`, `Hamoola.Administration`, `Hamoola.TransportResources`.
- **الملفات الحالية المتوقع تعديلها:**
  - `BuildingBlocks/Contracts/Verification/IVerificationCaseIngestionService.cs` (**توسيع `VerificationCaseIngestionRequest` بحقل `DraftSubjectType`**)
  - `BuildingBlocks/Contracts/Verification/IVerificationPromotionCoordinator.cs`
  - `UserManagement/Domain/Entities/UserProfile.cs`, `DocumentUploadOperation.cs`, `VerificationSnapshot.cs`, `VerificationRequest.cs`
  - `UserManagement/Infrastructure/Configurations/` (`UserProfileConfiguration.cs`, `DocumentUploadOperationConfiguration.cs`, `VerificationSnapshotConfiguration.cs`, `VerificationRequestConfiguration.cs`)
  - `Administration/Domain/Entities/VerificationCase.cs`, `Administration/Infrastructure/Configurations/VerificationCaseConfiguration.cs`
- **الملفات الجديدة المتوقع إنشاؤها:**
  - `BuildingBlocks/Contracts/Verification/IFinalDriverVerificationCoordinator.cs`
  - `BuildingBlocks/Contracts/Verification/IDriverVehicleVerificationStatusReader.cs`
  - `UserManagement/Domain/Entities/PersonalIdentityPayload.cs` (وEnums: `IdentityDocumentType`, `NationalityCode`, `DraftSubjectType`)
  - EF Migrations غير إتلافية واحدة لـ `UserManagementDbContext` وواحدة لـ `AdministrationDbContext`.
- **الاعتماديات:** لا توجد (مرحلة التأسيس).
- **الاختبارات المطلوبة:** اختبارات بناء الحل، `ArchitectureTests`, اختبارات نموذج EF (`ModelTests`)، و**اختبارات Migration على قاعدة `hamoola_test` مملوءة ببيانات تاريخية تمثل الحالات الست** (وليس على قاعدة فارغة فقط).
- **معايير القبول:** 0 Errors في البناء؛ نجاح تطبيق Migrations على `hamoola_test` بالبيانات التاريخية الست دون فقد أو تخمين أو تعديل أي Snapshot قديمة.
- **المخاطر وتقليلها:** خطر تصنيف بيانات تاريخية خطأً -> إبقاء التاريخي `NULL` ومنع أي Backfill تخميني.
- **ما يجب عدم تغييره:** عدم حذف أو تعديل `UserProfile.FullName` أو `UserProfileDraft.CommonIdentityPayload` أو `VerificationSnapshots` الموجودة.

---

### المرحلة 2: قواعد صيغ صور الهوية وتعويض استبدال المستندات (`Document Type Validation & Compensation`)
- **الهدف:** حصر الصور الأربع بصيغ `.jpg`, `.jpeg`, `.png` ومنع `.pdf` لها، وحفظ واستعادة الحالة الأصلية للمستند عند فشل الاستبدال عبر `ReplacedDocumentPreviousStatus`.
- **النطاق الوظيفي:** التحقق بحسب `DocumentType` قبل الحفظ المؤقت؛ وحفظ `ReplacedDocumentPreviousStatus` في `DatabaseCommitted` واستعادتها عند `Compensated` بعد فحص عدم وجود وثيقة أحدث.
- **المشاريع المتأثرة:** `Hamoola.BuildingBlocks`, `Hamoola.UserManagement`.
- **الملفات الحالية المتوقع تعديلها:**
  - `BuildingBlocks/Storage/IFileIntegrityValidator.cs`, `FileIntegrityValidator.cs`, `PhysicalStorageEngine.cs` (إضافة overload أو معامِل `allowedExtensions` اختياري يعتمد على `DocumentType`)
  - `UserManagement/Infrastructure/Storage/DocumentUploadCoordinator.cs`
  - `UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs` (تمرير قواعد الصيغ لصور الهوية الأربع)
- **الاعتماديات:** Phase 1.
- **الاختبارات المطلوبة:** `File Upload and Compensation Tests` (قبول JPG/PNG للصور الأربع، رفض PDF للصور الأربع، قبول PDF لـ `CommercialRegistryPdf`, تعويض استبدال مستند `Uploaded` إلى `Uploaded` و`Rejected` إلى `Rejected` دون الاعتماد على `RejectionReason`, ومنع الاستعادة إذا وُجد مستند أحدث).
- **معايير القبول:** فشل الاستبدال لا يكسر المسودة السليمة ولا يعيد مستنداً مرفوضاً كـ `Uploaded`، ولا يمس أي `VerificationSnapshotDocument`.
- **المخاطر وتقليلها:** كسر اختبارات الرفع القديمة التي قد ترفع PDF مكان `IdentityFront` -> فحص وتحديث اختبارات الرفع التي تخالف القرار المعتمد فقط.
- **ما يجب عدم تغييره:** عدم إزالة `.pdf` من `PhysicalStorageOptions.AllowedExtensions` العام.

---

### المرحلة 3: عقود الواجهات والتحقق من اكتمال مسودة الهوية ودورة الحياة (`Identity DTOs, Validation & Lifecycle`)
- **الهدف:** تحديث عقود التعديل والعرض والتحقق من الاكتمال للـ 12 حقلاً والصور الأربع لجميع الأنواع الخمسة.
- **النطاق الوظيفي:** `UpdatePersonalIdentityRequest` بدون `Gender`/`Email`/`AdditionalFields`؛ عدم تقسيم `FullName` القديم آلياً؛ حفظ `SpecializedPayload` للـ `Commercial`/`TransportOffice`/`TransportCompany`؛ إرسال `DraftSubjectType = "PersonalIdentity"` في اللقطة والطلب.
- **المشاريع المتأثرة:** `Hamoola.UserManagement`.
- **الملفات الحالية المتوقع تعديلها:**
  - `UserManagement/Application/Features/Drafts/DTOs/DraftDtos.cs`
  - `UserManagement/APIs/Endpoints/DraftApiEndpoints.cs`
  - `UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs`
- **الاعتماديات:** Phase 1 و Phase 2.
- **الاختبارات المطلوبة:** Unit & API Integration Tests لاكتمال الحقول الـ 12 والصور الـ 4، السماح بـ `ExpiryDate` المنتهية، حفظ `SpecializedPayload` للأنواع التجارية، وحراسة `REJECTED_DOCUMENTS_NOT_REPLACED`.
- **معايير القبول:** منع التقديم عند نقص أي حقل من الـ 12 أو أي صورة من الـ 4؛ تمرير `DraftSubjectType = "PersonalIdentity"` في اللقطة والطلب.
- **المخاطر وتقليلها:** تعطل المسودات القديمة بصيغة `FullName` فقط عند `GET /draft` -> التعامل الآمن مع JSON القديم وعرض `LegacyFullName` للقراءة فقط دون تعديل المسودة آلياً.
- **ما يجب عدم تغييره:** عدم تعديل عقود `StartRegistrationRequest` وعدم إضافة `Gender` أو `Email`.

---

### المرحلة 4: ترقية الهوية الرسمية، فصل الإصدارات، التوافق التاريخي، ومنسّق السائق النهائي (`Promotion, Versions & Driver Guard`)
- **الهدف:** تنفيذ فصل `VerifiedVersion` و`OfficialIdentityVersion`، ومعالجة اعتماد اللقطات القديمة `Submitted` دون تخمين، ومنع ترقية `Driver` إلى `Verified` بالهوية وحدها.
- **النطاق الوظيفي:** تحديث `VerificationPromotionCoordinator`، تنفيذ `IFinalDriverVerificationCoordinator` في `UserManagement`، وتنفيذ **مؤقت (Placeholder)** لـ `IDriverVehicleVerificationStatusReader` في `TransportResources` حتى بناء مسودة المركبة لاحقاً، وربطهما في `Hamoola.API`.
- **ضوابط السلوك المؤقت لـ `IDriverVehicleVerificationStatusReader`:**
  1. **التمييز بين عدم وجود مركبة معتمدة وفشل القراءة:** النتيجة الناجحة `(IsAvailable: true, IsVehicleApproved: false)` تعني عدم وجود مركبة معتمدة، فيبقى السائق `Unverified`؛ أما فشل القراءة/الاتصال فيعيد `(IsAvailable: false)` أو خطأ عابراً **ولا يُفسّر أبداً كرفض للمركبة**.
  2. **إعادة المحاولة:** عند تعذر التنسيق بسبب فشل القراءة، تُسجل العملية لإعادة المحاولة (`PromotionFailed`/`RetryPending`) عبر `VerificationRetryWorker` دون المساس باعتماد الهوية.
  3. **الاستبدال الفعلي لاحقاً:** عند تنفيذ `TransportResources` (`VehicleDraft`)، يُستبدل التنفيذ المؤقت بقراءة حقيقية من `transport_resources` DbContext دون تغيير العقد في `BuildingBlocks`.
- **المشاريع المتأثرة:** `Hamoola.UserManagement`, `Hamoola.TransportResources`, `Hamoola.API`.
- **الملفات الحالية المتوقع تعديلها:**
  - `UserManagement/Infrastructure/Coordinators/VerificationPromotionCoordinator.cs`
  - `UserManagement/Infrastructure/UserManagementModuleExtensions.cs`
  - `TransportResources/ModuleRegistration.cs`
  - `Hamoola.API/Program.cs` (Composition Root)
- **الملفات الجديدة المتوقع إنشاؤها:**
  - `UserManagement/Infrastructure/Coordinators/FinalDriverVerificationCoordinator.cs`
  - `TransportResources/Infrastructure/DriverVehicleVerificationStatusReader.cs` (التنفيذ المؤقت عبر العقد)
- **الاعتماديات:** Phase 1 و Phase 3.
- **الاختبارات المطلوبة:** اختبارات فصل الإصدارات (الحالات A, B, C)، بقاء `Driver` `Unverified` عند `IsVehicleApproved = false`، عدم تفسير `TransientFailure` كرفض وإعادة المحاولة بنجاح، محاكاة `IsVehicleApproved = true` مع الرخصة لترقية السائق، استمرار ترقية الأنواع الأربعة غير السائقين، واعتماد Snapshot قديمة `FullName` دون إنشاء `OfficialIdentityPayload`.
- **معايير القبول:** `Driver` يبقى `Unverified` عند اعتماد الهوية وحدها؛ `VerifiedVersion` لا يزيد في تحديثات الهوية اللاحقة أو عند Retry؛ `OfficialIdentityVersion` يزيد `+1` في كل تحديث هوية معتمد.
- **المخاطر وتقليلها:** نسيان تسجيل العقود في DI -> التحقق باختبار `WebApplicationFactory` عند الإقلاع.
- **ما يجب عدم تغييره:** عدم إنشاء `Shared DB Transaction` وعدم إضافة مراجع مباشرة بين `UserManagement.csproj` و`TransportResources.csproj`.

---

### المرحلة 5: تكامل `Administration` وتوجيه `DraftSubjectType` (`Administration Integration`)
- **الهدف:** استقبال وتخزين وعرض وتوجيه `DraftSubjectType` في `Administration` وفق `AD-030`.
- **النطاق الوظيفي:** حفظ `DraftSubjectType` في `VerificationCase`، وتمريره في `VerificationQueueDto` / `VerificationCaseDetailsDto`، وتوجيه `VerificationDecisionService` و`VerificationRetryWorker` حسب `DraftSubjectType`.
- **المشاريع المتأثرة:** `Hamoola.Administration`.
- **الملفات الحالية المتوقع تعديلها:**
  - `Administration/Infrastructure/Services/VerificationCaseIngestionService.cs`, `VerificationQueueService.cs`, `VerificationDecisionService.cs`
  - `Administration/Infrastructure/Workers/VerificationRetryWorker.cs`
  - `Administration/Application/DTOs/VerificationQueueDto.cs` (والـ DTOs المرتبطة)
- **الاعتماديات:** Phase 1 و Phase 4.
- **الاختبارات المطلوبة:** Integration Tests لوصول `DraftSubjectType = PersonalIdentity`، الرفض والاعتماد، وإعادة المحاولة بعد `PromotionFailed`.
- **معايير القبول:** تخزين وعرض `DraftSubjectType` بدقة في جميع قضايا وطوابير `Administration`.
- **المخاطر وتقليلها:** كسر استعلامات الطابور القديمة -> جعل فلتر `DraftSubjectType` اختيارياً في الاستعلام.
- **ما يجب عدم تغييره:** عدم كتابة `Administration` مباشرة في جداول `user_management`.

---

### المرحلة 6-A و 6-B: الاختبارات الشاملة، التوافق الخلفي، الأمن، والتحقق الحي (`QA, Security & Live Verification`)
- **Phase 6-A (`hamoola_test` المعزولة) — الحالة: `PASS`:** تم تنفيذ فئات الاختبار العشر المعتمدة بالكامل، ونجحت جميع حزم الحل (`421/421`: `152` UserManagement + `42` Administration + `83` Identity + `144` Api.IntegrationTests)، ونجحت اختبارات Migration المعزولة (`hamoola_migration_qa` + `has-pending-model-changes`). راجع: [personal-identity-draft-phase-6a-qa-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-phase-6a-qa-report.md).
- **Gate 3 (نقطة اعتماد مستقلة) — الحالة: `مغلق ومعتمد`:** تم التحقق من أعداد صفوف `hamoola_dev` (`1,739` profiles، `1,080` drafts، `1,431` documents، `684` snapshots، `590` requests، `592` cases)، وأخذ نسخة احتياطية كاملة `pg_dump` (`10,157,834` بايت) خارج المستودع في `C:\Users\shiha\HamoolaBackups\hamoola_dev_2026-11-25_19-21.sql`.
- **Phase 6-B (`hamoola_dev` Live Verification) — الحالة: `PASS`:** طُبقت الهجرتان المعتمدتان (`20261125133355_Phase1PersonalIdentityDraftSchema` و`20261125133359_Phase1PersonalIdentityDraftSubjectType`) بنجاح مع بقاء البيانات التاريخية سليمة (`0` فقدان بيانات، `official_identity_payload = NULL`، `official_identity_version = 0`، `draft_subject_type = NULL`)، ونجحت سيناريوهات Live API الخمسة (حفظ 12 حقلاً + 4 صور ورفض PDF، التقديم، اعتماد `Individual` -> `Verified`، بقاء `Driver` -> `Unverified`، وقراءة القضايا التاريخية). راجع: [personal-identity-draft-phase-6b-live-verification-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-phase-6b-live-verification-report.md).
- **الاعتماديات:** Phases 1–5.
- **معايير القبول:** مستوفاة بالكامل (`Phase 6-A = PASS` + `Gate 3` + `Phase 6-B = PASS`).

---

## 3. خطة حماية البيانات والتوافق مع البيانات القديمة

1. **قاعدة ذهبية:** لا حذف لأي سجل، لا تقسيم آلي لـ `FullName`, لا تعديل على `VerificationSnapshot` أو `SnapshotSha256`, ولا إسقاط لأي اعتماد تاريخي.
2. **معالجة الحالات الست:**
   - `Draft` القديمة (`FullName` فقط): تبقى محفوظة؛ عند العرض تظهر الأجزاء الأربعة فارغة مع عرض `LegacyFullName` للقراءة فقط، ويُمنع `Submit` حتى استكمال الحقول الـ 12 والصور الـ 4.
   - `Submitted` القديمة: تستكمل دورتها على لقطتها المجمدة دون إعادة فتح؛ إذا رُفضت تعود `ActionRequired` وتُلزم بالنموذج الجديد، وإذا قُبلت يُحفظ `UserProfile.FullName` + `IsIdentityApproved = true` + `ApprovedIdentitySnapshotId` مع إبقاء `OfficialIdentityPayload = null` و`OfficialIdentityVersion = 0`.
   - `ActionRequired` / `Rejected` القديمة: تبقى كما هي ويُلزم المستخدم بالنموذج الجديد قبل إعادة التقديم.
   - `Approved` القديمة: تبقى الهوية الرسمية المعتمدة والأهلية `Verified` سليمة؛ وعند أي تعديل جديد يبدأه المستخدم يلتزم بالنموذج الجديد.
   - `Frozen` القديمة: تبقى مجمدةً (`AD-025`)؛ وعند الاستئناف تعود `Draft` ويُلزم بالنموذج الجديد قبل التقديم.
   - `Snapshots` التاريخية: جامدة (`Read-Only`) لا تُمس إطلاقاً.

---

## 4. استراتيجية الاختبارات وقواعد العزل

- **عزل قواعد البيانات:** جميع الاختبارات الآلية (`Unit`, `Integration`, `API`, `Migration`, `Backward Compatibility`, `Idempotency`, `Crash Recovery`, `Compensation`, `Authorization/IDOR`) تُنفذ حصراً ضد **`hamoola_test`** أو قواعد معزولة عبر `PostgreSqlHamoolaWebApplicationFactory`، ويُمنع وُجوباً اتصال أي اختبار بـ `hamoola_dev`.
- **تغطية الفئات العشر:**
  1. **Unit Tests:** `PersonalIdentityPayload`, `VerifiedVersion`/`OfficialIdentityVersion`, قواعد امتدادات `DocumentType`.
  2. **Integration Tests:** التكامل بين `UserManagement`, `Administration`, و`TransportResources` عبر `BuildingBlocks`.
  3. **API Tests:** `PUT /draft/identity`, `POST /draft/documents` (رفض PDF للصور الأربع), `POST /draft/submit`, `GET /draft`.
  4. **Migration Tests:** تطبيق Migrations الجديدة على نسخة من `hamoola_test` تحوي صفوفاً قديمة بـ `FullName` فقط.
  5. **Backward Compatibility Tests:** الحالات الست للمسودات القديمة (بما فيها `Submitted` قديمة تُعتمد ولا تنشئ `OfficialIdentityPayload`).
  6. **Idempotency Tests:** إعادة استدعاء الترقية والتنسيق النهائي (`Retry`/`Restart`) دون زيادة مكررة في `VerifiedVersion` أو `OfficialIdentityVersion`.
  7. **Crash Recovery Tests:** توقف الخادم بعد `DatabaseCommitted` أثناء الاستبدال، واستعادة `DocumentUploadRecoveryWorker`.
  8. **File Upload & Compensation Tests:** تعويض `Uploaded` -> `Uploaded` و`Rejected` -> `Rejected` عبر `ReplacedDocumentPreviousStatus`, ومنع الاستعادة عند وجود وثيقة أحدث.
  9. **Authorization & IDOR Tests:** منع وصول مستخدم لمسودة/مستند مستخدم آخر، وقصر بث اللقطات على المراجع.
  10. **End-to-End Tests:** المسار الكامل للأنواع الأربعة غير السائقين (`Verified`) + مسار `Driver` (اعتماد الهوية يُبقي السائق `Unverified` حتى اعتماد الرخصة والمركبة).

---

## 5. خطة التراجع والاستعادة (Rollback & Recovery Plan)

1. **قبل تطبيق أي Migration على `hamoola_dev`:**
   - التحقق من أعداد الصفوف في `user_profiles`, `user_profile_drafts`, `profile_documents`, `verification_snapshots`, `verification_requests`, `verification_cases`.
   - أخذ نسخة احتياطية كاملة (`pg_dump`) لقاعدة `hamoola_dev` في ملف مؤرخ قبل التنفيذ.
2. **التراجع المميز حسب حالة البيانات (يحظر فقد البيانات الجديدة أو التاريخية):**
   - **أ) التراجع قبل استخدام الأعمدة الجديدة (Pre-Traffic Rollback):** إذا فشل النشر قبل كتابة أي قيم جديدة في الأعمدة المضافة، يمكن التراجع الآمن عبر `dotnet ef database update <PreviousMigration>` دون أي فقد للبيانات القديمة.
   - **ب) التراجع بعد كتابة بيانات جديدة في الأعمدة المضافة (Post-Write Rollback):** **يُمنع إسقاط الأعمدة عبر `Down Migration`** لأن `DROP COLUMN` يتلف بيانات جديدة مطلوبة (`OfficialIdentityPayload`, `ReplacedDocumentPreviousStatus`, `DraftSubjectType`)؛ بل يُنفذ تراجع برمجي للتطبيق (Application Rollback / Feature Freeze) أو استعادة كاملة من `pg_dump` عند الضرورة.
   - **ج) التراجع بعد اعتماد هويات مهيكلة جديدة (`OfficialIdentityPayload` / `OfficialIdentityVersion`):** الإبقاء على الأعمدة الجديدة وبيانات `UserProfile` المعتمدة دون إسقاطها، والاكتفاء بتراجع التطبيق فقط أو استعادة `pg_dump` في حال التراجع الكامل.
   - **د) التراجع بعد إنشاء `VerificationSnapshot` جديدة:** يُحظر حذف أي `VerificationSnapshot` أو `VerificationSnapshotDocument` أو ملف فيزيائي مُرقّى؛ تبقى السجلات والملفات محفوظة بالكامل وفق `AD-026` و`AD-029`.
   - **هـ) الاستعادة من `Backup` عند الضرورة:** في حال وجود عطل بنيوي غير قابل للمعالجة الموضعية في `hamoola_dev`، تُستعاد قاعدة البيانات بالكامل من نسخة `pg_dump` المأخوذة في `Gate 3`.

