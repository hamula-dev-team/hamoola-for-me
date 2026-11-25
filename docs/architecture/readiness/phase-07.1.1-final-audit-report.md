# تقرير التدقيق والتحقق النهائي المستقل — Phase 7.1.1
**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**المهمة:** Phase 7.1.1 — Final Audit and Verification Before Phase 8 (تدقيق فقط دون أي تعديل كود أو بيانات)  
**تاريخ التدقيق:** 25 نوفمبر 2026  
**المستهدف البيئي:** PostgreSQL التطويري `hamoola_dev` (`hamoola-dev-pg`, Port `5434`) + `C:\Users\shiha\Desktop\HamoolaStorage\identity-documents`  
**الحكم النهائي:** **Blocked (محظور الانتقال المباشر إلى Phase 8 حالياً — يوصى بالموافقة على Phase 7.2 لمعالجة الثغرات المثبتة أدناه)**

---

## ملخص تنفيذي للتدقيق
تم تنفيذ تدقيق مستقل وقرائي بالكامل (`Read-Only Audit`) للتحقق من مخرجات Phase 7.1 على مستوى الترحيلات (`Migrations`)، بيانات `hamoola_dev` الفعلية، التخزين الفيزيائي، وسيناريوهات الانهيار واستعادة العمليات (`AD-020` و`AD-030`).

على الرغم من اجتياز الاختبارات الآلية **344/344** وعدم وجود تكرار في قضايا الإدارة أو وثائق المسودات النشطة أو خسارة لأي ملف دائم داخل `HamoolaStorage`، كشف التدقيق المستقل **ثلاث ملاحظات جوهرية** تمنع اعتماد الإغلاق الفوري قبل معالجتها بقرار واضح:
1. **عدم إثبات تطابق 31 طلباً وُسِمَت بـ `Delivered` عند الترحيل:** الترحيل `20261125002714_AddDurableUploadAndCaseIngestionLifecycle` حدّث **كافة** الصفوف السابقة (`457` صفاً) دفعةً واحدة إلى `'Delivered'` دون التحقق العكسي من وجود `VerificationCase` مقابل؛ وثبت وجود **`31` صفاً مصنفاً `'Delivered'` بلا `VerificationCase` مقابل في `administration.verification_cases`** (تعود لاختبارات وحدة `'Test User'`، بينما الـ `426` الأخرى تطابق قضايا حقيقية لكن ببقاء `ingestion_case_id IS NULL`).
2. **ثغرات تغطية Crash Recovery لـ `AD-020`:** عدم وجود اختبارات استعادة فعلية عبر `DocumentUploadRecoveryWorker` للانقطاع عند **`Initiated`** (قبل Staging) وعند **`FilesStaged`** (قبل DB Commit عبر `LeaseExpiresAtUtc`) وعند تعليق `DatabaseCommitted` بعد نقل ملف `File.Move` على القرص فعلياً، إضافةً إلى عدم تنفيذ **إيقاف عملية نظام تشغيل حقيقية (`OS Process Kill`)** (كل اختبارات `Restart` هي `PostgreSqlHamoolaWebApplicationFactory` `Host 1 -> Host 2`).
3. **تلوث التدقيق في `hamoola_dev` ببيانات اختبارات وحدة ومجلدات مؤقتة:** وجود صف `Failed` واحد + `31` صف `'Test User'` دون هوية + `311` مسار snapshot و`500` مسار وثيقة في `hamoola_dev` تشير إلى مجلدات عزل اختبارية مؤقتة حُذفت بعد انتهاء الاختبارات.

---

## 1. تدقيق ترحيل 457 `VerificationRequest`

