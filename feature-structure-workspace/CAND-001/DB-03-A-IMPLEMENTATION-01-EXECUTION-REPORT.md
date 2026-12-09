# DB-03-A-IMPLEMENTATION-01 — Execution Report

## 1. Execution Metadata
- **Package:** `DB-03-A-IMPLEMENTATION-01` (Channel Contract Preparation)
- **Repository:** `hamula-dev-team/hamoola-for-me`
- **Branch:** `feature/shared/cand-002-login-sessions`
- **Commit SHA:** `99b85ba5b4a7b1d51975e2fcfadf698b6164b93a`
- **Execution Timestamp:** `2026-12-09 17:53:42 +0300`
- **Governing Design Reference:** `feature-structure-workspace/CAND-001/DB-03-A-USER-ACCOUNT-TYPE-AND-PRIMARY-INTENT.md` (`v0.4`)

---

## 2. Scope of Changes (`29` Files Total: `267` insertions, `86` deletions)

### A. Production Files (`5` Files)
1. **`Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/ClientChannel.cs`**
   - Added `WebPlatform = 6` and `PartnerWeb = 7`.
   - Marked historical values `CompanyWeb = 2`, `OfficeWeb = 3`, and `TransportCompanyWeb = 4` as `[Obsolete]` for historical record readability only.
   - Added `ClientChannelExtensions.IsActiveRegistrationChannel(this ClientChannel)` returning `true` only for `Mobile`, `WebPlatform`, `PartnerWeb`, and `AdminWeb`.
2. **`Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/ChannelAccountTypePolicy.cs`**
   - Mapped `CompanyMerchant` -> `WebPlatform` and `TransportOffice`/`TransportCompany` -> `PartnerWeb` (transitional mapping while the 6 legacy `UserAccountType` values remain active).
   - Updated `IsAllowed` to require `channel.IsActiveRegistrationChannel()`.
   - Updated `GetAllowedAccountTypes` to return `[]` for `AdminWeb` and historical channels.
3. **`Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/RegistrationApiEndpoints.cs`**
   - `GET /api/user-management/account-types`: kept channel optional; validates supplied channel with `IsActiveRegistrationChannel()` (`422 InvalidChannel` for historical/unapproved channels).
   - `POST /api/user-management/registrations`: enforced mandatory `X-Hamoola-Client-Channel` header and active-channel check (`422 InvalidChannel` when missing, unknown, or historical/unapproved).
4. **`Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/RegistrationEligibilityService.cs`**
   - Updated `Validate(request, channel)` so that when `channel.HasValue`, `!channel.Value.IsActiveRegistrationChannel()` returns `RegistrationFailure.InvalidChannel` (`422`) before checking `ChannelAccountTypePolicy.IsAllowed` (`403 AccountTypeNotAllowedForChannel`).
5. **`WebShared/core/src/types/common.ts`**
   - Added `'WebPlatform'` to `WebClientChannel` (no new consumer integrations created because `ShipperWeb`/`PartnerWeb`/`AdminWeb`/`MainWeb` have no `createUnifiedAuthService` wiring yet).

