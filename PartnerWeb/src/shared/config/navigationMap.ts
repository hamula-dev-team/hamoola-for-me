import type { AppIconName } from '../components/icons/iconNames.ts';

export interface PartnerNavItem {
  id: string;
  labelKey: string;
  path: string;
  icon: AppIconName;
  badge?: 'planned';
}

export interface PartnerNavGroup {
  id: string;
  labelKey: string;
  items: PartnerNavItem[];
}

export const PARTNER_NAVIGATION_GROUPS: PartnerNavGroup[] = [
  {
    id: 'marketplace',
    labelKey: 'nav.groups.marketplace',
    items: [
      {
        id: 'marketplace-loads',
        labelKey: 'nav.items.marketplaceLoads',
        path: '/marketplace/loads',
        icon: 'search',
      },
      {
        id: 'my-bids',
        labelKey: 'nav.items.myBids',
        path: '/marketplace/my-bids',
        icon: 'coins',
      },
      {
        id: 'execution-trips',
        labelKey: 'nav.items.executionTrips',
        path: '/execution',
        icon: 'truck',
      },
    ],
  },
  {
    id: 'account',
    labelKey: 'nav.groups.account',
    items: [
      {
        id: 'dashboard',
        labelKey: 'nav.items.dashboard',
        path: '/dashboard',
        icon: 'layout-dashboard',
      },
      {
        id: 'profile',
        labelKey: 'nav.items.profile',
        path: '/account/profile',
        icon: 'user',
      },
      {
        id: 'verify-partner',
        labelKey: 'nav.items.verification',
        path: '/verify-partner',
        icon: 'file-text',
      },
      {
        id: 'notifications',
        labelKey: 'nav.items.notifications',
        path: '/notifications',
        icon: 'bell',
      },
      {
        id: 'account-security',
        labelKey: 'nav.items.accountSecurity',
        path: '/account/security',
        icon: 'shield-check',
      },
    ],
  },
  {
    id: 'finance',
    labelKey: 'nav.groups.finance',
    items: [
      {
        id: 'wallet',
        labelKey: 'nav.items.wallet',
        path: '/wallet',
        icon: 'wallet',
      },
      {
        id: 'financial-accounts',
        labelKey: 'nav.items.financialAccounts',
        path: '/financial-accounts',
        icon: 'building',
      },
    ],
  },
  {
    id: 'operations',
    labelKey: 'nav.groups.operations',
    items: [
      {
        id: 'fleet',
        labelKey: 'nav.items.fleet',
        path: '/fleet',
        icon: 'truck',
        badge: 'planned',
      },
      {
        id: 'outbound-loads',
        labelKey: 'nav.items.outboundLoads',
        path: '/outbound-loads',
        icon: 'packageBox',
      },
    ],
  },
];
