# Biometric Authentication and Passkeys

**Review date:** 2026-11-19  
**Status:** Proposed design; no package was installed and no implementation was created.

## Recommended model

Use FIDO2/WebAuthn passkeys for server-verifiable sign-in. The device or credential provider creates and retains the private key. Hamoola stores the corresponding public-key credential and verifies signed assertions against server-issued, short-lived challenges. Fingerprint, face recognition, device PIN/passcode, security keys, and passkey providers are handled by the platform/authenticator; Hamoola never receives a biometric image, template, or private key.

The user-facing label may say “Passkey” or “Sign in with your device.” Do not claim that every successful passkey assertion proves specifically that a fingerprint or face was used. WebAuthn reports user-verification state, not necessarily the modality. If product policy requires biometric-only verification and rejects a device PIN, approve that as a separate platform/assurance requirement; a generic WebAuthn flow does not guarantee a biometric modality across authenticators.

Password login remains available as the approved fallback. Passkeys are an additional sign-in method until passwordless-only policy is separately approved. Recovery must not be weaker than normal sign-in.

## Two different meanings of “biometric login”

| Flow | What proves identity to Hamoola? | Recommended role |
|---|---|---|
| Local biometric unlock | The mobile OS returns a local success result. This does not produce a server-verifiable identity proof by itself. | Optional mobile-only convenience for unlocking a protected local session/token. Keep the refresh/session credential in platform secure storage; use server revocation and require normal step-up for sensitive changes. Do not send a boolean “biometric passed” to the API. |
| Passkey/WebAuthn authentication | The client returns a signed assertion for a fresh server challenge; Hamoola verifies it using the stored public key and validates RP/origin/context. | Primary secure biometric-capable authentication design. The authenticator may use biometrics, PIN, or another user-verification mechanism according to platform policy. |

Flutter's official `local_auth` package is specifically for local, on-device authentication. It is not a WebAuthn relying-party client and does not create a server-verifiable passkey assertion. It may be considered separately for local session unlock after the mobile client/security design is approved.

## Registration and authentication lifecycle

```mermaid
sequenceDiagram
    participant C as Client / authenticator
    participant A as Identity API
    participant S as Challenge and credential store
    C->>A: Request registration options (authenticated, recent session)
    A->>S: Create short-lived, owner-bound, single-use challenge
    A-->>C: WebAuthn creation options
    C->>C: Platform creates key; local user verification
    C->>A: Attestation/registration response
    A->>S: Atomically consume challenge
    A->>A: Verify challenge, RP, origin, attestation policy
    A->>S: Store credential ID + public key + safe metadata
    C->>A: Request authentication options
    A->>S: Create anonymous, short-lived, single-use challenge
    A-->>C: WebAuthn request options
    C->>C: Authenticator signs challenge after local verification
    C->>A: Signed assertion
    A->>S: Atomically consume challenge; load enabled credential
    A->>A: Verify signature, challenge, RP/origin, owner and UV policy
    A-->>C: Establish normal Identity session/token
```

Challenges must be high-entropy, short-lived, bound to the exact ceremony and (for enrollment) the authenticated `UserId`, and consumed atomically once. A replayed, expired, wrong-origin, wrong-RP, substituted-credential, disabled, or revoked credential must fail before a session is issued. Challenge state must survive the deployment topology: choose durable/shared storage or a correctly configured distributed cache; a single-process in-memory cache is insufficient for a multi-instance service unless affinity and restart behavior are explicitly accepted.

Registration requires an authenticated account and recent reauthentication/step-up. Authentication can be anonymous. Require user verification if product policy requires local PIN/biometric/device unlock, but record that this does not identify the specific modality. Validate configured origins/RP ID rather than trusting arbitrary host headers. Use HTTPS outside approved local development origins.

## Credential model

`PasskeyCredential` is a Domain entity proposal. Store one record per credential, not one generic record per physical device.

| Field | Purpose and guidance |
|---|---|
| `CredentialId` | WebAuthn credential identifier, stored in a binary-safe form and uniquely indexed; serialize for transport as URL-safe opaque text. It is not the shared `UserId`. |
| `UserId` | `Guid` shared with `ApplicationUser.Id`; owner relation stays within Identity. No UserManagement profile key/entity is needed. |
| `PublicKey` | Public credential key material required to validate assertions. Never store private key or local biometric data. Protect and back up the database as authentication material. |
| `SignatureCounter` | Most recent protocol counter if supplied; use a type/encoding that preserves the protocol's unsigned value. Zero/non-incrementing counters are permitted by WebAuthn. A non-increase is a risk signal, not conclusive proof of cloning; let the selected verifier and explicit risk policy decide whether to alert, step up, or reject. |
| `DisplayName` | User-editable label such as “My phone”; do not infer a unique physical device identity. Apply length/control-character limits. |
| `CreatedAt`, `LastUsedAt` | UTC audit/management timestamps; update last-used only after successful assertion. |
| `Enabled` | Reversible per-credential sign-in switch. Disabled credentials are excluded from authentication and rejected at verification. |
| `RevokedAt` | Terminal revocation timestamp. Revoke individual credentials; require a new enrollment to restore access. |
| Authenticator metadata | Store AAGUID/transports/backup flags only if a selected policy or user-facing feature needs them. With no attestation requirement, minimize collected metadata and do not retain raw attestation blobs by default. |

