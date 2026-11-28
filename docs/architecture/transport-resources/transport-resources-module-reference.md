# TransportResources Module Technical Reference (`Hamoola.TransportResources`)

**Status:** Verified against Working-Tree Source Code, EF Core Configurations & Migration, `PhaseCVehicleManagementTests` (`2/2` passed), and `hamoola_dev` PostgreSQL (`8` tables in `transport_resources`, `1/1` migration applied)  
**Target Framework:** `.NET 10` (`net10.0`)  
**Module Entry Point:** `Hamoola.TransportResources.ModuleRegistration.RegisterTransportResourcesModule` & `MapTransportResourcesModuleEndpoints` ([`ModuleRegistration.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/ModuleRegistration.cs), [`Program.cs`](../../../Hamoola-Backend/Backend/Hamoola.API/Program.cs#L36))  
**Related Governance:** [Module Boundaries](../module-boundaries.md) | [Module Folder Structure Standard](../module-folder-structure-standard.md) | [Architecture Decision Records](../architecture-decision-records.md) | [UserManagement Module Reference](../user-management/user-management-module-reference.md)

---

## 1. Module Responsibility & Cross-Module Contracts (`Hamoola.BuildingBlocks`)

`Hamoola.TransportResources` owns driver vehicles (`1:N` per driver), tractor-trailer combinations (`VehicleCombination`), vehicle drafts (`VehicleDraft`), vehicle document metadata (`VehicleDocument`), vehicle snapshots/requests (`VehicleVerificationSnapshot`, `VehicleSnapshotDocument`, `VehicleVerificationRequest`), compatibility decision application, and the vehicle status reader consumed by `UserManagement`.

Cross-module communication uses `Hamoola.BuildingBlocks` contracts exclusively:

| Contract | Direction / Implementation | Responsibility |
|---|---|---|
| `IVehicleDraftService` | Implemented by [`VehicleDraftService.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/Services/VehicleDraftService.cs) | Vehicle draft creation, payload editing, validation bounds, document upload, readiness evaluation, and submission |
| `IVerificationCaseIngestionService` | Consumed from `Administration` ([`VehicleDraftService.cs:496-522`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/Services/VehicleDraftService.cs#L496-L522)) | In-process ingestion of `VehicleIntegrated=3`, `VehicleTractor=4`, and `VehicleTrailer=5` cases (passing `TargetCombinationId` for tractor/trailer) |
| `IVehiclePromotionCoordinator` | Implemented by [`VehiclePromotionCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/Coordinators/VehiclePromotionCoordinator.cs) | Promotes approved vehicle snapshots into `Vehicles`, updates `VehicleCombination` references, handles full/partial replacement links, and triggers `IFinalDriverVerificationCoordinator` for `Integrated` vehicles |
| `IVehicleActionRequiredCoordinator` | Implemented by [`VehicleActionRequiredCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/Coordinators/VehicleActionRequiredCoordinator.cs) | Sets `VehicleVerificationRequest.RequestStatus = "Rejected"`, reopens `VehicleDraft.DraftStatus = "ActionRequired"`, and marks targeted `VehicleDocuments` as `Rejected` |
| `IVehicleCombinationCompatibilityCoordinator` | Implemented by [`VehicleCombinationCompatibilityCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/Coordinators/VehicleCombinationCompatibilityCoordinator.cs) | Applies Admin compatibility decision (`Compatible` / `Incompatible`), activates combination only when `IsCompatible && Tractor.IsApproved && Trailer.IsApproved`, deactivates `ReplacedCombinationId`, and triggers `IFinalDriverVerificationCoordinator` |
| `IDriverVehicleVerificationStatusReader` | Implemented by [`DriverVehicleVerificationStatusReader.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/DriverVehicleVerificationStatusReader.cs) | Real DB-backed reader evaluating approved `Integrated` vehicles and active `Compatible` combinations (with inclusive UTC registration expiry check `HasValidOperationalVehicle`) |
| `IFinalDriverVerificationCoordinator` | Consumed from `UserManagement` | Re-evaluates overall `Driver` verification status after `Integrated` approval or `VehicleCombination` activation |
| `IPhysicalStorageEngine` | Consumed from `Hamoola.BuildingBlocks.Storage` | Validates magic bytes, computes SHA-256, saves temp files, and promotes permanent files |

---

## 2. HTTP API Endpoints (`VehicleDraftEndpoints.cs`)

Source: [`VehicleDraftEndpoints.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/APIs/Endpoints/VehicleDraftEndpoints.cs) (group `/api/transport-resources/drivers/me`, `.RequireAuthorization()`)

| Method | Route | Verified Behavior |
|---|---|---|
| `GET` | `/api/transport-resources/drivers/me/vehicles` | Returns `DriverVehiclesOverviewDto` (`Vehicles` + `VehicleCombinations`) ordered by `CreatedAtUtc` descending |
| `GET` | `/api/transport-resources/drivers/me/vehicle-drafts` | Lists the caller's `VehicleDraftViewDto` records with active (`DocumentStatus != 'Superseded'`) documents |
| `POST` | `/api/transport-resources/drivers/me/vehicle-drafts` | Creates a `VehicleDraft` (`DraftSubjectType` must be `VehicleIntegrated`, `VehicleTractor`, or `VehicleTrailer`); creates pending `VehicleCombination` (`PendingReview`, `IsActive = false`) for tractor/trailer or partial replacement (`201 Created`) |
| `PUT` | `/api/transport-resources/drivers/me/vehicle-drafts/{draftId:guid}` | Saves `VehicleDraftPayload` with `ExpectedEditVersion` OCC (`409` on mismatch or `Submitted`) and `VehicleValidationOptions` bounds (`400 VEHICLE_VALIDATION_BOUNDS`); reopens `Approved` -> `Draft` |
| `GET` | `/api/transport-resources/drivers/me/vehicle-drafts/{draftId:guid}/readiness` | Read-only evaluation (`VehicleReadinessDto`) of mandatory fields, numeric bounds, 7 required documents, and unreplaced `Rejected` documents |
| `POST` | `/api/transport-resources/drivers/me/vehicle-drafts/{draftId:guid}/documents` | Uploads one of the 7 supported vehicle documents; marks prior active doc of same type as `Superseded`; increments `EditVersion`; returns `201 Created` |
| `POST` | `/api/transport-resources/drivers/me/vehicle-drafts/{draftId:guid}/submit` | Enforces OCC (`409`), unreplaced rejected docs (`422 REJECTED_DOCUMENTS_NOT_REPLACED`), and readiness (`422 VEHICLE_DRAFT_INCOMPLETE`); creates `VehicleVerificationSnapshot` (SHA-256), `VehicleSnapshotDocuments`, `VehicleVerificationRequest`, locks draft as `Submitted`, and invokes `IVerificationCaseIngestionService` |

*Note: `VehicleDraftEndpoints` currently has **no** document stream endpoint (`GET .../documents/{id}/stream`), **no** document delete endpoint (`DELETE .../documents/{id}`), and **no** `/resume` endpoint.*

---

## 3. Domain Model, Enums, Validation & Lifecycle

### 3.1 Enums (`VehicleEnums.cs`)
Source: [`VehicleEnums.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Domain/Enums/VehicleEnums.cs)

- **`VehicleUnitRole` (`3`):** `Integrated = 1`, `Tractor = 2`, `Trailer = 3`.
- **`VehicleType` (`8`):** `TractorOnly = 1`, `TractorWithTrailer = 2`, `HeavyTruck = 3`, `DumpTruck = 4`, `RefrigeratedTruck = 5`, `Dyna = 6`, `Tanker = 7`, `HeavyEquipmentCarrier = 8`.
- **`VehicleBodyType` (`9` — shared for integrated, tractor, and trailer):** `ClosedBox = 1`, `OpenSideBox = 2`, `Flatbed = 3`, `Refrigerated = 4`, `LiquidTanker = 5`, `HeavyEquipmentCarrier = 6`, `ContainerCarrier = 7`, `Tipper = 8`, `Custom = 9`.
- **`TrailerType` (`9`):** `Flatbed = 1`, `Box = 2`, `Refrigerated = 3`, `Tanker = 4`, `Tipper = 5`, `Lowbed = 6`, `ContainerChassis = 7`, `Curtainsider = 8`, `Custom = 9`.
- **`PayloadUnit` (`2`):** `Ton = 1`, `Kilogram = 2` (stored normalized as `MaxPayloadKg` on `Vehicle`; `Ton * 1000m`).
- **`OwnershipProofType` (`3`):** `OwnershipDeed = 1`, `SaleContract = 2`, `OfficialOwnershipDocument = 3`.
- **`VehicleCombinationCompatibilityStatus` (`3`):** `PendingReview = 1`, `Compatible = 2`, `Incompatible = 3`.

### 3.2 Mandatory Fields, Numeric Bounds & Documents (`VehicleDraftService.cs`, `VehicleValidationOptions.cs`)
Sources: [`VehicleDraftService.cs:19-39, 535-609`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/Services/VehicleDraftService.cs#L19-L39), [`VehicleValidationOptions.cs:10-13`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Application/Options/VehicleValidationOptions.cs#L10-L13)

- **Integrated & Tractor Fields (all mandatory):** `VehicleType`, `Make`, `Model`, `ManufactureYear`, `PlateNumber`, `ChassisNumber`, `Color`, `BodyType`, `MaxPayload`, `PayloadUnit`, `VolumeCapacityCubicMeters`, `RegistrationCardNumber`, `RegistrationIssuingAuthority`, `RegistrationIssueDate`, `OwnershipProofType`. `RegistrationExpiryDate` is optional.
- **Trailer Fields:** `TrailerType` mandatory (instead of `VehicleType`); `Make`, `Model`, and `Color` are **optional**; all other fields above (including `PlateNumber`, `ChassisNumber`, `ManufactureYear`, `BodyType`, `MaxPayload`, `PayloadUnit`, `VolumeCapacityCubicMeters`, registration card fields, and `OwnershipProofType`) are mandatory.
- **Configurable Numeric Bounds (`VehicleValidationOptions`, section `"VehicleValidation"`):**
  - `ManufactureYear`: `1970 <= year <= CurrentUtcYear + 1` (`MinManufactureYear = 1970`, `MaxManufactureYearOffset = 1`).
  - `MaxPayload` (normalized to kg): `> 0 && <= 200_000m` kg (`MaxPayloadKg = 200_000m`).
  - `VolumeCapacityCubicMeters`: `> 0 && <= 500m` m3 (`MaxVolumeCubicMeters = 500m`).
- **7 Mandatory Documents (`AllRequiredDocumentTypes`):**
  - Image-only (`.jpg`, `.jpeg`, `.png`): `VehicleFrontImage`, `VehicleBackImage`, `VehicleSideImage`, `VehiclePlateImage`.
  - Image or PDF (`.jpg`, `.jpeg`, `.png`, `.pdf`): `RegistrationCardFront`, `RegistrationCardBack`, `OwnershipProofDocument`.
  - Stored permanently under `driver/vehicles/{yyyy}/{MM}/{docId:N}{ext}`. Insurance/inspection/permits are deferred.

### 3.3 `1:N` Ownership, Combinations & Partial Replacement
Sources: [`VehiclePromotionCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/Coordinators/VehiclePromotionCoordinator.cs), [`VehicleCombinationCompatibilityCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/Coordinators/VehicleCombinationCompatibilityCoordinator.cs), [`DriverVehicleVerificationStatusReader.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/DriverVehicleVerificationStatusReader.cs)

- **1:N Vehicles (`Q1`):** A driver can register multiple `Integrated` vehicles and/or `VehicleCombination` units. Having at least one approved and registration-valid unit satisfies `IDriverVehicleVerificationStatusReader` (`HasValidOperationalVehicle`). Expiration of one vehicle does not block eligibility if another approved unit remains valid (`RegistrationExpiryDate == null || RegistrationExpiryDate >= todayUtc`).
- **Tractor + Trailer Combination (`Q5`):** Creates two independent `VehicleDraft` / `VehicleVerificationRequest` records (`VehicleTractor`, `VehicleTrailer`) linked via `VehicleCombinationId`. `VehicleCombination.IsActive` becomes `true` **only** when `Request.IsCompatible && Tractor.IsApproved && Trailer.IsApproved`.
- **Full & Partial Replacement:**
  - Full `Integrated` replacement (`TargetVehicleId`): keeps the old vehicle active during review; on approval sets `oldVehicle.IsActive = false`, `oldVehicle.ReplacedByVehicleId = promotedVehicle.Id`, and `promotedVehicle.OfficialVersion = oldVehicle.OfficialVersion + 1`.
  - Partial `Tractor`/`Trailer` replacement (`TargetCombinationId` + `TargetVehicleId`): creates a new pending `VehicleCombination` (`ReplacedCombinationId = existingCombo.Id`, copying the non-replaced part ID) while the existing combination stays active. On compatibility approval + both parts approved, `VehicleCombinationCompatibilityCoordinator` atomically deactivates `oldCombo` (`IsActive = false`, `ReplacedByCombinationId = combo.Id`) and activates `combo` (`IsActive = true`, `OfficialVersion = oldCombo.OfficialVersion + 1`).

---

## 4. Database Schema (`transport_resources`) & Applied Migration

`TransportResourcesDbContext` ([`TransportResourcesDbContext.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/TransportResourcesDbContext.cs)) targets schema `"transport_resources"` (`__EFMigrationsHistory` in `"transport_resources"`).

### 4.1 Applied EF Core Migration (1/1 Applied in `hamoola_dev`)
- `20261125191615_InitialTransportResourcesVehicleSchema` ([`20261125191615_InitialTransportResourcesVehicleSchema.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/Migrations/20261125191615_InitialTransportResourcesVehicleSchema.cs))

### 4.2 Tables in `transport_resources` Schema (8 Total: `__EFMigrationsHistory` + 7 Data Tables)
1. `vehicles` (index `ix_vehicles_owner_user_profile_id`)
2. `vehicle_combinations` (index `ix_vehicle_combinations_owner_user_profile_id`)
3. `vehicle_drafts` (index `ix_vehicle_drafts_owner_user_profile_id`)
4. `vehicle_documents` (partial unique index `ix_vehicle_documents_draft_id_type_active` `WHERE document_status != 'Superseded'`)
5. `vehicle_verification_snapshots`
6. `vehicle_snapshot_documents` (FK `snapshot_id -> vehicle_verification_snapshots.id`)
7. `vehicle_verification_requests` (indexes `ix_vehicle_verification_requests_combination_id`, `ix_vehicle_verification_requests_ingestion_status`, FK `snapshot_id -> vehicle_verification_snapshots.id`)

---

## 5. Verified Caveats & Implementation Gaps vs Earlier Design Docs

1. **`userId` Passed as `userProfileId` & No `Driver` Check on Endpoints:** [`VehicleDraftEndpoints.cs`](../../../Hamoola-Backend/Backend/Modules/TransportResources/APIs/Endpoints/VehicleDraftEndpoints.cs#L25-L110) passes `GetUserId(user)` (JWT `userId`) as `userProfileId` to `IVehicleDraftService` and only applies `.RequireAuthorization()` without checking `AccountType == Driver`. [`DriverVehicleVerificationStatusReader.cs:33,42`](../../../Hamoola-Backend/Backend/Modules/TransportResources/Infrastructure/DriverVehicleVerificationStatusReader.cs#L33-L42) compensates by matching `OwnerUserProfileId == userProfileId || OwnerUserId == userId` on `Vehicles` and `OwnerUserProfileId == userProfileId || OwnerUserProfileId == userId` on `VehicleCombinations`.
2. **No `vehicle_document_upload_operations` or `DocumentReferenceGuard`:** Unlike `UserManagement`, `TransportResources` has no `vehicle_document_upload_operations` table; `VehicleDraftService.UploadDocumentAsync` calls `SaveTempFileAsync` + `PromoteTempFileAsync` directly without durable upload recovery or snapshot-reference cleanup protection.
3. **No Stream / Delete / Resume Endpoints & No Background Workers:** `TransportResources` registers zero `BackgroundService` workers — there is no inactivity freezing worker (`90-day` freezing does not apply to `VehicleDraft`), no `VehicleVerificationCaseIngestionRetryWorker` (`IngestionStatus = "RetryPending"` is recorded on `SubmitDraftAsync` failure without automated retry), and no `/stream` or `DELETE` document endpoints.
4. **Non-Atomic Coordinator Updates:** `VehiclePromotionCoordinator`, `VehicleActionRequiredCoordinator`, and `VehicleCombinationCompatibilityCoordinator` use `SaveChangesAsync` directly without explicit `BeginTransactionAsync` / conditional `ExecuteUpdateAsync` atomic claim wrappers.
5. **Known DI Disposal Test Failure:** Running `Phase4DiAndDriverGuardIntegrationTests.CompositionRoot_ResolvesDriverVerificationCoordinatorAndPlaceholderVehicleReader_WithoutCircularReferences` hits `ObjectDisposedException` on `LoggerFactory` at `DriverVehicleVerificationStatusReader.cs:31` in the integration test harness (`PhaseCVehicleManagementTests` passes `2/2`).
