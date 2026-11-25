# تقرير اعتماد خطة تنفيذ مسودة الهوية الشخصية (`Personal Identity Draft — Plan Approval Report`)

**تاريخ التقرير:** 2026-11-25  
**الحالة:** معتمد وجاهز لبدء `Phase 1` عند صدور أمر البدء الصريح

---

## 1. القرارات المعتمدة نهائياً

1. **سياسة `DraftSubjectType` للسجلات التاريخية والجديدة:**
   - السجلات التاريخية التي لا يمكن تحديد نوعها بشكل موثوق تحتفظ بقيمة `NULL`.
   - يُمنع أي Backfill تخميني، ولا تُعتمد `LegacyCombinedProfile` كقيمة سادسة.
   - الطلبات الجديدة يجب أن تحمل إحدى القيم الخمس المعتمدة فقط:
     `PersonalIdentity`, `DriverLicense`, `VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer`.
   - الحفاظ على تطابق القيمة بين `VerificationSnapshot` و`VerificationRequest` و`VerificationCaseIngestionRequest` و`VerificationCase` في الطلبات الجديدة.

2. **تمثيل الهوية التاريخية في `UserProfile` (محسوم سابقاً):**
   - `IsIdentityApproved = true`
   - `ApprovedIdentitySnapshotId != null`
   - `OfficialIdentityPayload = null`
   - `OfficialIdentityVersion = 0`
   
   - لا يُضاف عمود `IdentitySchemaVersion`.

---

## 2. الوثائق المحدّثة والتحقق من الاتساق

- [personal-identity-draft-implementation-plan.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-implementation-plan.md) — تثبيت القرارين المعتمدين وإزالة أي إشارة إلى `LegacyCombinedProfile` أو قرارات معلقة.
- [personal-identity-draft-implementation-plan-review.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-implementation-plan-review.md) — تحويل القسم 4 إلى قرارات معتمدة نهائياً وإزالة مقترح `IdentitySchemaVersion`.
- [personal-identity-draft-implementation-plan-final-review.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-implementation-plan-final-review.md) — تحديث الملاحظة (2) والقسم (2) لتثبيت الاعتمادات النهائية والجاهزية لـ `Phase 1`.
- **نتيجة فحص الاتساق:** جميع الوثائق متسقة في القيم الخمس لـ `DraftSubjectType`، وحماية السجلات التاريخية بـ `NULL`، وتمثيل الهوية التاريخية في `UserProfile`.

---

## 3. الجاهزية والضوابط

- **الجاهزية:** الخطة مكتملة ومعتمدة من حيث المراحل (`Phase 1` إلى `Phase 6-B`) وبوابات المراجعة (`Gate 1`, `Gate 2`, `Gate 3`) وخطة التراجع، وجاهزة لبدء `Phase 1` فور صدور موافقتك الصريحة على التنفيذ.
- **تأكيد الضوابط:** لم يتم تعديل أي Source Code أو Migrations أو SQL أو قاعدة بيانات أو اختبارات، ولم يُنفّذ أي `commit` أو `push` أو `merge`، ولم تبدأ `Phase 1`.

