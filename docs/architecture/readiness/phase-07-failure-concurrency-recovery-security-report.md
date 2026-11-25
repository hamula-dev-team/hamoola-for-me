# تقرير تنفيذ Phase 7 — Failure, Concurrency, Recovery & Security Testing
**المشروع:** منصة حمولة (`HamoolaProject`)  
**المرحلة:** Phase 7 — اختبارات الأعطال والتزامن والاستعادة والأمن (Registration-to-Administration E2E Readiness)  
**تاريخ التنفيذ:** 25 نوفمبر 2026  
**المستهدف البيئي:** PostgreSQL التطويري المحلي `hamoola_dev` (`hamoola-dev-pg`, Port `5434`) + `C:\Users\shiha\Desktop\HamoolaStorage\identity-documents`  
**الحالة الهندسية النهائية:** **منجز ضمن نطاق Phase 7 (326/326 اختباراً ناجحاً)، مع توثيق فجوتين معماريتين متعلقتين بـ Migration/Worker تتطلبان قرار المالك قبل الاعتماد الإنتاجي (لا يعيقان بدء Phase 8 التطويرية بعد الموافقة)**

---

## A. Executive Summary
تم تنفيذ **Phase 7 فقط** لاختبار المتانة والأعطال والتزامن والاستعادة والأمن عبر دورة التسجيل حتى القرار الإداري (`Identity` -> `UserManagement` -> `Administration`).  
أثناء الفحص العملي واختبارات الأعطال، تم اكتشاف **4 عيوب فعلية** داخل النطاق الآمن دون أي Migrations أو تعديل للقرارات المعمارية المعتمدة، وتم إصلاحها وإثباتها باختبارات Regression وتكامل حية:
1. ربط تخزين عمليات التسجيل بـ PostgreSQL فعلياً عبر [`PostgreSqlRegistrationStore`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/PostgreSqlRegistrationStore.cs) بدلاً من `InMemoryRegistrationStore` لاستخدام جدولي `user_management.registration_processes` و`registration_operations` القائمين (`AD-022`).
2. دعم مفاتيح التشفير/الـ HMAC عبر الإعدادات في [`ConfiguredKeyLoader`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Security/ConfiguredKeyLoader.cs) لكي تستمر تحديات OTP وإثباتات التحقق وتوكنات التسجيل عند إعادة تشغيل API بمفاتيح مهيأة (مع الإبقاء على التوليد العشوائي الآمن عند غياب الإعدادات).
3. تفعيل قفل التزامن المتفائل الحقيقي على مستوى EF Core/PostgreSQL عبر `.IsConcurrencyToken()` لـ `UserProfileDraft.EditVersion` و`VerificationClaim.ConcurrencyVersion`، ومعالجة `DbUpdateConcurrencyException` برمز `409 Conflict` وحماية السباق على إنشاء المسودة الواحدة والوثائق النشطة ومنع الترقية المزدوجة (`VerifiedVersion++`) أو زيادة `EditVersion` المكررة في المنسقين.
4. تحصين استدعاءات المنسقين داخل [`VerificationDecisionService`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationDecisionService.cs) و[`VerificationRetryWorker`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Workers/VerificationRetryWorker.cs) و[`AdminOverrideService`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/AdminOverrideService.cs) ضد الاستثناءات غير المعالجة والقرارات المتزامنة.

كما تم توثيق **فجوتين بنيويتين** لم تُنشأ لهما جداول أو Workers جديدة التزاماً بقاعدة حظر الميزات/الـ Migrations غير المعتمدة (القواعد 2 و5 و7 و17):
- غياب جدول حالة عمليات الرفع السباعي لـ `AD-020` (`UploadOperation`: `Initiated`..`Compensated`)؛ التخزين الفعلي يعمل بنمط 3 خطوات متزامن مع تنظيف تعويضي عند فشل DB وعامل تنظيف `DocumentCleanupWorker`.
- غياب Worker لإعادة محاولة `IVerificationCaseIngestionService` تلقائياً في `UserManagement` إذا تعثر الاستقبال الأولي بعد حفظ الـ Snapshot (الخدمة نفسها Idempotent عند إعادة الاستدعاء).

---

## B. Preflight Baseline
- **Git قبل التنفيذ:** الفرع `feature/add-transportresources-support-modules` مع تعديلات وملفات غير ملتزم بها مسبقة من المراحل السابقة (تم الحفاظ عليها دون أي مساس، وبدون Commit/Push/Merge).
- **اختبارات خط الأساس قبل تعديلات Phase 7 (`dotnet test "Hamoola-Backend/Hamoola.slnx" --no-build`):**
  - `Hamoola.Administration.Tests`: **34/34 Passed** (`0 Failed`, `0 Skipped`)
  - `Hamoola.UserManagement.Tests`: **100/100 Passed** (`0 Failed`, `0 Skipped`)
  - `Hamoola.Identity.Tests`: **83/83 Passed** (`0 Failed`, `0 Skipped`)
  - `Hamoola.Api.IntegrationTests`: **83/83 Passed** (`0 Failed`, `0 Skipped`)
  - **الإجمالي قبل التعديل:** **300/300 Passed**, `0 Failed`, `0 Skipped` (0 أخطاء بناء؛ تحذير `NU1900` لعدم توفر اتصال NuGet audit).
