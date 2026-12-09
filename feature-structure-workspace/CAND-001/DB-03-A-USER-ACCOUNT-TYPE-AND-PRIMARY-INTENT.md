# DB-03-A — UserAccountType, PrimaryIntent & ClientChannel (Final Design & Implementation Plan)

- **Repository:** `hamula-dev-team/hamoola-for-me`
- **Branch:** `feature/shared/cand-002-login-sessions`
- **Package:** `DB-03-A — UserAccountType & PrimaryIntent & ClientChannel`
- **Mode:** Design & Implementation Plan Only (Zero code, Migration, or DB changes executed)

### Change Log (Inside Document)
| Revision | Date | Summary of Changes |
|---|---|---|
| `v0.1` | `2026-12-09` | Initial `DB-03-A` design & implementation plan committed (`494c427`). |
| `v0.2` | `2026-12-09` | Unified `ClientChannel` alignment with `CAND-002` (proposed doc alignment), removed `CompanyWeb`/`OfficeWeb` from active contract, added legacy `UserAccountType` branch decomposition, separated `Administration.VerificationCase`, scoped out `ProfileType` (`DB-03-B`), retained `DB-02` deployment paths, clarified `AdminWeb`, and categorized Open Decisions (`e1d78b5`). |
| `v0.3` | `2026-12-09` | Restructured packages/gates with explicit scope, dependencies, entry/exit criteria & blockers; replaced unapproved entity names with responsibility descriptions; refined `ApplicationScope` (functional vs unimplemented technical representation); separated Live DB inspection from design approval; rewrote `PO-2` (`Clean-Slate` gated on live inspection & backup); aligned `Q8.1`/`Q8.3` error codes (`403 AccountTypeNotAllowedForChannel` vs `422 InvalidChannel` vs `422 InvalidAccountType`). |
| `v0.4` | `2026-12-09` | Clarified `DB-03-B` (`ProfileTypeResolver.cs`) as a compile-time prerequisite for Gate 7 while keeping `DB-02` deployment paths separate; removed Package 4 (`MerchantManagement`) as a dependency of Package 5 (`Administration.VerificationCase`); aligned Section 8.A strictly with `CAND-001 Q8.1` (`403 AccountTypeNotAllowedForChannel` vs `422 InvalidChannel`) and flagged `422 InvalidAccountType` vs `Q8.1` L1297 as an explicit alignment point. |

---

## 1. Executive Summary & Current Code State (`As-Is`)

