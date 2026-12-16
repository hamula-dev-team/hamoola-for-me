import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuditLogsPage } from '../features/audit-logs/pages/AuditLogsPage.tsx';
import { AdminLoginPage } from '../features/auth/index.ts';
import { AdminDashboardPage } from '../features/dashboard/pages/AdminDashboardPage.tsx';
import { FleetOperationsPage } from '../features/fleet/pages/FleetOperationsPage.tsx';
import { DriversDirectoryPage } from '../features/profiles/pages/DriversDirectoryPage.tsx';
import { PartnersDirectoryPage } from '../features/profiles/pages/PartnersDirectoryPage.tsx';
import { ShippersDirectoryPage } from '../features/profiles/pages/ShippersDirectoryPage.tsx';
import { VehiclesDirectoryPage } from '../features/profiles/pages/VehiclesDirectoryPage.tsx';
import { RolesMatrixPage } from '../features/roles/pages/RolesMatrixPage.tsx';
import { DepartmentsStaffPage } from '../features/staff/pages/DepartmentsStaffPage.tsx';
import { StaffDetailPage } from '../features/staff/pages/StaffDetailPage.tsx';
import { SystemSettingsPage } from '../features/system-settings/pages/SystemSettingsPage.tsx';
import { VerificationQueuePage } from '../features/verification-queue/index.ts';
import { useAdminStore } from '../shared/admin/adminStore.ts';
import type { PermissionCode } from '../shared/admin/types.ts';
import { AdminShellLayout } from '../shared/components/AdminShellLayout.tsx';

function ProtectedModule({
  anyPermission,
  children,
}: {
  anyPermission?: PermissionCode[];
  children: ReactNode;
}) {
  const { t } = useTranslation('auth');
  const { isAuthenticated, isAuthChecking, hasPermission } = useAdminStore();

  if (isAuthChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F1F5F9] px-4">
        <div className="rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] px-6 py-4 text-[14px] font-semibold text-[#475569] shadow-sm">
          {t('screens.AdminLoginScreen.sessionChecking')}
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (anyPermission && !anyPermission.some((p) => hasPermission(p))) {
    return <Navigate to="/dashboard" replace />;
  }
  return <AdminShellLayout>{children}</AdminShellLayout>;
}

function PublicLoginRoute() {
  const { isAuthenticated, isAuthChecking } = useAdminStore();
  if (!isAuthChecking && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return <AdminLoginPage />;
}

/** Root router enforcing authenticated AdminWeb entry through /login. */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<PublicLoginRoute />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedModule>
              <AdminDashboardPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/verification-queue"
          element={
            <ProtectedModule anyPermission={['verification.requests.view']}>
              <VerificationQueuePage />
            </ProtectedModule>
          }
        />
        <Route
          path="/verification-queue/:requestId"
          element={
            <ProtectedModule anyPermission={['verification.requests.view']}>
              <VerificationQueuePage />
            </ProtectedModule>
          }
        />
        <Route
          path="/shippers"
          element={
            <ProtectedModule
              anyPermission={[
                'verification.entities.status_manage',
                'verification.requests.view',
              ]}
            >
              <ShippersDirectoryPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/shippers/:shipperId"
          element={
            <ProtectedModule
              anyPermission={[
                'verification.entities.status_manage',
                'verification.requests.view',
              ]}
            >
              <ShippersDirectoryPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/drivers"
          element={
            <ProtectedModule
              anyPermission={[
                'verification.entities.status_manage',
                'verification.requests.view',
                'fleet.affiliations.view',
                'fleet.assignments.view',
              ]}
            >
              <DriversDirectoryPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/drivers/:driverId"
          element={
            <ProtectedModule
              anyPermission={[
                'verification.entities.status_manage',
                'verification.requests.view',
                'fleet.affiliations.view',
                'fleet.assignments.view',
              ]}
            >
              <DriversDirectoryPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/partners"
          element={
            <ProtectedModule
              anyPermission={[
                'verification.entities.status_manage',
                'verification.requests.view',
                'fleet.affiliations.view',
              ]}
            >
              <PartnersDirectoryPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/partners/:partnerId"
          element={
            <ProtectedModule
              anyPermission={[
                'verification.entities.status_manage',
                'verification.requests.view',
                'fleet.affiliations.view',
              ]}
            >
              <PartnersDirectoryPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/vehicles"
          element={
            <ProtectedModule
              anyPermission={[
                'verification.entities.status_manage',
                'verification.requests.view',
                'fleet.assignments.view',
              ]}
            >
              <VehiclesDirectoryPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/vehicles/:vehicleId"
          element={
            <ProtectedModule
              anyPermission={[
                'verification.entities.status_manage',
                'verification.requests.view',
                'fleet.assignments.view',
              ]}
            >
              <VehiclesDirectoryPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/entities"
          element={<Navigate to="/partners" replace />}
        />
        <Route
          path="/fleet"
          element={
            <ProtectedModule
              anyPermission={[
                'fleet.affiliations.view',
                'fleet.assignments.view',
                'fleet.compatibilities.manage',
              ]}
            >
              <FleetOperationsPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/staff"
          element={
            <ProtectedModule anyPermission={['administration.staff.view']}>
              <DepartmentsStaffPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/staff/:staffId"
          element={
            <ProtectedModule anyPermission={['administration.staff.view']}>
              <StaffDetailPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/roles"
          element={
            <ProtectedModule anyPermission={['administration.roles.manage']}>
              <RolesMatrixPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/audit-logs"
          element={
            <ProtectedModule
              anyPermission={['administration.audit_logs.view']}
            >
              <AuditLogsPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/system-settings"
          element={
            <ProtectedModule
              anyPermission={['administration.settings.view']}
            >
              <SystemSettingsPage />
            </ProtectedModule>
          }
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
