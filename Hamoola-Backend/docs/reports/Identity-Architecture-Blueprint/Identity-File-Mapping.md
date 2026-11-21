# Identity File Mapping

**Review date:** 2026-11-19  
**Status:** Proposed mapping only. Existing files remain in place until approval and implementation.

This inventory is the current Identity source tree found in the working checkout. The `.gitkeep` files and the empty `Infrastructure/Identity/` directory are included so their disposition is explicit. Build output directories are excluded.

## Project and API files

| Existing path | Proposed target/action | Reason and impact |
|---|---|---|
| `Backend/Modules/Identity/Hamoola.Identity.csproj` | Keep at the module root | It is the module boundary. A later implementation may need package/configuration changes, but none are proposed in this planning task. |
| `Backend/Modules/Identity/APIs/.gitkeep` | Remove after real API files occupy the folder | Placeholder only; no runtime responsibility. Do not remove during planning. |
| `Backend/Modules/Identity/APIs/AuthController.cs` | Keep under `APIs/`; align calls with one Application contract | The current controller calls members/properties that do not match its interface/DTOs. Keep it thin and preserve existing auth routes only after contract alignment. |
| `Backend/Modules/Identity/Application/.gitkeep` | Remove after Application files occupy the folder | Placeholder only. |

## Application DTOs

Place HTTP-facing contracts under `Application/DTOs/Requests` or `Application/DTOs/Responses`. Keep internal service results separate from public response models where their meaning differs.

| Existing path | Proposed target/action | Reason and impact |
|---|---|---|
| `Backend/Modules/Identity/Application/DTOs/AuthResult.cs` | `Application/DTOs/Responses/AuthResult.cs` (or a more specific login response) | Response currently has five constructor fields; `AuthService` constructs it with three. Align the contract and token/session semantics. |
| `Backend/Modules/Identity/Application/DTOs/CompleteRegistrationRequest.cs` | `Application/DTOs/Requests/CompleteRegistrationRequest.cs` | Registration input. Profile fields must be handed to UserManagement through an agreed contract, not persisted as Identity profile data. |
| `Backend/Modules/Identity/Application/DTOs/IdentityOperationResult.cs` | Keep as an internal Application result, or replace with a focused result type | It is not necessarily an HTTP DTO. Do not wrap or duplicate it without a consumer need. |
| `Backend/Modules/Identity/Application/DTOs/LoginRequest.cs` | `Application/DTOs/Requests/LoginRequest.cs` | Password login request; make it the single request contract used by interface, service, and controller. |
| `Backend/Modules/Identity/Application/DTOs/OtpChallengeDto.cs` | `Application/DTOs/Responses/OtpChallengeResponse.cs` | Challenge response; expose expiry/retry guidance, never the OTP or its hash. |
| `Backend/Modules/Identity/Application/DTOs/OtpVerificationResult.cs` | `Application/DTOs/Responses/OtpVerificationResponse.cs` | Result of verification. Check whether it overlaps with the registration-session response before merging. |
| `Backend/Modules/Identity/Application/DTOs/RegisterRequest.cs` | `Application/DTOs/Requests/StartRegistrationRequest.cs` | Current fields are only AccountType and PhoneNumber, while the controller reads FullName/Password/ConfirmPassword. Decide which data is needed at each registration stage and keep profile ownership in UserManagement. |
| `Backend/Modules/Identity/Application/DTOs/RegistrationSessionData.cs` | Keep internal to Application only if it differs from the public session response; otherwise merge after checking callers | Name suggests overlap with `RegistrationSessionDto`; usage and lifecycle need to be checked before deleting/merging. |
| `Backend/Modules/Identity/Application/DTOs/RegistrationSessionDto.cs` | `Application/DTOs/Responses/RegistrationSessionResponse.cs` | Public response should contain only an opaque short-lived registration handle and safe status/expiry fields. |
| `Backend/Modules/Identity/Application/DTOs/RegistrationStatusDto.cs` | `Application/DTOs/Responses/RegistrationStatusResponse.cs`, or merge with session response if same data | Avoid two public contracts reporting the same state. Compare field use before merging. |
| `Backend/Modules/Identity/Application/DTOs/VerifyOtpRequest.cs` | `Application/DTOs/Requests/VerifyRegistrationOtpRequest.cs` | Name the request by the workflow it serves; ensure a challenge can be consumed only once. |

The DTOs are not all duplicates. `AuthResult` and `IdentityOperationResult` have different apparent purposes. The likely overlap is among `RegistrationSessionData`, `RegistrationSessionDto`, and `RegistrationStatusDto`; inspect actual usages before consolidating. OTP challenge output and OTP verification result are also separate lifecycle events unless their fields prove otherwise.

## Application interfaces and service

| Existing path | Proposed target/action | Reason and impact |
|---|---|---|
| `Backend/Modules/Identity/Application/Interfaces/IAuthService.cs` | Keep in `Application/Interfaces`; define one coherent registration/login contract | It currently declares start/verify/complete registration and `LoginAsync(LoginRequest)`, which do not match `AuthService` or controller calls. |
| `Backend/Modules/Identity/Application/Interfaces/IIdentityService.cs` | Rename to a narrow account/credential port if it remains necessary; keep in Application | It declares `IsPhoneNumberRegisteredAsync`, which the adapter does not implement. Avoid a vague service interface that mixes use cases with ASP.NET Identity operations. |
| `Backend/Modules/Identity/Application/Interfaces/IRegistrationSessionService.cs` | Keep only if registration-session behavior is a distinct use case/port; implement and register it or remove after usage review | No implementation/DI registration was found. Avoid a contract with no concrete consumer. |
| `Backend/Modules/Identity/Application/Services/AuthService.cs` | Keep as an Application use-case service and align its public methods with `IAuthService` | It currently exposes a different `RegisterAsync` and `LoginAsync(string,string)` signature; it also returns `AuthResult` with the wrong arity. |

