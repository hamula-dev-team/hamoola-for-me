# تقرير تنفيذ Phase 3 — عقود الهوية، الجاهزية، ودورة الحياة (`Personal Identity Draft — Phase 3 Report`)

**تاريخ التقرير:** 2026-11-25  
**الحالة النهائية:** **`PHASE 3 COMPLETED`**

---

## 1. ملخص التنفيذ
تم تنفيذ نطاق `Phase 3` بالكامل وفق خطة التنفيذ المعتمدة [personal-identity-draft-implementation-plan.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-implementation-plan.md) والتصميم التفصيلي [personal-identity-draft-backend-design.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-backend-design.md):
- استبدال `UpdateCommonIdentityRequest` بـ `UpdatePersonalIdentityRequest` المحتوي على الحقول الاثني عشر المعتمدة حصراً (`FirstName` .. `DateOfBirth`) دون `Gender` أو `Email` أو `AdditionalFields` أو `FullName`.
- تطبيق قواعد Readiness لإلزام الحقول الـ 12 والصور الأربع (`PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`) لجميع أنواع الحسابات الخمسة، مع الفصل التام بين الحفظ الجزئي للمسودة والجاهزية والتقديم.
- تمرير `DraftSubjectType.PersonalIdentity` في `VerificationSnapshot` و`VerificationRequest` و`VerificationCaseIngestionRequest` (بما فيها `VerificationCaseIngestionRetryWorker`).
- الحفاظ على `SpecializedPayload` لأنواع `Commercial`, `TransportOffice`, `TransportCompany`، والحفاظ على `AccountType` كمصدر وحيد للحقيقة، وعدم تقسيم `FullName` القديم آلياً.

---

## 2. الملفات الجديدة والمعدلة

### ملفات معدلة (Production)
- [DraftDtos.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Drafts/DTOs/DraftDtos.cs)
- [IUserProfileDraftService.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Application/Interfaces/IUserProfileDraftService.cs)
- [DraftApiEndpoints.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/DraftApiEndpoints.cs)
- [UserProfileDraftService.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs)
- [VerificationCaseIngestionRetryWorker.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/VerificationCaseIngestionRetryWorker.cs)

### ملفات جديدة ومعدلة (Tests)
- **جديد:** [Phase3PersonalIdentityDraftTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Phase3/Phase3PersonalIdentityDraftTests.cs)
- **محدّثة لتوافق الحقول الـ 12 والصور الـ 4:**
  - [UserProfileDraftServiceTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Drafts/UserProfileDraftServiceTests.cs)
  - [Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Phase7/Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs)
  - [DraftApiIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/UserManagement/DraftApiIntegrationTests.cs)
  - [DraftPhase5LiveVerificationIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/UserManagement/DraftPhase5LiveVerificationIntegrationTests.cs)
  - [AdministrationPhase6LiveVerificationIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Administration/AdministrationPhase6LiveVerificationIntegrationTests.cs)
  - [Phase71CriticalRecoveryGapsTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase7/Phase71CriticalRecoveryGapsTests.cs)
  - [Phase7ConcurrencyAndRestartIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase7/Phase7ConcurrencyAndRestartIntegrationTests.cs)
  - [Phase7SecurityAndInputValidationIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase7/Phase7SecurityAndInputValidationIntegrationTests.cs)
  - [Phase8RejectedDocumentGuardIntegrationTests.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase8/Phase8RejectedDocumentGuardIntegrationTests.cs)

---

## 3. تفاصيل DTOs والحقول الاثني عشر
- `UpdatePersonalIdentityRequest` يضم `ExpectedEditVersion` + الحقول الـ 12 فقط:
  `FirstName`, `FatherName`, `GrandfatherName`, `FamilyName`, `IdentityType` (`NationalIdCard`), `Nationality` (`Yemeni`), `NationalId`, `IssuingAuthority`, `IssueDate`, `ExpiryDate`, `PlaceOfBirth`, `DateOfBirth`.
- لا يحتوي `Gender` أو `Email` أو `AdditionalFields` أو `FullName` كحقل إدخال.
- التواريخ ميلادية (`DateOnly` بصيغة `yyyy-MM-dd`)؛ و`NationalId` إلزامي عند الجاهزية دون تحقق Backend من الطول أو الصيغة (مسؤولية Flutter).