- **حالة PostgreSQL (`hamoola_dev`) قبل التنفيذ:** حاوية `hamoola-dev-pg` متصلة وتعمل على المنفذ `5434`؛ جميع Migrations المطبقة سليمة (`identity`: 2، `user_management`: 3، `administration`: 2)؛ جدول `user_management.registration_processes` كان يحتوي `0` صفوف بسبب بقاء الربط على `InMemoryRegistrationStore`.
- **التخزين الفيزيائي قبل التنفيذ:** `C:\Users\shiha\Desktop\HamoolaStorage\identity-documents` ومجلد `temp` موجودان وفاعلان (`396` ملفاً تاريخياً).
- **تحقق جاهزية Phase 6:** جميع اختبارات Phase 6 (Claim/Renew/Release/Expiry، Approval، Rejection، Action Required، `VerificationRetryWorker`، التجاوزات، الصلاحيات، والـ Snapshot) أعيد تشغيلها واجتازت بنجاح.

---

## C. Failure Scenario Matrix

| Scenario | Injected Failure | Expected Behavior | Actual Behavior | Recovery Result | Status |
|---|---|---|---|---|---|
| تحدي OTP وبدء التسجيل المتزامن (`Section5_1`) | 5 طلبات `Start` بنفس `IdempotencyKey` + OTP خاطئ 5 مرات + Resend فوري + Complete قبل Verify | دمج `Start` لعملية واحدة؛ `409` قبل التحقق؛ `429` للـ Cooldown و`OtpLocked`؛ عدم كشف OTP | طابق المتوقع: binding واحد، تحدٍ واحد في PostgreSQL، حظر الهاتف بعد 5 أخطاء | حماية من إعادة استخدام OTP ومنع الإكمال بدون إثبات | Passed |
| فشل إنشاء `UserProfile` بعد إنشاء `Identity` للأنواع الخمسة (`Section5_2`) | حقن فشل مؤقت داخل `FaultInjectingUserProfileCreationService` لكل نوع من الأنواع الخمسة | إرجاع `202 Accepted` بحالة `RetryPending` وحفظ `IdentityUserId` دون تكرار `AspNetUsers` ثم الاستعادة بـ `RetryDueProfilesAsync` | جميع الأنواع الخمسة دخلت `RetryPending` واستُكملت بنجاح دون تكرار الهوية أو الملف | `1 UserProfile` + `1 Subtype` لكل نوع، Replay لاحق أرجع `200 OK` | Passed |
| فشل `SaveTempFileAsync` (`Section 6.1`) | حقن `IOException` أثناء الكتابة المؤقتة في `FaultInjectingPhysicalStorageEngine` | رفض الرفع (`400`) دون ملف `.tmp` أو سجل DB أو زيادة `EditVersion` | لم تُترك أي ملفات مؤقتة أو صفوف `profile_documents` وبقي `EditVersion = 1` | الحالة نظيفة تماماً بلا آثار جانبية | Passed |
| فشل `PromoteTempFileAsync` (`Section 6.1`) | حقن `IOException` أثناء نقل الملف المؤقت للمسار الدائم | رفض الرفع (`500`) مع حذف ملف `.tmp` فوراً وبقاء المسودة سليمة | حُذف الملف المؤقت فوراً بعد الإصلاح ولم يُسجل أي مستند في PostgreSQL | لا ملفات يتيمة في `temp/` أو المجلد الدائم | Passed |
| تعارض Commit عند رفع/استبدال وثيقة (`Section 6.1/6.3`) | تعديل متزامن يرفع `EditVersion` بين القراءة و`SaveChangesAsync` أثناء الرفع/الاستبدال | إرجاع `409 CONCURRENCY_CONFLICT` وحذف الملف الدائم المرقّى تعويضياً والحفاظ على الوثيقة السابقة | عاد `409 Conflict` وحُذف الملف الجديد وبقيت الوثيقة المرجعية `Uploaded` ومحمية | استمرارية المرجع التاريخي وسلامة القرص الفيزيائي | Passed |
| ملف يتيم في `temp/` + تلاعب SHA-256 (`Section 6.2`) | ترك ملف `.tmp` أقدم من 24 ساعة + تعديل بايت واحد على القرص في ملف Snapshot | `DocumentCleanupWorker` يمسح المنتهي فقط؛ `VerificationSnapshotReader` يرفض التلاعب التشفيري | تم مسح ملف `temp` فقط؛ ورمى القارئ `InvalidOperationException` لاختلاف SHA-256 | منع قراءة الملف المتلاعب وحماية الملفات الدائمة | Passed |
| تعطل `PromotionCoordinator` في `ApproveCase` بالاستثناء والفشل (`Section 10.1`) | حقن استثناء ثم فشل مؤقت 2 مرات، ثم فشل دائم 5 مرات لبلوغ `IsExhausted` | الانتقال إلى `PromotionFailed`، إعادة المحاولة وفق `POL-ADM-01`، ثم الاستعادة اليدوية عبر `RecoverStuckDecisionAsync` | استُعيدت الحالة المؤقتة بـ `VerificationRetryWorker` دون زيادة مزدوجة؛ والمنهكة استُعيدت بـ SuperAdmin | `VerifiedVersion = 1` صارماً و`Decision = Completed` | Passed |
| تعطل `DraftActionRequiredCoordinator` أثناء الرفض (`Section 10.2`) | حقن استثناء في فتح المسودة بعد تسجيل الرفض في الإدارة | حفظ `DraftReopenFailed` وأسباب الرفض؛ عدم تغيير البيانات الرسمية؛ إعادة المحاولة دون زيادة مكررة لـ `EditVersion` | استعاد `VerificationRetryWorker` المسودة إلى `ActionRequired` وزاد `EditVersion` مرة واحدة (`3 -> 4`) | البيانات الرسمية `Unverified v0` محفوظة مع Replay آمن | Passed |
| تعطل `CaseIngestion` عند `SubmitDraftAsync` (`Section 10.3`) | حقن استثناء في `IVerificationCaseIngestionService` أثناء التقديم + استدعاء متزامن 5x | بقاء Snapshot و`VerificationRequest` في `UserManagement`؛ ثم استدعاء متكرر ينشئ قضية واحدة فقط | حفظ Snapshot وRequest بسلام؛ والاستدعاء المتوازي `IngestCaseAsync` أنشأ قضية واحدة فقط | Idempotency محققة عند إعادة المحاولة؛ ينقصها Worker تلقائي | Partial / Gap Documented |
| حالة `AD-020` (`DatabaseCommitted -> FilesPromoted`) | غير مختبر لغياب جدول `upload_operations` وعامل الاستعادة الخلفي له | جدول مستمر واستكمال نقل ملف بعد Commit عند Reboot | الآلية الحالية تنفذ الترقية قبل DB Commit ولا تملك جدول `upload_operations` | موثق كفجوة معمارية تتطلب قرار Migration | Not Implemented |

