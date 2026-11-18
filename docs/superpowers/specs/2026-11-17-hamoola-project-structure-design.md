# Hamoola Initial Project Structure Design

**Date:** 2026-11-17  
**Status:** Approved by user on 2026-11-17

## Intent

Establish the initial structure for Hamoola's existing .NET backend and three new frontend applications in the current repository root. The goal is a clear, runnable starting point while preserving existing backend projects and documentation. This stage is organizational scaffolding only; business implementation comes later.

## Current state

- `Hamoola.slnx` already references ten projects at their requested physical paths under `Backend`: one ASP.NET Core API, one BuildingBlocks library, and eight module libraries.
- All ten projects target .NET 10. The eight modules already contain `APIs`, `Application`, `Domain`, and `Infrastructure`; BuildingBlocks already contains `Common`, `Contracts`, and `Shared`.
- The solution file uses solution folders for grouping and will remain unchanged. Existing `.csproj` files have no project references.
- `docs` contains existing Arabic project documentation and ADRs. There is no root README, root `.gitignore`, `Backend/tests`, or frontend project yet. The directory is not a Git repository.
- Installed tool versions: .NET SDK 10.0.301, Flutter 3.38.2, Dart 3.10.0, Node.js 20.20.0, npm 10.8.2.

## Goals

- Create `Frontend/Mobile/hamoola-mobile`, `Frontend/OfficeWeb/hamoola-office-web`, and `Frontend/AdminWeb/hamoola-admin-web` as independent applications.
- Use the official Flutter and Vite generators, then remove template demo screens and organize the source folders as requested.
- Keep the mobile structure feature-based for `auth`, `trader`, and `driver`, and follow the existing approved mobile baseline architecture and dependency versions in the ADRs. The initial MVP does not add `onboarding` or `office` folders because the brief limits this setup to Trader and Driver.
- Add these requested feature folder placeholders to OfficeWeb: `dashboard`, `users`, `orders`, `offers`, `drivers`, `trips`, and `finance`.
- Add these requested feature folder placeholders to AdminWeb: `dashboard`, `users`, `offices`, `verification`, `monitoring`, `finance`, and `reports`.
- Do not implement screens, workflows, API calls, or authentication in either React application.
- Add `Backend/tests` as an empty organizational placeholder, plus a root README and multi-stack `.gitignore`.
- Resolve Flutter dependencies and build both web applications with the installed toolchains. Verify the existing .NET solution still builds and references the same projects.

## Non-goals

- No backend moves, renames, deletions, project-reference changes, or solution edits.
- No API endpoints, database setup, migrations, authentication, business services, UI screens, workflows, or hosting configuration.
- No additional business modules, third-party UI/state/API libraries for the React apps, GitHub setup, or deployment automation.
- No edits to existing documentation; the new design document and root README are additive.

## Approaches

1. **Official framework generators (selected by the user):** run Flutter's project generator and Vite's React TypeScript template, then trim sample content and add the requested feature-based folders. This keeps standard platform and build configuration and produces apps that can be resolved and built with the installed SDKs.
2. **Manual minimal skeletons:** hand-create only the listed files and directories. This produces less template output but duplicates framework setup and omits the standard scaffolding the task requests.

The generator approach is selected because standard Flutter and Vite scaffolds are explicitly requested and their SDKs are installed.

## Implementation decisions

- Preserve every existing backend project and file and all existing documentation. Keep the solution file at the repository root and do not modify it.
- Generate the mobile app for Android and iOS only, named `hamoola_mobile` with organization identifier `com.hamoola`. This identifier is a development placeholder and can be changed before distribution.
- Use the task's requested Flutter paths under `lib/core` and `lib/features`. Add the existing architecture's root app and GoRouter setup as an empty entry point, with no feature screens or business behavior.
- Use the Flutter dependency baseline already recorded in the mobile architecture document: `flutter_bloc ^8.1.6`, `equatable ^2.0.7`, `go_router ^14.8.1`, `google_fonts ^6.2.1`, `flutter_svg ^2.0.17`, `intl ^0.20.2`, and `flutter_lints ^6.0.0`, plus Flutter's SDK localization package. Remove the template-only `cupertino_icons` dependency. Keep the standard Flutter SDK test dependency and empty test directory, but add no tests.
- Generate the two web apps from Vite's `react-ts` template. Move the app shell into `src/app`, keep `src/main.tsx`, create the feature folders listed in the task, and leave the rendered app empty. Use only the generator's React and Vite dependencies.
- Preserve generator-produced platform and build configuration, package lockfiles, and public folders. Remove only demo assets and demo entrypoint content created during this task.
- Create `Backend/tests/.gitkeep` and `.gitkeep` markers for empty architecture folders so they remain visible.
- The root README will explain the project architecture, application locations, technologies, and basic build/run commands, and note that business implementation is a later stage.
- The root `.gitignore` will cover .NET/Visual Studio, Flutter/Dart, Node/Vite outputs, IDE-local files, and environment secrets while retaining lockfiles and non-secret configuration.

## Validation

- Confirm all expected folders and scaffold files exist.
- Run `dotnet build Hamoola.slnx` and compare the solution project paths with the current ten-project set.
- Run `flutter pub get` for the mobile app. Do not assume platform build tools are installed or attempt an Android/iOS build in this setup task.
- Run `npm install` and `npm run build` separately for both web apps.
- Do not add or run tests; the requested validation is dependency resolution and builds.
- Compare existing backend and documentation files to the pre-change inventory; report any unavailable tool or failed command plainly.

## Builder-owned details

- Exact generator template filenames and routine framework cleanup details.
- README wording and `.gitignore` ordering, as long as they satisfy the goals above.
