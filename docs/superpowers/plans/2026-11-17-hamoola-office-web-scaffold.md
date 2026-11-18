# Hamoola Office Web Scaffold Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create the initial React/TypeScript/Vite application for Transport Office internal users.

**Architecture:** Generate an independent Vite React TypeScript app, move its shell into `src/app`, and create the task's Office feature folders. The rendered React tree stays empty until later UI work.

**Tech Stack:** Node.js 20.20.0, npm 10.8.2, Vite, React, TypeScript.

**Spec:** `docs/superpowers/specs/2026-11-17-hamoola-project-structure-design.md`

## Global Constraints

- Preserve the existing backend, solution paths, and documentation.
- Create an independent app at `Frontend/OfficeWeb/hamoola-office-web` from Vite's `react-ts` template.
- Office feature folders are `dashboard`, `users`, `orders`, `offers`, `drivers`, `trips`, and `finance`.
- Add no UI screens, workflows, authentication, API calls, state-management packages, or UI libraries.
- Keep Vite's React/TypeScript dependencies and package lockfile; remove only generated demo assets/content.
- Do not add or run tests; verify using the requested production build.

## Review Focus

- React app remains buildable after moving the shell; verify with `npm run build`.
- The app renders no Vite starter screen; inspect the app component and imports.
- All seven feature folders exist under `src/features`; verify their paths.
- Package lock remains present and no additional packages appear in `package.json`.
- Page metadata identifies Hamoola Transport Office rather than Vite.

---

### Task 1: Generate and trim the OfficeWeb app

**Files:**
- Create: `Frontend/OfficeWeb/hamoola-office-web/**` through Vite.
- Create: `Frontend/OfficeWeb/hamoola-office-web/src/app/App.tsx` from the generated app shell.
- Delete: generated `src/App.tsx`, `src/App.css`, `src/assets/hero.png`, `src/assets/react.svg`, `src/assets/vite.svg`, `public/favicon.svg`, `public/icons.svg`, and `.oxlintrc.json` after removing their references.
- Modify: generated `package.json`, `src/main.tsx`, `src/index.css`, `index.html`, and `README.md`.
- Create: `public/.gitkeep` after removing generated public demo assets.

**Interfaces:**
- Consumes: approved OfficeWeb scope in the spec.
- Produces: a standalone Vite React TypeScript app with a blank `src/app/App.tsx` shell and `src/main.tsx` entrypoint.

- [x] **Step 1: Run Vite's standard React TypeScript scaffold**

Create the parent directory, then run from it:

```powershell
New-Item -ItemType Directory -Force Frontend/OfficeWeb | Out-Null
Push-Location Frontend/OfficeWeb
npm create vite@latest hamoola-office-web -- --template react-ts
Pop-Location
```

Expected: Vite creates `package.json`, `index.html`, TypeScript configuration, and React source files.

- [x] **Step 2: Move the app shell and remove demo content**

Replace the generated component with an empty fragment at `src/app/App.tsx`; update `src/main.tsx` to import it. Remove the starter CSS, counter logic, logo/hero assets, asset imports, Vite favicon/icons, and their HTML references. Remove the generator's optional `oxlint` script, package, and `.oxlintrc.json` so the final dependency set contains only React/Vite app tooling. Retain only minimal global CSS needed for a clean blank root. Set the document title to `Hamoola Transport Office`.

- [x] **Step 3: Add feature folders and README**

Add `.gitkeep` to each empty directory: `src/core/api`, `src/core/auth`, `src/core/routing`, `src/features/dashboard`, `src/features/users`, `src/features/orders`, `src/features/offers`, `src/features/drivers`, `src/features/trips`, `src/features/finance`, and `src/shared`. Replace the generated README with the app purpose and `npm install`, `npm run dev`, and `npm run build` commands.

- [x] **Step 4: Install dependencies and verify production build**

Run from `Frontend/OfficeWeb/hamoola-office-web`:

```powershell
npm install
npm run build
```

Expected: npm exits successfully, `package-lock.json` exists, and Vite completes a production build.
