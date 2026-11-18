# Hamoola Root Structure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add root-level project guidance and ignore rules, plus the requested backend test placeholder, while verifying the existing solution remains intact.

**Architecture:** Keep `Hamoola.slnx` and all backend project files at their current paths. Add only root documentation/configuration and `Backend/tests/.gitkeep`; do not alter .NET project references.

**Tech Stack:** .NET SDK 10.0.301, Markdown, Git ignore patterns, Flutter, Node.js/npm.

**Spec:** `docs/superpowers/specs/2026-11-17-hamoola-project-structure-design.md`

## Global Constraints

- Preserve all existing backend projects and documentation.
- Keep `Hamoola.slnx` as the single backend solution and do not modify its project paths or references.
- Create `Backend/tests` as an organizational placeholder only.
- Root README must document the backend and all three frontend applications with basic run/build instructions.
- `.gitignore` must cover .NET/Visual Studio, Flutter/Dart, Node/Vite, local IDE files, and environment secrets while retaining lockfiles.
- Do not add or run tests; run only the explicitly requested builds and checks.

## Review Focus

- Solution project set must stay at ten paths; verify via solution listing/XML comparison and `dotnet build`.
- Existing backend and docs content must stay unchanged; compare the pre-change inventory after implementation.
- `.gitignore` must cover generated outputs and secrets without ignoring `pubspec.lock` or npm lockfiles; inspect patterns and filenames.
- README commands must refer to the actual generated paths and manifests; verify each target exists after app plans complete.
- No business functionality or new backend references should appear; inspect changed paths and build result.

---

### Task 1: Add the backend test placeholder

**Files:**
- Create: `Backend/tests/.gitkeep`

**Interfaces:**
- Consumes: existing backend structure.
- Produces: an empty `Backend/tests` directory.

- [x] **Step 1: Create the placeholder directory**

Create `Backend/tests/.gitkeep`. Add no project, test framework, or test code.

- [x] **Step 2: Verify the directory**

Run `Test-Path Backend/tests/.gitkeep` from the repository root. Expected: `True`.

### Task 2: Add the root `.gitignore`

**Files:**
- Create: `.gitignore`

**Interfaces:**
- Consumes: the approved stack list in the spec.
- Produces: ignore patterns for generated builds, IDE-local files, package caches, and secrets.

- [x] **Step 1: Add stack-specific ignore patterns**

Cover `bin/`, `obj/`, `TestResults/`, `.vs/`, `.idea/`, local `.vscode/`, `*.user`/`*.suo`, Flutter `.dart_tool/`, `.pub/`, `.pub-cache/`, Flutter build output, `node_modules/`, `.npm/`, npm caches, Vite `dist/`, `.env*` except `.env.example`, local `appsettings.*.Local.json`, certificate/key files, and local secret directories. Keep `package-lock.json`, `npm-shrinkwrap.json`, and `pubspec.lock` trackable.

- [x] **Step 2: Verify lockfile and secret patterns**

Inspect `.gitignore` and confirm that secret patterns are present and no rule excludes the lockfiles named above. Since the root is not a Git repository, do not use `git check-ignore`.

### Task 3: Create the root README

**Files:**
- Create: `README.md`

**Interfaces:**
- Consumes: the approved architecture and the paths produced by the mobile, OfficeWeb, and AdminWeb plans.
- Produces: concise project overview, architecture map, technology list, and run/build commands.

- [x] **Step 1: Document the repository layout**

Describe the .NET 10 Modular Monolith backend at `Backend`, the central API, BuildingBlocks, and the single `Hamoola.slnx`. List the eight existing modules: Identity, UserManagement, TransportRequests, OffersAgreements, Trips, Finance, Communication, and Administration. Describe the Flutter mobile app and two independent React/TypeScript/Vite apps at their exact paths.

- [x] **Step 2: Add local run/build instructions**

Document `dotnet build Hamoola.slnx` and `dotnet run --project Backend/Hamoola.API/Hamoola.API.csproj`; Flutter `flutter pub get` and `flutter run` from its app directory; and `npm install`, `npm run dev`, `npm run build` from each web app directory. State that business implementation is a later stage.

- [x] **Step 3: Verify README references**

After app plans complete, verify each referenced project path and manifest exists and each command matches its project manager.

### Task 4: Verify repository preservation and solution build

**Files:**
- Verify only: `Hamoola.slnx`, `Backend/**`, `docs/**`

**Interfaces:**
- Consumes: root/app artifacts from all plans.
- Produces: evidence that existing backend/docs are preserved and the solution builds.

- [x] **Step 1: Compare existing files**

Compare existing backend source/project files and all pre-existing docs against the pre-change path/hash inventory. Expected: every original file is present and unchanged.

- [x] **Step 2: Compare solution paths and build**

Run `dotnet sln Hamoola.slnx list` and confirm the same ten backend projects; then run `dotnet build Hamoola.slnx`. Expected: all ten projects build successfully and no frontend project is added to the solution.

- [x] **Step 3: Report validation accurately**

Record each command and result. Report any missing SDK, failed command, or deviation without presenting it as a pass.
