# Hamoola

Hamoola is a logistics and transportation platform. This repository contains one .NET backend and three independent client applications.

## Architecture

- **Backend:** .NET 10 and ASP.NET Core, organized as a modular monolith. `Hamoola.API` is the central API project; eight business modules and the optional BuildingBlocks project are grouped under `Backend/`.
- **Mobile:** Flutter and Dart at `Frontend/Mobile/hamoola-mobile`, initially organized for Trader and Driver features.
- **Transport Office Web:** React, TypeScript, and Vite at `Frontend/OfficeWeb/hamoola-office-web` for managers, accountants, and operations employees.
- **Administration Web:** React, TypeScript, and Vite at `Frontend/AdminWeb/hamoola-admin-web` for the central Hamoola administration team.
- **Solution:** `Hamoola.slnx` is the single .NET backend solution. The frontend applications remain independent of it.
- **Documentation:** Existing architecture and project documents are in `docs/`.

The eight backend modules are Identity, UserManagement, TransportRequests, OffersAgreements, Trips, Finance, Communication, and Administration.

## Build and run

### Backend

From the repository root:

```sh
dotnet build Hamoola.slnx
dotnet run --project Backend/Hamoola.API/Hamoola.API.csproj
```

### Mobile

Install Flutter and an Android emulator/device or iOS development target. From `Frontend/Mobile/hamoola-mobile`:

```sh
flutter pub get
flutter run
```

### Transport Office Web

From `Frontend/OfficeWeb/hamoola-office-web`:

```sh
npm install
npm run dev
npm run build
```

### Administration Web

From `Frontend/AdminWeb/hamoola-admin-web`:

```sh
npm install
npm run dev
npm run build
```

These applications establish the initial project structure. Detailed business implementation, application screens, and workflows will be added in later stages.
