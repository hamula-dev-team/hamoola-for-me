# Hamoola Platform — Administration Module Phase 1 Technical Specification

## المواصفة التقنية والتنفيذية لموديول الإدارة والرقابة — المرحلة الأولى (`Phase 1`)

**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**الموديول المستهدف:** الإدارة والرقابة (`Hamoola.Administration`) بالتكامل مع إدارة المستخدمين (`Hamoola.UserManagement`) وموديول الاتصالات (`Hamoola.Communication`)  
**المرجع المعماري الحاكم:** [identity-user-management-administration-architecture.md](identity-user-management-administration-architecture.md) (`DEC-ADM-001`–`006`, `T-02`, `DEC-DOC-001`, `DEC-USER-001.3`, `AD-014`, `AD-047`, `DEC-EVO-01`, `DEC-EVO-02`)  
**سياسة التعافي المرتبطة:** [قرارات الإدارة وسياسة التعافي](administration-verification-decisions.md) (`POL-ADM-01`)  
**الحالة:** مواصفة تقنية وتنفيذية مكتملة ومواءَمة (`Technical Specification — Aligned with current decision sources`)  
**التاريخ:** `2026-12-04`

---

## تصنيف طبيعة المواصفات في هذه الوثيقة (Specification Nature Legend)

لضمان عدم الخلط بين القرارات المعتمدة والتفاصيل التقنية المنقولة أو المقترحات غير المعتمدة، يُعتمد التصنيف التالي في كافة أقسام الوثيقة:

| الوسم                                          | المعنى المعماري                                                                                                            |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **`Approved Architectural/Business Decision`** | قرار معماري أو وظيفي معتمد رسمياً في مصدره الموضوعي المفهرس في `decisions/INDEX.md` أو `POL-ADM-01`، ويلتزم به التنفيذ.                                        |
| **`Existing Technical Specification`**         | تفصيل تقني أو عقد أو معيار قبول منقول من وثائق السيناريوهات الأصلية (`SC-ADM-01`–`06`) ومتوافق مع القرارات المعتمدة في مصادرها.              |
| **`Proposed Technical Design`**                | مقترح تصميمي أو نموذج برمجي/عقد `API` تصوري ورد في السيناريوهات أو استُخلص لتنظيم التنفيذ ولم يحصل على اعتماد نهائي مستقل. |
| **`Open — Awaiting Approval`**                 | مسألة تقنية أو وظيفية غير محسومة في المصادر المعتمدة، وتنتظر قرار مالك المشروع.                                            |

---

## فهرس المحتويات

