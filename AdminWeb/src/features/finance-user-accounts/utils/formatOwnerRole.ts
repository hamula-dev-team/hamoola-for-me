import type { TFunction } from 'i18next';

export type OwnerRoleGroup =
  | 'ALL'
  | 'SHIPPER_INDIVIDUAL'
  | 'SHIPPER_BUSINESS'
  | 'TRANSPORT_PARTNER'
  | 'INDEPENDENT_DRIVER';

export const OWNER_ROLE_FILTER_KEYS: readonly OwnerRoleGroup[] = [
  'ALL',
  'SHIPPER_INDIVIDUAL',
  'SHIPPER_BUSINESS',
  'TRANSPORT_PARTNER',
  'INDEPENDENT_DRIVER',
] as const;

const CANONICAL_ROLE_KEYS: Record<string, Exclude<OwnerRoleGroup, 'ALL'> | 'FLEET_DRIVER' | 'SUPER_ADMIN' | 'FINANCE_ADMIN'> = {
  TRANSPORT_PARTNER: 'TRANSPORT_PARTNER',
  PARTNER_DISPATCHER: 'TRANSPORT_PARTNER',
  PartnerDispatcher: 'TRANSPORT_PARTNER',
  TransportPartner: 'TRANSPORT_PARTNER',
  SHIPPER_BUSINESS: 'SHIPPER_BUSINESS',
  ShipperBusiness: 'SHIPPER_BUSINESS',
  ShipperOwner: 'SHIPPER_BUSINESS',
  SHIPPER_INDIVIDUAL: 'SHIPPER_INDIVIDUAL',
  ShipperIndividual: 'SHIPPER_INDIVIDUAL',
  INDEPENDENT_DRIVER: 'INDEPENDENT_DRIVER',
  IndependentDriver: 'INDEPENDENT_DRIVER',
  FLEET_DRIVER: 'FLEET_DRIVER',
  FleetDriver: 'FLEET_DRIVER',
  SUPER_ADMIN: 'SUPER_ADMIN',
  SuperAdmin: 'SUPER_ADMIN',
  FINANCE_ADMIN: 'FINANCE_ADMIN',
  FinanceAdmin: 'FINANCE_ADMIN',
};

/** Normalizes backend role strings into one of the 4 customer financial segments. */
export function normalizeOwnerRoleGroup(
  rawRole: string | null | undefined,
): Exclude<OwnerRoleGroup, 'ALL'> | null {
  const trimmed = rawRole?.trim();
  if (!trimmed) return null;
  const mapped = CANONICAL_ROLE_KEYS[trimmed];
  if (
    mapped === 'SHIPPER_INDIVIDUAL' ||
    mapped === 'SHIPPER_BUSINESS' ||
    mapped === 'TRANSPORT_PARTNER' ||
    mapped === 'INDEPENDENT_DRIVER'
  ) {
    return mapped;
  }
  return null;
}

/** Maps raw backend/JWT role codes to clean localized display labels (zero raw code leaks). */
export function formatOwnerRoleLabel(
  rawRole: string | null | undefined,
  t: TFunction,
): string {
  const trimmed = rawRole?.trim();
  if (!trimmed) return t('userAccounts:labels.customer');
  const key = CANONICAL_ROLE_KEYS[trimmed];
  if (key) return t(`userAccounts:roles.${key}`);
  return trimmed;
}

/** Extracts clean initials: single letter for Arabic names (avoids awkward joined letters), 2 letters for Latin. */
export function extractNameInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '؟';
  const first = parts[0] ?? '';
  if (/[\u0600-\u06FF]/.test(first)) {
    return first[0] ?? '؟';
  }
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  return `${first[0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}
