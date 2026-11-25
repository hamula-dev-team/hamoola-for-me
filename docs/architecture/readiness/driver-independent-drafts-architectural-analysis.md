# Architectural Analysis: Driver's Independent Drafts and Final Verification

**Date:** 2026-11-25  
**Task Nature:** Architectural Analysis & Design Recommendation Only (Zero code, schema, ADR, or requirements modifications)  
**Baseline:** Current codebase (`Hamoola-Backend`), [architecture-decision-records.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/architecture-decision-records.md) (`AD-013`–`AD-030`), and the approved requirements in [personal-identity-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-requirements.md), [driver-license-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/driver-license-draft-requirements.md), and [vehicle-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/transport-resources/vehicle-draft-requirements.md).

---

## 1. Current Implementation Findings (Actual Code State)

1. **Single Persistent Draft (`UserManagement`):**
   - `UserProfileDraft` ([UserProfileDraft.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/UserProfileDraft.cs)) is enforced as `1:1` per `UserProfile` (`ix_user_profile_drafts_user_profile_id` UNIQUE).
   - `UserProfileDraftService` ([UserProfileDraftService.cs:432-630](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L432-L630)) validates all common identity fields, specialized JSON payload, and required documents together, creates one `VerificationSnapshot` + `VerificationRequest`, and sends it to `Administration` via `IVerificationCaseIngestionService`.
