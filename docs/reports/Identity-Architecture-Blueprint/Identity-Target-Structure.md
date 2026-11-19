# Identity Target Structure

**Review date:** 2026-11-19  
**Status:** Architecture proposal for approval; documentation only. No source changes are included.

## Scope and ownership

Hamoola.Identity owns passwords, authentication methods, passkey credentials, authentication challenges, and authentication sessions. UserManagement owns user profiles and profile classifications. The shared identity key is `ApplicationUser.Id` (`Guid`), passed across the module boundary as `UserId`; Identity does not own profile fields.

The approved account distinctions remain: ServiceRequester, Driver, and TransportOffice are profile/account classifications; IndividualRequester and CommercialRequester are ServiceRequester profile subtypes; TransportOffice has no employee memberships; administrative roles are authorization roles, not account types. The current Identity `AccountType` enum and registration-session copies should be coordinated with UserManagement before being retained in Identity.

## Minimal target tree

```text
Backend/Modules/Identity/
├── APIs/
│   ├── AuthController.cs
│   ├── RegistrationController.cs
│   ├── PasswordController.cs
│   ├── AccountController.cs
│   ├── PasskeysController.cs
│   └── SessionsController.cs              # only for server sessions/devices
├── Application/
│   ├── DTOs/
│   │   ├── Requests/
│   │   └── Responses/
│   ├── Interfaces/                        # use cases and infrastructure ports
│   └── Services/                          # registration, auth, passkey use cases
├── Domain/
│   ├── Entities/                          # only identity-owned lifecycle state
│   ├── Enums/                             # only identity-owned concepts
│   └── ValueObjects/                      # add only for enforced domain rules
└── Infrastructure/
    ├── Identity/
    │   └── ApplicationUser.cs
    ├── Persistence/
    │   ├── ApplicationIdentityDbContext.cs
    │   ├── Configurations/
    │   └── Migrations/
    ├── Services/                          # ASP.NET Identity and protocol adapters
    ├── Options/                            # RP ID, origins, ceremony policy, etc.
    └── DependencyInjection/
        └── IdentityModuleExtensions.cs
```

`PasskeysController` owns passkey ceremonies and credential management. `SessionsController` is justified only if Hamoola keeps revocable server-side refresh/device sessions; a passkey credential is not itself a login session or a physical-device record. Avoid creating empty folders or one-class abstractions before there is a concrete responsibility.

`AccountController` should return the authenticated Identity account/security summary only. Profile name, requester subtype, company details, and other profile data belong to UserManagement. Registration can pass a `UserId` and an explicit profile-creation command through a module boundary; Identity must not reference UserManagement entities or its persistence context.

## Layer responsibilities

| Layer | Owns | Must not own |
|---|---|---|
| APIs | HTTP routing, validation boundary, status codes, safe response mapping | Identity rules, EF queries, WebAuthn cryptographic verification |
| Application | Use cases, request/response DTOs, ports for persistence/token/SMS/profile integration | ASP.NET Identity types, EF Core, protocol-library types |
| Domain | Identity-owned rules and state such as credential enabled/revoked lifecycle | HTTP, ASP.NET Identity, EF Core, Application interfaces |
| Infrastructure | `ApplicationUser`, ASP.NET Identity adapters, EF mappings/migrations, WebAuthn implementation and options | API response contracts or user profile ownership |

The existing ASP.NET `ApplicationUser` remains an Infrastructure concern. Domain entities use the shared `Guid UserId` value and do not reference `ApplicationUser`. Identity can store authorization roles, but role names are not account types.

## Dependency direction

```mermaid
flowchart LR
    Client[Mobile or web client] --> APIs[Identity APIs]
    APIs --> App[Application use cases]
    App --> Domain[Domain]
    Infra[Infrastructure adapters] --> App
    Infra --> Domain
    Host[Hamoola.API composition root] --> APIs
    Host --> Infra
    Infra --> Store[(Identity persistence)]
    Host -. profile provisioning contract only .-> UM[UserManagement]
```

The dashed UserManagement connection represents a contract/orchestration boundary, not a project reference from Identity to UserManagement. The host or a dedicated integration adapter can compose the modules. Define idempotency and failure/retry behavior before registration creates both an identity and a profile.

## Clean Architecture rules

- Application may reference Domain.
- Domain references neither Application nor Infrastructure.
- Infrastructure implements Application ports and may reference Domain.
- API controllers depend on Application contracts. The host may reference Infrastructure only to register it.
- Keep `Microsoft.AspNetCore.Identity`, EF Core/Npgsql, WebAuthn packages, and persistence annotations out of Domain and Application contracts.
- Keep generic response/localization helpers in BuildingBlocks only when they are genuinely shared; keep Identity DTOs inside Identity.

