---
name: hamoola-ui-design-system
description: >-
  Canonical Product Design & UX playbook for all Hamoola platforms (AdminWeb,
  ShipperWeb, PartnerWeb, MainWeb, ShipperApp, DriverApp, and future apps).
  Read BEFORE planning, designing, implementing, editing, or reviewing any UI,
  card, modal, table, form, flow, copy, state, or visual QA package. Do NOT
  load detailed references for standalone Backend/SQL-only tasks.
---

# Hamoola Product Design & UX Playbook (`hamoola-ui-design-system`)

This skill governs **Product Design, Visual Hierarchy, Usability, Accessibility, Financial UX, Copy, and Visual QA** across every Hamoola web portal and mobile app. It builds on proven principles from **IBM Carbon, USWDS, Nielsen Norman Group, GOV.UK Design System, and W3C WCAG 2.2 AA**, adapted to heavy-haul freight operations.

> **Single Sources of Truth (Never Duplicate Here):**
> * Colors, portal accents, Tailwind `@theme inline` tokens, `Cairo` font, `PH01–PH09`, logo & media rules: [`DESIGN_GUIDELINES.md`](../../../DESIGN_GUIDELINES.md)
> * React/Flutter engineering, modularity, SOLID, and performance budgets: [`FRONTEND_DESIGN_GUIDELINES.md`](../../../FRONTEND_DESIGN_GUIDELINES.md)
> * Enforcement rules: `05-localization-and-rtl.md`, `08-icons-and-responsive-ui.md`, `09-sequential-validation-and-feedback.md`, `11-ui-design-standards.md`, `12-toast-notifications.md`, `13-session-connectivity-and-nonblocking-ui.md`, `16-keyboard-shortcuts.md`.

---

## 1. On-Demand Reference Routing (Load Only What You Need)

* **Web Portals (`AdminWeb`, `ShipperWeb`, `PartnerWeb`, `MainWeb`):** Read [`references/web-portals.md`](./references/web-portals.md)
* **Mobile Apps (`ShipperApp`, `DriverApp`, future Flutter apps):** Read [`references/mobile-flutter.md`](./references/mobile-flutter.md)
* **Wallets, Deposits, Compensations, Permissions, Privacy & Retries:** Read [`references/financial-and-privacy-ux.md`](./references/financial-and-privacy-ux.md)
* **Arabic/English Microcopy, Tone & Canonical Glossary:** Read [`references/ux-writing-glossary.md`](./references/ux-writing-glossary.md)
* **Playwright/Browser Visual QA, Screenshots & Verification Tiers:** Read [`references/visual-qa-checklist.md`](./references/visual-qa-checklist.md)

---

## 2. Core Product Design & Usability Principles

1. **First-Glance Clarity (5-Second Rule):** Every screen must communicate its **current status**, **single most important datum**, and **primary action** at a glance without reading paragraphs.
2. **One Primary Action per Decision Context:** Avoid competing bright buttons, duplicate CTAs inside both header and alert banner, or redundant confirmation prompts.
3. **Cards Earn Their Existence:** Use independent cards only when an item represents a distinct value + state + action. Never wrap every isolated datum into its own box; use **lists or unified tables** for comparisons, history, and ledgers.
4. **Quiet Healthy States & Progressive Disclosure (NN/g, GOV.UK):** Healthy, exempt, or normal states stay visually calm (compact strip or subtle badge). Surface secondary policy details, history, and advanced filters on demand via tabs, expandable sections, `CenteredModal`, or dedicated pages — never dumping everything upfront.
5. **User Flows & Context Preservation:** Before coding a screen, trace Goal -> Entry -> Decision -> Feedback -> Recovery/Back. Preserve search filters, scroll context, draft edits, and `?focus=...&returnTo=...` links when navigating across screens.
6. **Zero Jargon & Honest Copy (GOV.UK):** Buttons name the **action and outcome**. Never leak API paths, enum codes, role constants, server internals, or idempotency jargon into user copy. Cut repeated headings and filler subtitles.
7. **Reuse Before Creating (IBM Carbon):** Check local `src/shared/` (Web) or `lib/shared/` + `lib/core/` (Mobile) first. Keep all 7 apps strictly isolated (zero cross-app imports).
8. **Semantic Color Differentiation, Uniform Card Borders & Purposeful Motion:** Assign domain-consistent tones (`danger`, `gold`, `warning`, `obsidian`, `bronze`/`copper`, `success`, `info`, `primary`) across `.icon-chip`, buttons, and badges per [`DESIGN_GUIDELINES.md` §14](../../../DESIGN_GUIDELINES.md) — never use thick one-sided colored stripes (`.card-stripe-*` / `border-inline-start`) on cards; keep uniform 4-sided `1px` card borders. Keep motion functional (`150–280ms`, `prefers-reduced-motion` safe) to clarify state changes and transitions — never decorative or blocking. Cover **`Hover`, `Focus`, `Pressed`, `Loading`, `Disabled`, `Success`, `Error`** on every interactive control.
9. **Honest Async & Financial Safety:** Never render optimistic success or fake balance updates before server confirmation. Cover all critical screen states: **`Loading`, `Empty`, `Success`, `Error`, `Offline`, `Permission Denied (403)`, `Policy Unavailable (Fail-Closed)`, and `Unknown Outcome`**.
10. **WCAG 2.2 AA & Bilingual Symmetry (W3C, USWDS):** Meet `>= 4.5:1` text contrast in both Light (default) and Dark modes, visible keyboard focus rings, logical labels (`htmlFor`, `aria-label`, `aria-live`), `>= 44px` Web / `>= 52px` Mobile hit targets, `RTL`/`LTR` logical properties (`ms-`/`me-`/`start-`/`end-`), and `dir="ltr"` + `tabular-nums` for numbers, currencies, codes, and timestamps.

---

## 3. Compact Pre-Delivery Checklist

* [ ] Screen status, top datum, and single primary CTA are obvious in 5 seconds; healthy/exempt states remain calm.
* [ ] Zero hardcoded UI colors or strings; canonical Arabic/English glossary respected (`references/ux-writing-glossary.md`).
* [ ] Zero duplicate CTAs, zero leaked codes/tech jargon, zero fake/assumed financial numbers.
* [ ] All applicable states verified: `Loading`, `Empty`, `Success`, `Error`, `Offline`, `403` (data + actions hidden!), `PolicyUnavailable`, `UnknownOutcome`.
* [ ] Dual theme (Light **and** verified Dark), `AR (RTL)` & `EN (LTR)`, keyboard/focus restoration, and viewports (`1440px`, `390px`, `320px`) checked.
* [ ] UI review distinguishes Mocked UI checks, Real API checks, and Full Browser E2E honestly.
