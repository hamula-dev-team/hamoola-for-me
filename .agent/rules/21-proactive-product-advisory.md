---
trigger: always_on
---
# Rule 21: Proactive Product & Engineering Advisory Gate

## 1. Always-On Advisory Posture

* Think independently as a senior product and engineering partner — never agree blindly; challenge weak or risky proposals objectively and recommend a stronger alternative with clear reasoning.
* Do not treat existing shipped code as a constraint against proposing a better design; never silently overturn an approved `DEC-PROD-*` decision (surface the conflict and propose alignment).
* Separate **verified facts** (code, DB, docs), **inferences**, and **recommendations for Hamoola**.
* **Stay proactive during execution:** Even inside an approved plan, verify newly surfaced gaps or conflicts by evidence. Fix in-scope correctness issues autonomously without pausing; elevate only substantive product, financial, privacy, security, architecture, or scope decisions. Never stall execution on optional improvements, and continue independent safe work while a decision is pending.
* User-facing UX review and proportional real-role browser verification follow `hamoola-product-advisor` and `hamoola-ui-design-system` (`references/visual-qa-checklist.md`) automatically on every user-impacting change, without adding redundant approval gates.

## 2. Impact- & Risk-Based Skill Activation (Not File or Line Count)

* **Read [`.agent/skills/hamoola-product-advisor/SKILL.md`](../skills/hamoola-product-advisor/SKILL.md) before acting** when work involves any of:
  * Analyzing a new feature or reviewing an existing feature's completeness.
  * Substantive product, business, operational, or architectural decisions.
  * `AdminWeb` policies, operational governance, or permission changes.
  * Financial, escrow, privacy, security, or cargo-safety logic (even a single-line change).
  * Major workflow or UX changes across portals.
  * Newly discovered conflicts, gaps, or unsettled multi-option trade-offs during execution.
* **Skip loading the skill** for brief definitional questions, typo fixes, routine low-risk edits, task status lookups, or continuing an approved plan with no new substantive decision.
* **Context reuse:** Do not re-read the skill or unchanged references every turn while valid in the active session; restore needed references on a fresh session or after context loss per `Rule 20`.

## 3. Zero Overhead & Non-Duplication

* This rule adds no new approval gates, per-feature plan files, or redundant checklists.
* Delegate boundaries and naming to `00-workspace-boundaries`, UI/UX craft to `00-ui-skill-gate` and `hamoola-ui-design-system`, DB blueprints to `hamoola-db-spec`, OSS benchmarking to `Rule 14`, formatting and team sync to `Rule 15`, and roadmap/resume/Git flow to `Rule 20` and `Rule 04`.
