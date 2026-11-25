# تقرير مراجعة خطة التنفيذ المرحلية لمسودة الهوية الشخصية

**تاريخ التقرير:** 2026-11-25  
**طبيعة المهمة:** تخطيط تنفيذي فقط (لم يتم تعديل أي كود أو قاعدة بيانات أو اختبارات أو Git)

---

## 1. الملفات التي تمت مراجعتها
- [personal-identity-draft-backend-design.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-backend-design.md)
- [personal-identity-draft-final-closure-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-final-closure-report.md)
- [personal-identity-draft-current-implementation-assessment.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-current-implementation-assessment.md)
- [personal-identity-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-requirements.md)
- [architecture-decision-records.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/architecture-decision-records.md)

---

## 2. مراحل التنفيذ المقترحة
تم تقسيم التنفيذ في [personal-identity-draft-implementation-plan.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-implementation-plan.md) إلى **6 مراحل متسلسلة** (مع تقسيم Phase 6 إلى `Phase 6-A` ثم `Gate 3` ثم `Phase 6-B`):
1. **Phase 1:** نموذج النطاق، عقود `BuildingBlocks` (بما فيها `VerificationCaseIngestionRequest`)، وتغييرات قاعدة البيانات/Migrations غير الإتلافية مع حماية البيانات التاريخية لـ `DraftSubjectType` (`Gate 1` للمراجعة).
2. **Phase 2:** تقييد صيغ صور الهوية الأربع (`.jpg`, `.jpeg`, `.png` فقط ومنع `.pdf`) + تنفيذ `ReplacedDocumentPreviousStatus` في `DocumentUploadCoordinator`.
3. **Phase 3:** تحديث DTOs وواجهات الهوية (`12` حقلاً بدون `Gender`/`Email`/`AdditionalFields`)، التحقق من الاكتمال، وحفظ `SpecializedPayload` للأنواع غير السائقين (تعتمد على Phase 2 وPhase 1).
4. **Phase 4:** فصل `VerifiedVersion` و`OfficialIdentityVersion`، معالجة اللقطات القديمة `Submitted` دون تخمين، ومنسّق السائق النهائي `IFinalDriverVerificationCoordinator` مع ربط `IDriverVehicleVerificationStatusReader` المؤقت (التمييز بين `IsAvailable = true, IsVehicleApproved = false` وحالة فشل القراءة `IsAvailable = false` مع إعادة المحاولة).
5. **Phase 5:** تكامل `Administration` وتخزين/توجيه `DraftSubjectType` (`Gate 2` للمراجعة).
6. **Phase 6:** تنقسم إلى `Phase 6-A` (الاختبارات الشاملة + اختبارات Migration للحالات الست على `hamoola_test` المعزولة) ← `Gate 3` (بوابة موافقة مستقلة + `pg_dump`) ← `Phase 6-B` (التحقق الحي على `hamoola_dev`).

---

## 3. التبعيات والمخاطر
- **التبعيات:** تدفق متسلسل بالكامل: `Phase 1 -> Gate 1 -> Phase 2 -> Phase 3 -> Phase 4 -> Phase 5 -> Gate 2 -> Phase 6-A -> Gate 3 -> Phase 6-B`.
- **تقرير المراجعة النهائي:** تم توثيق إغلاق جميع ملاحظات المراجعة في [personal-identity-draft-implementation-plan-final-review.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-implementation-plan-final-review.md).
- **أبرز المخاطر ومعالجتها:**
  - *كسر المسودات القديمة في `hamoola_dev`:* عولج بالاحتفاظ بـ `FullName` القديم وعدم حذفه أو تقسيمه، ومعالجة الحالات الست بدقة.
  - *ترقية السائق بالهوية وحدها:* عولج بمنسّق السائق النهائي وقارئ حالة المركبة من `TransportResources` (`IsVehicleApproved = false` حتى بناء مسودة المركبة).
  - *تعديل اختبارات الرفع القديمة:* أي اختبار قديم يرفع `.pdf` لـ `IdentityFront` سيحتاج تحديثاً ليتوافق مع القرار المعتمد.

---

## 4. القرارات المعتمدة نهائياً (لا توجد قرارات معلقة)
1. **سياسة `DraftSubjectType` للسجلات التاريخية والجديدة:** السجلات التاريخية التي لا يمكن تحديد نوعها بشكل موثوق تحتفظ بـ `NULL` مع منع أي Backfill تخميني وعدم اعتماد `LegacyCombinedProfile`؛ والطلبات الجديدة يجب أن تحمل إحدى القيم الخمس المعتمدة (`PersonalIdentity`, `DriverLicense`, `VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer`) مع تطابق القيمة بين `VerificationSnapshot` و`VerificationRequest` و`VerificationCaseIngestionRequest` و`VerificationCase`.
2. **تمثيل الهوية التاريخية في `UserProfile` (محسوم سابقاً):** تُعتمد الصيغة (`IsIdentityApproved = true`, `ApprovedIdentitySnapshotId != null`, `OfficialIdentityPayload = null`, `OfficialIdentityVersion = 0`) دون إضافة `IdentitySchemaVersion`.

---

## 5. تأكيدات الالتزام بالضوابط
- **تأكيد صريح:** لم يتم تعديل أي Source Code أو DTOs أو APIs أو Entities أو Services أو Migrations أو قاعدة بيانات أو اختبارات أو ملفات إعدادات.
- **تأكيد Git:** لم يتم تنفيذ أي `commit` أو `push` أو `merge`، ولم تبدأ Phase 1.

