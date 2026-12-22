---
trigger: always_on
---

# SYSTEM RULES: Hamoola Zero-Hardcoded-Copy, Centralized Error Catalog & `AR`/`EN` (`RTL`/`LTR`) Standard

Every screen, form, validation rule, and API endpoint across **Hamoola (`hamoola-for-me`)** MUST completely decouple user-facing text and error messages from source code, while supporting native **Arabic (`ar` / `RTL`)** and **English (`en` / `LTR`)**.

---

## 1. GOLDEN RULE: ZERO HARDCODED USER-FACING STRINGS IN CODE

- **Strictly Banned Across All 7 Projects:**
  - Never write literal Arabic or English user-facing strings inside React components (`.tsx`), TypeScript validators/hooks (`.ts`), Flutter widgets/controllers (`.dart`), or C# `Domain`/`Application` classes (`.cs`).
  - **No Inline Fallbacks:** Never pass hardcoded default text inside translation calls (e.g., `t('login.title', 'Sign In')` is **banned**; use `t('screens.LoginScreen.title')` only).
- **Mandatory Bilingual Parity:**
  - Every key added or updated MUST exist in **both** Arabic (`ar`) and English (`en`) files in the same commit/task.

---

## 2. CENTRALIZED CONTROL OVER ALL 3 SOURCES OF ERROR MESSAGES

The user must be able to find and edit the exact Arabic or English text of **any** error message without reading business logic or UI components.

### Source A: Backend Endpoint Business & Validation Errors (`Hamoola-Backend`)
1. **Hierarchical Self-Locating Key (Zero Hardcoded Strings):**
   - `Domain` and `Application` layers emit **zero** Arabic or English user-facing strings; they emit only deterministic keys via `DomainError` / `Result`:
     `<ModuleName>.<Area>.<Feature>.<OutcomeCase>` (or `Common.*`).
   - Optional formatting values are passed through `DomainError.Args` (e.g., counts, minutes, limits).
2. **Standard `.NET` `.resx` Localization Resources (`IStringLocalizer`):**
   - Store localized strings per module inside `Resources/`:
     - `Hamoola-Backend/Modules/<ModuleName>/Hamoola.Modules.<ModuleName>/Resources/<ModuleName>Resource.cs`
     - `Hamoola-Backend/Modules/<ModuleName>/Hamoola.Modules.<ModuleName>/Resources/<ModuleName>Resource.resx` (**Default English `en`**)
     - `Hamoola-Backend/Modules/<ModuleName>/Hamoola.Modules.<ModuleName>/Resources/<ModuleName>Resource.ar.resx` (**Arabic resolved via `Accept-Language: ar`**)
   - Generic cross-cutting keys (`Common.Auth.Unauthorized`, `Common.Auth.Forbidden`, `Common.Concurrency.Conflict`, `Common.Concurrency.InvalidToken`, `Common.NotFound`, `Common.ValidationFailed`, `Common.UnexpectedError`) live in `Hamoola.BuildingBlocks/Resources/SharedResource.resx` & `SharedResource.ar.resx`.
   - `UseRequestLocalization` configures **`en`** as `DefaultRequestCulture` with `SupportedCultures = ["en", "ar"]` and `AcceptLanguageHeaderRequestCultureProvider`.
   - `Hamoola.ArchitectureTests` must verify **100% key parity** between every `*.resx` and `*.ar.resx`.
3. **API Envelope (`ApiResponse<T>`) & `EndpointResultMapper`:**
   - `EndpointResultMapper` resolves `DomainError.Code` and `FieldErrors` first from `IStringLocalizer<TModuleResource>` and then `IStringLocalizer<SharedResource>`, returning:
     `{ success, data, code, message, validationErrors, meta, traceId }`.

### Source B: Client-Side Form & Input Validation Errors (Web & Mobile)
- **Validators Emit Keys, Never Text:**
  - Form schemas (e.g., Zod/Yup in Web) and field validators (in Flutter) **MUST NOT** contain hardcoded error sentences.
  - They must return structured validation keys (e.g., `validation.common.required`, `validation.phone.invalidFormat`, `screens.LoginScreen.errors.otpLength`) resolved through the localization layer at render time.

