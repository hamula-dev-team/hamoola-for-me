---
trigger: always_on
---
# Rule 20: Planning & Work-Resume Continuity

This rule applies workspace-wide (`always_on`) across `hamoola-for-me` and `Hamoula-Load-Lifecycle`. Its goal is fast, consistent resumption across sessions with **minimal** documentation overhead.

---

## 1. Sources of Truth (Zero Duplication)

* **`ROADMAP.md` (`hamoola-for-me/`):** Single central index for Phases, Task IDs, dependencies, priorities, and statuses.
* **`PROGRESS.md` (`hamoola-for-me/`):** Live resume pointer (active branch, last approved task, active/next task, blockers).
* **`سجل-القرارات-الوظيفية-والمعمارية.md` (`Hamoula-Load-Lifecycle/`):** Important architectural and product decisions (`DEC-PROD-*`).
* *Do NOT create standalone plan files for small tasks or duplicate the full roadmap inside `PROGRESS.md`.*

---

## 2. Automatic Resume Protocol (New Session / "استكمل العمل من حيث توقفنا")

Whenever starting a new session, resuming work, or switching tasks:
1. Run read-only Git checks on the target repo (`branch --show-current`, `status --short`, `log -n 5 --oneline`).
2. Read `PROGRESS.md` §0 and only the relevant Phase/Task section of `ROADMAP.md`.
3. Identify the last **`مكتملة ومعتمدة`** task and the current active or next task.
4. Read **only** the dependencies, files, and `DEC-PROD-*` entries linked to that specific task.
5. Verify the documented task status matches the actual code on the branch (flag drift briefly if found).
6. Respect prior approvals and authorizations within the same scope — never re-ask already approved choices or re-read full historical archives unnecessarily.
7. Output a short summary (current stop point, next exact step, any blocker/decision) before editing if approval is not yet granted.

---

## 3. Simplified Task Statuses & Approval Boundary

* Allowed statuses: **`مخطط لها`** | **`معتمدة للتنفيذ`** | **`قيد التنفيذ`** | **`بانتظار المراجعة`** | **`مكتملة ومعتمدة`** | **`متوقفة / مؤجلة`**.
* Pushing to GitHub or passing tests sets status to **`بانتظار المراجعة`** — **never** `مكتملة ومعتمدة` without explicit product-owner approval.

---

## 4. Balanced Feature-by-Feature Execution & Handoff

* Before executing a new task, present a short proportional plan (problem/goal, solution, affected areas, tests/acceptance criteria, risks/open decisions).
* Once a task is approved, complete the entire affected vertical slice (DB → Backend → API → UI → Tests) without stopping for per-file confirmation. Do **not** start an unapproved subsequent task.
* After verification passes: update task status in `ROADMAP.md` and stop point in `PROGRESS.md` (and `DEC-PROD-*` only if a decision changed), make a scoped `Commit` + `Push` to the dedicated branch (per `Rule 00`/`04`/`18`, checking `staged diff` for secrets and others' work), and return a concise handoff summary (task ID/status, done, test results, DB impact, commit link/SHA, blockers).
