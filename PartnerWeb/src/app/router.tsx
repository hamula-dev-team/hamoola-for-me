import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PlannedFeaturePage } from '../shared/pages/PlannedFeaturePage.tsx';

const MarketplaceLoadsPage = lazy(async () => {
  const m = await import('../features/marketplace/index.ts');
  return { default: m.MarketplaceLoadsPage };
});

const MarketplaceLoadDetailsPage = lazy(async () => {
  const m = await import('../features/marketplace/index.ts');
  return { default: m.MarketplaceLoadDetailsPage };
});

const MyBidsPage = lazy(async () => {
  const m = await import('../features/marketplace/index.ts');
  return { default: m.MyBidsPage };
});

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
}

export function PartnerRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route
            path="/"
            element={<Navigate to="/marketplace/loads" replace />}
          />
          <Route
            path="/marketplace/loads"
            element={<MarketplaceLoadsPage />}
          />
          <Route
            path="/marketplace/loads/:publishingCycleId"
            element={<MarketplaceLoadDetailsPage />}
          />
          <Route path="/marketplace/my-bids" element={<MyBidsPage />} />
          <Route
            path="/fleet"
            element={
              <PlannedFeaturePage titleKey="nav.items.fleet" icon="truck" />
            }
          />
          <Route
            path="/outbound-loads"
            element={
              <PlannedFeaturePage
                titleKey="nav.items.outboundLoads"
                icon="packageBox"
              />
            }
          />
          <Route
            path="/wallet"
            element={
              <PlannedFeaturePage titleKey="nav.items.wallet" icon="wallet" />
            }
          />
          <Route
            path="*"
            element={<Navigate to="/marketplace/loads" replace />}
          />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