While `CAND-001` (`Q2.1`, `Q2.3`, `AD-047`, `AD-051`, `DEC-EVO-01.1`, `DEC-EVO-01.5`) settled the target model (`Shipper`, `Driver`, `TransportPartner` and `Mobile`, `WebPlatform`, `PartnerWeb`, `AdminWeb`), the current Backend codebase still implements the 6-value `PhaseC1` model and legacy channel names:
- **`UserAccountType` (`Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/VerificationSharedEnums.cs:10-18`):** Defines 6 legacy values (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`).
- **`ClientChannel` (`Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/ClientChannel.cs:8-16`):** Defines `Mobile = 1`, `CompanyWeb = 2`, `OfficeWeb = 3`, `TransportCompanyWeb = 4 [Obsolete]`, `AdminWeb = 5` — missing `WebPlatform` and `PartnerWeb`.
- **`ChannelAccountTypePolicy` (`.../Registration/ChannelAccountTypePolicy.cs:8-32`) & `RegistrationApiEndpoints` (`.../Endpoints/RegistrationApiEndpoints.cs:43-51`):** Maps the 6 legacy account types to `Mobile`, `CompanyWeb`, `OfficeWeb`.
- **`UserProfile.AccountType` & `ProfileType` (`.../Domain/Entities/UserProfile.cs:3-19`):** Still carries both `AccountType` and deprecated `ProfileType` (whose removal belongs to **`DB-03-B`**, not `DB-03-A`).
- **`ApplicationScope` (`CAND-002`):** Not yet implemented in Backend C# code (`0` occurrences).
- **Codebase Footprint:** `UserAccountType` is referenced in **28** production `.cs` files (`BuildingBlocks`, `UserManagement`, `MerchantManagement`) and **26** test `.cs` files. Separately, `Administration` (`VerificationCaseConfiguration.cs:13-15`) enforces the 6 legacy values in `ck_verification_cases_valid_account_type`.

---

## 2. Approved Design State (`To-Be`)

1. **`UserAccountType` (Approved — 3 Values Only):**
   - `Shipper`, `Driver`, `TransportPartner`.
   - `FleetDriver` is **NOT** added to `UserAccountType`.
2. **`PrimaryIntent` (`AD-047`, `AD-051`):**
   - Represents the natural person's **initial primary intent** selected at registration.
   - Stored in `user_management.user_profiles.account_type` (`UserProfile.AccountType`, typed as `UserAccountType`) and immutable (`trg_user_profiles_immutable_account_type`).
   - Does **not** represent all future roles/capabilities, is **not** stored in `identity."AspNetUsers"`, and must **not** be conflated with login account type or deprecated `ProfileType`.
3. **Operational Distinction & Domain Entity Preservation:**
   - Independent drivers and fleet drivers both register/log in with `UserAccountType.Driver` (`Mobile`). Operational classification (`Driver` vs `FleetDriver`) belongs to the Driver Domain (fleet affiliation tables are **not** designed or created here).
   - `TransportPartner` represents the company/transport-partner representative.
   - Specialized domain entities (`TransportCompany`, `TransportOffice`, `DriverProfile`) **must be preserved**; removing legacy `UserAccountType` enum members does **not** delete or replace domain entities.
4. **`ClientChannel` & `AdminWeb` Distinction:**
   - **`Mobile`:** Public registration allowed for `Shipper`, `Driver`; `trusted_devices.client_channel` & `user_sessions.client_channel`.
   - **`WebPlatform`:** Public registration allowed for `Shipper` (`ShipperWeb`); `trusted_devices.client_channel` & `user_sessions.client_channel`.
   - **`PartnerWeb`:** Public registration allowed for `TransportPartner` (`PartnerWeb`); `trusted_devices.client_channel` & `user_sessions.client_channel`.
   - **`AdminWeb` (Public Registration Forbidden vs Admin Login Allowed):**
     - `AdminWeb` is **strictly forbidden** in `CAND-001` public registration (`GET /account-types` returns `[]`; `POST /registrations` rejects with `403 AccountTypeNotAllowedForChannel`).
     - This does **not** prevent admin staff login: staff login uses the independent `CAND-002` Admin Identity path (`Admin Scope`) and `user_sessions.client_channel = AdminWeb`.
     - Staff accounts are **never** created via the external user registration flow, and `AdminWeb` devices are **never** registered in `trusted_devices`.
   - **Legacy Channels Removed from Active Contract:** `CompanyWeb`, `OfficeWeb`, and `TransportCompanyWeb` are **not** approved new `ClientChannel` values and must **not** remain in the active contract solely for backward compatibility. Historical data must **not** be deleted or assumed empty/populated prior to live inspection.

---

## 3. Conceptual Comparison: `UserAccountType` vs `PrimaryIntent` vs `ClientChannel` vs `ApplicationScope`

| Concept | Functional Purpose & Semantics | Approved Values / Technical Status | Storage / Code Location | Relationship & Boundaries |
|---|---|---|---|---|
| **`UserAccountType`** | Registration/entry account type contract chosen at sign-up | **Approved:** `Shipper`, `Driver`, `TransportPartner` | `VerificationSharedEnums.cs`; `registration_processes.account_type` | Determines allowed `ClientChannel` via `ChannelAccountTypePolicy`; passed to `UserProfile.AccountType`. Not stored in `AspNetUsers`. |
| **`PrimaryIntent`** | Natural person's initial primary intent on the platform (`AD-047`) | **Approved:** Same 3 `UserAccountType` values (`Shipper`, `Driver`, `TransportPartner`) | `user_management.user_profiles.account_type` (`UserProfile.AccountType`) | Immutable initial intent; does not lock future capabilities/roles (unlike deprecated `ProfileType`). |
| **`ClientChannel`** | Technical access channel / client app initiating the request (`CAND-001 Q2.3`) | **Approved Active:** `Mobile`, `WebPlatform`, `PartnerWeb`, `AdminWeb` *(Admin login only)* | `ClientChannel.cs`; `X-Hamoola-Client-Channel`; `registration_processes.registration_channel`; `CAND-002` `user_sessions` / `trusted_devices` | Strictly independent of `ApplicationScope`. `trusted_devices` accepts only `Mobile`, `WebPlatform`, `PartnerWeb` (never `AdminWeb`). |
| **`ApplicationScope`** | **Security session boundary** governing single-active-session isolation (`CAND-002 AD-052`) | **Functional rules approved in `CAND-002`** (`Web Scope`, `ShipperApp Session Scope`, `DriverApp Session Scope`, `Admin Scope`). **Technical representation (C# enum/storage schema) is not yet implemented** and no final C# enum names are assumed here. | Planned in `CAND-002` (`identity.user_sessions.application_scope`; `0` occurrences in current C# code) | Strictly separate from `ClientChannel`: `ApplicationScope` defines the security session boundary, while `ClientChannel` identifies the client channel. Existing `CAND-002` scope rules remain unchanged. |

---

## 4. Decomposition of Legacy `UserAccountType` Branches (`As-Is` -> Responsibility-Based Replacement)

Removing legacy `UserAccountType` members (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `TransportOffice`, `TransportCompany`) is **not** a mechanical enum rename. Each branch expresses a distinct domain responsibility; `DraftSubjectType` alone does **not** solve all of them, and they must **not** all be collapsed into `PrimaryIntent`.

*(Note: Any specialized entity/capability names mentioned below are **unapproved analytical examples only** requiring independent domain design—not approved entities or binding implementation plans. Existing `TransportCompany` and `TransportOffice` domain entities are preserved).*

| File / Service | Legacy Value(s) | True Meaning Code Tries to Express | Profile Type? | Commercial Entity Type? | Document Type? | Operational Class? | Permission / Capability? | Required Conceptual Responsibility (Not Final Entity Names) | Owning Package |
|---|---|---|---|---|---|---|---|---|---|
| **`RegistrationApiEndpoints.cs`**, **`ChannelAccountTypePolicy.cs`**, **`RegistrationEligibilityService.cs`** | All 6 legacy values | Allowed sign-up entry account type per channel | No | No | No | No | Entry intent at registration | Enforce `Shipper`, `Driver`, `TransportPartner` against `Mobile`, `WebPlatform`, `PartnerWeb`, `AdminWeb` | **`DB-03-A`** |
| **`PostgreSqlUserProfileCreationService.cs`**, **`UserProfileCreationService.cs`**, **`ProfileTypeResolver.cs`** | All 6 legacy values (`ProfileType` 1:1) | Exclusive `1:1` specialized profile creation at sign-up | Yes (deprecated) | Partly | No | No | No | Remove `ProfileType` coupling & stop auto-creating specialized subtypes (`DEC-EVO-01.1`, `DEC-EVO-01.3`) | **`DB-03-B`** |
| **`CommercialMerchantDraftService.cs`**, **`PostgreSqlCommercialProfileStore.cs`**, **`CommercialMerchantDraftContracts.cs`** | `IndividualMerchant`, `CompanyMerchant` | Distinguishes **natural-person commercial activity** from **organization/establishment commercial entity** & identity-approval prerequisite | No | **Yes** | No | No | Commercial / organization capability | Distinguish natural person vs organization, commercial activity/capability, and user-to-commercial-entity relationship *(independent domain design needed)* | **Independent Package** (`MerchantManagement` & Commercial) |
| **`CompanyRepresentativeGovernanceCoordinator.cs`** | `CompanyMerchant` | Distinguishes **organization representative** governance from the natural person and the commercial entity | No | **Yes** (Organization) | No | No | **Yes** (Representative role) | Distinguish **representative vs organization itself** and user-to-entity authorization | **Independent Package** (Drafts & Coordinators) |
| **`TransportOfficeFoundationDraftService.cs`**, **`TransportOfficeLicenseDraftService.cs`**, **`TransportOfficeOperationalEligibilityService.cs`** | `TransportOffice` | `TransportOffice` domain entity drafts, cargo office/agency license, and operational eligibility | No | **Yes** (`TransportOffice` preserved) | **Yes** (Office/Agency license) | No | **Yes** (Operational eligibility) | Preserve `TransportOffice` entity; separate `PrimaryIntent` (`TransportPartner`) from establishment ownership/representation and license capability | **Independent Package** (Drafts & Coordinators) |
| **`TransportCompanyFoundationDraftService.cs`**, **`TransportCompanyLicenseDraftService.cs`**, **`TransportCompanyDocumentService.cs`**, **`TransportCompanyRegistrationService.cs`**, **`TransportCompanyOperationalEligibilityService.cs`** | `TransportCompany` | `TransportCompany` domain entity drafts, documents, and operational eligibility (plus sending `AccountType` to `Administration`) | No | **Yes** (`TransportCompany` preserved) | **Yes** (Company foundation/license docs) | No | **Yes** (Company eligibility & representative) | Preserve `TransportCompany` entity; separate representative (`UserProfile` with `TransportPartner`) from the `TransportCompany` entity itself and its capabilities | **Independent Package** (Drafts & Coordinators + `Administration` Sync) |
| **`UserProfileDraftService.cs`** (`L250,262,276,467,1338,1359`) & **`PhysicalDocumentStorageService.cs`** (`L87`) | `Customer`, `CompanyMerchant`, `Driver`, `TransportCompany` | Personal identity/draft rules by subject & document type; fallback `UserProfile` creation in storage (`Customer`) | Partly | Partly | **Yes** | No | No | Route draft/document rules by subject/document capability; remove `Customer` auto-profile fallback in storage (`DEC-EVO-01.6`) | **`DB-03-B`** (storage/profile) + **Drafts Package** |
| **`VerificationPromotionCoordinator.cs`** (`L135,137,154,180`) | `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice` | Which domain promotion pipeline to trigger upon verification approval | No | **Yes** | No | **Yes** (`Driver`) | **Yes** (Capability promotion) | Dispatch promotion by verification subject & target operational/commercial capability | **Independent Package** (Drafts & Coordinators + `Administration`) |
| **`DriverLicenseDraftService.cs`**, **`DriverLicensePromotionCoordinator.cs`**, **`FinalDriverVerificationCoordinator.cs`** | `Driver` | Driver license eligibility & final driver capability promotion (`Driver` vs `FleetDriver` operational class kept out of `UserAccountType`) | No | No | **Yes** (Driver license) | **Yes** (`Driver` capability; `FleetDriver` separate) | **Yes** (Driver capability) | Keep `UserAccountType.Driver` for login/registration; decouple capability checks to driver capability/profile later without adding `FleetDriver` to `UserAccountType` | **`DB-03-A` compatible**; Fleet affiliation in **Driver Domain Package** |

---

## 5. Dedicated Section: `Administration.VerificationCase` Cross-Module Dependency

`Administration` cannot be modified silently inside `DB-03-A` without a coordinated cross-module package:
- **SQL Constraint (`Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Configurations/VerificationCaseConfiguration.cs:13-15`):** `ck_verification_cases_valid_account_type` enforces `account_type IN ('Customer', 'IndividualMerchant', 'CompanyMerchant', 'Driver', 'TransportOffice', 'TransportCompany')`.
- **Dependent Services:** `VerificationCaseIngestionService.cs:60` persists `request.AccountType` passed from `UserManagement` (`TransportCompanyFoundationDraftService:186,240`, `TransportCompanyLicenseDraftService:235,290`, etc.). Meanwhile, `VerificationDecisionExecutionDispatcher.cs` and `AdminOverrideService.cs` already dispatch primarily via `DraftSubjectType`.
- **Cross-Module Data Contract:** `UserManagement` drafts and coordinators (Package 3) pass legacy `UserAccountType.ToString()` strings into `Administration`. `Administration` (`VerificationCaseIngestionService`, `VerificationDecisionExecutionDispatcher`, `AdminOverrideService`) has **no** dependency on `MerchantManagement` (Package 4).
- **Recommendation:** Align `Administration.VerificationCase` in a **dedicated, coordinated package (Package 5)** coupled with **Package 3** (`UserManagement` Drafts/Coordinators) — **not** gated on Package 4 (`MerchantManagement`). Do **not** alter `ck_verification_cases_valid_account_type` alone or leave `Administration` services out of sync.

---

## 6. Compatibility & Documentation Alignment with `CAND-002`

- **`CAND-002` Documentation Gap (`G3-CENTRAL-DATABASE-REVIEW.md:388`):**
  - Currently lists `trusted_devices.client_channel` as `Mobile`, `CompanyWeb`, `OfficeWeb`.
  - **Proposed Documentation Alignment (For Approval Only; Do Not Edit `CAND-002` in This Task):**
    - `trusted_devices.client_channel` = **`Mobile`, `WebPlatform`, `PartnerWeb`** only (never `AdminWeb`).
    - `user_sessions.client_channel` = **`Mobile`, `WebPlatform`, `PartnerWeb`, `AdminWeb`** (`AdminWeb` strictly for the independent Admin Identity path).
    - `ApplicationScope` (`Web Scope`, `ShipperApp Session Scope`, `DriverApp Session Scope`, `Admin Scope`) remains strictly separate from `ClientChannel`.

---

## 7. `DB-03-A` Direct Scope vs Package Sequencing & Gates

*(These packages are **not** required to share a single Commit or single Migration. **No** live `hamoola_dev` inspection has been executed yet; live DB inspection is required before data migration or dropping constraints/legacy values, **not** for completing code analysis or approving this refactoring plan).*

| Package / Gate | Scope & Concerned Files / Components | Dependencies | Entry Criteria | Exit Criteria | What Blocks Moving to Next Step |
|---|---|---|---|---|---|
| **1. `DB-03-A`** *(Public Registration Contract & Channels)* | `ClientChannel.cs` (add `WebPlatform`, `PartnerWeb`; remove `CompanyWeb`, `OfficeWeb`, `TransportCompanyWeb` from active contract), `ChannelAccountTypePolicy.cs`, `RegistrationApiEndpoints.cs`, `SharedResource.resx`/`.ar.resx`, public registration tests. *(Does NOT narrow `VerificationSharedEnums.UserAccountType` yet).* | Design approval of `DB-03-A` | Approved `CAND-001 Q2.1` & `Q2.3` matrix | Active channel contract & `/account-types` advertise only `Shipper`, `Driver`, `TransportPartner` per `Mobile`/`WebPlatform`/`PartnerWeb`/`AdminWeb`; public registration tests pass | Unapproved `ClientChannel` active-contract removal or failing channel-matrix tests |
| **2. `DB-03-B`** *(Separate Package — `ProfileType` Removal)* | `UserProfile.cs`, `ProfileTypeResolver.cs`, `UserProfileConfiguration.cs`, `PostgreSqlUserProfileCreationService.cs`, `PostgreSqlProfileVerificationStatusReader.cs`, `PhysicalDocumentStorageService.cs`, and `ProfileType` tests per `DB-02` (retaining **both** `DB-02` deployment paths: Single-Window and Expand-and-Contract). | **Code-only dependency for Gate 7:** `ProfileTypeResolver.cs:8-17` switches directly on the 5 removed `UserAccountType` members (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `TransportOffice`, `TransportCompany`). Removing `ProfileType`/`IProfileTypeResolver` in code is therefore an **actual compile-time prerequisite** for narrowing `UserAccountType` in Gate 7, whereas DB column-drop deployment (`Single-Window` vs `Expand-and-Contract`) remains independently scheduled per `DB-02`. | `DB-02` approval | Zero remaining code/query/test dependency on `ProfileType` / `IProfileTypeResolver` | Any remaining `p.ProfileType` EF projection, `ProfileTypeResolver` switch, or `23502`/`42703` deployment mismatch |
| **3. Independent Package — Drafts & Coordinators Decoupling** | `UserProfileDraftService.cs`, `TransportOffice*Service.cs`, `TransportCompany*Service.cs`, `VerificationPromotionCoordinator.cs`, `CompanyRepresentativeGovernanceCoordinator.cs` (preserving `TransportCompany` & `TransportOffice` domain entities). | Domain responsibility alignment | `DB-03-A` design approval | Zero compile-time/runtime references to legacy `UserAccountType` values in `UserManagement` Drafts & Coordinators | Remaining switches on `Customer`/`TransportOffice`/`TransportCompany`/`CompanyMerchant` |
| **4. Independent Package — `MerchantManagement` & Commercial Alignment** | `CommercialMerchantDraftContracts.cs`, `CommercialMerchantDraftService.cs`, `PostgreSqlCommercialProfileStore.cs` | Domain design for natural-person vs organization commercial capabilities | Owner/domain alignment on commercial capabilities | Zero references to `IndividualMerchant` / `CompanyMerchant` in `MerchantManagement` & commercial stores *(Required for Gate 7, **not** a prerequisite for Package 5 `Administration`)* | Coupling to `IndividualMerchant` / `CompanyMerchant` enum members |
| **5. Coordinated Package — `Administration.VerificationCase` Sync** | `VerificationCaseConfiguration.cs` (`ck_verification_cases_valid_account_type`), `VerificationCaseIngestionService.cs`, `VerificationDecisionExecutionDispatcher.cs`, `UserManagement` <-> `Administration` contracts | **Package 3** (`UserManagement` Drafts/Coordinators) only — **does NOT depend on Package 4 (`MerchantManagement`)** | Coordinated package approval | `Administration` contracts, services, and `CHECK` constraint aligned with `UserManagement` | Inconsistent `account_type` contract or `CHECK` failure on `Shipper`/`TransportPartner` |
| **6. Pre-Deployment Gate — Live DB Inspection, Backup & Deployment Plan** | Live `hamoola_dev` (`127.0.0.1:5434`) inspection (`registration_processes`, `user_profiles`, `administration.verification_cases`), `pg_dump -Fc` backup, explicit Owner decision (`PO-2`) if legacy rows exist | Postgres `5434` online | Packages 1–5 ready | Verified live row counts documented + backup taken + deployment path chosen (`Single-Window` vs `Expand-and-Contract`) | Postgres offline, missing backup, or unapproved legacy-row remediation |
| **7. Final Gate — Narrow `UserAccountType` & Apply Migrations** | Narrow `VerificationSharedEnums.UserAccountType` to `Shipper`, `Driver`, `TransportPartner`; update any final test fixtures; generate & apply DB Migrations with `Pre-Check Guard` | **All of Packages 1–6 closed** | Static + test proof of **zero remaining references** to legacy values across code, tests & contracts | `dotnet build` (`0` errors), all unit/integration tests pass, EF `PendingModelChangesWarning = 0`, Migrations applied cleanly | **Blocked** if any legacy enum reference, failing test, or uninspected DB constraint remains |

---

## 8. Future Test & Verification Requirements (Not Executed Yet)

*(None of the tests below have been executed in this design-only task).*

### A. Public Registration Matrix (`Q8.1` & `Q8.3` — 4 Channels, Core Coverage)
1. **`Mobile`:** Allows `Shipper` & `Driver`; rejects `TransportPartner` with **`403 AccountTypeNotAllowedForChannel`**.
2. **`WebPlatform`:** Allows `Shipper`; rejects `Driver` & `TransportPartner` with **`403 AccountTypeNotAllowedForChannel`**.
3. **`PartnerWeb`:** Allows `TransportPartner`; rejects `Shipper` & `Driver` with **`403 AccountTypeNotAllowedForChannel`**.
4. **`AdminWeb`:** `GET /api/user-management/account-types` returns `[]`; any `POST /api/user-management/registrations` attempt rejects with **`403 AccountTypeNotAllowedForChannel`**.
5. **Unapproved, Legacy, Case-Mismatched, or Missing Channels (`CompanyWeb`, `OfficeWeb`, `TransportCompanyWeb`, `WebPortal`, `webplatform`, missing/unknown header per `Q8.1` & `Q2.3`):** Rejected with **`422 InvalidChannel`** (strictly distinct from `403 AccountTypeNotAllowedForChannel`). *(Note: `TransportCompanyWeb` is classified as a retired/deprecated historical channel per `CAND-001 Q2.3` `الميزة.md:126, 1121` and `ClientChannel.cs:13-14`).*
6. **Out-of-Matrix / Legacy Account Types (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `TransportOffice`, `TransportCompany`, `FleetDriver`):**
   - Per **`CAND-001 Q8.1` (`الميزة.md:1297`)**, `Customer` or any type outside the approved matrix is rejected with **`403 AccountTypeNotAllowedForChannel`**.
   - *(Alignment Note — Not Invented):* Current code (`RegistrationEligibilityService.cs:15-18`) returns **`422 InvalidAccountType`** when `Enum.TryParse<UserAccountType>` fails, whereas `Q8.1` (`الميزة.md:1297`) specifies `403 AccountTypeNotAllowedForChannel` for types outside the matrix and does not list `422 InvalidAccountType`. Reconciling `422 InvalidAccountType` (for unparseable/unknown strings) vs `403 AccountTypeNotAllowedForChannel` (per `Q8.1` text) is flagged for confirmation before `DB-03-A` test implementation.

### B. `AdminWeb` Staff Login Tests (Strictly Separate from Public Registration)
- Covered separately under `CAND-002` Admin Identity tests (`Admin Scope`, `user_sessions.client_channel = AdminWeb`, no `trusted_devices` enrollment, no external registration flow).

### C. Future Migration & Live DB Verification Requirements (Post-Gate 6/7)
- EF `PendingModelChangesWarning = 0`, Migration `Up/Down/Up`, `Pre-Check Guard` rejection on legacy rows, and live `hamoola_dev` constraint verification.

---

## 9. Categorized Open Items & Decision Ownership

1. **Design Recommendations Ready for Confirmation (Consistent with Prior Decisions):**
   - `trusted_devices.client_channel` = `Mobile`, `WebPlatform`, `PartnerWeb` (no `AdminWeb`); `user_sessions.client_channel` = those 3 + `AdminWeb`.
   - Remove `CompanyWeb`, `OfficeWeb`, and `TransportCompanyWeb` from the active `ClientChannel` contract (without deleting historical DB records).
   - Keep `ProfileType` removal in `DB-03-B` and preserve both `DB-02` deployment paths (Single-Window and Expand-and-Contract).
   - Keep `UserAccountType` narrowing as **Gate 7** after closing Packages 1–6.
2. **Documentation Alignment Work with `CAND-002` (Requires Approval Before Editing `CAND-002`):**
   - Update `feature-structure-workspace/CAND-002/G3-CENTRAL-DATABASE-REVIEW.md:388` to align `trusted_devices.client_channel` (`Mobile`, `WebPlatform`, `PartnerWeb`) and `user_sessions.client_channel` (+ `AdminWeb`).
3. **Technical Dependencies Requiring Separate Execution Packages:**
   - `DB-03-B` (`ProfileType` removal).
   - Drafts & Coordinators decoupling package (preserving `TransportCompany` & `TransportOffice`).
   - `MerchantManagement` & commercial entities alignment package.
   - `Administration.VerificationCase` coordinated sync package.
4. **True Product Owner Decisions Requiring Approval:**
   - **PO-1:** Approve updating `CAND-002`'s G3 record for `ClientChannel` (`Mobile`, `WebPlatform`, `PartnerWeb` for `trusted_devices`; + `AdminWeb` for `user_sessions`).
   - **PO-2 (Data Inspection & Remediation Gate — `Clean-Slate` Not Assumed):**
     1. Inspect live `hamoola_dev` and relevant data sources (not yet performed).
     2. Determine whether records with legacy `AccountType` or `ClientChannel` values exist or not.
     3. If legacy records exist, present remediation options and the risks of each option to the Product Owner.
     4. If none exist, document the inspection result and its impact on the deployment plan.
     5. Any `Clean-Slate` execution requires an **independent decision and explicit Product Owner approval** after presenting the backup plan (`pg_dump -Fc`) and verifying the target database scope.
   - **PO-3:** Approve the package ownership/sequencing (Packages 3, 4, 5) required before Gate 7 narrows `VerificationSharedEnums.UserAccountType`.
