# التصميم التفصيلي لـ Backend لمسودة الهوية الشخصية (`Personal Identity Draft — Backend Detailed Design`)

**تاريخ التصميم:** 2026-11-25  
**الحالة:** النسخة المغلقة نهائياً للمراجعة والاعتماد (تحليل وتصميم فقط — بدون أي تنفيذ برمجي أو تعديل على قاعدة البيانات)  
**النطاق:** `UserManagement` (المالك)، `BuildingBlocks` (العقود والتخزين)، `Administration` (المراجعة والقرارات)، `TransportResources` (عبر عقود القراءة والتنسيق فقط)، `Hamoola.API` (Composition Root)  
**المراجع الملزمة:** `AD-013`–`AD-030` (بما فيها ملحق `AD-028`) و[personal-identity-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-requirements.md)

---

## A. نموذج النطاق (Domain Model)

### 1. الـ Enums والقيم المعتمدة والمقترحة
| النوع | القيم | الحالة |
|---|---|---|
| `IdentityDocumentType` | `NationalIdCard` (الوحيدة المعتمدة حالياً) | **مقترح** |
| `NationalityCode` | `Yemeni` (الوحيدة المعتمدة حالياً) | **مقترح** |
| `ProfileDocumentType` | `PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie` (الصور الأربع الإلزامية للهوية) | **موجود** في `ProfileVerification.cs:11-14` |
| `DraftSubjectType` | `PersonalIdentity`, `DriverLicense`, `VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer` | **مقترح** (موحد عبر `UserManagement`, `BuildingBlocks`, `Administration`) |

### 2. الكيانات وكائنات القيم (Entities & Value Objects)

1. **`PersonalIdentityPayload` (Value Object / JSON Model — مقترح بديلاً لحقول الهوية القديمة في `CommonIdentityPayload`):**
   - **المسؤولية:** تمثيل الحقول الـ 12 الإلزامية للهوية الشخصية بدقة: `FirstName`, `FatherName`, `GrandfatherName`, `FamilyName`, `IdentityType` (`NationalIdCard`), `Nationality` (`Yemeni`), `NationalId`, `IssuingAuthority`, `IssueDate`, `ExpiryDate`, `PlaceOfBirth`, `DateOfBirth`.
   - **القواعد:** لا يحتوي `Gender` ولا `Email` ولا `AdditionalFields`. يُشتق `FullName` للعرض من الأجزاء الأربعة دون استبدالها أو تقسيم `FullName` القديم آلياً.

2. **`UserProfileDraft` (موجود — `user_profile_drafts`):**
   - **المسؤولية:** المسودة المستمرة الوحيدة (`1:1` مع `UserProfile`) لبيانات الهوية الشخصية المشتركة بين الأنواع الخمسة (`AD-028`).
   - **حالتها ودورة حياتها:** `Draft`, `Frozen`, `Submitted`, `ActionRequired`, `Approved`؛ مع `EditVersion` (`int` concurrency token).
   - **مسار `SpecializedPayload`:**
     - لـ `Commercial`, `TransportOffice`, `TransportCompany`: يستمر الحفاظ التام على `SpecializedPayload` داخل `UserProfileDraft` دون حذفه أو الكتابة فوقه عند تعديل أو اعتماد الهوية المشتركة.
     - لـ `Driver`: **لن يستخدم `SpecializedPayload`** لتخزين بيانات الرخصة أو المركبة بعد تفعيل المسودات المستقلة (`DriverLicenseDraft` في `UserManagement` و`VehicleDraft` في `TransportResources`).

