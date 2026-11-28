# 11 — مرجع حقول البيانات والكيانات والأكواد المعتمدة للباك إند (`Data Fields, Entities & Enums`)

**الغرض:** توثيق الحقول والأنواع والإلزامية والقيم المغلقة (`Enums`) والقيود المستخلصة نصاً من الوثائق المعتمدة (`DEC-*`, `ADR-DB-*`, `DR-001..003`, `Cargo §§5–16`, `001–034`, `Oper §§1–13`, `FIN-001..027`, `ADM-SET-01`, `CARGO-MEDIA-01`) لعكسها بدقة على Domain Entities وDTOs وهجرات PostgreSQL.

> **قاعدة العزل (`ADR-DB-06`):** لا توجد أي Foreign Keys عبر حدود المخططات (`identity`, `user_management`, `administration`, `transport_requests`, `offers_agreements`, `finance`, `trips`, `communication`)؛ التكامل يتم عبر `UserId` / معرفات السجلات والعقود.

---

## 1. الهوية، الجلسات، الأجهزة، والإدارة (`identity` & `administration`)

### 1.1 الحسابات والجلسات والأجهزة
| الكيان / الجدول | الحقول المعتمدة والنوع | القيود والقواعد المرجعية |
|---|---|---|
| **الحساب (`AspNetUsers`)** | `Id (UUID)`, `PhoneNumber (String, Unique Globally)`, `PasswordHash`, `IsEnabled (Boolean)`, `CreatedAtUtc` | `DEC-ACC-02` (هاتف فريد عالمياً) · `ADM-USER-STATUS-01` (`IsEnabled` هو مصدر الحقيقة الوحيد لتفعيل الدخول). |
| **جلسة التسجيل (`registration_sessions` / `registration_processes`)** | `SessionId (UUID)`, `PhoneNumber (VARCHAR 20)`, `AccountType (VARCHAR 50)`, `CurrentStep (VARCHAR 50)`, `PayloadJson (JSONB)`, `IsCompleted (Boolean)`, `CreatedAtUtc`, `ExpiresAtUtc` | `DEC-REG-01..03`: صلاحية الجلسة 24 ساعة؛ تسبق إنشاء الحساب. `AccountType` يقبل: `Customer`, `Merchant`, `Driver`, `TransportOffice`, `TransportCompany`. |
| **تحدي OTP (`otp_challenges`)** | `OtpDigest (HMAC-SHA256 String)`, `Purpose`, `AttemptCount (max 5)`, `ResendCount (max 3 / 15m)`, `LastSentAtUtc (60s cooldown)`, `ExpiresAtUtc (5m)`, `PayloadJson (JSONB)` | `DEC-REG-03..04` — يُلغى الرمز السابق فور إصدار جديد ويُستخدم مرة واحدة فقط. |
| **الجهاز الموثوق (`identity.trusted_devices`)** | `DeviceId (UUID)`, `UserId (UUID)`, `DeviceUuid (VARCHAR 100)`, `DeviceName (VARCHAR 150)`, `DeviceType (VARCHAR 50)`, `OperatingSystem (VARCHAR 100?)`, `IsPrimary (Boolean)`, `TrustedAt (TIMESTAMPTZ)`, `ExpiresAt (TIMESTAMPTZ = +90d)`, `LastActiveAt` | `Unique (UserId, DeviceUuid)` · `DEC-DEV-01..05`: عدة أجهزة موثوقة، جهاز رئيسي واحد؛ منع حذف الرئيسي قبل النقل ومنع حذف آخر جهاز. |
| **الجلسة النشطة (`identity.sessions`)** | `SessionId (UUID)`, `UserId (UUID)`, `DeviceId (UUID)`, `RefreshTokenDigest`, `RefreshTokenExpiresAtUtc (+30d sliding)`, `CreatedAtUtc`, `MaxSessionExpiresAtUtc (+90d hard cap)`, `IsRevoked` | `IX_sessions_UserId_SingleActive` (`DEC-DEV-01`, `DEC-AUTH-02`): **جلسة نشطة واحدة فقط**؛ Access `15m`، Refresh `30d`، سقف مطلق `90d`. |
| **الموظف الإداري (`administration.employees`)** | `EmployeeId (UUID)`, `UserId (UUID Unique)`, `FullName (VARCHAR 150)`, `Email (VARCHAR 150)`, `Role (VARCHAR 50)`, `IsActive (Boolean)`, `CreatedAt (TIMESTAMPTZ)` | `DEC-ADM-02`: `Role ∈ {Admin, VerificationReviewer, Support, FinanceAdmin}` (و`SuperAdmin` عبر التأسيس). `IsActive` مستقل تماماً عن `AspNetUsers.IsEnabled` (`ADM-USER-STATUS-01`). |
| **سجل التدقيق (`administration.audit_logs`)** | `AuditId (UUID)`, `ActorUserId (UUID)`, `ActionType`, `EntityType`, `EntityId`, `Reason / PublicNote?`, `DetailsJson (JSONB)`, `OccurredAtUtc` | `ADR-DB-06`: **Append-Only** محمي بـ PostgreSQL Trigger `BEFORE UPDATE OR DELETE`. |
| **الإعدادات المركزية (`administration.system_settings`)** | `DeliveryConfirmationReminderHours = 24`, `DeliveryConfirmationEscalationHours = 48`, `MaxReviewChars = 500`, `FeaturedReviewsCount = 5`, `DefaultDisputeWindowDays = 7` (+ مخصص حسب نوع العملية), `PrivateCargoResponseHours = 24`, `PublicCargoBroadcastDays = 3`, `DriverAssignmentResponseTimeoutMinutes = 15`, `AccessTokenMinutes = 15`, `RefreshTokenDays = 30`, `SessionMaxDays = 90` | `ADM-SET-01`, `FIN-005`, `011/013/030/034`, `Oper §6`, `DEC-AUTH-02` — قابلة للتعديل من `AdminWeb` بدون تثبيت برمجي؛ **بدون** مستويات `Tier 1/2/3`. |
| **العملات (`administration.currencies`)** | `Code (YER | SAR | USD)`, `NameAr`, `IsActive`, `DisplayPriority` | `FIN-CUR-01`: عملات الإطلاق المعتمدة **فقط `YER`, `SAR`, `USD`**؛ **`OMR` مستبعد تماماً**. |
| **المرجع الجغرافي V1 (`countries`, `governorates`, `cities`, `transit_countries`, `routes`)** | `CountryId`, `RegionId / GovernorateId`, `CityId / DistrictId`, `TransitCountries`, `RouteOperationalStatus (Available | TemporarilySuspended | Disabled)` | `Cargo §6`: نطاق التشغيل في V1 يشمل **اليمن والسعودية** والمعابر؛ عُمان (`OM`) تبقى موثقة دون تفعيل مسار تشغيلي في V1. |

