# DB-03-A — UserAccountType, PrimaryIntent & ClientChannel (Revised Design & Implementation Plan)

- **Repository:** `hamula-dev-team/hamoola-for-me`
- **Branch:** `feature/shared/cand-002-login-sessions`
- **Package:** `DB-03-A — UserAccountType & PrimaryIntent & ClientChannel`
- **Mode:** Design & Implementation Plan Only (Zero code, Migration, or DB changes executed)

### Change Log (Inside Document)
| Revision | Date | Summary of Changes |
|---|---|---|
| `v0.1` | `2026-12-09` | Initial `DB-03-A` design & implementation plan committed (`494c427`). |
| `v0.2` | `2026-12-09` | Unified `ClientChannel` alignment with `CAND-002` (as proposed doc alignment), removed `CompanyWeb`/`OfficeWeb` from active contract with pre-migration data inspection, added full legacy `UserAccountType` branch decomposition table, separated `Administration.VerificationCase`, scoped out `ProfileType` (`DB-03-B`), retained both `DB-02` deployment paths, clarified `AdminWeb` login vs public registration, separated future test requirements, and categorized Open Decisions into 4 buckets. |

---

## 1. Executive Summary & Current Code State (`As-Is`)

While `CAND-001` (`Q2.1`, `Q2.3`, `AD-047`, `AD-051`, `DEC-EVO-01.1`, `DEC-EVO-01.5`) settled the target model (`Shipper`, `Driver`, `TransportPartner` and `Mobile`, `WebPlatform`, `PartnerWeb`, `AdminWeb`), the current Backend codebase still implements the 6-value `PhaseC1` model and legacy channel names:
- **`UserAccountType` (`Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/VerificationSharedEnums.cs:10-18`):** Defines 6 legacy values (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`).
- **`ClientChannel` (`Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/ClientChannel.cs:8-16`):** Defines `Mobile = 1`, `CompanyWeb = 2`, `OfficeWeb = 3`, `TransportCompanyWeb = 4 [Obsolete]`, `AdminWeb = 5` — missing `WebPlatform` and `PartnerWeb`.
- **`ChannelAccountTypePolicy` (`.../Registration/ChannelAccountTypePolicy.cs:8-32`) & `RegistrationApiEndpoints` (`.../Endpoints/RegistrationApiEndpoints.cs:43-51`):** Maps the 6 legacy account types to `Mobile`, `CompanyWeb`, `OfficeWeb`.
- **`UserProfile.AccountType` & `ProfileType` (`.../Domain/Entities/UserProfile.cs:3-19`):** Still carries both `AccountType` and deprecated `ProfileType` (whose removal belongs to **`DB-03-B`**, not `DB-03-A`).
- **`ApplicationScope` (`CAND-002`):** Does **not** exist in Backend C# code yet (`0` occurrences).
- **Codebase Footprint:** `UserAccountType` is referenced in **28** production `.cs` files (`BuildingBlocks`, `UserManagement`, `MerchantManagement`) and **26** test `.cs` files. Separately, `Administration` (`VerificationCaseConfiguration.cs:13-15`) enforces the 6 legacy values in `ck_verification_cases_valid_account_type`.

---

## 2. Approved Design State (`To-Be`)

1. **`UserAccountType` (Approved — 3 Values Only):**
   - `Shipper`
   - `Driver`
   - `TransportPartner`
   - `FleetDriver` is **NOT** added to `UserAccountType`.
2. **`PrimaryIntent` (`AD-047`, `AD-051`):**
   - Represents the natural person's **initial primary intent** selected at registration.
   - Stored in `user_management.user_profiles.account_type` (`UserProfile.AccountType`, typed as `UserAccountType`) and immutable (`trg_user_profiles_immutable_account_type`).
   - Does **not** represent all future roles/capabilities, is **not** stored in `identity."AspNetUsers"`, and must **not** be conflated with login account type or deprecated `ProfileType`.
3. **Operational Distinction & Domain Entity Preservation:**
   - Independent drivers and fleet drivers both register/log in with `UserAccountType.Driver` (`Mobile`). Operational classification (`Driver` vs `FleetDriver`) belongs to the Driver Domain (fleet affiliation tables are **not** designed or created here).
   - `TransportPartner` represents the company/transport-partner representative.
   - Specialized domain entities (`TransportCompany`, `TransportOffice`, `DriverProfile`) **must be preserved**; removing legacy `UserAccountType` enum members does **not** remove domain entities.
4. **`ClientChannel` & `AdminWeb` Distinction:**
   - **`Mobile`:** Registration allowed for `Shipper`, `Driver`; `trusted_devices.client_channel` & `user_sessions.client_channel`.
   - **`WebPlatform`:** Registration allowed for `Shipper` (`ShipperWeb`); `trusted_devices.client_channel` & `user_sessions.client_channel`.
   - **`PartnerWeb`:** Registration allowed for `TransportPartner` (`PartnerWeb`); `trusted_devices.client_channel` & `user_sessions.client_channel`.
   - **`AdminWeb` (Public Registration Forbidden vs Admin Login Allowed):**
     - `AdminWeb` is **strictly forbidden** in `CAND-001` public registration (`GetAllowedAccountTypes(AdminWeb) => []`).
     - This does **not** prevent admin staff login: staff login uses the independent `CAND-002` Admin Identity path (`Admin Scope`) and `user_sessions.client_channel = AdminWeb`.
     - Staff accounts are **never** created via the external user registration flow, and `AdminWeb` devices are **never** registered in `trusted_devices`.
   - **Legacy Channels Removed from Active Contract:** `CompanyWeb`, `OfficeWeb`, and `TransportCompanyWeb` are **not** approved new `ClientChannel` values and must **not** remain in the active contract solely for backward compatibility. Historical data must **not** be deleted or assumed empty; a pre-migration data-source and usage inspection step is required before finalizing migration/compatibility handling.

---

## 3. Conceptual Comparison: `UserAccountType` vs `PrimaryIntent` vs `ClientChannel` vs `ApplicationScope`

| Concept | Purpose & Semantics | Approved Values | Storage / Code Location | Relationship to Other Concepts |
|---|---|---|---|---|
| **`UserAccountType`** | Registration/entry account type contract chosen at sign-up | `Shipper`, `Driver`, `TransportPartner` | `VerificationSharedEnums.cs`; `registration_processes.account_type` | Determines allowed `ClientChannel` via `ChannelAccountTypePolicy`; passed to `UserProfile.AccountType`. Not stored in `AspNetUsers`. |
| **`PrimaryIntent`** | Natural person's initial primary intent on the platform (`AD-047`) | Same 3 `UserAccountType` values (`Shipper`, `Driver`, `TransportPartner`) | `user_management.user_profiles.account_type` (`UserProfile.AccountType`) | Immutable initial intent; does not lock future capabilities/roles (unlike deprecated `ProfileType`). |
| **`ClientChannel`** | Technical access channel / client app initiating the request (`CAND-001 Q2.3`) | **Active:** `Mobile`, `WebPlatform`, `PartnerWeb`, `AdminWeb` *(Admin login only)* | `ClientChannel.cs`; `X-Hamoola-Client-Channel`; `registration_processes.registration_channel`; `CAND-002` `user_sessions` / `trusted_devices` | Strictly independent of `ApplicationScope`. `trusted_devices` accepts only `Mobile`, `WebPlatform`, `PartnerWeb` (never `AdminWeb`). |
| **`ApplicationScope`** | Session & single-active-session security boundary (`CAND-002 AD-052`) | `Web Scope`, `ShipperApp Session Scope`, `DriverApp Session Scope`, `Admin Scope` | `CAND-002` `identity.user_sessions.application_scope` (not yet in C# code) | Never merged with `ClientChannel`: e.g., `Mobile` maps to `ShipperApp` or `DriverApp` Session Scope, `WebPlatform` & `PartnerWeb` share `Web Scope`, `AdminWeb` uses `Admin Scope`. |

---

## 4. Decomposition of Legacy `UserAccountType` Branches (`As-Is` -> Replacement Design)

Removing legacy `UserAccountType` members (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `TransportOffice`, `TransportCompany`) is **not** a mechanical enum rename. Each branch expresses a distinct domain concept; `DraftSubjectType` alone does **not** solve all of them, and they must **not** all be collapsed into `PrimaryIntent`.

| File / Service | Legacy Value(s) | True Meaning Code Tries to Express | Profile Type? | Commercial Entity Type? | Document Type? | Operational Class? | Permission / Capability? | Proposed Alternative Concept | Scope: `DB-03-A` or Independent Package? |
|---|---|---|---|---|---|---|---|---|---|
| **`RegistrationApiEndpoints.cs`**, **`ChannelAccountTypePolicy.cs`**, **`RegistrationEligibilityService.cs`** | All 6 legacy values | Allowed sign-up entry account type per channel | No | No | No | No | Entry intent (`PrimaryIntent` at registration) | Narrow directly to `Shipper`, `Driver`, `TransportPartner` + `Mobile`/`WebPlatform`/`PartnerWeb`/`AdminWeb` | **`DB-03-A`** |
| **`PostgreSqlUserProfileCreationService.cs`**, **`UserProfileCreationService.cs`**, **`ProfileTypeResolver.cs`** | All 6 legacy values (`ProfileType` 1:1) | Exclusive `1:1` specialized profile creation at sign-up | Yes (deprecated) | Partly (`CompanyMerchant` / `TransportOffice` / `TransportCompany`) | No | No | No | Remove `ProfileType` coupling & stop auto-creating specialized subtypes (`DEC-EVO-01.1`, `DEC-EVO-01.3`) | **`DB-03-B`** |
| **`CommercialMerchantDraftService.cs`**, **`PostgreSqlCommercialProfileStore.cs`**, **`CommercialMerchantDraftContracts.cs`** | `IndividualMerchant`, `CompanyMerchant` | Distinguishes individual commercial activity vs organization/company commercial entity & identity-approval prerequisite | No | **Yes** | No | No | Organization / commercial capability | Decouple onto `IndividualCommercialProfile` vs `OrganizationProfile` / `CommercialCapability` (under `PrimaryIntent = Shipper`) | **Independent Package** (Commercial/Org Evolution) |
| **`CompanyRepresentativeGovernanceCoordinator.cs`** | `CompanyMerchant` | Distinguishes **company representative** governance from individual user | No | **Yes** (Company) | No | No | **Yes** (Representative role) | Represent via `OrganizationRepresentative` / representative governance capability, preserving company-vs-representative separation | **Independent Package** (Org & Representative) |
| **`TransportOfficeFoundationDraftService.cs`**, **`TransportOfficeLicenseDraftService.cs`**, **`TransportOfficeOperationalEligibilityService.cs`** | `TransportOffice` | `TransportOffice` commercial entity drafts, cargo office/agency license, and operational eligibility | No | **Yes** (`TransportOffice` preserved) | **Yes** (Office/Agency license) | No | **Yes** (Operational eligibility) | Preserve `TransportOffice` domain entity; gate access via `TransportPartner` + `TransportOffice` entity/representative capability | **Independent Package** (TransportPartner Domain) |
| **`TransportCompanyFoundationDraftService.cs`**, **`TransportCompanyLicenseDraftService.cs`**, **`TransportCompanyDocumentService.cs`**, **`TransportCompanyRegistrationService.cs`**, **`TransportCompanyOperationalEligibilityService.cs`** | `TransportCompany` | `TransportCompany` commercial entity drafts, documents, and operational eligibility (plus serializing `AccountType` to `Administration`) | No | **Yes** (`TransportCompany` preserved) | **Yes** (Company foundation/license docs) | No | **Yes** (Company eligibility & representative) | Preserve `TransportCompany` domain entity; separate representative (`UserProfile` with `TransportPartner`) from `TransportCompany` entity & capability | **Independent Package** (TransportPartner Domain + `Administration` sync) |
| **`UserProfileDraftService.cs`** (`L250,262,276,467,1338,1359`) & **`PhysicalDocumentStorageService.cs`** (`L87`) | `Customer`, `CompanyMerchant`, `Driver`, `TransportCompany` | Personal identity / draft requirements by subject & document type; fallback `UserProfile` creation in storage (`Customer`) | Partly | Partly | **Yes** | No | No | Route draft/document rules by `DraftSubjectType` / capability; remove `Customer` auto-profile fallback in storage (`DEC-EVO-01.6`) | **Shared: `DB-03-B` (storage/profile) + Independent Drafts Package** |
| **`VerificationPromotionCoordinator.cs`** (`L135,137,154,180`) | `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice` | Which domain promotion pipeline to trigger upon verification approval | No | **Yes** | No | **Yes** (`Driver`) | **Yes** (Capability promotion) | Dispatch promotion by `DraftSubjectType` + target domain capability (`DriverProfile`, commercial/org profile) | **Independent Package** (coordinated with `Administration`) |
| **`DriverLicenseDraftService.cs`**, **`DriverLicensePromotionCoordinator.cs`**, **`FinalDriverVerificationCoordinator.cs`** | `Driver` | Driver license eligibility & final driver capability promotion (`Driver` vs `FleetDriver` operational class kept out of `UserAccountType`) | No | No | **Yes** (Driver license) | **Yes** (`Driver` capability; `FleetDriver` separate) | **Yes** (Driver capability) | Keep `UserAccountType.Driver` for login/registration; later decouple capability check to `DriverProfile`/capability without adding `FleetDriver` to `UserAccountType` | **`DB-03-A` compatible now**; Driver/Fleet affiliation in **Driver Domain Package** |

---

## 5. Dedicated Section: `Administration.VerificationCase` Cross-Module Dependency

`Administration` cannot be modified silently inside `DB-03-A` without a coordinated cross-module package:
- **SQL Constraint (`Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Configurations/VerificationCaseConfiguration.cs:13-15`):** `ck_verification_cases_valid_account_type` enforces `account_type IN ('Customer', 'IndividualMerchant', 'CompanyMerchant', 'Driver', 'TransportOffice', 'TransportCompany')`. Creating a `VerificationCase` for `Shipper` or `TransportPartner` will fail PostgreSQL `CHECK`.
- **Dependent Services:** `VerificationCaseIngestionService.cs:60` persists `request.AccountType` passed from `UserManagement` (`TransportCompanyFoundationDraftService:186,240`, `TransportCompanyLicenseDraftService:235,290`, etc.). Meanwhile, `VerificationDecisionExecutionDispatcher.cs` and `AdminOverrideService.cs` already dispatch primarily via `DraftSubjectType` (`TransportCompanyFoundation`, `TransportCompanyLicense`, `TransportOfficeFoundation`, `IndividualMerchantCommercial`, `CompanyMerchantCommercial`, etc.).
- **Data Contract Between `Administration` & `UserManagement`:** `UserManagement` drafts and coordinators currently pass legacy `UserAccountType.ToString()` strings across the module contract into `Administration`.
- **Recommendation:** Treat `Administration.VerificationCase` alignment as a **dedicated, explicitly owned cross-module package** (e.g., `DB-03-C / ADM-ACCOUNT-TYPE-SYNC`) executed in coordination with decoupling `UserManagement` Drafts/Coordinators. Do **not** alter `ck_verification_cases_valid_account_type` alone or leave `Administration` services inconsistent with `UserManagement`.

---

## 6. Compatibility & Documentation Alignment with `CAND-002`

- **`CAND-002` Documentation Gap (`G3-CENTRAL-DATABASE-REVIEW.md:388`):**
  - Currently lists `trusted_devices.client_channel` as `Mobile`, `CompanyWeb`, `OfficeWeb`.
  - **Proposed Documentation Alignment (Not Yet Executed; Do Not Edit `CAND-002` in This Task):** Propose updating `CAND-002`'s G3 record for Product Owner approval so that:
    - `trusted_devices.client_channel` accepts **`Mobile`, `WebPlatform`, `PartnerWeb`** only (never `AdminWeb`).
    - `user_sessions.client_channel` accepts **`Mobile`, `WebPlatform`, `PartnerWeb`, `AdminWeb`** (with `AdminWeb` strictly for the independent Admin Identity login path).
    - `ApplicationScope` (`Web Scope`, `ShipperApp Session Scope`, `DriverApp Session Scope`, `Admin Scope`) remains strictly separate from `ClientChannel`.

---

## 7. Required Changes Inside `DB-03-A` Direct Scope (Not Executed Yet)

| Target | Planned Change in `DB-03-A` Implementation | Rationale |
|---|---|---|
| `ClientChannel.cs` | Add `WebPlatform` and `PartnerWeb`; remove `CompanyWeb`, `OfficeWeb`, and `TransportCompanyWeb` from the active contract (after pre-migration data/usage inspection). | Aligns active channel contract with `CAND-001 Q2.3` without retaining retired channels for compatibility. |
| `ChannelAccountTypePolicy.cs` | Map `Mobile` -> `[Shipper, Driver]`; `WebPlatform` -> `[Shipper]`; `PartnerWeb` -> `[TransportPartner]`; `AdminWeb` -> `[]`. | Enforces `CAND-001 Q2.3` registration matrix. |
| `RegistrationApiEndpoints.cs` | Update `GET /api/user-management/account-types` fallback list (`L43-51`) to `[Shipper, Driver, TransportPartner]`. | Stops advertising retired types. |
| `SharedResource.resx` & `.ar.resx` | Ensure `AccountType_Shipper`, `AccountType_Driver`, `AccountType_TransportPartner` exist in AR/EN. | Required by `RegistrationApiEndpoints.cs:57`. |
| `VerificationSharedEnums.cs` | Narrow `UserAccountType` to `Shipper`, `Driver`, `TransportPartner` **only once** coupled downstream packages (`DB-03-B`, Drafts/Commercial/TransportPartner decoupling, `Administration` sync) are ready so compilation never breaks. | Prevents breaking the 28 prod / 26 test files prematurely. |

---

## 8. Ordered Execution Plan & Package Boundaries

*(Separated cleanly across Design/Code, Migration Creation, Pre-Deployment DB Gate, and Migration Application. `Clean-Slate` is **not** assumed as a prerequisite for refactoring).*

1. **Step 1 — Pre-Migration Data & Usage Inspection Gate (Before Removing Legacy Channels/Values):** Inspect live `hamoola_dev` (`registration_processes.registration_channel`, `account_type`, `user_profiles.account_type`, `administration.verification_cases.account_type`) and existing backups/logs without deleting historical data.
2. **Step 2 — `DB-03-A` Active Registration Channel & Matrix Update:** Add `WebPlatform`/`PartnerWeb` to `ClientChannel.cs`, update `ChannelAccountTypePolicy.cs`, `RegistrationApiEndpoints.cs`, and `SharedResource`, and retire `CompanyWeb`/`OfficeWeb`/`TransportCompanyWeb` from active registration.
3. **Step 3 — `DB-03-B` (`ProfileType` Removal — Separate Package):** Execute `ProfileType` / `IProfileTypeResolver` removal in `UserManagement` (outside `DB-03-A`).
4. **Step 4 — Downstream Decoupling & `Administration.VerificationCase` Sync (Separate Coordinated Package(s)):** Refactor legacy `UserAccountType` branches in Drafts, Coordinators, `MerchantManagement`, and `Administration` (`VerificationCaseConfiguration` + services), then narrow `VerificationSharedEnums.UserAccountType` to 3 values.
5. **Step 5 — Migration Creation (Separate from Code Refactoring):** Generate `UserManagementDbContext` migrations (`ck_registration_processes_valid_account_type`, `ck_user_profiles_valid_account_type`, plus `DB-03-B` `profile_type` removal). Retain **both** deployment paths documented in `DB-02`:
   - **Path A (Single-Window / Downtime):** 1 Migration (`Feat_Cand001_PrimaryIntentAndDropProfileType`).
   - **Path B (Gradual / Zero-Downtime Expand-and-Contract):** 2 Migrations (`1A` drops `ck_user_profiles_profile_type_matches_account` & `NOT NULL`; `1B` drops `profile_type` after App v2).
6. **Step 6 — Live DB Inspection, Backup & Deployment Gate + Migration Application:** When `hamoola_dev` (`5434`) is online, run `pg_dump -Fc` backup, apply authorized `Clean-Slate` (dev only if needed), and apply Migrations with `Pre-Check Guard`.

---

## 9. Verification & Future Test Requirements (Not Executed Yet)

*(None of the tests below have been executed in this design-only task).*

### A. Public Registration Channel Matrix (4 Channels)
1. `Mobile` -> allows `Shipper` & `Driver`; rejects `TransportPartner`.
2. `WebPlatform` -> allows `Shipper`; rejects `Driver` & `TransportPartner`.
3. `PartnerWeb` -> allows `TransportPartner`; rejects `Shipper` & `Driver`.
4. `AdminWeb` -> returns `[]` on `GET /account-types` and rejects all `POST /registrations` attempts.
5. Legacy/unapproved values (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `TransportOffice`, `TransportCompany`, `FleetDriver`, `CompanyWeb`, `OfficeWeb`, `TransportCompanyWeb`, `WebPortal`) -> rejected (`422`).

### B. `AdminWeb` Login Tests (Strictly Separate from Public Registration)
- Verified separately under `CAND-002` Admin Identity tests (`Admin Scope`, `user_sessions.client_channel = AdminWeb`, no `trusted_devices` enrollment, no external registration flow).

### C. Future Migration & Live DB Verification Requirements (Post-`DB-03` Implementation)
- EF `PendingModelChangesWarning = 0`, Migration `Up/Down/Up`, `Pre-Check Guard` rejection on legacy rows, and live `hamoola_dev` constraint verification.

---

## 10. Categorized Open Items & Decision Ownership

1. **Design Recommendations Ready for Confirmation (Consistent with Prior Decisions):**
   - `trusted_devices.client_channel` = `Mobile`, `WebPlatform`, `PartnerWeb` (no `AdminWeb`); `user_sessions.client_channel` = those 3 + `AdminWeb`.
   - Remove `CompanyWeb`, `OfficeWeb`, `TransportCompanyWeb` from the active `ClientChannel` contract after pre-migration data inspection.
   - Keep `ProfileType` removal strictly in `DB-03-B` and keep both `DB-02` deployment paths (Single-Window and Expand-and-Contract).
2. **Documentation Alignment Work with `CAND-002` (Needs Approval to Edit `CAND-002`):**
   - Update `feature-structure-workspace/CAND-002/G3-CENTRAL-DATABASE-REVIEW.md:388` to replace `CompanyWeb`, `OfficeWeb` with `WebPlatform`, `PartnerWeb` (and clarify `AdminWeb` in `user_sessions` only).
3. **Technical Dependencies Requiring Separate Execution Packages:**
   - `DB-03-B`: `ProfileType` / `IProfileTypeResolver` removal + `UserProfileCreationService` alignment.
   - Commercial / Org / TransportPartner Drafts & Coordinators decoupling (replacing `IndividualMerchant`, `CompanyMerchant`, `TransportOffice`, `TransportCompany` branches while preserving domain entities).
   - `Administration.VerificationCase` sync (`ck_verification_cases_valid_account_type` + `UserManagement` <-> `Administration` contract).
4. **True Product Owner Decisions Requiring Approval:**
   - **PO-1:** Approve the `CAND-002` G3 doc alignment for `ClientChannel` (`Mobile`, `WebPlatform`, `PartnerWeb` for `trusted_devices`; + `AdminWeb` for `user_sessions`).
   - **PO-2:** Confirm whether existing `hamoola_dev` historical rows using `CompanyWeb`/`OfficeWeb` or legacy `AccountType` values will be handled via `Clean-Slate` on `hamoola_dev` (per `DEC-EVO-01.2`) or require a specific historical retention/mapping rule.
   - **PO-3:** Approve the package sequencing/ownership for decoupling downstream Drafts, Coordinators, and `Administration.VerificationCase` before narrowing `VerificationSharedEnums.UserAccountType`.