3. **`UserProfile` (موجود — `user_profiles`):**
   - **المسؤولية:** الملف الرسمي المعتمد للمستخدم (`AccountType` كمصدر وحيد للحقيقة `AD-027`).
   - **خصائص التتبع والإصدارات المعتمدة (`AD-013`):**
     - `VerificationStatus` (`Unverified` / `Verified`), `ApprovedAtUtc`.
     - **`VerifiedVersion` (`int`, موجود — معتمد نهائياً كإصدار الاعتماد النهائي لأهلية المستخدم أو السائق):** يزيد إلى `1` عند أول اعتماد نهائي فقط، ولا يزيد لمجرد تحديث الهوية لاحقاً.
     - **`OfficialIdentityVersion` (`int`, مقترح ومعتمد نهائياً كإصدار بيانات الهوية الشخصية الرسمية المعتمدة):** يبدأ من `0`، ويصبح `1` عند أول اعتماد لهوية مهيكلة مكتملة، ويزيد (`++`) عند اعتماد كل تحديث لاحق للهوية الشخصية دون المساس بـ `VerifiedVersion`.
     - `IsIdentityApproved` (`bool`) + `ApprovedIdentitySnapshotId` (`Guid?`) + `OfficialIdentityPayload` (`jsonb`, nullable — يكون `null` في حالة الاعتماد التاريخي القديم غير المهيكل).

4. **`DocumentUploadOperation` (موجود — `document_upload_operations`):**
   - **تعديل معتمد تصميمياً:** إضافة حقل **`ReplacedDocumentPreviousStatus`** (`string?`, `MaxLength(50)`) لحفظ الحالة الأصلية الدقيقة للمستند قبل تحويله إلى `Superseded` ضمن معاملة `DatabaseCommitted`.

5. **مواضع `DraftSubjectType` الموحدة (الكيانات والعقود الأربعة المعتمدة):**
   - يوجد الحقل **فقط** في: `VerificationSnapshot` (`UserManagement`), `VerificationRequest` (`UserManagement`), `VerificationCaseIngestionRequest` (`BuildingBlocks`), و`VerificationCase` (`Administration`).
   - لا يُضاف إلى `UserProfileDraft`, `ProfileDocument`, أو `DocumentUploadOperation` لعدم الحاجة. *(انظر الجدول الموحد في القسم `F.2`).*

---

## B. تصميم قاعدة البيانات (Database Design — Schema `user_management` و `administration`)

| الجدول (والمخطط) | العلاقة والقيود | التغييرات التصميمية (بدون Migration الآن) |
|---|---|---|
| `user_management.user_profiles` | `UNIQUE(user_id)` | إضافة `official_identity_payload` (`jsonb`, nullable) + `official_identity_version` (`integer`, default `0`) + `is_identity_approved` (`boolean`, default `false`) + `approved_identity_snapshot_id` (`uuid`, nullable). الإبقاء على `verified_version` (`integer`, default `0`) للأهلية النهائية. |
| `user_management.user_profile_drafts` | `1:1` مع `user_profiles` (`UNIQUE(user_profile_id)`), `edit_version` (`ConcurrencyToken`) | الإبقاء على البنية الحالية (`common_identity_payload` + `specialized_payload` للأنواع التجارية والمكاتب والشركات). |
| `user_management.profile_documents` | `UNIQUE(user_profile_id, document_type) WHERE document_status != 'Superseded'` | الإبقاء عليه كما هو. |
| `user_management.document_upload_operations` | `7` حالات `AD-020` | **إضافة معتمدة تصميمياً:** `replaced_document_previous_status` (`varchar(50)`, nullable). |
| `user_management.verification_snapshots` | `1:N` مع `user_profiles`، جامدة | إضافة `draft_subject_type` (`varchar(50)`, not null, default `'PersonalIdentity'`). |
| `user_management.verification_requests` | `1:1` مع `verification_snapshots` | إضافة `draft_subject_type` (`varchar(50)`, not null, default `'PersonalIdentity'`). |
| `administration.verification_cases` | `UNIQUE(verification_request_id)` | إضافة `draft_subject_type` (`varchar(50)`, not null, default `'PersonalIdentity'`). |

---

## C. دورة حياة المسودة والتعديل بعد الاعتماد + سياسة المسودات القديمة

