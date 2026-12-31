# Financial UX, Permissions, Privacy & Retry Reference

Distilled from **T4 (`PartnerWeb`)** and **T5 (`ShipperWeb`)** production reviews across `Hamoola-Backend`, `Finance`, and `Marketplace`.

## 1. Strict Financial Concept Separation (Zero Double-Counting)
* Keep every financial bucket semantically and visually distinct:
  * **الرصيد المتاح (`AvailableBalance`):** Spendable/withdrawable funds.
  * **الرصيد المحجوز (`HeldBalance`):** Never claim all `HeldBalance` is freight escrow if payout holds also reside there — state clearly that it includes reserved freight escrow and pending payouts (until the backend provides an explicit split).
  * **وديعة الالتزام (`SecurityDepositBalance`):** Separate from available & freight escrow. *(Per `DEC-PROD-023`, never use «الضمان المالي» or «الكفالة التشغيلية» in user-facing UI.)*
  * **ضمان غير محجوز (`SecurityDepositFreeBalance`):** `balance - locked`.
  * **التزامات غير مغطاة على الحساب (طرف مخالف):** `pendingUncoveredClaimsCount`/`Total` in `MySecurityDepositSummaryDto` are **violator-side** obligations — **NEVER** display them as compensations owed to a harmed shipper!
  * **التعويضات المستلمة:** Never deduce approved/uncovered/penalty amounts from a single credit ledger line. Display **only** what the server contract actually proves, and document missing self-service fields honestly.

## 2. Internal Transfers & Ledger Clarity
* Hide mirror double-entry rows so each logical financial event appears **once**.
* Distinguish **internal transfers** (e.g., *«تحويل من المحفظة إلى الضمان»* / *«تحويل من الضمان إلى المحفظة»*) clearly from external inflows (`Top-up`, `Compensation`) — **never** display a `+` green credit styling that implies the user's net worth increased when moving funds between their own buckets!
* Verify exact row counts in ledger, deposit ledger, and compensations tabs automatically in tests.

## 3. Permissions (`403`), Policy Unavailable & Fail-Closed
* **Full `403` (Wallet Access Denied):** Hide **all** balance cards, header action buttons (`Top Up`, `Withdraw`, `PDF`, currency switcher), `My Accounts` strip (`Add`/`Manage`), deposit card, and activity tabs — AND **clear any previously loaded/cached financial state** so stale numbers never remain visible.
* **Partial `403` (Security Deposit Denied Only):** Keep authorized wallet features working; show only the deposit section's restricted state.
* **Frontend Hiding != Security:** Server-side authorization remains mandatory; flag missing role separation as a P0 backend gap.
* **Missing / Inactive Policy (`PolicyUnavailable`):** Never treat missing policy as `Exempt`, never show fake `0` required/gap numbers, and never ask users to deposit an unknown amount.
* **Real Server Mapping:** Always verify backend response semantics — e.g., Finance returns `eligibilityStatus: "Eligible"` with `effectivePolicy.enforcementMode: "Exempt" | "OptionalBadge"`.

## 4. Counterparty Privacy
* Never expose another party's deposit balance, shortfall, deadline, violation, wallet status, or internal block reason.
* On `Marketplace.Awards.ProviderTemporarilyUnavailable`, show only neutral localized copy (*«تعذر إتمام قبول العرض حالياً. يرجى المحاولة لاحقاً أو اختيار عرض آخر.»*).

## 5. Idempotency & Unknown-Outcome Safety
* Generate **one stable `IdempotencyKey` per logical operation**.
* Classify errors strictly: clear the key **only** on `200` success or definitive rejection (`400`, `422`, `403`, `404`, and explicit known `409` domain codes). Keep the key on **`408`, `429`, `5xx`, network failures, and ambiguous `409`**.
* **PayloadHash Parity:** Before excluding any field (e.g., `reason`/notes) from browser persistence, verify the backend's `ComputeRequestHash`. Lock immutable request fields (amount/currency/mode) when resuming an unconfirmed attempt so retries send the exact identical logical payload.
* Never treat a balance refresh alone as proof of success for a pending operation; show a single clear recovery action (*«متابعة العملية»*).
* Never store secrets, balances, tokens, or unnecessary notes in `sessionStorage`, and wipe pending keys on sign-out / account switch.
