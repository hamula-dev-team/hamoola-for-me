---
trigger: glob
globs: "**/AdminWeb/**/*, **/MainWeb/**/*, **/PartnerWeb/**/*, **/ShipperWeb/**/*, **/DriverApp/**/*.dart, **/ShipperApp/**/*.dart"
---

# SYSTEM RULES: Sequential Single-Error Validation & Focus-Dismissal UX

This rule applies across all Web portals (`AdminWeb`, `MainWeb`, `PartnerWeb`, `ShipperWeb`) and Mobile applications (`ShipperApp`, `DriverApp`) in **Hamoola (`hamoola-for-me`)**.

---

## 1. Action-Event Triggered Only

- Validation alerts **MUST NOT** appear prematurely on initial load, while typing (`onChanged`), or on blur (`onBlur` / `AutovalidateMode`).
- Evaluate and display client validation errors **ONLY** when the user triggers the primary action button (Submit, Create Account, Continue, Next, Save).

## 2. Strict Visual-Order Priority & Single Active Alert (Max 1 Error)

- On action submit when one or more fields/prerequisites are invalid:
  - Evaluate inputs in **strict visual reading order** (top-to-bottom, `RTL` right-to-left / `LTR` left-to-right).
  - Stop at the **first** unmet field or prerequisite and show **ONLY ONE inline validation alert** across the entire screen/form.
  - Never move client-side form validation errors into auto-dismissing toasts/SnackBars (`12-toast-notifications.md`), and never show two validation alerts simultaneously.
- Smoothly scroll the alerted field into view if it is outside the visible viewport.

## 3. Immediate Dismissal Upon Field Focus / Interaction

- The moment the user focuses or interacts with the alerted control (taps input, toggles checkbox, opens selector), that validation alert **MUST disappear immediately**.
- Once dismissed, it stays hidden while typing or moving to other fields, and may **ONLY** reappear if the user presses the action button again while invalid.

## 4. Mandatory Compliance

- Enforce sequential single-error validation with immediate focus-dismissal on all new forms, wizards, and action flows, and update any non-compliant existing form touched during maintenance.
