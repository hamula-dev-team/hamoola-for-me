# Hamoola Mobile Scaffold Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create the initial Flutter/Dart application for Hamoola's Trader and Driver MVP without adding screens or workflows.

**Architecture:** Use Flutter's generated Android/iOS project, then organize `lib` around the approved app shell, core services, and `auth`, `trader`, and `driver` features. Preserve Flutter's platform/build files and use the versions in the approved mobile architecture ADR.

**Tech Stack:** Flutter 3.38.2, Dart 3.10.0, Flutter localization, `flutter_bloc`, `equatable`, `go_router`, `google_fonts`, `flutter_svg`, `intl`, `flutter_lints`.

**Spec:** `docs/superpowers/specs/2026-11-17-hamoola-project-structure-design.md`

## Global Constraints

- Preserve all existing backend projects, solution paths, and documentation.
- Scaffold only Android and iOS targets; use project name `hamoola_mobile` and development organization identifier `com.hamoola`.
- Include mobile features `auth`, `trader`, and `driver`; do not add `onboarding` or `office` in this MVP scaffold.
- Add no feature screens, business logic, API calls, authentication, or workflows.
- Use dependency versions `flutter_bloc ^8.1.6`, `equatable ^2.0.7`, `go_router ^14.8.1`, `google_fonts ^6.2.1`, `flutter_svg ^2.0.17`, `intl ^0.20.2`, and `flutter_lints ^6.0.0`, plus Flutter SDK localization and test packages.
- Do not add tests. Run only the requested dependency resolution for Flutter.

## Review Focus

- Generated Flutter counter/demo content must not remain; confirm the root route builds as a blank app shell.
- Mobile feature paths must match `auth`, `trader`, and `driver`; verify all three directories exist.
- Platform folders must be `android` and `ios`; verify both were generated and no desktop/web platform is configured.
- The Android/iOS identifier must use the documented development placeholder; inspect generated platform configuration.
- Every approved package pin must be represented in `pubspec.yaml` and resolve; verify with `flutter pub get`.

---

### Task 1: Generate the Flutter application

**Files:**
- Create: `Frontend/Mobile/hamoola-mobile/**` through Flutter scaffolding.

**Interfaces:**
- Consumes: approved structure and SDK versions in the spec.
- Produces: a Flutter app named `hamoola_mobile` with Android and iOS platform files.

- [x] **Step 1: Run the standard Flutter generator**

Run from the repository root:

```powershell
flutter create --platforms=android,ios --project-name=hamoola_mobile --org=com.hamoola Frontend/Mobile/hamoola-mobile
```

Expected: the target folder contains `android/`, `ios/`, `lib/`, `test/`, `pubspec.yaml`, and `README.md`.

- [x] **Step 2: Confirm generated platform identity**

Inspect Android package configuration and iOS bundle identifier for the `com.hamoola` development organization. Correct only generated identifiers if the generator's naming differs; do not add production signing configuration.

### Task 2: Replace the sample app with the empty approved app shell

**Files:**
- Modify: `Frontend/Mobile/hamoola-mobile/pubspec.yaml`
- Modify: `Frontend/Mobile/hamoola-mobile/lib/main.dart`
- Create: `Frontend/Mobile/hamoola-mobile/lib/app.dart`
- Create: `Frontend/Mobile/hamoola-mobile/lib/core/routing/app_router.dart`
- Delete: generated `Frontend/Mobile/hamoola-mobile/test/widget_test.dart`
- Create: `Frontend/Mobile/hamoola-mobile/test/.gitkeep`

**Interfaces:**
- Consumes: generated Flutter app from Task 1.
- Produces: `main.dart` launching `HamoolaApp`; `HamoolaApp` uses `MaterialApp.router`; the root GoRouter route renders an empty widget.

- [x] **Step 1: Set the approved dependency baseline**

Add `flutter_bloc: ^8.1.6`, `equatable: ^2.0.7`, `go_router: ^14.8.1`, `google_fonts: ^6.2.1`, `flutter_svg: ^2.0.17`, and `intl: ^0.20.2`. Add `flutter_localizations` from the Flutter SDK and retain `flutter_test` and `flutter_lints: ^6.0.0` as development dependencies. Remove the template-only `cupertino_icons` dependency.

- [x] **Step 2: Replace the counter sample**

Create `HamoolaApp` with `MaterialApp.router`, Arabic locale/localizations, and the minimal default theme required by the approved architecture. Configure `app_router.dart` with only `/`, returning `const SizedBox.shrink()`. Keep `main.dart` limited to `runApp(const HamoolaApp())`.

- [x] **Step 3: Remove generated demo test code**

Delete only the generated counter `test/widget_test.dart`; add `test/.gitkeep` so the requested test directory remains present. Add no replacement test.

- [x] **Step 4: Verify dependency resolution**

Run from `Frontend/Mobile/hamoola-mobile`:

```powershell
flutter pub get
```

Expected: command exits successfully and creates/updates `pubspec.lock` with the approved constraints.

### Task 3: Add the requested feature-based source structure and README

**Files:**
- Create: `Frontend/Mobile/hamoola-mobile/lib/core/network/.gitkeep`
- Create: `Frontend/Mobile/hamoola-mobile/lib/core/storage/.gitkeep`
- Create: `Frontend/Mobile/hamoola-mobile/lib/core/shared/.gitkeep`
- Create: `Frontend/Mobile/hamoola-mobile/lib/features/auth/.gitkeep`
- Create: `Frontend/Mobile/hamoola-mobile/lib/features/trader/.gitkeep`
- Create: `Frontend/Mobile/hamoola-mobile/lib/features/driver/.gitkeep`
- Modify: `Frontend/Mobile/hamoola-mobile/README.md`

**Interfaces:**
- Consumes: `HamoolaApp` and app router from Task 2.
- Produces: visible empty feature directories and accurate local setup instructions.

- [x] **Step 1: Create empty architecture directories**

Create each listed directory with only a `.gitkeep`. Do not add feature files or application behavior.

- [x] **Step 2: Replace the generated README**

Document that this is Hamoola's Flutter Trader/Driver mobile app and provide `flutter pub get` and `flutter run` instructions. State that feature implementation comes later.

- [x] **Step 3: Verify structure and resolve packages**

Run:

```powershell
Get-ChildItem lib -Directory -Recurse
flutter pub get
```

Expected: `core/network`, `routing`, `storage`, `shared`, and `features/auth`, `features/trader`, `features/driver` exist; dependency resolution succeeds.
