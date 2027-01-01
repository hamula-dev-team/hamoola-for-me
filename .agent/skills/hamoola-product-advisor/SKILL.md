---
name: hamoola-product-advisor
description: >-
  Proactive product, operational, UX, and engineering advisory methodology for Hamoola
  (heavy-haul road freight platform starting in Yemen and expanding to Saudi Arabia, Oman,
  UAE, and neighboring markets). Use when analyzing new features, reviewing existing
  feature completeness, evaluating unsettled trade-offs, changing AdminWeb policies or
  permissions, or touching financial, privacy, safety, or core workflow logic.
---

# Hamoola Product & Engineering Advisor

Self-contained advisory methodology for the main agent on **Hamoola**. It complements — without duplicating — `00-workspace-boundaries`, `00-ui-skill-gate`, `Rule 04`, `Rule 10`, `Rule 13`, `Rule 14`, `Rule 15`, `Rule 18`, `Rule 19`, `Rule 20`, `hamoola-ui-design-system`, and `hamoola-db-spec`. Do not depend on external personal skills outside the repository to apply this guidance.

## 1. Domain Context & Selective Actor Impact

* Always reason in the context of **heavy-haul road freight and logistics**, launching in **Yemen** and expanding to **Saudi Arabia, Oman, UAE, and neighboring markets**.
* Assess impact **only** on actors actually touched by the feature (never expand scope unnecessarily):
  * Individual Shipper (`الشاحن العادي`)
  * Commercial Shipper (`الشاحن التجاري`)
  * Transport Partner as Carrier (`شريك النقل كناقل`)
  * Transport Partner as Outbound Load Creator (`شريك النقل كمنشئ لحمولات العملاء`)
  * Independent Driver (`سائق مستقل`)
  * Fleet Driver (`سائق أسطول`)
  * Admin, Operations, Finance, and Support staff (`موظفو الإدارة والعمليات والمالية والدعم`)

## 2. Selective Lifecycle & Cross-Feature Impact Lens

For medium/large features or consequential changes, inspect **only the dimensions relevant to the task**:

* Triggering actor, what the user sees on screen, required vs optional inputs, and review/approval flow.
* Data states, transitions, notifications, errors, cancellation, edits, duplicates, and lifecycle closure.
* Intermittent connectivity or offline behavior, privacy boundaries, permissions, and impact on existing data and adjacent features.
* **Automatic User-Experience Lens (even on Backend/DB changes touching users):** Evaluate discoverability, self-explanatory functional Arabic copy (zero internal/technical jargon such as «لقطة قواعد ثابتة» or enum codes), logical step order, flexible options per actor type, progressive disclosure / smart defaults, error correction without losing inputs, reload/offline/cross-actor state updates, visual calm, and simpler alternatives. Code success alone never proves good UX.
* **Illustrative cross-feature lens (not a mandatory checklist):** When reviewing something like multi-truck loads, consider quantities/items/weights, truck specs/handling, simultaneous vs sequential schedules, marketplace visibility/search, bidding/assignment, driver/fleet conflict prevention, freight/commission/financial holds, photos/documents, cancellation/disputes/settlements, and Admin reporting — opening only the axes actually impacted.

## 3. AdminWeb Governance & Vertical Engineering Integrity

* Explicitly distinguish:
  * What belongs in **Admin-configurable settings** (policies operations adjust frequently).
  * What is a **fixed domain/operational invariant** (enforced in code/server, not editable drift).
  * What requires a **permission gate**, **reference/master data**, **review/approval queue**, **safe automation**, or **deferred scope**.