1. [النطاق العام، حدود الملكية، وحدود الذرية بين الموديولات](#admin-spec-section-1)
2. [مصفوفة الحالات الموحدة عبر الكيانات (`Unified State Matrix`)](#admin-spec-section-2)
3. [حوكمة سجلات `WORM`، الخصوصية (`PII`)، و`Idempotency`](#admin-spec-section-3)
4. [طابور التوثيق الإداري والاستيعاب والفلترة ودورات المراجعة (`SC-ADM-01` / `DEC-ADM-001`)](#admin-spec-section-4)
5. [حجز القضية وقفل التزامن والتجديد والتحرير والانتهاء (`SC-ADM-02` / `DEC-ADM-002`)](#admin-spec-section-5)
6. [تدقيق اللقطة المجمدة والمستندات والمعاينة الآمنة (`SC-ADM-03` / `DEC-ADM-003`)](#admin-spec-section-6)
7. [اعتماد الهوية الشخصية والترقية الذرية (`SC-ADM-04` / `DEC-ADM-004`)](#admin-spec-section-7)
8. [الرفض المستهدف وإعادة فتح المسودة وإعادة التقديم (`SC-ADM-05` / `DEC-ADM-005`)](#admin-spec-section-8)
9. [إعادة فتح القضية والتجاوز الإداري الاستثنائي وحالة `Stuck` (`SC-ADM-06` / `DEC-ADM-006` / `POL-ADM-01`)](#admin-spec-section-9)
10. [المواصفات المتقادمة والتاريخية المستبعدة (`Superseded and Historical Specifications`)](#admin-spec-section-10)
11. [المسائل التقنية والوظيفية المفتوحة (`Open Technical and Business Decisions`)](#admin-spec-section-11)
12. [مصفوفة التتبع التفصيلية لقواعد العمل ومعايير القبول (`Detailed Traceability Matrix`)](#admin-spec-section-12)

---

<a id="admin-spec-section-1"></a>

## 1. النطاق العام، حدود الملكية، وحدود الذرية بين الموديولات

### 1.1. فصل ملكية البيانات بين الموديولات (`AD-014` — `Approved Architectural/Business Decision`)

- **`Hamoola.UserManagement`:** المالك الحصري لـ `UserProfile`، `UserProfileDraft`، `ProfileDocument`، `VerificationRequest`، `VerificationSnapshot`، `VerificationSnapshotDocument`، والملفات الفيزيائية المحمية. وهو المنفذ الوحيد لأي كتابة على جداول المستخدمين والمسودات.
- **`Hamoola.Administration`:** المالك الحصري لـ `VerificationCase`، `VerificationCycle`، `VerificationClaim`، `DocumentAuditRecord`، `VerificationDecision`، `RejectionReasonItem`، `AdminOverrideOperation`، و`AdminAuditLog`. ويُحظر عليه نسخ اللقطات أو الملفات الفيزيائية أو تعديل جداول `UserManagement` مباشرة.
- **`Hamoola.Communication`:** مالك قوالب وسجلات الإشعارات؛ لا يملك سلطة اتخاذ قرار، ولا يطلق إشعار اعتماد أو رفض إلا بعد تأكيد نجاح المعاملة المقابلة في `UserManagement`.
- **`Hamoola.BuildingBlocks`:** يوفر العقود التجريدية ونماذج نقل البيانات دون إنشاء اقتران مباشر بين قواعد البيانات.

### 1.2. التصنيف المعتمد للفئات وموضوع التحقق (`AD-047`, `DEC-EVO-01.1`, `DEC-DOC-001` — `Approved Architectural/Business Decision`)

- يعتمد الطابور وتصنيف القضايا على **`PrimaryIntent`** (`Customer`, `Driver`, `TransportPartner`) وموضوع التحقق (`VerificationSubject`) بدلاً من فئات الحسابات الخمس/الست القديمة (`AD-027` / `AD-031`).
- في مسار التحقق من الهوية الشخصية (`PersonalIdentity`)، تُعزل لقطة الهوية ووثائقها الإلزامية الثلاث (`IdentityFront`, `IdentityBack`, `IdentitySelfie` وفق `DEC-USER-001.3`) عن الوثائق التخصصية (رخصة القيادة، السجلات التجارية، تراخيص النقل) وفق `DEC-EVO-02.4.B` و`DEC-EVO-03.5`.
- تُرفع جميع الوثائق كصورة أو ملف، وتتولى الإدارة استخراج البيانات ومراجعتها والتحقق منها دون مطالبة المستخدم بنسخ أرقام السجلات أو التراخيص يدوياً (`DEC-DOC-001`).

### 1.3. حدود الذرية بين الموديولات (`Cross-Module Atomicity Boundaries`)

يجب التمييز الصارم بين أربع مراحل منفصلة تقنياً:

1. **حفظ قرار المراجعة في `Administration` (`Approved Architectural/Business Decision`):**  
   تسجيل `VerificationDecision` بحالة وسيطة (`PendingPromotion` في `SC-ADM-04` أو `PendingDraftReopen` في `SC-ADM-05`) مع `RejectionReasonItems` داخل سكيما `administration` قبل استدعاء `UserManagement`.
2. **الذرية داخل معاملة `UserManagement` (`Approved Architectural/Business Decision` — `All-or-Nothing`):**  
   ما تضمنه معاملة قاعدة البيانات المحلية الواحدة (`PostgreSQL Local Transaction`) في `UserManagement` هو أن تحديثات بيانات المستخدم تحدث معاً أو تتراجع معاً (`ROLLBACK`):
   - في **الاعتماد:** تحديث `UserProfile` (`IsIdentityApproved = true`, `OfficialIdentityVersion++`, `ApprovedIdentitySnapshotId`, `OfficialIdentityPayload`, اشتقاق `FullName`) + تحديث `profile_documents` المعتمدة إلى `Approved` + تحديث `VerificationRequest.status = Approved`.
   - في **الرفض:** تحديث `VerificationRequest.status = Rejected` + تحديث `UserProfileDraft.DraftStatus = ActionRequired` + حفظ الملاحظات الموجهة.
3. **تحديث حالة القضية ونتيجة العملية في `Administration` (`Approved Architectural/Business Decision` + `POL-ADM-01`):**  
   يتم تحديث `VerificationDecision.ProcessingStatus = Completed` وإغلاق `VerificationCase` وتحرير الحجز **بعد** تأكيد نجاح معاملة `UserManagement`.
   - **ماذا يحدث إذا نجحت ترقية `UserManagement` ثم فشل تحديث الحالة الإدارية أو تعطل الخادم قبل إكمالها؟**  
     وفق `POL-ADM-01` §6 (`StartupReconciliationService`, `L132–138`) و`SC-ADM-04` §9 (`L250–253`)، عند إعادة الإقلاع أو المواءمة تستعلم الإدارة من `UserManagement` عن حالة السجل المقابل؛ فإذا ثبت اكتمال الترقية/الفتح في `UserManagement`، تُحدّث الإدارة `ProcessingStatus = Completed` وتُغلق القضية وتُطلق الإشعار **دون إعادة تنفيذ الترقية**.
4. **إرسال الإشعارات من `Communication` (`Approved Architectural/Business Decision`):**  
   يُحظر إطلاق أي إشعار للمستخدم قبل نجاح الخطوتين (2) و(3)، وبالمقابل لا يُبطِل فشل الإشعار المؤقت نجاح المعاملة الرسمية في `UserManagement` (إذ يلتزم الإشعار بالاعتماد/الفتح الفعلي).

> [!NOTE]
> **التنسيق المعماري بين الخطوة (1) والخطوة (2) (`ADM-04-01`, `ADM-05-01`, و`ADM-07-03` / `AD-030` العام) ومواءمة `DEC-UM-001`:**
>
> - بموجب **`ADM-07-03`** (`DEC-ADM-007`)، اعتمدت المنصة سياسة تكامل هجينة لـ **`AD-030`** (`Direct In-Process Call` عند الحاجة لنتيجة فورية، و`Transactional Outbox` للأحداث/التكاملات غير المتزامنة مع الاتساق النهائي، و`Multi-Module Workflow` للتسلسلات متعددة الوحدات بمعاملات محلية مستقلة).
> - تُصان القرارات التخصصية المعتمدة سابقاً دون تغيير: يظل مسار اعتماد الهوية **`ADM-04-01`** (§7.3) ومسار الرفض وفتح المسودة **`ADM-05-01`** (§8.2) معتمدَين على **الاستدعاء المباشر عبر عقود `BuildingBlocks`** بمعاملات محلية مستقلة، دون إضافة `Outbox` إليهما ودون إعادة فتح قرارات `IdempotencyKey` أو تفاصيل `Retry` و`Reconciliation`.
> - **مواءمة `DEC-UM-001` (`UM-REVIEW-09`, `10`, `11`, `12`, `16`):** يظل `VerificationCycle` مملوكاً حصراً لـ `Administration` (دون ترقيم موازٍ في `UserManagement` ودون مسار `FinalRejected` موازٍ)، ويستمر `RetryWorker` و`StartupReconciliationService` مع `FOR UPDATE SKIP LOCKED` و`IdempotencyKey` دون إضافة حقول `Lease`/`Fencing` أو `SharedTransaction`؛ كما يتولى المراجع الإداري استخراج بيانات الجهة المصدرة للترخيص من الوثيقة المرفوعة (`UM-REVIEW-10` / `DEC-DOC-001`) ومراجعة تنبيهات `FoundationChangeReviewRecommended` / `FoundationVersionChangedDuringReview` (`UM-REVIEW-11`) وفق [user-management-module-technical-specification.md](user-management-module-technical-specification.md).

---

<a id="admin-spec-section-2"></a>

## 2. مصفوفة الحالات الموحدة عبر الكيانات (`Unified State Matrix`)

تُفصل الحالات التالية فصلاً تاماً؛ **ولا تمثل حقلاً واحداً أو كياناً واحداً** (`DEC-ADM-001`–`007`, `POL-ADM-01`):

| المرحلة / الحدث المسبب                                        | `VerificationRequest.status` (`UserManagement`)                                                                           | `VerificationCase.CaseStatus` (`Administration`)                        | `VerificationCycle.CycleStatus` (`Administration`)                                                                | `VerificationClaim.ClaimStatus` (`Administration`)                                 | `VerificationDecision.ProcessingStatus` (`Administration`)                                                                                                                                  | `UserProfileDraft.DraftStatus` (`UserManagement`)                       | `DocumentAuditStatus` (`Administration`)                                                                    |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **تقديم أولي (`SC-09`)**                                      | `Submitted`                                                                                                               | `Open`                                                                  | `InProgress` (`CycleNumber = 1` + مرجع `SubmissionNumber`)                                                        | لا يوجد                                                                            | لا يوجد                                                                                                                                                                                     | مقدمة / بانتظار المراجعة                                                | `PendingReview` (افتراضي)                                                                                   |
| **حجز المشرف (`SC-ADM-02`)**                                  | `UnderReview`                                                                                                             | `Claimed`                                                               | `InProgress` _(مستقلة عن القضية والحجز)_                                                                          | `Active` (`TTL = 30m`)                                                             | لا يوجد                                                                                                                                                                                     | دون تغيير                                                               | `PendingReview` أو تقييمات قيد العمل                                                                        |
| **تجديد الحجز (`SC-ADM-02`)**                                 | `UnderReview`                                                                                                             | `Claimed`                                                               | `InProgress`                                                                                                      | `Active` _(تبقى `Active` مع `RenewalCount++` وتمديد `ExpiresAtUtc` — `ADM-02-03`)_ | لا يوجد                                                                                                                                                                                     | دون تغيير                                                               | حسب التقييم الجاري                                                                                          |
| **تحرير يدوي / انتهاء مهلة / كسر قسري**                       | `Submitted` _(عند التحرير أو الانتهاء `ADM-02-01` أو الكسر القسري `ADM-06-03`)_                                           | `Open` _(عبر التحرير أو `Background Sweeper` أو الكسر)_                 | `InProgress`                                                                                                      | `Released` / `Expired` / `ForceReleased`                                           | لا يوجد                                                                                                                                                                                     | دون تغيير                                                               | محفوظة داخل الدورة وقابلة للاستكمال/التعديل عند حجز جديد (`ADM-03-02`)                                      |
| **تدقيق مستند (`SC-ADM-03`)**                                 | `UnderReview`                                                                                                             | `Claimed`                                                               | `InProgress`                                                                                                      | `Active` (سارٍ)                                                                    | لا يوجد                                                                                                                                                                                     | دون تغيير                                                               | `Accepted` / `Rejected` / `RequiresClarification` _(سجل واحد محدث بـ `AuditRecordVersion++` — `ADM-03-03`)_ |
| **اعتماد الهوية — بدء المعاملة (`SC-ADM-04`)**                | `UnderReview`                                                                                                             | `Claimed`                                                               | `InProgress`                                                                                                      | `Active` (سارٍ)                                                                    | `PendingPromotion`                                                                                                                                                                          | دون تغيير                                                               | جميع الإلزامية `Accepted`                                                                                   |
| **اعتماد الهوية — نجاح الترقية (`SC-ADM-04`)**                | `Approved`                                                                                                                | `Closed`                                                                | `Approved` _(مع `ReviewedByAdminId` و`ReviewedAtUtc`)_                                                            | يُحرر/يُغلق الحجز                                                                  | `Completed`                                                                                                                                                                                 | مقفلة بالاعتماد (`Approved` -> `409 DRAFT_APPROVED` وفق `DEC-EVO-02.3`) | `Accepted` (و`profile_documents` -> `Approved`)                                                             |
| **اعتماد الهوية — فشل تقني (`SC-ADM-04` / `POL-ADM-01`)**     | `UnderReview` (لم يتحول لـ `Approved`؛ محمي من `Background Sweeper` — `ADM-04-04`)                                        | `Claimed` (معلقة ومحمية من إعادة الفتح/الحجز حتى التعافي)               | `InProgress`                                                                                                      | مقيدة بالمعالجة                                                                    | `PromotionFailed` _(مع حقل `IsStuck = true` مستقل عند الاستنفاد أو الخطأ الدائم — `ADM-04-05`)_ -> `RetryingUnderAdminOverride` -> `Completed` أو يبقى `PromotionFailed` (`IsStuck = true`) | دون تغيير                                                               | `Accepted`                                                                                                  |
| **رفض الهوية — نجاح فتح المسودة (`SC-ADM-05`)**               | `Rejected`                                                                                                                | `RejectedWaitingAction` _(دون إغلاق مباشر أو مهلة)_                     | `Rejected` _(مع `ReviewedByAdminId` و`ReviewedAtUtc`)_                                                            | يُحرر الحجز (`Released`/مفرغ)                                                      | `Completed` (بعد `PendingDraftReopen`)                                                                                                                                                      | `ActionRequired`                                                        | `Rejected` / `RequiresClarification` / `Accepted`                                                           |
| **رفض الهوية — فشل فتح المسودة (`SC-ADM-05` / `POL-ADM-01`)** | `UnderReview` (لم يتحول لـ `Rejected`؛ محمي من `Background Sweeper`)                                                      | معلقة ومحمية من إعادة الفتح/الحجز حتى التعافي                           | `InProgress`                                                                                                      | مقيدة بالمعالجة                                                                    | `DraftReopenFailed` _(مع حقل `IsStuck = true` مستقل عند الاستنفاد أو الخطأ الدائم)_ -> `RetryingUnderAdminOverride` -> `Completed` أو يبقى `DraftReopenFailed` (`IsStuck = true`)           | دون تغيير (لا يُرسل إشعار)                                              | محفوظة                                                                                                      |
| **إعادة تقديم المستخدم (`DEC-ADM-001`)**                      | طلب **جديد** بحالة `Submitted`                                                                                            | **نفس القضية** تعود `Open`                                              | **دورة جديدة (`CycleNumber++`) بحالة `InProgress`** + مرجع `SubmissionNumber`                                     | لا يوجد بعد                                                                        | قرار جديد عند المراجعة اللاحقة                                                                                                                                                              | مقدمة للمراجعة                                                          | `PendingReview` لوثائق اللقطة الجديدة                                                                       |
| **إعادة فتح القضية استثنائياً (`SC-ADM-06`)**                 | `Submitted` _(يعاد تنسيقه مع `UserManagement` وتُوقف تذكيرات `ActionRequired`؛ ثم `UnderReview` عند الحجز — `ADM-06-02`)_ | تعود إلى `Open` في الطابور _(لا تُستخدم `Reopened` كحالة طابور مستقلة)_ | **دورة جديدة (`CycleNumber++`, `InProgress`)** على `SnapshotId` السابق دون زيادة `SubmissionNumber` (`ADM-06-01`) | لا يوجد (`ActiveClaimId = NULL`)                                                   | القرارات والدورات السابقة محفوظة دون حذف                                                                                                                                                    | دون إنشاء مسودة جديدة _(وتبقى الهوية المعتمدة سارية)_                   | محفوظة للدورة السابقة، وتبدأ الدورة الجديدة بـ `PendingReview`                                              |

### 2.1. توضيح التسميات المتداخلة (`Approved`, `Closed`, `Completed`, `RejectedWaitingAction`, `Reopened`, `Open`)

- **`Approved` و`Closed` و`Completed` (`Approved Architectural/Business Decision`):**
  - في **`VerificationRequest`**: `Approved` تعني اعتماد طلب التوثيق في `UserManagement`.
  - في **`VerificationCycle.CycleStatus`**: الحالات المعتمدة هي **`InProgress`**، **`Approved`**، و**`Rejected`** فقط، وهي مستقلة عن حالة القضية وحالة الحجز.
  - في **`VerificationCase.CaseStatus`**: عند الموافقة النهائية تصبح حالة القضية **`Closed`** (وحالة الدورة `Approved`)؛ وعند الرفض تصبح حالة القضية **`RejectedWaitingAction`** (وحالة الدورة `Rejected`).
  - في **`VerificationDecision.ProcessingStatus`**: **`Completed`** تعني أن المعالجة التقنية للقرار (الترقية أو فتح المسودة) اكتملت 100%.
- **`RejectedWaitingAction`:** حالة قضية إدارية غير مغلقة في `Administration` بعد نجاح فتح المسودة في `UserManagement`؛ لا تُغلق القضية المرفوضة مباشرة ولا توجد مهلة زمنية معتمدة للإغلاق بعد الرفض، وعند إعادة التقديم تعود القضية نفسها إلى `Open` وتُنشأ دورة جديدة.
- **الفرق بين `ProcessingStatus` و`IsStuck` (`POL-ADM-01` §4 و§7):** يمثل `ProcessingStatus` نوع الحالة التشغيلية للقرار (`PendingPromotion`, `PromotionFailed`, `PendingDraftReopen`, `DraftReopenFailed`, `RetryingUnderAdminOverride`, `Completed`)، بينما يمثل **`IsStuck = true`** وسماً مستقلاً على سجل القرار بعد استنفاد `5` محاولات تلقائية أو رصد خطأ دائم لتوجيهه إلى شاشة `Stuck Operations` دون اختراع قيمة Enum غير موجودة في `SC-ADM-04`/`06`.
- **إعادة الفتح والعودة إلى `Open` (`ADM-06-01`, `ADM-06-02`):** بعد إتمام إعادة الفتح الإدارية (`SC-ADM-06`) تعود القضية نفسها إلى `Open` في الطابور (ولا تُستخدم `Reopened` كحالة مستقلة في الطابور)، وتُنشأ **`VerificationCycle` جديدة (`CycleNumber++`, `InProgress`)** على `SnapshotId` السابق دون زيادة `SubmissionNumber` مع حفظ الدورة والقرار والتقييمات السابقة، وتُعاد `VerificationRequest.status` إلى `Submitted` (مع إيقاف تذكيرات `ActionRequired`) ولا تُلغى أي هوية معتمدة تلقائياً (`DEC-ADM-006`).

---

<a id="admin-spec-section-3"></a>

## 3. حوكمة سجلات `WORM`، الخصوصية (`PII`)، و`Idempotency`

### 3.1. حوكمة سجلات التدقيق `WORM` وتصنيف الحقول أمام `PII`

- **المبدأ الحاكم (`Approved Architectural/Business Decision`):** سجلات `administration.admin_audit_logs` إضافة-فقط (`WORM` — لا تعديل ولا حذف).
- **فصل الحقول لإزالة التناقض الظاهري بين "خالية من `PII`" وبين وجود معرفات وحقول نصية وأمنية:**
  1. **بيانات محظور تسجيلها قطعياً (`Never Logged` — `Approved Architectural/Business Decision`):** صور المستندات، مصفوفات البايتات، أرقام الهويات الوطنية/الجوازات، الأسماء الكاملة الصريحة للمستخدمين، تواريخ الميلاد، كلمات المرور، وحمولات `SnapshotDataPayload` الشخصية (`SC-ADM-03` `BR-12`, `SC-ADM-05` `BR-13`, `SC-ADM-06` `L249`, `DEC-ADM-003` `D-21`, `DEC-ADM-006` `D-35`).
  2. **المعرفات الهيكلية والأكواد المنضبطة (مسموح تسجيلها):** `CaseId`, `ClaimId`, `CycleId`, `DecisionId`, `SnapshotId`, `SnapshotDocumentId`, `RequestId`, `UserProfileId`, `ActorAdminId`/`ReviewerId` (معرفات GUID داخلية غير كاشفة للهوية بذاتها؛ وتُجلب أسماء الموظفين عند العرض دون تخزين `ReviewerName` أو `ClaimedByReviewerName` في كيانات التدقيق والحجز — `ADM-02-07`), `ActorRole`, `EventName`, **`ReasonCode`** (رمز قياسي منضبط وليس نصاً حراً)، `TimestampUtc`, `CorrelationId`.
  3. **النصوص الحرة (`OverrideReason`, `ReviewerNotes`, `ReasonsSummary`, `UserActionGuidance` — ضوابط إلزامية):** **لا تُصنف النصوص الحرة على أنها آمنة تلقائياً**؛ إذ قد يدخل المشرف فيها بيانات شخصية أو تفاصيل مستندات. لذا يُلزم المراجع والمشرف العام بحظر إدخال أي أرقام هويات أو أسماء مستخدمين أو محتوى مستندات داخل النصوص الحرة (`SC-ADM-03` `BR-12`, `SC-ADM-05` `BR-13`, `SC-ADM-06` `L249`)، مع اقتصار التسجيل التشغيلي على ما يلزم للمساءلة الرقابية دون تكرار `PII`. **وبموجب `ADM-03-05` و`ADM-04-06` و`ADM-05-04` و`ADM-05-06` تبقى `ReviewerNotes` داخل `Administration` (`DocumentAuditRecord` / `VerificationDecision` / `RejectionReasonItem`) ولا تُنقل إلى `UserManagement` ولا تظهر للمستخدم ولا تُنسخ هي أو `ReasonsSummary` أو `UserActionGuidance` إلى `AdminAuditLogs`.**
  4. **حقول الأمن المعتمدة (`ADM-07-01` — `Approved` ضمن `DEC-ADM-007`):**
     - **`ClientIpAddress`:** يقتصر تسجيله على حدث **`UnauthorizedOverrideAttempt`** فقط (ولا يُوسَّع تلقائياً إلى جميع أحداث `AdminAuditLogs` أو أحداث أخرى). **لا يُخزّن عنوان IP الأصلي أو الكامل مطلقاً**؛ بل يُخزّن مقنّعاً فقط:
       - في **IPv4**: يُحجب الجزء الأخير، مثل القيمة المسجلة: `192.168.1.xxx`.
       - في **IPv6**: يُحتفظ ببادئة الشبكة فقط مع إخفاء بقية العنوان التي قد تكشف معرّف الجهاز *(دون تحديد طول رقمي مسبق للبـادئة مثل `/64`؛ وإذا لزم تحديد الطول عند التنفيذ يُسجَّل تفصيلاً تقنياً غير محسوم دون اختراع قرار جديد)*.
     - يظل **`ActorAdminId`** هو مرجع تحديد الموظف الذي نفّذ المحاولة؛ وعنوان IP ليس بديلاً عن هوية الموظف ولا دليلاً مستقلاً لإثباتها.

### 3.2. مواصفات `Idempotency` عبر العمليات

| العملية                                                                | ما هو محسوم في المصادر                                                                                                                                                                                                                                                                              | ما يحتاج تصميماً تقنياً إضافياً (`Proposed` / `Open`)                                                 |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **استيعاب الطابور (`SC-ADM-01` `BR-12`, `DEC-ADM-001` `D-05`)**        | قيد فريد / فحص استعلام على `VerificationRequestId`؛ تكرار الإشعار لنفس الطلب يُتجاهل بأمان دون إنشاء قضية أو دورة مكررة.                                                                                                                                                                            | آلية القفل/الفهرس الفريد الدقيقة في سكيما `administration`.                                           |
| **`approve-identity` (`SC-ADM-04` `BR-10`, `ADM-04-02`, `ADM-04-03`)** | قيد تفرد `UNIQUE (CycleId, SnapshotId)` في `VerificationDecision`؛ ينشئ `AdminWeb` مفتاح `UUID` فريداً لكل عملية منطقية ويرسله عبر ترويسة `Idempotency-Key` دون تغييره عند إعادة المحاولة، وتمرره `Administration` إلى `UserManagement` عبر `BuildingBlocks` وتحفظه مع `VerificationDecision` مرتبطاً بهوية العملية وبيانات الطلب دون `Idempotency Store` منفصل (إعادة النتيجة السابقة للمفتاح والبيانات نفسها؛ `409 Conflict` لنفس المفتاح ببيانات مختلفة؛ ومنع تكرار القرار لنفس `(CycleId, SnapshotId)` بمفتاح مختلف)، مع بقاء فحص `UnderReview` و`SnapshotId` و`ApprovedIdentitySnapshotId` و`OfficialIdentityVersion` في `UserManagement`. | **محسوم ومعتمد (`Approved`)** — يقتصر على `approve-identity` و`reject-identity` فقط ولا يُعمم على `AD-030`. |
| **`reject-identity` (`SC-ADM-05` `ADM-05-02`)**                        | قيد تفرد `UNIQUE (CycleId, SnapshotId)` في `VerificationDecision`؛ ينشئ `AdminWeb` مفتاح `UUID` فريداً لكل عملية منطقية ويرسله عبر ترويسة `Idempotency-Key` دون تغييره عند إعادة المحاولة، وتمرره `Administration` إلى `UserManagement` عبر `BuildingBlocks` وتحفظه مع `VerificationDecision` مرتبطاً بهوية العملية وبيانات الطلب دون `Idempotency Store` منفصل (استرجاع الاستجابة السابقة من `VerificationDecision` و`RejectionReasonItems` لنفس المفتاح والبيانات؛ `409 Conflict` لنفس المفتاح ببيانات مختلفة؛ ومنع تكرار القرار لنفس `(CycleId, SnapshotId)` بمفتاح مختلف). | **محسوم ومعتمد (`Approved`)** — يقتصر على `approve-identity` و`reject-identity` فقط ولا يُعمم على `AD-030`. |
| **`Stuck Processing Recovery` (`SC-ADM-06` `BR-11`, `POL-ADM-01` §4)** | إعادة التشغيل والتعافي عبر `RetryWorker` و`DraftReopenRetryWorker` و`StartupReconciliationService` وتدخل `SuperAdmin` تستخدم نفس `CaseId`, `SnapshotId`, `RequestId`, و`IdempotencyKey` الأصلية المحفوظة في `VerificationDecision` وتمررها عبر `BuildingBlocks` دون إنشاء طلب أو لقطة أو مسودة جديدة. | **محسوم لمساري الموافقة والرفض (`Approved`)** — إعادة استخدام `IdempotencyKey` (`UUID`) المحفوظ في `VerificationDecision`. |

---

<a id="admin-spec-section-4"></a>

## 4. طابور التوثيق الإداري والاستيعاب والفلترة ودورات المراجعة (`SC-ADM-01` / `DEC-ADM-001`)

- **المصدر:** `SC-ADM-01` (`L15–300`) | **الحاكم:** `DEC-ADM-001` (`D-01`–`D-07`), `T-02`, `AD-014`.

### 4.1. الغرض، الأدوار، والشروط السابقة (`Existing Technical Specification` + `Approved`)

- **الغرض:** استيعاب طلبات التوثيق الواردة من `UserManagement` بعد نجاح `SC-09`، وإنشاء أو تحديث دورة مراجعة داخل قضية إدارية واحدة (`VerificationCase`)، وعرضها في طابور موحد بإسقاط خفيف.
- **الأدوار:** `VerificationReviewer`, `Admin`, `SuperAdmin`.
- **الشروط السابقة:** نجاح تقديم الطلب في `UserManagement` وتوفر `{ requestId, userProfileId, snapshotId, primaryIntent, submissionNumber }`.

### 4.2. التدفق الأساسي والتدفقات البديلة والاستثنائية (`Existing Technical Specification`)

```mermaid
sequenceDiagram
    autonumber
    actor Reviewer as المشرف الإداري
    participant AdminUI as لوحة الإدارة (AdminWeb)
    participant AdminAPI as Administration Queue API
    participant AdminDB as قاعدة الإدارة (administration)
    participant UM as موديول UserManagement

    UM->>AdminDB: حدث تقديم التوثيق { requestId, userProfileId, snapshotId, primaryIntent, submissionNumber }
    Note over AdminDB: فحص Idempotency على VerificationRequestId<br/>تقديم أولي -> VerificationCase (Open) + Cycle 1<br/>إعادة تقديم -> VerificationCycle جديدة داخل نفس VerificationCase
    Reviewer->>AdminUI: فتح شاشة طابور التوثيق
    AdminUI->>AdminAPI: GET /api/administration/verification-queue?primaryIntent=Driver&status=Open&page=1&pageSize=20
    AdminAPI->>AdminAPI: التحقق من التوكن وصلاحيات الدور (RBAC)
    AdminAPI->>AdminDB: استعلام إسقاطي خفيف (FIFO ASC)
    AdminDB-->>AdminAPI: عناصر الطابور + TotalCount
    AdminAPI-->>AdminUI: 200 OK (ApiResponse<VerificationQueueResponse>)
```

- **الحالات الاستثنائية (`SC-ADM-01` §9):** (1) انعدام نتائج مطابقة -> `200 OK` مع `[]` و`totalCount = 0`؛ (2) `page > totalPages` -> `200 OK` مع `[]` وإبقاء `totalCount`/`totalPages` الحقيقيين؛ (3) تكرار حدث الاستيعاب بنفس `VerificationRequestId` -> تجاهل آمن (`Idempotent`)؛ (4) قيم فلترة غير صالحة أو `pageSize > 100` -> `400 Bad Request`؛ (5) غياب التوكن -> `401 Unauthorized`؛ مستخدم غير مخول -> `403 Forbidden`.

### 4.3. قواعد العمل التفصيلية (`SC-ADM-01` §6 مواءَمة)

- **`BR-01`** _(Approved)_: كل طلب توثيق يُقدم بنجاح في `SC-09` يجب أن يُنشئ أو يُدرج فوراً في طابور `Administration`.
- **`BR-02`** _(Approved)_: الفصل التام بين حالة `VerificationRequest` في `UserManagement` وحالة `VerificationCase` في `Administration`.
- **`BR-03`** _(Modified by Approved Decision)_: الطابور الإداري مركزي وموحد لجميع فئات `PrimaryIntent` (`Customer`, `Driver`, `TransportPartner` بموجب `DEC-ADM-001` `D-01`) وموضوع التحقق، ويُمنع عزلها في طوابير منفصلة.
- **`BR-04`** _(Approved)_: يعرض الطابور البيانات التعريفية الأساسية فقط ويؤجل `SnapshotDataPayload` والوثائق حتى فتح القضية في `SC-ADM-03`.
- **`BR-05`** _(Modified by Approved Decision)_: إتاحة التصفية بـ `PrimaryIntent` (`Customer`, `Driver`, `TransportPartner`) أو الكل (`All`).
- **`BR-06`** _(Modified by Approved Decision — 2026-12-04)_: إتاحة التصفية بحالة القضية (`Open`, `Claimed`, `AllActive`)، بحيث يقتصر **`AllActive` على `Open + Claimed` فقط**؛ ولا تظهر القضايا بحالة `RejectedWaitingAction` و`Closed` في الطابور النشط بل تُستعرض عبر سجل `History` مستقل، وبعد إتمام إعادة الفتح الإدارية تعود القضية إلى `Open` ولا تُستخدم `Reopened` كحالة مستقلة في الطابور.
- **`BR-07`** _(Approved)_: تمييز التقديم الأولي (`submission_number = 1`) عن إعادة التقديم (`submission_number > 1` مع `isResubmission = true`).
- **`BR-08`** _(Approved)_: دعم البحث النصي الجزئي غير الحساس لحالة الأحرف في الاسم الكامل، أو الدقيق برقم الهاتف بصيغة `E.164`، أو معرف المستخدم `userId`.
- **`BR-09`** _(Approved)_: دعم الفلترة بالنطاق الزمني بتوقيت UTC (`FromDateUtc` إلى `ToDateUtc`).
- **`BR-10`** _(Approved)_: الترتيب الافتراضي `FIFO` (`submitted_at_utc ASC`) مع إتاحة `DESC`.
- **`BR-11`** _(Approved)_: حجم الصفحة الافتراضي `20` وبحد أدنى `1` وأقصى `100`.
- **`BR-12`** _(Approved)_: منع التكرار (`Idempotent Ingestion`) على `VerificationRequestId`؛ تكرار الإشعار يُتجاهل بأمان دون ازدواجية.
- **`BR-13`** _(Modified by Approved Decision — 2026-12-04)_: عند إعادة التقديم بعد الرفض، **تعود `VerificationCase` نفسها إلى `Open` وتُنشأ `VerificationCycle` جديدة** برقم `CycleNumber` تسلسلي مستقل تديره `Administration` مع حفظ مرجع `SubmissionNumber` من `UserManagement`، وحفظ التاريخ الكامل (`DEC-ADM-001` البند 6؛ وأثر إعادة الفتح الإدارية مؤجل إلى `SC-ADM-06`).
- **`BR-14`** _(Superseded)_: مستبعد لتعارضه مع `DEC-EVO-02.3` و`DEC-EVO-02.4.C1` (انظر §10).
- **`BR-15`** _(Approved)_: حصر الوصول بأدوار `Admin`, `VerificationReviewer`, `SuperAdmin` (`401`/`403`).
- **`BR-16`** _(Approved)_: الاستعلام `Read-Only` لا يعدّل حالات أو أقفالاً أو `edit_version`.
- **`BR-17`** _(Approved)_: الحالات الفارغة ترجع `200 OK` بمصفوفة `[]` و`totalCount = 0`.

### 4.4. عقد الـ API والكيانات التصورية (`Proposed Technical Design` — مواءَمة `DEC-ADM-001`)

- **المسار والطريقة:** `GET /api/administration/verification-queue` (`Read-Only` — لا يُنشئ أو يحدّث أي سجل أو قفل). _(استعراض القضايا المنتهية `RejectedWaitingAction` و`Closed` يكون عبر سجل `History` مستقل)._
- **الترويسات والمصادقة:** `Authorization: Bearer <AdminToken>`؛ مقتصر على أدوار `VerificationReviewer`, `Admin`, `SuperAdmin` (`401 Unauthorized` لغير المصادق، `403 Forbidden` لغير المخول).
- **معايير الاستعلام (`Query Parameters`):** `primaryIntent` (`string?`: `Customer|Driver|TransportPartner|null`), `status` (`string?`: `Open|Claimed|AllActive` حيث `AllActive = Open + Claimed`), `isResubmission` (`bool?`), `search` (`string?`), `fromDate` (`DateTimeOffset?` UTC), `toDate` (`DateTimeOffset?` UTC), `sortOrder` (`string?`: `Asc|Desc`, افتراضي `Asc` `FIFO`), `page` (`int`, افتراضي `1`), `pageSize` (`int`, افتراضي `20`, الحد `1..100`).
- **الاستجابة الناجحة (`200 OK` — `ApiResponse<VerificationQueueResponse>`):**
  - `items[]`: `caseId`, `requestId`, `userProfileId`, `userId`, `fullName` _(نسخة إسقاطية محفوظة للدورة)_, `phoneNumber` _(نسخة إسقاطية محفوظة للدورة)_, `primaryIntent`, `caseStatus`, `cycleNumber` _(عداد `Administration` المستقل)_, `submissionNumber` _(مرجع `UserManagement`)_, `isResubmission`, `submittedAtUtc`, `claimedByAdminId` _(المرجع الأساسي للموظف)_, `claimedByAdminName` _(يُستخرج من بيانات الموظفين عند العرض دون تخزينه كحقل أساسي في الدورة)_, `claimedAtUtc`.
  - بيانات الصفحات: `page`, `pageSize`, `totalCount`, `totalPages`, `hasNextPage`, `hasPreviousPage`.
  - الحالات الفارغة أو `page > totalPages` تُرجع `200 OK` بمصفوفة `items: []` مع `totalCount`/`totalPages` الحقيقيين.

```json
{
  "items": [
    {
      "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
      "requestId": "e4f5a6b7-8c9d-0e1f-2a3b-4c5d6e7f8a9b",
      "userProfileId": "7a1b2c3d-4e5f-6a7b-8c9d-0e1f2a3b4c5d",
      "userId": "9b1c2d3e-4f5a-6b7c-8d9e-0f1a2b3c4d5e",
      "fullName": "سالم أحمد باعباد",
      "phoneNumber": "+967771234567",
      "primaryIntent": "Driver",
      "caseStatus": "Open",
      "cycleNumber": 1,
      "submissionNumber": 1,
      "isResubmission": false,
      "submittedAtUtc": "2026-11-24T08:30:00Z",
      "claimedByAdminId": null,
      "claimedByAdminName": null,
      "claimedAtUtc": null
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 142,
  "totalPages": 8,
  "hasNextPage": true,
  "hasPreviousPage": false
}
```

- **رموز الأخطاء الموثقة:** `400 Bad Request` (قيمة غير صالحة لـ `primaryIntent` أو `pageSize > 100`)، `401 Unauthorized`، `403 Forbidden`.
- **الكيانات التصورية (محدثة بموافقة صاحب المشروع 2026-12-04؛ دون `Foreign Keys` مباشرة مع `UserManagement`):**
  - `VerificationCase`: `Id (Guid)`, `UserProfileId (Guid)`, `UserId (Guid)`, `PrimaryIntent (Enum/String)`, `CaseStatus (Open, Claimed, RejectedWaitingAction, Closed)`, `CurrentCycleNumber (Int)`, `ActiveClaimId (Guid?)`, `CreatedAtUtc (DateTimeOffset)`, `UpdatedAtUtc (DateTimeOffset)`, `RowVersion (uint)`.
  - `VerificationCycle`: `Id (Guid)`, `CaseId (Guid)`, `CycleNumber (Int — تسلسلي مستقل في Administration)`, `SubmissionNumber (Int — مرجع من UserManagement)`, `VerificationRequestId (Guid)`, `SnapshotId (Guid)`, `FullName (String — نسخة إسقاطية تاريخية غير قابلة للتغيير عند تحديث المستخدم)`, `PhoneNumber (String — نسخة إسقاطية تاريخية)`, `CycleStatus (InProgress, Approved, Rejected)`, `ReviewedByAdminId (Guid?)`, `ReviewedAtUtc (DateTimeOffset?)`, `SubmittedAtUtc (DateTimeOffset)`. _(حُذف `AssignedAdminId`؛ يُدار الحجز عبر `VerificationClaim`)_.

### 4.5. معايير القبول التفصيلية (`SC-ADM-01` §11)

- **`AC-ADM01-01` (`BR-01`)**: إدراج أي طلب مقدم من `SC-09` تلقائياً كقضية `Open` في الطابور مربوطة بالطلب واللقطة.
- **`AC-ADM01-02` (`BR-02`)**: فصل حالة `VerificationRequest` (`Submitted`) عن `VerificationCase` (`Open`) وفق `AD-014`.
- **`AC-ADM01-03` (`BR-03` — `Modified by Approved Decision`)**: ظهور جميع فئات `PrimaryIntent` (`Customer`, `Driver`, `TransportPartner`) في طابور موحد دون طوابير منفصلة.
- **`AC-ADM01-04` (`BR-04`)**: إرجاع الحقول التعريفية الخفيفة في الطابور دون حمولات JSON الثقيلة.
- **`AC-ADM01-05` (`BR-05` — `Modified by Approved Decision`)**: دقة التصفية عند تمرير `primaryIntent` محدد واستبعاد الفئات الأخرى.
- **`AC-ADM01-06` (`BR-06` — `Modified by Approved Decision`)**: دقة التصفية بحالة القضية (`status=Open` يستبعد المحجوزة، و`AllActive = Open + Claimed` فقط ويستبعد `RejectedWaitingAction` و`Closed` إلى سجل `History` المستقل).
- **`AC-ADM01-07` (`BR-07`)**: تمييز إعادة التقديم (`submissionNumber > 1`, `isResubmission = true`) عن التقديم الأولي.
- **`AC-ADM01-08` (`BR-08`)**: دقة البحث النصي بالاسم (غير حساس لحالة الأحرف) أو الهاتف (`E.164`) أو `userId`.
- **`AC-ADM01-09` (`BR-09`)**: اقتصار النتائج على النطاق الزمني `fromDate`–`toDate` بتوقيت UTC.
- **`AC-ADM01-10` (`BR-10`)**: الترتيب الافتراضي التصاعدي `submittedAtUtc ASC` (`FIFO`).
- **`AC-ADM01-11` (`BR-11`)**: دقة حساب `totalCount`, `totalPages`, `hasNextPage` وعدم تجاوز `pageSize = 100`.
- **`AC-ADM01-12` (`BR-12`)**: تجاهل تكرار حدث التقديم لنفس `VerificationRequestId` دون إنشاء قضية مكررة.
- **`AC-ADM01-13` (`BR-13` — `Modified by Approved Decision`)**: إنشاء `VerificationCycle` جديدة برقم `CycleNumber` مستقل داخل نفس `VerificationCase` (مع حفظ مرجع `SubmissionNumber` وإسقاط `fullName`/`phoneNumber` التاريخي) عند إعادة التقديم مع صون تاريخ الدورات واللقطات السابقة.
- **`AC-ADM01-14` (`Superseded`)**: مستبعد (انظر §10).
- **`AC-ADM01-15` (`BR-15`)**: رفض غير المصادق بـ `401` وغير المخول بـ `403`.
- **`AC-ADM01-16` (`BR-16`)**: عدم إحداث أي أثر جانبي أو تعديل لـ `edit_version` عند الاستعلام.
- **`AC-ADM01-17` (`BR-17`)**: إرجاع `200 OK` بمصفوفة `[]` و`totalCount = 0` عند غياب النتائج.

---

<a id="admin-spec-section-5"></a>

## 5. حجز القضية وقفل التزامن والتجديد والتحرير والانتهاء (`SC-ADM-02` / `DEC-ADM-002`)

- **المصدر:** `SC-ADM-02` _(أُغلقت وحُذفت بعد نقل كامل قراراتها وتفاصيلها التقنية — محدثة بقرارات `ADM-02-01`–`ADM-02-07`)_ | **الحاكم:** `DEC-ADM-002` (`D-08`–`D-14`), `T-02`.

### 5.1. الغرض، الأدوار، والشروط السابقة (`Approved` + `Existing Technical Specification`)

- **الغرض:** ضمان قفل حصري واحد (`1:1 Active Claim`) لكل قضية بمدة `30 دقيقة` (`TTL`) لمنع التضارب التزامني، مع دعم التجديد والتحرير الطوعي والمعالجة التلقائية للانتهاء عبر `Background Sweeper`، وحماية الطلبات القديمة بـ `ClaimId`/`ClaimVersion`.
- **الأدوار:** `VerificationReviewer`, `Admin`, `SuperAdmin` (على حجوزاتهم فقط؛ ويُمنع أي مستخدم عادي أو سائق أو عميل تجاري بـ `401 Unauthorized` لغير المصادق و`403 Forbidden` لغير المخول إدارياً).
- **الشروط السابقة:** وجود قضية متاحة للحجز (`CaseStatus == Open`).

### 5.2. التدفق الأساسي والبديل ومخطط التسلسل (`SC-ADM-02` §3 — محدث)

1. **حجز القضية (`POST .../claim`):** قفل ذري (`SELECT FOR UPDATE` / `RowVersion`) -> إنشاء `VerificationClaim` (`Active`, مربوطة بـ `CaseId` و`CycleId`, `ExpiresAtUtc = ClaimedAtUtc + 30m` UTC)، وتحديث `VerificationCase.CaseStatus = Claimed` و`ActiveClaimId = claimId` و`ClaimedByAdminId = reviewerId`، وتنسيق تحويل `VerificationRequest.status = UnderReview` (`DEC-ADM-002` `D-08`, `T-02`, `ADM-02-01`). وجود حجز سارٍ لآخر -> `409 Conflict` (`CASE_ALREADY_CLAIMED`).
2. **تجديد الحجز (`POST .../claims/{claimId}/renew`):** للمالك فقط وقبل الانتهاء (`UtcNow < ExpiresAtUtc`) -> يمدد `NewExpiresAtUtc = UtcNow + 30m` ويزيد `RenewalCount` مع بقاء `VerificationClaim.Status = Active` (`ADM-02-03`). المنتهي ولو بثانية أو ذو `ClaimId` متقادم/غير صالح -> `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID` — لا يُستخدم `410 Gone` وفق `ADM-02-06`).
3. **التحرير الطوعي (`POST .../claims/{claimId}/release`):** للمالك فقط (`403 Forbidden` لغير المالك مع رفض التعديل وتسجيل محاولة التحرير غير المصرح بها في `AdminAuditLogs` — `ADM-02-06`) -> `VerificationClaim.Status = Released`، `VerificationCase.CaseStatus = Open`، `ActiveClaimId = NULL`، `ClaimedByAdminId = NULL`، وتنسيق عودة `VerificationRequest.status = Submitted` دون إنشاء طلب أو دورة جديدة (`ADM-02-01`).

```mermaid
sequenceDiagram
    autonumber
    actor Reviewer as المشرف الإداري (Reviewer A)
    actor OtherReviewer as مشرف آخر (Reviewer B)
    participant API as Administration Claim API
    participant Engine as Claim Lock Service
    participant DB as قاعدة بيانات الإدارة (administration schema)
    participant UM as UserManagement API
    participant Audit as سجل التدقيق الإداري (AdminAuditLogs)

    Note over Reviewer,API: 1. مسار حجز القضية بنجاح (Claiming Case)
    Reviewer->>API: POST /api/administration/verification-cases/{caseId}/claim
    API->>API: التحقق من التوكن وصلاحيات المشرف (VerificationReviewer / Admin / SuperAdmin)
    API->>Engine: تنفيذ محاولة الحجز التزامنية الذرية (caseId, reviewerId)
    Engine->>DB: فحص حالة القضية والحجز الفعال (SELECT FOR UPDATE / Atomic Conditional)
    alt القضية مفتوحة ولا يوجد حجز فعال
        DB-->>DB: إنشاء VerificationClaim (CaseId, CycleId, Active, TTL = 30m)<br/>تحديث VerificationCase إلى Claimed وتعيين ActiveClaimId وClaimedByAdminId
        Engine->>UM: تنسيق تحديث VerificationRequest.status = UnderReview
        DB->>Audit: تسجيل حدث CaseClaimed (ActorAdminId, CaseId, ClaimId, CycleId, ExpiresAtUtc)
        API-->>Reviewer: 200 OK (claimId, caseId, cycleId, reviewerId, claimedAtUtc, expiresAtUtc, ttlMinutes=30)
    else يوجد حجز فعال سارٍ لمشرف آخر
        Engine-->>API: Concurrency Conflict
        DB->>Audit: تسجيل حدث CaseClaimConflictRejected
        API-->>Reviewer: 409 Conflict (CASE_ALREADY_CLAIMED)
    end

    Note over OtherReviewer,API: 2. محاولة مراجع آخر الاستيلاء على الحجز الفعال (Blocked)
    OtherReviewer->>API: POST /api/administration/verification-cases/{caseId}/claim
    API->>Engine: فحص الحجز
    Engine->>DB: التحقق من ActiveClaim
    DB-->>Engine: حجز فعال موجود للمشرف A (ExpiresAtUtc > UtcNow)
    API-->>OtherReviewer: 409 Conflict (CASE_ALREADY_CLAIMED)

    Note over Reviewer,API: 3. تجديد الحجز قبل انتهاء الصلاحية (Renew Claim)
    Reviewer->>API: POST /api/administration/verification-cases/{caseId}/claims/{claimId}/renew
    API->>Engine: تجديد الحجز (caseId, claimId, reviewerId)
    Engine->>DB: فحص مطابقة ActiveClaimId والمالك والصلاحية (UtcNow < ExpiresAtUtc)
    alt الحجز مطابق ونشط ولم ينتهِ
        DB-->>DB: تمديد ExpiresAtUtc = UtcNow + 30 دقيقة<br/>بقاء Status = Active وزيادة RenewalCount
        DB->>Audit: تسجيل حدث CaseClaimRenewed (ActorAdminId, CaseId, ClaimId, OldExpiresAtUtc, NewExpiresAtUtc, RenewalCount)
        API-->>Reviewer: 200 OK (claimId, caseId, renewalCount, renewedAtUtc, newExpiresAtUtc, remainingMinutes=30)
    else الحجز منتهٍ أو ClaimId متقادم/غير صالح
        API-->>Reviewer: 409 Conflict (CLAIM_EXPIRED_OR_INVALID)
    end

    Note over Reviewer,API: 4. تحرير الحجز طوعياً (Release Claim) ومحاولة غير المالك
    Reviewer->>API: POST /api/administration/verification-cases/{caseId}/claims/{claimId}/release
    API->>Engine: التحقق من المالك ومطابقة ActiveClaimId
    alt المالك مطابق والحجز نشط
        DB-->>DB: تحديث Claim إلى Released، وCase إلى Open، وتصفير ActiveClaimId وClaimedByAdminId
        Engine->>UM: تنسيق عودة VerificationRequest.status = Submitted (دون إنشاء طلب أو دورة جديدة)
        DB->>Audit: تسجيل حدث CaseClaimReleased (ActorAdminId, CaseId, ClaimId, ReleasedAtUtc, Reason)
        API-->>Reviewer: 200 OK
    else محاولة تحرير من غير المالك
        DB->>Audit: تسجيل محاولة التحرير غير المصرح بها (ActorAdminId, CaseId, ClaimId, Result=Forbidden)
        API-->>Reviewer: 403 Forbidden
    end
```

### 5.3. القواعد المعتمدة للانتهاء، `Background Sweeper`، حالة الطلب، و`FIFO` (`ADM-02-01`–`ADM-02-05`)

1. **اعتماد `Background Sweeper` وعزل `GET` الطابور (`ADM-02-02`):**
   - يُعتمد وجود **`Background Sweeper`** لمعالجة الحجوزات المنتهية تلقائياً بعد `30 دقيقة`: يوسم الحجز المنتهي بحالة `Expired`، ويعيد `VerificationCase.CaseStatus` إلى `Open` (مع تصفير `ActiveClaimId` و`ClaimedByAdminId`)، وينسّق إعادة `VerificationRequest.status` إلى `Submitted` مع `UserManagement`، ويسجل حدث `CaseClaimExpired` مرة واحدة فقط مع منع المعالجة المكررة ومنع تكرار تسجيل الحدث.
   - يبقى استعلام `GET /api/administration/verification-queue` عملية **`Read-Only` تماماً** لا تنفذ أي كتابة على قاعدة البيانات ولا تسجل أحداثاً. _(لا تُفترض تفاصيل جدولة أو تواتر زمني للـ `Background Sweeper` دون مصدر معتمد.)_
2. **حالة `VerificationRequest` عند الحجز والتحرير والانتهاء (`ADM-02-01`):**
   - عند نجاح الحجز: `VerificationRequest.status = UnderReview`.
   - عند التحرير الطوعي أو معالجة انتهاء الحجز: تعود إلى `Submitted` (بملكية `UserManagement` لحالة الطلب).
   - عند نجاح حجز جديد: تعود إلى `UnderReview`.
   - لا يُنشأ `VerificationRequest` أو `VerificationCycle` جديد بسبب التحرير أو انتهاء الحجز.
3. **حالات `VerificationClaim.ClaimStatus` المعتمدة (`ADM-02-03`):**
   - تقتصر القيم المعتمدة على: **`Active`، `Released`، `Expired`، `ForceReleased`** فقط.
   - أثناء التجديد تبقى حالة الحجز **`Active`**، وتُزاد `RenewalCount++`، وتُمدد `ExpiresAtUtc` بمقدار `30 دقيقة` من وقت التجديد، ويُسجل `CaseClaimRenewed`؛ ولا تُستخدم `Renewed` ولا `Superceded` كقيم حالة.
4. **ربط الحجز بالقضية والدورة (`ADM-02-04`):**
   - يحمل سجل `VerificationClaim` كلاً من **`CaseId`** و**`CycleId`** (لتحديد الدورة التي جرى عليها الحجز)، مع بقاء القفل الحصري على مستوى `VerificationCase` (`1` حجز نشط لكل قضية) وحفظ سجل الحجوزات التاريخي.
5. **ثبات ترتيب `FIFO` بعد التحرير أو الانتهاء (`ADM-02-05`):**
   - يبقى ترتيب `FIFO` في الطابور بعد التحرير الطوعي أو انتهاء الحجز وفق **`SubmittedAtUtc ASC` للدورة الحالية**، ولا يؤدي التحرير أو انتهاء الحجز إلى ترحيل القضية لنهاية الطابور؛ وإنما تنشأ دورة جديدة بوقت تقديم جديد فقط عند إعادة التقديم من المستخدم.

### 5.4. قواعد العمل، عقود الـ APIs، الكيانات، التدقيق، والحالات الاستثنائية (`SC-ADM-02` §§4–14 — محدث)

- **قواعد العمل الأساسية (`Approved` + `Existing Technical Specification`):** `Strict Single Active Lock`، `No Lock Stealing` (`409 CASE_ALREADY_CLAIMED`)، `Atomic Concurrency Control` (`SELECT FOR UPDATE` / `RowVersion`)، `TTL = 30m` UTC، `Background Sweeper`، حظر التجديد بعد الانتهاء (`409 CLAIM_EXPIRED_OR_INVALID`)، حظر تحرير حجز الغير (`403 Forbidden` + تدقيق أمني)، عزل قرارات الحكم، `Unique ClaimId`، فحص `X-Claim-Id` و`UtcNow < ExpiresAtUtc` و`ReviewerId` عند كل كتابة، وحظر التجاوز الإداري هنا.
- **العقود التفصيلية (`Proposed Technical Design` — المصادقة: `Authorization: Bearer <AdminToken>` لأدوار `VerificationReviewer`, `Admin`, `SuperAdmin`):**
  1. **حجز القضية:** `POST /api/administration/verification-cases/{caseId}/claim`
     - _الاستجابة الناجحة (`200 OK`):_

```json
{
  "success": true,
  "data": {
    "claimId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "cycleId": "c1d2e3f4-5678-90ab-cdef-1234567890ab",
    "reviewerId": "88888888-4444-4444-4444-121212121212",
    "claimedAtUtc": "2026-11-24T10:00:00Z",
    "expiresAtUtc": "2026-11-24T10:30:00Z",
    "ttlMinutes": 30
  },
  "message": "تم حجز القضية بنجاح وقفلها للمراجعة لمدة 30 دقيقة."
}
```

     - *استجابة التعارض (`409 Conflict`):* `code = "CASE_ALREADY_CLAIMED"`.

2. **تجديد الحجز:** `POST /api/administration/verification-cases/{caseId}/claims/{claimId}/renew`
   - _التحقق:_ مطابقة `claimId` لـ `ActiveClaimId`، وملكية `ReviewerId`، وسريان الوقت (`UtcNow < ExpiresAtUtc`).
   - _الاستجابة الناجحة (`200 OK`):_

```json
{
  "success": true,
  "data": {
    "claimId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "renewalCount": 1,
    "renewedAtUtc": "2026-11-24T10:20:00Z",
    "newExpiresAtUtc": "2026-11-24T10:50:00Z",
    "remainingMinutes": 30
  },
  "message": "تم تجديد الحجز بنجاح لمدة 30 دقيقة إضافية."
}
```

     - *استجابة الانتهاء أو عدم الصلاحية (`409 Conflict` فقط):*

```json
{
  "success": false,
  "error": {
    "code": "CLAIM_EXPIRED_OR_INVALID",
    "message": "لا يمكن تجديد الحجز؛ لقد انتهت صلاحيته الزمنية أو لم يعد نشطاً."
  }
}
```

3. **تحرير الحجز طوعياً:** `POST /api/administration/verification-cases/{caseId}/claims/{claimId}/release`
   - _الطلب (Body اختياري):_ `{ "reason": "تحويل لعدم التفرغ الحالي" }`.
   - _التحقق:_ المالك فقط (`ReviewerId`) ومطابقة `claimId`.
   - _الاستجابة (`200 OK`):_ `{ "success": true, "message": "تم تحرير القضية بنجاح وأعيدت إلى الطابور العام للمراجعة." }`.
   - _الأخطاء:_ `401 Unauthorized`، `403 Forbidden` (عند محاولة مراجع تحرير حجز زميله — دون تعديل القضية أو الحجز ومع تسجيل المحاولة في `AdminAuditLogs`)، `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID` إذا كان `claimId` منتهياً أو متقادماً).

- **الكيانات التصورية لحقول الحجز (`ADM-02-03`, `ADM-02-04`, `ADM-02-07` — دون تخزين أسماء الموظفين):**
  - حقول الحجز على `VerificationCase`: `ActiveClaimId (Guid?)`, `ClaimedByAdminId (Guid?)`, `ClaimedAtUtc (DateTimeOffset?)`, `ClaimExpiresAtUtc (DateTimeOffset?)`, `RowVersion (uint)`. _(تُجلب أسماء الموظفين عند العرض فقط، ولا يُخزَّن `ClaimedByReviewerName`.)_
  - `VerificationClaim`: `Id (Guid — ClaimId)`, `CaseId (Guid)`, `CycleId (Guid)`, `ReviewerId (Guid)`, `Status (ClaimStatus: Active, Released, Expired, ForceReleased)`, `ClaimedAtUtc (DateTimeOffset)`, `ExpiresAtUtc (DateTimeOffset)`, `ReleasedAtUtc (DateTimeOffset?)`, `RenewalCount (int)`, `ClaimVersion (uint)`. _(لا يُخزَّن `ReviewerName` في الكيان.)_

- **جدول أحداث التدقيق (`AdminAuditLogs` — `ADM-02-06`, `ADM-02-07`):**

| الحدث المسجل (`ActionType`)       | البيانات الموثقة إجبارياً                                                                 | التفسير والغرض الرقابي                                                   |
| --------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `CaseClaimed`                     | `ActorAdminId`, `CaseId`, `CycleId`, `ClaimId`, `ClaimedAtUtc`, `ExpiresAtUtc`            | توثيق لحظة استلام المشرف للملف وقفل التزامن.                             |
| `CaseClaimRenewed`                | `ActorAdminId`, `CaseId`, `ClaimId`, `OldExpiresAtUtc`, `NewExpiresAtUtc`, `RenewalCount` | إثبات التمديد المشروع للمهلة مع بقاء الحالة `Active`.                    |
| `CaseClaimReleased`               | `ActorAdminId`, `CaseId`, `ClaimId`, `ReleasedAtUtc`, `Reason`                            | توثيق تنازل المراجع عن القضية وإعادتها للطابور.                          |
| `CaseClaimExpired`                | `CaseId`, `ClaimId`, `OriginalReviewerId`, `ExpiredAtUtc`                                 | تسجيل إسقاط القفل تلقائياً عبر `Background Sweeper` مرة واحدة دون تكرار. |
| `CaseClaimConflictRejected`       | `ActorAdminId`, `CaseId`, `ActiveClaimId`, `ConflictTimestamp`                            | رصد محاولات الاستيلاء الفاشلة على القضايا المحجوزة.                      |
| `UnauthorizedClaimReleaseAttempt` | `ActorAdminId`, `CaseId`, `ClaimId`, `Operation`, `TimestampUtc`, `Result` (`Forbidden`)  | رصد محاولة تحرير حجز يملكه مراجع آخر دون أسرار جلسة أو `PII` حساسة.      |

- **الحالات الاستثنائية ومعالجة الأخطاء (`SC-ADM-02` §14 — محدث):**
  1. **التنافس المتزامن الدقيق (`Sub-millisecond Race Condition`):** تفوز المعاملة الأسبق على قفل الصف، وتفشل الثانية بـ `409 Conflict` (`CASE_ALREADY_CLAIMED`).
  2. **تجديد حجز منتهٍ ولو بثانية:** يُرفض فوراً بـ `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID`).
  3. **تحرير حجز يملكه مراجع آخر:** يُرفض فوراً بـ `403 Forbidden` دون أي تعديل وتُسجل المحاولة في `AdminAuditLogs`.
  4. **الطلبات المتأخرة (`Out-of-order / Stale ClaimId`):** أي طلب يحمل `ClaimId` غير مطابق لـ `ActiveClaimId` يُرفض بـ `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID`) دون مساس بالحجز النشط.
  5. **انقطاع اتصال المراجع:** ينتهي القفل بعد `30 دقيقة` ويعالجه `Background Sweeper` بإرجاع القضية إلى `Open` والطلب إلى `Submitted` مع بقاء ترتيب `FIFO` وفق `SubmittedAtUtc ASC`.

### 5.5. معايير القبول التفصيلية (`SC-ADM-02` §16 — محدث وفق `ADM-02-01`–`07`)

- **`AC-ADM02-01`**: حجز حصري فعال واحد فقط لكل قضية على مستوى `VerificationCase` (`CaseStatus = Claimed` و`ActiveClaimId` حصري وارتباط `VerificationClaim` بـ `CaseId` و`CycleId`).
- **`AC-ADM02-02`**: ضبط `ExpiresAtUtc = ClaimedAtUtc + 30 Minutes` بتوقيت UTC.
- **`AC-ADM02-03`**: قبول التجديد من المالك قبل انتهاء المهلة وتمديد `30 دقيقة` من وقت التجديد مع زيادة `RenewalCount` وبقاء `ClaimStatus = Active`.
- **`AC-ADM02-04` (`Modified by Approved Decision`)**: رفض تجديد الحجز المنتهي (`UtcNow >= ExpiresAtUtc`) برمز `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID` — دون `410 Gone`).
- **`AC-ADM02-05`**: توليد `ClaimId` فريد لكل حجز جديد دون إعادة استخدام معرف سابق.
- **`AC-ADM02-06`**: رفض الطلبات المتأخرة (`Stale ClaimId`) بـ `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID`) دون المساس بالحجز النشط الجديد.
- **`AC-ADM02-07`**: حظر استيلاء مراجع آخر على حجز سارٍ برمز `409 Conflict` (`CASE_ALREADY_CLAIMED`).
- **`AC-ADM02-08` (`Modified by Approved Decision`)**: منع مراجع من تحرير حجز يملكه زميله برمز `403 Forbidden` دون تعديل القضية أو الحجز وتسجيل المحاولة في `AdminAuditLogs`.
- **`AC-ADM02-09`**: إعادة القضية إلى `Open` وتصفير `ActiveClaimId` وتحويل الحجز إلى `Released` عند التحرير الطوعي، وعودة `VerificationRequest.status` إلى `Submitted` مع ثبات ترتيب `FIFO`.
- **`AC-ADM02-10` (`Modified by Approved Decision`)**: معالجة انتهاء مهلة الـ 30 دقيقة عبر `Background Sweeper` وإعادة القضية إلى `Open` والطلب إلى `Submitted` وتسجيل `CaseClaimExpired` مرة واحدة دون تكرار ودون قرار آلي.
- **`AC-ADM02-11` (`Modified by Approved Decision`)**: تبقى `VerificationSnapshot` والمسودات و`edit_version` معزولة تماماً، وتتحول `VerificationRequest.status` إلى `UnderReview` عند الحجز وتعود إلى `Submitted` عند التحرير/الانتهاء (`DEC-ADM-002`, `T-02`).
- **`AC-ADM02-12`**: التحقق من `ClaimId` وسريان المهلة والملكية عند كل عملية تدقيق أو قرار لاحقة.
- **`AC-ADM02-13`**: توثيق كافة أحداث الحجز والتعارض ومحاولات التحرير غير المصرح بها في `admin_audit_logs` بـ `ActorAdminId` دون `ReviewerName` ودون أسرار أو `PII`.
- **`AC-ADM02-14`**: حظر التجاوز الإداري وكسر الحجز في هذا المسار (مؤجل لـ `SC-ADM-06`).
- **`AC-ADM02-15`**: ضمان الذرية عند التزامن الدقيق (`Sub-millisecond Race Condition` -> فوز واحد و`409` للآخر).
- **`AC-ADM02-16`**: إرجاع `claimId`, `expiresAtUtc`, `reviewerId`, `caseId` فور نجاح الحجز/التجديد.
- **`AC-ADM02-17`**: حظر غير المصادق (`401`) وغير المخول إدارياً (`403`).
- **`AC-ADM02-18`**: عدم إحداث أي آثار جانبية على مسودات المستخدم أو مستنداته أو لقطاته (`AD-028`, `SC-10`).

---

<a id="admin-spec-section-6"></a>

## 6. تدقيق اللقطة المجمدة والمستندات والمعاينة الآمنة (`SC-ADM-03` / `DEC-ADM-003`)

- **المصدر:** `SC-ADM-03` _(أُغلقت وحُذفت بعد نقل كامل قراراتها وتفاصيلها التقنية — محدثة بقرارات `ADM-03-01`–`ADM-03-06`)_ | **الحاكم:** `DEC-ADM-003` (`D-15`–`D-21`), `DEC-EVO-02.4.B`, `DEC-EVO-03.5`.

### 6.1. الغرض، الأدوار، والشروط السابقة (`Approved` + `Existing Technical Specification`)

- **الغرض:** استعراض اللقطة المجمدة (`SnapshotDataPayload`) كما قُدمت، ومعاينة الوثائق عبر `Reverse Proxy` مع التحقق التشفيري `SHA-256`، وتقييم كل وثيقة مستقلاً على مستوى دورة المراجعة دون إصدار قرار نهائي للقضية.
- **الأدوار:** `VerificationReviewer`, `Admin`, `SuperAdmin` (لحامل `Active Claim` فقط؛ ويُرفض أي مستخدم عادي بـ `401`/`403`).
- **الشروط السابقة:** `CaseStatus == Claimed`، `X-Claim-Id == ActiveClaimId`، `UtcNow < ExpiresAtUtc`، ومطابقة `ReviewerId`.

### 6.2. التدفق الأساسي وبث `Reverse Proxy` (`SC-ADM-03` §4 — محدث)

```mermaid
sequenceDiagram
    autonumber
    actor Reviewer as المراجع الإداري
    participant AdminUI as AdminWeb
    participant AdminAPI as Administration Reverse Proxy / Audit API
    participant AdminDB as administration schema
    participant UM_API as UserManagement Stream / Snapshot Contract
    participant Storage as Physical Disk Storage

    Note over Reviewer,AdminAPI: 1. طلب تفاصيل القضية واللقطة المجمدة (Get Case Details)
    Reviewer->>AdminUI: النقر على القضية المحجوزة
    AdminUI->>AdminAPI: GET /api/administration/verification-cases/{caseId}<br/>Headers: X-Claim-Id: {claimId}
    AdminAPI->>AdminDB: التحقق من الحجز الفعال (ClaimId == ActiveClaimId && UtcNow < ExpiresAtUtc && ReviewerId)
    alt الحجز منتهٍ أو غير صالح
        AdminAPI-->>AdminUI: 409 Conflict (CLAIM_EXPIRED_OR_INVALID)
    else الحجز سارٍ ومملوك للمراجع
        AdminAPI->>UM_API: قراءة SnapshotDataPayload وقائمة وثائق اللقطة (Read-Only)
        AdminAPI->>AdminDB: قراءة التقييمات المحفوظة في DocumentAuditRecord للدورة الحالية (إن وجدت)
        AdminAPI-->>AdminUI: 200 OK (CaseDetailDto)
    end

    Note over Reviewer,Storage: 2. معاينة مستند محمي عبر Reverse Proxy
    Reviewer->>AdminUI: طلب معاينة وثيقة
    AdminUI->>AdminAPI: GET /api/administration/verification-cases/{caseId}/documents/{snapshotDocumentId}/preview<br/>Headers: X-Claim-Id
    AdminAPI->>AdminDB: التحقق من RBAC + الحجز النشط + ClaimId + ملكية المراجع
    AdminAPI->>UM_API: GET /api/user-management/snapshots/{snapshotId}/documents/{snapshotDocumentId}/stream
    UM_API->>UM_API: التحقق من انتماء الوثيقة للقطة (SnapshotId == doc.SnapshotId)
    UM_API->>Storage: فحص وجود الملف وحساب SHA-256 ومطابقتها مع Snapshot
    alt البصمة متطابقة والملف سليم
        UM_API-->>AdminAPI: 200 OK (FileStream)
        AdminAPI-->>AdminUI: 200 OK (inline + nosniff + no-store)
    else الملف مفقود أو لا ينتمي للقطة
        UM_API-->>AdminAPI: 404 Not Found (DOCUMENT_NOT_FOUND)
        AdminAPI-->>AdminUI: 404 Not Found (DOCUMENT_NOT_FOUND)
    else عدم تطابق SHA-256
        UM_API-->>AdminAPI: فشل التحقق التشفيري
        AdminAPI->>AdminDB: تسجيل DocumentIntegrityCheckFailed + تنبيه أمني
        AdminAPI-->>AdminUI: 500 Internal Server Error (DOCUMENT_INTEGRITY_CHECK_FAILED)
    end

    Note over Reviewer,AdminDB: 3. التقييم الحبيبي للمستند (Granular Document Review)
    Reviewer->>AdminUI: تحديد نتيجة التقييم (Accepted / Rejected / RequiresClarification) + ReasonCode + Notes
    AdminUI->>AdminAPI: PUT /api/administration/verification-cases/{caseId}/documents/{snapshotDocumentId}/review<br/>Headers: X-Claim-Id
    AdminAPI->>AdminDB: التحقق من الحجز الساري + ارتباط CaseId وCycleId وSnapshotDocumentId + كتالوج ReasonCode
    AdminAPI->>AdminDB: إنشاء أو تحديث سجل DocumentAuditRecord الواحد للدورة (AuditRecordVersion++)
    AdminAPI->>AdminDB: تسجيل DocumentAuditRecorded في AdminAuditLogs (بدون ReviewerNotes)
    AdminAPI-->>AdminUI: 200 OK (DocumentAuditResultDto)
```

### 6.3. قواعد العمل التفصيلية والقرارات المعتمدة (`SC-ADM-03` §5 و`ADM-03-01`–`06`)

- **`BR-01`** _(Approved)_: اشتراط الحجز الفعال لفتح تفاصيل القضية أو معاينة وثائقها.
- **`BR-02`** _(Approved)_: عرض البيانات حصراً من `VerificationSnapshot.SnapshotDataPayload` دون المسودة الحية.
- **`BR-03`** _(Approved)_: حظر كشف `StoragePath`، والبث حصراً عبر **`Reverse Proxy`** (`DEC-ADM-003` `D-17`).
- **`BR-04`** _(Modified by `ADM-03-04`)_: التحقق من `SnapshotId == Document.SnapshotId` ووجود الملف الفيزيائي، وإرجاع **`404 Not Found`** (`DOCUMENT_NOT_FOUND`) عند عدم الانتماء أو فقدان الملف.
- **`BR-05`** _(Modified by `ADM-03-04`)_: التحقق من تطابق `SHA-256` قبل البث؛ وعند عدم التطابق يُمنع بث الملف تماماً، ويُرجع **`500 Internal Server Error`** (`DOCUMENT_INTEGRITY_CHECK_FAILED`)، ويُسجل حدث `DocumentIntegrityCheckFailed` مع تنبيه أمني، ولا يُسمح بتجاوز التحقق.
- **`BR-06`** _(Modified by Approved Decision)_: التقييم الحبيبي المستقل لكل وثيقة باختيار `Accepted`, `Rejected`, أو `RequiresClarification` (`DEC-ADM-003` `D-19`).
- **`BR-07`** _(Modified by `ADM-03-06`)_: إلزامية `ReasonCode` (من الكتالوج المركزي الموحد) و`Notes` عند `Rejected` أو `RequiresClarification` (`400 Bad Request` عند النقص).
- **`BR-08`** _(Modified by `ADM-03-01`, `ADM-03-03`)_: حفظ التقييمات في `administration.document_audit_records` دون تعديل سجلات `UserManagement` ودون إنشاء `Foreign Keys` مباشرة بين الموديولات، مع ربط كل سجل بـ `CaseId` و`CycleId` و`SnapshotDocumentId` والتحقق من ارتباطها على مستوى منطق الموديول.
- **`BR-09`** _(Modified by `ADM-02-06`)_: تمرير `X-Claim-Id` والتحقق الذري من سريان الحجز عند كل عملية قراءة أو معاينة أو كتابة (`409 Conflict` — `CLAIM_EXPIRED_OR_INVALID` دون `410 Gone`).
- **`BR-10`** _(Approved)_: حظر اتخاذ القرار النهائي للقضية داخل مسار تقييم الوثائق (مؤجل لـ `SC-ADM-04`/`05`).
- **`BR-11`** _(Modified by `ADM-03-02`, `ADM-03-03`)_: إمكانية تعديل تقييم وثيقة أثناء سريان الحجز بتحديث سجل `DocumentAuditRecord` الواحد داخل الدورة مع زيادة `AuditRecordVersion++`؛ والاحتفاظ بالتقييمات المسجلة عند تحرير الحجز أو انتهائه داخل نفس الدورة ليُكملها المراجع الجديد أو يعدّلها بعد حجزه دون إعادتها تلقائياً إلى `PendingReview` ومع بقاء أثر المراجع السابق في `AdminAuditLogs`.
- **`BR-12`** _(Modified by `ADM-03-05`)_: تسجيل أحداث العرض والمعاينة والتدقيق وفشل السلامة في `AdminAuditLogs` بـ `ActorAdminId`، مع بقاء `ReviewerNotes` في `DocumentAuditRecord` فقط وعدم نسخها إلى `AdminAuditLogs`، وحظر تسجيل محتوى الملف أو بايتاته أو مسار تخزينه أو أي `PII`.
- **حوكمة وكتالوج `ReasonCode` المعتمد للمرحلة الأولى (`ADM-03-06` + `ADM-07-02` في `DEC-ADM-007` — نطاق `PersonalIdentity` فقط):**
  - تدير `Administration` كتالوجاً مركزياً موحداً لرموز أسباب تقييم الوثائق ورفض الهوية في المرحلة الأولى لنطاق **`PersonalIdentity` فقط** (12 كوداً معتمداً؛ لا يُوسَّع ليشمل مستندات التاجر أو السائق أو التراخيص التجارية والمهنية):
    - **أ. أكواد المستندات (7 أكواد):**

| `ReasonCode` | المعنى |
|---|---|
| `BLURRY_IMAGE` | صورة المستند غير واضحة |
| `DOCUMENT_UNREADABLE` | محتوى المستند غير قابل للقراءة |
| `DOCUMENT_INCOMPLETE` | المستند غير مكتمل |
| `WRONG_DOCUMENT_TYPE` | نوع المستند المرفق غير صحيح |
| `DOCUMENT_EXPIRED` | المستند منتهي الصلاحية |
| `DOCUMENT_DAMAGED` | المستند تالف أو متضرر |
| `DOCUMENT_DATA_MISMATCH` | بيانات المستند لا تتطابق مع البيانات المطلوبة |

    - **ب. أكواد الحقول (3 أكواد):**

| `ReasonCode` | المعنى |
|---|---|
| `REQUIRED_FIELD_MISSING` | حقل مطلوب غير موجود |
| `FIELD_DATA_MISMATCH` | بيانات الحقل لا تتطابق مع البيانات المطلوبة |
| `FIELD_UNREADABLE` | قيمة الحقل غير واضحة أو غير قابلة للقراءة |

    - **ج. الأكواد العامة (2 كودان):**

| `ReasonCode` | المعنى |
|---|---|
| `GENERAL_CLARIFICATION_REQUIRED` | يتطلب الطلب توضيحًا عامًا |
| `IDENTITY_INFORMATION_INCONSISTENT` | توجد معلومات متعارضة في بيانات الهوية |

  - **قواعد الحوكمة والاستخدام (`ADM-07-02`):**
    1. قيم `ReasonCode` ثابتة وفريدة، ولا يُستخدم النص الحر بديلاً عنها.
    2. يرتبط كل كود بنوع الهدف المناسب (`Document`, `Field`, `GeneralClarification`) وبنوع المستند أو الحقل عند اللزوم.
    3. لكل قيمة وصف مفهوم للمستخدم وإرشادات افتراضية تساعده على معالجة المشكلة، مع السماح بتقديم `UserActionGuidance` مخصص للحالة عند الحاجة لتوجيه أكثر تحديداً.
    4. تبقى `Notes` إلزامية عند اختيار `Rejected` أو `RequiresClarification`، وتبقى `ReviewerNotes` ملاحظات داخلية تخص الإدارة فقط ولا تُعامل نصاً موجهاً للمستخدم أو بديلاً عن `UserActionGuidance`.
    5. لا يُحذف أي `ReasonCode` سبق استخدامه في سجلات تاريخية؛ يمكن تعطيله للاستخدامات المستقبلية مع الاحتفاظ بإمكانية قراءة السجلات السابقة.
    6. يحافظ الكتالوج على قرارات `DocumentAuditRecord` و`RejectionReasonItems` وآلية الاحتفاظ بالتاريخ المعتمدة سابقاً دون تغيير.

### 6.4. الحالات، مخطط الانتقالات، العقود، الكيان، الأحداث، والاختبارات (`SC-ADM-03` §§6–14 — محدث)

- **`DocumentAuditStatus`:** `PendingReview` (افتراضي)، `Accepted`، `Rejected`، `RequiresClarification` (وتُحفظ التقييمات داخل الدورة نفسها عند انتقال الحجز وفق `ADM-03-02`).

```mermaid
stateDiagram-v2
    [*] --> PendingReview: إنشاء القضية/الدورة واستيعاب اللقطة
    PendingReview --> Accepted: مراجعة الوثيقة وتأكيد مطابقتها
    PendingReview --> Rejected: فحص الوثيقة وثبوت عدم أهليتها (ReasonCode + Notes)
    PendingReview --> RequiresClarification: الحاجة لإعادة رفع/توضيح (ReasonCode + Notes)
    Accepted --> Rejected: إعادة تقييم أثناء الحجز (AuditRecordVersion++)
    Accepted --> RequiresClarification: إعادة تقييم أثناء الحجز (AuditRecordVersion++)
    Rejected --> Accepted: تصحيح التقييم أثناء الحجز (AuditRecordVersion++)
    Rejected --> RequiresClarification: تعديل التوصيف (AuditRecordVersion++)
    RequiresClarification --> Accepted: تصحيح التقييم (AuditRecordVersion++)
    RequiresClarification --> Rejected: تعديل إلى رفض قاطع (AuditRecordVersion++)
```

- **العقود التفصيلية (`Proposed Technical Design` — تتطلب جميعها `Authorization: Bearer <AdminToken>` و`X-Claim-Id: {claimId}` لأدوار `VerificationReviewer`, `Admin`, `SuperAdmin`):**
  1. **تفاصيل القضية واللقطة:** `GET /api/administration/verification-cases/{caseId}`
     - _الاستجابة الناجحة (`200 OK` — مواءَمة مع `PrimaryIntent`, `CycleNumber`, `CycleId`, وعزل `PersonalIdentity`):_

```json
{
  "success": true,
  "data": {
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "cycleId": "c1d2e3f4-5678-90ab-cdef-1234567890ab",
    "cycleNumber": 1,
    "submissionNumber": 1,
    "primaryIntent": "Driver",
    "caseStatus": "Claimed",
    "claimedByAdminId": "88888888-4444-4444-4444-121212121212",
    "claimExpiresAtUtc": "2026-11-24T10:30:00Z",
    "submittedAtUtc": "2026-11-24T08:30:00Z",
    "snapshot": {
      "snapshotId": "b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e",
      "personalData": {
        "fullName": "سالم أحمد باعباد",
        "nationalId": "1098765432",
        "dateOfBirth": "1990-05-15",
        "gender": "Male"
      }
    },
    "documents": [
      {
        "snapshotDocumentId": "c3d4e5f6-a7b8-9c0d-1e2f-3a4b5c6d7e8f",
        "documentType": "IdentityFront",
        "fileName": "national_id_front.jpg",
        "contentType": "image/jpeg",
        "fileSizeBytes": 1048576,
        "uploadedAtUtc": "2026-11-24T08:25:00Z",
        "auditStatus": "PendingReview",
        "rejectionReasonCode": null,
        "reviewerNotes": null
      }
    ]
  }
}
```

     - *الأخطاء:* `401`/`403`، `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID`).

2. **المعاينة الآمنة عبر `Reverse Proxy`:** `GET /api/administration/verification-cases/{caseId}/documents/{snapshotDocumentId}/preview`
   - _الاستجابة الناجحة (`200 OK`):_ بث الملف (`FileStream`) برؤوس `Content-Type`، و`Content-Disposition: inline; filename="preview.jpg"`، و`X-Content-Type-Options: nosniff`، و`Cache-Control: no-store, no-cache, must-revalidate` (يستدعي داخلياً `GET /api/user-management/snapshots/{snapshotId}/documents/{snapshotDocumentId}/stream` وفق `OD-SC10-02`).
   - _الأخطاء المعتمدة (`ADM-03-04`):_ `401`/`403`، `404 Not Found` (`DOCUMENT_NOT_FOUND` — عند عدم انتماء الوثيقة للقطة أو عدم وجود الملف الفيزيائي)، `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID`)، `500 Internal Server Error` (`DOCUMENT_INTEGRITY_CHECK_FAILED` — عند فشل تطابق `SHA-256` مع منع البث وتسجيل `DocumentIntegrityCheckFailed` وتنبيه أمني).
3. **حفظ تقييم المستند:** `PUT /api/administration/verification-cases/{caseId}/documents/{snapshotDocumentId}/review`
   - _جسم الطلب:_

```json
{
  "status": "Rejected",
  "rejectionReasonCode": "EXPIRED_DOCUMENT",
  "notes": "صلاحية الوثيقة منتهية، يرجى تجديدها ورفع النسخة السارية."
}
```

     - *الاستجابة الناجحة (`200 OK`):*

```json
{
  "success": true,
  "data": {
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "cycleId": "c1d2e3f4-5678-90ab-cdef-1234567890ab",
    "snapshotDocumentId": "c3d4e5f6-a7b8-9c0d-1e2f-3a4b5c6d7e8f",
    "status": "Rejected",
    "rejectionReasonCode": "EXPIRED_DOCUMENT",
    "notes": "صلاحية الوثيقة منتهية، يرجى تجديدها ورفع النسخة السارية.",
    "evaluatedAtUtc": "2026-11-24T10:15:30Z",
    "auditRecordVersion": 1
  },
  "message": "تم تسجيل تقييم المستند بنجاح."
}
```

     - *الأخطاء:* `400 Bad Request` (نقص السبب/الملاحظة أو رمز غير صالح)، `401`/`403`، `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID`).

- **الكيان التصوري `DocumentAuditRecord` (`SC-ADM-03` §7.1 — محدث وفق `ADM-03-01`, `ADM-03-03`):**

```csharp
public class DocumentAuditRecord
{
    public Guid Id { get; set; }
    public Guid CaseId { get; set; } // مرجع القضية في الإدارة
    public Guid CycleId { get; set; } // مرجع دورة المراجعة في الإدارة (ADM-03-01)
    public Guid SnapshotDocumentId { get; set; } // مرجع مستند اللقطة في UserManagement (دون FK عبر الموديولات)
    public Guid ReviewerId { get; set; } // معرف المشرف المقيّم الأخير
    public DocumentAuditStatus Status { get; set; } // PendingReview, Accepted, Rejected, RequiresClarification
    public string? RejectionReasonCode { get; set; } // رمز ثابت من كتالوج ReasonCode (إلزامي عند Rejected / RequiresClarification)
    public string? ReviewerNotes { get; set; } // تبقى هنا فقط ولا تُنسخ إلى AdminAuditLogs (ADM-03-05)
    public DateTimeOffset EvaluatedAtUtc { get; set; }
    public uint AuditRecordVersion { get; set; } // يزداد عند كل تعديل للسجل الواحد في الدورة (ADM-03-03)
}
```

- **مخرجات القراءة من `UserManagement` (`Read-Only`):** `VerificationSnapshot.SnapshotDataPayload` و`VerificationSnapshotDocument` (`Id`, `DocumentType`, `FileName`, `ContentType`, `FileSizeBytes`, `UploadedAtUtc`, `Sha256Hash`).
- **جدول أحداث `AdminAuditLogs` (`SC-ADM-03` §12 — محدث وفق `ADM-03-03`, `ADM-03-05`, `ADM-02-07`):**

| الحدث (`EventName`)            | الحقول الموثقة إجبارياً                                                                           | ضوابط الخصوصية والحوكمة                                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `CaseDetailsViewed`            | `CaseId`, `CycleId`, `ClaimId`, `ActorAdminId`, `TimestampUtc`                                    | دون أي نصوص شخصية للمستخدم.                                                                                                             |
| `SnapshotDocumentPreviewed`    | `CaseId`, `SnapshotDocumentId`, `DocumentType`, `ActorAdminId`, `TimestampUtc`                    | دون محتوى الملف أو بايتاته أو `StoragePath`.                                                                                            |
| `DocumentAuditRecorded`        | `CaseId`, `CycleId`, `SnapshotDocumentId`, `ActorAdminId`, `Status`, `ReasonCode`, `TimestampUtc` | تبقى `ReviewerNotes` في `DocumentAuditRecord` فقط ولا تُنسخ هنا (`ADM-03-05`)، ويُسجل كل تعديل بحدث جديد دون حذف التاريخ (`ADM-03-03`). |
| `DocumentIntegrityCheckFailed` | `CaseId`, `SnapshotDocumentId`, `ExpectedHash`, `CalculatedHash`, `ActorAdminId`, `TimestampUtc`  | تنبيه أمني عاجل عند فشل `SHA-256` مع منع البث دون محتوى/بايتات/مسار الملف (`ADM-03-04`, `ADM-03-05`).                                   |

- **سيناريوهات الاختبار وحالات الفشل (`SC-ADM-03` §14 — محدث):** (1) الوصول بدون حجز سارٍ (`403`/`409`)؛ (2) انتهاء `TTL` بعد 31 دقيقة (`409 CLAIM_EXPIRED_OR_INVALID`)؛ (3) عدم تطابق `SHA-256` -> منع البث + `500 DOCUMENT_INTEGRITY_CHECK_FAILED` + حدث `DocumentIntegrityCheckFailed`؛ (4) فقدان الملف الفيزيائي أو عدم انتمائه للقطة -> `404 DOCUMENT_NOT_FOUND`؛ (5) بقاء وثيقة اللقطة قابلة للمعاينة بعد حذفها من المسودة (`SC-10`)؛ (6) رفض التقييم السلبي بلا `ReasonCode` أو `Notes` (`400 Bad Request`).

### 6.5. معايير القبول التفصيلية (`SC-ADM-03` §13 — محدث وفق `ADM-03-01`–`06`)

- **`AC-ADM03-01` (`BR-01`)**: رفض فتح تفاصيل القضية لغير حائز الحجز النشط (`409`/`403`).
- **`AC-ADM03-02` (`BR-02`)**: إرجاع `SnapshotDataPayload` المجمدة وعدم التأثر بتعديلات المسودة اللاحقة.
- **`AC-ADM03-03` (`BR-03`)**: إرجاع البيانات الوصفية للوثائق مع إخفاء `StoragePath` تماماً.
- **`AC-ADM03-04` (`BR-04`, `ADM-03-04`)**: رفض طلب معاينة وثيقة لا تنتمي للقطة القضية برمز `404 Not Found` (`DOCUMENT_NOT_FOUND`).
- **`AC-ADM03-05` (`BR-05`)**: التحقق من بصمة `SHA-256` بنسبة 100% قبل البث.
- **`AC-ADM03-06` (`BR-05`, `ADM-03-04`)**: وقف البث تماماً وإرجاع `500 Internal Server Error` (`DOCUMENT_INTEGRITY_CHECK_FAILED`) مع تسجيل `DocumentIntegrityCheckFailed` وتنبيه أمني عند عدم تطابق `SHA-256`.
- **`AC-ADM03-07` (`OD-SC10-02`)**: بث الصور/PDF برمز `200 OK` ونمط `inline` عبر `Reverse Proxy`.
- **`AC-ADM03-08` (`BR-06`, `ADM-03-01`)**: تسجيل التقييم الحبيبي المستقل لكل وثيقة (`Accepted`, `Rejected`, `RequiresClarification`) مرتبطاً بـ `CaseId` و`CycleId` و`SnapshotDocumentId`.
- **`AC-ADM03-09` (`BR-07`, `ADM-03-06`)**: رفض التقييم السلبي بدون `ReasonCode` (من الكتالوج المركزي) و`Notes` برمز `400 Bad Request`.
- **`AC-ADM03-10` (`BR-08`, `ADM-03-01`)**: حفظ التقييمات في `administration.document_audit_records` دون مساس بجداول `UserManagement` ودون `FK` عابرة للموديولات.
- **`AC-ADM03-11` (`BR-09`, `ADM-02-06`)**: رفض حفظ التقييم بعد انقضاء مهلة الـ 30 دقيقة برمز `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID` — دون `410 Gone`).
- **`AC-ADM03-12` (`BR-09`)**: رفض التقييم المرسل بـ `Stale ClaimId` بأمان (`409 CLAIM_EXPIRED_OR_INVALID`) دون إفساد الحجز الجديد.
- **`AC-ADM03-13` (`BR-10`)**: بقاء القضية `Claimed` وعدم إغلاقها تلقائياً عند تقييم وثيقة.
- **`AC-ADM03-14` (`BR-11`, `ADM-03-02`, `ADM-03-03`)**: تحديث سجل `DocumentAuditRecord` الواحد داخل الدورة مع زيادة `AuditRecordVersion++` عند التعديل، والاحتفاظ بالتقييمات عند انتقال الحجز ليُكملها المراجع الجديد أو يعدّلها دون إعادتها إلى `PendingReview`.
- **`AC-ADM03-15` (`BR-12`, `ADM-03-05`)**: تسجيل أحداث الاستعراض والمعاينة والتقييم في `admin_audit_logs` بالحقول المعتمدة و`ActorAdminId`.
- **`AC-ADM03-16` (`BR-12`, `ADM-03-05`)**: بقاء `ReviewerNotes` في `DocumentAuditRecord` فقط وخلو `admin_audit_logs` من `PII` ومحتوى/بايتات/مسارات الملفات.
- **`AC-ADM03-17`**: رفض المستخدمين العاديين وغير المصادقين (`401`/`403`).
- **`AC-ADM03-18` (`ADM-03-04`)**: إرجاع `404 Not Found` (`DOCUMENT_NOT_FOUND`) عند فقدان الملف الفيزيائي دون انهيار الواجهة.
- **`AC-ADM03-19` (`Modified by Approved Decision`)**: دعم فحص وثائق الهوية لجميع فئات `PrimaryIntent` (`Customer`, `Driver`, `TransportPartner`) مع عزل لقطة `PersonalIdentity` عن الوثائق التخصصية (`DEC-ADM-003` `L560`, `DEC-EVO-02.4.B`).
- **`AC-ADM03-20` (`SC-10`)**: استمرار قابلية معاينة وثيقة اللقطة حتى لو حذفها المستخدم من مسودته النشطة.

---

<a id="admin-spec-section-7"></a>

## 7. اعتماد الهوية الشخصية والترقية الذرية (`SC-ADM-04` / `DEC-ADM-004`)

- **المصدر:** `SC-ADM-04` _(أُغلقت وحُذفت بعد نقل كامل قراراتها وتفاصيلها التقنية — محدثة بقرارات `ADM-04-01`–`ADM-04-06`)_ و`POL-ADM-01` | **الحاكم:** `DEC-ADM-004` (`D-22`–`D-25`), `DEC-USER-001.3`, `DEC-EVO-02.3`, `DEC-EVO-02.4.A–C`.

### 7.1. الغرض، الأدوار، والشروط السابقة (`Approved` + `Existing Technical Specification`)

- **الغرض:** اعتماد **الهوية الشخصية فقط** (`UserProfile.IsIdentityApproved = true`) وتنسيق الترقية الذرية إلى السجل الرسمي في `UserManagement` عبر الاستدعاء المباشر بعقود `BuildingBlocks` بمعاملات محلية مستقلة (`ADM-04-01`)، دون منح تأهيل تشغيلي أو ترقية ملفات تخصصية.
- **الأدوار:** `VerificationReviewer`, `Admin`, `SuperAdmin` (حامل `Active Claim`).
- **الشروط السابقة:** `CaseStatus == Claimed`، حجز سارٍ (`X-Claim-Id == ActiveClaimId`, `UtcNow < ExpiresAtUtc`, ومطابقة `ReviewerId`)، قبول المستندات الثلاثة الإلزامية (`IdentityFront`, `IdentityBack`, `IdentitySelfie` وفق `DEC-USER-001.3`)، مطابقة `SnapshotId`، حالة `VerificationRequest.status == UnderReview` (`T-02`, `ADM-02-01`)، وعدم وجود قرار اعتماد سابق لنفس `(CycleId, SnapshotId)` (`ADM-04-02`).

### 7.2. التدفق الأساسي، التنسيق عبر `BuildingBlocks`، وسلوك الفشل والتعافي (`SC-ADM-04` §§5, 9 — محدث)

1. حفظ `VerificationDecision` (`IdentityApproved`, `PendingPromotion`, `IsStuck = false`) في `Administration` مرتبطاً بـ `CaseId`, `CycleId`, `VerificationRequestId`, `SnapshotId` (`UNIQUE (CycleId, SnapshotId)`).
2. استدعاء مباشر عبر عقود `BuildingBlocks` (`ADM-04-01`) لتنفيذ معاملة محلية ذرية (`All-or-Nothing`) في `UserManagement`:
   - التحقق قبل الترقية (`ADM-04-03`) من `VerificationRequest.status = UnderReview` وتطابق `SnapshotId` و`ApprovedIdentitySnapshotId` و`OfficialIdentityVersion`: إذا لم تتم الترقية وكانت الشروط صحيحة تُنفذ الترقية؛ إذا كانت اللقطة نفسها معتمدة مُسبقاً تُعاد نتيجة النجاح السابقة دون ترقية ثانية؛ وإذا كانت اللقطة مختلفة عن المعتمدة تُرفض العملية كتعارض.
   - تحديث `UserProfile` (`IsIdentityApproved = true`, `OfficialIdentityVersion++`, `ApprovedIdentitySnapshotId`, `OfficialIdentityPayload`, واشتقاق `FullName` من `CommonIdentityPayload`) + تحديث `profile_documents` المعتمدة إلى `Approved` + تحديث `VerificationRequest.status = Approved`. _(تبقى المسودة مقفلة بـ `409 DRAFT_APPROVED` وفق `DEC-EVO-02.3` دون إعادة ضبطها إلى `Draft`.)_
3. عند `COMMIT`: تُكمل `Administration` تحديث `VerificationDecision.ProcessingStatus = Completed` و`CompletedAtUtc = UtcNow`، وتحديث `VerificationCycle.CycleStatus = Approved` (مع `ReviewedByAdminId` و`ReviewedAtUtc`)، وإغلاق القضية (`CaseStatus = Closed`) وتصفير `ActiveClaimId`، وتسجيل الأحداث في `AdminAuditLogs`، وإطلاق إشعار `Communication` ينص على اعتماد الهوية فقط.
4. عند الفشل (`ROLLBACK`) أو انقطاع الاتصال وعدم وضوح النتيجة: يُحظر تحول `VerificationRequest` إلى `Approved`، ويُحظر الإشعار، وتُسجل `ProcessingStatus = PromotionFailed`؛ ولا يعيد `Background Sweeper` فتح القضية أو إرجاع الطلب إلى `Submitted` ولا يُسمح بحجز مراجع آخر (`ADM-04-04`). وتتولى `RetryWorker` و`StartupReconciliationService` وإعادة الاستدعاء الآمنة التوفيق واستكمال الإغلاق إذا نجحت الترقية في `UserManagement` (`ADM-04-03`). وعند استنفاد المحاولات يصبح `IsStuck = true` (`ADM-04-05`) وتبقى القضية محجوبة حتى التدخل الإداري وفق `SC-ADM-06`.

```mermaid
sequenceDiagram
    autonumber
    actor Reviewer as المراجع الإداري
    participant AdminUI as AdminWeb
    participant AdminAPI as Administration Decision API
    participant AdminDB as administration schema (Local Tx)
    participant BB as BuildingBlocks Contract (Direct Call)
    participant UM_Service as UserManagement Promotion Service
    participant UM_DB as user_management schema (Local Tx)
    participant Comm as Communication

    Reviewer->>AdminUI: اعتماد التحقق من الهوية + الملاحظات
    AdminUI->>AdminAPI: POST /api/administration/verification-cases/{caseId}/approve-identity<br/>Headers: X-Claim-Id: {claimId}
    AdminAPI->>AdminDB: فحص الحجز الساري + قبول الوثائق الثلاث + SnapshotId + قيد UNIQUE (CycleId, SnapshotId)
    alt الحجز منتهٍ أو الوثائق ناقصة أو SnapshotId غير مطابق
        AdminAPI-->>AdminUI: 409 CLAIM_EXPIRED_OR_INVALID / 422 / 400
    else مستوفٍ للشروط
        AdminAPI->>AdminDB: حفظ VerificationDecision (CycleId, PendingPromotion, IsStuck=false) [COMMIT محلي]
        AdminAPI->>BB: PromoteIdentityAsync(caseId, cycleId, requestId, snapshotId)
        BB->>UM_Service: تنفيذ الترقية عبر العقد المباشر
        UM_Service->>UM_DB: BEGIN LOCAL TRANSACTION (All-or-Nothing)
        UM_Service->>UM_DB: فحص Request.status == UnderReview + SnapshotId + ApprovedIdentitySnapshotId + OfficialIdentityVersion
        alt اللقطة مختلفة عن لقطة معتمدة سابقة
            UM_DB-->>UM_Service: ROLLBACK (Conflict)
            UM_Service-->>AdminAPI: Conflict
        else اللقطة نفسها معتمدة مسبقاً
            UM_Service-->>AdminAPI: Idempotent Success (النتيجة السابقة دون ترقية ثانية)
        else الترقية الذرية ناجحة
            UM_Service->>UM_DB: تحديث UserProfile (IsIdentityApproved=true, OfficialIdentityVersion++, ApprovedIdentitySnapshotId, OfficialIdentityPayload, اشتقاق FullName) + profile_documents=Approved + Request.status=Approved
            UM_DB-->>UM_Service: COMMIT LOCAL TRANSACTION
            UM_Service-->>AdminAPI: PromotionResult: SUCCESS (OfficialIdentityVersion)
            AdminAPI->>AdminDB: ProcessingStatus=Completed, Cycle=Approved, Case=Closed, تصفير ActiveClaimId
            AdminAPI->>AdminDB: تسجيل أحداث AdminAuditLogs (بدون ReviewerNotes)
            AdminAPI->>Comm: إشعار اعتماد الهوية فقط
            AdminAPI-->>AdminUI: 200 OK
        else فشل المعاملة أو انقطاع الاتصال
            UM_DB-->>UM_Service: ROLLBACK LOCAL TRANSACTION
            AdminAPI->>AdminDB: ProcessingStatus=PromotionFailed (محمي من Background Sweeper)
            AdminAPI-->>AdminUI: 502 / 500 PROMOTION_EXECUTION_FAILED (تفعيل RetryWorker / Reconciliation)
        end
    end
```

```mermaid
flowchart TD
    A[طلب اعتماد الهوية] --> B[حفظ VerificationDecision: PendingPromotion / IsStuck=false]
    B --> C[استدعاء مباشر عبر BuildingBlocks إلى UserManagement]
    C -->|نجاح المعاملة المحلية| D[UserManagement: IsIdentityApproved=true, Request=Approved]
    D --> E[Administration: Completed + Cycle=Approved + Case=Closed]
    E --> F[إشعار Communication باعتماد الهوية فقط]
    C -->|فشل تقني أو انقطاع اتصال| G[ROLLBACK في UserManagement + حماية من Background Sweeper]
    G --> H[بقاء Request=UnderReview وعدم إرسال إشعار]
    H --> I[تسجيل PromotionFailed]
    I --> J[RetryWorker / StartupReconciliationService]
    J -->|التحقق يثبت نجاح الترقية سابقاً أو تنجح إعادة المحاولة| D
    J -->|استمرار الفشل بعد 5 محاولات أو خطأ دائم| K[IsStuck = true مع بقاء ProcessingStatus=PromotionFailed]
    K --> L[تبقى القضية محجوبة حتى تدخل SuperAdmin وفق SC-ADM-06]
```

### 7.3. قرار التنسيق المعماري في مسار اعتماد الهوية (`ADM-04-01` ضمن السياسة الهجينة `ADM-07-03` لـ `AD-030`)

- **المعتمد لمسار اعتماد الهوية (`ADM-04-01`):** اعتماد **الاستدعاء المباشر عبر عقود `BuildingBlocks`** مع بقاء معاملة قاعدة البيانات المحلية مستقلة لكل موديول (لا توجد معاملة قاعدة بيانات مشتركة بين `Administration` و`UserManagement`، ولا يُعتمد `Transactional Outbox` في هذا المسار)، وتتولى `RetryWorker` و`StartupReconciliationService` وإعادة الاستدعاء الآمنة معالجة حالات انقطاع الاتصال وعدم وضوح النتيجة.
- **الاتساق مع `ADM-07-03` (`AD-030` العام):** بموجب السياسة الهجينة المعتمدة في `DEC-ADM-007` (`ADM-07-03`: `Direct In-Process Call` للنتائج الفورية، `Transactional Outbox` للأحداث والتكاملات غير المتزامنة، و`Multi-Module Workflow` للتسلسلات متعددة الوحدات)، يظل مسار اعتماد الهوية في `SC-ADM-04` مصوناً على `Direct In-Process Call` دون إضافة `Outbox` ودون إعادة فتح قرارات `IdempotencyKey` أو `Retry` و`Reconciliation`.

### 7.4. قواعد العمل التفصيلية (`SC-ADM-04` §6 — محدثة وفق `ADM-04-01`–`06`)

- **`BR-01`** _(Approved)_: قصر أثر القرار على الهوية الثبوتية الشخصية فقط دون تأهيل تشغيلي أو مركبات.
- **`BR-02`** _(Approved)_: اشتراط حجز فعال سارٍ لحظة القرار (`409 Conflict` — `CLAIM_EXPIRED_OR_INVALID` عند الانتهاء).
- **`BR-03`** _(Approved)_: اشتراط قبول جميع مستندات الهوية الإلزامية الثلاثة (`IdentityFront`, `IdentityBack`, `IdentitySelfie`) في `SC-ADM-03` (`422` عند النقص).
- **`BR-04`** _(Approved)_: مطابقة `SnapshotId` مع لقطة القضية ومنع ترقية المسودة الحية (`400` عند الاختلاف).
- **`BR-05`** _(Modified by `ADM-04-01`)_: الترقية الذرية الشاملة (`All-or-Nothing`) داخل معاملة قاعدة بيانات محلية مستقلة في `UserManagement`، عبر استدعاء مباشر من `BuildingBlocks` ودون معاملة مشتركة بين الموديولين.
- **`BR-06`** _(Approved)_: حظر تحويل `VerificationRequest.status` إلى `Approved` قبل نجاح `COMMIT` الترقية.
- **`BR-07`** _(Modified by `ADM-04-04`, `SC-ADM-01`)_: إغلاق القضية (`CaseStatus = Closed`, `CycleStatus = Approved`) وتحرير الحجز فقط بعد تأكيد نجاح الترقية؛ وأثناء `PendingPromotion` / `PromotionFailed` / `IsStuck` يُمنع `Background Sweeper` من إعادة فتح القضية أو إرجاع الطلب إلى `Submitted`.
- **`BR-08`** _(Superseded)_: صون تحديث الهوية المعتمدة وفق `AD-013 Option A` مستبعد (مؤجل لـ `AD-038` بموجب `DEC-EVO-02.3`).
- **`BR-09`** _(Superseded)_: إعادة ضبط `UserProfileDraft.DraftStatus = 'Draft'` بعد الاعتماد مستبعدة بموجب `DEC-EVO-02.3` (`409 DRAFT_APPROVED`).
- **`BR-10`** _(Modified by `ADM-04-02`, `ADM-04-03`)_: منع تكرار القرار والترقية عبر `UNIQUE (CycleId, SnapshotId)` في `VerificationDecision`، وفحص `UnderReview` و`SnapshotId` و`ApprovedIdentitySnapshotId` و`OfficialIdentityVersion` في `UserManagement`.
- **`BR-11`** _(Modified by `ADM-04-06`)_: إلزامية `ReviewerNotes` و`ActorAdminId` والتوقيت UTC في `VerificationDecision` كسجل تاريخي دائم يُعرض ضمن `History`، مع عدم نسخ `ReviewerNotes` إلى `AdminAuditLogs`.
- **`BR-12`** _(Approved)_: إرسال إشعار `Communication` بعد نجاح الترقية فقط مع التصريح بأن الاعتماد للهوية فقط.
- **`BR-13`** _(Approved)_: حظر التراجع اليدوي من المراجع العادي بعد الإغلاق (يتطلب مسار `SC-ADM-06`).
- **`BR-14`** _(Modified by Approved Decision)_: زيادة **`OfficialIdentityVersion++`** وتحديث `ApprovedIdentitySnapshotId` و`OfficialIdentityPayload` واشتقاق `FullName` من `CommonIdentityPayload` (`DEC-ADM-004` `D-24`, `DEC-EVO-02.4.C2`–`C3`).
- **`BR-15`** _(Approved)_: تحديث حالة `profile_documents` المعتمدة إلى `Approved` عند الترقية.

### 7.5. عقد الـ API، الكيان، الأحداث، والاختبارات (`SC-ADM-04` §§12–16 — محدث)

- **العقد (`Proposed Technical Design`):** `POST /api/administration/verification-cases/{caseId}/approve-identity`
  - _الترويسات والمصادقة:_ `Authorization: Bearer <AdminToken>`، `X-Claim-Id: {claimId}`، `Idempotency-Key: <UUID>` (أدوار `VerificationReviewer`, `Admin`, `SuperAdmin`؛ تحقق مالك الحجز وسريان المهلة؛ ينشئ `AdminWeb` مفتاح `UUID` عشوائياً فريداً لكل عملية منطقية ولا يغيّره عند إعادة المحاولة حتى الحصول على نتيجة مؤكدة).
  - _جسم الطلب (`Request Body`):_

```json
{
  "snapshotId": "b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e",
  "notes": "تم التحقق الكامل من مطابقة بيانات الهوية والوثائق الثبوتية للشروط النظامية."
}
```

- _الاستجابة الناجحة (`200 OK` — مواءَمة مع `PrimaryIntent`, `CycleId`, `Closed`, `OfficialIdentityVersion`):_

```json
{
  "success": true,
  "data": {
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "cycleId": "c1d2e3f4-5678-90ab-cdef-1234567890ab",
    "verificationRequestId": "e4f5a6b7-8c9d-0e1f-2a3b-4c5d6e7f8a9b",
    "primaryIntent": "Driver",
    "decision": "IdentityApproved",
    "caseStatus": "Closed",
    "cycleStatus": "Approved",
    "officialIdentityVersion": 1,
    "decidedAtUtc": "2026-11-24T11:00:00Z",
    "scope": "IdentityVerificationOnly"
  },
  "message": "تم اعتماد التحقق من الهوية وترقية السجل الرسمي بنجاح."
}
```

- _استجابة تعثر الترقية (`502 Bad Gateway` / `500` — مع تفعيل التعافي وحماية `Background Sweeper`):_

```json
{
  "success": false,
  "error": {
    "code": "PROMOTION_EXECUTION_FAILED",
    "message": "تم تسجيل قرار الاعتماد ولكن تعثرت الترقية الفورية في قاعدة البيانات. الحالة قيد المعالجة الآمنة وإعادة المحاولة التلقائية."
  }
}
```

- _رموز الأخطاء الأخرى:_ `400 Bad Request` (`SnapshotId` غير مطابق أو غياب/عدم صلاحية `Idempotency-Key`)، `401`/`403`، `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID`، أو استخدام `Idempotency-Key` نفسه ببيانات طلب مختلفة، أو إرسال مفتاح مختلف لقرار موجود لنفس `(CycleId, SnapshotId)`، أو تعارض لقطة معتمدة أخرى)، `422 Unprocessable Entity` (وثائق إلزامية غير مقبولة).
- _الـ `Idempotency` والتمرير عبر الموديولات (`Approved`):_ تحفظ `Administration` مفتاح `IdempotencyKey` مع `VerificationDecision` مرتبطاً بهوية العملية وبيانات الطلب (`RequestPayloadHash`) دون `Idempotency Store` منفصل، وتمرر المفتاح نفسه إلى `UserManagement` عبر عقود `BuildingBlocks`، كما يعيد `RetryWorker` و`StartupReconciliationService` استخدام المفتاح الأصلي نفسه عند الاستكمال. عند تكرار الطلب بالمفتاح نفسه والبيانات نفسها تُعاد النتيجة السابقة من `VerificationDecision` والسجلات المرتبطة دون إعادة تنفيذ الآثار الجانبية، مع بقاء فحوصات `ApprovedIdentitySnapshotId` و`OfficialIdentityVersion` في `UserManagement`.

- **الكيان التصوري `VerificationDecision` (`SC-ADM-04` §12.1 — محدث وفق `ADM-04-02`, `ADM-04-05`, `ADM-04-06`, وقرار `IdempotencyKey`):**
  - قيد التفرد المعتمد: **`UNIQUE (CycleId, SnapshotId)`**؛ ويُحتفظ بالسجل تاريخياً لكل دورة ولا يُحذف عند إعادة الفتح أو إنشاء دورة جديدة، ويُستعرض ضمن `History`.

```csharp
public class VerificationDecision
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CaseId { get; set; }
    public Guid CycleId { get; set; } // ربط القرار بالدورة (ADM-04-02)
    public Guid VerificationRequestId { get; set; }
    public Guid SnapshotId { get; set; } // قيد التفرد: UNIQUE (CycleId, SnapshotId)
    public Guid IdempotencyKey { get; set; } // مفتاح Idempotency-Key الممرر من AdminWeb والمستخدم في BuildingBlocks والتعافي
    public string RequestPayloadHash { get; set; } = string.Empty; // ربط المفتاح بهوية العملية وبيانات الطلب لكشف التعارض (409 Conflict)
    public Guid ReviewerId { get; set; }
    public DecisionType Decision { get; set; } // IdentityApproved, Rejected
    public DecisionProcessingStatus ProcessingStatus { get; set; } // PendingPromotion, PromotionFailed, PendingDraftReopen, DraftReopenFailed, RetryingUnderAdminOverride, Completed (دون Stuck - ADM-04-05)
    public bool IsStuck { get; set; } // حقل Boolean مستقل للتعثر (ADM-04-05)
    public string? ReviewerNotes { get; set; } // تبقى هنا فقط ولا تُنسخ إلى AdminAuditLogs (ADM-04-06)
    public DateTimeOffset DecidedAtUtc { get; set; }
    public DateTimeOffset? CompletedAtUtc { get; set; }
    public int RetryCount { get; set; }
    public string? LastFailureError { get; set; }
}
```

- **أحداث `AdminAuditLogs` الأربعة (`SC-ADM-04` §14 — مواءَمة وفق `ADM-04-06`، دون نسخ `ReviewerNotes`):**

| الحدث (`EventName`)                      | الحقول الموثقة إجبارياً                                                                                          | الغرض الرقابي                                               |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `IdentityVerificationApproved`           | `CaseId`, `CycleId`, `VerificationRequestId`, `SnapshotId`, `ActorAdminId`, `TimestampUtc`                       | توثيق صدور قرار الاعتماد الإداري وفصله عن الترقية والإشعار. |
| `AtomicProfilePromotionSucceeded`        | `UserProfileId`, `CaseId`, `CycleId`, `PrimaryIntent`, `OfficialIdentityVersion`, `ActorAdminId`, `TimestampUtc` | إثبات نجاح ترقية الهوية الرسمية في `UserManagement`.        |
| `AtomicProfilePromotionFailed`           | `CaseId`, `CycleId`, `VerificationRequestId`, `ErrorCode`, `RetryAttempt`, `ActorAdminId`, `TimestampUtc`        | رصد فشل الترقية وتفعيل إعادة المحاولة الآمنة.               |
| `IdentityApprovalNotificationDispatched` | `UserId`, `CaseId`, `CycleId`, `Channel`, `TimestampUtc`                                                         | توثيق إرسال إشعار اعتماد الهوية بعد نجاح الترقية فقط.       |

- **سيناريوهات الاختبار (`SC-ADM-04` §16 — مواءَمة):** (1) الترقية الذرية الأولية بنجاح (`IsIdentityApproved = true`, `OfficialIdentityVersion = 1`, `Request = Approved`, `Case = Closed`, `Cycle = Approved`)؛ (2) رفض الاعتماد بحجز منتهٍ (`409 CLAIM_EXPIRED_OR_INVALID`)؛ (3) منع الترقية المزدوجة (`UNIQUE (CycleId, SnapshotId)` وفحص `ApprovedIdentitySnapshotId`)؛ (4) تعافي `RetryWorker` و`StartupReconciliationService` بعد `PromotionFailed` وحماية `Background Sweeper` أثناء التعافي؛ (5) تحول `IsStuck = true` بعد استنفاد المحاولات دون تغيير `ProcessingStatus` إلى قيمة `Stuck` _(مع استبعاد اختبار `AD-013` القديم)_.

### 7.6. معايير القبول التفصيلية (`SC-ADM-04` §15 — محدثة وفق `ADM-04-01`–`06`)

- **`AC-ADM04-01` (`BR-01` — `Modified by Approved Decision`)**: اقتصار الاعتماد على الهوية الشخصية (`IsIdentityApproved = true`) دون حالات وهمية (`AccountFullyApproved`) ودون تأهيل تشغيلي.
- **`AC-ADM04-02` (`BR-02`)**: رفض محاولة الاعتماد بعد انتهاء مهلة الـ 30 دقيقة برمز `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID`).
- **`AC-ADM04-03` (`BR-03`)**: رفض الاعتماد بـ `422 Unprocessable Entity` إذا لم تكن الوثائق الإلزامية الثلاث مقبولة.
- **`AC-ADM04-04` (`BR-04`)**: رفض `snapshotId` غير المطابق للقطة القضية برمز `400 Bad Request`.
- **`AC-ADM04-05` (`BR-05`, `ADM-04-01`)**: التراجع الكامل (`ROLLBACK`) عند أي خطأ منتصف المعاملة المحلية في `UserManagement` دون معاملة مشتركة ودون تحديث جزئي.
- **`AC-ADM04-06` (`BR-06`)**: بقاء `VerificationRequest` (`UnderReview`) دون تحول إلى `Approved` عند تعثر الترقية.
- **`AC-ADM04-07` (`BR-07`, `SC-ADM-01`)**: إغلاق القضية (`CaseStatus = Closed`, `CycleStatus = Approved`) وتحرير الحجز فقط بعد نجاح الترقية.
- **`AC-ADM04-08`, `AC-ADM04-09`, `AC-ADM04-10` (`Superseded`)**: مستبعدة لتعارضها مع `DEC-EVO-02.3` (`409 DRAFT_APPROVED`) و`DEC-EVO-02.4.C2` (انظر §10).
- **`AC-ADM04-11` (`BR-10`, `ADM-04-02`, `ADM-04-03`)**: منع تكرار القرار والترقية عبر `UNIQUE (CycleId, SnapshotId)` وفحص `UnderReview` و`ApprovedIdentitySnapshotId` و`OfficialIdentityVersion` (إرجاع النجاح السابق لنفس اللقطة ورفض اللقطة المختلفة كتعارض).
- **`AC-ADM04-12` (`BR-11`, `ADM-04-06`)**: حفظ `VerificationDecision` تاريخياً لكل دورة (`History`) مع `ReviewerNotes` (دون نسخها لـ `AdminAuditLogs`) وتوثيق الأحداث الأربعة بـ `ActorAdminId` و`CycleId` و`PrimaryIntent` و`OfficialIdentityVersion`.
- **`AC-ADM04-13` (`BR-12`)**: إطلاق إشعار `Communication` بعد نجاح الترقية فقط مع التصريح بأن الاعتماد للهوية فقط.
- **`AC-ADM04-14` (`ADM-04-04`, `ADM-04-05`)**: تسجيل `PromotionFailed` وحماية القضية والطلب من `Background Sweeper` أثناء التعافي، وتعيين `IsStuck = true` عند استنفاد المحاولات دون إضافة `Stuck` إلى `ProcessingStatus`.
- **`AC-ADM04-15` (`Superseded`)**: مستبعد لتعارضه مع `DEC-EVO-02.4.A` (حظر ترقية `SpecializedProfiles`) و`AD-047` (انظر §10).
- **`AC-ADM04-16`**: بقاء `VerificationSnapshot` ومستنداتها ثابتة ومجمدة بعد الترقية.
- **`AC-ADM04-17` (`BR-15`)**: تحديث `profile_documents` المقابلة إلى `Approved` عند نجاح الترقية.
- **`AC-ADM04-18`**: رفض غير المصادق (`401`) وغير المخول (`403`).
- **`AC-ADM04-19` (`ADM-04-03`)**: التعافي والتوفيق الآمن بعد إعادة تشغيل الخادم أو انقطاع الاتصال عبر `RetryWorker` و`StartupReconciliationService` وإعادة الاستدعاء الآمنة (`POL-ADM-01` §6).
- **`AC-ADM04-20`**: عدم تخزين أي بيانات شخصية رسمية داخل جداول `Administration` (`AD-014`).

