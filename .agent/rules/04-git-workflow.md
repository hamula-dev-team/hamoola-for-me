---
trigger: model_decision
description: Apply whenever staging, committing, branching, or merging in hamoola-for-me or Hamoula-Load-Lifecycle.
---

# SYSTEM RULES: Hamoola Multi-Project Branching, Umbrella Integration & Scoped Merge Protocol

Every Git operation across **`hamoola-for-me/`** and **`Hamoula-Load-Lifecycle/`** MUST respect repository boundaries, **Full-Repository Integration Trunks**, and **Project-Scoped Branches** (always passing `-C "<repo-path>"` when operating from `d:\HamoolaProject`).

---

## 1. CANONICAL REPOSITORIES & BRANCH TIERS

### Repository A: `hamoola-for-me/`

#### Tier A: Full-Repository Umbrella Branches (Span All 7 Apps + `.agent/`)
- **`main`**: Protected final production trunk (guarded by `00-main-branch-gate.md`).
- **`dev` / `integration`**: Active full-repository integration branch created from `main`.
  - Allowed: merging project branches into `dev`, and cross-project or `.agent/` repository governance updates.

#### Tier B: Project-Scoped Branches (Strictly Isolated to One Directory)
| Project Directory | Root Project Branch | Sub-Branch Naming Pattern | Commit Scope |
| :--- | :--- | :--- | :--- |
| `Hamoola-Backend/` | `backend` | `backend/<feature-or-fix>` | `backend` (or `backend-identity`, `backend-users`, `backend-admin`) |
| `AdminWeb/` | `admin-web` | `admin-web/<feature-or-fix>` | `admin-web` |
| `MainWeb/` | `main-web` | `main-web/<feature-or-fix>` | `main-web` |
| `PartnerWeb/` | `partner-web` | `partner-web/<feature-or-fix>` | `partner-web` |
| `ShipperWeb/` | `shipper-web` | `shipper-web/<feature-or-fix>` | `shipper-web` |
| `DriverApp/` | `driver-app` | `driver-app/<feature-or-fix>` | `driver-app` |
| `ShipperApp/` | `shipper-app` | `shipper-app/<feature-or-fix>` | `shipper-app` |

### Repository B: `Hamoula-Load-Lifecycle/` (Analysis, Docs, Plans & Decisions ONLY)
- **Zero-Confusion Rule:** Always qualify identical branch names with their repository (`hamoola-for-me:track/mustafa` = **implementation code, DB migrations, UI, tests** ≠ `Hamoula-Load-Lifecycle:track/mustafa` = **analysis, docs, specs, plans & `DEC-PROD-*` decisions only**). Never mix code commits or assumptions between the two repositories.
- **`main`**: Protected canonical documentation baseline (guarded by `00-main-branch-gate.md`). Never delete or push directly.
- **`track/mustafa`**: Mostafa's documentation track (Read/Write for Mostafa; renamed from `docs/marketplace-architecture-alignment`).
- **`track/mohammed`**: Mohammed's documentation track (**Read-Only** for Mostafa and agents; never commit, push, merge, rebase, or delete — governed by `15-session-hygiene-rtl-and-team-sync.md` §4).
- **`docs/<topic>`**: Optional short-lived scoped documentation branches for PR integration into `main`.

---

## 2. TARGET & LINEAGE DISCOVERY

Whenever committing or merging into `<target-branch>` in `hamoola-for-me/`:
1. **Umbrella Branch (`dev`, `integration`, `main`):**
   - Integrating a project branch merges only its scoped project changes cleanly.
   - Merging `dev` into `main` (after user confirmation) uses `git -C "hamoola-for-me" merge --no-ff dev`.
2. **Project-Scoped Branch:**
   - **By Prefix:** `backend*`, `admin-web*`, `main-web*`, `partner-web*`, `shipper-web*`, `driver-app*`, `shipper-app*` bind strictly to their corresponding project directory.
   - **By Git Lineage / Working Tree:** Inspect `git log main..<branch> --name-only` or uncommitted paths; if multiple project directories have edits and target scope is ambiguous, ask the user before staging.

---

## 3. STRICT DIRECTORY ISOLATION FOR PROJECT BRANCHES

When committing on any **Tier B (Project-Scoped)** branch:
1. **BANNED:** Never run `git add .`, `git add -A`, or `git add *`.
2. **MANDATORY:** Stage **only** the target directory (`git -C "hamoola-for-me" add <TargetProjectDirectory>/`) and verify via `git -C "hamoola-for-me" diff --cached --name-only` that zero unrelated directories are staged.
3. Leave uncommitted edits in all other project directories untouched in the working tree.

---

## 4. SAFETY GATE & MANDATORY REPORT

- Exclude build artifacts, caches, and secrets (`bin/`, `obj/`, `node_modules/`, `dist/`, `build/`, `.dart_tool/`, `.env`, `*.user`, `*.suo`).
- Never force-push or rewrite history unless explicitly requested by the user.
- After every Git operation, report:
  1. Repository, target branch, and tier (`Umbrella` vs `Project-Scoped`).
  2. Exact list of committed/merged files.
  3. Any remaining uncommitted edits preserved in other directories.