### B. Test Files (`24` Files)
- **Unit Tests (`1` file):** `Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/PhaseC1/PhaseC1AccountTypesAndCommercialTests.cs` — updated matrix tests to `WebPlatform`/`PartnerWeb`, verified `[Obsolete]` historical channels are readable in enum yet rejected (`IsActiveRegistrationChannel() == false`, `GetAllowedAccountTypes == []`, `RegistrationEligibilityService.Validate -> InvalidChannel`).
- **Contract & Channel Integration Tests (`1` file):** `Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/PhaseC1/PhaseC1AccountTypesIntegrationTests.cs` — updated `GET /account-types` (`WebPlatform`, `PartnerWeb`, `AdminWeb`, and `422` for `CompanyWeb`/`OfficeWeb`/`TransportCompanyWeb`/`WebPortal`/`UnknownApp`) and `POST /registrations` (missing header & legacy channels -> `422`, `AdminWeb` -> `403`, `PlatformManager` with valid header -> `400`, E2E `CompanyMerchant` -> `WebPlatform`).
- **E2E Channel Alignment (`6` files):** `PhaseC2CompanyMerchantE2EIntegrationTests.cs` (`CompanyWeb` -> `WebPlatform`), `GateValidationTests.cs`, `TransportCompanyDocumentIdorIntegrationTests.cs`, `TransportCompanyEndToEndLifecycleIntegrationTests.cs`, `TransportCompanyPhase7ComprehensiveScenariosTests.cs`, `TransportOfficeE2EIntegrationTests.cs` (`OfficeWeb` -> `PartnerWeb`).
- **Mandatory Header Alignment (`16` files):** Added `X-Hamoola-Client-Channel` matching each scenario's actual `AccountType` (`Mobile` for `Customer`/`IndividualMerchant`/`Driver`; `WebPlatform` for `CompanyMerchant`; `PartnerWeb` for `TransportOffice`/`TransportCompany`):
  - `AdministrationPhase6LiveVerificationIntegrationTests.cs`
  - `Phase5VehicleDocumentPreviewIntegrationTests.cs`
  - `Phase4VehicleDocumentManagementTests.cs`
  - `Phase5AdministrationDraftSubjectTypeIntegrationTests.cs`
  - `Phase71CriticalRecoveryGapsTests.cs`
  - `Phase72CrashRecoveryAndIsolationTests.cs`
  - `Phase7ConcurrencyAndRestartIntegrationTests.cs`
  - `Phase7SecurityAndInputValidationIntegrationTests.cs`
  - `Phase8RejectedDocumentGuardIntegrationTests.cs`
  - `PhaseBDriverLicenseDraftIntegrationTests.cs`
  - `PhaseDAdministrationAndFinalDriverTests.cs`
  - `PhaseEComprehensiveE2ETests.cs`
  - `RegistrationAndAuthLiveVerificationIntegrationTests.cs`
  - `CustomerVerificationStatusPersistenceTests.cs`
  - `DraftPhase5LiveVerificationIntegrationTests.cs`
  - `UserManagementApiIntegrationTests.cs`

---

## 3. Transitional Decisions
- **Historical `ClientChannel` Values Retained with `[Obsolete]`:** `CompanyWeb = 2`, `OfficeWeb = 3`, and `TransportCompanyWeb = 4` remain defined in `ClientChannel` solely so EF Core can deserialize historical `user_management.registration_processes.registration_channel` rows without throwing or silently converting them to `null` before `hamoola_dev` is inspected.
- **Rejected in New Registrations:** `ClientChannelExtensions.IsActiveRegistrationChannel()` returns `false` for all three `[Obsolete]` values, so both `GET /account-types` and `POST /registrations` reject them with `422 InvalidChannel`.

---

## 4. Transitional Channel Matrix (`As-Implemented` in `99b85ba`)

| Active `ClientChannel` | Allowed Legacy `UserAccountType` (Transitional) | Notes |
|---|---|---|
| **`Mobile`** | `Customer`, `IndividualMerchant`, `Driver` | Active mobile registration |
| **`WebPlatform`** | `CompanyMerchant` | Transitional until `Shipper` is activated with DB constraints |
| **`PartnerWeb`** | `TransportOffice`, `TransportCompany` | Transitional until `TransportPartner` is activated with DB constraints |
| **`AdminWeb`** | `[]` (Empty) | Forbidden in public registration (`403 AccountTypeNotAllowedForChannel`); Admin login uses independent `CAND-002` path |
| **`CompanyWeb`, `OfficeWeb`, `TransportCompanyWeb`** (`[Obsolete]`) | Rejected (`422 InvalidChannel`) | Retained in enum for historical read compatibility only |

---

