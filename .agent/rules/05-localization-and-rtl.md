---
trigger: glob
globs: "**/Hamoola-Backend/**/*.cs, **/Hamoola-Backend/**/*.resx, **/AdminWeb/**/*, **/MainWeb/**/*, **/PartnerWeb/**/*, **/ShipperWeb/**/*, **/DriverApp/**/*, **/ShipperApp/**/*"
---

# SYSTEM RULES: Hamoola Zero-Hardcoded-Copy, Centralized Error Catalog & `AR`/`EN` (`RTL`/`LTR`) Standard

Every screen, form, validation rule, and API endpoint across **Hamoola (`hamoola-for-me`)** MUST decouple user-facing text and error messages from source code, while supporting native **Arabic (`ar` / `RTL`)** and **English (`en` / `LTR`)**.

---

## 1. GOLDEN RULE: ZERO HARDCODED USER-FACING STRINGS IN CODE
- **Strictly Banned Across All 7 Projects:**
  - Never write literal Arabic or English user-facing strings inside React components (`.tsx`), TypeScript validators/hooks (`.ts`), Flutter widgets/controllers (`.dart`), or C# `Domain`/`Application` classes (`.cs`).
  - **No Inline Fallbacks:** Never pass hardcoded default text inside translation calls (e.g., `t('screens.LoginScreen.title', 'Sign In')` is **banned**).
- **Mandatory Bilingual Parity:**
  - Every localization key added or updated MUST exist in **both** Arabic (`ar`) and English (`en`) files in the same commit/task.

---

## 2. CENTRALIZED CONTROL OVER ALL 3 SOURCES OF ERROR MESSAGES

### Source A: Backend Endpoint Business & Validation Errors (`Hamoola-Backend`)
1. **Hierarchical Self-Locating Key:**
   - `Domain` and `Application` layers emit only deterministic keys (with optional formatting `Args`, **never** hardcoded Arabic or English messages) formatted as:
     `<ModuleName>.<Area>.<FeatureOrEntity>.<OutcomeCase>` (or `Common.<Category>.<Case>` / `Auth.<Case>`).
2. **Standard `.NET .resx` Resource Files (`en` Fallback + `ar`):**
   - Generic fallbacks (`Common.*`, `Auth.*`, `Concurrency.*`): `Hamoola.BuildingBlocks/Resources/SharedResource.resx` (`en`) and `SharedResource.ar.resx` (`ar`).
   - Module messages: `Modules/<ModuleName>/Hamoola.Modules.<ModuleName>/Resources/<ModuleName>Resource.resx` (`en`) and `<ModuleName>Resource.ar.resx` (`ar`).
   - Configure `UseRequestLocalization` with `DefaultRequestCulture("en")` (safe API fallback when `Accept-Language` header is omitted) and supported cultures `["en", "ar"]` resolved from `Accept-Language` (all Hamoola client portals default UI to `ar` and explicitly send `Accept-Language`).
3. **API Envelope (`ApiResponse<T>`):**
   - Returns `code` (hierarchical key), `message` (localized text via `IStringLocalizer`), `validationErrors`, and `traceId`.

### Source B: Client-Side Form & Input Validation Errors (Web & Mobile)
- Form schemas (`*Validation.ts`) and Flutter validators (`form_validators.dart`) **MUST NOT** emit raw sentences—only localization keys (e.g., `validation.common.required`, `screens.LoginScreen.errors.otpLength`) resolved at render time via `Rule 09`.

### Source C: System, Network & HTTP Transport Errors (Web & Mobile)
- Maintain centralized `errors` keys in base localization files (`common.json` for Web; `app_ar.arb` / `app_en.arb` for Mobile) covering:
  `errors.network.offline`, `errors.network.timeout`, `errors.http.unauthorized` (`401`), `errors.http.forbidden` (`403`), `errors.http.notFound` (`404`), `errors.http.conflict` (`409`), `errors.http.serverError` (`500`), and `errors.unknown`.
- Display localized `ApiResponse<T>.message` when returned by the backend (unless intentionally mapped locally by `code`); display the centralized `errors.*` key on transport failure.

---

## 3. WEB PORTALS (`AdminWeb`, `MainWeb`, `PartnerWeb`, `ShipperWeb`)
1. **Screen-Organized Translation Files (`src/shared/i18n/locales/`):**
   - Split into `common.json` (shared buttons, navigation, `validation.*`, `errors.*`, `actions.*`) and per-feature `<feature>.json` for both `ar/` and `en/`.
   - Use i18next namespace notation cleanly when referencing shared keys (`common:actions.close`, `common:errors.network.offline`) and nest feature screen copy under `screens.<ScreenName>.*`.
2. **Bidirectional Layout (`RTL` + `LTR`):**
   - Synchronize `<html lang="ar" dir="rtl">` (default) and `<html lang="en" dir="ltr">` with active locale.
   - **BANNED:** Physical horizontal utilities (`ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`, `text-left`, `text-right`, `border-l-*`, `border-r-*`).
   - **MANDATORY:** Logical utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`, `border-s-*`, `border-e-*`) and `rtl:rotate-180` on directional icons.
3. **API Language Header:** HTTP wrapper in `src/shared/api/` must attach `Accept-Language: ar` or `en` on every request.

---

## 4. MOBILE APPS (`DriverApp`, `ShipperApp`)
1. **Screen-Prefixed ARB Keys (`lib/l10n/app_ar.arb` & `app_en.arb`):**
   - Access text exclusively via generated `AppLocalizations` (`context.l10n`).
   - Prefix screen keys with `screen<ScreenName><Element>` and error keys with `error<Category><Case>`, documenting screen usage in `app_en.arb` `@key` metadata.
2. **Bidirectional Flutter Widgets (`RTL` + `LTR`):**
   - **BANNED:** `EdgeInsets.only(left/right)`, `Alignment.centerLeft/Right`, `Positioned(left/right)`.
   - **MANDATORY:** `EdgeInsetsDirectional`, `AlignmentDirectional`, `BorderRadiusDirectional`, `PositionedDirectional`, and `matchTextDirection: true` on directional icons.
3. **API Language Header:** `http` client adapter in `lib/core/` must attach `Accept-Language: ar` or `en` on every request.

---

## 5. MANDATORY CODE REVIEW REJECTION GATE
Immediately reject any code change containing:
- [ ] Any literal Arabic or English user-facing string in `.tsx`, `.ts`, `.dart`, or Backend `Domain`/`Application` `.cs` (including inline fallback strings in `t()`).
- [ ] Any form validator emitting raw text instead of a localization key.
- [ ] Any Backend endpoint missing `.resx` / `.ar.resx` entries or using non-hierarchical error codes, OR any Web/Mobile screen missing `ar`/`en` parity in `.json` / `.arb` files.
- [ ] Any physical `left`/`right` CSS classes or Flutter directional offsets breaking `RTL`/`LTR` symmetry.