---

## D. File Storage Recovery
- **النمط المطبق فعلياً:** تدفق متزامن من 3 خطوات (`SaveTempFileAsync` -> `PromoteTempFileAsync` -> `ProfileDocument` + `EditVersion++` في PostgreSQL) مع:
  1. تنظيف فوري للملف المؤقت `.tmp` إذا فشل النقل (`PromoteTempFileAsync`).
  2. حذف تعويضي للملف الدائم المرقّى إذا فشل الحفظ أو حدث تعارض `DbUpdateConcurrencyException` / `DbUpdateException` (`409 Conflict`).
  3. تنظيف الملفات المؤقتة التائهة عبر [`DocumentCleanupWorker`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/DocumentCleanupWorker.cs) بعد مهلة الاحتفاظ (`24` ساعة) مع الحفاظ الكامل على الملفات الدائمة.
  4. حماية المراجع التاريخية عبر [`DocumentReferenceGuard`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Storage/DocumentReferenceGuard.cs) (`AD-029`): عند استبدال أو حذف وثيقة مرتبطة بـ `VerificationSnapshotDocument` تبقى حالتها `Superseded` ويبقى ملفها الفيزيائي محفوظاً على القرص، وعند استبدال وثيقة مسودة غير مرتبطة بأي Snapshot يُحذف ملفها القديم لتفادي الملفات اليتيمة، مع وجود الفهرس الجزئي الفريد `ix_profile_documents_user_profile_id_document_type_active`.
  5. التحقق من البصمة التشفيرية `SHA-256` عند حفظ الملف المؤقت وعند الفتح للمعاينة/التدقيق في `VerificationSnapshotReader` (تم إثبات الرفض عند تعديل بايت واحد).
- **فجوة `AD-020` الموثقة:** الحالات السبع المنصوص عليها في `AD-020` (`Initiated`..`Compensated`) ككيان جدول PostgreSQL منفصل مع استكمال `DatabaseCommitted` بعد انهيار السيرفر غير منفذة حالياً في `UserManagementDbContext`؛ لم نضف Migration جديدة احتراماً لقواعد المرحلة وتم الاكتفاء بإثبات كل مراحل التدفق الفعلي القائم.

---

