---
trigger: always_on
---

# SYSTEM RULES: System-Wide Real-Time Sync, Instant Token Revocation & Non-Destructive Re-Auth (Rule 19)

This rule governs **all modules, portals, and mobile apps** in `hamoola-for-me` (`Hamoola-Backend`, `AdminWeb`, `ShipperWeb`, `PartnerWeb`, `DriverApp`, `ShipperApp`) whenever handling authentication, JWT validation, session/device revocation, real-time events, Outbox messaging, or `401`/`403` UI flows.

---

## 1. PostgreSQL 18 & Transactional Outbox Governance
* **Account Security Version (`token_version`):**
  * `identity.users` and `staff.employees` MUST maintain `token_version bigint NOT NULL DEFAULT 1` (`CHECK (token_version >= 1)`).
  * Atomically increment `token_version = token_version + 1` in the same transaction on any account-wide security event (lock/ban/suspend/delete, password change/reset, revoke-all sessions/devices, or critical staff RBAC revocation).
* **Deterministic Covering Partial Indexes:**
  * Never use non-immutable functions (`NOW()`, `clock_timestamp()`) in partial index `WHERE` predicates. Use `WHERE revoked_at IS NULL` with `INCLUDE (...)` covering columns, and always repeat `revoked_at IS NULL` explicitly in C# queries so PostgreSQL uses `Index-Only Scan`.
* **ID Generation (`UUIDv7`):**
  * Generate primary keys for `outbox_messages`, `refresh_tokens`, and `trusted_devices` in `.NET 10` via `Guid.CreateVersion7()` (with `.ValueGeneratedNever()` in EF Core), keeping `DEFAULT uuidv7()` in PostgreSQL 18 only as a fallback for direct SQL inserts.
* **Outbox + `pg_notify` Wakeup Topology & Deduplication:**
  * Keep `outbox_messages` isolated per module schema (`identity.outbox_messages`, `staff.outbox_messages`, `finance.outbox_messages`, `transport_requests.outbox_messages`), using one shared `pg_notify('hamoola_outbox_wakeup', '<module>')` wakeup hint fired after `COMMIT`.
  * The single shared `ChannelListener` MUST use a **Direct** non-pooled PostgreSQL connection (`Pooling=false; KeepAlive=30`, never Neon `-pooler`), handle `Scale-to-Zero` reconnects with `WaitAsync(pollInterval)` (Hybrid Push + `FOR UPDATE SKIP LOCKED` Fallback Poll).
  * To prevent duplicate SignalR delivery, either wake the Outbox dispatcher via an in-process `Channel<T>` immediately after `CommitAsync()` (single delivery path) or atomically reserve the row with `lease_token` before `In-Process` dispatch, backed by client-side `eventId` deduplication.

---

## 2. Backend (`.NET 10` / `Hamoola-Backend`) Enforcement
* **Mandatory `OnTokenValidated` Security Check, Atomic `token_version` & Post-Commit Cache Invalidation:**
  * Every operational JWT (`access` / `admin_access`) MUST carry `token_version`, `token_family_id`, and `trusted_device_id` (when device-bound).
  * `JwtBearerEvents.OnTokenValidated` MUST validate user status/`token_version` (`identity.users`: `global_status`, `locked_until`; `staff.employees`: `employment_status`, `locked_until`), active `token_family_id`, and non-revoked/non-expired `trusted_device_id` through `IRealtimeTokenSecurityCache` (`IMemoryCache` + per-key `SemaphoreSlim` + `SizeLimit` + short L1 TTL of 15–30s).
  * When incrementing `token_version` with `ExecuteUpdateAsync` inside `BeginTransactionAsync()`, do NOT mix tracked entities for the same table in the same `DbContext` before `SaveChangesAsync()` (use `AsNoTracking()`).
  * Every security mutation (logout, `logout-others`, device removal, password change/reset, status/RBAC change) MUST evict affected cache keys **only after `CommitAsync()`** and revoke/abort active SignalR connections.
