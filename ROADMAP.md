# خارطة الطريق الموحّدة — منصة حمولة (`ROADMAP.md`)

> **المرجع المركزي الواحد للمراحل والمهام.**
> **نقطة التوقف الحالية:** انظر [`PROGRESS.md`](./PROGRESS.md).
> **سجل القرارات المعتمدة:** `Hamoula-Load-Lifecycle/01-كتاب-دورة-حياة-الحمولة/سجل-القرارات-الوظيفية-والمعمارية.md` (`DEC-PROD-001` حتى `DEC-PROD-028`).
> **قاموس المصطلحات:** `Hamoula-Load-Lifecycle/03-تحليل-المنصة/قاموس-المصطلحات-الوظيفية-وتجربة-المستخدم.md` و[`.agent/skills/hamoola-ui-design-system/references/ux-writing-glossary.md`](./.agent/skills/hamoola-ui-design-system/references/ux-writing-glossary.md).
> **قاعدة استئناف العمل:** [`.agent/rules/20-planning-and-resume-continuity.md`](./.agent/rules/20-planning-and-resume-continuity.md) (`Rule 20`).

---

## حالات المهام المعتمدة

* `مخطط لها` — محددة في الخارطة ولم يُعتمد بدء تنفيذها بعد.
* `معتمدة للتنفيذ` — فوّض مالك المنتج بدء تنفيذها.
* `قيد التنفيذ` — يجري تنفيذها حالياً.
* `بانتظار المراجعة` — نُفذت واجتازت التحقق ورُفعت بانتظار اعتماد مالك المنتج *(لا تُعد `مكتملة ومعتمدة` لمجرد `Push` أو نجاح الاختبارات)*.
* `مكتملة ومعتمدة` — راجعها مالك المنتج واعتمدها نهائياً.
* `متوقفة / مؤجلة` — معلقة بقرار صريح أو اعتمادية خارجية (`R2/R3` أو مواءمة شهاب).

---

## قاعدة معالجة المخاطر الحرجة (`P0`) بين `R1` و`R2`

* **فحص المرفقات التقني والأمني:**
  * **الحد الأدنى الإلزامي قبل الاعتماد (`R1` — المهمة `1B`):** فحص magic bytes + امتداد/MIME، إعادة تسمية `UUID` خارج `wwwroot`، تجريد `EXIF` عبر `ImageMetadataStripper` (مع حفظ توجيه `Orientation` و`APP14` و`Fail-Closed`)، ترويسات `Content-Disposition` و`X-Content-Type-Options: nosniff`، منع إعادة تحويل `Quarantined` إلى `Clean` عند النسخ، فحص `LegalHoldActive` خادمياً عند العزل والتعديل، وفرض `VisibleToIndividualShipper` في API والواجهة.
  * **بند أمني مستقل قبل `Go-Live` (مفصول عن `1A/1B` — `Finance` و`Execution`):**
    * **`Finance` (`TransferReceiptStorageService` + `FinanceWalletEndpoints`):** تمرير إيصالات التحويل البنكي عبر `ImageMetadataStripper.TryStripLossless` وإضافة ترويسات `Content-Disposition` و`X-Content-Type-Options: nosniff`.
    * **`Execution` (`TripExecutionService` + `PostClosureClaimsService` + `ExecutionEndpoints`):** إضافة `X-Content-Type-Options: nosniff` (عبر Middleware عام أو Endpoints)، ومراجعة **الغرض الوظيفي لـ `SHA-256`** (هل تمثل الملف الأصلي المرفوع أم الملف المعالج والمحفوظ على القرص بعد `ImageMetadataStripper`!) مع الحفاظ التام على سلامة الأدلة والبيانات التاريخية.
  * **المرحلة المتقدمة (`R2` — المهمة `4E`):** فحص الفيروسات الخارجي (`ClamAV` / `CDR`) يُفعَّل قبل التوسع العام غير المضبوط للمرفقات وبموافقة `Rule 07`.
* **المطابقة ومنع `Overbooking` (`DEC-PROD-008`):**
  * **الحد الأدنى قبل `Go-Live` (`R1` — المهمة `1E`):** فحص تداخل النوافذ الزمنية على `execution.capacity_commitments` (`409`).
  * **التكامل الكامل مع الأسطول (`R2` — المهمة `4B`):** الربط مع `transport_resources.*` بعد مواءمة شهاب.

---

## المرحلة 0 — توثيق القرارات وتنظيم الاستمرارية

* **`0A` — توحيد القرارات، خارطة الطريق الموحّدة، و`Rule 20`**
  * **الأولوية:** `P0` (حوكمة واستمرارية) | **الحالة:** `مكتملة ومعتمدة` *(اعتمدها مالك المنتج في `2027-01-01`)*
  * **النطاق:** توثيق `DEC-PROD-024..028` وحسم القرارات الثلاثة (النشر المتعدد التتابعي في `2C` وتأجيل `Visual Grouping` إلى `R2`، مصطلحَي `عدد الشاحنات المطلوبة` و`عدد الحمولات` وحظر `نقلة`/`نقلات` وتوحيد المعالج الخماسي، ونقل `/saved-locations` لـ`PartnerWeb` إلى `3C`)، تصحيح ترقيم الإشارات القديمة في المستودع المرجعي ومواءمة مواصفة `PH01` الكاملة، اعتماد `ROADMAP.md` كمرجع مركزي وحيد (مع `3E`/`3F`/`3G`)، وإضافة `Rule 20` وتحديث `PROGRESS.md` وقاموس المصطلحات و`financial-and-privacy-ux.md`.
  * **معيار القبول:** تطابق جميع المعرفات والروابط دون تكرار، نظافة `git diff`، ورفع `Commit` مستقل لكل مستودع.

