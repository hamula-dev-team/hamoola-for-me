---
trigger: glob
globs: "MainWeb/**"
---

# SYSTEM RULES: MainWeb Architecture & Public Gateway Standard

Enforce a **Standalone Public Corporate Website & Web Portal Gateway** architecture across `MainWeb/`, overriding general portal-auth, API-session, and role-guard rules in `02-web-architecture.md`:

1. **Scope, Identity & Architectural Role:**
   - Applies exclusively to `MainWeb/` (automatically triggered on `MainWeb/**`).
   - `MainWeb` is the official corporate website for **Hamoula** and its public web portal gateway.
   - It presents the company's identity, logistics services, workflow overview, contact information, and general public policies.
2. **Exclusive Routing Scope (Web Portals Only):**
   - `MainWeb` routes visitors from the landing interface **exclusively** to two web portals only:
     1. `ShipperWeb` (Shipper Portal — for individual and commercial/enterprise shippers).
     2. `PartnerWeb` (Transport Partner Portal — for transport companies and fleet owners).
3. **Strict Prohibitions & Isolation Boundaries:**
   - **No Mobile App Links:** Do **NOT** include any download links, app store badges, buttons, or redirects to `DriverApp` or `ShipperApp` inside `MainWeb`.
   - **No Authentication or Sessions:** Do **NOT** implement any registration (`Register`), login (`Login`), session management (`user_sessions` / `JWT`), or authenticated backend API calls inside `MainWeb`. All authentication must occur strictly inside each target portal.
   - **Hide Admin Portal:** Do **NOT** include any public link, route, button, or reference to `AdminWeb` inside `MainWeb`.
4. **Environment-Driven Portal URLs:**
   - Target portal URLs (`ShipperWeb` and `PartnerWeb`) must be read strictly from environment variables (`VITE_SHIPPER_WEB_URL` and `VITE_PARTNER_WEB_URL`).
   - Hardcoded portal URLs in source code are strictly prohibited.
5. **Tech Stack, Independence & Localization:**
   - Built with `React + Vite + TypeScript` as a 100% standalone application without relying on any external shared packages or folders (`WebShared` is permanently deprecated; comply with `00-workspace-boundaries.md`).
   - Follow app-local directory hygiene (`src/app/`, `src/features/`, `src/shared/`, strict TypeScript, and no empty placeholder directories).
   - Must support both Arabic (`ar` / `RTL` by default) and English (`en` / `LTR`), with all UI strings externalized in localization files in full compliance with `05-localization-and-rtl.md`.
