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
   - Frontend and mobile apps communicate with `Hamoola-Backend` strictly via documented HTTP contracts (`ApiResponse<T>`, structured error codes, and optimistic concurrency tokens such as `rowVersion` / `ETag` / `ExpectedEditVersion`).
3. **Portal & Role Separation:**
   - Keep portal-specific views, routes, and permissions strictly scoped to the target application (e.g., never leak admin management views into `PartnerWeb` or `ShipperWeb`).
4. **Module Ownership & Team Boundaries (`Shehab` & `Mustafa`):**
   - Respect functional ownership inside the `Hamoola-Backend` Modular Monolith:
     - **Shehab's Domain:** `Identity` (`identity`, including `arab_nationalities`), `Staff` (`staff` — employees, departments, roles, permissions, dependencies, admin audit logs, and auth/OTP/verification-queue settings), `Profiles` (`profiles`), `Verification` (`verification`), and related security gates.
     - **Mustafa's Domain:** Full Shipment Lifecycle (`PH01–PH09`), `TransportRequests`, `Marketplace`, `Execution`, `Finance` (`Escrow`/Wallets/Settlements), and `Administration` (`administration.*` operational catalogs such as `truck_types`, `body_types`, `countries`/`cities`, `currencies`, and shipment/bidding policies).
5. **Independent Critical Review:**
   - Think critically as a senior engineering partner; proactively identify architectural flaws, concurrency/security risks, merge conflicts, or unnecessary complexity (`Over-engineering`), and never agree silently to broken or risky assumptions.
6. **Continuous Learning & Balanced Rules:**
   - Workspace rules are living standards. Whenever a superior engineering pattern or recurring pitfall is discovered, explain the rationale concisely and propose updating the relevant rule/guideline with user approval—without introducing artificial bloat.
7. **Cross-Team Alignment & Zero-Assumption Protocol (`Shehab <-> Mustafa`):**
   - Before writing code or inventing names for **any shared or cross-cutting boundary**—including PostgreSQL schemas/tables/columns/`CHECK` values, `JWT Claims`, role/permission string values (`HamoolaActorRoles`), `Hamoola.BuildingBlocks` contracts, `Application/Contracts/` interfaces, HTTP route prefixes, `appsettings`/`UserSecrets` keys, `Program.cs` middleware ordering, or integration event payloads—verify the exact agreed contract or ask the user to coordinate with Mustafa first.
