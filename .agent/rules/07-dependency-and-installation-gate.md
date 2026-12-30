---
trigger: always_on
---

# SYSTEM RULES: Mandatory Dependency Compatibility, Unified Version Matrix & Installation Approval Gate

This rule applies workspace-wide (`always_on`) across all **Hamoola (`hamoola-for-me`)** projects (`Hamoola-Backend`, `AdminWeb`, `MainWeb`, `PartnerWeb`, `ShipperWeb`, `DriverApp`, `ShipperApp`) and any CLI/system tools.

---

## 1. Mandatory Pre-Installation Version Compatibility & Central Governance
* Before recommending or adding any library, NuGet package, npm package, pub package, SDK plugin, or external tool, inspect the target project's current runtime/SDK and dependency manifests (`global.json`, `Directory.Packages.props`, `*.csproj`, `package.json`, `pubspec.yaml`, and lockfiles).
* Verify that the proposed package/tool and its specific version are fully compatible with the project's existing framework, SDK, and peer dependencies.
* Blindly installing `@latest` or unverified versions that conflict with the current project stack is **strictly prohibited**.
* **`Hamoola-Backend` Central Package Management (`Directory.Packages.props`):** All `.NET 10` NuGet versions MUST be declared once in `Hamoola-Backend/Directory.Packages.props` (`ManagePackageVersionsCentrally=true`). Individual `.csproj` files MUST omit `Version="..."` on `<PackageReference />` so module versions never drift.

## 2. Canonical Approved Stack & Package Baseline (All 7 Projects)
* **SDKs, Runtimes & Database:**
  * `.NET SDK`: `10.0.202+` (`rollForward: latestFeature`, target `net10.0`, test runner `Microsoft.Testing.Platform` in `Hamoola-Backend/global.json`).
  * `PostgreSQL`: `18` + `PostGIS 3.x` (`pg_trgm`, `btree_gist`).
  * `Node.js`: `>=20.19.0` (`npm 10.x`).
  * `Flutter / Dart`: `Flutter 3.50.x` (`Dart SDK ^3.14.0`).
* **`Hamoola-Backend` (`Directory.Packages.props`):**
  * Persistence & Spatial: `Npgsql.EntityFrameworkCore.PostgreSQL` `10.0.0`, `Npgsql.EntityFrameworkCore.PostgreSQL.NetTopologySuite` `10.0.0`, `EFCore.NamingConventions` `10.0.1`, `Microsoft.EntityFrameworkCore.Design` `10.0.0`, `Dapper` `2.1.100`.
  * Auth, Security & API: `Microsoft.AspNetCore.Authentication.JwtBearer` `10.0.0`, `BCrypt.Net-Next` `4.0.3`, `libphonenumber-csharp` `9.0.43`, `Swashbuckle.AspNetCore` `11.0.1`, `System.Security.Cryptography.Pkcs` `9.0.21`.
  * Automated Testing: `Microsoft.NET.Test.Sdk` `18.13.0`, `xunit.v3` `4.0.4`, `xunit.runner.visualstudio` `4.0.2`.
* **Web Portals (`AdminWeb`, `ShipperWeb`, `PartnerWeb`, `MainWeb`):**
  * Core & Build: `react` `^19.3.1`, `react-dom` `^19.3.1`, `react-router-dom` `^7.18.7`, `typescript` `~7.0.2`, `vite` `^8.4.0`, `@vitejs/plugin-react` `^6.3.0`.
  * Styling & Icons: `tailwindcss` `^4.3.5`, `@tailwindcss/vite` `^4.3.5`, `clsx` `^2.1.1`, `tailwind-merge` `^3.7.3`, `flag-icons` `^7.8.0`, `@codavaio/codava-payment-icons-react` `^1.2.2` (Tier 2 official payment brand marks only; external Tier 1 UI icon libraries such as `lucide-react` remain prohibited per `Rule 08` — use local `AppIcon`).
  * i18n, GIS & PWA: `i18next` `^27.2.12`, `react-i18next` `^18.0.3`, `maplibre-gl` `^6.22.0`, `workbox-window` `^7.4.1`, `vite-plugin-pwa` `^2.0.0`.
  * Linting & Testing: `oxlint` `^1.94.0`, `vitest` `^4.1.12`, `@testing-library/react` `^16.3.3`, `@testing-library/jest-dom` `^6.9.1`, `jsdom` `^29.1.1`, `@playwright/test` `^1.66.1`, `@types/node` `^26.6.6`, `@types/react` `^19.3.0`, `@types/react-dom` `^19.3.0`.
* **Mobile Apps (`ShipperApp`, `DriverApp`):**
  * Core & Network: `go_router` `^14.8.1`, `flutter_svg` `^2.0.17`, `intl` `^0.20.2`, `http` `^1.2.2`, `url_launcher` `^6.3.2`, `firebase_core` `^4.15.0`, `shared_preferences` `^2.5.5`, `flutter_secure_storage` `11.1.1`, `connectivity_plus` `7.3.1` (`7.3.2` in `DriverApp` where `geolocator` is not installed; `7.3.1` required alongside `geolocator` `14.2.0` due to Linux `dbus` transitive constraint), `flutter_lints` `^6.0.0`.
  * Maps & Location: `maplibre_gl` `0.28.1`, `geolocator` `14.2.0` (`flutter_map` is legacy-only in `DriverApp` until migrated to `maplibre_gl`; never add `flutter_map`).
  * Local SQLite & Media: `sqflite` `2.4.2+1` (`sqflite_common_ffi` `2.4.0+3`) and `drift` `2.36.0` (`drift_flutter` `0.3.1`, `build_runner` `^2.17.2`) — keep isolated while mobile is frozen and converge onto a single SQLite engine before unfreezing mobile work; media: `image_picker` `1.2.1`, `flutter_image_compress` `2.4.0`.

## 3. Zero Silent Downloads or Installations (Approval Gate)
* **NEVER** execute any package installation or download command automatically without prior explicit user approval.
* Restricted commands include (but are not limited to): `dotnet add package`, `npm install`, `npx`, `yarn`, `pnpm`, `flutter pub add`, `dart pub add`, `winget`, `choco`, `curl`, and `Invoke-WebRequest`.
* *(Note: Running local project scripts/tools already installed in `node_modules/.bin` or SDK tools like `dotnet build` / `flutter test` does not trigger this gate; installing or fetching new/upgraded external packages does.)*

## 4. Required Approval Request Format (in Arabic)
Whenever a new or upgraded library, package, or external tool needs to be installed or downloaded, **STOP** and present a clear request to the user in **Arabic** containing all 5 items below:
1. **اسم المكتبة / الأداة والغرض منها:** What is being added/upgraded and why it is needed.
2. **الإصدار المتوافق:** The exact version verified against the Canonical Approved Baseline above.
3. **أمر التثبيت الدقيق:** The exact CLI / PowerShell command to install it.
4. **المصدر الرسمي / رابط التحميل:** The official registry link (NuGet, npmjs, pub.dev) or official download page.
5. **سؤال الاختيار الصريح:** Ask the user explicitly whether they authorize the agent to run the installation command now OR prefer to download/install it manually themselves.

## 5. Resuming After Manual Installation
* If the user chooses manual installation, wait for explicit confirmation, then verify the updated manifest and lockfile before writing code that depends on the new package.
