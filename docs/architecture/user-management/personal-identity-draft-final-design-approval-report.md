# التقرير النهائي لإغلاق تصميم Backend لمسودة الهوية الشخصية (`Approach C`)

**تاريخ التقرير:** 2026-11-25  
**الحالة:** مكتمل وجاهز للمراجعة والاعتماد النهائي قبل بدء التنفيذ البرمجي (بدون أي تعديل على الكود أو قاعدة البيانات أو الاختبارات)

---

## 1. الوثائق والمسارات التي تم تحديثها أو إنشاؤها
1. **تحديث:** [personal-identity-draft-backend-design.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-backend-design.md)
2. **تحديث (مدعوم بفحص الكود الفعلي):** [personal-identity-draft-current-implementation-assessment.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-current-implementation-assessment.md)
3. **إنشاء:** [personal-identity-draft-final-design-approval-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-final-design-approval-report.md) (هذا التقرير)

---

## 2. القرارات الجديدة المعتمدة التي تم تضمينها
1. **صيغ صور الهوية الأربع (القسم `D.1`):**
   - قصر `PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie` حصراً على `.jpg`, `.jpeg`, `.png` ومنع `.pdf` لها عبر التحقق بحسب `DocumentType` (مع بقاء `.pdf` في `PhysicalStorageOptions.AllowedExtensions` للوثائق الأخرى التي تقبل PDF وفق متطلباتها).
2. **التعامل مع المسودات القديمة في `hamoola_dev` (القسم `C.2`):**
   - خطة انتقال شاملة للحالات الست (`Draft`, `Submitted`, `ActionRequired`, `Approved`, `Frozen`, و`Snapshots` التاريخية) دون حذف البيانات القديمة ودون تقسيم أو تخمين `FullName` آلياً، ودون المساس بالهوية الرسمية المعتمدة أو الـ Snapshots، ودون أي تنفيذ ترحيل حالياً.

---

## 3. معالجة الملاحظات التقنية الثلاث
1. **`VerifiedVersion` وعمليات الاعتماد المتكررة (القسم `F.3`):**
   - فحص الكود الحالي (`VerificationPromotionCoordinator.cs:60-99`): يزيد `VerifiedVersion` عند كل ترقية موافق عليها ويمنع التكرار عبر `RequestStatus != "Approved"`.
   - تم التفريق بدقة في التصميم بين:
     - **الحالة A (أول اعتماد نهائي للسائق):** `Unverified -> Verified`, `VerifiedVersion = 1`.
     - **الحالة B (اعتماد تحديث لاحق للهوية لسائق `Verified`):** بقاء `Verified` وتحديث `OfficialIdentityPayload` و`ApprovedIdentitySnapshotId`, مع اقتراح فصل `OfficialIdentityVersion` لإصدار الهوية الرسمية عن `VerifiedVersion` للأهلية النهائية.
     - **الحالة C (إعادة المحاولة Retry / Restart):** Idempotency كاملة عبر فحص `RequestStatus == "Approved"` و`ApprovedIdentitySnapshotId` دون أي زيادة مكررة.
2. **اتجاه الاعتماد بين الموديولات والعقود (القسم `F.1`):**
   - التحقق من `.csproj`: تشير `UserManagement`, `TransportResources`, و`Administration` إلى `Hamoola.BuildingBlocks.csproj` فقط، ويربطها `Hamoola.API.csproj` كـ Composition Root.
   - تعريف العقود (`IFinalDriverVerificationCoordinator`, `IDriverVehicleVerificationStatusReader`, إلخ) في `BuildingBlocks`؛ تنفيذ `IFinalDriverVerificationCoordinator` في `UserManagement`؛ تنفيذ `IDriverVehicleVerificationStatusReader` في `TransportResources`؛ والتنسيق `In-Process` عبر DI وفق `AD-030` بدون Circular References أو Shared DB Transaction أو Transactional Outbox.
3. **استعادة الحالة السابقة للمستند عند فشل الاستبدال (القسم `D.2`):**
   - التحقق من `DocumentUploadOperation.cs:24-25` و`DocumentUploadCoordinator.cs:636-644`: لا يوجد حالياً حقل لحفظ الحالة السابقة.
   - اقتراح إضافة `ReplacedDocumentPreviousStatus` على `DocumentUploadOperation` لحفظ الحالة الأصلية (`Uploaded` / `Rejected` إلخ) داخل نفس معاملة `DatabaseCommitted`، واستعادتها بدقة عند `Compensated` بعد التحقق من عدم وجود وثيقة أحدث، مع حماية اللقطات التاريخية وتوضيح الأثر على `EditVersion` و`Readiness`.

---

## 4. مراجعة الاتساق الشاملة
تم التحقق من اتساق التصميم الكامل مع: Approach C، عدم ترقية السائق بمسودة الهوية وحدها، عدم تأثر الأنواع الأربعة غير السائقين، الحفاظ التام على `SpecializedPayload` لـ `Commercial`/`TransportOffice`/`TransportCompany` وعدم استخدامه لـ `Driver`، حصانة الـ Snapshots والوثائق التاريخية، ملكية كل موديول، و`AD-030`.

---

## 5. النقاط التي تم إغلاقها واعتمادها لاحقاً (انظر تقرير الإغلاق النهائي)
- تم حسم النقاط أعلاه نهائياً في جولة الإغلاق الأخيرة (فصل `VerifiedVersion` و`OfficialIdentityVersion`، واعتماد `ReplacedDocumentPreviousStatus`، وتوحيد `DraftSubjectType`، وسياسة المسودات القديمة `Submitted`) — انظر المرجع الختامي: [personal-identity-draft-final-closure-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-final-closure-report.md).

## 6. تقييم الجاهزية وتأكيد الضوابط
- **تقييم الجاهزية:** **التصميم مغلق ومكتمل وجاهز للاعتماد النهائي** في [personal-identity-draft-final-closure-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-final-closure-report.md).
- **تأكيد الضوابط:** لم يتم تعديل أي Source Code أو DTO أو API أو Entity أو Service أو Repository أو Migration أو قاعدة بيانات أو اختبارات، ولم يُنفّذ أي Commit أو Push أو Merge.

