import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PlannedFeaturePage } from '../shared/pages/PlannedFeaturePage.tsx';

const DraftsListPage = lazy(async () => {
  const m = await import('../features/loads/index.ts');
  return { default: m.DraftsListPage };
});

const LoadDraftWorkspacePage = lazy(async () => {
  const m = await import('../features/loads/index.ts');
  return { default: m.LoadDraftWorkspacePage };
});

const ActiveLoadsPage = lazy(async () => {
  const m = await import('../features/loads/index.ts');
  return { default: m.ActiveLoadsPage };
});

const ActiveLoadMarketplacePage = lazy(async () => {
  const m = await import('../features/loads/index.ts');
  return { default: m.ActiveLoadMarketplacePage };
});

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
}

export function ShipperRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Navigate to="/loads/drafts" replace />} />
          <Route path="/loads/drafts" element={<DraftsListPage />} />
          <Route path="/loads/new" element={<LoadDraftWorkspacePage />} />
          <Route
            path="/loads/drafts/:loadId"
            element={<LoadDraftWorkspacePage />}
          />
          <Route path="/loads/active" element={<ActiveLoadsPage />} />
          <Route
            path="/loads/active/:loadId"
            element={<ActiveLoadMarketplacePage />}
          />
          <Route
            path="/saved-locations"
            element={
              <PlannedFeaturePage
                titleKey="nav.items.savedLocations"
                icon="mapPin"
              />
            }
          />
          <Route
            path="/wallet"
            element={
              <PlannedFeaturePage
                titleKey="nav.items.wallet"
                icon="wallet"
              />
            }
          />
          <Route path="*" element={<Navigate to="/loads/drafts" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