```mermaid
stateDiagram-v2
    [*] --> Draft : "GET /draft (EnsureDraftExists, EditVersion=1)"
    Draft --> Draft : "Save Identity / Upload / Replace Docs (EditVersion++)"
    Draft --> Frozen : "DraftInactivityWorker (90 days idle)"
    Frozen --> Draft : "POST /draft/resume (EditVersion++)"
    Draft --> Submitted : "POST /draft/submit (12 Fields + 4 Images + No Rejected)"
    ActionRequired --> Submitted : "POST /draft/submit (After replacing Rejected docs)"
    Approved --> Approved : "Edit Identity / Replace Doc (EditVersion++; Official stays intact)"
    Approved --> Submitted : "POST /draft/submit (Creates Snapshot #N+1; Profile stays Verified)"
    Submitted --> ActionRequired : "Administration Reject (Target docs -> Rejected; Prior Official stays Verified)"
    Submitted --> Approved : "Administration Approve (Update OfficialIdentity & OfficialIdentityVersion++; Evaluate Driver)"
```

### 1. تعديل الهوية بعد الاعتماد (`AD-013` + ملحق `AD-028`)
- يبدأ المستخدم المعتمد التعديل على **نفس `UserProfileDraft`** (لا تُنشأ مسودة ثانية).
- تظل `OfficialIdentityPayload`, `OfficialIdentityVersion`, و`VerificationStatus = "Verified"` سارية أثناء التحرير والمراجعة والرفض.
- عند إعادة التقديم تُنشأ `VerificationSnapshot` جديدة (`SubmissionNumber = N+1`) دون المساس بالسابقة.
- عند الموافقة الجديدة تُحدّث `OfficialIdentityPayload` و`ApprovedIdentitySnapshotId` وتزيد `OfficialIdentityVersion++` **دون زيادة `VerifiedVersion`**، وعند الرفض تعود المسودة `ActionRequired` مع بقاء الهوية الرسمية القديمة سارية.

### 2. سياسة الانتقال التصميمية للمسودات القديمة في `hamoola_dev` (`FullName` فقط) واللقطات التاريخية
**القواعد المعتمدة:** الحفاظ على البيانات القديمة وعدم حذفها؛ عدم تقسيم `FullName` آلياً أو تخمين أجزائه؛ الاحتفاظ بـ `FullName` القديم؛ عدم تعديل الهوية الرسمية المعتمدة أو الـ Snapshots التاريخية؛ وعدم تنفيذ أي ترحيل حالياً.

| حالة المسودة القديمة | السلوك التصميمي أثناء الانتقال |
| :--- | :--- |
| **1. غير المقدمة (`Draft`)** | تبقى ببياناتها القديمة دون حذف؛ وعند التقديم يُطلب من المستخدم استكمال الأجزاء الأربعة والحقول الـ 12 والصور الـ 4. |
| **2. المقدمة وتنتظر قرار الإدارة (`Submitted`)** | **تستمر في دورة المراجعة على `VerificationSnapshot` التاريخية المجمدة كما هي** دون إلغاء أو إعادة فتح تلقائي، وتبقى `SnapshotDataPayload` و`SnapshotSha256` كما هما:<br>- **إذا رفضتها الإدارة:** تعود `ActionRequired` ويلزم المستخدم باستكمال الحقول الـ 12 والصور الـ 4 قبل إعادة التقديم.<br>- **إذا وافقت الإدارة عليها:** **لا تُنشأ `OfficialIdentityPayload` مهيكلة عن طريق تخمين أو تقسيم `FullName`**؛ بل يُثبّت الاعتماد التاريخي بـ `UserProfile.FullName` من اللقطة، و`IsIdentityApproved = true`, و`ApprovedIdentitySnapshotId = legacySnapshot.Id`، مع بقاء `OfficialIdentityPayload = null` و`OfficialIdentityVersion = 0` (دلالةً على اعتماد لقطة تاريخية قديمة دون هوية مهيكلة مكتملة بعد). وللأنواع غير السائقين يكتمل الاعتماد كالمعتاد (`VerificationStatus = "Verified"`, `VerifiedVersion = 1`) دون إسقاط أو حرمان من الأهلية؛ ويظل المستخدم مطالباً باستكمال الحقول الجديدة عند أي تعديل أو تقديم جديد لاحقاً. |
| **3. المرفوضة أو `ActionRequired`** | تبقى `ActionRequired`؛ ويُطلب استكمال الحقول الـ 12 والصور الـ 4 قبل إعادة التقديم. |
| **4. المعتمدة (`Approved`)** | تبقى الهوية الرسمية المعتمدة وأهلية المستخدم (`Verified`) سليمة دون إسقاط؛ وعند أي تحديث جديد يبدأه المستخدم يلتزم بالحقول الـ 12 والصور الـ 4. |
| **5. المجمدة (`Frozen`)** | تبقى مجمدةً دون حذف (`AD-025`)؛ وعند استئنافها تتحول إلى `Draft` ويُطلب استكمال الحقول الـ 12 والصور الـ 4 قبل التقديم. |
| **6. `VerificationSnapshot` التاريخية** | تبقى جامدة ومحمية (`Read-Only`) كما التُقطت بالضبط. |

