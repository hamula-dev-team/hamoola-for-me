import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLoginPage } from '../features/auth/index.ts';
import { CargoCatalogsPage } from '../features/cargo-catalogs/index.ts';
import { CurrenciesPricingPage } from '../features/currencies-pricing/index.ts';
import { LedgerSagasPage } from '../features/finance-ledger-sagas/index.ts';
import { FinanceProvidersPage } from '../features/finance-providers/index.ts';
import { TopUpsPayoutsPage } from '../features/finance-topups-payouts/index.ts';
import { GeographyCatalogPage } from '../features/geography-catalog/index.ts';
import { GovernancePoliciesPage } from '../features/governance-policies/index.ts';
import { SystemSettingsPage } from '../features/governance-settings/index.ts';
import { LoadsMarketplacePage } from '../features/operations-loads-marketplace/index.ts';
import { VehiclesCatalogPage } from '../features/vehicles-handling/index.ts';
import { VerificationQueuePage } from '../features/verification-queue/index.ts';

/** Root router wiring auth, Cargo Catalogs (Screen 1.2), Verification Queue, and planned sequential routes. */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<AdminLoginPage />} />
        <Route
          path="/verification-queue"
          element={<VerificationQueuePage />}
        />

        {/* Screen 1.1: Geography Catalog & Coverage Zones (Implemented) */}
        <Route path="/catalogs/geography" element={<GeographyCatalogPage />} />

        {/* Screen 1.2: Cargo, Units & Documents (Implemented) */}
        <Route path="/catalogs/cargo-specs" element={<CargoCatalogsPage />} />

        {/* Screen 1.3a: Vehicles & Handling Requirements (Implemented) */}
        <Route
          path="/catalogs/vehicles-handling"
          element={<VehiclesCatalogPage />}
        />
        {/* Loads, Marketplace Cycles, Holds, Reversals & Disputes (Implemented) */}
        <Route
          path="/operations/loads-marketplace"
          element={<LoadsMarketplacePage />}
        />
        {/* Screen 1.3b: Currencies & Pricing Limits (Implemented) */}
        <Route
          path="/finance/currencies"
          element={<CurrenciesPricingPage />}
        />
        {/* Finance Providers, Versioned Configs & Platform Accounts (Implemented) */}
        <Route
          path="/finance/providers"
          element={<FinanceProvidersPage />}
        />
        {/* Wallet Top-Up Receipt Review & External Payouts Queue (Implemented) */}
        <Route
          path="/finance/topups-payouts"
          element={<TopUpsPayoutsPage />}
        />
        {/* Ledger, Compensation Sagas, Outbox & Wallet Reconciliation (Implemented) */}
        <Route
          path="/finance/ledger-sagas"
          element={<LedgerSagasPage />}
        />
        {/* Governance: Marketplace & Actor Policies (Implemented, SuperAdmin Only) */}
        <Route
          path="/governance/policies"
          element={<GovernancePoliciesPage />}
        />
        {/* Governance: Central Versioned System Settings (Implemented, SuperAdmin Only) */}
        <Route path="/governance/settings" element={<SystemSettingsPage />} />

        <Route path="*" element={<Navigate to="/catalogs/cargo-specs" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
