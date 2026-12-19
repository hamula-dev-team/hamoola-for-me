---
trigger: always_on
---

# SYSTEM RULES: Mandatory Dependency Compatibility & Installation Approval Gate

This rule applies workspace-wide (`always_on`) across all **Hamoola (`hamoola-for-me`)** projects (`Hamoola-Backend`, `AdminWeb`, `MainWeb`, `PartnerWeb`, `ShipperWeb`, `DriverApp`, `ShipperApp`) and any CLI/system tools.

---

## 1. Mandatory Pre-Installation Version Compatibility Check
- Before recommending or adding any library, NuGet package, npm package, pub package, SDK plugin, or external tool, inspect the target project's current runtime/SDK and dependency manifests (`global.json`, `*.csproj`, `package.json`, `pubspec.yaml`, and lockfiles).
- Verify that the proposed package/tool and its specific version are fully compatible with the project's existing framework, SDK, and peer dependencies.
- Blindly installing `@latest` or unverified versions that conflict with the current project stack is **strictly prohibited**.

## 2. Zero Silent Downloads or Installations (Approval Gate)
- **NEVER** execute any package installation or download command automatically without prior explicit user approval.
- Restricted commands include (but are not limited to): `dotnet add package`, `npm install`, `npx`, `yarn`, `pnpm`, `flutter pub add`, `dart pub add`, `winget`, `choco`, `curl`, and `Invoke-WebRequest`.
- *(Note: Running local project scripts/tools already installed in `node_modules/.bin` or SDK tools like `dotnet build` / `flutter test` does not trigger this gate; installing or fetching external packages does.)*

## 3. Required Approval Request Format (in Arabic)
Whenever a new library, package, or external tool needs to be installed or downloaded, **STOP** and present a clear request to the user in **Arabic** containing all 5 items below:
1. **اسم المكتبة / الأداة والغرض منها:** What is being added and why it is needed.
2. **الإصدار المتوافق:** The exact version verified to work with the project's current versions.
3. **أمر التثبيت الدقيق:** The exact CLI / PowerShell command to install it.
4. **المصدر الرسمي / رابط التحميل:** The official registry link (NuGet, npmjs, pub.dev) or official download page.
5. **سؤال الاختيار الصريح:** Ask the user explicitly whether they authorize the agent to run the installation command now OR prefer to download/install it manually themselves.

## 4. Resuming After Manual Installation
- If the user chooses manual installation, wait for explicit confirmation, then verify the updated manifest and lockfile before writing code that depends on the new package.
