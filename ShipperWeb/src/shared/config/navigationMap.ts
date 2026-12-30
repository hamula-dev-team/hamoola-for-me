import type { ShipperProfileType } from '../auth/shipperSessionContext.ts';
import type { AppIconName } from '../components/icons/iconNames.ts';

export interface ShipperNavItem {
  id: string;
  path: string;
  labelKey: string;
  icon: AppIconName;
  profiles: readonly ShipperProfileType[];
  implemented: boolean;
  badge?: 'planned';
}

export interface ShipperNavGroup {
  id: string;
  labelKey: string;
  items: ShipperNavItem[];
}

export const SHIPPER_NAVIGATION_GROUPS: ShipperNavGroup[] = [
  {
    id: 'loads',
    labelKey: 'nav.groups.loads',
    items: [
      {
        id: 'drafts',
        path: '/loads/drafts',
        labelKey: 'nav.items.drafts',
        icon: 'fileText',
        profiles: ['Individual', 'Commercial'],
        implemented: true,
      },
      {
        id: 'new-load',
        path: '/loads/new',
        labelKey: 'nav.items.newLoad',
        icon: 'plus',
        profiles: ['Individual', 'Commercial'],
        implemented: true,
      },
      {
        id: 'bulk-create',
        path: '/loads/bulk-create',
        labelKey: 'nav.items.bulkCreate',
        icon: 'layers',
        profiles: ['Individual', 'Commercial'],
        implemented: true,
      },
      {
        id: 'active-loads',
        path: '/loads/active',
        labelKey: 'nav.items.activeLoads',
        icon: 'truck',
        profiles: ['Individual', 'Commercial'],
        implemented: true,
      },
    ],
  },
  {
    id: 'account',
    labelKey: 'nav.groups.account',
    items: [
      {
        id: 'dashboard',
        path: '/dashboard',
        labelKey: 'nav.items.dashboard',
        icon: 'home',
        profiles: ['Individual', 'Commercial'],
        implemented: true,
      },
      {
        id: 'verify-identity',
        path: '/verify-identity',
        labelKey: 'nav.items.verifyIdentity',
        icon: 'shieldCheck',
        profiles: ['Individual', 'Commercial'],
        implemented: true,
      },
      {
        id: 'profile-documents',
        path: '/profile/documents',
        labelKey: 'nav.items.profileDocuments',
        icon: 'documentLines',
        profiles: ['Individual', 'Commercial'],
        implemented: true,
      },
      {
        id: 'account-security',
        path: '/profile/security',
        labelKey: 'nav.items.accountSecurity',
        icon: 'lock',
        profiles: ['Individual', 'Commercial'],
        implemented: true,
      },
    ],
  },
  {
    id: 'finance',
    labelKey: 'nav.groups.finance',
    items: [
      {
        id: 'wallet',
        path: '/wallet',
        labelKey: 'nav.items.wallet',
        icon: 'wallet',
        profiles: ['Individual', 'Commercial'],
        implemented: true,
      },
      {
        id: 'financial-accounts',
        path: '/financial-accounts',
        labelKey: 'nav.items.financialAccounts',
        icon: 'building',
        profiles: ['Individual', 'Commercial'],
        implemented: true,
      },
    ],
  },
  {
    id: 'workspace',
    labelKey: 'nav.groups.workspace',
    items: [
      {
        id: 'saved-locations',
        path: '/saved-locations',
        labelKey: 'nav.items.savedLocations',
        icon: 'mapPin',
        profiles: ['Individual', 'Commercial'],
        implemented: true,
      },
      {
        id: 'cargo-suggestions',
        path: '/cargo-suggestions',
        labelKey: 'nav.items.cargoSuggestions',
        icon: 'packageBox',
        profiles: ['Individual', 'Commercial'],
        implemented: true,
      },
    ],
  },
];
