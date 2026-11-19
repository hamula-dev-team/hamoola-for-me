# Identity Implementation Roadmap

**Review date:** 2026-11-19  
**Status:** Sequencing proposal only. Do not begin until the architecture is approved.

Each phase is scoped to produce a reviewable result and its own verification gate. Later phases can be scheduled independently once their prerequisites are accepted. The test activities below are recommendations for future implementation; none were run or added for this blueprint.

## Phase 0 — Approve boundaries and security policy

**Work:** Decide account/profile ownership, registration handoff, passkey implementation choice, RP ID/origins, user-verification policy, route base, discovery mode, challenge storage/TTL, recovery, sessions, attestation/metadata, and retention.

**Verification gate:** An approved ADR/decision list names owners and accepted defaults. No project or source changes yet.

## Phase 1 — Align the current contracts

**Work:** Reconcile registration/login request and response DTOs, `IAuthService`, `AuthService`, `AuthController`, and the Identity account adapter. Decide whether the registration-session abstraction is needed and implement/register a single coherent flow. Move `ApplicationUser` to the Identity infrastructure subfolder and keep it profile-free.

**Verification gate:** Identity compiles; unit tests cover contract paths and validation; controller tests verify status/response mapping. No schema change unless required by an approved contract.

## Phase 2 — Establish UserManagement handoff

**Work:** Coordinate movement of AccountType/profile subtype ownership to UserManagement. Define the idempotent profile-creation contract using shared `UserId`; keep module references and entities separate. Decide registration partial-failure retry/reconciliation behavior.

**Verification gate:** Contract tests prove repeated profile-create commands are safe and Identity can complete/repair registration without directly depending on UserManagement persistence.

## Phase 3 — Make persistence and migrations consistent

**Work:** Move the DbContext, configurations, and migration folder under `Infrastructure/Persistence`. Finalize OTP/session model decisions; add the passkey credential model/configuration and selected challenge-store mapping only after schema decisions are approved. Generate a forward migration from the final model; inspect actual database migration state before rollout.

**Verification gate:** EF model/migration snapshot agree; migration can be applied to a disposable database and rolled forward under the deployment process; uniqueness and cascade/revocation constraints are checked. Do not rewrite applied migration history.

## Phase 4 — Complete password, OTP, and session foundations

**Work:** Implement the approved OTP delivery/attempt/expiry lifecycle, password login/recovery/change, token/session issuance and revocation, and phone canonicalization/uniqueness. Add only the Session model/API if server-side session listing/revocation is approved.

**Verification gate:** Automated tests cover generic account responses, lockout/throttling, one-time OTP/recovery use, refresh rotation/reuse, logout, and cross-account session isolation.

## Phase 5 — Add server-side passkey ceremonies

**Work:** Add Application use cases and protocol-neutral DTOs, `PasskeyCredential`, `PasskeysController`, challenge storage, and an Infrastructure verifier adapter using the approved .NET 10 option. Implement owner-bound enrollment, assertion verification, one-use challenges, explicit origin/RP policy, per-credential enable/disable/revoke, and audit-safe logging.

**Verification gate:** Positive/negative WebAuthn ceremony tests validate challenge expiry/replay, origin/RP mismatch, signature mismatch, credential substitution, user-verification policy, disabled/revoked credentials, and concurrent challenge consumption. Review logs and responses for secrets.

## Phase 6 — Add clients separately

**Work:** When source repositories are available, implement a web client using browser WebAuthn and a Flutter mobile client using approved platform passkey APIs. Add the optional `local_auth` local-unlock flow separately only if product approves it; protect stored sessions using platform secure storage and never submit its result as API proof.

**Verification gate:** Run browser/platform compatibility checks on the supported matrix; test cancel, unavailable authenticator, fallback, cross-device/synced passkey, origin association, and lost-device flows. Confirm minimum OS/browser versions from actual client packages.

## Phase 7 — Rollout and operations

**Work:** Roll out password fallback and passkey enrollment together; document recovery/support procedures; add privacy-minimized metrics for ceremony failures, revocations, counter risk signals, and client/platform distribution. Review dependency/security updates and migration backup/restore.

**Verification gate:** Staging pilot on real supported clients, recovery drill, credential revocation drill, database restore test, security review sign-off, and monitored gradual production enablement.

## Critical path and coordination

```mermaid
flowchart TD
    P0[0. Approve boundaries and policy] --> P1[1. Align contracts]
    P1 --> P2[2. UserManagement handoff]
    P1 --> P3[3. Persistence and migrations]
    P2 --> P4[4. Password, OTP, sessions]
    P3 --> P5[5. Server passkeys]
    P4 --> P5
    P5 --> P6[6. Web and Flutter clients]
    P6 --> P7[7. Rollout and operations]
```

UserManagement coordination is required before removing account-type/profile data from Identity and before production registration creates both modules' records. Client work can proceed in parallel only after RP ID, API JSON contract, and recovery/session behavior are stable.
