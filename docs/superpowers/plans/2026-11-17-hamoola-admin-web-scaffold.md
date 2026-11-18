# Hamoola Admin Web Scaffold Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create the initial React/TypeScript/Vite application for Hamoola's central platform administration team.

**Architecture:** Generate an independent Vite React TypeScript app, move its shell into `src/app`, and create the requested administration feature folders. Keep the rendered React tree empty until later UI work.

**Tech Stack:** Node.js 20.20.0, npm 10.8.2, Vite, React, TypeScript.

**Spec:** `docs/superpowers/specs/2026-11-17-hamoola-project-structure-design.md`

## Global Constraints

- Preserve the existing backend, solution paths, and documentation.
- Create an independent app at `Frontend/AdminWeb/hamoola-admin-web` from Vite's `react-ts` template.
- Admin feature folders are `dashboard`, `users`, `offices`, `verification`, `monitoring`, `finance`, and `reports`.
- Add no UI screens, workflows, authentication, API calls, state-management packages, or UI libraries.
- Keep Vite's React/TypeScript dependencies and package lockfile; remove only generated demo assets/content.
- Do not add or run tests; verify using the requested production build.

## Review Focus

- React app remains buildable after moving the shell; verify with `npm run build`.
- The app renders no Vite starter screen; inspect the app component and imports.
- All seven feature folders exist under `src/features`; verify their paths.
- Package lock remains present and no additional packages appear in `package.json`.
- Page metadata identifies Hamoola Administration rather than Vite.

---

### Task 1: Generate and trim the AdminWeb app

**Files:**
- Create: `Frontend/AdminWeb/hamoola-admin-web/**` through Vite.
- Create: `Frontend/AdminWeb/hamoola-admin-web/src/app/App.tsx` from the generated app shell.
- Delete: generated `src/App.tsx`, `src/App.css`, `src/assets/react.svg`, and `public/vite.svg` after removing their imports/content.
- Modify: generated `src/main.tsx`, CSS, `index.html`, and `README.md`.

**Interfaces:**
- Consumes: approved AdminWeb scope in the spec.
- Produces: a standalone Vite React TypeScript app with a blank `src/app/App.tsx` shell and `src/main.tsx` entrypoint.

- [x] **Step 1: Run Vite's standard React TypeScript scaffold**

Create the parent directory, then run from it:

```powershell
New-Item -ItemType Directory -Force Frontend/AdminWeb | Out-Null
Push-Location Frontend/AdminWeb
npm create vite@latest hamoola-admin-web -- --template react-ts
Pop-Location
```

Expected: Vite creates `package.json`, `index.html`, TypeScript configuration, and React source files.

- [x] **Step 2: Move the app shell and remove demo content**

Move `src/App.tsx` to `src/app/App.tsx`; update `src/main.tsx` to import the new path. Replace the component with an empty fragment and remove the starter CSS, counter logic, React/Vite logos, and demo asset imports. Retain only minimal global CSS needed for a clean blank root. Set the document title to `Hamoola Administration`.

- [x] **Step 3: Add feature folders and README**

Add `.gitkeep` to each empty directory: `src/core/api`, `src/core/auth`, `src/core/routing`, `src/features/dashboard`, `src/features/users`, `src/features/offices`, `src/features/verification`, `src/features/monitoring`, `src/features/finance`, `src/features/reports`, and `src/shared`. Replace the generated README with the app purpose and `npm install`, `npm run dev`, and `npm run build` commands.

- [x] **Step 4: Install dependencies and verify production build**

Run from `Frontend/AdminWeb/hamoola-admin-web`:

```powershell
npm install
npm run build
```

Expected: npm exits successfully, `package-lock.json` exists, and Vite completes a production build.
