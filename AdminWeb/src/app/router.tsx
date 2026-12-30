import { type ComponentType, type ReactNode, lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { useAdminStore } from '../shared/admin/adminStore.ts';
import type { PermissionCode } from '../shared/admin/types.ts';
import { ADMIN_EXPIRED_NOTICE_KEY } from '../shared/auth/sessionManager.ts';
import { AdminShellLayout } from '../shared/components/AdminShellLayout.tsx';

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
const AdminDashboardPage = lazyFeaturePage(
  () => import('../features/dashboard/index.ts'),
  'AdminDashboardPage',
);
const MyProfilePage = lazyFeaturePage(
  () => import('../features/staff/index.ts'),
  'MyProfilePage',
);
const DepartmentsStaffPage = lazyFeaturePage(
  () => import('../features/staff/index.ts'),
  'DepartmentsStaffPage',
);
const StaffDetailPage = lazyFeaturePage(
  () => import('../features/staff/index.ts'),
  'StaffDetailPage',
);
const DepartmentsRolesPage = lazyFeaturePage(
  () => import('../features/roles/index.ts'),
  'DepartmentsRolesPage',
);
const PermissionsCatalogPage = lazyFeaturePage(
  () => import('../features/roles/index.ts'),
  'PermissionsCatalogPage',
);
const AuditLogsPage = lazyFeaturePage(
  () => import('../features/audit-logs/index.ts'),
  'AuditLogsPage',
);
const SecuritySystemSettingsPage = lazyFeaturePage(
  () => import('../features/system-settings/index.ts'),
  'SystemSettingsPage',
);
const VerificationQueuePage = lazyFeaturePage(
  () => import('../features/verification-queue/index.ts'),
  'VerificationQueuePage',
);
const UsersDirectoryPage = lazyFeaturePage(
  () => import('../features/profiles/index.ts'),
  'UsersDirectoryPage',
);
const ShippersDirectoryPage = lazyFeaturePage(
  () => import('../features/profiles/index.ts'),
  'ShippersDirectoryPage',
);
const DriversDirectoryPage = lazyFeaturePage(
  () => import('../features/profiles/index.ts'),
  'DriversDirectoryPage',
);
const PartnersDirectoryPage = lazyFeaturePage(
  () => import('../features/profiles/index.ts'),
  'PartnersDirectoryPage',
);
const IdentityUsersDirectoryPage = lazyFeaturePage(
  () => import('../features/identity/index.ts'),
  'IdentityUsersDirectoryPage',
);
const IdentityUserDetailPage = lazyFeaturePage(
  () => import('../features/identity/index.ts'),
  'IdentityUserDetailPage',
);
const AccountDeletionRequestsPage = lazyFeaturePage(
  () => import('../features/identity/index.ts'),
  'AccountDeletionRequestsPage',
);
const IdentityCatalogsPage = lazyFeaturePage(
  () => import('../features/identity/index.ts'),
  'IdentityCatalogsPage',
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
const SafetyReviewQueuePage = lazyFeaturePage(
  () => import('../features/safety-review/index.ts'),
  'SafetyReviewQueuePage',
);
const VehiclesCatalogPage = lazyFeaturePage(
  () => import('../features/vehicles-handling/index.ts'),
  'VehiclesCatalogPage',
);
const LoadsMarketplacePage = lazyFeaturePage(
  () => import('../features/operations-loads-marketplace/index.ts'),
  'LoadsMarketplacePage',
);
const LoadDetailControlTowerPage = lazyFeaturePage(
  () => import('../features/operations-loads-marketplace/index.ts'),
  'LoadDetailControlTowerPage',
);
const ReversalDetailPage = lazyFeaturePage(
  () => import('../features/operations-loads-marketplace/index.ts'),
  'ReversalDetailPage',
);
const DisputeDetailPage = lazyFeaturePage(
  () => import('../features/operations-loads-marketplace/index.ts'),
  'DisputeDetailPage',
);
const ExecutionControlTowerPage = lazyFeaturePage(
  () => import('../features/operations-execution/index.ts'),
  'ExecutionControlTowerPage',
);
const NotificationsInboxPage = lazyFeaturePage(
  () => import('../features/notifications/index.ts'),
  'NotificationsInboxPage',
);
const CurrenciesPricingPage = lazyFeaturePage(
  () => import('../features/currencies-pricing/index.ts'),
  'CurrenciesPricingPage',
);
const FinanceProvidersPage = lazyFeaturePage(
  () => import('../features/finance-providers/index.ts'),
  'FinanceProvidersPage',
);
const FinanceUserAccountsPage = lazyFeaturePage(
  () => import('../features/finance-user-accounts/index.ts'),
  'FinanceUserAccountsPage',
);
const UserFinancialProfilePage = lazyFeaturePage(
  () => import('../features/finance-user-accounts/index.ts'),
  'UserFinancialProfilePage',
);
const TopUpsPayoutsPage = lazyFeaturePage(
  () => import('../features/finance-topups-payouts/index.ts'),
  'TopUpsPayoutsPage',
);
const LedgerSagasPage = lazyFeaturePage(
  () => import('../features/finance-ledger-sagas/index.ts'),
  'LedgerSagasPage',
);
const UserWalletsPage = lazyFeaturePage(
  () => import('../features/finance-ledger-sagas/index.ts'),
  'UserWalletsPage',
);
const SecurityDepositsPage = lazyFeaturePage(
  () => import('../features/finance-security-deposits/index.ts'),
  'SecurityDepositsPage',
);
const FinanceCommissionsPage = lazyFeaturePage(
  () => import('../features/finance-commissions/index.ts'),
  'FinanceCommissionsPage',
);
const TreasuryReportsPage = lazyFeaturePage(
  () => import('../features/finance-treasury-reports/index.ts'),
  'TreasuryReportsPage',
);
const TreasuryAccountStatementPage = lazyFeaturePage(
  () => import('../features/finance-treasury-reports/index.ts'),
  'TreasuryAccountStatementPage',
);
const UserFinancialStatementPage = lazyFeaturePage(
  () => import('../features/finance-treasury-reports/index.ts'),
  'UserFinancialStatementPage',
);
const GovernancePoliciesPage = lazyFeaturePage(
  () => import('../features/governance-policies/index.ts'),
  'GovernancePoliciesPage',
);
const OperationsGovernanceSettingsPage = lazyFeaturePage(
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

function ProtectedModule({
  anyPermission,
  requireSuperAdmin = false,
  requireFinanceRole = false,
  withShell = true,
  children,
}: {
  anyPermission?: PermissionCode[];
  requireSuperAdmin?: boolean;
  requireFinanceRole?: boolean;
  withShell?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation('auth');
  const location = useLocation();
  const { isAuthenticated, isAuthChecking, currentStaff, hasPermission } =
    useAdminStore();

  if (isAuthChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <div className="rounded-[14px] border border-line-subtle bg-surface px-6 py-4 text-[14px] font-semibold text-ink-secondary shadow-xs">
          {t('screens.AdminLoginScreen.sessionChecking')}
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const returnTo = `${location.pathname}${location.search}`;
    let hasExpiredNotice = false;
    try {
      hasExpiredNotice =
        window.sessionStorage.getItem(ADMIN_EXPIRED_NOTICE_KEY) === '1';
    } catch {
      hasExpiredNotice = false;
    }
    if (returnTo && returnTo !== '/' && !returnTo.startsWith('/login')) {
      const target = hasExpiredNotice
        ? `/login?reason=session_expired&returnTo=${encodeURIComponent(returnTo)}`
        : `/login?returnTo=${encodeURIComponent(returnTo)}`;
      return <Navigate to={target} replace />;
    }
    return (
      <Navigate
        to={hasExpiredNotice ? '/login?reason=session_expired' : '/login'}
        replace
      />
    );
  }

  if (requireSuperAdmin && !currentStaff.roles.includes('SUPER_ADMIN')) {
    return <Navigate to="/dashboard" replace />;
  }
  const isFinanceRole =
    currentStaff.roles.includes('SUPER_ADMIN') ||
    currentStaff.roles.includes('FINANCE_AUDITOR') ||
    currentStaff.departmentCode === 'FINANCE';
  if (requireFinanceRole && !isFinanceRole) {
    return <Navigate to="/dashboard" replace />;
  }
  if (
    anyPermission &&
    !currentStaff.roles.includes('SUPER_ADMIN') &&
    !anyPermission.some((p) => hasPermission(p))
  ) {
    return <Navigate to="/dashboard" replace />;
  }

  return withShell ? <AdminShellLayout>{children}</AdminShellLayout> : children;
}

function PublicLoginRoute() {
  const { isAuthenticated, isAuthChecking } = useAdminStore();
  if (!isAuthChecking && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return <AdminLoginPage />;
}

/** Root router unifying Identity, Verification, Staff, RBAC, Catalogs, Marketplace, Finance & Governance. */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<PublicLoginRoute />} />

          {/* Identity, Verification, Staff, RBAC & Security Settings (AdminShellLayout) */}
          <Route
            path="/dashboard"
            element={
              <ProtectedModule>
                <AdminDashboardPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedModule>
                <MyProfilePage />
              </ProtectedModule>
            }
          />
          <Route
            path="/verification-queue"
            element={
              <ProtectedModule anyPermission={['verification.view']}>
                <VerificationQueuePage />
              </ProtectedModule>
            }
          />
          <Route
            path="/verification-queue/:requestId"
            element={
              <ProtectedModule anyPermission={['verification.view']}>
                <VerificationQueuePage />
              </ProtectedModule>
            }
          />
          <Route
            path="/users"
            element={
              <ProtectedModule anyPermission={['profiles.manage', 'profiles.view']}>
                <UsersDirectoryPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/shippers"
            element={<Navigate to="/users?type=SHIPPERS" replace />}
          />
          <Route
            path="/shippers/:shipperId"
            element={
              <ProtectedModule anyPermission={['profiles.manage', 'profiles.view']}>
                <ShippersDirectoryPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/drivers"
            element={<Navigate to="/users?type=DRIVERS" replace />}
          />
          <Route
            path="/drivers/:driverId"
            element={
              <ProtectedModule anyPermission={['profiles.manage', 'profiles.view']}>
                <DriversDirectoryPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/partners"
            element={<Navigate to="/users?type=PARTNERS" replace />}
          />
          <Route
            path="/partners/:partnerId"
            element={
              <ProtectedModule anyPermission={['profiles.manage', 'profiles.view']}>
                <PartnersDirectoryPage />
              </ProtectedModule>
            }
          />
          <Route path="/entities" element={<Navigate to="/users" replace />} />
          <Route
            path="/staff"
            element={
              <ProtectedModule anyPermission={['staff.view']}>
                <DepartmentsStaffPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/staff/:staffId"
            element={
              <ProtectedModule anyPermission={['staff.view']}>
                <StaffDetailPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/departments"
            element={
              <ProtectedModule
                requireSuperAdmin
                anyPermission={['rbac.view', 'rbac.manage']}
              >
                <DepartmentsRolesPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/permissions"
            element={
              <ProtectedModule
                requireSuperAdmin
                anyPermission={['rbac.view', 'rbac.manage']}
              >
                <PermissionsCatalogPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/roles"
            element={
              <ProtectedModule
                requireSuperAdmin
                anyPermission={['rbac.view', 'rbac.manage']}
              >
                <Navigate to="/departments" replace />
              </ProtectedModule>
            }
          />
          <Route
            path="/audit-logs"
            element={
              <ProtectedModule anyPermission={['audit.view']}>
                <AuditLogsPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/system-settings"
            element={
              <ProtectedModule anyPermission={['settings.view']}>
                <SecuritySystemSettingsPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/identity/users"
            element={
              <ProtectedModule anyPermission={['identity.users.view']}>
                <IdentityUsersDirectoryPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/identity/users/:userId"
            element={
              <ProtectedModule anyPermission={['identity.users.view']}>
                <IdentityUserDetailPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/identity/deletion-requests"
            element={
              <ProtectedModule anyPermission={['identity.deletion.manage']}>
                <AccountDeletionRequestsPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/identity/catalogs"
            element={
              <ProtectedModule
                anyPermission={[
                  'identity.portals.manage',
                  'identity.catalogs.manage',
                  'identity.terms.manage',
                ]}
              >
                <IdentityCatalogsPage />
              </ProtectedModule>
            }
          />

          {/* Catalogs, Load Lifecycle Marketplace, Finance & Operations Governance (self-hosted AdminShell) */}
          <Route
            path="/catalogs/geography"
            element={
              <ProtectedModule withShell={false}>
                <GeographyCatalogPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/catalogs/geography/suggestions"
            element={
              <ProtectedModule withShell={false}>
                <GeographyCatalogPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/catalogs/geography/readiness"
            element={
              <ProtectedModule withShell={false}>
                <GeographyCatalogPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/catalogs/geography/maps-center"
            element={
              <ProtectedModule requireSuperAdmin withShell={false}>
                <AdvancedGeographyToolsPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/governance/geography-tools"
            element={
              <ProtectedModule requireSuperAdmin withShell={false}>
                <AdvancedGeographyToolsPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/catalogs/cargo-specs"
            element={
              <ProtectedModule withShell={false}>
                <CargoCatalogsPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/operations/safety-review"
            element={
              <ProtectedModule withShell={false}>
                <SafetyReviewQueuePage />
              </ProtectedModule>
            }
          />
          <Route
            path="/catalogs/vehicles-handling"
            element={
              <ProtectedModule withShell={false}>
                <VehiclesCatalogPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/operations/loads-marketplace"
            element={
              <ProtectedModule withShell={false}>
                <LoadsMarketplacePage />
              </ProtectedModule>
            }
          />
          <Route
            path="/operations/loads-marketplace/:loadId"
            element={
              <ProtectedModule withShell={false}>
                <LoadDetailControlTowerPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/operations/loads-marketplace/reversals/:reversalId"
            element={
              <ProtectedModule withShell={false}>
                <ReversalDetailPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/operations/loads-marketplace/disputes/:disputeId"
            element={
              <ProtectedModule withShell={false}>
                <DisputeDetailPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/operations/execution"
            element={
              <ProtectedModule withShell={false}>
                <ExecutionControlTowerPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedModule withShell={false}>
                <NotificationsInboxPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/finance/treasury-reports"
            element={
              <ProtectedModule withShell={false}>
                <TreasuryReportsPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/finance/treasury-reports/accounts/:platformAccountId"
            element={
              <ProtectedModule withShell={false}>
                <TreasuryAccountStatementPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/finance/reports/user-statement/:ownerAccountId"
            element={
              <ProtectedModule withShell={false}>
                <UserFinancialStatementPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/finance/currencies"
            element={
              <ProtectedModule requireFinanceRole withShell={false}>
                <CurrenciesPricingPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/finance/providers"
            element={
              <ProtectedModule requireFinanceRole withShell={false}>
                <FinanceProvidersPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/finance/user-accounts"
            element={
              <ProtectedModule withShell={false}>
                <FinanceUserAccountsPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/finance/user-accounts/:ownerAccountId"
            element={
              <ProtectedModule withShell={false}>
                <UserFinancialProfilePage />
              </ProtectedModule>
            }
          />
          <Route
            path="/finance/topups-payouts"
            element={
              <ProtectedModule requireFinanceRole withShell={false}>
                <TopUpsPayoutsPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/finance/wallets"
            element={
              <ProtectedModule withShell={false}>
                <UserWalletsPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/finance/security-deposits"
            element={
              <ProtectedModule withShell={false}>
                <SecurityDepositsPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/finance/ledger-sagas"
            element={
              <ProtectedModule requireFinanceRole withShell={false}>
                <LedgerSagasPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/finance/commissions"
            element={
              <ProtectedModule withShell={false}>
                <FinanceCommissionsPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/governance/policies"
            element={
              <ProtectedModule requireSuperAdmin withShell={false}>
                <GovernancePoliciesPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/governance/settings"
            element={
              <ProtectedModule requireSuperAdmin withShell={false}>
                <OperationsGovernanceSettingsPage />
              </ProtectedModule>
            }
          />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