Do not add a separate device entity just to store one display name or toggle. Add a distinct `Session` entity only for revocable API sessions, refresh tokens, or active login sessions. Passkeys may be synced across multiple devices and do not reliably represent a single physical device.

## .NET 10 server options checked

| Option | Compatibility and scope | Licensing/maintenance and limitations | Blueprint recommendation |
|---|---|---|---|
| ASP.NET Core Identity passkey support in .NET 10 | Microsoft documents registration and authentication support integrated with ASP.NET Core Identity. The project targets `net10.0` and already uses ASP.NET Core Identity EF. | First-party platform support. Microsoft describes it as scoped to Identity authentication, not a general-purpose WebAuthn stack; current docs note no default attestation validation and no built-in 2FA treatment. Exact APIs/store behavior must be checked against the pinned `10.0.0` references when implementation begins. | Evaluate first because the module already uses ASP.NET Identity. Confirm it supports approved enrollment, public-key storage, per-credential disable/revoke, endpoint, and platform requirements before choosing. |
| `Fido2` from `passwordless-lib/fido2-net-lib` | NuGet lists stable `4.3.3`, targeting `net8.0` and compatible with `net10.0` via NuGet's compatibility computation. The repository README says .NET 8 or later. It covers broader WebAuthn/FIDO2 relying-party flows and optional ASP.NET helpers. | Repository identifies MIT license and .NET Foundation project status. On the review date the release page marked `4.3.3` as latest stable and showed `5.0.0-preview.10`; both were released on Nov 11, 2026. Recent 4.x releases include security-related fixes/backports, and 4.3.3 updates CBOR dependency `System.Formats.Cbor` to address an advisory. This is third-party software, not Microsoft-supported; Hamoola owns dependency monitoring, security advisories, transitive-dependency review, upgrade testing, and platform support. | Use only if .NET 10 Identity lacks an approved capability (for example, a required attestation policy or advanced WebAuthn control). Prefer the stable 4.x line over a preview unless a reviewed requirement demands preview functionality. Keep behind an Infrastructure adapter and pin/review version/licensing before adding. |

No package was installed or added to a project. The NuGet page reports a `net8.0` package asset compatible with `net10.0`; this is not a claim that version 4.3.3 ships a `net10.0` target asset. The Fido2 project is not a Microsoft product. A library choice does not replace RP ID/origin configuration, challenge storage, rate limits, credential lifecycle policy, or security review.

## Client scope and platform considerations

The repository has no `Frontend/` source directory in this checkout. The root README describes planned Flutter mobile (`Frontend/Mobile/hamoola-mobile`) and React/TypeScript/Vite Office/Admin web applications, but their source code and currently installed client packages are absent. Treat those technologies as documented project direction, not verified implementations.

| Client | Passkey requirements | Optional local unlock |
|---|---|---|
| Web (planned React/TypeScript/Vite) | Use browser WebAuthn (`navigator.credentials.create/get`) through an agreed client helper; handle JSON/base64url binary conversion, browser cancellation/errors, conditional UI only if approved, HTTPS, exact origin and RP ID. The browser/OS mediates platform biometrics, PINs, synced passkeys, and security keys. | Not applicable as a separate web app biometric API; browser/OS provides the authenticator interaction. |
| Flutter mobile (planned) | Choose a maintained client integration that invokes supported native passkey/credential APIs on the target iOS/Android versions and serializes WebAuthn response data correctly. Confirm application/RP association, deep links/callbacks, platform minimums, and browser/hybrid credential behavior when the mobile source exists. No specific Flutter passkey package is selected or asserted here. | Official Flutter `local_auth` 3.0.2 is a possible local-only biometric/passcode plugin (Android SDK 24+, iOS 13+, macOS 10.15+, Windows 10+ per package listing). Its result unlocks local app state; it is not a signed server challenge. |

The official Flutter `local_auth` listing is BSD-3-Clause and published by `flutter.dev`; its available platforms do not include web. The package and platform minimums are time-sensitive and were checked on the review date. Mobile passkey integration may use platform-native credential APIs rather than this local-authentication package.

## Sources checked

- [Microsoft Learn: ASP.NET Core passkeys in .NET 10](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/passkeys/?view=aspnetcore-10.0)
- [Fido2 .NET library repository and README](https://github.com/passwordless-lib/fido2-net-lib)
- [Fido2 .NET library release history](https://github.com/passwordless-lib/fido2-net-lib/releases)
- [NuGet: Fido2 4.3.3 package targets and dependencies](https://www.nuget.org/packages/Fido2/4.3.3)
- [W3C Web Authentication Level 3 Recommendation](https://www.w3.org/TR/webauthn-3/)
- [Flutter `local_auth` package](https://pub.dev/packages/local_auth)

