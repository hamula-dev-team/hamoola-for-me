# DB-03-A — UserAccountType, PrimaryIntent & ClientChannel (Initial Design & Implementation Plan)

- **Repository:** `hamula-dev-team/hamoola-for-me`
- **Branch:** `feature/shared/cand-002-login-sessions`
- **Package:** `DB-03-A — UserAccountType & PrimaryIntent & ClientChannel`
- **Mode:** Design & Implementation Plan Only (Zero code, Migration, or DB changes executed)

---

## 1. Executive Summary & Current Code State (`As-Is`)

While `CAND-001` (`Q2.1`, `Q2.3`, `AD-047`, `AD-051`, `DEC-EVO-01.1`, `DEC-EVO-01.5`) has settled the target domain model (`Shipper`, `Driver`, `TransportPartner` and `Mobile`, `WebPlatform`, `PartnerWeb`, `AdminWeb`), the current Backend codebase still implements the legacy 6-type model (`PhaseC1`) and legacy channel names:
- **`UserAccountType` (`Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/VerificationSharedEnums.cs:10-18`):** Currently defines **6 legacy values** (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`).
- **`ClientChannel` (`Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/ClientChannel.cs:8-16`):** Defines `Mobile = 1`, `CompanyWeb = 2`, `OfficeWeb = 3`, `TransportCompanyWeb = 4 [Obsolete]`, `AdminWeb = 5` — missing `WebPlatform` and `PartnerWeb`.
- **`ChannelAccountTypePolicy` (`.../Registration/ChannelAccountTypePolicy.cs:8-32`) & `RegistrationApiEndpoints` (`.../Endpoints/RegistrationApiEndpoints.cs:43-51`):** Maps the 6 legacy account types to `Mobile`, `CompanyWeb`, `OfficeWeb`.
- **`UserProfile.AccountType` & `ProfileType` (`.../Domain/Entities/UserProfile.cs:3-19`):** Still carries both `AccountType` (`UserAccountType`) and the deprecated `ProfileType` (`UserProfileType`), enforced via `ck_user_profiles_profile_type_matches_account` (`profile_type = account_type`).
- **`ApplicationScope` (`CAND-002`):** Does **not** exist in Backend C# code yet (`0` occurrences).
- **Cross-Module Footprint:** `UserAccountType` is referenced in **28** production `.cs` files (`BuildingBlocks`, `UserManagement`, `MerchantManagement`) and **26** test `.cs` files (`Hamoola.Api.IntegrationTests` and `Hamoola.UserManagement.Tests`). Additionally, `Administration` (`VerificationCaseConfiguration.cs:13-15`) enforces the 6 legacy values in `ck_verification_cases_valid_account_type`.

---

## 2. Approved Design State (`To-Be`)

1. **`UserAccountType` (Approved — 3 Values Only):**
   - `Shipper`
   - `Driver`
   - `TransportPartner`
   - `FleetDriver` is **NOT** added to `UserAccountType`.
2. **`PrimaryIntent` (`AD-047`, `AD-051`):**
   - Represents the natural person's **initial primary intent** selected at registration.
   - Stored in `user_management.user_profiles.account_type` (`UserProfile.AccountType`, typed as `UserAccountType`) and protected as immutable (`trg_user_profiles_immutable_account_type`).
   - Does **not** act as an exclusive lock on future roles or capabilities, is **not** stored in `identity."AspNetUsers"`, and must **not** be conflated with `ProfileType` (deprecated/removed in `DB-03-B` / `DEC-EVO-01.1`).
3. **Operational Distinction & Domain Entities Preservation:**
   - Independent drivers and company/fleet drivers both register and log in with `UserAccountType.Driver` (`Mobile`).
   - Operational classification (`Driver` vs `FleetDriver`) belongs to the Driver Domain (fleet affiliation tables are **not** designed or created here).
   - `TransportPartner` represents the transport company/partner entity representative.
   - Existing specialized domain entities (`TransportCompany`, `TransportOffice`, `DriverProfile`, etc.) **must be preserved** whenever valid for their domain; removing legacy `UserAccountType` enum members does **not** mean deleting domain entities.
4. **`ClientChannel` (Approved in `CAND-001 Q2.3`):**
   - `Mobile` -> allowed for `Shipper`, `Driver`
   - `WebPlatform` -> allowed for `Shipper` (used by `ShipperWeb`, replaces `CompanyWeb`)
   - `PartnerWeb` -> allowed for `TransportPartner` (used by `PartnerWeb`, replaces `OfficeWeb`)
   - `AdminWeb` -> administrative login only; **rejected** for public registration (`GetAllowedAccountTypes(AdminWeb) => []`).

---

## 3. Conceptual Comparison: `UserAccountType` vs `PrimaryIntent` vs `ClientChannel` vs `ApplicationScope`

| Concept | Purpose & Semantics | Approved Values | Storage / Code Location | Relationship to Other Concepts |
|---|---|---|---|---|
| **`UserAccountType`** | Registration/entry account type contract chosen at sign-up | `Shipper`, `Driver`, `TransportPartner` | `BuildingBlocks/Contracts/Verification/VerificationSharedEnums.cs`; `registration_processes.account_type` | Determines allowed `ClientChannel` via `ChannelAccountTypePolicy`; passed to `UserProfile.AccountType`. Not stored in `AspNetUsers`. |
| **`PrimaryIntent`** | Natural person's initial primary intent on the platform (`AD-047`) | Same 3 `UserAccountType` values (`Shipper`, `Driver`, `TransportPartner`) | `user_management.user_profiles.account_type` (`UserProfile.AccountType`) | Immutable initial intent; does not restrict future multi-capability/org roles (unlike deprecated `ProfileType`). |
| **`ClientChannel`** | Technical access channel / client application initiating the request (`CAND-001 Q2.3`) | `Mobile`, `WebPlatform`, `PartnerWeb`, `AdminWeb` *(legacy `CompanyWeb`, `OfficeWeb`, `TransportCompanyWeb` retired/historical)* | `BuildingBlocks/Contracts/Verification/ClientChannel.cs`; `X-Hamoola-Client-Channel` header; `registration_processes.registration_channel`; `CAND-002` `user_sessions` / `trusted_devices` | Strictly independent of `ApplicationScope`. Governs which `UserAccountType` values may register on a given client. |
| **`ApplicationScope`** | Session & single-active-session security boundary (`CAND-002 AD-052`) | `Web Scope`, `ShipperApp Session Scope`, `DriverApp Session Scope`, `Admin Scope` | `CAND-002` `identity.user_sessions.application_scope` (not yet in C# code) | Never merged with `ClientChannel`: e.g., `Mobile` channel maps to `ShipperApp Session Scope` or `DriverApp Session Scope` depending on app/session context, while `WebPlatform` & `PartnerWeb` share `Web Scope` (per `AD-052` / `G3-CENTRAL-DATABASE-REVIEW.md:367`). |

---

## 4. Impacted Files, Classes, Interfaces, Services & Tests

### 4.1 Core Contracts & Registration Flow (`CAND-001` Direct Scope — `28` Prod Files Total Use `UserAccountType`)
1. `Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/VerificationSharedEnums.cs` (`UserAccountType`)
2. `Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/ClientChannel.cs` (`ClientChannel`)
3. `Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/ChannelAccountTypePolicy.cs` (`ChannelAccountTypePolicy`)
4. `Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/RegistrationApiEndpoints.cs` (`GetRegistrationAccountTypes`, `StartRegistration`)
5. `Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/RegistrationEligibilityService.cs` & `RegistrationContracts.cs`
6. `Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/StartRegistrationService.cs`
7. `Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/RegistrationProcess.cs` & `UserProfile.cs`
8. `Hamoola-Backend/Backend/BuildingBlocks/Resources/SharedResource.resx` & `SharedResource.ar.resx` (`AccountType_*` localized labels)

### 4.2 Downstream `UserManagement`, `MerchantManagement` & `Administration` Files Coupled to Legacy `UserAccountType` Values
- **Profiles & Storage (`UserManagement`):** `ProfileManagementContracts.cs`, `ProfileTypeResolver.cs`, `IUserProfileStores.cs`, `PostgreSqlUserProfileCreationService.cs`, `PostgreSqlCommercialProfileStore.cs`, `PhysicalDocumentStorageService.cs`.
- **Drafts & Operational Services (`UserManagement`):** `UserProfileDraftService.cs`, `DriverLicenseDraftService.cs`, `CommercialMerchantDraftService.cs`, `TransportOfficeFoundationDraftService.cs`, `TransportOfficeLicenseDraftService.cs`, `TransportCompanyDocumentService.cs`, `TransportCompanyFoundationDraftService.cs`, `TransportCompanyLicenseDraftService.cs`, `TransportCompanyOperationalEligibilityService.cs`, `TransportCompanyRegistrationService.cs`, `TransportOfficeOperationalEligibilityService.cs`.
- **Coordinators (`UserManagement`):** `CompanyRepresentativeGovernanceCoordinator.cs`, `DriverLicensePromotionCoordinator.cs`, `FinalDriverVerificationCoordinator.cs`, `VerificationPromotionCoordinator.cs`.
- **Cross-Module (`MerchantManagement` & `Administration`):**
  - `Hamoola-Backend/Backend/Modules/MerchantManagement/Application/Features/Commercial/CommercialMerchantDraftContracts.cs`
  - `Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Configurations/VerificationCaseConfiguration.cs` (`ck_verification_cases_valid_account_type` still checks the 6 legacy values; decision execution services also branch on account types).

### 4.3 Test Files Impacted (`26` `.cs` Files)
- **`Hamoola.Api.IntegrationTests` (18 files):** `RegistrationAndAuthLiveVerificationIntegrationTests.cs`, `CustomerRegistrationStep1IntegrationTests.cs`, `PhaseC1AccountTypesIntegrationTests.cs`, `HamoolaWebApplicationFactory.cs`, `PostgreSqlPersistenceIntegrationTests.cs`, `IdentityApiIntegrationTests.cs`, `AdministrationVerificationIntegrationTests.cs`, `Phase3AccountGovernanceAndAuditIntegrationTests.cs`, `Phase7*` (3 files), `TransportCompanies/*` (4 files), `UserManagement/*` (3 files).
- **`Hamoola.UserManagement.Tests` (8 files):** `PhaseC1AccountTypesAndCommercialTests.cs`, `PersistenceContractImprovementTests.cs`, `TestDbContextHelper.cs`, `UserProfileCreationTests.cs`, `ProfileVerificationTests.cs`, `TransportCompanyGuardsAndWorkflowsUnitTests.cs`, `TransportCompanyTestFixture.cs`, `TransportOfficeVerificationTests.cs`.

---

## 5. Required Changes Per File & Rationale

| File / Group | Required Change (To Execute in `DB-03-A` Implementation, Not Now) | Rationale |
|---|---|---|
| `VerificationSharedEnums.cs` | Replace 6 legacy `UserAccountType` values with `Shipper`, `Driver`, `TransportPartner`. | Align shared contract with `CAND-001 Q2.1` & `AD-051`. |
| `ClientChannel.cs` | Add `WebPlatform` and `PartnerWeb`; classify `CompanyWeb` / `OfficeWeb` per Owner decision (retire/`[Obsolete]` or remove after DB cleanup); keep `Mobile` & `AdminWeb`. | Align channel enum with `CAND-001 Q2.3` (`WebPlatform` for `ShipperWeb`, `PartnerWeb` for `PartnerWeb`). |
| `ChannelAccountTypePolicy.cs` | Enforce exact `CAND-001` matrix: `Mobile` -> `[Shipper, Driver]`; `WebPlatform` -> `[Shipper]`; `PartnerWeb` -> `[TransportPartner]`; `AdminWeb` -> `[]`. | Enforces `Q2.3` channel-to-intent matrix at registration entry. |
| `RegistrationApiEndpoints.cs` | Replace fallback array (`L43-51`) with `[UserAccountType.Shipper, UserAccountType.Driver, UserAccountType.TransportPartner]`. | Stops advertising retired `Customer`/`IndividualMerchant`/etc. on `GET /api/user-management/account-types`. |
| `SharedResource.resx` & `.ar.resx` | Add/ensure `AccountType_Shipper`, `AccountType_Driver`, `AccountType_TransportPartner` localized strings. | `RegistrationApiEndpoints.cs:57` resolves `localizer[$"AccountType_{t}"]`. |
| `UserProfile.cs` & `RegistrationProcess.cs` | Keep `AccountType` (`UserAccountType`) representing `PrimaryIntent` (`UserProfile`) / registration intent (`RegistrationProcess`); coordinate `ProfileType` removal with `DB-03-B`. | Separates `PrimaryIntent` from deprecated `ProfileType` without deleting `TransportCompany`/`TransportOffice` entities. |
| Downstream Services, Drafts, Coordinators & `MerchantManagement` | Remove compile-time switches on removed `UserAccountType` members (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `TransportOffice`, `TransportCompany`) — **requires Owner/Architecture alignment on how legacy specialized draft/verification checks map to capability-based vs `PrimaryIntent` checks** (see Section 10). | Prevents compilation break when `VerificationSharedEnums.UserAccountType` is narrowed to 3 values. |
| Test Suites (`26` files) | Update `CustomerRegistrationStep1IntegrationTests`, `PhaseC1*`, fixtures, and unit tests to `Shipper`/`Driver`/`TransportPartner` and `WebPlatform`/`PartnerWeb`. | Keeps 100% test pass rate per DoD. |

---

## 6. Compatibility with `CAND-002` & Architectural Documents

- **Reconciling the `CAND-002` Documentation Lag (`G3-CENTRAL-DATABASE-REVIEW.md:388`):**
  - `G3-CENTRAL-DATABASE-REVIEW.md:388` currently documents `trusted_devices.client_channel` values as `Mobile`, `CompanyWeb`, `OfficeWeb`.
  - **Recommended Handling (Requires Owner Confirmation, Do Not Silently Alter `CAND-002`):** Add an explicit reconciliation note / addendum in `CAND-002/G3-CENTRAL-DATABASE-REVIEW.md` aligning `trusted_devices.client_channel` and `user_sessions.client_channel` to the approved `CAND-001` channels (`Mobile`, `WebPlatform`, `PartnerWeb`, plus `AdminWeb` where applicable in sessions) so `CAND-001` and `CAND-002` share one `ClientChannel` enum.
- **Preserving `ApplicationScope` Separation:** `CAND-002` session rules (`Web Scope`, `ShipperApp Session Scope`, `DriverApp Session Scope`, `Admin Scope`) remain untouched and strictly separate from `ClientChannel`.
- **Preserving Domain Entities & Driver Domain Boundary:** `TransportCompany`, `TransportOffice`, and `DriverProfile` remain intact. `FleetDriver` is kept out of `UserAccountType` and `PrimaryIntent`.

---

## 7. Required Tests & Verification Cases

1. **`GET /api/user-management/account-types`:**
   - No channel -> returns `Shipper`, `Driver`, `TransportPartner` with localized AR/EN labels.
   - `Mobile` -> `Shipper`, `Driver`.
   - `WebPlatform` -> `Shipper`.
   - `PartnerWeb` -> `TransportPartner`.
   - `AdminWeb` -> `[]` (and `POST /registrations` with `AdminWeb` rejects all account types).
2. **Rejection of Legacy/Invalid Values:**
   - `Customer`, `IndividualMerchant`, `CompanyMerchant`, `TransportOffice`, `TransportCompany`, `FleetDriver` -> `422 InvalidAccountType`.
   - `CompanyWeb`, `OfficeWeb`, `TransportCompanyWeb`, `WebPortal` -> `422 InvalidChannel` (once retired).
   - Cross-channel mismatches (e.g. `Driver` on `WebPlatform` or `PartnerWeb`; `TransportPartner` on `Mobile` or `WebPlatform`) -> `422 AccountTypeNotAllowedForChannel`.
3. **`PrimaryIntent` Persistence & Immutability:**
   - `UserProfile.AccountType` persists `Shipper` / `Driver` / `TransportPartner` without `ProfileType` coupling.
   - `trg_user_profiles_immutable_account_type` & `trg_registration_processes_immutable_account_type` still block updates.
4. **Full Build & Suite:** `dotnet build` (`0` errors) and full Unit + HTTP Integration test suite pass after refactoring.

---

## 8. Risks, Dependencies & Discovered Conflicts

1. **High Coupling of Removed Enum Members (`28` Prod + `26` Test Files):** Narrowing `UserAccountType` in `VerificationSharedEnums.cs` immediately breaks compilation in `UserManagement` Drafts, Coordinators, `PostgreSqlUserProfileCreationService`, `TransportCompany*`, `TransportOffice*`, and `MerchantManagement` unless decoupled together or phased.
2. **Cross-Module `Administration` Constraint (`VerificationCaseConfiguration.cs:13-15`):** `administration.verification_cases` still has `ck_verification_cases_valid_account_type` checking the 6 legacy values. Creating a verification case for `Shipper` or `TransportPartner` will fail PostgreSQL `CHECK` unless `Administration` is aligned or decoupled from `UserAccountType`.
3. **Coupling with `DB-03-B` (`ProfileType` & `UserProfileCreation`) and `DB-02` `UserManagement` Migration:** Updating `ck_user_profiles_valid_account_type` and `ck_registration_processes_valid_account_type` requires `hamoola_dev` `Clean-Slate` (authorized separately) + coordinated code changes.
4. **Existing Web/Mobile Alignment:** `FlutterShared` (`first_registration_screen.dart`) and `WebShared` (`FirstRegistrationView.tsx`) already target `Shipper`, `Driver`, `TransportPartner` for G4 UI, so aligning Backend `UserAccountType` removes the UI-to-Backend contract mismatch.

---

## 9. Ordered Small-Step Implementation Plan (For Future Execution)

1. **Step 1 — Resolve Open Alignment Questions (Section 10):** Confirm `CAND-002:388` doc update, `ClientChannel` legacy value retirement (`CompanyWeb`/`OfficeWeb`), and handling of downstream Drafts/Coordinators/`Administration`.
2. **Step 2 — Update `ClientChannel` & `ChannelAccountTypePolicy` + `SharedResource`:** Add `WebPlatform` & `PartnerWeb`, update matrix, and add `AccountType_{Shipper,Driver,TransportPartner}` resources.
3. **Step 3 — Decouple Downstream Services from Legacy `UserAccountType` Members:** Refactor `RegistrationApiEndpoints`, `PostgreSqlUserProfileCreationService`, Drafts, Coordinators, and `MerchantManagement` contracts cleanly (keeping `TransportCompany` & `TransportOffice` domain entities intact).
4. **Step 4 — Narrow `UserAccountType` to 3 Values:** Remove the 6 legacy values (keeping `Driver`) in `VerificationSharedEnums.cs`.
5. **Step 5 — Coordinate `UserManagement` (and `Administration` if in-scope) Schema Constraints:** Apply `ck_*_valid_account_type` updates alongside `DB-03-B` / `DB-02` migration plan.
6. **Step 6 — Update & Run Test Suite:** Update the 26 affected test files, add `DB-03-A` verification cases (Section 7), and verify `dotnet build` + all unit/integration tests pass.

---

## 10. Settled Decisions vs Open Product Owner Questions

### Already Settled (Strictly Followed — Not Reopened)
- `UserAccountType` values = `Shipper`, `Driver`, `TransportPartner` only (`Q2.1`, `AD-051`, `DEC-EVO-01.5`).
- `PrimaryIntent` = `UserProfile.AccountType`, separate from `AspNetUsers` and `ProfileType` (`AD-047`, `DEC-EVO-01.1`).
- `FleetDriver` is **not** a `UserAccountType` or `PrimaryIntent`; `TransportCompany` and `TransportOffice` domain entities are preserved.
- `CAND-001` `ClientChannel` values = `Mobile`, `WebPlatform`, `PartnerWeb`, `AdminWeb` (admin login only), strictly separate from `ApplicationScope`.

### Open Questions / Recommendations Requiring Product Owner Decision Before Coding `DB-03-A`
1. **Updating `CAND-002/G3-CENTRAL-DATABASE-REVIEW.md:388`:** Approve updating the `CAND-002` `trusted_devices.client_channel` list from `Mobile`, `CompanyWeb`, `OfficeWeb` to `Mobile`, `WebPlatform`, `PartnerWeb` (plus `AdminWeb` policy note).
2. **Deprecation vs Immediate Removal of `CompanyWeb` & `OfficeWeb` in `ClientChannel.cs`:** Should `CompanyWeb` and `OfficeWeb` be **removed immediately** from `ClientChannel.cs` (rejecting them with `422 InvalidChannel`), or kept temporarily marked `[Obsolete]` (like `TransportCompanyWeb`) for historical read compatibility while blocked in `ChannelAccountTypePolicy`?
3. **Handling Legacy `UserAccountType` Branches in Downstream Drafts, Coordinators & `Administration.VerificationCase`:** When `UserAccountType` is narrowed to `Shipper`, `Driver`, `TransportPartner`, should the downstream Draft/Coordinator switches (e.g., `IndividualMerchant`/`CompanyMerchant`/`TransportOffice`/`TransportCompany` checks) and `Administration`'s `ck_verification_cases_valid_account_type` be:
   - *(Option A)* Mapped/decoupled onto capability/draft-subject types (`DraftSubjectType`) in `DB-03-A`, OR
   - *(Option B)* Temporarily isolated/deferred with `Administration` updated in a coordinated follow-up package?
