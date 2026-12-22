import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuditLogsPage } from '../features/audit-logs/index.ts';
import { AdminLoginPage } from '../features/auth/index.ts';
import { AdminDashboardPage } from '../features/dashboard/index.ts';
import {
  AccountDeletionRequestsPage,
  IdentityCatalogsPage,
  IdentityUserDetailPage,
  IdentityUsersDirectoryPage,
} from '../features/identity/index.ts';
import {
  DriversDirectoryPage,
  PartnersDirectoryPage,
  ShippersDirectoryPage,
  UsersDirectoryPage,
} from '../features/profiles/index.ts';
import { DepartmentsRolesPage, PermissionsCatalogPage } from '../features/roles/index.ts';
import {
  DepartmentsStaffPage,
  MyProfilePage,
  StaffDetailPage,
} from '../features/staff/index.ts';
import { SystemSettingsPage } from '../features/system-settings/index.ts';
import { VerificationQueuePage } from '../features/verification-queue/index.ts';
import { useAdminStore } from '../shared/admin/adminStore.ts';
import type { PermissionCode } from '../shared/admin/types.ts';
import { ADMIN_EXPIRED_NOTICE_KEY } from '../shared/auth/sessionManager.ts';
import { AdminShellLayout } from '../shared/components/AdminShellLayout.tsx';

function ProtectedModule({
  anyPermission,
  requireSuperAdmin = false,
  children,
}: {
  anyPermission?: PermissionCode[];
  requireSuperAdmin?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation('auth');
  const location = useLocation();
  const { isAuthenticated, isAuthChecking, currentStaff, hasPermission } = useAdminStore();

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
    const returnTo = `${location.pathname}${location.search}`;
    let hasExpiredNotice = false;
    try {
      hasExpiredNotice = window.sessionStorage.getItem(ADMIN_EXPIRED_NOTICE_KEY) === '1';
    } catch {
      hasExpiredNotice = false;
    }
    if (returnTo && returnTo !== '/' && !returnTo.startsWith('/login')) {
      const target = hasExpiredNotice
        ? `/login?reason=session_expired&returnTo=${encodeURIComponent(returnTo)}`
        : `/login?returnTo=${encodeURIComponent(returnTo)}`;
      return <Navigate to={target} replace />;
    }
    return <Navigate to={hasExpiredNotice ? '/login?reason=session_expired' : '/login'} replace />;
  }

  if (requireSuperAdmin && !currentStaff.roles.includes('SUPER_ADMIN')) {
    return <Navigate to="/dashboard" replace />;
  }
  if (anyPermission && !currentStaff.roles.includes('SUPER_ADMIN') && !anyPermission.some((p) => hasPermission(p))) {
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
            <ProtectedModule
              anyPermission={['profiles.manage', 'profiles.view']}
            >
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
            <ProtectedModule
              anyPermission={['profiles.manage', 'profiles.view']}
            >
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
            <ProtectedModule
              anyPermission={['profiles.manage', 'profiles.view']}
            >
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
            <ProtectedModule
              anyPermission={['profiles.manage', 'profiles.view']}
            >
              <PartnersDirectoryPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/entities"
          element={<Navigate to="/users" replace />}
        />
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
            <ProtectedModule requireSuperAdmin anyPermission={['rbac.view', 'rbac.manage']}>
              <DepartmentsRolesPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/permissions"
          element={
            <ProtectedModule requireSuperAdmin anyPermission={['rbac.view', 'rbac.manage']}>
              <PermissionsCatalogPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/roles"
          element={
            <ProtectedModule requireSuperAdmin anyPermission={['rbac.view', 'rbac.manage']}>
              <Navigate to="/departments" replace />
            </ProtectedModule>
          }
        />
        <Route
          path="/audit-logs"
          element={
            <ProtectedModule
              anyPermission={['audit.view']}
            >
              <AuditLogsPage />
            </ProtectedModule>
          }
        />
        <Route
          path="/system-settings"
          element={
            <ProtectedModule
              anyPermission={['settings.view']}
            >
              <SystemSettingsPage />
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
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
