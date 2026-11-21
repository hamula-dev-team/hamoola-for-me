# Identity Architecture Open Decisions

**Review date:** 2026-11-19  
**Status:** Remaining decisions; recommended defaults are not approved facts. See the 2026-11-20 status update for resolved Identity and registration items.

## Status update — 2026-11-20

The following items from the original review have since been decided by the user and are implemented in the current In-Memory slice. The historical recommendations below should not be read as open for these items:

- Identity route family: `/api/identity/...`.
- Account classification: `ServiceRequester`, `Driver`, `TransportOffice`; `IndividualRequester` and `CommercialRequester` are ServiceRequester profile subtypes.
- OTP delivery: keep a provider abstraction and defer real SMS integration; tests may capture OTP. Production OTP must not be logged or returned.
- Access JWT lifetime 15 minutes; refresh lifetime 30 days, hashed storage, rotation and family revocation on replay; one active session per account and direct session validation on protected requests.
- Password policy, lockout, login IP limit, session retention, and session revocation on password changes are recorded in the canonical [Identity and account decisions](../../توثيق-القرارات-المعمارية-والتصميمية/03-قرارات-الهوية-وإدارة-الحسابات.md) and [Authentication and security decisions](../../توثيق-القرارات-المعمارية-والتصميمية/06-قرارات-المصادقة-والأمان.md).

The implementation still uses process-local In-Memory stores and is restricted to Development/Testing. This is not a production deployment configuration.

## Decisions required before building passkeys

| Decision | Recommended starting point | Why approval is needed |
|---|---|---|
| Server WebAuthn implementation | Evaluate .NET 10 ASP.NET Core Identity first; use Fido2.NET only for a demonstrated gap | Determines storage contracts, verifier ownership, dependencies, tests, and migration shape. |
| Passkey route base | Prefer `/api/passkeys` or `/api/auth/passkeys`; the requested `/api/biometrics/passkeys` is possible but can imply biometric-only proof | Passkeys support user verification via more than biometrics and can be used with synced credentials/security keys. Keep specified routes if API contract compatibility requires them. |
| User verification policy | Require WebAuthn user verification for sign-in and enrollment | This means local device user verification, not guaranteed fingerprint/face specifically. Approve separately if device PIN/passcode fallback must be forbidden. |
| Credential enrollment assurance | Require an authenticated session plus recent password/passkey reauthentication before adding a credential | Prevents an unattended session from silently enrolling an attacker-controlled credential. Define step-up age and recovery flow. |
| Discoverable credentials | Decide between usernameless sign-in and account-hint-first sign-in | Affects authentication-options input, privacy, account enumeration, UX, credential selection, and rate limiting. |
| Synced passkeys/security keys | Permit platform and synced passkeys plus security keys unless there is an explicit device policy | Passkeys are not one physical device each; support impacts the meaning of “per device” and lost-device handling. |
| Relying Party ID and allowed origins | Set explicit production RP ID and exact environment-specific origins; never infer them from an unvalidated Host header | Credentials are scoped to RP ID. The production domain, staging isolation, reverse proxy/forwarded-host rules, and local development origins must be fixed. |
| Challenge storage and TTL | Short lifetime, one-time atomic consumption, shared/durable store in multi-instance deployments | Prevents replay; process-local memory can lose or split state across restarts/instances. Choose lifetime, cache/database, cleanup, and failure behavior. |
| Attestation and metadata | Start with no attestation validation/retention unless an approved assurance or enterprise requirement exists | Attestation increases complexity and privacy impact. Decide whether to retain AAGUID/transports/backup state. |
| Signature counter response | Apply verifier guidance; treat a mismatch as risk evidence, not universal proof | WebAuthn allows authenticators with constant zero counters and identifies non-increase as a possible clone, malfunction, or ordering race. Decide whether to reject, alert, or step up. |
| Credential status semantics | `Enabled=false` is reversible; revocation is terminal and requires re-enrollment; both are enforced at verification | The UI, audit history, persistence, and race handling depend on the distinction. Decide retention and whether DELETE soft-revokes. |
| Credential limits and names | Set a per-user credential maximum and display-name length; permit user rename | Affects storage abuse prevention and UI. Avoid treating the label as a verified device identity. |
| Device-specific policy | Store enabled/revoked state on each `PasskeyCredential`; keep API sessions separate | A synced credential may work on multiple devices. If product needs actual session/device revocation, define a separate Session model/controller. |
| Recovery and fallback | Keep password login; define recovery-factor/reset policy before enabling passwordless-only behavior | Recovery can bypass passkey protections. Lost credentials must not strand users or make recovery weaker than sign-in. |
| Local mobile biometric unlock | Optional separate client feature after passkey/sign-in lifecycle is agreed | Local biometric success only unlocks local app state; it is not a WebAuthn assertion or server identity proof. Define secure token storage and local re-authentication behavior. |

## Remaining Identity and UserManagement decisions

