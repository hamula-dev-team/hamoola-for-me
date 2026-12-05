import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AdminLayout } from '../shared/components/layout/AdminLayout';
import { RoleGuard } from '../core/auth/RoleGuard';
import { AdminLoginPage } from '../features/auth/pages/AdminLoginPage';
import { DashboardOverviewPage } from '../features/dashboard/pages/DashboardOverviewPage';
import { VerificationQueuePage } from '../features/verification/pages/VerificationQueuePage';
import { VerificationReviewDetailPage } from '../features/verification/pages/VerificationReviewDetailPage';
import { AuditLogsPage } from '../features/audit/pages/AuditLogsPage';
import { AdminUsersPage } from '../features/admin-management/pages/AdminUsersPage';
import { PlatformUsersPage } from '../features/admin-management/pages/PlatformUsersPage';
import { SystemSettingsPage } from '../features/admin-management/pages/SystemSettingsPage';
import { LoadsGovernancePage } from '../features/governance/pages/LoadsGovernancePage';

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <AdminLoginPage />,
  },
  {
    element: <RoleGuard />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          {
            path: '/',
            element: <Navigate to="/dashboard" replace />,
          },
          {
            path: '/dashboard',
            element: <DashboardOverviewPage />,
          },
          {
            path: '/verifications',
            element: (
              <RoleGuard requiredRoles={['VerificationReviewer', 'Admin', 'SuperAdmin']}>
                <VerificationQueuePage />
              </RoleGuard>
            ),
          },
          {
            path: '/verifications/:id',
            element: (
              <RoleGuard requiredRoles={['VerificationReviewer', 'Admin', 'SuperAdmin']}>
                <VerificationReviewDetailPage />
              </RoleGuard>
            ),
          },
          {
            path: '/users',
            element: (
              <RoleGuard requiredRoles={['Admin', 'SuperAdmin']}>
                <PlatformUsersPage />
              </RoleGuard>
            ),
          },
          {
            path: '/loads-governance',
            element: (
              <RoleGuard requiredRoles={['Admin', 'FinanceAdmin', 'SuperAdmin']}>
                <LoadsGovernancePage />
              </RoleGuard>
            ),
          },
          {
            path: '/audit-logs',
            element: (
              <RoleGuard requiredRoles={['Admin', 'SuperAdmin']}>
                <AuditLogsPage />
              </RoleGuard>
            ),
          },
          {
            path: '/admin-users',
            element: (
              <RoleGuard requiredRoles={['SuperAdmin']}>
                <AdminUsersPage />
              </RoleGuard>
            ),
          },
          {
            path: '/settings',
            element: (
              <RoleGuard requiredRoles={['SuperAdmin']}>
                <SystemSettingsPage />
              </RoleGuard>
            ),
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/dashboard" replace />,
  },
]);
