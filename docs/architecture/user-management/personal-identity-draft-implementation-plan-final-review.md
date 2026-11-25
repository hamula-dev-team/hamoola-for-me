# تقرير المراجعة النهائية لخطة تنفيذ مسودة الهوية الشخصية

**تاريخ التقرير:** 2026-11-25  
**الوثائق المحدثة:**
- [personal-identity-draft-implementation-plan.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-implementation-plan.md)
- [personal-identity-draft-implementation-plan-review.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-implementation-plan-review.md)

---

## 1. الملاحظات التي تمت معالجتها وكيفية معالجتها

| # | الملاحظة | المعالجة المنفذة في الخطة |
|---|---|---|
| **1** | **تصحيح مخطط التبعيات** | تم تعديل مخطط Mermaid والنص ليصبح تسلسلياً دقيقاً: `P1 -> G1 -> P2 -> P3 -> P4 -> P5 -> G2 -> P6-A (hamoola_test) -> G3 (مراجعة + pg_dump) -> P6-B (hamoola_dev)`، مما يزيل التوازي غير الصحيح بين `Phase 2` و`Phase 3`. |
| **2** | **حماية البيانات التاريخية عند إضافة `DraftSubjectType`** | تمت إزالة `defaultValue: "PersonalIdentity"` للسجلات القديمة، واعتماد سياسة تمييز الجديد عن التاريخي بجعل `draft_subject_type` قابلة لـ `NULL` للسجلات التاريخية التي لا يمكن تحديد نوعها بشكل موثوق، ومنع أي Backfill تخميني وعدم اعتماد `LegacyCombinedProfile`، مع إلزام الطلبات الجديدة بإحدى القيم الخمس المعتمدة (`PersonalIdentity`, `DriverLicense`, `VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer`)، وعدم المساس بأي `VerificationSnapshot` أو `SnapshotSha256`، وضمان تطابق القيمة بين `Snapshot` و`Request` و`VerificationCase`. |
| **3** | **تحسين خطة `Rollback`** | تم تفصيل 5 حالات واضحة: التراجع قبل الاستخدام (`Down Migration` آمن)، منع `DROP COLUMN` بعد كتابة بيانات جديدة (`Application Rollback` أو `pg_dump`), الحفاظ على الهويات المهيكلة الجديدة، منع حذف أي `VerificationSnapshot` جديدة، والاستعادة الكاملة من `pg_dump` عند الضرورة. |
| **4** | **السلوك المؤقت لـ `IDriverVehicleVerificationStatusReader`** | تم توضيح أنه تنفيذ مؤقت فقط، والتفريق الصارم بين عدم وجود مركبة معتمدة (`IsAvailable: true, IsVehicleApproved: false`) وبين فشل القراءة/الاتصال (`IsAvailable: false` / إعادة المحاولة عبر `VerificationRetryWorker` دون اعتباره رفضاً للمركبة)، وتوثيق بقاء السائق `Unverified`، وطريقة الاستبدال الفعلي عند تنفيذ `TransportResources`، والاختبارات المطلوبة. |
| **5** | **الملاحظات الإضافية** | تأكيد إدراج `VerificationCaseIngestionRequest` في `Phase 1`؛ واشتراط اختبارات Migration على قاعدة `hamoola_test` مملوءة بالحالات التاريخية الست؛ وجعل الانتقال لـ `hamoola_dev` عبر `Gate 3` مستقلة بعد نجاح `hamoola_test` وأخذ `pg_dump`. |

---

## 2. القرارات المعتمدة نهائياً والجاهزية لبدء `Phase 1`
1. **سياسة `DraftSubjectType` للسجلات التاريخية والجديدة (معتمد):** السجلات التاريخية التي لا يمكن تحديد نوعها بشكل موثوق تحتفظ بـ `NULL` مع منع Backfill التخميني وعدم اعتماد `LegacyCombinedProfile`؛ والطلبات الجديدة تحمل إحدى القيم الخمس المعتمدة (`PersonalIdentity`, `DriverLicense`, `VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer`) مع تطابق القيمة بين `Snapshot` و`Request` و`VerificationCase`.
2. **تمثيل الهوية التاريخية في `UserProfile` (محسوم سابقاً):** تُعتمد الصيغة (`IsIdentityApproved = true`, `ApprovedIdentitySnapshotId != null`, `OfficialIdentityPayload = null`, `OfficialIdentityVersion = 0`) دون إضافة `IdentitySchemaVersion`.
3. **الجاهزية التنفيذية:** جميع وثائق الخطة متسقة ومعتمدة، وجاهزة لبدء `Phase 1` فور صدور أمر البدء الصريح (تفاصيل الاعتماد في [personal-identity-draft-implementation-plan-approval-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-implementation-plan-approval-report.md)).

---

## 3. تأكيدات الالتزام بالضوابط
- لم يتم تعديل أي Source Code أو DTOs أو APIs أو Entities أو Services أو Migrations أو قواعد بيانات أو اختبارات أو إعدادات.
- لم يُنفّذ أي `commit` أو `push` أو `merge`، ولم تبدأ `Phase 1`.

