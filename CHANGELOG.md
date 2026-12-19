# سجل التغييرات والتطوير (`Hamoola CHANGELOG`)

يتبع هذا السجل منهجية التطوير المتكامل **وظيفةً بوظيفة (`Function-by-Function Vertical Slices`)** على فرع التكامل **`dev`**، مع عزل حدود وحدة الحسابات والتوثيق والصلاحيات الخاصة بالزميل وفق [00-workspace-boundaries.md](.agent/rules/00-workspace-boundaries.md).

---

## [مكتمل — إغلاق المرحلة الأولى والثانية (`PH01–PH02`)] — إصلاح التزامن بعد المرفقات، UX المحرر، قواعد التشغيل المستمر، واختبارات `Playwright E2E`

### 2026-12-19 — إغلاق فجوات مراجعة المتصفح وتثبيت اختبارات القبول الشاملة
- **سياسة التشغيل المستمر في القواعد ([00-workspace-boundaries.md](.agent/rules/00-workspace-boundaries.md))**:
  - تثبيت البند السابع (`Always-On Dev Runtime Policy`) للحفاظ على تشغيل `Hamoola.API` (`:5232`)، `AdminWeb` (`:5173`)، و`ShipperWeb` (`:5174`) طوال جلسات التطوير، وإيقاف `Hamoola.API` فقط لحظة إعادة بناء DLLs ثم إعادة تشغيله فوراً.
- **إصلاح تزامن المرفقات وتنظيف التخزين (`Hamoola-Backend`)**:
  - إضافة `LoadRowVersion` و`LoadDraftVersion` في [LoadContracts.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Shared/LoadContracts.cs) (`LoadAttachmentDto` و`AttachmentDeletionResultDto`) وإرجاعهما من `UploadAsync` و`UpdateMetadataAsync` و`DeleteAsync` في [LoadAttachmentsService.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Attachments/LoadAttachmentsService.cs) و[TransportRequestsEndpoints.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/APIs/TransportRequestsEndpoints.cs) لمنع أخطاء `409 Conflict` بعد رفع أو تعديل أو حذف مرفق.
  - حقن `ILoadAttachmentStorage` في [LoadDraftsService.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Drafts/LoadDraftsService.cs) لحذف ملفات المرفقات الفعلية عند حذف المسودة ناعماً، وتوسيع الاختبار في [TransportRequestsAndMarketplaceTests.cs](Hamoola-Backend/Tests/Hamoola.UnitTests/TransportRequests/TransportRequestsAndMarketplaceTests.cs).
- **إصلاحات `ShipperWeb` وإعادة الهيكلة (`PH01–PH02` + قواعد `09/11/12`)**:
  - استخراج [useDraftAttachments.ts](ShipperWeb/src/features/loads/hooks/useDraftAttachments.ts) و[StopLocationFields.tsx](ShipperWeb/src/features/loads/components/StopLocationFields.tsx) لتقليل حجم [useLoadDraftWorkspace.ts](ShipperWeb/src/features/loads/hooks/useLoadDraftWorkspace.ts) و[DraftStopEditorCard.tsx](ShipperWeb/src/features/loads/components/DraftStopEditorCard.tsx).
  - مزامنة `rowVersion`/`draftVersion` بعد عمليات المرفقات، الحفاظ على `وضع التعديل` (`preserveEditingLoadIdRef`) عند رفع مرفق من `/loads/new`، تمرير إشعار النجاح عبر `navigate state` إلى [ActiveLoadsPage.tsx](ShipperWeb/src/features/loads/pages/ActiveLoadsPage.tsx)، وإصلاح عناوين أعمدة الحمولات المنشورة (`activeLoadNumber` / `status`) وإزالة عنصر `overlay` الخفي من [ShipperSidebar.tsx](ShipperWeb/src/shared/components/layout/ShipperSidebar.tsx).
  - تطبيق تمرير وتركيز `Rule 09` التلقائي في [LoadDraftWorkspacePage.tsx](ShipperWeb/src/features/loads/pages/LoadDraftWorkspacePage.tsx) مع حماية `programmaticFocusRef` من مسح التنبيه عند التركيز البرمجي، وإكمال معرفات `data-validation-field` / `name` في حقول الخطوات.
- **تنقية `AdminWeb` (`Rule 11`) وإصلاحات `tsc`**:
  - إزالة `| SuperAdmin` / `| Admin` / `| FinanceAdmin` و`(Outbound)` من القواميس العربية ([common.json](AdminWeb/src/shared/i18n/locales/ar/common.json) و[policies.json](AdminWeb/src/shared/i18n/locales/ar/policies.json)) وإخفاء الأكواد التقنية الإنجليزية في الصفوف العربية لجدول [PoliciesTable.tsx](AdminWeb/src/features/governance-policies/components/PoliciesTable.tsx).
  - إصلاح خطأ `requestJson` -> `requestApiJson` في [currenciesApi.ts](AdminWeb/src/features/currencies-pricing/api/currenciesApi.ts) ومطابقة أنواع الخريطة/الاختبارات في `geography-catalog` ليُبنى `AdminWeb` (`tsc -b`) بصفر أخطاء.
- **اختبارات `Playwright E2E` والتحقق النهائي**:
  - إضافة [admin-stage1-2.spec.ts](AdminWeb/e2e/admin-stage1-2.spec.ts) (`3 / 3` ملفات Playwright خضراء شاملة اختصارات لوحة المفاتيح والشريط الجانبي) و[shipper-ph01-ph02.spec.ts](ShipperWeb/e2e/shipper-ph01-ph02.spec.ts) (اختبار متكامل غير مخلّف لبيانات اختبارية).

---

## [مكتمل — المرحلة 5D / الخطوتان 3A و3B] — أصناف الحمولة (`PH01-F03`) والصور والوثائق الداعمة (`PH01-F06`)

### 2026-12-19 — إغلاق `LoadAttachments` ومنفذ التخزين وشرط `IsPhotoRequired` وتكامل `ShipperWeb`
- **تخزين المرفقات والأمان (`Hamoola-Backend`)**:
  - إضافة [LoadAttachment.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Domain/Loads/LoadAttachment.cs)، وإعداد [LoadAttachmentConfiguration.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Infrastructure/Persistence/Configurations/LoadAttachmentConfiguration.cs)، ومنفذ التخزين [ILoadAttachmentStorage.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Abstractions/ILoadAttachmentStorage.cs) مع المخزن المحلي المعزول [LocalLoadAttachmentStorage.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Infrastructure/Storage/LocalLoadAttachmentStorage.cs) (`App_Data/` خارج `wwwroot` ومستبعد في [.gitignore](Hamoola-Backend/.gitignore)).
  - فحص بصمة الملف الحقيقية (`Magic Bytes`) عبر [FileSignatureValidator.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Shared/FileSignatureValidator.cs) ومنع التكرار عبر بصمة `SHA-256` وحدود العدد والحجم من `SystemSettings` في [LoadAttachmentsService.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Attachments/LoadAttachmentsService.cs).
  - حجب `SupportingDocument` عن السوق والأدوار غير المالكة (`HTTP 403`)، وربط فحص `CargoCategories.IsPhotoRequired` في [LoadDraftsService.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Drafts/LoadDraftsService.cs) و[PublishLoadService.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Publishing/PublishLoadService.cs)، وتجميد `CargoPhotos` في [MarketplacePublishingCoordinator.cs](Hamoola-Backend/Modules/Marketplace/Hamoola.Modules.Marketplace/Application/Features/Loads/Publishing/MarketplacePublishingCoordinator.cs).
- **واجهة `ShipperWeb` (`PH01-F06` + `Self-Healing Cache`)**:
  - دعم `FormData` وتنزيل المحتوى المحمي في [httpClient.ts](ShipperWeb/src/shared/api/httpClient.ts) وإصلاح التحديث التلقائي لكاش `IndexedDB` عند نقص `packagingUnits` / `documentTypes` في [publicCatalogsApi.ts](ShipperWeb/src/features/loads/api/publicCatalogsApi.ts).
  - بناء [LoadAttachmentsSection.tsx](ShipperWeb/src/features/loads/components/LoadAttachmentsSection.tsx) وربطه في [CargoWeightStep.tsx](ShipperWeb/src/features/loads/components/CargoWeightStep.tsx) و[useLoadDraftWorkspace.ts](ShipperWeb/src/features/loads/hooks/useLoadDraftWorkspace.ts) مع تنبيه خصوصية الوثائق وشارة `IsPhotoRequired`.
- **التحقق والاختبارات (`Step 3B Gate + Browser E2E`)**:
  - `Hamoola-Backend`: `0 Warning(s), 0 Error(s)`؛ `Hamoola.ArchitectureTests`: `6 / 6`؛ `Hamoola.UnitTests`: `61 / 61`.
  - `ShipperWeb`: `oxlint` (`0/0` على 57 ملفاً)، `tsc --noEmit` (`0`)، `vite build`، `Vitest`: `9 / 9`.
  - فحص `HTTP` والمتصفح (`Chrome DevTools`) أمام `Hamoola.API` (`:5232`)، `AdminWeb` (`:5173`)، و`ShipperWeb` (`:5174`): التحقق من رفض الملف المزيف (`400 InvalidFileSignature`) والتكرار (`409`)، حجب الوثيقة الداعمة (`403`)، شرط صورة `FURNITURE` عند النشر (`422 CargoPhotoRequiredForCategory`)، رفع `PNG` و`PDF` (`OTHER`) وتأكيد حفظهما واسترجاعهما بعد تحديث الصفحة ثم حذف المسودة الاختبارية نظيفاً.