#### التمييز الصريح بين المفاهيم الثلاثة بعد الانتقال:
1. **اعتماد Snapshot تاريخية قديمة:** `IsIdentityApproved == true` + `ApprovedIdentitySnapshotId != null` + `OfficialIdentityPayload == null` (`OfficialIdentityVersion == 0`).
2. **وجود هوية رسمية مهيكلة مكتملة وفق النموذج الجديد:** `IsIdentityApproved == true` + `OfficialIdentityPayload != null` (`OfficialIdentityVersion >= 1`).
3. **أهلية المستخدم أو السائق النهائية:** `VerificationStatus == "Verified"` (`VerifiedVersion >= 1`) — لا تسقط لمجرد الانتقال التقني لبيانات معتمدة تاريخياً.

---

## D. تخزين المستندات والرفع والاستبدال والتعويض (`AD-017`, `AD-018`, `AD-020`, `AD-029`)

### 1. التحقق من صيغ الملفات بحسب `DocumentType` (القرار المعتمد)
- **صور الهوية الشخصية الأربع (`PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`):** مسموحة **حصراً** بصيغ `.jpg`, `.jpeg`, `.png` (وصيغة `.pdf` ممنوعة قطعاً لهذه الصور الأربع).
- **بقية المستندات:** تخضع لقواعد أنواعها الخاصة ويمكنها قبول `.pdf` وفق متطلباتها، وتبقى `.pdf` في `PhysicalStorageOptions.AllowedExtensions` على المستوى العام بينما يُفرض تقييد الصور الأربع عند مستوى `DocumentType`.

### 2. آلية `ReplacedDocumentPreviousStatus` والتعويض الدقيق (`DocumentUploadCoordinator`)
1. **حفظ الحالة الأصلية:** في معاملة `DatabaseCommitted`، وقبل تحويل `replacedDoc.DocumentStatus = "Superseded"`، يُسجل `op.ReplacedDocumentPreviousStatus = replacedDoc.DocumentStatus;` (`"Uploaded"`, `"Rejected"`, أو أي حالة مسموحة).
2. **تفعيل الجديد:** يصبح `newDoc` نشطاً (`"Uploaded"`) **فقط** عند الوصول إلى `Completed` بعد نجاح النقل الفيزيائي والتحقق من `SHA-256`.
3. **التعويض عند `Compensated` (بما في ذلك بعد `Restart` و`Retry`):**
   - يُنفذ `CompensateCommittedDatabaseAsync` بعد التحقق من: (أ) ألا يكون `newDoc` مرتبطاً بأي `VerificationSnapshotDocument` (ولا تُحذف أو تُعدّل أي وثيقة مرتبطة بلقطة تاريخية)، و(ب) **عدم وجود مستند أحدث نشط** لنفس `(UserProfileId, DocumentType)` (`id != op.TargetDocumentId AND document_status != 'Superseded'`) يمنع الاستعادة.
   - يستعيد `oldDoc.DocumentStatus = op.ReplacedDocumentPreviousStatus!` بدقة تامة **دون الاعتماد على `RejectionReason` لاستنتاج الحالة**، مع إبقاء `oldDoc.RejectionReason` كما هو.
   - لا يُنقص `EditVersion` عند التعويض؛ وإذا عادت الحالة إلى `Rejected` يستمر منع التقديم (`409 REJECTED_DOCUMENTS_NOT_REPLACED`)، وإذا عادت إلى `Uploaded` تعود المسودة سليمة وقابلة للتقديم أو إعادة محاولة الاستبدال.

