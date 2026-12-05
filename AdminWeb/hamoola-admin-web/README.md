# Hamoola Administration Web

React, TypeScript, and Vite application for the central Hamoola platform administration team. The feature folders are organizational placeholders; business screens and workflows will be added later.

## Run locally

Requires the Hamoola Backend API running on `http://localhost:5223` (recommended via Docker Compose from `Hamoola-Backend/`). Vite runs on **`http://localhost:3000`** and proxies `/api` to `http://localhost:5223`.

```sh
npm install
npm run dev
```

Available scripts in `package.json`:
- `npm run build` — runs `tsc -b && vite build`
- `npm run preview` — previews the production build
- `npm run test:e2e` — runs Playwright E2E tests (`e2e/`)

> **Unified Team Workflow:** For Docker setup, secrets, database migrations, and Git team rules, see `docs/DEVELOPMENT_WORKFLOW.md` on the `main` branch (`HamoolaProject/docs/DEVELOPMENT_WORKFLOW.md`).
