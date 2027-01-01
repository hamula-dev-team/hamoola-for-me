---
trigger: always_on
---
# CRITICAL RULE: MANDATORY `main` BRANCH GATE (`hamoola-for-me` & `Hamoula-Load-Lifecycle`)

All file-creation, code-modification, deletion, and repository gates live in [`.agent/rules/00-main-branch-gate.md`](./.agent/rules/00-main-branch-gate.md). Always check `git -C "<target-repo>" branch --show-current` before any mutation.

---

## Workspace Governance Index

### A. `.agent/rules/`

* `.agent/rules/00-main-branch-gate.md` (`always_on`) — Mandatory `main` branch protection across `hamoola-for-me` & `Hamoula-Load-Lifecycle`.
* `.agent/rules/00-workspace-boundaries.md` (`always_on`) — App isolation, team ownership (`Mustafa`/`Shehab`), naming parity & pre-handoff gate.
* `.agent/rules/00-ui-skill-gate.md` (`always_on`) — Lean activation gate requiring `hamoola-ui-design-system` before any UI/UX task (skipped for pure Backend/SQL).
* `.agent/rules/04-git-workflow.md` (`always_on`) — Multi-project branching, doc repo branching & directory-isolated staging.
* `.agent/rules/07-dependency-and-installation-gate.md` (`always_on`) — Version compatibility check & 5-item Arabic approval gate before installs.
* `.agent/rules/01-backend-architecture.md` (`glob`: `Hamoola-Backend`) — Modular Monolith, Clean Architecture, security, uploads & test DB isolation.
* `.agent/rules/02-web-architecture.md` (`glob`: `*Web`) — Feature-Based Modular React+TS, security & risk-tiered Web verification gates.
* `.agent/rules/03-mobile-architecture.md` (`glob`: `DriverApp`, `ShipperApp`) — Feature-First Flutter (`ChangeNotifier`, `go_router`, `http`, `sqflite`, `maplibre_gl`).
* `.agent/rules/05-localization-and-rtl.md` (`glob`: Codebases) — Zero-hardcoded-copy, `.resx`/`.json`/`.arb` catalogs & `AR`/`EN` (`RTL`/`LTR`).
* `.agent/rules/06-mainweb-architecture.md` (`glob`: `MainWeb`) — Standalone public corporate website & `ShipperWeb`/`PartnerWeb` gateway.
* `.agent/rules/08-icons-and-responsive-ui.md` (`glob`: `*Web`, `*App`) — 3-tier local `AppIcon` vectors, dynamic theme coloring & responsive layouts.
* `.agent/rules/09-sequential-validation-and-feedback.md` (`glob`: `*Web`, `*App`) — Action-triggered single-error inline validation & immediate focus-dismissal.
* `.agent/rules/10-hybrid-postgresql-efcore-governance.md` (`glob`: Backend, SQL, DB docs) — Hybrid PostgreSQL 18 + EF Core workflow, test DB isolation & handoff manifest.
* `.agent/rules/11-ui-design-standards.md` (`glob`: `*Web`, `*App`, Guides) — UI craft gates, clean operational copy, Admin settings layout & risk-based `Nano Banana`.
* `.agent/rules/12-toast-notifications.md` (`glob`: `*Web`) — Direction-aware floating toast notifications & `@theme inline` tones.
* `.agent/rules/13-session-connectivity-and-nonblocking-ui.md` (`always_on`) — Centralized session/refresh governance, connectivity handling & non-blocking UI exits.
* `.agent/rules/14-github-mcp-research-governance.md` (`model_decision`) — GitHub MCP reference research governance before major architectural phases.
* `.agent/rules/15-session-hygiene-rtl-and-team-sync.md` (`always_on`) — RTL bullet-list formatting, Mandatory Compact Gate & read-only Shehab sync protocol.
* `.agent/rules/16-keyboard-shortcuts.md` (`glob`: `*Web`) — Physical-key (`event.code`) Web shortcuts, LIFO `Escape` stack & `Ctrl/Cmd+K`.
* `.agent/rules/17-mobile-modal-messages.md` (`glob`: `DriverApp`, `ShipperApp`) — Centered modal dialogs for offline, data-fetch failure & system messages (Rule 17).
* `.agent/rules/18-database-migration-sync-and-schema-parity.md` (`glob`: Backend, SQL, DB docs) — Timestamped `migrations/` sync, `hamoola_sql_migrations` ledger & pre-merge/deploy Schema Parity Gate (Rule 18).
* `.agent/rules/19-live-queue-sse-updates.md` (`glob`: Backend, Web) — Unified SSE invalidation stream, Web Locks leader election, HMR dispose, `429 Retry-After` backoff & `StrictMode` auth bootstrap (Rule 19).
* `.agent/rules/20-planning-and-resume-continuity.md` (`always_on`) — Lean planning & resume protocol across sessions using `ROADMAP.md`, `PROGRESS.md` & `DEC-PROD-*` (Rule 20).
* `.agent/rules/21-proactive-product-advisory.md` (`always_on`) — Lean proactive product/engineering advisory posture & risk-based activation gate for `hamoola-product-advisor` (Rule 21).

### B. `.agent/skills/` & Canonical Design Sources of Truth

* `ROADMAP.md` — Single central roadmap (Phases `0–4`, Task IDs, statuses & `R1`/`R2` risk gates).
* `PROGRESS.md` — Live resume pointer (active branch, last approved task, active/next step).

* `.agent/skills/hamoola-db-spec/SKILL.md` — Database-First 8-section table blueprint & 5-platform visibility matrix.
* `.agent/skills/hamoola-ui-design-system/SKILL.md` — 6-portal UI/UX implementation playbook (`@theme inline`, Flutter themes, MapLibre, roles).
* `.agent/skills/hamoola-product-advisor/SKILL.md` — Hamoola heavy-haul product, operational, UX, and engineering advisory methodology (loaded on-demand via Rule 21).
* `DESIGN_GUIDELINES.md` — Single Source of Truth (`v2.0`) for palettes, portal accents, `@theme inline` tokens, `Cairo` & `PH01–PH09`.
* `BACKEND_DESIGN_GUIDELINES.md` — Canonical .NET 10 + PostgreSQL 18 Modular Monolith engineering manual.
* `FRONTEND_DESIGN_GUIDELINES.md` — Canonical React + Flutter Clean Modular engineering manual.

- **Token Optimization:** Always prefer `agy-fast` MCP tools for searching, reading files, and inspecting diffs instead of built-in file tools whenever available.