### الآلية الفعلية في الترحيل المراجَع
في [`20261125002714_AddDurableUploadAndCaseIngestionLifecycle.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Migrations/20261125002714_AddDurableUploadAndCaseIngestionLifecycle.cs#L188-L194)، لم يقم الترحيل بالربط أو التحقق من جدول `administration.verification_cases`، بل نفّذ تحديثاً شاملاً على سكيما `user_management`:
```sql
UPDATE user_management.verification_requests
SET ingestion_status = 'Delivered'
WHERE ingestion_status = 'NotAttempted';
```

### الأدلة والاستعلامات المباشرة على `hamoola_dev`
**الاستعلام 1 (فحص المطابقة الكمية والمرجعية الشاملة):**
```sql
SELECT
  COUNT(*) AS total_vreq,
  COUNT(*) FILTER (WHERE r.ingestion_status = 'Delivered') AS status_delivered,
  COUNT(*) FILTER (WHERE r.ingestion_status = 'Failed') AS status_failed,
  COUNT(*) FILTER (WHERE r.ingestion_status NOT IN ('Delivered', 'Failed')) AS status_other,
  COUNT(*) FILTER (WHERE c.id IS NOT NULL) AS has_matching_admin_case,
  COUNT(*) FILTER (WHERE r.ingestion_status = 'Delivered' AND c.id IS NULL) AS delivered_without_admin_case,
  COUNT(*) FILTER (WHERE r.ingestion_case_id IS NOT NULL) AS has_ingestion_case_id_col,
  COUNT(*) FILTER (WHERE r.ingestion_case_id IS NOT NULL AND r.ingestion_case_id <> c.id) AS ingestion_case_id_mismatch
FROM user_management.verification_requests r
LEFT JOIN administration.verification_cases c ON c.verification_request_id = r.id;
```
**النتيجة الفعلية:**
| المؤشر | القيمة |
|---|---|
| إجمالي `verification_requests` الحالي (`540 = 457 قديم + 83 جديد`) | `540` |
| مصنف `Delivered` | `539` |
| مصنف `Failed` | `1` |
| حالات أخرى (`NotAttempted` / `InProgress` / `RetryPending`) | `0` |
| طلبات لها `VerificationCase` فعلي مقابل في `administration` | **`508`** (`426` قديمة + `82` بعد الترحيل) |
| **طلبات مصنفة `Delivered` دون وجود `VerificationCase` مقابل** | **`31`** |
| طلبات تحمل `ingestion_case_id` مملوءاً | **`82`** (ما بعد الترحيل فقط؛ الـ `426` القديمة قيمتها `NULL`) |
| حالات عدم تطابق `ingestion_case_id <> c.id` | **`0`** |

**الاستعلام 2 (تفكيك الصفوف غير المقابلة بقضايا في الإدارة):**
```sql
SELECT
  r.ingestion_status,
  r.request_status,
  p.full_name,
  EXISTS (SELECT 1 FROM identity."AspNetUsers" u WHERE u."Id" = p.user_id) AS has_identity_user,
  EXISTS (SELECT 1 FROM user_management.registration_processes rp WHERE rp.identity_user_id = p.user_id) AS has_registration_process,
  MIN(r.created_at_utc) AS first_created_utc,
  MAX(r.created_at_utc) AS last_created_utc,
  COUNT(*) AS row_count
FROM user_management.verification_requests r
JOIN user_management.user_profiles p ON p.id = r.user_profile_id
LEFT JOIN administration.verification_cases c ON c.verification_request_id = r.id
WHERE c.id IS NULL
GROUP BY r.ingestion_status, r.request_status, p.full_name, has_identity_user, has_registration_process;
```
**النتيجة:**
- **`31` صفاً `Delivered` بلا Case:** كلها تعود لـ `full_name = 'Test User'`، `request_status = 'Submitted'`، `has_identity_user = false`، `has_registration_process = false`، أنشئت قبل الترحيل (`<= 2026-11-24 23:54:15+00`) عبر اختبارات الوحدة المعزولة دون `IVerificationCaseIngestionService`.
- **توزع الـ `508` طلبات المتطابقة مع `administration.verification_cases`:**
  - ما قبل الترحيل (`has_ing_case_id = false`): **`426`** صفاً (`257 Submitted` + `118 Approved` + `51 Rejected`) كلها تملك قضية مطابقة فعلياً في `administration.verification_cases` وبلا أي تكرار (`duplicate_cases_per_vreq = 0`).
  - ما بعد الترحيل (`has_ing_case_id = true`): **`82`** صفاً (`62 Submitted` + `15 Approved` + `5 Rejected`) وكلها مطابقة بنسبة 100% (`ingestion_case_id = c.id`).

**خلاصة البند 1 (افتراض غير مثبت موثَّق):**
- وسم الـ `457` صفاً بـ `'Delivered'` في Migration اعتمد افتراضاً عاماً داخل `user_management` ولم يثبت وصول `31` صفاً منها للإدارة (لأنها أصلاً صفوف وحدة اختبارية لم تمر عبر `Administration`)، كما ترك `ingestion_case_id` فارغاً (`NULL`) للـ `426` صفاً الحقيقية السابقة. لم تُعدَّل أي بيانات تلقائياً.

---

## 2. تدقيق Crash Recovery لـ `AD-020`

مراجعة تفصيلية لآلية التنفيذ في [`DocumentUploadCoordinator.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Storage/DocumentUploadCoordinator.cs) و[`DocumentUploadRecoveryWorker.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/DocumentUploadRecoveryWorker.cs) مقابل الاختبارات الفعلية في [`Phase71CriticalRecoveryGapsTests.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase7/Phase71CriticalRecoveryGapsTests.cs) و[`Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Phase7/Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs):

| نقطة الانهيار المطلوب تدقيقها | الحالة في الكود والاختبارات | يحاكي Exception فقط؟ | إيقاف وإعادة تشغيل فعلية؟ | استعادة من PostgreSQL؟ | ملف يتيم أو Document مكرر؟ | الحكم الدقيق |
|---|---|---|---|---|---|---|
| **1. بعد `Initiated` وقبل Staging (`FilesStaged`)** | الكود (`RecoverSingleOperationAsync` L382) يعالج `Initiated` بتحويله إلى `Compensated` بعد انتهاء Lease. **لكن لا يوجد أي اختبار** يترك صفاً في `Initiated` ويستعيده عبر Worker! (`TrackA_02` يرمي فشل validation داخل `SaveTempFileAsync` ويعالجه فورياً أثناء الطلب). | `TrackA_02` يحقن مدخلات خاطئة تسبب رفضاً فورياً | **لا** | **غير مختبر** بعد `Initiated` | `TrackA_02` لم يترك يتيماً (`0` دائمة) | **فجوة تغطية اختبارية** |
| **2. بعد `FilesStaged` وقبل `DatabaseCommitted`** | الكود (L383) ينفذ `CompensateAbandonedStagingAsync` لحذف `.tmp` والتعويض. الاختبار `TrackA_03` يحقن فقط تعارض `DbUpdateConcurrencyException` أثناء `SaveChanges` في نفس الطلب، **ولا يوجد اختبار** يحاكي انهيار السيرفر مع صف عالق في `FilesStaged` وانتهاء الـ Lease واستعادته عبر Worker! | نعم (`DbUpdateConcurrencyException` متزامن فقط) | **لا** (لم يُختبر ترك `FilesStaged` لـ `Host 2`) | **غير مختبر** عبر Recovery Worker | لا في `TrackA_03` (حُذف `.tmp` فوراً) | **فجوة تغطية اختبارية** |
| **3. بعد `DatabaseCommitted` وقبل `Promote`** | مغطى بـ `TrackA_04` (حقن `IOException` في Promote ثم Worker)، `TrackA_06` (فقدان `.tmp` بعد الالتزام -> استعادة الوثيقة السابقة وحماية Snapshot)، و`TrackA_07` (`Host 1` تترك `DatabaseCommitted` بـ `Lease` منتهٍ + `Host 2` تلتقطه)، و`StorageFault_PromoteTempThrows...`. | `TrackA_04` يحقن `IOException`؛ `TrackA_06` يحذف `.tmp`؛ `TrackA_07` يزرع `Lease` منتهياً في DB | **لا لقتل OS Process**؛ **`Host 1 -> Host 2` TestServer/Factory Rebuild فقط** (`TrackA_07`) | **نعم** (قُرئ السجل من `document_upload_operations` في PostgreSQL) | **لا** (`0` يتيم، `0` مكرر؛ في `TrackA_06` أُزيل `PendingPromotion` واستُعيدت الأصلية) | **مغطى بمحدودية Host Rebuild** |
| **4. أثناء `Promote`** | حقن فشل `PromoteTempFileToPathAsync` مختبر (`TrackA_04`, `TrackA_07`). **ثغرة محددة:** حالة نجاح `File.Move` فيزيائياً على القرص وانقطاع التنفيذ **قبل** كتابة `FilesPromoted` في DB (`DatabaseCommitted` في DB مع وجود الملف النهائي) مدعومة بالكود (L425 `permAlreadyExists`) **لكنها غير مختبرة بأي اختبار فعلي**. | حقن `IOException` قبل Move فقط | **لا** | كودياً نعم؛ **اختبارياً غير متحقق** لـ "بعد Move وقبل DB `FilesPromoted`" | غير متحقق اختبارياً لحالة الانقطاع في المنتصف | **جزئي / ينقصه اختبار منتصف Promote** |
| **5. بعد `Promote` (`FilesPromoted`) وقبل `Completed`** | مغطى باختبار `TrackA_05`: نُقل الملف فعلياً في `Host 1` ووُضع الصف بحالة `FilesPromoted` و`Lease` منتهٍ، ثم أقلعت `Host 2` (`WebApplicationFactory` جديدة) وتحققت من `SHA-256` وأتمّت `Completed` و`"Uploaded"`. *(ملاحظة: حالة فشل `SHA-256` (`CHECKSUM_MISMATCH`) أو خطأ I/O في `FilesPromoted` غير مختبرة)*. | لا يحاكي Exception؛ يحاكي حالة DB بعد النقل مع انتهاء Lease | **إعادة بناء Host (`Host 1 -> Host 2` Factory)** وليس OS Process Kill | **نعم** | **لا** (`0` يتيم، `0` مكرر) | **مغطى (ما عدا مسار `CHECKSUM_MISMATCH`)** |
| **6. أثناء `Recovery Worker` نفسه** | `TrackA_07` يختبر تسابق Worker-ين بالتوازي (`SimulatePromoteDelayMs = 200`, فائز واحد `PromoteCalls == 1`) والتقاط Lease منتهٍ لـ `crashed-worker-host1`. **لكن لا يوجد اختبار** يحقن استثناءً أو إلغاءً *داخل* دورة `DocumentUploadRecoveryWorker` أثناء الاستعادة ولا اختبار يثبت استنفاد 5 محاولات `DocumentUploadCoordinator` حتى `IsExhausted = true` -> `Failed`. | تسابق + تأخير + Lease منتهٍ؛ بلا fault injection أثناء جولة Worker حتى الاستنفاد | **لا** (لم يُقتل Worker بمنتصف عملية حية) | **نعم** في تسابق `TrackA_07` | **لا** | **جزئي** |
| **7. بعد Restart مع وجود عمليات غير مكتملة** | `TrackA_05` (`FilesPromoted`) و`TrackA_07` (`DatabaseCommitted`) تثبتان الاستعادة التلقائية عبر PostgreSQL عند إقلاع مثيل `Host 2` جديد. **محدد:** كل اختبارات `Restart` هي تدمير وإعادة بناء `PostgreSqlHamoolaWebApplicationFactory` داخل عملية xUnit وليست `Process.Kill()` لعملية `Hamoola.API.exe` منفصلة، ولم تُختبر عمليات غير مكتملة من نوع `Initiated` أو `FilesStaged` عند الـ Restart. | محاكاة بـ Factory Rebuild + حقن انتهاء Lease | **`Host Factory Rebuild` فقط — ليس `OS Process Kill`** | **نعم** للـ `DatabaseCommitted` و`FilesPromoted` فقط | **لا** | **جزئي** |

---

## 3. تدقيق السجل `Failed` الوحيد في `hamoola_dev`

**الاستعلام المستخدم:**
```sql
SELECT
  r.id AS request_id, r.user_profile_id, r.snapshot_id, r.request_status,
  r.ingestion_status, r.ingestion_attempt_count, r.last_ingestion_error,
  r.created_at_utc, p.user_id, p.full_name, p.account_type,
  EXISTS (SELECT 1 FROM identity."AspNetUsers" u WHERE u."Id" = p.user_id) AS has_identity_user,
  EXISTS (SELECT 1 FROM user_management.registration_processes rp WHERE rp.identity_user_id = p.user_id) AS has_reg_process,
  (SELECT COUNT(*) FROM administration.verification_cases c WHERE c.verification_request_id = r.id) AS admin_cases_count
FROM user_management.verification_requests r
JOIN user_management.user_profiles p ON p.id = r.user_profile_id
WHERE r.ingestion_status = 'Failed';
```

**الأدلة المؤكدة:**
- **معرف الطلب:** `8f9a2ada-fe3d-4b33-aa1b-ecfbbcffc6be` | **الملف:** `25a2e4c4-ec80-4735-ba2b-af3f98cfcab3` | **Snapshot:** `a1404450-e229-45e7-bd29-48f44af1b92d`
- **البيانات:** `full_name = 'Test User'`, `account_type = 'Individual'`, `user_id = '8f5bbf27-d5e9-47a9-9229-d93838f8aa56'`, `created_at_utc = 2026-11-25 00:42:17.172678+00`.
- **مصدر الإنشاء المثبت:** أنشأه اختبار الوحدة [`CaseIngestionFault_DuringSubmit_PreservesSnapshotWithoutDoubleIngestionSideEffects`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Phase7/Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs#L509-L548) الذي يستخدم `TestDbContextHelper.CreateDbContext()` المرتبط مباشرة بقاعدة `hamoola_dev` (`Test User`)؛ وقد ترك الاختبار الصف في حالة `RetryPending (Attempt = 1)` أثناء تشغيل `Hamoola.UserManagement.Tests`. وبعدها بدقيقة أثناء تشغيل `Hamoola.Api.IntegrationTests`، شغّل اختبار `TrackB_02_ExhaustsBackoffRetries` (`AlwaysFail = true` + تقديم الساعة `+56` دقيقة) العامل `VerificationCaseIngestionRetryWorker` على نفس قاعدة `hamoola_dev`، فالتقط الصف وحاول 5 مرات برسالة `"Simulated transient CaseIngestion channel failure under AD-030."` حتى وصل عند المحاولة `6` إلى `Failed`.
- **الارتباط بمستخدم/تسجيل حقيقي:** `has_identity_user = false`, `has_reg_process = false`, `admin_cases_count = 0` — **سجل اختبار وحدة معزول 100%** لا يتبع أي مستخدم أو تسجيل حقيقي.
- **الأثر على Workers:** لا يؤثر على دورة `VerificationCaseIngestionRetryWorker` لأن استعلام العامل في [`VerificationCaseIngestionRetryWorker.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/VerificationCaseIngestionRetryWorker.cs#L68-L73) يختار فقط `RetryPending` / `NotAttempted` / `InProgress` ويستثني `Failed`.
- **الملاحظة التدقيقية:** لم يُحذف ولم تُعدَّل حالته التزاماً بالتعليمات؛ غير أن أصل الحادثة يثبت **وجود تداخل بيئي** بين اختبارات الوحدة المعزولة التي تكتب مباشرة في `hamoola_dev` واختبارات التكامل التي تشغّل Workers ضد القاعدة نفسها.

---

## 4. مراجعة نتائج البيانات وسلامة التخزين الفيزيائي في `hamoola_dev`

### أ) سلامة العمليات والحالات والتكرار في PostgreSQL
| الفحص | النتيجة الفعلية | المصدر / الاستعلام |
|---|---|---|
| `document_upload_operations` (`Completed`) | `211` (`lease = false`, `exhausted = false`) | `GROUP BY status` |
| `document_upload_operations` (`Compensated`) | `24` (`is_permanent_failure = true`, `lease = false`) | `GROUP BY status` |
| أي عمليات رفع غير منتهية / عالقة / `Failed` | **`0`** | `status NOT IN ('Completed','Compensated')` |
| وثائق بحالة `"PendingPromotion"` | **`0`** (`Uploaded = 1,199`, `Superseded = 44`) | `user_management.profile_documents` |
| وثائق نشطة مكررة لنفس `(user_profile_id, document_type)` | **`0`** | `HAVING COUNT(*) > 1` |
| حالات مكررة لكل `verification_request_id` أو `snapshot_id` | **`0`** / **`0`** | `administration.verification_cases` |
| طلبات تحقق مكررة لنفس `snapshot_id` أو بلا Snapshot | **`0`** / **`0`** | `user_management.verification_requests` |
| روابط وثائق Snapshot مكسورة (`document_id IS NULL` أو بلا `Snapshot`) | **`0`** | `user_management.verification_snapshot_documents` |
| قضايا `administration` بلا `verification_request` أو `snapshot` | **`3`** (`Idempotent Ingest User` من `CaseIngestionService_ParallelDuplicateCalls` الذي يحقن GUIDs عشوائية في `AdministrationDbContext` مباشرة) | `NOT EXISTS (SELECT 1 FROM user_management...)` |

### ب) مراجعة الملفات المؤقتة والدائمة وحماية الوثائق التاريخية
- **المجال الفعلي على القرص (`C:\Users\shiha\Desktop\HamoolaStorage\identity-documents`):**
  - الملفات الدائمة: **`711`** ملفاً.
  - الملفات المؤقتة في `temp/`: **`0`** ملفات عالقة.
- **مطابقة مسارات DB مع `HamoolaStorage`:**
  - `VerificationSnapshotDocuments` (`1,009` مساراً مميزاً): **`698`** مساراً موجوداً وسليماً داخل `HamoolaStorage` (100% من كل ملفات اختبارات الـ API الحية والمراجع التاريخية على `HamoolaStorage`)، و**`311`** مساراً تغيب لأنها صُممت للكتابة داخل مجلدات عزل مؤقتة (`Path.GetTempPath()/HamoolaDraftStorageTest_*` و`HamoolaPhase71Storage_*`) وحُذفت تلقائياً في `Dispose()` (`Submit EndToEnd User: 57`, `Snapshot Stream User: 57`, `Test User: 116`, `Recovery: 39`, `TrackB: 30`, `TrackA: 12` = `311` بالتمام).
  - `ProfileDocuments` النشطة (`1,199` مساراً مميزاً): **`699`** مساراً موجوداً وسليماً داخل `HamoolaStorage`، و**`500`** مساراً تغيب لنفس السبب الموثق بالعدد الدقيق (`Commercial PDF Submitter: 76`, `Lifecycle Submitter: 76`, `Snapshot Stream User: 57`, `Submit EndToEnd User: 57`, `Doc User: 38`, `Test User: 102`, `Recovery: 39`, `TrackB: 30`, `TrackA: 25` = `500` بالتمام).
  - **النتيجة:** **صفر (0)** ملفات دائمة مفقودة من `HamoolaStorage` الحقيقي؛ جميع الوثائق التاريخية الحقيقية وملفاتها محفوظة بنسبة 100%.

---

## 5. القيود والسيناريوهات غير المختبرة وحكم الجاهزية النهائي

### قائمة القيود والسيناريوهات غير المغطاة
1. **بيانات الترحيل:** وجود `31` صفاً في `verification_requests` وُسمت `'Delivered'` رغم غياب `VerificationCase` مقابل لها في `Administration`، و`426` صفاً حقيقية `Delivered` دون تعبئة `ingestion_case_id`، و`1` صف `'Test User'` `Failed`، و`3` حالات `Idempotent Ingest User` في `Administration` دون مرجع في `UserManagement`.
2. **سيناريوهات انهيار `AD-020` غير المختبرة فعلياً:**
   - انقطاع مع بقاء العملية `Initiated` واستعادة Worker عند انتهاء Lease (`Compensated`).
   - انقطاع مع بقاء العملية `FilesStaged` واستعادة Worker عند انتهاء Lease (`Compensated` + حذف `.tmp`).
   - انقطاع وسط `Promote` بعد نقل الملف الفيزيائي وقبل حفظ `FilesPromoted` في PostgreSQL.
   - فشل `SHA-256` بعد `FilesPromoted` (`CHECKSUM_MISMATCH`) ومسار استنفاد 5 محاولات رفع حتى `IsExhausted = true` -> `Failed`.
   - حقن فشل/انقطاع أثناء دورة `DocumentUploadRecoveryWorker` نفسها، واختبار **إيقاف عملية نظام تشغيل حقيقية (`OS Process Kill`)** لـ `Hamoola.API` (إن تطلب معيار القبول ذلك).
3. **تلوث قاعدة البيانات من اختبارات الوحدة:** استمرار كتابة اختبارات الوحدة (`TestDbContextHelper`) والاختبارات ذات مجلدات التخزين المؤقتة في `hamoola_dev` نفسها.

### الحكم النهائي الصريح
> **الحكم: `Blocked` (محظور الانتقال المباشر إلى Phase 8 حالياً)**  
> **ومسار التوصية: `Ready for Phase 7.2` فور موافقة المالك على نطاق التصحيح المستهدف التالي قبل بدء Phase 8:**
> 1. **معالجة الـ 457 صفاً بموافقة صريحة من المالك:** توثيق وتصحيح حالة الـ `31` صفاً الوهمية (`Test User`) غير المقابلة بقضايا في الإدارة (وعزل أو تنظيف بيانات اختبارات الوحدة `'Test User'` / السجل `Failed` والـ 3 حالات اليتيمة بموافقتك فقط)، وتعبئة `ingestion_case_id` للـ `426` صفاً المقابلة إن تقرر الاحتفاظ بها وتأكيدها عبر مرجعها الفعلي.
> 2. **استكمال اختبارات تغطية `AD-020` Crash Recovery في Phase 7.2:** إضافة اختبارات تغطي استعادة Worker لـ `Initiated` و`FilesStaged` بعد انتهاء الـ Lease، وحالة ما بعد `File.Move` وقبل DB `FilesPromoted`، و`CHECKSUM_MISMATCH` و`IsExhausted`، وإجراء اختبار إيقاف عملية `Hamoola.API` حقيقية (OS process restart) أو توثيق استبعاده صراحة في معايير القبول.
> 3. **عزل اختبارات الوحدة:** فصل اختبارات `Hamoola.UserManagement.Tests` التي تنشئ `'Test User'` ومجلدات مؤقتة عن تلويث سجل `hamoola_dev` المشترك عند التحقق النهائي.

*(تم التنفيذ ضمن حدود Audit and Verification فقط: صفر تعديلات كود، صفر Migrations جديدة، صفر حذف أو تعديل في `hamoola_dev`، صفر Commit/Push/Merge، ولم تبدأ Phase 8).*
