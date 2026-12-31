# خارطة الطريق الموحّدة — منصة حمولة (`ROADMAP.md`)

> **المرجع المركزي الواحد للمراحل والمهام.**
> **نقطة التوقف الحالية:** انظر [`PROGRESS.md`](./PROGRESS.md).
> **سجل القرارات المعتمدة:** `Hamoula-Load-Lifecycle/01-كتاب-دورة-حياة-الحمولة/سجل-القرارات-الوظيفية-والمعمارية.md` (`DEC-PROD-001` حتى `DEC-PROD-027`).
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
  * **الحد الأدنى الإلزامي قبل الاعتماد (`R1` — المهمة `1B`):** فحص magic bytes + امتداد/MIME، إعادة تسمية `UUID` خارج `wwwroot`، تجريد `EXIF` عبر `ImageMetadataStripper`، ترويسات `Content-Disposition` و`X-Content-Type-Options: nosniff`، منع إعادة تحويل `Quarantined` إلى `Clean` عند النسخ، فحص `LegalHoldActive` خادمياً عند العزل، وفرض `VisibleToIndividualShipper` في API والواجهة.
  * **المرحلة المتقدمة (`R2` — المهمة `4E`):** فحص الفيروسات الخارجي (`ClamAV` / `CDR`) يُفعَّل قبل التوسع العام غير المضبوط للمرفقات وبموافقة `Rule 07`.
* **المطابقة ومنع `Overbooking` (`DEC-PROD-008`):**
  * **الحد الأدنى قبل `Go-Live` (`R1` — المهمة `1E`):** فحص تداخل النوافذ الزمنية على `execution.capacity_commitments` (`409`).
  * **التكامل الكامل مع الأسطول (`R2` — المهمة `4B`):** الربط مع `transport_resources.*` بعد مواءمة شهاب.

---

## المرحلة 0 — توثيق القرارات وتنظيم الاستمرارية

* **`0A` — توحيد القرارات، خارطة الطريق الموحّدة، و`Rule 20`**
  * **الأولوية:** `P0` (حوكمة واستمرارية) | **الحالة:** `بانتظار المراجعة`
  * **النطاق:** توثيق `DEC-PROD-024..027` في المستودع المرجعي، إنشاء `ROADMAP.md` كمرجع مركزي وحيد، إضافة `Rule 20` وتحديث `GEMINI.md` و`AGENTS.md` و`PROGRESS.md` و`ux-writing-glossary.md`، وتنظيف لفظ «الترسية» المتبقي في قاموس المصطلحات.
  * **معيار القبول:** تطابق جميع المعرفات والروابط دون تكرار، نظافة `git diff`، ورفع `Commit` مستقل لكل مستودع.

---

## المرحلة 1 — حواجز الخصوصية والأمان والعقود الحرجة (`P0`)

* **`1A` — خصوصية إحداثيات مقترحات المواقع المخصصة (`DEC-PROD-024`)**
  * **الأولوية:** `P0` | **الحالة:** `مخطط لها`
  * **الهدف:** منع تسريب إحداثيات العناوين الخاصة والمواقع المؤقتة إلى `administration.custom_location_suggestions` والدليل العام عبر جميع مسارات النشر والنسخ والإنشاء، مع التحقق في الخادم لا الواجهة فقط.
  * **النطاق:** `TransportRequests` (`LoadLocation`، `PublishLoadService`، `LoadDraftsService`، `BulkLoadCreationService`) + `Administration` (`CustomLocationSuggestionIngestionService`، `CustomLocationSuggestionsService`) + `ShipperWeb` (`StopLocationFields`، `DraftStopEditorCard`) + `AdminWeb` (`CustomLocationSuggestionsTable`).
  * **يشمل:** (1) تمرير الاسم والتبعية الإدارية فقط دون إحداثيات المستودع/المنزل/النقطة الخاصة إلا بإشارة صريحة مستقلة لموقع عام؛ (2) معالجة `IsOtherOption` لمنع `dead-letter` في الـ Outbox؛ (3) عدم إسقاط مقترح الحي عند غياب المدينة؛ (4) إيقاف رفع `CatalogVersions` في `Merge`/`Archive`/`Reopen` ما لم تتغير بيانات الدليل المنشور فعلياً.
  * **معيار القبول:** اختبارات وحدة وتكامل تثبت عدم تسرب أي إحداثيات خاصة عند نشر أو نسخ حمولة بعناوين خاصة/مؤقتة، وعدم رفع نسخة الكتالوج عند الدمج/الأرشفة/إعادة الفتح، واختبار إيجابي لاقتراح موقع عام بإحداثيات مستقلة صريحة.

