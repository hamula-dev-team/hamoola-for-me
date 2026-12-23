---
trigger: glob
globs: "**/DriverApp/**/*.dart, **/ShipperApp/**/*.dart, **/DriverApp/**/pubspec.yaml, **/ShipperApp/**/pubspec.yaml"
---

# SYSTEM RULES: Hamoola Mobile Apps Architecture (Feature-First Flutter)

Apply a pragmatic **Feature-First Layered Architecture** governed by [`FRONTEND_DESIGN_GUIDELINES.md`](../../FRONTEND_DESIGN_GUIDELINES.md) across `DriverApp` and `ShipperApp`:

1. **App-Local Directory Structure (`lib/`) & Reusability:**
   - `lib/core/`: App-local HTTP client & headers (`Accept-Language`, auth, retry/timeout), secure storage, SQLite DB manager, `go_router` configuration, theme (`HamoulaSemanticTheme` / `HamoulaDriverSemanticTheme`), sequential validation helpers, and `AppIcon` vectors.
   - `lib/shared/`: App-local reusable widgets and extensions (never shared across `DriverApp` and `ShipperApp`). **Check `lib/shared/` and `lib/core/` first** before creating duplicate widgets/helpers (`DRY`).
   - `lib/features/<feature_name>/`: `data/` (`*_repository.dart`, `*_service.dart`), `domain/` (`*_models.dart`), `presentation/` (`*_screen.dart`, `*_view.dart` / `*_widget.dart`, `*_controller.dart`). Never create empty placeholder directories.
2. **Standardized Flutter Stack (Locked to Actual Codebase):**
   - **State Management:** Use lightweight **`ChangeNotifier` / `ValueNotifier` feature controllers** (`*_controller.dart`) with explicit `dispose()` cleanup—never introduce `Riverpod`, `Bloc`, or `GetX` ad-hoc.
   - **Routing:** Use **`go_router`** (`lib/core/router/app_router.dart`) with strict role/verification guards.
   - **HTTP & Serialization:** Use **`http`** wrapped in `lib/core/` client adapters (`05-localization-and-rtl.md` `Accept-Language` header, typed `ApiResponse<T>` error mapping); never call raw `http` inside `presentation/`.
   - **Maps (`MapLibre` Standard):** Use **`maplibre_gl`** (`ShipperApp` standard). *(Note: `DriverApp` currently holds legacy `flutter_map` in `pubspec.yaml`; migrate `DriverApp` to `maplibre_gl` during its navigation/tracking slices—never add new `flutter_map` dependencies.)*
3. **Divide & Conquer, SOLID & Offline Resilience (`SQLite`):**
   - Keep screens (`<= 220` lines) and widgets/controllers (`<= 200` lines) focused; keep `presentation/` strictly declarative with zero HTTP/JSON parsing or direct SQLite queries.
   - **Local SQLite Governance (`sqflite` & Temporary `drift` Isolation):** Use `cached_*` tables for synced backend catalogs (`catalog_versions` delta sync) and `local_*` tables for drafts/offline queues (`00-workspace-boundaries.md` §5). Every SQLite schema change MUST increment `version` and implement deterministic `onUpgrade` migrations plus retention cleanup without losing active drafts or queued `DriverApp` milestones/`ePOD` actions. *(Temporary transition note: in `ShipperApp`, `lib/core/database/` uses `drift` for Identity while `lib/core/storage/database/` uses `sqflite` for shipment drafts — keep them strictly isolated during mobile freeze and converge onto one SQLite engine before unfreezing `PH06–PH07`.)*
4. **Mobile Feedback, Security & Performance Hygiene:**
   - **Feedback Boundary:** Client-side form validation errors stay strictly inline per **`Rule 09`** (`09-sequential-validation-and-feedback.md`). Transient action results, network timeouts, and `409` conflicts display via a centralized direction-aware `SnackBar` / banner helper using `HamoulaSemanticTheme` / `HamoulaDriverSemanticTheme` tokens—never duplicating an error banner above an `<EmptyState>` showing the same error.
   - **Security & Uploads:** Store auth tokens/session secrets in secure platform storage (not plaintext `SharedPreferences`), validate `ePOD`/KYC media size & type before upload, and never log tokens, phone numbers/PII, or coordinates in release logs.
   - **Build Performance:** Use `const` widgets, `ListView.builder` / `SliverList` for dynamic lists, isolate map canvases (`RepaintBoundary`) from form repaints, never run async I/O in `build()`, and `dispose()` all controllers, `FocusNode`s, and subscriptions.
5. **Mobile Verification Gates:**
   - Verify every mobile change with `flutter analyze` (`0` issues) and `flutter test` covering controllers, validation order (`Rule 09`), `sqflite` (`sqflite_common_ffi`) migrations/repositories, and key widget RTL/theme rendering.
