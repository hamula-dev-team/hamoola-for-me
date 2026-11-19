# Identity Refactoring Plan

**Review date:** 2026-11-19  
**Status:** Planning only; implementation waits for architectural approval.

## Findings that drive the plan

1. `IAuthService`, `AuthService`, `RegisterRequest`, `AuthResult`, and `AuthController` do not agree on method signatures or request/response fields. Examples include `IAuthService.LoginAsync(LoginRequest)` versus `AuthService.LoginAsync(string,string)`, and a five-field `AuthResult` constructed with three arguments. These are static source mismatches; no build was run for this blueprint.
2. `IIdentityService` requires `IsPhoneNumberRegisteredAsync`, which `IdentityService` does not implement. `IRegistrationSessionService` has no implementation/DI registration in the inspected tree.
3. OTP and registration-session entities are mapped in the DbContext but absent from the initial migration and model snapshot. Database-applied state was not inspected.
4. `AuthService` creates a user without OTP, token issuance, or a UserManagement profile handoff. The API host currently registers Identity services and the Auth controller only. Authentication middleware/token scheme configuration was not found in the inspected `Program.cs`.
5. `AccountType` is duplicated into Identity registration/session state even though Identity is not the owner of user profiles. This needs an explicit UserManagement agreement before removing it from Identity.
6. Passkeys, credentials, challenges, account recovery, and credential revocation are not implemented. No passkey library is installed or selected in this task.

## Proposed changes, why, and affected areas

| Change | Why it is needed | Affected areas |
|---|---|---|
| Align registration/login DTOs, `IAuthService`, `AuthService`, and `AuthController` | Prevent compile/runtime contract drift and make endpoints represent one use case each | Identity Application and APIs; tests for controller/service contracts |
| Replace or narrow `IIdentityService`; implement all declared members | Current interface is not fully implemented and mixes generic identity naming with account operations | Application interface, Infrastructure adapter, DI |
| Resolve the registration-session service lifecycle | Existing interface/entity/DTOs have no complete implementation or registration | Application, Domain if invariants remain, Infrastructure persistence, DI |
| Move EF context, mappings, and migration folder under `Infrastructure/Persistence` | Make persistence ownership explicit and isolate model configuration | Identity project namespaces, design-time migration setup, host migration tooling |
| Keep `ApplicationUser` under `Infrastructure/Identity` | ASP.NET Identity is an infrastructure detail; `Id` remains the shared `Guid UserId` | Identity store and any claims/token mapping |
| Move AccountType/profile subtype ownership to UserManagement | Keep Identity credentials separate from profile categories and honor approved subtype rules | Identity registration contract, UserManagement domain/application, API composition and integration tests |
| Define an idempotent Identity-to-UserManagement registration contract | Handle user/profile creation failures without shared entities or a cross-module database transaction | API composition/integration adapter, both module contracts, retry/reconciliation tests |
| Reconcile DbContext with migration history using a forward migration | Current model and snapshot disagree | Identity Persistence and deployment process; only after final fields and database state are confirmed |
| Add passkey credential lifecycle and short-lived challenge storage | Support server-verifiable registration/login and per-credential management | Identity Domain/Application/Infrastructure/API, schema, mobile and web clients |
| Add password and session use cases only to the extent approved | Current code has no working reset/change or server-session/device lifecycle | Password/Auth/Session APIs, token store, email/SMS delivery and security tests |

## Minimal contract decisions

- Define one registration workflow (start, OTP verification, completion) and one password-login request/response. Do not retain overlapping DTO variants without distinct callers.
- Keep application result objects internal. HTTP response DTOs should not leak provider error codes, token hashes, OTPs, credential public keys, or storage models.
- If refresh-token rotation and session revocation are required, model server sessions explicitly and let `SessionsController` manage sessions. Do not use a passkey credential as a session record.
- For profile creation, use `UserId` plus a UserManagement-owned profile command. The API host/integration adapter owns cross-module composition. Make profile creation idempotent and define retry/repair if Identity succeeds and profile creation fails.
- OTP provider, token issuer/session persistence, passkey challenge store, and WebAuthn verifier are Application ports only when the use case needs them; implement them in Infrastructure.
- Keep phone normalization and uniqueness policy consistent across registration, login, OTP, and recovery. Database uniqueness and canonical representation need explicit design; username uniqueness alone does not establish phone uniqueness.

## Dependency violations to prevent

- No Domain reference to ASP.NET Core Identity, EF Core, `ApplicationUser`, Application interfaces, or WebAuthn packages.
- No Application reference to `UserManager`, DbContext, HTTP controller types, or Fido2 library request/response types.
- No UserManagement reference to passkeys, challenges, public keys, or credential status.
- No profile details stored on `ApplicationUser` beyond authentication/account metadata genuinely owned by Identity.
- No direct Identity project reference to UserManagement. Use a contract/orchestrator at composition time.
- Do not label administrative roles as account types or create Identity login account classes for IndividualRequester/CommercialRequester.

## Verification gates (for a later approved implementation)

Each implementation phase should be independently testable: compile the module after contract alignment; unit-test registration/credential state invariants; test API status and authorization contracts; run persistence/model-migration checks; and verify passkey ceremonies with controlled authenticators/automated WebAuthn test tooling. Security acceptance must cover one-time challenge consumption, credential ownership, disabled/revoked rejection, origin/RP ID validation, and no credential or biometric secret in responses/logs. These are proposed future gates; no tests were added or run for this document task.