---

## 2. الملفات الشخصية، التوثيق (`KYC`)، السائقون والمركبات (`user_management`)

| الكيان | الحقول المعتمدة والنوع | الإلزامية والقيود |
|---|---|---|
| **الملف الموحد (`user_profiles`)** | `ProfileId (UUID)`, `UserId (UUID Unique 1:1)`, `AccountType / ProfileType`, `FullName`, `VerificationStatus (Draft | Submitted | UnderReview | ClarificationRequested | Rejected | Approved)`, `ExpectedRevision` | `ADR-DB-01/07`: علاقة 1:1 صارمة؛ `CanEdit = true` حتى بعد `Approved` (`DEC-KYC-03`). |
| **الأفراد (`individual_profiles` — Customer / Driver)** | `NationalIdOrPassportNumber (String)`, `DocumentType` | `ADR-DB-02`: **تفرد مطلق** على مستوى الأفراد (`Unique Index`). |
| **التاجر (`commercial_profiles`)** | `OwnerName`, `BusinessName`, `RegistrationNumber (String Unique)`, `TaxNumber (String?)`, `RegistryFrontImageId?`, `RegistryBackImageId?`, `RegistryPdfDocumentId?`, `TaxCardDocumentId?`, `AuthorizationDocumentId?` | `DEC-MERCH-01`, `ADR-DB-04`: السجل التجاري إلزامي (صورتان أو PDF)؛ الضريبية اختيارية/شرطية؛ التفويض مشروط عند اختلاف المقدم عن المالك/المدير. |
| **مقدم النقل (`transport_office_profiles` / `transport_provider_profiles`)** | `ProviderType (TransportOffice | TransportCompany)`, `OwnerFullName`, `BusinessName`, `OwnerIdentityDocumentId`, `RegistrationNumber (Unique)`, `TaxNumber?`, `TaxCardDocumentId?`, `TransportLicenseNumber (VARCHAR 50 Unique)`, `TransportLicenseExpiry (DATE)`, `TransportLicenseDocumentId (UUID)` | `DEC-OFFICE-01`, `DEC-COMP-01`, `ADR-DB-04`: نفس المستندات للنوعين مع بقاء `ProviderType` مستقلاً؛ لا يُشترط أسطول عند التسجيل. |
| **قضية وأحداث التوثيق (`verification_cases`, `verification_events`, `pending_profile_changes`)** | `CaseId`, `UserProfileId (Unique)`, `Status`, `SubmissionNumber (INT)`, `PublicNotes (TEXT)`, `InternalNotes (TEXT)`, `TargetedFields`, `TargetedDocuments`, `Snapshot (JSONB)`, `ChangesPayload (JSONB)` | `ADR-DB-05/08`, `DEC-KYC-03/04`, `DEC-KYC-REOPEN-01`: فصل العلني عن السري؛ زيادة `SubmissionNumber` ذاتياً عند إعادة التقديم بلا `/reopen`. |
| **رخصة السائق (`1:1` — `DR-001`)** | `DriverProfileId (Unique)`, `LicenseNumber (String)`, `LicenseType (HeavyTransport | PublicWorks | LightTransport)`, `LicenseStatus (Active | Expired | Suspended | Revoked)`, `IssueDate (Gregorian Date)`, `ExpiryDate (Gregorian Date)`, `IssuingAuthority (String)`, `FrontImageId (Required)`, `BackImageId (Required)` | `DR-001`: عدم تكرار بيانات الحامل الشخصية؛ `LightTransport` مخفية افتراضياً حسب بلد التشغيل (`country_vehicle_rules`). |
| **مجموعة النقل (`driver_transport_sets` — `1:1` — `DR-002/003`)** | `DriverProfileId (Unique)`, `VehicleType (Tractor | TractorWithTrailer | HeavyTruck | DumpTruck | RefrigeratedTruck | Dyna | TankerTruck | HeavyEquipmentTransportTruck)`, `BodyType (ClosedBox | OpenSidesBox | Flatbed | Refrigerated | LiquidTanker | HeavyEquipmentCarrier | ContainerCarrier | Tipper | CustomOther)`, `MaximumCapacityKg (Numeric > 0)`, `VolumeCapacityCubicMeters (Numeric?)` | `DR-002/003`: تخزن الحمولة القصوى بـ **`kg`** وتُعرض بالطن (`Ton`)؛ وتُحفظ هنا على المجموعة عند `TractorWithTrailer`. |
| **وحدات النقل (`driver_transport_units` — `DR-002/003`)** | `TransportSetId`, `UnitRole (SingleVehicle | Tractor | Trailer)`, `Brand (Req لمركبة/قاطرة، Opt لمقطورة)`, `Model (Req لمركبة/قاطرة، Opt لمقطورة)`, `ManufactureYear (Req)`, `PlateNumber (Req)`, `ChassisNumber (VIN Req Unique Globally)`, `Color (Req لمركبة/قاطرة، Opt لمقطورة)`, `BodyType (Req للمقطورة والمركبة المفردة)`, `RegistrationCardNumber (Req)`, `RegistrationIssueDate (Req)`, `RegistrationExpiryDate (Conditional per Country)`, `RegistrationAuthority (Req)`, `RegistrationFrontImageId (Req)`, `RegistrationBackImageId (Req)`, `OwnershipProofDocumentId (Opt — via TargetedDocuments)`, `UnitVerificationStatus (UnderReview | Approved | Rejected | ClarificationRequested)`, `FrontPhotoId`, `BackPhotoId`, `SidePhotoId`, `PlatePhotoId` (4 صور لكل وحدة) | `DR-003` و`VEH-OWN-01`: 4 صور للمنفردة أو 4+4 للقاطرة والمقطورة، حالات تحقق مستقلة لكل وحدة؛ طلب إثبات الملكية عبر `TargetedDocuments` للسائق المستقل فقط. *(لا تأمين ولا فحص ولا تصاريح في V1).* |

