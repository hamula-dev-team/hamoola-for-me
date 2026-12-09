# DB-03-B — ProfileType Removal & Profile Capability Decoupling (Design Document)

- **Repository:** `hamula-dev-team/hamoola-for-me`
- **Branch:** `feature/shared/cand-002-login-sessions`
- **Package:** `DB-03-B — ProfileType Removal & Profile Capability Decoupling`
- **Mode:** Read-Only Analysis & Design Document Only (Zero code, test, migration, or DB changes executed)

---

## 1. Executive Summary
- **`DB-03-B`** removes `UserProfileType`, `UserProfile.ProfileType`, `IProfileTypeResolver` / `ProfileTypeResolver`, and `user_management.user_profiles.profile_type` (along with `ck_user_profiles_profile_type_matches_account`), aligning the codebase with **`DEC-EVO-01.1`**, **`DEC-EVO-01.3`**, **`DEC-EVO-01.4`**, **`DEC-EVO-01.6`**, and **`AD-047`**.
- **Scope Discovered in Current Branch:** `14` active production files (`UserManagement`), `1` active EF snapshot (`UserManagementDbContextModelSnapshot.cs`), `14` historical migration/designer files (untouched), and `32` test files (`14` in `Hamoola.Api.IntegrationTests` + `18` in `Hamoola.UserManagement.Tests`).
- **Critical Coupling:**
  1. `UserProfileCreationService` and `PostgreSqlUserProfileCreationService` must stop resolving `ProfileType` and stop auto-creating specialized subtype rows at registration (`DEC-EVO-01.3`), creating only `1` `ApplicationUser` + `1` base `UserProfile` (`AccountType = PrimaryIntent`).
  2. `PhysicalDocumentStorageService` must stop auto-creating `UserProfile` (`Customer`) when a base profile is missing (`DEC-EVO-01.6`).
  3. `UserProfileApplicationService` and `ProfileVerificationApplicationService` cannot mechanically replace `ProfileType` with `AccountType` (`PrimaryIntent`), because `BuildProfileViewAsync` currently rejects profiles without pre-created subtype rows (`ProfileInconsistent`) and treats `ProfileType` as an exclusive subtype lock.
  4. Removing `ProfileTypeResolver` is a **compile-time prerequisite** for narrowing `UserAccountType` in Gate 7 (`DB-03-A v0.4`).

---

## 2. Current Code State & Evidence (`As-Is`)

