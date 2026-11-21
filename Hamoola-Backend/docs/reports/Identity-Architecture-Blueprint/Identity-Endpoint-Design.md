# Identity Endpoint Design

**Review date:** 2026-11-21  
**Status:** Identity and registration routes below reflect the user's approved `/api/identity/...` family and the current In-Memory implementation. Passkey routes remain proposals.

## Existing API convention

The API host combines MVC controllers for Identity with Minimal API routes for UserManagement. The approved Identity route family is `/api/identity/...`. Swagger UI is enabled in Development and defines HTTP Bearer authorization. Registration access uses the `X-Registration-Access-Token` header; protected Identity endpoints use a Bearer JWT.

## Implemented Identity endpoints

| Method and route | Access | Current behavior |
|---|---|---|
| `POST /api/identity/auth/login` | Anonymous | Password login; generic credential failure, IP rate limiting. |
| `POST /api/identity/auth/admin/login` | Anonymous | Administrative password login using the same Identity checks; succeeds only for manually configured approved roles and returns a role-bearing administrative session. Generic credential failure and the same IP rate limit apply. |
| `POST /api/identity/auth/refresh` | Anonymous | Refresh-token rotation and replay handling. |
| `POST /api/identity/auth/logout` | Bearer | Revoke current server session; `204 No Content`. |
| `GET /api/identity/auth/me` | Bearer | Return the current Identity account summary. |
| `GET /api/identity/sessions/current` | Bearer | Return current session metadata. |
| `POST /api/identity/sessions/current/revoke` | Bearer | Revoke current session; `204 No Content`. |
| `POST /api/identity/sessions/revoke-all` | Bearer | Revoke all sessions for the account. |
| `POST /api/identity/password/change` | Bearer | Change password and revoke active sessions; `204 No Content`. |
| `POST /api/identity/password/recovery/start` | Anonymous | Generic recovery start response; does not reveal account existence. |
| `POST /api/identity/password/recovery/verify` | Anonymous | Verify recovery OTP; rate limited. |
| `POST /api/identity/password/recovery/complete` | Anonymous | Complete password recovery and revoke active sessions. |

Administrative roles are assigned manually through `IdentityAuthorization:RoleAssignments`, keyed by the account's `ApplicationUser.Id` GUID. The accepted roles are `SuperAdmin`, `Admin`, `Support`, `FinanceAdmin`, and `VerificationReviewer`. The ordinary login route does not include role claims; the administrative route and its refreshes issue the configured role claims. Only the `VerificationReviewer` authorization policy is defined here; the other role permission matrix is not part of this implementation.

## Implemented UserManagement registration endpoints

| Method and route | Use |
|---|---|
| `GET /api/user-management/account-types` | Return supported account types and localized requester subtypes. |
| `POST /api/user-management/registrations/phone/validate` | Validate and normalize a phone number. |
| `POST /api/user-management/registrations` | Start idempotent registration and dispatch OTP; returns `200 OK` on success. |
| `POST /api/user-management/registrations/recover` | Recover the registration response with the original idempotency key. |
| `GET /api/user-management/registrations/{registrationBindingId}` | Read status with `X-Registration-Access-Token`. |
| `POST /api/user-management/registrations/{registrationBindingId}/otp/verify` | Verify OTP; the internal proof is not returned. |
| `POST /api/user-management/registrations/{registrationBindingId}/otp/resend` | Resend subject to rate and cooldown policy. |
| `POST /api/user-management/registrations/{registrationBindingId}/access/refresh` | Rotate the registration access token. |
| `POST /api/user-management/registrations/{registrationBindingId}/complete` | Provision Identity account, then create the UserManagement profile with retry on partial failure. |

Registration accepts `AccountType` with one of `ServiceRequester`, `Driver`, or `TransportOffice`. `RequesterProfileType` is required only for `ServiceRequester`, with `IndividualRequester` or `CommercialRequester`; other combinations are rejected. Current profile creation is In-Memory and stores only common name and classification metadata.

## Password management

The current paths are listed above under Identity. OTP delivery is behind an abstraction, but a real SMS provider is not configured. The local provider fails closed and never logs or returns the OTP; tests use a capture provider.

## Passkey ceremonies and credential management

The requested base is `/api/biometrics/passkeys`. It can be implemented as an explicit controller route, but `biometrics` is broader/narrower than the actual credential: WebAuthn user verification may be satisfied by a device PIN/passcode, and passkeys may be synced or used with security keys. The route name should be approved. `/api/passkeys` follows the current controller convention and names the resource accurately; `/api/auth/passkeys` is another consistent choice. Endpoint paths below use the requested base until that decision is made.

| Method and route | Use | Recommended response/security |
|---|---|---|
| `POST /api/biometrics/passkeys/registration-options` | Start enrollment for the authenticated `UserId`; issue options and a challenge | `200 OK`; require recent authentication/step-up; return protocol options, not server state secrets. |
| `POST /api/biometrics/passkeys/registration-verification` | Verify the client registration response and persist public-key credential | `201 Created`; bind to owner and outstanding challenge; consume challenge atomically; never accept a client biometric-success boolean. |
| `POST /api/biometrics/passkeys/authentication-options` | Start login; optional account hint if discoverable credentials are not used | `200 OK`; anonymous. Avoid account enumeration and rate limit. |
| `POST /api/biometrics/passkeys/authentication-verification` | Verify signed assertion and establish the selected API session/token | `200 OK` on success; generic `401` on invalid/disabled/revoked credential. Consume challenge once. |
| `GET /api/biometrics/passkeys` | List current user's own registered credentials | `200 OK`; return safe metadata only: opaque ID, display name, timestamps, enabled/revoked status. Never return public key or raw protocol blobs. |
| `PATCH /api/biometrics/passkeys/{credentialId}` | Change one credential's enabled state (and optionally display name if approved) | `200 OK` or `204`; authenticated owner only. `enabled=false` is reversible and affects only this credential. A revoked credential cannot be re-enabled. |
| `DELETE /api/biometrics/passkeys/{credentialId}` | Revoke one credential | `204 No Content`; owner-only and idempotent. Treat as revocation/soft deletion so authentication rejects it immediately. |

`credentialId` in the route should be an opaque, URL-safe representation of the WebAuthn credential identifier (or a separate public opaque identifier). It must not accept an arbitrary `UserId`; derive the owner from the authenticated principal. Return `404` for credentials not owned by the caller to avoid an ownership oracle.

For anonymous authentication, decide whether credentials are discoverable (usernameless) or the client supplies an account hint. When a hint is accepted, return indistinguishable options/error behavior for unknown accounts. Verification checks challenge, origin, RP ID hash, signature, credential owner/status, and required user-verification flags before issuing a session. The server must not infer that a biometric modality was used merely because UV succeeded.

## Sessions and account information

| Method and route | Use | Ownership boundary |
|---|---|---|
| `GET /api/sessions` | List this user's revocable server sessions/devices, only if such sessions are modeled | Identity; never list WebAuthn keys as if they were sessions. |
| `DELETE /api/sessions/{sessionId}` | Revoke a selected server session | Identity; independent from disabling/revoking a passkey. |
| `GET /api/account/me` | Return current Identity account/security summary and shared `UserId` | Identity. Profile fields remain UserManagement data. |

Avoid adding session endpoints until token storage, refresh rotation, session expiry, device-label semantics, and logout behavior are decided. The separately proposed passkey endpoints already provide per-credential management.