---

## 3. الحمولة، النشر، العروض، الاتفاقات، الشبكة، والأسطول (`transport_requests` & `offers_agreements`)

### 3.1 حقول الحمولة الموحدة (`cargo_drafts` & `published_cargos` — `028`, `Cargo §§5–11`, `CARGO-MEDIA-01`)
| المجموعة | الحقل والاسم التقني المقترح | النوع والإلزامية | القواعد والقيم المعتمدة |
|---|---|---|---|
| **البضاعة (`Cargo §5`)** | `CategoryId` / `SubcategoryId?` | UUID (رئيسية إلزامي) | من قوائم الخادم؛ تعطيل دون حذف حفاظاً على التاريخ. |
| | `CargoName` / `CargoDescription?` | String | الاسم إلزامي غير فارغ؛ الوصف اختياري. |
| | `Quantity` / `QuantityUnitId` | Numeric > 0 & UUID | **إلزاميان كلاهما** (`Cargo §5.4`). |
| | `TotalWeight` / `WeightUnitId` / `WeightAccuracy` | Numeric > 0, UUID, Enum | **إلزامية**؛ `WeightAccuracy ∈ {Confirmed, Estimated}` مع إظهار علامة «تقديري» للناقلين. |
| | `PackagingType` / `PackagingOtherText?` | Enum / String? | اختياري: `Bulk`, `Bags`, `Boxes`, `Pallets`, `Containers`, `Bundles`, `Other (+نص)`. |
| | `ThermalRequirement` | Enum (مستقل) | `Standard`, `Refrigerated`, `Frozen`, `Perishable`. |
| | `IsHazardous` | Boolean (مستقل) | `Yes` / `No` (تفاصيل النوع عند `Yes` ضمن المعلق استكماله). |
| | `SpecialHandlingRequirements[]` / `HandlingOtherText?` | Enum[] / String? | اختياري متعدد: `CraneLoading`, `CraneUnloading`, `TopLoading`, `ExtraLabor`, `Fragile`, `Other (+نص)`. |
| | `Length`, `Width`, `Height`, `DimensionUnitId` | Numeric > 0 & UUID | اختياري بقاعدة **الكل أو لا شيء** (الثلاثة معاً + الوحدة). |
| | `ProposedTransportBudget?`, `CurrencyCode?` | Numeric?, Enum? | اختياري استرشادي؛ `CurrencyCode ∈ {YER, SAR, USD}` (`OMR` مرفوض). |
| | `Photos[]` (حتى 5 صور) & `SupportingDocs[]` | MediaRefs | `CARGO-MEDIA-01`: صور (`JPG/JPEG/PNG/WEBP <= 5 MB`), مستندات (`PDF <= 15 MB`)، فحص Magic Bytes. |
| **المسار والتواريخ (`Cargo §11`)** | `Pickup`: `CountryId`, `RegionId`, `CityId`, `Latitude?`, `Longitude?`, `LocationDescription?` | IDs + GPS/Text | يجب توفير الإحداثيات أو الوصف النصي على الأقل. *(لقطة `Snapshot` عند اعتماد `GEO-DATA-02`)*. |
| | `Delivery`: نفس بنية `Pickup` | IDs + GPS/Text | موقع تحميل واحد + موقع تفريغ واحد فقط في `V1`. |
| | `CargoReadyDate` / `Time?`, `RequestedLoadingDate` / `Time?`, `RequestedDeliveryDate` / `Time?` | Date (>= اليوم) & Time? | قيد تسلسلي: `ReadyDate <= LoadingDate <= DeliveryDate`. |
| | `ExpectedTransitDuration` | Computed (Read-Only) | يحسبها النظام تقديرياً فقط؛ لا يدخلها التاجر ولا تلزم كميعاد تسليم. |
| **النشر والتوجيه (`029–034`)** | `RequiredVehicleType` (`DR-002` Enum) & `RequiredBodyType?` | Enum | تطابق مواصفات المركبة والسعة مع الوزن. |
| | `PublishingMode` / `TargetPath` | Enum (حصري) | `AllOffices`, `AllDrivers`, `SpecificOffice`, `SpecificDriver`, *(وللمكتب في حمولاتي يضاف `EndorsedNetworkDriver`)*. |
| | `CargoStatus` | Enum | `Draft`, `PublishedPublic`, `PublishedPrivate`, `ActiveWithOffers`, `UnderReview`, `Agreed`, `Cancelled`, `Expired`. |