- **`UserProfile.cs` (`L3–19`):** Defines `UserProfileType` (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`) and `UserProfile.ProfileType { get; init; }` alongside `UserProfile.AccountType`.
- **`ProfileTypeResolver.cs` (`L6–18`) & `IUserProfileStores.cs` (`L72–75`):** Implements `IProfileTypeResolver.Resolve(UserAccountType)` as a 1:1 switch to `UserProfileType?`; registered as singleton in `UserManagementModuleExtensions.cs:110`.
- **`UserProfileCreationService.cs` (`L25–138`) & `PostgreSqlUserProfileCreationService.cs` (`L27–191`):** Both resolve `ProfileType`, require `profile.ProfileType == profileType.Value`, and atomically create one specialized subtype row (`IndividualProfile`, `CommercialRequesterProfile`/`IndividualMerchantProfile`/`CompanyMerchantProfile`, `DriverProfile`, `TransportOfficeProfile`, `TransportCompanyProfile`).
- **`PostgreSqlProfileVerificationStatusReader.cs` (`L34`):** Projects `p.ProfileType` in an anonymous EF Core query (`UserManagementDbContext.UserProfiles.Select(...)`) even though it never reads `profile.ProfileType` afterward — creating a hidden runtime SQL `42703` failure risk if `profile_type` is dropped before updating the code.
- **`PhysicalDocumentStorageService.cs` (`L78–95`):** When `UserProfile` is missing for `userId`, auto-creates a `UserProfile` with `FullName = "User"`, `AccountType = UserAccountType.Customer`, `ProfileType = UserProfileType.Customer`.
- **`UserProfileApplicationService.cs` (`L55–532`) & `ProfileVerificationApplicationService.cs` (`L41–643`):** Switch on `profile.ProfileType` for compatible sections, allowed documents, store lookups, `ProfileInconsistent` checks (`L94–95`, `L330–336`), verification eligibility (`IsVerificationSupported`), and API DTOs (`ProfileManagementContracts.cs:39, 56, 117`).
- **`UserProfileConfiguration.cs` (`L20`) & Migrations:** Maps `profile_type` (`varchar(50) NOT NULL`), constrained by `ck_user_profiles_profile_type_matches_account CHECK (profile_type = account_type)` (`20261124205148_AccountTypeSingleSourceOfTruth.cs:62-64`).

---

## 3. Approved Decisions Preserved
1. **`DEC-EVO-01.1`:** Remove `user_profiles.profile_type`, `ck_user_profiles_profile_type_matches_account`, `UserProfileType`, `UserProfile.ProfileType`, and `IProfileTypeResolver`.
2. **`DEC-EVO-01.3`:** Create only `1` `ApplicationUser` + `1` base `UserProfile` at registration; **do not** create empty specialized subtype rows automatically.
3. **`DEC-EVO-01.4`:** Preserve retry/recovery guarantees (`RegistrationProfileRetryService` / `CompleteRegistrationService`) so retries resume `UserProfile` creation under lock without creating a second `ApplicationUser` or duplicate `UserProfile`.
4. **`DEC-EVO-01.6`:** `PhysicalDocumentStorageService` must **not** create `UserProfile`, `ApplicationUser`, or invoke registration completion.
5. **`AD-047` / `AD-051`:** `UserProfile.AccountType` stores immutable `PrimaryIntent` (`Shipper`, `Driver`, `TransportPartner` once narrowed in Gate 7) and is **not** an exclusive capability lock.
6. **`DB-02` Deployment Paths:** Retain both `Single-Window` (1 Migration) and `Expand-and-Contract` (2 Migrations).

---

## 4. Complete Dependency Inventory (`As-Is`)

### A. Active Production Files (`14` Files)
| File Path | Current Behavior | Dependency Type | Required Change | Owning Package |
|---|---|---|---|---|
| `Modules/UserManagement/Domain/Entities/UserProfile.cs` | Defines `UserProfileType` enum (`L3–11`) & `ProfileType` property (`L19`) | Direct | Remove `UserProfileType` & `ProfileType` | **`DB-03-B`** |
| `Modules/UserManagement/Domain/Entities/ProfileVerification.cs` | `ProfileRequirementsResponse` / `VerificationReviewQueueItem` use `UserProfileType` | Direct | Remove `UserProfileType` from contracts/domain records | **`DB-03-B`** (with API/Capability decision) |
| `Modules/UserManagement/Application/Interfaces/IUserProfileStores.cs` | Defines `IProfileTypeResolver` (`L72–75`) | Direct | Remove `IProfileTypeResolver` | **`DB-03-B`** |
| `Modules/UserManagement/Application/Features/Profiles/ProfileTypeResolver.cs` | Maps `UserAccountType` -> `UserProfileType?` (`L6–18`) | Direct | Remove `ProfileTypeResolver.cs` | **`DB-03-B`** |
| `Modules/UserManagement/Infrastructure/UserManagementModuleExtensions.cs` | Registers `IProfileTypeResolver` (`L110`) | Direct | Remove DI registration | **`DB-03-B`** |
| `Modules/UserManagement/Application/Features/Profiles/UserProfileCreationService.cs` | Injects `IProfileTypeResolver`, sets `ProfileType`, creates specialized subtype rows | Direct | Remove `IProfileTypeResolver` & subtype auto-creation; create base `UserProfile` only | **`DB-03-B`** |
| `Modules/UserManagement/Infrastructure/PostgreSqlUserProfileCreationService.cs` | Injects `IProfileTypeResolver`, sets `ProfileType`, calls `AddSpecializedProfile` | Direct | Remove `IProfileTypeResolver` & `AddSpecializedProfile`; create/resume base `UserProfile` only | **`DB-03-B`** |
| `Modules/UserManagement/Infrastructure/PostgreSqlProfileVerificationStatusReader.cs` | Projects `p.ProfileType` (`L34`) unused | Direct (EF Projection) | Remove `p.ProfileType` from `.Select(...)` | **`DB-03-B`** |
| `Modules/UserManagement/Infrastructure/Storage/PhysicalDocumentStorageService.cs` | Auto-creates `UserProfile` with `ProfileType = Customer` when missing (`L78–95`) | Direct | Remove auto-creation; return missing-profile failure (`DEC-EVO-01.6`) | **`DB-03-B`** |
| `Modules/UserManagement/Infrastructure/Configurations/UserProfileConfiguration.cs` | Maps `x.ProfileType` to `profile_type` (`L20`) | Direct (EF Config) | Remove `ProfileType` property mapping (coordinated with migration path) | **`DB-03-B`** |
| `Modules/UserManagement/Application/Features/Profiles/ProfileManagementContracts.cs` | `UserProfileView` (`L39`), `ProfileRequirementsResponse` (`L56`), `VerificationReviewQueueItem` (`L117`), `InvalidProfileType` (`L67`) | Direct | Remove `ProfileType` from DTOs / align `InvalidProfileType` | **`DB-03-B`** + **Capability Package** |
| `Modules/UserManagement/Application/Features/Profiles/UserProfileApplicationService.cs` | Switches on `profile.ProfileType` (`L55–532`) & requires pre-created subtype rows | Direct | Decouple sections, docs & views from `ProfileType` and subtype-existence assumptions | **`DB-03-B`** + **Capability Package** |
| `Modules/UserManagement/Application/Features/Verification/ProfileVerificationApplicationService.cs` | Switches on `profile.ProfileType` (`L41–643`) | Direct | Decouple from `UserProfileType` (or isolate/retire in coordinated Verification/Capability package) | **`DB-03-B`** / **Capability Package** |
| `Modules/UserManagement/APIs/Endpoints/ProfileApiEndpoints.cs` | Maps `ProfileOperationFailure.InvalidProfileType` (`L336`) | Indirect (Failure enum) | Align error mapping if `InvalidProfileType` is replaced/removed | **`DB-03-B`** |

### B. Migrations & Snapshot (`15` Files)
- **Active Snapshot (Updated by Migration):** `UserManagementDbContextModelSnapshot.cs`.
- **Historical Migrations (Never Modified):** `20261123220230_InitialUserManagementSchema.cs` + `20261124205148_AccountTypeSingleSourceOfTruth.cs` + `12` Designer files.

### C. Test Files (`32` Files)
- **`Hamoola.Api.IntegrationTests` (`14` files):** `AdministrationPhase6LiveVerificationIntegrationTests.cs`, `AdministrationVerificationIntegrationTests.cs`, `Phase3AccountGovernanceAndAuditIntegrationTests.cs`, `HamoolaWebApplicationFactory.cs`, `PostgreSqlPersistenceIntegrationTests.cs`, `Phase72CrashRecoveryAndIsolationTests.cs`, `Phase7CoordinationAndRetryFaultTests.cs`, `CustomerRegistrationStep1IntegrationTests.cs`, `RegistrationAndAuthLiveVerificationIntegrationTests.cs`, `Phase4VerificationDecisionLifecycleIntegrationTests.cs`, `SweeperTests.cs`, `TransportCompanyDatabaseConstraintIntegrationTests.cs`, `TransportCompanyOutboxIntegrationTests.cs`, `DraftPhase5LiveVerificationIntegrationTests.cs`.
- **`Hamoola.UserManagement.Tests` (`18` files):** `PersistenceContractImprovementTests.cs`, `RejectedDocumentGuardUnitTests.cs`, `TestDbContextHelper.cs`, `UserProfileDraftServiceTests.cs`, `UserProfileCreationTests.cs`, `ProfileVerificationTests.cs`, `Phase2DocumentRulesAndCompensationTests.cs`, `Phase3PersonalIdentityDraftTests.cs`, `Phase4PromotionVersionsAndDriverGuardTests.cs`, `Phase6DriverAlignmentContractsTests.cs`, `PhaseBDriverLicenseDraftTests.cs`, `PhaseC1AccountTypesAndCommercialTests.cs`, `PhaseC2CompanyMerchantPhase2Tests.cs`, `PhaseC2CompanyMerchantPhase3Tests.cs`, `TransportCompanyGuardsAndWorkflowsUnitTests.cs`, `TransportCompanyTestFixture.cs`, `TransportOfficeVerificationTests.cs`, `DocumentCleanupWorkerTests.cs`.

---

## 5. Proposed Target Design (`To-Be`)

### 5.1 Registration & Base Profile Creation (`UserProfileCreationService` & `PostgreSqlUserProfileCreationService`)
- **Single-Account & Single-Base-Profile Guarantee:**
  - `IdentityAccountProvisioningService.ProvisionAsync` creates **1** `ApplicationUser` in `identity."AspNetUsers"`.
  - `CreateUserProfileAsync` creates **1** base `UserProfile` (`Id`, `UserId`, `FullName`, `AccountType = request.AccountType`, `VerificationStatus = "Unverified"`, `VerifiedVersion = 0`, `CreatedAtUtc`, `UpdatedAtUtc`) **without** `ProfileType` and **without** calling `AddSpecializedProfile` or creating `IndividualProfile`, `CommercialRequesterProfile`, `DriverProfile`, `TransportOfficeProfile`, or `TransportCompanyProfile` rows.
- **Retry & Recovery (`DEC-EVO-01.4`):**
  - If `existingProfile` already exists for `request.IdentityUserId`, verify `existingProfile.AccountType == request.AccountType` and `string.Equals(existingProfile.FullName, request.FullName.Trim(), StringComparison.Ordinal)`. If matched, return `new ProfileCreationResult(true, existingProfile.Id)` immediately.
  - `ix_user_profiles_user_id` (`UNIQUE`) prevents duplicate `UserProfile` creation under concurrent retries, and `RegistrationProcess.IdentityUserId` ensures `CompleteRegistrationService` never calls `ProvisionAsync` a second time.

### 5.2 Physical Document Storage (`PhysicalDocumentStorageService.cs` — `DEC-EVO-01.6`)
- Remove lines `78–95` (auto-creation of `UserProfile`).
- When `_dbContext.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken)` returns `null`:
  - Return `DocumentUploadResult.Failed("PROFILE_NOT_FOUND", "User profile does not exist.")` (do **not** create `UserProfile`, `ApplicationUser`, or invoke registration completion).
- Preserve all existing behavior: `DRIVER_LICENSE_DOCUMENT_EXCLUDED` guard, `IsIdentityOrProfileApprovedAsync` (`DRAFT_APPROVED`), ownership/authorization (`GetDocumentStreamAsync`), `_uploadCoordinator.ExecuteUploadAsync`, and recovery.

---

## 6. Profile API & Capability Decoupling Design (`UserProfileApplicationService` & Contracts)

**Why `ProfileType` Must Not Be Replaced Mechanically with `AccountType`:**
1. Mechanical replacement would turn `PrimaryIntent` (`UserProfile.AccountType`) into an exclusive subtype lock, violating `AD-047`.
2. Because registration (`Section 5.1`) no longer auto-creates specialized subtype rows, keeping `UserProfileApplicationService.BuildProfileViewAsync` lines `330–336` (`ProfileInconsistent` when `commercial is null` or `driver is null`) would break `GET /profiles/me` and `PUT /profiles/me` for every newly registered user!

**Concrete, Minimal Decoupling Design:**
1. **Base Profile (`DB-03-B` Direct Scope):**
   - `UserProfileView` removes `UserProfileType ProfileType` and retains `UserAccountType AccountType` (`PrimaryIntent`), `FullName`, `IdentityData`, `Documents`, `Verification`, and timestamps.
   - Base personal identity sections (`FullName`, `IdentityData`) and personal identity documents (`PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`) are available for **every** base `UserProfile` regardless of `PrimaryIntent`.
2. **Specialized Sections & Documents (Store/Capability-Presence Driven, Not `PrimaryIntent`-Exclusive):**
   - In `BuildProfileViewAsync`: Query optional specialized stores (`commercial`, `driver`, `office`, `company`) and populate the corresponding view fields when present (`null` when absent), **removing** the `ProfileInconsistent` failure when those optional records do not exist yet.
   - In `UpdateMyProfileAsync` & `UploadDocumentAsync`:
     - Base `UserProfile` endpoints accept personal identity fields and personal identity documents without requiring a specialized subtype.
     - Specialized sections (`CommercialRegistryData`, `RepresentativeData`, `DriverLicenseData`, `VehicleData`) and specialized document types are permitted **only when** the corresponding specialized capability/profile record exists (or via their dedicated capability/draft workflows), rather than gating by `PrimaryIntent`.
3. **Legacy `ProfileVerificationApplicationService` & `ProfileManagementContracts`:**
   - Remove `UserProfileType` from `ProfileRequirementsResponse` and `VerificationReviewQueueItem` (using base `PersonalIdentity` / capability context instead of `UserProfileType`).
   - Full multi-capability verification/draft routing belongs to the **separate Drafts & Capability Packages** identified in `DB-03-A v0.4` (dependent on `DB-03-B` removing `ProfileType` first; no unapproved entity names or schemas are invented here).

---

## 7. Database & Deployment Plan (Per `DB-02`)

### Schema Changes (`UserManagementDbContext`)
- Drop constraint `ck_user_profiles_profile_type_matches_account` (`CHECK (profile_type = account_type)`).
- Drop column `user_profiles.profile_type` (`varchar(50) NOT NULL`).
- Remove `builder.Property(x => x.ProfileType)` from `UserProfileConfiguration.cs` and regenerate `UserManagementDbContextModelSnapshot.cs`.

### Both Approved Deployment Paths (`DB-02`)
1. **Path A — Single-Window (Downtime) Deployment:**
   - Stop old app instances -> apply **1 Migration** (`Feat_Cand001_PrimaryIntentAndDropProfileType` or dedicated `DB-03-B` migration) -> start updated app code.
   - *Risk if mismatched:* Old app (`p.ProfileType` EF projection) against new DB fails `SELECT` with PostgreSQL **`42703`**; new app (no `profile_type` mapping) against old DB (`NOT NULL` without default) fails `INSERT` with PostgreSQL **`23502`**.
2. **Path B — Gradual / Zero-Downtime Deployment (`Expand-and-Contract` — 2 Separate Migrations):**
   - **Migration 1A:** Drop `ck_user_profiles_profile_type_matches_account` and `ALTER COLUMN profile_type DROP NOT NULL` alongside **App v1** (stops reading/projecting `profile_type` while still writing `profile_type = account_type`).
   - **App v2:** Removes `ProfileType` mapping from `UserProfileConfiguration`.
   - **Migration 1B:** `DROP COLUMN profile_type` only after all App v1 instances are retired.

### Down Migration Feasibility & Limitations
- **Why `Down` is reconstructible for existing rows:** `ck_user_profiles_profile_type_matches_account` enforced `profile_type = account_type`, so re-adding `profile_type varchar(50)` and backfilling `SET profile_type = account_type` restores exact prior values.
- **Unsafe `Down` cases:** (1) If `account_type` contains `Shipper` or `TransportPartner` while rolling back to the old 6-value `CHECK` constraint (`23514`), or (2) if new app code without `profile_type` mapping is still running against a rolled-back `NOT NULL` column (`23502`).

---

## 8. Minimum Necessary Test Plan & Acceptance Criteria

1. **Base Profile Creation:** `CreateUserProfileAsync` (both In-Memory & PostgreSQL) creates **1** base `UserProfile` with `AccountType = request.AccountType` and creates **0** specialized subtype rows.
2. **Retry & Recovery (`DEC-EVO-01.4`):** Retrying `CreateUserProfileAsync` for an existing `UserId` with matching `AccountType` & `FullName` returns `Succeeded = true` with the existing `ProfileId` without duplicating `UserProfile` or `ApplicationUser`.
3. **Physical Document Storage (`DEC-EVO-01.6`):** `PhysicalDocumentStorageService.UploadDocumentAsync` with a non-existent `UserProfile` returns failure (`PROFILE_NOT_FOUND`) and creates **0** `UserProfile` rows; existing ownership/authorization/approved-draft guards remain intact.
4. **Profile API After Removing `ProfileType`:** `GET /profiles/me` and `PUT /profiles/me` succeed for a newly registered base `UserProfile` (no `ProfileInconsistent` error) and accept personal identity sections/documents without requiring `ProfileType` or pre-created subtype rows.
5. **EF Model & Migration Consistency:** `PendingModelChangesWarning == 0`; `Up / Down / Up` passes on `hamoola_test` (`PostgreSQL`); `PostgreSqlProfileVerificationStatusReader` succeeds without `42703`.
6. **Zero Remaining Dependency:** Static search + `dotnet build` (`0` errors) confirm zero remaining references to `ProfileType`, `UserProfileType`, or `IProfileTypeResolver`.

---

## 9. Risks & Unresolved Decisions
1. **Unresolved Decision — `ProfileVerificationApplicationService` & `ProfileRequirementsResponse` / `VerificationReviewQueueItem`:** Confirm whether `UserProfileType` in `ProfileRequirementsResponse` and `VerificationReviewQueueItem` should be removed/replaced with base `PersonalIdentity` metadata in `DB-03-B`, or whether legacy `ProfileApiEndpoints` verification endpoints are retired in favor of `UserProfileDraftService` (`Phase 3+`).
2. **Unresolved Decision — `ProfileOperationFailure.InvalidProfileType`:** Confirm whether `InvalidProfileType` (`ProfileApiEndpoints.cs:336`) is removed/renamed (e.g., to `InvalidProfileSection` / `UnsupportedCapability`) when `HasCompatibleSections` is decoupled.
3. **Cross-Package Risk:** `UserProfileCreationTests` and `ProfileVerificationTests` explicitly assert subtype creation (`IndividualProfile`, `DriverProfile`, `CommercialRequesterProfile`) and `ProfileType` — those tests must be rewritten alongside `DB-03-B` implementation to assert base-profile-only creation (`DEC-EVO-01.3`).

---

## 10. Explicit Scope Exclusions
- **Excluded from `DB-03-B`:** Narrowing `UserAccountType` (`Gate 7` in `DB-03-A`), `ClientChannel` changes (`DB-03-A`), `Administration.VerificationCase` sync, `MerchantManagement` commercial contracts, `Driver` / `FleetDriver` domain affiliation, and `CAND-002` tables/docs.

---

## 11. Implementation Package Sequencing
1. **`DB-03-A-IMPLEMENTATION-01`** *(Done — `99b85ba`)*: Channel contract preparation.
2. **`DB-03-B` (This Design):** Remove `ProfileType` / `IProfileTypeResolver`, stop subtype auto-creation, fix `PhysicalDocumentStorageService`, decouple `UserProfileApplicationService`, and drop `user_profiles.profile_type` (via chosen `DB-02` path).
3. **Drafts, Coordinators & `Administration` Packages:** Decouple legacy `UserAccountType` branches.
4. **Gate 7 (`DB-03-A` Completion):** Narrow `UserAccountType` to `Shipper`, `Driver`, `TransportPartner` + apply `UserManagement` `CHECK` constraints.

---

## 12. Final Readiness Assessment
- **Design Readiness:** **Complete** (`DB-03-B` design fully specified from live branch evidence).
- **Execution Readiness:** **Ready for Owner Sign-Off** on the 2 open contract/endpoint questions (`Section 9`) and deployment path selection (`Path A` vs `Path B`) before writing code or generating migrations.