## E. Draft Concurrency
- **تحديث `EditVersion` والتزامن:** قبل Phase 7 لم يكن حقل `edit_version` معرّفاً كـ `ConcurrencyToken` في EF Core؛ تم إضافة `.IsConcurrencyToken()` في [`UserProfileDraftConfiguration`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Configurations/UserProfileDraftConfiguration.cs) مع التقاط `DbUpdateConcurrencyException` عبر كافة عمليات التعديل والرفع والاستبدال والحذف والاستئناف والتقديم في [`UserProfileDraftService`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs).
- **نتائج الاختبار المتزامن (HTTP & PostgreSQL):**
  - تعديلان متزامنان لبيانات الهوية (`ExpectedEditVersion = 1`): نجح طلب واحد (`200 OK` -> `EditVersion = 2`) ورفض الثاني (`409 Conflict`) — `0 Lost Updates`.
  - سباق متزامن بين `PUT /specialized` و`POST /documents` بنفس الإصدار: نجح واحد فقط ورُفض الآخر بـ `409 Conflict` مع حذف الملف المرفوع تعويضياً.
  - قيد المسودة الواحدة (`Single Draft Constraint`): تشغيل `GetMyDraftAsync` بالتوازي `6x` لمستخدم جديد أنتج صفاً واحداً فقط في `user_management.user_profile_drafts` واستخدمت جميع الاستجابات نفس `DraftId`.
  - التجميد والاستئناف (`AD-025`): باستخدام ساعة اختبارية `AdjustableClock`، المسودة الفارغة لم تتجمد بعد 100 يوم، والمسودة المعدلة لم تتجمد في `89d 23h`، وتجمدت فوراً بعد `90` يوماً (`DraftStatus = "Frozen"`)، ورُفضت التعديلات بـ `409 DRAFT_FROZEN`، وتم قبول استئناف متوازٍ بشكل متسق (`EditVersion` تزيد مرة واحدة).

---

## F. Submission Idempotency
- إطلاق `4` طلبات `POST /api/user-management/profiles/me/draft/submit` متزامنة بنفس `ExpectedEditVersion`:
  - استجابة واحدة فقط نجحت (`200 OK`) وأنشأت **`VerificationSnapshot` واحداً** و**`VerificationRequest` واحداً** و**`VerificationCase` واحدة** في `administration.verification_cases`.
  - الطلبات الثلاثة المنافسة أرجعت `409 Conflict` دون إنشاء Snapshots أو طلبات إضافية.
  - إعادة إرسال `/submit` بعد التقديم ترفض بـ `409 Conflict` (`DRAFT_LOCKED` / `ALREADY_SUBMITTED`)، ولا تتغير بيانات Snapshot أبداً حتى بعد الرفض وتعديل المسودة لاحقاً، ولا تتغير بيانات `UserProfile` الرسمية قبل قرار الاعتماد.

---

## G. Administration Concurrency
- **Claim Concurrency:** تنافس مراجعين مختلفين (`Reviewer 1` و`Reviewer 2`) متزامنين عبر `POST /api/administration/verification-cases/{id}/claim` انتهى بفوز أحدهما (`200 OK`) وحصول الآخر على `409 Conflict` (التقاط `DbUpdateConcurrencyException` المضاف في [`VerificationCasesController`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/APIs/Controllers/VerificationCasesController.cs))، ووجود `VerificationClaim` نشط واحد فقط.
- **Claim Expiry During Decision:** بعد انتهاء صلاحية `ExpiresAtUtc` في PostgreSQL، رفضت محاولة `decisions/approve` برمز `409 Conflict` وتحوّلت حالة الحجز إلى `Expired` دون تسجيل أي قرار، ما سمح بحجز جديد سليم بعدها.
- **Decision Concurrency (`Approve` + `Approve` + `Reject` بالتوازي):** إضافة زيادة `vCase.ConcurrencyVersion++` في المرحلة الأولى من حفظ القرار + فحص وجود قرار قيد المعالجة في [`VerificationDecisionService`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationDecisionService.cs) منعاً لسباق القرارات؛ نجح قرار واحد فقط (`200 OK`) بينما حصلت المحاولتان المتزامنتان على `409 Conflict`، مع قرار نهائي واحد فقط في `administration.verification_decisions`، و`VerifiedVersion == 1`، وتوثيق في `admin_audit_logs`.

---

## H. Cross-Module Recovery
- **`IVerificationPromotionCoordinator`:** تنفيذ `5` استدعاءات متزامنة على PostgreSQL في `Phase7CoordinationAndRetryFaultTests` أثبت بفضل القفل الصفي لـ `ExecuteUpdateAsync` (`WHERE id = @id AND request_status <> 'Approved'`) أن `VerifiedVersion` يزيد **مرة واحدة فقط (`0 -> 1`)**. كما استعاد `VerificationRetryWorker` حالات `PromotionFailed` (بما فيها استثناء المنسق) وعند بلوغ 5 محاولات (`IsExhausted = true`) تم إكمال القرار بنجاح عبر SuperAdmin `RecoverStuckDecisionAsync`.
- **`IDraftActionRequiredCoordinator`:** عند فشل التنسيق أثناء الرفض انتقل القرار إلى `DraftReopenFailed` مع حفظ أسباب الرفض؛ ثم استعاده `VerificationRetryWorker` دون تغيير البيانات الرسمية أو إنشاء مسودة ثانية، وعند إعادة الاستدعاء المتوازي `4x` بقي `EditVersion` متقدماً مرة واحدة فقط (`3 -> 4`).
- **`IVerificationCaseIngestionService`:** التكرار المتوازي `5x` أنتج `VerificationCase` واحدة بفضل قيد `ix_verification_cases_verification_request_id`. عند فشل الاستقبال أثناء `SubmitDraftAsync` تبقى بيانات الطلب في `UserManagement` سليمة، غير أن إعادة الإرسال التلقائية عند التعذر لا تملك Worker في `UserManagement` وتنتظر قرار المالك المعماري.