---

## E. واجهات البرمجة والـ DTOs المقترحة (APIs & DTOs)

- **واجهات المستخدم (`/api/user-management/profiles/me/draft`):** `GET /draft`, `PUT /draft/identity` (`UpdatePersonalIdentityRequest` بالـ 12 حقلاً بدون `Gender`/`Email`/`AdditionalFields`), `POST /draft/resume`, `GET /draft/readiness`, `POST /draft/documents`, `PUT /draft/documents/{documentId}`, `DELETE /draft/documents/{documentId}`, `GET /draft/documents/{documentId}/stream`, `POST /draft/submit`.
- *(تبقى `PUT /draft/specialized` لـ `Commercial`, `TransportOffice`, `TransportCompany` فقط).*

---

## F. اتجاه الاعتماد بين الموديولات، جدول `DraftSubjectType`، والإصدارات (`AD-030`)

### 1. اتجاه الاعتماد بين المشاريع (Project References & Composition Root)

```mermaid
flowchart LR
    API["Hamoola.API (Composition Root)<br/>يربط العقود بالتنفيذات في DI"] --> UM["Hamoola.UserManagement<br/>ينفذ: IFinalDriverVerificationCoordinator<br/>IVerificationPromotionCoordinator<br/>IDraftActionRequiredCoordinator"]
    API --> TR["Hamoola.TransportResources<br/>ينفذ: IDriverVehicleVerificationStatusReader"]
    API --> ADM["Hamoola.Administration<br/>ينفذ: IVerificationCaseIngestionService"]
    UM --> BB["Hamoola.BuildingBlocks<br/>(عقود مجردة فقط — Contracts)"]
    TR --> BB
    ADM --> BB
```

- لا توجد أي مراجع مباشرة بين `UserManagement` و`TransportResources` و`Administration` (كلها تشير إلى `Hamoola.BuildingBlocks.csproj` فقط، و`Hamoola.API.csproj` هو Composition Root).

### 2. الجدول الموحد لمواضع `DraftSubjectType` وتدفقه
القيم المعتمدة: `PersonalIdentity`, `DriverLicense`, `VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer`.

| الموضع (الكيان / العقد) | الموديول المالك | مصدر القيمة | الجهة المستهلكة والغرض |
|---|---|---|---|
| `VerificationSnapshot.DraftSubjectType` | `UserManagement` *(ومثيله في `TransportResources` للمركبات)* | `UserProfileDraftService` عند `SubmitDraftAsync` (`PersonalIdentity`) | حفظ نوع اللقطة التاريخية دون استنتاجه من البيانات؛ يستهلكه منسق الترقية والتدقيق التاريخي. |
| `VerificationRequest.DraftSubjectType` | `UserManagement` | يُنسخ ذرياً من `VerificationSnapshot.DraftSubjectType` عند إنشاء الطلب | يستهلكه `IVerificationCaseIngestionService` و`VerificationCaseIngestionRetryWorker` و`VerificationPromotionCoordinator` و`IDraftActionRequiredCoordinator`. |
| `VerificationCaseIngestionRequest.DraftSubjectType` | `BuildingBlocks` (Contract DTO) | يُمرّر من `VerificationRequest.DraftSubjectType` (أو طلب المركبة في `TransportResources`) | ينقل نوع المراجعة من الموديول المالك إلى `Administration` عبر `AD-030`. |
| `VerificationCase.DraftSubjectType` | `Administration` | يُحفظ مباشرة من `VerificationCaseIngestionRequest.DraftSubjectType` عند استقبال القضية | يستهلكه طابور الإدارة (`VerificationQueueService`) و`VerificationDecisionService` و`VerificationRetryWorker` لتوجيه الاعتماد/الرفض للمنسق الصحيح ومنع الخلط. |