---

## المرحلة 1 — حواجز الخصوصية والأمان والسلامة والعقود الحرجة (`P0`)

* **`1A` — خصوصية مقترحات المواقع ودقة `مواقعي المحفوظة` (`DEC-PROD-024`, `DEC-PROD-028`)**
  * **الأولوية:** `P0` | **الحالة:** `مكتملة ومعتمدة` *(اعتمدها مالك المنتج في `2027-01-01` — `hamoola-for-me:track/mustafa @ a789a47`، هجرة `20270101_0210_mustafa_location_privacy_and_precision.sql`)*
  * **الهدف:** منع تسريب إحداثيات العناوين الخاصة والمواقع المؤقتة إلى `administration.custom_location_suggestions` والدليل العام، وضمان عدم حفظ إحداثيات مركز المدينة/المرفق تلقائياً كـ`ExactPin` أو كشف موقع غير مؤكد على أنه بوابة مستودع.
  * **النطاق:** `TransportRequests` (`LoadLocation`، `PublishLoadService`، `LoadDraftsService`، `BulkLoadCreationService`، `ShipperSavedLocation`، `ShipperSavedLocationsService`) + `Administration` (`CustomLocationSuggestionIngestionService`، `CustomLocationSuggestionsService`) + `ShipperWeb` (`StopLocationFields`، `DraftStopEditorCard`، `SavedLocationEditorModal`، `SavedLocationsPage`، `LoadDraftWorkspacePage`) + `AdminWeb` (`CustomLocationSuggestionsTable`).
  * **يشمل:** (1) تمرير الاسم والتبعية الإدارية فقط دون إحداثيات المستودع/المنزل/النقطة الخاصة إلا بإشارة صريحة مستقلة لموقع عام؛ (2) معالجة `IsOtherOption` لمنع `dead-letter` في الـ Outbox؛ (3) عدم إسقاط مقترح الحي عند غياب المدينة؛ (4) إيقاف رفع `CatalogVersions` في `Merge`/`Archive`/`Reopen` ما لم تتغير بيانات الدليل المنشور فعلياً؛ (5) منع حفظ `city/hub center` تلقائياً كـ`ExactPin` (استخدام `CityCenterApprox`/`HubCenter` حتى يؤكد المستخدم الدبوس)؛ (6) فرض التبعية الجغرافية الكاملة وتوافق الموقع الافتراضي مع غرضه خادمياً؛ (7) إيقاف اختيار أول موقع محفوظ تلقائياً كـ«مسار افتراضي».
  * **معيار القبول:** اختبارات وحدة وتكامل تثبت: (1) الاختبار الإيجابي لمقترح موقع عام بإحداثيات مستقلة صريحة؛ (2) عدم تسرب أي إحداثيات خاصة أو مؤقتة عند الإنشاء والنسخ والنشر وإعادة النشر والإنشاء المتعدد؛ (3) عدم إسقاط مقترح الحي عند غياب المدينة (`CityId == null`) ومعالجة `IsOtherOption`؛ (4) عدم رفع `CatalogVersions` عند `Merge`/`Archive`/`Reopen` بلا تغيير فعلي في الدليل المنشور؛ (5) عدم تحويل `CityCenterApprox`/`HubCenter` إلى `ExactPin` تلقائياً؛ (6) فرض التبعية الجغرافية الكاملة ورفض `DefaultPickup` لموقع `Dropoff` خادمياً؛ (7) توثيق خطة اكتشاف المواقع القديمة التي قد تكون حُفظت بـ`ExactPin` خاطئ دون تعديل تلقائي غير موثوق.