---

<a id="admin-spec-section-8"></a>

## 8. الرفض المستهدف وإعادة فتح المسودة وإعادة التقديم (`SC-ADM-05` / `DEC-ADM-005`)

- **المصدر:** `SC-ADM-05` _(أُغلقت وحُذفت بعد نقل كامل قراراتها وتفاصيلها التقنية — محدثة بقرارات `ADM-05-01`–`ADM-05-06`، ومع استبعاد المقطع الملصق بالخطأ `L96–355`)_ و`POL-ADM-01` | **الحاكم:** `DEC-ADM-005` (`D-26`–`D-29`), `DEC-ADM-001` (`D-06`), `DEC-EVO-02.3`.

### 8.1. الغرض، الأدوار، والشروط السابقة (`Approved` + `Existing Technical Specification`)

- **الغرض:** تمكين المراجع من رفض طلب التحقق **قبل الاعتماد الأولي فقط** بأسباب موجهة ومرتبطة بعناصر محددة، وإعادة فتح المسودة الواحدة المستمرة كـ `ActionRequired` (بقصر تعديل المستخدم على العناصر المحددة فقط وفق `ADM-05-03`)، لإعادة التقديم غير المحدودة عبر دورات مراجعة داخل القضية نفسها.
- **الأدوار:** `VerificationReviewer`, `Admin`, `SuperAdmin` (حامل `Active Claim`).
- **الشروط السابقة:** `CaseStatus == Claimed`، حجز سارٍ (`X-Claim-Id == ActiveClaimId`, `UtcNow < ExpiresAtUtc`, ومطابقة `ReviewerId`)، سبب رفض واحد على الأقل مرتبط بهدف، حالة `VerificationRequest.status == UnderReview` (`T-02`, `ADM-02-01`)، وعدم وجود قرار نهائي سابق لنفس `(CycleId, SnapshotId)` (`ADM-05-02`).