### 3. تعريف وجدول حالات `VerifiedVersion` و`OfficialIdentityVersion`

- **`VerifiedVersion`:** يمثل إصدار الاعتماد النهائي لأهلية المستخدم أو السائق (`0` قبل الاعتماد، `1` عند أول اعتماد نهائي).
- **`OfficialIdentityVersion`:** يمثل إصدار بيانات الهوية الشخصية الرسمية المهيكلة المعتمدة (`0` قبل الاعتماد أو عند اعتماد Snapshot قديمة بـ `FullName` فقط، `1` عند أول اعتماد لهوية مهيكلة مكتملة، ويزيد `+1` عند كل تحديث لاحق معتمد للهوية).

| السيناريو / الحالة | `VerificationStatus` | `VerifiedVersion` | `OfficialIdentityVersion` | شرط Idempotency ومنع التكرار |
|---|---|---|---|---|
| **الحالة A1:** أول اعتماد نهائي للسائق (`Identity` المهيكلة + `License` + `Vehicle` معتمدة جميعها لأول مرة) | `Unverified` -> `Verified` | `0` -> **`1`** | `1` *(مُثبتة عند اعتماد مسودة الهوية المهيكلة)* | تحديث ذري شرطي `WHERE verification_status != 'Verified'` في منسق السائق النهائي. |
| **الحالة A2:** اعتماد الهوية المهيكلة لسائق غير مكتمل بعد (`License` أو `Vehicle` غير معتمدة) | يبقى `Unverified` | يبقى `0` | `0` -> **`1`** | `WHERE request_status != 'Approved'` + `ApprovedIdentitySnapshotId != newSnapshotId`. |
| **الحالة A3:** أول اعتماد لهوية مهيكلة لغير السائق (`Individual`, `Commercial`, `TransportOffice`, `TransportCompany`) | `Unverified` -> `Verified` | `0` -> **`1`** | `0` -> **`1`** | `WHERE request_status != 'Approved'` و`WHERE verification_status != 'Verified'`. |
| **الحالة B:** اعتماد تحديث لاحق للهوية لمستخدم/سائق `Verified` بالفعل | يبقى **`Verified`** | **لا يزيد** (يبقى `1`) | يزيد **`+1`** | `WHERE request_status != 'Approved'` + `ApprovedIdentitySnapshotId != newSnapshotId`. |
| **اعتماد `Snapshot` قديمة (`Submitted` بـ `FullName` فقط)** | `Verified` (لغير السائق أو عند اكتمال السائق) | `0` -> `1` (عند أول اعتماد نهائي) | **يبقى `0`** (`OfficialIdentityPayload = null`) | `WHERE request_status != 'Approved'` (دون تخمين أو تقسيم `FullName`). |
| **الحالة C:** إعادة المحاولة (`Retry` / `Restart`) لنفس قرار الاعتماد | لا يتغير | **لا يزيد** | **لا يزيد** | فحص `vRequest.RequestStatus == "Approved"` + التحديثات الذرية الشرطية أعلاه. |

---

## G. الصلاحيات والأمن (Authorization & Security)

- المسودة والوثائق النشطة محصورة بصاحب الحساب (`sub`/`NameIdentifier` == `UserProfile.UserId`) لمنع IDOR؛ ومستندات اللقطات محصورة بـ `VerificationReviewer` و`SuperAdmin` مع `Cache-Control: private, no-store` وحماية `VerificationSnapshot` من أي تعديل.

---

## H. قواعد التحقق والفصل بين Flutter وBackend (Validation Rules)

- **Flutter:** التحقق الوظيفي من صيغ الحقول الـ 12.
- **Backend (`UserManagement`):** التحقق من اكتمال الحقول الـ 12 + الصور الأربع (`PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`) عند `SubmitDraftAsync`، وقصر الصور الأربع على `.jpg`, `.jpeg`, `.png` (ومنع `.pdf` لها) بحسب `DocumentType`، مع السماح بتقديم البطاقة المنتهية الصلاحية للمراجعة الإدارية.