2. **Immediate `Verified` Promotion on Single Approval:**
   - `VerificationDecisionService.ApproveCaseAsync` ([VerificationDecisionService.cs:31-148](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Services/VerificationDecisionService.cs#L31-L148)) invokes `IVerificationPromotionCoordinator.PromoteVerifiedProfileAsync` ([VerificationPromotionCoordinator.cs:22-140](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/VerificationPromotionCoordinator.cs#L22-L140)), which immediately sets `UserProfile.VerificationStatus = "Verified"` on the first approved submission.
   - `ApplySpecializedProfileData` ([VerificationPromotionCoordinator.cs:180-189](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/VerificationPromotionCoordinator.cs#L180-L189)) does not copy driver license fields into `user_management.driver_profiles`.
3. **`TransportResources` State:**
   - [ModuleRegistration.cs](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/TransportResources/ModuleRegistration.cs) is an empty module skeleton with no entities, DbContext, services, or endpoints.
   - `UserProfileDraftService.UpdateSpecializedDataAsync` ([UserProfileDraftService.cs:213-223](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L213-L223)) explicitly blocks `vehicles`, `vehiclePlateNumber`, and `fleetId` (`VEHICLES_EXCLUDED` per `AD-015`).
4. **`Administration` Case Ingestion & Contracts:**
   - `VerificationCase` ([VerificationCaseConfiguration.cs:19](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Infrastructure/Configurations/VerificationCaseConfiguration.cs#L19)) enforces a unique index on `verification_request_id` (`1:1`), and `VerificationCaseIngestionRequest` ([IVerificationCaseIngestionService.cs:10-19](file:///C:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/IVerificationCaseIngestionService.cs#L10-L19)) has no `DraftType` / `VerificationSubjectType` discriminator.

---

## 2. Existing Architecture & Documented Decision Findings

- **`AD-013`:** Official `UserProfile` data remains untouched during draft editing/rejection until explicit approval.
- **`AD-014` & `AD-030`:** Strict boundary between `UserManagement` (data owner) and `Administration` (queue/review/decisions); integration via in-process `BuildingBlocks` contracts with independent local transactions and retry workers (no shared DB transaction, no Transactional Outbox as primary pattern).
- **`AD-015`:** `UserManagement` owns driver personal & professional verification; `TransportResources` owns vehicles, registration cards, and driver-vehicle operational eligibility.
- **`AD-017`, `AD-019`, `AD-020`, `AD-029`:** Private physical storage with staged upload recovery (`DocumentUploadCoordinator` + `DocumentUploadRecoveryWorker`) and `Superseded` document replacement preserving historical snapshots.
- **`AD-025` & `AD-026`:** 90-day inactivity freezing (`Frozen` -> `Resume`) and unlimited resubmissions after rejection with immutable audit history.
- **`AD-027`:** `AccountType` (`Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`) is the single source of truth owned by `UserManagement`.
- **`AD-028`:** Currently establishes a single persistent draft (`user_profile_drafts`) per `UserProfile`, with snapshots/requests representing submissions.

---

## 3. Recommended Ownership for Each Draft

| Draft | Recommended Owner Module | Rationale & ADR Alignment |
|---|---|---|
| **Personal Identity Draft** | **`UserManagement`** | Shared across all 5 `AccountType`s (`AD-027`); directly maps to `UserProfile` personal identity. |
| **Driver License Draft** | **`UserManagement`** | Per `AD-015`, driver personal and professional qualification belongs to `UserManagement` (where `DriverProfile` already exists). *Note: Moving Driver License to `TransportResources` (as mentioned as an option in Section 4 of the prompt) would require an explicit amendment to `AD-015`.* |
| **Vehicle Draft** (incl. Tractor & Trailer) | **`TransportResources`** | Per `AD-015`, vehicle assets, registration cards, ownership proofs, vehicle photos, and driver-vehicle binding belong exclusively to `TransportResources`. |
| **Review Queue, Claims & Decisions** | **`Administration`** | Per `AD-014`, `Administration` owns review cases, claims, approvals/rejections, and audit logs for all three draft types without writing directly to `UserManagement` or `TransportResources` tables. |

---

## 4. Compatibility Analysis of `AD-028` (Comparison of Architectural Approaches)

### Approach A: Single Aggregate Draft (`UserProfileDraft`) with Independent Sections
- **Data Ownership:** Forces `UserManagement` to store vehicle/trailer/registration card data, violating `AD-015`.
- **Lifecycle & Concurrency:** A single `EditVersion` on `user_profile_drafts` creates lock contention when editing/submitting/reopening independent sections concurrently; a single `DraftStatus` cannot natively represent "Identity Approved + License Rejected + Vehicle Submitted".
- **Verdict:** **Not Recommended** (violates `AD-015` and complicates independent review lifecycles).

### Approach B: Three Completely New Separate Aggregates Replacing `UserProfileDraft`
- **Data Ownership:** Clean module boundaries (`UserManagement` for Identity & License; `TransportResources` for Vehicle).
- **Impact:** Requires refactoring existing `UserProfileDraft` flows and endpoints already verified across Phases 5–8.1 for all 5 account types.
- **Verdict:** **Unnecessarily disruptive** for non-Driver account types.

### Approach C (Recommended): Preserve `UserProfileDraft` for Personal Identity + Independent Domain Draft Aggregates
- **Structure:**
  1. **`UserProfileDraft` (existing in `UserManagement`)** serves as the **Personal Identity Draft** for all 5 account types (`Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`). Existing `UNIQUE(user_profile_id)` and `AD-028` remain 100% intact for user identity.
  2. **`DriverLicenseDraft` (new in `UserManagement`)** (`1:1` per Driver `UserProfile`) manages license fields & front/back images independently.
  3. **`VehicleDraft` (new in `TransportResources`)** (`1:1` active draft per Driver, with separate `Tractor` and `Trailer` sub-sections when `VehicleType == TractorWithTrailer`) manages vehicle/trailer fields, photos, registration cards, and ownership proofs.
- **Why Recommended:**
  - **Zero regression** for `Individual`, `Commercial`, `TransportOffice`, and `TransportCompany` accounts.
  - **Strict `AD-015` compliance:** vehicles live in `TransportResources`, driver identity/license live in `UserManagement`.
  - **Independent Lifecycles & Snapshots:** Each draft has its own `EditVersion`, `DraftStatus`, `VerificationSnapshot`s, `VerificationRequest`s, and `DocumentUploadOperation`s (`AD-020`, `AD-029`).
  - **Failure Recovery & History:** Each module runs its own local transaction and recovery workers (`DocumentUploadRecoveryWorker`, `CaseIngestionRetryWorker`), and `Administration` retries failed promotions via `VerificationRetryWorker`.
  - **AD-028 Alignment:** Requires only a minor clarification/addendum to `AD-028` stating that `AD-028` applies to the `UserProfile` Personal Identity Draft (`1:1`), while Driver-specific domain drafts (`DriverLicenseDraft`, `VehicleDraft`) follow the same persistent-draft-per-entity + immutable-snapshot pattern.

---

## 5. Recommended Independent Draft Lifecycle Architecture

Each of the three drafts implements the **identical state machine and recovery primitives** already proven in Phases 5–8.1:
1. **Creation & Resumption (`AD-025`):** Lazy or registration-time creation in `Draft` status with `EditVersion = 1`, `LastActivityAtUtc`, and 90-day freeze (`Frozen` -> explicit `Resume`).
2. **Editing & Documents (`AD-020`, `AD-029`):** Optimistic concurrency via `ExpectedEditVersion`; staged upload (`Initiated -> FilesStaged -> DatabaseCommitted -> FilesPromoted -> Completed`) and `Superseded` replacement preserving historical files.
3. **Readiness & Submission (`SC-08`, `SC-09`):** Validates only that draft's mandatory fields/images and ensures no unaddressed `Rejected` documents exist (`409 REJECTED_DOCUMENTS_NOT_REPLACED`), then captures an immutable `Snapshot` + `Request` and locks that draft as `Submitted`.
4. **Administration Review (`SC-ADM-01`–`06`):** `VerificationCase` in `Administration` carries a `DraftSubjectType` (`PersonalIdentity`, `DriverLicense`, `VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer`).
5. **Approval / Rejection (`AD-030`):**
   - **Approve:** Marks that draft `Approved`, promotes its local official entity (`UserProfile` identity fields, `DriverProfile` license fields, or official `Vehicle` record in `TransportResources`), and triggers Final Driver Verification Coordination if `AccountType == Driver`.
   - **Reject:** Marks only that draft `ActionRequired` and its targeted documents `Rejected`, leaving the other two drafts and their approvals untouched.

---

## 6. Final Driver Verification Coordination (`AD-030` Pattern)

### Design Mechanism
1. **Owner of Final Verification Decision (`UserManagement`):**
   - `UserManagement` owns `UserProfile.VerificationStatus` (`Unverified` / `Verified`) and `VerifiedVersion`.
   - Approval of a single draft **never** directly sets `UserProfile.VerificationStatus = "Verified"` for `Driver` accounts.
2. **State Tracking per Draft:**
   - `UserManagement` tracks `IsIdentityApproved` (+ `ApprovedIdentitySnapshotId`) and `IsLicenseApproved` (+ `ApprovedLicenseSnapshotId`) locally.
   - `TransportResources` tracks `IsVehicleApproved` (+ `ApprovedVehicleSnapshotId`; for `TractorWithTrailer`, requires both Tractor and Trailer approved per `DR-003`) locally and exposes a read/query contract `IDriverVehicleVerificationStatusReader` in `BuildingBlocks`.
3. **Evaluation & Atomic Promotion (`IFinalDriverVerificationCoordinator` in `UserManagement`):**
   - Triggered in-process (`AD-030`) after any of the three drafts is promoted (`PersonalIdentity` approved, `DriverLicense` approved, or `Vehicle` approved via `TransportResources` -> `UserManagement` contract call).
   - Reads local identity/license approval states + queries `IDriverVehicleVerificationStatusReader.GetDriverVehicleApprovalStateAsync(userId)`.
   - **All 3 Approved Check:** Only when `IdentityApproved && LicenseApproved && VehicleApproved` are all `true`:
     - Executes an atomic conditional update in `UserManagement` local transaction (`WHERE verification_status != 'Verified'` or `verified_version == expectedVersion`) to set `UserProfile.VerificationStatus = "Verified"`, increment `VerifiedVersion`, and record `ApprovedAtUtc` + links to the three approved snapshot IDs.
4. **Preventing Premature / Duplicate / Stale Promotion:**
   - **Premature:** If any of the 3 is `Pending`, `Submitted`, `ActionRequired`, or `Rejected`, the evaluator returns `PendingOtherDrafts` without touching `UserProfile.VerificationStatus`.
   - **Duplicate:** Conditional `ExecuteUpdateAsync` / optimistic concurrency on `UserProfile` guarantees `VerifiedVersion` is never double-incremented under concurrent approvals of License and Vehicle.
   - **Stale Snapshot:** Each draft records its `LatestApprovedSnapshotId` and `LatestApprovedSubmissionNumber`; the coordinator validates that the promotion request matches the active approved state rather than an older superseded request.
5. **Failure Recovery & Restart Safety:**
   - If `Administration` approves the 3rd draft and the in-process coordination/evaluation fails transiently, `VerificationDecision.ProcessingStatus` is recorded as `PromotionFailed` and `VerificationRetryWorker` retries idempotently until `UserProfile.VerificationStatus` becomes `Verified`.
   - If `TransportResources` approves the Vehicle draft and the call to `IFinalDriverVerificationCoordinator` fails, `TransportResources` marks a local `FinalVerificationSyncStatus = RetryPending` on the Vehicle approval record and a `TransportResources` background retry worker re-invokes `IFinalDriverVerificationCoordinator` idempotently after restart.

---

## 7. Analysis of Required Business Scenarios

| Scenario | Identity | License | Vehicle | Final `UserProfile.VerificationStatus` | Key Architectural Behavior |
|---|---|---|---|---|---|
| **A: All Approved** | Approved | Approved | Approved | **`Verified`** | Final coordinator confirms all 3 approvals and atomically promotes `UserProfile`. |
| **B: One Pending** | Approved | Pending | Approved | **`Unverified`** | Identity & Vehicle stay `Approved` in their drafts/entities; final coordinator does not promote. |
| **C: One Rejected** | Approved | Rejected | Approved | **`Unverified`** | Only `DriverLicenseDraft` becomes `ActionRequired`; Identity & Vehicle approvals remain intact. |
| **D: Rejected Resubmitted** | Approved | Submitted (Resubmitted) | Approved | **`Unverified`** | Resubmitting License creates a new `DriverLicense` snapshot & `Reopened` case; `Driver` stays `Unverified` until License is approved. |
| **E: Partial Promotion Failure** | Approved | Approved | Approved (Promotion call failed) | `Unverified` -> **`Verified`** on retry | `VerificationRetryWorker` / `TransportResources` sync worker retries idempotently; no duplicate promotion due to atomic conditional update. |
| **F: Vehicle Replacement (Already `Verified` Driver)** | Approved | Approved | Approved (v1) + Replacement Submitted (v2) | **Requires Product Decision** | **Option 1 (`AD-013` Continuity):** Driver remains `Verified` operating with Vehicle v1 while Replacement v2 is under review; official vehicle swaps atomically upon approval.<br>**Option 2 (Immediate Suspension):** Driver/Vehicle eligibility is suspended until Replacement v2 is approved.<br>**Option 3 (User Choice / Decommission):** Remains `Verified` unless Driver explicitly decommissions Vehicle v1. |
| **G: Non-Driver Accounts** | Approved | N/A | N/A | **`Verified`** | For `Individual`, `Commercial`, `TransportOffice`, `TransportCompany`, `AccountType != Driver` bypasses the 3-draft check and promotes immediately upon `PersonalIdentity` approval. |

---

## 8. API & Data Model Impact Analysis (Overview Only — No Implementation)

- **Entities & Constraints (`UserManagement`):**
  - `UserProfileDraft.CommonIdentityPayload`: schema evolves for the 12 mandatory identity fields (`FirstName`, `FatherName`, `GrandfatherName`, `FamilyName`, `IdentityType`, `Nationality`, `NationalId`, `IssuingAuthority`, `IssueDate`, `ExpiryDate`, `PlaceOfBirth`, `DateOfBirth`) + 4 mandatory images.
  - `DriverProfile` / new `DriverLicenseDraft`, `DriverLicenseSnapshot`, `DriverLicenseDocument`, `DriverLicenseVerificationRequest` (or generalized scoped draft/snapshot tables).
  - `UserProfile`: tracks `IdentityVerificationStatus` / `LicenseVerificationStatus` (or reads from drafts) + `ApprovedIdentitySnapshotId`, `ApprovedLicenseSnapshotId`.
- **Entities & Constraints (`TransportResources`):**
  - New `TransportResourcesDbContext` (`transport_resources` schema): `VehicleDraft`, `Vehicle`, `Trailer`, `VehicleDocument`, `VehicleSnapshot`, `VehicleVerificationRequest` supporting `1:1` active official vehicle per Driver + historical retention on replacement.
- **BuildingBlocks Contracts:**
  - Extend `VerificationCaseIngestionRequest` with `DraftSubjectType` (`PersonalIdentity`, `DriverLicense`, `Vehicle`, `VehicleTractor`, `VehicleTrailer`).
  - Add `IVehiclePromotionCoordinator`, `IDriverLicensePromotionCoordinator` (or parameterize `PromotionExecutionRequest` with `DraftSubjectType`), `IDriverVehicleVerificationStatusReader`, and `IFinalDriverVerificationCoordinator`.
- **Administration:**
  - `VerificationCase`: add `DraftSubjectType` + `TargetResourceId` (optional) so reviewers can filter/claim cases per draft type, and `VerificationDecisionService` routes promotion/reopen to the matching coordinator based on `DraftSubjectType`.
- **APIs & DTOs:**
  - Keep `/api/user-management/profiles/me/draft/*` for Personal Identity Draft (5 account types).
  - Add `/api/user-management/drivers/me/license-draft/*` for Driver License Draft (`Driver` only).
  - Add `/api/transport-resources/drivers/me/vehicle-draft/*` and `/vehicle-replacements/*` for Vehicle Draft (`Driver` only).
- **Workers & Tests:**
  - `TransportResources` gets `DocumentUploadRecoveryWorker`, `CaseIngestionRetryWorker`, and `FinalVerificationSyncWorker` mirroring `UserManagement`.
  - Integration tests cover all 5 account types (ensuring non-Drivers still verify on Identity alone) and Scenarios A–G for `Driver`.

---

## 9. Risks, Trade-offs & Decisions Requiring Explicit User Approval

### Key Risks
1. **Tractor + Trailer Split Approval (`DR-003`) vs. Whole-Vehicle Approval:** If Tractor is approved and Trailer is rejected, `TransportResources` must not report `IsVehicleApproved = true` until **both** parts of the `TractorWithTrailer` combination are approved.
2. **Cross-Module Sync Latency / Restart:** Mitigated via `AD-030` local state flags (`FinalVerificationSyncStatus` + `VerificationRetryWorker`).
3. **Migration of Existing `hamoola_dev` Data:** Existing `Driver` records in `hamoola_dev` only have `UserProfileDraft` (with old `FullName` + 3 docs); a data/schema migration plan will be needed when implementing.

### Decisions Requiring Explicit Approval Before Any Implementation
1. **Approve Approach C (`UserProfileDraft` preserved for Personal Identity + independent `DriverLicenseDraft` in `UserManagement` + `VehicleDraft` in `TransportResources`)** and the corresponding addendum to `AD-028`.
2. **Confirm `DriverLicenseDraft` ownership in `UserManagement` (per `AD-015`)** vs. amending `AD-015` to move Driver License to `TransportResources`.
3. **Approve Scenario F (Vehicle Replacement for already-`Verified` Driver):** Choose Option 1 (remain `Verified` with Vehicle v1 until v2 is approved), Option 2 (suspend eligibility during replacement), or Option 3 (explicit decommission).
4. **Confirm partial Tractor/Trailer replacement rule** (whether a Driver can replace only the Trailer or only the Tractor independently).
5. **Confirm whether editing an already-approved Identity Draft (e.g., renewing expired National ID)** temporarily keeps `Driver` `Verified` (`AD-013` Option A) without invalidating License/Vehicle approvals.

---

## 10. Proposed Phased Implementation Plan (Not Executed)

1. **Phase A — Architectural Decisions & Contracts:** Finalize pending decisions above, update ADRs (`AD-028` addendum), and extend `BuildingBlocks` verification contracts with `DraftSubjectType`.
2. **Phase B — Shared Personal Identity Draft Upgrade (`UserManagement`):** Update Personal Identity fields (12 mandatory) + 4 mandatory images across all 5 account types while preserving existing lifecycle & recovery.
3. **Phase C — Driver License Draft (`UserManagement`):** Implement `DriverLicenseDraft`, snapshots, documents, `IssueDate + 5y` validation, and `Administration` review routing.
4. **Phase D — Vehicle Draft (`TransportResources`):** Implement `TransportResourcesDbContext`, `VehicleDraft` (Integrated + Tractor/Trailer), photos, registration cards, ownership proof, and replacement history.
5. **Phase E — Final Driver Verification Coordination & Administration UI/Queue Support:** Implement `IFinalDriverVerificationCoordinator`, retry workers, `Administration` subject-type routing, and full E2E integration tests covering Scenarios A–G.

