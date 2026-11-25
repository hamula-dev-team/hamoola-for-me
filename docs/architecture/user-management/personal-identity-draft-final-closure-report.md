# تقرير الإغلاق النهائي لتصميم Backend لمسودة الهوية الشخصية (`Approach C`)

**تاريخ الإغلاق:** 2026-11-25  
**الحالة:** مكتمل وجاهز للمراجعة والاعتماد النهائي لبدء التنفيذ لاحقاً (تصميم وتوثيق فقط — بدون أي تعديل على الكود أو قاعدة البيانات أو الاختبارات)

---

## 1. القراران المعتمدان نهائياً وكيف انعكسا على التصميم
1. **فصل إصدارات الهوية والأهلية (القرار المعتمد #1):**
   - تم تثبيت `VerifiedVersion` لإصدار الاعتماد النهائي لأهلية المستخدم/السائق، و`OfficialIdentityVersion` لإصدار بيانات الهوية الشخصية الرسمية المهيكلة المعتمدة في الأقسام `A.2`, `B`, `C.1`, و`F.3` من [personal-identity-draft-backend-design.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-backend-design.md).
2. **حفظ الحالة السابقة للمستند عند الاستبدال (`ReplacedDocumentPreviousStatus`) (القرار المعتمد #2):**
   - تم اعتماد إضافة `ReplacedDocumentPreviousStatus` إلى `DocumentUploadOperation` (والجدول `document_upload_operations`) لحفظ الحالة الأصلية قبل `Superseded` ضمن معاملة `DatabaseCommitted`، واستعادتها بدقة عند `Compensated` دون الاعتماد على `RejectionReason` في القسم `D.2`.

---

## 2. تعريف `VerifiedVersion` و`OfficialIdentityVersion` وجدول حالات الزيادة
- **`VerifiedVersion` (موجود في الكود كإصدار اعتماد الملف؛ ومُعرّف هنا كإصدار الأهلية النهائية):** يبدأ من `0`، يصبح `1` عند أول اعتماد نهائي للسائق (بعد اكتمال الهوية والرخصة والمركبة) أو لغير السائقين، **ولا يزيد** عند تحديثات الهوية اللاحقة ولا عند إعادة المحاولة (`Retry`/`Restart`).
- **`OfficialIdentityVersion` (تصميم مقترح ومعتمد):** يبدأ من `0`، يصبح `1` عند أول اعتماد لهوية مهيكلة مكتملة، ويزيد `+1` عند كل تحديث لاحق معتمد للهوية الشخصية **فقط**، ولا يزيد عند اعتماد Snapshot قديمة غير مهيكلة ولا عند إعادة المحاولة (`Retry`/`Restart`).
- *(الجدول التفصيلي الكامل للحالات الست وآليات Idempotency موثق في القسم `F.3` من `personal-identity-draft-backend-design.md`).*

---

## 3. تصميم `ReplacedDocumentPreviousStatus` وآلية التعويض
- **الواقع الحالي في الكود:** `DocumentUploadOperation` (`DocumentUploadOperation.cs:24-25`) يملك `ReplacedDocumentId` و`ReplacedStoragePath` فقط، ويعيد `CompensateCommittedDatabaseAsync` (`DocumentUploadCoordinator.cs:636-644`) القديم إلى `"Uploaded"` دائماً.
- **التصميم المعتمد:**
  1. حفظ `op.ReplacedDocumentPreviousStatus = replacedDoc.DocumentStatus` داخل معاملة `DatabaseCommitted` قبل تحويله إلى `Superseded`.
  2. عند `Compensated` (بما في ذلك بعد `Restart`/`Retry`): التحقق أولاً من عدم وجود مستند أحدث نشط يمنع الاستعادة، وعدم حذف/تعديل أي وثيقة مرتبطة بـ `VerificationSnapshot`، ثم إعادة `oldDoc.DocumentStatus = op.ReplacedDocumentPreviousStatus!`.
  3. عدم إنقاص `EditVersion` عند التعويض، واستمرار عمل `Readiness` ومنع `Resubmission` بدقة إذا عادت الحالة `Rejected`.

---

## 4. الجدول الموحد لجميع مواضع `DraftSubjectType`
القيم المعتمدة: `PersonalIdentity`, `DriverLicense`, `VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer`.

| الموضع | المالك | مصدر القيمة | المستهلك |
|---|---|---|---|
| `VerificationSnapshot.DraftSubjectType` | `UserManagement` *(ومثيله للمركبات)* | `UserProfileDraftService` عند التقديم (`PersonalIdentity`) | المنسّق والتدقيق التاريخي |
| `VerificationRequest.DraftSubjectType` | `UserManagement` | منسوخ ذرياً من `VerificationSnapshot` | `IVerificationCaseIngestionService`, RetryWorker, Promotion/Reopen Coordinators |
| `VerificationCaseIngestionRequest.DraftSubjectType` | `BuildingBlocks` | منقول من `VerificationRequest` | `Administration.VerificationCaseIngestionService` |
| `VerificationCase.DraftSubjectType` | `Administration` | محفوظ من `VerificationCaseIngestionRequest` | `VerificationQueueService`, `VerificationDecisionService`, `VerificationRetryWorker` |

*(تم توحيد جميع الأقسام `A.1`, `A.5`, `B`, `F.2`، مع تأكيد عدم إضافته إلى `UserProfileDraft`, `ProfileDocument`, أو `DocumentUploadOperation`).*

---

## 5. سياسة المسودات القديمة `Submitted` (`FullName` فقط) و`Snapshots` التاريخية
- **استمرار المراجعة دون إلغاء أو تقسيم آلي:** تستمر الطلبات القديمة بحالة `Submitted` في دورة المراجعة على `VerificationSnapshot` التاريخية كما هي مع بقاء `SnapshotDataPayload` و`SnapshotSha256` دون تغيير.
- **في حال الرفض:** تعود `ActionRequired` ويُلزم المستخدم باستكمال الـ 12 حقلاً والصور الـ 4.
- **في حال الموافقة على Snapshot قديمة:**
  - **ممنوع التخمين:** لا يُنشأ `OfficialIdentityPayload` مهيكل ناقص ولا يُقسّم `FullName` آلياً.
  - **التمثيل التصميمي المقترح:** يُثبّت الاعتماد التاريخي بـ `UserProfile.FullName` من اللقطة + `IsIdentityApproved = true` + `ApprovedIdentitySnapshotId = legacySnapshot.Id` مع بقاء `OfficialIdentityPayload = null` و`OfficialIdentityVersion = 0`.
  - يميّز النظام بوضوح بين: (1) اعتماد Snapshot قديمة (`OfficialIdentityPayload == null`)، (2) هوية مهيكلة مكتملة (`OfficialIdentityPayload != null`, `OfficialIdentityVersion >= 1`)، و(3) الأهلية النهائية (`VerificationStatus == "Verified"`) التي لا تسقط بالانتقال التقني، مع إلزام المستخدم باستكمال الحقول الجديدة عند أي تعديل/تقديم لاحق.

---

## 6. قائمة التناقضات التي أُغلقت
1. توحيد مواضع `DraftSubjectType` عبر القسم `A` و`B` و`F.2` (إغلاق عدم التطابق السابق في `A.5`).
2. إزالة استخدام `WHERE verification_status != 'Verified'` في تحديثات الهوية اللاحقة، والفصل الصريح بين `VerifiedVersion` و`OfficialIdentityVersion`.
3. إزالة الاعتماد على `RejectionReason != null` في تعويض `DocumentUploadCoordinator` واستبداله بـ `ReplacedDocumentPreviousStatus`.
4. حسم تعامل المسودات القديمة `Submitted` دون اختراع `OfficialIdentityPayload` ناقص.

---

## 7. النقاط المتبقية التي تحتاج موافقتك (إن وُجدت)
- **نقطة واحدة للموافقة على التمثيل التصميمي (القسم 5):** هل تعتمد تمثيل اعتماد `Snapshot` قديمة في `UserProfile` عبر (`IsIdentityApproved = true`, `ApprovedIdentitySnapshotId != null`, `OfficialIdentityPayload == null`, `OfficialIdentityVersion == 0`) دون إضافة عمود إضافي، أم تفضل إضافة عمود تمييزي صريح (مثل `IdentitySchemaVersion`)؟

---

## 8. تقييم جاهزية التصميم للاعتماد النهائي
- **التقييم:** **التصميم مغلق، متسق بالكامل مع `Approach C` و`AD-013`–`AD-030`، وجاهز للاعتماد النهائي** للانتقال إلى خطة التنفيذ المرحلية فور موافقتك الصريحة على هذا التقرير.

---

## 9. مسارات الوثائق التي تم تحديثها وإنشاؤها + تأكيد الضوابط
- **محدّثة:**
  - [personal-identity-draft-backend-design.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-backend-design.md)
  - [personal-identity-draft-final-design-approval-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-final-design-approval-report.md)
- **مُنشأة:**
  - [personal-identity-draft-final-closure-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-final-closure-report.md)
- **تأكيد الضوابط:** لم يتم تعديل أي Source Code أو DTOs/APIs/Entities/Services/Repositories أو Migrations أو قاعدة بيانات `hamoola_dev` أو الاختبارات، ولم يُنفّذ أي Commit أو Push أو Merge، ولم تبدأ أي خطة تنفيذ برمجية.

