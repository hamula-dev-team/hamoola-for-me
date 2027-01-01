
# Project Governance & Context (`hamoola-for-me`)

You are working on the **Hamoola** multi-platform ecosystem (`Hamoola-Backend`, `AdminWeb`, `MainWeb`, `PartnerWeb`, `ShipperWeb`, `DriverApp`, `ShipperApp`). Before writing or modifying any code, you **MUST** establish exact context.

## 1. Mandatory Session Initialization (Run First)

At the start of every task, execute these steps to know exactly where the project stands right now:

1. **Check Live Git State:** Run `git status` and `git log -n 5 --stat` (and `git diff` if there are uncommitted changes) to understand the latest commits, active branch, and exact recent work.
2. **Read Core Context (`Rule 20`):** Read `PROGRESS.md` §0, only the active Phase/Task in `ROADMAP.md`, and `GEMINI.md` for global rules. *(Do NOT rely on `CHANGELOG.md` as it may be outdated, and do NOT re-read full historical plans unnecessarily).*

## 2. Strict Rules (`.agent/rules/`)

Obey all rules defined in `.agent/rules/` according to the scope of your task:

- **Always Enforce:** `00-main-branch-gate.md`, `00-workspace-boundaries.md`, `04-git-workflow.md`, `07-dependency-and-installation-gate.md`, `14-github-mcp-research-governance.md`, `15-session-hygiene-rtl-and-team-sync.md`, `20-planning-and-resume-continuity.md`, `21-proactive-product-advisory.md`.
- **Backend Tasks (`Hamoola-Backend`):** Read `01-backend-architecture.md` and `10-hybrid-postgresql-efcore-governance.md`.
- **Web Frontend Tasks (`AdminWeb`, `PartnerWeb`, `ShipperWeb`):** Read `02-web-architecture.md`, `05-localization-and-rtl.md`, `08-icons-and-responsive-ui.md`, `09-sequential-validation-and-feedback.md`, `11-ui-design-standards.md`, `12-toast-notifications.md`, `13-session-connectivity-and-nonblocking-ui.md`, and `16-keyboard-shortcuts.md`.
- **MainWeb Tasks (`MainWeb`):** Also read `06-mainweb-architecture.md`.
- **Mobile Tasks (`DriverApp`, `ShipperApp`):** Read `03-mobile-architecture.md` and `05-localization-and-rtl.md`.

## 3. Design & Architecture Guidelines

Before implementing features, consult the relevant guideline in the root directory:

- **Backend:** `BACKEND_DESIGN_GUIDELINES.md`
- **Frontend:** `FRONTEND_DESIGN_GUIDELINES.md`
- **General UI/UX:** `DESIGN_GUIDELINES.md`

## 4. Specialized Roles & Skills

- **Skills:** Utilize `.agent/skills/hamoola-db-spec/SKILL.md` for database schemas, `.agent/skills/hamoola-ui-design-system/SKILL.md` for UI components, and `.agent/skills/hamoola-product-advisor/SKILL.md` for proactive product, operational, UX, and engineering advisory (via Rule 21).
- **Role Personas (`.agent/agents/`):** Adopt the standards of the relevant role file when performing specialized tasks (e.g., `aspnet-backend-engineer.md`, `ui-ux-designer.md`, `api-integration-reviewer.md`, `quality-verifier.md`).

## 5. End-of-Task Protocol

- Update `PROGRESS.md` after completing significant milestones so seamless handoff is maintained between Antigravity and Codex.