---

## I. Restart Recovery
- **نوع إعادة التشغيل الفعلي المختبر:** إيقاف وتدمير كامل `PostgreSqlHamoolaWebApplicationFactory` (`Host 1`) وإعادة إنشاء مثيل Host جديد تماماً (`Host 2` بـ DI Container وDbContexts وKestrel TestServer جديدين) متصلين بنفس قاعدة PostgreSQL `hamoola_dev` ومجلد `HamoolaStorage` وبمفاتيح مشاركة مهيأة via [`ConfiguredKeyLoader`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Security/ConfiguredKeyLoader.cs). *(تنويه: هذا يمثل Fresh API Host Reboot مع مفاتيح مهيأة؛ وفي حال تشغيل `Hamoola.API` بالإعدادات التطويرية الافتراضية دون ضبط `IdentitySecurity:*` و`RegistrationSecurity:*` في الإعدادات/البيئة يتم توليد مفاتيح عشوائية `ephemeral-*` عند الإقلاع فتسقط تحديات OTP قبل الإقلاع عند القتل الفعلي لعملية النظام OS Process Kill ما لم تُضبط المفاتيح في الإعدادات).*
- **نتائج الاستمرارية المثبتة بعد `Host 1 -> Host 2` (`Section11_ApiHostRestart`):**
  1. **User A (`PendingVerification`):** بدء التسجيل على `Host 1`، ثم إتمام `otp/verify` و`complete` بنجاح على `Host 2` بنفس `OTP` و`X-Registration-Access-Token`.
  2. **User B (`Verified` قبل Complete):** التحقق من OTP على `Host 1`، ثم استكمال `complete` بنجاح على `Host 2` باستخدام `EncryptedVerificationProof` المخزن في PostgreSQL.
  3. **User C (جلسة + Refresh + مسودة + ملفات + Snapshot + Claim):** استمر Access Token وRefresh Token rotation وتنزيل الملف الدائم والـ Snapshot وتمرير اعتماد المراجع باستخدام `Claim` محجوز قبل إعادة التشغيل.
  4. **User D (`PromotionFailed` + `VerificationRetryWorker`):** استرد `VerificationRetryWorker` على `Host 2` قراراً متعثراً من PostgreSQL ورقّى الملف الرسمي بنجاح إلى `VerifiedVersion = 1`.

---

## J. Security Verification
- **Authentication (`Section12_1`):** توكن مفقود/معدل التوقيع -> `401 Unauthorized`؛ إعادة استخدام Refresh Token سابق (`Rotation Replay`) -> `401` وإلغاء عائلة الجلسة؛ تسجيل الخروج (`/auth/logout`) يبطل Access Token فوراً عبر `JwtBearerEvents.OnTokenValidated`.
- **Authorization (`Section12_2`):** مستخدم عادي على `/verification-queue` أو `/audit/logs` -> `403`؛ المراجع على `reopen` أو `force-release-claim` أو `/audit/logs` -> `403`؛ مستخدم B على ملف مسودة أو Snapshot مستخدم A -> `403/404`؛ قرار بدون `X-Claim-Id` -> `400` وبحجز غير صالح -> `409`؛ منع إدخال حقول المركبات في `Driver` (`AD-015`) -> `400`.
- **Input Validation & Data Exposure (`Section12_3/12_4`):** رفض `.exe`، رفض MIME/MagicBytes المتناقض (`%PDF` داخل `.png`)، رفض Path Traversal (`SecurityException` في [`FileIntegrityValidator`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Storage/FileIntegrityValidator.cs))، رفض `AccountType = "ServiceRequester"` (`400`)، تمرير `searchTerm` يحتوي محاولة SQL/XSS بشكل Parameterized آمن (`200 OK` بلا أخطاء أو StackTrace)، التحقق من عدم كشف OTP أو `PasswordHash` أو `RefreshToken` أو المسار الفيزيائي `HamoolaStorage` أو المفاتيح السرية في استجابات API.

---

## K. API Endpoint Verification Matrix

