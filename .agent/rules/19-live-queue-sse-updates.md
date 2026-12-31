# Rule 19: Live Operational Queue Updates & Unified SSE Governance

This rule applies workspace-wide (`always_on`) across `Hamoola-Backend`, all Web portals (`AdminWeb`, `ShipperWeb`, `PartnerWeb`, `MainWeb`), and future clients whenever a screen needs near-real-time updates.

---

## 1. Channel Selection Matrix (Pick the Simplest Scalable Transport)

* **Regular HTTP (`GET` + manual refresh / focus refetch):** Use for slow-changing catalogs, static settings, lookup lists, and single-button mutation responses (`POST`/`PUT`/`DELETE`).
* **Unified SSE (`text/event-stream; charset=utf-8`):** Default choice for **unidirectional (server -> client)** live operational updates:
  * Admin moderation & review queues (Cargo Suggestions, Safety & DG Review, Verification, Loads, Bids).
  * In-app notification bell counters and status transitions triggered by another actor.
* **WebSockets / SignalR:** Reserve strictly for **bidirectional, sub-second** interactions (live chat, active negotiation rooms, high-frequency driver GPS telemetry). Never introduce SignalR/WebSockets for simple queue refreshes.

---

## 2. Backend Contract Invariants (`Invalidation-Only` & Zero-PII)

* **Invalidation Signals Only:** Never stream full entities, paginated lists, or PII over SSE. Broadcast only a lightweight event (`event: queue_changed`) with:
  * `topic` (e.g., `cargo_suggestions`, `safety_reviews`, `verification`)
  * `reason` (short enum-like code such as `SUBMITTED`, `CLARIFIED`, `WITHDRAWN`, `REVIEWED`)
  * `emittedAtUtc` (ISO-8601 UTC timestamp)
* **Permission Safety:** Clients always refetch actual rows through normal authorized `GET` endpoints so authorization, filtering, and Zero-PII projections stay in a single source of truth.
* **Emit Only After Commit:** Publish SSE events **after** `SaveChangesAsync` / transaction commit succeeds—never before—so clients never refetch stale uncommitted state.
* **Proxy & Resource Hygiene:**
  * Headers: `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`.
  * Emit `: connected\n\n` immediately on subscribe and `: keepalive\n\n` every `20s`.
  * Use bounded in-memory channels (`BoundedChannelFullMode.DropOldest`) and enforce `RateLimitingOptions.SseMaxConcurrentPerStaff` per staff member (`429` + `Retry-After: 5` on overflow).
  * Unsubscribe cleanly in `finally` on disconnect or `OperationCanceledException`.

---

## 3. Horizontal Scaling Readiness (Swap-Safe Abstraction)

* Always hide the transport behind narrow interfaces (`I*RealtimeNotifier` / `I*RealtimeStream`).
* **Single-instance stage:** In-memory `ConcurrentDictionary` + `Channel<T>` broker is approved and zero-dependency (`Rule 07`).
* **Multi-instance stage (2+ API replicas behind a load balancer):** Replace only the broker implementation with **PostgreSQL `LISTEN/NOTIFY`** or **Redis Pub/Sub**. Endpoints, DTOs, and Web clients MUST require zero breaking changes.

---

## 4. Client Stream & UX Rules (`Rule 13` Compatible)

* **One Multiplexed Stream per Browser Profile (Across All Tabs):** Never open a dedicated SSE connection per screen, widget, or duplicate tab (HTTP/1.1 limits ~6 concurrent sockets per origin and Kestrel enforces `SseMaxConcurrentPerStaff`). Use a single ref-counted stream manager per portal using `navigator.locks` leader election + `BroadcastChannel` fan-out, routing events to subscribers by `topic`.
* **Deadlock-Free Leader Lock Teardown:** When a reconnect loop runs inside `navigator.locks.request`, separate `lockController` from `streamController`, **always** wake/resolve any pending backoff timer promise inside `stop()` (never just `clearTimeout`), and keep `reader.cancel()` non-blocking (`void reader.cancel().catch(() => {})`) so an aborted/stalled proxy socket can never trap the leader lock across tabs.
* **Mandatory Vite HMR Disposal:** Any module-level singleton owning sockets, timers, `BroadcastChannel`, or DOM listeners MUST implement `dispose()` and wire `import.meta.hot?.dispose(() => instance.dispose())` so dev HMR edits never leak live SSE connections.
* **Explicit `429 Retry-After` Backoff:** Parse HTTP `429` + `Retry-After` explicitly (minimum `5s` + jitter, capped at `30s`) instead of blind 1s retry loops.
* **Secure Auth Transport:** Never use native `EventSource` with JWTs in URL query strings. Use `fetch` streaming (`Authorization: Bearer ...`) through the portal's single `httpClient` gateway (`consumeAdminSseStream` on `AdminWeb`).
* **Offline & Visibility Discipline:** Pause/abort stream reconnects when `document.hidden`, `navigator.onLine === false`, `pagehide`, or `beforeunload`. Reconnect with exponential backoff + jitter on resume, and trigger a debounced, cooled-down silent refetch on `window.focus` / `visibilitychange`.
* **Non-Disruptive Refresh UX:**
  * If no inline decision form, edit drawer, or modal is actively open, refetch silently in the background.
  * If the reviewer is actively editing a form, **never overwrite or unmount their input**; show a calm inline banner («وصل تحديث جديد — عرض الآن» / "New updates available — Refresh").
* **Graceful Fallback & Bounded HTTP Timeouts:** Keep a manual «تحديث» / "Refresh" control accessible; SSE failures MUST never block navigation, forms, or mutations. All shared JSON request helpers (`requestApiJson` / `requestApiEnvelope`) MUST enforce a default timeout (e.g., `30s`, mapped to `apiUnavailable` on internal timeout) so stalled sockets never leave UI screens stuck on infinite skeletons.

---

## 5. React 19 `StrictMode` & Live Diagnostics Guardrails

* **Single-Flight Auth Bootstrap (Zero `StrictMode` Hangs):** Never pair a one-shot `attemptedRef` early return with a cleanup `cancelled = true` flag inside a `useEffect`. Store the shared `promiseRef` instead and let each mount attach its own `.then(...)` handler so dev `StrictMode` double-mount never leaves `isAuthChecking = true` hanging on `401`.
* **Diagnose Live Transport Before Editing:** Whenever a screen hangs on skeletons or stops responding, inspect DevTools **Console + Network (`pending` / `429` / `401` / duplicate `stream` calls) + `navigator.locks.query()` + active TCP sockets** first—never guess or apply blind edits before verifying whether the client socket pool is starved.
* **Reset Dev Proxy on Leaked Sockets:** After fixing an SSE/proxy leak in dev, restart the Vite dev server and close starved browser tabs so upstream keep-alive sockets held against `Hamoola.API` are released immediately.