---

## 4. قواعد Readiness
- تتحقق `ValidateReadinessAsync` من اكتمال الحقول الـ 12 ومن وجود الصور الأربع (`PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`) لجميع أنواع الحسابات الخمسة، بالإضافة إلى المستندات التخصصية لـ `Commercial`, `TransportOffice`, `TransportCompany`.
- يُسمح بحفظ المسودة جزئياً عبر `PUT /api/user-management/profiles/me/draft/identity` بينما يُمنع التقديم (`400 DRAFT_NOT_READY`) عند نقص أي حقل أو صورة، كما يُسمح بـ `ExpiryDate` المنتهية للمراجعة الإدارية.

---

## 5. تفاصيل Lifecycle
- مسودة هوية مشتركة واحدة (`1:1` مع `UserProfile`) مع زيادة `EditVersion` عند كل تعديل، وحفظ دون المساس بالبيانات الرسمية في `UserProfile`.
- عند `SubmitDraftAsync`: تُنشأ `VerificationSnapshot` جامدة (`Read-Only`) و`VerificationRequest` و`VerificationCaseIngestionRequest` بقيمة `DraftSubjectType.PersonalIdentity`.
- التعديل اللاحق بعد الرفض يعيد استخدام نفس المسودة بلا حد أقصى دون تعديل أي لقطة سابقة.
- `DraftInactivityWorker` يجمد المسودات غير النشطة بعد 90 يوماً فقط إذا سبق تعديلها (`EditVersion > 1` أو وجود payload)، ولا يجمد المسودة الفارغة قبل أول تعديل محفوظ.

---

## 6. معالجة المسودات التاريخية
- لا يُحذف `FullName` القديم ولا يُقسّم آلياً إلى أجزاء الاسم الأربعة.
- المسودات القديمة بصيغة `FullName` فقط تواصل العرض في `GET /draft` دون عطل، وعند Readiness يُطلب استكمال الأجزاء الأربعة والحقول الـ 12 والصور الـ 4.
- لم تُعدّل آلية ترقية `UserProfile` في `VerificationPromotionCoordinator` (محجوزة لـ `Phase 4`).

---

## 7. الحفاظ على `SpecializedPayload`
- عند تحديث الهوية الشخصية في `UpdatePersonalIdentityAsync`، يظل `draft.SpecializedPayload` محفوظاً دون مساس لأنواع `Commercial`, `TransportOffice`, `TransportCompany`.
- يظل `UserProfile.AccountType` المصدر الوحيد للحقيقة وفق `AD-027`.

---

## 8–9. نتائج Build والاختبارات

| الحزمة | الناجح | الفاشل | المتخطى | الإجمالي |
|---|---:|---:|---:|---:|
| **Solution Build (`Hamoola.slnx`)** | **نجح (`0 Errors`)** | — | — | — |
| **`Hamoola.UserManagement.Tests`** (تشمل 10 اختبارات جديدة في `Phase3PersonalIdentityDraftTests`) | **147** | **0** | **0** | **147** |
| **`Hamoola.Administration.Tests`** | **36** | **0** | **0** | **36** |
| **`Hamoola.Identity.Tests`** | **83** | **0** | **0** | **83** |
| **`Hamoola.Api.IntegrationTests`** | **135** | **0** | **0** | **135** |

---

## 10–13. قواعد البيانات، الاختلافات، والضوابط
- **قواعد البيانات التي تم الاتصال بها:** `hamoola_unit_tests` (`localhost:5434`) لاختبارات `UserManagement.Tests` و`hamoola_test` (`localhost:5434`) لاختبارات `Api.IntegrationTests`.
- **تأكيد `hamoola_dev`:** لم يتم الاتصال بـ `hamoola_dev` مطلقاً ولم تُطبّق عليها أي Migration.
- **اختلافات/مخاطر/اختبارات غير مكتملة:** لا توجد؛ تم تحديث اختبارات التكامل والوحدات القائمة لتتوافق مع الحقول الـ 12 والصور الـ 4 المعتمدة.
- **تأكيد Git:** لم يُنفّذ أي `commit` أو `push` أو `merge`، ولم تبدأ `Phase 4`.

**`PHASE 3 COMPLETED`**