### 8.2. التدفق الأساسي، التنسيق عبر `BuildingBlocks`، التعافي، والتذكيرات (`SC-ADM-05` §§5, 9 — محدث)

1. التحقق من الحجز الساري وصحة الأسباب وغياب قرار سابق لنفس `(CycleId, SnapshotId)` -> حفظ `VerificationDecision` (`IdentityRejected`, `PendingDraftReopen`, `IsStuck = false`) و`RejectionReasonItems` في `Administration`.
2. استدعاء مباشر عبر عقود `BuildingBlocks` (`ADM-05-01`، المصان بموجب `ADM-07-03` دون إضافة `Outbox`) بمعاملات محلية مستقلة: تنقل `Administration` إلى `UserManagement` الحقول المسموحة فقط (**`TargetType`**, **`TargetIdentifier`**, **`ReasonCode`**, **`UserActionGuidance`**) مع حجب `ReviewerNotes` تماماً (`ADM-05-04`).
3. معاملة محلية ذرية في `UserManagement`: تحديث `VerificationRequest.status = Rejected`، وتحديث `UserProfileDraft.DraftStatus = ActionRequired` وحفظ العناصر المحددة المسموح للمستخدم بتعديلها فقط (`ADM-05-03`).
4. عند `COMMIT`: تحديث `ProcessingStatus = Completed`، و`CycleStatus = Rejected` (مع `ReviewedByAdminId` و`ReviewedAtUtc`)، و`CaseStatus = RejectedWaitingAction`، وتصفير `ActiveClaimId`، وتسجيل الأحداث في `AdminAuditLogs` (`ADM-05-06`)، وإطلاق إشعار `Communication` الفوري (`ADM-05-05`).
5. عند الفشل (`ROLLBACK`) أو انقطاع الاتصال: يُحظر إرسال الإشعار نهائياً، وتُسجل `ProcessingStatus = DraftReopenFailed` مع حماية القضية والطلب من `Background Sweeper` حتى يكتمل التعافي عبر `DraftReopenRetryWorker` و`StartupReconciliationService` (`ADM-05-01`)؛ وعند استنفاد المحاولات يصبح `IsStuck = true` دون إضافة `Stuck` إلى `ProcessingStatus` (`ADM-04-05`). _(فشل فتح المسودة أو الإشعار لا يلغي قرار الرفض الأصلي المسجل في `Administration` — `ADM-05-06`.)_
6. عند التصحيح وإعادة التقديم (`AD-029`, `SC-10`, `DEC-ADM-001`, `ADM-05-03`): يقتصر تعديل المستخدم في `ActionRequired` على الوثائق والحقول المحددة في أسباب الرفض أو طلب التوضيح وتبقى المقبولة سابقاً دون تعديل؛ وعند استبدال وثيقة مرفوضة ينشئ `ProfileDocument` جديداً ويسم القديم بـ `Superseded` دون حذف الملف الفيزيائي؛ وعند التقديم تنشأ `VerificationSnapshot` جديدة و`VerificationRequest` جديدة (`SubmissionNumber++` ضمن `PersonalIdentity`) وتُضاف **`VerificationCycle` جديدة داخل `VerificationCase` نفسها** وتعود القضية إلى `Open`.
7. **سياسة تذكيرات `ActionRequired` (`ADM-05-05` — سياسة وظيفية فقط):** إشعار فوري عند الرفض وفتح المسودة -> تذكير بعد `7 أيام` إذا استمرت الحالة `ActionRequired` -> تذكير آخر بعد `30 يوماً` إذا استمرت الحالة -> إيقاف التذكيرات فور إعادة التقديم أو مغادرة حالة `ActionRequired` -> عدم إغلاق القضية تلقائياً بسبب تأخر المستخدم وبقاء إمكانية التصحيح وإعادة التقديم متاحة.

