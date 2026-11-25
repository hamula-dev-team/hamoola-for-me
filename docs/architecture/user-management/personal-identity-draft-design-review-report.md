# تقرير مراجعة وتصحيح تصميم Backend لمسودة الهوية الشخصية

**تاريخ التقرير:** 2026-11-25  
**الوثائق المحدثة:**
- [personal-identity-draft-backend-design.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-backend-design.md)
- [personal-identity-draft-current-implementation-assessment.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-current-implementation-assessment.md)

---

## 1. الملاحظات التي تمت معالجتها وكيفية معالجتها

| # | الملاحظة | كيفية المعالجة في التصميم |
|---|---|---|
| **1** | **تنسيق اعتماد السائق النهائي (`IFinalDriverVerificationCoordinator`)** | تم تفصيل نقاط الاستدعاء (بعد اعتماد الهوية أو الرخصة في `UserManagement` أو المركبة في `TransportResources`)، والتحقق من الاعتمادات الثلاثة (محلياً + عبر `IDriverVehicleVerificationStatusReader`)، ومنع الترقية المسبقة (`PendingOtherDrafts`)، والترقية الذرية الشرطية لمنع التكرار (Idempotency)، وآلية الاستعادة بعد الفشل أو `Restart` عبر `VerificationRetryWorker` و`FinalVerificationSyncStatus = RetryPending` بدون Shared DB Transaction. |
| **2** | **استبدال المستندات والتعويض (`DocumentUploadCoordinator` وفق `AD-020`/`AD-029`)** | تم توضيح توقيت تحول القديم إلى `Superseded` (في `DatabaseCommitted` بسبب القيد الفريد الجزئي) وتفعيل الجديد (`Completed` -> `Uploaded`)، ومعالجة فشل الترقية بعد `DatabaseCommitted` (`DocumentUploadRecoveryWorker`)، وحماية الملفات المرتبطة بـ `VerificationSnapshot` (`DocumentReferenceGuard`)، وأثر ذلك على `EditVersion` و`Readiness` و`Resubmission`. **كما رُصد وصُحّح تصميمياً عيب موجود في `DocumentUploadCoordinator.cs:636-644`** حيث يعيد التعويض المستند القديم إلى `Uploaded` حتى لو كان `Rejected`؛ وتم اشتراط استعادته إلى `Rejected` إذا كان يحمل `RejectionReason != null`. |
| **3** | **تعديل الهوية بعد الاعتماد (`AD-013` + ملحق `AD-028`)** | تم توسيع القسم `C` لتوضيح بدء التعديل على نفس `UserProfileDraft` (دون إنشاء مسودة ثانية)، وثبات `OfficialIdentityPayload` وبقاء الحالة `Verified` أثناء التعديل والمراجعة والرفض، وإنشاء `VerificationSnapshot` جديدة دون المساس بالسابقة، والترقية الذرية عند الموافقة. |
| **4** | **تمييز نوع طلب المراجعة (`DraftSubjectType`)** | تم حصر إضافة `DraftSubjectType` في `VerificationSnapshot`, `VerificationRequest`, `VerificationCaseIngestionRequest`, و`VerificationCase` مع تبرير كل موضع ومنع إضافته لـ `UserProfileDraft` أو `ProfileDocument`. |
| **5** | **مسار `SpecializedPayload` للأنواع الأخرى** | تم توثيق الحفاظ الكامل على `SpecializedPayload` لحسابات `Commercial`, `TransportOffice`, `TransportCompany` دون حذفه أو الكتابة فوقه عند اعتماد الهوية المشتركة، مع توضيح عدم استخدام `Driver` له بعد تفعيل المسودات المستقلة. |
| **6** | **أنواع الملفات المقبولة في رفع الصور الأربع** | تم التمييز الصارم بين صور الهوية الأربع (صور فقط: `.jpg`, `.jpeg`, `.png`) والمستندات الأخرى التي قد تقبل `.pdf`، دون توسيع امتدادات الصور الأربع إلى PDF. |

---

## 2. التعارضات المعمارية المكتشفة
1. **تعويض استبدال مستند مرفوض في الكود الحالي (`DocumentUploadCoordinator.cs:636-644`):** إعادة المستند القديم إلى `"Uploaded"` بدلاً من حالته السابقة (`"Rejected"` إن كان لديه `RejectionReason`) عند تعويض استبدال فاشل؛ وقد تم توثيق ذلك في تقرير التقييم والتصميم للمعالجة عند التنفيذ.
2. **امتدادات المحرك العام في الكود الحالي (`PhysicalStorageOptions.cs:11`):** يقبل `.pdf` على مستوى عام دون قصر صور الهوية الأربع على الصور فقط.

---

## 3. النقاط التي تحتاج قراراً منك قبل التنفيذ
1. **تأكيد حظر `.pdf` على صور الهوية الأربع:** هل نؤكد قصر `PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie` على الصور فقط (`.jpg`, `.jpeg`, `.png`) دون `.pdf`؟
2. **ترحيل بيانات المسودات القديمة في `hamoola_dev`:** عند الانتقال لتنفيذ `PersonalIdentityPayload` (12 حقلاً + 4 صور)، كيف تُعامل المسودات القديمة في `hamoola_dev` التي تحوي `FullName` فقط (إعادة تعيين المسودات غير المعتمدة أم ترحيل توافقي)؟

---

## 4. تأكيدات الالتزام بالضوابط
- **تأكيد صريح:** لم يتم تعديل أي Source Code أو DTO أو API أو Entity أو Service أو Repository أو Migration أو قاعدة بيانات أو اختبارات.
- **تأكيد Git:** لم يتم تنفيذ أي `commit` أو `push` أو `merge`.