* **Machine-Readable `401` / `403` Error Contract (Zero Generic Auth Failures):**
  * Pass exact machine codes via `HttpContext.Items` to `OnChallenge` / `OnForbidden` inside `ApiResponse.Fail`:
    * `401 TOKEN_EXPIRED`: Natural JWT expiry (client silently refreshes).
    * `401 SESSION_REVOKED`: Explicit session/token-version revocation (client opens in-app password re-auth).
    * `403 DEVICE_UNTRUSTED`: Trusted device revoked or expired (client opens in-app re-auth -> internal `Device OTP` step).
    * `403 ACCOUNT_LOCKED` / `PORTAL_SUSPENDED`: Account or portal locked/banned/suspended/deleted (client clears tokens and navigates to `/security-block` or `/login`).
    * `403 PERMISSION_DENIED`: Authenticated staff/user missing a specific permission (client syncs `/me` and shows polite denial without logging out).
* **Policy-Isolated SignalR Hubs & Zero-Trust Connection Registry:**
  * Separate `/hubs/admin-events` (`AdminEventsHub`, `PolicyAdminStaff`) from `/hubs/portal-events` (`PortalEventsHub`, `PolicyExternalUser`). Never share a single Hub across Admin and External portals.
  * Read `?access_token` in `OnMessageReceived` **strictly** for `/hubs` paths.
  * Modules MUST publish real-time events via `IRealtimeEventPublisher` in `Hamoola.BuildingBlocks` (SignalR-agnostic) using the unified thin `SystemEventEnvelope` (`eventId`, `eventType`, `entity`, `entityId`, `revision`, `occurredAtUtc`, `correlationId`, `payload` without PII).
  * `IRealtimeHubConnectionRegistry` MUST register connections, re-verify token validity after registration (closing handshake `TOCTOU` races), clean up atomically in `OnDisconnectedAsync`, and call `Context.Abort()` immediately on security revocation.
* **Refresh Token Integrity:**
  * `RotateAsync` MUST reject expired/revoked `TrustedDevice` records (`DEVICE_UNTRUSTED`).
  * `RevokeOtherDevicesSessionsAsync` MUST exclude `currentTokenFamilyId`, fail-safe reject if all current identifiers are missing, and explicitly handle SQL `NULL` (`x.TrustedDeviceId == null || x.TrustedDeviceId != ...`).
  * **One Active Session Per Device+Portal:** `identity.refresh_tokens` MUST enforce at most 1 active session (`revoked_at IS NULL`) per `(user_id, portal_account_id, trusted_device_id)` and per `(user_id, portal_account_id, device_id)` (when `trusted_device_id IS NULL`) via partial unique indexes (`uq_identity_refresh_tokens_one_active_per_trusted_device`, `uq_identity_refresh_tokens_one_active_per_untrusted_device`). `CreateWithCapAsync` MUST acquire `pg_advisory_xact_lock`, revoke prior active sessions for the same device+portal (`DEVICE_SESSION_REPLACED`), and callers MUST evict cache & abort replaced SignalR families post-commit.

---

## 3. Web Portals (`AdminWeb`, `ShipperWeb`, `PartnerWeb`)
* **Unified HTTP Transport & `401`/`403` Handling:**
  * All API calls MUST go through the portal's single unified HTTP transport (`Single-Flight` proactive/reactive refresh via `isAccessTokenExpiringSoon` + `navigator.locks`). Never leave secondary fetch wrappers that swallow `401` without triggering `notifyTerminalUnauthorized()`.
  * Never drop the session on transient `network_error` or `5xx`.
  * On `403`, NEVER loop `/refresh`; sync `/staff/auth/me` (or `/identity/auth/me`) once. Break `SSE`/`SignalR` reconnect loops immediately on `401` or `403`.
