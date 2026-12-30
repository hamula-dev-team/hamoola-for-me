import type { AdminPortalRole, PermissionCode } from '../admin/types.ts';
import type { AppIconName } from '../components/icons/iconNames.ts';

export type NavBadgeKind = 'planned' | 'teammate' | 'advanced';

export interface AdminNavSubItem {
  id: string;
  path: string;
  labelKey: string;
  roles: AdminPortalRole[];
  anyPermission?: PermissionCode[];
  end?: boolean;
}

export interface AdminNavItem {
  id: string;
  path: string;
  labelKey: string;
  icon: AppIconName;
  roles: AdminPortalRole[];
  anyPermission?: PermissionCode[];
  requireSuperAdmin?: boolean;
  implemented: boolean;
  badge?: NavBadgeKind;
  children?: AdminNavSubItem[];
}

export interface AdminNavGroup {
  id: string;
  labelKey: string;
  items: AdminNavItem[];
}

export const ADMIN_NAVIGATION_GROUPS: AdminNavGroup[] = [
  {
    id: 'accounts',
    labelKey: 'nav.groups.accounts',
    items: [
      {
        id: 'dashboard',
        path: '/dashboard',
        labelKey: 'nav.items.dashboard',
        icon: 'dashboard',
        roles: ['SuperAdmin', 'Admin', 'FinanceAdmin'],
        implemented: true,
      },
      {
        id: 'verification-queue',
        path: '/verification-queue',
        labelKey: 'nav.items.verificationQueue',
        icon: 'clipboardCheck',
        roles: ['SuperAdmin', 'Admin'],
        anyPermission: ['verification.view'],
        implemented: true,
      },
      {
        id: 'identity-users',
        path: '/identity/users',
        labelKey: 'nav.items.identityUsers',
        icon: 'userCheck',
        roles: ['SuperAdmin', 'Admin'],
        anyPermission: ['identity.users.view'],
        implemented: true,
      },
      {
        id: 'deletion-requests',
        path: '/identity/deletion-requests',
        labelKey: 'nav.items.deletionRequests',
        icon: 'shieldWarning',
        roles: ['SuperAdmin', 'Admin'],
        anyPermission: ['identity.deletion.manage'],
        implemented: true,
      },
      {
        id: 'users-directory',
        path: '/users',
        labelKey: 'nav.items.usersDirectory',
        icon: 'users',
        roles: ['SuperAdmin', 'Admin'],
        anyPermission: ['profiles.manage', 'profiles.view'],
        implemented: true,
      },
    ],
  },
  {
    id: 'catalogs',
    labelKey: 'nav.groups.catalogs',
    items: [
      {
        id: 'geography',
        path: '/catalogs/geography',
        labelKey: 'nav.items.geography',
        icon: 'mapPin',
        roles: ['SuperAdmin', 'Admin'],
        implemented: true,
      },
      {
        id: 'cargo-specs',
        path: '/catalogs/cargo-specs',
        labelKey: 'nav.items.cargoSpecs',
        icon: 'packageBox',
        roles: ['SuperAdmin', 'Admin'],
        implemented: true,
      },
      {
        id: 'vehicles-handling',
        path: '/catalogs/vehicles-handling',
        labelKey: 'nav.items.vehiclesHandling',
        icon: 'truck',
        roles: ['SuperAdmin', 'Admin'],
        implemented: true,
      },
    ],
  },
  {
    id: 'marketplace',
    labelKey: 'nav.groups.marketplace',
    items: [
      {
        id: 'loads-marketplace',
        path: '/operations/loads-marketplace',
        labelKey: 'nav.items.loadsMarketplace',
        icon: 'layers',
        roles: ['SuperAdmin', 'Admin', 'FinanceAdmin'],
        implemented: true,
      },
      {
        id: 'execution-control-tower',
        path: '/operations/execution',
        labelKey: 'nav.items.executionControlTower',
        icon: 'truck',
        roles: ['SuperAdmin', 'Admin', 'FinanceAdmin'],
        implemented: true,
      },
      {
        id: 'safety-review',
        path: '/operations/safety-review',
        labelKey: 'nav.items.safetyReview',
        icon: 'shield',
        roles: ['SuperAdmin', 'Admin'],
        implemented: true,
      },
    ],
  },
  {
    id: 'finance',
    labelKey: 'nav.groups.finance',
    items: [
      {
        id: 'treasury-reports',
        path: '/finance/treasury-reports',
        labelKey: 'nav.items.treasuryReports',
        icon: 'dashboard',
        roles: ['SuperAdmin', 'FinanceAdmin'],
        implemented: true,
      },
      {
        id: 'currencies',
        path: '/finance/currencies',
        labelKey: 'nav.items.currencies',
        icon: 'coins',
        roles: ['SuperAdmin', 'FinanceAdmin'],
        implemented: true,
      },
      {
        id: 'providers-accounts',
        path: '/finance/providers',
        labelKey: 'nav.items.providersAccounts',
        icon: 'wallet',
        roles: ['SuperAdmin', 'FinanceAdmin'],
        implemented: true,
      },
      {
        id: 'user-financial-accounts',
        path: '/finance/user-accounts',
        labelKey: 'nav.items.userFinancialAccounts',
        icon: 'building',
        roles: ['SuperAdmin', 'FinanceAdmin'],
        implemented: true,
      },
      {
        id: 'topups-payouts',
        path: '/finance/topups-payouts',
        labelKey: 'nav.items.topupsPayouts',
        icon: 'refresh',
        roles: ['SuperAdmin', 'FinanceAdmin'],
        implemented: true,
      },
      {
        id: 'user-wallets',
        path: '/finance/wallets',
        labelKey: 'nav.items.userWallets',
        icon: 'wallet',
        roles: ['SuperAdmin', 'FinanceAdmin'],
        implemented: true,
      },
      {
        id: 'security-deposits',
        path: '/finance/security-deposits',
        labelKey: 'nav.items.securityDeposits',
        icon: 'lock',
        roles: ['SuperAdmin', 'FinanceAdmin'],
        implemented: true,
      },
      {
        id: 'ledger-sagas',
        path: '/finance/ledger-sagas',
        labelKey: 'nav.items.ledgerSagas',
        icon: 'shieldCheck',
        roles: ['SuperAdmin', 'FinanceAdmin'],
        implemented: true,
      },
      {
        id: 'commissions',
        path: '/finance/commissions',
        labelKey: 'nav.items.commissions',
        icon: 'coins',
        roles: ['SuperAdmin', 'FinanceAdmin'],
        implemented: true,
      },
    ],
  },
  {
    id: 'governance',
    labelKey: 'nav.groups.governance',
    items: [
      {
        id: 'staff-directory',
        path: '/staff',
        labelKey: 'nav.items.staffDirectory',
        icon: 'users',
        roles: ['SuperAdmin', 'Admin'],
        anyPermission: ['staff.view'],
        implemented: true,
      },
      {
        id: 'departments-roles',
        path: '/departments',
        labelKey: 'nav.items.departmentsRoles',
        icon: 'building',
        roles: ['SuperAdmin'],
        requireSuperAdmin: true,
        anyPermission: ['rbac.view', 'rbac.manage'],
        implemented: true,
      },
      {
        id: 'permissions-catalog',
        path: '/permissions',
        labelKey: 'nav.items.permissions',
        icon: 'key',
        roles: ['SuperAdmin'],
        requireSuperAdmin: true,
        anyPermission: ['rbac.view', 'rbac.manage'],
        implemented: true,
      },
      {
        id: 'audit-logs',
        path: '/audit-logs',
        labelKey: 'nav.items.auditLogs',
        icon: 'fileSearch',
        roles: ['SuperAdmin', 'Admin'],
        anyPermission: ['audit.view'],
        implemented: true,
      },
      {
        id: 'identity-catalogs',
        path: '/identity/catalogs',
        labelKey: 'nav.items.identityCatalogs',
        icon: 'fileText',
        roles: ['SuperAdmin', 'Admin'],
        anyPermission: [
          'identity.portals.manage',
          'identity.catalogs.manage',
          'identity.terms.manage',
        ],
        implemented: true,
      },
      {
        id: 'security-settings',
        path: '/system-settings',
        labelKey: 'nav.items.securitySettings',
        icon: 'settings',
        roles: ['SuperAdmin', 'Admin'],
        anyPermission: ['settings.view'],
        implemented: true,
      },
      {
        id: 'policies-roles',
        path: '/governance/policies',
        labelKey: 'nav.items.policiesRoles',
        icon: 'shieldCheck',
        roles: ['SuperAdmin'],
        requireSuperAdmin: true,
        implemented: true,
      },
      {
        id: 'system-settings',
        path: '/governance/settings',
        labelKey: 'nav.items.systemSettings',
        icon: 'sliders',
        roles: ['SuperAdmin'],
        requireSuperAdmin: true,
        implemented: true,
      },
      {
        id: 'geography-tools',
        path: '/governance/geography-tools',
        labelKey: 'nav.items.geographyTools',
        icon: 'globe',
        roles: ['SuperAdmin'],
        requireSuperAdmin: true,
        implemented: true,
        badge: 'advanced',
      },
    ],
  },
];

export function filterNavGroupsForRole(
  role: AdminPortalRole,
  permissionFilter?: {
    isSuperAdmin: boolean;
    hasPermission: (code: PermissionCode) => boolean;
  },
): AdminNavGroup[] {
  return ADMIN_NAVIGATION_GROUPS.map((group) => ({
    ...group,
    items: group.items
      .filter((item) => {
        if (!item.roles.includes(role)) return false;
        if (!permissionFilter) return true;
        if (item.requireSuperAdmin && !permissionFilter.isSuperAdmin) {
          return false;
        }
        if (
          item.anyPermission &&
          !permissionFilter.isSuperAdmin &&
          !item.anyPermission.some((p) => permissionFilter.hasPermission(p))
        ) {
          return false;
        }
        return true;
      })
      .map((item) =>
        item.children
          ? {
              ...item,
              children: item.children.filter((c) => c.roles.includes(role)),
            }
          : item,
      ),
  })).filter((group) => group.items.length > 0);
}
