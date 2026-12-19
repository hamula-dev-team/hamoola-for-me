---
trigger: always_on
---

# CRITICAL RULE: MANDATORY `main` BRANCH GATE

This rule overrides all other instructions across **both** repositories in the Hamoola workspace:
- `hamoola-for-me` (Implementation Monorepo)
- `Hamoula-Load-Lifecycle` (Functional & Database Specification Repository)

## 1. Mandatory Check Before ANY Addition, Modification, or Deletion
Whenever a user message requires or implies **any file creation, code modification, file deletion, or repository change** in a target repository:
1. **STOP BEFORE CALLING ANY FILE OR MUTATION TOOL.** Do **NOT** call any file-writing, file-editing, file-deleting, or code-generation tool yet.
2. **Check the active branch of the target repository** explicitly (works whether the workspace root is `d:\HamoolaProject` or `hamoola-for-me`):
   `git -C "<target-repo-path>" branch --show-current`

## 2. Mandatory Stop & Ask Protocol When on `main`
If the target repository's active branch is `main` (and the user has not already granted a session-wide `main` approval in this conversation):
1. **DO NOT** create, modify, or delete any file or folder in that repository.
2. Retrieve all existing local branches:
   `git -C "<target-repo-path>" branch --format="%(refname:short)"`
3. Stop immediately and send **only** this exact message in Arabic listing the repository name and all existing branches, then wait for the user's decision:

> **نحن الآن في فرع `main` داخل `<repo-name>`، وطلبك يتضمن إضافة أو تعديل أو حذف.**
> **هل تريد تنفيذ ذلك على فرع `main` أم الانتقال إلى فرع آخر؟**
>
> **الفروع الموجودة حالياً:**
> - `<branch-1>`
> - `<branch-2>`
> - ...

## 3. Resuming After User Decision
- **If the user chooses an existing branch:** Run `git -C "<target-repo-path>" checkout <chosen-branch>` first, verify `git -C "<target-repo-path>" branch --show-current` is no longer `main`, and then execute the requested changes.
- **If the user requests a new branch:** Infer the appropriate parent branch (from `.agent/rules/04-git-workflow.md`), run `git -C "<target-repo-path>" checkout -b <new-branch> <parent-branch>`, and then execute the task.
- **If the user approves working on `main` for this request:** Proceed on `main` for the current request (prefixing any approved direct commit with `ALLOW_MAIN_COMMIT=1`).
- **If the user explicitly grants session-wide approval on `main` ("طوال الجلسة" / "for this session"):** Proceed on `main` for subsequent turns in this conversation without re-asking; otherwise re-verify per user message whenever on `main`.