## 5. API Contract Behavior (`As-Implemented`)
- **`GET /api/user-management/account-types`:**
  - Channel parameter (`?channel=` or `X-Hamoola-Client-Channel`) is **optional**.
  - When omitted: returns the **6 currently registerable `UserAccountType` values** (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`).
  - When provided: returns only types allowed for that active channel (`[]` for `AdminWeb`); rejects historical (`CompanyWeb`, `OfficeWeb`, `TransportCompanyWeb`) or unknown/unapproved channels with **`422 InvalidChannel`**.
- **`POST /api/user-management/registrations`:**
  - `X-Hamoola-Client-Channel` header is **mandatory**.
  - Missing header, unknown/case-mismatched value, or historical/unapproved channel returns **`422 InvalidChannel`**.
  - `AdminWeb` or disallowed `AccountType` + `ClientChannel` pair returns **`403 AccountTypeNotAllowedForChannel`**.
  - Unparseable/unknown `AccountType` strings:
    - **Observed implementation behavior (`99b85ba`):** Current code (`RegistrationEligibilityService` + `RegistrationApiEndpoints`) returns **`400 InvalidAccountType`** when `Enum.TryParse<UserAccountType>` fails.
    - **Approved product contract (`CAND-001 Q8.1`):** Out-of-matrix or legacy account types must return **`403 AccountTypeNotAllowedForChannel`**.
    - **Outstanding implementation gap:** Aligning this behavior with `CAND-001 Q8.1` remains an open implementation gap to be addressed in a separately authorized implementation task (not fixed by this documentation-only commit).

---

## 6. Difference from Final `CAND-001` Contract
- The 6 currently returned/accepted types (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`) are **transitional legacy types**, **not** the final `CAND-001` `PrimaryIntent` values (`Shipper`, `Driver`, `TransportPartner`).
- `Shipper` and `TransportPartner` are intentionally **not** activated or advertised yet because PostgreSQL `CHECK` constraints and `ProfileType` (`DB-03-B`) still prevent saving them.

---

## 7. Verification Results (Observed Only)

### Passed
- `dotnet build Hamoola-Backend/Hamoola.slnx --no-restore` -> **Succeeded (`0 Error(s)`, `12` pre-existing warnings)**.
- `npm --prefix ShipperWeb run build` (`tsc -b && vite build`) -> **Succeeded (`built in 2.15s`)**.
- `dotnet test Hamoola.UserManagement.Tests --no-build --filter "FullyQualifiedName~PhaseC1AccountTypesAndCommercialTests|FullyQualifiedName~RegistrationOrchestrationTests"` -> **`51/51 Passed` (`0 Failed, 0 Skipped`)**.
- `dotnet test Hamoola.Identity.Tests --no-build --filter "FullyQualifiedName!~UserAccountGovernanceUnitTests"` -> **`95/95 Passed` (`0 Failed, 0 Skipped`)** (confirming `Identity` and `CAND-002` unit logic unaffected; `AuthController.cs` has zero `ClientChannel` references).

### Failed / Blocked Due to PostgreSQL Offline on `127.0.0.1:5434`
*(Error: `Npgsql.NpgsqlException: Failed to connect to 127.0.0.1:5434 — No connection could be made because the target machine actively refused it`)*:
- `PhaseC1AccountTypesIntegrationTests`: **`3/3 Failed`**.
- `UserManagementApiIntegrationTests`: **`15/15 Failed`**.
- `UserAccountGovernanceUnitTests` (`Hamoola.Identity.Tests`): **`4/4 Failed`**.
- Remaining PostgreSQL-dependent tests in `Hamoola.UserManagement.Tests` and `Hamoola.Api.IntegrationTests`.

---

## 8. Remaining Dependencies Blocking `Shipper` & `TransportPartner` Activation
1. Updating PostgreSQL `CHECK` constraints (`ck_registration_processes_valid_account_type` and `ck_user_profiles_valid_account_type`) via `UserManagementDbContext` Migration.
2. **`DB-03-B`:** Removing `ProfileType` / `IProfileTypeResolver` (`ProfileTypeResolver.Resolve` currently returns `null` for `Shipper`/`TransportPartner`).
3. **`Administration.VerificationCase` Sync:** Aligning `ck_verification_cases_valid_account_type` and cross-module contracts alongside decoupling Drafts/Coordinators.
4. Starting PostgreSQL (`127.0.0.1:5434`) to execute live DB inspection (`hamoola_dev`) and full HTTP integration tests.

---

## 9. Prohibitions Respected
Confirmed zero modifications in `99b85ba` to:
- `VerificationSharedEnums.UserAccountType` (neither added `Shipper`/`TransportPartner` nor narrowed legacy values).
- `ProfileType` / `IProfileTypeResolver`.
- Any `CHECK` constraint or `Migrations` folder.
- Live database or historical data (`Clean-Slate` not executed).
- `CAND-002` documentation.

---

## 10. Package Status
- **Status:** **Implemented, Published to Feature Branch (`99b85ba`), and Post-Implementation Reviewed.**
- **Pending Future Gates:** PostgreSQL (`5434`) integration test execution, `hamoola_dev` live inspection, `DB-03-B`, and `UserAccountType` narrowing (Gate 7 per `DB-03-A v0.4`).