```mermaid
sequenceDiagram
    autonumber
    actor Reviewer as المراجع الإداري
    participant AdminUI as AdminWeb
    participant AdminAPI as Administration Decision API
    participant AdminDB as administration schema (Local Tx)
    participant BB as BuildingBlocks Contract (Direct Call)
    participant UM_Service as UserManagement Draft Service
    participant UM_DB as user_management schema (Local Tx)
    participant Comm as Communication
    actor User as المستخدم

    Reviewer->>AdminUI: قرار الرفض + الأسباب المستهدفة + الملاحظات
    AdminUI->>AdminAPI: POST /api/administration/verification-cases/{caseId}/reject-identity<br/>Headers: X-Claim-Id: {claimId}
    AdminAPI->>AdminDB: فحص الحجز الساري + وجود سبب واحد على الأقل + قيد UNIQUE (CycleId, SnapshotId)
    alt الحجز منتهٍ أو الأسباب فارغة/ناقصة
        AdminAPI-->>AdminUI: 409 CLAIM_EXPIRED_OR_INVALID / 400 Bad Request
    else مستوفٍ للشروط (أو طلب مكرر لنفس CycleId + SnapshotId)
        AdminAPI->>AdminDB: حفظ VerificationDecision (PendingDraftReopen, IsStuck=false) + RejectionReasonItems [COMMIT محلي]
        AdminAPI->>BB: ReopenDraftForActionRequiredAsync(TargetType, TargetIdentifier, ReasonCode, UserActionGuidance فقط — دون ReviewerNotes)
        BB->>UM_Service: تنفيذ فتح المسودة عبر العقد المباشر
        UM_Service->>UM_DB: BEGIN LOCAL TRANSACTION
        UM_Service->>UM_DB: VerificationRequest.status = Rejected + UserProfileDraft.DraftStatus = ActionRequired + تقييد التعديل بالعناصر المحددة
        alt نجاح المعاملة المحلية في UserManagement
            UM_DB-->>UM_Service: COMMIT LOCAL TRANSACTION
            UM_Service-->>AdminAPI: SUCCESS (DraftStatus: ActionRequired)
            AdminAPI->>AdminDB: ProcessingStatus=Completed, Cycle=Rejected, Case=RejectedWaitingAction, تصفير ActiveClaimId
            AdminAPI->>AdminDB: تسجيل أحداث AdminAuditLogs بـ ActorAdminId (دون نصوص حرة)
            AdminAPI->>Comm: إرسال إشعار الرفض الفوري (وتفعيل مسار تذكيرات 7d / 30d الوظيفي)
            AdminAPI-->>AdminUI: 200 OK
            User->>UM_Service: تعديل العناصر المحددة فقط وإعادة التقديم (دورة جديدة داخل نفس القضية)
        else فشل المعاملة أو انقطاع الاتصال
            UM_DB-->>UM_Service: ROLLBACK LOCAL TRANSACTION
            AdminAPI->>AdminDB: ProcessingStatus=DraftReopenFailed (محمي من Background Sweeper + حظر الإشعار)
            AdminAPI-->>AdminUI: 500 / 502 (تفعيل DraftReopenRetryWorker / StartupReconciliationService)
        end
    end
```

```mermaid
flowchart TD
    A[المراجع يرسل قرار الرفض المسبب] --> B[حفظ VerificationDecision: PendingDraftReopen / IsStuck=false]
    B --> C[استدعاء مباشر عبر BuildingBlocks لفتح المسودة بـ ActionRequired]
    C -->|نجاح المعاملة المحلية| D[UserManagement: Request=Rejected + Draft=ActionRequired]
    D --> E[Administration: Completed + Cycle=Rejected + Case=RejectedWaitingAction]
    E --> F[إشعار فوري + سياسة تذكير 7d و30d تتوقف عند إعادة التقديم]
    C -->|فشل تقني أو انقطاع| G[ROLLBACK في UserManagement + حظر الإشعار + حماية من Background Sweeper]
    G --> H[تسجيل DraftReopenFailed]
    H --> I[DraftReopenRetryWorker / StartupReconciliationService]
    I -->|نجاح| D
    I -->|استمرار الفشل بعد 5 محاولات أو خطأ دائم| J[IsStuck = true مع بقاء ProcessingStatus=DraftReopenFailed]
    J --> K[تبقى القضية محجوبة حتى تدخل SuperAdmin وفق SC-ADM-06]
```

### 8.3. قواعد العمل التفصيلية (`SC-ADM-05` §7 — محدثة وفق `ADM-05-01`–`06`)

- **`BR-01`** _(Approved)_: قصر أثر الرفض على دورة التقديم الحالية دون حذف الحساب أو حظره.
- **`BR-02`** _(Modified by `ADM-05-04`)_: حظر الرفض دون سبب واحد على الأقل مرتبط بهدف (`Document`, `Field`, `GeneralClarification`) مع `UserActionGuidance`، وتنقل `Administration` إلى `UserManagement` الحقول الأربعة فقط (`TargetType`, `TargetIdentifier`, `ReasonCode`, `UserActionGuidance`) مع حجب `ReviewerNotes` تماماً عن `UserManagement` والمستخدم.
- **`BR-03`** _(Modified by `ADM-05-03`)_: دعم تعدد أسباب الرفض المتزامنة في قرار واحد، وإمكانية استخدام `GeneralClarification` عند تعلق التصحيح بأكثر من عنصر، وقصر تعديل المستخدم في `ActionRequired` على الوثائق والحقول المحددة فقط مع بقاء المقبولة سابقاً دون تعديل.
- **`BR-04`** _(Superseded)_: صون الهوية المعتمدة عند رفض التحديث وفق `AD-013` مستبعد لخروج مسار ما بعد الاعتماد عن `SC-ADM-05` (`DEC-ADM-005` `L612`, `DEC-EVO-02.3`).
- **`BR-05`** _(Modified by `ADM-05-01`)_: إعادة فتح المسودة الواحدة المستمرة في `user_profile_drafts` كـ `ActionRequired` دون إنشاء مسودة جديدة (`AD-028`) عبر استدعاء مباشر من `BuildingBlocks` بمعاملات محلية مستقلة لكل موديول.
- **`BR-06`** _(Approved)_: بقاء اللقطة المرفوضة ومستنداتها مجمدة وثابتة (`Immutable`).
- **`BR-07`** _(Modified by `ADM-05-05`)_: السماح بإعادة التقديم دون سقف عددي (`AD-026`) في مرحلة ما قبل الاعتماد الأولي، وعدم إغلاق القضية تلقائياً عند تأخر المستخدم، مع تطبيق تذكيرات `7 أيام` و`30 يوماً` وإيقافها فور إعادة التقديم أو مغادرة `ActionRequired`.
- **`BR-08`** _(Approved)_: استبدال المستندات المحددة بإنشاء سجل `ProfileDocument` جديد ووسم القديم كـ `Superseded` مع إبقاء الملف الفيزيائي التاريخي (`AD-029`, `SC-10`).
- **`BR-09`** _(Modified by `ADM-05-01`, `ADM-05-06`)_: حظر إشعار المستخدم عند تعثر فتح المسودة وجدولة إعادة المحاولة الآمنة (`DraftReopenRetryWorker` / `StartupReconciliationService`) دون إلغاء قرار الرفض الأصلي المسجل في `Administration`.
- **`BR-10`** _(Approved)_: اشتراط الحجز الساري لحظة قرار الرفض (`409 Conflict` — `CLAIM_EXPIRED_OR_INVALID` عند انتهاء TTL).
- **`BR-11`** _(Approved)_: تحويل القضية إلى `RejectedWaitingAction` (`CycleStatus = Rejected`) وتحرير الحجز بعد فتح المسودة، وحماية القضية من `Background Sweeper` أثناء `PendingDraftReopen` / `DraftReopenFailed` / `IsStuck`.
- **`BR-12`** _(Modified by Approved Decision)_: إنشاء `Snapshot` و`VerificationRequest` جديدة (`SubmissionNumber++` ضمن `PersonalIdentity`) وإدراجها كـ **`VerificationCycle` جديدة في نفس `VerificationCase`** (`DEC-ADM-001` البند 6).
- **`BR-13`** _(Modified by `ADM-05-06`)_: تسجيل أحداث الرفض الأربعة في `AdminAuditLogs` (`WORM`) بـ `ActorAdminId` للموظف مصدر القرار الأصلي، و`CaseId`, `CycleId`, `TimestampUtc`، و`ReasonCodes` + `ReasonsCount`، و`Result` لفتح المسودة والإشعار، دون نسخ `ReasonsSummary` أو `ReviewerNotes` أو `UserActionGuidance` أو أي نصوص حرة أو أسماء موظفين.

### 8.4. نموذج الرفض، العقد، الكيانات، الأحداث، والاختبارات (`SC-ADM-05` §§6, 11–13, 15 — محدث)

- **`RejectionTargetType`:** `Document`, `Field`, `GeneralClarification` (يُستخدم `GeneralClarification` أيضاً عند تعلق التصحيح بأكثر من عنصر وفق `ADM-05-03`).
- **العقد (`Proposed Technical Design`):** `POST /api/administration/verification-cases/{caseId}/reject-identity`
  - _الترويسات والمصادقة:_ `Authorization: Bearer <AdminToken>`، `X-Claim-Id: {claimId}`، `Idempotency-Key: <UUID>` (أدوار `VerificationReviewer`, `Admin`, `SuperAdmin`؛ تحقق مالك الحجز وسريان المهلة؛ ينشئ `AdminWeb` مفتاح `UUID` عشوائياً فريداً لكل عملية منطقية ولا يغيّره عند إعادة المحاولة حتى الحصول على نتيجة مؤكدة).
  - _جسم الطلب (`Request Body` — مواءم مع مستندات الهوية فقط `DEC-USER-001.3` و`DEC-EVO-02.4.B`):_

```json
{
  "snapshotId": "b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e",
  "reasons": [
    {
      "targetType": "Document",
      "targetIdentifier": "IdentityFront",
      "reasonCode": "BLURRY_IMAGE",
      "userActionGuidance": "يرجى إعادة تصوير وجه الهوية الوطنية في مكان جيد الإضاءة وتجنب الاهتزاز لضمان وضوح الأرقام.",
      "reviewerNotes": "ملاحظة داخلية: رقم الهوية غير واضح بسبب وهج الفلاش."
    }
  ],
  "summaryNotes": "تم رفض طلب التحقق من الهوية لعدم وضوح صورة الهوية."
}
```

- _الاستجابة الناجحة (`200 OK`):_

```json
{
  "success": true,
  "data": {
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "cycleId": "c1d2e3f4-5678-90ab-cdef-1234567890ab",
    "verificationRequestId": "e4f5a6b7-8c9d-0e1f-2a3b-4c5d6e7f8a9b",
    "decision": "IdentityRejected",
    "caseStatus": "RejectedWaitingAction",
    "cycleStatus": "Rejected",
    "draftStatus": "ActionRequired",
    "reasonsCount": 1,
    "decidedAtUtc": "2026-11-24T12:00:00Z"
  },
  "message": "تم تسجيل قرار الرفض وأعيد فتح المسودة للمستخدم مع إرسال التوجيهات المحددة."
}
```

- _رموز الأخطاء:_ `400 Bad Request` (مصفوفة أسباب فارغة أو ناقصة أو غياب/عدم صلاحية `Idempotency-Key`)، `401`/`403`، `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID`، أو استخدام `Idempotency-Key` نفسه ببيانات طلب مختلفة، أو إرسال مفتاح مختلف لقرار موجود لنفس `(CycleId, SnapshotId)`، أو تضارب تزامني مع اعتماد متوازٍ)، `500`/`502 Bad Gateway` (تعثر فتح المسودة وتسجيل `DraftReopenFailed` مع حظر إشعار المستخدم وتفعيل `DraftReopenRetryWorker`).
- _الـ `Idempotency` (`ADM-05-02` وقرار `IdempotencyKey` المعتمد):_ قيد `UNIQUE (CycleId, SnapshotId)` في `VerificationDecision` مع حفظ `IdempotencyKey` و`RequestPayloadHash` في `VerificationDecision` دون إنشاء `Idempotency Store` منفصل، وتمرر `Administration` المفتاح نفسه إلى `UserManagement` عبر عقود `BuildingBlocks` كما يعيد `DraftReopenRetryWorker` و`StartupReconciliationService` استخدام المفتاح الأصلي نفسه عند الاستكمال. عند تكرار الطلب بالمفتاح نفسه والبيانات نفسها تُسترجع الاستجابة المحفوظة مباشرة من `VerificationDecision` و`RejectionReasonItems` دون إنشاء قرار جديد ودون تكرار فتح المسودة أو الإشعار؛ وعند وصول المفتاح نفسه ببيانات مختلفة يُعاد `409 Conflict`؛ وعند استخدام مفتاح مختلف لقرار موجود لنفس `(CycleId, SnapshotId)` يُمنع إنشاء قرار ثانٍ أو تنفيذ آثار جانبية مكررة.

- **الكيانات التصورية (`SC-ADM-05` §11 — محدثة وفق `ADM-05-02`, `ADM-05-04`):**

```csharp
public class RejectionReasonItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid DecisionId { get; set; } // مرجع قرار الرفض في VerificationDecision (UNIQUE (CycleId, SnapshotId))
    public RejectionTargetType TargetType { get; set; } // Document, Field, GeneralClarification
    public string TargetIdentifier { get; set; } = string.Empty; // e.g., "IdentityFront", "DateOfBirth"
    public string ReasonCode { get; set; } = string.Empty; // من كتالوج ReasonCode المركزي
    public string UserActionGuidance { get; set; } = string.Empty; // ينقل إلى UserManagement للمستخدم
    public string? ReviewerNotes { get; set; } // يبقى داخل Administration فقط ولا ينقل ولا يعرض ولا ينسخ لـ AdminAuditLogs (ADM-05-04)
    public DateTimeOffset CreatedAtUtc { get; set; }
}

public enum RejectionTargetType
{
    Document,
    Field,
    GeneralClarification
}
```

- _(يُستخدم `VerificationDecision` نفسه الموثق في §7.5 مع `Decision = IdentityRejected`, `ProcessingStatus` في `PendingDraftReopen` / `DraftReopenFailed` / `RetryingUnderAdminOverride` / `Completed`, وحقل `IsStuck` المستقل.)_

- **أحداث `AdminAuditLogs` الأربعة (`SC-ADM-05` §13 — مواءَمة وفق `ADM-05-06`، `WORM`):**

| الحدث (`EventName`)               | الحقول الموثقة إجبارياً                                                                    | ضوابط الخصوصية والحوكمة (`ADM-05-06`)                                                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `IdentityVerificationRejected`    | `CaseId`, `CycleId`, `ActorAdminId`, `ReasonCodes`, `ReasonsCount`, `TimestampUtc`         | `ActorAdminId` للموظف مصدر القرار الأصلي؛ دون نسخ `ReasonsSummary` أو `ReviewerNotes` أو `UserActionGuidance` أو أي نصوص حرة أو أسماء موظفين. |
| `DraftReopenedForActionRequired`  | `CaseId`, `CycleId`, `ActorAdminId`, `Result`, `TimestampUtc`                              | `ActorAdminId` لصاحب القرار الأصلي (وليس العامل الخلفي)؛ دون نصوص حرة أو `PII`.                                                               |
| `DraftReopeningFailed`            | `CaseId`, `CycleId`, `ActorAdminId`, `Result`, `ErrorCode`, `RetryAttempt`, `TimestampUtc` | فشل فتح المسودة لا يلغي قرار الرفض الأصلي المسجل في `Administration`.                                                                         |
| `RejectionNotificationDispatched` | `CaseId`, `CycleId`, `ActorAdminId`, `Result`, `Channel`, `TimestampUtc`                   | يُسجل بعد نجاح فتح المسودة وإرسال الإشعار دون `PII` أو نصوص حرة.                                                                              |

- **سيناريوهات الاختبار (`SC-ADM-05` §15 — مواءَمة):** (1) الرفض متعدد الأسباب وقصر التعديل في `ActionRequired` على العناصر المحددة فقط دون المساس بالعناصر المقبولة؛ (2) رفض المصفوفة الفارغة (`400`)؛ (3) حظر الإشعار عند `DraftReopenFailed` وحماية `Background Sweeper` وتعافي `DraftReopenRetryWorker` و`StartupReconciliationService`؛ (4) استرجاع استجابة التكرار من `VerificationDecision` و`RejectionReasonItems` دون تكرار فتح المسودة أو الإشعار؛ (5) دورة استبدال المستند (`Superseded`) وإعادة التقديم كـ `VerificationCycle` جديدة داخل القضية نفسها؛ (6) التحقق من حجب `ReviewerNotes` عن `UserManagement` و`AdminAuditLogs` _(مع استبعاد اختبار `AD-013` القديم)_.

### 8.5. معايير القبول التفصيلية (`SC-ADM-05` §14 — محدثة وفق `ADM-05-01`–`06`)

- **`AC-ADM05-01` (`BR-01`)**: تحويل الطلب إلى `Rejected` وإبقاء حساب الدخول فعالاً دون حذف أو إيقاف.
- **`AC-ADM05-02` (`BR-02`)**: رفض قرار الرفض بمصفوفة أسباب فارغة برمز `400 Bad Request`.
- **`AC-ADM05-03` (`BR-03`, `ADM-05-03`, `ADM-05-04`)**: حفظ عدة أسباب مستهدفة متزامنة (مع دعم `GeneralClarification` عند تعدد العناصر المترابطة)، ونقل `TargetType`, `TargetIdentifier`, `ReasonCode`, `UserActionGuidance` فقط إلى `UserManagement` مع حجب `ReviewerNotes` تماماً.
- **`AC-ADM05-04` (`Superseded`)**: مستبعد (خروج تحديثات ما بعد الاعتماد عن هذا المسار بموجب `DEC-EVO-02.3` و`DEC-ADM-005`).
- **`AC-ADM05-05` (`BR-05`, `ADM-05-01`, `ADM-05-03`)**: تحويل المسودة القائمة إلى `ActionRequired` عبر استدعاء مباشر بمعاملات محلية مستقلة، وقصر تعديل المستخدم على العناصر المحددة فقط دون تعديل العناصر المقبولة سابقاً.
- **`AC-ADM05-06` (`BR-06`)**: ثبات `VerificationSnapshot` المرفوضة ومستنداتها دون تعديل أو حذف.
- **`AC-ADM05-07` (`BR-07`, `ADM-05-05`)**: بقاء حق التصحيح وإعادة التقديم مفتوحاً دون حد عددي ودون إغلاق تلقائي، مع تطبيق سياسة التذكير (`7d` و`30d`) وإيقافها فور إعادة التقديم أو مغادرة `ActionRequired`.
- **`AC-ADM05-08` (`BR-08`)**: إنشاء `ProfileDocument` جديد عند الاستبدال، ووسم القديم بـ `Superseded`، وبقاء الملف الفيزيائي.
- **`AC-ADM05-09` (`BR-09`, `ADM-05-01`)**: حظر إشعار المستخدم وتسجيل `DraftReopenFailed` وتفعيل التعافي عند تعثر فتح المسودة مع بقاء قرار الرفض الأصلي محفوظاً.
- **`AC-ADM05-10` (`BR-10`, `ADM-02-06`)**: رفض قرار الرفض بحجز منتهي المهلة برمز `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID`).
- **`AC-ADM05-11` (`BR-11`)**: تحويل القضية إلى `RejectedWaitingAction` (`CycleStatus = Rejected`) وتصفير الحجز بعد فتح المسودة، وحمايتها من `Background Sweeper` أثناء التعافي.
- **`AC-ADM05-12` (`BR-12` — `Modified by Approved Decision`)**: توليد `Snapshot` وطلب جديد وإضافتها كـ `VerificationCycle` جديدة داخل نفس `VerificationCase` مع حفظ التاريخ.
- **`AC-ADM05-13` (`BR-13`, `ADM-05-06`)**: تسجيل أحداث الرفض الأربعة في `admin_audit_logs` (`WORM`) بـ `ActorAdminId` للموظف مصدر القرار الأصلي، و`CaseId`, `CycleId`, `ReasonCodes`, `ReasonsCount`, `Result`, دون نسخ النصوص الحرة أو أسماء الموظفين.
- **`AC-ADM05-14` (`ADM-05-02`)**: منع تكرار الرفض عبر `UNIQUE (CycleId, SnapshotId)` واسترجاع الاستجابة المحفوظة من `VerificationDecision` و`RejectionReasonItems` دون `Idempotency Store` منفصل ودون تكرار فتح المسودة أو الإشعار.
- **`AC-ADM05-15` (`Superseded`)**: مستبعد لتعارضه مع `PrimaryIntent` وعزل `PersonalIdentity` (`DEC-ADM-001` `D-01`, `DEC-EVO-02.4.B`).
- **`AC-ADM05-16`**: رفض غير المصادق (`401`) وغير المخول (`403`).
- **`AC-ADM05-17` (`ADM-05-01`)**: التقاط `DraftReopenFailed` عبر `DraftReopenRetryWorker` و`StartupReconciliationService` وإتمام الفتح وإرسال الإشعار عند عودة الاتصال.
- **`AC-ADM05-18` (`ADM-05-04`)**: وضوح الإشعار وتوجيه المستخدم لشاشة مسودته لعرض `UserActionGuidance` دون كشف `ReviewerNotes` الداخلية.
- **`AC-ADM05-19`**: عدم إجراء أي كتابة مباشرة من `Administration` على جداول `user_management` (`AD-014`).
- **`AC-ADM05-20`**: رفض طلبات الرفض التي تحمل `Stale ClaimId` بأمان (`409 CLAIM_EXPIRED_OR_INVALID`) دون إفساد الحجوزات النشطة.

---

<a id="admin-spec-section-9"></a>

## 9. إعادة فتح القضية والتجاوز الإداري الاستثنائي وحالة `Stuck` (`SC-ADM-06` / `DEC-ADM-006` / `POL-ADM-01`)

- **المصدر:** `SC-ADM-06` _(أُغلقت وحُذفت بعد نقل كامل قراراتها وتفاصيلها التقنية — محدثة بقرارات `ADM-06-01`–`ADM-06-07`)_ و`POL-ADM-01` (`L15–190`) | **الحاكم:** `DEC-ADM-006` (`D-30`–`D-35`).

### 9.1. الغرض، الأدوار، والعمليات الثلاث المستقلة (`Approved`)

- **الصلاحية الحصرية:** `SuperAdmin` فقط (`403 Forbidden` + تسجيل `UnauthorizedOverrideAttempt` لـ `VerificationReviewer` و`Admin`).
- **الاستقلالية التامة:** `Case Reopening` و`Force Release Claim` و`Stuck Processing Recovery` ثلاث عمليات مستقلة لا تطلق إحداها الأخرى تلقائياً، ويُمنع اتخاذ قبول/رفض مباشر عبرها (`400 Bad Request`).
- **إلزامية السبب ومنع التداخل المتزامن (`ADM-06-06`):** `OverrideReason` مبرر (`>= 10` أحرف؛ `400 Bad Request` عند النقص)؛ وتُستخدم `SELECT FOR UPDATE` على سجل `VerificationCase` في `CaseReopening` و`ForceReleaseClaim` مع التحقق من الحالة الحالية بعد الحصول على القفل ضمن معاملة محلية ذرية في `Administration`، ورفض أي عملية متعارضة أو لم تعد شروطها متحققة بـ `409 Conflict` دون أي تغييرات.

### 9.2. تفاصيل العمليات الثلاث ومخططات التسلسل والحالات (`SC-ADM-06` §§3–5, 7 — محدثة)

1. **`Case Reopening` (`POST .../reopen` — `ADM-06-01`, `ADM-06-02`, `ADM-06-05`, `ADM-06-06`):**
   - قفل صف `VerificationCase` عبر `SELECT FOR UPDATE`: لا تُقبل إلا للقضايا المغلقة المؤهلة (`Closed` أو `RejectedWaitingAction`؛ وترفض `Open` أو `Claimed` بـ `409 Conflict`).
   - تبقى `VerificationCase` نفسها وتعود إلى `Open` (ولا تُستخدم `Reopened` كحالة طابور مستقلة)، وتُنشأ **`VerificationCycle` جديدة (`CycleNumber++`, `CycleStatus = InProgress`)** مع إعادة استخدام `SnapshotId` السابق دون زيادة `SubmissionNumber`، مع حفظ الدورة السابقة وقرارها وتقييماتها دون تعديل.
   - تعيد `Administration` تنسيق تغيير `VerificationRequest.status` إلى `Submitted` مع `UserManagement` (لتصبح `UnderReview` عند الحجز الجديد) دون إنشاء طلب أو مسودة جديدة ودون تغيير اللقطة السابقة، وتُوقَف تذكيرات `ActionRequired` عند بدء إعادة الفتح، ولا تُسحب الهوية الرسمية المعتمدة (`OfficialIdentityPayload` / `IsIdentityApproved`) تلقائياً.
   - يُسجل عدد مرات إعادة الفتح في `ReopenCount++` ويُطلق تنبيه رقابي إلى `SuperAdmin` عند `ReopenCount > 2`؛ ولا يوجد حد أقصى لإعادة الفتح ولا تُمنع العملية لمجرد تجاوز العدد.
2. **`Force Release Claim` (`POST .../force-release-claim` — `ADM-06-03`, `ADM-06-04`, `ADM-06-06`):**
   - قفل صف `VerificationCase` عبر `SELECT FOR UPDATE`: لحجز نشط فقط (`409` عند عدمه).
   - تتحول `VerificationClaim` إلى `ForceReleased` دون حذفها، وتعود `VerificationCase` إلى `Open` (مع تصفير `ActiveClaimId` و`ClaimedByAdminId`)، وتعود `VerificationRequest.status` إلى `Submitted` (`ADM-06-03`) دون إنشاء طلب أو دورة جديدة ودون تغيير القرار أو اللقطة أو سحب الهوية المعتمدة، ويُبطل `ClaimId` القديم فوراً (`409 Conflict` — `CLAIM_EXPIRED_OR_INVALID` لأي طلب متأخر).
   - **الإشعار الفوري (`ADM-06-04`):** يُرسل إشعار فوري عبر **`SignalR / WebSocket`** للمراجع الأصلي يفيده بسحب القضية بتدخل إداري مع تحديث `AdminWeb` لإزالة القضية من مساحة عمله وتسجيل حدث الإشعار؛ ولا يُعد نجاح الإشعار شرطاً لنجاح فك الحجز (فالحماية وإبطال `ClaimId` على الخادم مستقلان عنه).
3. **`Stuck Processing Recovery` (`GET .../recovery/stuck-operations` و`POST .../recovery/decisions/{decisionId}/retry`):**
   - تعيد تشغيل `UserManagement` بنفس `CaseId`, `SnapshotId`, `RequestId`, `IdempotencyKey` تحت قفل `SELECT FOR UPDATE` (`502 Bad Gateway` عند استمرار الفشل). عند نجاح التعافي يُعاد ضبط `IsStuck = false` و`ProcessingStatus = Completed` وتُغلق القضية (`Closed` أو `RejectedWaitingAction`).

```mermaid
sequenceDiagram
    autonumber
    actor SA as المشرف العام (SuperAdmin)
    participant UI as AdminWeb
    participant API as Administration Override API
    participant DB as administration schema (Local Tx)
    participant UM as UserManagement (BuildingBlocks)
    participant Override as AdminOverrideOperation
    participant Audit as AdminAuditLogs (WORM)

    Note over SA,Audit: 1. إعادة فتح القضية المغلقة (Case Reopening)
    SA->>UI: إعادة فتح القضية + OverrideReason (>= 10 أحرف)
    UI->>API: POST /api/administration/verification-cases/{caseId}/reopen
    API->>DB: التحقق من الدور == SuperAdmin + SELECT FOR UPDATE على VerificationCase
    alt القضية غير مغلقة (Open / Claimed)
        API-->>UI: 409 Conflict (دون أي تغييرات)
    else القضية مغلقة (Closed أو RejectedWaitingAction)
        DB-->>DB: إنشاء VerificationCycle جديدة (CycleNumber++, InProgress, نفس SnapshotId دون زيادة SubmissionNumber)<br/>تحديث CaseStatus = Open + تصفير ActiveClaimId + ReopenCount++
        API->>UM: تنسيق VerificationRequest.status = Submitted + إيقاف تذكيرات ActionRequired (دون سحب الهوية المعتمدة)
        DB->>Override: حفظ AdminOverrideOperation (CaseReopening, ActorAdminId, Result=Succeeded)
        DB->>Audit: تسجيل CaseReopened (+ تنبيه SuperAdmin إذا ReopenCount > 2)
        API-->>UI: 200 OK (CaseStatus = Open)
    end
```

```mermaid
sequenceDiagram
    autonumber
    actor SA as المشرف العام (SuperAdmin)
    actor Rev as المراجع الأصلي (Reviewer A)
    participant API as Administration Override API
    participant DB as administration schema (Local Tx)
    participant UM as UserManagement (BuildingBlocks)
    participant Hub as SignalR / WebSocket Hub
    participant Audit as AdminAuditLogs (WORM)

    Note over SA,Audit: 2. التحرير الإجباري للحجز (Force Release Claim)
    SA->>API: POST /api/administration/verification-cases/{caseId}/force-release-claim
    API->>DB: التحقق من الدور == SuperAdmin + SELECT FOR UPDATE على VerificationCase
    alt لا يوجد حجز نشط
        API-->>SA: 409 Conflict (دون أي تغييرات)
    else يوجد حجز نشط للمراجع A
        DB-->>DB: VerificationClaim = ForceReleased + CaseStatus = Open + تصفير ActiveClaimId
        API->>UM: تنسيق VerificationRequest.status = Submitted (دون دورة/طلب جديد أو تغيير القرار)
        DB->>Audit: تسجيل ClaimForceReleased في AdminOverrideOperation وAdminAuditLogs
        API->>Hub: إشعار فوري للمراجع A + تحديث AdminWeb (فشل الإشعار لا يوقف فك الحجز)
        Hub-->>Rev: إزالة القضية من مساحة عمل المراجع A + تسجيل حدث الإشعار
        API-->>SA: 200 OK (CaseStatus = Open)
    end

    Note over Rev,API: محاولة متأخرة من المراجع الأصلي بـ ClaimId الملغى
    Rev->>API: PUT /documents/{docId}/review (X-Claim-Id القديم)
    API-->>Rev: 409 Conflict (CLAIM_EXPIRED_OR_INVALID)
```

```mermaid
sequenceDiagram
    autonumber
    actor SA as المشرف العام (SuperAdmin)
    participant UI as AdminWeb
    participant API as Administration Recovery API
    participant DB as administration schema
    participant UM as UserManagement
    participant Audit as AdminAuditLogs (WORM)

    Note over SA,Audit: 3. التعافي من العمليات المعلقة (Stuck Processing Recovery)
    SA->>UI: POST /api/administration/recovery/decisions/{decisionId}/retry
    API->>DB: التحقق من الدور == SuperAdmin + SELECT FOR UPDATE على VerificationDecision
    alt اكتملت بالفعل عبر RetryWorker
        API-->>UI: 200 OK (مكتملة مسبقاً)
    else قيد التنفيذ حالياً بواسطة RetryWorker
        API-->>UI: 409 Conflict
    else جاهزة لإعادة المحاولة
        DB-->>DB: ProcessingStatus = RetryingUnderAdminOverride + OverrideRetryCount++
        DB->>Audit: تسجيل RecoveryRequested
        API->>UM: إعادة استدعاء الترقية/فتح المسودة بنفس CaseId, SnapshotId, RequestId, IdempotencyKey
        alt نجاح المعاملة في UserManagement
            DB-->>DB: ProcessingStatus = Completed + IsStuck = false + إغلاق القضية (Closed / RejectedWaitingAction)
            DB->>Audit: تسجيل RecoverySucceeded
            API-->>UI: 200 OK
        else استمرار الفشل
            DB-->>DB: بقاء PromotionFailed/DraftReopenFailed + IsStuck = true + LastFailureError
            DB->>Audit: تسجيل RecoveryFailed
            API-->>UI: 502 Bad Gateway
        end
    end
```