Add `IPasskeyService`/passkey use-case ports only when implementing passkey enrollment, verification, and credential management. Keep WebAuthn package DTOs out of these contracts. A profile-provisioning port is needed only if registration orchestration lives in Identity; it must accept a shared `UserId` and an idempotent profile command without adding an Identity-to-UserManagement reference.

## Domain files

| Existing path | Proposed target/action | Reason and impact |
|---|---|---|
| `Backend/Modules/Identity/Domain/.gitkeep` | Remove after real Domain files occupy the folder | Placeholder only. |
| `Backend/Modules/Identity/Domain/Entities/OtpChallenge.cs` | Keep in Domain if it enforces challenge lifecycle rules; map through `Persistence/Configurations` | Consolidate duplicate `UsedAt`/`IsUsed` state and define expiry, attempts, and consumption invariants. Its table is absent from the current migration/snapshot. |
| `Backend/Modules/Identity/Domain/Entities/RegistrationSession.cs` | Keep only if it has identity-owned workflow invariants; otherwise model transient orchestration state in Application | Remove profile classification from this entity when coordinated with UserManagement. Current table is absent from the migration/snapshot. |
| `Backend/Modules/Identity/Domain/Enums/AccountType.cs` | Move ownership to UserManagement profile domain, then remove from Identity after consumers are migrated | Identity login accounts are not ServiceRequester/Driver/TransportOffice subtypes. IndividualRequester and CommercialRequester belong under ServiceRequester; administrative roles remain authorization roles. Registration may pass a profile command across a contract. |

Do not create Domain value objects merely to mirror ASP.NET Identity fields. Add one only if it enforces a stable rule (for example, canonical phone representation) independently of infrastructure.

## Infrastructure files

| Existing path | Proposed target/action | Reason and impact |
|---|---|---|
| `Backend/Modules/Identity/Infrastructure/.gitkeep` | Remove after real Infrastructure files occupy the folder | Placeholder only. |
| `Backend/Modules/Identity/Infrastructure/Identity/` (empty) | Use for `ApplicationUser.cs` or remove if another approved layout makes it unnecessary | Avoid retaining an empty directory. |
| `Backend/Modules/Identity/Infrastructure/ApplicationUser.cs` | `Infrastructure/Identity/ApplicationUser.cs` | ASP.NET Core Identity model is an infrastructure concern. Its `Guid Id` remains the shared UserId. Do not add user-profile fields here. |
| `Backend/Modules/Identity/Infrastructure/ApplicationIdentityDbContext.cs` | `Infrastructure/Persistence/ApplicationIdentityDbContext.cs` | Keep the EF/ASP.NET Identity context in Persistence. Configure entities in separate configuration classes when mappings become substantial. |
| `Backend/Modules/Identity/Infrastructure/IdentityModuleExtensions.cs` | `Infrastructure/DependencyInjection/IdentityModuleExtensions.cs` | This is the infrastructure composition entry point. Host registration may call it; API controllers must not. |
| `Backend/Modules/Identity/Infrastructure/Services/IdentityService.cs` | Keep under `Infrastructure/Services`; implement the corrected Application port | Currently misses `IsPhoneNumberRegisteredAsync`. It should be an adapter over `UserManager`/`SignInManager`, not an Application service. |
| `Backend/Modules/Identity/Infrastructure/Migrations/20261118014331_InitialIdentity.cs` | `Infrastructure/Persistence/Migrations/...` | Keep migration history with the EF context. Do not rewrite it in this plan. |
| `Backend/Modules/Identity/Infrastructure/Migrations/20261118014331_InitialIdentity.Designer.cs` | Move with its migration and update namespace only during approved implementation | Generated metadata must remain paired with its migration. |
| `Backend/Modules/Identity/Infrastructure/Migrations/ApplicationIdentityDbContextModelSnapshot.cs` | `Infrastructure/Persistence/Migrations/ApplicationIdentityDbContextModelSnapshot.cs` | Snapshot must represent the same model as the selected migration sequence. |

The DbContext currently maps OTP and registration-session entities inline, while the checked-in migration and snapshot contain only ASP.NET Identity tables. The database's applied migration state is unknown. Resolve model/migration drift by generating a forward migration only after the final model is agreed; do not edit generated history by hand as part of this plan.

## New files proposed only after approval

| Proposed file | Responsibility |
|---|---|
| `APIs/PasskeysController.cs` | Thin WebAuthn ceremony and credential-management routes. |
| `Application/DTOs/Requests/Passkey*Request.cs` and `Responses/Passkey*Response.cs` | Protocol-neutral HTTP contracts; never accept a client-side “biometric succeeded” flag. |
| `Domain/Entities/PasskeyCredential.cs` | Identity-owned credential public key, owner UserId, counter state, display name, timestamps, enabled/revoked lifecycle. |
| `Infrastructure/Persistence/Configurations/PasskeyCredentialConfiguration.cs` | EF mapping and unique credential identifier constraints. |
| A challenge store/model under Infrastructure persistence or a bounded cache | Short-lived, atomic single-use ceremony state. Choose storage based on deployment topology and reliability requirements. |
| `Infrastructure/Options/PasskeyOptions.cs` | Explicit RP ID, allowed origins, ceremony/user-verification policy, and challenge lifetime. |
| `Infrastructure/Services/*WebAuthn*` | Adapter around either the built-in ASP.NET Core Identity passkey support or a selected third-party relying-party library. Do not add both by default. |

