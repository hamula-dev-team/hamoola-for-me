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