```mermaid
stateDiagram-v2
    [*] --> Open: استيعاب SC-ADM-01
    Open --> Claimed: حجز المراجع (SC-ADM-02)
    Claimed --> Open: تحرير طوعي / Sweeper / ForceRelease (SC-ADM-06)
    Claimed --> Closed: اعتماد الهوية والترقية (SC-ADM-04 / Cycle=Approved)
    Claimed --> RejectedWaitingAction: رفض الهوية وفتح المسودة (SC-ADM-05 / Cycle=Rejected)
    Closed --> Open: إعادة فتح استثنائية + Cycle جديدة InProgress (ADM-06-01)
    RejectedWaitingAction --> Open: إعادة تقديم المستخدم أو إعادة فتح استثنائية (ADM-06-01)
```

```mermaid
stateDiagram-v2
    [*] --> Active: إنشاء حجز جديد (TTL 30m)
    Active --> Active: تجديد الحجز (RenewalCount++) (ADM-02-03)
    Active --> Released: تحرير طوعي من المشرف
    Active --> Expired: انتهاء 30 دقيقة (Background Sweeper)
    Active --> ForceReleased: كسر إجباري من SuperAdmin (SC-ADM-06)
```

```mermaid
stateDiagram-v2
    [*] --> PendingPromotion: قرار الاعتماد
    PendingPromotion --> Completed: نجاح الترقية
    PendingPromotion --> PromotionFailed: فشل الترقية
    PromotionFailed --> RetryingUnderAdminOverride: تدخل SuperAdmin (IsStuck=true)
    RetryingUnderAdminOverride --> Completed: نجاح التعافي (IsStuck=false)
    RetryingUnderAdminOverride --> PromotionFailed: استمرار الفشل (IsStuck=true)
```

### 9.3. حالة `Stuck` وآلية التعافي والتداخل مع العامل الخلفي (`POL-ADM-01` §§2–7 — `Approved`)

- **تصنيف الأخطاء (`POL-ADM-01` §2):**
  - **أخطاء مؤقتة (`Transient`):** مثل `40P01 Deadlock`, `57P01 Connection Reset`, `SocketTimeoutException` -> تدخل جدول إعادة المحاولة التلقائي.
  - **أخطاء دائمة (`Permanent`):** مثل تلف JSON، غياب معرف اللقطة، `EntityNotFound` -> **يُحظر إعادة المحاولة التلقائية** وتُرفع فوراً إلى `IsStuck = true`.
- **عداد المحاولات و`Exponential Backoff with Jitter ±10%` (`POL-ADM-01` §3):** `RetryCount = 0`، والحد الأقصى **`MaxRetries = 5`** على فترات: `30s`، `2m`، `10m`، `30m`، `1h`.
- **تمثيل `IsStuck` (`ADM-04-05`):** يُمثل التعثر بالحقل المستقل **`IsStuck` (`bool`)** على `VerificationDecision` دون إضافة `Stuck` إلى قيم `ProcessingStatus` (`PendingPromotion`, `PromotionFailed`, `PendingDraftReopen`, `DraftReopenFailed`, `RetryingUnderAdminOverride`, `Completed`)؛ وعند نجاح `Stuck Processing Recovery` يعود `IsStuck = false` وتُغلق القضية.
- **منع التداخل بين `RetryWorker` و`SuperAdmin` (`POL-ADM-01` §5 و`ADM-06-06`):**
  - يلتقط `RetryWorker` السجل بقفل `SELECT ... FOR UPDATE SKIP LOCKED`.
  - يلتقط `SuperAdmin` السجل بقفل `SELECT ... FOR UPDATE`: إن كان العامل ينفذ العملية حالياً -> `409 Conflict`؛ وإن اكتملت للتو -> `200 OK` ("العملية مكتملة مسبقاً بنجاح") دون إعادة التنفيذ.

### 9.4. قواعد العمل التفصيلية (`SC-ADM-06` §6 — محدثة وفق `ADM-06-01`–`07`)

- **`BR-01`** _(Approved)_: حصر العمليات الثلاث في `SuperAdmin` فقط (`403 Forbidden` لغيره).
- **`BR-02`** _(Approved)_: إلزامية `OverrideReason` (`>= 10` أحرف؛ `400 Bad Request` عند النقص).
- **`BR-03`** _(Approved)_: الاستقلالية الصارمة بين العمليات الثلاث دون تبعية تلقائية.
- **`BR-04`** _(Approved)_: حظر إصدار قبول أو رفض مباشر عبر واجهات التجاوز (`400 Bad Request`).
- **`BR-05`** _(Approved)_: حصانة اللقطات التاريخية `VerificationSnapshots` ومستنداتها ضد التعديل أو الحذف.
- **`BR-06`** _(Approved)_: حظر التعديل المباشر من `Administration` على `user_profiles` أو `user_profile_drafts`.
- **`BR-07`** _(Modified by `ADM-02-06`, `ADM-06-03`, `ADM-06-04`)_: إبطال `ClaimId` فوراً عند `ForceReleaseClaim`، وتحويل الحجز إلى `ForceReleased` والقضية إلى `Open` والطلب إلى `Submitted` (`409 Conflict` — `CLAIM_EXPIRED_OR_INVALID` لأي طلب متأخر)، وإرسال إشعار `SignalR / WebSocket` للمراجع الأصلي دون اشتراط نجاحه لإتمام فك الحجز.
- **`BR-08`** _(Modified by `ADM-06-01`, `ADM-06-07`)_: حفظ الدورات والقرارات والحجوزات السابقة دون حذف، وإنشاء `VerificationCycle` جديدة (`CycleNumber++`, `InProgress`) على `SnapshotId` السابق عند إعادة الفتح دون زيادة `SubmissionNumber`، وتوثيق عملية التدخل في `AdminOverrideOperation` المستقل و`AdminAuditLogs`.
- **`BR-09`** _(Modified by `ADM-06-05`, `ADM-06-06`, `SC-ADM-01`)_: قصر إعادة الفتح على القضايا المغلقة المؤهلة (`Closed` أو `RejectedWaitingAction`؛ وإلا `409` عبر `SELECT FOR UPDATE`)، وإطلاق تنبيه لـ `SuperAdmin` عند `ReopenCount > 2` دون منع العملية.
- **`BR-10`** _(Modified by `ADM-06-06`)_: قفل السجل ذرياً (`SELECT FOR UPDATE`) لمنع التداخل المتزامن في `CaseReopening` و`ForceReleaseClaim` و`StuckProcessingRecovery` (مقابل `SKIP LOCKED` لـ `RetryWorker`).
- **`BR-11`** _(Approved)_: استخدام نفس `CaseId`, `SnapshotId`, `RequestId`, و`IdempotencyKey` عند التعافي دون إنشاء سجلات إضافية.
- **`BR-12`** _(Approved)_: `AdminAuditLogs` بنظام `WORM` (إضافة-فقط بلا تعديل أو حذف)، والارتباط بـ `AdminOverrideOperation` عند الحاجة.
- **`BR-13`** _(Approved)_: صون المسودة الواحدة المستمرة (`AD-028`) دون إنشاء مسودة ثانية.
- **`BR-14`** _(Modified by `ADM-06-02`)_: إعادة الفتح لا تسقط تلقائياً هوية معتمدة سلفاً (`DEC-ADM-006` `D-32`)، وتُنسّق إعادة `VerificationRequest.status` إلى `Submitted` مع إيقاف تذكيرات `ActionRequired`.

### 9.5. أحداث التدقيق، العقود، الكيان، والاختبارات (`SC-ADM-06` §§8–12 و`POL-ADM-01` §8 — محدثة)

- **أحداث `AdminAuditLogs` الإلزامية (`SC-ADM-06` §8 + `ADM-06-04`, `ADM-06-05`, `ADM-06-07` — بـ `ActorAdminId` دون تخزين أسماء الموظفين ودون بيانات حساسة):**
  - `CaseReopened` (`ActorAdminId`, `ActorRole`, `CaseId`, `CycleId` الجديدة, `PreviousStatus`, `ReopenCount`, `Reason`, `OverrideOperationId`, `TimestampUtc`).
  - `ReopenThresholdExceeded` (`ActorAdminId`, `CaseId`, `ReopenCount`, `TimestampUtc` — تنبيه رقابي إلى `SuperAdmin` عند `ReopenCount > 2`).
  - `ClaimForceReleased` (`ActorAdminId`, `ActorRole`, `CaseId`, `ClaimId`, `OriginalReviewerId`, `Reason`, `OverrideOperationId`, `TimestampUtc`).
  - `ForceReleaseNotificationDispatched` (`CaseId`, `ClaimId`, `OriginalReviewerId`, `Channel: "SignalR"`, `Result`, `TimestampUtc` — تسجيل حدث الإشعار).
  - `RecoveryRequested`, `RecoverySucceeded`, `RecoveryFailed` (`ActorAdminId`, `DecisionId`, `CaseId`, `OverrideOperationId`, `TimestampUtc`, و`ErrorCode` عند الفشل).
  - `InvalidOverrideAttempt` (`ActorAdminId`, `ActorRole`, `OperationType`, `TargetCaseId`, `ValidationFailureReason`, `TimestampUtc`).
  - `UnauthorizedOverrideAttempt` (`ActorAdminId`, `ActorRole`, `OperationType`, `TargetCaseId`, `ClientIpAddress` المقنّع وفق `ADM-07-01` — `192.168.1.xxx` لـ IPv4 وبادئة الشبكة فقط لـ IPv6 دون تخزين العنوان الأصلي الكامل، `TimestampUtc` — ويظل `ActorAdminId` مرجع هوية الموظف).
  - _(+ أحداث المحاولات في `POL-ADM-01` §8: `RetryAttemptRecorded`, `PermanentFailureDetected`, `OperationMarkedAsStuck`.)_
- **العقود (`Proposed Technical Design` — تتطلب جميعها `Authorization: Bearer <SuperAdminToken>` لدور `SuperAdmin` فقط؛ `401 Unauthorized` لغير المصادق، `403 Forbidden` + `UnauthorizedOverrideAttempt` لـ `Reviewer` و`Admin`):**
  1. **إعادة فتح قضية مغلقة:** `POST /api/administration/verification-cases/{caseId}/reopen`
     - _جسم الطلب:_ `{ "reason": "اكتشاف تباين يستدعي إعادة الفحص والتدقيق الإداري." }` (`>= 10` أحرف؛ `400` عند النقص أو محاولة فرض قرار حكم مباشر).
     - _الاستجابة (`200 OK`):_

```json
{
  "success": true,
  "data": {
    "overrideOperationId": "11111111-2222-3333-4444-555555555555",
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "previousStatus": "Closed",
    "caseStatus": "Open",
    "newCycleId": "d1e2f3a4-5678-90ab-cdef-1234567890ab",
    "cycleNumber": 2,
    "reopenCount": 1,
    "reopenedByAdminId": "99999999-0000-0000-0000-111111111111",
    "reopenedAtUtc": "2026-11-24T13:00:00Z"
  },
  "message": "تمت إعادة فتح القضية بنجاح وأنشئت دورة مراجعة جديدة في الطابور العام."
}
```

     - *الأخطاء:* `400`, `401`, `403`, `409 Conflict` (القضية غير مغلقة: `Open` أو `Claimed` أو تعارض متزامن).

2. **التحرير الإجباري للحجز:** `POST /api/administration/verification-cases/{caseId}/force-release-claim`
   - _جسم الطلب:_ `{ "reason": "انقطاع اتصال المراجع الأصلي مع الحاجة لإحالة القضية لمدقق مناوب." }` (`>= 10` أحرف).
   - _الاستجابة (`200 OK`):_

```json
{
  "success": true,
  "data": {
    "overrideOperationId": "22222222-3333-4444-5555-666666666666",
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "releasedClaimId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "originalReviewerId": "88888888-4444-4444-4444-121212121212",
    "caseStatus": "Open",
    "forceReleasedByAdminId": "99999999-0000-0000-0000-111111111111",
    "releasedAtUtc": "2026-11-24T13:05:00Z"
  },
  "message": "تم كسر الحجز بنجاح وأعيدت القضية للطابور العام."
}
```

     - *الأخطاء:* `400`, `401`, `403`, `409 Conflict` (لا يوجد حجز فعال سارٍ أو تعارض متزامن).

3. **استعراض العمليات المعلقة:** `GET /api/administration/recovery/stuck-operations` (`PromotionFailed` أو `DraftReopenFailed` مع `IsStuck = true`).
4. **إعادة معالجة عملية معلقة:** `POST /api/administration/recovery/decisions/{decisionId}/retry`
   - _جسم الطلب:_ `{ "reason": "معالجة انقطاع اتصال قاعدة البيانات وإعادة إطلاق الترقية الرسمية." }` (`>= 10` أحرف).
   - _الاستجابة (`200 OK`):_

```json
{
  "success": true,
  "data": {
    "overrideOperationId": "33333333-4444-5555-6666-777777777777",
    "decisionId": "f7e6d5c4-b3a2-1098-7654-3210fedcba98",
    "caseId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "processingStatus": "Completed",
    "isStuck": false,
    "retriedByAdminId": "99999999-0000-0000-0000-111111111111",
    "completedAtUtc": "2026-11-24T13:10:00Z"
  },
  "message": "تمت إعادة المعالجة بنجاح واكتملت العملية."
}
```

     - *الأخطاء:* `400`, `401`, `403`, `409 Conflict` (قيد التنفيذ الآن بواسطة `RetryWorker`)، `502 Bad Gateway` (استمرار الفشل).
     - *الـ `Idempotency` والتعافي:* تستخدم نفس `CaseId`, `SnapshotId`, `RequestId`, و`IdempotencyKey` الأصلية تحت قفل `SELECT FOR UPDATE`.

- **الكيان التصوري المستقل `AdminOverrideOperation` (`SC-ADM-06` §10 — محدث وفق `ADM-06-07`، دون `ExecutedByAdminName`):**

```csharp
public class AdminOverrideOperation
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public OverrideOperationType OperationType { get; set; } // CaseReopening, ForceReleaseClaim, StuckProcessingRecovery
    public Guid TargetCaseId { get; set; }
    public Guid? TargetClaimId { get; set; }
    public Guid? TargetDecisionId { get; set; }
    public Guid ActorAdminId { get; set; } // معرف SuperAdmin المنفذ فقط (دون ExecutedByAdminName - ADM-06-07)
    public string OverrideReason { get; set; } = string.Empty;
    public string PreviousState { get; set; } = string.Empty;
    public string NewState { get; set; } = string.Empty;
    public OverrideExecutionResult Result { get; set; } // Succeeded, Failed, RejectedDueToConflict
    public string? FailureDetails { get; set; }
    public DateTimeOffset ExecutedAtUtc { get; set; }
}
```

- **سيناريوهات الاختبار (`SC-ADM-06` §12 — مواءَمة):** رفض مراجع عادي لـ `force-release-claim` (`403`)، رفض طلبات `Stale ClaimId` بعد الكسر (`409 CLAIM_EXPIRED_OR_INVALID`)، إرسال إشعار `SignalR` واستمرار فك الحجز لو فشل الإشعار، رفض إعادة فتح قضية غير مغلقة (`409`)، إنشاء دورة جديدة على نفس اللقطة وعودة الطلب إلى `Submitted`، تنبيه `ReopenCount > 2` دون منع، التنافس بين `SuperAdmin` و`RetryWorker` ومنع تداخل `Reopen`/`ForceRelease` عبر `SELECT FOR UPDATE`، وبقاء الهوية المعتمدة سارية بعد إعادة الفتح.

### 9.6. معايير القبول التفصيلية (`SC-ADM-06` §11 و`POL-ADM-01` §9 — محدثة وفق `ADM-06-01`–`07`)

- **`AC-ADM06-01` (`BR-01`)**: رفض تنفيذ أي من العمليات الثلاث لغير `SuperAdmin` برمز `403` وتدوين `UnauthorizedOverrideAttempt`.
- **`AC-ADM06-02` (`BR-02`)**: رفض أي طلب تجاوز بسبب فارغ أو قصير جداً برمز `400 Bad Request`.
- **`AC-ADM06-03` (`BR-03`)**: استقلالية العمليات الثلاث (كسر الحجز لا يعيد فتح القضية ولا يصدر قراراً).
- **`AC-ADM06-04` (`BR-04`)**: رفض محاولة اعتماد/رفض الهوية مباشرة عبر واجهات التجاوز بـ `400 Bad Request`.
- **`AC-ADM06-05` (`BR-05`, `ADM-06-01`)**: بقاء `VerificationSnapshot` ومستنداتها ثابتة ومجمدة، وإعادة استخدام `SnapshotId` السابق في الدورة الجديدة دون زيادة `SubmissionNumber`.
- **`AC-ADM06-06` (`BR-06`)**: حظر التعديل المباشر من `Administration` على `user_profiles` أو المسودات (`AD-014`).
- **`AC-ADM06-07` (`BR-07`, `ADM-02-06`, `ADM-06-04`)**: إبطال `ClaimId` المكسور ورفض الطلبات القديمة بـ `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID`)، وإرسال إشعار `SignalR/WebSocket` للمراجع الأصلي مع إزالة القضية من واجهته.
- **`AC-ADM06-08` (`BR-08`, `ADM-06-03`, `ADM-06-07`)**: بقاء سجل الحجز المكسور في `verification_claims` بحالة `ForceReleased`، وعودة الطلب إلى `Submitted`، وتوثيق العملية في `AdminOverrideOperation` دون `ExecutedByAdminName`.
- **`AC-ADM06-09` (`BR-09`, `ADM-06-05`, `ADM-06-06`)**: قصر إعادة الفتح على القضايا المغلقة (`Closed` أو `RejectedWaitingAction`) مع `SELECT FOR UPDATE` (`409` لغيرها)، وإطلاق تنبيه `SuperAdmin` عند `ReopenCount > 2` دون منع.
- **`AC-ADM06-10` (`BR-10`, `ADM-06-06`)**: قفل السجل ذرياً (`SELECT FOR UPDATE`) لمنع تضارب `SuperAdmin` و`RetryWorker` ومنع تعارض `Reopen`/`ForceRelease` المتزامنة.
- **`AC-ADM06-11` (`BR-11`)**: إعادة المعالجة بنفس المعرفات الأصلية دون إنشاء طلب أو مسودة أو لقطة إضافية، وإعادة `IsStuck = false` عند النجاح.
- **`AC-ADM06-12` (`BR-12`)**: حماية `AdminAuditLogs` بنظام `WORM` دون أي واجهة تعديل أو حذف، وربطه بـ `AdminOverrideOperation` عند الحاجة.
- **`AC-ADM06-13` (`BR-13`, `AD-028`)**: بقاء مسودة المستخدم الوحيدة في `user_profile_drafts` دون حذف أو ازدواج (`AD-028`).
- **`AC-ADM06-14` (`BR-14`, `ADM-06-02`)**: بقاء الهوية المعتمدة سلفاً سارية عند إعادة فتح القضية دون سحب تلقائي، وعودة `VerificationRequest.status` إلى `Submitted` مع إيقاف تذكيرات `ActionRequired`.
- **`AC-ADM06-15` (`ADM-06-07`)**: تسجيل كافة التدخلات الإدارية في `AdminOverrideOperation` و`admin_audit_logs` بـ `ActorAdminId`.
- **`AC-ADM06-16` (`ADM-06-01`)**: إدراج القضية المعاد فتحها في الطابور العام بحالة `Open` (دون `Reopened`) مع `VerificationCycle` جديدة (`CycleNumber++`, `InProgress`).
- **`AC-ADM06-17`**: إرجاع `502 Bad Gateway` وبقاء حالة الفشل (`IsStuck = true`) عند استمرار تعطل `UserManagement`.
- **`AC-ADM06-18`**: خلو سجلات التجاوز من كلمات المرور وأرقام الهويات وصور الوثائق (`PII-Free`).
- **`AC-ADM06-19` (`ADM-06-03`)**: إتاحة القضية للحجز عبر `SC-ADM-02` بعد كسر الحجز وعودة الطلب إلى `Submitted`.
- **`AC-ADM06-20` (`Superseded`)**: مستبعد لتعارضه مع `PrimaryIntent` (`AD-047`, `DEC-ADM-001` `D-01`).

#### معايير القبول التفصيلية لسياسة إعادة المحاولة والتعافي (`POL-ADM-01` §9 — `AC-POL-01` إلى `AC-POL-08`)

_(تُضاف هذه المعايير الثمانية المستقلة إلى المعايير الـ 115 للسيناريوهات الستة ليصبح إجمالي المعرفات الفريدة **123 معياراً**. ملاحظة مصدرية: لا يحدد جدول `POL-ADM-01` §9 عموداً مستقلاً لـ `Test Type`، بل يوثق القاعدة والسيناريو والسلوك الوظيفي المتوقع والأولوية فقط.)_

- **`AC-POL-01`** (`POL-ADM-01, Sec 2` — الأولوية: `Critical` — مرتبط بـ §9.3): **التمييز بين الأخطاء المؤقتة والدائمة** — حصر إعادة المحاولة التلقائية بالأخطاء المؤقتة (`Deadlock`, `Timeout`) وحظرها للأخطاء الدائمة (`Permanent Errors`) التي تُرفع فوراً للتدخل.
- **`AC-POL-02`** (`POL-ADM-01, Sec 3` — الأولوية: `Critical` — مرتبط بـ §9.3): **الالتزام بالحد الأقصى لخمس محاولات** — إيقاف إعادة المحاولة التلقائية بعد `5` محاولات فاشلة متتالية وتحويل حالة التعثر (`IsStuck = true` / `Stuck` في مخطط §7).
- **`AC-POL-03`** (`POL-ADM-01, Sec 3` — الأولوية: `High` — مرتبط بـ §9.3): **دقة فترات التراجع الأسي (`Backoff`)** — جدولة المحاولات بفاصل `(30s, 2m, 10m, 30m, 1h)` مع تطبيق التشتيت العشوائي (`Jitter ±10%`) لمنع التصادم.
- **`AC-POL-04`** (`POL-ADM-01, Sec 4` — الأولوية: `Critical` — مرتبط بـ §9.2 و§9.3): **استخدام نفس المعرفات عند تدخل `SuperAdmin`** — إعادة المعالجة اليدوية بنفس `CaseId` و`SnapshotId` (و`RequestId`/`IdempotencyKey`) ومنع إنشاء أي لقطات أو طلبات أو مسودات جديدة.
- **`AC-POL-05`** (`POL-ADM-01, Sec 4` — الأولوية: `Critical` — مرتبط بـ §1.3 و§9.3): **حظر إرسال إشعار للمستخدم قبل النجاح الفعلي** — عدم إرسال أي إشعار للمستخدم طالما أن العملية في حالة تعثر أو قيد إعادة المحاولة، وإرساله فقط بعد نجاح المعاملة بنسبة `100%`.
- **`AC-POL-06`** (`POL-ADM-01, Sec 5` — الأولوية: `Critical` — مرتبط بـ §9.3): **القفل الصفي ومنع التصادم مع العمال الخلفيين** — حظر تداخل محاولة `SuperAdmin` مع محاولة العامل الخلفي التلقائي عبر قفل قاعدة البيانات (`SKIP LOCKED` للعامل و`SELECT FOR UPDATE` للمشرف العام).
- **`AC-POL-07`** (`POL-ADM-01, Sec 6` — الأولوية: `Critical` — مرتبط بـ §1.3 و§9.3): **التعافي الذاتي عند إعادة تشغيل الخادم** — فحص العمليات المعلقة (`PendingPromotion` / `PendingDraftReopen`) عند بدء التشغيل عبر `StartupReconciliationService` واستكمال المعاملات المكتملة في `UserManagement` دون تكرار.
- **`AC-POL-08`** (`POL-ADM-01, Sec 8` — الأولوية: `High` — مرتبط بـ §9.5): **التوثيق الرقابي التام لكافة المحاولات** — تسجيل كل محاولة فاشلة أو ناجحة (`RetryAttemptRecorded`, `PermanentFailureDetected`, `OperationMarkedAsStuck`, `RecoveryTriggered`, `RecoverySucceeded`) في `admin_audit_logs` مع كود الخطأ والتوقيت.

---

<a id="admin-spec-section-10"></a>

## 10. المواصفات المتقادمة والتاريخية المستبعدة (`Superseded and Historical Specifications`)

| العنصر المستبعد                                                                                                                                                           | مصدره الأصلي                                                                                 | سبب الاستبعاد والمرجع الحاكم البديل                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| فئات الحسابات الخمس/الست (`AD-027` / `AD-031`)                                                                                                                            | `SC-ADM-01`–`06` (`AC-ADM01-03`, `AC-ADM03-19`, `AC-ADM04-15`, `AC-ADM05-15`, `AC-ADM06-20`) | استُبدلت بـ `PrimaryIntent` (`Customer`, `Driver`, `TransportPartner`) وموضوع التحقق (`AD-047`, `DEC-EVO-01.1`, `DEC-ADM-001` `D-01`).                                                                                                    |
| مسار `AD-013 Option A` (`isVerifiedProfileUpdate`, `SC-ADM-01` `BR-14`/`AC-14`, `SC-ADM-04` `BR-08`/`09`/`AC-08..10`, `SC-ADM-05` `BR-04`/`AC-04`)                        | `SC-ADM-01`, `SC-ADM-04`, `SC-ADM-05`                                                        | مستبعد لتعارضه مع `DEC-EVO-02.3` (`409 DRAFT_APPROVED`)؛ تعديلات ما بعد الاعتماد مؤجلة لـ `AD-038`.                                                                                                                                       |
| ترقية `SpecializedProfiles` و`ApplySpecializedProfileData` عند اعتماد الهوية                                                                                              | `SC-ADM-04` (`§3`, `§5 L127`, `§8 L212`, `AC-ADM04-15`)                                      | ملغى بموجب `DEC-EVO-02.4.A` و`DEC-ADM-004` `D-22`.                                                                                                                                                                                        |
| حقول `UserProfile` القديمة (`VerificationStatus`, `VerifiedVersion`, `ApprovedAtUtc`)                                                                                     | `SC-ADM-04` (`§5`, `BR-14`), `SC-ADM-01`/`05`                                                | مصنفة `Legacy — Non-Authoritative` (`DEC-EVO-02.4.C1`–`C3`)؛ البديل المعتمد في `DEC-ADM-004` `D-24`.                                                                                                                                      |
| تسمية `CaseStatus = Completed` ومعاملة مشتركة بين الموديولين ومفتاح `IdempotencyKey = caseId` الوحيد في `SC-ADM-04`                                                       | `SC-ADM-04` (§3, §5, §9.4, §11, §15)                                                         | حُسمت في `DEC-ADM-001` و`DEC-ADM-004`: إغلاق القضية هو `Closed` (`Cycle = Approved`)، والتنسيق في مسار الاعتماد استدعاء مباشر بمعاملات محلية مستقلة (`ADM-04-01`)، وقيد التفرد هو `UNIQUE (CycleId, SnapshotId)` (`ADM-04-02`).           |
| خلط رخصة القيادة وبياناتها داخل لقطة `PersonalIdentity`                                                                                                                   | `SC-ADM-03` (`§8.1 L264–285`)                                                                | معارض لـ `DEC-EVO-02.4.B`, `DEC-EVO-03.5`, و`DEC-DOC-001`.                                                                                                                                                                                |
| `Signed Media Token` لبث الوثائق                                                                                                                                          | `SC-ADM-03` (`§15`)                                                                          | حُسم باعتماد **`Reverse Proxy`** فقط في `DEC-ADM-003` `D-17`.                                                                                                                                                                             |
| تسمية `RequiresResubmissionOrClarification`، و`410 Gone` عند انتهاء الحجز، و`422`/`502` لفشل `SHA-256` في `SC-ADM-03`                                                     | `SC-ADM-03` (§4, §6, §9.2, §11.2, §13)                                                       | حُسم في `DEC-ADM-003`: القيمة المعتمدة هي `RequiresClarification`، وانتهاء الحجز يرجع `409 CLAIM_EXPIRED_OR_INVALID` (`ADM-02-06`)، وفشل `SHA-256` يرجع `500 DOCUMENT_INTEGRITY_CHECK_FAILED` (`ADM-03-04`).                              |
| إبقاء `VerificationRequest` دون تغيير عند حجز القضية                                                                                                                      | `SC-ADM-02` (`L57`, `L240`, `AC-ADM02-11`)                                                   | حُسم في `T-02` و`DEC-ADM-002` `D-08` (`VerificationRequest.status = UnderReview` عند الحجز، و`Submitted` عند التحرير/الانتهاء وفق `ADM-02-01`).                                                                                           |
| قيمتا `Renewed` و`Superceded` في `ClaimStatus`، و`410 Gone` عند انتهاء الحجز                                                                                              | `SC-ADM-02` (§9, §12.2, §13.2)                                                               | حُسم في `DEC-ADM-002` (`ADM-02-03`, `ADM-02-06`): حالات الحجز هي `Active`, `Released`, `Expired`, `ForceReleased` فقط، ويرجع `409 Conflict` (`CLAIM_EXPIRED_OR_INVALID`).                                                                 |
| تخزين `ReviewerName` / `ClaimedByReviewerName` في `VerificationClaim` و`VerificationCase` و`AdminAuditLogs`                                                               | `SC-ADM-02` (§10, §12.1–12.2)                                                                | حُسم في `DEC-ADM-002` (`ADM-02-07`): يُكتفى بـ `ClaimedByAdminId`, `ReviewerId`, `ActorAdminId` وتُجلب الأسماء عند العرض فقط.                                                                                                             |
| غموض "قضية جديدة أو دورة جديدة" عند إعادة التقديم                                                                                                                         | `SC-ADM-01` (`BR-13`, `AC-ADM01-13`)                                                         | حُسم في `DEC-ADM-001` (`L489–494`) بـ `VerificationCase` واحدة و`VerificationCycle` جديدة.                                                                                                                                                |
| المقطع التالف الملصق بالخطأ في `SC-ADM-05`                                                                                                                                | `SC-ADM-05` (`L96–355`)                                                                      | خطأ لصق لمهمة كتابة `SC-ADM-06` داخل `SC-ADM-05`.                                                                                                                                                                                         |
| تسجيل `ReasonsSummary` و`ReviewerId` في `AdminAuditLogs`، وإدراج `DriverLicense`/`CommercialRegister` في أمثلة رفض الهوية، وقائمة `ReasonCode` غير المحكومة بكتالوج مركزي | `SC-ADM-05` (§6.2, §7 `BR-13`, §12.1, §13)                                                   | حُسم في `DEC-ADM-005` (`ADM-05-06`, `ADM-03-06`) و`DEC-EVO-02.4.B`: يُستخدم `ActorAdminId` و`ReasonCodes`/`ReasonsCount` دون نصوص حرة، وتُحصر الأمثلة بوثائق الهوية مع كتالوج `ReasonCode` المركزي.                                       |
| استخدام `Reopened` كحالة طابور مستقلة، وتسمية `Completed` لإغلاق القضية، وتخزين `ExecutedByAdminName`، و`Renewed`/`Superceded`/`410 Gone` في `SC-ADM-06`                  | `SC-ADM-06` (§3.2, §4.2, §7.1–7.2, §9.1, §10, §11)                                           | حُسم في `T-02` و`DEC-ADM-006` (`ADM-06-01`–`ADM-06-07`): تعود القضية إلى `Open`، وإغلاقها `Closed`، و`AdminOverrideOperation` يستخدم `ActorAdminId` دون `ExecutedByAdminName`، وحالات الحجز الأربع فقط مع `409 CLAIM_EXPIRED_OR_INVALID`. |