* **`1B` — أمان المرفقات وخصوصية مقترحات الأصناف وصلاحيات الفردي/التجاري (`DEC-PROD-026`, `DEC-PROD-028`)**
  * **الأولوية:** `P0` | **الحالة:** `بانتظار المراجعة` *(استُكملت تصحيحات `9dafe82` و`d08e3af` و`17cb0eb` و`7252f78`: اختبار تكامل PostgreSQL فعلي كامل لدورة `CustomLocationSuggestionIngestionService -> LoadDraftsService -> PublishLoadService -> TransportRequestsOutboxDispatcher -> RepublishAsync`، إصلاح إيقاف التحميل الدوار ومنع فتح `Lightbox` على الصور والوثائق المعزولة/قيد الفحص في `ShipperWeb` مع اختبار انحدار، والتحقق الحي المعزول `L4` لـ `ShipperWeb` (`CityCenterApprox`/`HubCenter`، رفع/عزل) و`PartnerWeb` (`/outbound-loads` `200`، تحذير `OTHER`، معاينة بترويسات `nosniff` + `Content-Disposition`، `Quarantined`، `LegalHold`)؛ المتبقي: اختبار `OTHER` حفظ اسم الوثيقة حيّاً وعرض `customDocumentTypeName` على بطاقة `PartnerWeb`، لقطات `AdminWeb` الترقية/الدمج بعد انتهاء تقييد `OTP` لـ `771000001`، فحص `SHIPPER_INDIVIDUAL` حيّاً عند توفر حساب بذور، وعائق شهاب المستقل في `Verification`)*
  * **النطاق:** `LoadAttachmentsService`، `LocalLoadAttachmentStorage`، `TransportRequestsEndpoints`، `LoadDraftsService`، `BulkLoadCreationService`، `TransportLoadOperationsGateway`، `DocumentRequirementRuleEvaluator`، `CargoItemSuggestionsService`، `PublicCargoCatalogEndpoints`، `documentRulesEvaluator.ts`، `LoadDraftWorkspacePage`، و`OutboundStepAttachments`.
  * **يشمل:** منع إعادة `Quarantined -> Clean` عند نسخ المسودة/الدفعة، ربط `ImageMetadataStripper` لتجريد `EXIF` من صور البضاعة، إضافة ترويسات `Content-Disposition` و`X-Content-Type-Options: nosniff`، فحص `LegalHoldActive` خادمياً عند العزل، فرض `VisibleToIndividualShipper` في API ومقيّم الواجهة، مطابقة حالة `Uploaded && Clean`، إصلاح قبول `webp` والحدود الثابتة (`6`/`5`) في `OutboundStepAttachments`؛ **وإغلاق تسريبات مقترحات الأصناف:** منع كشف `AdminResolutionNote`/`LastClarificationReply`/`ShortDescription` للمتابعين في `ToMyDto` و`NotifySuggestionStakeholdersAsync`، ومنع كشف `AdminResolutionNote` لغير المصادق عليهم في `CheckDuplicateAsync`، وفصل الملاحظة الإدارية الداخلية عن الرد الموجه للمستخدم.
  * **معيار القبول:** رفض رفع وثيقة تجارية لحساب فردي (`403`)، بقاء الملف المعزول معزولاً/مستبعداً عند النسخ، خلو الصور من `EXIF GPS`، وجود الترويسات الأمنية، عدم ظهور ردود المالك أو ملاحظات الإدارة الخاصة للمتابعين أو لغير المصادق عليهم.

* **`1C` — رفع الوثائق بعد النشر + الحاجز الخادمي قبل `InTransit` + حواجز السلامة الحرجة (`DEC-PROD-026`, `DEC-PROD-028`)**
  * **الأولوية:** `P0` | **الحالة:** `مخطط لها` | **الاعتمادية:** `1B`
  * **النطاق:** `TransportRequests` + `Execution` + `Administration` (`SafetyReviewService`، `CargoItemSuggestionsService`، `DocumentRequirementRulesService`، `DocumentTypesService`) + `ShipperWeb` + `PartnerWeb` + `AdminWeb` + هجرة `Rule 18`.
  * **يشمل:** فتح مسار خاضع للصلاحية لرفع/استبدال وثائق `RequiredBeforeDispatch` بعد النشر/الإسناد، فرض تحقق خادمي فعلي للوثائق قبل الانتقال إلى `InTransit` (بدل الاعتماد على `RouteDocumentsReady` فقط)، استبدال الحذف الفيزيائي لقواعد الوثائق بتعطيل/أرشفة مع `oldValues` في `AuditLog`، تحذير الإدارة قبل تعطيل نوع وثيقة نشط، وحفظ لقطة للقواعد عند النشر؛ **وحواجز السلامة الحرجة (`DEC-PROD-028`):** تفعيل صلاحية `safety.dg_review.manage` بدل `GeographyAccessGuard` العام، منع اعتماد/دمج/رفض المقترح أثناء وجود مراجعة سلامة مفتوحة، منع تعديل قرار سلامة مغلق دون إعادة فتح صريحة، فصل حالة `SafetyApproved` عن `Pending` مع إشعار المعنيين، إعادة توجيه رد الشاحن إلى مراجع السلامة، حفظ لقطة تقنية في `safety_review_events`، وإصلاح عداد/فلتر `NeedsInfo`. **التنبيه وحده لا يكفي عند ثبوت أن البضاعة غير مدعومة أو تستلزم مراجعة سلامة إلزامية:** يُفرض المنع خادمياً عند المرحلة المناسبة، ويُمنع التجاوز عبر الوصف الحر مع `itemTypeOtherOption` (`cargoItemTypeId = null`)، ويُشترط توثيق نتيجة تقييم السلامة ومبرراتها واستكمال البيانات الفنية والمستندات بحسب انطباقها، مع إبقاء فئة `CHEMICALS` مغلقة (`DEC-PROD-025`).
  * **معيار القبول:** نجاح رفع `GATE_PASS`/`DO` بعد الإسناد، منع `InTransit` عند نقص وثيقة `RequiredBeforeDispatch`، رفض قرار السلامة لغير حاملي `safety.dg_review.manage`، ومنع اعتماد مقترح بمراجعة سلامة مفتوحة أو تعديل قرار مغلق بلا إعادة فتح، وفرض المنع الخادمي مع توثيق نتيجة ومبررات التقييم ومنع التجاوز عبر الوصف الحر.

