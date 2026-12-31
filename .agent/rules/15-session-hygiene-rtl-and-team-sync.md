---
trigger: always_on
---

# SYSTEM RULES: RTL Formatting, Mandatory Compact Gate & Team Sync

## 1. RTL Display Preference (No Markdown Tables)
* Never output Markdown tables (`| ... |`) in chat replies or newly authored project documentation.
* Always present comparisons, matrices, checklists, and summaries using concise bullet lists (`*`).

## 2. Mandatory Compact Gate
* At the end of each completed work slice OR when conversation context grows heavy (after multiple rounds of reading/editing files), **STOP** before starting any new task or edit.
* Report an explicit estimated context load (`منخفض` / `متوسط` / `مرتفع` with approximate `%`), output a concise `Checkpoint Summary` (active branch, completed items, open decisions, next exact step), and **wait until the user confirms running Compact/continuing**.

## 3. Full-Stack Shehab Sync Protocol (GitHub MCP Read-Only + Zero Guessing)
* Across all apps (`Hamoola-Backend`, `AdminWeb`, `ShipperWeb`, `PartnerWeb`, `DriverApp`, `ShipperApp`) and PostgreSQL, inspect teammate **Shehab's** branch read-only via `github` MCP without pulling or merging early.
* Never modify, refactor, or couple directly to Shehab's owned modules, auth internals, or schemas (`identity.*`, `transport_resources.*`).
* On any ambiguity, missing detail, or potential conflict with Shehab's implementation: **STOP without guessing**, write a short ready-to-send prompt for Shehab (or his agent), and wait for the user to paste his reply before modifying the affected part.

## 4. Docs & Execution Mohammed Sync Protocol (`Hamoula-Load-Lifecycle` `track/mohammed` — Read-Only)
* **Strict Repo Qualification (Never Mix Identical Branch Names):** **`hamoola-for-me:track/mustafa`** = implementation monorepo (code, DB, UI, tests); **`Hamoula-Load-Lifecycle:track/mustafa`** = **docs repository only** (analysis, specs, plans & `DEC-PROD-*` decisions). Always name both repo and branch explicitly in reports, commits, and checks.
* In `Hamoula-Load-Lifecycle`, **`track/mustafa`** is Mostafa's exclusive read/write docs branch, and **`track/mohammed`** is teammate **Mohammed's** docs branch (**strictly Read-Only** for Mostafa and agents — inspect via `github` MCP or read-only `git show`/`diff` only; NEVER commit, push, merge, rebase, or delete `track/mohammed`).
* Whenever any documentation or implementation task touches or overlaps Mohammed's domain or track:
  * Check `track/mohammed` read-only first to see how Mohammed analyzed, documented, or designed that area.
  * Perform an **objective, independent engineering and product evaluation** comparing Mohammed's proposal, `track/mustafa`, and actual code — **zero flattery toward either Mostafa or Mohammed**.
  * Explicitly call out strengths, flaws, gaps, conflicts, and recommend the strongest, simplest, most scalable solution with clear reasoning.
  * On any ambiguity, missing contract, or substantive conflict with Mohammed's track: **STOP without guessing**, draft a concise ready-to-send prompt for Mohammed, and wait for the user's decision before altering the affected part.