* **`1B` — أمان المرفقات وصلاحيات الفردي/التجاري (`DEC-PROD-026`)**
  * **الأولوية:** `P0` | **الحالة:** `مخطط لها`
  * **النطاق:** `LoadAttachmentsService`، `LocalLoadAttachmentStorage`، `TransportRequestsEndpoints`، `LoadDraftsService`، `BulkLoadCreationService`، `TransportLoadOperationsGateway`، `DocumentRequirementRuleEvaluator`، `documentRulesEvaluator.ts`، `LoadDraftWorkspacePage`، و`OutboundStepAttachments`.
  * **يشمل:** منع إعادة `Quarantined -> Clean` عند نسخ المسودة/الدفعة، ربط `ImageMetadataStripper` لتجريد `EXIF` من صور البضاعة، إضافة ترويسات `Content-Disposition` و`X-Content-Type-Options: nosniff`، فحص `LegalHoldActive` خادمياً عند العزل، فرض `VisibleToIndividualShipper` في API ومقيّم الواجهة، مطابقة حالة `Uploaded && Clean` في جاهزية الواجهة، وإصلاح قبول `webp` والحدود الثابتة (`6`/`5`) في `OutboundStepAttachments`.
  * **معيار القبول:** رفض رفع وثيقة تجارية لحساب فردي (`403`)، بقاء الملف المعزول معزولاً/مستبعداً عند النسخ، خلو الصور المرفوعة من `EXIF GPS`، وجود الترويسات الأمنية في استجابة `/content`، ومنع عزل ملف عليه `LegalHoldActive` من الخادم.

* **`1C` — رفع الوثائق بعد النشر + الحاجز الخادمي قبل `InTransit` + أرشفة القواعد (`DEC-PROD-026`)**
  * **الأولوية:** `P0` | **الحالة:** `مخطط لها` | **الاعتمادية:** `1B`
  * **النطاق:** `TransportRequests` + `Execution` + `Administration` + `ShipperWeb` + `PartnerWeb` + `AdminWeb` + هجرة `Rule 18` عند اللزوم.
  * **يشمل:** فتح مسار خاضع للصلاحية لرفع/استبدال وثائق `RequiredBeforeDispatch` بعد النشر/الإسناد، فرض تحقق خادمي فعلي للوثائق قبل الانتقال إلى `InTransit` في `TripExecutionService.AdvanceMilestoneAsync` (بدل الاعتماد على `RouteDocumentsReady` فقط)، استبدال الحذف الفيزيائي لقواعد الوثائق بتعطيل/أرشفة مع حفظ `oldValues` في `AuditLog`، تحذير الإدارة قبل تعطيل نوع وثيقة مرتبط بقواعد نشطة، وحفظ لقطة خفيفة للقواعد المنطبقة عند النشر.
  * **معيار القبول:** نجاح رفع `GATE_PASS`/`DO` بعد الإسناد، منع `InTransit` عند نقص وثيقة `RequiredBeforeDispatch`، وبقاء أثر القواعد التاريخي وسجل التدقيق عند التعطيل.

* **`1D` — إصلاح جمهور `PartnerWeb Outbound` وذرية الدفعات (`DEC-PROD-004`, `DEC-PROD-025`)**
  * **الأولوية:** `P0` | **الحالة:** `مخطط لها`
  * **النطاق:** `PartnerWeb` (`OutboundLoadEditorPage.tsx`، `OutboundLoadDetailPage.tsx`، `outboundLoads.types.ts`) + `TransportRequests` (`BulkLoadCreationService.cs`).
  * **يشمل:** تغيير `audience` الافتراضي/المرسل إلى `IndependentDriversOnly` وفق `PH02-F03` وسياسة DB دون فتح إعادة إسناد لشركات نقل أخرى، إضافة حارس `PartnerDispatcher` إلى `BulkLoadCreationService`، واستبدال حلقة `for` غير الذرية لـ `truckCount` بمسار الإنشاء الذري مع دعم سياسات التوزيع الحالية.
  * **معيار القبول:** نجاح نشر حمولة صادرة دون `PolicyOptionNotAllowed`، وإنشاء عدة نقلات صادرة ذرياً عبر `BulkLoadCreationService` مع منع التكرار.

* **`1E` — حارس تعارض الرحلات ومنع `Overbooking` (`DEC-PROD-008` — `C-Lite`)**
  * **الأولوية:** `P0` | **الحالة:** `مخطط لها` | **الاعتمادية:** `1D` *(متوافق مع عقود `Execution` الحالية ولا يعدل وحدات شهاب)*
  * **النطاق:** `AwardingService`، `TripExecutionService.AssignDriverAndVehicleAsync`، و`execution.capacity_commitments`.
  * **يشمل:** التحقق الخادمي من تداخل النوافذ الزمنية للمركبة/السائق عند الإسناد والتكليف (`409 Conflict`) دون قفل المركبة وقت تقديم العرض.
  * **معيار القبول:** اختبار تزامن/تداخل يرفض تأكيد التزامين متعارضين على نفس المركبة أو السائق ويحفظ الالتزام الأول سليماً.