| Endpoint | Method | Scenario | Expected Status | Actual Status | Result |
|---|---|---|---|---|---|
| `/api/user-management/registrations` | `POST` | 5x Parallel Duplicate IdempotencyKey Start | `200` | `200` | Passed |
| `/api/user-management/registrations` | `POST` | Legacy/Invalid AccountType (`ServiceRequester`) | `400` | `400` | Passed |
| `/api/user-management/registrations/{id}/otp/resend` | `POST` | Resend within 60s Cooldown | `429` | `429` | Passed |
| `/api/user-management/registrations/{id}/otp/verify` | `POST` | 5 Wrong OTP Attempts Lockout + Post-lock Verify | `422 -> 429` | `422 -> 429` | Passed |
| `/api/user-management/registrations/{id}/otp/verify` | `POST` | Verify Pre-Restart OTP on New Host 2 | `200` | `200` | Passed |
| `/api/user-management/registrations/{id}/complete` | `POST` | Complete Before OTP Verification | `409` | `409` | Passed |
| `/api/user-management/registrations/{id}/complete` | `POST` | Profile Creation Fault Injection -> RetryPending (5 Types) | `202` | `202` | Passed |
| `/api/user-management/registrations/{id}/complete` | `POST` | Complete Post-Retry & Pre-Restart Proof on Host 2 | `200` | `200` | Passed |
| `/api/identity/auth/me` | `GET` | Revoked Session / Reused Refresh / No JWT | `401` | `401` | Passed |
| `/api/identity/auth/refresh` | `POST` | Refresh Token Replay After Rotation | `401` | `401` | Passed |
| `/api/identity/auth/refresh` | `POST` | Pre-Restart Refresh Token on Host 2 | `200` | `200` | Passed |
| `/api/user-management/profiles/me/draft/identity` | `PUT` | Parallel Same EditVersion Race (1 Win, 1 Loss) | `200 / 409` | `200 / 409` | Passed |
| `/api/user-management/profiles/me/draft/specialized` | `PUT` | Driver Vehicles Injection (`AD-015`) | `400` | `400` | Passed |
| `/api/user-management/profiles/me/draft/documents` | `POST` | Executable `.exe` / Spoofed PDF-as-PNG | `400` | `400` | Passed |
| `/api/user-management/profiles/me/draft/documents/{id}/stream` | `GET` | Cross-User Read vs Authorized Owner Post-Restart | `403 / 200` | `403 / 200` | Passed |
| `/api/user-management/snapshots/{sId}/documents/{dId}/stream` | `GET` | Regular User vs Reviewer Post-Restart | `403 / 200` | `403 / 200` | Passed |
| `/api/user-management/profiles/me/draft/submit` | `POST` | 4x Parallel Concurrent Submit Race | `200 / 409` | `200 / 409` | Passed |
| `/api/administration/verification-queue` | `GET` | Regular User vs SQL/XSS Search Payload by Reviewer | `403 / 200` | `403 / 200` | Passed |
| `/api/administration/verification-cases/{id}/claim` | `POST` | Dual Reviewer Parallel Claim Race | `200 / 409` | `200 / 409` | Passed |
| `/api/administration/verification-cases/{id}/decisions/approve` | `POST` | Expired Claim / 3x Concurrent Decision Race | `409 / 200+409` | `409 / 200+409` | Passed |
| `/api/administration/verification-cases/{id}/reopen` | `POST` | VerificationReviewer Calling SuperAdmin Endpoint | `403` | `403` | Passed |
| `/api/administration/audit/logs` | `GET` | Regular User / VerificationReviewer Access Denied | `403` | `403` | Passed |

---

## L. Database Integrity
نتائج الاستعلامات القرائية المباشرة على قاعدة البيانات `hamoola_dev` (`hamoola-dev-pg`) بعد انتهاء كل الاختبارات:
- **عمليات التسجيل (`user_management.registration_processes`):** الإجمالي `138` (`Completed`: `125`، `PendingVerification`: `9` من اختبارات الإخفاق/الحظر التزامني، `Verified`: `4` من اختبارات ما قبل الإكمال)، وعدد الصفوف العالقة في `RetryPending` = **`0`**.
- **تطابق التسجيل مع الهوية والملفات:**
  - `reg_completed_missing_identity` (`Completed` دون صف في `identity."AspNetUsers"`): **`0`**
  - `reg_completed_missing_profile` (`Completed` دون صف في `user_management.user_profiles`): **`0`**
- **سلامة المسودات والوثائق والـ Snapshots:**
  - `duplicate_drafts_per_profile`: **`0`** (الإجمالي `819` مسودة)
  - `duplicate_active_docs_same_type`: **`0`** (`1001` وثيقة نشطة، `39` وثيقة `Superseded`)
  - `orphan_snapshot_docs`: **`0`**
- **سلامة الإدارة والقرارات:**
  - `duplicate_cases_per_request`: **`0`** (إجمالي `428` قضية)
  - `multiple_active_claims_per_case`: **`0`**
  - `stuck_in_flight_decisions` (`processing_status <> 'Completed'`): **`0`** (إجمالي `167` قراراً)
