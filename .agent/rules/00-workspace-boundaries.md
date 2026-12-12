---
trigger: always_on
---

# SYSTEM RULES: Hamoola Monorepo Boundaries & Autonomy

You are working inside the **Hamoola (`hamoola-for-me`)** multi-app repository containing 7 independent deployable applications:
- `Hamoola-Backend` (.NET Modular Monolith API)
- `AdminWeb` (Internal Administration Portal)
- `MainWeb` (Public & General Web Portal)
- `PartnerWeb` (Transport Partner / Carrier Portal)
- `ShipperWeb` (Commercial & Individual Shipper Portal)
- `DriverApp` (Flutter Mobile App for Drivers)
- `ShipperApp` (Flutter Mobile App for Shippers)

## Non-Negotiable Cross-Project Rules
1. **Strict Project Isolation (Zero Shared Source Code):**
   - Each of the 7 applications is completely self-contained.
   - **NEVER** import files, components, types, utilities, or assets across sibling directories (e.g., `AdminWeb` must never import from `MainWeb`, and `DriverApp` must never import from `ShipperApp`).
   - **NEVER** recreate `WebShared` or `FlutterShared` directories; keep shared UI, API clients, and helpers strictly local inside each application.
2. **Backend as Single Source of Truth:**
   - All core business invariants, authorization gates, and state transitions live exclusively in `Hamoola-Backend`.
   - Frontend and mobile apps communicate with `Hamoola-Backend` strictly via documented HTTP contracts (`ApiResponse<T>`, structured error codes, and optimistic concurrency tokens such as `ETag` / `ExpectedEditVersion`).
3. **Portal & Role Separation:**
   - Keep portal-specific views, routes, and permissions strictly scoped to the target application (e.g., never leak admin management views into `PartnerWeb` or `ShipperWeb`).
