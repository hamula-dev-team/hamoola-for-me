# Decision History, Conflicts, and Open Items

السجل يحفظ التاريخ والتعارضات المفتوحة دون ترقية التوصيات إلى قرارات معتمدة.

<!-- Extracted verbatim from baseline source lines 2886-3037. -->
## 22. القرارات المعتمدة

| معرف القرار | العنوان / الموضوع | الحالة | الموضع في المرجع / المصدر |
|---|---|---|---|
| **`DEC-USER-001`** | البيانات الأساسية المشتركة وسيناريو التحقق من الهوية لجميع مستخدمي حمولة (`DEC-USER-001.1`..`DEC-USER-001.4`) | **`Approved — Implementation Pending`** | [القسم 4](identity-profile-and-document-decisions.md#dec-user-001) |
| **`DEC-DOC-001`** | كتالوج الوثائق المعتمد (اليمن `V1`)، فصل أغراض الإثبات الثلاثة، ورفع الوثائق كصور/ملفات مع استخراج الإدارة دون إعادة رفع الهوية المعتمدة | **`Approved — Implementation Pending`** | [DEC-DOC-001](identity-profile-and-document-decisions.md#dec-doc-001) |
| **`DEC-VEH-001`** | تحديد التكوين الميكانيكي للمركبة عند بدء تسجيلها (`Pickup`, `Van`, `Rigid Truck`, `Tractor Head`, `Full Trailer`, `Semi-Trailer`) | **`Approved — Implementation Pending`** | [القسم 7](transport-resources-decisions.md#dec-veh-001) |
| **`DEC-VEH-002`** | شاشة بيانات تعريف المركبة وتسجيلها (`Vehicle Identification & Registration` — الحقول الـ 10) | **`Approved — Implementation Pending`** | [DEC-VEH-002](transport-resources-decisions.md#dec-veh-002) |
| **`DEC-VEH-003`** | بيانات ملكية المركبة وحق استخدامها (الخيارات الـ 6 وسيناريو التحقق والسيناريوهات الـ 9) | **`Approved — Implementation Pending`** | [DEC-VEH-003](transport-resources-decisions.md#dec-veh-003) |
| **`DEC-VEH-004`** | نوع الهيكل والتجهيزات المثبتة على المركبة (`Body Type & Installed Equipment`) | **`Approved — Implementation Pending`** | [DEC-VEH-004](transport-resources-decisions.md#dec-veh-004) |
| **`DEC-VEH-005`** | استخراج المواصفات الفنية للمركبة والتحقق منها بواسطة الإدارة | **`Approved — Implementation Pending`** | [DEC-VEH-005](transport-resources-decisions.md#dec-veh-005) |
| **`DEC-VEH-006`** | وثيقة تسجيل المركبة (`Vehicle Registration Document` — كرت التسجيل بوجهيه دون دفتر التسيير) | **`Approved — Implementation Pending`** | [DEC-VEH-006](transport-resources-decisions.md#dec-veh-006) |
| **`DEC-VEH-006.2`** | وثيقة التأمين الإجباري ضد الغير (`Compulsory Third-Party Motor Insurance` — وثيقة مستقلة واحدة فقط) | **`Approved — Implementation Pending`** | [DEC-VEH-006.2](transport-resources-decisions.md#dec-veh-0062) |
| **`DEC-VEH-006.3`** | مرفق الفحص الفني للمركبة (`Vehicle Technical Inspection Attachment` — صورة أو ملف لكل وحدة دون حقول يدوية) | **`Approved — Implementation Pending`** | [DEC-VEH-006.3](transport-resources-decisions.md#dec-veh-0063) |
| **`AD-014` & `BR-01`–`02` (`SC-ADM-01`)** | فصل موديول الإدارة، الاستيعاب التلقائي لطابور التوثيق، والفصل الموحد لحالات الطلب والقضية (`T-02`) | **`Approved — Implementation Pending`** | [حوكمة المراجعة وطابور التوثيق الإداري](administration-verification-decisions.md) |
| **`DEC-ADM-001`** | الطابور الإداري الموحد، الإسقاط المقتضب، الفلترة، `FIFO`، `Pagination`، `Idempotency`، وتعدد دورات المراجعة `VerificationCycle` داخل قضية واحدة | **`Approved — Implementation Pending`** | [DEC-ADM-001](administration-verification-decisions.md#dec-adm-001) |
| **`DEC-ADM-002`** | حجز القضية ومنع التضارب التزامني (`30m TTL`، `Background Sweeper`، `Active/Released/Expired/ForceReleased`، ربط `CycleId`، عودة الطلب إلى `Submitted` عند التحرير/الانتهاء مع ثبات `FIFO`، `409 CLAIM_EXPIRED_OR_INVALID`، `403` وتدقيق التحرير غير المصرح، ومعرفات الموظفين فقط — `SC-ADM-02`) | **`Approved — Implementation Pending`** | [DEC-ADM-002](administration-verification-decisions.md#dec-adm-002) |
| **`DEC-ADM-003`** | تدقيق اللقطة والمستندات والوصول الآمن عبر `Reverse Proxy` (`SHA-256` / `500 DOCUMENT_INTEGRITY_CHECK_FAILED`, `404 DOCUMENT_NOT_FOUND`, ربط `DocumentAuditRecord` بـ `CaseId` و`CycleId`, الاحتفاظ بالتقييمات عند انتقال الحجز، تحديث السجل بـ `AuditRecordVersion++`, عزل `ReviewerNotes` عن `AdminAuditLogs`, وكتالوج `ReasonCode` المركزي — `SC-ADM-03`) | **`Approved — Implementation Pending`** | [DEC-ADM-003](administration-verification-decisions.md#dec-adm-003) |
| **`DEC-ADM-004`** | اعتماد الهوية الشخصية والترقية الذرية (`IsIdentityApproved`، `OfficialIdentityVersion`، الاستدعاء المباشر عبر `BuildingBlocks` بمعاملات محلية مستقلة، `UNIQUE (CycleId, SnapshotId)` و`Idempotency-Key` (`UUID`) محفوظ مع `VerificationDecision` دون `Idempotency Store` منفصل، منع الترقية المزدوجة والتوفيق، حماية `Background Sweeper`، `IsStuck` مستقل، سجل `VerificationDecision` الدائم، وأحداث `AdminAuditLogs` المواءمة — `SC-ADM-04`) | **`Approved — Implementation Pending`** | [DEC-ADM-004](administration-verification-decisions.md#dec-adm-004) |
| **`DEC-ADM-005`** | رفض التوثيق وإعادة التقديم المستهدفة قبل الاعتماد (الاستدعاء المباشر عبر `BuildingBlocks` بمعاملات محلية مستقلة في مسار الرفض، `UNIQUE (CycleId, SnapshotId)` و`Idempotency-Key` (`UUID`) محفوظ مع `VerificationDecision` واسترجاع النتيجة دون `Idempotency Store`، قصر التعديل في `ActionRequired` على العناصر المحددة، فصل `UserActionGuidance` عن `ReviewerNotes`، تذكيرات `7d / 30d` دون إغلاق تلقائي، ومواءمة أحداث `AdminAuditLogs` الأربعة — `SC-ADM-05`) | **`Approved — Implementation Pending`** | [DEC-ADM-005](administration-verification-decisions.md#dec-adm-005) |
| **`DEC-ADM-006`** | إعادة فتح القضية والتجاوز الإداري الاستثنائي (`SuperAdmin` فقط، دورة جديدة على `SnapshotId` السابق دون `SubmissionNumber` جديد، عودة الطلب إلى `Submitted` وإيقاف تذكيرات `ActionRequired`، `ForceReleaseClaim` يعيد الطلب إلى `Submitted` مع إشعار `SignalR/WebSocket`، تنبيه `ReopenCount > 2`، `SELECT FOR UPDATE`، وكيان `AdminOverrideOperation` المستقل — `SC-ADM-06`) | **`Approved — Implementation Pending`** | [DEC-ADM-006](administration-verification-decisions.md#dec-adm-006) |
| **`DEC-ADM-007`** | استكمال قرارات الإدارة والتكامل (`ADM-07-01`: إخفاء `ClientIpAddress` في `UnauthorizedOverrideAttempt` فقط؛ `ADM-07-02`: كتالوج `ReasonCode` الأولي بـ 12 كوداً لـ `PersonalIdentity` فقط؛ `ADM-07-03`: السياسة الهجينة لـ `AD-030` مع صون `SC-ADM-04`/`SC-ADM-05` و`IdempotencyKey`) | **`Approved — Implementation Pending`** | [DEC-ADM-007](administration-verification-decisions.md#dec-adm-007) |
| **`DEC-CUST-001`** | قواعد العميل الشخصي والتاجر الفردي (الوثائق الـ 3 باليمن، الرقم الضريبي، المستوى الواحد) والمنشأة الشاحنة (الوثائق الـ 4) | **`Approved — Implementation Pending`** | [DEC-CUST-001](merchant-lifecycle-decisions.md#dec-cust-001) |
| **`DEC-DRV-001`** | قواعد أهلية السائق والانضمام؛ بدء متطلبات `IndependentDriver` بعد `Submitted`، مع بوابة أحدث لطلب `CompanyCode` الذي يبدأه السائق؛ والانتقال بين النمطين | **`Approved — Implementation Pending`** | [DEC-DRV-001](driver-lifecycle-decisions.md#dec-drv-001) |
| **`COMPANY-DRIVER-JOIN-01..07`** | دورة طلب السائق الانضمام إلى شركة باستخدام `CompanyCode` بعد اعتماد الهوية والرخصة، وحدود عرض بيانات السائق وقرارات الشركة والطلبات المتزامنة وإلغاء الارتباط | **`Approved — Implementation Pending`** | [سيناريو طلب السائق](driver-lifecycle-decisions.md#company-driver-join-lifecycle) |
| **`DEC-PRT-001`** | قواعد شريك النقل (`TransportPartner`: وثائق اليمن الـ 5، ترخيص الهيئة العامة لتنظيم شؤون النقل البري، التفعيل، السماح 14 يوماً، التعليق) | **`Approved — Implementation Pending`** | [DEC-PRT-001](transport-partner-decisions.md#dec-prt-001) |
| **`DEC-UM-001`** | حزمة قرارات `UserManagement` و`TransportPartner` (`UM-REVIEW-01`–`16`: `AccountStatus`، `Asia/Aden`، البوابتان، التاجر الفردي، تعدد الأنشطة، دورة الإصدارات، الجهات المصدرة، تغييرات المنشأة، `/stream` `15 MiB`، `RetryWorker`، ومنهجية التحقق) | **`Approved — Implementation Pending`** | [DEC-UM-001](transport-partner-decisions.md#dec-um-001) |
| **`AD-015`** *(مرجع محفوظ)* | فصل ملكية المركبات والمقطورات ووثائقها داخل `TransportResources` وفصلها عن ملف السائق في `UserManagement` | **`Approved`** *(مرجع معماري سابق)* | [القسم 6.1](transport-resources-decisions.md#ad-015-vehicle-ownership) |
| **`AD-024`** *(مرجع محفوظ)* | علاقات السائقين بشركات النقل ومسؤوليات التشغيل | **`Approved`** *(مرجع معماري سابق)* | [القسم 2.2](identity-profile-and-document-decisions.md#decision-reference-levels) |
| **`AD-044` – `AD-047`** *(مراجع محفوظة)* | القرارات المعمارية المشتركة الخاصة بملف الشخص، فصل الهوية الشخصية عن الملفات التخصصية، ونمط العمل | **`Approved`** *(مراجع معمارية سابقة)* | [القسم 2.2](identity-profile-and-document-decisions.md#decision-reference-levels) |
| **`DEC-EVO-03.5`** *(مرجع محفوظ)* | تحقق رخصة القيادة عبر المراجعة البصرية الإدارية لصور وجهي الرخصة دون تخزين بيانات مستخلصة أو OCR/AI | **`Approved`** *(قرار مفاهيمي سابق)* | [القسم 5.1](driver-lifecycle-decisions.md) |

---

## 23. المقترحات التي لم تعتمد بعد

جميع العناصر التالية واردة من الوثيقة الوظيفية بصفتها **`Working Draft`** أو **`Proposed`** ولا تُعد قرارات معتمدة ولا إذناً بالتنفيذ:
1. أوزان ترتيب المرشحين التجريبية (25% / 20% / 20% / 10% / 10% / 10% / 5%) في [القسم 16.2](functional-domain-working-draft.md).
2. الصيغة الإحصائية لتقييم السائق المعدل (`Adjusted Rating`) ومعامل `m` والـ `Platform Baseline` في [القسم 18.2](functional-domain-working-draft.md).
3. محاور التقييم السبعة ومؤشرات الأداء والمقارنة المقترحة في الأقسام [17](functional-domain-working-draft.md) و[18](functional-domain-working-draft.md).
4. ضوابط الخصوصية وحماية بيانات الموقع التسعة في [القسم 20](functional-domain-working-draft.md).
5. خطة التطوير المرحلية ذات المراحل الأربع ومؤشرات قياس النجاح في [القسم 21](functional-domain-working-draft.md).
6. التوصيات الأولية العشر غير الملزمة في الوثيقة الوظيفية (البدء بمحرك قواعد قابل للتفسير، بوابة أهلية مستقلة، إثبات مصدر/ثقة الوزن، تسجيل المسارات من الرحلات المغلقة أولاً، إظهار عدة خيارات للشاحن، فصل ترتيب المرشح عن ترتيب العروض، تقييم متعدد المحاور، إعادة فحص الأهلية قبل التثبيت والبدء، حفظ سجل التدقيق، واعتماد الخصوصية والأمان كمتطلب أساسي).

---

## 24. المسائل المفتوحة والتعارضات

### 24.1 المسائل المفتوحة من الوثيقة الوظيفية (16 بنداً — `Open`)
1. **نطاق السوق في `V1`:** هل تظهر العروض المستقلة فقط في السوق العام بينما تتنافس شركات النقل من خلال حساباتها مع بقاء سائق الشركة ضمن أسطول الشركة؟
2. **مصدر الموقع:** متى يُطلب موقع حي؟ عند فتح التطبيق أم أثناء التوفر أم يقتصر على الرحلة النشطة؟
3. **خصوصية سجل المسار:** مدة الاحتفاظ بنقاط `GPS` الخام، صلاحيات الاطلاع، واستخدام البيانات خارج الرحلات النشطة.
4. **حجم العينة:** عدد الرحلات أو النقاط الموثوقة اللازمة لوصف مسار بأنه معتاد.
5. **وزن عوامل الترتيب:** الأوزان والتطبيع والحد الأدنى للثقة.
6. **السائق الجديد:** كيفية إظهاره ضمن الخيارات قبل توفر سجل تقييمات أو مسارات.
7. **طريقة استقبال العروض:** دعوة محددة، نشر مفتوح، أم مزيج وحدود عدد الدعوات.
8. **مدة صلاحية العرض والتفاوض:** وتوقيت قفل الخيارات بعد اختيار الشاحن.
9. **سعر المقارنة:** هل السعر النهائي وحده يُقارن أم تضاف الرسوم والتحميل والتفريغ والانتظار؟
10. **العودة الفارغة:** ما الدليل الكافي لإظهار الفرصة، وهل يصرح السائق مسبقاً بتوجهه بعد التسليم؟
11. **تحديث المسار أثناء الرحلة:** متى يعاد توجيه الرحلة ومن يملك الموافقة على تغيير المسار؟
12. **مصادر الطرق والقيود:** الجهة أو المزود الذي يثبت صلاحية الطرق للشاحنات وقيود الوزن والارتفاع.
13. **التقييمات والاعتراضات:** أوزان المحاور، آلية الرد، مراجعة البلاغات، ومنع التلاعب.
14. **تعارض الرحلات:** قواعد السائق الواحد والمركبة الواحدة والمجموعات المركبة عند وجود أكثر من حمولة.
15. **البيانات القانونية غير المحسومة:** إجراءات الموازين، الفحص، التصاريح المتخصصة، التأمين، والفئات التي تحتاج وثائق إضافية.
16. **حماية الرحلات الجارية:** أثر تعليق الوثائق أو السائق أو الشركة أثناء وجود رحلة نشطة وفق الأحكام القانونية وقرارات المشروع.

### 24.2 المسائل المفتوحة من `DEC-USER-001` و`DEC-VEH-001` و`DEC-VEH-002` و`DEC-VEH-003` و`DEC-VEH-004` و`DEC-VEH-005` (`Open`)
- **من `DEC-USER-001`:** (1) سياسة الاحتفاظ بالاسم المبدئي لأغراض التدقيق بعد اعتماد الاسم الرسمي، (2) آلية تعديل بيانات الهوية بعد الاعتماد، (3) تفاصيل إعادة تقديم الطلب المرفوض، (4) مدد المراجعة الإدارية والإشعارات، (5) سياسة الاحتفاظ بالوثائق القديمة المرفوعة قبل إلغاء `PersonalPhoto`، (6) معالجة التعريفات البرمجية القديمة أو مسارات التحقق غير النشطة.
- **من `DEC-VEH-001`:** نوع الهيكل (`Body Type`)، بيانات كرت الملكية، الملكية وحق الاستخدام، الأوزان والأبعاد، الصور والمستندات، التجهيزات التشغيلية، والتحقق والاعتماد الإداري.
- **من `DEC-VEH-002`:** (1) إلزامية الحقول العشرة أم وجود حقول مشروطة، (2) قواعد التحقق التفصيلية لكل حقل، (3) آلية إدخال رقم اللوحة وتنسيقه والتحقق من تكراره، (4) آلية التحقق من رقم الهيكل، (5) معالجة اختلاف بيانات الوثيقة عن المركبة الفعلية، (6) إدخال البيانات غير الموجودة في كرت الملكية، (7) قواعد إظهار الحقول بحسب التكوين الميكانيكي.
- **من `DEC-VEH-003`:** (1) الشكل المقبول لكل نوع من أنواع التفويض أو الوكالة، (2) مدى الحاجة إلى موافقة المالك أو المالكين في كل حالة، (3) شروط استخدام المركبات المستأجرة في النقل التجاري، (4) شروط التمويل والإيجار المنتهي بالتمليك، (5) حالات البيع دون نقل الملكية، (6) أثر إلغاء الحق أثناء وجود رحلة نشطة، (7) مدة السماح أو الإشعارات قبل انتهاء حق الاستخدام.
- **من `DEC-VEH-004`:** (1) مصفوفة التوافق النهائية بين كل تكوين ميكانيكي وأنواع الهياكل المتاحة، (2) القائمة النهائية للتجهيزات الخاصة بكل وحدة، (3) متطلبات الإثبات لكل تجهيز، (4) مواصفات التجهيزات الفنية وطرق قياس أدائها، (5) آلية قبول التجهيز الخاص غير الموجود بالقائمة.
- **من `DEC-VEH-005`:** (1) المستند المقبول لإثبات الوزن الفارغ في كل حالة، (2) الجهات والموازين المعتمدة، (3) متى يلزم إجراء وزن جديد بعد تعديل المركبة، (4) الجهة المثبتة للأبعاد الفنية رسمياً، (5) معايير قبول وثائق المصنع، (6) آلية اعتماد السعات التخصصية، (7) قواعد تقدير البيانات الناقصة، (8) تفاصيل صلاحيات موظفي المراجعة الفنية.
- **من `DEC-VEH-006`:** (1) متطلبات وثيقة التأمين الإجباري ضد الغير *(نُظّمت وظيفياً في `DEC-VEH-006.2` مع بقاء المسائل القانونية التأمينية مفتوحة أدناه)*، (2) الحالات التنظيمية الخاصة بالمقطورات وأنصاف المقطورات غير المسجلة مستقلاً (دون افتراض إعفاء قانوني).
- **من `DEC-VEH-006.2`:** (1) مدى سماح الإجراءات التأمينية بوثيقة واحدة تشمل رأس القاطرة والمقطورة/نصف المقطورة، (2) حدود تغطية المقطورات وأنصاف المقطورات في الوثيقة، (3) وجود اشتراطات مستقلة بحسب نوع الوحدة أو التكوين التشغيلي، (4) النماذج والجهات التأمينية القابلة للتحقق الرسمي.
- **مسائل مفتوحة ومؤجلة في نطاق حوكمة الإدارة والوثائق والملفات (`Open`):**
  1. **التفاصيل التنفيذية لمعالجة الرحلات والتخصيصات عند العودة إلى `Independent Driver`:** الآلية التفصيلية التنفيذية لمعالجة الرحلات الجارية والتخصيصات القائمة (مع بقاء المبدأ الوظيفي محسوماً في `DEC-DRV-001`).
  2. **التحقق الإلكتروني من صحة الوثائق:** طريقة التحقق الإلكتروني من صحة الوثائق إذا لم تتوفر خدمة أو سجل رسمي يمكن الاستعلام منه (`DEC-DOC-001`).
  3. **العقود التقنية التفصيلية بين الموديولات:** تفاصيل العقود البرمجية و`APIs` و`DTOs` وآليات تنفيذ التكامل بين الموديولات.
  4. **التفاصيل القانونية أو الإجرائية الدقيقة:** أي تفاصيل قانونية أو إجرائية لم يحددها كتالوج الدولة والنشاط أو القرارات المعتمدة.
- **مسائل خارج نطاق توثيق إدارة المستخدم وبياناته (`Out of Scope` — تبقى غير محسومة هنا):**
  - حدود قيمة الشحن الشخصي وعدد الحمولات ووسائل الدفع (`DEC-CUST-001`).
  - القيمة الرقمية لسقف المديونية وسياسات السحب والمحافظ (`DEC-PRT-001`).
  - صلاحيات استخدام الخدمات والعمليات التشغيلية اللاحقة.

### 24.3 التداخلات والفجوات المرصودة بين المصادر والكود (دون افتراض تسوية)
1. **فجوة تنفيذية مع الكود الحالي (`DEC-USER-001.3`):** ما زال الكود الحالي المفحوص في `UserProfileDraftService` و`IdentityVerificationScreen` يشترط `PersonalPhoto`؛ لذا يبقى `DEC-USER-001` في حالة `Approved — Implementation Pending` حتى صدور إذن التنفيذ.
2. **عدم شمول الوثيقة الوظيفية (`Working Draft` v0.1) لقراري `DEC-USER-001` و`DEC-VEH-001` في نصها الأصلي:** تم سد ذلك بدمج النص الكامل للقرارين داخل هذا المرجع الموحد مع إبقاء حالاتهما مستقلة.
3. **نقص الموثوقية القانونية في بعض مخرجات أبحاث المركبات (السؤال 9 و10):** تبقى آليات الموازين المعتمدة والفحص الدوري والتأمين المستقل للمقطورات نقاط تحقق رسمية مفتوحة لا تُعتمد حكماً قانونياً نهائياً من التقرير البحثي وحده.
4. **حسم تعارض `AD-042` وظيفياً في المرجع الرئيسي:** حسم مالك المشروع في `DEC-DRV-001` القاعدة الوظيفية لتوقيت اختيار نمط العمل فور تقديم الهوية والرخصة (`Submitted`) دون انتظار الاعتماد النهائي (مع إبقاء ملف `architecture-decision-records.md` التاريخي دون تعديل).

---

## 25. سجل التعديلات والإصدارات والمراجع

### 25.1 سجل الإصدارات والتعديلات
| الإصدار | التاريخ | الوصف | الحالة |
|---|---|---|---|
| `0.1` | 2026-12-03 | إصدار مسودة الوثيقة الوظيفية للمركبات والسائقين ومطابقة الحمولات وخيارات الشاحن | `Working Draft` |
| `1.0` (`DEC-USER-001`) | 2026-12-03 | اعتماد القرار التوثيقي للبيانات الأساسية المشتركة وحذف `PersonalPhoto` | `Approved — Implementation Pending` |
| `1.0` (`DEC-VEH-001`) | 2026-12-03 | اعتماد القرار التوثيقي لاختيار التكوين الميكانيكي للمركبة عند بدء تسجيلها | `Approved — Implementation Pending` |
| `1.0` (`DEC-VEH-002`) | 2026-12-03 | اعتماد القرار التوثيقي لشاشة بيانات تعريف المركبة وتسجيلها (`Vehicle Identification & Registration`) | `Approved — Implementation Pending` |
| `1.0` (`DEC-VEH-003`) | 2026-12-03 | اعتماد القرار التوثيقي لبيانات ملكية المركبة وحق استخدامها وسيناريو التحقق الكامل | `Approved — Implementation Pending` |
| `1.0` (`DEC-VEH-004`) | 2026-12-03 | اعتماد القرار التوثيقي لنوع الهيكل والتجهيزات المثبتة على المركبة (`Body Type & Installed Equipment`) | `Approved — Implementation Pending` |
| `1.0` (`DEC-VEH-005`) | 2026-12-03 | اعتماد القرار التوثيقي لاستخراج المواصفات الفنية للمركبة والتحقق منها بواسطة الإدارة | `Approved — Implementation Pending` |
| `1.0` (`DEC-VEH-006`) | 2026-12-03 | اعتماد القرار التوثيقي لوثيقة تسجيل المركبة (`Vehicle Registration Document` — كرت التسجيل بوجهيه دون دفتر التسيير) | `Approved — Implementation Pending` |
| `1.0` (`DEC-VEH-006.2`) | 2026-12-03 | اعتماد القرار التوثيقي لوثيقة التأمين الإجباري ضد الغير (`Compulsory Third-Party Motor Insurance`) | `Approved — Implementation Pending` |
| `1.0` (`DEC-VEH-006.3`) | 2026-12-03 | اعتماد القرار التوثيقي لمرفق الفحص الفني للمركبة (`Vehicle Technical Inspection Attachment`) | `Approved — Implementation Pending` |
| `1.0` (`SC-ADM-01` — جزئي) | 2026-12-03 | اعتماد وتوثيق `AD-014`، `BR-01` (`AC-ADM01-01`)، و`BR-02` + `T-02` (`AC-ADM01-02`) في المرجع الرئيسي | `Approved — Implementation Pending` |
| `1.0` (`DEC-ADM-001`–`006`) | 2026-12-04 | اعتماد وتوثيق القواعد غير المتعارضة من `SC-ADM-01`–`06` بعد مواءمتها مع `PrimaryIntent` و`DEC-USER-001.3` و`DEC-EVO-02` | `Approved — Implementation Pending` |
| `1.0` (`DEC-DRV-001`, `DEC-CUST-001`, `DEC-PRT-001`) | 2026-12-04 | استكمال قواعد السائق والعميل/التاجر التجاري وشريك النقل غير المكررة في المرجع الرئيسي | `Approved — Implementation Pending` |
| `1.0` (`DEC-DOC-001` & تحديثات 2026-12-04) | 2026-12-04 | اعتماد `DEC-DOC-001` (كتالوج اليمن V1 وفصل أغراض الإثبات ورفع الوثائق كصور/ملفات) وتحديث `T-02` و`DEC-ADM-001`–`003` و`005` و`DEC-DRV-001` و`DEC-CUST-001` و`DEC-PRT-001` وإغلاق المسائل المحسومة | `Approved — Implementation Pending` |
| `1.0` (الموحد) | 2026-12-04 | توحيد ودمج الوثيقة الوظيفية وقرارات `DEC-USER-001` و`DEC-DOC-001` و`DEC-VEH-001`–`006.3` و`DEC-ADM-001`–`006` و`DEC-DRV-001` و`DEC-CUST-001` و`DEC-PRT-001` | مرجع موحد (`Documentation Only`) |
| `1.1` (`SC-ADM-01` — إغلاق وحذف) | 2026-12-04 | اعتماد القرارات الخمسة المكملة لـ `DEC-ADM-001` و`T-02` (فصل `CycleNumber`/`SubmissionNumber`، إسقاط `fullName`/`phoneNumber`/`claimedByAdminName`، إغلاق القضية `Closed`/`RejectedWaitingAction`، نطاق `AllActive` و`History`، وحقول/حالات `VerificationCycle`) وإغلاق وحذف `SC-ADM-01-verification-queue-ingestion-filtering.md` | `Approved — Implementation Pending` |
| `1.2` (`SC-ADM-02` — إغلاق وحذف) | 2026-12-04 | اعتماد القرارات السبعة المكملة لـ `DEC-ADM-002` و`T-02` (`ADM-02-01`–`ADM-02-07`: عودة الطلب لـ `Submitted` عند التحرير/الانتهاء، `Background Sweeper`، حصر حالات الحجز في `Active/Released/Expired/ForceReleased`، ربط `VerificationClaim` بـ `CycleId`، ثبات `FIFO` بـ `SubmittedAtUtc ASC`، `409 CLAIM_EXPIRED_OR_INVALID` و`403` وتدقيق التحرير غير المصرح، وحصر معرفات الموظفين دون تخزين أسمائهم) وإغلاق وحذف `SC-ADM-02-case-claiming-reviewer-concurrency-lock.md` | `Approved — Implementation Pending` |
| `1.3` (`SC-ADM-03` — إغلاق وحذف) | 2026-12-04 | اعتماد القرارات الستة المكملة لـ `DEC-ADM-003` (`ADM-03-01`–`ADM-03-06`: ربط `DocumentAuditRecord` بـ `CycleId`، الاحتفاظ بالتقييمات عند انتقال الحجز، تحديث السجل الواحد بـ `AuditRecordVersion++`، أخطاء المعاينة `500 DOCUMENT_INTEGRITY_CHECK_FAILED` و`404 DOCUMENT_NOT_FOUND`، فصل `ReviewerNotes` عن `AdminAuditLogs` وحقول التدقيق، وكتالوج `ReasonCode` المركزي) وإغلاق وحذف `SC-ADM-03-granular-snapshot-document-audit.md` | `Approved — Implementation Pending` |
| `1.4` (`SC-ADM-04` — إغلاق وحذف) | 2026-12-04 | اعتماد القرارات الستة المكملة لـ `DEC-ADM-004` (`ADM-04-01`–`ADM-04-06`: الاستدعاء المباشر عبر `BuildingBlocks` بمعاملات محلية مستقلة في مسار اعتماد الهوية، ربط `VerificationDecision` بـ `CycleId` وقيد `UNIQUE (CycleId, SnapshotId)`، منع الترقية المزدوجة والتوفيق عبر `RetryWorker`/`StartupReconciliationService`، حماية القضايا قيد الترقية من `Background Sweeper`، `IsStuck` كحقل `Boolean` مستقل، وحفظ `VerificationDecision` تاريخياً مع مواءمة أحداث `AdminAuditLogs`) وإغلاق وحذف `SC-ADM-04-identity-verification-approval-atomic-profile-promotion.md` | `Approved — Implementation Pending` |
| `1.5` (`SC-ADM-05` — إغلاق وحذف) | 2026-12-04 | اعتماد القرارات الستة المكملة لـ `DEC-ADM-005` (`ADM-05-01`–`ADM-05-06`: الاستدعاء المباشر عبر `BuildingBlocks` بمعاملات محلية مستقلة في مسار الرفض مع `DraftReopenRetryWorker` و`StartupReconciliationService`، قيد `UNIQUE (CycleId, SnapshotId)` واسترجاع النتيجة دون `Idempotency Store` منفصل، قصر تعديل `ActionRequired` على العناصر المحددة، فصل `UserActionGuidance` عن `ReviewerNotes`، تذكيرات `7 أيام / 30 يوماً` دون إغلاق تلقائي، وأحداث `AdminAuditLogs` الأربعة بـ `ActorAdminId` دون نصوص حرة) وإغلاق وحذف `SC-ADM-05-identity-verification-rejection-targeted-resubmission.md` | `Approved — Implementation Pending` |
| `1.6` (`SC-ADM-06` — إغلاق وحذف) | 2026-12-04 | اعتماد القرارات السبعة المكملة لـ `DEC-ADM-006` و`T-02` (`ADM-06-01`–`ADM-06-07`: دورة مراجعة جديدة `CycleNumber++` على `SnapshotId` السابق دون `SubmissionNumber` جديد، عودة `VerificationRequest.status` إلى `Submitted` وإيقاف تذكيرات `ActionRequired` عند إعادة الفتح، عودة الطلب إلى `Submitted` عند `ForceReleaseClaim` مع إشعار `SignalR / WebSocket`، تنبيه `SuperAdmin` عند `ReopenCount > 2` دون منع، قفل `SELECT FOR UPDATE` في `CaseReopening` و`ForceReleaseClaim`، واعتماد كيان `AdminOverrideOperation` المستقل دون `ExecutedByAdminName`) وإغلاق وحذف `SC-ADM-06-case-reopening-administrative-override-audit.md` | `Approved — Implementation Pending` |
| `1.7` (حسم `IdempotencyKey` لمساري الموافقة والرفض) | 2026-12-04 | اعتماد آلية `IdempotencyKey` حصراً لمساري `approve-identity` و`reject-identity`: إنشاء `UUID` فريد في `AdminWeb` لكل عملية منطقية وإرساله عبر ترويسة `Idempotency-Key` دون تغييره عند إعادة المحاولة، تمريره إلى `UserManagement` عبر `BuildingBlocks` وإعادة استخدامه في `RetryWorker` و`StartupReconciliationService`، حفظه مع `VerificationDecision` مرتبطاً بهوية العملية وبيانات الطلب دون `Idempotency Store` منفصل (`409 Conflict` عند اختلاف البيانات لنفس المفتاح، ومنع التكرار مع `UNIQUE (CycleId, SnapshotId)` والحفاظ على `ApprovedIdentitySnapshotId`/`OfficialIdentityVersion`)، مع بقاء `AD-030` العام مفتوحاً خارج هذين المسارين | `Approved — Implementation Pending` |
| `1.8` (`DEC-ADM-007`: حسم `ADM-07-01`–`ADM-07-03` وإغلاق المسائل الثلاث) | 2026-12-04 | اعتماد `ADM-07-01` (إخفاء `ClientIpAddress` في `UnauthorizedOverrideAttempt` فقط: `192.168.1.xxx` لـ IPv4 وبادئة الشبكة لـ IPv6 دون تحديد طول رقمي مسبق وبقاء `ActorAdminId` مرجع الهوية)، و`ADM-07-02` (كتالوج `ReasonCode` الأولي لـ `PersonalIdentity` فقط بـ 12 كوداً وقواعد حوكمته)، و`ADM-07-03` (السياسة الهجينة لـ `AD-030`: `Direct In-Process Call` و`Transactional Outbox` و`Multi-Module Workflow` مع صون قراري `SC-ADM-04` و`SC-ADM-05` وعدم إعادة فتح `IdempotencyKey`)، وإغلاق المسائل الثلاث في `Tech Spec §11` | `Approved — Implementation Pending` |
| `1.9` (`DEC-UM-001`: توحيد `UserManagement` و`TransportPartner` وإغلاق الوثائق الثماني) | 2026-12-04 | اعتماد `UM-REVIEW-01`–`16` والقواعد المكملة الـ 7 وحسم التعارضات `CONF-01..08` و`INT-CONF-01..04`، وإرساء دورة حياة القرار ومعيار إثبات التطبيق، وإنشاء المواصفة الموحدة `user-management-module-technical-specification.md` وأرشيف التنفيذ التاريخي، وحفظ جرد `As-Is`، وإغلاق وحذف الوثائق الثماني المتفرقة في `user-management/` | `Approved — Implementation Pending` |
| `2.3` (`DRIVER-LIFECYCLE-01..33`) | 2026-12-05 | توثيق دورة حياة السائق المستقل، وموعد إنشاء `DriverProfile`، الضمانة، مراجعة الهوية والرخصة والمركبات، التعديلات والحالات والبوابة النهائية، وإشعارات المسار؛ وتحديث إحالات §26.5 و§26.9 و§26.10 وسجل التعارضات | `Approved — Implementation Pending`؛ توثيق فقط، دون كود أو قاعدة بيانات. |
| `2.4` (`DRIVER-LIFECYCLE-34`) | 2026-12-05 | اعتماد طريقة احتساب الجرار القابل للعمل منفرداً، ومجموعة الجرار والمقطورة، والمركبات المؤهلة الأخرى ضمن شرط أهلية السائق؛ وإغلاق `DR-OPEN-04` | `Approved — Implementation Pending`؛ توثيق فقط، دون كود أو قاعدة بيانات. |

### 25.2 الملفات الأرشيفية والتفصيلية ذات الصلة (محفوظة دون حذف)
- المواصفة التقنية لموديول الإدارة — المرحلة الأولى: [administration-phase1-technical-specification.md](administration-phase1-technical-specification.md) *(أُغلقت وحُذفت جميع ملفات سيناريوهات الإدارة الستة للمرحلة الأولى: `SC-ADM-01` إلى `SC-ADM-06` لاكتمال نقل قراراتها وتفاصيلها التقنية بالكامل)*
- القرار التفصيلي الأول `DEC-USER-001`: مدمج بالكامل في [القسم 4 أعلاه](identity-profile-and-document-decisions.md#dec-user-001) *(حُذف الملف المنفصل `DEC-USER-001-common-user-data-and-identity-verification.md` لاكتمال دمجه بنسبة 100% دون فقد)*.
- سجل قرارات تطور قاعدة البيانات: [database-evolution-decision-log.md](../database/database-evolution-decision-log.md)
- سجل القرارات المعمارية العام (`ADR`): [architecture-decision-records.md](architecture-decision-records.md)
- المواصفة التقنية الموحدة لموديول إدارة المستخدمين وشريك النقل: [user-management-module-technical-specification.md](user-management-module-technical-specification.md) *(أُغلقت وحُذفت الوثائق الثماني المتفرقة في `user-management/` بعد نقل قراراتها وحفظ الأرشيف التاريخي في [historical-execution-archive-transport-company.md](historical-execution-archive-transport-company.md) وجرد `As-Is` في [database-schema-inventory-as-is.md](../database/database-schema-inventory-as-is.md))*

<a id="master-canonical-25-3"></a>
### 25.3 مصفوفة مصادر الدمج والحالة

| المصدر | محتوى المصدر التاريخي قبل تفكيكه | الحكم المرجعي |
|---|---|---|
| `architecture-decision-records.md` | القرارات المعمارية ذات الصلة بالهوية والملفات والوثائق والتكامل وPrimaryIntent، مع حفظ معرفاتها وعلاقات الاستبدال | لا يُعاد نسخ النص التاريخي المتجاوز كقاعدة حالية؛ عند التعارض يحكم القرار الأحدث المسجل في مصدره الموضوعي المفهرس أو المرجع التخصصي الأعلى. |
| `administration-verification-decisions.md` | قرارات حالة الطلب والقضية والدورة والحجز والقرار والتقديم وإعادة التقديم وإعادة الفتح | المصدر الوظيفي الحالي هو `DEC-ADM-001..007`؛ تفاصيل التنفيذ في المواصفة التقنية المتخصصة. |
| `administration-phase1-technical-specification.md` | تفاصيل الطابور والحجز والتدقيق والاعتماد/الرفض والتعافي وWORM وIdempotency | تفاصيل التصميم تنفذ قرارات الإدارة؛ لا تتقدم على قرار المالك في مصدره الأصلي ولا تعمم `Outbox` أو `Idempotency` خارج النطاق المحدد. |
| `../database/01-identity-primary-intent.md` | AD-047 و`DEC-EVO-01.1..01.6` و`DEC-EVO-02.1..02.4.D` ومعايير القبول والفجوات | القرارات التفصيلية مسجلة Approved في Decision Log؛ تم تصحيح رأس التحليل بموجب PROP-002؛ سجل القرار هو مرجع حالة الاعتماد. |
| `../database/database-evolution-decision-log.md` | سجل خيارات المالك وقرارات البنود 1–3 ومعايير القبول | مرجع حالة الاعتماد التفصيلية. قرارات `DEC-EVO-01.*` و`02.*` الظاهرة كـ Approved تظل معتمدة توثيقياً والتنفيذ مؤجل. |
| `../database/database-evolution-dependency-register.md` | تبعيات فك الاعتماديات، migrations والتنفيذ المرحلي | يحدد جاهزية التنفيذ وموانعه ولا ينشئ قواعد منتج جديدة. |
| `../database/database-evolution-roadmap.md` | ترتيب البنود وحالة إغلاق التحليل وعدم السماح بالتنفيذ المبكر | مرجع حالة التخطيط؛ لا يعني إغلاق التحليل تحقق التنفيذ أو قبول migration. |
| `user-management-module-technical-specification.md` | `UM-REVIEW-01..16` والقواعد المكملة وحل التعارضات ومصفوفة As-Is | Approved — Implementation Pending كما يقرره سجلها؛ تفاصيل التشغيل والأصول خارج هذا الجزء عند كونها غير لازمة لحدود الهوية/الملكية. |
| `historical-execution-archive-transport-company.md` | أرقام اختبارات وبناء Phase 8 التاريخية، إصلاحات التنفيذ وتغطية السيناريوهات | Historical فقط بتاريخ 2026-11-28؛ لا تستخدم كإثبات As-Is حالي أو كقرار معماري. |
| `Phase 8 — 2026-11-28` (نقل للتاريخ فقط) | Debug/Release: `0 Errors`, `11 Warnings` (`9 NU1900`, `2 CS8602` مسجلة كقائمة حينها)؛ `Hamoola.Identity.Tests` `95/95`، `Hamoola.Administration.Tests` `55/55`، `Hamoola.UserManagement.Tests` `234/234`، `Hamoola.Api.IntegrationTests` `210/210`؛ الإجمالي `594/594`, بلا فشل/تخطي؛ Cobertura Union `92.44%` (`3218/3481`) و`91.65%` باستبعاد Configurations (`2886/3149`)، و`TransportCompanyRegistrationService` `97.9%` (`93/95`). | أرقام أرشيف تاريخية من التقرير الأصلي؛ ليست نتيجة تشغيل حالية أو إثباتاً لتطبيق قرارات أحدث. |

> لم تُحذف أو تُعدّل أي من وثائق المصدر في هذه المرحلة. يبقى الرجوع إليها ممكناً حتى اكتمال تدقيق النقل بنداً بنداً. لا تعتمد هذه المصفوفة النصوص المتعارضة تلقائياً؛ سجلها في §26.12 وفي التقرير المستقل.

<a id="master-canonical-26"></a>
<a id="master-canonical-26"></a>

<!-- Extracted verbatim from baseline source lines 3362-3429. -->
### 26.12 التعارضات والاستبعادات والقرارات المتجاوزة

| المصدر/القاعدة | التصنيف | المرجع المخالف/الأحدث | المعالجة |
|---|---|---|---|
| إنشاء `DriverProfile` عند إنشاء `UserProfile` وفق القراءة الحرفية القديمة لـ`AD-023` | `Superseded` في مسار `IndependentDriver` | `DEC-EVO-01.3`, `DEC-EVO-03.1`, `DRIVER-LIFECYCLE-01` | لا ينشأ `DriverProfile` في التسجيل الأولي؛ ينشأ بعد تقديم الهوية والرخصة واختيار المستخدم بدء المسار المستقل. تبقى قواعد الملكية/التعافي التقني في `AD-023` حيث لا تتعارض مع هذا التوقيت. |
| تأجيل اختيار نمط العمل حتى اعتماد الهوية والرخصة نهائياً في قراءة قديمة لـ`AD-042` | `Superseded / Resolved` مع استثناء محدد | `DEC-DRV-001`, `DRIVER-LIFECYCLE-01`, `-21`, و`COMPANY-DRIVER-JOIN-01` | لمسار `IndependentDriver` يظل `Submitted` كافياً لبدء الإجراءات؛ أما طلب الشركة الذي يبدأه السائق فلا يظهر ولا يرسل حتى اعتماد الهوية والرخصة. دعوة الشركة وفق `AD-043` تبقى مستقلة ومعتمدة. |
| قيد علاقة السائق المستقل بمركبة واحدة أو علاقة `1:1` | `Superseded` | `DEC-EVO-03.7`, `DRIVER-LIFECYCLE-07`, `-14..18`, `-26` | يسمح بملفات مركبات متعددة، لكل منها مراجعة ووثائق مستقلة، ولا توجد مركبة رئيسية. يبقى اعتماد كل وحدة مستقلاً. |
| حقول الرخصة المنظمة مثل رقمها وتواريخها وفئاتها في مصادر/مخططات قديمة | `Superseded` | `DEC-EVO-03.5`, `DRIVER-LIFECYCLE-08` | مراجعة بصرية لصورة الوجهين فقط؛ لا OCR/AI Vision ولا إدخال أو حفظ تلك القيم كحقول منظمة. تحفظ الصور وقرارات مراجعتها. |
| استبعاد التأمين والفحص في `DR-OPEN-01` | `Superseded جزئياً` | `DEC-VEH-006.2`, `DEC-VEH-006.3`, `DRIVER-LIFECYCLE-05`, `-08`, `-16`, `-33` | التأمين الإجباري والفحص الفني موثقَان الآن ضمن وثائق المركبة؛ تصاريح التشغيل الإضافية لا تضاف وفق القرار `-33`. أثر الانتهاء بعد الاعتماد لا يحدث آلياً. |
| الأثر الآلي لانتهاء الرخصة/كرت التسجيل في `DR-OPEN-09` | `Resolved جزئياً` | `DRIVER-LIFECYCLE-08`, `-16`, `-20` | تاريخ الانتهاء وحده لا يغير اعتماد السائق أو المركبة/الضمانة آلياً ولا ينشئ إشعار انتهاء؛ عند ملاحظة الانتهاء يقرر مراجع Driver بشرياً. قواعد قبول طلب تشغيل معين بعد ذلك تبقى `OPEN` حيث لم يحددها هذا القرار. |
| احتساب القاطرة المنفردة أو مجموعة الجرار والمقطورة في `DR-OPEN-04` | `Resolved` | `DRIVER-LIFECYCLE-07`, `DRIVER-LIFECYCLE-34` | الجرار يؤهل بمفرده إذا كان نوع استخدامه لا يتطلب مقطورة وبعد اعتماد وثائقه وحق الاستخدام؛ والتكوين الذي يتطلب الجرار والمقطورة لا يؤهل إلا باعتمادهما معاً. |
| خيارات حق الاستخدام الأقدم بما فيها `Other Right of Use` أو قصر السائق على المالك | `Superseded جزئياً / Open` | `DEC-VEH-003`, `DRIVER-LIFECYCLE-06` | خيارات مسار السائق المستقل المعتمدة هنا خمسة: شخصي، مشترك، تفويض، إيجار، تمويل، وإثبات لكل مركبة. لا تعد `Other Right of Use` خياراً معتمداً في هذه الرحلة؛ توسيع القائمة لاحقاً `OPEN`. تفاصيل بيانات كل علاقة تبقى ضمن حدود `DEC-VEH-003` حيث تتوافق. |
| دور مستقل لمراجع المركبات أو عدم تحديد مراجع الضمانة والمركبة | `Resolved` | `§26.9` و`DRIVER-LIFECYCLE-03..06` | مراجع `VerificationReviewer (Driver)` مسؤول عن مراجعة الهوية والرخصة والضمانة وملف السائق وجميع مركباته ووثائقها؛ لا ينقل ذلك ملكية المركبة من `TransportResources`. |
| اعتماد منفصل ثانٍ لـ`Admin`/`SuperAdmin` بعد اكتمال متطلبات السائق أو استعمال `OperationallyApproved` | `Superseded / Resolved` | `DRIVER-LIFECYCLE-09`, `-26`, `-33` | الحالة العامة المحسوبة هي `Approved` بعد استيفاء الشروط؛ لا اعتماد إداري ثانٍ للملف ولا تصريح تشغيل إضافي. لا تخلطها بقواعد جاهزية `Company Driver` أو بحالة أهلية كل وحدة. |
| إعادة قضية `Driver` بعد `ActionRequired` إلى المراجع السابق أو إبقاء الأمر غير محسوم | `Resolved` لمسار Driver | `DEC-ADM-005`, `DRIVER-LIFECYCLE-12`, `-28` | تعود القضية إلى طابور Driver؛ يستطيع مراجع مختص آخر حجزها، مع حفظ وقت التقديم الأصلي والسجل السابق. تظل قواعد المسارات الأخرى كما في قائمة `OPEN` بقسم 26.9. |
| إبقاء دور مراجعة الضمانة/المركبات وإشعاراتها مفتوحاً في `DEC-EVO-03.6/.7` | `Resolved جزئياً` | `DRIVER-LIFECYCLE-03..05`, `-07`, `-14..16`, `§26.10` | حُسم أن مراجع Driver يراجع الضمانة وكل مركبات السائق ووثائقها، وحُسمت أحداث الإشعار الواردة في هذا السيناريو؛ تفاصيل الحقول التقنية والإشعار عند Disabled وبعض أحداث حالة الوحدة لا تزال `OPEN`. |
| أثر طلب تحديث الضمانة بعد اعتماد السائق في `DEC-EVO-03.6` | `Resolved جزئياً` | `DRIVER-LIFECYCLE-19..20` | لا يوجد تجديد دوري؛ عند طلب التحديث تبقى الضمانة السابقة فعالة حتى اعتماد البديل، وعند رفضه تبقى السابقة. علاقة هذا الطلب بفتحة تعديل `DriverProfile` الوحيدة ما تزال `OPEN`. |
| `DEC-VEH-006.3` يحصر الفحص الفني في المرفق دون مراجعة محتوى، مقابل قرار المراجع بمراجعة وثائق المركبة والتعامل مع الانتهاء | `مواءمة/استثناء محدود` | `DRIVER-LIFECYCLE-05`, `-16` الأحدث للمراجعة الإدارية | يظل رفع المرفق وربطه واكتماله هو المطلوب، ولا تضاف حقول رقم/تاريخ/جهة إصدار أو عملية تحقق فني مستقلة. إذا ظهر تاريخ انتهاء أثناء مراجعة لاحقة يقرر المراجع بشرياً؛ لا يتغير الاعتماد آلياً. |
| `AD-016` إنشاء `driver_identity_drafts` منفصل وSnapshots مستقلة | Superseded جزئياً | `AD-028` وملحق Approach C | لا تستخدم جدولاً منفصلاً كتصميم حالي؛ الهوية في UserProfileDraft واللقطات تتبع المسار الموحد المعتمد. |
| تعريف أنواع الحسابات القديم في `AD-027`/`AD-031` بالقيم الست القديمة | Superseded | `AD-044`, `AD-045`, `AD-047`, `DEC-EVO-01.*` | تعتمد القواعد الأحدث فقط؛ احتفظ بالمعرفات والتاريخ. |
| `CompanyWeb` كقناة حساب في الأرشيف التاريخي | Superseded | `DEC-EVO-01.5` والقنوات المحدثة | لا تُدرج كقناة حالية؛ يراجع النص التاريخي عند التطوير. |
| `AD-037` مقابل `AD-042` بشأن توقيت اختيار نمط العمل للسائق | Resolved by DEC-DRV-001 | `DEC-DRV-001` (Approved — Implementation Pending) يحسم السماح باختيار النمط وبدء إجراءاته بعد تقديم الهوية والرخصة بحالة `Submitted` دون انتظار الاعتماد النهائي؛ ويبقى التشغيل ممنوعاً حتى استيفاء شروطه | DEC-DRV-001 هو القرار الحاكم؛ تبقى علامة Conflict Review Required في ADR أثراً تاريخياً ولا تعيد فتح قرار المالك. |
| نموذج ربط سائق الشركة في `AD-043` مقابل `AD-024 §4` التاريخي | Resolved functionally; technical detail pending، مع قواعد لاحقة خاصة بطلب السائق | `DEC-DRV-001` و`COMPANY-DRIVER-JOIN-01..07` | يظل قبول طرفي العلاقة في `AD-043` قائماً، وتظل دعوة الشركة لسائق موجود وقبول السائق لها معتمدة. طلب `CompanyCode` الذي يبدأه السائق يخضع لبوابة اعتماد الهوية والرخصة والقرارات الجديدة. إنشاء الشركة بيانات السائق أو تسجيله نيابة عنه ليس دعوة `AD-043` ولا طلب `CompanyCode`، ويظل `OPEN`. |
| بدء طلب `Company Driver` بعد `Submitted` وفق الصياغة العامة السابقة في `DEC-DRV-001` | `Superseded` في طلب `CompanyCode` الذي يبدأه السائق فقط | `COMPANY-DRIVER-JOIN-01` | لا يظهر هذا الطلب ولا يرسل حتى اعتماد الهوية والرخصة. لا يتغير مسار `IndependentDriver`، ولا يعاد فتح دعوة الشركة المعتمدة في `AD-043`؛ ومسار تسجيل الشركة للسائق نيابة عنها مستقل و`OPEN`. |
| تفاصيل حالات وإشعارات وصلاحيات الشركة في طلب `CompanyCode` | `OPEN` جزئياً | [سيناريو طلب السائق للشركة](driver-lifecycle-decisions.md#company-driver-join-lifecycle) | حُسمت خيارات الشركة وحدود عرض البيانات وتزامن الطلبات وإلغاء العلاقة؛ تبقى الأدوار الداخلية للشركة، حالات/إشعارات الطلب، تفاصيل الرمز وسجل التدقيق وغيرها من النقاط المذكورة في قائمة `OPEN` بالسيناريو دون افتراض حل. |
| `PC-MERCH-V1-01` التدرج المبكر للتاجر الفردي | Needs Analysis / Conflict | `AD-037`, UX والمواصفة Phase 1 | لا يصبح سياسة تقديم/اعتماد؛ يبقى مبدأ تحليلياً وأسئلته مفتوحة. |
| حالة مستند PrimaryIntent `Awaiting Owner Decisions` | Documentation conflict | سجل القرارات: `DEC-EVO-01.1..01.6 Approved`؛ Roadmap: البند 1 جاهز للإغلاق | يحكم سجل الموافقات التفصيلي؛ يلزم تصحيح header في المصدر مستقبلاً، دون إسقاط القرارات المعتمدة. |
| اشتراط إنشاء كل الملفات التخصصية لحظة التسجيل | Superseded | `DEC-EVO-01.3` | التسجيل ينشئ AspNetUser وUserProfile فقط؛ الصفة تبدأ عند دخول مسارها، مع إبقاء الجداول القديمة إلى بنودها. |
| إزالة `commercial_*` أو `office_foundation_*` أثناء توثيق الهوية | Superseded / deferred | `DEC-EVO-02.1` | فك الارتباط البرمجي وفصل الملكية أولاً؛ لا حذف schema/EF حتى البنود المالكة. |
| تعميم Outbox أو SharedTransaction على كل عمليات Administration | Excluded | `AD-030`, `ADM-07-03`, `ADM-04/05` | نمط هجين ومعاملات محلية؛ ممنوع تعميمه أو إنشاء معاملة مشتركة. |
| قصر `ForceReleaseClaim` حصراً على `SuperAdmin` في صياغة `DEC-ADM-006` السابقة | Superseded جزئياً بتوجيه مالك المشروع في هذا الإصدار | هذا التحديث في `DEC-ADM-006` و§26.9 | يسمح لـ`Admin` و`SuperAdmin` بتنفيذ `ForceReleaseClaim` فقط ضمن الشروط القائمة؛ تظل `CaseReopening` و`StuckProcessingRecovery` حصراً لـ`SuperAdmin`، ولا تتغير بقية ضوابط SoD والأسباب والتدقيق والقفل الذري. |
| سجلات الاختبارات التاريخية 594/594 أو تغطية 92.44% كحالة حاضرة | Historical only | أرشيف Phase 8 بتاريخ 2026-11-28 | تحفظ كتاريخ فقط؛ ليست نتيجة اختبار حالي ولا تحققاً من baseline الحالي. |

#### سجل الاستبعادات المقيّد بنطاق هذه المراجعة

لم تُدمج كقواعد الهوية: تدفق Cargo/TransportRequest/Agreement، مالية/محافظ، تشغيل الأساطيل والرحلات، المطابقة الجغرافية، والتقييمات. عند الإشارة إلى TransportResources فهي فقط لتحديد ملكية الهوية/المنشأة مقابل الأصول. لم تُحذف نصوص هذه المجالات الموجودة سابقاً في الالمرجع التجميعي السابق، ولم يُعاد تحريرها في هذا التحديث.

<a id="master-canonical-26-13"></a>
### 26.13 معيار القبول والإثبات وحالة التطبيق

لكل قرار تتبع إلزامي: `Decision → Requirement → Component → Code/Schema → Test → Test Result → Evidence → Verification`.

| حالة التنفيذ | التعريف |
|---|---|
| `NotImplemented` | لا يوجد مسار تطبيق فعلي مثبت. |
| `PartiallyImplemented` | بعض القاعدة موجودة لكن حالات/قيود/مسارات مخالفة باقية أو غير مفحوصة. |
| `ImplementedPendingVerification` | التطبيق ظاهر كاملاً في الأدلة، لكن لم يثبت اجتيازه مراجعة واختبارات مقبولة. |
| `Verified` | مراجعة المطابقة واختبارات مناسبة منفذة بنتائج موثقة وتغطي القواعد والحالات السلبية والتزامن/الحدود عند انطباقها. |
| `Deferred` | معتمد للتأجيل، ولا يقاس كتطبيق ناقص ضمن الإصدار الحالي. |
| `Blocked` | تعذر التحقق بسبب تبعية/تعارض مسجل؛ يلزم تسجيل السبب. |

يجب أن تتضمن الأدلة المناسبة: endpoint وservice المستخدمان فعلياً، جداول/قيود/indexes/migration عند انطباقها، واختبارات نجاح ورفض وصلاحيات وخصوصية وتزامن وحدود زمنية وإعادة المحاولة. يسجل أمر الاختبار والبيئة والنتيجة والأعداد. اختبارات قاعدة البيانات لا توجه إلى قاعدة تطوير؛ تستخدم البيئة المعزولة المحددة في CONTRIBUTING. لا يعتبر وجود تعريف أو اختبار غير منفذ إثباتاً.

حالة As-Is التفصيلية لقرارات BE-REVIEW-01..05 وPWA-UPDATE-01 محفوظة في [مراجعة الهوية وUserManagement](identity-usermanagement-decisions-review.md). أما قرارات Administration وUserManagement فمصفوفاتها في المواصفات المتخصصة ويجب تحديثها بنتائج تحقق فعلية قبل تعيين Verified. هذا التحديث لم يشغل اختبارات؛ لذلك لا يعلن أي قرار جديد Verified أو Closed.

<a id="master-canonical-26-14"></a>
### 26.14 سجل القرار والإصدارات

| التاريخ/الإصدار | التغيير | الحالة |
|---|---|---|
| `2.0` — 2026-12-04 | إضافة فهرس هرمي موحد لـ Identity/UserManagement/Administration، ومصفوفة دمج المصادر، وتوحيد القواعد والملكية والتعارضات ومعيار إثبات التطبيق؛ دون حذف المصادر أو تعديل الشفرة. | توثيق فقط؛ لا اعتماد منتج جديد. |
| `2.1` — 2026-12-04 | إضافة مدخل الفهرس وسيناريو `IndividualMerchant Lifecycle`، وتوثيق القرارات المعتمدة `MERCHANT-LIFECYCLE-01..15` وحالات التحقق والحقول المستخرجة والإشعارات وحدود الأدوار والمسائل المفتوحة. | `Approved — Implementation Pending`؛ توثيق فقط، دون تعديل كود أو قاعدة بيانات. |
| `2.2` — 2026-12-04 | توحيد سياسة المسودات وطلبات التعديل وسيناريوهات المستخدمين الخمسة؛ توثيق تخصص المراجعين وطوابير العرض وسجل المراجعة؛ إنشاء قسم مركز الإشعارات في الوثيقة التجميعية السابقة؛ وتحديث صلاحية `ForceReleaseClaim` إلى `Admin` و`SuperAdmin` مع بقاء بقية تجاوزات `DEC-ADM-006` محصورة بـ`SuperAdmin`. | `Approved — Implementation Pending`؛ توثيق فقط وفق قرارات المالك، دون تعديل كود أو قاعدة بيانات. |
| `2.3` — 2026-12-05 | إضافة [دورة حياة السائق المستقل](driver-lifecycle-decisions.md#independent-driver-lifecycle) بالقرارات `DRIVER-LIFECYCLE-01..33`، والجداول، والمراجعة والصلاحيات والحالات والتعديلات والإشعارات والتعارضات المتجاوزة والمسائل المفتوحة. | `Approved — Implementation Pending`؛ توثيق فقط وفق قرارات المالك، دون تعديل كود أو قاعدة بيانات. |
| `2.4` — 2026-12-05 | إضافة القرار `DRIVER-LIFECYCLE-34` لاحتساب الجرار المستقل ومجموعة الجرار/المقطورة والمركبات الأخرى المؤهلة؛ تحديث بوابة الاعتماد وفقدان آخر عنصر مؤهل وفهرس القرارات، وإغلاق `DR-OPEN-04`. | `Approved — Implementation Pending`؛ توثيق فقط وفق قرار المالك، دون تعديل كود أو قاعدة بيانات. |
| `2.5` — 2026-12-05 | إضافة سيناريو طلب السائق الانضمام إلى شركة باستخدام `CompanyCode` والقرارات `COMPANY-DRIVER-JOIN-01..07`؛ قصر بوابة `Approved` على هذا المسار، وتوثيق بيانات الملخص وحدود الرفض والتزامن وإلغاء الارتباط والمسائل المفتوحة. أبقيت دعوة الشركة في `AD-043` معتمدة ومستقلة، وأبقيت تسجيل الشركة للسائق نيابة عنها `OPEN`. | `Approved — Implementation Pending`؛ توثيق فقط وفق القرارات الوظيفية للمالك، دون تعديل كود أو قاعدة بيانات. |

القرارات الجديدة أو التوسعات التي تتطلب موافقة لا تضاف إلى جدول القرارات المعتمدة. تعرض في [تقرير المراجعة المستقل](identity-usermanagement-master-review-open-decisions.md)، مع المصادر والبدائل والتوصية والأثر ومعايير القبول المقترحة.



## 27. FEAT-ADM-001 — تسوية قرارات حسابات الإدارة

### 27.1 التصميم الحاكم

- المرجع الوظيفي الموحد: [FEAT-ADM-001/الميزة.md](../../../features/ADMINISTRATION/FEAT-ADM-001/الميزة.md)، ويضم القرارات `ADM-001-DEC-01..20`.
- المرجع التقني: [خطة قاعدة البيانات](../../../features/ADMINISTRATION/FEAT-ADM-001/DATABASE-IMPLEMENTATION-PLAN.md).
- التصميم المستهدف خمسة جداول فقط: `identity.admin_accounts`, `identity.admin_bootstrap_state`, `identity.admin_sessions`, `identity.admin_refresh_tokens`, `administration.admin_employees`.
- ألغي جدول `administration.admin_employee_role_assignments` من التصميم السابق؛ الدور والتخصص محفوظان في `admin_employees`. لا ينشأ جدول سادس أو جدول صلاحيات فردية.
- يحل التصميم الحالي محل خطة قاعدة البيانات السابقة ذات الستة جداول؛ لا تستخدم الخطة القديمة مرجعاً للتنفيذ.

### 27.2 التعارض المعماري والمعالجة

كان `AD-014` و`AD-030` يقرران فصل الملكية والمعاملات المحلية المستقلة كقاعدة عامة. لا يغير ADM-001 ملكية Identity أو Administration، لكنه يحتاج ذرية إنشاء حساب الدخول وسجل الموظف في PostgreSQL واحدة. حسم هذا التداخل بالاستثناء المحدود `AD-055`: معاملة منسقة واحدة عبر المخططين من خلال routines مقيدة، دون Distributed Transaction أو تعميم أو منح DML مباشر للخدمات.

### 27.3 توضيح ADM-001-DEC-24

أُقر توضيح معنى `AdminRevoked` ضمن القيم الخمس القائمة في `ADM-001-DEC-24`: يعني إنهاءً قسريًا للجلسة من جهة النظام أو الإدارة، ولا يشترط أن يكون الإنهاء إجراءً يدويًا. لذلك يستخدم عند تعطيل الموظف أو تغيير دوره أو كلمة مروره أو اكتشاف إعادة استخدام Refresh Token. تبقى القيم الخمس وأسماؤها كما هي؛ لا تضاف رموز `role_changed` أو `password_reset` أو `refresh_token_reuse` أو غيرها. يرد هذا التوضيح أيضًا في [المرجع الوظيفي للميزة](../../../features/ADMINISTRATION/FEAT-ADM-001/الميزة.md) و[الخطة التقنية](../../../features/ADMINISTRATION/FEAT-ADM-001/DATABASE-IMPLEMENTATION-PLAN.md)، ولا ينشئ رقم قرار جديدًا.

### 27.4 حالة التنفيذ

القرارات والتصميم معتمدان. ترحيلا SQL-first لـ ADM-001 مطبقان على قاعدة التطوير المحلية `hamoola_dev`، بعدد 7 سجلات في Identity و9 في Administration؛ ولم تعدل DbContexts أو Snapshots أو الترحيلات السابقة. لم تنفذ routines أو خدمات الميزة أو واجهاتها أو الاختبارات الكاملة، ولا يعني هذا التحقق اكتمال الميزة أو نشرها.
