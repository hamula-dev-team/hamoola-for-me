# Identity Module Technical Reference (`Hamoola.Identity`)

**Status:** Verified against Source Code, EF Core Migrations, `Hamoola.Identity.Tests` (`83/83` passed), and `hamoola_dev` PostgreSQL (`17` tables in `identity`, `4/4` migrations applied)
**Target Framework:** `.NET 10` (`net10.0`)  
**Module Entry Point:** `Hamoola.Identity.ModuleRegistration.RegisterIdentityModule` -> `IdentityModuleExtensions.AddIdentityModule` ([`ModuleRegistration.cs`](../../../Hamoola-Backend/Backend/Modules/Identity/ModuleRegistration.cs), [`IdentityModuleExtensions.cs`](../../../Hamoola-Backend/Backend/Modules/Identity/Infrastructure/IdentityModuleExtensions.cs))  
**Related Governance:** [Architecture Map](../README.md) | [Architecture Decision Records](architecture-decision-records.md) (`AD-051`..`AD-054`)  
**Target Evolution Design (Pending Approval & Not Yet Implemented):** [Trusted Devices & Sessions Technical Design](./trusted-devices-and-sessions-design.md) | [Phased Implementation Plan](./trusted-devices-and-sessions-implementation-plan.md)

> **تحديث معماري معتمد (`AD-052` و`AD-053` — `2026-12-06`):** يظل `Identity` مالكاً لـ `ApplicationUser`، و`OTP`، و`VerificationProof`، وكلمة المرور، والجلسات ضمن نطاقاتها الثلاثة (`Web Scope`, `Mobile Scope`, `Admin Scope`)؛ بينما تعود ملكية وتنسيق Feature **تسجيل المستخدم وإنشاء حسابه وملفه البشري الأساسي** إلى `User Management` مع تكامل `Identity` كموديول مساند عبر `IIdentityRegistrationOtp` و`IIdentityAccountProvisioning`.

---

## 1. Module Responsibility & Cross-Module Contracts (`Hamoola.BuildingBlocks`)

`Hamoola.Identity` owns authentication credentials, phone verification (OTP challenges and encrypted verification proofs), user sessions, JWT/refresh token issuance and rotation, password management/recovery, and administrative security roles.

