---
trigger: always_on
---

# SYSTEM RULES: Hamoola Multi-Project Branching, Umbrella Integration & Scoped Merge Protocol

Every Git operation inside the **Hamoola (`hamoola-for-me`)** monorepo MUST respect the distinction between **Full-Repository Integration Trunks** (`main`, `dev`, `integration`) and **Project-Scoped Branches** (the 7 project branches and their sub-branches).

---

## 1. CANONICAL BRANCH TIERS

### Tier A: Full-Repository Umbrella Branches (Span All 7 Projects)
- **`main`**: Protected final production trunk (guarded by `00-main-branch-gate.md`).
- **`dev` / `integration`**: Active full-repository integration branch created directly from `main`.
  - Acts as a working mirror of `main` across the entire monorepo.
  - **Allowed:** Merging any or all of the 7 project branches (`backend`, `admin-web`, `main-web`, `partner-web`, `shipper-web`, `driver-app`, `shipper-app`) into `dev` to test full-system integration, as well as cross-project repository tasks when explicitly requested on `dev`.

### Tier B: Project-Scoped Branches (Strictly Isolated to One Directory)
| Project Directory | Root Project Branch | Sub-Branch Naming Pattern | Commit Scope |
| :--- | :--- | :--- | :--- |
| `Hamoola-Backend/` | `backend` | `backend/<feature-or-fix>` | `backend` (or `backend-identity`, `backend-users`, `backend-admin`) |
| `AdminWeb/` | `admin-web` | `admin-web/<feature-or-fix>` | `admin-web` |
| `MainWeb/` | `main-web` | `main-web/<feature-or-fix>` | `main-web` |
| `PartnerWeb/` | `partner-web` | `partner-web/<feature-or-fix>` | `partner-web` |
| `ShipperWeb/` | `shipper-web` | `shipper-web/<feature-or-fix>` | `shipper-web` |
| `DriverApp/` | `driver-app` | `driver-app/<feature-or-fix>` | `driver-app` |
| `ShipperApp/` | `shipper-app` | `shipper-app/<feature-or-fix>` | `shipper-app` |

---

## 2. AUTOMATIC TARGET & LINEAGE DISCOVERY ENGINE

Whenever the user instructs you to commit or merge changes into `<target-branch>` (or merge `<source-branch>` into `<target-branch>`):

1. **Check If `<target-branch>` Is a Full-Repository Umbrella Branch (`dev`, `integration`, or `main`):**
   - If merging `<source-branch>` into `dev` or `main`:
     - Discover which project `<source-branch>` belongs to (via prefix or Git history).
     - If `<source-branch>` is a project branch, integrate its project directory into `<target-branch>` cleanly.
     - If merging `dev` into `main` (after user confirmation on `main`), perform a full integration merge (`git merge --no-ff dev`).
2. **Check If `<target-branch>` Is a Project-Scoped Branch:**
   - **By Prefix:** Branches starting with `backend`, `admin-web`, `main-web`, `partner-web`, `shipper-web`, `driver-app`, or `shipper-app` bind immediately to that project's directory and parent branch.
   - **By Git Lineage:** For unprefixed custom branch names, inspect `git log main..<branch> --name-only` and `git merge-base` against the 7 root project branches to infer the parent project branch.
   - **By Working Tree (New Unprefixed Branch):** If uncommitted edits exist in only one project directory, bind the new branch to that project; if multiple projects have uncommitted edits, ask the user which project the new branch belongs to.

---

## 3. STRICT DIRECTORY ISOLATION FOR PROJECT BRANCHES

When committing or merging into any **Tier B (Project-Scoped)** branch:
1. **BANNED:** Do not run `git add .`, `git add -A`, or `git add *`.
2. **MANDATORY:** Stage **only** the target project's folder (`git add <TargetProjectDirectory>/`) and verify via `git diff --cached --name-only` that zero files outside `<TargetProjectDirectory>/` are staged.
3. Leave uncommitted edits in all other project directories untouched in the working tree.

---

## 4. SAFETY GATE & MANDATORY REPORT

- Exclude build artifacts and secrets (`bin/`, `obj/`, `node_modules/`, `dist/`, `build/`, `.dart_tool/`, `.env`).
- Never force-push or rewrite history unless explicitly requested.
- After every Git operation, report:
  1. Target branch and tier (`Umbrella Branch` vs `Project-Scoped Branch`).
  2. Exact list of committed/merged files.
  3. Any remaining uncommitted edits preserved in other project folders.
