# Mobile Flutter Reference (`ShipperApp`, `DriverApp` & Future Apps)

> **Scope Note:** `DriverApp` and `ShipperApp` are frozen at baseline unless explicitly unfrozen. Apply this reference whenever planning or editing current or future Flutter apps.

Read alongside [`DESIGN_GUIDELINES.md`](../../../../DESIGN_GUIDELINES.md) (tokens/brand/themes) and [`03-mobile-architecture.md`](../../../rules/03-mobile-architecture.md) (architecture/SQLite/`maplibre_gl`).

## 1. Ergonomics, Touch & Adaptive Layouts
* **Hit Targets & Thumb Reach:** Minimum **`>= 52px`** touch targets for primary actions and list rows; place critical confirmation CTAs inside reachable bottom zones (`SafeArea`).
* **Cab Legibility (`DriverApp`):** High contrast, minimal text density, large `tabular-nums` values, sunlight-readable states (`DESIGN_GUIDELINES.md` §2). Never display price, commission, wallet, bank, or payout data to `FleetDriver`.
* **Responsive & Dynamic Text Scaling:** Wrap forms and scrollable content in keyboard-aware scrollables (`MediaQuery.viewInsets`) using `LayoutBuilder`, `Expanded`/`Flexible`/`Wrap`. Verify zero `RenderFlex` overflow at `320px` width and dynamic text scale **`1.5x–2.0x`**.

## 2. Directionality, Forms & Feedback
* **RTL/LTR Strictness (`05-localization-and-rtl.md`):** Use `EdgeInsetsDirectional`, `AlignmentDirectional`, `BorderRadiusDirectional`, `PositionedDirectional`, and `matchTextDirection: true` on directional icons.
* **Form Ergonomics:** Set matching `keyboardType`, `textInputAction`, focus traversal/dismissal, and `Rule 09` sequential single-error validation (no `AutovalidateMode` shouting while typing).
* **Non-Blocking Exit & Offline (`Rule 13`):** `PopScope(canPop: true)` and back buttons never wait on HTTP requests. Surface transient results via direction-aware `SnackBar` using theme extension tokens — never duplicate a banner above an empty state.
* **Purposeful Haptics:** Optional subtle haptic confirmation only on meaningful completed actions; never rely on haptics alone or trigger on every tap.

## 3. States & Local Persistence
* Map all states explicitly: `Loading`, `Empty`, `Success`, `Error`, `Offline` (local SQLite draft/queue safety), `Permission Denied`, and `Unknown Outcome` (for network-interrupted financial/milestone submits).
* Reuse `lib/core/` and `lib/shared/` locally inside each app (zero cross-app sharing).
