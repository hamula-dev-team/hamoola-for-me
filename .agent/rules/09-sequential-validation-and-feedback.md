---
trigger: always_on
---

# SYSTEM RULES: Sequential Single-Error Validation & Focus-Dismissal UX

This rule applies workspace-wide (`always_on`) across all Web portals (`AdminWeb`, `MainWeb`, `PartnerWeb`, `ShipperWeb`) and Mobile applications (`ShipperApp`, `DriverApp`) in **Hamoola (`hamoola-for-me`)**.

---

## 1. Rule 1 — Action-Event Triggered Only
- Validation alerts and error messages **MUST NOT** appear prematurely on initial screen load, while the user is typing (`onChanged`), or when leaving a field (`onBlur` / `AutovalidateMode`).
- Validation errors must **ONLY** be evaluated and displayed when the user explicitly triggers the primary action button (e.g., Submit, Create Account, Continue, Next, Save).

## 2. Rule 2 — Strict Screen-Order Priority & Single Active Alert (Max 1 Error at a Time)
- When an action button is triggered and one or more fields or prerequisites are missing or invalid:
  - Evaluate all inputs and prerequisites in **strict visual reading order on screen** (top-to-bottom, and right-to-left in `RTL` / left-to-right in `LTR`).
  - Stop evaluation at the **very first** unmet field or prerequisite and display **ONLY ONE validation alert** across the entire screen.
  - **NEVER** display two or more validation alerts simultaneously.
- Smoothly scroll or bring the alerted field/control into view if it is partially or fully outside the visible viewport.

## 3. Rule 3 — Immediate Dismissal Upon Field Focus / Interaction
- The moment the user taps or focuses inside the alerted input field (or interacts with the alerted control, such as tapping a checkbox/toggle or opening a selector), that active validation alert **MUST disappear immediately**.
- Once dismissed upon focus or interaction, the alert must stay hidden while typing and even if the user leaves the field empty or navigates to another field.
- The alert may **ONLY** re-appear if the user explicitly presses the action button again while the requirement remains unmet.

## 4. Rule 4 — Mandatory Retroactive & Future Compliance
- Sequential single-error validation with immediate focus-dismissal is mandatory for **all** forms, wizards, and action-triggered flows across both Web (`React + TypeScript`) and Mobile (`Flutter`).
- Apply this standard to all new screens and update existing screens to comply immediately.
