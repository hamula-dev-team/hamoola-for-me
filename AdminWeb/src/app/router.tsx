import { type ComponentType, lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

function lazyFeaturePage<TModule extends Record<string, unknown>>(
  loader: () => Promise<TModule>,
  exportName: keyof TModule,
) {
  return lazy(() =>
    loader().then((mod) => ({
      default: mod[exportName] as ComponentType<Record<string, never>>,
    })),
  );
}

const AdminLoginPage = lazyFeaturePage(
  () => import('../features/auth/index.ts'),
  'AdminLoginPage',
);
const VerificationQueuePage = lazyFeaturePage(
  () => import('../features/verification-queue/index.ts'),
  'VerificationQueuePage',
);
const GeographyCatalogPage = lazyFeaturePage(
  () => import('../features/geography-catalog/index.ts'),
  'GeographyCatalogPage',
);
const AdvancedGeographyToolsPage = lazyFeaturePage(
  () => import('../features/geography-catalog/index.ts'),
  'AdvancedGeographyToolsPage',
);
const CargoCatalogsPage = lazyFeaturePage(
  () => import('../features/cargo-catalogs/index.ts'),
  'CargoCatalogsPage',
);
const VehiclesCatalogPage = lazyFeaturePage(
  () => import('../features/vehicles-handling/index.ts'),
  'VehiclesCatalogPage',
);
const LoadsMarketplacePage = lazyFeaturePage(
  () => import('../features/operations-loads-marketplace/index.ts'),
  'LoadsMarketplacePage',
);
const CurrenciesPricingPage = lazyFeaturePage(
  () => import('../features/currencies-pricing/index.ts'),
  'CurrenciesPricingPage',
);
const FinanceProvidersPage = lazyFeaturePage(
  () => import('../features/finance-providers/index.ts'),
  'FinanceProvidersPage',
);
const TopUpsPayoutsPage = lazyFeaturePage(
  () => import('../features/finance-topups-payouts/index.ts'),
  'TopUpsPayoutsPage',
);
const LedgerSagasPage = lazyFeaturePage(
  () => import('../features/finance-ledger-sagas/index.ts'),
  'LedgerSagasPage',
);
const GovernancePoliciesPage = lazyFeaturePage(
  () => import('../features/governance-policies/index.ts'),
  'GovernancePoliciesPage',
);
const SystemSettingsPage = lazyFeaturePage(
  () => import('../features/governance-settings/index.ts'),
  'SystemSettingsPage',
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-8">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
}

/** Root router wiring lazy-loaded AdminWeb modules across Operations, Geography, Cargo, Vehicles, Finance & Governance. */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<AdminLoginPage />} />
          <Route path="/verification-queue" element={<VerificationQueuePage />} />
          <Route path="/catalogs/geography" element={<GeographyCatalogPage />} />
          <Route path="/catalogs/geography/suggestions" element={<GeographyCatalogPage />} />
          <Route path="/catalogs/geography/readiness" element={<GeographyCatalogPage />} />
          <Route path="/catalogs/geography/maps-center" element={<AdvancedGeographyToolsPage />} />
          <Route path="/governance/geography-tools" element={<AdvancedGeographyToolsPage />} />
          <Route path="/catalogs/cargo-specs" element={<CargoCatalogsPage />} />
          <Route path="/catalogs/vehicles-handling" element={<VehiclesCatalogPage />} />
          <Route path="/operations/loads-marketplace" element={<LoadsMarketplacePage />} />
          <Route path="/finance/currencies" element={<CurrenciesPricingPage />} />
          <Route path="/finance/providers" element={<FinanceProvidersPage />} />
          <Route path="/finance/topups-payouts" element={<TopUpsPayoutsPage />} />
          <Route path="/finance/ledger-sagas" element={<LedgerSagasPage />} />
          <Route path="/governance/policies" element={<GovernancePoliciesPage />} />
          <Route path="/governance/settings" element={<SystemSettingsPage />} />
          <Route path="*" element={<Navigate to="/catalogs/cargo-specs" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
