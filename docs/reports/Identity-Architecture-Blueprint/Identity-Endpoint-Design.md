# Identity Endpoint Design

**Review date:** 2026-11-19  
**Status:** Proposed HTTP contract; routes need approval before implementation.

## Existing API convention

The current controller uses `[Route("api/[controller]")]`; `AuthController` therefore follows the `/api/auth` family and exposes POST registration/login actions. The host uses MVC controllers and `MapControllers()`. There is no API version prefix in the inspected code. Keep `/api` and POST for operations that create or consume credentials/challenges. Use explicit route templates where a multiword resource is needed; document any new naming exception.

The existing `/api/auth/register` and `/api/auth/login` cannot be treated as a stable working contract until `IAuthService`, `AuthService`, DTOs, and controller calls are aligned. The following route proposal preserves the current auth family while separating workflows.

## Registration and authentication groups

| Method and route | Use | Recommended response/security |
|---|---|---|
| `POST /api/registration` | Begin registration and issue/send OTP | `202 Accepted`; response is generic enough not to disclose whether a phone is already registered. Rate limit and resend policy required. |
| `POST /api/registration/otp-verification` | Verify OTP and create a short-lived registration handle | `200 OK`; challenge is single-use, attempt-limited, and bound to normalized phone and registration state. |
| `POST /api/registration/completion` | Complete credentials/account creation and initiate profile provisioning | `201 Created` after the chosen consistency contract; do not return a profile owned by UserManagement from Identity. |
| `POST /api/auth/login` | Password login | `200 OK` with selected session/token response; `401` on generic credential failure. Apply lockout and throttling. |
| `POST /api/auth/refresh` | Rotate a refresh token, if refresh-token sessions are approved | `200 OK`; one-time rotation and reuse detection. Do not add without server-side lifecycle design. |
| `POST /api/auth/logout` | Revoke the current refresh/session credential, if supported | `204 No Content`; idempotent. |

Identity registration should hand `UserId` and the approved profile-creation command to a UserManagement contract. The modules need an idempotent retry/repair policy; they must not share profile entities or database navigation properties.

## Password management

| Method and route | Use | Recommended response/security |
|---|---|---|
| `POST /api/password/forgot` | Request reset instructions | `202 Accepted` with the same response regardless of account existence. Apply throttling. |
| `POST /api/password/reset` | Reset with a short-lived, one-time recovery token | `204 No Content`; invalidate outstanding sessions as policy requires. |
| `POST /api/password/change` | Change while authenticated, with current credential/step-up verification | `204 No Content`; consider revoking other sessions. |

Password recovery channel and verification policy are open decisions. Do not expose whether a phone or account exists.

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