`Identity` **does not** own functional user account types (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany` per `AD-031`) or user profiles — those belong to `Hamoola.UserManagement`. Cross-module integration occurs strictly through `Hamoola.BuildingBlocks` contracts using a logical `Guid IdentityUserId` reference with **zero cross-schema foreign keys**:

| Contract / Component | Source Path | Responsibility |
|---|---|---|
| `IIdentityRegistrationOtp` | [`IIdentityRegistrationOtp.cs`](../../../Hamoola-Backend/Backend/BuildingBlocks/Contracts/Identity/IIdentityRegistrationOtp.cs) | `ValidatePhoneNumberAsync`, `StartOtpChallengeAsync`, `VerifyOtpAsync`, `ResendOtpAsync`, `GetOtpChallengeStatusAsync`, `GetCurrentVerificationProofAsync` |
| `IIdentityAccountProvisioning` | [`IIdentityAccountProvisioning.cs`](../../../Hamoola-Backend/Backend/BuildingBlocks/Contracts/Identity/IIdentityAccountProvisioning.cs) | Idempotent account creation via `ProvisionAsync(ProvisioningRequestId, RegistrationBindingId, VerificationProof, PhoneNumber, Password)`; 8 `IdentityAccountProvisioningFailure` codes |
| `ApiResponse<T>` | [`ApiResponse.cs`](../../../Hamoola-Backend/Backend/BuildingBlocks/Responses/ApiResponse.cs) | Uniform API envelope `{ Succeeded, Message, Data, Errors }` across controllers and error handlers |
| `ConfiguredKeyLoader` | [`ConfiguredKeyLoader.cs`](../../../Hamoola-Backend/Backend/BuildingBlocks/Security/ConfiguredKeyLoader.cs) | `ResolveRequiredKey` (strict 32-byte Base64, fails closed on missing/invalid keys) & `ResolveConfiguredOrRandomKey` |
| `LocalizationExtensions` & `SharedResource` | [`LocalizationExtensions.cs`](../../../Hamoola-Backend/Backend/BuildingBlocks/Localization/LocalizationExtensions.cs), [`SharedResource.resx`](../../../Hamoola-Backend/Backend/BuildingBlocks/Resources/SharedResource.resx), [`SharedResource.ar.resx`](../../../Hamoola-Backend/Backend/BuildingBlocks/Resources/SharedResource.ar.resx) | Bilingual localization (`en` default, `ar` supported; **117/117** synchronized keys); `IdentityError.Description` and raw exceptions/SQL details are mapped to localized resource keys and never exposed directly |
| `PhysicalStorageEngine` & `FileIntegrityValidator` | [`PhysicalStorageEngine.cs`](../../../Hamoola-Backend/Backend/BuildingBlocks/Storage/PhysicalStorageEngine.cs), [`FileIntegrityValidator.cs`](../../../Hamoola-Backend/Backend/BuildingBlocks/Storage/FileIntegrityValidator.cs) | Shared file staging, magic-byte & SHA-256 verification, atomic promotion, and path-traversal protection (consumed by document-handling modules) |

---

## 2. HTTP API Endpoints (16 Verified Endpoints)

All 16 endpoints are MVC controllers registered via `.AddModuleControllers(typeof(AuthController).Assembly, ...)` in [`Program.cs`](../../../Hamoola-Backend/Backend/Hamoola.API/Program.cs).

### 2.1 `AuthController` (`[Route("api/identity")]`, Tag: `Identity`)
Source: [`AuthController.cs`](../../../Hamoola-Backend/Backend/Modules/Identity/APIs/Controllers/AuthController.cs)

| Method | Route | Auth / Role | Rate Limit | Responses | Verified Behavior |
|---|---|---|---|---|---|
| `POST` | `/api/identity/auth/login` | `[AllowAnonymous]` | `identity-login-ip` | `200 ApiResponse<TokenPairResponse>`, `400`, `401`, `429` | Normalizes Yemeni E.164 phone, checks `IsEnabled` & lockout, revokes **all** prior user sessions (`"ReplacedByNewLogin"`), creates single active session (`IsAdministrativeSession = false`), omits `ClaimTypes.Role` claims |
| `POST` | `/api/identity/auth/admin/login` | `[AllowAnonymous]` | `identity-login-ip` | `200 ApiResponse<TokenPairResponse>`, `400`, `401`, `429` | Same credential checks + requires non-empty intersection with `IdentityRoleNames.ApprovedRoles` from `ConfiguredIdentityRoleAssignments`; marks `IsAdministrativeSession = true`; emits `ClaimTypes.Role` claims |
| `POST` | `/api/identity/auth/refresh` | `[AllowAnonymous]` | None | `200 ApiResponse<TokenPairResponse>`, `400`, `401` | Rotates SHA-256 hashed refresh token (`Active` -> `Replaced`); re-checks `IsEnabled` & admin role assignment if `IsAdministrativeSession`; reuse of a `Replaced` token immediately revokes the entire session (`"RefreshTokenReuse"`) |
| `POST` | `/api/identity/auth/logout` | `[Authorize]` | None | `204 NoContent`, `401` | Revokes current session (`sub` + `sid`) with reason `"Logout"` |
| `GET` | `/api/identity/auth/me` | `[Authorize]` | None | `200 ApiResponse<IdentityCurrentUserView>`, `401`, `404` | Returns `{ UserId, IsEnabled, PhoneNumberConfirmed }` |
| `GET` | `/api/identity/sessions/current` | `[Authorize]` | None | `200 ApiResponse<IdentitySessionView>`, `401`, `404` | Returns `{ SessionId, CreatedAtUtc, LastActivityAtUtc, RefreshTokenExpiresAtUtc }` for active non-revoked session |
| `POST` | `/api/identity/sessions/current/revoke` | `[Authorize]` | None | `204 NoContent`, `401` | Revokes current session with reason `"UserRevokedCurrentSession"` |
| `POST` | `/api/identity/sessions/revoke-all` | `[Authorize]` | None | `200 ApiResponse<object>` (`{ revokedCount }`), `401` | Revokes all active sessions for current user with reason `"UserRevokedAllSessions"` |

### 2.2 `AccountSecurityController` (`[Route("api/identity")]`, Tag: `Identity — Account Security`)
Source: [`AccountSecurityController.cs`](../../../Hamoola-Backend/Backend/Modules/Identity/APIs/Controllers/AccountSecurityController.cs)

| Method | Route | Auth / Role | Rate Limit | Responses | Verified Behavior |
|---|---|---|---|---|---|
| `POST` | `/api/identity/accounts/{userId:guid}/disable` | `[Authorize(Roles = "SuperAdmin,Admin")]` | None | `200`, `401`, `403`, `404` | Sets `ApplicationUser.IsEnabled = false` and revokes all user sessions (`request?.Reason` or `"AccountDisabled"`) |
| `POST` | `/api/identity/accounts/{userId:guid}/reactivate` | `[Authorize(Roles = "SuperAdmin,Admin")]` | None | `200`, `401`, `403`, `404` | Sets `ApplicationUser.IsEnabled = true` |
| `GET` | `/api/identity/accounts/{userId:guid}/security` | `[Authorize(Roles = "SuperAdmin,Admin")]` | None | `200 ApiResponse<AccountSecurityDetails>`, `401`, `403`, `404` | Returns target account security details |
| `GET` | `/api/identity/account/security` | `[Authorize]` | None | `200 ApiResponse<AccountSecuritySummary>`, `401`, `404` | Returns security summary for the authenticated `sub` user |

### 2.3 `PasswordController` (`[Route("api/identity/password")]`, Tag: `Identity — Password`)
Source: [`PasswordController.cs`](../../../Hamoola-Backend/Backend/Modules/Identity/APIs/Controllers/PasswordController.cs)

| Method | Route | Auth / Role | Rate Limit | Responses | Verified Behavior |
|---|---|---|---|---|---|
| `POST` | `/api/identity/password/change` | `[Authorize]` | None | `204 NoContent`, `400`, `401` | Verifies current password, validates new password via `IdentityPasswordValidator`, updates password, revokes all user sessions (`"PasswordChanged"`) |
| `POST` | `/api/identity/password/recovery/start` | `[AllowAnonymous]` | `registration-start-ip` | `202 Accepted` (`ApiResponse<PasswordRecoveryStartResponse>`), `429` | Anti-enumeration: always returns `202 Accepted` without revealing whether phone exists |
| `POST` | `/api/identity/password/recovery/verify` | `[AllowAnonymous]` | `registration-verify-ip` | `200 ApiResponse<PasswordRecoveryVerificationResponse>`, `400`, `429` | Verifies 6-digit recovery OTP (max 5 failed attempts) and issues 10-minute `RecoveryToken` |
| `POST` | `/api/identity/password/recovery/complete` | `[AllowAnonymous]` | `registration-verify-ip` | `204 NoContent`, `400`, `429` | Validates `RecoveryToken`, resets password, revokes all user sessions (`"PasswordRecovered"`) |

---

## 3. Authentication, Tokens, Roles & Authorization

### 3.1 JWT Bearer & Session Validation
Sources: [`IdentityTokenOptions.cs`](../../../Hamoola-Backend/Backend/Modules/Identity/Infrastructure/IdentityTokenOptions.cs), [`IdentityAccessTokenIssuer.cs`](../../../Hamoola-Backend/Backend/Modules/Identity/Infrastructure/IdentityAccessTokenIssuer.cs), [`IdentityModuleExtensions.cs`](../../../Hamoola-Backend/Backend/Modules/Identity/Infrastructure/IdentityModuleExtensions.cs)

- **Access Token Lifetime:** `15 minutes`; **Refresh Token Lifetime:** `30 days`; **Clock Skew:** `30 seconds`.
- **Signing & Validation:** `HmacSha256` with `kid` header (`CurrentKeyId`); `IdentityTokens:Issuer` defaults to `"Hamoola.Identity"`, `IdentityTokens:Audience` defaults to `"Hamoola.Api"`. Signing key uses `IdentityTokens:SigningKey` (>= 256-bit Base64; ephemeral 32-byte key generated only in `Development`/`Testing` when omitted) plus optional `IdentityTokens:ValidationKeys` dictionary.
- **Claims:** `MapInboundClaims = false`, `NameClaimType = "sub"`, `RoleClaimType = ClaimTypes.Role`. Access tokens contain `sub` (UserId), `jti`, `iat`, `sid` (SessionId), and `ClaimTypes.Role` claims **only** for administrative login/refresh.
- **Real-Time `OnTokenValidated` Check:** Parses `sub` and `sid`, verifies `IIdentitySessionStore.IsSessionActiveAsync(sessionId, userId, now)` in PostgreSQL, and reloads `ApplicationUser` to verify `user is not null && user.IsEnabled`.
- **`OnChallenge` / `OnForbidden`:** Return localized `ApiResponse<object>.Fail(...)` with HTTP `401` / `403`.

### 3.2 Approved Administrative Roles & Policy
Sources: [`IdentitySessionContracts.cs`](../../../Hamoola-Backend/Backend/Modules/Identity/Application/Features/Sessions/IdentitySessionContracts.cs), [`ConfiguredIdentityRoleAssignments.cs`](../../../Hamoola-Backend/Backend/Modules/Identity/Infrastructure/ConfiguredIdentityRoleAssignments.cs)

- **`IdentityRoleNames.ApprovedRoles` (5 roles):** `SuperAdmin`, `Admin`, `Support`, `FinanceAdmin`, `VerificationReviewer`.
- **Authorization Policy:** `VerificationReviewer` (`IdentityRoleNames.VerificationReviewerPolicy`), requiring role `VerificationReviewer`.
- **Role Assignment Source:** Loaded from configuration `IdentityAuthorization:RoleAssignments` (`UserId -> string[]` roles) and validated strictly against `ApprovedRoles` at startup. Roles are never stored in user-editable profile entities.

---

## 4. Security Policies & Validation Rules

- **Phone Number (`IdentityPhoneNumberValidator.cs`):** Uses `libphonenumber-csharp` strictly for region `"YE"` (Yemen), normalizes to E.164 (`+967...`), and enforces uniqueness against `AspNetUsers.PhoneNumber` via `IIdentityPhoneStore`.
- **Password (`IdentityPasswordValidator.cs` & ASP.NET Identity options):**
  - `RequiredLength = 6`, `MaximumLength = 64`, `RequiredUniqueChars = 1`, printable ASCII characters (`!` through `~`), no mandatory digit/case/symbol classes.
  - Rejects common passwords, single-character repeated passwords, and 6-character ascending/descending digit or letter sequences.
  - `User.RequireUniqueEmail = false`.
  - **Account Lockout:** `AllowedForNewUsers = true`, `MaxFailedAccessAttempts = 5`, `DefaultLockoutTimeSpan = 15 minutes`.
- **OTP & Verification Proof (`IdentityOtpPolicy.cs`, `IdentityRegistrationOtpService.cs`, `VerificationProofService.cs`):**
  - 6 ASCII digits; hashed via `HMACSHA256` (`registration-otp|{challengeId:N}|{bindingId:N}|{phone}|{otp}`).
  - `OtpLifetime = 5 minutes`, `MaximumFailedAttempts = 5`, `ResendCooldown = 60 seconds`, `MaximumAdditionalResendsPerHour = 5` (`6` total sends per `1 hour` `ResendWindow`).
  - `VerificationProofLifetime = 10 minutes` (AES-GCM encrypted proof indexed by `HMACSHA256` digest); `ExpiredChallengeRetention = 24 hours`.
  - Required cryptographic configuration keys (32-byte Base64 via `ConfiguredKeyLoader.ResolveRequiredKey`): `IdentitySecurity:OtpHmacKey`, `IdentitySecurity:OtpEncryptionKey`, `IdentitySecurity:ProvisioningHmacKey`, plus `IdentitySecurity:OtpKeyVersion` (default `"v1"`).

---

## 5. Database Schema (`identity`) & EF Core Migrations

`ApplicationIdentityDbContext` ([`ApplicationIdentityDbContext.cs`](../../../Hamoola-Backend/Backend/Modules/Identity/Infrastructure/ApplicationIdentityDbContext.cs)) targets schema `"identity"` with migration history table `identity."__EFMigrationsHistory"`. Connection string uses `ConnectionStrings:DefaultConnection` with a local fallback to `"Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=postgres_dev_password;"`.

### 5.1 EF Core Migrations (4 Applied in `hamoola_dev`)
Location: `Hamoola-Backend/Backend/Modules/Identity/Infrastructure/Migrations/`

| # | Migration ID | Scope |
|---:|---|---|
| 1 | `20261118014331_InitialIdentity` | Creates `identity` schema and the 7 ASP.NET Identity tables (`AspNetRoles`, `AspNetUsers`, `AspNetRoleClaims`, `AspNetUserClaims`, `AspNetUserLogins`, `AspNetUserRoles`, `AspNetUserTokens`) |
| 2 | `20261123212439_RealignedIdentitySchema` | Creates 9 `snake_case` tables (`otp_challenges`, `otp_send_logs`, `password_recoveries`, `password_recovery_send_logs`, `phone_lockouts`, `provisioning_requests`, `user_sessions`, `verification_proofs`, `refresh_tokens`) with indexes and FKs |
| 3 | `20261125214637_AddApplicationUserIsEnabled` | Adds `IsEnabled boolean NOT NULL DEFAULT TRUE` to `identity."AspNetUsers"` |
| 4 | `20261127173139_PhaseETransportCompanyAccountStatus` | Adds `account_status integer NOT NULL DEFAULT 1`, `ix_aspnetusers_account_status`, and `chk_aspnetusers_account_status_is_enabled_sync` to `identity."AspNetUsers"` |

### 5.2 Tables in `identity` Schema (17 Total: `__EFMigrationsHistory` + 16 Data Tables)

- **ASP.NET Core Identity Tables (7):** `AspNetUsers` (extended with `CreatedAt` and `IsEnabled` on `ApplicationUser`), `AspNetRoles`, `AspNetUserRoles`, `AspNetUserClaims`, `AspNetUserLogins`, `AspNetUserTokens`, `AspNetRoleClaims`.
- **Custom `snake_case` Tables (9):**
  1. `otp_challenges` — PK `id`; indexes on `(phone_number, expires_at_utc)` and `registration_binding_id`.
  2. `otp_send_logs` — PK `id`; index on `(phone_number, sent_at_utc)`.
  3. `verification_proofs` — PK `id`; unique index on `registration_binding_id`; index on `phone_number_e164`.
  4. `provisioning_requests` — PK `provisioning_request_id`; unique index on `registration_binding_id`; FK `identity_user_id -> AspNetUsers.Id` (cascade).
  5. `user_sessions` — PK `id`; filtered index `ix_user_sessions_user_id_active` (`is_active = TRUE`); FK `user_id -> AspNetUsers.Id` (cascade).
  6. `refresh_tokens` — PK `id`; unique index on `token_hash`; indexes on `session_id` and `token_family_id`; FK `session_id -> user_sessions.id` (cascade).
  7. `password_recoveries` — PK `id`; unique filtered index on `recovery_token_hash` (`recovery_token_hash IS NOT NULL`); index on `(phone_number, expires_at_utc)`; FK `user_id -> AspNetUsers.Id` (cascade).
  8. `password_recovery_send_logs` — PK `id`; index on `(phone_number, sent_at_utc)`.
  9. `phone_lockouts` — PK `phone_number` *(schema exists; unused at runtime — see Section 7)*.

---

## 6. Infrastructure, Host Integration & Skeleton Modules

### 6.1 Stores, OTP Delivery & Cleanup Workers
- **Active PostgreSQL Stores (registered as Singletons via `IServiceScopeFactory` + process-local `SemaphoreSlim`):**
  - `IOtpStore` -> `PostgreSqlOtpStore`
  - `IVerificationProofStore` -> `PostgreSqlVerificationProofStore`
  - `IIdentityPhoneStore` -> `PostgreSqlIdentityPhoneStore`
  - `IIdentitySessionStore` -> `PostgreSqlIdentitySessionStore`
  - `IPasswordRecoveryStore` -> `PostgreSqlPasswordRecoveryStore`
  - `IProvisioningRequestStore` -> `PostgreSqlProvisioningRequestStore`
- **OTP Delivery & Dev Seeding:**
  - `Development`: `DevelopmentLoggingOtpDeliveryProvider` (logs masked phone + OTP at `LogWarning`) + scoped `DevelopmentIdentityDataSeeder` (reads `DevelopmentAdministrativeAccounts:{Reviewer,SuperAdmin}` and `HAMOOLA_DEV_REVIEWER_PASS` / `HAMOOLA_DEV_SUPERADMIN_PASS`).
  - `Testing`: fail-closed `LocalOtpDeliveryProvider` (throws `InvalidOperationException`).
- **Hosted Background Cleanup Services:**
  - `OtpCleanupService` (every `1m`): purges `otp_challenges` & `verification_proofs` > `24h` past expiry, and `otp_send_logs` > `1h` old.
  - `IdentitySessionCleanupService` (every `1h`): purges `user_sessions` expired > `90 days` ago (cascades to `refresh_tokens`).
  - `PasswordRecoveryCleanupService` (every `1m`): purges `password_recoveries` expired > `24h` ago and `password_recovery_send_logs` > `1h` old.

### 6.2 `Hamoola.API` Host Integration
- **Middleware & Services ([`Program.cs`](../../../Hamoola-Backend/Backend/Hamoola.API/Program.cs)):** Registers `AddIdentityModule`, `AddUserManagementModule`, `AddAdministrationModule`, `RegisterTransportResourcesModule`, `RegisterSupportModule`; configures `AddHamoolaLocalization` (`en` default, `ar` supported), `DataAnnotationsLocalization` (`SharedResource`), `InvalidModelStateResponseFactory` (`ApiResponse<object>`), Swagger JWT Bearer security (`BearerAuthorizationOperationFilter`), and 3 fixed-window IP rate-limiting policies:
  - `registration-start-ip` (`1h`, dev default `10`, `appsettings.Development.json` = `10000`)
  - `registration-verify-ip` (`1h`, dev default `20`, `appsettings.Development.json` = `10000`)
  - `identity-login-ip` (`15m`, dev default `20`, `appsettings.Development.json` = `10000`)
  - Outside `Development`, `RateLimits:*` keys must be explicitly configured or startup throws.
- **Profiles ([`launchSettings.json`](../../../Hamoola-Backend/Backend/Hamoola.API/Properties/launchSettings.json)):** `http://localhost:5223` and `https://localhost:7257;http://localhost:5223` (`ASPNETCORE_ENVIRONMENT=Development`).

### 6.3 Skeleton Modules Status (6 Unimplemented Modules)
- **`Hamoola.Support`:** Referenced by `Hamoola.API.csproj` and invoked in `Program.cs`, but [`ModuleRegistration.cs`](../../../Hamoola-Backend/Backend/Modules/Support/ModuleRegistration.cs) contains only `// TODO:` stubs returning `services`/`app` unchanged; layer folders hold `.gitkeep` only.
- **`Communication`, `Finance`, `OffersAgreements`, `TransportRequests`, `Trips`:** Included in `Hamoola.slnx` as empty `net10.0` placeholder projects (`Class1.cs` + `.gitkeep` folders) and are **not** referenced by `Hamoola.API`.

---

## 7. Verified Implementation Caveats

These caveats reflect actual current runtime code and **must not** be misread as implemented features:

1. **`Development`/`Testing` Environment Guardrail:** `IdentityModuleExtensions.AddIdentityModule` (`lines 29-33`) throws `InvalidOperationException` outside `Development` and `Testing` (with a legacy error string mentioning `"in-memory Identity module"` even though PostgreSQL stores are wired).
2. **Process-Local In-Memory Concurrency & Unused DI Registrations:**
   - `IIdentityUserOperationLocker` -> `InMemoryIdentityUserOperationLocker` (`ConcurrentDictionary<Guid, SemaphoreSlim>`).
   - `IRefreshTokenOperationTracker` -> `InMemoryRefreshTokenOperationTracker` (`ConcurrentDictionary<string, byte>`).
   - Concrete `InMemoryOtpStore`, `InMemoryVerificationProofStore`, `InMemoryIdentityUserStore`, `InMemoryIdentitySessionStore`, `InMemoryPasswordRecoveryStore`, and `InMemoryProvisioningRequestStore` are still registered as concrete Singletons (`IdentityModuleExtensions.cs:158-188`), though all 6 interfaces resolve to PostgreSQL stores.
3. **Unused `PhoneLockout` Table/Entity:** `PhoneLockout` (`identity.phone_lockouts`) exists in the EF model and PostgreSQL schema, but no service or store reads or writes it.
4. **Unused `RotationGracePeriod`:** `IdentityTokenOptions.RotationGracePeriod` (`IdentityTokens:RotationGracePeriodSeconds`, default `30s`) is parsed from configuration, but `AuthService.RefreshAsync` (`AuthService.cs:109-113`) never uses it — any reuse of a `Replaced` refresh token immediately revokes the session (`"RefreshTokenReuse"`).
5. **`PostgreSqlVerificationProofStore` Consumption Persistence Gap:** `PostgreSqlVerificationProofStore.SaveAsync` (`PostgreSqlVerificationProofStore.cs:61-76`) clears/updates `EncryptedProof` and `ExpiresAtUtc`, and `MapToRecord` (`lines 94-117`) omits `IsConsumed`/`ConsumedAtUtc` mapping; `VerificationProofService.ConsumeProofAsync` updates `ConsumedAtUtc` in memory without persisting `is_consumed` / `consumed_at_utc` columns in PostgreSQL.
6. **Single Active Session & Hardcoded `DeviceId`:** `AuthService.LoginCoreAsync` (`AuthService.cs:65`) revokes all existing sessions for the user on every login (`"ReplacedByNewLogin"`), and `PostgreSqlIdentitySessionStore.CreateSessionAsync` (`line 73`) hardcodes `DeviceId = "system"`.
7. **Legacy `IdentityService` Coexistence:** `IIdentityService` / `IdentityService` (`Infrastructure/Services/IdentityService.cs`) remains registered as scoped alongside `IIdentityAccountProvisioning` (`IdentityAccountProvisioningService`), while cross-module provisioning uses `IIdentityAccountProvisioning`.
8. **Password Recovery & Lockout:** `PasswordManagementService.CompleteRecoveryAsync` resets the password and revokes sessions without explicitly clearing ASP.NET Identity `AccessFailedCount`/`LockoutEnd`.
9. **Host Diagnostics & Configuration Gaps:** `Program.cs` (and `AuthService` / `AccountSecurityService` / Identity controllers) do not use `ILogger`, and `UseExceptionHandler` and `UseForwardedHeaders` are absent from `Program.cs` (`ILogger` in `Identity` is used in `PasswordManagementService`, `DevelopmentIdentityDataSeeder`, and `DevelopmentLoggingOtpDeliveryProvider`); neither `appsettings.json` nor `appsettings.Development.json` defines `ConnectionStrings:DefaultConnection` (relying on user-secrets/env vars or the `hamoola_dev` fallback).

---

## 8. Verification Baseline

- **Unit & Architecture Tests:** `dotnet test Hamoola-Backend/Backend/tests/Hamoola.Identity.Tests/Hamoola.Identity.Tests.csproj --no-build` -> **83/83 passed** (covers `IdentityArchitectureTests`, entity/EF configuration, auth & sessions, role authorization, account security, password management, dev OTP logging, registration OTP, and idempotent provisioning).
- **Database (`hamoola_dev`):** PostgreSQL 18 on `localhost:5434` — `identity` schema contains **17 tables** (`__EFMigrationsHistory` + 7 `AspNet*` + 9 custom `snake_case` tables) and **4/4 migrations** applied.


---

## 9. Administrative Identity — Target Design (FEAT-ADM-001)

**Status:** Approved target design; implementation pending. The preceding sections remain the verified As-Is reference for the current Identity implementation. This section does not claim that the new administrative account model, tables, routines, or endpoints have been implemented, and does not claim that the current `AspNetUsers`-based administrative login has already been removed.

### 9.1 Ownership and separation

- Administrative login accounts are separate from `AspNetUsers`; Identity owns their credentials, password hashes, lockout state, sessions, and refresh tokens.
- Administration owns the minimal employee record, active state, single role, and reviewer specialization.
- The five approved roles remain `SuperAdmin`, `VerificationReviewer`, `Admin`, `Support`, and `FinanceAdmin`. No individual permissions table is introduced; `AD-048 Default Deny` remains authoritative.
- The target design contains exactly five feature tables: `identity.admin_accounts`, `identity.admin_bootstrap_state`, `identity.admin_sessions`, `identity.admin_refresh_tokens`, and `administration.admin_employees`.

### 9.2 Authentication and session policy

- Bootstrap is one-time and never automatically reopens.
- One active administrative session per account; 30-minute idle timeout and 8-hour absolute lifetime.
- Secure cookie carries a session identifier and a random 256-bit secret; only its hash is stored.
- No IP/User-Agent device identity, no remember-me option, and no application-managed remembering of email/password.
- Refresh tokens are single-use and rotated; reuse of a replaced token revokes its family and session.
- Every protected request revalidates session, account, employee activation, and current role; any missing or inconsistent dependency fails closed.

### 9.3 PostgreSQL transaction boundary

For FEAT-ADM-001 only, coordinated PostgreSQL transactions may span `identity` and `administration` schemas for operations requiring atomic consistency. Writes are exposed through narrowly scoped `SECURITY DEFINER` routines; application identities receive no direct DML on feature tables. This is the limited exception recorded in [AD-055](architecture-decision-records.md#ad-055-limited-admin-provisioning-transaction), not a change to the general module ownership model.

**Feature references:** [Functional decisions](../../../features/ADMINISTRATION/FEAT-ADM-001/الميزة.md) · [Database implementation plan](../../../features/ADMINISTRATION/FEAT-ADM-001/DATABASE-IMPLEMENTATION-PLAN.md)