### 2026-12-19 — ربط `transport_requests.load_items` وكتالوج `PackagingUnits` وحاسبة الأبعاد والأوزان (`الخطوة 3A`)
- **مواءمة التوثيق وعقود `BuildingBlocks` / `Administration`**:
  - توثيق المرجعية النهائية في [PH01-F03](../Hamoula-Load-Lifecycle/02-نظام-الميزات/ميزات-دورة-حياة-الحمولة/01-إنشاء-الحمولة-والمسودات/PH01-F03-إدارة-بيانات-البضاعة-والأصناف-والأوزان.md) لمطابقة [03-LoadItems.md](../Hamoula-Load-Lifecycle/database-design/02-TransportRequests/03-LoadItems.md).
  - إضافة `CatalogPackagingUnitSummary` إلى [IGeographyReferenceReader.cs](Hamoola-Backend/Hamoola.BuildingBlocks/Geography/IGeographyReferenceReader.cs) وتنفيذه في [GeographyReferenceReader.cs](Hamoola-Backend/Modules/Administration/Hamoola.Modules.Administration/Application/Features/Geography/Shared/GeographyReferenceReader.cs)، وإضافة `MaxItemsPerLoad` إلى [IGovernancePolicyReader.cs](Hamoola-Backend/Hamoola.BuildingBlocks/Governance/IGovernancePolicyReader.cs) و[PublicGovernanceSyncService.cs](Hamoola-Backend/Modules/Administration/Hamoola.Modules.Administration/Application/Features/Governance/PublicGovernanceSyncService.cs)، و`PublishedItemSnapshot` إلى [ILoadPublishingCoordinator.cs](Hamoola-Backend/Hamoola.BuildingBlocks/Marketplace/ILoadPublishingCoordinator.cs) و[MarketplacePublishingCoordinator.cs](Hamoola-Backend/Modules/Marketplace/Hamoola.Modules.Marketplace/Application/Features/Loads/Publishing/MarketplacePublishingCoordinator.cs).
- **موديول `TransportRequests`**:
  - إضافة [LoadItem.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Domain/Loads/LoadItem.cs) و[LoadItemConfiguration.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Infrastructure/Persistence/Configurations/LoadItemConfiguration.cs) ومعالج التحقق والتجميع [LoadItemsProcessor.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Shared/LoadItemsProcessor.cs).
  - دعم حفظ واستبدال الأصناف (`Items` ضمن المسودة و`PUT /api/v1/transport-requests/loads/{loadId}/items`) مع حساب `TotalItemWeightKg` و`UnitVolumeCbm` واشتراط `>= 1 LoadItem` عند النشر في [PublishLoadService.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Publishing/PublishLoadService.cs) والترجمة المتكافئة في `.resx` / `.ar.resx`.
- **بوابة `ShipperWeb`**:
  - ربط `packagingUnits` و`documentTypes` في [publicCatalogsApi.ts](ShipperWeb/src/features/loads/api/publicCatalogsApi.ts) و`items` في [shipperIndexedDb.ts](ShipperWeb/src/shared/storage/shipperIndexedDb.ts) و[loadValidation.ts](ShipperWeb/src/features/loads/schemas/loadValidation.ts).
  - بناء المكوّن [LoadItemsEditor.tsx](ShipperWeb/src/features/loads/components/LoadItemsEditor.tsx) ودمجه في [CargoWeightStep.tsx](ShipperWeb/src/features/loads/components/CargoWeightStep.tsx) مع تبديل `EstimatedTotalWeightAllowed` / `ItemizedWeightRequired` وحاسبة الأبعاد وخيار التكديس للتاجر.
- **التحقق والاختبارات (`Step 3A Gate`)**:
  - `dotnet build` (`0 Warning(s), 0 Error(s)`)؛ `Hamoola.ArchitectureTests`: `6 / 6`؛ `Hamoola.UnitTests`: `60 / 60`.
  - `ShipperWeb`: `oxlint` (`0/0` على 56 ملفاً)، `tsc --noEmit` (`0`)، `vite build`، `Vitest`: `9 / 9`.
  - فحص `HTTP` حيّ على `Hamoola.API` + `hamoola_db_test` (تحقق `maxItemsPerLoad=30`, `packagingUnits=8`, رفض النشر دون أصناف `422 ItemsRequiredForPublish`، نجاح `PUT /items` وحساب `155.0 kg` و`0.2 m³`، ثم حذف الحمولة الاختبارية).

---

## [مكتمل — المرحلة 5C] — سياسات الحوكمة والإعدادات النظامية (`SuperAdmin`) والنظافة المعمارية للويب

### 2026-12-19 — إغلاق فجوات المرحلة الأولى + شريحة الحوكمة والتسعير والنشر (`PH01–PH02`)
- **توثيق القرارات المعتمدة وهجرة `PostgreSQL` (`Hamoula-Load-Lifecycle`)**:
  - تثبيت تجميد تطبيقات الموبايل (`DriverApp` / `ShipperApp`) في [00-workspace-boundaries.md](.agent/rules/00-workspace-boundaries.md) والتركيز على `AdminWeb` و`ShipperWeb` و`Hamoola-Backend`.
  - اعتماد ربط فحص `Pre-Hold` في `FixedPriceInstantBook` ديناميكياً عبر `require_pre_hold_on_instant_book_publish` (`false` افتراضياً في `v1`) وتخفيف القيد `chk_lpc_instant_book_pre_hold` في [03-init-marketplace.sql](../Hamoula-Load-Lifecycle/database-design/sql/03-init-marketplace.sql)، وتنفيذ الترحيل [08-migrate-governance-and-prehold-flex.sql](../Hamoula-Load-Lifecycle/database-design/sql/08-migrate-governance-and-prehold-flex.sql) على `hamoola_db_test`.
  - إغلاق التعارضين `CONF-01 / Conflict-A` (إتاحة خيارات الجمهور الثلاثة للشاحن العادي) و`Conflict-D` في [04-Publishing-Policies-Catalogs.md](../Hamoula-Load-Lifecycle/database-design/01-Administration/04-Publishing-Policies-Catalogs.md) و[05-SystemSettings-and-ActorPolicies.md](../Hamoola-Load-Lifecycle/database-design/01-Administration/05-SystemSettings-and-ActorPolicies.md) و[PH02-F01](../Hamoula-Load-Lifecycle/02-نظام-الميزات/ميزات-دورة-حياة-الحمولة/02-التحقق-والنشر/PH02-F01-التحقق-من-استيفاء-الحمولة-لشروط-النشر.md).
- **تنظيف وتوحيد `AdminWeb` و`ShipperWeb`**:
  - توحيد نظام الإشعارات (`ToastBanner` + `useToastNotifications`) وحذف بقايا قالب `Vite` في `ShipperWeb` وإضافة `AbortController` لبحث `Nominatim` وتوحيد `event.code` للاختصارات وإضافة `manualChunks` في `vite.config.ts`.
  - تمرير `rowVersion` عبر [policiesApi.ts](AdminWeb/src/features/governance-policies/api/policiesApi.ts) و[PolicyEditDrawer.tsx](AdminWeb/src/features/governance-policies/components/PolicyEditDrawer.tsx)، وربط [ShipperWeb](ShipperWeb/src/features/loads/hooks/useLoadDraftWorkspace.ts) بمزامنة `/api/v1/public/catalogs/governance/sync` لعرض خيارات الجمهور والتسعير والتوقفات ديناميكياً حسب نوع الحساب والسياسات المفعلة.
- **الواجهات والإنفاذ الخلفي (`Hamoola-Backend`)**:
  - إضافة العقد المشترك [IGovernancePolicyReader.cs](Hamoola-Backend/Hamoola.BuildingBlocks/Governance/IGovernancePolicyReader.cs) وتحديث [ICurrentActorContext.cs](Hamoola-Backend/Hamoola.BuildingBlocks/Identity/ICurrentActorContext.cs) و[ILoadPublishingCoordinator.cs](Hamoola-Backend/Hamoola.BuildingBlocks/Marketplace/ILoadPublishingCoordinator.cs) و[HttpCurrentActorContext.cs](Hamoola-Backend/Hamoola.API/Infrastructure/HttpCurrentActorContext.cs) (`X-Dev-Account-Type`).
  - بناء وحدات الحوكمة في `Administration`: [GovernancePoliciesService.cs](Hamoola-Backend/Modules/Administration/Hamoola.Modules.Administration/Application/Features/Governance/GovernancePoliciesService.cs)، [SystemSettingsService.cs](Hamoola-Backend/Modules/Administration/Hamoola.Modules.Administration/Application/Features/Governance/SystemSettingsService.cs)، [GovernancePolicyReader.cs](Hamoola-Backend/Modules/Administration/Hamoola.Modules.Administration/Application/Features/Governance/GovernancePolicyReader.cs)، [PublicGovernanceSyncService.cs](Hamoola-Backend/Modules/Administration/Hamoola.Modules.Administration/Application/Features/Governance/PublicGovernanceSyncService.cs)، ونقاط النهاية المقيدة بـ `SuperAdmin` فقط مع تزامن `xmin`.
  - دمج الإنفاذ عبر [GovernancePolicyEnforcement.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Shared/GovernancePolicyEnforcement.cs) في [LoadDraftsService.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Drafts/LoadDraftsService.cs) و[PublishLoadService.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Publishing/PublishLoadService.cs)، ولقطات السياسة في [MarketplacePublishingCoordinator.cs](Hamoola-Backend/Modules/Marketplace/Hamoola.Modules.Marketplace/Application/Features/Loads/Publishing/MarketplacePublishingCoordinator.cs).