* **Cross-Tab Sync & `RealtimeBus`:**
  * Wrap `@microsoft/signalr` behind `RealtimeBus` + `BroadcastChannel` + `navigator.locks` (`accessTokenFactory` lock / leader coordination).
  * `signOut` MUST use `keepalive: true` before broadcasting `SIGNED_OUT`. Completing `SessionExpiredReauthModal` in one tab MUST auto-close it in all sibling tabs via `TOKEN_REFRESHED`.
* **Non-Destructive `Re-Auth` & `isDirty`-Aware Updates:**
  * Wire `useActiveWorkScope` inside shared `Drawer` / `Modal` / `FormDialog` primitives and `isDirty` inline forms (plus `beforeunload`).
  * Suppress `Rule 12` error Toasts (`reauthSuppressed` + `ToastProvider` guard) whenever `SessionExpiredReauthModal` is active.
  * Live `SystemEventEnvelope` updates MUST coalesce and refresh only clean (`!isDirty`) views silently; when `isDirty === true`, preserve user input and show a non-destructive reload banner.

---

## 4. Mobile Apps (`ShipperApp`, `DriverApp`)
* **Real-Time Foreground + Unconditional Resume Sync:**
  * Connect to `/hubs/portal-events` using `signalr_hub` (subject to `Rule 07` approval) with dynamic `accessTokenFactory` and a custom `IRetryPolicy` that returns `null` immediately on `401`/`403`.
  * On `AppLifecycleState.resumed`, ALWAYS run a `Single-Flight` throttled `Ping` + lightweight `GET /api/v1/identity/auth/me` sync regardless of `hasActiveWork` or remaining local token TTL.
* **Unified `AuthHttpClient` Decorator & Pending Request Safety:**
  * Never bypass `AuthHttpClient` with raw `http.Client()` or manual token headers.
  * Compose `AuthHttpClient(inner: TimeoutClient)` so HTTP timeouts apply per network attempt only and NEVER time out pending requests waiting on user input inside `SessionExpiredReauthSheet`.
  * Intercept `401` (`TOKEN_EXPIRED` vs `SESSION_REVOKED`) and `403` (`DEVICE_UNTRUSTED` vs `ACCOUNT_LOCKED` -> `/security-block` in **both** `DriverApp` and `ShipperApp`).
* **Non-Dismissible `SessionExpiredReauthSheet` & Dialog Suppression:**
  * Enforce `isDismissible: false`, `enableDrag: false`, `PopScope(canPop: _canDismiss)`, single-instance lock, and automatic internal transition to `Device OTP` when `DEVICE_UNTRUSTED` / `requiresDeviceOtp` occurs.
  * On explicit "Sign Out", complete the `Completer` cleanly so queued requests abort without triggering `Rule 17` error dialogs.
  * Suppress `Rule 17` dialogs (`show*SystemErrorDialog`, `show*OfflineDialog`, `show*DataFetchErrorDialog`) whenever `reauthRequired` or `SecurityBlock` is active.

---

## 5. Mandatory Verification Gate Before Handoff
Any agent modifying auth/token validation, `SignalR`/`Outbox`, HTTP clients, `Drawer`/`Modal` forms, or lifecycle handlers MUST verify before handoff:
* **Backend (`L1/L2`):** Immediate `401 SESSION_REVOKED` / `403 DEVICE_UNTRUSTED` on a 1-minute-old `AccessToken` right after `logout-others` or `DELETE /devices/{id}` (never waiting 60m), and safe `RevokeOtherDevicesSessionsAsync` with/without `X-Device-Id`.
* **Web (`L1/L2`):** `isDirty` form preserved under `SessionExpiredReauthModal`, cross-tab modal auto-close, and zero infinite `403` reconnect loops.
* **Mobile (when unfrozen):** Non-dismissible `SessionExpiredReauthSheet` appears within `< 2s` (or immediately on `resumed`) with zero overlapping `Rule 17` dialogs, transitions internally to `Device OTP` on device removal, and silently refreshes `ManageDevicesScreen` on `promote-primary`.