### 3.2 طلب النقل، العرض، الاتفاق، الشبكة، والأسطول الداخلي
| الكيان | الحقول والحالات المعتمدة |
|---|---|
| **`TransportRequest` (`029`)** | `RequestId`, `CargoId`, `Status (Active | ...)`, ينشأ **فقط** عند أول عرض سعر (عام) أو قبول المزود (خاص). |
| **`Offer` (`005, 030–034`)** | `OfferId`, `CargoId`, `ProviderId`, `ProviderAccountType`, `OfferedAmount`, `CurrencyCode`, `EstimatedSchedule/Notes`, `Status ∈ {Submitted, UnderAgreementReview, Confirmed, Rejected, ClosedByOtherAssignment, ClosedByCancellation, ExpiredDueToRequestModification, Withdrawn}`. **ممنوع** أي `ParentOfferId` أو حقل عرض مضاد (`005`). |
| **`Agreement` (`031, 033`, `FIN-001 §7`, `FIN-011-07`)** | `AgreementId`, `CargoId`, `AcceptedOfferOrDispatchId`, `AgreedAmount`, `CurrencyCode (مثبت)`, `Status ∈ {PendingConfirmation, Confirmed, Rejected}`, `FinalConfirmerRole`, `TermsAcceptanceSnapshot (FIN-011-07)`, `PodRequirementsSnapshot (FIN-008)`, `DisbursementRatiosSnapshot (FIN-001 §7)`, `RejectionReasonCode?` ∈ `{ScheduleNotSuitable, RequirementsNotSuitable, PriceNotSuitable, TermsNotSuitable, TransportNoLongerNeeded, Other}`, `RejectionNote?` (**إلزامي عند `Other`**). |
| **`OfficeDriverNetwork` (`Cargo §15`, `FIN-019, 027`)** | `FacilityUserId`, `FacilityAccountType (TransportOffice | TransportCompany)`, `DriverUserId`, `IsEndorsed = true` (تُظهر للعموم شارة «مزكّى» فقط بلا عدد)، `AddedAtUtc`, `RemovedAtUtc?`, `RemovalReason? (اختياري)`. |
| **`InternalDriver` (`Cargo §16.1`, `D-03`)** | `InternalDriverId`, `FacilityUserId`, `FullName`, `Phone`, `LicenseNumber`, `LicenseExpiryDate`, `Availability (Available | OnTrip | Unavailable)` — **لا يوجد `UserId` منصة ولا محفظة**. |
| **`FacilityVehicle` (`VEH-OWN-01` — V1)** | `VehicleId`, `FacilityUserId`, `OwnershipType = 'Owned'` (**حصراً في V1 — لا `Leased`/`Managed`**), `VehicleTypeCode`, `BodyTypeLabel`, `PlateNumber`, `MaxLoadKg`, `SupportsRefrigeration`, `SupportsHazardous`, `Status (Available | OnTrip | Maintenance)`. |
| **`Assignment` (`Oper §1–7`, `034`, `OPR-ASN-01`, `OPR-TRK-01`)** | `AssignmentId`, `CargoId`, `AgreementId?`, `ExecutorKind (internal_driver | independent_driver)`, `SourcePath`, `DriverId`, `VehicleId` (مملوكة `Owned` للداخلي أو مجموعة المستقل المعتمدة), `TimeoutMinutesSnapshot (15 | 1440)`, `Status ∈ {Unassigned, PendingDriverResponse, Assigned, CancelledBeforePickup, ExpiredNoResponse}`, *(مع سجل `UnitChangeRequest` لطلب تغيير القاطرة/المقطورة المعتمدة عبر الإدارة في `OPR-TRK-01` وسجل تغيير المركبة المملوكة قبل البدء بالضوابط الـ 5)*. |

