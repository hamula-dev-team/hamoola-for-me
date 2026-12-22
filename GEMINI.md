---
trigger: always_on
---

# CRITICAL RULE: MANDATORY `main` BRANCH GATE ON EVERY MESSAGE

This rule overrides all other instructions and applies to **every single user message** in the **Hamoola (`hamoola-for-me`)** workspace.

## 1. Mandatory Check Before ANY Addition, Modification, or Deletion
Whenever a user message requires or implies **any file creation, code modification, file deletion, or repository change**:
1. **STOP BEFORE CALLING ANY FILE OR MUTATION TOOL.** Do **NOT** call any file-writing, file-editing, file-deleting, or code-generation tool yet.
2. **Check the active branch first** by running:
   `git branch --show-current`

## 2. Mandatory Stop & Ask Protocol When on `main`
If the active branch is `main`:
1. **DO NOT** create, modify, or delete any file or folder.
2. Retrieve all existing local branches by running:
   `git branch --format="%(refname:short)"`
3. Stop immediately and send **only** this exact message in Arabic listing all existing branches, then wait for the user's decision:

> **نحن الآن في فرع `main`، وطلبك يتضمن إضافة أو تعديل أو حذف.**
> **هل تريد تنفيذ ذلك على فرع `main` أم الانتقال إلى فرع آخر؟**
>
> **الفروع الموجودة حالياً:**
> - `<branch-1>`
> - `<branch-2>`
> - ...

## 3. Resuming After User Decision
- **If the user chooses an existing branch:** Run `git checkout <chosen-branch>` first, verify `git branch --show-current` is no longer `main`, and then execute the requested additions, edits, or deletions.
- **If the user requests a new branch:** Infer the appropriate parent project branch (from `.agent/rules/04-git-workflow.md`), run `git checkout -b <new-branch> <parent-branch>`, and then execute the task.
- **If the user explicitly approves working on `main`:** Proceed with the requested changes on `main` (and if committing directly to `main` was explicitly approved, prefix the commit command with `ALLOW_MAIN_COMMIT=1`).
- **Scope:** This gate applies per user request whenever the active branch is `main`. Even if you were allowed on `main` in an earlier turn, you must still ask again on any new message if `git branch --show-current` is `main`.

---

## 4. Workspace Rules Index (`.agent/rules/`)

| Rule File | Trigger | Scope |
| :--- | :--- | :--- |
| `.agent/rules/00-main-branch-gate.md` | `always_on` | Mandatory `main` branch protection gate across the workspace |
| `.agent/rules/00-workspace-boundaries.md` | `always_on` | Strict isolation & boundaries across the 7 Hamoola applications |
| `.agent/rules/01-backend-architecture.md` | `glob` (`Hamoola-Backend/**/*.cs, Hamoola-Backend/**/*.csproj`) | Clean Architecture & Modular Monolith rules for `Hamoola-Backend` |
| `.agent/rules/02-web-architecture.md` | `glob` (`AdminWeb/**/*, MainWeb/**/*, PartnerWeb/**/*, ShipperWeb/**/*`) | Feature-Based Modular architecture for Web portals (`MainWeb` defers to `06-mainweb-architecture.md`) |
| `.agent/rules/03-mobile-architecture.md` | `glob` (`DriverApp/**/*.dart, ShipperApp/**/*.dart, ...`) | Feature-First Flutter architecture for `DriverApp` & `ShipperApp` |
| `.agent/rules/04-git-workflow.md` | `always_on` | Multi-project branching, umbrella integration & scoped merge protocol |
| `.agent/rules/05-localization-and-rtl.md` | `always_on` | Zero-hardcoded-copy, error catalog & `AR`/`EN` (`RTL`/`LTR`) standard |
| `.agent/rules/06-mainweb-architecture.md` | `glob` (`MainWeb/**`) | Dedicated `MainWeb` public corporate website & portal gateway architecture |
| `.agent/rules/07-dependency-and-installation-gate.md` | `always_on` | Mandatory version compatibility check & installation approval gate |
| `.agent/rules/08-icons-and-responsive-ui.md` | `always_on` | Local custom vector icons & platform-adaptive responsive UI standard |
| `.agent/rules/09-sequential-validation-and-feedback.md` | `always_on` | Sequential single-error validation & focus-dismissal UX standard |
| `.agent/rules/10-hybrid-postgresql-efcore-governance.md` | `always_on` | Hybrid PostgreSQL 18 + EF Core 10 governance across all modules |
| `.agent/rules/11-ui-design-standards.md` | `glob` (`AdminWeb/**, MainWeb/**, PartnerWeb/**, ShipperWeb/**, DriverApp/**, ShipperApp/**`) | Unified UI/UX design precedence, surface discipline & role isolation |
| `.agent/rules/12-toast-notifications.md` | `always_on` | Direction-aware floating toast notifications & dual-theme feedback |
| `.agent/rules/13-session-connectivity-and-nonblocking-ui.md` | `always_on` | Centralized session/refresh governance, connectivity handling & non-blocking UI exits |