### Source C: System, Network & HTTP Transport Errors (Web & Mobile)
- Every Web portal and Mobile app must maintain a centralized `errors` catalog inside its base localization file (`common.ar.json` / `common.en.json` for Web; `app_ar.arb` / `app_en.arb` for Mobile) covering:
  - `errors.network.offline`
  - `errors.network.timeout`
  - `errors.http.unauthorized` (`401`)
  - `errors.http.forbidden` (`403`)
  - `errors.http.notFound` (`404`)
  - `errors.http.conflict` (`409`)
  - `errors.http.serverError` (`500`)
  - `errors.unknown`
- When an API response provides a localized `ApiResponse<T>.message`, display it directly (unless overridden locally by `code`); when a transport failure occurs before reaching the backend, display the corresponding centralized `errors.*` key.

---

## 3. WEB PORTALS (`AdminWeb`, `MainWeb`, `PartnerWeb`, `ShipperWeb`): SCREEN-MAPPED COPY & `RTL`/`LTR`

1. **Screen-Organized Translation Files (`src/shared/i18n/locales/`):**
   - Split translations cleanly into `common.json` (shared buttons, navigation, `validation.*`, `errors.*`) and per-feature files (`<feature>.json` for both `ar/` and `en/`).
   - Inside every feature file, nest all screen copy strictly under `screens.<ScreenName>.*`:
     ```json
     {
       "screens": {
         "DriverVerificationScreen": {
           "title": "...",
           "subtitle": "...",
           "approveButton": "...",
           "rejectButton": "...",
           "emptyState": "...",
           "errors": {
             "rejectionReasonRequired": "..."
           }
         }
       }
     }
     ```
2. **Bidirectional Layout (`RTL` + `LTR`):**
   - Synchronize `<html lang="ar" dir="rtl">` and `<html lang="en" dir="ltr">` with the active locale.
   - **BANNED:** Physical horizontal utilities (`ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`, `text-left`, `text-right`, `border-l-*`, `border-r-*`).
   - **MANDATORY:** Logical directional utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`, `border-s-*`, `border-e-*`) and `rtl:rotate-180` on directional icons.
3. **API Language Header:**
   - HTTP interceptors must automatically attach `Accept-Language: ar` or `Accept-Language: en` on every request.

---

## 4. MOBILE APPS (`DriverApp`, `ShipperApp`): SCREEN-MAPPED ARB & `RTL`/`LTR`

1. **Screen-Prefixed ARB Keys (`lib/l10n/app_ar.arb` & `app_en.arb`):**
   - Access all text exclusively via generated `AppLocalizations` (`context.l10n`).
   - Prefix every screen key with `screen<ScreenName><Element>` (e.g., `screenTripDetailsTitle`, `screenTripDetailsStartBtn`) and every error key with `error<Category><Case>` (e.g., `errorNetworkOffline`, `errorValidationPhoneRequired`).
   - Include `@key` metadata descriptions in `app_en.arb` documenting which screen uses the key.
2. **Bidirectional Flutter Widgets (`RTL` + `LTR`):**
   - **BANNED:** `EdgeInsets.only(left/right)`, `Alignment.centerLeft/Right`, `Positioned(left/right)`.
   - **MANDATORY:** `EdgeInsetsDirectional`, `AlignmentDirectional`, `BorderRadiusDirectional`, `PositionedDirectional`, and `matchTextDirection: true` on directional icons.
3. **API Language Header:**
   - Dio/HTTP interceptors in `lib/core/` must send `Accept-Language: ar` or `Accept-Language: en` on every request.

---

## 5. MANDATORY CODE REVIEW REJECTION GATE

Immediately reject any code change that contains:
- [ ] Any literal Arabic or English user-facing string inside `.tsx`, `.ts`, `.dart`, or backend `Domain`/`Application` `.cs` files (including inline fallback strings in `t()`).
- [ ] Any form validator emitting raw text instead of a localization key.
- [ ] Any backend endpoint missing entries in `<Feature>.ar.json` or `<Feature>.en.json`, or using non-hierarchical keys.
- [ ] Any physical `left`/`right` CSS classes or Flutter directional offsets breaking `RTL`/`LTR` symmetry.