---

<a id="admin-spec-section-11"></a>

## 11. المسائل التقنية والوظيفية المفتوحة (`Open Technical and Business Decisions`)

> **الحالة الحالية:** **لا توجد مسائل مفتوحة (`0 Open — Awaiting Approval`) في نطاق هذه المواصفة بعد اعتماد `DEC-ADM-007` (`ADM-07-01` إلى `ADM-07-03`)** وإغلاق مسألة `IdempotencyKey` مسبقاً (وفق سجل التعديلات التاريخي).

| # | المسألة المغلقة | المرجع الحاسم | ملخص الحسم المعتمد | الحالة |
|---|---|---|---|---|
| 1 | **سياسة `ClientIpAddress` في `UnauthorizedOverrideAttempt`** | `ADM-07-01` (`DEC-ADM-007`) | حصر التسجيل في `UnauthorizedOverrideAttempt` فقط، وحظر تخزين العنوان الكامل؛ إخفاء الجزء الأخير لـ IPv4 (`192.168.1.xxx`) والاحتفاظ ببادئة الشبكة فقط لـ IPv6 (دون تحديد طول رقمي مسبق)، مع بقاء `ActorAdminId` مرجع هوية الموظف. | `Closed — Approved` |
| 2 | **القائمة التفصيلية النهائية لرموز `ReasonCode`** | `ADM-07-02` (`DEC-ADM-007`) | اعتماد الكتالوج الأولي لـ `PersonalIdentity` فقط (12 كوداً: 7 للمستندات، 3 للحقول، 2 عامان) مع قواعد الحوكمة وحظر حذف الأكواد المستخدمة تاريخياً (§6.3). | `Closed — Approved` |
| 3 | **`AD-030` العام خارج مساري الموافقة والرفض** | `ADM-07-03` (`DEC-ADM-007`) | اعتماد السياسة الهجينة (`Direct In-Process Call`, `Transactional Outbox`, `Multi-Module Workflow`) وفق طبيعة كل عملية، مع صون قراري `SC-ADM-04` (`ADM-04-01`) و`SC-ADM-05` (`ADM-05-01`) وقرارات `IdempotencyKey` دون تغيير. | `Closed — Approved` |

---

<a id="admin-spec-section-12"></a>

## 12. مصفوفة التتبع التفصيلية لقواعد العمل ومعايير القبول (`Detailed Traceability Matrix`)

الحالات المعتمدة في الجدول: `Fully Transferred` | `Modified by Approved Decision` | `Superseded` | `Open` | `Missing — Requires Review`.

