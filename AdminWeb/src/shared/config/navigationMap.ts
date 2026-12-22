import type { AdminPortalRole } from '../auth/adminSessionContext.ts';
import type { AppIconName } from '../components/icons/iconNames.ts';

export type NavBadgeKind = 'planned' | 'teammate' | 'advanced';

export interface AdminNavSubItem {
  id: string;
  path: string;
  labelKey: string;
  roles: AdminPortalRole[];
  end?: boolean;
}

export interface AdminNavItem {
  id: string;
  path: string;
  labelKey: string;
  icon: AppIconName;
  roles: AdminPortalRole[];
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
    ],
  },
  {
    id: 'finance',
    labelKey: 'nav.groups.finance',
    items: [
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
        id: 'topups-payouts',
        path: '/finance/topups-payouts',
        labelKey: 'nav.items.topupsPayouts',
        icon: 'refresh',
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
    ],
  },
  {
    id: 'governance',
    labelKey: 'nav.groups.governance',
    items: [
      {
        id: 'policies-roles',
        path: '/governance/policies',
        labelKey: 'nav.items.policiesRoles',
        icon: 'shieldCheck',
        roles: ['SuperAdmin'],
        implemented: true,
      },
      {
        id: 'system-settings',
        path: '/governance/settings',
        labelKey: 'nav.items.systemSettings',
        icon: 'sliders',
        roles: ['SuperAdmin'],
        implemented: true,
      },
      {
        id: 'geography-tools',
        path: '/governance/geography-tools',
        labelKey: 'nav.items.geographyTools',
        icon: 'globe',
        roles: ['SuperAdmin'],
        implemented: true,
        badge: 'advanced',
      },
    ],
  },
  {
    id: 'accounts',
    labelKey: 'nav.groups.accounts',
    items: [
      {
        id: 'verification-queue',
        path: '/verification-queue',
        labelKey: 'nav.items.verificationQueue',
        icon: 'shieldWarning',
        roles: ['SuperAdmin', 'Admin'],
        implemented: true,
        badge: 'teammate',
      },
    ],
  },
];

export function filterNavGroupsForRole(role: AdminPortalRole): AdminNavGroup[] {
  return ADMIN_NAVIGATION_GROUPS.map((group) => ({
    ...group,
    items: group.items
      .filter((item) => item.roles.includes(role))
      .map((item) =>
        item.children
          ? { ...item, children: item.children.filter((c) => c.roles.includes(role)) }
          : item,
      ),
  })).filter((group) => group.items.length > 0);
}