* **`1D` — جمهور `PartnerWeb Outbound`، عزل `LoadSource`، وذرية/سلامة الإنشاء المتعدد (`DEC-PROD-004`, `DEC-PROD-025`, `DEC-PROD-028`)**
  * **الأولوية:** `P0` | **الحالة:** `مخطط لها`
  * **النطاق:** `PartnerWeb` (`OutboundLoadEditorPage.tsx`، `OutboundLoadDetailPage.tsx`، `outboundLoads.types.ts`) + `TransportRequests` (`BulkLoadCreationService.cs`، `LoadDraftsService.cs`، `PublishLoadService.cs`، `LoadAttachmentsService.cs`) + `Marketplace` (`PostGisMarketplaceSearchQuery.cs`) + `ShipperWeb` (`BulkLoadCreationPage.tsx` إصلاح التجاوز والحفظ الفوري فقط حتى التوحيد في `3G`).
  * **يشمل:** تغيير `audience` في `PartnerWeb Outbound` إلى `IndependentDriversOnly` وفق `PH02-F03` وسياسة DB دون فتح إعادة إسناد لشركات نقل أخرى؛ إضافة حارس الدور (`PartnerDispatcher` ↔ `Outbound` / `ShipperOwner` ↔ `ShipperLoad`) في `BulkLoadCreationService` و`EnsureOwnerAuthorized` و`DuplicateDraftAsync` و`PublishLoadService` و`LoadAttachmentsService`؛ سد ثغرة إظهار الحمولة الصادرة لصاحبها في `GetPublishedLoadDetailsAsync`؛ استبدال حلقة `for` غير الذرية (وإصلاح تجاهل `truckCount > 1` عند «حفظ ونشر»!) بمسار `BulkLoadCreationService` الذري؛ **وإصلاح سلامة الدفعات:** منع `الشاحن العادي` من الإنشاء المتعدد خادمياً، فرض `MaxActiveDraftsPerOwner`، **رفض تجاوز `maxBulkLoadsPerBatch` صراحةً دون قصّ المتبقي في الحمولة الأخيرة (`1000 ÷ 25 = 40 > 30`)**، إيقاف نسخ `DeclaredCargoValue` والأصناف حرفياً لكل حمولة، وإصلاح إسقاط `selectedOriginSaved` في `BulkLoadCreationPage`.
  * **معيار القبول:** نجاح نشر حمولة صادرة دون `PolicyOptionNotAllowed`، إنشاء عدة حمولات صادرة ذرياً عبر `BulkLoadCreationService` (بما فيها «حفظ ونشر»)، رفض `Individual` للإنشاء المتعدد (`403`)، ورفض `1000 ÷ 25` مع سقف `30` دون إنشاء حمولة بـ `275` طناً.

* **`1E` — حارس تعارض الرحلات ومنع `Overbooking` (`DEC-PROD-008` — `C-Lite`)**
  * **الأولوية:** `P0` | **الحالة:** `مخطط لها` | **الاعتمادية:** `1D` *(متوافق مع عقود `Execution` الحالية ولا يعدل وحدات شهاب)*
  * **النطاق:** `AwardingService`، `TripExecutionService.AssignDriverAndVehicleAsync`، و`execution.capacity_commitments`.
  * **يشمل:** التحقق الخادمي من تداخل النوافذ الزمنية للمركبة/السائق عند الإسناد والتكليف (`409 Conflict`) — بما يشمل الحمولات المتعددة والسائق المستقل ذي الشاحنات المتعددة — دون قفل المركبة وقت تقديم العرض.
  * **معيار القبول:** اختبار تزامن/تداخل يرفض تأكيد التزامين متعارضين على نفس المركبة أو السائق ويحفظ الالتزام الأول سليماً.

---

## المرحلة 2 — المصطلحات، الزمن، التسعير والمال، والبحث المكاني (`P0/P1`)

