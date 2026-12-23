---
trigger: glob
globs: "**/MainWeb/**"
---

# SYSTEM RULES: MainWeb Architecture & Public Gateway Standard

Enforce a **Standalone Public Corporate Website & Web Portal Gateway** architecture across `MainWeb/`, overriding authenticated-portal, session, and role-guard rules in `02-web-architecture.md`:

1. **Scope, Identity & Architectural Role:**
   - Applies exclusively to `MainWeb/`.
   - `MainWeb` is the official corporate website for **Hamoola** and its public web portal gateway (company identity, logistics services, workflow overview, contact information, and public policies).
2. **Exclusive Routing Scope (Web Portals Only):**
   - Route visitors from the landing interface **exclusively** to two web portals:
     1. `ShipperWeb` (individual & commercial shippers).
     2. `PartnerWeb` (transport companies & fleet owners).
3. **Strict Prohibitions & Isolation Boundaries:**
   - **No Mobile App Links:** Do **NOT** include download links, app store badges, buttons, or redirects to `DriverApp` or `ShipperApp` inside `MainWeb`.
   - **No Authentication or Sessions:** Do **NOT** implement registration (`Register`), login (`Login`), sessions (`JWT`), or authenticated backend API calls inside `MainWeb`. All authentication happens inside each target portal.
   - **Hide Admin Portal:** Do **NOT** include any public link, route, button, or reference to `AdminWeb` inside `MainWeb`.
4. **Environment-Driven Portal URLs:**
   - Read target portal URLs strictly from environment variables (`VITE_SHIPPER_WEB_URL`, `VITE_PARTNER_WEB_URL`); hardcoded portal URLs are strictly prohibited.
5. **Tech Stack, Independence & Localization:**
   - Standalone `React + Vite + TypeScript` app complying with `00-workspace-boundaries.md` (`src/app/`, `src/features/`, `src/shared/`), `DESIGN_GUIDELINES.md`, and `05-localization-and-rtl.md` (`ar`/`RTL` default + `en`/`LTR`).