| المعرّف              | الوصف الموجز للقاعدة / المعيار                                                                   | المصدر الأصلي                | القسم الجديد | القرار الحاكم                                         | حالة النقل                      |
| -------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------- | ------------ | ----------------------------------------------------- | ------------------------------- |
| `SC-ADM-01` `BR-01`  | الاستيعاب التلقائي لطلبات `SC-09` في الطابور                                                     | `SC-ADM-01` §6 (`L165`)      | §4.3         | `AD-014`, `DEC-ADM-001`                               | `Fully Transferred`             |
| `SC-ADM-01` `BR-02`  | الفصل الصارم بين حالة الطلب وحالة القضية                                                         | `SC-ADM-01` §6 (`L166`)      | §4.3 & §2    | `AD-014`, `T-02`                                      | `Fully Transferred`             |
| `SC-ADM-01` `BR-03`  | الطابور الموحد الشامل (محدّث لـ `PrimaryIntent`)                                                 | `SC-ADM-01` §6 (`L167`)      | §4.3         | `DEC-ADM-001` `D-01`                                  | `Modified by Approved Decision` |
| `SC-ADM-01` `BR-04`  | إسقاط البيانات المقتضبة وتأجيل اللقطة والوثائق                                                   | `SC-ADM-01` §6 (`L168`)      | §4.3         | `DEC-ADM-001` `D-02`                                  | `Fully Transferred`             |
| `SC-ADM-01` `BR-05`  | الفلترة بنوع الحساب (محدّث لـ `PrimaryIntent`)                                                   | `SC-ADM-01` §6 (`L169`)      | §4.3         | `DEC-ADM-001` `D-01`/`D-03`                           | `Modified by Approved Decision` |
| `SC-ADM-01` `BR-06`  | الفلترة بحالة القضية (`AllActive = Open + Claimed` فقط، والمنتهية في `History`)                  | `SC-ADM-01` §6 (`L170`)      | §4.3         | `DEC-ADM-001` `D-03`                                  | `Modified by Approved Decision` |
| `SC-ADM-01` `BR-07`  | التمييز بين التقديم الأولي وإعادة التقديم                                                        | `SC-ADM-01` §6 (`L171`)      | §4.3         | `DEC-ADM-001` `D-03`                                  | `Fully Transferred`             |
| `SC-ADM-01` `BR-08`  | البحث النصي المباشر (الاسم، الهاتف E.164، `userId`)                                              | `SC-ADM-01` §6 (`L172`)      | §4.3         | `DEC-ADM-001` `D-03`                                  | `Fully Transferred`             |
| `SC-ADM-01` `BR-09`  | الفلترة بالنطاق الزمني UTC                                                                       | `SC-ADM-01` §6 (`L173`)      | §4.3         | `DEC-ADM-001` `D-03`                                  | `Fully Transferred`             |
| `SC-ADM-01` `BR-10`  | الترتيب الافتراضي بالأقدمية (`FIFO ASC` / `DESC`)                                                | `SC-ADM-01` §6 (`L174`)      | §4.3         | `DEC-ADM-001` `D-04`                                  | `Fully Transferred`             |
| `SC-ADM-01` `BR-11`  | التقسيم المنضبط للصفحات (`20` افتراضياً، `100` أقصى)                                             | `SC-ADM-01` §6 (`L175`)      | §4.3         | `DEC-ADM-001` `D-04`                                  | `Fully Transferred`             |
| `SC-ADM-01` `BR-12`  | منع التكرار (`Idempotent Ingestion` على `VerificationRequestId`)                                 | `SC-ADM-01` §6 (`L176`)      | §4.3 & §3.2  | `DEC-ADM-001` `D-05`                                  | `Fully Transferred`             |
| `SC-ADM-01` `BR-13`  | معالجة إعادة التقديم (`VerificationCycle` جديدة في نفس القضية)                                   | `SC-ADM-01` §6 (`L177`)      | §4.3         | `DEC-ADM-001` البند 6                                 | `Modified by Approved Decision` |
| `SC-ADM-01` `BR-14`  | وسم `isVerifiedProfileUpdate` (`AD-013`)                                                         | `SC-ADM-01` §6 (`L178`)      | §4.3 & §10   | `DEC-ADM-001` `D-03`, `DEC-EVO-02.3`                  | `Superseded`                    |
| `SC-ADM-01` `BR-15`  | حصر الصلاحيات (`Admin`, `VerificationReviewer`, `SuperAdmin`)                                    | `SC-ADM-01` §6 (`L179`)      | §4.3         | `DEC-ADM-001` `D-07`                                  | `Fully Transferred`             |
| `SC-ADM-01` `BR-16`  | طبيعة الاستعلام `Read-Only` دون آثار جانبية                                                      | `SC-ADM-01` §6 (`L180`)      | §4.3 & §5.3  | `DEC-ADM-001` `D-07`                                  | `Fully Transferred`             |
| `SC-ADM-01` `BR-17`  | استجابة الحالات الفارغة (`200 OK`, `[]`, `totalCount = 0`)                                       | `SC-ADM-01` §6 (`L181`)      | §4.3         | `DEC-ADM-001` `D-07`                                  | `Fully Transferred`             |
| `AC-ADM01-01`        | استيعاب طلب `SC-09` تلقائياً كقضية `Open`                                                        | `SC-ADM-01` §11 (`L268`)     | §4.5         | `DEC-ADM-001`                                         | `Fully Transferred`             |
| `AC-ADM01-02`        | الفصل التام بين حالة الطلب وحالة القضية                                                          | `SC-ADM-01` §11 (`L269`)     | §4.5         | `AD-014`, `T-02`                                      | `Fully Transferred`             |
| `AC-ADM01-03`        | ظهور جميع الفئات في طابور موحد (محدّث لـ `PrimaryIntent`)                                        | `SC-ADM-01` §11 (`L270`)     | §4.5         | `DEC-ADM-001` `D-01`                                  | `Modified by Approved Decision` |
| `AC-ADM01-04`        | دقة نموذج الإسقاط الخفيف دون حمولات JSON                                                         | `SC-ADM-01` §11 (`L271`)     | §4.5         | `DEC-ADM-001` `D-02`                                  | `Fully Transferred`             |
| `AC-ADM01-05`        | دقة الفلترة بالفئة (محدّث لـ `PrimaryIntent`)                                                    | `SC-ADM-01` §11 (`L272`)     | §4.5         | `DEC-ADM-001` `D-01`/`D-03`                           | `Modified by Approved Decision` |
| `AC-ADM01-06`        | التصفية بحالة القضية (`Open` و`AllActive = Open + Claimed` فقط)                                  | `SC-ADM-01` §11 (`L273`)     | §4.5         | `DEC-ADM-001` `D-03`                                  | `Modified by Approved Decision` |
| `AC-ADM01-07`        | تمييز طلبات إعادة التقديم (`isResubmission = true`)                                              | `SC-ADM-01` §11 (`L274`)     | §4.5         | `DEC-ADM-001` `D-03`                                  | `Fully Transferred`             |
| `AC-ADM01-08`        | البحث النصي بالاسم والهاتف ومعرف المستخدم                                                        | `SC-ADM-01` §11 (`L275`)     | §4.5         | `DEC-ADM-001` `D-03`                                  | `Fully Transferred`             |
| `AC-ADM01-09`        | الفلترة بالنطاق الزمني `fromDate`–`toDate` UTC                                                   | `SC-ADM-01` §11 (`L276`)     | §4.5         | `DEC-ADM-001` `D-03`                                  | `Fully Transferred`             |
| `AC-ADM01-10`        | الترتيب الافتراضي `FIFO` (`submittedAtUtc ASC`)                                                  | `SC-ADM-01` §11 (`L277`)     | §4.5         | `DEC-ADM-001` `D-04`                                  | `Fully Transferred`             |
| `AC-ADM01-11`        | التقسيم للصفحات وحساب `totalCount`/`totalPages`                                                  | `SC-ADM-01` §11 (`L278`)     | §4.5         | `DEC-ADM-001` `D-04`                                  | `Fully Transferred`             |
| `AC-ADM01-12`        | منع تكرار القضية عند تكرار `VerificationRequestId`                                               | `SC-ADM-01` §11 (`L279`)     | §4.5         | `DEC-ADM-001` `D-05`                                  | `Fully Transferred`             |
| `AC-ADM01-13`        | إنشاء دورة جديدة في نفس القضية مع صون التاريخ                                                    | `SC-ADM-01` §11 (`L280`)     | §4.5         | `DEC-ADM-001` البند 6                                 | `Modified by Approved Decision` |
| `AC-ADM01-14`        | إبراز وسم `isVerifiedProfileUpdate`                                                              | `SC-ADM-01` §11 (`L281`)     | §4.5 & §10   | `DEC-ADM-001` `D-03`, `DEC-EVO-02.3`                  | `Superseded`                    |
| `AC-ADM01-15`        | حظر غير المصرح لهم (`401`/`403`)                                                                 | `SC-ADM-01` §11 (`L282`)     | §4.5         | `DEC-ADM-001` `D-07`                                  | `Fully Transferred`             |
| `AC-ADM01-16`        | استعلام `Read-Only` دون تعديل `edit_version`                                                     | `SC-ADM-01` §11 (`L283`)     | §4.5         | `DEC-ADM-001` `D-07`                                  | `Fully Transferred`             |
| `AC-ADM01-17`        | إرجاع `200 OK` بمصفوفة فارغة عند عدم التطابق                                                     | `SC-ADM-01` §11 (`L284`)     | §4.5         | `DEC-ADM-001` `D-07`                                  | `Fully Transferred`             |
| `SC-ADM-02` `§4`     | القفل الحصري وربط `VerificationClaim` بـ `CaseId` و`CycleId` والتحكيم الذري (`409`)              | `SC-ADM-02` §4 (`L126–136`)  | §5.2–§5.4    | `DEC-ADM-002` `D-08`, `ADM-02-04`                     | `Modified by Approved Decision` |
| `SC-ADM-02` `§5`     | مهلة `30 دقيقة` (`TTL`) والمعالجة التلقائية عبر `Background Sweeper` دون قرار آلي                | `SC-ADM-02` §5 (`L139–150`)  | §5.3         | `DEC-ADM-002` `D-09`, `ADM-02-02`                     | `Modified by Approved Decision` |
| `SC-ADM-02` `§6`     | تجديد الحجز للمالك قبل الانتهاء مع بقاء الحالة `Active` ورفض المنتهي بـ `409`                    | `SC-ADM-02` §6 (`L153–163`)  | §5.2–§5.4    | `DEC-ADM-002` `D-10`, `ADM-02-03`, `ADM-02-06`        | `Modified by Approved Decision` |
| `SC-ADM-02` `§7`     | تحرير الحجز طوعياً وعودة القضية إلى `Open` والطلب إلى `Submitted` مع ثبات `FIFO`                 | `SC-ADM-02` §7 (`L166–180`)  | §5.2–§5.4    | `DEC-ADM-002` `D-11`, `ADM-02-01`, `ADM-02-05`        | `Modified by Approved Decision` |
| `SC-ADM-02` `§8`     | `Unique ClaimId` وحماية الطلبات المتقادمة (`409 CLAIM_EXPIRED_OR_INVALID`)                       | `SC-ADM-02` §8 (`L183–218`)  | §5.4         | `DEC-ADM-002` `D-12`, `ADM-02-06`                     | `Modified by Approved Decision` |
| `AC-ADM02-01`        | حجز حصري واحد فقط لكل قضية (`Claimed`) مع ارتباط الحجز بـ `CycleId`                              | `SC-ADM-02` §16 (`L423`)     | §5.5         | `DEC-ADM-002` `D-08`, `ADM-02-04`                     | `Modified by Approved Decision` |
| `AC-ADM02-02`        | ضبط `ExpiresAtUtc = ClaimedAtUtc + 30m` UTC                                                      | `SC-ADM-02` §16 (`L424`)     | §5.5         | `DEC-ADM-002` `D-09`                                  | `Fully Transferred`             |
| `AC-ADM02-03`        | قبول التجديد قبل الانتهاء وتمديد `30m` مع بقاء `Status = Active`                                 | `SC-ADM-02` §16 (`L425`)     | §5.5         | `DEC-ADM-002` `D-10`, `ADM-02-03`                     | `Modified by Approved Decision` |
| `AC-ADM02-04`        | رفض تجديد الحجز المنتهي (`409 Conflict` — `CLAIM_EXPIRED_OR_INVALID` فقط)                        | `SC-ADM-02` §16 (`L426`)     | §5.5         | `DEC-ADM-002` `D-10`, `ADM-02-06`                     | `Modified by Approved Decision` |
| `AC-ADM02-05`        | توليد `ClaimId` فريد لكل حجز جديد                                                                | `SC-ADM-02` §16 (`L427`)     | §5.5         | `DEC-ADM-002` `D-12`                                  | `Fully Transferred`             |
| `AC-ADM02-06`        | رفض الطلبات المتأخرة (`Stale ClaimId`) بـ `409 CLAIM_EXPIRED_OR_INVALID`                         | `SC-ADM-02` §16 (`L428`)     | §5.5         | `DEC-ADM-002` `D-12`, `ADM-02-06`                     | `Modified by Approved Decision` |
| `AC-ADM02-07`        | حظر استيلاء مراجع آخر على حجز سارٍ (`409`)                                                       | `SC-ADM-02` §16 (`L429`)     | §5.5         | `DEC-ADM-002` `D-08`                                  | `Fully Transferred`             |
| `AC-ADM02-08`        | منع المراجع من تحرير حجز زميله (`403 Forbidden` + تدقيق أمني)                                    | `SC-ADM-02` §16 (`L430`)     | §5.5         | `DEC-ADM-002` `D-11`, `ADM-02-06`                     | `Modified by Approved Decision` |
| `AC-ADM02-09`        | إعادة القضية إلى `Open` والطلب إلى `Submitted` وتحويل الحجز إلى `Released` مع ثبات `FIFO`        | `SC-ADM-02` §16 (`L431`)     | §5.5         | `DEC-ADM-002` `D-11`, `ADM-02-01`, `ADM-02-05`        | `Modified by Approved Decision` |
| `AC-ADM02-10`        | معالجة الانتهاء عبر `Background Sweeper` وإعادة القضية إلى `Open` والطلب إلى `Submitted`         | `SC-ADM-02` §16 (`L432`)     | §5.5         | `DEC-ADM-002` `D-09`, `ADM-02-02`                     | `Modified by Approved Decision` |
| `AC-ADM02-11`        | عزل `UserManagement` (محدّث: الطلب `UnderReview` عند الحجز و`Submitted` عند التحرير/الانتهاء)    | `SC-ADM-02` §16 (`L433`)     | §5.5 & §10   | `DEC-ADM-002` `D-08`, `T-02`, `ADM-02-01`             | `Modified by Approved Decision` |
| `AC-ADM02-12`        | التحقق الإلزامي من `ClaimId` وسريان المهلة عند الكتابة                                           | `SC-ADM-02` §16 (`L434`)     | §5.5         | `DEC-ADM-002` `D-12`                                  | `Fully Transferred`             |
| `AC-ADM02-13`        | توثيق كافة أحداث الحجز والتحرير غير المصرح به في `admin_audit_logs` بـ `ActorAdminId` فقط        | `SC-ADM-02` §16 (`L435`)     | §5.5         | `DEC-ADM-002` `D-14`, `ADM-02-06`, `ADM-02-07`        | `Modified by Approved Decision` |
| `AC-ADM02-14`        | حظر التجاوز الإداري وكسر الحجز في `SC-ADM-02`                                                    | `SC-ADM-02` §16 (`L436`)     | §5.5         | `DEC-ADM-002` `D-13`                                  | `Fully Transferred`             |
| `AC-ADM02-15`        | التنافسية الذرية عند السباق اللحظي (`409`)                                                       | `SC-ADM-02` §16 (`L437`)     | §5.5         | `DEC-ADM-002` `D-08`                                  | `Fully Transferred`             |
| `AC-ADM02-16`        | إرجاع `claimId`, `expiresAtUtc`, `reviewerId`, `caseId`                                          | `SC-ADM-02` §16 (`L438`)     | §5.5         | `DEC-ADM-002`                                         | `Fully Transferred`             |
| `AC-ADM02-17`        | حظر الوصول لغير حاملي الصلاحيات الإدارية (`401`/`403`)                                           | `SC-ADM-02` §16 (`L439`)     | §5.5         | `DEC-ADM-001` `D-07`                                  | `Fully Transferred`             |
| `AC-ADM02-18`        | سلامة المسودات واللقطات دون آثار جانبية                                                          | `SC-ADM-02` §16 (`L440`)     | §5.5         | `DEC-ADM-002`                                         | `Fully Transferred`             |
| `SC-ADM-03` `BR-01`  | اشتراط الحجز الفعال للمعاينة والتفاصيل                                                           | `SC-ADM-03` §5 (`L168`)      | §6.3         | `DEC-ADM-003` `D-15`                                  | `Fully Transferred`             |
| `SC-ADM-03` `BR-02`  | ثبات بيانات اللقطة (`SnapshotDataPayload` فقط)                                                   | `SC-ADM-03` §5 (`L169`)      | §6.3         | `DEC-ADM-003` `D-16`                                  | `Fully Transferred`             |
| `SC-ADM-03` `BR-03`  | حظر كشف `StoragePath` والبث عبر `Reverse Proxy`                                                  | `SC-ADM-03` §5 (`L170`)      | §6.3         | `DEC-ADM-003` `D-17`                                  | `Fully Transferred`             |
| `SC-ADM-03` `BR-04`  | التحقق من انتماء الوثيقة للقطة ووجود الملف (`404 DOCUMENT_NOT_FOUND`)                            | `SC-ADM-03` §5 (`L171`)      | §6.3         | `DEC-ADM-003` `D-17`, `ADM-03-04`                     | `Modified by Approved Decision` |
| `SC-ADM-03` `BR-05`  | التحقق التشفيري من `SHA-256` (`500 DOCUMENT_INTEGRITY_CHECK_FAILED` + تنبيه أمني)                | `SC-ADM-03` §5 (`L172`)      | §6.3         | `DEC-ADM-003` `D-18`, `ADM-03-04`                     | `Modified by Approved Decision` |
| `SC-ADM-03` `BR-06`  | التقييم الحبيبي المستقل (موحّد إلى `RequiresClarification`)                                      | `SC-ADM-03` §5 (`L173`)      | §6.3         | `DEC-ADM-003` `D-19`                                  | `Modified by Approved Decision` |
| `SC-ADM-03` `BR-07`  | إلزامية `ReasonCode` (الكتالوج المركزي بـ 12 كوداً لـ `PersonalIdentity`) و`Notes` عند التقييم السلبي | `SC-ADM-03` §5 (`L174`)      | §6.3         | `DEC-ADM-003` `D-19`, `ADM-03-06`, `ADM-07-02`        | `Modified by Approved Decision` |
| `SC-ADM-03` `BR-08`  | استقلالية `document_audit_records` وربط `CaseId` و`CycleId` و`SnapshotDocumentId` دون `FK` عابرة | `SC-ADM-03` §5 (`L175`)      | §6.3 & §6.4  | `DEC-ADM-003` `D-19`, `ADM-03-01`                     | `Modified by Approved Decision` |
| `SC-ADM-03` `BR-09`  | التحقق من `X-Claim-Id` وسريان القفل (`409 CLAIM_EXPIRED_OR_INVALID`)                             | `SC-ADM-03` §5 (`L176`)      | §6.3         | `DEC-ADM-003` `D-15`, `ADM-02-06`                     | `Modified by Approved Decision` |
| `SC-ADM-03` `BR-10`  | حظر اتخاذ القرار النهائي في `SC-ADM-03`                                                          | `SC-ADM-03` §5 (`L177`)      | §6.3         | `DEC-ADM-003` `D-20`                                  | `Fully Transferred`             |
| `SC-ADM-03` `BR-11`  | تعديل السجل الواحد (`AuditRecordVersion++`) والاحتفاظ بالتقييمات عند انتقال الحجز                | `SC-ADM-03` §5 (`L178`)      | §6.3         | `DEC-ADM-003` `D-19`, `ADM-03-02`, `ADM-03-03`        | `Modified by Approved Decision` |
| `SC-ADM-03` `BR-12`  | صون الخصوصية (`PII-Free`) وبقاء `ReviewerNotes` في `DocumentAuditRecord` فقط                     | `SC-ADM-03` §5 (`L179`)      | §6.3 & §3.1  | `DEC-ADM-003` `D-21`, `ADM-03-05`                     | `Modified by Approved Decision` |
| `AC-ADM03-01`        | اشتراط حجز فعال لاستعراض التفاصيل (`409`/`403`)                                                  | `SC-ADM-03` §13 (`L399`)     | §6.5         | `DEC-ADM-003` `D-15`                                  | `Fully Transferred`             |
| `AC-ADM03-02`        | استعراض `SnapshotDataPayload` الثابتة دون المسودة                                                | `SC-ADM-03` §13 (`L400`)     | §6.5         | `DEC-ADM-003` `D-16`                                  | `Fully Transferred`             |
| `AC-ADM03-03`        | إرجاع البيانات الوصفية وإخفاء `StoragePath`                                                      | `SC-ADM-03` §13 (`L401`)     | §6.5         | `DEC-ADM-003` `D-17`                                  | `Fully Transferred`             |
| `AC-ADM03-04`        | التحقق من انتماء الوثيقة للقطة (`404 DOCUMENT_NOT_FOUND`)                                        | `SC-ADM-03` §13 (`L402`)     | §6.5         | `DEC-ADM-003` `D-17`, `ADM-03-04`                     | `Modified by Approved Decision` |
| `AC-ADM03-05`        | فحص `SHA-256` بنسبة 100% قبل البث                                                                | `SC-ADM-03` §13 (`L403`)     | §6.5         | `DEC-ADM-003` `D-18`                                  | `Fully Transferred`             |
| `AC-ADM03-06`        | وقف البث وإرجاع `500 DOCUMENT_INTEGRITY_CHECK_FAILED` مع `DocumentIntegrityCheckFailed`          | `SC-ADM-03` §13 (`L404`)     | §6.5         | `DEC-ADM-003` `D-18`, `ADM-03-04`, `ADM-03-05`        | `Modified by Approved Decision` |
| `AC-ADM03-07`        | البث الآمن `inline` برمز `200 OK` عبر `Reverse Proxy`                                            | `SC-ADM-03` §13 (`L405`)     | §6.5         | `DEC-ADM-003` `D-17`                                  | `Fully Transferred`             |
| `AC-ADM03-08`        | التقييم الحبيبي المستقل لكل وثيقة وربطه بـ `CaseId` و`CycleId`                                   | `SC-ADM-03` §13 (`L406`)     | §6.5         | `DEC-ADM-003` `D-19`, `ADM-03-01`                     | `Modified by Approved Decision` |
| `AC-ADM03-09`        | إلزامية `ReasonCode` (الكتالوج المركزي بـ 12 كوداً لـ `PersonalIdentity`) و`Notes` عند الرفض/التوضيح (`400`) | `SC-ADM-03` §13 (`L407`)     | §6.5         | `DEC-ADM-003` `D-19`, `ADM-03-06`, `ADM-07-02`        | `Modified by Approved Decision` |
| `AC-ADM03-10`        | حفظ التقييمات في `administration.document_audit_records` دون `FK` عابرة                          | `SC-ADM-03` §13 (`L408`)     | §6.5         | `DEC-ADM-003` `D-19`, `AD-014`, `ADM-03-01`           | `Modified by Approved Decision` |
| `AC-ADM03-11`        | رفض التقييم عند انتهاء مهلة الحجز (`409 CLAIM_EXPIRED_OR_INVALID`)                               | `SC-ADM-03` §13 (`L409`)     | §6.5         | `DEC-ADM-003` `D-15`, `ADM-02-06`                     | `Modified by Approved Decision` |
| `AC-ADM03-12`        | رفض التقييم بـ `Stale ClaimId` بأمان (`409 CLAIM_EXPIRED_OR_INVALID`)                            | `SC-ADM-03` §13 (`L410`)     | §6.5         | `DEC-ADM-002` `D-12`, `ADM-02-06`                     | `Modified by Approved Decision` |
| `AC-ADM03-13`        | بقاء القضية `Claimed` دون قرار نهائي عند تقييم مستند                                             | `SC-ADM-03` §13 (`L411`)     | §6.5         | `DEC-ADM-003` `D-20`                                  | `Fully Transferred`             |
| `AC-ADM03-14`        | تحديث السجل الواحد (`AuditRecordVersion++`) والاحتفاظ بالتقييمات عند انتقال الحجز                | `SC-ADM-03` §13 (`L412`)     | §6.5         | `DEC-ADM-003` `D-19`, `ADM-03-02`, `ADM-03-03`        | `Modified by Approved Decision` |
| `AC-ADM03-15`        | تسجيل أحداث التدقيق بـ `ActorAdminId` والحقول المعتمدة في `admin_audit_logs`                     | `SC-ADM-03` §13 (`L413`)     | §6.5         | `DEC-ADM-003` `D-21`, `ADM-03-05`                     | `Modified by Approved Decision` |
| `AC-ADM03-16`        | بقاء `ReviewerNotes` في `DocumentAuditRecord` وخلو السجلات من `PII` والبايتات والمسار            | `SC-ADM-03` §13 (`L414`)     | §6.5 & §3.1  | `DEC-ADM-003` `D-21`, `ADM-03-05`                     | `Modified by Approved Decision` |
| `AC-ADM03-17`        | حظر غير المصرح لهم (`401`/`403`)                                                                 | `SC-ADM-03` §13 (`L415`)     | §6.5         | `DEC-ADM-001` `D-07`                                  | `Fully Transferred`             |
| `AC-ADM03-18`        | معالجة فقدان الملف الفيزيائي (`404 DOCUMENT_NOT_FOUND`)                                          | `SC-ADM-03` §13 (`L416`)     | §6.5         | `DEC-ADM-003` `D-17`, `ADM-03-04`                     | `Modified by Approved Decision` |
| `AC-ADM03-19`        | دعم فحص الهوية لجميع فئات `PrimaryIntent` بعزل `PersonalIdentity`                                | `SC-ADM-03` §13 (`L417`)     | §6.5 & §10   | `DEC-ADM-001` `D-01`, `DEC-ADM-003`                   | `Modified by Approved Decision` |
| `AC-ADM03-20`        | حصانة وثائق اللقطة بعد حذفها من المسودة (`SC-10`)                                                | `SC-ADM-03` §13 (`L418`)     | §6.5         | `DEC-ADM-003` `D-16`                                  | `Fully Transferred`             |
| `SC-ADM-03` `§15 #1` | خيار `Signed Media Token` مقابل `Reverse Proxy`                                                  | `SC-ADM-03` §15 (`L442–451`) | §6.2 & §10   | `DEC-ADM-003` `D-17`                                  | `Superseded`                    |
| `SC-ADM-04` `BR-01`  | قصر الاعتماد على الهوية الثبوتية الشخصية فقط                                                     | `SC-ADM-04` §6 (`L166`)      | §7.4         | `DEC-ADM-004` `D-22`                                  | `Fully Transferred`             |
| `SC-ADM-04` `BR-02`  | اشتراط الحجز الفعال الساري (`409` عند الانتهاء)                                                  | `SC-ADM-04` §6 (`L167`)      | §7.4         | `DEC-ADM-004` `D-23`                                  | `Fully Transferred`             |
| `SC-ADM-04` `BR-03`  | قبول جميع وثائق الهوية الثلاث (`DEC-USER-001.3`)                                                 | `SC-ADM-04` §6 (`L168`)      | §7.4         | `DEC-ADM-004` `D-23`                                  | `Fully Transferred`             |
| `SC-ADM-04` `BR-04`  | `Snapshot Guard` ومنع ترقية المسودة الحية                                                        | `SC-ADM-04` §6 (`L169`)      | §7.4         | `DEC-ADM-004` `D-23`                                  | `Fully Transferred`             |
| `SC-ADM-04` `BR-05`  | الترقية الذرية الشاملة (`All-or-Nothing`) بمعاملة محلية مستقلة عبر `BuildingBlocks`              | `SC-ADM-04` §6 (`L170`)      | §7.4 & §1.3  | `DEC-ADM-004` `D-24`, `ADM-04-01`                     | `Modified by Approved Decision` |
| `SC-ADM-04` `BR-06`  | حظر `VerificationRequest = Approved` قبل نجاح `COMMIT`                                           | `SC-ADM-04` §6 (`L171`)      | §7.4         | `DEC-ADM-004` `D-24`                                  | `Fully Transferred`             |
| `SC-ADM-04` `BR-07`  | إغلاق القضية (`Closed`) وحماية التعافي من `Background Sweeper`                                   | `SC-ADM-04` §6 (`L172`)      | §7.4         | `DEC-ADM-004` `D-24`, `ADM-04-04`                     | `Modified by Approved Decision` |
| `SC-ADM-04` `BR-08`  | صون تحديث الهوية المعتمدة (`AD-013 Option A`)                                                    | `SC-ADM-04` §6 (`L173`)      | §7.4 & §10   | `DEC-EVO-02.3`, `DEC-ADM-004`                         | `Superseded`                    |
| `SC-ADM-04` `BR-09`  | إعادة ضبط `UserProfileDraft` إلى `Draft` بعد الترقية                                             | `SC-ADM-04` §6 (`L174`)      | §7.4 & §10   | `DEC-EVO-02.3` (`409 DRAFT_APPROVED`)                 | `Superseded`                    |
| `SC-ADM-04` `BR-10`  | منع تكرار القرار والترقية (`UNIQUE (CycleId, SnapshotId)` + `Idempotency-Key` في `VerificationDecision` + فحص الترقية)                         | `SC-ADM-04` §6 (`L175`)      | §7.4, §7.5 & §3.2  | `DEC-ADM-004` `D-25`, `ADM-04-02`, `ADM-04-03`        | `Modified by Approved Decision` |
| `SC-ADM-04` `BR-11`  | إلزامية `ReviewerNotes` (دون نسخها لـ `AdminAuditLogs`) و`History`                               | `SC-ADM-04` §6 (`L176`)      | §7.4 & §7.5  | `DEC-ADM-004` `D-25`, `ADM-04-06`                     | `Modified by Approved Decision` |
| `SC-ADM-04` `BR-12`  | إطلاق إشعار الاعتماد بعد نجاح الترقية فقط                                                        | `SC-ADM-04` §6 (`L177`)      | §7.4         | `DEC-ADM-004` `D-25`                                  | `Fully Transferred`             |
| `SC-ADM-04` `BR-13`  | حظر التراجع اليدوي من المراجع بعد الإغلاق                                                        | `SC-ADM-04` §6 (`L178`)      | §7.4         | `DEC-ADM-004` `D-25`                                  | `Fully Transferred`             |
| `SC-ADM-04` `BR-14`  | زيادة `OfficialIdentityVersion++` (بدلاً من `VerifiedVersion`)                                   | `SC-ADM-04` §6 (`L179`)      | §7.4 & §10   | `DEC-ADM-004` `D-24`, `DEC-EVO-02.4.C2`               | `Modified by Approved Decision` |
| `SC-ADM-04` `BR-15`  | تحديث `profile_documents` المعتمدة إلى `Approved`                                                | `SC-ADM-04` §6 (`L180`)      | §7.4         | `DEC-ADM-004` `D-25`                                  | `Fully Transferred`             |
| `AC-ADM04-01`        | اقتصار الاعتماد على الهوية الشخصية (`IsIdentityApproved = true`)                                 | `SC-ADM-04` §15 (`L384`)     | §7.6         | `DEC-ADM-004` `D-22`/`D-24`                           | `Modified by Approved Decision` |
| `AC-ADM04-02`        | رفض الاعتماد عند انتهاء مهلة الـ 30 دقيقة (`409 CLAIM_EXPIRED_OR_INVALID`)                       | `SC-ADM-04` §15 (`L385`)     | §7.6         | `DEC-ADM-004` `D-23`, `ADM-02-06`                     | `Modified by Approved Decision` |
| `AC-ADM04-03`        | رفض الاعتماد بـ `422` عند نقص قبول الوثائق الإلزامية                                             | `SC-ADM-04` §15 (`L386`)     | §7.6         | `DEC-ADM-004` `D-23`                                  | `Fully Transferred`             |
| `AC-ADM04-04`        | رفض `snapshotId` غير المطابق بـ `400 Bad Request`                                                | `SC-ADM-04` §15 (`L387`)     | §7.6         | `DEC-ADM-004` `D-23`                                  | `Fully Transferred`             |
| `AC-ADM04-05`        | التراجع الكامل (`ROLLBACK`) في المعاملة المحلية عند الفشل                                        | `SC-ADM-04` §15 (`L388`)     | §7.6         | `DEC-ADM-004` `D-24`, `ADM-04-01`                     | `Modified by Approved Decision` |
| `AC-ADM04-06`        | حظر تحويل `VerificationRequest` إلى `Approved` قبل الترقية                                       | `SC-ADM-04` §15 (`L389`)     | §7.6         | `DEC-ADM-004` `D-24`                                  | `Fully Transferred`             |
| `AC-ADM04-07`        | إغلاق القضية (`Closed`, `Cycle = Approved`) وتحرير الحجز بعد النجاح                              | `SC-ADM-04` §15 (`L390`)     | §7.6         | `DEC-ADM-004` `D-24`, `SC-ADM-01`                     | `Modified by Approved Decision` |
| `AC-ADM04-08`        | صون الاعتماد السابق عند تعثر تحديث الهوية (`AD-013`)                                             | `SC-ADM-04` §15 (`L391`)     | §7.6 & §10   | `DEC-EVO-02.3`                                        | `Superseded`                    |
| `AC-ADM04-09`        | الاستبدال الذري وزيادة `VerifiedVersion` عند التحديث                                             | `SC-ADM-04` §15 (`L392`)     | §7.6 & §10   | `DEC-EVO-02.3`, `DEC-EVO-02.4.C2`                     | `Superseded`                    |
| `AC-ADM04-10`        | إعادة ضبط `UserProfileDraft` إلى `Draft` بعد الترقية                                             | `SC-ADM-04` §15 (`L393`)     | §7.6 & §10   | `DEC-EVO-02.3`                                        | `Superseded`                    |
| `AC-ADM04-11`        | منع تكرار الاعتماد والترقية (`UNIQUE (CycleId, SnapshotId)` و`IdempotencyKey` و`ApprovedIdentitySnapshotId`)       | `SC-ADM-04` §15 (`L394`)     | §7.5, §7.6 & §3.2 | `DEC-ADM-004` `D-25`, `ADM-04-02`, `ADM-04-03`        | `Modified by Approved Decision` |
| `AC-ADM04-12`        | حفظ `VerificationDecision` تاريخياً وأحداث `AdminAuditLogs` المواءمة                             | `SC-ADM-04` §15 (`L395`)     | §7.6         | `DEC-ADM-004` `D-25`, `ADM-04-06`                     | `Modified by Approved Decision` |
| `AC-ADM04-13`        | إطلاق إشعار اعتماد الهوية فقط بعد اكتمال الترقية                                                 | `SC-ADM-04` §15 (`L396`)     | §7.6         | `DEC-ADM-004` `D-25`                                  | `Fully Transferred`             |
| `AC-ADM04-14`        | تسجيل `PromotionFailed` وحماية `Background Sweeper` و`IsStuck`                                   | `SC-ADM-04` §15 (`L397`)     | §7.6         | `DEC-ADM-004` `D-24`, `ADM-04-04`, `ADM-04-05`        | `Modified by Approved Decision` |
| `AC-ADM04-15`        | ترقية الملفات التخصصية للفئات الخمس (`AD-027`)                                                   | `SC-ADM-04` §15 (`L398`)     | §7.6 & §10   | `DEC-EVO-02.4.A`, `AD-047`                            | `Superseded`                    |
| `AC-ADM04-16`        | ثبات `VerificationSnapshot` ومستنداتها بعد الترقية                                               | `SC-ADM-04` §15 (`L399`)     | §7.6         | `DEC-ADM-003` `D-16`                                  | `Fully Transferred`             |
| `AC-ADM04-17`        | ترقية حالات `profile_documents` إلى `Approved`                                                   | `SC-ADM-04` §15 (`L400`)     | §7.6         | `DEC-ADM-004` `D-25`                                  | `Fully Transferred`             |
| `AC-ADM04-18`        | حظر غير المصرح لهم عن واجهة الاعتماد (`401`/`403`)                                               | `SC-ADM-04` §15 (`L401`)     | §7.6         | `DEC-ADM-001` `D-07`                                  | `Fully Transferred`             |
| `AC-ADM04-19`        | التعافي والتوفيق الآمن بعد إعادة تشغيل الخادم أو الانقطاع                                        | `SC-ADM-04` §15 (`L402`)     | §7.6 & §1.3  | `POL-ADM-01` §6, `ADM-04-03`                          | `Modified by Approved Decision` |
| `AC-ADM04-20`        | عزل ملكية البيانات (`AD-014`) بين الإدارة والمستخدمين                                            | `SC-ADM-04` §15 (`L403`)     | §7.6         | `AD-014`, `DEC-ADM-004`                               | `Fully Transferred`             |
| `SC-ADM-04` `§11`    | تنسيق مسار اعتماد الهوية (`ADM-04-01`) والسياسة الهجينة لـ `AD-030` (`ADM-07-03`)                | `SC-ADM-04` §11 (`L270–291`) | §7.3 & §11   | `ADM-04-01`, `ADM-07-03` (`DEC-ADM-007`)              | `Modified by Approved Decision` |
| `SC-ADM-05` `BR-01`  | حصر الرفض في طلب التوثيق الحالي دون حذف/حظر                                                      | `SC-ADM-05` §7 (`L462`)      | §8.3         | `DEC-ADM-005` `D-26`                                  | `Fully Transferred`             |
| `SC-ADM-05` `BR-02`  | إلزامية السبب ونقل `UserActionGuidance` وحجب `ReviewerNotes`                                     | `SC-ADM-05` §7 (`L463`)      | §8.3         | `DEC-ADM-005` `D-27`, `ADM-05-04`                     | `Modified by Approved Decision` |
| `SC-ADM-05` `BR-03`  | دعم تعدد الأسباب و`GeneralClarification` وقصر تعديل `ActionRequired` على العناصر المحددة         | `SC-ADM-05` §7 (`L464`)      | §8.3         | `DEC-ADM-005` `D-27`, `ADM-05-03`                     | `Modified by Approved Decision` |
| `SC-ADM-05` `BR-04`  | صون الهوية المعتمدة عند رفض التحديث (`AD-013`)                                                   | `SC-ADM-05` §7 (`L465`)      | §8.3 & §10   | `DEC-ADM-005`, `DEC-EVO-02.3`                         | `Superseded`                    |
| `SC-ADM-05` `BR-05`  | المسودة الواحدة (`ActionRequired`) عبر استدعاء `BuildingBlocks` بمعاملات محلية مستقلة            | `SC-ADM-05` §7 (`L466`)      | §8.2 & §8.3  | `DEC-ADM-005` `D-28`, `ADM-05-01`                     | `Modified by Approved Decision` |
| `SC-ADM-05` `BR-06`  | ثبات وحصانة اللقطة المرفوضة ومستنداتها                                                           | `SC-ADM-05` §7 (`L467`)      | §8.3         | `DEC-ADM-005` `D-28`                                  | `Fully Transferred`             |
| `SC-ADM-05` `BR-07`  | إعادة التقديم اللامحدود دون إغلاق تلقائي وتذكيرات `7d / 30d`                                     | `SC-ADM-05` §7 (`L468`)      | §8.2 & §8.3  | `DEC-ADM-005` `D-28`, `ADM-05-05`                     | `Modified by Approved Decision` |
| `SC-ADM-05` `BR-08`  | استبدال المستند بإنشاء سجل جديد ووسم القديم `Superseded`                                         | `SC-ADM-05` §7 (`L469`)      | §8.3         | `DEC-ADM-005` `D-28`                                  | `Fully Transferred`             |
| `SC-ADM-05` `BR-09`  | حظر الإشعار عند تعثر فتح المسودة وتعافي `DraftReopenRetryWorker`/`StartupReconciliationService`  | `SC-ADM-05` §7 (`L470`)      | §8.2 & §8.3  | `DEC-ADM-005` `D-29`, `ADM-05-01`                     | `Modified by Approved Decision` |
| `SC-ADM-05` `BR-10`  | التحقق من سريان القفل لحظة قرار الرفض (`409 CLAIM_EXPIRED_OR_INVALID`)                           | `SC-ADM-05` §7 (`L471`)      | §8.3         | `DEC-ADM-005` `D-29`, `ADM-02-06`                     | `Modified by Approved Decision` |
| `SC-ADM-05` `BR-11`  | تحويل القضية إلى `RejectedWaitingAction` وتحرير الحجز وحماية `Background Sweeper`                | `SC-ADM-05` §7 (`L472`)      | §8.3         | `DEC-ADM-005` `D-29`                                  | `Modified by Approved Decision` |
| `SC-ADM-05` `BR-12`  | استيعاب إعادة التقديم كـ `VerificationCycle` جديدة في نفس القضية                                 | `SC-ADM-05` §7 (`L473`)      | §8.3         | `DEC-ADM-001` البند 6, `DEC-EVO-02.4.B`               | `Modified by Approved Decision` |
| `SC-ADM-05` `BR-13`  | صون الخصوصية (`PII-Free`) وتسجيل الأحداث الأربعة بـ `ActorAdminId` دون نصوص حرة                  | `SC-ADM-05` §7 (`L474`)      | §8.3 & §3.1  | `DEC-ADM-005` `D-29`, `ADM-05-06`                     | `Modified by Approved Decision` |
| `AC-ADM05-01`        | اقتصار الرفض على الطلب دون حذف الحساب أو إيقافه                                                  | `SC-ADM-05` §14 (`L634`)     | §8.5         | `DEC-ADM-005` `D-26`                                  | `Fully Transferred`             |
| `AC-ADM05-02`        | رفض الرفض بمصفوفة أسباب فارغة (`400`)                                                            | `SC-ADM-05` §14 (`L635`)     | §8.5         | `DEC-ADM-005` `D-27`                                  | `Fully Transferred`             |
| `AC-ADM05-03`        | دعم تعدد الأسباب و`GeneralClarification` ونقل التوجيهات دون `ReviewerNotes`                      | `SC-ADM-05` §14 (`L636`)     | §8.5         | `DEC-ADM-005` `D-27`, `ADM-05-03`, `ADM-05-04`        | `Modified by Approved Decision` |
| `AC-ADM05-04`        | صون الهوية المعتمدة عند رفض التحديث (`AD-013`)                                                   | `SC-ADM-05` §14 (`L637`)     | §8.5 & §10   | `DEC-ADM-005`, `DEC-EVO-02.3`                         | `Superseded`                    |
| `AC-ADM05-05`        | فتح المسودة القائمة (`ActionRequired`) وقصر التعديل على العناصر المحددة                          | `SC-ADM-05` §14 (`L638`)     | §8.5         | `DEC-ADM-005` `D-28`, `ADM-05-01`, `ADM-05-03`        | `Modified by Approved Decision` |
| `AC-ADM05-06`        | ثبات `VerificationSnapshot` المرفوضة ومستنداتها                                                  | `SC-ADM-05` §14 (`L639`)     | §8.5         | `DEC-ADM-005` `D-28`                                  | `Fully Transferred`             |
| `AC-ADM05-07`        | إعادة التقديم اللامحدود دون إغلاق تلقائي وتذكيرات `7d / 30d`                                     | `SC-ADM-05` §14 (`L640`)     | §8.5         | `DEC-ADM-005` `D-28`, `ADM-05-05`                     | `Modified by Approved Decision` |
| `AC-ADM05-08`        | إنشاء `ProfileDocument` جديد عند الاستبدال وصون القديم                                           | `SC-ADM-05` §14 (`L641`)     | §8.5         | `DEC-ADM-005` `D-28`                                  | `Fully Transferred`             |
| `AC-ADM05-09`        | حظر الإشعار عند `DraftReopenFailed` وتعافي `DraftReopenRetryWorker`                              | `SC-ADM-05` §14 (`L642`)     | §8.5         | `DEC-ADM-005` `D-29`, `ADM-05-01`                     | `Modified by Approved Decision` |
| `AC-ADM05-10`        | اشتراط حجز سارٍ لاتخاذ قرار الرفض (`409 CLAIM_EXPIRED_OR_INVALID`)                               | `SC-ADM-05` §14 (`L643`)     | §8.5         | `DEC-ADM-005` `D-29`, `ADM-02-06`                     | `Modified by Approved Decision` |
| `AC-ADM05-11`        | تحويل القضية إلى `RejectedWaitingAction` وحماية `Background Sweeper`                             | `SC-ADM-05` §14 (`L644`)     | §8.5         | `DEC-ADM-005` `D-29`                                  | `Modified by Approved Decision` |
| `AC-ADM05-12`        | استيعاب إعادة التقديم كـ `VerificationCycle` جديدة في نفس القضية                                 | `SC-ADM-05` §14 (`L645`)     | §8.5         | `DEC-ADM-001` البند 6                                 | `Modified by Approved Decision` |
| `AC-ADM05-13`        | توثيق أحداث الرفض الأربعة في `admin_audit_logs` بـ `ActorAdminId` دون نصوص حرة                   | `SC-ADM-05` §14 (`L646`)     | §8.5         | `DEC-ADM-005` `D-29`, `ADM-05-06`                     | `Modified by Approved Decision` |
| `AC-ADM05-14`        | منع تكرار الرفض (`UNIQUE (CycleId, SnapshotId)` + `Idempotency-Key` في `VerificationDecision`) واسترجاع النتيجة دون `Idempotency Store`        | `SC-ADM-05` §14 (`L647`)     | §8.4, §8.5 & §3.2  | `DEC-ADM-005` `D-29`, `ADM-05-02`                     | `Modified by Approved Decision` |
| `AC-ADM05-15`        | دعم الرفض للفئات الخمس (`AD-027`)                                                                | `SC-ADM-05` §14 (`L648`)     | §8.5 & §10   | `DEC-ADM-001` `D-01`, `DEC-EVO-02.4.B`                | `Superseded`                    |
| `AC-ADM05-16`        | حظر غير المصرح لهم عن واجهة الرفض (`401`/`403`)                                                  | `SC-ADM-05` §14 (`L649`)     | §8.5         | `DEC-ADM-001` `D-07`                                  | `Fully Transferred`             |
| `AC-ADM05-17`        | تعافي `DraftReopenRetryWorker` و`StartupReconciliationService` وإرسال الإشعار                    | `SC-ADM-05` §14 (`L650`)     | §8.5         | `DEC-ADM-005` `D-29`, `ADM-05-01`                     | `Modified by Approved Decision` |
| `AC-ADM05-18`        | وضوح الإشعار وتوجيه المستخدم لشاشة مسودته دون كشف `ReviewerNotes`                                | `SC-ADM-05` §14 (`L651`)     | §8.5         | `DEC-ADM-005`, `ADM-05-04`                            | `Modified by Approved Decision` |
| `AC-ADM05-19`        | استقلالية جداول `user_management` عن الإدارة (`AD-014`)                                          | `SC-ADM-05` §14 (`L652`)     | §8.5         | `AD-014`                                              | `Fully Transferred`             |
| `AC-ADM05-20`        | حماية الحجز من `Stale ClaimId` في طلبات الرفض (`409 CLAIM_EXPIRED_OR_INVALID`)                   | `SC-ADM-05` §14 (`L653`)     | §8.5         | `DEC-ADM-002` `D-12`, `ADM-02-06`                     | `Modified by Approved Decision` |
| `SC-ADM-05` `§16 #2` | تذكيرات `ActionRequired` (`7d / 30d` دون إغلاق تلقائي)                                           | `SC-ADM-05` §16 (`L671–673`) | §8.2 & §8.5  | `DEC-ADM-005` `D-28`, `ADM-05-05`                     | `Modified by Approved Decision` |
| `SC-ADM-06` `BR-01`  | حصر التجاوز بالـ `SuperAdmin` (`403`)                                                            | `SC-ADM-06` §6 (`L226`)      | §9.4         | `DEC-ADM-006` `D-30`                                  | `Fully Transferred`             |
| `SC-ADM-06` `BR-02`  | إلزامية `OverrideReason` المبرر (`400`)                                                          | `SC-ADM-06` §6 (`L227`)      | §9.4         | `DEC-ADM-006` `D-30`                                  | `Fully Transferred`             |
| `SC-ADM-06` `BR-03`  | الفصل الصارم واستقلالية العمليات الثلاث                                                          | `SC-ADM-06` §6 (`L228`)      | §9.4         | `DEC-ADM-006` `D-31`                                  | `Fully Transferred`             |
| `SC-ADM-06` `BR-04`  | حظر اتخاذ قرارات الحكم المباشرة عبر التجاوز                                                      | `SC-ADM-06` §6 (`L229`)      | §9.4         | `DEC-ADM-006` `D-31`                                  | `Fully Transferred`             |
| `SC-ADM-06` `BR-05`  | عدم المساس باللقطات التاريخية `VerificationSnapshots`                                            | `SC-ADM-06` §6 (`L230`)      | §9.4         | `DEC-ADM-006` `D-32`                                  | `Fully Transferred`             |
| `SC-ADM-06` `BR-06`  | حظر التعديل المباشر على بيانات `UserManagement`                                                  | `SC-ADM-06` §6 (`L231`)      | §9.4         | `DEC-ADM-006` `D-35`                                  | `Fully Transferred`             |
| `SC-ADM-06` `BR-07`  | إبطال `ClaimId` (`409 CLAIM_EXPIRED_OR_INVALID`) + `SignalR` + `Submitted`                       | `SC-ADM-06` §6 (`L232`)      | §9.4         | `DEC-ADM-006` `D-33`, `ADM-06-03`, `ADM-06-04`        | `Modified by Approved Decision` |
| `SC-ADM-06` `BR-08`  | حفظ الدورات والقرارات والحجوزات، دورة جديدة على `SnapshotId` السابق، و`AdminOverrideOperation`   | `SC-ADM-06` §6 (`L233`)      | §9.4 & §9.5  | `DEC-ADM-006` `D-32`/`D-35`, `ADM-06-01`, `ADM-06-07` | `Modified by Approved Decision` |
| `SC-ADM-06` `BR-09`  | أهلية إعادة الفتح (`Closed` أو `RejectedWaitingAction` فقط) + تنبيه `ReopenCount > 2`            | `SC-ADM-06` §6 (`L234`)      | §9.4 & §9.2  | `DEC-ADM-006` `D-32`, `ADM-06-05`, `ADM-06-06`        | `Modified by Approved Decision` |
| `SC-ADM-06` `BR-10`  | `SELECT FOR UPDATE` في `Reopen`/`ForceRelease`/`Recovery` و`SKIP LOCKED` لـ `RetryWorker`        | `SC-ADM-06` §6 (`L235`)      | §9.4 & §9.3  | `DEC-ADM-006` `D-34`, `ADM-06-06`                     | `Modified by Approved Decision` |
| `SC-ADM-06` `BR-11`  | منع ازدواجية السجلات عند التعافي وإعادة `IsStuck = false`                                        | `SC-ADM-06` §6 (`L236`)      | §9.4 & §3.2  | `DEC-ADM-006` `D-34`, `ADM-04-05`                     | `Modified by Approved Decision` |
| `SC-ADM-06` `BR-12`  | عدم قابلية `AdminAuditLogs` للتعديل (`WORM`) والربط بـ `AdminOverrideOperation`                  | `SC-ADM-06` §6 (`L237`)      | §9.4 & §3.1  | `DEC-ADM-006` `D-35`, `ADM-06-07`                     | `Modified by Approved Decision` |
| `SC-ADM-06` `BR-13`  | صون المسودة الواحدة المستمرة (`AD-028`)                                                          | `SC-ADM-06` §6 (`L238`)      | §9.4         | `DEC-ADM-005` `D-28`                                  | `Fully Transferred`             |
| `SC-ADM-06` `BR-14`  | بقاء الاعتماد السابق سارياً وعودة الطلب إلى `Submitted` وإيقاف تذكيرات `ActionRequired`          | `SC-ADM-06` §6 (`L239`)      | §9.4         | `DEC-ADM-006` `D-32`, `ADM-06-02`                     | `Modified by Approved Decision` |
| `AC-ADM06-01`        | حصر التجاوزات الثلاث بدور `SuperAdmin` (`403`)                                                   | `SC-ADM-06` §11 (`L421`)     | §9.6         | `DEC-ADM-006` `D-30`                                  | `Fully Transferred`             |
| `AC-ADM06-02`        | إلزامية النص المبرر `OverrideReason` (`400`)                                                     | `SC-ADM-06` §11 (`L422`)     | §9.6         | `DEC-ADM-006` `D-30`                                  | `Fully Transferred`             |
| `AC-ADM06-03`        | الاستقلالية التامة للعمليات الثلاث                                                               | `SC-ADM-06` §11 (`L423`)     | §9.6         | `DEC-ADM-006` `D-31`                                  | `Fully Transferred`             |
| `AC-ADM06-04`        | حظر قرارات الحكم المباشرة عبر واجهات التجاوز (`400`)                                             | `SC-ADM-06` §11 (`L424`)     | §9.6         | `DEC-ADM-006` `D-31`                                  | `Fully Transferred`             |
| `AC-ADM06-05`        | حصانة `VerificationSnapshot` وإعادة استخدام `SnapshotId` السابق في الدورة الجديدة                | `SC-ADM-06` §11 (`L425`)     | §9.6         | `DEC-ADM-006` `D-32`, `ADM-06-01`                     | `Modified by Approved Decision` |
| `AC-ADM06-06`        | حظر التعديل المباشر على بيانات `UserManagement`                                                  | `SC-ADM-06` §11 (`L426`)     | §9.6         | `DEC-ADM-006` `D-35`                                  | `Fully Transferred`             |
| `AC-ADM06-07`        | إبطال `ClaimId` (`409 CLAIM_EXPIRED_OR_INVALID`) وإشعار `SignalR / WebSocket`                    | `SC-ADM-06` §11 (`L427`)     | §9.6         | `DEC-ADM-006` `D-33`, `ADM-02-06`, `ADM-06-04`        | `Modified by Approved Decision` |
| `AC-ADM06-08`        | حفظ `ForceReleased` وعودة الطلب إلى `Submitted` وتوثيق `AdminOverrideOperation`                  | `SC-ADM-06` §11 (`L428`)     | §9.6         | `DEC-ADM-006` `D-33`, `ADM-06-03`, `ADM-06-07`        | `Modified by Approved Decision` |
| `AC-ADM06-09`        | قصر إعادة الفتح على `Closed`/`RejectedWaitingAction` (`409`) وتنبيه `ReopenCount > 2`            | `SC-ADM-06` §11 (`L429`)     | §9.6         | `DEC-ADM-006` `D-32`, `ADM-06-05`, `ADM-06-06`        | `Modified by Approved Decision` |
| `AC-ADM06-10`        | `SELECT FOR UPDATE` في `Reopen`/`ForceRelease`/`Recovery` لمنع التداخل                           | `SC-ADM-06` §11 (`L430`)     | §9.6         | `DEC-ADM-006` `D-34`, `ADM-06-06`                     | `Modified by Approved Decision` |
| `AC-ADM06-11`        | عدم إنشاء سجلات مكررة عند التعافي وإعادة `IsStuck = false` عند النجاح                            | `SC-ADM-06` §11 (`L431`)     | §9.6         | `DEC-ADM-006` `D-34`, `ADM-04-05`                     | `Modified by Approved Decision` |
| `AC-ADM06-12`        | حماية `AdminAuditLogs` بنظام `WORM` وربطه بـ `AdminOverrideOperation`                            | `SC-ADM-06` §11 (`L432`)     | §9.6         | `DEC-ADM-006` `D-35`, `ADM-06-07`                     | `Modified by Approved Decision` |
| `AC-ADM06-13`        | صون المسودة الواحدة المستمرة (`AD-028`)                                                          | `SC-ADM-06` §11 (`L433`)     | §9.6         | `DEC-ADM-005` `D-28`                                  | `Fully Transferred`             |
| `AC-ADM06-14`        | بقاء الاعتماد السابق سارياً وعودة الطلب إلى `Submitted` وإيقاف التذكيرات                         | `SC-ADM-06` §11 (`L434`)     | §9.6         | `DEC-ADM-006` `D-32`, `ADM-06-02`                     | `Modified by Approved Decision` |
| `AC-ADM06-15`        | تسجيل التدخلات في `AdminOverrideOperation` و`admin_audit_logs` بـ `ActorAdminId`                 | `SC-ADM-06` §11 (`L435`)     | §9.6         | `DEC-ADM-006` `D-35`, `ADM-06-07`                     | `Modified by Approved Decision` |
| `AC-ADM06-16`        | إدراج القضية المعاد فتحها في الطابور العام (`Open`) مع دورة جديدة `InProgress`                   | `SC-ADM-06` §11 (`L436`)     | §9.6         | `DEC-ADM-006` `D-32`, `ADM-06-01`                     | `Modified by Approved Decision` |
| `AC-ADM06-17`        | إرجاع `502` وبقاء حالة الفشل عند استمرار التعثر                                                  | `SC-ADM-06` §11 (`L437`)     | §9.6         | `DEC-ADM-006` `D-34`                                  | `Fully Transferred`             |
| `AC-ADM06-18`        | حظر تدوين بيانات `PII` في سجلات التجاوز                                                          | `SC-ADM-06` §11 (`L438`)     | §9.6 & §3.1  | `DEC-ADM-006` `D-35`                                  | `Fully Transferred`             |
| `AC-ADM06-19`        | إتاحة القضية للحجز عبر `SC-ADM-02` وعودة الطلب إلى `Submitted` بعد كسر الحجز                     | `SC-ADM-06` §11 (`L439`)     | §9.6         | `DEC-ADM-006` `D-33`, `ADM-06-03`                     | `Modified by Approved Decision` |
| `AC-ADM06-20`        | دعم التدخلات للفئات الخمس (`AD-027`)                                                             | `SC-ADM-06` §11 (`L440`)     | §9.6 & §10   | `DEC-ADM-001` `D-01`, `AD-047`                        | `Superseded`                    |
| `SC-ADM-06` `§13 #1` | إشعار المراجع عبر `SignalR/WebSocket` عند `ForceRelease`                                         | `SC-ADM-06` §13 (`L461–463`) | §9.2 & §9.6  | `DEC-ADM-006` `D-33`, `ADM-06-04`                     | `Modified by Approved Decision` |
| `SC-ADM-06` `§13 #2` | تنبيه `SuperAdmin` عند `ReopenCount > 2` دون منع                                                 | `SC-ADM-06` §13 (`L464–466`) | §9.2 & §9.6  | `DEC-ADM-006` `D-32`, `ADM-06-05`                     | `Modified by Approved Decision` |
| `AC-POL-01`          | التمييز بين الأخطاء المؤقتة والدائمة (`POL-ADM-01` §2)                                           | `POL-ADM-01` §9 (`L182`)     | §9.6 & §9.3  | `POL-ADM-01`                                          | `Fully Transferred`             |
| `AC-POL-02`          | الالتزام بالحد الأقصى لخمس محاولات (`MaxRetries = 5`)                                            | `POL-ADM-01` §9 (`L183`)     | §9.6 & §9.3  | `POL-ADM-01`                                          | `Fully Transferred`             |
| `AC-POL-03`          | دقة فترات التراجع الأسي (`30s..1h` + `Jitter`)                                                   | `POL-ADM-01` §9 (`L184`)     | §9.6 & §9.3  | `POL-ADM-01`                                          | `Fully Transferred`             |
| `AC-POL-04`          | استخدام نفس المعرفات عند تدخل `SuperAdmin`                                                       | `POL-ADM-01` §9 (`L185`)     | §9.6 & §9.3  | `POL-ADM-01`                                          | `Fully Transferred`             |
| `AC-POL-05`          | حظر إشعار المستخدم قبل النجاح الفعلي 100%                                                        | `POL-ADM-01` §9 (`L186`)     | §9.6 & §1.3  | `POL-ADM-01`                                          | `Fully Transferred`             |
| `AC-POL-06`          | القفل الصفي ومنع التصادم مع العمال الخلفيين                                                      | `POL-ADM-01` §9 (`L187`)     | §9.6 & §9.3  | `POL-ADM-01`                                          | `Fully Transferred`             |
| `AC-POL-07`          | التعافي الذاتي عند إعادة تشغيل الخادم (`StartupReconciliation`)                                  | `POL-ADM-01` §9 (`L188`)     | §9.6 & §1.3  | `POL-ADM-01`                                          | `Fully Transferred`             |
| `AC-POL-08`          | التوثيق الرقابي التام لكافة المحاولات في `admin_audit_logs`                                      | `POL-ADM-01` §9 (`L189`)     | §9.6 & §9.5  | `POL-ADM-01`                                          | `Fully Transferred`             |