* **`2A` — توحيد المصطلحات العربية بالكامل (`DEC-PROD-023`, `DEC-PROD-027`, `DEC-PROD-028`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها`
  * **النطاق:** `AdminWeb`، `ShipperWeb`، `PartnerWeb` (ملفات `i18n` بما فيها `savedLocations.json` + النصوص الـ 6 الثابتة في `ShipperWeb`) + `TransportRequestsResource.ar.resx` + `dev-seed-wave1` + هجرة `Rule 18` لتنظيف وصف `pricing_mode_policies` من لفظ «الترسية» + تصحيح نص وصول `FleetDriver` للمرفقات ليتطابق مع الواقع الحالي.
  * **معيار القبول:** `0` ظهور لـ «الترسية» / «الكفالة التشغيلية» / «الضمان المالي» / «نقلة» / «نقلات» في النصوص الموجهة للمستخدم عبر البوابات الثلاث وملفات الموارد وقاعدة البيانات.

* **`2B` — المناطق الزمنية (`UTC + IANA`) والمواعيد الفردية والمتعددة (`DEC-PROD-021`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها`
  * **النطاق:** أدوات عرض/إدخال التوقيت في البوابات الثلاث (`Intl.DateTimeFormat` بلا حزم جديدة، إعادة تسمية `formatUtcTimestamp` المضللة)، `operatingHoursCheck.ts`، و`PickupSchedulePicker.tsx`.
  * **يشمل:** استخدام `site.timeZoneId` الفعلي بدل توقيت المتصفح/`UTC` المباشر، إضافة خيار «في أقرب وقت»، إخفاء الفترات المنتهية، توضيح `AllDay` (`06–18` مقابل ساعات العمل/24 ساعة)، معالجة عبور منتصف الليل، الربط بالمهل الزمنية من `system_settings`، والترتيب الزمني بين المحطات ودعم المواعيد الموحدة/الموزعة/الفردية للدفعات.
  * **معيار القبول:** اختبارات وحدة لحالتي `Asia/Aden` ↔ `Asia/Dubai` وفحص ساعات العمل المحلية دون تحذير كاذب.

* **`2C` — وضوح الرسوم والتسعير، تفعيل `PublishPreHold`، والنشر المتعدد التتابعي (`DEC-PROD-002`, `DEC-PROD-020`, `DEC-PROD-028`)**
  * **الأولوية:** `P0` مالياً قبل `Go-Live` | **الحالة:** `مخطط لها`
  * **النطاق:** `LoadDraftWorkspacePage.tsx`، `SchedulePricingStep.tsx`، `useLoadDraftWorkspace.ts` / `shipperIndexedDb.ts`، وإعداد `require_pre_hold_on_instant_book_publish` في DB.
  * **يشمل:** استبدال fallback `?? 0` الصامت للعمولة بحالة تحميل/تعذر جلب صريحة، عرض طريقتي الأجرة في بطاقتين مع حقل «أجرة النقل المقترحة (اختياري)»، حفظ `audience` و`selectedPickupFacility` عند التحديث، تفعيل `require_pre_hold_on_instant_book_publish = true` والتحقق المالي الشامل لـ `PublishPreHold` في **`FixedPriceInstantBook` فقط**، والتحقق من **عدم حدوث أي حجز مبكر للأجرة المقترحة عند نشر `OpenBidding`** (يُحجز عند قبول العرض فقط)؛ **وإتاحة النشر المتعدد التتابعي المستقل في `R1` (`DEC-PROD-028`):** نشر حمولة واحدة أو الحمولات المحددة أو جميع الحمولات الجاهزة، مراجعة إجمالي الأجرة والعمولات والحجز المطلوب قبل التأكيد، تنفيذ مستقل لكل حمولة مع بيان النجاح والفشل الجزئي، إعادة محاولة الحمولات المتعثرة وحدها دون تكرار النشر أو الحجز المالي، مع الفصل الصارم بين ذرية إنشاء المسودات والنشر التتابعي المستقل *(ويبقى التجميع البصري في السوق العام `DEC-PROD-005` مؤجلاً إلى `R2`)*.
  * **معيار القبول:** عدم ظهور `0%` عند فشل جلب الحوكمة، نجاح دورة `PublishPreHold` والترقية والإفكاك دون خصم مزدوج، صفر حجز مبكر عند نشر `OpenBidding`، ونجاح نشر `4` حمولات (نجاح `3` / فشل `1`) مع إعادة محاولة المتعثرة وحدها دون تكرار النشر أو الحجز.

* **`2D` — إصلاح البحث المكاني `PostGIS` والمرافق وفلتر الفردي/المتعدد (`DEC-PROD-019`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها`
  * **النطاق:** `PostGisMarketplaceSearchQuery.cs`، عقود البحث في السوق، و`administration.system_settings`.
  * **يشمل:** استبدال `BETWEEN` بـ `ST_MakeEnvelope`/`&&` وإصلاح `ST_SetSRID(ST_MakePoint)` لتفعيل فهرس `ix_cities_center_point`، إصلاح فرز `pricePerKm` على المسافة الفعلية، إضافة `radiusHubId`، قراءة حدود النطاق من `system_settings`، تصفير صفَّي `public_estimated_duration_minutes` القديمين، والتهيئة الخادمية للبحث داخل السوق *(يبقى التجميع البصري في السوق العام مؤجلاً إلى `R2` وفق `DEC-PROD-005`)*.
  * **معيار القبول:** إثبات `EXPLAIN` لاستخدام فهرس `GIST`، ونجاح البحث حول مرفق معتمد ضمن حدود `P0-1A`.

---

## المرحلة 3 — إثراء الكتالوجات، السلامة، المواقع، إدارة الحمولات، وتوحيد الإنشاء المتعدد (`P1`)

* **`3A` — الوزن والحجم والمركبات ومسؤولية المناولة (`DEC-PROD-027`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها`
  * **النطاق:** `CargoWeightStep.tsx`، `Load.cs`، `VehicleHandlingStep.tsx`، `LoadDraftsService.cs`، `CargoItemTypesService.cs`، `handling_requirements` / `load_handling_requirements` + هجرة `Rule 18`.
  * **يشمل:** إصلاح تحويل الوحدة عند `enteredWeightValue == null` ومنع استبدال الحجم اليدوي تلقائياً، إظهار تنبيه قبل إزالة شرط مناولة عند تغيير الشاحنة، فرض `IsActiveTruckSpecAsync` (حتى مع `truckTypeId == null`) والحرارة خادمياً، إضافة `provided_by` و`stop_role` لمسؤولية المناولة، استكمال «رافعة شوكية» و«عمال تحميل وتفريغ» والروابط الناقصة للهياكل/المقطورات، إظهار والبحث عن `aliases` (AR/EN) في `AdminWeb` ومزامنة `AliasEn`، وتوثيق DDL عمود `image_url` في هجرة `Rule 18`. *(تبقى `CHEMICALS` مغلقة وفق `DEC-PROD-025`.)*
  * **معيار القبول:** اختبارات وحدة/تكامل لحساب الوحدة والحجم والحرارة والتوافق ومسؤولية المناولة دون كسر الحمولات السابقة.

* **`3B` — فصل تبويبات إدارة الوثائق وتطوير القواعد الـ 8 (`DEC-PROD-026`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها` | **الاعتمادية:** `1C`
  * **النطاق:** `AdminWeb` (`CargoCatalogsPage` → فصل «أنواع الوثائق» / «متطلبات الوثائق» / «مراجعة وثائق الحمولات»)، `document_requirement_rules` + هجرة `Rule 18`.
  * **يشمل:** إضافة `scope_type` (`Any`/`DomesticOnly`/`CrossBorderOnly`) و`responsible_party` و`upload_phase` (لإخفاء `ECMR_WAYBILL` و`EPOD_RECEIPT` الصادرين آلياً من شاشة الرفع اليدوي)، فصل الشهادة الدوائية عن الزراعية، ربط إذن تسليم الحاوية بالحاويات فقط، وتحديث التسميات (`إيصال الوزن`، `متاح للشاحن الفردي`).
  * **معيار القبول:** نجاح تقييم رحلة محلية مقابل عبر حدودية دون طلب وثائق زائدة، ووضوح التبويبات الثلاثة في `AdminWeb`.

* **`3C` — اختصارات الخريطة + بحث `pg_trgm` + جودة البيانات + تجربة `مواقعي المحفوظة` (`DEC-PROD-017`, `DEC-PROD-019`, `DEC-PROD-028`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها` | **الاعتمادية:** `1A`
  * **النطاق:** `ShipperWeb` (`DraftStopEditorCard`، `useStopLocationResolver`، `StopPinMapCanvas`، `SavedLocationsPage`، `SavedLocationEditorModal`) + **`PartnerWeb` (شاشة إدارة `المواقع المحفوظة` `/saved-locations` المنقولة من `4E` وفق `DEC-PROD-028`)** + `Administration` (`PublicCatalogs`، `CitiesService`) + `ShipperSavedLocationsService` + هجرة `Rule 18`.
  * **يشمل:** اختصارات ذكية (موقعي ← المحفوظة ← الأخيرة ← القريبة)، تطبيع البحث العربي في العميل، كشف ترتيب `lng,lat`، رسائل انقطاع الإنترنت وفشل بلاطات الخريطة، بحث خادمي `pg_trgm` (`LIMIT 25`) + `ETag` على `/geography/sync`، تنظيف أسماء أحياء `SAUDI_MOMRAH` والأرقام الملتصقة بالأحساء، مواءمة `chk_*_data_source` و`geo_import_batches` و`geo_source_entity_mappings`، إثراء `cargo_item_aliases` بمرادفات يمنية وخليجية؛ **وتجربة `مواقعي المحفوظة`:** زر «استخدام في حمولة»، عبارة «استُخدم X مرة» بدل `×X`، شارات الدقة الثلاث، منتقي `Country/Region/District/Gate` في المحرر، نقل حد `100` موقع إلى `system_settings`، **وشاشة إدارة `المواقع المحفوظة` في `PartnerWeb` في `R1`** (الاستفادة من الخدمة والمكونات الحالية دون منظومة موازية، مع عزل حساب الشركة وصلاحيات الموظفين وإمكانية ربط الموقع بالعميل عند توفر البنية المناسبة دون تعقيد غير ضروري).
  * **معيار القبول:** انخفاض زمن البحث والبايلود، نجاح `304 Not Modified` مع `ETag`، اختفاء الأسماء المترجمة حرفياً، وعمل زر «استخدام في حمولة» وتغيير التبعية الجغرافية الكاملة، وعمل `/saved-locations` في `PartnerWeb` بعزل الشركة وصلاحيات الموظفين.

* **`3D` — ترقية تجربة رفع ومعاينة الملفات في الويب**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها`
  * **النطاق:** `LoadAttachmentsSection.tsx`، `useDraftAttachments.ts`، `OutboundStepAttachments.tsx`، `AttachmentLightboxModal.tsx`، و`CargoAttachmentGallery.tsx`.
  * **يشمل:** دعم `multiple` للرفع المتعدد، شريط التقدم وإعادة محاولة الملف الفاشل فقط، كشف انقطاع الاتصال، تحميل كسول للصور المصغرة (`loading="lazy"` / `IntersectionObserver`)، وإضافة التدوير والتحريك (`pan`) في `Lightbox`.
  * **معيار القبول:** رفع عدة صور دفعة واحدة بنجاح مع إعادة محاولة ملف فاشل واحد دون فقدان البقية، وعمل التدوير والتكبير والتحريك على الصور.

* **`3E` — تجربة إدارة `مقترحاتي للأصناف` و`مراجعة سلامة البضائع` (`DEC-PROD-028`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها` | **الاعتمادية:** `1B`, `1C`
  * **النطاق:** `MyCargoSuggestionsPage`، `SuggestCargoItemModal`، `CargoItemSuggestionsPanel`، `SafetyReviewQueuePage`، `SafetyReviewService`، و`CargoItemSuggestionsService`.
  * **يشمل:** فلاتر `مقترحاتي للأصناف` (`الكل`/`بانتظار ردي`/`قيد المراجعة`/`معتمدة`/`مغلقة`) وإظهار سبب طلب التوضيح مباشرة، إنفاذ مهلة الـ `30` يوماً خادمياً وقصر الاستئناف على المالك وعرض المهلة في النافذة، معالجة سباق `SubmitAsync` عند تعارض الفريد بإضافة المتابع، إظهار الحقول الفنية (`UN`/فئة الخطورة/مجموعة التعبئة) حسب النتيجة المختارة مع **النتائج الخمس** (`بضاعة عادية` / `تتطلب اشتراطات نقل خاصة` / `بضاعة خطرة` / `المعلومات غير كافية` / `غير مدعومة حالياً`)، **رفع ومعاينة وثيقة `SDS` فعلياً** بدل حقل النص، تعريب رموز الأحداث (`OPENED_FROM_SUGGESTION` / `DECISION_NEEDSINFO`...)، وتقييم صورة مرجعية اختيارية للمقترح وسجل مراسلات متعدد بدل حقل `LastClarificationReply` الوحيد.
  * **معيار القبول:** `0` رموز برمجية ظاهرة للمستخدم، نجاح رفع ومعاينة `SDS`، عمل مهلة `30` يوماً والفلاتر الخمسة في `مقترحاتي للأصناف`.

* **`3F` — توحيد إدارة المسودات والحمولات (`حمولاتي` و`حمولات العملاء`) (`DEC-PROD-028`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها` | **الاعتمادية:** `1D`, `2A`, `2C`
  * **النطاق:** `ShipperWeb` (`DraftsListPage`، `useDraftsList`، `ActiveLoadsPage`، `loadValidation.ts`) + `PartnerWeb` (`OutboundLoadsPage`، `OutboundLoadDetailPage`) + `TransportRequests` (`LoadDraftsService`).
  * **يشمل:** تجميع `ShipperWeb` تحت **`حمولاتي`** بتبويبات (`المسودات`/`المنشورة`/`قيد التنفيذ`/`المكتملة`/`الملغاة` مع إبراز `Suspended`/`Disputed` بوضوح)، احتساب `readyCount` و`readinessFilter` خادمياً على كامل النتائج (بدل الصفحة الحالية فقط!)، مواءمة `loadValidation.ts` مع قواعد النشر الخادمية الفعلية، تصدير `CSV` على كامل النتائج المفلترة، استخدام `pricingMode` الصريح بدل `isNegotiable`؛ وفي `PartnerWeb` **`حمولات العملاء`**: إزالة السقف المحلي (`100` سجل) والانتقال للترقيم والتصفية الخادميين، إضافة `Suspended`/`Disputed`، عرض شارة طريقة التسعير وربط زر «إغلاق استقبال العروض» وقبول العروض بـ`pricingMode` و`cycleStatus`، وإتاحة «إعادة النشر» والبحث والتصفية باسم العميل ومرجعه.
  * **معيار القبول:** دقة `readyCount` على >12 مسودة، وعرض/تصفية >100 حمولة عميل في `PartnerWeb` بدقة تامة وتطابق إجراءات كل طريقة تسعير.

* **`3G` — تجربة الحمولات متعددة الشاحنات الموحّدة في المعالج الخماسي (`DEC-PROD-004`, `DEC-PROD-028`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها` | **الاعتمادية:** `1D`, `2B`, `2C`, `3A`, `3F`
  * **النطاق:** `ShipperWeb` (`LoadDraftWorkspacePage` + جعل `BulkLoadCreationPage` اختصاراً رقيقاً لنفس النموذج والخدمة) + `PartnerWeb` (`OutboundLoadEditorPage`، `OutboundStepVehicleHandling`) + `حمولاتي` / `حمولات العملاء`.
  * **يشمل:** توحيد نموذج الإنشاء الفردي والمتعدد داخل الخطوات الخمس (المسار والمواقع المحفوظة، البضاعة + **`عدد الشاحنات المطلوبة`** للتنفيذ المتزامن و**`عدد الحمولات`** للمواعيد المتتابعة مع توضيح الفرق للمستخدم، الشاحنة والمناولة المشتركة، المواعيد الموحدة/الموزعة والأجرة لكل شاحنة والإجمالي، الصور والوثائق المشتركة/الخاصة)، **إبقاء `/loads/bulk-create` كاختصار يعيد استخدام النموذج والخدمة المشتركة إذا كانت له فائدة فعلية**، حذف كافة القيم الافتراضية التجريبية (`100`/`25`/`4`/`340000`/`08:00Z`)، فحص قابلية التجزئة (منع تقسيم معدة/قطعة واحدة)، توحيد سقف `maxBulkLoadsPerBatch` بدل `20` الثابت في `PartnerWeb`، وملخص متابعة `طلب النقل` داخل `حمولاتي` و`حمولات العملاء` مع استقلال الإسناد والتنفيذ والوثائق والتسوية والنزاع لكل حمولة.
  * **معيار القبول:** سيناريو `100 طن ÷ 4 شاحنات = 4 × 25 طن` كامل عبر الخطوات الخمس في `ShipperWeb` و`PartnerWeb` بمواقع محفوظة وحفظ مسودات ذري وملخص متابعة دقيق.

---

## المرحلة 4 — التوجيه والتكامل مع شهاب والتوسعات (`P2` — `R2/R3`)

* **`4A` — تجربة `Valhalla` المعزولة (`MIT` + `SRTM`) لطرق اليمن (`DEC-PROD-022`)**
  * **الأولوية:** `P2` | **الحالة:** `متوقفة / مؤجلة` *(تخضع لموافقة `Rule 07` قبل أي تنزيل)*
  * **النطاق:** `Spike` معزول على `10–15` مساراً يمنياً حقيقياً لمقارنة `costing: "truck"` ومدة القيادة والانحدار قبل أي قرار دمج إنتاجي.

* **`4B` — دمج `transport_resources.*` بعد مواءمة شهاب (`DEC-PROD-007`, `DEC-PROD-016`)**
  * **الأولوية:** `P2` | **الحالة:** `متوقفة / مؤجلة` *(تنتظر دمج ومواءمة شهاب)*
  * **النطاق:** `IFleetResourceReader` و`ProviderEligibilityGate` الفعليان، البحث بشاحنة محددة، شارة «N شاحنات متوافقة»، موقع تفريغ رحلة نشطة/قادمة، وصلاحية `FleetDriver` للمرفقات.

* **`4C` — بذور سلطنة عُمان (`OM`) بسكربت توليد مرفوع قابل لإعادة الإنتاج (`DEC-PROD-017`)**
  * **الأولوية:** `P2` | **الحالة:** `متوقفة / مؤجلة`
  * **النطاق:** سكربت توليد داخل المستودع + هجرة `Rule 18` للمحافظات والمدن والأحياء والمرافق والمنطقة الزمنية `Asia/Muscat` مع `geo_import_batches` و`geo_source_entity_mappings`.

* **`4D` — التوجيه الإنتاجي وحدود المدن (`DEC-PROD-018`, `DEC-PROD-022`)**
  * **الأولوية:** `P2` | **الحالة:** `متوقفة / مؤجلة` | **الاعتمادية:** `4A`
  * **النطاق:** دمج `Valhalla` الإنتاجي مع `exclude_polygons` لإغلاقات الطرق المؤقتة، وتقييم `cities.boundary_geom` وأدوات رسم النطاقات عند وجود حاجة تشغيلية فعلية.

* **`4E` — فحص الفيروسات الخارجي (`AV/CDR`) والتتبع الحي والتوسعات المؤجلة**
  * **الأولوية:** `P2` | **الحالة:** `متوقفة / مؤجلة` *(تخضع لموافقة `Rule 07` قبل أي تنزيل)*
  * **النطاق:** `ClamAV`/`CDR` للمرفقات، `Traccar` والسياج الجغرافي الآلي والمزامنة دون اتصال، دراسة إتاحة `CHEMICALS` للشاحن التجاري المؤهل بضوابط كاملة، `load_item_id` للصور الفردية، إصدارات الوثائق المتقدمة، التجميع البصري في السوق العام (`DEC-PROD-005` — `R2`)، `Single Fleet Contract / All-or-None` (`P3`)، ومساعد «اختر لي الشاحنة المناسبة».

---

## ملخص تغطية المحاور الشاملة (بدون تكرار)

* **الجغرافيا والمصادر والحدود والخصوصية (`P0-1A`):** منفذ في `8eb3174`/`cb08311` + يُستكمل في `1A`، `3C`، `4C`، `4D`.
* **المواقع العامة/الخاصة/المؤقتة ومقترحات المواقع ودقة `ExactPin`:** `1A` + `3C`.
* **الخرائط والاختصارات الذكية والبحث `pg_trgm` والمزامنة:** `3C`.
* **البحث الجغرافي والمرافق وخصوصية السوق:** `2D` *(المركبات والأسطول الكامل في `4B`)*.
* **الحمولات متعددة الشاحنات ومنع التعارض:** `1D` (سلامة وذرية) + `1E` (`C-Lite`) + `2C` (نشر تتابعي) + `3G` (المعالج الخماسي الموحد).
* **الأصناف والأوزان والأحجام والمركبات والمناولة:** `3A` + `3E` (`مقترحاتي للأصناف` و`مراجعة سلامة البضائع`).
* **الصور والوثائق وصلاحياتها وسلامتها:** `1B` + `1C` + `3B` + `3D` *(و`AV/CDR` في `4E`)*.
* **المناطق الزمنية والمواعيد المرنة:** `2B`.
* **التسعير والعمولات وحجز الأجرة والمصطلحات:** `2A` + `2C`.
* **توحيد إدارة الحمولات والمسودات (`ShipperWeb` و`PartnerWeb`):** `1D` + `3F`.
* **التوجيه وإغلاقات الطرق والتتبع والعمل دون اتصال:** `4A` + `4D` + `4E`.
