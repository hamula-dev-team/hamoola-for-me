# Identity Architecture Open Decisions

**Review date:** 2026-11-19  
**Status:** Items requiring approval before implementation; proposed defaults are recommendations, not approved facts.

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

## Existing Identity and UserManagement decisions

- Confirm the account classification owner: Identity should not model ServiceRequester, Driver, TransportOffice, IndividualRequester, or CommercialRequester as authentication account classes. Coordinate moving `AccountType` and profile subtypes to UserManagement.
- Define registration handoff after Identity creates `UserId`: profile command shape, idempotency key, ownership of profile validation, retry/reconciliation, and what the user sees if one module succeeds and the other fails.
- Confirm whether Identity stores only a shared `Guid UserId` reference or whether the profile module contract owns profile association. No shared profile entities or cross-module EF navigation properties.
- Keep administrative roles as Identity authorization roles/policies; define role seeding/assignment separately from profile account classification.
- Confirm password login, password recovery channel, OTP delivery/provider, phone normalization/uniqueness, token/session format, refresh rotation, logout, and lockout policy. These are not complete in the current module.
- Decide whether server-side sessions and device/session revocation are required. If approved, keep session IDs distinct from passkey credential IDs.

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