- **التحقق والاختبارات (`Step 2 Gate`)**:
  - `dotnet build` + `dotnet test`: `0 Warning(s), 0 Error(s)`؛ `Hamoola.ArchitectureTests`: `6 / 6`؛ `Hamoola.UnitTests`: `58 / 58` (شاملاً [GovernancePoliciesAndSettingsTests.cs](Hamoola-Backend/tests/Hamoola.UnitTests/Governance/GovernancePoliciesAndSettingsTests.cs)).
  - `AdminWeb`: `oxlint` (`0/0`)، `tsc --noEmit` (`0`)، `vite build` ناجح، `Vitest`: `13 / 13`.
  - `ShipperWeb`: `oxlint` (`0/0`)، `tsc --noEmit` (`0`)، `vite build` ناجح، `Vitest`: `9 / 9`.
  - فحص `HTTP` حيّ لـ `Hamoola.API` على `:5232` (تأكيد `200` للمزامنة العامة و`SuperAdmin`، و`403` لـ `Admin` عند استدعاء مسارات الحوكمة).

---

## [مكتمل — المرحلة 5B] — التكامل الخلفي لوحدتي `TransportRequests` و`Marketplace` وموزّع `Outbox`

### 2026-12-18 — شرائح المسودات والمواقع والمقترحات (`Outbox`) وبحث السوق الجغرافي
- **عقود `BuildingBlocks` و`SQL` (`5B.1`)**:
  - إضافة جدول **`transport_requests.outbox_messages`** إلى [01-init-ph01-and-catalogs.sql](../Hamoula-Load-Lifecycle/database-design/sql/01-init-ph01-and-catalogs.sql#L1821-L1874) وتطبيقه على `hamoola_db_test`.
  - إضافة العقود في `Hamoola.BuildingBlocks`: [IGeographyReferenceReader.cs](Hamoola-Backend/Hamoola.BuildingBlocks/Geography/IGeographyReferenceReader.cs)، [ILoadPublishingCoordinator.cs](Hamoola-Backend/Hamoola.BuildingBlocks/Marketplace/ILoadPublishingCoordinator.cs)، [IShipperVerificationGate.cs](Hamoola-Backend/Hamoola.BuildingBlocks/Identity/IShipperVerificationGate.cs)، و[PaginationMeta.cs](Hamoola-Backend/Hamoola.BuildingBlocks/Contracts/PaginationMeta.cs)، وتنفيذ [GeographyReferenceReader.cs](Hamoola-Backend/Modules/Administration/Hamoola.Modules.Administration/Application/Features/Geography/Shared/GeographyReferenceReader.cs) داخل `Administration`.
- **موديول `Hamoola.Modules.TransportRequests` (`5B.2`)**:
  - كيانات `Load`, `LoadLocation`, `OutboxMessage` وإعدادات EF Core + Trigger النقطة المكانية.
  - [LoadLocationResolver.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Shared/LoadLocationResolver.cs)، [LoadDraftsService.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Drafts/LoadDraftsService.cs)، [PublishLoadService.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Loads/Publishing/PublishLoadService.cs)، والعامل الخلفي [TransportRequestsOutboxDispatcher.cs](Hamoola-Backend/Modules/TransportRequests/Hamoola.Modules.TransportRequests/Application/Features/Outbox/TransportRequestsOutboxDispatcher.cs) لتوصيل أحداث `CustomLocationSuggestedV1` عند النشر فقط مع إعادة المحاولة حتى `DeadLetter`.
- **موديول `Hamoola.Modules.Marketplace` (`5B.3`)**:
  - كيانات `LoadPublishingCycle` و`LoadPublishingSnapshot` (الجامدة) ومنسّق النشر [MarketplacePublishingCoordinator.cs](Hamoola-Backend/Modules/Marketplace/Hamoola.Modules.Marketplace/Application/Features/Loads/Publishing/MarketplacePublishingCoordinator.cs) مع حجب `facilityName` الخاص قبل الضمان وإبراز اسم المرفق العام أو الاسم المخصص.
  - خدمة وباحث السوق [MarketplaceSearchService.cs](Hamoola-Backend/Modules/Marketplace/Hamoola.Modules.Marketplace/Application/Features/Loads/Search/MarketplaceSearchService.cs) و[PostGisMarketplaceSearchQuery.cs](Hamoola-Backend/Modules/Marketplace/Hamoola.Modules.Marketplace/Infrastructure/Persistence/Queries/PostGisMarketplaceSearchQuery.cs) (توسيع `L1 -> L2`، والبحث بالمدينة والمرفق اللوجستي، و`ST_DWithin`، والترقيم `pageSize <= 100`).
- **التحقق والاختبارات (`5B.4`)**:
  - توسيع [CleanArchitectureTests.cs](Hamoola-Backend/tests/Hamoola.ArchitectureTests/CleanArchitectureTests.cs) وإضافة [TransportRequestsAndMarketplaceTests.cs](Hamoola-Backend/tests/Hamoola.UnitTests/TransportRequests/TransportRequestsAndMarketplaceTests.cs).
  - `dotnet build`: `0 Warning(s), 0 Error(s)`؛ `Hamoola.UnitTests`: `46 / 46`؛ `Hamoola.ArchitectureTests`: `6 / 6`؛ فحص حيّ مع `hamoola_db_test` و`Swagger` (`79` مساراً) ونجاح تسليم `Outbox` والبحث المكاني وتنظيف بيانات الاختبار بعده.

---

## [مكتمل — المرحلة 5A] — بذر المرافق اللوجستية وترقية `ShipperApp` إلى `SQLite v3` و`MapLibre GL`

### 2026-12-18 — تكامل المرافق اللوجستية والملاحة في `ShipperApp` واستبدال `flutter_map`
- **بذر واعتماد 12 مرفقاً لوجستياً حقيقياً عبر واجهة الإدارة الخلفية (`hamoola_db_test`)**:
  - إضافة `12` مرفقاً معتمداً (`Verified`): موانئ ومنافذ اليمن (`ميناء عدن`، `ميناء الحديدة`، `ميناء المكلا`، `منفذ الوديعة`، `منفذ شحن`، `منفذ صرفيت`، `منفذ الطوال`) ومرافق السعودية والإمارات (`ميناء جدة الإسلامي`، `ميناء الملك عبدالعزيز بالدمام`، `المدينة الصناعية الثانية بالرياض`، `ميناء جبل علي`، `ميناء خليفة`)، ورفع نسخة المزامنة `LOGISTICS_HUBS` إلى `v26` على `/api/v1/public/catalogs/geography/sync`.
- **حوكمة التبعيات واستبدال `flutter_map`**:
  - بعد موافقة المستخدم الصريحة (`Rule 07`) تم تثبيت `maplibre_gl: ^0.28.1` و`geolocator: ^14.2.0` وإزالة `flutter_map` و`latlong2` بالكامل من [pubspec.yaml](ShipperApp/pubspec.yaml)، مع تحديث أذونات الموقع و`minSdk = maxOf(flutter.minSdkVersion, 24)` لنظام أندرويد.
- **ترقية قاعدة البيانات المحلية `SQLite v3` والمزامنة التفاضلية**:
  - ترقية [shipper_local_db.dart](ShipperApp/lib/core/storage/database/shipper_local_db.dart) إلى `schemaVersion = 3` (دعم المستويين الإداريين `admin_level` / `parent_region_id`، مسميات المستويات للدول، جدول `cached_logistics_hubs`، وترقية آمنة من `v2 -> v3`).
  - ترقية [geography_sync_repository.dart](ShipperApp/lib/features/shipments/data/geography_sync_repository.dart) و[shipment_models.dart](ShipperApp/lib/features/shipments/domain/shipment_models.dart) و[local_shipments_repository.dart](ShipperApp/lib/features/shipments/data/local_shipments_repository.dart) لدعم `CatalogCountry` و`CatalogLogisticsHub` وحساب المسافة الجغرافية (`GeoPoint.haversineKm`) وحفظ معرفات `countryId` و`logisticsHubId` ضمن المسودات.
- **تفكيك واجهة المواقع وإضافة `MapLibre` و`Geolocator` (`Divide & Conquer` / `Adapter`)**:
  - إنشاء محوّل الموقع [device_location_service.dart](ShipperApp/lib/features/shipments/data/device_location_service.dart) وخريطة [hamoola_route_map.dart](ShipperApp/lib/features/shipments/presentation/widgets/hamoola_route_map.dart) ومكوّنات [location_stop_card.dart](ShipperApp/lib/features/shipments/presentation/widgets/location_stop_card.dart) و[location_stop_picker_sheet.dart](ShipperApp/lib/features/shipments/presentation/widgets/location_stop_picker_sheet.dart) لاختيار `الدولة -> المحافظة/المنطقة -> المديرية (إن وجدت) -> المدن أو المرافق اللوجستية الكبرى -> الحي`.
- **التحقق والاختبارات (`ShipperApp`)**:
  - `flutter analyze`: `No issues found!`.
  - `flutter test test/geography_sync_test.dart test/local_drafts_sqlite_test.dart test/shipments_flow_test.dart`: نجاح `20 / 20` اختباراً.

---

## [مكتمل — حوكمة الهندسة وتفكيك بنية `AdminWeb` والربط الجغرافي] — إغلاق تدقيق جودة الشيفرة (`Step 1 & Step 2`)

### 2026-12-17 — إرساء الدليل الهندسي الشامل وإعادة هيكلة `AdminWeb` وتجربة الخريطة التفاعلية
- **ترقية القواعد والدليل الهندسي (`SOLID`, `Divide & Conquer`, `Clean Naming`)**:
  - إنشاء [FRONTEND_DESIGN_GUIDELINES.md](FRONTEND_DESIGN_GUIDELINES.md) للويب والموبايل (تفكيك الملفات، حواجز `index.ts`، منع تكرار HTTP/Toasts، التحميل الكسول `React.lazy`، تحسين أداء الخرائط والقوائم، ومعايير التسمية والألوان).
  - تحديث [BACKEND_DESIGN_GUIDELINES.md](BACKEND_DESIGN_GUIDELINES.md) وقواعد `.agent/rules/*` (بما فيها بوابات الترقيم والأداء والتعلم التلقائي ومصطلحات النقل الثقيل الموحدة والمساءلة على مستوى كل شريحة).
- **تحسينات الخرائط التفاعلية وتجربة `AdminWeb` والواجهة العربية**:
  - تفعيل معاينة حدود `PostGIS MultiPolygon` في الخلفية (`/boundaries/{targetLevel}/{targetId}/geojson`) وعرضها على خريطة التفتيش ودرج الإنشاء، وإصلاح البحث في ملء الشاشة وتحديد الموقع الحالي، واختصار نصوص الخريطة وتجميع إسناد الخريطة تحت زر `(i)`.
- **الخطوة 1 — البنية التحتية المشتركة وتحميل المسارات الكسول (`Shared-First & Code Splitting`)**:
  - إنشاء عميل HTTP الموحّد [httpClient.ts](AdminWeb/src/shared/api/httpClient.ts) وخطاف الإشعارات [useToastNotifications.ts](AdminWeb/src/shared/hooks/useToastNotifications.ts) ومكوّن الحقول المشترك [FormFieldShell.tsx](AdminWeb/src/shared/components/form/FormFieldShell.tsx) وتمرير جميع عملاء `*Api.ts` والاستيرادات عبر حواجز `index.ts`، مع تفعيل `React.lazy` في [router.tsx](AdminWeb/src/app/router.tsx) وإزالة النصوص الإنجليزية الثانوية من الجداول التشغيلية.
- **الخطوة 2 — تفكيك شاشات الجغرافيا (`Divide & Conquer`)**:
  - تفكيك [GeographyCatalogPage.tsx](AdminWeb/src/features/geography-catalog/pages/GeographyCatalogPage.tsx) (`1,663 -> 415` سطراً) عبر استخراج [useGeographyCatalog.ts](AdminWeb/src/features/geography-catalog/hooks/useGeographyCatalog.ts)، [geographyMutationService.ts](AdminWeb/src/features/geography-catalog/services/geographyMutationService.ts)، [geographyFilters.ts](AdminWeb/src/features/geography-catalog/utils/geographyFilters.ts)، [GeographyBreadcrumbBar.tsx](AdminWeb/src/features/geography-catalog/components/GeographyBreadcrumbBar.tsx)، و[GeographyKpiRow.tsx](AdminWeb/src/features/geography-catalog/components/GeographyKpiRow.tsx).
  - تفكيك [GeographyFormDrawer.tsx](AdminWeb/src/features/geography-catalog/components/GeographyFormDrawer.tsx) (`1,212 -> 487` سطراً) عبر استخراج [geographyFormModel.ts](AdminWeb/src/features/geography-catalog/utils/geographyFormModel.ts)، [GeographyCountryFields.tsx](AdminWeb/src/features/geography-catalog/components/GeographyCountryFields.tsx)، و[GeographyMapPickerSection.tsx](AdminWeb/src/features/geography-catalog/components/GeographyMapPickerSection.tsx).
- **التحقق بعد إغلاق الخطوة 2**:
  - `npx oxlint src`: `0` أخطاء و`0` تحذيرات (`136` ملفاً).
  - `npx tsc --noEmit`: خروج `0`.
  - `npx vite build`: بناء ناجح خلال `3.44s` (حزمة البداية `493.50 kB` / `148.38 kB gzip`).

---

## [مكتمل — المراحل 1 إلى 4 من الإدارة والتغطية الجغرافية] — ترقية منظومة الجغرافيا والمواقع والتغطية (`Administration Geography v1`)

### 2026-12-17 — المرحلة 4: ترقية واجهة `AdminWeb (/catalogs/geography)` ومواءمتها مع عقود المرحلة 3
- **التصميم المرجعي البصري (`Nano Banana`) وتطبيق قواعد الواجهة (`Rule 05 / 08 / 09 / 11`)**:
  - توليد النموذج المرجعي النهاري RTL (`hamoola_admin_geography_rtl_dashboard_v2_1797526787184.jpg`) وتطبيق اللغة الواحدة النظيفة (إزالة الأسماء الإنجليزية الثانوية من خلايا جدول الأسماء، وتنقية `ar/geography.json` و`en/geography.json` من المصطلحات الإنجليزية والتقنية في الواجهة العربية).
  - توسيع `geography.types.ts` و`geographyApi.ts` و`geographyValidation.ts` لدعم التدرج ثنائي المستوى (`adminLevel` و`parentRegionId` وتسميات المستويين للدولة)، والمرافق اللوجستية (`LogisticsHubDto`: `Port`, `BorderCrossing`, `IndustrialZone`)، ومعاينة التحقق المكاني (`/spatial/validate-preview`)، واستيراد الحدود (`/boundaries/import`)، وملخص الجاهزية (`/coverage-summary`)، ودورة `Promote / Merge / Archive` للمقترحات مع تمرير `rowVersion`.
  - تقييد البحث الجغرافي في `geocodingService.ts` برمز الدولة المختارة (`countrycodes` + `namedetails` في `Nominatim`) واستخلاص اقتراحات الاسم العربي والإنجليزي في نموذج الإنشاء مع مراجعة المشرف.
- **مكونات `AdminWeb` الجديدة والمحدثة**:
  - ترقية `GeographyCatalogPage.tsx` و`GeographyHierarchyTable.tsx` لدعم الحفر الهرمي الثنائي في اليمن (`محافظة -> مديرية`) والدول أحادية المستوى (`السعودية` و`الإمارات`)، ومبدّل نطاق المنطقة (`المدن والتجمعات` مقابل `المرافق اللوجستية الكبرى`)، وشارات التصنيف وحالة التحقق (`NeedsReview`).
  - ترقية `GeographyFormDrawer.tsx` و`GeofenceInspectorCard.tsx` و`InteractiveGeofenceMap.tsx` لعرض تنبيهات PostGIS المكانية الفورية قبل الحفظ، وحظر الحفظ عند الخروج الصريح عن الحدود المعتمدة.
  - إضافة `GeographyReadinessPanel.tsx` (تبويب `جاهزية التغطية والحدود` ودرج استيراد `GeoJSON`) و`SuggestionResolutionModal.tsx` (دمج المقترح مع موقع رسمي قائم أو أرشفته بسبب إلزامي) وترقية `CustomLocationSuggestionsTable.tsx` بدعم حالة الإحداثيات (`coordBucket` و`hasMixedCoordAvailability`).
- **التحقق والاختبارات (المرحلة 4)**:
  - فحص الألوان الثابتة داخل `geography-catalog`: `0` مخالفات، `oxlint`: `0` أخطاء و`0` تحذيرات (`17` ملفاً)، `tsc --noEmit`: نجاح كامل، `vite build`: نجاح كامل.
  - الفحص الحي عبر المتصفح (`http://localhost:5173/catalogs/geography` مع `Hamoola.API` على `5232`): استعراض التدرج اليمني الثنائي (`22` محافظة و`8` مديريات لعدن)، المرافق اللوجستية والمعاينة المكانية الحية (`200 OK` + `201 Created`)، جاهزية الحدود ودفعات `OCHA_HDX` و`GeoBoundaries`، وعزل صلاحيات `FinanceAdmin` (`403 Forbidden`)، وتنظيف صف الاختبار من `hamoola_db_test` بعد الفحص.

### 2026-12-17 — المرحلة 3: تطوير `Hamoola-Backend (Administration + BuildingBlocks)` والفحص المكاني الحي
- **عقد التكامل في `BuildingBlocks` (`Hamoola.BuildingBlocks/Geography/ICustomLocationSuggestionIngestion.cs`)**:
  - تعريف `ICustomLocationSuggestionIngestion` و`CustomLocationSuggestedEvent` و`CustomLocationSuggestionIngestionResult` لتغذية المقترحات من `TransportRequests` دون ربط مباشر بالجداول.
- **تحديث الكيانات وإعدادات EF Core (`Hamoola.Modules.Administration`)**:
  - ترقية `Country`, `Region`, `City`, `District` وإعداداتها بحقول المستويين (`admin_level`, `parent_region_id`, `parent_admin_level`, `primary/secondary_region_label_*`), والتصنيف (`settlement_kind`, `local_unit_kind`), والحوكمة (`data_source`, `verification_status`, `verification_notes`, `boundary_quality`, `boundary_import_batch_id`), مع إبقاء `boundary_geom` على الخادم خارج الذاكرة و`PublicSync`.
  - إضافة الكيانات والإعدادات الجديدة: `GeoImportBatch`, `LogisticsHub`, `CustomLocationSuggestion`, و`CustomLocationSuggestionSource`.
- **الخدمات ونقاط النهاية والفحص المكاني `PostGIS`**:
  - تنفيذ `ISpatialValidationQuery` و`PostGisSpatialValidationQuery` لاستعلامات `ST_Covers` و`ST_Distance` و`ST_DWithin` وقفل `pg_advisory_xact_lock` واستيراد `GeoJSON MultiPolygon` عبر `ST_MakeValid`.
  - ترقية `CountriesService`, `RegionsService`, `CitiesService`, `DistrictsService`, `GeographyCatalogMutationsService` (`logistics-hubs`), وتحديث `PublicGeographySyncService` لتصفية `is_active AND verification_status = 'Verified'` فقط وإضافة `LOGISTICS_HUBS` دون `boundary_geom`.
  - إضافة خدمات ونقاط نهاية: `LogisticsHubsService` (`/regions/{regionId}/logistics-hubs`, `/logistics-hubs`), `SpatialToolsService` (`/spatial/validate-preview`, `/boundaries/import`, `/coverage-summary`), `CustomLocationSuggestionsService` و`CustomLocationSuggestionIngestionService` (`/custom-suggestions`, `/promote`, `/merge`, `/archive` محمية بـ `GeographyAccessGuard`), ومفاتيح التعريب المطابقة في `.resx` و`.ar.resx`.
- **التحقق والاختبارات**:
  - `dotnet build` (`0 Warning(s), 0 Error(s)`), `Hamoola.UnitTests` (`41/41` شاملة `GeographyV1UpgradeTests.cs`), `Hamoola.ArchitectureTests` (`5/5`).
  - اختبار التكامل الحي على `Hamoola.API` (`5232`) مع `hamoola_db_test` و`PostGIS`: `coverage-summary` (`200`), تصفية `adminLevel=1/2`, معاينة `صنعاء` (`Verified`, `الثوره`), تحذير ميناء خليفة (`5965.4 م` -> `NeedsReview`), حظر القاهرة وخارج الحدود (`ST_Covers`), عزل `custom-suggestions` (`403` لـ `FinanceAdmin` و`200` لـ `Admin`), وتصفية `/api/v1/public/catalogs/geography/sync` على `8` مدن معتمدة فقط دون أي `boundaryGeom`.

### 2026-12-17 — المرحلة 2: استيراد ومراجعة الحدود الإدارية المرجعية (`geo_import_batches`)
- **بناء سكريبت الاستيراد الموثق ([import_geo_boundaries.py](Hamoula-Load-Lifecycle/database-design/sql/import_geo_boundaries.py))**:
  - تسجيل 3 دفعات استيراد معتمدة داخل `administration.geo_import_batches`:
    - `OCHA_HDX` (`2026-12-08 cod-ab-yem v1`, رخصة `CC BY-IGO`): حدود دولة اليمن + `22` محافظة (`admin_level = 1` مع الحفاظ على المعرفات البذرية الـ 4 وتوحيد الإملاء العربي النظيف) + `335` مديرية (`admin_level = 2` مرتبطة بالمفتاح المركب للأب عبر `adm1_pcode`).
    - `GeoBoundaries` (`gbOpen 2017 SAU ADM0/ADM1`, رخصة `ODbL 1.0`): حدود السعودية + `13` منطقة إدارية بأسماء عربية وإنجليزية معتمدة.
    - `GeoBoundaries` (`gbOpen 1995/2017 ARE ADM0/ADM1`, رخصة `Public Domain / ODbL 1.0`): حدود الإمارات + `7` إمارات بأسماء عربية وإنجليزية معتمدة.
- **التحقق المكاني في `PostGIS` على `hamoola_db_test`**:
  - التحقق من صحة `380` مضلعاً (`3` دول + `377` وحدة إدارية بمجموع `0` مضلعات باطلة أو فارغة، وبجودة `Exact` وحالة `Verified`).
  - مطابقة `ST_Covers` بنجاح على المدن البذرية الأربع (`صنعاء`/`الثوره`، `عدن`/`المعلا`، `المكلا`/`مدينة المكلا`، `تعز`/`القاهره`)، واكتشاف انحراف الصفين التجريبيين (`شارع الخمسين` خارج كل الحدود، و`طريق السليل` داخل `SA`)، والتحقق الواقعي من وقوع الموانئ البرية/الساحلية (`ميناء جدة`، `ميناء الدمام`، `ميناء جبل علي`، `ميناء عدن`، `ميناء الحديدة`) داخل الحدود بينما يبعد `ميناء خليفة بأبوظبي` (جزيرة صناعية مستصلحة) `5,965.4 م` عن خط الساحل القديم ما يؤكد صحة سياسة `NeedsReview` للموانئ.

### 2026-12-17 — المرحلة 1: ترقية `SQL Scripts` والوثائق المرجعية وبوابة `Clean Test DB Gate` وترحيل `hamoola_db_test`
- **تحديث العقود والوثائق المرجعية (`database-design/`)**:
  - تحديث [01-init-ph01-and-catalogs.sql](Hamoula-Load-Lifecycle/database-design/sql/01-init-ph01-and-catalogs.sql) بالترتيب الهرمي الصحيح: إنشاء `administration.geo_import_batches` قبل `countries`/`regions`، ترقية `countries` (تسميات المستويين وحدود `MultiPolygon` وقيد اتساق الجودة والحوكمة)، وترقية `regions` (السلم الإداري ذو المستويين `admin_level IN (1, 2)` والمفتاح المركب الثلاثي `fk_regions_parent_same_country_l1`)، وتفعيل `center_point` (`PostGIS Trigger`) إلزامياً على `cities` واختيارياً على `districts`، وإضافة جداول `logistics_hubs` و`custom_location_suggestions` و`custom_location_suggestion_sources`، وتوسيع `transport_requests.load_locations` بعمود `logistics_hub_id`.
  - تحديث [02-seed-catalogs-baseline.sql](Hamoula-Load-Lifecycle/database-design/sql/02-seed-catalogs-baseline.sql) (`LOGISTICS_HUBS`، مسميات مستويات `YE/SA/AE`، وتثبيت `Manual/Verified` للبيانات البذرية) و[03-init-marketplace.sql](Hamoula-Load-Lifecycle/database-design/sql/03-init-marketplace.sql) (`origin_logistics_hub_id`/`destination_logistics_hub_id` وإتاحة `NULL` للمدينة مع `CHECK` وفهارس المرافق والأقاليم).
  - تحديث الوثائق الثلاث: `01-Administration/01-Geography-Catalogs.md` و`02-TransportRequests/02-LoadLocations.md` و`03-Marketplace-Awarding/01-LoadPublishingCycles-and-Snapshots.md`.
- **بوابة التحقق الآلية (`clean-test-db-gate.sql`) وترحيل `hamoola_db_test` (`05-migrate-geography-v1.sql`)**:
  - اجتياز بناء قاعدة نظيفة (`hamoola_geo_gate_test`: `01-`..`04-` مع `ON_ERROR_STOP=1`)، وجميع تأكيدات البوابة (`1..5`: القيود المركبة، اتساق الحدود، تريجرات الإحداثيات الإلزامية/الاختيارية، `ST_Covers`/`ST_DWithin`، `uq_cls_none_dedup`، ومنع تضاعف المصادر)، بالإضافة لاختبار تزامن على اتصالين متوازيين لقفل `pg_advisory_xact_lock` (`rows=1, occurrence_count=2`).
  - اجتياز التشغيل المزدوج (`Idempotent Dry-Run`) لسكريبت [05-migrate-geography-v1.sql](Hamoula-Load-Lifecycle/database-design/sql/05-migrate-geography-v1.sql) على نسخة معزولة ثم تطبيقه على `hamoola_db_test`: تصحيح إحداثيات `صنعاء` (`15.369445, 44.191006, 20.00 كم`) و`عدن` (`12.785497, 45.018654, 18.00 كم`)، ترقية الصفوف البذرية الموثوقة إلى `Verified`، وعزل الصفوف التجريبية الثلاثة (`مدينة عمران`, `شارع الخمسين`, `طريق السليل`) إلى `NeedsReview` وتعطيلها.

---

## [مكتمل] — الميزة #5: العملات وحدود التسعير والشحن (`Currencies & Pricing Limits`)

### 2026-12-17 — بناء وحدة العملات في `Hamoola-Backend` ومواءمة `AdminWeb` بالوضع العربي النظيف
- **تدقيق قاعدة البيانات (`hamoola_db_test`)**:
  - التحقق من جدول `administration.currencies` (14 عموداً مع قيود `chk_currencies_iso_format` و`chk_currencies_decimals` و`chk_currencies_min_amounts` و`chk_currencies_names_nonempty`، والفهرس `ix_currencies_active_flags`، و18 قيد `ON DELETE RESTRICT` عبر المخططات)، ووجود مفتاح `CURRENCIES` في `administration.catalog_versions`، وبيانات البداية الأربعة (`YER`, `SAR`, `USD`, `AED`).
- **`Hamoola-Backend` (`Hamoola.Modules.Administration` + الاختبارات)**:
  - إضافة الكيان `Currency` (`Modules/Administration/Domain/Finance/Currency.cs`) مع توليد معرّف UUIDv5 حتمي (`ToAuditTargetGuid`) لتسجيل التدقيق المتوافق مع `admin_audit_log.target_entity_id (uuid)`، وتكوين EF Core 10 (`CurrencyConfiguration.cs`: `character(3)` و`numeric(14,2)` و`xmin` -> `RowVersion`) وضم `Currencies` داخل `IAdministrationDbContext` و`AdministrationDbContext`.
  - إنشاء حارس الصلاحيات `FinanceAccessGuard` (يحصر إدارة العملات على `SuperAdmin` و`FinanceAdmin` فقط ويرفض `Admin` بـ `403 Forbidden`)، وتوسيع `CatalogMutationSupport.BumpVersionAndAuditAsync` لدعم تمرير `reason`.
  - تنفيذ `CurrenciesService` و`PublicCurrenciesSyncService` ونقاط النهاية `CurrencyCatalogEndpoints` (`/api/v1/admin/finance/currencies`, `/version`, `/{code}`, `/{code}/active`, `/reorder`) و`PublicCurrencyCatalogEndpoints` (`/api/v1/public/catalogs/currencies/sync`)، مع حماية ثبات `CurrencyCode` و`DecimalPlaces` (`422`)، وحماية آخر عملة نشطة لأجرة النقل (`422`)، وإلزام سبب التدقيق المالي (>= 5 أحرف) عند التعطيل أو تعديل الحدود/الحالة، وتوفير رسائل التعريب في `AdministrationResource.resx` و`AdministrationResource.ar.resx`.
  - إضافة اختبارات الوحدة في `tests/Hamoola.UnitTests/Finance/CurrencyTests.cs` والتحقق: `dotnet build` (`0 Warning(s), 0 Error(s)`), `Hamoola.UnitTests` (`36/36`), `Hamoola.ArchitectureTests` (`5/5`).
- **`AdminWeb` (`/finance/currencies` + `/operations/loads-marketplace`)**:
  - اعتماد التصور البصري المرجعي `Nano Banana` بالوضع العربي النظيف (`hamoola_currencies_pricing_rtl_ui_final_1797523039062.jpg`).
  - مواءمة `currencies.types.ts` و`currenciesApi.ts` و`CurrenciesPricingPage.tsx` (تمرير `rowVersion`، هيدرز `Accept-Language` و`X-Dev-Actor-Role`، مواءمة `PATCH /{code}/active` و`PUT /reorder`، وتحويل قراءة `LoadsMarketplacePage.tsx` إلى `/api/v1/public/catalogs/currencies/sync` حتى لا يتعثر دور `Admin`).
  - تنظيف `CurrenciesTable.tsx` و`CurrencyDrawer.tsx` و`ar/currencies.json` و`en/currencies.json` لتطبيق قاعدة اللغة الواحدة النظيفة (إزالة `(Immutable)` و`(YER)` و`(SAR, YER)` و`ISO 4217` والترجمات الإنجليزية المزدوجة في الوضع العربي).
  - التحقق: `oxlint` (`0` أخطاء/تحذيرات على `124` ملفاً)، `tsc -b && vite build` (`✓ built in 3.39s`)، واختبار Chrome الحي بأدوار `FinanceAdmin` و`SuperAdmin` و`Admin` (`201 Created`, `200 OK`, `403 Forbidden`, التحقق من سبب التدقيق المالي، والمزامنة العامة `200 OK` مع `0` أخطاء Console في شاشة العملات).

---

## [مكتمل] — الميزة #3: كتالوجات البضائع والوحدات والوثائق (`Cargo Categories, Measurement Units, Packaging Units & Document Types`)

### 2026-12-17 — بناء شرائح الباك اند ومواءمة `AdminWeb` مع `hamoola_db_test`
- **تدقيق قاعدة البيانات وحسم الفجوات**:
  - التحقق المباشر من جداول `administration.cargo_categories` و`measurement_units` و`packaging_units` و`document_types` في `hamoola_db_test`، والموافقة على الاعتماد على الأيقونات المتجهة (`icon_key`: `cargo_*` و`pkg_*`) وإزالة الحقل الوهمي غير الموجود `mediaUrl` من شاشة الإدارة.
- **`Hamoola-Backend` (`Hamoola.Modules.Administration` + الاختبارات)**:
  - بناء الكيانات الأربعة (`CargoCategory`, `MeasurementUnit`, `PackagingUnit`, `DocumentType`) وإعدادات EF Core 10 (`HasPrecision(14, 6)` لمعامل التحويل، و`xmin` -> `RowVersion`) وضمها داخل `IAdministrationDbContext` و`AdministrationDbContext`.
  - تنفيذ شرائح الخدمات المنفصلة (`CargoCategoriesService`, `MeasurementUnitsService`, `PackagingUnitsService`, `DocumentTypesService`, `CargoCatalogSupport`, `PublicCargoCatalogSyncService`) مع حماية صفوف `OTHER` والوحدتين الأساسيتين `KG`/`CBM` وآخر عنصر نشط للشاحن العادي (`422`)، وتمرير كافة رسائل الأخطاء عبر `AdministrationResource.resx` (`en`) و`AdministrationResource.ar.resx` (`ar`).
  - تعريف نقاط النهاية الإدارية في `CargoCatalogEndpoints` (`/api/v1/admin/catalogs/versions`, `cargo-categories`, `measurement-units`, `packaging-units`, `document-types`) والمزامنة العامة `/api/v1/public/catalogs/cargo/sync`، وإضافة اختبارات `CargoCatalogTests.cs`.
  - التحقق: `dotnet build Hamoola.slnx` (`0 Warning(s), 0 Error(s)`)، و`dotnet test Hamoola.slnx` (`Hamoola.UnitTests`: `18/18`، `Hamoola.ArchitectureTests`: `5/5`)، والاختبار الحي على `5232` (`200 OK` و`422` بالعربية والإنجليزية).
- **`AdminWeb` (`/catalogs/cargo-specs`)**:
  - اعتماد التصور البصري `Nano Banana` لشاشة `البضائع والوثائق`، وتحديث العقود (`rowVersion`, `cargoCategories`/`measurementUnits`/`packagingUnits`/`documentTypes`) وتمرير هيدرز `Accept-Language` و`X-Dev-Actor-Role` وتنظيف المصطلحات التقنية ومواءمة أيقونات `cargo_*` و`pkg_*` وحذف `mediaUrl`.
  - التحقق: `CARGO_HARDCODED_COLORS=0`، و`oxlint` (`0` أخطاء/تحذيرات على 125 ملفاً)، و`tsc -b && vite build` (`✓ built in 3.31s`)، واختبار Chrome الحي لكافة التبويبات الـ 4 ولوحات التحرير والتحقق التسلسلي والوضع الداكن/الفاتح مع **0 أخطاء** Console/React/HTTP.

---

## [مكتمل] — الميزة #2: المدن والمديريات ومزامنة المواقع (`Cities, Districts & Catalog Sync`)

### 2026-12-17 — استوديو الخرائط المتجهة العربية والكرة الأرضية الدوّارة (`Orbital 3D Vector Studio`)
- **محرك المتجهات الموحد (`Vector Tiles`) والتسميات العربية (`mapStyleService.ts` + `MapViewportCanvas.tsx`)**:
  - استبدال البلاطات النقطية المزدوجة بأسلوب MapLibre موحد يجمع بلاطات `OpenFreeMap OpenMapTiles` المتجهة (بخطوط `Noto Sans` العربية وتشكيل RTL المدمج في `maplibre-gl@6.22.0` ومعبّراً بـ `coalesce(name:ar, name)` افتراضياً) مع طبقة صور الأقمار الصناعية `Esri World_Imagery` للانتقال اللحظي بين الأنماط (`خريطة` / `كوكب 3D` / `فضائية`) بدون `setStyle`، وبثيمات متوافقة مع الوضعين الفاتح والداكن.
- **الدوران الكوكبي، تحديد الموقع السريع، والميزات اللوجستية (`geolocationService.ts` + `InteractiveGeofenceMap.tsx`)**:
  - تفعيل الدوران المحوري السلس للكرة الأرضية (`Orbital Auto-Spin` مع زر إيقاف/تشغيل) فور عرض **`كوكب 3D`** مع خلفية فضائية أرجوانية عميقة موحدة.
  - إضافة خدمة `getFastUserLocation` (كاش جلسة + GPS سريع) وزر **`موقعي الآن` (`My Location`)** مع التحديد التلقائي السريع عند إنشاء مدينة جديدة (`autoLocateOnEmpty`) دون تغيير موقع مدينة محفوظة عند فحصها.
  - تفعيل **عرض كل النطاقات معاً (`Multi-Geofence Overview`)** مع نقاط مركزية قابلة للنقر، و**مقبض السحب النحاسي على محيط الدائرة** لتعديل نصف القطر مباشرةً من الخريطة، و**المباني ثلاثية الأبعاد (`building-3d`)** عند التقريب، و**مسطرة قياس المسافات (`Distance Ruler`)**، ومقياس المسافة (`ScaleControl` في وضع ملء الشاشة).
  - إصلاح سلوك البحث بمسح النتائج فور إفراغ النص وتطبيق `Escape` المتدرج (إغلاق القائمة أولاً ثم الخروج من ملء الشاشة بالضغطة الثانية)، وتوثيق معيار الخرائط العربي في [DESIGN_GUIDELINES.md](DESIGN_GUIDELINES.md) القسم 7.
- **التحقق الشامل**:
  - اجتياز `HARDCODED_COLOR_MATCHES=0`، و`oxlint` (`0` أخطاء/تحذيرات على 125 ملفاً)، و`tsc -b && vite build` (`✓ built in 6.82s`)، والاختبار الحي في Chrome لكافة الأوضاع والـ `3D Globe` ومسطرة المسافة وسلوك `Escape` مع **0 أخطاء** في Console وReact وHTTP 404/500.

### 2026-12-17 — الترقية المؤسسية للخرائط ثلاثية الأبعاد (`MapLibre GL`) والأعلام الدولية (`flag-icons`) في `AdminWeb`
- **اعتماد حزم مفتوحة المصدر (`07-dependency-and-installation-gate.md`)**:
  - تثبيت `maplibre-gl@6.22.0` (`BSD-3-Clause`) و`flag-icons@7.8.0` (`MIT`) في `AdminWeb/package.json` (`0 vulnerabilities`).
- **الخرائط التفاعلية والكوكب ثلاثي الأبعاد والبحث الجغرافي (`AdminWeb`)**:
  - بناء مكون `InteractiveGeofenceMap` (`GeofenceInspectorCard` + نموذج الإضافة/التعديل في `GeographyFormDrawer`) لاستبدال شبكة SVG الثابتة بخرائط حية تدعم 3 أنماط (`خريطة` OpenStreetMap / Dark Canvas، `كوكب 3D` الكرة الأرضية ثلاثية الأبعاد بصور الأقمار الصناعية والحدود، `فضائية` Satellite + Labels)، مع دعم وضع **ملء الشاشة (`100vw × 100vh`)**، الدبوس القابل للسحب، الدوائر الكروية الجيوديسية (`createGeodesicCircleGeoJson`)، والربط المباشر بمسار العامل `maplibre-gl-worker.mjs?url`.
  - إضافة خدمة `geocodingService.ts` (بحث Nominatim + Photon المباشر بالاسم العربي والإنجليزي مع إبقاء حقول الإحداثيات فارغة عند الإضافة تطبيقاً لسياسة `Zero Fake Data` وإتاحة الإدخال اليدوي ضمن قسم قابل للطي).
  - ترقية `NationalFlagBadge` لدعم أكثر من 250 علماً قياسياً (`ISO-3166-1`) مع معاينة حية فورية أثناء كتابة رمز الدولة (`ISO2`)، وتوحيد نص زر التدرج إلى **`فتح المديريات`** / **`Open Districts`** في ملفات `geography.json`.
  - تحديث الرول [.agent/rules/11-ui-design-standards.md](.agent/rules/11-ui-design-standards.md) لحظر الخرائط الوهمية والقيم التجريبية المسبقة في النماذج وتعميم معايير التصميم وNano Banana على تطبيقات الموبايل بعد استكمال `AdminWeb`.
- **التحقق الشامل**:
  - اجتياز فحص الألوان المباشرة (`HARDCODED_COLOR_MATCHES=0`)، `oxlint` (`0` أخطاء/تحذيرات على 122 ملفاً)، `tsc -b && vite build` (`✓ built in 3.52s`)، والاختبار الحي في Chrome لوضع الخريطة والـ `3D Globe` وملء الشاشة والبحث الجغرافي والأعلام والوضع الداكن/الفاتح مع **0 أخطاء** في Console وReact وNetwork.

### 2026-12-17 — إكمال كتالوج المدن والمديريات وربط مزامنة `ShipperLocalDb` في `ShipperApp`
- **`Hamoola-Backend` (`Hamoola.Modules.Administration`)**:
  - بناء كياني `City` و`District` وإعدادات EF Core 10 (`CityConfiguration`, `DistrictConfiguration`, `xmin` -> `RowVersion`) واستبدال `CityCountReadModel` المؤقت بالكيانين الفعليين داخل `IAdministrationDbContext` و`AdministrationDbContext`.
  - تنفيذ شرائح `CitiesService`, `DistrictsService`, توسيع `GeographyCatalogMutationsService` (`ToggleActiveAsync` + `ReorderAsync` للمدن والمديريات مع حماية `isOtherOption = true` برمز `422`)، وبناء `PublicGeographySyncService` تحت `/api/v1/public/catalogs/geography/sync` للمزامنة الفارقّية للموبايل.
  - إضافة كافة مفاتيح الأخطاء الثنائية في `AdministrationResource.resx` (`en`) و`AdministrationResource.ar.resx` (`ar`)، واختبارات الوحدة في `CityAndDistrictTests.cs` (`11/11` UnitTests + `5/5` ArchitectureTests).
- **`AdminWeb` (`/catalogs/geography`)**:
  - التحقق الحي عبر المتصفح لشاشات المدن والمديريات ولوحة `GeofenceInspectorCard` (`200 OK` لجميع الطلبات، `0` أخطاء) مع إصلاح محاذاة حقل `نصف القطر (كم)` في واجهة RTL.
- **`ShipperApp` (`ShipperLocalDb v2` + معالج المواقع)**:
  - ترقية `ShipperLocalDb` (`schemaVersion = 2`) بإضافة 5 جداول كاش جغرافي محلي (`cached_catalog_versions`, `cached_countries`, `cached_regions`, `cached_cities`, `cached_districts`) وبذر نفس البذور الحقيقية (`02-seed-catalogs-baseline.sql`) كـ `Offline-First` (`v0`).
  - بناء `GeographySyncRepository` للاتصال الحي بـ `/api/v1/public/catalogs/geography/sync` وتحديث `CreateShipmentController` و`LocationsStepView` للاستعاضة عن `YemeniCityOption.presets` بالاختيار الهرمي الحقيقي (المحافظة -> المدينة -> المديرية -> حقل مخصص عند اختيار `"أخرى"`).
  - اجتياز `flutter analyze` (`0 issues`) و`18/18` اختباراً عبر `geography_sync_test.dart` و`local_drafts_sqlite_test.dart` و`shipments_flow_test.dart` (مع الإشارة بوضوح إلى تعثر اختبار مسبق غير مرتبط بالتعديل في `widget_test.dart` لشاشة `RegisterScreen` التابعة لمسار الحسابات).

---

## [مكتمل] — نظام تصميم الباك اند (`Backend Design System`) وترقية الميزة #1

### 2026-12-17 — اعتماد `BACKEND_DESIGN_GUIDELINES.md`، الترجمة `.resx`، توحيد العقود، وتفكيك `Geography`
- **الحوكمة والدليل المعماري**:
  - إنشاء [BACKEND_DESIGN_GUIDELINES.md](BACKEND_DESIGN_GUIDELINES.md) وتحديث [.agent/rules/00-workspace-boundaries.md](.agent/rules/00-workspace-boundaries.md) (إضافة القاعدة 6: التعلم المستمر وتطوير الرولز ببساطة متزنة بدون تعقيد مصطنع) و[01-backend-architecture.md](.agent/rules/01-backend-architecture.md) و[05-localization-and-rtl.md](.agent/rules/05-localization-and-rtl.md).
- **`Hamoola.BuildingBlocks` و`Hamoola.API`**:
  - توحيد غلاف `ApiResponse<T>` (`code`, `message`, `validationErrors`, `meta`, `traceId`) و`EndpointResultMapper` ونظام `.resx` (`SharedResource.resx` الافتراضي بالإنجليزية + `SharedResource.ar.resx` بالعربية عبر `Accept-Language`).
  - تفعيل `UseRequestLocalization`, `GlobalExceptionHandler` (`IExceptionHandler`), توثيق XML داخل Swagger UI مع مرشح هيدرز `Accept-Language` و`X-Dev-Actor-Role`، وضبط `"launchBrowser": true` و`"launchUrl": "swagger"` في `launchSettings.json`.
- **تطبيق مبدأ «فرّق تسد» على `Administration -> Geography` ومزامنة `AdminWeb`**:
  - تفكيك `CountriesAndRegionsService` (`685` سطراً) إلى: `GeographyAccessGuard`, `CatalogMutationSupport`, `CountriesService`, `RegionsService`, `GeographyCatalogMutationsService` مع موارد `AdministrationResource.resx` / `.ar.resx` وصفر نصوص ثابتة في C#.
  - توحيد حقل التزامن إلى `rowVersion` وتمرير `Accept-Language` تلقائياً في `AdminWeb` (`geography.types.ts`, `geographyApi.ts`, `GeographyCatalogPage.tsx`).
- **الاختبارات الآلية (`Hamoola.UnitTests` و`Hamoola.ArchitectureTests`)**:
  - إنشاء مشروعي الاختبارات في `Hamoola-Backend/tests/` مع `Microsoft.NET.Test.Sdk 17.14.1` و`xunit 2.9.3` و`xunit.runner.visualstudio 3.1.4` (واختبار المعمارية عبر `System.Reflection` بدون حزم إضافية).
  - نجاح `Hamoola.UnitTests`: `8/8` اختبارات (`0` فشل، `0` تخطي)، و`Hamoola.ArchitectureTests`: `5/5` اختبارات (`0` فشل، `0` تخطي — عزل الطبقات + تطابق 100% بين مفاتيح `.resx` العربية والإنجليزية).
  - التحقق الحي: `dotnet build` (`0` أخطاء/تحذيرات)، استجابة Swagger UI (`200 OK`)، رسائل `en` الافتراضية و`ar` عبر `Accept-Language` (`403`/`409`)، وإعادة التحقق الحي من `/catalogs/geography` مع **0 أخطاء** في Console/React/Network.

---

## [مكتمل] — الميزة #4: الشاحنات والمناولة (`Vehicles & Handling`)

### 2026-12-17 — اعتماد الخيار الهجين (Hybrid Option B) وتكامل «الشاحنات والمناولة» بالكامل
- **قاعدة البيانات (`hamoola_db_test`)**:
  - إضافة عمود `image_url text NULL` على الجداول الأساسية الثلاثة فقط: `administration.truck_types`، `administration.body_types`، و`administration.trailer_types` مع إبقاء `icon_key` إلزامياً وعدم إضافة `image_url` في `handling_requirements` أو `vehicle_presets` (تُستمد صورة التشكيلة تلقائياً من المقطورة ثم الهيكل ثم الشاحنة).
- **`Hamoola-Backend` (`Hamoola.Modules.Administration`)**:
  - بناء كيانات وإعدادات EF Core (`xmin` التفاؤلي) لـ `TruckType`, `BodyType`, `TrailerType`, `HandlingRequirement`, `HandlingRequirementBodyType`, `VehiclePreset` وتسجيلها في `IAdministrationDbContext` و`AdministrationDbContext`
  - بناء الخدمات: [TruckTypesService.cs](Hamoola-Backend/Modules/Administration/Hamoola.Modules.Administration/Application/Features/Vehicles/TruckTypesService.cs)، [BodyTypesService.cs](Hamoola-Backend/Modules/Administration/Hamoola.Modules.Administration/Application/Features/Vehicles/BodyTypesService.cs)، [TrailerTypesService.cs](Hamoola-Backend/Modules/Administration/Hamoola.Modules.Administration/Application/Features/Vehicles/TrailerTypesService.cs)، [HandlingRequirementsService.cs](Hamoola-Backend/Modules/Administration/Hamoola.Modules.Administration/Application/Features/Vehicles/HandlingRequirementsService.cs)، [VehiclePresetsService.cs](Hamoola-Backend/Modules/Administration/Hamoola.Modules.Administration/Application/Features/Vehicles/VehiclePresetsService.cs)، و[PublicVehicleCatalogSyncService.cs](Hamoola-Backend/Modules/Administration/Hamoola.Modules.Administration/Application/Features/Vehicles/Sync/PublicVehicleCatalogSyncService.cs).
  - تفعيل نقاط النهاية تحت `/api/v1/admin/catalogs/vehicles` (`versions`, `truck-types`, `body-types`, `trailer-types`, `handling-requirements`, `presets` مع `GET/POST/PUT`, `PATCH .../{id}/active`, `PUT .../reorder`) بالإضافة إلى `/api/v1/public/catalogs/vehicles/sync` ورسائل الموارد في `AdministrationResource.{resx,ar.resx}`.
  - **التحقق الخادمي**: نجاح `dotnet build Hamoola.slnx` (`0 Warning(s), 0 Error(s)`)، `Hamoola.UnitTests` (`27/27`)، `Hamoola.ArchitectureTests` (`5/5`)، واختبارات HTTP الحية على `http://localhost:5232` (بما في ذلك أخطاء `422` المترجمة `CustomTruckCannotPreset`, `RigidPresetRequiresBodyOnly`, و`ProtectedOtherLocked`).
- **`AdminWeb` (`/catalogs/vehicles-handling`)**:
  - توليد واعتماد تصميم `Nano Banana` أولاً (`hamoola_vehicles_handling_rtl_ui_1797514053204.jpg`).
  - إضافة `16` أيقونة متجهة أحادية الخط (`truckDyna`, `truckLorry`, `truckSixWheeler`, `truckTractorHead`, `bodyFlatbed`, `bodyDryBox`, `bodyReefer`, `bodyDropside`, `bodyTipper`, `bodyTanker`, `trailerLowbed`, `trailerContainer`, `handlingTarp`, `handlingChains`, `handlingLiftgate`, `handlingCrane`) في [iconNames.ts](AdminWeb/src/shared/components/icons/iconNames.ts) و[AppIcon.tsx](AdminWeb/src/shared/components/icons/AppIcon.tsx).
  - تحديث طبقة الأنواع، الـ API، التحقق التسلسلي (`Rule 09`)، شاشة الجدول، ودرج التحرير في `AdminWeb/src/features/vehicles-handling/*` وملفات الترجمة `ar/vehicles.json` و`en/vehicles.json` (`UUID`، `rowVersion`، `Accept-Language`، `X-Dev-Actor-Role`، `Hybrid Option B`، وتبديل حقول `Rigid`/`Articulated`).
  - **التحقق من البناء والمتصفح الحي**: `VEHICLES_HARDCODED_COLORS=0`، `oxlint` (`0 warnings, 0 errors`, `125 files`)، `vite build` (`✓ built in 2.46s`)، وفحص Chrome الحي على التبويبات الـ5 دون أي أخطاء Console/React/HTTP.

---

## [مكتمل] — الميزة #1: الدول والمحافظات (`Countries & Regions`)

### 2026-12-17 — تأسيس القاعدة وبناء وتكامل «الدول والمحافظات» (`Administration -> Geography`)
- **قاعدة البيانات (`hamoola_db_test` — PostgreSQL 18 + PostGIS 3.7.0)**:
  - إزالة قاعدتي `hamoola` و`hamoola_dev` القديمتين بناءً على تأكيدك وحصر التطوير في `hamoola_db_test`.
  - تطبيق السكريبتات الأربعة المحدّثة (`01-` إلى `04-`) بنجاح مع `ON_ERROR_STOP=1` (`23` جدولاً في `administration`، `7` في `transport_requests`، `8` في `marketplace`، `16` في `finance`).
- **`Hamoola-Backend` (`Hamoola.Modules.Administration`)**:
  - بناء كيانات `Country`, `Region`, `CatalogVersion`, `AdminAuditLog`, ومطبّع البحث `SearchTextNormalizer`.
  - إعداد خرائط EF Core 10 (`snake_case` + رمز التزامن `xmin`) مع `IAdministrationDbContext` و`CountriesAndRegionsService` (`AsNoTracking` projections, `409 Conflict` على تكرار ISO أو `xmin`, وكتابة `AdminAuditLog` وتحديث `CatalogVersions` في نفس المعاملة).
  - تفعيل نقاط النهاية تحت `/api/v1/admin/catalogs/geography`: `versions`, `countries` (`GET/POST/PUT`), `countries/{id}/regions`, `regions` (`POST/PUT`), `{level}/{id}/active`, `{level}/reorder`، ونقطة انتقالية `/custom-suggestions` (`[]`) لحين الميزة #2 مع عزل الدور (`Admin` / `SuperAdmin` فقط، و`403` لـ `FinanceAdmin`).
- **`AdminWeb` (`/catalogs/geography`)**:
  - إضافة وكيل Vite (`/api -> http://localhost:5232`) في [AdminWeb/vite.config.ts](AdminWeb/vite.config.ts) وتمرير دور المعاينة التطويري وتحصين جلب قائمة الاقتراحات الاختيارية في [GeographyCatalogPage.tsx](AdminWeb/src/features/geography-catalog/pages/GeographyCatalogPage.tsx).
  - **التحقق الحي الكامل (Backend + Browser E2E)**: نجاح `GET/POST/PUT`, `409 Conflict` عند إرسال `xmin` قديم، `403 Forbidden` مع `FinanceAdmin`, وعمل Trigger الحماية `Append-Only` على `admin_audit_log`، ثم فحص شاشة `/catalogs/geography` حياً في Chrome (`200 OK` لجميع الطلبات: `versions`, `countries` (`3` دول: اليمن `4` محافظات و`8` مدن، السعودية، الإمارات)، `custom-suggestions`، `regions` (`أمانة العاصمة`, `عدن`, `حضرموت`, `تعز`)، وعزل `FinanceAdmin`، مع **0 أخطاء** في Console/React/Network).