---

## المرحلة 2 — المصطلحات، الزمن، التسعير والمال، والبحث المكاني (`P0/P1`)

* **`2A` — توحيد المصطلحات العربية بالكامل (`DEC-PROD-023`, `DEC-PROD-027`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها`
  * **النطاق:** `AdminWeb`، `ShipperWeb`، `PartnerWeb` (ملفات `i18n` + النصوص الـ 6 الثابتة في `ShipperWeb`) + هجرة `Rule 18` لتنظيف وصف `pricing_mode_policies` من لفظ «الترسية» + تصحيح نص وصول `FleetDriver` للمرفقات ليتطابق مع الواقع الحالي.
  * **معيار القبول:** `0` ظهور لـ «الترسية» / «الكفالة التشغيلية» / «الضمان المالي» في النصوص الموجهة للمستخدم عبر البوابات الثلاث وقاعدة البيانات.

* **`2B` — المناطق الزمنية (`UTC + IANA`) والمواعيد المرنة (`DEC-PROD-021`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها`
  * **النطاق:** أدوات عرض/إدخال التوقيت في البوابات الثلاث (`Intl.DateTimeFormat` بلا حزم جديدة، إعادة تسمية `formatUtcTimestamp` المضللة)، `operatingHoursCheck.ts`، و`PickupSchedulePicker.tsx`.
  * **يشمل:** استخدام `site.timeZoneId` الفعلي بدل توقيت المتصفح/`UTC` المباشر، إضافة خيار «في أقرب وقت»، إخفاء الفترات المنتهية، توضيح `AllDay` (`06–18` مقابل ساعات العمل/24 ساعة)، معالجة عبور منتصف الليل، والربط client/server بالمهل الزمنية من `system_settings`.
  * **معيار القبول:** اختبارات وحدة لحالتي `Asia/Aden` ↔ `Asia/Dubai` وفحص ساعات العمل المحلية دون تحذير كاذب.

* **`2C` — وضوح الرسوم والتسعير وتفعيل `PublishPreHold` (`DEC-PROD-002`, `DEC-PROD-020`)**
  * **الأولوية:** `P0` مالياً قبل `Go-Live` | **الحالة:** `مخطط لها`
  * **النطاق:** `LoadDraftWorkspacePage.tsx`، `SchedulePricingStep.tsx`، `useLoadDraftWorkspace.ts` / `shipperIndexedDb.ts`، وإعداد `require_pre_hold_on_instant_book_publish` في DB.
  * **يشمل:** استبدال fallback `?? 0` الصامت للعمولة بحالة تحميل/تعذر جلب صريحة، عرض طريقتي الأجرة في بطاقتين مع حقل «أجرة النقل المقترحة (اختياري)»، حفظ `audience` و`selectedPickupFacility` عند التحديث، ثم تفعيل `require_pre_hold_on_instant_book_publish = true` والتحقق المالي الشامل لـ `PublishPreHold` (`FixedPriceInstantBook` و`OpenBidding`).
  * **معيار القبول:** عدم ظهور `0%` عند فشل جلب الحوكمة، ونجاح دورة الحجز المسبق والترقية والإفكاك دون خصم مزدوج.

* **`2D` — إصلاح البحث المكاني `PostGIS` والمرافق (`DEC-PROD-019`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها`
  * **النطاق:** `PostGisMarketplaceSearchQuery.cs`، عقود البحث في السوق، و`administration.system_settings`.
  * **يشمل:** استبدال `BETWEEN` بـ `ST_MakeEnvelope`/`&&` وإصلاح `ST_SetSRID(ST_MakePoint)` لتفعيل فهرس `ix_cities_center_point`، إصلاح فرز `pricePerKm` على المسافة الفعلية، إضافة `radiusHubId`، قراءة حدود النطاق من `system_settings`، وتصفير صفَّي `public_estimated_duration_minutes` القديمين.
  * **معيار القبول:** إثبات `EXPLAIN` لاستخدام فهرس `GIST`، ونجاح البحث حول مرفق معتمد ضمن حدود `P0-1A`.

---

## المرحلة 3 — إثراء الكتالوجات وتجربة المعالج والإدارة والمرفقات (`P1`)

* **`3A` — الوزن والحجم والمركبات ومسؤولية المناولة (`DEC-PROD-027`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها`
  * **النطاق:** `CargoWeightStep.tsx`، `Load.cs`، `VehicleHandlingStep.tsx`، `LoadDraftsService.cs`، `handling_requirements` / `load_handling_requirements` + هجرة `Rule 18`.
  * **يشمل:** إصلاح تحويل الوحدة عند `enteredWeightValue == null` ومنع استبدال الحجم اليدوي تلقائياً، إظهار تنبيه قبل إزالة شرط مناولة عند تغيير الشاحنة، فرض `IsActiveTruckSpecAsync` (حتى مع `truckTypeId == null`) والحرارة خادمياً، إضافة `provided_by` و`stop_role` لمسؤولية المناولة، استكمال «رافعة شوكية» و«عمال تحميل وتفريغ» والروابط الناقصة للهياكل/المقطورات، وتوثيق DDL عمود `image_url` في هجرة `Rule 18`. *(تبقى `CHEMICALS` مغلقة وفق `DEC-PROD-025`.)*
  * **معيار القبول:** اختبارات وحدة/تكامل لحساب الوحدة والحجم والحرارة والتوافق ومسؤولية المناولة دون كسر الحمولات السابقة.

* **`3B` — فصل تبويبات إدارة الوثائق وتطوير القواعد الـ 8 (`DEC-PROD-026`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها` | **الاعتمادية:** `1C`
  * **النطاق:** `AdminWeb` (`CargoCatalogsPage` → فصل «أنواع الوثائق» / «متطلبات الوثائق» / «مراجعة وثائق الحمولات»)، `document_requirement_rules` + هجرة `Rule 18`.
  * **يشمل:** إضافة `scope_type` (`Any`/`DomesticOnly`/`CrossBorderOnly`) و`responsible_party` و`upload_phase` (لإخفاء `ECMR_WAYBILL` و`EPOD_RECEIPT` الصادرين آلياً من شاشة الرفع اليدوي)، فصل الشهادة الدوائية عن الزراعية، ربط إذن تسليم الحاوية بالحاويات فقط، وتحديث التسميات (`إيصال الوزن`، `متاح للشاحن الفردي`).
  * **معيار القبول:** نجاح تقييم رحلة محلية مقابل عبر حدودية دون طلب وثائق زائدة، ووضوح التبويبات الثلاثة في `AdminWeb`.

* **`3C` — اختصارات الخريطة + بحث `pg_trgm` + جودة البيانات (`DEC-PROD-017`, `DEC-PROD-019`)**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها`
  * **النطاق:** `ShipperWeb` (`DraftStopEditorCard`، `useStopLocationResolver`، `StopPinMapCanvas`) + `Administration` (`PublicCatalogs`، `CitiesService`) + هجرة `Rule 18`.
  * **يشمل:** اختصارات ذكية (موقعي ← المحفوظة ← الأخيرة ← القريبة)، تطبيع البحث العربي في العميل، كشف ترتيب `lng,lat`، رسائل انقطاع الإنترنت وفشل بلاطات الخريطة، بحث خادمي `pg_trgm` (`LIMIT 25`) + `ETag` على `/geography/sync`، تنظيف أسماء أحياء `SAUDI_MOMRAH` والأرقام الملتصقة بالأحساء، مواءمة `chk_*_data_source` و`geo_import_batches` و`geo_source_entity_mappings`، وإثراء `cargo_item_aliases` بمرادفات يمنية وخليجية.
  * **معيار القبول:** انخفاض زمن البحث والبايلود، نجاح `304 Not Modified` مع `ETag`، واختفاء الأسماء المترجمة حرفياً من أحياء السعودية.

* **`3D` — ترقية تجربة رفع ومعاينة الملفات في الويب**
  * **الأولوية:** `P1` | **الحالة:** `مخطط لها`
  * **النطاق:** `LoadAttachmentsSection.tsx`، `useDraftAttachments.ts`، `OutboundStepAttachments.tsx`، `AttachmentLightboxModal.tsx`، و`CargoAttachmentGallery.tsx`.
  * **يشمل:** دعم `multiple` للرفع المتعدد، شريط التقدم وإعادة محاولة الملف الفاشل فقط، كشف انقطاع الاتصال، تحميل كسول للصور المصغرة (`loading="lazy"` / `IntersectionObserver`)، وإضافة التدوير والتحريك (`pan`) في `Lightbox`.
  * **معيار القبول:** رفع عدة صور دفعة واحدة بنجاح مع إعادة محاولة ملف فاشل واحد دون فقدان البقية، وعمل التدوير والتكبير والتحريك على الصور.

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
  * **النطاق:** `ClamAV`/`CDR` للمرفقات عند التوسع العام، `Traccar` والسياج الجغرافي الآلي للوصول/المغادرة، دراسة إتاحة `CHEMICALS` للشاحن التجاري المؤهل بضوابط كاملة، `load_item_id` للصور الفردية، إصدارات الوثائق المتقدمة، ومساعد «اختر لي الشاحنة المناسبة».