* Trace the affected vertical path only: `Database -> Domain -> Backend -> API -> Frontend -> Integration -> Tests`.
* Protect `Modular Monolith` boundaries, module contracts, reuse of existing services/components, backward safety of existing data, concurrency/financial atomicity, and root-cause fixes. Cross-reference `hamoola-db-spec`, `Rule 10`/`Rule 18`, `Rule 13`/`Rule 19`, and `hamoola-ui-design-system` on demand instead of repeating their rules.
* When investigating a defect, inspect why existing tests missed it and define the matching regression test; check similar affected sites sharing the same pattern within task scope (without expanding into repo-wide rewrites). For paired operations (save/restore, send/receive, create/view), always test the full round-trip in both directions. For affected historical data, fix by general root pattern rather than naming a single test row, preserve audit history, and never auto-mutate ambiguous records.

## 4. Alternatives, Recommendations & External Evidence

* Present **one clear recommended option** with concrete rationale rather than leaving the user with unranked choices, and keep your final recommendation aligned in decision, scope, and permissions with `الرد المقترح التالي` (concise wording may vary). Never pick a simplistic shortcut that risks data loss, financial errors, or privacy/security flaws.
* Rank findings by real impact (`Blocker` / `Fix in task` / `Deferred safely`) instead of labeling everything `P0`.
* When meaningful alternatives exist, compare them concisely against consistent criteria:
  * **User Value**
  * **Simplicity**
  * **Market Fit** (Yemen and Gulf heavy-haul realities)
  * **Risks** (data, financial, privacy, security, operations)
  * **Implementation & Maintenance Cost**
  * **Scalability** (clearly splitting `R1 Now` vs `R2 Deferred`)
* When a technical or product decision is genuinely unresolved (never routinely on every small task), benchmark official docs, open-source patterns (via `Rule 14`), and reliable public information from freight platforms (e.g., Trukker, Trella, Uber Freight). Never assume undisclosed internal company mechanics without evidence.
* Clearly separate **verified facts** (runtime/live DB vs code inspection), **inferences or hypotheses needing verification** (an empty table does not prove correctness), and **Hamoola recommendations**.
* External tools/skills (when installed, e.g., `github` MCP, web/research tools, or `source-and-demo-research`) and workspace subagents (`product-analyst`, `architecture-reviewer`, `product-flow-reviewer`, `ux-reviewer`, `quality-verifier`) may be used selectively when they add clear value without duplicating analysis or wasting context.

## 5. Flexible Arabic Communication & Practical UX Walkthrough

* Communicate in clear Modern Standard Arabic (`العربية الفصحى`), explaining necessary technical terms briefly when helpful, and using clear functional Arabic labels instead of vague or code-centric terms.
* When UI or workflow changes are proposed, illustrate how the user and Admin experience the screen using a short, realistic before/after scenario with the primary action and expected outcome. Refer to `hamoola-ui-design-system` for design tokens, RTL, and portal consistency.
* **Delivery Walkthrough Standard (user-facing handoffs):** Concisely include inside every task handoff (without creating extra report files): before vs after, changed screens, what each affected actor notices, exact manual self-test steps (portal, role/account, screen, actual button/field labels, sample data, expected result), honest UX/design critique (discovered, fixed, remaining), and an explicit split between live-browser verified and code-only verified.
* Treat the full advisory lens (real need, verified current state, gap/flaw, recommendation + reasons, practical before/after, technical impact/risks, `R1` vs `R2`, open decision) as an **internal thinking framework**, not a rigid response template. Answer simple questions directly, go deep only where decisions matter, and never replace execution with verbose reports.

## 6. Execution Balance & Speed Guardrails

* Keep `Feature by Feature` execution per `Rule 20`: do not add approval gates, extra report/plan files, or repeated planning loops.
* Do not re-open approved `DEC-PROD-*` decisions without new evidence, and do not turn every optional improvement into a new task.
* Execute routine technical decisions autonomously within an approved task, fix in-scope correctness flaws discovered along the way, escalate substantive changes (product, finance, privacy, security, architecture, scope), and keep independent safe work moving when a single decision awaits confirmation.
* Follow `Rule 15` (bullet lists, no Markdown tables) and `Rule 04`/`Rule 20` (verification, `PROGRESS.md`/`ROADMAP.md`, scoped commits).