- **ملاحظة عزل بيانات اختبارات الوحدة:** `869` من `1369` ملفاً شخصياً في `user_profiles` تعود لاختبارات الوحدة المعزولة لـ `UserProfileDraftServiceTests` / `DraftInactivityWorkerTests` / `Phase7DraftFreeze...Tests` التي تنشئ `UserProfile` اختبارياً في PostgreSQL مباشرة دون `AspNetUsers`، بينما مسارات التسجيل الكاملة (`125 Completed`) متطابقة بنسبة 100%.
- **مجلد التخزين الفيزيائي:** `642` ملفاً دائماً و`0` ملفات عالقة في مجلد `temp/`.

---

## M. Root Causes & Fixes

| # | العيب المكتشف | الموديول والملف | السبب الجذري | الإصلاح المنفذ | اختبار Regression المرتبط |
|---|---|---|---|---|---|
| 1 | فقدان عمليات التسجيل الجارية (`AD-022`) عند Restart | `UserManagement` ([`UserManagementModuleExtensions.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/UserManagementModuleExtensions.cs)) | تسجيل `InMemoryRegistrationStore` رغم وجود جدولي `registration_processes` و`registration_operations` | إنشاء [`PostgreSqlRegistrationStore.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/PostgreSqlRegistrationStore.cs) وربطه افتراضياً بـ `IRegistrationStore` | `Section11_ApiHostRestart_MidRegistration_Draft_Files_Claim_And_RetryWorker_Survive` |
| 2 | تعطل التحقق من OTP والإثبات وتوكن التسجيل بعد Restart | `BuildingBlocks`, `Identity`, `UserManagement` | توليد مفاتيح `RandomNumberGenerator.GetBytes(32)` إلزامياً عند الإقلاع دون قراءة الإعدادات | إضافة [`ConfiguredKeyLoader.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Security/ConfiguredKeyLoader.cs) وقراءة المفاتيح اختيارياً عبر `IConfiguration` | `Section11_ApiHostRestart_MidRegistration_Draft_Files_Claim_And_RetryWorker_Survive` |
| 3 | سباق التحديثات المزدوجة (Lost Updates) والتقديم المزدوج وسباق إنشاء المسودة | `UserManagement` ([`UserProfileDraftConfiguration.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Configurations/UserProfileDraftConfiguration.cs), [`UserProfileDraftService.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs)) | غياب `.IsConcurrencyToken()` عن `EditVersion` وعدم التقاط `DbUpdateConcurrencyException` و`DbUpdateException` وتنظيف Temp/Permanent عند الفشل | تفعيل `.IsConcurrencyToken()`، التقاط تعارضات التزامن والقيد الفريد (`409 Conflict`)، التنظيف التعويضي لـ `.tmp` والدائم، ومعالجة سباق `EnsureDraftExistsAsync` | `Section7_And_Section8_ConcurrentDraftUpdatesAndSubmits_PreventLostUpdatesAndDuplicates`, `Phase7DraftFreezeConcurrencyAndStorageFaultTests` |
| 4 | سباق القرارات وخطأ 500 عند تنافس الحجز وزيادة `VerifiedVersion`/`EditVersion` مرتين | `Administration`, `UserManagement` ([`VerificationCasesController.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/APIs/Controllers/VerificationCasesController.cs), [`VerificationDecisionService.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationDecisionService.cs), [`VerificationPromotionCoordinator.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/VerificationPromotionCoordinator.cs), [`DraftActionRequiredCoordinator.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/DraftActionRequiredCoordinator.cs)) | غياب `catch (DbUpdateConcurrencyException)` في Controllers، عدم رفع `vCase.ConcurrencyVersion` قبل استدعاء المنسق، غياب قفل صف DB في المنسقين وغياب `try/catch` حول المنسق في الـ Worker | إضافة `DbUpdateConcurrencyException -> 409`, تفعيل `.IsConcurrencyToken()` على `VerificationClaim`, زيادة `ConcurrencyVersion` وحجز القرار الواحد، `ExecuteUpdateAsync` الذري في المنسقين، و`try/catch` في `VerificationDecisionService` و`VerificationRetryWorker` و`AdminOverrideService` | `Section9_ClaimAndDecisionConcurrency_AndExpiredClaim_OverHttp`, `Phase7CoordinationAndRetryFaultTests` |

---

## N. Test Results
نتائج التشغيل الفعلي الأخير للحل بالكامل (`dotnet test "Hamoola-Backend/Hamoola.slnx" --no-restore -p:NuGetAudit=false`) بعد آخر تعديل:

| مشروع الاختبار | قبل Phase 7 (الأساس) | بعد Phase 7 (Passed) | Failed | Skipped | الزيادة |
|---|---|---|---|---|---|
| `Hamoola.Administration.Tests` | 34 | **34** | 0 | 0 | 0 |
| `Hamoola.UserManagement.Tests` | 100 | **108** (+8 اختبارات أعطال وتخزين وتزامن وتجميد) | 0 | 0 | +8 |
| `Hamoola.Identity.Tests` | 83 | **83** | 0 | 0 | 0 |
| `Hamoola.Api.IntegrationTests` | 83 | **101** (+18 اختبار تكامل حي وأمن و5 أنواع) | 0 | 0 | +18 |
| **الإجمالي العام** | **300** | **326** | **0** | **0** | **+26** |

---

## O. Remaining Risks
1. **عدم وجود جدول حالة الرفع السباعي لـ `AD-020` (`UploadOperation`):** لا يمكن استعادة عملية رفع إذا انقطع الخادم بالمعنى الصارم بين `DatabaseCommitted` و`FilesPromoted` لأن التصميم الفعلي يعتمد الترقية قبل DB Commit مع حذف تعويضي؛ يتطلب تنفيذ الحالة السباعية اعتماد Migration جديدة (`upload_operations`) وWorker جديد خارج نطاق Phase 7.
2. **غياب Auto-Retry لـ `CaseIngestion` بعد فشل `SubmitDraftAsync`:** تم إثبات حفظ Snapshot وIdempotency لـ `VerificationCaseIngestionService`، ولكن في حال فشل استدعاء الاستقبال لحظياً أثناء التقديم، لا يوجد في `UserManagement` خلفية تعيد المحاولة تلقائياً دون إجراء يدوي أو قرار بآلية تنسيق مجدولة وفق `AD-030`.
3. **مفاتيح التشفير عند التشغيل التطويري الافتراضي (`appsettings.Development.json`):** تم دعم قراءة المفاتيح من الإعدادات دون كتابة أسرار ثابتة؛ وعند تركها فارغة تولد مفاتيح عشوائية عند كل إقلاع. يجب تزويدها عبر متغيرات البيئة أو Vault/UserSecrets في أي بيئة تتطلب صمود تحديات OTP قيد التنفيذ عبر إعادة تشغيل العملية الفعلية (OS Process Kill).
4. **اختبار Restart في بيئة الاختبار:** تم إثبات إعادة التشغيل عبر تدمير وإعادة بناء `WebApplicationFactory` بمفاتيح مشاركة ضد PostgreSQL الحي والتخزين الفعلي؛ لم يُنفذ قتل عملية `dotnet.exe` خارجية مستقلة داخل هذا الجلسة.

---

## P. Phase 8 Readiness
- **جاهزية الانتقال إلى المرحلة الثامنة (End-to-End Live Trials A & B في بيئة التطوير):** **نعم (مشروط بالاطلاع على النقاط المفتوحة أدناه)،** حيث أن كافة المسارات الأساسية (التسجيل عبر الأنواع الخمسة، OTP، حفظ المسودة وتزامنها وتجميدها، رفع/استبدال/حماية الوثائق مع `SHA-256`، التقديم والـ Snapshot، حجز المراجع وتزامنه، قرارات القبول والرفض، استعادة `VerificationRetryWorker` وتجاوزات SuperAdmin، والأمن والصلاحيات) تم اختبارها بنسبة نجاح **326/326** دون أخطاء.
- **موانع ما قبل الإنتاج (تحتاج موافقة مسبقة قبل أي Migration أو Worker جديد):** البت في إضافة جدول `upload_operations` لـ `AD-020` وآلية إعادة محاولة `CaseIngestion` المفقودة مستقبلاً، وضبط مفاتيح التشفير المستمرة في أسرار التشغيل الحقيقي.

---

## Q. Git Status
- **الفرع الحالي:** `feature/add-transportresources-support-modules`
- **تأكيد السياسة:** لم يتم تنفيذ أي `git commit` أو `git push` أو `git merge`.
- **ملخص ملفات Phase 7 المضافة/المعدلة:**
  - **جديد (`BuildingBlocks` & `Infrastructure`):** `BuildingBlocks/Security/ConfiguredKeyLoader.cs`، `UserManagement/Infrastructure/PostgreSqlRegistrationStore.cs`.
  - **معدّل (إصلاحات المرحلة):** `IdentityModuleExtensions.cs`، `UserManagementModuleExtensions.cs`، `UserProfileDraftConfiguration.cs`، `UserProfileDraftService.cs`، `VerificationPromotionCoordinator.cs`، `DraftActionRequiredCoordinator.cs`، `VerificationClaimConfiguration.cs`، `VerificationDecisionService.cs`، `VerificationRetryWorker.cs`، `AdminOverrideService.cs`، `VerificationCasesController.cs`، `AdminOverrideController.cs`.
  - **اختبارات وتقارير:** `tests/Hamoola.UserManagement.Tests/Unit/Phase7/`، `tests/Hamoola.Api.IntegrationTests/Phase7/`، `PostgreSqlHamoolaWebApplicationFactory.cs`، `docs/architecture/readiness/phase-07-failure-concurrency-recovery-security-report.md`، `docs/architecture/readiness/registration-to-administration-e2e-readiness-plan.md`.

