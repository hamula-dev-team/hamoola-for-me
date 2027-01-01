---
trigger: always_on
---

# Rule 13: Centralized Session Lifecycle, Connectivity Governance & Non-Blocking Navigation/Exit

This rule applies workspace-wide (`always_on`) across `Hamoola-Backend`, all Web portals (`AdminWeb`, `ShipperWeb`, `PartnerWeb`, `MainWeb`), and all Mobile applications (`DriverApp`, `ShipperApp`) in **Hamoola (`hamoola-for-me`)**. Each project MUST implement these guarantees strictly inside its own isolated codebase (`00-workspace-boundaries.md`).

---

## 1. Zero Blocking Exit & Navigation (`Non-Blocking UI Exit`)

- **Mandatory UI Exit Invariant:** Close (`إغلاق`), Back (`عودة`), Cancel (`إلغاء`), Drawer dismiss, Modal close, `Escape` key, and Mobile system back (`PopScope(canPop: true)`) **MUST NEVER** wait for or fail on an HTTP request.
- Clicking Close/Back or pressing `Escape` closes/navigates **immediately**.
- Any non-critical background cleanup (e.g., releasing a held verification queue lease upon voluntary drawer close) MUST execute best-effort after closing (`fetch(..., { keepalive: true })` on Web; `unawaited(...)` cleanup on Mobile). Backend lease/timeout watchers guarantee server-side consistency if the network request does not reach the server.
- Confirmable state-changing mutations (e.g., Approve, Reject, Save, Submit) still `await` the server response, show localized feedback (`05-localization-and-rtl.md`, `12-toast-notifications.md`), and never lock Exit/Cancel controls on failure.

---

## 2. Strict Failure Separation (`401` Auth vs `Offline/5xx` Network vs `409` Conflict)

- **`401 Unauthorized` (`Common.Auth.Unauthorized`):**
  - Handled centrally inside each client's single HTTP gateway (`httpClient` / `AuthHttpClient`), never duplicated inside individual UI components.
  - Triggers at most **one** Single-Flight token refresh attempt (`refreshPromise` / `_refreshFuture`), protected against concurrent tab rotation via `navigator.locks` (Web) and stale-session overwrite via `sessionGeneration` / `tokenSession`.
  - Never retry `401` indefinitely without obtaining a refreshed token; if a `Multipart`/upload request replays after refresh, clone/rebuild it safely (`FormData.clone()` or rebuild from file path/bytes).
- **`Offline` / `Timeout` / `SocketException` / `502-504`:**
  - **NEVER** clear tokens, log out the user, or trap UI exit controls due to transient network failures or offline state.
  - Display a non-blocking connectivity status indicator, debounce flaky native interface events (500ms on mobile `NWPathMonitor`), pause background polling / SSE streams while offline, and resume automatically on `online` / `AppLifecycleState.resumed`.
- **`409 Conflict` & Business Errors:** Surface localized server feedback without affecting auth state or blocking exit.

---

## 3. Hybrid Refresh Token Contract & Database Governance (`Hamoola-Backend`)

- **Isolated Token Persistence (`10-hybrid-postgresql-efcore-governance.md`):**
  - Store hashed (`SHA-256`) refresh tokens inside module-owned tables (`staff.refresh_tokens` in `StaffDbContext`, `identity.refresh_tokens` in `IdentityDbContext`) with `token_family_id`, `client_platform`, and optional `device_id` so Web and Mobile sessions on the same user never revoke each other unintentionally.
- **Rotation, Reuse Detection & Immediate Revocation:**
  - Every `/refresh` rotates the token (`revoked_at`, `replaced_by_token_id`) and re-reads live actor status, roles, and permissions within a short explicit transaction (`SELECT ... FOR UPDATE` on the refresh token row). Replaying an already-revoked token immediately revokes the entire `token_family_id`.
  - Suspending or terminating an employee/account revokes all active refresh tokens **as a C# write invariant inside the same database transaction** (via the owning module's `Application`/`Infrastructure` handler—e.g., `StaffDbContext` or `IdentityDbContext`—never via general business-logic PL/pgSQL triggers). If revocation must propagate to another module or external system, dispatch it **after transaction commit** or via **Transactional Outbox** (`10-hybrid-postgresql-efcore-governance.md`).
  - Database triggers remain strictly reserved for mechanical infrastructure invariants (such as append-only audit/history immutability), never for account lifecycle or session revocation workflows.
- **Hybrid Transport:**
  - **Web portals:** Store `RefreshToken` in `HttpOnly; SameSite=Lax` path-scoped cookies (`hamoola_staff_rt` on `/api/v1/staff/auth`, `hamoola_identity_rt` on `/api/v1/identity/auth`); never expose raw refresh tokens to browser JS.
  - **Flutter Mobile (`X-Client-Platform: mobile`):** Return/accept `RefreshToken` via JSON for encrypted storage (`flutter_secure_storage` + iOS Keychain fresh-install `has_run_before` wipe guard).
- **Central Configuration (`settings.entries`):** Manage token lifetimes dynamically via `staff.auth.access_token_minutes`, `staff.auth.refresh_token_hours`, `identity.auth.access_token_minutes`, and `identity.auth.refresh_token_days`.

---

## 4. Context-Preserving Session Recovery UX & Cross-Tab Sync

- **Proactive Refresh & Multi-Tab Sync:** Check JWT expiry ahead of requests (`< 60s`) and on Mobile `AppLifecycleState.resumed`; synchronize `TOKEN_REFRESHED` and `SIGNED_OUT` across browser tabs via `BroadcastChannel` (`storage` fallback).
- **Context-Aware Expiry Handling (upon terminal `401` after refresh failure or explicit revocation per Rule 19):**
  - **Authenticated Portal / App Views (`SESSION_REVOKED` / `DEVICE_UNTRUSTED` / terminal `401`):** Keep the current route, drawer, form, and user inputs intact in memory and present the non-dismissible in-app `SessionExpiredReauthModal` / `SessionExpiredReauthSheet` (transitioning internally to `Device OTP` when `DEVICE_UNTRUSTED` / `requiresDeviceOtp`) so the user never loses unsaved work or navigation context.
  - **Account Locked / Banned / Suspended (`403 ACCOUNT_LOCKED` / `PORTAL_SUSPENDED`):** Clear local tokens and navigate to `/security-block` (Mobile) or `/login` (Web).
  - **Explicit Sign-Out:** Redirect cleanly to `/login`.
