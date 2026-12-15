---
trigger: glob
globs: "DriverApp/**/*.dart, ShipperApp/**/*.dart, DriverApp/**/pubspec.yaml, ShipperApp/**/pubspec.yaml"
---

# SYSTEM RULES: Hamoola Mobile Apps Architecture (Feature-First Flutter)

Apply a pragmatic **Feature-First Layered Architecture** across `DriverApp` and `ShipperApp`:

1. **App-Local Directory Structure (`lib/`):**
   - `lib/core/`: App-local HTTP client & interceptors (auth, localization header, retry/timeout), secure storage, navigation/router, theme, error mapping, and app-level localization.
   - `lib/shared/`: App-local reusable widgets and extensions (never shared across `DriverApp` and `ShipperApp`).
   - `lib/features/<feature_name>/`:
     - `data/`: API data sources, JSON serialization DTOs, and repository implementations.
     - `domain/`: Lightweight immutable models, enums, and abstract repository contracts (only when business/offline mapping complexity warrants it).
     - `presentation/`: Screens, widgets, and state controllers/notifiers.
2. **Separation of Concerns:**
   - **UI Widgets (`presentation/`)** must remain declarative and free of raw HTTP calls, JSON parsing, or direct storage access.
   - **Repositories (`data/`)** translate `Hamoola-Backend` `ApiResponse<T>` envelopes and HTTP errors into typed domain/failure results.
3. **Mobile Resilience & Hygiene:**
   - Always handle loading, empty, offline/timeout, and backend validation error states explicitly in UI flows (especially critical for `DriverApp` in low-connectivity transit zones).
   - Keep `DriverApp` and `ShipperApp` strictly tailored to their respective user journeys without unused code from the other app.
   - Do not create empty placeholder folders; add subdirectories only when files exist.