---

## 4. الرحلات، المالية، والشكاوى والتقييمات (`trips`, `finance`, `communication`)

| الكيان | الحقول والحالات المعتمدة |
|---|---|
| **`Trip` (`trips` — `034 §4`, `Oper §§8–13`, `FIN-005..010`)** | `TripId`, `CargoId`, `AssignmentId`, `UiStatus ∈ {ReadyToStart, InProgress, Completed}` (`جاهزة للبدء` / `جاري التنفيذ` / `مكتملة`), `PickupConfirmedAtUtc`, `PickupConfirmedByActor`, `LoadingPhotos[]` (مشروطة `Oper §9`, `JPG/JPEG/PNG/WEBP <= 5 MB`), `PickupDiscrepancyReported`, `OfficialTerminationAtPickupReason?` (`Oper §13`), `DeliveryConfirmedAtUtc`, `DeliveryRecipientName?`, `DeliveryNote?`, `PodMethod ∈ {PhotoAtDelivery, ElectronicSignature, RecipientOtp, GpsLocationTimestamp}` (`FIN-006..008`), `PodMediaRefs[]` (للسائق المستقل)، `DeliveryProofImage?` (اختيارية في إتمام الداخلي البسيط من `OfficeWeb`), `ReservationFlag` (القبول بتحفظ `FIN-010`), `DeliveryReminder24hSentAtUtc?`, `DeliveryEscalated48hAtUtc?`. |
| **`TripIncident` (`trip_incidents` — `FIN-011-05..06`, `CARGO-MEDIA-01`)** | `IncidentId`, `TripId`, `ReporterUserId`, `Description`, `EvidencePhotoIds[] (JPG/PNG/WEBP <= 5 MB)`, `ReportedLat?`, `ReportedLng?`, `CreatedAtUtc`. |
| **`Wallet & Ledger` (`finance` — `FIN-001..003`, `FIN-SEQ-01`)** | `WalletOwnerType ∈ {Customer, Merchant, TransportOffice, TransportCompany, Driver}` (**لا محفظة للداخلي**), `CurrencyCode ∈ {YER, SAR, USD}`, `AvailableBalance`, `ReservedBalance (مقيد الغرض)`, `PendingSettlementBalance`, `TotalEarnings`; القيود `Append-Only` والتصحيح بقيود عكسية فقط (`§17`) مع `IdempotencyKey`. |
| **`DepositRequest` (`5` حالات — `FIN-001 §8`)** | `DepositId`, `WalletId`, `Amount (> 0)`, `CurrencyCode`, `DepositMethod`, `ReceivingHamoolaAccountId`, `SenderAccountHolderName?`, `SenderAccountOrWalletNumber?`, `ReferenceNumber?`, `TransferAtUtc`, `ReceiptDocId?`, `Notes?`, **`Status ∈ {Pending, UnderReview, Confirmed, Rejected, Failed}`**, `RejectionOrFailureReason?` *(لا يُضاف الرصيد إلا عند `Confirmed` من `FinanceAdmin`)؛ `D-06` تمنع `Customer` غير الموثق*. |
| **`WithdrawalRequest` (`8` حالات — `FIN-001 §10`)** | `WithdrawalId`, `WalletId`, `Amount (> 0 <= AvailableBalance)`, `CurrencyCode`, `ReceivingMethod (BankTransfer | ElectronicWallet)`, `ServiceProvider`, `AccountHolderName`, `AccountOrWalletNumber`, `BankName?`, `Iban?`, `Branch?`, `WalletPhoneNumber?`, `DataAccuracyConfirmed (Boolean)`, `PayoutReference` (**إلزامي قبل `Completed`**), `TransferReceiptDocId?`, **`Status ∈ {Pending, UnderReview, Approved, Processing, Completed, Rejected, Failed, Cancelled}`**, `RejectionOrFailureReason?` *(عند `Rejected`/`Failed`/`Cancelled` يُحرر الحجز للـ `AvailableBalance` فوراً)*. |
| **`FinancialDispute & Compensation` (`FIN-002-02..05`)** | `DisputeId`, `OriginalOperationId`, `DisputeType`, `Reason`, `EvidenceDocIds[]`, `IsAfterDeadlineException (Boolean)`, `FinanceAdminDecision` (لا تعديل/صرف تلقائي)؛ و`PrePickupCompensationClaim` (`AgreementId`, `FacilityUserId`, `ClaimedAmount`, `SupportingDocIds[]`, `ApprovedAmount?`, `Status`, `ClawbackReceivableAmount?`). |
| **`Rating & Review` (`communication` — `FIN-012..026`, `ADM-SET-01`)** | `Channel ∈ {RequesterToProvider, RequesterToDirectDriver, FacilityToSubcontractedDriver, DriverToFacility}` (4 قنوات، **منع تقييم التاجر/العميل للداخلي**)، `TripId` (واحد لكل رحلة)، `Stars (1–5)`, `Comment (<= 500 chars from AdminSettings)`, `EditCount (max 1)`, `HelpfulVotes`, `IsReported`. |
| **`SupportTicket` (`ADM-SET-01`)** | `TicketId`, `QueueStatus`, `Priority`, `AssignedSupportUserId`, `RelatedTripOrCargoId?` — **بدون** مستويات تصعيد `Tier 1/2/3`. |