- Approved role names (decision 80 in `Hamoola_Approved_Decisions_44-97.docx`) are `SuperAdmin`, `Admin`, `Support`, and `FinanceAdmin`; `VerificationReviewer` was approved separately. Identity role assignments are manually configured by `ApplicationUser.Id`, with no self-service API, and `/api/identity/auth/admin/login` is implemented for these roles. `VerificationReviewer` has a role policy. The permissions and endpoint scope for the other administrative roles remain open; account types do not grant administrative permissions. In conflicts, the approved decisions 44–97 are the higher-priority source for the administrative role names.
- Resolve how one person may hold multiple independent accounts while the phone number remains globally unique, including account recovery and linking semantics.
- The user approved the high-level verification lifecycle on 2026-11-21: users may skip verification after base account creation and enter their role home, but remain feature-limited/unapproved until completing required data/documents and submitting to Hamoola; Hamoola reviews and approves or rejects, then notifies the user. The exact allowed-feature matrix and notification channel/timing remain open. `VerificationReviewer` is approved for the review API; it is manually assigned, non-self-service, and can review submitted requests and private documents, approve/reject, or reopen a rejection. Reopening requires an internal reason, records reviewer identity and time, and preserves the earlier rejection decision.
- Approved source and scope direction (2026-11-21): use current Flutter screens as the source for Client/Merchant/Driver field discovery, including selfie, driver-license, and vehicle fields; this supersedes the earlier exclusions. Do not treat demo asset paths as uploaded media or API contracts.
- Approved Yemen commercial-registration profile (2026-11-21): attach to `CommercialRequesterProfile`, separating registry data from representative data and documents. Required: registered business name, registration number stored as text, legal form, business activity, issuing office/governorate, registration date, registered address, and front/back registry images. Renewal/expiry date is optional when present on the document; tax number is optional/conditional by business type; representative name/data and authorization document are required only when the applicant is not the registered owner/manager.
- Approved submission completeness rules (2026-11-21): shared identity requires name, type, nationality, number, issuing authority, personal photo, and required identity-document sides by type; birth fields and issue/expiry dates may be absent when not present on the source document; selfie is optional. Merchant follows the approved registry contract above. Driver requires license data/front-back images and core vehicle fields/four vehicle images; volume, cargo types, service areas, and operating notes are optional.
- Confirm remaining decisions: canonical identity document-type values, conditional representative matching details, upload/storage/retention/deletion, rejection reason shown to the user, and feature restrictions. Keep in-memory profile/file stores Development/Testing only.
- Implement the approved Driver license/vehicle profile and submission requirements in UserManagement. Keep TransportOffice’s specialized fields open because Flutter has no corresponding UI. Storage/retention/deletion and operational review permissions remain open.
- Configure a real SMS provider and environment secrets before enabling delivery outside automated tests.
- Passkey implementation decisions in the preceding section remain open: library, route contract, RP ID/origins, user-verification policy, credential lifecycle, challenge storage, and recovery.

The registration/profile creation handoff and retry flow now exist through composition contracts; durable cross-module persistence and integration tests remain deferred until a persistence decision is made.

## Persistence and compatibility decisions

- Inspect actual database migration history before planning deployment. The current DbContext includes OTP and registration-session entities that the initial migration/snapshot do not show. Decide whether to add a forward migration after the final model is fixed.
- Choose how challenge state is stored and atomically consumed under the intended deployment topology.
- Choose the binary-safe database representation and uniqueness constraints for WebAuthn credential IDs and public keys; set a retention/purge policy for revoked credentials and audit events.
- The Identity project is on `net10.0` with ASP.NET Identity EF. Verify built-in passkey methods and store support against the actual 10.0.0 references during implementation. Do not use preview library APIs on the basis of a README alone.
- If selecting Fido2.NET, approve package version, license review, security-update ownership, transitive dependency review, and compatibility testing. Current checked evidence is Fido2 4.3.3 with a net8.0 asset considered compatible by NuGet with net10.0, plus a preview v5 line.

## Client decisions

- There is no frontend source tree in this checkout. README documents Flutter mobile and React/TypeScript/Vite web clients as project direction; confirm the implemented apps, supported browser/OS versions, and package policy when those sources are available.
- For mobile, choose the native passkey/credential APIs and app association/deep-link behavior. `local_auth` can be evaluated for local unlock only and does not implement server-verifiable WebAuthn.
- For web, define browser support, secure origins, WebAuthn helper ownership, cancellation/error UX, and whether conditional UI is in scope.
- Decide whether web and mobile share the same RP ID and credential ecosystem or use separated domains/environments. Staging credentials should not accidentally be production credentials.

## Route and response decisions

- Approve the final base route and whether the exact requested path `/api/biometrics/passkeys` is a compatibility requirement.
- Approve the JSON contract and status codes for passkey options, registration verification, assertion verification, credential listing, PATCH enable/disable, and DELETE revocation.
- Choose generic response behavior for unknown accounts and invalid credentials, and request/body size/rate-limit policies.
- Decide whether credential deletion keeps a tombstone for audit/recovery or hard-deletes after a retention window. Authentication must reject revoked credentials immediately either way.
