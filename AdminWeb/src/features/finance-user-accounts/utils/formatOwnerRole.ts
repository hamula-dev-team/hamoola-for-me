import type { TFunction } from 'i18next';

const CANONICAL_ROLE_KEYS: Record<string, string> = {
  TRANSPORT_PARTNER: 'roles.TRANSPORT_PARTNER',
  PARTNER_DISPATCHER: 'roles.TRANSPORT_PARTNER',
  PartnerDispatcher: 'roles.TRANSPORT_PARTNER',
  SHIPPER_BUSINESS: 'roles.SHIPPER_BUSINESS',
  SHIPPER_INDIVIDUAL: 'roles.SHIPPER_INDIVIDUAL',
  ShipperOwner: 'roles.SHIPPER_BUSINESS',
  INDEPENDENT_DRIVER: 'roles.INDEPENDENT_DRIVER',
  IndependentDriver: 'roles.INDEPENDENT_DRIVER',
  FLEET_DRIVER: 'roles.FLEET_DRIVER',
  FleetDriver: 'roles.FLEET_DRIVER',
  SUPER_ADMIN: 'roles.SUPER_ADMIN',
  SuperAdmin: 'roles.SUPER_ADMIN',
  FINANCE_ADMIN: 'roles.FINANCE_ADMIN',
  FinanceAdmin: 'roles.FINANCE_ADMIN',
};

/** Maps raw backend/JWT role codes to clean localized display labels (zero raw code leaks). */
export function formatOwnerRoleLabel(
  rawRole: string | null | undefined,
  t: TFunction,
): string {
  const trimmed = rawRole?.trim();
  if (!trimmed) return t('userAccounts:labels.customer');
  const key = CANONICAL_ROLE_KEYS[trimmed];
  if (key) return t(`userAccounts:${key}`);
  return trimmed;
}

/** Extracts up to 2 crisp initials from Arabic or English full names for avatar badges. */
export function extractNameInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '؟';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`;
}
