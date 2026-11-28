# UserManagement Module Technical Reference (`Hamoola.UserManagement`)

**Status:** Verified against Working-Tree Source Code, EF Core Configurations & Migrations, `Hamoola.UserManagement.Tests` (`188/188` passed), and `hamoola_dev` PostgreSQL (`21` tables in `user_management`, `8/8` migrations applied)  
**Target Framework:** `.NET 10` (`net10.0`)  
**Module Entry Points:** `Hamoola.UserManagement.ModuleRegistration.RegisterUserManagementModule` -> `UserManagementModuleExtensions.AddUserManagementModule` ([`ModuleRegistration.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/ModuleRegistration.cs), [`UserManagementModuleExtensions.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/UserManagementModuleExtensions.cs)); Host mapping in [`Program.cs`](../../../Hamoola-Backend/Backend/Hamoola.API/Program.cs#L143-L149)  
**Related Governance:** [Module Boundaries](../module-boundaries.md) | [Module Folder Structure Standard](../module-folder-structure-standard.md) | [Architecture Decision Records](../architecture-decision-records.md) | [Identity Module Reference](../identity/identity-module-reference.md) | [TransportResources Module Reference](../transport-resources/transport-resources-module-reference.md)

---

## 1. Module Responsibility & Cross-Module Contracts (`Hamoola.BuildingBlocks`)

`Hamoola.UserManagement` owns user registration orchestration, `UserAccountType` and `ClientChannel` policies, `UserProfile` and the 6 `1:1` specialized profile entities, `UserProfileDraft` (Personal Identity + `CompanyMerchant` commercial draft isolation + `IndividualMerchant`/`TransportOffice`/`TransportCompany` `SpecializedPayload`), `DriverLicenseDraft` & `DriverOperationalEligibilityService`, commercial activity & company legal form catalogs, physical document metadata & durable upload lifecycle, immutable `VerificationSnapshot` records, and `VerificationRequest` ingestion/retry to `Administration`.

Cross-module communication uses `Hamoola.BuildingBlocks` contracts exclusively (zero direct project references to `Identity`, `Administration`, or `TransportResources`):

| Contract | Direction / Implementation | Responsibility |
|---|---|---|
| `IIdentityRegistrationOtp` & `IIdentityAccountProvisioning` | Consumed from `Identity` ([`RegistrationPhoneVerificationService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/RegistrationPhoneVerificationService.cs), [`CompleteRegistrationService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/CompleteRegistrationService.cs)) | Phone normalization/OTP verification and idempotent `Identity` account provisioning |
| `IVerificationCaseIngestionService` | Consumed from `Administration` ([`UserProfileDraftService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs), [`DriverLicenseDraftService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/DriverLicenseDraftService.cs), [`CommercialMerchantDraftService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/CommercialMerchantDraftService.cs), [`VerificationCaseIngestionRetryWorker.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/VerificationCaseIngestionRetryWorker.cs)) | In-process case creation in `Administration` (`AD-030`) with `DraftSubjectType` (`PersonalIdentity=1`, `DriverLicense=2`, `IndividualMerchantCommercial=6`, `CompanyMerchantCommercial=7`) |
| `IDriverVehicleVerificationStatusReader` | Consumed from `TransportResources` ([`FinalDriverVerificationCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/FinalDriverVerificationCoordinator.cs), [`DriverOperationalEligibilityService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/DriverOperationalEligibilityService.cs)) | Reads driver's approved integrated vehicles and active compatible `VehicleCombination` records (`HasValidOperationalVehicle`) |
| `IVerificationSnapshotReader` | Implemented by [`VerificationSnapshotReader.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/VerificationSnapshotReader.cs) | Reads immutable snapshots and streams SHA-256-verified snapshot documents for `Administration` |
| `IVerificationPromotionCoordinator` & `IDraftActionRequiredCoordinator` | Implemented by [`VerificationPromotionCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/VerificationPromotionCoordinator.cs), [`DraftActionRequiredCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/DraftActionRequiredCoordinator.cs) | Promotes approved `PersonalIdentity` snapshots (12-field or legacy `FullName` fallback) and reopens drafts as `ActionRequired` with per-document `Rejected` reasons |
| `IDriverLicensePromotionCoordinator` & `IDriverLicenseActionRequiredCoordinator` | Implemented by `DriverLicensePromotionCoordinator` & `DriverLicenseActionRequiredCoordinator` | Promotes approved `DriverLicense` snapshots to `DriverProfile` and triggers `IFinalDriverVerificationCoordinator`; reopens `DriverLicenseDraft` as `ActionRequired` |
| `IDriverLicenseVerificationStatusReader`, `IFinalDriverVerificationCoordinator`, `IDriverOperationalEligibilityService` | Implemented by [`DriverLicenseVerificationStatusReader.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/DriverLicenseVerificationStatusReader.cs), [`FinalDriverVerificationCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/FinalDriverVerificationCoordinator.cs), [`DriverOperationalEligibilityService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/DriverOperationalEligibilityService.cs) | Real DB-backed license status reader, atomic 3-gate `Driver` promotion (`Verified`, `VerifiedVersion = 1` once), and read-time operational eligibility evaluation |
| `ICommercialVerificationCoordinator` & `ICompanyRepresentativeGovernanceCoordinator` | Implemented by [`CommercialVerificationCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/CommercialVerificationCoordinator.cs), `CompanyRepresentativeGovernanceCoordinator` | Promotes `IndividualMerchantCommercial` / `CompanyMerchantCommercial` snapshots, syncs `merchant_selected_activities`, captures rep identity snapshot, and suspends/reactivates `AuthorizedRepresentative` |

---

## 2. Account Types, Channel Binding & Profile Architecture

### 2.1 Six Account Types & Channel Matrix
Sources: [`RegistrationProcess.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/RegistrationProcess.cs#L5-L13), [`UserProfile.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/UserProfile.cs#L3-L11), [`ChannelAccountTypePolicy.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/ChannelAccountTypePolicy.cs#L6-L31), [`20261125210002_PhaseC1SixAccountTypesAndCommercialProfiles.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Migrations/20261125210002_PhaseC1SixAccountTypesAndCommercialProfiles.cs#L15-L56)

| `UserAccountType` | Allowed `ClientChannel` | `1:1` Specialized Profile Entity (Table) | Transport Role |
|---|---|---|---|
| `Customer` | `Mobile` | `IndividualProfile` (`individual_profiles`) | Service requester |
| `IndividualMerchant` | `Mobile` | `IndividualMerchantProfile` (`individual_merchant_profiles`) | Individual commercial requester |
| `CompanyMerchant` | `CompanyWeb` | `CompanyMerchantProfile` (`company_merchant_profiles`) + `1:1` `AuthorizedRepresentative` (`authorized_representatives`) | Corporate requester (no fleet/driver access) |
| `Driver` | `Mobile` | `DriverProfile` (`driver_profiles`) + `1:1` `DriverLicenseDraft` (`driver_license_drafts`) | Transport provider |
| `TransportOffice` | `OfficeWeb` | `TransportOfficeProfile` (`transport_office_profiles`) | Freight broker/office |
| `TransportCompany` | `TransportCompanyWeb` *(Current Code; superseded by approved decision -> `OfficeWeb`)* | `TransportCompanyProfile` (`transport_company_profiles`) | Fleet transport provider |

- **Approved Channel Decision Update (2026-11-28):** Both `TransportOffice` and `TransportCompany` share the unified `OfficeWeb` registration/login channel, and `TransportCompanyWeb` is cancelled as an independent channel (while keeping `AccountType`, specialized profiles, verification rules, permissions, and post-login dashboards strictly separate). Code/test alignment in `ClientChannel.cs` and `ChannelAccountTypePolicy.cs` is pending subsequent code execution.

- **Immutability:** `AccountType` cannot be changed after creation, enforced in code and at the PostgreSQL level via triggers `trg_user_profiles_immutable_account_type` and `trg_registration_processes_immutable_account_type`, plus `CHECK` constraints for the 6 `account_type` values (`20261125210002_PhaseC1SixAccountTypesAndCommercialProfiles.cs:15-56`).
- **Admin Role Exclusion:** `Admin`, `SuperAdmin`, `VerificationReviewer`, `Support`, `FinanceAdmin`, and `PlatformManager` are never exposed in public registration (`AdminWeb` maps to `[]` in `ChannelAccountTypePolicy.cs:19`).
- **Channel Enforcement Scope:** Enforced on `GET /api/user-management/account-types` (`channel` query or `X-Hamoola-Client-Channel` header; `422 InvalidChannel` on invalid enum, returns all 6 if omitted) and `POST /api/user-management/registrations` (`403 AccountTypeNotAllowedForChannel` when `X-Hamoola-Client-Channel` header is supplied and mismatched; optional if header is omitted). **Caveat:** `ClientChannel` is **not** enforced in `Identity` login/session endpoints.

### 2.2 Registration & Atomic Profile Provisioning
Sources: [`RegistrationApiEndpoints.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/RegistrationApiEndpoints.cs), [`PostgreSqlUserProfileCreationService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/PostgreSqlUserProfileCreationService.cs), [`RegistrationProfileRetryService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/RegistrationProfileRetryService.cs)

- **Atomic Profile Creation:** `PostgreSqlUserProfileCreationService` creates `UserProfile` (`VerificationStatus = "Unverified"`, `VerifiedVersion = 0`, `FullName` = registration display name) and the matching `1:1` specialized profile row in a single PostgreSQL transaction. It does **not** eagerly create `UserProfileDraft`; `UserProfileDraftService.EnsureDraftExistsAsync` lazily creates `UserProfileDraft` (`DraftStatus = "Draft"`, `EditVersion = 1`) on first access, copying `profile.FullName` ([`UserProfileDraftService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L1159-L1190)).
- **Recovery on Profile Creation Failure:** If `Identity` creation succeeds and `UserManagement` profile creation fails transiently, `POST /registrations/{id}/complete` returns `202 Accepted` (`IdentityCreated`/`PendingProfileCreation`/`RetryPending`), and `RegistrationProfileRetryService` retries in the background.

---

## 3. HTTP API Endpoints

All endpoints are mapped in [`Program.cs`](../../../Hamoola-Backend/Backend/Hamoola.API/Program.cs#L143-L149). Note that [`ModuleRegistration.MapUserManagementModuleEndpoints`](../../../Hamoola-Backend/Backend/Modules/UserManagement/ModuleRegistration.cs#L25-L34) omits `MapDriverLicenseDraftEndpoints()`.

### 3.1 Registration (`RegistrationApiEndpoints.cs`)
| Method | Route | Auth / Rate Limit | Verified Behavior |
|---|---|---|---|
| `GET` | `/api/user-management/account-types` | Public | Optional `?channel=` or `X-Hamoola-Client-Channel`; returns allowed `UserAccountType` options (`422 InvalidChannel` if invalid) |
| `POST` | `/api/user-management/registrations/phone/validate` | Public | Normalizes Yemeni phone (`422 InvalidPhoneNumber`, `409 PhoneNumberAlreadyRegistered`) |
| `POST` | `/api/user-management/registrations` | Public / `registration-start-ip` | Idempotent start; enforces `X-Hamoola-Client-Channel` if supplied (`403 AccountTypeNotAllowedForChannel`); requires approved `TermsVersion` (`["local-test-v1"]` in dev) |
| `POST` | `/api/user-management/registrations/recover` | Public / `registration-start-ip` | Recovers pending registration by original `IdempotencyKey` |
| `GET` | `/api/user-management/registrations/{registrationBindingId:guid}` | `X-Registration-Access-Token` | Returns registration state |
| `POST` | `/api/user-management/registrations/{registrationBindingId:guid}/otp/verify` | `X-Registration-Access-Token` / `registration-verify-ip` | Verifies OTP and binds verification proof |
| `POST` | `/api/user-management/registrations/{registrationBindingId:guid}/otp/resend` | `X-Registration-Access-Token` / `registration-start-ip` | Resends OTP within cooldown/hourly limits |
| `POST` | `/api/user-management/registrations/{registrationBindingId:guid}/access/refresh` | `X-Registration-Access-Token` | Rotates still-valid registration access token |
| `POST` | `/api/user-management/registrations/{registrationBindingId:guid}/complete` | `X-Registration-Access-Token` | Provisions `Identity` user + `UserManagement` profile (`200` or `202 Accepted` if profile creation is queued for retry) |

### 3.2 Personal Identity Draft & Historical Snapshots (`DraftApiEndpoints.cs`)
Source: [`DraftApiEndpoints.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/DraftApiEndpoints.cs#L18-L238) (all `.RequireAuthorization()`)

| Method | Route | Auth / Limits | Verified Behavior |
|---|---|---|---|
| `GET` | `/api/user-management/profiles/me/draft` | Authenticated owner | Lazily creates `UserProfileDraft` (`EditVersion = 1`) if missing; returns `UserProfileDraftViewDto` including live `RejectionInfo` (`RejectedAtUtc`, `RejectionReasonSummary`, `SubmissionNumber`) and `Documents[]` (`11` fields per doc) |
| `PUT` | `/api/user-management/profiles/me/draft/identity` | Authenticated owner | Requires `ExpectedEditVersion`; saves 12-field `PersonalIdentityPayload`; strips legacy `gender`/`email`/`additionalFields`; derives `draft.FullName` without auto-splitting legacy `FullName`; blocks `Frozen`/`Submitted`/`UnderReview` (`409`) |
| `PUT` | `/api/user-management/profiles/me/draft/specialized` | Authenticated owner | Saves `SpecializedPayload`; rejects `commercialRegistrationNumber`/`taxNumber` for `Customer` and rejects fleet/vehicle keys for `CompanyMerchant`/`Driver` |
| `POST` | `/api/user-management/profiles/me/draft/resume` | Authenticated owner | Transitions `Frozen` -> `Draft` (`ResumedAtUtc`, `LastActivityAtUtc`, `EditVersion++`); idempotent `200 OK` if not `Frozen` |
| `GET` | `/api/user-management/profiles/me/draft/readiness` | Authenticated owner | Read-only (`DraftReadinessDto`); checks non-`Frozen`, 12 identity fields, required docs, no `Rejected` or `PendingPromotion` docs, and `SpecializedPayload` for `TransportOffice`/`TransportCompany` |
| `POST` | `/api/user-management/profiles/me/draft/submit` | Authenticated owner | Blocks `Frozen`, `Submitted`, `UnderReview`, active `VerificationRequest`, or unreplaced `Rejected` docs (`409 REJECTED_DOCUMENTS_NOT_REPLACED`); creates `VerificationSnapshot`, `VerificationSnapshotDocuments`, `VerificationRequest` (`DraftSubjectType = PersonalIdentity`), and calls `IVerificationCaseIngestionService` (`200 OK`) |
| `POST` | `/api/user-management/profiles/me/draft/documents` | Owner / 16 MiB req (15 MiB file) | Durable upload via `DocumentUploadCoordinator`; returns `201 Created` (`409 DOCUMENT_ALREADY_EXISTS` / `DOCUMENT_UPLOAD_PENDING_RECOVERY` on duplicate active type) |
| `PUT` | `/api/user-management/profiles/me/draft/documents/{documentId:guid}` | Owner / 16 MiB req (15 MiB file) | Durable replacement (`OD-SC10-01`): creates new `ProfileDocument`, marks old `Superseded` (preserving `ReplacedDocumentPreviousStatus`), returns `200 OK` |
| `DELETE` | `/api/user-management/profiles/me/draft/documents/{documentId:guid}?expectedEditVersion=...` | Authenticated owner | Uses `DocumentReferenceGuard`: marks `Superseded` if referenced in `VerificationSnapshotDocuments`, else deletes DB row and physical file |
| `GET` | `/api/user-management/profiles/me/draft/documents/{documentId:guid}/stream` | Owner or `Admin`/`VerificationReviewer` | Streams active draft doc (`Cache-Control: private, no-store`); hides `PendingPromotion` |
| `GET` | `/api/user-management/snapshots/{snapshotId:guid}/documents/{snapshotDocumentId:guid}/stream` | `Admin`, `VerificationReviewer`, or `SuperAdmin` | Optional `?download=true`; streams immutable snapshot file (`Cache-Control: private, no-store`); returns `404` if missing or `FILE_MISSING` |

### 3.3 Commercial Merchant Drafts & Catalogs (`CommercialMerchantDraftEndpoints.cs`, `CommercialActivityEndpoints.cs`, `CompanyLegalFormEndpoints.cs`)
Sources: [`CommercialMerchantDraftEndpoints.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/CommercialMerchantDraftEndpoints.cs), [`CommercialActivityEndpoints.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/CommercialActivityEndpoints.cs), [`CompanyLegalFormEndpoints.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/CompanyLegalFormEndpoints.cs)

| Method | Route | Auth / Role | Verified Behavior |
|---|---|---|---|
| `GET` | `/api/user-management/commercial-activities` | Public | Lists active eligible transport/shipping/logistics activities (`7` seeded by `CommercialActivityCatalogSeeder`) |
| `GET` | `/api/user-management/admin/commercial-activities` | `Admin`, `SuperAdmin`, or `VerificationReviewer` | Lists all catalog activities |
| `POST` / `PUT` | `/api/user-management/admin/commercial-activities` (`/{id:guid}`) | `Admin` or `SuperAdmin` | Creates/updates configurable `CommercialActivityCatalog` entries |
| `GET` | `/api/user-management/company-legal-forms` | Public | Lists `6` active seeded `CompanyLegalFormCatalog` entries ordered by `DisplayOrder` |
| `GET` | `/api/user-management/merchants/me/draft/commercial` | Authenticated owner | Returns merchant commercial draft (`409 IDENTITY_APPROVAL_REQUIRED` for `CompanyMerchant` if `!IsIdentityApproved`) |
| `PUT` | `/api/user-management/merchants/me/draft/commercial/individual` | Authenticated `IndividualMerchant` | Saves 10-field individual merchant payload (`IndividualMerchantDraft`) |
| `PUT` | `/api/user-management/merchants/me/draft/commercial/company` | Authenticated `CompanyMerchant` | Saves company & legal representative payload into `CommercialPayload` with `CommercialEditVersion` OCC; requires `IsIdentityApproved` |
| `POST` | `/api/user-management/merchants/me/draft/commercial/documents` | Authenticated merchant | Uploads commercial registry / tax card / formation / representative proof documents (`15 MiB` max via `DocumentUploadCoordinator`) |
| `GET` | `/api/user-management/merchants/me/draft/commercial/readiness` | Authenticated merchant | Evaluates field, legal form, activity, representative basis, and document readiness |
| `POST` | `/api/user-management/merchants/me/draft/commercial/submit` | Authenticated merchant | Creates snapshot + `VerificationRequest` (`IndividualMerchantCommercial` or `CompanyMerchantCommercial`) and ingests into `Administration` |

### 3.4 Driver License Draft & Operational Eligibility (`DriverLicenseDraftEndpoints.cs`)
Source: [`DriverLicenseDraftEndpoints.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/DriverLicenseDraftEndpoints.cs) (`.RequireAuthorization()`, mapped in `Program.cs:146`)

| Method | Route | Auth | Verified Behavior |
|---|---|---|---|
| `GET` | `/api/user-management/drivers/me/draft/license` | Authenticated `Driver` | Returns or initializes `1:1` `DriverLicenseDraft` (`AccountType == Driver` enforced) |
| `PUT` | `/api/user-management/drivers/me/draft/license` | Authenticated `Driver` | Saves 5 fields (`LicenseNumber`, `LicenseType`, `IssueDate`, `ExpiryDate`, `IssuingAuthority`); enforces `ExpiryDate == IssueDate.AddYears(5)` |
| `GET` | `/api/user-management/drivers/me/draft/license/readiness` | Authenticated `Driver` | Checks all 5 fields + `LicenseFrontImage` & `LicenseBackImage` + no unreplaced `Rejected` docs (expired `ExpiryDate` allowed) |
| `POST` | `/api/user-management/drivers/me/draft/license/documents` | Authenticated `Driver` | Uploads `LicenseFrontImage` or `LicenseBackImage` (`.jpg`/`.jpeg`/`.png` only) into `profile_documents` via `DocumentUploadCoordinator` |
| `POST` | `/api/user-management/drivers/me/draft/license/submit` | Authenticated `Driver` | Creates `VerificationSnapshot` + `VerificationRequest` (`DraftSubjectType = DriverLicense`) and ingests into `Administration` |
| `GET` | `/api/user-management/drivers/me/operational-eligibility` | Authenticated user | Evaluates `DriverOperationalEligibilityService.EvaluateEligibilityAsync` in real time |

### 3.5 Physical Document Storage & Legacy Profile Endpoints (`DocumentStorageApiEndpoints.cs`, `ProfileApiEndpoints.cs`)
Sources: [`DocumentStorageApiEndpoints.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/DocumentStorageApiEndpoints.cs), [`ProfileApiEndpoints.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/ProfileApiEndpoints.cs)

- **`DocumentStorageApiEndpoints` (`/api/user-management/documents`, mapped via `ProfileApiEndpoints.cs:22`):**
  - `POST /upload` (16 MiB request / 15 MiB file), `GET /{documentId:guid}` (owner or `Admin`/`VerificationReviewer`, `Cache-Control: private, no-store`, range processing enabled), `DELETE /{documentId:guid}` (owner only; `409 Conflict` if referenced in `VerificationSnapshotDocuments`), `GET /me`.
- **Legacy `ProfileApiEndpoints` (`/api/user-management/profiles/me` and `/api/user-management/verifications/*`):**
  - `GET`/`PUT /profiles/me`, `POST /profiles/me/documents/{documentType}` (dual-writes to `IPhysicalDocumentStorageService` and legacy `InMemoryProfileDocumentStore`), `GET /profiles/me/documents/{documentId:guid}/content`, `DELETE /profiles/me/documents/{documentId:guid}`, `GET /verifications/requirements`, `POST /verifications`, `GET /verifications/me`, `GET /verifications/{verificationId:guid}`.
  - Deprecated reviewer endpoints (`/api/user-management/verifications/review-*`, policy `"VerificationReviewer"`) remain mapped and explicitly marked `[DEPRECATED per AD-014]` (`ProfileApiEndpoints.cs:214-217`).

---

## 4. Verified Domain Rules & Lifecycles

### 4.1 Personal Identity Draft (`PersonalIdentityPayload` & Lifecycle)
Sources: [`PersonalIdentityPayload.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/PersonalIdentityPayload.cs), [`UserProfileDraftService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs)

- **12 Mandatory Fields:** `FirstName`, `FatherName`, `GrandfatherName`, `FamilyName`, `IdentityType` (`NationalIdCard` only), `Nationality` (`Yemeni` only), `NationalId`, `IssuingAuthority`, `IssueDate`, `ExpiryDate`, `PlaceOfBirth`, `DateOfBirth` (Gregorian `DateOnly`, `yyyy-MM-dd`). Backend validates presence and date parsing; Flutter owns format/regex validation. Expired `ExpiryDate` is allowed on submission (Admin evaluates validity). `Gender`/`Email`/`AdditionalFields` are stripped on save; legacy `FullName` is never auto-split.
- **Required Documents (`UserProfileDraftService.cs:1264-1271`):** `PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie` (`.jpg`/`.jpeg`/`.png` only) for all 6 account types, plus `CommercialRegistryPdf` and `TransportAuthorityLicensePdf` (and `SpecializedPayload`) for `TransportOffice` and `TransportCompany`.
- **3-Version Semantics (`UserProfile`):**
  - `EditVersion`: Optimistic concurrency counter on `UserProfileDraft` (starts at `1`).
  - `OfficialIdentityVersion`: `0` before approval or when a legacy unstructured (`FullName`-only) snapshot is approved (`OfficialIdentityPayload = null`, `IsIdentityApproved = true`, `ApprovedIdentitySnapshotId = snapshotId`); `1` on first structured identity approval; `+1` per subsequent new approved identity `SnapshotId`.
  - `VerifiedVersion`: `0` before final eligibility; `1` on first final `Verified` promotion — never incremented by later identity/license/commercial updates or retries.
- **Draft States:** `Draft` <-> `Frozen` (90 days idle via `DraftInactivityWorker`, exempting empty `EditVersion == 1 && CommonIdentityPayload == null && SpecializedPayload == null`), `Submitted`, `ActionRequired` (set by `DraftActionRequiredCoordinator` on rejection with `EditVersion++` and per-doc `Rejected` status), `Approved`.

### 4.2 Commercial & CompanyMerchant Verification (`Phase C1` + `Phase C2`)
Sources: [`CommercialMerchantDraftService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/CommercialMerchantDraftService.cs), [`CompanyDraftDateValidator.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Commercial/CompanyDraftDateValidator.cs), [`CommercialVerificationCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/CommercialVerificationCoordinator.cs)

- **Strict Gate (`CompanyMerchant`):** Every `/merchants/me/draft/commercial/*` endpoint returns `409 Conflict` (`IDENTITY_APPROVAL_REQUIRED`) until `UserProfile.IsIdentityApproved == true`.
- **Commercial Draft Isolation (`UserProfileDraft`):** `CompanyMerchant` uses `CommercialPayload`, `CommercialDraftStatus` (`NotStarted` | `Draft` | `Submitted` | `Approved`), `CommercialEditVersion`, `CommercialLastActivityAtUtc`, and `CommercialUpdatedAtUtc` (with read-only fallback from legacy `SpecializedPayload` stripping identity fields); `IndividualMerchant` uses `SpecializedPayload`, `DraftStatus`, and `EditVersion`.
- **`IndividualMerchant` (10 Mandatory Fields):** `BusinessName`, `CommercialRegistrationNumber`, `PrimaryActivityCode`, `BusinessActivityName`, `IssuingOffice`, `RegistrationDate`, `RenewalOrExpiryDate`, `RegisteredAddress`, `City`, `BusinessDescription`, plus `>= 1` eligible activity and commercial registry doc (`CommercialRegistryPdf` or Front+Back). `TaxNumber` and `TaxCard` are optional.
- **`CompanyMerchant` Fields & Legal Forms:**
  - Mandatory: `CompanyLegalName`, `LegalFormCode` (`OtherLegalFormName` if `RequiresCustomNameInput`), `CommercialRegistrationNumber`, `RegistrationDate`, `IssuingOffice`, `Governorate`, `District`, `RegisteredAddress`, `CompanyPurpose`, `RegisteredActivitiesText`, `>= 1` eligible `SelectedActivityIds`, `RepresentativeCapacity`, `RepresentationBasis` (`CompanyDocuments`, `AdministrativeAppointment`, `CompanyAuthorization`, `LegalPowerOfAttorney` with basis-specific `IssuingAuthority`/`IssueDate`/`ScopeOfPowers`), registry doc, legal-form formation doc(s) (accepting `CombinedFormationDocument` when `AllowsCombinedFormationDocument`), and rep proof doc (unless `ProofDocumentType` references an already-uploaded accepted official doc).
  - Optional: `TradeName`, `RenewalOrExpiryDate`, `RegisteredCapital`, `TaxNumber`, `TaxCard`, `OfficialEmail`, `OfficialPhone`, `PrimaryActivityCode`, `SecondaryActivitySummary`, `BusinessDescription`.
  - Rejects `Sole`/`فرد`/`محاص`/`SinglePersonLLC`/`IndividualEstablishment`. `CompanyDraftDateValidator` enforces non-future registration/issue dates and `ExpiryDate >= IssueDate` (`400 INVALID_DATE_CONSISTENCY`), while allowing expired dates to be submitted for Admin review.
  - `SaveCompanyMerchantDraftAsync` ignores legacy nullable representative identity fields on `UpdateCompanyMerchantDraftRequest` and derives rep identity from `UserProfile.OfficialIdentityPayload`.
  - `AD-013` non-regression: While `IsCommercialApproved == true`, `DraftSelectedActivityIds` are held in `CommercialPayload` and `merchant_selected_activities` is synced only upon approval in `CommercialVerificationCoordinator.PromoteCommercialAsync` (which also freezes `ApprovedIdentitySnapshotId`, `ApprovedIdentityVersion`, `FullName`, `IdentityDocumentType`, `IdentityDocumentNumber`, and sets `RepresentativeStatus = Active`).
- **Approved Policy Alignment Note (`AD-033`..`AD-036` — 2026-11-28, pending code alignment):**
  - Per `AD-033`–`AD-035`, merchant commercial activity catalog selection (`SelectedActivityIds`), `PrimaryActivityCode`, `BusinessActivityName`, `CompanyPurpose`, `RegisteredActivitiesText`, `BusinessDescription`, and `SecondaryActivitySummary` are no longer required for `IndividualMerchant` or `CompanyMerchant`, and catalog endpoints are classified as `Deprecated` (while keeping schemas/DTOs intact for backward compatibility).
  - Per **`AD-036`** (applies to `IndividualMerchant` and `CompanyMerchant`), the system collects the registrant's Personal Identity and required legal/entity documents for Admin review **without** enforcing a registration-time delegation/representation workflow or verifying registrant capacity programmatically. Therefore: (a) programmatic readiness gating on `RepresentationBasis`/`RepresentativeCapacity`/basis-specific authorization fields in `CommercialMerchantDraftService` and `ApplicantIsRegisteredOwnerOrManager` in legacy `ProfileVerificationApplicationService` conflicts with `AD-036` and is slated for relaxation while retaining legal document upload support for Admin review; and (b) post-approval representative replacement, account transfer, company sub-users/employee permissions, and automated authorization-expiry/revocation workflows are **out of current scope** (making `CompanyRepresentativeGovernanceCoordinator` / `RepresentativeStatus` post-approval management non-essential for current V1 scope except as retained code pending alignment).

### 4.3 Driver License & Operational Eligibility
Sources: [`DriverLicenseDraftService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/DriverLicenseDraftService.cs), [`DriverOperationalEligibilityService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/DriverOperationalEligibilityService.cs), [`FinalDriverVerificationCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/FinalDriverVerificationCoordinator.cs)

- **5 Fields + 2 Images:** `LicenseNumber` (string), `LicenseType` (`HeavyTransport=1 | PublicWorksVehicles=2 | LightTransport=3`), `IssueDate`, `ExpiryDate` (`== IssueDate.AddYears(5)` enforced), `IssuingAuthority`; documents `LicenseFrontImage` & `LicenseBackImage` stored in `profile_documents` (no separate `driver_license_documents` table). Expired `ExpiryDate` is allowed on submission; no `LicenseStatus` input field exists.
- **Final Driver Verification (`FinalDriverVerificationCoordinator`):** Promotes `UserProfile.VerificationStatus = "Verified"` (`VerifiedVersion = 1` once) only when `IsIdentityApproved`, `DriverLicenseVerificationStatusReader` (`DriverProfiles.IsDriverLicenseApproved && ApprovedLicenseSnapshotId.HasValue`), and `DriverVehicleVerificationStatusReader` (`HasApprovedIntegrated || HasApprovedCombination`) are all true. `VerificationStatus` is never downgraded when documents later expire.
- **Operational Eligibility (`DriverOperationalEligibilityService`):** Read-time UTC date check (`ExpiryDate >= todayUtc`, inclusive): requires `VerificationStatus == "Verified"`, `IsIdentityApproved && ApprovedIdentitySnapshotId.HasValue`, `IsDriverLicenseApproved && ApprovedLicenseSnapshotId.HasValue && LicenseExpiryDate >= todayUtc`, and `IDriverVehicleVerificationStatusReader.HasValidOperationalVehicle`. Blocking reasons: `DRIVER_PROFILE_NOT_FOUND`, `DRIVER_NOT_VERIFIED`, `IDENTITY_NOT_APPROVED`, `DRIVER_LICENSE_NOT_APPROVED`, `DRIVER_LICENSE_EXPIRED`, `VEHICLE_STATUS_UNAVAILABLE`, `NO_APPROVED_VALID_VEHICLE`.

### 4.4 Physical Document Storage, Durable Upload & Background Workers
Sources: [`PhysicalStorageOptions.cs`](../../../Hamoola-Backend/Backend/BuildingBlocks/Storage/PhysicalStorageOptions.cs), [`FileIntegrityValidator.cs`](../../../Hamoola-Backend/Backend/BuildingBlocks/Storage/FileIntegrityValidator.cs), [`DocumentUploadCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Storage/DocumentUploadCoordinator.cs)

- **Storage Validation (`AD-017`/`AD-018`):** Zero `bytea` in PostgreSQL. `MaxFileSizeBytes = 15 MiB` (HTTP `413` above limit), `AllowedExtensions = [".jpg", ".jpeg", ".png", ".pdf"]` (with `PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`, `LicenseFrontImage`, `LicenseBackImage` restricted to `[".jpg", ".jpeg", ".png"]`), Magic Bytes signature matching, path traversal blocking, SHA-256 hex digest, and `TempDirectoryName = "temp"` (`TempFileRetentionHours = 24`). Permanent path: `{accountTypeLower}/{yyyy}/{MM}/{targetDocumentId:N}{ext}`.
- **Durable Upload Lifecycle (`AD-020`/`AD-029`):** 7-state `DocumentUploadOperation` (`Initiated`, `FilesStaged`, `DatabaseCommitted`, `FilesPromoted`, `Completed`, `Failed`, `Compensated`), 2-minute lease, 5-step retry backoff (`5s, 30s, 2m, 5m, 15m`), partial unique index `ix_profile_documents_user_profile_id_document_type_active` (`WHERE document_status != 'Superseded'`), and `ReplacedDocumentPreviousStatus` compensation restoring the prior status (`Uploaded` or `Rejected`) only when no newer active doc exists and never altering snapshot-referenced documents.
- **6 Background Workers:**
  1. `RegistrationCleanupService` (poll `1m`) — expires pending registrations and stale registration ops.
  2. `RegistrationProfileRetryService` (poll `30s`) — retries pending profile creations.
  3. `DocumentCleanupWorker` (poll `CleanupIntervalMinutes`, default `60m`) — deletes expired `temp` files not referenced by active upload ops, and proven orphan permanent files `>= 24h` old absent from `profile_documents`, `verification_snapshot_documents`, and non-`Compensated` `document_upload_operations`.
  4. `DocumentUploadRecoveryWorker` (poll `10s`, batch `20`) — recovers stuck/pending `DocumentUploadOperations`.
  5. `DraftInactivityWorker` (poll `1h`) — freezes `UserProfileDraft.DraftStatus` after `90 days` idle (exempting empty drafts; does **not** freeze `CommercialDraftStatus` or `DriverLicenseDraft`).
  6. `VerificationCaseIngestionRetryWorker` (poll `15s`, batch `20`, 2-min lease, max `6` attempts = 1 initial + 5 retries `[30s, 2m, 5m, 15m, 30m]`) — retries failed/expired `VerificationRequest` ingestion into `Administration`.

---

## 5. Database Schema (`user_management`) & Applied Migrations

`UserManagementDbContext` targets schema `"user_management"` (`__EFMigrationsHistory` in `"user_management"`).

### 5.1 Applied EF Core Migrations (8/8 Applied in `hamoola_dev`)
Location: `Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Migrations/`

| # | Migration ID | Scope |
|---:|---|---|
| 1 | `20261123220230_InitialUserManagementSchema` | Initial schema (`user_profiles`, specialized tables, `profile_documents`, `registration_processes`, `registration_operations`, `verification_requests`) |
| 2 | `20261124014007_Phase3DraftManagementSchema` | `user_profile_drafts`, `verification_snapshots`, `verification_snapshot_documents`, active document partial unique index |
| 3 | `20261124205148_AccountTypeSingleSourceOfTruth` | AccountType canonicalization constraints |
| 4 | `20261125002714_AddDurableUploadAndCaseIngestionLifecycle` | `document_upload_operations` and ingestion lease/retry columns on `verification_requests` |
| 5 | `20261125133355_Phase1PersonalIdentityDraftSchema` | `official_identity_payload`, `official_identity_version`, `is_identity_approved`, `approved_identity_snapshot_id`, `replaced_document_previous_status`, `draft_subject_type` |
| 6 | `20261125184542_PhaseBDriverLicenseDraftSchema` | `driver_license_drafts` (`UNIQUE ix_driver_license_drafts_user_profile_id`) and license approval columns on `driver_profiles` |
| 7 | `20261125210002_PhaseC1SixAccountTypesAndCommercialProfiles` | 6 `AccountType` values, immutability triggers, `individual_merchant_profiles`, `company_merchant_profiles`, `authorized_representatives`, `commercial_activity_catalog`, `merchant_selected_activities` |
| 8 | `20261125234230_PhaseC2CompanyMerchantVerificationSchema` | `commercial_payload`/`commercial_draft_status`/`commercial_edit_version` on `user_profile_drafts`, `company_legal_form_catalog` (6 seeded rows), representative identity snapshot & status columns |

### 5.2 Tables in `user_management` Schema (21 Total: `__EFMigrationsHistory` + 20 Data Tables)
Verified via read-only query on `hamoola_dev`: `authorized_representatives`, `commercial_activity_catalog` (`7` seeded rows), `company_legal_form_catalog` (`6` seeded rows), `company_merchant_profiles`, `document_upload_operations`, `driver_license_drafts`, `driver_profiles`, `individual_merchant_profiles`, `individual_profiles`, `merchant_selected_activities`, `profile_documents`, `registration_operations`, `registration_processes`, `transport_company_profiles`, `transport_office_profiles`, `user_profile_drafts`, `user_profiles`, `verification_requests`, `verification_snapshot_documents`, `verification_snapshots`.

---

## 6. Verified Caveats & Known Code Divergences

1. **Non-Development/Testing Startup Guard:** [`UserManagementModuleExtensions.cs:32-36`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/UserManagementModuleExtensions.cs#L32-L36) still throws `InvalidOperationException("The in-memory User Management module is development/test only.")` outside `Development` and `Testing`.
2. **Legacy `InMemory*` & Deprecated Endpoints:** `IProfileDocumentStore -> InMemoryProfileDocumentStore` and `IProfileVerificationStore -> InMemoryProfileVerificationStore` remain registered (`UserManagementModuleExtensions.cs:98-99`), serving legacy `ProfileApiEndpoints` (`/profiles/me*`, deprecated `/verifications/review-*`).
3. **`ModuleRegistration` vs `Program.cs`:** `ModuleRegistration.MapUserManagementModuleEndpoints()` omits `MapDriverLicenseDraftEndpoints()`, whereas [`Program.cs:143-149`](../../../Hamoola-Backend/Backend/Hamoola.API/Program.cs#L143-L149) maps all 7 UserManagement endpoint groups directly.
4. **`ProfileType` & `ProfileTypeResolver` Still Present:** [`UserProfileConfiguration.cs:20`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Configurations/UserProfileConfiguration.cs#L20) (`profile_type`) and [`ProfileTypeResolver.cs:6-18`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Profiles/ProfileTypeResolver.cs#L6-L18) remain in code (1:1 with the 6 `UserAccountType` values), contradicting `AD-027`'s claim that they were removed.
5. **No Inactivity Worker for `CommercialDraftStatus` or `DriverLicenseDraft`:** `DraftInactivityWorker` freezes `UserProfileDraft.DraftStatus` only, and `DriverLicenseDraftEndpoints` has no `/resume` endpoint.
6. **Integration Test Harness Notes:** `Hamoola.UserManagement.Tests` passes `188/188`. In `Hamoola.Api.IntegrationTests`, `PhaseC2CompanyMerchantE2EIntegrationTests` passes standalone (missing `[Collection("DatabaseCollection")]` causes parallel DB contention in full runs), and `PhaseBDriverLicenseDraftIntegrationTests` fails at line 137 only due to `pageSize=20` queue pagination without `searchTerm` when >20 historical `DriverLicense` cases exist in `hamoola_test`.
